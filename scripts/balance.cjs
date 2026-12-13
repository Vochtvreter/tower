// Plays every class through every tower with the balance bot and checks the
// progression curve: does every seed clear, is there a wall, do the classes
// keep pace with each other, does the point split still matter?
//
//   npm run balance                        # 12 seeds, full split sweeps
//   npm run balance -- --seeds 30 --sweep dumps --md report.md
//   npm run balance -- --json before.json  # save, change something, then:
//   npm run balance -- --compare before.json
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
//   --climbs N      forecast climbs per split, skill purchase or power check
//                   (default 30)
//   --workers N     threads (default: one per core)
//   --md FILE       also write the report to FILE
//   --json FILE     save the figures, for a later --compare
//   --compare FILE  show how the figures moved since FILE
//
// The rules and the code live in src/game/progression.ts. Exits with 1 when a
// rule fails, so it can gate a change.
const fs = require('node:fs');
const { opt, WORKERS, load, workerScript, startPool, fromRoot } = require('./lib.cjs');

const MODULE = fromRoot('src', 'game', 'progression.ts');

/** One job of the report, played in a worker. */
function play(p, job) {
  p.overrideBotBoons(job.botBoons ?? null);
  if (job.kind === 'journey') return p.playJourney(job.classId, job.seed);
  if (job.kind === 'rift') return p.playJourney(job.classId, job.seed, undefined, true);
  if (job.kind === 'skills') return p.sweepSkills(job.checkpoint, job.climbs);
  if (job.kind === 'power') return p.sweepPower(job.entry, job.top, job.climbs);
  if (job.kind === 'boons') return p.sweepBoons(job.checkpoint, job.climbs);
  const splits = job.mode === 'dumps' ? [[1, 1, 1, 1], ...p.dumpSplits()] : p.quarterSplits();
  return p.sweepSplits(job.checkpoint, job.climbs, splits);
}

workerScript(MODULE, play, main);

function options() {
  return {
    seeds: +opt('--seeds', 12),
    classes: opt('--class', null)?.split(','),
    sweep: opt('--sweep', 'full'),
    skills: opt('--skills', 'on'),
    power: opt('--power', 'on'),
    boons: opt('--boons', 'on'),
    rift: opt('--rift', 'on'),
    riftSeeds: +opt('--rift-seeds', 3),
    botBoons: opt('--bot-boons', null),
    powerSeeds: +opt('--power-seeds', 3),
    climbs: +opt('--climbs', 30),
    workers: WORKERS,
    md: opt('--md', null),
    json: opt('--json', null),
    compare: opt('--compare', null),
  };
}

async function main() {
  const o = options();
  /** Shares of the bot's points in wisdom and luck (`--bot-boons`), sent with every job. */
  let botBoons = null;
  if (o.botBoons) {
    const [wisdom, luck] = o.botBoons.split(',').map(Number);
    if (![wisdom, luck].every((x) => x >= 0 && x <= 1)) throw new Error('--bot-boons takes two shares from 0 to 1, wisdom then luck: 0.2,0.1');
    botBoons = { wisdom, luck };
  }
  const p = await load(MODULE);
  const classIds = o.classes ?? p.CLASS_IDS;
  for (const id of classIds) if (!p.CLASS_IDS.includes(id)) throw new Error(`No class "${id}". Classes: ${p.CLASS_IDS.join(', ')}`);
  const started = Date.now();

  const pool = await startPool(__filename, Math.min(o.workers, o.seeds * classIds.length));
  const runAll = (jobs, label) => pool.run(jobs.map((job) => ({ ...job, botBoons })), label);

  const journeyJobs = classIds.flatMap((classId) => Array.from({ length: o.seeds }, (_, n) => ({ kind: 'journey', classId, seed: p.journeySeed(n) })));
  const journeys = await runAll(journeyJobs, 'journeys');

  let sweeps = [];
  if (o.sweep !== 'off') {
    const first = p.journeySeed(0);
    const sweepJobs = journeys.filter((j) => j.seed === first).flatMap((j) => j.checkpoints.map((checkpoint) => ({ kind: 'sweep', checkpoint, climbs: o.climbs, mode: o.sweep })));
    sweeps = await runAll(sweepJobs, 'split sweeps');
  }
  let skillSweeps = [];
  if (o.skills !== 'off') {
    const first = p.journeySeed(0);
    const skillJobs = journeys.filter((j) => j.seed === first).flatMap((j) => j.checkpoints.map((checkpoint) => ({ kind: 'skills', checkpoint, climbs: o.climbs })));
    skillSweeps = await runAll(skillJobs, 'skill sweeps');
  }
  const extras = { power: [] };
  if (o.sweep !== 'off' && o.seeds > 1) {
    // The rule that no stat does every job counts a second seed's checkpoints too: one seed's seven are few.
    const second = p.journeySeed(1);
    const dumpJobs = journeys.filter((j) => j.seed === second).flatMap((j) => j.checkpoints.map((checkpoint) => ({ kind: 'sweep', checkpoint, climbs: o.climbs, mode: 'dumps' })));
    extras.dumps = await runAll(dumpJobs, 'dump sweeps');
  }
  if (o.power !== 'off') {
    const powerJobs = p.powerJobs(journeys, o.powerSeeds).map(([entry, top]) => ({ kind: 'power', entry, top, climbs: o.climbs }));
    extras.power = await runAll(powerJobs, 'power checks');
  }
  if (o.rift !== 'off') {
    const riftJobs = classIds.flatMap((classId) => Array.from({ length: Math.min(o.seeds, o.riftSeeds) }, (_, n) => ({ kind: 'rift', classId, seed: p.journeySeed(n) })));
    extras.rift = await runAll(riftJobs, 'rift journeys');
  }
  if (o.boons !== 'off') {
    const first = p.journeySeed(0);
    const boonJobs = journeys.filter((j) => j.seed === first).flatMap((j) => j.checkpoints.map((checkpoint) => ({ kind: 'boons', checkpoint, climbs: o.climbs })));
    extras.boons = await runAll(boonJobs, 'wisdom and luck');
  }
  await pool.close();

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
