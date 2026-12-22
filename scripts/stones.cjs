// The Pentagram's stone farm measured with the balance bot: stones a game hour in each blood tower for a climber
// that has cleared them all, each tower's odds of a tier, and the stones and hours to a board of the top tier
// (docs/specs/blood-moon.md, B16). Getting to the win takes minutes: keep it with blood.cjs --save.
//
//   node scripts/blood.cjs --save win.json                 # once
//   node scripts/stones.cjs --from win.json                # every class in the file
//   node scripts/stones.cjs --from win.json --fill on       # how soon a new board fills, from the win
//   node scripts/stones.cjs --from win.json --class knight --hours 4 --boards 200 --set '{"STONE_TIER_UP":0.3}'
const fs = require('node:fs');
const { opt, tuningSet, load, run, fromRoot } = require('./lib.cjs');

async function main() {
  const { stoneReport, fillReport } = await load(fromRoot('scripts', 'stones.ts'));
  const from = opt('from', null);
  if (!from) throw new Error('Give a save at the win: --from win.json (made by blood.cjs --save win.json).');
  const only = opt('class', null);
  const saves = JSON.parse(fs.readFileSync(from, 'utf8')).filter((s) => !only || only.split(',').includes(s.classId ?? s.chars?.[s.playing]?.classId ?? ''));
  if (opt('fill', null) !== null) {
    for (const save of saves) console.log(fillReport(tuningSet(), save));
    return;
  }
  for (const save of saves) console.log(`${stoneReport(tuningSet(), save, Number(opt('hours', 2)), Number(opt('boards', 100)))}\n`);
}

run(main, 1);
