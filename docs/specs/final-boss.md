# The final boss

**Status: Building** (first version 2026-12-10; the design itself is still the owner's to review, and the log at the foot lists the guesses).

The mockups in `docs/designs/final-boss/` (also at
https://claude.ai/artifact/LAzvmby1y2yvaPAwPdXiqb) show the earlier
"Moon-Eater" version: the face-off's staging, the climber drawn in its
looks and the boss's card still hold; the story, the boss and the moon do
not. They are redrawn once this text is agreed.

## Why

The first set has two goals: beat all five towers, then beat the final boss.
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
  its phases, the best attempt and the forecast. Once beaten, the rematch is
  offered at the Needle's gate and on the Towers screen only, not at the
  blood towers' gates (playtest Blood Moon round 3).
- **F3 (Must)** An attempt is one fight. The character enters at full
  health with everything it has. A fall ends the attempt and returns it to
  the gate, keeping everything, as a fall in a tower does. The gate never
  starts an attempt by itself, and after one the climber goes back to the tower it was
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
  | 2 · Venom | the Twin Fangs (stacking venom) | every blow adds a stack of poison, which no ward meets and while which nothing heals | Clean Blood: stacks a quarter as strong, healing works | the Fang Matriarch |
  | 3 · the Tide | the Drowned Beacon (the sea mends) | it mends unless seared, and only Rending Light sears it (Ember Glyph does not) | Rending Light: each hit stops the mending for 2 s | the Lamp Keeper |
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
  (`furyOf`) applies as in every fight. Past the enrage nothing turns a
  blow aside whole (Bulwark, Last Vigil's moment), in every fight; and an
  attempt still going at `FINAL_TIMEOUT` (600 s) ends as a loss.
- **F14 (Must)** All luck from `rand(g)`, seeded like a room (`roomSeed`),
  so forecasts and meditation can set an imagined upgrade beside the climber
  attempt by attempt (`gainOver`).
- **F15 (Must)** Each phase change is seen and heard: the boss's look
  shifts, the summit's light turns to the drawn tower's, a line in the feed
  names the phase.

### How hard

- **F16 (Must)** **The fight is a ladder, and every rung is higher than the
  last** (the owner, 2026-12-10, and again 2026-12-16: one phase was a wall
  and the next fell by itself; each phase must be harder than the one
  before, with no wall early and no automatic win after it). A keystone
  helps; it does not unlock:
  - Without its keystone a later phase lets half the climber's damage bite
    (`guard`), and its pressure grows with every blow the boss strikes
    there, slowly enough that a climber gets further into the phase with
    every hour of the Hunt and stops dead nowhere.
  - Each phase is tougher and hits harder than the one before, keystone or
    not (`tough`, `blow` in `FINAL_PHASES`; the Unsealed Reborn does not
    read them).
  - Measured on a save from every two hours of the bot's Hunt
    (`node scripts/final.cjs --ladder`, and the progress log's table): the
    share of its health a usual attempt takes rises through the whole
    Hunt, each keystone is worth a clear step, and the wins come at about
    the hours the Hunt is pinned at. A strong climber may win a keystone
    short: that is allowed.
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
  moon turns red, the pulse throws the climber off the summit, and the
  scene follows the fall down the Needle's flank and fades to black
  before the climber lands (built 2026-12-13, `falling` in
  `render/faceoff.ts`); the Towers screen's card of the beaten boss plays
  it again ("Replay", `playBloodMoon`). A win in a tab in the background
  plays it once the player is back, and the climbs go on until then
  (`moonDue`, 2026-12-23). Until the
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
- 2026-12-10: **the boss is a ladder** (F16 rewritten; the owner asked for
  keystones that carry a climber past phases). Each phase's pressure is
  health-relative and grows with every blow: the Toll stuns and shakes
  (`TOLL_SHOCK`), Venom's stacks strengthen (`FINAL_VENOM`), the Tide mends
  faster unless seared (`FINAL_MEND`), the Weighing blunts the climber's
  blows (`FINAL_WEIGH`), the Echo sounds louder (`FINAL_ECHO`); phases 2 to
  5 let 8 to 15% of damage bite without their keystone
  (`final.phase.<id>.guard`). Health 24, power 0.6. On two seeds a class:
  with the first k keystones a Knight ten hours into the hunt takes 31, 31,
  40, 67 and 88% of its health and wins with all five; a Spellwright 39,
  41, 58, 66, 83%, then wins. A climber fresh from the Needle takes 5%
  (Knight) or 18% (Spellwright) with none. The gate card's line after a
  loss names the phase and its keystone.
- 2026-12-10: the face-off (F6 to F10, level B, the owner's pick) is built:
  `src/render/faceoff.ts` paints the summit, the walk in, the cracks, the
  rise under a reddening moon and the split frame on one 355x200 canvas,
  twelve steps a second and only when the frame changes; `src/ui/FaceOff.tsx`
  lays the story's line, the climber's card, the name and Begin / Turn back
  over it. The game waits under it and nothing is given up until Begin
  (`attemptBoss`, `beginAttempt`, `ui.faceoff`). Settings have "Final boss
  face-off" (always, first time, never). Off the spec: the backdrop is
  painted in code once, not by a Python script, and the climber is its
  whole figure in its looks, stepped, not its rig.
- 2026-12-10: the boss has a figure of its own (`FINAL_WEARS = 'unsealed'`,
  `src/ui/towers/summit.ts`, `src/render/towers/summit.ts`): the Eclipse's
  shapes in blood and cinder with one cold eye and the five towers' seals
  turning about it, no taint tone, and its own sounds (a toll, then a
  beam). It is still the Eclipse's silhouette, rig and attack effects, and
  it fights in the Needle's rooms to the Needle's boss tune: a figure drawn
  from nothing, an arena and a tune are F24's rest.
- 2026-12-10: meditation has the boss as a goal (`Goal` `'boss'`): the share of its health an attempt takes, weighed on the summit, with the Hunt's perks among the upgrades and every wait counted across a climb and a hunt in each tower (`waitAcross`). The list only: no path or tree yet. The dials page shows the phases with their keystones.
- 2026-12-10: the win hand-off (F21 to F23). `bloodMoon(g)` in `run.ts`
  is the one place that says the Blood Moon has begun (the summit is
  cleared); a first win plays its rising (`paintMoonrise`,
  `src/ui/BloodMoon.tsx`, `ui.bloodMoon`: the boss's light climbs to the
  moon, the moon turns red, the pulse throws the climber off), the moon on
  every map is red from then on (`--sc-moon-blood`, `.blood-moon`), and the
  boss's card says so. Nothing else changes and the boss can be fought
  again. Not here: the account record (`save.cleared.final`), which waits
  for per-character progress.
- 2026-12-11 (playtest round 2, R2-B2): the fight could be stood off. A
  Knight whose Bulwark came round before nearly every swing (speed shortens
  its cooldown) and whose Shield Bash stunned between them was hurt once in
  a whole attempt, and in the Tide or the Weighing, where the pressure is
  on his damage, the boss mended as fast as it was hit: 8 of 80 random
  Knight endgame builds never ended (4 attempts each at the forecast's
  1,800 s cap). The enrage doubled only blows that landed. Now an enraged
  blow passes Bulwark and Last Vigil (armor, wards and Iron Will still
  soften it; in the towers from the fourth enraged swing, `RAGE_BREAKS`,
  where a Bulwark Knight could stand off a mending Beacon enemy: from the
  first, the Knight's Needle took 16.2 game hours, not 14.7), and `FINAL_TIMEOUT` ends an attempt as a
  loss whatever else happens. The same 80 builds all end, the stalled ones
  at 200 to 230 s with the share they held (0.40, 0.62 to 0.68); the rest
  are unchanged.
- 2026-12-11 (playtest round 3): after round 3's balance stream the Knight
  could skip Stillness (fully geared with the whole tree but it he won
  100%; 20 hours into the hunt with the first four keystones, 33 to 78%)
  and nearly Clean Blood (85%). The cause was not his bigger soft lines'
  damage but a hole in the Echo: it was set after Bulwark had turned a
  blow aside, so a Knight whose Bulwark came round for every blow never
  heard it. The Echo now sounds blocked or not, as the Toll and Venom do
  (a test holds it). Venom's `guard` is 0.10 (was 0.15) and the Echo's
  0.06 (was 0.08). `final.cjs`, 2 seeds x 20: whole tree but Stillness,
  Knight 0% (was 100%), Spellwright 0% (was 30%); but Clean Blood, Knight
  15% (was 85%), Spellwright 100% (unchanged: her wards soak the poison).
  Ladder (`--ladder 0.1,3,10,20`), first four keystones: Knight 0% won at
  every rung (88% of its health at 20 h), Spellwright 0, 0, 0, 8%. The
  Unshaken rung is still skippable by a strong climber (it was before), and
  the no-keystone rung runs high at 20 h (Knight 35%, Spellwright 56%).
- 2026-12-12 (playtest round 5): the win ends the game for now (the
  owner's call). After the Blood Moon's Continue the page stayed navy (Leo:
  Chrome kept the main screen's `content-visibility: hidden` after the
  scene left; it is now `visibility: hidden`, and a test holds it). Continue
  now goes to the Towers screen under a red sky and moon, which says the
  climber has finished the game; every tower and the summit stay playable.
- 2026-12-12 (round 5, the owner's call: game-breaking): fully geared
  with the whole tree the Spellwright won 100% without Clean Blood and
  without Rending Light. Two holes, not her numbers: her own Ember Glyph
  seared the boss, which held the Tide off as Rending Light does; and
  Venom's poison was cut by Ward Page and soaked by her wards, while
  Siphon healed (and Lifebind turned the overflow into more ward) faster
  than the stacks grew, with Glacial Tomb holding the blows that grow
  them. Now the glyph does not sear the final boss (only Rending Light
  does), and Venom is a phase's own harm like the Toll and the Echo: no
  ward or Iron Will meets it, and without Clean Blood nothing heals while
  it runs (`sours` on the poison, `healHero`). Venom's `guard` is 0.08
  (was 0.10). `final.cjs` (2 seeds x 20; the Spellwright's Clean Blood
  row on 4): whole tree but Rending Light, Spellwright 0% (was 100%),
  Knight 0% (unchanged); but Clean Blood, Spellwright 0% (was 100%),
  Knight 0% (was 5%). Whole tree 100% for both; Unweighed 0 to 4% and
  Stillness 0% as before; Unshaken still skippable by both (unchanged).
  Ladder at 20 h, first k keystones, Spellwright 36, 36, 40, 74, 90%
  (was 53, 54, 71, 74, 90%): the first keystone now carries her a phase
  and no further. Knight's ladder unchanged within a point or two.
  `hunt.cjs --seeds 3`: the boss falls after 23.8 / 24.3 / 23.4 h
  (Knight; was 24.3 / 23.3 / 25.4) and 24.7 / 22.7 / 23.4 h
  (Spellwright; was 22.9 / 21.8 / 22.6); her phase 4 now comes 4 to 5
  hours after phase 3 (was under an hour). Median wait 11 to 12 minutes.
- 2026-12-16: **a keystone helps, it does not unlock** (F16 rewritten; the
  owner, on the idle audit: one phase was a wall and the next fell by
  itself). Measured on main first (`final.cjs --ladder`): a usual attempt
  took 20 to 29% with no keystone, 22% with one, 40% with two, 60 to 73%
  with three, 76 to 89% with four, and won always with five; the wall was
  the `guard` (6 to 12% of the damage biting), and with every guard and
  pressure off the boss fell at hours 4 to 8 of the Hunt. Now: `guard` is
  0.5 for the four later phases; each phase has `tough` (its health counts
  that many times: 1.3, 2.3, 3.3, 4.2, 5) and `blow` (1, 1.1, 1.2, 1.3,
  1.4), which the Unsealed Reborn does not read; the keyless pressures are
  small (`TOLL_SHOCK` 0.0045 from 0.012, `FINAL_MEND` 0.00003 from 0.001,
  `FINAL_WEIGH` 0.02 from 0.08) and Venom's and the Echo's grow by
  `FINAL_PRESS` (a tenth of the first blow's) a blow where they doubled,
  tripled and so on; with the keystone both are as they were. Fitted on a
  save from every two hours of the bot's Hunt, seed 1, attempts off, 24
  attempts each. Usual share of its health at hours 0, 4, 8, 12, 16, 20,
  24: Knight 7, 11, 27, 54, 75, 92, 100% (38% of attempts won at 24 h with
  four keystones, all at 26 h with five); Spellwright 10, 27, 46, 55, 82,
  100, 100% (21% won at 20 h, 92% at 24 h); Hunter 6, 14, 41, 62, 85, 100,
  100% (46% won at 18 h). Without the newest keystone a climber still gets
  into the phase: Knight 48% at 12 h without Clean Blood (was stopped at
  the door), 52% at 16 h without Rending Light, 83% at 20 h without
  Unweighed. `pacing.cjs --only hunt`: all 39 pins hold, hunt hours Knight
  27.3 (pin 25.9, +5.4%; main +10.4%), Spellwright 23.6 (+0.3%; main
  +13.7%), Hunter 18.9 (-6.9%; main +9.4%). Golden: 69 fingerprints match
  main; attempts on the Unsealed Reborn from three late saves equal main's
  to the digit. The bot now wins a keystone short (`ISSUES.md`).
- 2026-12-16, later: **the win waits for Stillness again.** With the
  values above the bot won a keystone short, two to three hours sooner,
  and reached the Blood Moon with two or three fewer trainings: on main
  two of set two's pins broke (Spellwright Blood Spire hours +42%, Knight
  Blood Spire level -5.1%; found by the Blood Moon numbers thread). The
  whole pacing check with the boss exactly as before the refit (a tuning
  set): all 72 pins hold. Now `tough` is 1.3, 2.4, 3.5, 4.6, 5.7 and the
  Echo's `guard` 0.2 (a fifth of the damage bites without Stillness; the
  other three stay at a half). Hunt hours 28.7 / 26.7 / 22.2 (before the
  refit 28.6 / 26.8 / 22.3); 71 of 72 pins hold, the one out is the
  Spellwright's Blood Ziggurat level, 53 against 57, which read 54.5 with
  the old boss (`ISSUES.md`). On the Hunt's snapshots (24 attempts): no
  win without Stillness before it is bought; without it a usual attempt
  takes 84 to 87% at hours 20 to 26 and the Hunter's reaches 100% by hour
  28; with it Knight 100% won at 26 h, Spellwright 75% at 24 h, Hunter
  100% at 22 h. The share at hours 0 to 16 is as in the entry above.
  Lesson: the Hunt's length is not the only thing set two's pins hold;
  what the climber owns at the win is, so run the whole pacing check
  after changing when the boss falls, not `--only hunt`.
