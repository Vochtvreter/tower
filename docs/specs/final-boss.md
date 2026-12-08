# The final boss

**Status: Draft** (the owner's direction, 2026-12-07; reworked 2026-12-08
with a face-off cutscene, keystones from the Bloodline in place of seals, and
a meditation goal; see [endgame.md](endgame.md))

**Mockups:** `docs/designs/final-boss/index.html` (open from disk; also
published at https://claude.ai/artifact/LAzvmby1y2yvaPAwPdXiqb): the
Towers screen before and after, the face-off cutscene (playable, every class
and look), the boss's card, the Bloodline page and meditation's boss goal.
The climbers there are the game's own sprites; the boss is a sketch, not
final art. Every number in the mockups is made up.

## Why

Prestige 0 has two goals: beat all five towers, then beat the final boss.
The boss is what the endgame grind is for. It shows itself once a character
has cleared the Needle, can be attempted whenever the player likes, and
cannot be beaten without a fully upgraded climber **and** the Bloodline
([perks.md](perks.md)). Beating it starts that character's Blood Moon, the
stage where the Pentagram lives (its own spec, later).

**Proposed story and name** (Q3): above the Starless Needle there are no
stars because something ate them, and the moon with them: **Vharzul, the
Moon-Eater**, a demon with the swallowed moon burning in its chest. Beating
it lets the moon back out, red: the **Blood Moon** begins. It is the first
**demon** the climber meets, which is what the Bloodline's perks are for, and
the Blood Moon brings more of its kind.

## Words used here

- **Attempt**: one fight against the final boss, from the gate. It is not a
  climb: there are no floors, only the boss's arena.
- **Phase**: one part of the fight. The boss has five, one echoing each
  tower and its rule.
- **Demon**: an enemy kind (`kin: 'demon'` on its `EnemyDef`). The final
  boss is the only demon in prestige 0. No monster in towers I to V is one.
- **Keystone**: a one-rank node of the Bloodline ([perks.md](perks.md)) that
  answers one phase. Replaces the earlier draft's "seals".
- **Face-off**: the short cutscene before an attempt.

## Requirements

### Reaching it and attempting it

- **F1 (Must)** The final boss is hidden until the character has cleared the
  Needle: no place on the Towers screen, no button, no word of it. Clearing
  the Needle reveals it (a milestone on the gate card, `src/milestones.ts`)
  and from then on it is open for that character. Its progress is the
  character's own ([character-progress.md](character-progress.md)).
- **F2 (Must)** It can be attempted any time the character is at the gate,
  as often as the player likes, at no cost. It has its own place on the
  Towers screen (above the five towers) and a card (mockup frame 3) with
  the Attempt button, its phases, the best attempt and the forecast.
- **F3 (Must)** An attempt is one fight. The character enters at full
  health with everything it has (build, skills, gear, Bloodline). A fall
  ends the attempt and returns it to the gate, keeping everything, as a fall
  in a tower does. Auto-climb never starts an attempt by itself, and after
  an attempt the climber goes back to the tower it was climbing.
- **F4 (Must)** Each character keeps its attempts: how many, and the best
  (the share of the boss's health taken, and the phase reached). The card
  and the boss's place on the Towers screen show them, so a player sees
  progress between wins.
- **F5 (Must)** An attempt brings souls ([perks.md](perks.md), B6) for the
  share of the boss's health taken, so a lost attempt still moves the
  Bloodline a little. Never more than a fair hour of farming the Needle, so
  attempting is never the way to grind.

### The face-off (cutscene)

- **F6 (Must)** Starting an attempt plays the **face-off**: the climber, as
  it looks now, facing the boss. Its beats (mockup frame 2): letterbox and
  one line of story; the eaten moon over the Needle with the boss only a
  shape; the climber walks in; the climber's card (class, level, gear);
  the boss's eyes, a flash, the boss lit, its name; a split "VS" with both
  close up; Begin. About 9 seconds.
- **F7 (Must)** The climber is drawn from the same art the room uses
  (`climberLook` / `lanternLook` in `src/ui/lantern.ts`), so every class and
  every look shows as it is, and a new look or class needs nothing extra.
- **F8 (Must)** A tap skips to the VS frame; a second tap begins. The full
  face-off plays on a character's first attempt; later attempts play only
  the VS frame (about 2 seconds) unless Settings say "always" (a `Choice`:
  always / first time / never, default first time).
- **F9 (Must)** It is drawn the way the meditation and timewarp scenes are:
  one small canvas (`src/render/faceoff.ts`), a backdrop painted once by a
  Python script (`scripts/faceoff-art/`, into `src/ui/faceoff/`), scaled up
  without smoothing, a frame only while it plays, and nothing animated in
  the DOM (`CLAUDE.md`, "Performance"). It has its own short sting in
  `tunes.ts` or a recipe in `sound.ts`.
- **F10 (Should)** Level of effort, the owner's call (Q6). Three levels,
  with the mockup at B:
  - **A, a title card**: both sprites on black with names. About a day.
  - **B, a scene** (recommended): one painted backdrop, the room's sprites,
    a short timeline in code. Every look for free. Two to four days with the
    art.
  - **C, bespoke**: hand-drawn large poses per class and look and reveal
    frames for the boss. A week or more, and redone with every new class or
    look. Only worth it if the climber is always Ascended by then (the owner
    expects it will be), in which case only the last look needs drawing.

### How the fight goes

- **F11 (Must)** Five phases, moving on at set shares of the boss's health
  (default: every 20%). Each brings the boss's own form of its tower's
  rule:

  | Phase | Echoes | What it does | Answered by (keystone) |
  | --- | --- | --- | --- |
  | 1 · the Toll | the Crooked Spire | slow, very heavy blows that stun | Unshaken: no stun |
  | 2 · Venom | the Twin Fangs (stacking venom) | every blow adds a stack of poison | Clean Blood: stacks half as high |
  | 3 · the Tide | the Drowned Beacon (the sea mends) | the boss mends unless pressed | Rending Light: each hit stops the mending for 2 s |
  | 4 · the Weighing | the Hanging Ziggurat (the Weighing) | the climber's stats are tipped | Unweighed: no tipping |
  | 5 · the Echo | the Starless Needle (echoes) | the boss's blows repeat | Stillness: echoes at half strength |

  Each phase's numbers live in a new `src/game/data/final.ts`, and its
  mechanic reuses the tower rule's code in `combat.ts` / `stats.ts` where it
  can, so one rule has one owner.
- **F12 (Must)** A keystone changes only its own phase. Without keystones
  the phases still go on, so a strong enough climber could beat some of them
  unanswered. Keystones are a large help, not a key, and the Bloodline's
  other perks (more damage to demons, softer demon blows) count in every
  phase.
- **F13 (Must)** The fight is a race. It has its own enrage clock
  (`FINAL_ENRAGE`, a dial, default 3 minutes) in place of the towers'
  `ENRAGE_AFTER`, so health alone cannot outlast it, and damage alone
  cannot ignore the phases. Fury (`furyOf`) applies as in every fight, with
  its own dials if the length needs them.
- **F14 (Must)** All luck from `rand(g)`, seeded like a room (`roomSeed`),
  so forecasts and meditation can set an imagined upgrade beside the climber
  attempt by attempt (`gainOver`).
- **F15 (Must)** Each phase change is visible and audible: the boss's look
  shifts, the arena's light turns to the echoed tower's, a line in the feed
  says which phase it is.

### How hard

- **F16 (Must)** Measured with the bot on 12 seeds per class, by forecast:
  - **Bloodline empty**: a character with every gear rank and tier at the
    bot's level after the Needle never wins.
  - **Fully upgraded** (every gear rank, all five keystones, the Bloodline's
    first rows well along): wins most attempts (80% or more).
  - **In between** is where the choosing lives: no single keystone is
    required. Any four keystones and a good build win some attempts, so the
    order the tree is bought in matters (`npm run balance` reports the win
    chance with each keystone left out).
- **F17 (Must)** Every number of the boss and its phases is a dial (family
  `'final'`), and the dials page shows them.

### Forecasts, meditation and the bot

- **F18 (Must)** Forecasts can play attempts. The card shows a **chance to
  win** and the share of health a usual attempt takes, from the forecast
  workers as the build bar does now. `simulate` in `forecast.ts` learns this
  new way for a climb to end (`CLAUDE.md`, "Forecasts").
- **F19 (Must)** Meditation gets a goal for the boss (`Goal` gains
  `'final'`; mockup frame 5). Its score is the **share of the boss's health
  a usual attempt takes** (`goalScore`, `goalFigure`), not the chance to
  win: the chance stays at 0% for a long time and could not rank anything.
  The row shows the chance to win beside it when it is above 0. The goal
  weighs every kind of upgrade, Bloodline ranks included
  ([perks.md](perks.md), B17), and its "tower" is the arena
  (`meditationTowers` returns it alone).
- **F20 (Must)** The bot plays the endgame: after the Needle it grinds the
  Bloodline ([perks.md](perks.md), B19), keeps buying gear, and attempts the
  boss when its forecast chance to win is at least 50%. `npm run balance`
  reports, per class, the minutes from the Needle's clear to the first win
  and the attempts it took. A rule fails if a seed never wins, or if the
  time is far outside the endgame's target ([endgame.md](endgame.md), Q1).

### Winning

- **F21 (Must)** A win is recorded on the character (as a stage `final` in
  its tower progress) and in the account record (`save.cleared.final`,
  [character-progress.md](character-progress.md), C8). It is the
  character's milestone on the gate card.
- **F22 (Must)** A win starts that character's **Blood Moon**. Until the
  Blood Moon spec is built, this only shows: the gate card says the Blood
  Moon has begun, and the arena's moon turns red. No other system changes.
- **F23 (Must)** After a win the boss can still be attempted (for the
  account record, for souls, and for whatever the Blood Moon builds on it).

### Content

- **F24 (Must)** Like any boss, and checked by the existing content tests:
  Lantern-lit art, split into parts (`ui/towers/` style, its own file); a
  rig (`render/towers/` style); an attack effect and sound for each phase's
  blow (`BOSS_ATTACK`-style, five instead of two); a look in `looks.ts`.
  Drawn larger than other bosses: a 64px grid, at 4× in the room (256 room
  pixels, against 240 for a tower's boss and 96 for the climber).
- **F25 (Must)** Its own arena: the top of the Needle under the eaten moon,
  painted like a tower's scenery (`SceneryTheme`, a `ROOM_SETS` entry for
  one boss room, a theme block in `styles.css`, still and unanimated), and
  its own tune in `tunes.ts`. No floors, no minimap.
- **F26 (Should)** It drops nothing but souls (F5). The reward is the win
  and the Blood Moon.

## How it fits the code (proposed)

The boss is **not** a sixth tower. A tower brings a gear band, materials,
drops, floors and a place in `TOWER_ORDER`, and the progression checks
expect all of them. Instead:

| Part | Place |
| --- | --- |
| `FINAL` (the boss's numbers, phases, which keystone answers each), its dials | new `src/game/data/final.ts`, passed on by `data.ts` |
| `kin` on `EnemyDef` | `src/game/data/enemies.ts` |
| the attempt as a run of one room (`run.kind: 'final'`), entering, ending, recording, its souls | `run.ts` (start and end), `combat.ts` (phases, keystones, the clock), `sim.ts` (passed on) |
| the forecast of an attempt | `forecast.ts` (`simulate`), `forecasting.ts` |
| meditation goal | `optimize.ts`, `upgrades.ts`, `meditating.ts`, `Meditation.tsx` |
| its place on the Towers screen, the card and results | `TowerSelect.tsx`, `TowerView.tsx`, `gate.tsx` |
| the face-off | `src/render/faceoff.ts`, `src/ui/FaceOff.tsx`, `scripts/faceoff-art/`, `src/ui/faceoff/`, a setting in `settings.ts` |
| art, rig, effects, looks, sounds, arena, tune | `ui/towers/final.ts`, `render/towers/final.ts`, `looks.ts`, `soundEvents.ts` + `sound.ts`, `ui/scenery/`, `tunes.ts` |
| the bot and the report | `bot.ts`, `progression.ts` |
| a place in the usage paths (the face-off, the card) | `src/store/usage.ts` (`placeOf`) |

## Checks that prove it works

- Tests: the boss is hidden until this character has cleared the Needle;
  an attempt is one room and ends at the gate either way; phases change at
  their thresholds; each keystone changes only its phase; a forecast of an
  attempt matches a real one on the same seed (the pattern the tower rules
  already have); a win writes the character and the account record; an
  attempt's souls follow the share taken.
- `content.test.ts` and the render tests cover its art, rig, effects,
  sounds, scenery, tune and the face-off's art.
- `npm run balance`: F16's three cases and F20's report, on 12 seeds per
  class. Tower times are unchanged.
- `node scripts/bench.cjs` with the boss on screen, against the Needle's
  boss: no slower. `scripts/frame-steps.cjs` during the face-off: no frames
  out of step. Then play it in `npm run preview`, both a loss and a win.
- When done: `README.md` and `CLAUDE.md` describe it. This spec moves to
  Done.

## Settled by the owner

- 2026-12-08: the boss shows itself only after the Needle is cleared.
- 2026-12-08: starting an attempt plays a pixel-art face-off of the climber
  in its current looks against the boss; how much effort goes into it is
  still open (Q6).
- 2026-12-08: the boss counts in meditation.
- 2026-12-08: the climber will be fully upgraded by the time it can win
  (F16).

## Open questions for the owner

- **Q1. Keystones, not seals?** The Bloodline is a tree now
  ([perks.md](perks.md)), so the five answers to the phases are keystones in
  it rather than rewards for maxing a perk. *Recommendation:* yes.
- **Q2. Five phases echoing the towers?** *Recommendation:* yes. It ties the
  boss to everything climbed before it. The mechanics in F11 are a first
  proposal.
- **Q3. Its name and look.** Proposed: Vharzul, the Moon-Eater, a horned
  demon with the swallowed moon in its chest, standing on the Needle's top
  (mockup). Alternatives: the Hollow Sun, the Starless King, the Last Bell.
- **Q4. Attempts free, or a cost?** *Recommendation:* free (F2). The grind
  is in the Bloodline, and a cost to try would only make the player wait
  for a forecast instead of trying.
- **Q5. A teaser before the Needle?** The owner said it becomes visible
  after the Needle (F1). A dim, unnamed shape above the towers from the
  start would hint at it. *Recommendation:* no teaser, as the owner said;
  the Bloodline's keystones say "answers something above the Needle" until
  then, which is hint enough.
- **Q6. How much face-off?** Level A, B or C (F10). *Recommendation:* B,
  as in the mockup, since it shows every look with no extra art.

## Progress log

- 2026-12-07: written. Nothing built. Needs
  [character-progress.md](character-progress.md) and
  [perks.md](perks.md) first.
- 2026-12-08: reworked from the owner's new direction: hidden until the
  Needle; the face-off cutscene (F6 to F10); keystones of the Bloodline
  answer the phases; demons as an enemy kind; attempts bring souls; the
  meditation goal scores health taken. Mockups in
  `docs/designs/final-boss/`. Nothing built.
