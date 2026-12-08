# Perks: the endgame grind

**Status: Draft** (first written 2026-12-07; reworked the same day after the
owner placed perks in the endgame, see [endgame.md](endgame.md))

## Why

After the Needle is cleared, the climber still has things to buy (the last
gear ranks), but nothing to aim for. Materials and gold keep dropping with
nothing left to spend them on. `ISSUES.md` ("Where each resource runs short,
and where it still piles up") already lists some of it: Wraith Lanterns,
Corona Embers after the last tier, the Knight's defense commons, the
Spellwright's mid-tower rares.

**Perks** are the endgame's grind and its sink. They are permanent buffs,
bought rank by rank with large amounts of materials and gold, and they have
a top rank the player works to reach ("max out"). Each perk belongs to one
tower and is paid in that tower's materials. So the question "which perk
next?" becomes "which tower do I farm?", and that is the min-maxing. The
perks' buffs, and what a maxed perk unlocks, are what the final boss needs
([final-boss.md](final-boss.md)).

## Words used here

- **Perk**: one of five permanent buffs (`PerkId`), one per tower. It has
  ranks from 0 to `PERK_MAX`, bought one at a time and never taken back.
- **Maxed**: a perk at `PERK_MAX`. A maxed perk also gives its **seal**
  (P13), which matters against the final boss.
- **Its tower**: the tower whose materials pay for a perk.

## Requirements

### What a perk is

- **P1 (Must)** A perk is a permanent bonus to one thing the climber does,
  bought in ranks. Ranks are kept in the climber (`c.perks`, by `PerkId`),
  are never lost on a fall or when points are moved, and can never be sold
  back.
- **P2 (Must)** Perks belong to one character, as gear ranks and materials
  do, and are paid with that character's own materials and gold (`c.gold`,
  [character-progress.md](character-progress.md)). Nothing is shared with
  another character.
- **P3 (Must)** There are five perks, one per tower (table below). Each
  raises one thing and keeps the stats' roles sharp (`CLAUDE.md`, "Stats"):
  no perk is "a bit of everything", and none adds a new stat.
- **P4 (Must)** A perk has a top rank, `PERK_MAX` (a dial, default 10).
  Maxing all five perks is the end of the grind.

### When perks open

- **P5 (Must)** A character's perks open when **that character** has
  cleared the Needle (`c.towers.needle.cleared`, after
  [character-progress.md](character-progress.md)). Before that, the Perks
  page is visible but locked, and says what opens it ("Clear the Starless
  Needle to open your perks"), the way the Pentagram page did until the UI
  audit removed it (`docs/ui-audit.md` N6: an empty locked page; whether a
  locked Perks page should show before the Needle is the owner's call).
- **P6 (Must)** Because nothing opens before the Needle is cleared, perks
  change nothing in towers I to V. `src/game/balance.test.ts` and
  `npm run balance`'s tower times must stay exactly as they were.

### What a rank costs

- **P7 (Must)** A rank of a perk costs, from its tower:
  1. **every common** of its tower, `PERK_COMMONS × PERK_GROWTH^(rank-1)` of
     each, so that every monster in the tower is worth killing;
  2. **its rare**, `PERK_RARES × PERK_GROWTH^(rank-1)`, rounded up;
  3. **gold**, `PERK_GOLD[tower] × PERK_GROWTH^(rank-1)`, sized per tower
     from what farming there earns (and per class if the classes' gold
     rates need it, as `BAND_GOLD` is);
  4. on every `PERK_MILESTONE`th rank (default 5, so ranks 5 and 10), also
     `PERK_BOSS` of **its boss's drop**, so the boss is farmed too.
- **P8 (Must)** Only a perk's own tower's materials pay for it. No other
  tower's material stands in, so the farm target stays clear. (Gear's
  `paidWith` exchange does not apply to perks.)
- **P9 (Must)** Perks and gear draw on the same stock. A Needle material
  spent on a perk is not there for the ranks past the last band, and an
  earlier tower's common spent on a perk does not pay a later band at
  `UP_PAY` to one. That is a real choice now, and part of the min-maxing.
  ~~A player can **lock** a material so perks never take it.~~ The owner
  removed material locks from the game (2026-12-07, with the rift's,
  [time-magic.md](time-magic.md), R5); ask before bringing one back here.
- **P10 (Must)** It is a lot, sized in real nights, not hours: the bot
  maxes all five perks in about the endgame's target, a week of nights
  ([endgame.md](endgame.md), Q1), counted with the warps it readies
  ([time-magic.md](time-magic.md)). The first ranks of a perk land within
  an evening; maxing one perk takes one to two nights of farming its tower.
  Measured, not guessed (P23).
- **P11 (Must)** Every perk number is a dial: `PERK_*` scalars in a new
  `src/game/data/perks.ts` with its own `PERK_DIALS`, gathered into
  `SCALAR_DIALS` (family `'perk'`), and per-perk sizes and gold as
  `perk.<id>.*` dials in `tuning.ts`. The dials page shows each perk's price
  and effect at every rank.

### What a rank gives

- **P12 (Must)** A stat perk multiplies its stat's whole total, as points
  do but as a factor of its own:
  `stat = (base + growth + gear) × (1 + POINT_SHARE × points) × (1 + PERK_STEP × ranks)`.
  `PERK_STEP` defaults to 0.03, so a maxed perk is +30% on its stat. The
  size is a dial and is set by what the final boss needs (P24), not the
  other way round.
- **P13 (Must)** A maxed perk also gives its **seal**: a lasting answer to
  one of the final boss's phases, the one that echoes its tower (proposed in
  [final-boss.md](final-boss.md), F6). Seals do nothing in towers I to V.
  This is the "final buff" the boss requires. See Q1 there.
- **P14 (Must)** No perk adds to experience, gold or drops. Wisdom and luck
  hold those, and a perk that paid out more of what it is bought with would
  feed on itself.

### Where it shows and how it plays

- **P15 (Must)** Perks are bought on their own **Perks** page in the
  Upgrades window, beside Character, Skills and Gear (`CLAUDE.md`: "A new
  upgrade system is a page there"). The Pentagram comes back for the Blood
  Moon. For each perk the page shows:
  - its tower, its rank out of `PERK_MAX`, and what the next rank gives, in
    words, along with what its seal does;
  - the next rank's price, line by line, against what is held, so the
    player sees what is short and where it drops (the monster names, as the
    material bag does);
  - a Buy button, with the reason it cannot be bought from the game
    (`perkProblem`), never worked out again in the UI;
- **P16 (Must)** Buying is immediate and moves the forecast at the foot of
  the Upgrades menu, as every other purchase does.
- **P17 (Must)** The page never recommends a perk or ranks them against
  each other (no gear score, no pick-best: `CLAUDE.md`, "Gear"). Meditation
  is the one place that weighs them (P19).
- **P18 (Should)** A perk rank that can be paid counts in the Upgrades
  button's `chores()`. Perks have a top, so the count ends.
- **P19 (Must)** Meditation weighs a perk rank as an `Upgrade` kind
  (`upgradesOf`, `imagine`, `costOf`, `waitFor`), and `imagine` must equal
  buying it (the existing test pattern). `waitFor` has to know which tower
  pays for it, so the wait is measured from climbs of that tower.
- **P20 (Should)** Buying a rank has a sound and a toast from the existing
  purchase recipes. Maxing a perk gets a one-time milestone on the gate card
  (`src/milestones.ts`, `save.firsts`).

### Simulation, saves and tools

- **P21 (Must)** Save: `c.perks: Readonly<Record<string, number>>`, empty
  for a new climber. Raise
  `SAVE_VERSION` from 14 to 15; `migrateSave` adds it. `c.perks` is
  replaced, never changed in place, and `inputsOf` / `sameInputs` in
  `stats.ts` read every perk's rank, or `heroStats`'s cache goes stale
  (`CLAUDE.md`, "Stats").
- **P22 (Must)** Everything stays plain data and seeded. Perks change no
  luck, and forecasts need nothing beyond reading the new field.
- **P23 (Must)** Measure before settling prices. The bot clears the Needle
  on 12 seeds per class and then farms each tower in turn, tallying what one
  trip through each tower brings (every common, the rare, the boss drop,
  gold). `PERK_COMMONS`, `PERK_RARES`, `PERK_GOLD` and `PERK_GROWTH` are set
  from those tallies so that the bot maxes all five perks in about the
  endgame's target time ([endgame.md](endgame.md), Q1). Write the tallies
  and the chosen values in this spec.
- **P24 (Must)** The bot plays the grind: after the Needle it buys every
  gear rank it can (`shop`) and every perk rank it can pay. Then it farms
  the tower of the perk whose next rank is nearest to paid (its own rule of
  thumb in `bot.ts`; the UI never uses it). `npm run balance` reports the
  minutes from the Needle's clear to each maxed perk, per class, and the
  materials and gold sunk into perks.
- **P25 (Must)** Content tables are keyed by `PerkId`, so a missing entry
  does not compile. Each perk has an icon in `sprites.ts`, checked in
  `content.test.ts`.

## The perks (proposed)

One per tower. Each takes its tower's own commons, rare and boss drop. Its
seal answers the final boss's phase that echoes that tower.

| Perk | Tower | Gives a rank | Its seal blunts the final boss's phase |
| --- | --- | --- | --- |
| Vigor | Crooked Spire | +3% health | 1 · the Toll |
| Might | Twin Fangs | +3% power | 2 · Venom |
| Bastion | Drowned Beacon | +3% armor | 3 · the Tide |
| Focus | Hanging Ziggurat | skills come back 3% sooner (adds to `haste`, still under `HASTE_CAP`) | 4 · the Weighing |
| Alacrity | Starless Needle | +3% speed | 5 · the Echo |

What each phase and seal does is in [final-boss.md](final-boss.md) (F5),
and only there.
The perk-to-tower pairing is a proposal (Q2). The Needle's perk is paid in
the materials the ranks past the last band also want, which makes it the
hardest choice of the five.

## Proposed starting numbers (replaced by P23's measurements)

| Dial | Default | Meaning |
| --- | --- | --- |
| `PERK_MAX` | 10 | top rank (P4) |
| `PERK_STEP` | 0.03 | each rank's effect (P12) |
| `PERK_COMMONS` | 40 | rank 1, of each of its tower's commons |
| `PERK_RARES` | 1 | rank 1, of its tower's rare |
| `PERK_GOLD[tower]` | the tower's `BAND_GOLD` ÷ 4 | rank 1, gold |
| `PERK_GROWTH` | 1.25 | each rank costs this much more than the last |
| `PERK_MILESTONE` | 5 | every this-many-th rank also takes boss drops |
| `PERK_BOSS` | 2 | boss drops a milestone rank takes |

At these values, maxing one perk takes about 1,330 of each of its tower's
commons (40 × 33.3, the sum of 1.25⁰ … 1.25⁹), about 34 of its rare, 4 boss
drops and 8.3 times its tower's band of gold. For scale, the Knight gathers
about 118 Iron climbing the whole Spire (`MAT_YIELD`), and a farming climber
clears the Spire far faster than a climber on its way up. These defaults are
probably far off for a week of real nights. They show the
shape of the costs; P23 sets the size (likely a much larger `PERK_COMMONS`,
or a steeper `PERK_GROWTH`, so the last ranks are the long nights).

## Where it goes in the code

Follows the layers in `docs/refactoring.md`. `src/architecture.test.ts`
must still pass.

| Part | Place |
| --- | --- |
| `PerkId`, `PERKS` (name, tower, effect, seal, icon), `PERK_*` dials | new `src/game/data/perks.ts`, passed on by `data.ts` |
| `perksOpen`, `perkCost`, `perkProblem`, `buyPerk`, `perkMult`, `hasSeal` | new `src/game/perks.ts`, between `gear.ts` and `stats.ts` in the layer order (add it to the order in `architecture.test.ts`, `CLAUDE.md` and `docs/refactoring.md`) |
| the multiplier in stats, and the cache inputs | `stats.ts` (`workOutStats`, `inputsOf`, `sameInputs`) |
| `perks` and `matLocks` on `Character`, the migration | `types.ts`, `save.ts` |
| passed on to the UI | `sim.ts` |
| the page | new `src/ui/UpgradesPerks.tsx`, a nav entry in `Upgrades.tsx` |
| meditation | an `Upgrade` kind in `src/game/upgrades.ts` / `optimize.ts`, its words in `Meditation.tsx` |
| the bot and the report | `bot.ts` (the grind), `progression.ts` (the report) |
| dials page | `src/dials/` (price and effect by rank) |

## Checks that prove it works

- Unit tests (`src/game/perks.test.ts`): perks are shut until this character
  has cleared the Needle, whatever another character has done; a rank costs exactly what `perkCost` says, its tower's materials
  only; locked materials are never taken; milestone ranks take boss drops;
  nothing buys past `PERK_MAX`; `perkProblem` names what is short and where
  it drops.
- `heroStats` changes when a perk is bought, and only in the perk's own
  stat (the cache test pattern in `stats.test.ts`).
- `migrateSave` turns a version-14 save into one with empty perks and
  locks, and leaves a version-15 save unchanged.
- Meditation: `imagine` of a perk rank equals buying it.
- `content.test.ts`: every `PerkId` has an icon and an entry in every
  table.
- `npm run balance -- --compare before.json`: tower times unchanged (P6).
  The new endgame lines show every class maxing every perk.
- `npm test`, `npm run typecheck`, `npm run lint` (with `npm run index` for
  the new files), `npm run build`, then play it in `npm run preview` with a
  save that has the Needle cleared: buy a rank and watch the forecast move.
- When done: `README.md` gets a **Perks** paragraph under "How it plays",
  and `CLAUDE.md` gets a **Perks** convention (opening, one tower per perk,
  locks, the cache input, the bot's grind). This spec moves to Done.

## Settled by the owner

- 2026-12-07: nothing is shared between characters: each opens, pays for
  and maxes its own perks.
- 2026-12-07: perks are the endgame, opened by beating all five towers, and
  what the final boss needs. They have a top ("max out your perks"). The
  Pentagram is not the perks' page: it comes after the final boss, with the
  Blood Moon.

## Open questions for the owner

- **Q1. Locks or no choice?** *Recommendation:* a lock per material (P9).
  Perks and gear share the stock now, and without a lock a perk could eat
  the Black Glass meant for a rank.
- **Q2. One perk per tower, and these five?** *Recommendation:* yes, one per
  tower, since that is what makes "which tower do I farm" the choice. The
  stat each tower gives and the seals in the table are a proposal.
- **Q3. Does luck help the grind?** Luck already raises common and rare
  drop chances. With perks it becomes an endgame farming stat, which may be
  the point. *Recommendation:* leave it as it is and let meditation's gold
  and XP goals show it.

## Progress log

- 2026-12-07: first draft, perks as a general sink for spare materials.
- 2026-12-07: reworked for the endgame: opened by the Needle, one perk per
  tower, a top rank, seals for the final boss. Nothing built.
- 2026-12-07: per character throughout (needs character-progress.md first).
- 2026-12-07: sized in nights at 4x (a week), not 7 hours at 1x.
- 2026-12-07: the timewarp comes first and competes for the same stock;
  locks are shared with it, and nights are counted with its warps.
