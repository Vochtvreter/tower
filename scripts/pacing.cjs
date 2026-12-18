// The pacing pins (the owner's rule before any retune of the game's numbers: the game must pace as it did): the
// balance bot plays the whole game and its pace is held against the figures kept in scripts/pacing/pins.json.
//
//   node scripts/pacing.cjs                      # play and check against the pins; exits with 1 when one is broken
//   node scripts/pacing.cjs --set retune.json    # the same with a tuning set laid over the dials
//   node scripts/pacing.cjs --record             # write the pins from the game as it is (only when the owner
//                                                # means the pacing to change)
//   --seeds 24 --hunts 4 --moons 6 --offset 0    # journeys through set one, hunts to the win, climbs of set two
//                                                # from each win, and which seeds (an offset plays other luck)
//   --only one|hunt                              # stop after set one, or after the hunt
//   --keep-wins wins.json, then --wins wins.json # keep the games at the win, and play set two alone from them
//
// A pin is the median over the seeds of one figure for one class, and how far it may move (`BANDS`): set one's
// hours a tower and the level it is left at, the hunt's hours, and the same for the blood towers, whose hours luck
// moves more (hence their wider band and their many climbs).
const fs = require('node:fs');
const { opt, flag, tuningSet, workerScript, playAll, median, table, fromRoot } = require('./lib.cjs');

const MODULE = fromRoot('scripts', 'pacing.ts');
const PINS = fromRoot('scripts', 'pacing', 'pins.json');
/** How far a figure may move from its pin, as a share of it, by the figure's last word and its part of the game. */
const BANDS = { one: { hours: 0.1, level: 0.05, total: 0.05 }, hunt: { hours: 0.15, level: 0.05 }, moon: { hours: 0.3, level: 0.05, total: 0.2 } };

workerScript(MODULE, (m, job) => m.pace(job), main);

/** The medians of the jobs' figures, by class and figure, with each part's total hours. */
function gather(into, kind, jobs, results) {
  const lists = {};
  results.forEach((r, i) => {
    const f = r.figures;
    // A part's total counts only a climber that got through all of it.
    const hours = Object.keys(f).filter((k) => k.endsWith(' hours') && kind !== 'hunt');
    if (hours.length === 5) f[`${kind === 'one' ? 'set one' : 'set two'} total`] = hours.reduce((a, k) => a + f[k], 0);
    for (const [k, v] of Object.entries(f)) ((lists[jobs[i].classId] ??= {})[k] ??= []).push(v);
  });
  for (const [classId, figures] of Object.entries(lists))
    for (const [k, xs] of Object.entries(figures)) {
      // A figure fewer than half the seeds reached (a tower not cleared) is no pin.
      const n = results.filter((_, i) => jobs[i].classId === classId).length;
      if (xs.length * 2 >= n) (into[classId] ??= {})[k] = { kind, at: Math.round(median(xs) * 1000) / 1000, seeds: xs.length, of: n };
    }
}

async function main() {
  const { load } = require('./lib.cjs');
  const { CLASS_IDS, SET_ONE_ORDER, SET_TWO_ORDER } = await load(MODULE);
  const set = tuningSet();
  const classes = opt('class', CLASS_IDS.join(',')).split(',');
  const offset = +opt('offset', 0);
  const seeds = (n) => Array.from({ length: n }, (_, i) => offset + i + 1);
  const only = opt('only', '');
  const now = {};

  // `--wins file` plays set two alone, from the games at the win kept there by `--keep-wins file` (for a change that
  // only the Blood Moon feels: set one and the hunt are then not played, and only set two's pins are checked).
  const wins = opt('wins', null);
  const moons = (won) => won.flatMap((w) => seeds(+opt('moons', 6)).map((seed) => ({ kind: 'moon', classId: w.classId, seed, set, save: w.save })));
  const record = flag('record');
  if (classes.some((id) => !CLASS_IDS.includes(id)) || new Set(classes).size !== classes.length) throw new Error('Choose distinct, known classes.');
  if (!['', 'one', 'hunt'].includes(only) || (wins && only)) throw new Error('Choose --only one, --only hunt or --wins by itself.');
  if (record && (wins || only || classes.length !== CLASS_IDS.length)) throw new Error('Recording requires every class and every stage. Use --json for a partial run.');

  const figures = (ids) => ids.flatMap((id) => [id + ' hours', id + ' level']);
  const required = {
    one: [...figures(SET_ONE_ORDER), 'set one total'],
    hunt: figures(['hunt']),
    moon: [...figures(SET_TWO_ORDER), 'set two total'],
  };
  const kinds = wins ? ['moon'] : only === 'one' ? ['one'] : only === 'hunt' ? ['one', 'hunt'] : Object.keys(required);
  function checkCoverage(data) {
    for (const id of classes) for (const kind of kinds) for (const key of required[kind]) {
      const pin = data[id]?.[key];
      if (pin?.kind !== kind || !Number.isFinite(pin.at) || pin.at <= 0) throw new Error('Missing or invalid pacing pin for ' + id + ' ' + key);
    }
  }
  const pins = record ? null : JSON.parse(fs.readFileSync(PINS, 'utf8'));
  if (pins) checkCoverage(pins);
  if (wins) {
    const moon = moons(JSON.parse(fs.readFileSync(wins, 'utf8')).filter((w) => classes.includes(w.classId)));
    gather(now, 'moon', moon, await playAll(__filename, moon, 'set two'));
  } else {
    const one = classes.flatMap((classId) => seeds(+opt('seeds', 24)).map((seed) => ({ kind: 'one', classId, seed, set })));
    gather(now, 'one', one, await playAll(__filename, one, 'set one'));
    if (only !== 'one') {
      const hunt = classes.flatMap((classId) => seeds(+opt('hunts', 4)).map((seed) => ({ kind: 'hunt', classId, seed, set })));
      const hunted = await playAll(__filename, hunt, 'hunts');
      gather(now, 'hunt', hunt, hunted);
      const won = hunted.flatMap((r, i) => (r.save ? [{ classId: hunt[i].classId, save: r.save }] : []));
      const keep = opt('keep-wins', null);
      if (keep) fs.writeFileSync(keep, JSON.stringify(won));
      if (only !== 'hunt') {
        const moon = moons(won);
        gather(now, 'moon', moon, await playAll(__filename, moon, 'set two'));
      }
    }
  }

  if (record) {
    checkCoverage(now);
    fs.mkdirSync(fromRoot('scripts', 'pacing'), { recursive: true });
    fs.writeFileSync(PINS, `${JSON.stringify(now, null, 1)}\n`);
    console.log(`Pins written to ${PINS}.`);
    return;
  }
  const json = opt('json', null);
  if (json) fs.writeFileSync(json, JSON.stringify(now, null, 1));
  const rows = [];
  let broken = 0;
  for (const classId of classes)
    for (const [k, pin] of Object.entries(pins[classId] ?? {})) {
      if (only && (pin.kind === 'moon' || (only === 'one' && pin.kind === 'hunt'))) continue;
      if (wins && pin.kind !== 'moon') continue;
      const band = BANDS[pin.kind][k.split(' ').pop()];
      const got = now[classId]?.[k];
      const moved = got ? got.at / pin.at - 1 : NaN;
      const ok = got && Math.abs(moved) <= band;
      if (!ok) broken++;
      rows.push([classId, k, pin.at, got ? got.at : 'not reached', got ? `${moved >= 0 ? '+' : ''}${(moved * 100).toFixed(1)}%` : '-', `±${band * 100}%`, ok ? 'ok' : 'BROKEN']);
    }
  if (!rows.length) throw new Error('No pacing pins were checked.');
  console.log(table(['Class', 'Figure', 'Pin', 'Now', 'Moved', 'May move', ''], rows));
  console.log(broken ? `\n${broken} pins broken.` : `\nAll ${rows.length} pins hold.`);
  if (broken) process.exit(1);
}
