// The endgame grind measured: the balance bot clears the towers, then hunts the tainted, buys the Hunt's perks and
// tries the final boss, and this reports the hours to the win, when each phase and keystone came, and the waits
// between things to buy or reach (the grind rule: about every 20 minutes, a phase about every 5 hours, about 25
// earning hours in all). Use it to size the perks' prices (`PERK_*`, `TAINT_*`) and the boss's dials.
//
//   node scripts/hunt.cjs                          # every class, seed 1, up to 40 game hours
//   node scripts/hunt.cjs --class knight --seeds 3 --hours 60 --list
//   node scripts/hunt.cjs --set '{"PERK_COUNT":6}'
const { opt, flag, tuningSet, load, run, fromRoot } = require('./lib.cjs');

async function main() {
  const { huntReport } = await load(fromRoot('scripts', 'hunt.ts'));
  const { CLASS_IDS } = await load(fromRoot('src', 'game', 'data.ts'));
  const set = tuningSet();
  const classes = opt('class', CLASS_IDS.join(',')).split(',');
  for (const classId of classes) for (let seed = 1; seed <= Number(opt('seeds', 1)); seed++) console.log(`${huntReport(set, classId, seed, Number(opt('hours', 40)), flag('list'))}\n`);
}

run(main, 1);
