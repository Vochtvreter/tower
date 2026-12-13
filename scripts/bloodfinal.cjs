// The Blood Moon's final boss measured with the balance bot (docs/specs/blood-final.md): what an attempt takes of
// the Unsealed Reborn's health at the Blood Needle's clear, and the hours of grinding the Blood Needle its fall
// takes, each with the whole Pentagram, with no pact bound, with no stone over tier III, and with an empty
// board. Getting to the Blood Needle's clear takes minutes, so keep it with --save and start from it with --from.
//
//   node scripts/bloodfinal.cjs --save doors.json            # every class, seed 1
//   node scripts/bloodfinal.cjs --from doors.json --hours 30
//   node scripts/bloodfinal.cjs --from doors.json --every 900 --tries on   # an attempt every 15 game minutes, each one listed
//   node scripts/bloodfinal.cjs --from doors.json --grind off --set '{"final.blood.hp":40}'
const fs = require('node:fs');
const { opt, tuningSet, load, run, fromRoot, table } = require('./lib.cjs');

async function main() {
  const { atTheDoor, attemptsFrom, grindFrom, MODES } = await load(fromRoot('scripts', 'bloodfinal.ts'));
  const { CLASS_IDS } = await load(fromRoot('src', 'game', 'data.ts'));
  const set = tuningSet();
  const from = opt('from', null);
  let saves = from ? JSON.parse(fs.readFileSync(from, 'utf8')) : null;
  if (!saves) {
    saves = [];
    for (const classId of opt('class', CLASS_IDS.join(',')).split(','))
      for (let seed = 1; seed <= Number(opt('seeds', 1)); seed++) {
        const save = atTheDoor(set, classId, seed);
        if (save) saves.push(save);
        else console.log(`${classId}, seed ${seed}: the bot did not clear the Blood Needle`);
      }
    const keep = opt('save', null);
    if (keep) fs.writeFileSync(keep, JSON.stringify(saves));
  }
  const modes = opt('modes', MODES.join(',')).split(',');
  const pct = (x) => `${Math.round(x * 100)}%`;
  console.log('## An attempt at the Blood Needle\'s clear (share of its health taken, share of attempts won)\n');
  const rows = saves.map((save) => {
    const a = attemptsFrom(set, save, Number(opt('attempts', 24)));
    return [save.classId, ...modes.map((m) => `${pct(a[m].share)} / ${pct(a[m].wins)}${m === 'full' ? ` (${a[m].pact})` : ''}`)];
  });
  console.log(table(['Class', ...modes], rows));
  if (opt('grind', 'on') === 'off') return;
  console.log('\n## Hours of the Blood Needle until it falls\n');
  for (const save of saves)
    for (const mode of modes) {
      const r = grindFrom(set, save, mode, Number(opt('hours', 30)), Number(opt('every', 1800)));
      console.log(`${r.classId} ${mode}: ${r.won ? `${r.hours} h` : 'not in the budget'}, level ${r.level}, ${r.attempts} attempts, the first took ${pct(r.first)}${opt('tries', 'off') === 'on' ? ` · ${r.tries.join(', ')}` : ''}`);
    }
}

run(main, 1);
