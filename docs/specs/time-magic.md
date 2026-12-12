# Timewarp: speed is fed, not free

**Status: Building** (the owner's direction, 2026-12-07; reworked the same day
into the craving gauge; built on a branch 2026-12-07, see the progress log). Built after
[character-progress.md](character-progress.md) and before perks; see
[endgame.md](endgame.md) for the order.

**Visual design:** the "Timewarp: the craving gauge" canvas
(https://claude.ai/artifact/8m79ovx93xKtjPE2qrse6N). Its main artboard is a
playable prototype of the Timewarp page that runs the craving formula below,
with tweaks for its chances and sizes. A second artboard shows the speed
control on the main screen in each state. Refine the look and the numbers
there first; this spec follows it.

## Why

Today the speed buttons (1x, 2x, 4x, `save.speed`) are free, so the obvious
play is to leave the game on 4x forever. Speed is then no choice, and every
real-time target (how many nights the endgame takes) has to assume 4x. The
owner does not like the game running on fast-forward by default.

The **rift** turns speed into something earned. It **craves** a portion of
whatever the character carries. Each craving fed fills a **gauge**, and a
full gauge readies a **warp**: a stretch of time at 4x (or twice as long at
2x) that the player activates when they choose. 1x stays free.

Cravings are mostly **easy dumps** of what the character holds plenty of,
which makes the rift a sink for surplus. Now and then the rift **hungers**
for something the character is short of, which gives farming a target. It is
a sink that never runs dry, beside the endgame's perks, competing with them
and with gear for the same stock.

## How speed works now (what this builds on)

- `save.speed` is 1, 2 or 4 (`MainScreen.tsx`, `setSpeed` in
  `store/actions.ts`, checked in `migrateSave`).
- The simulation never reads it. The game loop (`store/loop.ts`) multiplies
  the real time passed by the speed and steps the climb in 1/60 s steps.
  **Speed changes no outcome, only how soon it comes.** Forecasts,
  meditation and the bot are in game time and are untouched.
- A background tab keeps climbing. Time away while the computer sleeps
  catches up to `MAX_AWAY` (10 minutes).

## Words used here

- **The rift**: the time magic itself, on its own page in the Upgrades window
  ("Timewarp"). The names are working names (Q1).
- **Craving**: one thing the rift asks for, an amount of one material or of
  gold. Three are shown at a time.
- **Easy / hunger / gold**: the three kinds of craving (R4).
- **Gauge**: 0 to 100%. Each craving fed in full adds its share.
- **Warp**: what a full gauge readies. It is held until activated, at most
  `WARP_MAX` at once.

## Requirements

### Cravings

**Changed 2026-12-09** (the owner: the rift was far too powerful; it should
be a dump for excess that builds toward a speed buff used occasionally; see
[pacing.md](pacing.md), S2). R1 to R7 below are as first built and are kept
for the record. What the game does now:

- **R1b** Up to `CRAVINGS` cravings (3). Each names a material (or gold,
  R2c), how much it wants and how much of the gauge it fills. There is no
  hunger and no Soothe.
- **R2b** The rift craves only what the gear can **spare**: what is held of
  a material beyond what the ranks and tiers of its own tower still cost
  (`gearNeeds`; the ranks past the last band are not counted, so in the
  endgame the rift and those ranks compete for the Needle's materials).
  Feeding it never takes a rank away. A craving the gear has since taken
  the material of is dropped.
- **R2c** Spare gold is craved too (playtest round 2, the owner's "a place
  for what is left over"): gold held beyond what the gear and training take
  now (`goldNeeds`: for each line, the ranks the materials held pay for and
  one more, within the open bands and the piece's tier, or the next one's
  top when its boss drop is held, the ranks past the last band once every
  band is open; and the next training) and beyond what the Hunt's perks not
  yet held take, once the Hunt has shown itself or the last tower is
  cleared (`huntGold`). A band's gold (`BAND_GOLD`, the newest tower's)
  counts as `WARP_GOLD` bands of a material (3; 0 turns it off; round 4:
  at 1 a Needle gauge was 27M to 37M gold, and 2.8M spare filled 7%; the
  gold tip says what the spare is worth to the gauge). It is
  not a shop: it fills the same gauge under the same rest (R6b), so the cap
  stands. Round 3 (B3): reserving every open rank whatever the materials
  held, and all gold after the last tower, left no gold spare at any bot
  door and 34M idle after the win, so it never craved gold; the gold tips
  now say what the open ranks and the perks will take and what is spare.
- **R2d** Spare trophies of the Hunt are craved too (playtest round 3,
  B6): those held beyond what the perks not yet bought take
  (`perkTrophiesLeft`), by the id `trophy:<monster>` (`TROPHY`). As much of
  a trophy as the whole tree takes of it fills `WARP_BAND_FILL`. The same
  rest caps the gauge.
- **R4b** A craving's size is how far it fills the gauge: as much of a
  material as its tower's whole band costs fills `WARP_BAND_FILL` (30%),
  and a material of a tower behind the newest entered counts `WARP_WORTH`
  (3) times less for each tower back. A craving fills `WARP_FILL` to
  `WARP_FILL_TOP` (8 to 16%), or less when less is spare; the biggest
  spare piles come up most (`WARP_LEAN`). A craving is fed whole or not at
  all.
- **R6b** A place whose craving was fed **rests**: `WARP_REST` game seconds
  of play (climbing, with the tab open or closed: time away counts) for each percent it filled (22.5 minutes). With three places
  the gauge fills at most once in 12.5 hours of climbing, however much is
  fed. This is what keeps warps from being farmed: a quantity alone cannot
  be both payable from what is left over and too dear to farm.

As first built:

- **R1 (Must)** The rift shows `CRAVINGS` cravings (3) at a time. Each
  names a material (or gold), how much it wants, how much is fed so far,
  what the character carries, and how much of the gauge it fills.
- **R2 (Must)** A craving can be fed in part. Feeding gives what the
  character carries, up to what is still wanted. When it is fed in full,
  its share is added to the gauge and a new craving takes its place at
  once.
- **R3 (Must)** Every craving is chosen by the game's own seeded luck
  (`rand` on a seed kept with the rift, as rooms have `roomSeed`), so
  cravings are the same after a reload and cannot be rerolled by reloading.
  The rift's seed and its cravings are saved with the character.
- **R4 (Must)** The craving formula (the prototype runs exactly this; every
  number is a dial):
  - A material's **worth** is `WARP_WORTH^(tower index)` (3), times
    `WARP_RARE` (8) for a rare or `WARP_BOSS` (12) for a boss drop.
  - **Gold** (chance `WARP_GOLD_CHANCE`, 15%): asks 8–20% of the gold held.
    Fills 10–18%.
  - **Hunger** (chance `WARP_HUNGER_CHANCE`, 25%): picks a material with
    weight `worth ÷ (1 + held)`, so scarce and precious things come up.
    Asks 1.5–2.5 times what is held, and always a few more than that. Fills
    28–40%, about twice an easy craving.
  - **Easy** (the rest): picks among stacks of 10 or more, with weight
    `(held × worth)^0.7`, so big piles come up most. Asks 10–35% of the
    stack. Fills 12–20%.
  - No two cravings name the same thing. Only materials of towers this
    character has entered can be craved.
- **R5 (Dropped)** ~~A **locked** material is never craved, and locking one
  that is craved replaces that craving.~~ The owner removed material locks
  (2026-12-07): soothe is the way past a craving.
- **R6 (Must)** **Soothe** replaces the top craving with a new one, for a
  share of the gold held (`WARP_SOOTHE`, 4%, at least a floor). So a hunger
  can be passed over at a price, but never for free.
- **R7 (Should)** The gauge's fills and the asks follow the character's
  progress: a late character's easy dump asks for more, so the rift stays a
  real sink at every tower. How (by furthest tower, by depth) is set when
  the numbers are measured (R17). See Q3.

### Warps

- **R8 (Must)** A full gauge readies a warp and starts again from what
  overflowed. A character holds at most `WARP_MAX` (3) warps. While every
  slot is full, the gauge stops at 100% and cravings cannot be fed.
- **R9 (Must)** A warp is `WARP_GAIN` of game time gained beyond 1x
  (default 90 minutes: 30 minutes at 4x, or 90 at 2x). It is spent at
  `speed − 1` game seconds per real second, only while the climb moves
  (climbing, the gate's countdown with auto-climb on), never while the game
  is held (meditation, a notice, another screen).
- **R10 (Must)** Activating a warp sets the speed to 4x. While it runs, the
  player can switch to 2x to stretch it, or to 1x to pause it. When it is
  spent, the speed drops to 1x with a toast. If another warp is ready, it is
  offered but not started by itself. See Q4.
- **R11 (Must)** 1x is always free. 2x and 4x are offered only while a warp
  runs. The main screen's speed control shows each state (the canvas's
  Speed artboard): rift filling, a warp ready (one click to activate, right
  there), time warped (time left), the warp closing.
- **R12 (Must)** A background tab and catch-up after time away spend a warp
  like any other time.

### Where it shows

- **R13 (Must)** The Timewarp page in the Upgrades window (`CLAUDE.md`: "A
  new upgrade system is a page there"): the rift's scene covers the page,
  and over it float the gauge and the warps (Activate, or the running
  warp's time and speeds) and the three cravings with Feed and
  Soothe. The game says why a
  craving cannot be fed (`cravingProblem`); the UI never works it out again.
- **R13b (Must)** The rift is pixel art, painted by
  `scripts/rift-art/timewarp.py` (the scene) and `altar.py` (its setting):
  the whole 355 × 200 scene, like the meditation terrace. A black hole hangs
  far off in the dark on the left; an ornate hourglass stands near on the
  right, on an aetherial altar (a three-tiered dais of glowing runes, a ring
  of twelve rune stones, two obelisks, braziers of aether) that fades from
  the dark on the left to its own light. Four states, each a loop of twelve
  frames of the whole scene (1.8 seconds): dormant (gauge under 40%: a thin
  stream, low in the glass), filling (a river of time snaking in a sine wave
  from the disk into the crown), a warp ready (the stream stops; gold turns
  gently in the lower bulb) and warping (the hole is cut off; the power
  spirals up out of the glass and comes apart over the scene). The game
  ships the sheets at the art's own size (`src/ui/timewarp/<state>.webp`)
  and draws them on one small canvas scaled up without smoothing
  (`src/render/timewarp.ts`), a frame only when it changes, never by a CSS
  animation with its own clock, and only while the Timewarp page is open.
- **R14 (Must)** The nav entry shows a dot when a warp is ready and none is
  running. It does not count in `chores()`.
- **R15 (Must)** Forecasts and meditation stay in game time. Where the UI
  turns game time into real time, it says at which speed, and never counts
  on a warp that is not running.

### Saves, the simulation and the bot

- **R16 (Must)** Save, per character: `c.rift = { gauge, warps, seed,
  cravings, running }`. Raise `SAVE_VERSION`. `migrateSave`
  sets the speed to 1x and gives every played character one ready warp, with
  a notice saying what changed (Q2). A new character starts with one ready
  warp, so the speed control can be tried at once.
- **R17 (Must)** Measure, then set the numbers. The bot plays with the rift:
  it feeds every craving it can after `shop` (and, in the endgame, after
  perks), never a rare or a boss drop, and runs every warp at 4x as soon as it is
  ready. `npm run balance` reports per tower the warps readied, the real time
  that gives against plain 1x, and what the rift sank (gold, each material).
  The dials are set so that a warp is a real but steady trickle: about one
  every few climbs early, and enough in the endgame that the bot's real-time
  week ([endgame.md](endgame.md), Q1) holds. Write the figures here.
- **R18 (Must)** The simulation of a climb is untouched: no outcome changes,
  and the golden checks of `docs/refactoring.md` hash the same. The rift's
  rules (cravings, feeding, the gauge, warps, spending) live in
  `src/game/rift.ts` and its numbers in `src/game/data/rift.ts`. The store's
  loop only asks it how much warp to spend.
- **R19 (Must)** Every number is a dial (family `'rift'`), shown on the dials
  page.

## Where it goes in the code

| Part | Place |
| --- | --- |
| `WARP_*` dials, worths | new `src/game/data/rift.ts`, passed on by `data.ts` |
| `cravingsFor`, `feedCraving`, `cravingProblem`, `soothe`, `activateWarp`, `spendWarp`, `materialWorth` | new `src/game/rift.ts`, after `gear.ts`; `materialWorth` may move to a shared module once perks use it |
| `c.rift`, the migration | `types.ts`, `save.ts` |
| spending in the loop, dropping to 1x | `store/loop.ts`, `store/actions.ts` (`setSpeed` refuses 2x and 4x with no warp running) |
| the speed control | `MainScreen.tsx` |
| the Timewarp page | new `src/ui/UpgradesRift.tsx`, a nav entry in `Upgrades.tsx` |
| the bot and the report | `bot.ts`, `progression.ts` |

## Checks that prove it works

- Unit tests (`src/game/rift.test.ts`): the same seed gives the same
  cravings; easy cravings ask at most
  `dumpMax` of the stack, and hungers more than is held; feeding in part
  keeps the craving; feeding in full adds its fill and replaces it; the
  gauge readies warps and stops at `WARP_MAX`; Soothe costs what it says;
  a warp spends `speed − 1` a second, and only while the climb moves.
- A loop test: at 4x in a warp the climb moves 4 game seconds a real second;
  when it is spent the speed is 1x; nothing is spent while held.
- `migrateSave`: a 4x save comes back at 1x with one warp ready; a save
  already migrated is unchanged.
- Golden hashes match (R18). `npm run balance`: towers' game times
  unchanged; the new rift and real-time columns.
- `npm test`, `npm run typecheck`, `npm run lint` (with `npm run index`),
  `npm run build`, then play it in `npm run preview` against the canvas.
- When done: `README.md` ("How it plays") and `CLAUDE.md` (a **Speed**
  convention: 1x free, warps from the rift, the craving rule's owner). This spec moves to Done.

## Open questions for the owner

- **Q1. Names.** The rift, cravings, warps, Timewarp, Soothe: working names.
- **Q2. Existing saves.** *Recommendation:* drop to 1x, one warp ready, and
  a notice.
- **Q3. What grows with progress: the asks, or the gauge?** *Recommendation:*
  the asks (R7). The gauge stays 100% and a warp stays 30 minutes, so the
  player always knows what a warp is.
- **Q4. Chain warps?** When one ends and another is ready, should it start
  by itself (good overnight) or wait (keeps it a choice)? *Recommendation:*
  a setting, off by default; overnight players turn it on.
- **Q6. Where does the rift live?** *Settled (built):* the Timewarp page
  in the Upgrades window, the scene covering the page and the controls
  floating over it.
- **Q7. How generous?** *Answered by the owner, 2026-12-09:* far too
  generous as built. The rift should be a dump for excess that builds toward
  a speed buff used occasionally. [pacing.md](pacing.md) (S2, "The rift")
  has the measurements and the proposed numbers: dumps only, fills of 3 to
  5%, about one warp every 12 hours of earning. Not built yet. The question
  as it stood: with the spec's numbers, the bot feeding the rift
  and soothing when stuck keeps a warp running nearly all the time (see the
  progress log). Smaller fills, a shorter `WARP_GAIN` or a dearer Soothe
  would make warps a treat rather than the default. The dials are all on
  the dials page.
- **Q5. Should a hunger expire** if left unfed for a long time?
  *Recommendation:* no. Soothe is the way past one.

## Progress log

- 2026-12-07: first written as speed bought in blocks.
- 2026-12-07: reworked from the owner's idea into the craving gauge: the
  rift craves a portion of what you carry (mostly easy dumps, sometimes a
  hunger to farm for), the gauge readies warps, and warps are activated by
  the player. Visual design and playable prototype on the canvas linked
  above. Nothing built.
- 2026-12-07: pixel art for the rift (four states, eight frames each),
  painted by `scripts/rift-art/paint.py`; on the canvas's Rift artboard and
  in the prototype. A warp at 2x lasts three times as long as at 4x (90
  minutes against 30), not twice: fixed on the canvas.
- 2026-12-07: the rift repainted in the monsters' style (owner: match the
  Lantern-lit monsters and the Blood Moon art): the Lantern palette, flat
  fills, the torch rim, an Eclipse-like corona, the towers on the horizon.
- 2026-12-07: two placements drawn on the canvas (owner): a full-screen
  scene like meditation, and the Upgrades page like the Character page. Both
  use the painted scene in `scripts/rift-art/scene.py` (355 × 200 art
  pixels like the meditation terrace, with its foreground; the moving part is
  512 × 576, the Character portrait's size). See Q6.
- 2026-12-07: owner's comments on the canvas: the rift's heart is a black
  hole (a black disc, a ring of bent light, a tilted accretion disk), and a
  magical hourglass on the parapet gathers the particles it gives off; its
  lower bulb is the gauge. Open: does the glass empty when a warp is readied
  (R8 as written), or stay full until the warp is activated?
- 2026-12-07: the portal is dropped (owner): the timewarp is a black hole,
  with a swirl of particles siphoned out of it into an hourglass full of
  time-warp energy. Four designs to pick from (Siphon, Funnel, Eclipse,
  Spill), painted by `scripts/rift-art/siphon.py` over the terrace of
  `scene.py`, on the canvas's last board. R13b is rewritten for the pick.
- 2026-12-07: the owner picked Siphon and asked for a bigger, tilted,
  closer black hole, a slender and more intricate hourglass, energy with
  gravity in it and an even horizon glow. `scripts/rift-art/timewarp.py`
  paints it in all four states. The hole is twice the size and its disk
  is turned 14°. Its event horizon is an unbroken ring with banded light
  round it, and the sky has a cool glow along the horizon. A funnel of
  motes leaves the disk's underside slowly and falls faster. The
  hourglass is ornate: twisted posts, a waist ring and an open crown. Its
  energy pools and drains, and splashes arc back onto the heap. It is on
  the canvas's "Siphon, refined" board.
- 2026-12-07: "not that slender" (owner): the hourglass now has the
  reference's proportions. The glass is about 0.45 as wide as it is
  tall, with round, heart-shaped bulbs, widest two thirds of the way out,
  and a long, curving taper into the neck.
- 2026-12-07: depth (owner): the hourglass moves right and comes forward,
  standing large on the terrace's near ledge in front of the parapet. The
  black hole hangs far off on the left, hazed by the sky between. The
  stream crosses the sky between them, its particles small and dim at
  the far end and larger, brighter and wider as they come near, and
  falls into the hourglass's open crown. The moving part is now
  256x200 art pixels.
- 2026-12-07: the hourglass is a little smaller (104 art pixels tall),
  and the stream is reworked as a river of time. It has a bright core,
  three twisting strands and a banded glow. Its colour cools from the
  disk's fire through rose and violet into the glass's teal, and it
  winds tight over the crown. It carries on inside the glass: it fans
  out, falls and sinks into the energy, so the stream and the hourglass
  read as one.
- 2026-12-07: the stream snakes along a curved path (owner): its line is
  the arc from the disk to the crown, swung in a sine wave two and a half
  waves long. The wave rolls toward the glass, one wavelength a loop, and
  swings wider as it comes nearer. It straightens before the crown, so
  it still drops cleanly into the glass.
- 2026-12-07: ready and warping reworked (owner). When a warp is ready,
  the stream stops and the glass is full of gold power spinning round
  its axis, with motes circling through both bulbs. While warping, the
  black hole is cut off and dims, and the power pours out of the
  hourglass's crown over the whole screen:
  - three spiral arms;
  - rings of time rolling out that bend the picture as they pass;
  - motes flung out along the arms, growing as they come near;
  - a teal tint toward the edges.
  Each state's frames are now the whole scene, stacked in a column.
- 2026-12-07: calmer (owner).
  - Ready: the gold turns gently in the lower bulb only, and the upper
    bulb is empty.
  - Warping: the swirl flows out of the lower bulb, not the crown. It is
    kept calm, without being flashy: softer arms and fainter rings, less
    bending, fewer motes and no white flashes.
- 2026-12-07: the warp swirls up out of the glass (owner). A helix of
  motes climbs from the lower bulb, through the neck and the empty upper
  bulb, out of the crown. Above it, a column winds upward, widening and
  swaying as it climbs, then comes apart: soft veils curl off it to both
  sides and drift across the sky, and motes spill out and fade. The
  spiral arms and rings are gone.
- 2026-12-07: the setting (owner): the terrace is gone. The hourglass
  stands on an aetherial altar floating in the void, painted by
  `scripts/rift-art/altar.py`. The scene fades from darkness on the
  left, where the black hole hangs, to the altar's light on the right.
  - The altar: a three-tiered dais carved with glowing runes and trimmed
    in gold, braziers of aether on its middle step and a gold circle
    inlaid under the glass.
  - Around it: a ring of twelve floating rune stones behind the
    hourglass like a clock face, and two carved obelisks crowned with
    crystals.
  - Below and to the left: stepping stones leading in from the dark, and
    a floating rock dripping crystals into the mist.
- 2026-12-07: built (owner: "implement it"), on the branch.
  - The rules: `src/game/rift.ts`, numbers in `src/game/data/rift.ts` as dials
    (family 'rift', on the dials page). The craving rule follows the
    prototype on the canvas; the rift has its own seed (`randOf`), so a
    reload brings the same cravings. Tests in `src/game/rift.test.ts`.
  - Saves: version 15. `c.rift` and `c.matLocks`. An older save comes back
    at 1x, with a warp ready for every climber who has played, and a toast
    says what changed. A new climber starts with one warp ready.
  - Speed: `setSpeed` refuses 2x and 4x without a running warp, and the loop
    pays for what it gains beyond 1x only while the climb moves (checked in
    the browser: 3.00 game seconds a real second at 4x, 1.00 at 2x, none at
    1x or at a gate waiting for Start). A spent warp drops the game to 1x
    with a toast.
  - The speed control on the top bar shows each state: the rift's gauge
    (opens the Timewarp page), "Warp ×N" breathing on the beat (one click
    starts it), or the time left.
  - The Timewarp page in the Upgrades window has a nav dot when a warp is
    ready and none runs (not a chore). It shows:
    - the scene (`timewarp.py` and `altar.py`, shipped as four WebP sheets at
      the art's own size, about 250 KB), with the gauge over its dark corner;
    - the three cravings with Feed and Soothe;
    - the warps with Activate and 1x, 2x and 4x;
    - the satchel, where a material is locked.
  - The bot (R17): `feedRift` locks rares and boss drops, feeds only in
    full, feeds easy cravings always and hungers only for materials of
    towers behind it, never feeds gold, and soothes when all three cravings
    are stuck (once a visit). It starts every warp at once, at 4x. It feeds
    only when asked (`botFeedsRift`), because feeding takes materials the
    gear could use, and the pacing test pins game time without it.
    `npm run balance` plays the first three seeds again with the rift fed
    (`--rift`, `--rift-seeds`) and sets them beside the plain journeys.
  - R18 holds. `npm run balance` before and after (12 seeds a class, the
    bot not feeding) matches in every game-time figure: minutes, levels and
    gold. Only the real time in brackets moved, now 1x but for the
    starting warp. The four wall findings it reports were there before.
  - First figures, with the spec's numbers (3 seeds, medians):

    | Tower | Warps (Knight / Spellwright) | Real / game time | Gold fed, soothing included |
    | --- | --- | --- | --- |
    | I | 1 / 1 | 25% | about 11k |
    | II | 2 / 2 | about 27% | 2k to 5k |
    | III | 2 / 3 | about 28% | 40k to 66k |
    | IV | 5 / 2 | 26 to 29% | 300k to 390k |
    | V | 3 / 4 | 27 to 29% | 150k to 410k |

    So a player who feeds and soothes as the bot does stays at 4x nearly
    all the time. That costs about a tenth of the gold earned, a few
    hundred commons a tower, and a few percent of game time, within the
    luck between seeds. Without soothing, the cravings jam on things the
    bot keeps, and the rift readies about one warp a tower in I and II and
    none later. Open (Q7): is "nearly always 4x for an engaged player" what
    the owner wants?
- 2026-12-07: the Timewarp page reworked (owner: the hourglass and the black
  hole take up the whole page, with the buttons and overlays on top of the
  art, and only what is relevant). The scene covers the page. Over its dark
  lower-left corner, under the black hole, float two glass panels:
  - the gauge, with the warps as three small hourglasses, and either
    Activate or the running warp's time left with 1x, 2x and 4x;
  - the three cravings with Feed and Soothe.
  The satchel is gone. Each material craving has a Lock under its Feed, and
  locked materials show (click to unlock) only when there are some. The
  help texts are tips now.
- 2026-12-07: "scale down the art a bit so that it properly fits" (owner):
  the scene is no longer cropped to fill the page. It is fitted whole into
  the bottom-right corner, and the space it leaves is filled with the
  art's own night colours, so no edge shows.
- 2026-12-07: "remove the lock feature" (owner): material locks are gone
  (R5 dropped). `c.matLocks`, `toggleLock` and `isLocked` are removed, and a
  save that has locks drops them when it loads. Each craving row has only
  Feed. The bot no longer locks rares and boss drops. It now never feeds
  them, and soothes when every craving is stuck.
- 2026-12-09: the owner on Q7: the rift is way too powerful; it should be an
  excess dump that builds toward a speed buff used occasionally. Measured in
  [pacing.md](pacing.md): fed as the bot feeds it, a player at the game
  clears the five towers in 6 to 7.5 hours where they take 21 to 26 game
  hours; without soothing, one warp in the whole journey; dumps only at a
  quarter of the fills, two. To build from there.
- 2026-12-09: rebuilt as a dump for what is spare (R1b to R6b). Hungers,
  gold cravings and Soothe are gone; cravings are sized by the band they are
  worth and their places rest after. Save version 16 forgets old cravings.
  Measured with `scripts/calendar.cjs` (3 seeds a class, the bot feeding
  every craving): a player at the game starts 2 to 3 warps in the five
  towers (the first is the one a new climber is given) and takes 19 to 23
  hours at the game for 21 to 25 game hours; one who checks in five times a
  day 3, the casual player 3 to 4, one evening sitting a day 2. Before: 11 to
  13 and 6 to 7.5 hours.
