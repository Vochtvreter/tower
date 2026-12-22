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
const { opt, tuningSet, load, run, fromRoot } = require('./lib.cjs');

async function main() {
  const { finalReport, ladderReport } = await load(fromRoot('scripts', 'final.ts'));
  const { CLASS_IDS } = await load(fromRoot('src', 'game', 'data.ts'));
  const set = tuningSet();
  const classes = opt('class', CLASS_IDS.join(',')).split(',');
  const ladder = opt('ladder', '');
  for (const classId of classes) {
    if (ladder) for (const hours of ladder.split(',')) console.log(`${ladderReport(set, classId, Number(opt('seeds', 2)), Number(opt('attempts', 20)), Number(hours))}\n`);
    else console.log(`${finalReport(set, classId, Number(opt('seeds', 2)), Number(opt('attempts', 20)))}\n`);
  }
}

run(main, 1);
