// Plays every class through every tower with the balance bot and checks the
// progression curve: does every seed clear, is there a wall, do the classes
// keep pace with each other, does the point split still matter?
//
//   npm run balance                        # 12 seeds, full split sweeps
//   npm run balance -- --seeds 30 --sweep dumps --md report.md
//   npm run balance -- --json before.json  # save, change something, then:
//   npm run balance -- --compare before.json
//   npm run audit                          # only the meditation audit (--meditate only)
//
// Options:
//   --seeds N       journeys per class (default 12)
//   --class a,b     only these classes (default: every class in CLASSES)
//   --sweep MODE    full: every split in quarters (35 per checkpoint, the
//                   slow part); dumps: even and the four single-stat dumps;
//                   off: no sweeps (default full)
//   --skills on|off one more thing bought with skill points (a rank in each
//                   skill, each alteration not learned), at the same
//                   checkpoints (default on)
//   --power on|off  where each tower's progress comes from: its levels or its
//                   gear (default on; the first --power-seeds journeys, 3)
//   --rift on|off   the first --rift-seeds journeys (3) again with the bot
//                   feeding the rift and running its warps at 4x: game and
//                   real minutes, warps and what was fed (default on)
//   --boons on|off  wisdom and luck at the same checkpoints: none, a sixth, a
//                   third and every point in each (default on)
//   --bot-boons W,L the bot puts these shares of its points in wisdom and
//                   luck (e.g. 0.2,0.1; default none, as the pacing is
//                   tuned): what they would do to the curves if players use them
//   --meditate MODE on: also run meditation's planner at every tower's door,
//                   two thirds up and its top, on the first --meditate-seeds
//                   journeys (2), and report what it never picks
//                   (src/game/audit.ts); only: that and nothing else (plays
//                   only those journeys); off (default: it is the slow part)
//   --meditate-goals G   the goals to meditate for (default depth,xp)
//   --meditate-scale X   how deeply, as a share of the usual climbs (default
//                   1, as the meditation screen; 0.5 is twice as quick)
//   --climbs N      forecast climbs per split, skill purchase or power check
//                   (default 30)
//   --workers N     threads (default: one per core)
//   --md FILE       also write the report to FILE
//   --json FILE     save the figures, for a later --compare
//   --compare FILE  show how the figures moved since FILE
//
// The rules and the code live in src/game/progression.ts. Exits with 1 when a
// rule fails, so it can gate a change.
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const MODULE = path.join(__dirname, '..', 'src', 'game', 'progression.ts');
/** Shares of the bot's points in wisdom and luck (`--bot-boons`), sent with every job. */
let BOT_BOONS = null;

async function load() {
  const { runnerImport } = await import('vite');
  return (await runnerImport(MODULE)).module;
}

if (!isMainThread) {
  load().then((p) => {
    parentPort.on('message', (job) => {
      p.overrideBotBoons(job.botBoons ?? null);
      if (job.kind === 'journey') parentPort.postMessage(p.playJourney(job.classId, job.seed));
      else if (job.kind === 'rift') parentPort.postMessage(p.playJourney(job.classId, job.seed, undefined, true));
      else if (job.kind === 'skills') parentPort.postMessage(p.sweepSkills(job.checkpoint, job.climbs));
      else if (job.kind === 'power') parentPort.postMessage(p.sweepPower(job.entry, job.top, job.climbs));
      else if (job.kind === 'boons') parentPort.postMessage(p.sweepBoons(job.checkpoint, job.climbs));
      else if (job.kind === 'meditate') parentPort.postMessage(p.auditCheckpoint(job.checkpoint, job.goal, job.scale));
      else {
        const splits = job.mode === 'dumps' ? [[1, 1, 1, 1], ...p.dumpSplits()] : p.quarterSplits();
        parentPort.postMessage(p.sweepSplits(job.checkpoint, job.climbs, splits));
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

function options() {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : dflt;
  };
  const meditate = opt('--meditate', 'off');
  if (!['on', 'off', 'only'].includes(meditate)) throw new Error('--meditate takes on, off or only');
  const only = meditate === 'only';
  const meditateSeeds = +opt('--meditate-seeds', 2);
  // With --meditate only, everything else is off and only the journeys meditation starts from are played.
  const off = (name, dflt) => (only ? 'off' : opt(name, dflt));
  return {
    meditate,
    meditateSeeds,
    meditateGoals: opt('--meditate-goals', 'depth,xp').split(','),
    meditateScale: +opt('--meditate-scale', 1),
    seeds: only ? meditateSeeds : +opt('--seeds', 12),
    classes: opt('--class', null)?.split(','),
    sweep: off('--sweep', 'full'),
    skills: off('--skills', 'on'),
    power: off('--power', 'on'),
    boons: off('--boons', 'on'),
    rift: off('--rift', 'on'),
    riftSeeds: +opt('--rift-seeds', 3),
    botBoons: opt('--bot-boons', null),
    powerSeeds: +opt('--power-seeds', 3),
    climbs: +opt('--climbs', 30),
    workers: +opt('--workers', os.availableParallelism?.() ?? os.cpus().length),
    md: opt('--md', null),
    json: opt('--json', null),
    compare: opt('--compare', null),
  };
}

/** Run jobs over a pool of workers, results in job order. */
async function runAll(jobs, workers, onDone) {
  const results = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    workers.map(
      (w) =>
        new Promise((resolve, reject) => {
          const take = () => {
            if (next >= jobs.length) return resolve();
            const at = next++;
            w.once('message', (r) => {
              results[at] = r;
              onDone();
              take();
            });
            w.postMessage({ ...jobs[at], botBoons: BOT_BOONS });
          };
          w.once('error', reject);
          take();
        }),
    ),
  );
  return results;
}

async function main() {
  const o = options();
  if (o.botBoons) {
    const [wisdom, luck] = o.botBoons.split(',').map(Number);
    if (![wisdom, luck].every((x) => x >= 0 && x <= 1)) throw new Error('--bot-boons takes two shares from 0 to 1, wisdom then luck: 0.2,0.1');
    BOT_BOONS = { wisdom, luck };
  }
  const p = await load();
  const classIds = o.classes ?? p.CLASS_IDS;
  for (const id of classIds) if (!p.CLASS_IDS.includes(id)) throw new Error(`No class "${id}". Classes: ${p.CLASS_IDS.join(', ')}`);
  const started = Date.now();

  // Every core: the sweeps and meditation after the journeys have many more jobs than there are journeys.
  const count = Math.max(1, o.workers);
  const workers = await Promise.all(
    Array.from({ length: count }, () => new Promise((resolve) => {
      const w = new Worker(__filename);
      w.once('message', () => resolve(w));
    })),
  );
  const progress = (label, total) => {
    let done = 0;
    return () => process.stderr.write(`\r${label} ${++done}/${total}`);
  };

  const journeyJobs = classIds.flatMap((classId) => Array.from({ length: o.seeds }, (_, n) => ({ kind: 'journey', classId, seed: p.journeySeed(n) })));
  const journeys = await runAll(journeyJobs, workers, progress('journeys', journeyJobs.length));
  process.stderr.write('\n');

  let sweeps = [];
  if (o.sweep !== 'off') {
    const first = p.journeySeed(0);
    const sweepJobs = journeys.filter((j) => j.seed === first).flatMap((j) => j.checkpoints.map((checkpoint) => ({ kind: 'sweep', checkpoint, climbs: o.climbs, mode: o.sweep })));
    sweeps = await runAll(sweepJobs, workers, progress('split sweeps', sweepJobs.length));
    process.stderr.write('\n');
  }
  let skillSweeps = [];
  if (o.skills !== 'off') {
    const first = p.journeySeed(0);
    const skillJobs = journeys.filter((j) => j.seed === first).flatMap((j) => j.checkpoints.map((checkpoint) => ({ kind: 'skills', checkpoint, climbs: o.climbs })));
    skillSweeps = await runAll(skillJobs, workers, progress('skill sweeps', skillJobs.length));
    process.stderr.write('\n');
  }
  const extras = { power: [] };
  if (o.power !== 'off') {
    const powerJobs = p.powerJobs(journeys, o.powerSeeds).map(([entry, top]) => ({ kind: 'power', entry, top, climbs: o.climbs }));
    extras.power = await runAll(powerJobs, workers, progress('power checks', powerJobs.length));
    process.stderr.write('\n');
  }
  if (o.rift !== 'off') {
    const riftJobs = classIds.flatMap((classId) => Array.from({ length: Math.min(o.seeds, o.riftSeeds) }, (_, n) => ({ kind: 'rift', classId, seed: p.journeySeed(n) })));
    extras.rift = await runAll(riftJobs, workers, progress('rift journeys', riftJobs.length));
    process.stderr.write('\n');
  }
  if (o.boons !== 'off') {
    const first = p.journeySeed(0);
    const boonJobs = journeys.filter((j) => j.seed === first).flatMap((j) => j.checkpoints.map((checkpoint) => ({ kind: 'boons', checkpoint, climbs: o.climbs })));
    extras.boons = await runAll(boonJobs, workers, progress('wisdom and luck', boonJobs.length));
    process.stderr.write('\n');
  }
  if (o.meditate !== 'off') {
    for (const goal of o.meditateGoals) if (!['depth', 'xp', 'gold'].includes(goal)) throw new Error(`No goal "${goal}": depth, xp or gold`);
    const seeds = Array.from({ length: Math.min(o.seeds, o.meditateSeeds) }, (_, n) => p.journeySeed(n));
    // The later towers take longest to meditate in, so they go first and the pool stays busy to the end.
    const late = (cp) => -p.TOWER_ORDER.indexOf(cp.towerId);
    const points = journeys.filter((j) => seeds.includes(j.seed)).flatMap((j) => [...j.entries, ...j.checkpoints]).sort((a, b) => late(a) - late(b));
    const auditJobs = points.flatMap((checkpoint) => o.meditateGoals.map((goal) => ({ kind: 'meditate', checkpoint, goal, scale: o.meditateScale })));
    extras.audits = await runAll(auditJobs, workers, progress('meditation audit', auditJobs.length));
    process.stderr.write('\n');
  }
  await Promise.all(workers.map((w) => w.terminate()));

  if (o.meditate === 'only') {
    const findings = p.progressionChecks([], [], classIds, [], { audits: extras.audits }).filter((f) => f.topic === 'audit');
    const lines = ['# Meditation audit', '', `## Findings: ${findings.length} to look at`, '', ...(findings.length ? findings.map((f) => `- **${f.level}** ${f.text}`) : ['Nothing to report.']), '', p.auditReport(extras.audits)];
    const report = lines.join('\n');
    console.log(report);
    console.error(`\n${((Date.now() - started) / 1000).toFixed(0)}s`);
    if (o.md) fs.writeFileSync(o.md, report + '\n');
    if (o.json) fs.writeFileSync(o.json, JSON.stringify({ audits: extras.audits, findings }));
    return;
  }

  const findings = p.progressionChecks(journeys, sweeps, classIds, skillSweeps, extras);
  let report = p.progressionReport(journeys, sweeps, findings, skillSweeps, extras);
  const data = p.reportData(journeys, sweeps, findings, skillSweeps, extras);
  if (o.compare) report += '\n\n' + p.compareReports(JSON.parse(fs.readFileSync(o.compare, 'utf8')), data);
  console.log(report);
  console.error(`\n${((Date.now() - started) / 1000).toFixed(0)}s`);
  if (o.md) fs.writeFileSync(o.md, report + '\n');
  if (o.json) fs.writeFileSync(o.json, JSON.stringify(data));
  process.exitCode = findings.some((f) => f.level === 'fail') ? 1 : 0;
}
