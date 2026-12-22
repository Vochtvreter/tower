# Treasure chests with loot tables

**Status: Building** (the owner's ask, 2026-12-13; branch `claude/project-thread-v0lxuh`).

## Why

The owner:

> Treasure chests should drop materials too: things that are needed in small
> quantities for certain upgrades or in alchemy. In the Blood Moon, stones drop
> from chests. Chests should have loot tables like enemies and bosses. And on
> rare occasions a chest can contain a bonus item. Do a balanced rework to
> include items dropping from chests, and chest-only items, and work those
> items into upgrades and alchemy and the Pentagram.

Until now a room's chest held gold only (six floor rewards).

## Requirements

- **C1 (must).** A chest is rolled on a loot table (`CHEST_TABLE` in
  `data/chests.ts`), row by row, by one owner (`openChest` in `chest.ts`), on
  the room's own luck after its fights, so no fight moves with it. What it
  held is left on the run (`run.chest`) for the room to show.
- **C2 (must).** Gold, always, as before (`CHEST_GOLD` floor rewards).
- **C3 (must).** Commons: one of its tower's commons, as many as
  `CHEST_COMMON_KILLS` (8) ordinary kills on that floor drop (the floor's
  weight, luck and a potion of plenty counted, `dropWeight`; a count past a
  whole number is a chance of one more, so a chest low in a tower often holds
  none). None on a hunt. Kills gave up the share: `DROP_COMMON` went from 4
  to 4.6, so a tower's commons in all are about what they were.
- **C4 (must).** Each tower has a material only its chests hold
  (`TOWER_MATS[tower].chest`: Sealing Wax, Antivenom, Whale Oil, Myrrh, Moon
  Prism; a twin for each blood tower). A chest holds one with chance
  `CHEST_ONLY` (a half, luck counted), and always after `CHEST_ONLY_DRY` (2)
  chests without.
- **C5 (must).** Under the Blood Moon a chest may hold a stone, at the chance
  of `CHEST_STONE_KILLS` (4) ordinary kills (halved from 8 after the owner found the Pentagram easy to fill: 8 added about a fifth to a tower's stones an hour), found through `dropStone`
  so whatever decides a stone's tier decides it here. Not every chest: the
  owner (2026-12-13), "stones shouldn't drop all the time, it's part of the
  grind". Kills' own chance is untouched.
- **C6 (must; the owner's choice on the card, 2026-12-13).** Raising a piece
  to a tower's tier takes `TIER_CHEST` (2) of that tower's chest material
  beside the boss's drop (`tierChest`, `tierPayable`; since 2026-12-19 no
  other tower's will do, `canPay`). A save from before (`CHEST_SINCE`) is given what
  the tiers of the towers it has cleared still take.
- **C7 (must).** The alchemist's upgrades (alchemy.md left them open):
  bellows, five levels, each making the still `BELLOWS_STEP` (15%) faster, the
  kth paid with `BELLOWS_CHEST` of the kth pale tower's chest material and
  `BELLOWS_GOLD` of that tower's band in gold; and a second and third still
  (`STILLS`: Whale Oil, then Moon Prisms). `buyUpgrade` in `alchemy.ts`.
- **C8 (must).** A recipe from chest materials: the Seeker's Philter (two
  Moon Prisms, Black Glass), a drink for drops (the owner's call, 2026-12-16):
  commons drop half again as often, and so do stones from kills (not chests,
  not bosses). Its words name stones only once the climber has a Pentagram. Chest materials can be researched.
- **C9 (must).** The Pentagram's chest-only item: the Moon Chisel, a bonus of
  the blood towers' chests, carves one shard of a stone on the board to the
  colour picked (`carve`), where dust only rerolls it.
- **C10 (must).** A bonus, with chance `CHEST_BONUS` (1 in 20), drawn from
  `CHEST_BONUSES` among what the climber can use: the tower's rare, a finished
  potion of a known recipe, a jackpot (`CHEST_JACKPOT` chests of gold more), a
  Moon Chisel (blood towers, with the Pentagram). Time away draws its bonuses
  from the sum of the chances its climbs' chests had (`Run.bonusChance`,
  `bonusesAway`), a jackpot left out since the climbs' gold holds it; the
  rest of a chest is in the climbs' gold, materials and stone chances already.
- **C11 (must).** The room shows it: the redesigned chest and its pop stay
  (PR 36), and what it held beside the gold rises over the gold's number, a
  line each (`chestLoot` in `render/effects.ts`).
- **C12 (must).** Every size is a ratio of a drop or price the game has, so
  the planned rescale carries the chests with it. The rift does not crave
  chest materials (`riftMats`).

## Open questions

- The bot does not buy the alchemist's upgrades (its alchemy spends only what
  nothing else wants). Recommendation: leave it, as with potions in set one.
- Meditation weighs a tier with its chest cost (a wait when short) but not
  the alchemist's upgrades. Recommendation: leave it; they change no climb.
- The pop shows a blood twin of a chest material with its pale picture (the
  canvas has no stain). Recommendation: bake stained sprites if it is noticed.

## Progress log

- 2026-12-13: C1 to C12 built with tests (`chest.test.ts`).
- 2026-12-13: measured. With one common in every chest (the first build, 12 kills' worth and at least one) `npm run
  balance` failed twice (the Needle's parity 1.54x; the Hunter's speed dump) and set one fell to 34.9 / 28.7 / 26.5
  hours (Knight / Spellwright / Hunter; main 34.9 / 31.9 / 31.0): every short climb opens the low chests, and one
  common each was about a third more commons in the Needle. With empty chests the branch plays exactly as main
  (`scripts/tune.cjs run`, same seeds). Settled: commons drop as kills do (`CHEST_COMMON_KILLS` 8, often none low
  down) and `DROP_COMMON` 4 to 4.6. `npm run balance`, 12 seeds: no rule fails, 35.4 / 29.6 / 29.4 hours (target
  27.5 to 46). The Spellwright's Needle stays about a tenth quicker (864 to 750 minutes): a chest's common is any of
  the tower's three, which eases the one she is short of. The tier's chest cost never held the bot back (the same
  hours with `TIER_CHEST` 0). Set two (`scripts/blood.cjs --from` the three saves at the win, one seed a class, where
  a tower moves by hours on luck): 85.7 / 77.5 / 50.7 hours on main, 79.5 / 81.9 / 52.6 here, every tower cleared.
- 2026-12-13 evening: main merged twice (save version 22; the boss's stone at `STONE_BOSS`). Stones an hour, Knight with every blood tower cleared, six hours a tower: with `CHEST_STONE_KILLS` 8 chests added about a fifth (Spire 63.5 to 76.5 on two hours), so it is 4: Spire 68.7 without chests and 76.0 with, Fangs 61.8 and 67.7, Beacon 38.8 and 42.2, Ziggurat 16.5 and 15.5, Needle 4.8 and 4.8. Set two, Knight, seeds 1 to 3: main 65.6 / 82.2 / 104.9 h, branch 95.4 / 90.2 / 64.2 h (the same with `TIER_CHEST` 0): luck moves a seed more than chests do.
