// The endgame grind measured: the balance bot clears the towers, then hunts the tainted, buys the Hunt's perks and
// tries the final boss, and this reports the hours to the win, when each phase and keystone came, and the waits
// between things to buy or reach (the grind rule: about every 20 minutes, a phase about every 5 hours, about 25
// earning hours in all). Use it to size the perks' prices (`PERK_*`, `TAINT_*`) and the boss's dials.
//
//   node scripts/hunt.cjs                          # every class, seed 1, up to 40 game hours
//   node scripts/hunt.cjs --class knight --seeds 3 --hours 60 --list
//   node scripts/hunt.cjs --set '{"PERK_COUNT":6}'
const fs = require('node:fs');
const path = require('node:path');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
}

async function main() {
  const { runnerImport } = await import('vite');
  const load = async (file) => (await runnerImport(path.join(__dirname, file))).module;
  const { huntReport } = await load('hunt.ts');
  const { CLASS_IDS } = await load('../src/game/data.ts');
  const given = arg('set', '{}');
  const set = JSON.parse(given.trim().startsWith('{') ? given : fs.readFileSync(given, 'utf8'));
  const classes = arg('class', CLASS_IDS.join(',')).split(',');
  for (const classId of classes) for (let seed = 1; seed <= Number(arg('seeds', 1)); seed++) console.log(`${huntReport(set, classId, seed, Number(arg('hours', 40)), process.argv.includes('--list'))}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
