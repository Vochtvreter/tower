# Items

**Status: Building** (built 2026-12-11; items are consumables with a timed
buff, see "Consumables"; waiting on the owner's review).

## Why

The owner asked for another layer of progression for the first set
(2026-12-11): players occasionally find items, items have rarity tiers and
drop from certain monster levels, every monster has a drop table, a kill is
rolled for the rarest item first and down the ladder to no item at all, any
drop is very rare at the start, luck counts towards drops, the items help the
climber towards particular goals without ruining the balance (the request
said "not useful"; read as "not useless": they must matter), and items can
now and then be fed to the time warp.

## Words

- **Item**: a thing a monster drops that the climber can **use** for a
  timed **buff**. It has an
  **item** (what it is: Whetstone) and a **rarity** (how rare and how strong:
  Rare). Held, and its buff kept, by its key, `whetstone.rare`.
- **Rarity**: Common, Uncommon, Rare, Epic, Legendary.
- **Monster level**: the depth a monster fights at (`floorDepth`; a tainted
  one `TAINT_DEPTH` deeper). 1 on the Spire's first floor, about 55 at the
  Needle's top.
- **Drop table**: the items a monster can drop (`ITEM_DROPS`).
- **Place**: room for one item's buff to run.

## Requirements

- **I1** (must) Every monster has a drop table of items (`ITEM_DROPS`, keyed
  by `EnemyType`, so a new monster without one does not compile).
- **I2** (must) A kill is rolled for the rarest rarity first, then each less
  rare one, down to no item (`rollItem`). A rarity that comes up drops one
  item of the monster's table, each as likely.
- **I3** (must) A rarity drops only from a monster of at least its level
  (`RARITY[r].from`: Uncommon 5, Rare 12, Epic 24, Legendary 40).
- **I4** (must) Any drop is very rare at the start: under one kill in a
  thousand on the Spire's first floor (tested), about one or two items in
  the whole first tower (measured).
- **I5** (must) Luck makes items likelier, by the same bonus it gives
  materials (`boonOf(c, 'luck')`). So do deeper monsters (`ITEM_FIND_GROWTH`
  a level), elites (`ITEM_ELITE`), bosses (`ITEM_BOSS`) and a Magpie's Eye's
  buff. Away past the full window, the chances fall with the earnings.
- **I6** (must) Items help towards a goal each: a share more health, armor,
  power or speed (deeper), experience, gold, materials, items, or tainted
  monsters on a hunt (the final boss). A rarer one does more
  (`RARITY[r].size`: 1, 1.75, 2.75, 4, 6 times a Common).
- **I7** (must) Items must not carry a tower: the bot using its best finds
  clears the five towers a few percent sooner, no tower more than about 10%
  (measured below).
- **I8** (must) An item drop never moves the climb: items have their own dice
  (`c.items.seed`), so the pinned pacing, forecasts and meditation play as
  without items (tested: a climber with other item dice climbs the same).
- **I9** (must) Now and then the rift craves an item from the bag
  (`ITEM_CRAVE`, 30% of new cravings while one is spare), filling the
  gauge by its rarity (`RARITY[r].fill`: 4 to 40%). The rift's rest after a
  craving still caps the gauge at about one fill in twelve hours.
- **I10** (replaced by C3) Places: one at the start, one more for every two
  towers cleared, three at most (`itemSlots`), now for buffs running.
- **I11** (must) Items are each climber's own, saved with it (version 20),
  and an older save starts with none.
- **I12** (should) Time the game did not play through pays items at the odds
  its kills had (`g.odds`, `payAbsence`), so closing the game is no better or
  worse than leaving it open.
- **I13** (replaced by C8) No pick-best in the UI.

## The items

| Item | Does | Common | Legendary | For |
|---|---|---|---|---|
| Ember Heart | health | +9% | +54% | deeper |
| Tortoise Shell | armor | +9% | +54% | deeper |
| Whetstone | power | +9% | +54% | deeper |
| Quickfeather | speed | +6% | +36% | deeper |
| Scholar's Quill | experience | +12% | +72% | experience a minute |
| Miser's Purse | gold (kills and floor reward) | +12% | +72% | gold a minute |
| Scavenger's Hook | chance of materials | +24% | +144% | farming the gear |
| Magpie's Eye | chance of items | +30% | +180% | more items |
| Hunter's Lure | chance a monster on a hunt is tainted | +24% | +144% | the Hunt, the final boss |

A stat item's share is on the stat's whole total, after points: a Common is
worth about four points while it runs, a Legendary about 27. The sizes are
three times what worn items had (twice for the Magpie's Eye, which finds
more of itself): a buff that runs an hour has to be felt in that hour. Experience and gold
add to wisdom and luck's bonuses (up to 25% each).

## Rarities

| Rarity | One kill in, at level 1 | From level | Size | Rift fill |
|---|---|---|---|---|
| Common | 2,500 | 1 | 1 | 4% |
| Uncommon | 7,000 | 5 | 1.75 | 8% |
| Rare | 18,000 | 12 | 2.75 | 14% |
| Epic | 45,000 | 24 | 4 | 24% |
| Legendary | 150,000 | 40 | 6 | 40% |

Every level adds 10% to the chances (`ITEM_FIND_GROWTH`): a level-12 monster
drops twice as often as a level-1 one, a level-55 one six times as often.
Elites three times, bosses ten. Every number is a dial (family `item`:
`ITEM_*`, `item.<id>`, `rarity.<rarity>.<field>`).

## Where it is in the code

- `src/game/data/items.ts`: rarities, items, drop tables, dials.
- `src/game/items.ts`: names, places and buffs (`consumeItem`, `tickBuffs`), `itemBonus`, the roll.
- Effects land in `workOutStats` (stats; the running buffs are in `inputsOf`),
  `gainXp` (experience), `enemyDies` and `finishRun` (gold), `dropMaterials`
  (materials) and `spawnRoom` (taint).
- `src/game/rift.ts`: item cravings (`cravedItem`, `itemCraving`).
- `src/game/forecast.ts` (`g.odds`, `Tally.items`) and `absence.ts`.
- UI: `src/ui/UpgradesItems.tsx` (the Items page, shown with the first
  find), `src/ui/itemArt.ts` (icons, rarity colours), the gate card's Items
  row, the rift's craving row, the away notice, the chores.
- `scripts/items.cjs` measures them.

## Measured (2026-12-11, `node scripts/items.cjs --seeds 12`, both classes)

Items found by the end of each tower, mean a climber:

| Tower | Common | Uncommon | Rare | Epic | Legendary | Any | Has one |
|---|---|---|---|---|---|---|---|
| The Crooked Spire | 1.3 | 0.1 | 0 | 0 | 0 | 1.4 | 88% |
| The Twin Fangs | 3.5 | 1.3 | 0.2 | 0 | 0 | 4.9 | 100% |
| The Drowned Beacon | 4.9 | 2.1 | 0.4 | 0 | 0 | 7.5 | 100% |
| The Hanging Ziggurat | 11 | 4.3 | 1.4 | 0.4 | 0 | 17.1 | 100% |
| The Starless Needle | 17.8 | 6.6 | 2.4 | 0.7 | 0.1 | 27.5 | 100% |

Then 20 hours of hunting (2 seeds a class): about 23 Common, 7 Uncommon,
3 Rare, 1.3 Epic and 0.5 Legendary more, so the grind is where the best
items turn up.

Game hours a tower takes, the bot leaving its items in the bag (the game's
pinned pacing) and using the best of them for their buffs (its rule of
thumb, `ITEM_WORTH` in `bot.ts`, keeping each going from the bag), at the
sizes in "The items":

| Tower | In the bag | Used | Change |
|---|---|---|---|
| The Crooked Spire | 1.81 | 1.72 | -4.9% |
| The Twin Fangs | 3.02 | 2.88 | -4.4% |
| The Drowned Beacon | 4.99 | 4.80 | -3.7% |
| The Hanging Ziggurat | 9.54 | 8.84 | -7.4% |
| The Starless Needle | 15.00 | 15.24 | +1.6% |
| All | 34.35 | 33.49 | -2.5% |

At the worn items' sizes (a third of these) the buffs moved nothing beyond
luck (-0.2% in all): an hour of +3% is not felt, so the sizes were tripled.
The Needle's +1.6% is luck between journeys (12 seeds); judge a change on
more.

## Open questions

- **"Not useful".** Read as "not useless": items matter (up to about 10% off
  a tower) without carrying one. If the owner meant items should be a
  collection with no effect, set every `item.<id>` to 0.
- **Duplicates.** A spare item's only use is the rift. Recommendation: keep
  it so for the first set; a later set could fuse three of a rarity into one
  of the next.
- **Meditation does not weigh items yet.** It takes the buffs running as
  they are. Recommendation: add "use this item" as an `Upgrade` when there are
  enough items for the choice to be hard.
- **Should the bot use items in the pinned pacing?** Recommendation: not
  yet, as with wisdom and luck; the pacing stays tuned without them and
  `scripts/items.cjs` says what they bring.

## Consumables (the owner's call, 2026-12-11)

The owner asked for items to be consumables that give a buff for a limited
time, and for using several to give more time on the buff. They replace
wearing items (I10 and I13 above are kept as C3 and C8).

- **C1** (must) Using an item takes one from the stack and starts its effect.
  The effect lasts `ITEM_LASTS` of climbing time (proposed: 1 hour at every
  rarity). Rarity sets how strong the effect is (`RARITY[r].size`), not how
  long it lasts. Time is counted as warps count it: it runs while the climb
  moves, not at an idle gate or while the game is held.
- **C2** (must) Using several adds their time: the same item at the same
  rarity lengthens its buff. Of an item's rarities with time left only the
  rarest runs; the others keep their time and run after it (`runningOf`), so
  no time is ever lost.
- **C3** (must) How many items can run at once: 1, then 2 after two towers
  cleared, then 3 after four.
- **C4** (should) Keep it going, per item (`c.items.auto`): when its buff
  runs out, the rarest one of it in the bag is used. Off by default.
- **C5** (must) Effects must not carry a tower. Since an effect now runs only
  part of the time, each effect can be stronger than a worn item's was. Size
  it with `scripts/items.cjs` against the same limit (about 10% off a tower
  at most, a few percent overall).
- **C6** (must) Buffs run on climbing time (`tickBuffs` in `step`), so
  forecasts and meditation play them as they run out. Time the game did not
  play through runs them down by the whole stretch (`payAbsence`), whose
  sample plays with the buffs as they stood.
- **C7** (must) Items in the bag feed the time warp; a buff's item is
  already used.
- **C8** (must) No pick-best in the UI: the dot and the to-do line only say
  that a place for a buff stands empty while the bag holds an item for it
  (`itemsReady`).

Open questions for consumables: the duration (`ITEM_LASTS`, an hour of
climbing) and how strong a buff should be now that it runs only part of
the time (see "Measured").

## Progress log

- 2026-12-11: built: rarities, nine items, drop tables for every monster,
  rarest-first rolls on the items' own dice, luck, places by towers cleared,
  wearing, the Items page, the gate card row, the rift's item cravings, the
  away notice, saves (version 20), forecasts' odds for time away, tests
  (`items.test.ts`), `scripts/items.cjs` and the figures above. Left: the
  owner's review of the numbers and the open questions.
- 2026-12-11: mockups in `docs/designs/items/` (the Items page redrawn in
  the Skills page's layout, item states, a find in the room, the gate and
  the time warp), over screenshots of the current build, for the owner's
  review. The page in the game still has the first layout.
- 2026-12-11: the owner asked for items to be consumables with a timed
  buff, more of one giving more time. Built (C1 to C8): wearing is gone,
  `consumeItem`, `tickBuffs`, keep-it-going, the Items page in the Skills
  page's layout, the bot (`botUsesItems`) and `scripts/items.cjs`. Buffs
  tripled in size (the Magpie's Eye doubled) after measuring: 2.5% off
  the five towers, 7.4% off the Ziggurat at most.
