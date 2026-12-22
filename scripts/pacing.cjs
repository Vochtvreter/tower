// The pacing check (docs/specs/pacing-function.md): the balance bot plays the whole game as a mostly idle player
// would be paced (game hours at 1x, no warps, no merchant) and every stage is held against the pacing function in
// scripts/pacing/curve.ts: its hours, the jump from the stage before, the level it is left at, the typical wait
// between new things and the longest. A figure misses only when luck cannot explain it: the median over the seeds is
// outside its band and so is the whole of its 90% range (the median of the seeds drawn again, 2000 times).
//
//   node scripts/pacing.cjs                      # play and check; exits with 1 on a new miss or a known one grown
//   node scripts/pacing.cjs --set retune.json    # the same with a tuning set laid over the dials
//   --seeds 24 --hunts 4 --moons 6 --offset 0    # journeys through set one, hunts to the win, climbs of set two
//                                                # from each win, and which seeds (an offset plays other luck)
//   --class knight,hunter                        # only these classes
//   --only one|hunt                              # stop after set one, or after the hunt
//   --keep-wins wins.json, then --wins wins.json # keep the games at the win, and play set two alone from them
//   --json now.json, then --measured now.json    # keep what was played, and check it again without playing (after
//                                                # changing the curve, or with --class / --only to read a part)
//   --keep-misses                                # write today's misses to scripts/pacing/known.json (only when the
//                                                # owner accepts them as known: never to make a change pass)
//
// Known misses (scripts/pacing/known.json) are figures off the curve on the day the function came in, each logged in
// ISSUES.md: one passes while it is not surely further from its band than it was, and moving towards the curve is
// always free.
const fs = require('node:fs');
const { opt, flag, tuningSet, workerScript, playAll, median, table, fromRoot, load } = require('./lib.cjs');

const MODULE = fromRoot('scripts', 'pacing.ts');
const CURVE = fromRoot('scripts', 'pacing', 'curve.ts');
const KNOWN = fromRoot('scripts', 'pacing', 'known.json');

workerScript(MODULE, (m, job) => m.pace(job), main);

/** A small seeded generator, so the ranges print the same every run. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * The median of the values and its 90% range, from the seeds drawn again with replacement. Values that share their
 * luck (set two's climbs from one game at the win share that game's) are drawn together, as one.
 */
function spread(values) {
  const groups = Object.values(values.reduce((by, v) => ((by[v.g] ??= []).push(v.x), by), {}));
  const xs = values.map((v) => v.x);
  const r = rng(xs.length * 7919 + groups.length);
  const meds = [];
  for (let i = 0; i < 2000; i++) meds.push(median(groups.flatMap(() => groups[Math.floor(r() * groups.length)])));
  meds.sort((a, b) => a - b);
  return { at: median(xs), lo: meds[Math.floor(meds.length * 0.05)], hi: meds[Math.ceil(meds.length * 0.95) - 1], n: xs.length, of: groups.length };
}

/** The typical (median) and longest wait between new things in a stage, in game minutes, the stage's end counted. */
function waits(stage) {
  const ms = [...stage.moments].sort((a, b) => a - b);
  const gaps = [];
  let last = 0;
  for (const m of ms.concat(stage.hours * 60)) {
    gaps.push(m - last);
    last = Math.max(last, m);
  }
  return { typical: median(gaps), longest: Math.max(...gaps) };
}

/** How far a value lies outside a band, on a log scale (0 inside it). */
const outside = (x, lo, hi) => Math.max(0, lo > 0 ? Math.log(lo / x) : -Infinity, Math.log(x / hi));

/** Each class's per-seed values of every figure, from the jobs' stages. */
function figuresOf(curve, jobs, results) {
  const out = {};
  results.forEach((r, i) => {
    const { classId } = jobs[i];
    // Set two's climbs from one game at the win share its luck.
    const g = jobs[i].kind === 'moon' ? `win ${jobs[i].win}` : `seed ${jobs[i].seed}`;
    const add = (classId, key, x) => Number.isFinite(x) && ((out[classId] ??= {})[key] ??= []).push({ x, g });
    const stages = r.stages ?? {};
    for (const part of curve.PARTS) {
      const got = part.stages.filter((id) => stages[id]);
      got.forEach((id) => {
        const s = stages[id];
        add(classId, `${id} hours`, s.hours);
        add(classId, `${id} level`, s.level);
        const w = waits(s);
        add(classId, `${id} wait`, w.typical);
        add(classId, `${id} longest wait`, w.longest);
        const before = part.stages[part.stages.indexOf(id) - 1];
        if (before && stages[before]) add(classId, `${id} jump`, s.hours / stages[before].hours);
      });
      // A part's total counts only a climber that got through all of it.
      if (part.stages.length > 1 && got.length === part.stages.length) add(classId, `${part.name.toLowerCase()} total`, got.reduce((a, id) => a + stages[id].hours, 0));
    }
  });
  return out;
}

/** Every figure the curve sets, with its band, for one part. */
function bandsOf(curve, part) {
  const out = [];
  for (const id of part.stages) {
    const t = curve.targetOf(id);
    out.push({ key: `${id} hours`, want: t.hours, lo: t.hours * (1 - part.band), hi: t.hours * (1 + part.band), unit: 'h' });
    if (t.index > 0) out.push({ key: `${id} jump`, want: part.growth, lo: part.growth ** curve.JUMP_LOW, hi: part.growth ** curve.JUMP_HIGH, unit: 'x' });
    out.push({ key: `${id} level`, want: t.level, lo: t.level - curve.LEVEL_BAND, hi: t.level + curve.LEVEL_BAND, unit: '' });
    out.push({ key: `${id} wait`, want: t.gap, lo: 0, hi: t.gap * curve.GAP_BAND, unit: 'min' });
    out.push({ key: `${id} longest wait`, want: null, lo: 0, hi: curve.LONGEST_GAP, unit: 'min' });
  }
  if (part.stages.length > 1) {
    const sum = part.stages.reduce((a, id) => a + curve.targetOf(id).hours, 0);
    out.push({ key: `${part.name.toLowerCase()} total`, want: sum, lo: sum * (1 - curve.TOTAL_BAND), hi: sum * (1 + curve.TOTAL_BAND), unit: 'h' });
  }
  return out;
}

const num = (x, unit) => (x === null || x === undefined ? '' : `${x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)}${unit === 'h' ? ' h' : unit === 'x' ? 'x' : unit === 'min' ? ' min' : ''}`);
const bandText = (b) => (b.lo > 0 ? `${num(b.lo, b.unit)} to ${num(b.hi, b.unit)}` : `under ${num(b.hi, b.unit)}`);

async function main() {
  const curve = await load(CURVE);
  const { CLASS_IDS } = await load(MODULE);
  const set = tuningSet();
  const classes = opt('class', CLASS_IDS.join(',')).split(',');
  const offset = +opt('offset', 0);
  const seeds = (n) => Array.from({ length: n }, (_, i) => offset + i + 1);
  const only = opt('only', '');
  const wins = opt('wins', null);
  const measured = opt('measured', null);
  if (classes.some((id) => !CLASS_IDS.includes(id)) || new Set(classes).size !== classes.length) throw new Error('Choose distinct, known classes.');
  if (!['', 'one', 'hunt'].includes(only) || (wins && only)) throw new Error('Choose --only one, --only hunt or --wins by itself.');
  if (flag('keep-misses') && (wins || only || measured || classes.length !== CLASS_IDS.length)) throw new Error('Keeping misses requires every class and every part, played.');

  // What the bot did, by class and figure: values seed by seed.
  // Every job played, as its class and stages (what `--json` keeps and `--measured` reads back).
  let played = [];
  const parts = wins ? ['moon'] : only === 'one' ? ['one'] : only === 'hunt' ? ['one', 'hunt'] : ['one', 'hunt', 'moon'];
  if (measured) played = JSON.parse(fs.readFileSync(measured, 'utf8')).filter((j) => classes.includes(j.classId));
  else {
    const moons = (won) => won.flatMap((w, win) => seeds(+opt('moons', 6)).map((seed) => ({ kind: 'moon', classId: w.classId, seed, win, set, save: w.save })));
    const playPart = async (jobs, label) => {
      const results = await playAll(__filename, jobs, label);
      results.forEach((r, i) => played.push({ kind: jobs[i].kind, classId: jobs[i].classId, seed: jobs[i].seed, win: jobs[i].win, stages: r.stages }));
      return results;
    };
    if (wins) await playPart(moons(JSON.parse(fs.readFileSync(wins, 'utf8')).filter((w) => classes.includes(w.classId))), 'set two');
    else {
      await playPart(classes.flatMap((classId) => seeds(+opt('seeds', 24)).map((seed) => ({ kind: 'one', classId, seed, set }))), 'set one');
      if (only !== 'one') {
        const hunt = classes.flatMap((classId) => seeds(+opt('hunts', 4)).map((seed) => ({ kind: 'hunt', classId, seed, set })));
        const hunted = await playPart(hunt, 'hunts');
        const won = hunted.flatMap((r, i) => (r.save ? [{ classId: hunt[i].classId, save: r.save }] : []));
        if (opt('keep-wins', null)) fs.writeFileSync(opt('keep-wins'), JSON.stringify(won));
        if (only !== 'hunt') await playPart(moons(won), 'set two');
      }
    }
    if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(played));
  }
  const now = figuresOf(curve, played, played);

  const known = fs.existsSync(KNOWN) ? JSON.parse(fs.readFileSync(KNOWN, 'utf8')) : {};
  const misses = {};
  let failed = 0;
  let unsure = 0;
  let held = 0;
  const lines = [];
  for (const part of curve.PARTS.filter((p) => parts.includes(p.id))) {
    const rows = [];
    for (const b of bandsOf(curve, part))
      for (const classId of classes) {
        const xs = now[classId]?.[b.key] ?? [];
        const name = `${classId} ${b.key}`;
        const k = known[name];
        if (!xs.length) {
          failed++;
          rows.push([classId, b.key, num(b.want, b.unit), bandText(b), 'not reached', '', 'MISS']);
          continue;
        }
        const s = spread(xs);
        const inBand = outside(s.at, b.lo, b.hi) === 0;
        const surelyOut = s.lo > b.hi || s.hi < b.lo;
        let verdict = inBand ? 'ok' : surelyOut ? 'MISS' : 'unsure';
        if (verdict === 'MISS') misses[name] = { at: Math.round(s.at * 1000) / 1000 };
        if (k) {
          // A known miss holds while it is not surely further off than when it was kept.
          const was = outside(k.at, b.lo, b.hi);
          const nearest = Math.min(outside(s.lo, b.lo, b.hi), outside(s.hi, b.lo, b.hi));
          if (verdict === 'ok') verdict = 'ok (known miss: drop it)';
          else if (nearest > was + 1e-9) verdict = `MISS, worse than known ${num(k.at, b.unit)}`;
          else verdict = `known miss (${num(k.at, b.unit)})`;
        }
        if (verdict.startsWith('MISS')) failed++;
        else if (verdict === 'unsure') unsure++;
        else if (verdict.startsWith('known')) held++;
        rows.push([classId, b.key, num(b.want, b.unit), bandText(b), num(s.at, b.unit), `${num(s.lo, b.unit)} to ${num(s.hi, b.unit)} (${s.n === s.of ? s.n : `${s.n} from ${s.of}`})`, verdict]);
      }
    lines.push(`\n## ${part.name}\n`, table(['Class', 'Figure', 'Target', 'Band', 'Median', '90% range (climbs)', ''], rows));
  }
  console.log(lines.join('\n'));
  if (flag('keep-misses')) {
    fs.writeFileSync(KNOWN, `${JSON.stringify(misses, null, 1)}\n`);
    console.log(`\n${Object.keys(misses).length} misses kept in ${KNOWN}.`);
    return;
  }
  console.log(`\n${failed ? `${failed} figures miss the pacing function.` : 'No figure misses the pacing function.'} ${held} known misses hold, ${unsure} unsure (outside the band, but within luck).`);
  if (failed) process.exit(1);
}
