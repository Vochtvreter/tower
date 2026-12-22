// The Blood Moon's five towers measured with the balance bot (docs/specs/blood-moon.md, B4): it plays a climber
// through the first five towers and the final boss, then through the blood towers, and prints each one's game
// hours, level and gold. Getting to the win takes minutes, so keep it with --save and start from it with --from.
//
//   node scripts/blood.cjs                                  # every class, seed 1
//   node scripts/blood.cjs --class knight --save win.json   # keep the game at the win
//   node scripts/blood.cjs --from win.json --set '{"tower.bloodspire.hp":1.2}'
const fs = require('node:fs');
const { opt, tuningSet, load, run, fromRoot } = require('./lib.cjs');

async function main() {
  const { atTheWin, bloodReport } = await load(fromRoot('scripts', 'blood.ts'));
  const { CLASS_IDS } = await load(fromRoot('src', 'game', 'data.ts'));
  const set = tuningSet();
  const hours = Number(opt('hours', 60));
  const from = opt('from', null);
  let saves = from ? JSON.parse(fs.readFileSync(from, 'utf8')) : null;
  if (!saves) {
    saves = [];
    const classes = opt('class', CLASS_IDS.join(',')).split(',');
    for (const classId of classes)
      for (let seed = 1; seed <= Number(opt('seeds', 1)); seed++) {
        const save = atTheWin(set, classId, seed);
        if (save) saves.push(save);
        else console.log(`${classId}, seed ${seed}: the bot did not beat the final boss`);
      }
    const keep = opt('save', null);
    if (keep) fs.writeFileSync(keep, JSON.stringify(saves));
  }
  for (const save of saves) console.log(`${bloodReport(set, save, hours)}\n`);
}

run(main, 1);
