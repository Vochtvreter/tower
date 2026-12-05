// Plays the Upgrades rework (scripts/rework-sim.ts) on the real engine next to
// today's game and checks both against the progression rules, then measures
// what every material is worth. The figures behind docs/material-rework.md.
//
//   node scripts/rework-sim.cjs                      # 12 seeds per class, push mode, with knockouts
//   node scripts/rework-sim.cjs --seeds 4 --knockout off
//   node scripts/rework-sim.cjs --mode complete      # farm each band before moving on
//   node scripts/rework-sim.cjs --set '{"alpha":0.8,"Kb":[1.4,1.4,1,0.7,0.9]}'
//   node scripts/rework-sim.cjs --json out.json
//
// Options:
//   --seeds N       journeys per class (default 12)
//   --first N       the first seed (default 0): a later block checks figures on seeds the tuning never saw
//   --mode M        push (move on at each first clear, as the balance bot does) or complete
//   --knockout off  skip the material knockouts (about half the time)
//   --baseline off  skip today's game
//   --set JSON      override fields of the design (DEFAULT in rework-sim.ts)
//   --workers N     threads (default: one per core)
//   --json FILE     save every journey
//   --calibrate     print each class's yields (YIELD in rework-sim.ts) from these journeys
//   --farm          after each clear, half an hour in every open tower: what each brings per minute
//   --splits        with --farm, also try ten stat splits in every tower (20 minutes each)
//
// Takes about 15 minutes on four cores with knockouts.
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const MODULE = path.join(__dirname, 'rework-sim.ts');

async function load() {
  const { runnerImport } = await import('vite');
  return (await runnerImport(MODULE)).module;
}

if (!isMainThread) {
  load().then((m) => {
    parentPort.on('message', (job) => parentPort.postMessage({ kind: job.kind, result: job.kind === 'base' ? m.baseline(job.classId, job.seed) : m.journey(job.classId, job.seed, job.opts) }));
    parentPort.postMessage('ready');
  });
} else {
  main().catch((err) => {
    console.error(err);
    process.exit(2);
  });
}

function options() {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : dflt;
  };
  return {
    seeds: +opt('--seeds', 12),
    first: +opt('--first', 0),
    mode: opt('--mode', 'push'),
    knockout: opt('--knockout', 'on') !== 'off',
    baseline: opt('--baseline', 'on') !== 'off',
    set: JSON.parse(opt('--set', '{}')),
    workers: +opt('--workers', os.availableParallelism?.() ?? os.cpus().length),
    json: opt('--json', null),
    calibrate: args.includes('--calibrate'),
    farm: args.includes('--farm') || args.includes('--splits'),
    splits: args.includes('--splits'),
  };
}

const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.min(lo + 1, s.length - 1);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const pct = (x) => `${Math.round(x * 100)}%`;

// The lines of RULES in src/game/progression.ts that apply here.
const HOURS = [[1.5, 3], [2, 4.5], [3, 7], [4.5, 10], [6, 14]];
function rules(journeys, towers, classes) {
  const typical = (c, t) => median(journeys.filter((j) => j.classId === c).flatMap((j) => j.legs.filter((l) => l.towerId === t)).map((l) => l.minutes + (l.farmMinutes ?? 0)));
  let prev = null;
  let problems = 0;
  const rows = towers.map((t, i) => {
    const legs = journeys.flatMap((j) => j.legs.filter((l) => l.towerId === t));
    const typ = classes.map((c) => typical(c, t));
    const total = typ.reduce((a, b) => a + b, 0);
    const growth = prev ? total / prev : null;
    prev = total;
    const parity = Math.max(...typ) / Math.min(...typ);
    const spread = Math.max(...classes.map((c) => {
      const m = journeys.filter((j) => j.classId === c).flatMap((j) => j.legs.filter((l) => l.towerId === t)).map((l) => l.minutes);
      return quantile(m, 0.9) / quantile(m, 0.1);
    }));
    const wall = median(legs.map((l) => Math.max(...l.steps)));
    const quiet = median(legs.map((l) => l.quiet));
    const dry = median(legs.map((l) => l.dry));
    const [lo, hi] = HOURS[i] ?? [0, Infinity];
    const bad = [];
    if (legs.filter((l) => l.cleared).length < journeys.length) bad.push('not cleared');
    if (typ.some((m) => m / 60 < lo || m / 60 > hi)) bad.push('hours');
    if (growth !== null && growth < 1.1) bad.push('growth');
    if (parity > 1.5) bad.push('parity');
    else if (parity > 1.25) bad.push('parity (warn)');
    if (spread > 2) bad.push('spread');
    if (wall > 0.4) bad.push('wall');
    if (quiet > 15) bad.push('quiet');
    if (dry > 60) bad.push('dry');
    problems += bad.length;
    return [t, `${legs.filter((l) => l.cleared).length}/${journeys.length}`, ...typ.map((m) => (m / 60).toFixed(1)), growth ? growth.toFixed(2) : '–', parity.toFixed(2), spread.toFixed(2), wall.toFixed(2), Math.round(quiet), Math.round(dry), bad.join(', ') || 'ok'];
  });
  const gold = journeys.flatMap((j) => j.legs).reduce((a, l) => [a[0] + l.gold.spent, a[1] + l.gold.earned], [0, 0]);
  return { rows, problems, gold: gold[0] / Math.max(1, gold[1]) };
}

async function main() {
  const o = options();
  const p = await load();
  const opts = { mode: o.mode, knockout: o.knockout, farm: o.farm, splits: o.splits, ...o.set };
  const jobs = [];
  for (const classId of p.CLASS_IDS) {
    for (let n = o.first; n < o.first + o.seeds; n++) {
      jobs.push({ kind: 'rework', classId, seed: p.journeySeed(n), opts });
      if (o.baseline) jobs.push({ kind: 'base', classId, seed: p.journeySeed(n) });
    }
  }
  const done = { rework: [], base: [] };
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(o.workers, jobs.length)) }, () => new Promise((resolve, reject) => {
      const w = new Worker(__filename);
      w.on('error', reject);
      w.on('message', (msg) => {
        if (msg !== 'ready') {
          done[msg.kind].push(msg.result);
          process.stderr.write(`\rjourneys ${done.rework.length + done.base.length}/${jobs.length}`);
        }
        if (next < jobs.length) w.postMessage(jobs[next++]);
        else w.terminate().then(resolve);
      });
    })),
  );
  process.stderr.write('\n');
  if (o.json) fs.writeFileSync(o.json, JSON.stringify(done));

  const towers = p.TOWER_ORDER;
  const classes = p.CLASS_IDS;
  const out = [`Rework against today's game: ${o.seeds} seeds per class (${classes.join(', ')}), mode ${o.mode}, medians.`];
  const head = ['Tower', 'Cleared', ...classes.map((c) => `${c} h`), 'Growth', 'Parity', 'Spread', 'Wall', 'Quiet min', 'Dry min', 'Problems'];
  for (const [name, js] of [['Today', done.base], ['Rework', done.rework]]) {
    if (!js.length) continue;
    const r = rules(js, towers, classes);
    out.push(`\n## ${name}: ${r.problems} rule problems, ${pct(r.gold)} of gold spent\n`);
    out.push(table(head, r.rows));
  }

  // pacing as a player feels it: how often gear gets better, and the longest wait for it
  const gaps = (moments, end) => {
    const pts = [0, ...[...moments].sort((a, b) => a - b), end];
    return pts.slice(1).map((m, i) => m - pts[i]);
  };
  out.push(`\n## Pacing: gear getting better\n`);
  out.push('A gear moment is a purchase or a new form in the rework, and a kept find or a change of what is worn today, noted at the gate. "Per session" is how many come in 20 minutes of real time; the longest wait is in real minutes. Levels come on top in both.\n');
  const paceRows = [];
  for (const [name, js] of [['Today', done.base], ['Rework', done.rework]]) {
    for (const t of towers) {
      const legs = js.flatMap((j) => j.legs.filter((l) => l.towerId === t && l.gear));
      if (!legs.length) continue;
      const perHour = median(legs.map((l) => (l.gear.length / Math.max(1, l.minutes)) * 60));
      const typical = median(legs.map((l) => median(gaps(l.gear, l.minutes))));
      const longest = median(legs.map((l) => Math.max(...gaps(l.gear, l.minutes))));
      paceRows.push([name, t, perHour.toFixed(1), (perHour / 3).toFixed(1), ((perHour * 4) / 3).toFixed(1), typical.toFixed(1), Math.round(longest), Math.round(longest / 4)]);
    }
  }
  out.push(table(['Game', 'Tower', 'Per hour at 1x', 'Per session at 1x', 'Per session at 4x', 'Typical wait (min, 1x)', 'Longest wait at 1x', 'Longest wait at 4x'], paceRows));

  // materials: what each was worth (rooms of the next tower lost without it) and how much of it got spent
  const mats = Object.keys(done.rework[0]?.worth ?? done.rework[0]?.gained ?? {});
  const home = {};
  for (const t of towers) for (const m of Object.values(p.MATS[t])) home[m] ??= t;
  const order = Object.keys(home).filter((m) => mats.includes(m) || done.rework.some((j) => j.gained[m]));
  out.push(`\n## Materials\n`);
  out.push('Worth: rooms of the next tower (the Needle for its own) a climber loses when what the material bought in its band is taken back, forecast on the same dice. Spent: share of all of it gathered over the journey.\n');
  out.push(table(['Material', 'Tower', ...classes.flatMap((c) => [`${c} worth`, `${c} spent`])], order.map((m) => [m, home[m], ...classes.flatMap((c) => {
    const js = done.rework.filter((j) => j.classId === c);
    const w = js.map((j) => j.worth?.[m]?.rooms).filter((x) => x !== undefined);
    const gained = js.reduce((a, j) => a + (j.gained[m] ?? 0), 0);
    const spent = js.reduce((a, j) => a + (j.spent[m] ?? 0), 0);
    return [w.length ? median(w).toFixed(2) : '–', gained ? pct(spent / gained) : '–'];
  })])));
  console.log(out.join('\n'));

  if (o.farm) {
    // where to spend time: per checkpoint, what each open tower brings per minute, and which is best for what
    const home = {};
    for (const t of towers) for (const [role, m] of Object.entries(p.MATS[t])) home[m] ??= { t, role };
    const lines = ['\n## Where to spend time\n', 'After each first clear, half an hour in every open tower, buying nothing (medians per minute at 1x). Best: the tower that brings the most of each.\n'];
    for (const c of classes) {
      const js = done.rework.filter((j) => j.classId === c && j.farms);
      for (const after of towers) {
        const sets = js.map((j) => j.farms.find((f) => f.after === after)).filter(Boolean);
        if (!sets.length) continue;
        const open = sets[0].trips.map((t) => t.tower);
        const per = (t, f) => median(sets.map((s) => s.trips.find((x) => x.tower === t)).filter(Boolean).map(f));
        const rows = open.map((t) => {
          const mats = {};
          for (const s of sets) for (const [m, n] of Object.entries(s.trips.find((x) => x.tower === t)?.mats ?? {})) (mats[m] ??= []).push(n);
          const top = Object.entries(mats).map(([m, ns]) => [m, ns.reduce((a, b) => a + b, 0) / sets.length]).sort((a, b) => b[1] - a[1]).slice(0, 4);
          return { t, xp: per(t, (x) => x.xp), gold: per(t, (x) => x.gold), top };
        });
        const best = (f) => rows.reduce((a, b) => (f(b) > f(a) ? b : a)).t;
        lines.push(`\n**${c}, after clearing ${after}** (best for XP: ${best((r) => r.xp)}, for gold: ${best((r) => r.gold)})\n`);
        lines.push(table(['Tower', 'XP/min', 'Gold/min', 'Materials/min (most)'], rows.map((r) => [r.t, Math.round(r.xp), Math.round(r.gold), r.top.map(([m, n]) => `${m} ${n.toFixed(2)}`).join(', ')])));
      }
    }
    console.log(lines.join('\n'));
  }

  if (o.calibrate) {
    // each common's yield on the way up through its own tower, per class: what YIELD in rework-sim.ts holds
    const yields = {};
    for (const c of classes) {
      yields[c] = {};
      for (const t of towers) {
        const legs = done.rework.filter((j) => j.classId === c).flatMap((j) => j.legs.filter((l) => l.towerId === t));
        for (const role of ['offense', 'defense', 'swift', 'arcane']) {
          const m = p.MATS[t][role];
          yields[c][m] = Math.round(median(legs.map((l) => l.gained[m] ?? 0)));
        }
      }
    }
    console.log(`\n## Yields\n\n\`\`\`json\n${JSON.stringify(yields)}\n\`\`\``);
  }
}
