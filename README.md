# Tower

An idle auto-battler about climbing a tower. Pick a climber, build their stats,
skills and items, and watch them fight upward room by room. When health hits 0
you fall back to the gate, keep everything you earned, and climb again stronger.

Five towers are playable, each 12 floors with a boss at the top and each
opening when the one before it is cleared: The Crooked Spire, The Twin Fangs,
The Drowned Beacon, The Hanging Ziggurat and The Starless Needle. Two classes,
and a secret third.

## Run it

```sh
npm install
npm run dev      # play at the printed local address
npm test         # game rules + balance checks
npm run balance  # every class through every tower: progression report
npm run build    # type-check and build to dist/
```

## Play it online

Every push to `main` runs the tests, builds the game and publishes it to
GitHub Pages: <https://vochtvreter.github.io/tower/>

The workflow is `.github/workflows/pages.yml`. It needs Pages switched on once
in the repository: **Settings → Pages → Build and deployment → Source: GitHub
Actions**.

## How it plays

Everything happens on one screen: the tower on the left; on the right your
climber, the forecast for the next climb and a chart of how your climbs are
going. The build (stat points, skills, items) is changed in the
build planner, one button away. The climb keeps running while you plan.

- **Classes.** The **Knight** fights with sword and shield and leans on armor.
  The **Spellwright** casts from books: fragile, fast, hard-hitting.
  Each moves in their own way. The Knight stands planted, marches, chops and
  cuts with his sword and charges shield-first; the Spellwright hovers, glides,
  blinks into rooms and throws spells from a book that floats beside her. Every
  skill has its own animation (a wide gold arc for Cleave, a ring of flame for
  Ember Glyph, lightning for Storm Canto, a falling star for Meteor Verse, a
  block of ice for Glacial Tomb and so on), and so do getting hurt, levelling
  up and falling.
- **The secret clown.** On very rare occasions (a roll a minute while the main
  screen is in view, about once in eight hours of play) **Pippo the Clown**
  pops his head up from the bottom edge of the screen for a few seconds and
  looks round. Click him before he ducks down and he jumps out, takes a bow,
  and is found for good (`save.unlocked`): the class screen offers him from
  then on. That is the only way to find him (`src/ui/ClownPeek.tsx`). He is a
  full class through all five towers, slippery rather than tough: he bonks
  with a squeaky mallet, cartwheels into rooms, slips over when he falls, pies
  enemies so their next attack misses, and meditates on a whoopee cushion. His
  gear (mallets, juggling pins, rubber chickens; horns, trick umbrellas,
  balloons; baggy suits, motley, a ringmaster's coat) only drops for him, so
  finding him changes nothing for the other two.
- **Enemies.** Each kind has its own way of moving and fighting too, and winds
  up visibly just before it strikes. The **Gloom Slime** drops from the
  ceiling, coils flat and jumps on you; the **Belfry Bat** beats its wings,
  rears and dives to bite; the **Bone Guard** pulls itself out of the floor and
  brings a sword down while its skull chatters (and jumps off its neck when
  hit); the **Lantern Wraith** flickers in and throws fire from its lantern;
  **The Bell Warden** lands hard, then alternates a hammer slam that heaves the
  floor with a toll of the bell it wears for a head. Each later tower brings
  its own: Brine Crabs, Storm Jellies and Drowned Sailors under the Lamp
  Keeper in the Beacon; Gilded Scarabs, Chained Mummies and Sun Priests under
  the Hanged King in the Ziggurat; Glass Shards, Void Eyes and Star Heralds
  under the Eclipse in the Needle. Every boss has two attacks. Elites burn red
  at the edges.
- **The look.** Lantern-lit: tall, dark figures on a 32px grid (bosses on
  48px) with no outline, a warm rim of torch light on one side and a few
  things that glow on their own, in dark rooms lit by torches.
- **Stats.** Four stats, each with its own job. Levels are slow (the first
  two towers take about a dozen each, later ones twenty to thirty-five) and each gives one point to spend and nothing else, so
  the climber is what you make of them. A point is big: 225 health, 40
  armor, 24 power or 0.30 speed. Points can be moved around freely.
  - **Health**: you fall at 0. Every heal and ward is a share of it, and it is
    what carries you through big hits.
  - **Armor**: blocks `armor / (armor + size)` of each hit, where a hit of the
    usual size for its floor counts as 100 (past the second tower a little
    more each floor, 7% a floor of depth, so piled-up armor keeps the same
    grip instead of stopping everything). It shrugs off small, quick bites
    (bats, spiders) and barely dents a boss's slam or a heavy blow.
  - **Power**: damage per hit. Enemy armor works the same way against you, with
    the hit's damage as its size, so big hits (power, crits, Cleave, Meteor
    Verse) punch through Bone Guards, Gargoyles and bosses where quick small
    hits glance off.
  - **Speed**: hits per second, and skills come back sooner too, by the square
    root of how much faster you are than your class's base speed.

  After the first 5 seconds of a fight, enemies hit 3% harder for every
  second it lasts, up to twice as hard, so ending fights
  quickly is a defense of its own, one that health cannot buy. Items can also
  grant Crit (chance to deal double damage) and Regen (health per second).
- **Luck.** No two climbs go the same way. Every hit lands for 70% to 130% of
  its usual damage, each enemy rolls its own health and power (70% to 130%)
  when it appears, and one enemy hit in ten is a heavy blow for 75% more. A
  tough boss or a soft one can decide a climb, so a build has odds of getting
  somewhere, not a fixed end point.
- **Skills and the skill tree.** A class's skills are its skill tree, in the
  build planner: a row of skills for each level it opens at. The first is the class's own
  skill (Cleave, Ember Glyph), always in use. Every row above it opens at a
  level (2, 3, 4, 8 and 14) and holds two skills that do the same job in
  different ways. The climber uses one skill from each open row, and every
  skill in use fights: there are no slots, no skill points and no XP to spend.
  Choosing is one click and an Apply, and the choice stays: the card under
  the skills sets a row's two skills side by side with the numbers the
  climber would get, and the planner forecasts either, so it pays to look
  before choosing.
  - Knight: Shield Bash or War Cry (control), Iron Will or Riposte (guard),
    Second Wind or Unbroken (recovery), Bulwark or Last Stand (last line),
    Rend or Executioner (finisher).
  - Spellwright: Ward Page or Siphon Verse (protection), Frost Script or
    Glacial Tomb (control), Storm Canto or Meteor Verse (power), Mirror Page
    or Lifebind (binding), Wildfire or Quickened Ink (mastery).
  - Clown: Custard Pie first, then Banana Peel or Seltzer Spray (prank),
    Rubber Bones or Pratfall (pratfall), Take a Bow or Applause (encore),
    Clown Car or Whoopee Cushion (big top), Human Cannonball or Encore (finale).

  The two skills of a row are close overall and differ by situation: Iron
  Will halves poison and is the pick in the Twin Fangs, where Riposte falls
  behind; in the Spire they are even. Ward Page halves poison too, and a ward
  soaks up the rest while it holds, so a Spellwright who wards (with Mirror
  Page) keeps pace in the Fangs with one who heals (Siphon Verse with
  Lifebind). Rows also work together: Mirror Page bursts the wards Ward Page
  puts up, and Lifebind turns Siphon's healing into wards. A new row is named on the level bar
  before it opens, then called out in the log, on the Plan build button and
  on the gate card until something is chosen.
- **Resetting the tree.** To swap a chosen skill, pick the other one of its
  row in the planner: it is forecast like anything else, and applying it
  resets the tree and puts the plan's skills in every row, for gold: 250 per climber level,
  doubled for every earlier reset. The first clear of each tower takes one
  doubling back off, so a new tower is a cheaper moment to rethink the build.
  A level 4 climber pays 1,000 for a first reset and 2,000 for a second; at
  level 11, about when the Spire is cleared, a first reset is 2,750.
- **Items.** Weapon, off hand, armor and trinket. Climbers start with nothing
  equipped: gear drops from enemies (with a guarantee after a dry spell) or is
  bought at the gate. Every slot has at least three **kinds** for each class,
  and every kind is a **trade-off**: it gives some stats and often one thing
  stats cannot do, and it costs a share of one of your stats. A Tower Shield is
  a lot of armor and throws blocked damage back, for 10% of your speed; a
  Buckler is a little armor, some speed and a chance to block a hit outright,
  for 6% of your health; a War Horn shortens skill cooldowns for 10% of your
  armor. The cost is taken off the whole stat, so it bites harder the more of
  that stat a build has. There is no best item and no "equip best": which kinds
  to wear is the build's call.
- **The collection.** You keep one item of every kind: the best one found. A
  find of a kind you have only replaces it if it is better, and what you wear
  of that kind is replaced with it at once; anything else is sold on the spot
  for gold. A first item for an empty slot goes straight on. The build
  planner lists what you own of every kind for your class by slot, worn
  ones marked. There is no shop: gear is found. The other class's gear is
  collected too, for when it climbs.
- **Tiers, rarity and quality.** Gear comes in **tiers**, one per tower: the
  Spire drops tier I, the Fangs tier II, and so on up to tier V in
  the Needle. Within a tower an item is
  **common, uncommon, rare, epic, legendary or unique**, and its stats are
  fixed by kind, tier and rarity. Rare and better items also have a
  **quality**: one of their stats is 3% to 15% bigger. Every rarity beats the
  best quality of the one below. Higher floors find rarer items, elites and
  chests more so, and a boss a little more again; **uniques drop only from
  bosses**. Rare turns up within a few climbs, epic takes many, legendary
  comes around the time a tower is cleared, and a unique takes farming the
  boss. A tower's uniques stay ahead of the next tower's items up to rare;
  its epics are where the new tower takes over.
- **Forecast.** The build bar under your stats shows what the build you have
  right now is likely to do on its next climb: where it ends and the gold and
  XP it earns per minute. It is an average of climbs played ahead of
  time on a copy of your save, and it updates whenever your build changes,
  with the change since your last edit next to each figure. A `≈` means the
  change is smaller than the luck between one climb and the next.
- **Build planner.** The one place to change your build. The Plan build
  button in the build bar opens it, and counts what is waiting there (points
  to place, a skill to choose, an empty slot). Nothing changes
  until you apply: move stat points, choose skills, and try on anything you
  own. A strip in its header follows the climb behind it,
  so planning never hides a fall. It simulates 100,
  500 or 1,000 runs for your current build and for the plan and shows them
  side by side: how often each clears the tower, where the runs ended room by
  room, the average run, climb time and gold per minute, plus the resulting
  stats. Plans can be kept to compare with one another, and Apply puts the
  chosen one on. The climb keeps running while the window is open.
- **Meditation.** At the gate, the climber can sit down on top of the tower
  and meditate, for free: thousands of imagined climbs that look for a better
  split of the stat points, better gear among the items owned, or both in
  turn, for a tower of the player's choosing and as deeply as they like
  (brief, deep, long). It is a Monte Carlo search: every build it tries is
  judged by simulated climbs on the same dice as every other, starting from a
  scan of the splits in quarters and walking from the best by moving points
  between stats; gear is tried slot by slot. Its finalists are played again on
  fresh dice; a build nobody beats by more than luck is left as it is. The
  screen shows what it is looking at: ghost climbers act out the imagined
  climbs on a vision of the tower, the build being tried floats above the
  climber in words ("What if 3 points move from Armor to Power?"), every build
  weighed is listed best first with a glow for how sure, and the stages are
  named underneath. A quick search is replayed at a pace the eye can follow
  (at least 10, 20 or 40 seconds). The answer opens in the planner next to the
  player's own build; nothing is put on for them. The next climb waits until
  the climber rises.
- **The gate.** Every climb starts and ends at the gate.
- **The towers.** The view zooms from the whole tower into the room the climber
  is in, shown as a framed scene with the combat log, skills and a tower map
  around it. Toggle between the two views at any time. The Twin Fangs is two
  spires joined by rope bridges; its spiders and serpents leave a poison that
  ignores armor and keeps hurting for a few seconds. Regen works against it.
  A deeper tower has tougher enemies and better loot.
  Each tower has its own look and its own music: the Spire's red roofs and
  torchlight; the Fangs' cold teal stone and rope bridges; the Beacon, a
  lighthouse half sunk in a stormy sea, green-slate and lamplit, with a jetty
  and a gallery walk outside, where the jellies' stings poison too; the
  Ziggurat, an upside-down sandstone pyramid hung on chains under a dusk sky,
  entered at its point and widening up to a throne that spans its top; and
  the Needle, a spike of black glass in a sky with hardly a star left, with
  glass islands reached on bridges of starlight.
- **Tower rules.** The Spire is plain. Every later tower has a rule that
  changes how to build for it, shown on the Towers screen, on the gate card
  and next to the map key:
  - **Twin Fangs, stacking venom.** Up to three poisons run at once, each on
    its own timer; a parried bite leaves none. Health, regen and Iron Will
    carry you.
  - **Drowned Beacon, the sea mends.** Enemies regain 5% of their health a
    second unless seared by Ember Glyph, burning (Wildfire) or wounded
    (Rend). A Knight without Rend or a Spellwright without Wildfire stalls.
  - **Hanging Ziggurat, the Weighing.** The stat with the most points counts
    25% more, every stat with the fewest 25% less; an even split is left as
    it is. The planner marks what the scales do. Which lean works differs
    by class, and the wrong one is ruinous.
  - **Starless Needle, echoes.** Every skill on a cooldown fires again a
    moment later at half strength (half the damage, stun, slow, ward or
    heal), replayed in violet glass; Bulwark's block echoes as a glass shield
    that halves the next hit.

  Rules are part of the simulation, so forecasts and the build planner count
  them: try a build for a tower in the planner before climbing it. A tree
  reset is cheaper after each tower's first clear, which is the moment to
  rebuild. More on the rules, and what forecasts show they do, is in
  `docs/tower-mechanics.md`.
- **Progress.** Under the build bar, a chart of your last climbs with this
  class in this tower (the last 10, 25, 50 or all of them, up to 200 kept): a
  square for each climb at how far it got, gold for a new best, an amber line
  for the average of the last five, the personal best dashed across, level-ups
  and build changes marked along it, and the forecast for the next climb at
  the right end. Above it the averages over the window (floor, gold and XP per
  minute) against the same number of climbs before; click one to chart it.
  Hover or tap a climb to read it. The newest climbs are listed underneath.
  The chart starts with the first climb made after this was added: earlier
  climbs were never written down.
- **Personal best.** Floors beaten on earlier climbs are tinted on the tower,
  marked in gold on the floor ruler, the floor pips and the room minimap, and a
  dashed gold line flagged "Best" runs above the highest one. The line stays
  where it was when the climb began, so you can see yourself pass it; the log
  and the result at the gate call out a new personal best.
- **Window size.** The layout fills the window. A larger window is not just
  magnified: text and buttons grow only gently, and the extra space goes to a
  bigger stage and panel, with the room and the tower drawn at a larger zoom
  step. Windows smaller than 1420x800 shrink the smallest layout to fit.
  A taller panel shows more rather than leaving a gap: every skill's
  description and worn items with their stats.
- **Settings.** The cog in the top bar (and a Settings button on the class and
  tower screens) opens a few choices, kept in the browser and untouched by a
  progress reset. **Sound effects** on or off: swings, spells, each enemy's
  attack, blows landing, chests, level-ups, the fall and the clear. **Music**
  on or off, with a **volume** slider: a calm theme at the gate and on the
  menus, a theme for each tower, and a faster one from the moment the climber
  walks in on a boss; it falls silent over a fall or a clear. Sound and music
  are both generated in the browser, so there is nothing to download, and
  they only start after the first click, as browsers require. Music pauses
  while the tab is in the background. **Default view**, Tower or Room: the
  view that follows a climb when it starts. The gate itself is always shown
  on the tower.
- **Falling.** Defeat sends the climber back to the gate. Level, experience,
  gold and items are kept, you are paid gold for the floor you reached
  (`10 x (floor - 1) x floor`, more for a full clear), and the next climb
  starts by itself after a short wait unless auto-climb is switched off.

**Pacing.** The first climbs end on floor 1. Levels and found gear carry the
climber a floor or two further every few climbs. Enemy strength grows by a
fixed factor per floor up to a knee and more gently after it, and the last
two floors of every tower grow more gently still, so the top of a tower is a
slope and not a wall; elites deeper than depth 12 get a little lighter per
floor too. Each tower takes longer than the one before:
the balance bot (a sensible player, not a perfect one) clears the Spire in
about two hours, the Fangs in three, the Beacon in about three and a third,
the Ziggurat in about four and the Needle in five and a quarter, some
seventeen and a half hours of climbing in all (both classes averaged: a
tower's rule can suit one class better, so one class can find a later tower
about as quick as the one before). Past the second tower enemies and
rewards both grow more gently per floor (`LATE_KNEE` in `data.ts`), so gear
tiers and levels can keep up without levels running into the hundreds: the
climber is around level 11 at the Spire's top, 30 at the Fangs', and about
55, 80 and 115 to 135 at the later three. A new tower starts fast (it overlaps the
top of the last one, so the first climb gets several floors in) before it
slows again. The aim is the first tower within a few hours and all five over
a few days of play that is not all active (`towerHours` in
`src/game/progression.ts`; `npm run balance` warns when a tower falls outside
it).
`src/game/balance.test.ts` pins all of this down.

Progress is saved in the browser (`localStorage`); older saves are upgraded
when loaded. A save the game cannot read is never written over: it is kept as
a backup and the game says so, and a save from a newer version is left alone
until the page is reloaded. Only one tab plays at a time; another tab offers
to take over. Settings has **Copy save** and **Load a save** for keeping
progress safe or moving it to another browser. There is no offline progress
yet: a tab in the background keeps climbing, and up to ten minutes away (a
sleeping laptop) are made up for on return, quickly but without freezing the
page.

## Code map

| Path | What it holds |
| --- | --- |
| `src/game/data.ts` | Classes, skills, items, enemies, the tower layout, tuning numbers |
| `src/game/sim.ts` | The simulation: the climb, combat, rewards, player actions; passes on the modules below |
| `src/game/items.ts` | Item stats and costs, rolling drops, the collection |
| `src/game/skills.ts` | Skill numbers and the skill tree's rules |
| `src/game/stats.ts` | The climber's stats with gear and the tower's rule; skill timings and descriptions |
| `src/game/character.ts` | The climber: XP and points of a level, a new climber |
| `src/game/save.ts` | New saves, upgrading old ones, the climb history |
| `src/game/random.ts` | The seeded random numbers every roll comes from |
| `src/game/bot.ts` | An autoplay bot used by the balance test |
| `src/game/forecast.ts` | Forecasts: plays climbs ahead of time on a copy of the save and averages them |
| `src/store.ts` | Game loop, saving, camera, the climb history and tooltip state |
| `src/persist.ts` | Reading the save: upgrading it, backing up one that cannot be read, leaving a newer one alone |
| `src/tabLock.ts` | One tab plays at a time (a Web Lock); another tab can take over |
| `src/ui/Notice.tsx` | What stops the game until the player deals with it (a newer or unreadable save, another tab, an error), and the error boundary |
| `src/settings.ts` | Browser preferences (sound, music, default view) and which view follows a climb |
| `src/audio.ts` | The one audio context, shared by effects and music, woken on the first click |
| `src/sound.ts` | Sound effects, synthesized with Web Audio: a recipe of tones and noise for each |
| `src/tunes.ts` | The music as data: chords, melodies and patterns, and which tune fits the moment |
| `src/music.ts` | Plays the tunes: schedules notes ahead of time and fades between tunes |
| `src/soundEvents.ts` | Works out which sounds to play from what changed in the run |
| `src/ui/Settings.tsx` | The settings window and the buttons that open it |
| `src/forecasting.ts` | Asks for forecasts, keeps the answers and refines them; the climbs run in `src/forecast.worker.ts` |
| `src/game/optimize.ts` | Meditation's search: a Monte Carlo search for the deepest split of the stat points, the deepest owned gear, or both in turn |
| `src/meditating.ts` | Runs a meditation on a pool of workers, keeps its log for the screen, and the meditation screen's actions |
| `src/ui/Meditation.tsx` | The meditation screen: choices, the vision of the search, the answer |
| `src/render/meditation.ts` | The meditation scene, painted every frame on one small canvas from the art in `src/ui/meditation/` (made by `scripts/meditation-art/make.sh`) |
| `src/ui/Planner.tsx` | The build planner window; the draft it edits lives in `ui.planner` in the store |
| `src/ui/Panel.tsx` | The management panel: the climber, the build bar (`ForecastView.tsx`) and the progress chart (`Progress.tsx`) |
| `src/ui/` | The main screen (stage + management panel), class and tower screens, sprites |
| `src/ui/lantern.ts` | The Lantern-lit figures: climbers and monsters as rows of palette keys, one character per pixel; the palette and the shape of a figure are in `lanternKit.ts` |
| `src/ui/towers/` | The later towers' monsters as Lantern-lit figures, one file per tower |
| `src/render/towers/` | Their rigs and attack effects, one file per tower, written with `rigKit.ts` and `fxKit.ts` |
| `docs/tower-mechanics.md` | Brainstorm: a rule for each later tower that changes how to build for it |
| `src/ui/pixel.ts` | Sprite tools: reads the figures and adds their rim light; doubles icons and effects (Scale2x) with shading and outlines |
| `src/ui/stage.ts` | Works out the layout for the window: scale, stage and panel size, room and tower zoom |
| `src/render/` | The canvas renderer: keyframe clips (`anim.ts`), sprite images (`bitmaps.ts`), enemy rigs and drawing (`figure.ts`, `foes.ts`), the climbers (`hero.ts`), effects as trees of boxes (`fx.ts`) and every effect (`effects.ts`), the scene's figures (`scene.ts`) and the frame loop (`loop.ts`) |
| `src/ui/FxLayer.tsx` | The room's one canvas: enemies, climber, effects and floating numbers, painted every frame from the run |
| `src/ui/SceneLayer.tsx` | Holds the room's enemies for the canvas to paint |
| `src/ui/climbView.ts` | What the climber shows and where things stand, worked out from the run for the canvas and the DOM alike |
| `src/ui/FoeFigure.tsx` | An enemy in the room: notes when its moves start, and leaves an empty box for its plate and shadow while the canvas draws it |
| `src/ui/HeroFigure.tsx` | A climber outside the room (the class select pedestals), drawn from its rig on a small canvas of its own |
| `src/ui/ClownPeek.tsx` | The easter egg: the clown peeking up from the bottom of the main screen, the only way to find him |

The simulation draws all its luck from a seeded generator, so it is repeatable
for a given seed, and it has no DOM dependencies,
so it runs headless in tests. `src/game/balance.test.ts` plays full games with
the bot and checks that a first clear takes a sensible amount of time.

## Not in the MVP

Things left out on purpose: offline progress, a phone layout.
