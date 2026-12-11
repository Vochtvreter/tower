// Items measured (docs/specs/items.md): the balance bot plays every tower with its items left in the bag
// (the pinned pacing) and again using the best of them for their buffs, and this reports the items found by rarity at
// the end of each tower, the share of climbers who have found one, and how much sooner the towers fall
// with items used. Rerun it after changing the rarities, the items or the drop tables (`data/items.ts`).
//
//   node scripts/items.cjs                       # every class, 4 seeds
//   node scripts/items.cjs --class knight --seeds 8 --hunt 10
//   node scripts/items.cjs --set '{"rarity.common.every":2000}'
const fs = require('node:fs');
const path = require('node:path');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
}

async function main() {
  const { runnerImport } = await import('vite');
  const load = async (file) => (await runnerImport(path.join(__dirname, file))).module;
  const { itemsReport } = await load('items.ts');
  const { CLASS_IDS } = await load('../src/game/data.ts');
  const given = arg('set', '{}');
  const set = JSON.parse(given.trim().startsWith('{') ? given : fs.readFileSync(given, 'utf8'));
  const classes = arg('class', CLASS_IDS.join(',')).split(',');
  console.log(itemsReport(set, classes, Number(arg('seeds', 4)), Number(arg('hunt', 0))));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
