# Perks: a sink for spare materials and gold

**Status: Draft** (requirements written 2026-12-07; not agreed by the owner yet)

## Why

The gear economy is built so that every resource runs short somewhere
(`CLAUDE.md`, "Gear"). Once a climber has finished what a tower's materials
are for, though, those materials keep dropping with nothing left to buy.
`ISSUES.md` ("Where each resource runs short, and where it still piles up")
lists where this already happens:

- Wraith Lanterns pile up for the Spellwright in the Needle (about 13 a
  climb-through).
- Corona Embers only buy the last tier, so they pile up after it.
- The Knight's defense commons are not all spent (Star Iron 54%, Grave Linen
  66%, Shell 69%, Granite Chip 74% over the journey).
- The Spellwright's rares outpace her capstones in the middle towers.
- After the last band and the 15 ranks past it, nothing takes gold or
  materials at all. Farming then has no target.

A **perk** is a permanent buff to the climber, bought with a lot of
materials and gold. It is the sink for what is left over *after* the gear is
done, never a rival to the gear. It gives a player who keeps playing past
their upgrades a reason to keep farming, and gives the surplus a use.

## Words used here

- **Perk**: one of a small fixed set of permanent buffs (`PerkId`). It has
  ranks from 0 upward, bought one at a time and never taken back.
- **Closed tower**: a tower whose materials the gear has finished with for
  this climber (P4). Only a closed tower's materials can pay for perks.
- **Spare**: what the climber holds of a closed tower's materials. Since
  the gear no longer needs these, spending them on a perk costs no gear
  progress.
- **Worth**: how many first-tower units one material counts as when it pays
  for a perk (P7). A later tower's material is worth more.

## Requirements

### What a perk is

- **P1 (Must)** A perk is a permanent bonus to one thing the climber does,
  bought in ranks. Ranks are kept in the climber (`c.perks`, by `PerkId`),
  are never lost on a fall or a reset of points, and can never be sold back.
- **P2 (Must)** Perks belong to one climber (one class), like ranks and
  materials. Gold is shared across classes (`save.gold`), so perks are paid
  from the shared gold, as training and gear ranks are now.
- **P3 (Must)** Each perk raises one thing and keeps the stats' roles sharp
  (`CLAUDE.md`, "Stats"). No perk is "a bit of everything", and none adds a
  new stat. The proposed set is below ("The perks").

### When perks open: only what the gear is done with

- **P4 (Must)** A tower's **commons and rare** are open to perks once every
  one of the climber's gear lines has reached the top of that tower's band
  (rank ≥ `k × BAND_RANKS` for tower `k`, counting from 1). A tower's
  **boss drop** is open once every piece's tier is at least `k` (every piece
  has had the tier that boss drop buys). The Needle's commons and rare open
  only when every line is at `maxRank()`. Its boss drop (Corona Ember) opens
  when every piece is at the last tier.
- **P5 (Must)** Perks never take a material that is not open, even though
  an earlier tower's material could still pay a later band at `UP_PAY` to
  one. This is what keeps perks from competing with gear. A player who
  wants to put spare Iron into Needle ranks at 3 to 1 can still do so; once
  the tower is closed, it is their choice.
- **P6 (Must)** The perks page is visible from the start and says what
  opens it ("Finish every line's first band to open perks"), but nothing can
  be bought until the first tower is closed. This follows the Pentagram
  page, which shows what opens it.

### What a rank costs

- **P7 (Must)** A rank costs three things:
  1. **Commons** of the perk's material role (`MatRole`, see "The perks"),
     from any closed tower, each counting at its worth: a material of tower
     `k` is worth `PERK_WORTH^(k-1)` first-tower units (default
     `PERK_WORTH = UP_PAY`, so Iron 1, Fang 3, Pearl 9, Scarab Gold 27,
     Black Glass 81). The price is in first-tower units.
  2. **Gold** from `save.gold`.
  3. Every `PERK_MILESTONE`th rank (default 5) also takes **rares** and a
     **boss drop** from closed towers, counted by worth the same way. This
     is the sink for spare Lanterns, Lockets, Sun Discs, Fallen Stars and
     Corona Embers. It mirrors the capstone rule (`CAP_RARES`).
- **P8 (Must)** Prices grow geometrically with rank
  (`PERK_GROWTH^(rank-1)`) and a rank's effect stays the same size. So each
  rank buys less per resource than the one before, and the sink never runs
  dry without a hard cap. There is no top rank, unless the owner wants one
  (Q3).
- **P9 (Must)** Perks are expensive: "A LOT of items and gold". As a
  target, the **first** rank of a perk costs at least as much as a whole
  band of one gear line's material and gold at the tower that opened it.
  Ranks 10 and later cost more than a whole tower's yield of that role's
  commons. These are targets to be measured (P23), not fixed figures.
- **P10 (Must)** By default, paying takes the cheapest open material first:
  the lowest worth, then the most held. A player who wants to keep a
  material can **lock** it on the perks page so perks never take it (Q4).
  The page shows exactly what a rank will take before it is bought.
- **P11 (Must)** Every perk number is a dial: `PERK_*` scalars in a new
  `src/game/data/perks.ts` with its own `PERK_DIALS`, gathered into
  `SCALAR_DIALS` (family `'perk'`); per-perk sizes as `perk.<id>` dials in
  `tuning.ts`. The dials page shows each perk's price and effect by rank.

### What a rank gives

- **P12 (Must)** A stat perk multiplies the stat's whole total, as points
  do but as a separate factor:
  `stat = (base + growth + gear) × (1 + POINT_SHARE × points) × (1 + PERK_STEP × ranks)`.
  The default is `PERK_STEP = 0.01`, half a stat point (2%) a rank. A stat
  perk is a slow and costly version of a point that never has to be placed.
- **P13 (Must)** No perk adds to experience, gold or drops. Wisdom and luck
  hold those, and a perk that pays out more of what it is bought with would
  feed on itself.
- **P14 (Must)** Perks hold no one tower up. The balance rule "no one system
  carries a tower" (`npm run balance`) must still pass with the bot buying
  perks (P21).

### Where it shows and how it plays

- **P15 (Must)** Perks are bought on their own page in the Upgrades window
  (`CLAUDE.md`: "A new upgrade system is a page there"). See Q1 on whether
  that page is the Pentagram. The page shows, for each perk:
  - its rank and what the next rank gives, in words;
  - what the next rank costs, and which held materials would pay it;
  - a Buy button, and the reason it cannot be bought, from the game
    (`perkProblem`), never worked out again in the UI;
  - which towers are closed, and for each open material how many are held
    and its worth.
- **P16 (Must)** Buying is immediate and moves the forecast at the foot of
  the Upgrades menu, like every other purchase.
- **P17 (Must)** The page never recommends a perk or ranks them against
  each other (no gear score, no pick-best: `CLAUDE.md`, "Gear"). Meditation
  is the one place that weighs them (P19).
- **P18 (Should)** Perks do not add to the Upgrades button's count
  (`chores()`): a sink that can always take more would nag forever. (Q2)
- **P19 (Must)** Meditation weighs a perk rank as an `Upgrade` kind
  (`upgradesOf`, `imagine`, `costOf`, `waitFor`). `imagine` must equal
  buying it (the existing test pattern). The long wait for a perk's price
  will usually put it below gear, which is correct.
- **P20 (Should)** Buying a rank has a small sound and a toast, from the
  existing purchase recipes. No new animation in the room.

### Simulation, saves and tools

- **P21 (Must)** The balance bot buys perks **only after `shop` has bought
  every gear rank and tier it can**, with what is left. The order is its own
  rule of thumb in `bot.ts`, not shared with the UI. The balance report adds
  perks to "how much of each tower's progress levels and gear carry", along
  with the perk ranks bought and the materials and gold sunk into them.
- **P22 (Must)** Pacing barely moves. `src/game/balance.test.ts` passes
  unchanged, and `npm run balance -- --compare` shows each tower's time
  within 5% of before. If perks move the main journey more, they are too
  cheap or open too early. Most of their effect should come in the farm
  after the Needle.
- **P23 (Must)** Before the numbers are settled, measure the surplus. Run
  the bot through all five towers and the 2-hour Needle farm on 12 seeds per
  class, then tally the spare materials (by P4) and the unspent gold at each
  gate. Size `PERK_MATS`, `PERK_GOLD`, `PERK_GROWTH` and the milestone costs
  from those tallies. Write the tallies and the chosen values into this spec
  and `ISSUES.md`'s economy section.
- **P24 (Must)** Save: `c.perks: Readonly<Record<string, number>>`, empty
  in a new climber. Raise `SAVE_VERSION` from 14 to 15; `migrateSave` adds
  `perks: {}`. The object is replaced, never changed in place, and
  `heroStats`'s `inputsOf` / `sameInputs` in `stats.ts` read every perk's
  rank, or the stats cache goes stale (`CLAUDE.md`, "Stats").
- **P25 (Must)** Everything stays plain data and seeded. Perks change no
  luck, and forecasts need no change beyond reading the new field.
- **P26 (Must)** Content tables are keyed by `PerkId`, so a missing entry
  does not compile. Each perk has an icon in `sprites.ts`, checked in
  `content.test.ts`.

## The perks (proposed)

Five perks, one per material role, so every kind of common has somewhere to
go. Defense has two because it is the role whose commons pile up most.

| Perk | Gives a rank | Paid in commons of role | Notes |
| --- | --- | --- | --- |
| Might | +1% power | offense | |
| Vigor | +1% health | defense | |
| Bastion | +1% armor | defense | named so as not to clash with the Knight's Bulwark |
| Alacrity | +1% speed | swift | speed also shortens cooldowns through `tempo`; keep the step at or below the others |
| Focus | skills come back 1% sooner (adds to the `haste` effect) | arcane | still bounded by `HASTE_CAP` (0.6) |

From the Fangs on, one material serves both swift and arcane (Sinew, Storm
Gel, Sunstone, Void Silk). Alacrity and Focus then draw on the same
commons; the Spire alone has a separate arcane material (Ghost Wick).

## Proposed starting numbers (to be replaced by P23's measurements)

| Dial | Default | Meaning |
| --- | --- | --- |
| `PERK_STEP` | 0.01 | each rank's effect (P12) |
| `PERK_MATS` | 150 | first rank's commons, in first-tower units (about one Spire climb-through of one common) |
| `PERK_GOLD` | 50e3 | first rank's gold |
| `PERK_GROWTH` | 1.15 | each rank costs this much more than the last |
| `PERK_WORTH` | `UP_PAY` (3) | worth of a material per tower step (P7) |
| `PERK_MILESTONE` | 5 | every this-many-th rank also takes rares and a boss drop |
| `PERK_RARES` | 3 | rares a milestone takes, in first-tower units |
| `PERK_BOSS` | 1 | boss drops a milestone takes, in first-tower units |

At these values, rank 10 of one perk costs about 530 Spire units (about 7
Black Glass) and 176k gold. Rank 20 costs about 2,100 units and 710k gold.
Rank 30 costs about 8,600 units and 2.9M gold. Twenty ranks in every perk
would give +20% to each, which is about what the 2-hour farm should be able
to reach (to be checked, P23).

## Where it goes in the code

Follows the layers in `docs/refactoring.md`; `src/architecture.test.ts`
must still pass.

| Part | Place |
| --- | --- |
| `PerkId`, `PERKS` table (name, role, effect, icon), `PERK_*` dials | new `src/game/data/perks.ts`, passed on by `data.ts` |
| `closedTowers`, `perkCost`, `perkProblem`, `buyPerk`, `perkMult` | new `src/game/perks.ts`, between `gear.ts` and `stats.ts` in the layer order (add it to the order in `architecture.test.ts` and `docs/refactoring.md`) |
| the multiplier in stats, the cache inputs | `stats.ts` (`workOutStats`, `inputsOf`, `sameInputs`) |
| `perks` on `Character`, the migration | `types.ts`, `save.ts` |
| passed on to the UI | `sim.ts` |
| the page | new `src/ui/UpgradesPerks.tsx`, a nav entry in `Upgrades.tsx` |
| meditation | `Upgrade` kind in `src/game/upgrades.ts` / `optimize.ts`, its words in `Meditation.tsx` |
| the bot | `bot.ts` (after `shop`), the report in `progression.ts` |
| dials page | `src/dials/` (prices and effects by rank) |

## Checks that prove it works

- Unit tests (`src/game/perks.test.ts`): a tower is not closed until every
  line passes its band, and its boss drop not until every piece has the
  tier; a perk cannot take a material that is not open or that is locked;
  the price grows by `PERK_GROWTH`; milestone ranks take rares and a boss
  drop; buying spends exactly what `perkCost` says; `perkProblem` names the
  missing material or gold.
- `heroStats` changes when a perk is bought, and only by the perk's own
  stat (the cache test pattern in `stats.test.ts`).
- `migrateSave` turns a version-14 save into one with `perks: {}`, and a
  version-15 save is unchanged.
- Meditation: `imagine` of a perk rank equals buying it.
- `content.test.ts`: every `PerkId` has an icon and an entry in every
  table.
- `npm run balance -- --compare before.json`: tower times within 5% (P22);
  no rule newly fails; the report shows perks sinking spare materials after
  the Needle.
- `npm test`, `npm run typecheck`, `npm run lint` (with `npm run index` for
  the new files), `npm run build`, then play it in `npm run preview`: buy a
  rank and watch the forecast move.
- `README.md` gets a **Perks** paragraph under "How it plays", and
  `CLAUDE.md` gets a **Perks** convention (the P4/P5 rule, P13, the cache
  input, the bot's order). The spec moves to Done.

## Open questions for the owner

- **Q1. Pentagram or its own page?** The Upgrades window keeps a place for
  the Pentagram ("Opens after your first Blood Moon. Its stones, dust and
  pacts…"). Are perks part of the Pentagram (its "pacts"?), or a separate
  page? *Recommendation:* a separate **Perks** page now, so the Pentagram
  stays free for its own design. Perks can move into it later.
- **Q2. Count in the Upgrades button?** *Recommendation:* no (P18). At most,
  show a quiet mark on the Perks nav entry when a rank can be paid.
- **Q3. A top rank?** *Recommendation:* no hard cap. The geometric price
  caps it in practice, and an endless sink is the point. If a cap is wanted,
  make it a dial (`PERK_MAX`).
- **Q4. Locking materials, or no choice?** *Recommendation:* lock per
  material (P10). Without it, the cheapest-first rule could eat a stack the
  player meant for something else.
- **Q5. Which perks?** The table above is a proposal. Alternatives the
  owner may prefer: a perk per tower (each tower's materials buy its own,
  themed perk) instead of a perk per role, or perks that bend a skill
  instead of a stat.

## Progress log

- 2026-12-07: spec written (Draft). Nothing built.
