# Tower

An idle auto-battler about climbing a tower. Pick a climber, build their stats,
skills and gear, and watch them fight upward room by room. When health hits 0
you fall back to the gate, keep everything you earned, and climb again stronger.

Five towers are playable, each 12 floors with a boss at the top and each
opening when the one before it is cleared: The Crooked Spire, The Twin Fangs,
The Drowned Beacon, The Hanging Ziggurat and The Starless Needle. Two classes.

## Run it

```sh
npm install
npm run dev      # play at the printed local address
npm test         # game rules + balance checks
npm run balance  # every class through every tower: progression report
npm run metrics  # build the metrics dashboard (open metrics/index.html; see metrics/README.md)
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
going. The build (stat points, skills, the forms of the gear) is changed in the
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
- **Stats.** Four stats, each with its own job. Experience from kills is
  banked, and a **level is bought** with it in the build planner; nothing
  levels the climber for you. There are few of them: about 6 by the Spire's
  top, 11 by the Fangs' and 25 to 30 by the Needle's, with 35 the highest in
  these towers, each costing more than the last. A level gives the class's
  growth in every stat (a little more every level; the Knight grows more
  health and armor, the Spellwright more power and speed) and one stat point.
  A point adds 2% to its stat's whole total, growth and gear included, so
  the points lean a build without making or breaking it. Points can be moved
  around freely.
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
  - **Speed**: hits per second, and skills come back a little sooner too, by the
    fourth root of how much faster you are than your class's base speed.

  Where your points go also strengthens skills, by that stat's share of all
  your points: armor lengthens Shield Bash's stun and lets Bulwark turn aside
  more blows before it drops (two with half your points in armor, three with
  all of them); power lengthens Glacial Tomb's freeze and Frost Script's
  slow; health makes Ward Page's ward bigger.

  After the first 5 seconds of a fight, enemies hit 3% harder for every
  second it lasts, up to twice as hard, so ending fights
  quickly is a defense of its own, one that health cannot buy. A fight that
  runs past a minute enrages the enemy: from then on every blow hits twice as
  hard as the last, so no fight goes on forever. Gear can also
  grant Crit (chance to deal double damage) and Regen (health per second).
- **Luck.** No two climbs go the same way. Every hit lands for 70% to 130% of
  its usual damage, each enemy rolls its own health and power (70% to 130%)
  when it appears, and one enemy hit in ten is a heavy blow for 75% more. A
  tough boss or a soft one can decide a climb, so a build has odds of getting
  somewhere, not a fixed end point.
- **Skills and the skill tree.** A class's skills are its skill tree, in the
  build planner: a row of skills for each level it opens at. The first is the class's own
  skill (Cleave, Ember Glyph), always in use. Every row above it opens at a
  level (2, 3, 4, 6 and 9) and holds two skills that do the same job in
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
  resets the tree and puts the plan's skills in every row, for gold: 900 per climber level,
  doubled for every earlier reset. The first clear of each tower takes one
  doubling back off, so a new tower is a cheaper moment to rethink the build.
  A level 4 climber pays 3,600 for a first reset and 7,200 for a second.
- **Gear.** Every climber has three pieces for good: a weapon, an off hand
  and armor. Nothing is found and nothing is replaced: the pieces are raised
  with what the monsters drop. Each piece has two or three **lines**, one stat
  each (the Knight's blade has Edge for power, Balance for speed and Point for
  crit), and a line goes up a **rank** at a time for a material and some
  gold. Ranks come in bands of five, one band per tower: the Spire's
  materials pay for ranks 1 to 5, the Fangs' for 6 to 10, and so on, with
  fifteen smaller ranks past the last band. A band opens with its tower. A
  later tower's material pays for an earlier band one for one, and three of an
  earlier tower's stand in for one of a later.
- **Forms.** Every piece can take three **forms**, and a form is a
  **trade-off**: one thing stats cannot do, for a share of one of your stats.
  A Tower Shield throws blocked damage back, for 10% of your speed; a Buckler
  is a chance to block a hit outright, for 6% of your health; a War Horn
  shortens skill cooldowns for 10% of your armor. The cost is taken off the
  whole stat, so it bites harder the more of that stat a build has. Changing
  form is free and keeps the piece's ranks, so it is the build's call, like
  the points, and the planner forecasts it before it is applied. A form
  starts at 30% of its strength; **signature steps**, two for each tower and
  paid with that tower's rare material, bring it to full.
- **Materials.** Every monster drops its own: commons on about one kill in
  four (elites drop three), more often the higher the floor. One monster in
  each tower also carries a **rare** (about one kill in ninety, and never more
  than ninety kills apart), which pays for signature steps. A tower's boss
  always drops its own, and one of those **reforges** a piece, once for each
  tower: everything its lines give grows by 15%. Chests hold gold. Each
  climber keeps their own materials; gold is shared.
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
  split of the stat points, a better form for each piece of gear, or both in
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
  A deeper tower has tougher enemies and its own materials.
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
  description.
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
  gold, gear and materials are kept, you are paid gold for the floor you reached
  (`10 x (floor - 1) x floor`, more for a full clear), and the next climb
  starts by itself after a short wait unless auto-climb is switched off.

**Pacing.** The first climbs end on floor 1. Levels and gear upgrades carry the
climber a floor or two further every few climbs. Enemy strength grows by a
fixed factor per floor up to a knee and more gently after it, and the last
two floors of every tower grow more gently still, so the top of a tower is a
slope and not a wall; elites deeper than depth 12 get a little lighter per
floor too. Each tower takes longer than the one before:
the balance bot (a sensible player, not a perfect one) clears the Spire in
about two hours, the Fangs in three and a half, the Beacon in four, the
Ziggurat in six and the Needle in seven, some twenty-two hours of climbing
in all (these are the figures before the retune that follows the rework;
see `ISSUES.md`). Past the second tower enemies and
rewards both grow more gently per floor (`LATE_KNEE` in `data.ts`), so gear
bands and levels can keep up. A new tower starts fast (it overlaps the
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

[`docs/code-index.md`](docs/code-index.md) lists every file with what it is
for and what it exports, and where to start for the usual jobs. It is made
from the code (`npm run index`; each file's leading comment says what it is
for), and `npm run lint` checks it is current.

The simulation draws all its luck from a seeded generator, so it is repeatable
for a given seed, and it has no DOM dependencies,
so it runs headless in tests. `src/game/balance.test.ts` plays full games with
the bot and checks that a first clear takes a sensible amount of time.

## Not in the MVP

Things left out on purpose: offline progress, a phone layout.
