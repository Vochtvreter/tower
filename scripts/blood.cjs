// The Blood Moon's five towers measured with the balance bot (docs/specs/blood-moon.md, B4): it plays a climber
// through the first five towers and the final boss, then through the blood towers, and prints each one's game
// hours, level and gold. Getting to the win takes minutes, so keep it with --save and start from it with --from.
//
//   node scripts/blood.cjs                                  # every class, seed 1
//   node scripts/blood.cjs --class knight --save win.json   # keep the game at the win
//   node scripts/blood.cjs --from win.json --set '{"tower.bloodspire.hp":1.2}'
const fs = require('node:fs');
const path = require('node:path');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
}

async function main() {
  const { runnerImport } = await import('vite');
  const load = async (file) => (await runnerImport(path.join(__dirname, file))).module;
  const { atTheWin, bloodReport } = await load('blood.ts');
  const { CLASS_IDS } = await load('../src/game/data.ts');
  const given = arg('set', '{}');
  const set = JSON.parse(given.trim().startsWith('{') ? given : fs.readFileSync(given, 'utf8'));
  const hours = Number(arg('hours', 60));
  const from = arg('from', null);
  let saves = from ? JSON.parse(fs.readFileSync(from, 'utf8')) : null;
  if (!saves) {
    saves = [];
    const classes = arg('class', CLASS_IDS.join(',')).split(',');
    for (const classId of classes)
      for (let seed = 1; seed <= Number(arg('seeds', 1)); seed++) {
        const save = atTheWin(set, classId, seed);
        if (save) saves.push(save);
        else console.log(`${classId}, seed ${seed}: the bot did not beat the final boss`);
      }
    const keep = arg('save', null);
    if (keep) fs.writeFileSync(keep, JSON.stringify(saves));
  }
  for (const save of saves) console.log(`${bloodReport(set, save, hours)}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
