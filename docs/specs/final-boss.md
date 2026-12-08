# The final boss

**Status: Draft** (the owner's direction, 2026-12-07; see
[endgame.md](endgame.md))

## Why

Prestige 0 has two goals: beat all five towers, then beat the final boss.
The boss is what the grind is for. It opens once a character has cleared
the Needle, can be attempted whenever the player likes, and cannot be beaten
without perks ([perks.md](perks.md)). Beating it starts that character's
Blood Moon, the stage where the Pentagram lives (its own spec, later).

## Words used here

- **Attempt**: one fight against the final boss, from the gate. It is not a
  climb: there are no floors, only the boss's arena.
- **Phase**: one part of the fight. The boss has five, one echoing each
  tower and its rule.
- **Seal**: what a maxed perk gives ([perks.md](perks.md), P13). Each seal
  blunts one phase.

## Requirements

### Reaching it and attempting it

- **F1 (Must)** The final boss opens for a character when that character
  has cleared the Needle. Its progress is the character's own
  ([character-progress.md](character-progress.md)).
- **F2 (Must)** It can be attempted any time the character is at the gate,
  as often as the player likes, at no cost. It has its own place on the
  Towers screen (above the five towers) and a button on the gate card once
  it is open.
- **F3 (Must)** An attempt is one fight. The character enters at full
  health with everything it has (build, skills, gear, perks, seals). A fall
  ends the attempt and returns it to the gate, keeping everything, as a fall
  in a tower does. Auto-climb never starts an attempt by itself.
- **F4 (Must)** Each character keeps its attempts: how many, and the best
  (the share of the boss's health taken, and the phase reached). The gate
  card and the boss's place on the Towers screen show them, so a player
  sees their progress between wins.

### How the fight goes

- **F5 (Must)** Five phases, moving on at set shares of the boss's health
  (default: every 20%). Each brings the boss's own form of its tower's
  rule:

  | Phase | Echoes | What it does | Sealed by (maxed perk) |
  | --- | --- | --- | --- |
  | 1 · the Toll | the Crooked Spire | slow, very heavy blows that stun | Vigor: no stun |
  | 2 · Venom | the Twin Fangs (stacking venom) | every blow adds a stack of poison | Might: stacks half as high |
  | 3 · the Tide | the Drowned Beacon (the sea mends) | the boss mends unless pressed | Bastion: no mending |
  | 4 · the Weighing | the Hanging Ziggurat (the Weighing) | the climber's stats are tipped | Focus: no tipping |
  | 5 · the Echo | the Starless Needle (echoes) | the boss's blows repeat | Alacrity: echoes halved |

  The table is a proposal (Q1, Q2). Each phase's numbers live in a new
  `src/game/data/final.ts`, and its mechanic reuses the tower rule's code in
  `combat.ts` / `stats.ts` where it can, so one rule has one owner.
- **F6 (Must)** A seal changes only its own phase. Without seals the
  phases still go on, so a strong enough climber could beat some of them
  unsealed. Seals are a large help, not a key.
- **F7 (Must)** The fight is a race. It has its own enrage clock
  (`FINAL_ENRAGE`, a dial) in place of the towers' `ENRAGE_AFTER`, so
  health alone cannot outlast it, and damage alone cannot ignore the
  phases. Fury (`furyOf`) applies as in every fight, with its own dials if
  the length needs them.
- **F8 (Must)** All luck from `rand(g)`, seeded like a room
  (`roomSeed`-style), so forecasts and meditation can set an imagined perk
  rank beside the climber attempt by attempt (`gainOver`).

### How hard

- **F9 (Must)** Measured with the bot on 12 seeds per class, by forecast:
  - **No perks**: a character with every gear rank and tier the Needle's
    end allows, at the bot's level after the Needle, never wins.
  - **Every perk maxed** (every seal): wins nearly every attempt (90% or
    more).
  - **In between** is where the min-maxing lives: no single perk is
    required. A character with any four seals and good stat points wins
    some attempts, so the order the perks are maxed in is a choice that
    matters (`npm run balance` reports the win chance with each seal left
    out).
- **F10 (Must)** Every number of the boss and its phases is a dial (family
  `'final'`), and the dials page shows them.

### Forecasts, meditation and the bot

- **F11 (Must)** Forecasts can play attempts. The boss's card shows a
  **chance to win** and the share of health a usual attempt takes, from the
  forecast workers as the build bar does now. `simulate` in
  `forecast.ts` learns this new way for a climb to end (`CLAUDE.md`,
  "Forecasts").
- **F12 (Should)** Meditation gets a goal for the boss: its score is the
  chance to win (`Goal`, `goalScore`, `goalFigure`). It then weighs perk
  ranks, gear and points against it like any other goal.
- **F13 (Must)** The bot plays the endgame: after the Needle it farms for
  perks ([perks.md](perks.md), P24) and attempts the boss when its forecast
  chance to win is at least 50%. `npm run balance` reports, per class, the
  minutes from the Needle's clear to the first win, and the attempts it
  took. A rule fails if a seed never wins, or if the time is far outside the
  endgame's target ([endgame.md](endgame.md), Q1).

### Winning

- **F14 (Must)** A win is recorded on the character (`c.towers` or its
  like, as a stage `final`) and in the account record (`save.cleared.final`,
  [character-progress.md](character-progress.md), C8). It is the
  character's milestone on the gate card.
- **F15 (Must)** A win starts that character's **Blood Moon**. Until the
  Blood Moon spec is built, this only shows: the gate card says the Blood
  Moon has begun, and (once the Pentagram's page is back, `docs/ui-audit.md`
  N6) that page says it is coming. No
  other system changes.
- **F16 (Must)** After a win the boss can still be attempted (for the
  account record, and for whatever the Blood Moon spec builds on it).

### Content

- **F17 (Must)** Like any boss, and checked by the existing content tests:
  Lantern-lit art on the 48px boss grid, split into parts (`ui/towers/`
  style, its own file); a rig (`render/towers/` style); an attack effect
  and sound for each phase's blow (`BOSS_ATTACK`-style, five instead of
  two); a look in `looks.ts`. The art may be drawn larger than other bosses
  if the arena calls for it, at a whole multiple of the grid.
- **F18 (Must)** Its own arena: scenery painted like a tower's
  (`SceneryTheme`, a `ROOM_SETS` entry for one boss room, a theme block in
  `styles.css`, still and unanimated), and its own tune in `tunes.ts`. No
  floors, no minimap.
- **F19 (Must)** Each phase change is visible and audible: the boss's look
  shifts, the room's light turns to the echoed tower's, a line in the feed
  says which phase it is.
- **F20 (Should)** It drops nothing. The grind's sinks are the towers' own
  materials, and the reward is the win and the Blood Moon.

## How it fits the code (proposed)

The boss is **not** a sixth tower. A tower brings a gear band, materials,
drops, floors and a place in `TOWER_ORDER`, and the progression checks
expect all of them. Instead:

| Part | Place |
| --- | --- |
| `FINAL` (the boss's numbers, phases, seals), its dials | new `src/game/data/final.ts`, passed on by `data.ts` |
| the attempt as a run of one room (`run.kind: 'final'` or its like), entering, ending, recording | `run.ts` (start and end), `combat.ts` (phases, seals, the clock), `sim.ts` (passed on) |
| the forecast of an attempt | `forecast.ts` (`simulate`), `forecasting.ts` |
| meditation goal | `optimize.ts`, `upgrades.ts`, `meditating.ts`, `Meditation.tsx` |
| its place on the Towers screen, the gate card button and results | `TowerSelect.tsx`, `TowerView.tsx` |
| art, rig, effects, looks, sounds, arena, tune | `ui/towers/final.ts`, `render/towers/final.ts`, `looks.ts`, `soundEvents.ts` + `sound.ts`, `ui/scenery/`, `tunes.ts` |
| the bot and the report | `bot.ts`, `progression.ts` |

## Checks that prove it works

- Tests: the boss is shut until this character has cleared the Needle; an
  attempt is one room and ends at the gate either way; phases change at
  their thresholds; each seal changes only its phase; a forecast of an
  attempt matches a real one on the same seed (the pattern the tower rules
  already have); a win writes the character and the account record.
- `content.test.ts` and the render tests cover its art, rig, effects,
  sounds, scenery and tune.
- `npm run balance`: F9's three cases and F13's report, on 12 seeds per
  class. Tower times are unchanged.
- `node scripts/bench.cjs` with the boss on screen, against the
  Needle's boss: no slower. Then play it in `npm run preview`, both a loss
  and a win.
- When done: `README.md` and `CLAUDE.md` describe it. This spec moves to
  Done.

## Open questions for the owner

- **Q1. "Perks unlock a final buff": is that the seals?** The owner said
  perks "unlock a final buff the player needs to beat the final boss". This
  spec reads it as the seal each maxed perk gives against one phase (F5,
  F6). The other reading is one buff that opens only when *every* perk is
  maxed. *Recommendation:* seals, one per perk, since five smaller unlocks
  give the grind an order to min-max. One all-or-nothing buff makes the last
  perk the only one that matters.
- **Q2. Five phases echoing the towers?** *Recommendation:* yes. It ties the
  boss to everything climbed before it, and to the perks one per tower. The
  phase mechanics in F5 are a first proposal.
- **Q3. Its name and look.** Not chosen. It stands above the Needle, past
  the stars, so something beyond the Eclipse. The owner names it.
- **Q4. Attempts free, or a cost?** *Recommendation:* free (F2). The grind
  is in the perks, and a cost to try would only make the player wait for a
  forecast instead of trying.

## Progress log

- 2026-12-07: written. Nothing built. Needs
  [character-progress.md](character-progress.md) and
  [perks.md](perks.md) first.
