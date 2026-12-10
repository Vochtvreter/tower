// The tuning suite (docs/tuning-suite.md): lists every dial, has the game's
// balance bot play with a tuning set, records starting points, sweeps dials to see what
// they move, and finds the spots where one class is held back well past its
// own pace (outliers, not trends).
//
//   node scripts/tune.cjs dials [pattern]                 # every dial and its default
//   node scripts/tune.cjs fixtures --seeds 6 --out fx.json  # baseline journeys and a save at every tower's door
//   node scripts/tune.cjs run --set set.json --seeds 6 --json out.json
//   node scripts/tune.cjs run --fixtures fx.json --from ziggurat --set '{"WEIGH":0.15}'
//   node scripts/tune.cjs sens --fixtures fx.json --from ziggurat --dials 'WEIGH,point.speed,enemy.scarab.*'
//   node scripts/tune.cjs probe --fixtures fx.json --from ziggurat   # every fight, by monster: time, swings, blocks, XP a second
//   node scripts/tune.cjs leans --fixtures fx.json --from needle   # every point lean the bot could take in a tower, played
//   node scripts/tune.cjs outliers --in out.json          # or --fixtures fx.json, or after run/sens with --outliers
//
// A tuning set is JSON (inline or a file): dial ids or patterns
// (`enemy.*.hp`), each a number, a multiple of the default ({"x": 1.1}) or
// an amount added ({"add": 2}). A tower's minutes include the boss farm
// after its clear, as the balance report's do.
//
// Options:
//   --seeds N --first F   journeys per class, from the Fth seed (default 6 from 0)
//   --class a,b           only these classes
//   --set JSON|FILE       the tuning set (run, fixtures; sens sweeps on top of it)
//   --lens JSON           how the bot plays: {"order":{"knight":{"needle":["health","power"]}}} for its points,
//                         {"skills":{"spellwright":["ward","frost"]}} for the order it buys skills in
//   --fixtures FILE       starting points from `fixtures`; with --from, play from that tower's door
//   --from T --to U       towers to play from the fixtures (default: T alone)
//   --dials a,b           sens: one variant per pattern (all its dials move together); --each splits patterns into single dials;
//                         a pattern may carry its own step, `HIT_SPREAD@0.001` (a null dial: how far luck alone moves things)
//   --step S              sens: each variant at x(1-S) and x(1+S) (default 0.15)
//   --ratio R --minutes M --share Q --window W   outlier margins (defaults 1.5, 15, 0.75, 3)
//   --workers N --json FILE --md FILE
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const MODULE = path.join(__dirname, 'tune.ts');

async function load() {
  const { runnerImport } = await import('vite');
  return (await runnerImport(MODULE)).module;
}

if (!isMainThread) {
  load().then((m) => {
    parentPort.on('message', (job) => {
      try {
        parentPort.postMessage({ ok: true, result: m.play(job) });
      } catch (err) {
        parentPort.postMessage({ ok: false, error: String(err && err.stack ? err.stack : err) });
      }
    });
    parentPort.postMessage('ready');
  });
} else {
  main().catch((err) => {
    console.error(err);
    process.exit(2);
  });
}

/* ------------------------------------------------------------------ */
/* Options and running                                                 */
/* ------------------------------------------------------------------ */

function options() {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : dflt;
  };
  const json = (v) => (v === undefined || v === null ? undefined : fs.existsSync(v) ? JSON.parse(fs.readFileSync(v, 'utf8')) : JSON.parse(v));
  return {
    cmd: args[0],
    arg: args[1] && !args[1].startsWith('--') ? args[1] : undefined,
    seeds: +opt('--seeds', 6),
    first: +opt('--first', 0),
    classes: opt('--class', null)?.split(','),
    set: json(opt('--set')) ?? {},
    lens: json(opt('--lens')) ?? {},
    fixtures: opt('--fixtures', null),
    from: opt('--from', null),
    to: opt('--to', null),
    dials: opt('--dials', null)?.split(','),
    each: args.includes('--each'),
    step: +opt('--step', 0.15),
    ratio: +opt('--ratio', 1.5),
    minutes: +opt('--minutes', 15),
    share: +opt('--share', 0.75),
    window: +opt('--window', 3),
    workers: +opt('--workers', os.availableParallelism?.() ?? os.cpus().length),
    json: opt('--json', null),
    md: opt('--md', null),
    inFile: opt('--in', null),
    out: opt('--out', null),
    outliers: args.includes('--outliers'),
  };
}

/** Run jobs on a pool of workers, results in job order. */
async function runAll(jobs, n) {
  if (!jobs.length) return [];
  const count = Math.max(1, Math.min(n, jobs.length));
  const workers = await Promise.all(
    Array.from({ length: count }, () => new Promise((resolve) => {
      const w = new Worker(__filename);
      w.once('message', () => resolve(w));
    })),
  );
  const results = new Array(jobs.length);
  let next = 0;
  let done = 0;
  const started = Date.now();
  await Promise.all(
    workers.map((w) => new Promise((resolve, reject) => {
      const take = () => {
        if (next >= jobs.length) return resolve();
        const at = next++;
        w.once('message', (r) => {
          if (!r.ok) return reject(new Error(r.error));
          results[at] = r.result;
          done++;
          process.stderr.write(`\r${done}/${jobs.length} journeys, ${Math.round((Date.now() - started) / 1000)} s`);
          take();
        });
        w.postMessage(jobs[at]);
      };
      w.once('error', reject);
      take();
    })),
  );
  process.stderr.write('\n');
  await Promise.all(workers.map((w) => w.terminate()));
  return results;
}

/** Starting points: what to play for each class and seed (from scratch, or from a fixture's door). */
function starts(o, m) {
  const classes = o.classes ?? m.CLASS_IDS;
  if (!o.fixtures) {
    const out = [];
    for (const classId of classes) for (let i = o.first; i < o.first + o.seeds; i++) out.push({ classId, seed: m.journeySeed(i) });
    return out;
  }
  const fx = JSON.parse(fs.readFileSync(o.fixtures, 'utf8'));
  const order = m.TOWER_ORDER;
  const from = o.from ?? order[0];
  const k = order.indexOf(from);
  if (k < 0) throw new Error(`No tower "${from}". Towers: ${order.join(', ')}`);
  const to = o.to ? order.indexOf(o.to) : k;
  const towers = order.slice(k, to + 1);
  const out = [];
  for (const j of fx.journeys) {
    if (!classes.includes(j.classId)) continue;
    if (k === 0) out.push({ classId: j.classId, seed: j.seed, towers });
    else if (j.saves && j.saves[k - 1]) out.push({ classId: j.classId, seed: j.seed, from: { save: j.saves[k - 1], towers } });
    else console.error(`(${j.classId} seed ${j.seed} never reached ${from}: left out)`);
  }
  return out;
}

const jobFor = (s, set, lens, keepSaves) => ({ classId: s.classId, seed: s.seed, set, lens, from: s.from, towers: s.towers, keepSaves });

/* ------------------------------------------------------------------ */
/* Figures                                                             */
/* ------------------------------------------------------------------ */

/** The fight probe's tallies, summed over seeds: one row per class, tower and monster. */
function probeTable(journeys) {
  const sum = {};
  for (const j of journeys)
    for (const [k, t] of Object.entries(j.fights ?? {})) {
      const key = `${j.classId}|${k}`;
      const s = (sum[key] ??= { fights: 0, kills: 0, seconds: 0, swings: 0, blocked: 0, hurt: 0, xp: 0, falls: 0 });
      for (const f of Object.keys(s)) s[f] += t[f];
    }
  const byClassTower = {};
  for (const [key, s] of Object.entries(sum)) {
    const [c, k] = key.split('|');
    const t = k.split(':')[0];
    const ct = (byClassTower[`${c}|${t}`] ??= { seconds: 0, xp: 0 });
    ct.seconds += s.seconds;
    ct.xp += s.xp;
  }
  const rows = Object.entries(sum).sort(([a], [b]) => a.localeCompare(b));
  const p = (x) => (Number.isFinite(x) ? +x.toPrecision(3) : '-');
  const lines = rows.map(([key, s]) => {
    const [c, k] = key.split('|');
    const t = k.split(':')[0];
    const ct = byClassTower[`${c}|${t}`];
    return `| ${c} | ${k} | ${s.fights} | ${p(s.seconds / s.fights)} | ${p((100 * s.seconds) / ct.seconds)}% | ${p(s.swings / s.fights)} | ${p((100 * s.blocked) / s.swings)}% | ${p(s.hurt / s.fights)} | ${p(s.xp / s.seconds)} | ${p((100 * s.xp) / ct.xp)}% | ${s.falls} |`;
  });
  return [
    '## Every fight, by monster (all seeds together; * elite, ! boss)',
    '',
    '| class | tower:monster | fights | s a fight | share of fighting time | swings a fight | blocked | hurt a fight | XP a second | share of XP | falls |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
    ...lines,
  ].join('\n');
}

const BUDGET = 720;
const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (r) => `${r >= 0 ? '+' : ''}${Math.round((Math.exp(r) - 1) * 100)}%`;
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '-');

function table(head, rows) {
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}

/** Minutes for a tower in a journey: the leg's, the 12 h budget if it stalled, missing if never reached. */
function legMinutes(j, towerId) {
  const l = j.legs.find((x) => x.towerId === towerId);
  if (!l) return null;
  return { minutes: l.cleared ? l.minutes : Math.max(l.minutes, BUDGET), cleared: l.cleared, xpMin: l.minutes > 0 ? l.xp / l.minutes : 0, level: l.level };
}

function towersIn(journeys, order) {
  const seen = new Set(journeys.flatMap((j) => j.legs.map((l) => l.towerId)));
  return order.filter((t) => seen.has(t));
}

/** A run's figures: per class and tower, the median minutes, clears, level and XP a minute. */
function summary(journeys, m) {
  const classes = [...new Set(journeys.map((j) => j.classId))];
  const towers = towersIn(journeys, m.TOWER_ORDER);
  const rows = [];
  for (const c of classes) {
    const js = journeys.filter((j) => j.classId === c);
    for (const t of towers) {
      const ls = js.map((j) => legMinutes(j, t)).filter(Boolean);
      rows.push([c, t, `${ls.filter((l) => l.cleared).length}/${js.length}`, fmt(median(ls.map((l) => l.minutes)) / 60, 2), fmt(median(ls.map((l) => l.level)), 0), fmt(median(ls.map((l) => l.xpMin)) / 1000, 1)]);
    }
  }
  return table(['class', 'tower', 'cleared', 'hours (median)', 'level at end', 'XP/min (k)'], rows);
}

/* ------------------------------------------------------------------ */
/* Outliers: each class against its own pace                           */
/* ------------------------------------------------------------------ */

/**
 * Pieces of the climb in order: every floor of every tower played, by the
 * minutes spent on it. For one seed, a classes x pieces table of log minutes
 * is split into class pace + piece difficulty + leftover (median polish); the
 * leftover's slow drift along the climb (a rolling median) is the class's
 * trend, which is allowed; what stands out from it is the outlier.
 */
/** Minutes on each floor of every tower every class reached on this seed (a stalled tower ends the list). */
function floorPieces(js, towers) {
  const pieces = [];
  for (const t of towers) {
    const legs = js.map((j) => j.legs.find((l) => l.towerId === t));
    if (legs.some((l) => !l)) break;
    const n = Math.min(...legs.map((l) => l.floors.length));
    for (let f = 0; f < n; f++) pieces.push({ id: `${t} F${f + 1}`, v: legs.map((l) => l.floors[f]), scale: legs.map(() => 1) });
    if (legs.some((l) => !l.cleared)) break;
  }
  return pieces;
}

/**
 * Minutes per 1,000 XP in each tower: how slowly each class levels there.
 * The cost of a slow tower is the minutes its XP would have taken at the
 * expected rate, subtracted from the minutes it did take.
 */
function xpPieces(js, towers) {
  const pieces = [];
  for (const t of towers) {
    const legs = js.map((j) => j.legs.find((l) => l.towerId === t));
    if (legs.some((l) => !l || l.xp <= 0 || l.minutes <= 0)) break;
    pieces.push({ id: `${t} XP`, v: legs.map((l) => (1000 * l.minutes) / l.xp), scale: legs.map((l) => l.xp / 1000) });
    if (legs.some((l) => !l.cleared)) break;
  }
  return pieces;
}

function outliers(journeys, m, o, measure = 'floors') {
  const classes = [...new Set(journeys.map((j) => j.classId))];
  const towers = towersIn(journeys, m.TOWER_ORDER);
  const seeds = [...new Set(journeys.map((j) => j.seed))];
  const flags = {};
  const ln = measure === 'floors' ? (x) => Math.log(x + 1) : (x) => Math.log(x);
  const window = measure === 'floors' ? o.window : 1;
  for (const seed of seeds) {
    const js = classes.map((c) => journeys.find((j) => j.classId === c && j.seed === seed));
    if (js.some((j) => !j)) continue;
    const pieces = measure === 'floors' ? floorPieces(js, towers) : xpPieces(js, towers);
    if (pieces.length < 3) continue;
    const y = classes.map((_, c) => pieces.map((p) => ln(p.v[c])));
    const row = classes.map(() => 0);
    const col = pieces.map(() => 0);
    const res = y.map((r) => [...r]);
    for (let it = 0; it < 6; it++) {
      for (let c = 0; c < classes.length; c++) {
        const md = median(res[c]);
        row[c] += md;
        res[c] = res[c].map((x) => x - md);
      }
      for (let p = 0; p < pieces.length; p++) {
        const md = median(res.map((r) => r[p]));
        col[p] += md;
        for (const r of res) r[p] -= md;
      }
    }
    for (let c = 0; c < classes.length; c++) {
      for (let p = 0; p < pieces.length; p++) {
        const lo = Math.max(0, p - window), hi = Math.min(pieces.length, p + window + 1);
        const near = res[c].slice(lo, hi).filter((_, i) => lo + i !== p);
        const trend = near.length ? median(near) : 0;
        const excess = res[c][p] - trend;
        const expected = measure === 'floors' ? Math.exp(row[c] + col[p] + trend) - 1 : Math.exp(row[c] + col[p] + trend);
        const cost = (pieces[p].v[c] - expected) * pieces[p].scale[c];
        const key = `${classes[c]}|${pieces[p].id}`;
        const f = (flags[key] ??= { cls: classes[c], piece: pieces[p].id, order: p, seeds: 0, hits: 0, excess: [], cost: [], minutes: [] });
        f.seeds++;
        f.excess.push(excess);
        f.cost.push(cost);
        f.minutes.push(pieces[p].v[c]);
        if (excess >= Math.log(o.ratio) && cost >= o.minutes) f.hits++;
      }
    }
  }
  const all = Object.values(flags);
  const found = all
    .filter((f) => f.hits >= Math.ceil(o.share * f.seeds) && f.seeds > 0)
    .map((f) => ({ ...f, ratio: Math.exp(median(f.excess)), costMin: median(f.cost), mins: median(f.minutes) }))
    .sort((a, b) => b.costMin - a.costMin);
  const near = all
    .filter((f) => !found.some((x) => x.cls === f.cls && x.piece === f.piece) && f.hits > 0)
    .map((f) => ({ ...f, ratio: Math.exp(median(f.excess)), costMin: median(f.cost), mins: median(f.minutes) }))
    .sort((a, b) => b.hits / b.seeds - a.hits / a.seeds || b.costMin - a.costMin)
    .slice(0, 8);
  const rowOf = (f) => [f.cls, f.piece, `${f.hits}/${f.seeds}`, `${fmt(f.ratio, 2)}x`, measure === 'floors' ? fmt(f.mins, 0) : `${+f.mins.toPrecision(2)}`, fmt(f.costMin, 0)];
  const head = measure === 'floors' ? ['class', 'floor', 'seeds flagged', 'past own pace', 'minutes there', 'minutes it costs'] : ['class', 'tower', 'seeds flagged', 'slower levelling than own pace', 'minutes per 1,000 XP', 'minutes it costs'];
  const what = measure === 'floors' ? 'Floors' : 'Levelling (minutes per 1,000 XP, by tower)';
  let md = `### Outliers: ${what} (past ${o.ratio}x its own pace, costing ${o.minutes}+ min, on ${Math.round(o.share * 100)}%+ of seeds)\n\n`;
  md += found.length ? table(head, found.map(rowOf)) : 'None.';
  if (near.length) md += `\n\nNearly (flagged on some seeds):\n\n${table(head, near.map(rowOf))}`;
  return { md, found };
}

const bothOutliers = (journeys, m, o) => `${outliers(journeys, m, o, 'floors').md}\n\n${outliers(journeys, m, o, 'xp').md}`;

/* ------------------------------------------------------------------ */
/* Sensitivity: what a dial moves                                      */
/* ------------------------------------------------------------------ */

/** Per class and tower, the log change in minutes and XP a minute against the baseline, seed by seed. */
function compare(base, variant, m) {
  const towers = towersIn(base, m.TOWER_ORDER);
  const classes = [...new Set(base.map((j) => j.classId))];
  const out = {};
  for (const c of classes) {
    out[c] = { towers: {}, total: [] };
    for (const t of towers) out[c].towers[t] = { min: [], xp: [], clears: [0, 0] };
    for (const b of base.filter((j) => j.classId === c)) {
      const v = variant.find((j) => j.classId === c && j.seed === b.seed);
      if (!v) continue;
      let tb = 0, tv = 0, whole = true;
      for (const t of towers) {
        const lb = legMinutes(b, t), lv = legMinutes(v, t);
        const cell = out[c].towers[t];
        if (lb) cell.clears[0] += lb.cleared ? 1 : 0;
        if (lv) cell.clears[1] += lv.cleared ? 1 : 0;
        if (!lb || !lv) {
          whole = false;
          continue;
        }
        cell.min.push(Math.log(lv.minutes / Math.max(0.01, lb.minutes)));
        if (lb.xpMin > 0 && lv.xpMin > 0) cell.xp.push(Math.log(lv.xpMin / lb.xpMin));
        tb += lb.minutes;
        tv += lv.minutes;
      }
      if (whole && tb > 0) out[c].total.push(Math.log(tv / tb));
    }
  }
  return out;
}

/** A cell: median change, and a mark when it is consistent (3 seeds in 4 the same way) and clear of the seeds' spread. */
function cell(xs) {
  if (!xs.length) return '-';
  const md = median(xs);
  const same = xs.filter((x) => Math.sign(x) === Math.sign(md)).length / xs.length;
  const sd = Math.sqrt(xs.reduce((a, x) => a + (x - mean(xs)) ** 2, 0) / Math.max(1, xs.length - 1));
  const sure = xs.length >= 3 && same >= 0.75 && Math.abs(mean(xs)) > 2 * (sd / Math.sqrt(xs.length)) && Math.abs(md) > 0.02;
  return `${pct(md)}${sure ? ' ●' : ''}`;
}

function sensTable(name, cmp, base, m) {
  const towers = towersIn(base, m.TOWER_ORDER);
  const rows = [];
  for (const [c, x] of Object.entries(cmp)) {
    const clears = towers.map((t) => x.towers[t].clears).reduce((a, [b, v]) => (b !== v ? `${a}${a ? ', ' : ''}clears ${b}→${v}` : a), '');
    rows.push([name, c, 'minutes', cell(x.total), ...towers.map((t) => cell(x.towers[t].min)), clears]);
    rows.push(['', '', 'XP/min', '', ...towers.map((t) => cell(x.towers[t].xp)), '']);
  }
  return rows;
}

/** The class gap per tower: how the slower class's minutes over the faster's moved. */
function parityRows(name, base, variant, m) {
  const towers = towersIn(base, m.TOWER_ORDER);
  const classes = [...new Set(base.map((j) => j.classId))];
  if (classes.length !== 2) return [];
  const gap = (js, t) => {
    const a = js.filter((j) => j.classId === classes[0]).map((j) => legMinutes(j, t)?.minutes).filter((x) => x);
    const b = js.filter((j) => j.classId === classes[1]).map((j) => legMinutes(j, t)?.minutes).filter((x) => x);
    return a.length && b.length ? median(b) / median(a) : NaN;
  };
  return [[name, ...towers.map((t) => `${fmt(gap(base, t), 2)} → ${fmt(gap(variant, t), 2)}`)]];
}

/* ------------------------------------------------------------------ */
/* Commands                                                            */
/* ------------------------------------------------------------------ */

async function main() {
  const o = options();
  const m = await load();
  let md = '';
  const out = (s) => {
    md += `${s}\n\n`;
    console.log(`${s}\n`);
  };

  if (o.cmd === 'dials') {
    const ds = m.listDials(o.arg);
    const fam = {};
    for (const d of ds) (fam[d.family] ??= []).push(d);
    for (const [f, list] of Object.entries(fam)) out(`## ${f} (${list.length})\n\n${list.map((d) => `${d.id} = ${+d.def.toPrecision(6)}`).join('\n')}`);
    out(`${ds.length} dials.`);
  } else if (o.cmd === 'fixtures') {
    if (!o.out) throw new Error('fixtures needs --out FILE');
    const ss = starts({ ...o, fixtures: null }, m);
    const journeys = await runAll(ss.map((s) => jobFor(s, o.set, o.lens, true)), o.workers);
    fs.writeFileSync(o.out, JSON.stringify({ meta: { set: o.set, lens: o.lens, seeds: o.seeds, first: o.first, made: new Date().toISOString() }, journeys }));
    out(summary(journeys, m));
    out(bothOutliers(journeys, m, o));
    out(`Wrote ${o.out}: ${journeys.length} journeys, with a save at every tower's door.`);
  } else if (o.cmd === 'probe') {
    const ss = starts(o, m);
    const journeys = await runAll(ss.map((s) => ({ ...jobFor(s, o.set, o.lens, false), probe: true })), o.workers);
    out(summary(journeys, m));
    out(probeTable(journeys));
    if (o.json) fs.writeFileSync(o.json, JSON.stringify({ set: o.set, lens: o.lens, journeys }));
  } else if (o.cmd === 'leans') {
    // The bot's point order is a rule of thumb; each lean is one stat heavy (half the points), one given up, two at a quarter.
    if (!o.fixtures || !o.from) throw new Error('leans needs --fixtures and --from (one tower at a time)');
    const tower = o.from;
    const stats = ['health', 'armor', 'power', 'speed'];
    const leans = [{ name: 'the bot today', order: null }, { name: 'even', order: stats }];
    for (const h of stats)
      for (const d of stats) {
        if (h === d) continue;
        const rest = stats.filter((x) => x !== h && x !== d);
        leans.push({ name: `${h} up, ${d} given up`, order: [h, ...rest, h, ...rest, h, h] });
      }
    const ss = starts(o, m);
    const classes = [...new Set(ss.map((s) => s.classId))];
    const jobs = leans.flatMap((l) =>
      ss.map((s) => jobFor(s, o.set, l.order ? { ...(o.lens ?? {}), order: { ...(o.lens?.order ?? {}), [s.classId]: { ...(o.lens?.order?.[s.classId] ?? {}), [tower]: l.order } } } : o.lens, false)),
    );
    console.error(`${leans.length} leans x ${ss.length} starts = ${jobs.length} journeys`);
    const res = await runAll(jobs, o.workers);
    for (const c of classes) {
      const rows = leans.map((l, i) => {
        const js = res.slice(i * ss.length, (i + 1) * ss.length).filter((j) => j.classId === c);
        const ls = js.map((j) => legMinutes(j, tower)).filter(Boolean);
        const cleared = ls.filter((x) => x.cleared).length;
        return { l, cleared, n: js.length, hours: median(ls.map((x) => x.minutes)) / 60, level: median(ls.map((x) => x.level)), xp: median(ls.map((x) => x.xpMin)) / 1000 };
      });
      rows.sort((a, b) => b.cleared - a.cleared || a.hours - b.hours);
      out(`## ${c} in ${tower}: every lean (fastest clear first)\n\n${table(['lean', 'cleared', 'hours (median)', 'level at end', 'XP/min (k)'], rows.map((r) => [r.l.name, `${r.cleared}/${r.n}`, fmt(r.hours, 2), fmt(r.level, 0), fmt(r.xp, 1)]))}`);
    }
  } else if (o.cmd === 'run') {
    const ss = starts(o, m);
    const journeys = await runAll(ss.map((s) => jobFor(s, o.set, o.lens, false)), o.workers);
    out(summary(journeys, m));
    if (o.outliers || !o.fixtures) out(bothOutliers(journeys, m, o));
    if (o.json) fs.writeFileSync(o.json, JSON.stringify({ set: o.set, lens: o.lens, journeys }));
  } else if (o.cmd === 'sens') {
    if (!o.dials) throw new Error('sens needs --dials');
    // A pattern may carry its own step: `HIT_SPREAD@0.001` (a tiny step shows how far luck alone moves the figures).
    const parsed = o.dials.map((d) => {
      const [p, st] = d.split('@');
      return { p, step: st ? +st : o.step };
    });
    const groups = o.each ? parsed.flatMap((g) => m.listDials(g.p).map((d) => ({ p: d.id, step: g.step }))) : parsed;
    for (const g of groups) if (!m.listDials(g.p).length) throw new Error(`No dial matches "${g.p}"`);
    const ss = starts(o, m);
    const variants = [{ name: 'baseline', set: o.set }];
    for (const g of groups)
      for (const f of [1 - g.step, 1 + g.step]) variants.push({ name: `${g.p} x${+f.toFixed(4)}`, set: { ...o.set, [g.p]: { x: f } } });
    const jobs = variants.flatMap((v) => ss.map((s) => jobFor(s, v.set, o.lens, false)));
    console.error(`${variants.length} variants x ${ss.length} starts = ${jobs.length} journeys`);
    const res = await runAll(jobs, o.workers);
    const by = variants.map((v, i) => ({ ...v, journeys: res.slice(i * ss.length, (i + 1) * ss.length) }));
    const base = by[0].journeys;
    const towers = towersIn(base, m.TOWER_ORDER);
    out(`## Baseline\n\n${summary(base, m)}`);
    const rows = by.slice(1).flatMap((v) => sensTable(v.name, compare(base, v.journeys, m), base, m));
    out(`## What each dial moves (median change against the baseline on the same seeds; ● = 3 seeds in 4 the same way and clear of their spread)\n\n${table(['variant', 'class', 'figure', 'all towers', ...towers, 'clears'], rows)}`);
    const pr = by.slice(1).flatMap((v) => parityRows(v.name, base, v.journeys, m));
    if (pr.length) out(`## The class gap (second class's median minutes over the first's), baseline → variant\n\n${table(['variant', ...towers], pr)}`);
    if (o.outliers) for (const v of by) out(`### ${v.name}\n\n${bothOutliers(v.journeys, m, o)}`);
    if (o.json) fs.writeFileSync(o.json, JSON.stringify({ set: o.set, lens: o.lens, variants: by.map((v) => ({ name: v.name, set: v.set, journeys: v.journeys })) }));
  } else if (o.cmd === 'outliers') {
    const file = o.inFile ?? o.fixtures;
    if (!file) throw new Error('outliers needs --in FILE (from run --json) or --fixtures FILE');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const journeys = data.journeys ?? data.variants?.[0]?.journeys;
    out(summary(journeys, m));
    out(bothOutliers(journeys, m, o));
  } else {
    console.log('Commands: dials, fixtures, run, probe, leans, sens, outliers. See the top of scripts/tune.cjs.');
  }
  if (o.md) fs.writeFileSync(o.md, md);
}
