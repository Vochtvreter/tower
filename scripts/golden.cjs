// Fingerprints of how the game plays, to check that a refactor changed nothing (docs/refactoring.md, "How a step
// is checked"): each class's balance-bot journey on the first seed, a forecast of 20 climbs from each of its
// checkpoints and climbs stepped at 60 frames a second from them, each hashed. Save them before a change and
// check them after; every hash must match.
//
//   node scripts/golden.cjs --out before.json      # before the change
//   node scripts/golden.cjs --check before.json    # after it: exits with 1 on any difference
//
// Options: --towers N (of the first set, default 5), --climbs N (stepped climbs a checkpoint, default 2),
// --class a,b, --saves a.json,b.json (saves to fingerprint as well; default the blood towers' doors in
// scripts/golden/, since the bot's journeys play the first set only), --workers N.
const fs = require('node:fs');
const path = require('node:path');
const { opt, WORKERS, workerScript, playAll, load, fromRoot } = require('./lib.cjs');

const MODULE = fromRoot('scripts', 'golden.ts');

workerScript(MODULE, (m, job) => (job.save ? m.goldenAt(job.name, job.save, job.climbs) : m.golden(job.classId, job.towers, job.climbs)), main);

async function main() {
  const m = await load(MODULE);
  const classes = opt('class', m.CLASS_IDS.join(',')).split(',');
  const climbs = +opt('climbs', 2);
  const jobs = classes.map((classId) => ({ classId, towers: +opt('towers', 5), climbs }));
  for (const file of opt('saves', fs.readdirSync(fromRoot('scripts', 'golden')).map((f) => fromRoot('scripts', 'golden', f)).join(',')).split(',').filter(Boolean)) jobs.push({ name: path.basename(file, '.json'), save: fs.readFileSync(file, 'utf8'), climbs });
  const prints = Object.assign({}, ...(await playAll(__filename, jobs, 'fingerprints', WORKERS)));
  const out = opt('out');
  if (out) fs.writeFileSync(out, JSON.stringify(prints, null, 1) + '\n');
  const check = opt('check');
  if (!check) return console.log(`${Object.keys(prints).length} fingerprints${out ? ` saved to ${out}` : ''}.`);
  const before = JSON.parse(fs.readFileSync(check, 'utf8'));
  const keys = [...new Set([...Object.keys(before), ...Object.keys(prints)])];
  const changed = keys.filter((k) => before[k] !== prints[k]);
  for (const k of changed) console.log(`${k}: ${before[k] ?? 'missing'} → ${prints[k] ?? 'missing'}`);
  console.log(changed.length ? `${changed.length} of ${keys.length} fingerprints changed.` : `All ${keys.length} fingerprints match.`);
  process.exitCode = changed.length ? 1 : 0;
}
