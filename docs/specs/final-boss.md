# The final boss

**Status: Building** (first version 2026-12-10; the design itself is still the owner's to review, and the log at the foot lists the guesses).

The mockups in `docs/designs/final-boss/` (also at
https://claude.ai/artifact/LAzvmby1y2yvaPAwPdXiqb) show the earlier
"Moon-Eater" version: the face-off's staging, the climber drawn in its
looks and the boss's card still hold; the story, the boss and the moon do
not. They are redrawn once this text is agreed.

## Why

Prestige 0 has two goals: beat all five towers, then beat the final boss.
The boss is what the endgame grind is for. It shows itself once a character
has cleared the Needle, can be attempted whenever the player likes, and
cannot be beaten without a fully upgraded climber **and** the Hunt's
keystones ([perks.md](perks.md)). Beating it starts that character's Blood
Moon.

## The story

It continues the owner's Blood Moon design (the "The Blood Moon" artifact,
2026-12-04: "When the Eclipse fell, something beneath the five towers broke
loose. Its power has soaked into the moon and stained it red"):

- The five towers stand on the points of a pentagram, a **seal** over
  something beneath them. Each tower's boss is a **warden** of its point,
  and each clear breaks one. Through the broken points the thing leaks up,
  and the cleared towers' monsters start coming up **tainted**
  ([perks.md](perks.md)).
- When the Eclipse, the last warden, falls, the seal is broken at every
  point. The thing beneath **rises through the Needle**, and the climber
  meets it on the Needle's summit, under a moon that is still pale.
- Each of its five phases uses the power it drew through one broken point:
  the first tower's toll, the second's venom, and so on (F11).
- When it falls, its power does not die with it. It pours up into the moon
  and stains it red, and the pulse throws the climber off the summit: the
  Blood Moon design's own cutscene, which now plays after this win instead
  of after the Needle's first clear (F22).

Its name is the owner's (Q3). This spec calls it **the thing beneath**.

## Words used here

- **Attempt**: one fight against the final boss, from the gate. Not a
  climb: there are no floors, only the summit.
- **Phase**: one part of the fight. Five, one for each broken point.
- **Tainted**: anything the thing beneath has touched; it is the source, so
  it counts, and every perk works against it ([perks.md](perks.md)).
- **Keystone**: a one-rank perk of the Hunt that answers one phase.
- **Face-off**: the short cutscene before an attempt.

## Requirements

### Reaching it and attempting it

- **F1 (Must)** The final boss is hidden until the character has cleared the
  Needle: no place on the Towers screen, no button, no word of it (the
  Hunt's keystones say only "something beneath the towers"). The Needle's
  clear reveals it with a milestone on the gate card (`src/milestones.ts`).
  Its progress is the character's own
  ([character-progress.md](character-progress.md)).
- **F2 (Must)** It can be attempted any time the character is at the gate,
  as often as the player likes, at no cost. It has its own place on the
  Towers screen, at the Needle's tip, and a card with the Attempt button,
  its phases, the best attempt and the forecast.
- **F3 (Must)** An attempt is one fight. The character enters at full
  health with everything it has. A fall ends the attempt and returns it to
  the gate, keeping everything, as a fall in a tower does. Auto-climb never
  starts an attempt, and after one the climber goes back to the tower it was
  climbing.
- **F4 (Must)** Each character keeps its attempts: how many, and the best
  (the share of the boss's health taken, and the phase reached). The card
  and its place on the Towers screen show them.
- **F5 (Should)** An attempt drops nothing. The grind is in the towers'
  tainted; a reward for losing would make attempting the way to farm.

### The face-off

- **F6 (Must)** Starting an attempt plays the **face-off**: the climber, as
  it looks now, facing the thing beneath on the Needle's summit. Its beats:
  letterbox and one line of story; the summit under the pale moon, the glass
  cracking; the climber walks in; the climber's card (class, level, gear);
  the thing rises through the broken glass, a flash, its name; a split "VS"
  with both close up; Begin. About 9 seconds.
- **F7 (Must)** The climber is drawn from the same art the room uses
  (`climberLook` / `lanternLook` in `src/ui/lantern.ts`), so every class and
  look shows as it is, and a new look or class needs nothing extra.
- **F8 (Must)** A tap skips to the VS frame; a second tap begins. The full
  face-off plays on a character's first attempt; later attempts play only
  the VS frame unless Settings say "always" (a `Choice`: always / first time
  / never, default first time).
- **F9 (Must)** It is drawn the way the meditation and timewarp scenes are:
  one small canvas (`src/render/faceoff.ts`), a backdrop painted once by a
  Python script (`scripts/faceoff-art/`, into `src/ui/faceoff/`), scaled up
  without smoothing, a frame only while it plays, nothing animated in the
  DOM (`CLAUDE.md`, "Performance"). The summit and moon match the Blood Moon
  cutscene's, so the two scenes read as one place before and after.
- **F10 (Should)** Level of effort, the owner's call (Q5):
  - **A, a title card**: both sprites on black with names. About a day.
  - **B, a scene** (recommended): one painted backdrop, the room's sprites,
    a short timeline in code. Every look for free. Two to four days with
    the art.
  - **C, bespoke**: large hand-drawn poses per class and look and reveal
    frames. A week or more; only the last look needs drawing if the climber
    is always Ascended by then, as the owner expects.

### How the fight goes

- **F11 (Must)** Five phases, moving on at set shares of the boss's health
  (default every 20%). Each turns the power of one broken point, and its
  tower's rule, against the climber:

  | Phase | Drawn through | What it does | Answered by (keystone) | Its seal shard from |
  | --- | --- | --- | --- | --- |
  | 1 · the Toll | the Crooked Spire | slow, very heavy blows that stun | Unshaken: no stun | the Bell Warden |
  | 2 · Venom | the Twin Fangs (stacking venom) | every blow adds a stack of poison | Clean Blood: stacks half as high | the Fang Matriarch |
  | 3 · the Tide | the Drowned Beacon (the sea mends) | it mends unless pressed | Rending Light: each hit stops the mending for 2 s | the Lamp Keeper |
  | 4 · the Weighing | the Hanging Ziggurat (the Weighing) | the climber's stats are tipped | Unweighed: no tipping | the Hanged King |
  | 5 · the Echo | the Starless Needle (echoes) | its blows repeat | Stillness: echoes at half strength | the Eclipse |

  Each keystone is paid in the seal shard of the warden whose point its
  phase draws through: the seal's own piece answers that power. Each phase's
  numbers live in a new `src/game/data/final.ts`, and its mechanic reuses
  the tower rule's code in `combat.ts` / `stats.ts` where it can, so one
  rule has one owner.
- **F12 (Must)** A keystone changes only its own phase. Without keystones
  the phases still go on, so a strong enough climber could beat some of
  them unanswered: keystones are a large help, not a key. The Hunt's other
  perks (more damage to the tainted, softer tainted blows) count in every
  phase.
- **F13 (Must)** The fight is a race. Its own enrage clock (`FINAL_ENRAGE`,
  a dial, default 3 minutes) replaces the towers' `ENRAGE_AFTER`, so health
  alone cannot outlast it and damage alone cannot ignore the phases. Fury
  (`furyOf`) applies as in every fight.
- **F14 (Must)** All luck from `rand(g)`, seeded like a room (`roomSeed`),
  so forecasts and meditation can set an imagined upgrade beside the climber
  attempt by attempt (`gainOver`).
- **F15 (Must)** Each phase change is seen and heard: the boss's look
  shifts, the summit's light turns to the drawn tower's, a line in the feed
  names the phase.

### How hard

- **F16 (Must)** Measured with the bot on 12 seeds per class, by forecast:
  - **No perks**: a character with every gear rank and tier, at the bot's
    level after the Needle, never wins.
  - **Fully upgraded** (every gear rank, all five keystones, the Hunt's
    other perks well along): wins 80% of attempts or more.
  - **In between** is where the choosing lives: no single keystone is
    required, and any four with a good build win some attempts, so the order
    the tree is bought in matters (`npm run balance` reports the win chance
    with each keystone left out).
- **F17 (Must)** Every number of the boss and its phases is a dial (family
  `'final'`), and the dials page shows them.

### Forecasts, meditation and the bot

- **F18 (Must)** Forecasts can play attempts. The card shows a **chance to
  win** and the share of health a usual attempt takes, from the forecast
  workers. `simulate` in `forecast.ts` learns this new way for a climb to
  end (`CLAUDE.md`, "Forecasts").
- **F19 (Must)** Meditation gets a goal for the boss (`Goal` gains
  `'final'`). Its score is the **share of the boss's health a usual attempt
  takes**, not the chance to win, which stays at 0% too long to rank
  anything; the row shows the chance beside it once above 0. The goal weighs
  every kind of upgrade, perk ranks included ([perks.md](perks.md), P25), and
  its "tower" is the summit alone (`meditationTowers`).
- **F20 (Must)** The bot plays the endgame: after the Needle it hunts and
  buys perks ([perks.md](perks.md), P26), keeps buying gear, and attempts the
  boss when its forecast chance to win is 50% or more. `npm run balance`
  reports, per class, the minutes from the Needle's clear to the first win
  and the attempts it took. A rule fails if a seed never wins, or if the
  time is far outside the endgame's target ([endgame.md](endgame.md), Q1).

### Winning

- **F21 (Must)** A win is recorded on the character (a stage `final` in its
  tower progress) and in the account record (`save.cleared.final`,
  [character-progress.md](character-progress.md), C8). It is the
  character's milestone on the gate card.
- **F22 (Must)** A win starts that character's **Blood Moon** with the
  Blood Moon design's cutscene: the thing's power pours into the moon, the
  moon turns red, the pulse throws the climber off the summit. Until the
  Blood Moon spec is built, the win plays that cutscene (or, before it is
  built, a line on the gate card) and records the win; nothing else
  changes.
- **F23 (Must)** After a win the boss can still be attempted (for the
  account record and whatever the Blood Moon builds on it).

### Content

- **F24 (Must)** Like any boss, and checked by the existing content tests:
  Lantern-lit art split into parts (its own file in `ui/towers/`), a rig
  (`render/towers/`), an attack effect and sound for each phase's blow
  (`BOSS_ATTACK`-style, five instead of two), a look in `looks.ts`. Larger
  than any other boss: a 64px grid, drawn at 4× in the room (256 room
  pixels, against 240 for a tower's boss and 96 for the climber). It should
  look like the source of the taint: the same dark veins and lit eyes the
  tainted monsters wear (perks.md, P10), on something that has never been
  seen above ground.
- **F25 (Must)** Its own arena: the Needle's summit (black glass, the pale
  moon, the four other towers far below), painted like a tower's scenery (a
  `SceneryTheme`, a `ROOM_SETS` entry for one boss room, a theme block in
  `styles.css`, still and unanimated), and its own tune in `tunes.ts`. No
  floors, no minimap.

## How it fits the code (proposed)

The boss is **not** a sixth tower: a tower brings a gear band, materials,
drops, floors and a place in `TOWER_ORDER`, and the progression checks
expect all of them. Instead:

| Part | Place |
| --- | --- |
| `FINAL` (numbers, phases, which keystone answers each), its dials | new `src/game/data/final.ts`, passed on by `data.ts` |
| the attempt as a run of one room (`run.kind: 'final'`), entering, ending, recording | `run.ts`, `combat.ts` (phases, keystones, the clock), `sim.ts` |
| the forecast of an attempt | `forecast.ts` (`simulate`), `forecasting.ts` |
| meditation goal | `optimize.ts`, `upgrades.ts`, `meditating.ts`, `Meditation.tsx` |
| its place on the Towers screen, the card, results | `TowerSelect.tsx`, `TowerView.tsx`, `gate.tsx` |
| the face-off | `src/render/faceoff.ts`, `src/ui/FaceOff.tsx`, `scripts/faceoff-art/`, `src/ui/faceoff/`, a setting in `settings.ts` |
| art, rig, effects, looks, sounds, arena, tune | `ui/towers/final.ts`, `render/towers/final.ts`, `looks.ts`, `soundEvents.ts` + `sound.ts`, `ui/scenery/`, `tunes.ts` |
| the bot and the report | `bot.ts`, `progression.ts` |
| places in the usage paths (the face-off, the card) | `src/store/usage.ts` (`placeOf`) |

## Checks that prove it works

- Tests: the boss is hidden until this character has cleared the Needle; an
  attempt is one room and ends at the gate either way; phases change at
  their thresholds; each keystone changes only its phase; a forecast of an
  attempt matches a real one on the same seed; a win writes the character
  and the account record.
- `content.test.ts` and the render tests cover its art, rig, effects,
  sounds, scenery, tune and the face-off's art.
- `npm run balance`: F16's three cases and F20's report, on 12 seeds per
  class. Tower times unchanged.
- `node scripts/bench.cjs` with the boss on screen, against the Needle's
  boss: no slower. `scripts/frame-steps.cjs` during the face-off: no frames
  out of step. Then play a loss and a win in `npm run preview`.
- When done: `README.md` and `CLAUDE.md` describe it; this spec moves to
  Done.

## Settled by the owner

- 2026-12-08: the boss shows itself only after the Needle is cleared.
- 2026-12-08: an attempt opens with a pixel-art face-off of the climber in
  its current looks; the effort is still open (Q5).
- 2026-12-08: the boss counts in meditation.
- 2026-12-08: the climber will be fully upgraded by the time it can win
  (F16).
- 2026-12-08: the story must fit the Blood Moon design.

## Open questions for the owner

- **Q1. The thing beneath, rising to the summit?** It continues the Blood
  Moon design's "something beneath the five towers broke loose", and the
  fight on the summit hands straight into its cutscene. *Recommendation:*
  yes. The other staging is a descent to the roots under the five towers (a
  reversal for a game about climbing), but it needs a bridge back up to the
  summit for the cutscene.
- **Q2. Phases drawn through the five broken points?** *Recommendation:*
  yes: it ties the boss to every tower and every warden, and the keystones to
  the seal shards.
- **Q3. Its name and look.** Ideas: the Sleeper Below, the Unsealed, the
  Root. Is it apart from the Blood Moon's five pact demons (Vesh, Merrow,
  Ossuar, Sahn-Ka, Corvane), or are they pieces of it that the pentagram
  later lets the climber bargain with? *Recommendation:* pieces of it: it
  ties the Blood Moon's pacts to what was beaten.
- **Q4. Attempts free?** *Recommendation:* free (F2) and rewardless (F5).
- **Q5. How much face-off?** A, B or C (F10). *Recommendation:* B.

## Progress log

- 2026-12-07: written. Nothing built. Needs
  [character-progress.md](character-progress.md) and
  [perks.md](perks.md) first.
- 2026-12-08: the Moon-Eater above the Needle, the face-off, keystones from
  a perk tree, a meditation goal. Mockups drawn.
- 2026-12-08: rewritten to fit the owner's Blood Moon design: the towers are
  a seal, the thing beneath rises through the Needle and is fought on its
  summit, its phases draw through the five broken points, keystones take the
  wardens' seal shards, and the win plays the Blood Moon cutscene. For
  review; nothing built.
- 2026-12-10: **first version built** (branch `claude/project-thread-4msd4k`).
  The boss and its five phases fight in the simulation (`data/final.ts`,
  `run.ts`: `attemptFinal`, `finalOpen`, `isAttempt`; `combat.ts`:
  `notePhase`), an attempt starts from a card on the Towers screen with a
  forecast of it, pays nothing, is counted on its own
  (`save.towers.summit`), and the first win is kept and gets a milestone.
  `node scripts/final.cjs` measures F16. **Guesses to settle:**
  - The summit is a stage of its own (`SUMMIT`, in `TOWERS` and `STAGES`
    but not `TOWER_ORDER`); it wears the Needle's rooms and tune, and the
    boss wears the Lidless Eclipse's figure, tainted (`FINAL_WEARS`), until
    F24's art exists. Its name is a placeholder (Q3).
  - Phases never turn back when it mends. Phases 2 to 4 are the towers'
    own rules turned on (`ruleOf`).
  - **Sizing (1 seed a class, 12 attempts, so rough):** health 68, power
    1.1, a blow every 1.2 s, `FINAL_DEPTH` 52, enrage at 180 s. A slow
    heavy blow was stopped whole by Bulwark and wards, so the fight is a
    race against the enrage with quick light blows. As the Needle falls:
    0% won. Every gear rank, no perks: 0% (Knight takes 46% of its health,
    Spellwright 11%). The whole tree: Knight 100%, Spellwright 75%.
  - **F16's middle does not hold yet:** leaving any one keystone out
    changes nothing (the ranked perks and Killing Blow carry the race),
    and the five keystones alone never win. The phases need to cost a
    climber without the answer more (see `ISSUES.md`).
  - Not built: the face-off (F3), the boss's own art, rig, sounds, arena
    and tune (F23 to F26), the meditation goal (F19), the bot and the
    balance report (F20), the Blood Moon hand-off (F8), the dials page.

- 2026-12-10: the owner asked that the way to the fight be clear. Once the
  Needle is cleared, every gate (the tower map's card and the room's bar)
  has a "Face the Unsealed" button that starts an attempt on the spot, the
  top bar's Towers button carries a mark until the boss has fallen, and the
  milestone for breaking the seal points at both. The boss is named the
  Unsealed (the owner left the name to pick; Q3 is settled).
- 2026-12-10: meditation has the boss as a goal (`Goal` `'boss'`): the share of its health an attempt takes, weighed on the summit, with the Hunt's perks among the upgrades and every wait counted across a climb and a hunt in each tower (`waitAcross`). The list only: no path or tree yet. The dials page shows the phases with their keystones.
