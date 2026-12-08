// The usefulness suite (docs/specs/usefulness.md): does everything a climber
// can buy have a use somewhere? Weighs every option (points in each stat, skill
// ranks and alterations, gear lines, tiers) in many situations along the
// bot's journeys and reports what has a use in none. Not pacing: that is
// `npm run balance`.
//
//   npm run usefulness                         # every class, the defaults below
//   npm run usefulness -- --class knight --goals depth --leans played
//   npm run usefulness -- --json before.json   # save, change something, then:
//   npm run usefulness -- --compare before.json
//   npm run usefulness -- --set try.json       # a tuning set over the dials, no source changed
//
// Options:
//   --class a,b    only these classes (default: every class)
//   --seeds N      journeys a class to take situations from (default 1)
//   --floors F     door, mid (two thirds up), top: the checkpoints of every
//                  tower (default door,mid,top)
//   --leans L      played, health, armor, power, speed: the climber's points
//                  as the bot placed them, or half in one stat (default all)
//   --goals G      depth, xp, gold (default all)
//   --bare on|off  also weigh each checkpoint with the climber's skill points
//                  unspent, for each goal (default on): what the bot learns
//                  first is otherwise never weighed
//   --climbs N     climbs a situation plays each option on at first (default
//                  30; an option luck cannot settle gets up to three times as many)
//   --set FILE     a tuning set (JSON, docs/tuning-suite.md) laid over the
//                  game's dials for the journeys and every weighing
//   --workers N    threads (default: one per core)
//   --md FILE      also write the report to FILE
//   --json FILE    save the weighings, for a later --compare
//   --compare FILE show how the verdicts moved since FILE
//
// Exits with 1 when something has no use anywhere.
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const GAME = path.join(__dirname, '..', 'src', 'game');

async function load() {
  const { runnerImport } = await import('vite');
  const [u, p, t] = await Promise.all(['usefulness.ts', 'progression.ts', 'tuning.ts'].map(async (f) => (await runnerImport(path.join(GAME, f))).module));
  return { u, p, t };
}

if (!isMainThread) {
  load().then(({ u, p, t }) => {
    parentPort.on('message', (job) => {
      t.applyTuning(job.tuning ?? {});
      if (job.kind === 'journey') parentPort.postMessage(p.playJourney(job.classId, job.seed));
      else parentPort.postMessage(u.weigh(job.situation, job.climbs));
    });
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
  const list = (name, dflt, allowed) => {
    const out = opt(name, dflt).split(',');
    for (const x of out) if (!allowed.includes(x)) throw new Error(`${name}: "${x}" is not one of ${allowed.join(', ')}`);
    return out;
  };
  return {
    classes: opt('--class', null)?.split(','),
    seeds: +opt('--seeds', 1),
    floors: list('--floors', 'door,mid,top', ['door', 'mid', 'top']),
    leans: list('--leans', 'played,health,armor,power,speed', ['played', 'health', 'armor', 'power', 'speed']),
    goals: list('--goals', 'depth,xp,gold', ['depth', 'xp', 'gold']),
    bare: list('--bare', 'on', ['on', 'off'])[0] === 'on',
    climbs: +opt('--climbs', 30),
    set: opt('--set', null),
    workers: +opt('--workers', os.availableParallelism?.() ?? os.cpus().length),
    md: opt('--md', null),
    json: opt('--json', null),
    compare: opt('--compare', null),
  };
}

/** Run jobs over a pool of workers, results in job order. */
async function runAll(jobs, workers, label) {
  const results = new Array(jobs.length);
  let next = 0;
  let done = 0;
  await Promise.all(
    workers.map(
      (w) =>
        new Promise((resolve, reject) => {
          const take = () => {
            if (next >= jobs.length) return resolve();
            const at = next++;
            w.once('message', (r) => {
              results[at] = r;
              process.stderr.write(`\r${label} ${++done}/${jobs.length}`);
              take();
            });
            w.postMessage(jobs[at]);
          };
          w.once('error', reject);
          take();
        }),
    ),
  );
  process.stderr.write('\n');
  return results;
}

async function main() {
  const o = options();
  const { u, p, t } = await load();
  const tuning = o.set ? JSON.parse(fs.readFileSync(o.set, 'utf8')) : {};
  t.applyTuning(tuning);
  const classIds = o.classes ?? p.CLASS_IDS;
  for (const id of classIds) if (!p.CLASS_IDS.includes(id)) throw new Error(`No class "${id}". Classes: ${p.CLASS_IDS.join(', ')}`);
  const started = Date.now();
  const workers = await Promise.all(
    Array.from({ length: Math.max(1, o.workers) }, () => new Promise((resolve) => {
      const w = new Worker(__filename);
      w.once('message', () => resolve(w));
    })),
  );

  const journeyJobs = classIds.flatMap((classId) => Array.from({ length: o.seeds }, (_, n) => ({ kind: 'journey', classId, seed: p.journeySeed(n), tuning })));
  const journeys = await runAll(journeyJobs, workers, 'journeys');
  // The checkpoints asked for: a tower's door (floor 0), two thirds up and its top.
  const wanted = (cp) => {
    const [mid, top] = p.checkpointFloors(cp.towerId);
    return (cp.floor === 0 && o.floors.includes('door')) || (cp.floor === mid && o.floors.includes('mid')) || (cp.floor === top && o.floors.includes('top'));
  };
  const points = journeys.flatMap((j) => [...j.entries, ...j.checkpoints]).filter(wanted);
  // The later towers take longest, so they go first and the pool stays busy to the end.
  const late = (s) => -u.TOWER_ORDER.indexOf(s.towerId);
  const situations = u.situationsOf(points, o.leans, o.goals, o.bare).sort((a, b) => late(a) - late(b));
  const weighings = await runAll(situations.map((situation) => ({ kind: 'weigh', situation, climbs: o.climbs, tuning })), workers, 'situations');
  await Promise.all(workers.map((w) => w.terminate()));

  let report = u.usefulnessReport(weighings);
  if (o.set) report = report.replace('\n\n', `\n\nWith the tuning set ${o.set} laid over the game's dials.\n\n`);
  if (o.compare) report += '\n\n' + u.compareUses(JSON.parse(fs.readFileSync(o.compare, 'utf8')).weighings, weighings);
  console.log(report);
  console.error(`\n${((Date.now() - started) / 1000).toFixed(0)}s`);
  if (o.md) fs.writeFileSync(o.md, report + '\n');
  if (o.json) fs.writeFileSync(o.json, JSON.stringify({ tuning, weighings }));
  process.exitCode = u.usefulnessFindings(weighings).length ? 1 : 0;
}
