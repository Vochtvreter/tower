# Time magic: speed is bought, not free

**Status: Draft** (the owner's direction, 2026-12-07). Built after
[character-progress.md](character-progress.md) and before perks; see
[endgame.md](endgame.md) for the order.

## Why

Today the speed buttons (1x, 2x, 4x on the main screen, `save.speed`) are
free, so the obvious play is to leave the game at 4x forever. Speed is then
not a choice, and every real-time target (how many nights the endgame takes)
has to assume 4x. The owner does not like the game running on fast-forward
by default.

**Time magic** turns speed into a resource. The player pours gold and
materials into it and gets back a store of **fast time**, spent while the
climb runs above 1x. 1x stays free. It is a sink that never runs dry: time
is used up and bought again. It sits beside the endgame's perks and competes
with them, and with gear, for the same gold and materials.

## How speed works now (what this builds on)

- `save.speed` is 1, 2 or 4 (`MainScreen.tsx`, `setSpeed` in
  `store/actions.ts`, checked in `migrateSave`).
- The simulation never reads it. The game loop (`store/loop.ts`) multiplies
  the real time passed by the speed and steps the climb in 1/60 s steps
  (bigger steps when catching up). **Speed changes no outcome, only how
  fast the climb plays out in real time.** Forecasts, meditation and the bot
  are all in game time and are not touched by it.
- A background tab keeps climbing (twice a second). Time away while the
  computer sleeps catches up to `MAX_AWAY` (10 minutes) at the chosen
  speed.
- The renderer and the room's animations divide their durations by the
  speed (`--gs`, `FxLayer`, `HeroSpot`, `FoeFigure`, `Progress`,
  `ForecastView`).

## Words used here

- **Fast time** (working name, Q1): the store of sped-up play a character
  holds, counted in **game seconds gained**, the seconds the climb moves
  beyond what 1x would have moved. At 2x, one real second uses one second of
  fast time; at 4x, three. So 2x and 4x give the same game time for the same
  fast time, and only how quickly it is used differs.
- **The Hourglass** (working name, Q1): where fast time is bought.

## Requirements

### Speed and fast time

- **T1 (Must)** 1x is always free. 2x and 4x use fast time, and are only
  offered while the character holds some.
- **T2 (Must)** Fast time is used at `speed − 1` game seconds per real
  second, only while the climb actually moves: climbing, falling, the
  room's walk, and the gate's countdown when auto-climb is on. It is not
  used while the game is held (`live()` false, meditation, a notice up, the
  class select or any other screen where the climb waits).
- **T3 (Must)** When fast time runs out, the speed drops to 1x by itself,
  with a toast, and the speed buttons show why. Nothing is lost: the climb
  goes on at 1x.
- **T4 (Must)** Time in a background tab and catch-up after time away use
  fast time like any other time. A night left at 4x spends 24 hours of it,
  if held (Q4 on whether that is wanted).
- **T5 (Must)** Fast time belongs to the character, like gold and materials
  after [character-progress.md](character-progress.md) (`c.fastTime`, game
  seconds). The chosen speed stays a player setting (`save.speed`), applied
  only while the current character has fast time.
- **T6 (Must)** The speed buttons show the fast time held, as play at the
  chosen speed ("4x · 2h 10m"), and open the Hourglass with a click when
  there is none.

### Buying it

- **T7 (Must)** Fast time is bought in **blocks** (working size: one hour of
  4x, which is 3 hours of game time gained, `TIME_BLOCK`). A block costs
  **gold and materials together**, so neither alone buys speed. This keeps
  the owner's rule that there is no shop for gold alone (`CLAUDE.md`,
  "Gear"); see Q2.
- **T8 (Must)** A block's price follows the character's progress, so it
  stays a real price from the first tower to the endgame:
  - **gold**: `TIME_GOLD` minutes of the gold a 1x climb earns at the
    character's furthest depth (from the reward curve, `rewardSteps`, not
    from the last climbs, which luck and choice could game);
  - **materials**: `TIME_MATS` units of **worth** from any of the
    character's materials. A material of tower `k` is worth
    `TIME_WORTH^(k−1)` units, and the price is
    `TIME_MATS × TIME_WORTH^(f−1)` units for a character whose furthest
    tower is `f`. So a Needle character can dump early commons, but needs
    many: 81 Iron do what one Black Glass does.
- **T9 (Must)** Rares and boss drops count at a worth of their own
  (`TIME_RARE_WORTH`, `TIME_BOSS_WORTH` times a common of their tower), so
  the ones that pile up (Wraith Lanterns, Corona Embers) can go into time
  too.
- **T10 (Must)** Buying takes the materials of the lowest worth first, then
  the most held, never one the player has **locked**. Locks are shared with
  perks ([perks.md](perks.md), P9: one lock per material, honoured by every
  sink). The Hourglass shows exactly what a block will take before it is
  bought.
- **T11 (Must)** Fast time held is capped (`TIME_CAP`, working value: 12
  hours of 4x, a night and a half), so it stays a running sink that is
  bought again and again, not one dump at the start of the endgame.
- **T12 (Must)** Buying speed never pays for itself. A block costs at least
  `TIME_FLOOR` (working value 50%) of the gold and material worth that the
  game time it gives would bring at the character's furthest depth. Then
  speed is a trade of resources for real time, and never a way to farm more
  resources. Checked by a test over every tower.
- **T13 (Must)** Every number is a dial (`TIME_*` in a new
  `src/game/data/time.ts`, family `'time'`), shown on the dials page with a
  block's price at every tower.

### Where it shows

- **T14 (Must)** The Hourglass is a page in the Upgrades window (`CLAUDE.md`:
  "A new upgrade system is a page there"), and the speed buttons open it.
  It shows the fast time held and the cap, a block's price line by line
  against what is held, the materials it would take, the locks, and a Buy
  button with the game's reason when it cannot buy (`timeProblem`).
- **T15 (Must)** Forecasts and meditation stay in game time. Where the UI
  turns game time into real time (the forecast's "a minute" figures, the
  gate's countdown, meditation's waits), it says which: at 1x, or at the
  chosen speed while fast time lasts. A "wait" never assumes fast time the
  character does not hold.
- **T16 (Should)** Fast time does not count in the Upgrades button's
  `chores()`. Buying speed is never a chore.

### Saves, the bot and pacing

- **T17 (Must)** Save: `c.fastTime` (game seconds) on each character. Raise
  `SAVE_VERSION`. `migrateSave` sets the speed to 1x and gives every played
  character a one-time grant of fast time (`TIME_GRANT`, working value: one
  night of 4x, 24 game hours gained), so players who ran at 4x are not cut
  off without warning. A notice says what changed. See Q3.
- **T18 (Must)** New characters start with `TIME_GRANT_NEW` (working value:
  one hour of 4x), so the speed buttons can be tried before there is
  anything to pay with.
- **T19 (Must)** The simulation is untouched: no climb's outcome changes,
  and the golden checks of `docs/refactoring.md` hash the same. Fast time is
  spent in the store's loop, which asks the game how much to take
  (`spendFastTime(c, gained)` in `src/game/`, so the rule has one owner).
- **T20 (Must)** The bot buys fast time with what is left after gear (and,
  in the endgame, perks), keeping its locks. `npm run balance` reports, per
  tower, the game time, the fast time the bot could afford, and the real
  time that gives (1x plus what it bought). The towers' game-time pacing is
  unchanged. This is the real-time figure the endgame is sized against.

## Where it goes in the code

| Part | Place |
| --- | --- |
| `TIME_*` dials, worths | new `src/game/data/time.ts`, passed on by `data.ts` |
| `blockCost`, `timeProblem`, `buyTime`, `spendFastTime`, `materialWorth` | new `src/game/time.ts`, after `gear.ts` (it reads materials and the reward curve). `materialWorth` and the shared locks may move to a small shared module once perks use them too |
| `c.fastTime`, the migration, the grant | `types.ts`, `save.ts` |
| spending in the loop, dropping to 1x | `store/loop.ts`, `store/actions.ts` (`setSpeed` refuses 2x/4x with no fast time) |
| the speed buttons | `MainScreen.tsx` |
| the Hourglass page | new `src/ui/UpgradesTime.tsx`, a nav entry in `Upgrades.tsx` |
| real-time words | `ForecastView.tsx`, the gate's countdown, `Meditation.tsx` |
| the bot and the report | `bot.ts`, `progression.ts` |

## Checks that prove it works

- Unit tests (`src/game/time.test.ts`): a block costs what `blockCost`
  says and takes the cheapest unlocked materials first; nothing is bought
  past `TIME_CAP`; `spendFastTime` takes `speed − 1` seconds a second and
  never goes below 0; no block pays for itself at any tower (T12).
- A loop test: at 4x with fast time the climb moves 4 game seconds a real
  second and uses 3; with none it moves 1 and the speed is 1x; nothing is
  used while held or meditating.
- `migrateSave`: a 4x save comes back at 1x with the grant, and a save
  already migrated is unchanged.
- The golden hashes match: speed changes no outcome (T19).
- `npm run balance`: tower game times unchanged; the new real-time columns.
- `npm test`, `npm run typecheck`, `npm run lint` (with `npm run index`),
  `npm run build`, then play it in `npm run preview`: buy a block, run at
  4x, watch it run out and drop to 1x, and leave the tab in the background
  for a while.
- When done: `README.md` ("How it plays") and `CLAUDE.md` (a **Speed**
  convention: 1x free, fast time per character, spent in the loop, one lock
  for every sink). This spec moves to Done.

## Open questions for the owner

- **Q1. Names.** "Time magic", "fast time" and "the Hourglass" are working
  names. What does the player see?
- **Q2. Gold and items together, or either?** *Recommendation:* together
  (T7), as gear ranks are. The other way is two converters, gold into time
  and items into time, so the player can dump whichever piles up. That is a
  better "dump", but it is a shop for gold alone.
- **Q3. Existing saves.** *Recommendation:* drop to 1x with a one-time grant
  of a night of 4x and a notice (T17).
- **Q4. Should a night at 4x be affordable?** This decides `TIME_CAP` and
  the price. If a night of 4x costs about what a night of 1x farming brings,
  overnight 4x is a choice for a player with surplus, which seems to be the
  aim. *Recommendation:* yes, with the cap at a night and a half.
- **Q5. A price that rises with use?** *Recommendation:* no. A fixed price
  that follows progress (T8) is easy to read. The cap (T11) already keeps it
  a running sink.

## Progress log

- 2026-12-07: written. Nothing built.
