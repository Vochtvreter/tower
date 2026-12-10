// The final boss measured (docs/specs/final-boss.md, F16): the balance bot
// plays each class through the five towers, and the climber it ends with is
// forecast against the boss as it is, fully geared, with the Hunt's whole
// tree, with the keystones alone, and with each keystone left out. Use it to
// size the boss's dials (`FINAL_*`, `TOLL_*`, `final.boss.*`) and the perks'.
//
//   node scripts/final.cjs                         # every class, 2 seeds
//   node scripts/final.cjs --class knight --seeds 6 --attempts 30
//   node scripts/final.cjs --set '{"FINAL_DEPTH":55}'
//   node scripts/final.cjs --ladder 5,15           # the ladder: after 5 and 15 hours of hunting, with the first k keystones
//
// A seed takes about two minutes: the bot climbs all five towers first.
const fs = require('node:fs');
const path = require('node:path');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
}

async function main() {
  const { runnerImport } = await import('vite');
  const load = async (file) => (await runnerImport(path.join(__dirname, file))).module;
  const { finalReport, ladderReport } = await load('final.ts');
  const { CLASS_IDS } = await load('../src/game/data.ts');
  const given = arg('set', '{}');
  const set = JSON.parse(given.trim().startsWith('{') ? given : fs.readFileSync(given, 'utf8'));
  const classes = arg('class', CLASS_IDS.join(',')).split(',');
  const ladder = arg('ladder', '');
  for (const classId of classes) {
    if (ladder) for (const hours of ladder.split(',')) console.log(`${ladderReport(set, classId, Number(arg('seeds', 2)), Number(arg('attempts', 20)), Number(hours))}\n`);
    else console.log(`${finalReport(set, classId, Number(arg('seeds', 2)), Number(arg('attempts', 20)))}\n`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
