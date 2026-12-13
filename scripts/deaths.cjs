// Where climbs end in a tower: the balance bot plays each class up to the
// tower and through it, and every climb that fell is counted by its room and
// by what struck last. `npm run balance` says that a floor is a wall; this
// says which room and which monster. Look here first when a tower has a
// lump: the Beacon's were a visiting monster (Lantern Wraiths on floors 8-9,
// Spire Serpents on 3-4) that its dials could not move.
//
//   node scripts/deaths.cjs beacon                     # every class, 6 seeds
//   node scripts/deaths.cjs needle --class knight --seeds 12
//   node scripts/deaths.cjs beacon --set '{"tower.beacon.power":1}'
//
// Options:
//   --class a,b  only these classes (default: every class)
//   --seeds N    journeys per class (default 6; the balance report's seeds)
//   --set FILE   a tuning set (JSON, as scripts/tune.cjs takes) laid over the
//                dials, or the JSON itself
//
// One class at a time on one core: about ten seconds a seed for the Beacon,
// a minute for the Needle.
const { opt, tuningSet, load, run, fromRoot } = require('./lib.cjs');

async function main() {
  const tower = process.argv[2];
  const { deaths } = await load(fromRoot('scripts', 'deaths.ts'));
  const { TOWER_ORDER, CLASS_IDS } = await load(fromRoot('src', 'game', 'data.ts'));
  if (!TOWER_ORDER.includes(tower)) {
    console.error(`Name a tower: ${TOWER_ORDER.join(', ')}`);
    process.exit(2);
  }
  const set = tuningSet();
  const seeds = Number(opt('seeds', 6));
  for (const classId of opt('class', CLASS_IDS.join(',')).split(',')) {
    console.log(deaths(set, classId, seeds, tower));
    console.log();
  }
  process.exit(0);
}

run(main, 1);
