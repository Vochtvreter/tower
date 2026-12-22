# Tuning suite: a plan

**2026-12-10: the suite plays the game.** The Upgrades rework this plan was
written against is the game now, and `scripts/rework-sim.ts` is retired (it
rewrote item tables that are gone). `scripts/tune.cjs` has the game's own
balance bot play (`journeyFrom` in `src/game/progression.ts`, the same
journeys `npm run balance` plays, boss farm included), so:

- a tuning set holds game dial ids only: the `rework.<field>` ids are gone,
  since every gear and growth number is a dial in `src/game/tuning.ts`;
- the lens is the bot's point `order` (per class and tower) and the `skills`
  order it buys in (per class, in place of `BOT_SKILLS`); the rework sim's
  `mode`, `meditate` and `picks` are gone;
- a tower's minutes include the boss farm after its clear (`farm` in each
  leg says how much), and a floor's minutes are up to the clear;
- twelve whole journeys a class take about half a minute on four cores, one
  tower from a fixture a few seconds.

What follows is the plan as it was written; where it speaks of the rework
sim, `DEFAULT`, `Design` or `REWORK_ORDER`, read the game and its bot.

A plan for a set of tools that an AI session can use to find out which
number in the game moves which result, and to find settings that meet the
balance rules. Part of it is built (see "What is built so far"). It is written against the Upgrades
rework (`scripts/rework-sim.ts`, `docs/material-rework.md`,
`docs/meditation-goals.md`; on `main` since 11db96c as a harness, not yet in
`src/game/`), which replaces found gear in the game. Where today's game and the rework differ, the
rework's version is the one that counts and today's is noted only where the
code still has it.

## What it is for

Balancing is getting slower with every system. A full measure of the rework
takes about 20 minutes, one change usually moves several things at once,
and an experiment today means patching a source file, running it and
patching it back. The suite should let a session:

1. **Look up** what a dial moves: "what does `POINT_VALUE.speed` change, and
   where?"
2. **Look up** what moves a result: "the Spellwright's Ziggurat XP a minute is
   3x the Knight's: which dials move that, and what else do they move?"
3. **Try** a change without touching the code, on many settings at once.
4. **Compare fairly:** hold the things that should not move (tower hours, say)
   and measure only the thing under question.
5. **Search** for settings that pass the rules, changing as few dials as
   possible.
6. **Remember** what was tried, with the evidence, so the next session starts
   from it instead of from scratch.

Its main use is keeping the classes fair: every class should be able to
progress, and none should hit a wall the others don't (see "The goal" below).

## Principles

- **Every dial can be touched; none has to be.** The suite knows every
  tuning number in the game. A question names the dials it may use (an
  allow list, or a family such as `enemy.*`); everything else stays at its
  default. Some dials can be marked owner-held: reported on, never changed by
  a search.
- **Defaults are the game.** With no overrides the suite plays exactly the
  game as it is, to the bit. A test checks that a journey with an empty
  tuning set matches the plain game's journey on the same seed.
- **Dials, not patches.** An experiment is a tuning set (plain JSON) laid over
  the defaults. No experiment edits a source file. Several sets can run side
  by side in one checkout.
- **Plain data all the way down.** A tuning set travels with the save copy
  into forecast workers, the way everything in a forecast already does, so
  forecasts, meditation and the bot all see the same numbers.
- **The simulation stays repeatable.** All luck still comes from seeded
  generators. Turning a dial must not reshuffle luck it has nothing to do
  with (see "Noise").
- **Cheap first.** Every question is answered at the cheapest level that can
  answer it, and a candidate moves up to a dearer level only after passing the
  cheaper one.
- **The game's design rules hold.** A tuning set that breaks one (see
  "Invariants") is rejected before it is measured.
- **The suite suggests; the owner decides.** A search's answer is a tuning set
  and a report. Turning it into new defaults is a separate, reviewed step.

## The goal: every class can progress, no class gets stuck on one thing

The owner's aim for the suite's balancing, and the yardstick every search
works to:

- **Allowed:** one class being slower overall than another. One class being
  slower in one stretch and faster in another, so the two cross over. Smooth
  trends of any kind.
- **Not allowed:** one class held back hard on one specific thing (a floor, a
  monster, a boss, a tower rule, an upgrade, a stretch with nothing new)
  while everything else is within margins. That spot hurts pacing: the
  player hits a wall the other class never sees.

So the suite catches **outliers, not trends**. It compares each class with
its own pace, not with the other classes' pace.

### How an outlier is found

Take any measure that can be broken into pieces along the climb: minutes per
floor, kill time per monster, falls per monster, the wait for the next
upgrade, quiet and dry minutes. For every class and every piece (a floor, a
monster at a tower, a boss), work on the log of the figure, so that "twice
as slow" counts the same everywhere, and split it three ways:

    log(figure[class, piece]) = class's pace + piece's difficulty + leftover

- **The class's pace:** how fast this class is in general. A class that is
  1.3x slower everywhere has a pace of 1.3x and no leftovers. Fine.
- **The piece's difficulty:** how hard this piece is for everyone. A floor
  that is a slog for every class is a pacing question for the tower (the
  wall rule), not a fairness one.
- **The leftover:** what is left once those two are taken out. This is the
  class-specific trouble. A big leftover is an outlier.

The split is done with a robust fit (median polish, not averages), so one
bad piece cannot drag the class's pace towards it and hide itself.

**Trends are taken out too.** A class that starts slower and catches up
later has leftovers that drift slowly from negative to positive. That is a
crossover, which is allowed. So each leftover is compared with its
neighbours along the climb (a rolling median over nearby floors, or over
the towers either side). Only a jump that stands out from that smooth line
counts. A slow drift never does.

### When an outlier counts

A piece is flagged for a class when all of these hold:

1. **It is big:** the leftover, after the trend, is at least `outlierRatio`
   (say 1.5x) slower than the class's own pace.
2. **It is not luck:** it shows on most seeds (say three in four), and it is
   larger than the measured noise for that measure at that level.
3. **It costs time:** what it costs, in minutes of the climb against the
   class's own pace, is at least `outlierMinutes` (say 15 game minutes).
   A boss that takes one class 3x longer but lasts 40 seconds is noted,
   not flagged.
4. **It is not the player:** the same outlier shows with the meditating
   player as with the bot. If only the bot shows it, the bot's build is the
   suspect, and the finding goes in `ISSUES.md` as a bot problem.

Each flag is ranked by the minutes it costs, so the worst wall comes first.

### Where outliers are looked for

At every grain the data allows, from coarse to fine:

| Grain | Measure | Example of an outlier |
|---|---|---|
| Tower | hours to clear | one class's Ziggurat jumps far above its own trend |
| Floor | minutes to get past it | the Spellwright stuck 270 minutes at the Needle's Last Hall (F11) |
| Monster at a tower | kill time, time to die, falls | the Knight's kill time on Scarabs and Mummies in the Ziggurat |
| Boss | attempts and minutes | one class needs ten tries at a boss, the other two |
| Tower rule | the rule's cost to the class (rule on against rule off) | the Weighing costing one class far more than the other |
| Upgrade moments | the longest wait for better gear | one class waits 60 minutes for a band the other gets in 15 |
| Quiet and dry stretches | the longest stretch with nothing new | only one class has a dry hour in the Beacon |
| Material | what it is worth to each class | a class gets nothing from a whole tower's materials |

The Ziggurat today shows how this reads. In the Beacon the Spellwright
kills about 4x faster than the Knight; in the Ziggurat about 8x. A 4x gap
everywhere would be her pace, which is allowed. The extra 2x in one tower is
the outlier. A first guess blamed Scarab and Gargoyle armor against the
Knight's small hits. A factorial run at the Ziggurat's door by the rework
session (her XP a minute against his, 1.79x) showed monster armor adds
about nothing. Her speed-heavy build gives x1.41, and the Weighing x1.27 on
top: it cuts his lightest stat, which he always needs, and her lightest,
armor, which she does not. Two root causes:
- a speed point is worth far more than a power point once gear has piled up
  power, health and armor but not speed (class-wide);
- the Weighing applies in full to gear stats, not only to points (local:
  one tower's rule).

In that snapshot, weighing points only brought 1.79x down to 1.52x, and a
speed point at half value as well brought it to 1.38x. Played through all
five towers (12 seeds per class), neither held up:
- Points only and half-value speed broke the Knight: his speed fell from
  6.1 to 4.2, fights ran long, and 10 of 12 got stuck in the Ziggurat. The
  Fangs and the Beacon got 1.5 to 2 hours slower for both classes.
- Points only, alone, barely moved the gap (her Ziggurat XP a minute 96k to
  92k, his 29k either way), and made her Needle slower (median 6.1 to 7.7
  hours, one seed stuck dying to wraiths on its first floors): a new outlier.

Two lessons for the suite. A flag goes to the sensitivity map and a
factorial before any dial is turned, because the obvious suspect (armor)
was the wrong one. And a snapshot at one tower's door overstates what a
change does over a whole climb, because the climber that arrives is itself
shaped by the change. A fix is confirmed with carried effects (rebuilt
fixtures, see "Fixtures"), never with one snapshot.

The meditating player found one more: with this design she clears the
Needle on only 1 of 4 seeds (12 hours each), while the Knight is fine. Only
that lens shows it, so it is a finding about the meditation goal as much as
about the Needle. The outlier rule's fourth test (both lenses) exists to
sort out cases like this one.

### Margins

The margins are dials of the suite, not of the game, set by the owner:

- `outlierRatio`: how far past its own pace a piece may be (e.g. 1.5x)
- `outlierMinutes`: how much time it must cost to count (e.g. 15 game
  minutes)
- `outlierSeeds`: on what share of seeds it must show (e.g. 0.75)
- `trendWindow`: how many neighbouring floors or towers the trend is taken
  over
- `paceBound`: a wide outer limit on overall pace, so "slower overall is
  fine" cannot drift into "one class takes three times as long" (e.g. the
  slowest class's whole climb within 1.6x the fastest's)

Today's per-tower parity rule (`parityWarn`, `parityFail` in `RULES`)
compares the classes' clear times tower by tower. Under this goal it is too
strict on trends (it flags a class that is simply slower) and too coarse
for outliers (one bad floor hides in a tower's total). It becomes a report
line, and the outlier rule and `paceBound` take over its job.

### Tuning an outlier away

An outlier is fixed where it lives, not by moving the whole class:

- **Local dials first.** The search uses the sensitivity map to find dials
  whose effect is concentrated on the flagged piece: that monster's armor or
  health, that floor's pool, that boss, that rule's number, that band's
  price. It avoids class-wide dials (base stats, XP scale, point values),
  which would move the class's pace, not the outlier.
- **Change both sides where that is fairer.** A wall can be fixed by easing
  the monster, or by giving the stuck class an answer to it (armor
  piercing, a skill's number, a form's effect). The search offers both, and
  says what each one moves elsewhere.
- **The fix may not make new outliers.** Every other piece's leftover must
  stay inside the margins, for every class.
- **Leave the trend alone.** The class's pace and the tower's difficulty may
  move only a little (a cost in the search's score). Making the slower class
  faster overall is not the aim.
- **Done is when no flag remains** and `paceBound` holds, confirmed on a
  second set of seeds with both lenses.

## What is built so far

- **The dials** (`src/game/tuning.ts`): every tuning number in the data
  modules (`src/game/data/`) and `skills.ts` by a dotted id with its default. The single numbers in
  them are `let` bindings with setters in `SCALAR_DIALS` (each module's
  own, gathered by `data.ts`), so the code
  that reads them needed no change. Numbers that sat inside formulas have
  names now (`XP_CURVE_BASE`, `XP_CURVE_POWER`, `ELITE_XP`, `ELITE_GOLD`,
  `BOSS_GOLD`, `GOLD_ROLL_MIN`, `GOLD_ROLL_SPAN`, `CRIT_MULT`, `TEMPO_POWER`,
  `ROOM_THREE_CHANCE`, `HASTE_CAP`). New dials, off in the game:
  `WEIGH_GEAR` (how much of the gear the Weighing weighs), `STAT_CURVE`
  (diminishing returns per stat) and `TOWER_TUNE` (each tower's monster
  health, power, XP and gold). `applyTuning` puts every dial back and lays a
  set over it; a test checks that every `let` in the data modules has a dial and
  that a reset gives the same forecasts as before. Checked when it was built:
  six whole journeys (the rework's design, the rework with a meditating
  player and changed points, monsters and XP, and today's game, both
  classes) came out byte for byte the same as on the commit before.
- **The rework's design as dials:** every number in `DEFAULT` is
  `rework.<path>` (`rework.KbClass.knight.3`), and the design takes a
  `tuning` set for the game's dials. The rework sim now builds its tables
  from the tuned values each journey instead of from copies taken at load.
- **The runner** (`scripts/tune.cjs`, `scripts/tune.ts`): `dials`,
  `fixtures` (baseline journeys with a save at every tower's door), `run` (a
  set from scratch or from a fixture), `sens` (each dial or pattern x0.85
  and x1.15 on the same seeds: minutes and XP a minute per class and tower,
  clears, the class gap) and `outliers` (the fairness rule below, on floors).
- **The fight probe** (`probe`): watches every step of the climbs (a hook in
  the rework sim, `watchSteps`) and tallies each kind of monster per class
  and tower: fights, seconds a fight, share of the fighting time, its
  swings, how many Bulwark blocked, health lost, XP a second and share of
  the XP, falls. It answers "why is this class slow here" in one table.
- **Leans** (`leans --from <tower>`): the bot spends points by a fixed order
  per tower (`ORDER` in `bot.ts`), a rule of thumb set before the rework. This
  plays every lean it could take there instead (one stat heavy, one given up,
  or an even spread) through the lens `order`, so a slow tower can be told
  apart from a bot that plays it badly. Never a dial: it changes how the
  measuring climber plays, not the game. The lens `picks` does the same for
  the bot's skill picks (`BOT_PICKS`), per tower or `*` for all, so a skill
  the bot never takes can still be measured.
- **Two designs, two sets of point orders.** Today's game (found gear) and the
  Upgrades rework (fixed gear raised with materials) want different leans, so
  they keep separate orders: the game's bot uses `ORDER` in `bot.ts`, tuned
  with `npm run balance`; the rework sim lays `REWORK_ORDER`
  (`scripts/rework-sim.ts`, the design's `order`) over it while a rework
  journey plays, and `baseline` puts the game's back. A lens's `order` goes
  over the design's. Derive either set with `leans` tower by tower, then
  check it on whole journeys on fresh seeds: levels gained in one tower carry
  into the next, so the best lean for one tower alone can lose the journey.

What the first runs found (the rework's design, 2026-12-06, in `ISSUES.md`):
the class gaps that took hours to chase were mostly the bot's point orders,
not the game's numbers. In the Ziggurat the Knight's armor lean gives up all
his power; leaning on power and giving up armor takes his climb from 4.4 to
3.1 hours and his XP a minute from 16k to 51k. Judge a balance change only
after checking that the bot's leans are still right where it bites.

Not built yet: read tracking, the cache, noise measured per
metric, calibrate, explain, search, the ledger and atlas, and luck split by
job (paired seeds still drift apart after the first change).

## The parts

| Part | Job |
|---|---|
| Dial registry | Every tuning number: its id, default, range, what reads it |
| Tuning sets | Overrides laid over the defaults, named and hashed |
| Lenses | How the game is played while measuring (bot, meditating player, push or farm) |
| Fixtures | Saved starting points (a class at a tower's door) so a tower can be measured alone |
| Probes and runners | Ways to measure, from a formula to a full journey, in levels of cost |
| Metrics catalogue | Every result the suite can measure, with its noise and the cheapest level that sees it |
| Analyses | Sensitivity map, explain, calibrate, search, compare, robustness, drift |
| Ledger and atlas | What was tried and what was learned, for people and for later sessions |
| Operating protocol | How a session uses all of the above, step by step |

## The dial registry

To see every dial with its value and the comment over it in the source, open
the dials page: `dials.html`, or `?dials` on the game's address
(`src/dials/`).

### What a dial is

One entry per tuning number:

- **id:** a path, e.g. `enemy.scarab.armor.flat`, `stat.pointValue.speed`,
  `rework.band.K.spellwright.4`, `skill.ember.mult`
- **family and tags:** combat, economy, pacing, class, tower, rule, drops
- **default:** taken from the code, never copied by hand
- **range:** the safe span to test (e.g. 0.5x to 2x), and whether to step it
  linearly or by ratio (a cost of 25,000 is stepped by ratio; a chance of 12%
  by points)
- **form:** a number, a table (one value per tier, per rarity, per band), or a
  curve (control points, e.g. the level curve)
- **scope:** global, or overridable per class, per tower or per floor band. A
  narrower override beats a wider one (global < tower < class+tower)
- **readers:** the code that uses it, so the suite knows which levels can see
  it (a dial read only in the climb's timing cannot show in a fight probe)
- **owner-held:** set for dials a search must not move without asking
- **pinned by:** tests that hold it today (`balance.test.ts`, `content.test.ts`,
  the rarity and tier ordering tests)
- **note:** what it is for, in one line, from the code's own comment

### Group dials as well as single ones

Many questions want a coarse knob first and fine ones after. The registry
offers multiplier dials over groups, applied on top of the single values:

- `enemy.*.hp`, `enemy.*.power`, all monsters in a tower, all bosses, all
  elites
- `drops.*` (every drop chance), `costs.*` (every upgrade price) per tower
- `xp.*` per class, `gold.*` per tower
- `skill.<class>.*` (every number of one class's skills)

A search tries group dials before single ones: one "tower 4 monsters x0.95"
is better than nine separate monster changes.

### How the game reads dials

Today the numbers are spread out. Some are exported constants, which cannot
be changed while the program runs. Some are tables. Some sit inside function
bodies: the 260 and 1.7 in `xpToNext`, the square root in `tempo`, the elite
x3 XP and x4 gold in `spawnEnemy`, the crit's 2x. The rework sim gets around
this by rewriting shared tables in place before each journey. The suite
needs one way in:

1. Every tuning number lives in one tuning object, built from the defaults
   and the active tuning set, and every reader goes through it. Numbers
   inside functions are lifted out and named.
2. A lint rule or test flags any number literal in `src/game/` that is
   neither a dial nor listed as "not a dial" (colours, names, layout).
3. **Read tracking:** while a run plays, the tuning object notes which dials
   were read. That gives each measurement an exact list of the dials it
   depends on. The list keys the cache (below) and builds the dependency map
   for free.

### The catalogue

Counted on the rework branch, there are about 450 to 550 dials. The families,
with the dials as the code names them today:

**1. Classes and stats**
- Base stats per class: `CLASSES.<class>.base` (health, armor, power, speed)
- What a stat point is worth: `POINT_VALUE` (health 225, armor 40, power 24,
  speed 0.3), and the rework's `pointScale` (all stats) and `pointMult`
  (per stat, e.g. `{"speed": 0.5}`; an experiment dial)
- Points per level: `POINTS_PER_LEVEL`
- Stat curves (new dials). Today each stat grows in a straight line. Give
  each stat a curve shape: a knee (as a multiple of base) and a falloff above
  it. The default shape is a straight line, which is today's game. The speed
  diminishing-returns test in the rework session is this dial.
- Speed to cooldowns: the `tempo` exponent (the square root, 0.5 today)
- Crit: `BASE_CRIT`, `MAX_CRIT`, the crit multiplier (2x, inside `heroDeals`)
- Armor: `HIT_SIZE`, `USUAL_HIT`, `HIT_GROWTH`, and the shape of `blockShare`
- Healing between rooms: `ROOM_HEAL`
- Armor piercing per class (rework: `pierce`)

**2. Experience and levels**
- The level curve: `FIRST_LEVEL_XP`, the 260 and 1.7 in `xpToNext`, and the
  rework's `levels` (a remapped curve) and `levelCap`. Skill rows' opening
  levels move with `levels` (`mapRows` in the rework sim)
- XP per kill: `FLOOR_XP_BASE`, `FLOOR_XP_GROWTH`, each enemy's `xp`
  weight, the elite multiplier (x3) and the boss's
- Softening past the second tower: `REWARD_SOFTEN`
- XP scale overall and per class (rework: `xpScale`, `xpClass`)
- Skill rows' opening levels (`SKILL_ROWS[...].level`), which tie the tree's
  pace to the level curve

**3. Enemies**
- Per enemy (21 today): `hp`, `power`, `interval`, `armor` (flat and per
  depth), `xp`, `venom`
- Growth with depth: `FLOOR_HP_BASE`, `FLOOR_HP_GROWTH`, `FLOOR_POWER_BASE`,
  `FLOOR_POWER_GROWTH`, `DEPTH_KNEE`, `DEPTH_SOFTEN`, `LATE_KNEE`,
  `LATE_SOFTEN`, `TOP_EASE_FLOORS`, `TOP_EASE`
- Elites: `ELITE_HP`, `ELITE_HP_FADE_FROM`, `ELITE_HP_FADE`,
  `ELITE_HP_MIN`, `ELITE_POWER`
- Luck in a fight: `HIT_SPREAD`, `ENEMY_HP_SPREAD`, `ENEMY_POWER_SPREAD`,
  `ENEMY_HEAVY_CHANCE`, `ENEMY_HEAVY_MULT`
- Fury: `ENEMY_FURY`, `FURY_GRACE`, `FURY_MAX`
- Venom: `VENOM_SHARE`, `VENOM_TIME`
- Stuns: `STUN_GUARD`
- Rework: the `enemies` overrides (health, power, interval, armor as
  multiples), which become ordinary enemy dials

**4. Towers**
- Per tower: `baseDepth` (the main knob for a tower's length), its pools by
  floor (which monsters, from which floor), its boss, its floor count and room
  kinds (elite rooms, chests)
- Tower rules: `VENOM_STACKS`, `MEND_RATE`, `SEAR_TIME`, `WEIGH`,
  `ECHO_SHARE`, `ECHO_DELAY`
- What a rule applies to (new dials): the Weighing weighs points and gear
  today; a scope dial (points only, or points and gear) is the strongest
  single lever on the Ziggurat's class gap measured so far
- Pools and rooms are structural dials: changed by choosing from a list, not
  by scaling. A search uses them only when a question allows it.

**5. Skills and the tree**
- Every number in `skillNumbers()` (41 today): damage multipliers, chances,
  thresholds, durations
- Every skill's `cooldown` or `nth` in `SKILL_DEFS`
- Tree resets: `TREE_RESET_PER_LEVEL`, the doubling per reset, the
  discount at each tower's first clear
- The skills redesign will add or rename skills. The registry reads skill
  dials from the skill tables, so new skills are covered as they land.

**6. Gear (rework)**
From `Design` in `scripts/rework-sim.ts` (moving into `src/game/` when the
rework lands):
- Band sizes: `K`, `Kb` (per band), `KbClass` (per band per class), `e0`
  (where band 1 starts)
- Ranks and prices: `ranks`, `growth`, `alpha` (a band's share of the
  material's yield), `gold` (per tower), `yields` (per class)
- Forms: `form` (an effect's start and end share), `sigSteps`
- Reforges: `reforge`
- After the last band: `ascend`, `ascendRanks`
- Material crossing: `downPay`, `upPay`; band gating: `gate`
- Each line's stat per class (Edge, Balance, Point, Facing, Sigil, Padding,
  Mending for the Knight; Ink, Binding, Margins, Wards, Seals, Lining, Weave
  for the Spellwright)
- Each form's effect value and stat cost (from today's `ITEM_KINDS`: 22
  kinds, each with stats, one effect value and a cost share), plus
  `MAX_COST`

Today's found-gear dials (`TIER_SCALE`, `TIER_SCALE_SOFT`, `RARITY_MULT`,
`QUALITY_MIN`, `QUALITY_MAX`, `RARITY_WEIGHTS`, `DROP_CHANCE`,
`dropPityLimit`, `ITEM_PRICE`, `RARITY_VALUE`) are listed while the code
still has them and dropped from the registry when the rework removes them.

**7. Drops and materials (rework)**
- Drop chances: `common` (1 in N kills), `rare` (1 in N), `elite` (commons
  per elite, and its rare-chance multiplier), the boss's own drop
- Pity: `pity`
- Floor weighting: `floorWeight` (0.4x at the bottom to 1.6x at the top), and
  its two ends as dials
- The drop table: which monster drops which material (`DROPS`), which
  material serves which role (`MATS`). Structural, like pools.

**8. Gold**
- Gold per kill: `FLOOR_GOLD_BASE`, `FLOOR_GOLD_GROWTH`, the kill roll
  (0.8 to 1.2), the elite x4 and boss x15
- Gold prices per band (rework `gold`), tree resets, any new gold use

**9. Prestige and the endgame**
Planned, but neither prestige nor the skills redesign is built yet, and
neither has numbers (rework session, 2026-12-06). The registry gets a family
for it as soon as its numbers exist: what a prestige costs, what it keeps,
what it grants and how that grows. The rework's ranks past the last band
(`ascend`) are the first of these.

**10. Pace of a climb**
- `T_GATE`, `T_INTRO`, `T_WALK`, `T_CLIMB`, `T_LOOT`, `T_NEXT_ENEMY`,
  `T_DEAD`, `T_VICTORY`: these turn fights into minutes, so they move every
  hours figure without changing any fight
- The offline cap: `MAX_AWAY` (in `src/store/loop.ts`, outside the simulation; a
  session-length dial for the pacing metrics, not for climbs)

### Lenses are not dials

Some settings change how the game is played while it is measured, not the
game itself. They are kept apart, can be set per question, and never ship:

- **Player:** the balance bot (`ORDER`, `BOT_PICKS`, `buildWorth`), the
  meditating player (`meditate`, `meditateEvery`, `meditateScale`),
  later a goal-driven player (`docs/meditation-goals.md`)
- **Play mode:** `push`, `complete`, `goal`, with `stuck`, `farmFor`,
  `farmCap`; farm trips per point split (`--splits`)
- **Class experiments:** `pierce` and `xpClass` in the rework sim are
  experiment dials, not design. They live in the registry as game dials but
  are marked so a search does not settle on them without asking
- **Game speed:** 1x or 4x (`TOP_SPEED`)
- **Rarity cap** for the "no lucky find needed" check (today's gear only)

A result always states the lens it was measured with. If a change helps the
bot but not the meditating player, the bot is suspect, not the game: the
Ziggurat split result in `ISSUES.md` is an example.

### Measurement settings are not dials

Seeds, climbs per forecast, checkpoints and `TOWER_BUDGET_HOURS` set how
precise a measurement is. The `RULES` in `progression.ts` are the targets
a search aims at, not dials either.

## Fixtures: starting points

Most questions are about one tower. Playing every tower before it each
time costs most of the run, and any upstream change shifts where the tower
starts. Fixtures cut that:

- **Recorded fixtures:** the save of each class at each tower's door and at
  each tower's clear, from a baseline journey per seed. The rework's
  `keepSaves` already returns the save after each tower's clear.
- **Built fixtures:** a save made to order from a target ("Knight, level 70,
  bands 1 to 3 bought, Beacon cleared"), for testing a tower against a
  planned curve rather than against whatever the towers before it produced.
- **Arenas:** one class with one stat line against one monster at one depth,
  for the fight probe.

Each fixture records the hash of the dials that produced it. When an
upstream dial changes, the suite marks the fixture stale. A question can say
which it wants:
- **Direct effect:** keep the old fixtures. Measures what the change does
  inside the tower, as if everything before it were unchanged.
- **Carried effect:** rebuild the fixtures. Measures what the change does
  once the towers before have also felt it.

The difference between the two is how much of an effect comes in through
levels and gear carried forward. "Levels carry most of every tower" in
`ISSUES.md` is that difference, measured.

## Measuring in levels of cost

| Level | What runs | Cost | Sees |
|---|---|---|---|
| L0 Formula | Closed-form estimates: time to kill and time to die from stats, XP and gold a minute from kill time | microseconds | Combat ratios, outliers ("this monster is 2x the curve"), economy totals |
| L1 Fight probe | Real fights, one class against one monster at a depth, many times | seconds | Kill time, damage taken, falls by monster, skill use, fury reached |
| L2 Tower slice | Forecast climbs, or one-tower journeys from fixtures, few seeds | under a minute | Depth, XP a minute, a tower's hours, walls, parity in that tower |
| L3 Journey | Every class through every tower, 12 seeds | 2 to 20 minutes | Everything per tower, carried effects, economy over a whole climb |
| L4 Full suite | L3 plus split sweeps, skill-row swaps, power shares, farm trips, meditating player, rarity cap | 20 to 60 minutes | The whole `RULES` list, build choice, robustness |

- L0 is often wrong in the details: fury, stuns, venom, echoes and the tower
  rules defeat a formula. It is a filter, never a verdict.
- L1 is the rework session's scratchpad probe (`fights.cjs`), made a
  standard tool. Its "seconds to kill a Mummy" table found the Ziggurat's
  class gap faster than any journey.
- Every metric names the cheapest level that measures it. A question about
  kill time never starts a journey.
- A candidate is promoted up the levels only after passing the one below.

## The metrics catalogue

Every metric has an id, a unit, the levels that measure it, how noisy it is at
each level (measured, see "Noise"), and the `RULES` entry it feeds, if any.
Every metric can be split by class, tower, floor and lens.

**Fights**
- Time to kill, time to die, hits taken per fight, share of each hit taken
  (by monster and depth)
- Share of damage armor blocks, both ways; fury reached; overkill
- Skill use: how often each skill fires and what it adds
- Fights that never end (a known Beacon issue)

**Climbs**
- Depth reached (rooms), falls and what caused them (monster, floor)
- Duration; XP, gold and each material per minute
- Clears, timeouts

**Towers**
- Hours to clear at 1x and 4x; climbs to clear
- Wall share (the slowest floor's share of the tower)
- Quiet minutes (nothing new), dry minutes (no new floor)
- Spread between seeds (slow tenth against fast tenth)
- Handoff (floors on the first climb), growth against the tower before

**Progress**
- Level at each tower's door and clear
- Gear at each door (bands and ranks bought, forms, signature steps)
- Power shares: how much of a tower's progress comes from levels and how
  much from gear
- Upgrade moments per session, the longest wait for one

**Economy**
- Gold earned, spent and held, per tower and overall
- Each material gathered, spent and held; what each material is worth
  (rooms lost without it)
- Where time pays best: XP, gold and materials a minute by tower, after each
  clear (the farm trips)

**Build choice**
- Best stat split against the even one; what dumping into one stat costs
- How many builds are within noise of the best (a measure of variety)
- Skill rows: the gap between a row's two skills, by tower and build
- Forms: how often each is the best, by tower

**Classes**
- Each class's pace, each piece's difficulty and each leftover, for every
  measure that splits along the climb (see "The goal")
- Outlier flags, ranked by the minutes they cost
- Overall pace between the slowest and fastest class (`paceBound`)
- Parity tower by tower, as a report line

## Analyses

### 1. The sensitivity map (what affects what)

The main thing asked for. For every dial and every metric: whether the
dial moves it, which way, how much, and where.

**One at a time.** Each dial is set to two points around its default (for
example x0.9 and x1.1, or the ends of its range for a structural dial) and
measured on the same seeds as the baseline. For each metric:
- **Elasticity:** the share the metric moved over the share the dial moved
- **Significance:** larger than that metric's measured noise, or not
- **Shape:** whether the two sides agree (a straight response) or not (a
  knee, a cap, a threshold)
- **Reach:** which towers, classes and floors it shows in

**Screening first, when there are hundreds of dials.** Five hundred dials,
measured one at a time on L2 and L3, is too much for every question. In
order:
1. Group screening: move a whole family at once (`enemy.ziggurat.*`). A
   family that moves nothing is done.
2. Within families that matter, elementary effects (the Morris method): a
   few random paths through the dials, which give each dial's average effect
   and how much that effect depends on the others.
3. One at a time, properly, on the dials that survive.
4. The read lists from read tracking tell in advance that a dial cannot
   affect a measurement, so it is skipped there.

**Pairs.** For the few dials that matter most to a metric, test pairs to find
the ones that act together (speed's value and the Weighing; enemy armor and
armor piercing; band sizes and drop chances). A small factorial or a Latin
hypercube over those few is enough.

**It depends on where you stand.** Sensitivities are measured around one
tuning, and a big change shifts them. Each map records the baseline it was
taken at; after a large change it is retaken, starting with the families
that changed.

**Direct and carried.** Every entry is taken twice where it matters: from
the old fixtures (direct) and with fixtures rebuilt (carried). An early
tower's XP dial may do little in its own tower and a lot three towers
later; the map shows both.

The result is a table of dials against metrics (with sign, size, noise,
reach, linearity and the level it was measured at), kept as data and
rendered in the atlas.

### 2. Explain (the reverse lookup)

"Metric M is off by this much: what can fix it?" The answer ranks dials by:
- how strongly they move M, in the needed direction
- how much else they move (side effects on other metrics and other
  towers, weighed by the rules those touch)
- how coarse they are (group dials first)
- whether the owner holds them

The result reads as: "Raise `enemy.scarab.armor.flat` 20%: it moves the
Knight's Ziggurat kill time +12% and the Spellwright's +1%, and touches
nothing outside the Ziggurat. Second choice: ..."

### 3. Calibrate (hold some things fixed)

A change usually moves pacing as well as the thing under question. Speed
with diminishing returns made both classes slower and stalled the Ziggurat,
so its effect on the class gap could not be read. Calibration fixes that:
1. The question names its **anchors** (what must not move: tower hours,
   parity, gold spent) and its **compensators** (dials the suite may turn to
   hold them: a tower's monster scale, a tower's prices, an XP scale).
2. The suite solves for the compensators so the anchors match the baseline.
   Paired seeds make the noisy response smooth enough for bisection or a
   secant search.
3. Then it reports the metrics under question, against the calibrated
   baseline.

"Speed with diminishing returns, with each tower's monsters retuned so hours
match today's: the Spellwright's XP lead in the Ziggurat goes from 3.1x to
1.6x" is an answer. "Both classes got slower" is not.

### 4. Search (find settings that pass the rules)

The question gives the targets (which `RULES`, which metrics, with limits),
the allowed dials, and a budget. The default target is the goal above: no
outlier flagged for any class, `paceBound` held, and every other rule still
passing. The suite:
1. Starts from the sensitivity map: a Newton-style step, using the map as the
   slope, gives a first guess
2. Refines with a search suited to a few noisy dials (coordinate steps, or
   Bayesian search when there are up to about ten)
3. Prefers few dials and small moves: the score adds a cost for each dial
   touched and for how far it moved
4. Checks every candidate against the invariants first
5. Confirms the winner at L3, then at L4 with the meditating player, before
   reporting it

The output is a tuning set (a short diff of dials), its report, and how sure
the suite is.

### 5. Compare

Two tuning sets (or two code versions) side by side on paired seeds: every
metric, with the difference, its noise band, and the rules each one passes.
This feeds the metrics dashboard's "compare with", which already exists on
the rework branch.

### 6. Robustness

A candidate that wins on one seed set, one lens and one speed may be lucky.
Before it is recommended:
- a second seed set the search never saw
- both lenses (bot and meditating player): if they disagree, say so
- 1x and 4x where pacing is in question
- the slow tenth of seeds, not only the median

### 7. Drift

Every change to the code, balance-meant or not, is measured at L2 against
the last baseline's metric vector. Anything that moved beyond noise is
listed. A renderer fix that shifts the Needle's hours by 10% gets caught.
CI can run this on every push at low cost.

## Noise

Balance figures are noisy (one climb's luck moves depth about ±0.8 rooms),
and the suite must tell an effect from luck.

- **Separate luck by job.** Today one generator serves everything. Split it
  into streams by purpose: the monsters a room spawns, their rolls, the
  climber's crits and spreads, drops and materials. Then a combat dial does
  not change which materials drop. The rework sim already draws materials
  from a generator of its own. This needs a save migration, and the pinned
  pacing figures move once.
- **Paired seeds:** baseline and variant always run on the same seeds, and
  the suite reports the per-seed difference, not two medians. This usually
  needs several times fewer seeds for the same certainty.
- **Measured noise:** for every metric at every level, the suite measures the
  spread of a no-change rerun on fresh seeds, and calls an effect real only
  above it. The `noise`, `xpNoise`, `swapRooms` and `swapXp` lines in
  `RULES` are this, set by hand today.
- **Enough seeds, chosen by the noise:** the suite adds seeds until the
  answer is clear or the budget runs out, and says which.

## Cache

Every result is stored under the code version, the hash of the dials it
read (from read tracking), the fixture, the lens and the seed. A rerun with
none of those changed costs nothing. A change to one tower's dials leaves
every result from other towers that did not read them valid. Results live
outside the repository, like the rework session's scratchpad JSON; summaries
that matter go in the ledger.

## Invariants

Rules a tuning set must keep, checked before it is measured. They come from
`CLAUDE.md` and the tests:

- Within a form, bigger is always better; only forms are a choice
- Every class has at least three forms in every slot
- Stats keep their jobs: a setting where one stat wins at everything is
  flagged (the dump-split and best-split metrics show it)
- A row's two skills stay close in forecasts overall
- Every tower takes longer than the one before (counting both classes)
- The game stays plain data and repeatable for a seed
- Rework rules (from `docs/material-rework.md`): every band ends at least
  15% above the one before; bands open with their tower
- Today's gear rules while that gear exists: every rarity beats the best
  quality of the one below; a tower's uniques outrank the next tower's items
  up to rare and lose to its epics
- Owner-held dials stay where they are

## Ledger and atlas

- **Ledger:** one record per experiment: the question, the tuning set, the
  lens, the fixtures, the levels run, the figures, the conclusion and the
  session. Machine-readable (one JSON line each) in the repository, so a new
  session reads what was tried before trying it again. The metrics
  dashboard reads it as runs.
- **Atlas:** a page made from the sensitivity map. For each dial: what it
  moves, where, and how much. For each metric: what moves it. Regenerated by
  a command, checked for freshness by lint the way `docs/code-index.md` is.
- `ISSUES.md` entries cite ledger records for their evidence.

## How a session uses it

1. **State the question** in terms of metrics. The usual one is "clear the
   outlier flags": "the Knight's Ziggurat is flagged (Scarabs and Mummies,
   costing 90 minutes); fix it without moving any class's pace by more than
   5% or raising a new flag."
2. **Read the atlas and ledger:** what moves those metrics, and what has been
   tried already.
3. **Pick the dials:** the allowed list, smallest first, group dials before
   single ones, nothing owner-held without asking.
4. **Screen cheap:** L0 and L1 to rule out what cannot work.
5. **Calibrate** the survivors against the anchors.
6. **Confirm** at L2, then L3, then L4 with both lenses.
7. **Write the ledger record**, whatever the result.
8. **Report** to the owner: the tuning set as a short diff, what it fixes,
   what it costs elsewhere, how sure the suite is.
9. **Once approved,** write the set into the defaults in code, rebuild the
   fixtures, retake the map for the families that changed, rerun the
   pacing test, and update `ISSUES.md`.

Guardrails:
- Never ship a lens change as a game change
- Ask before a search that would touch more than a handful of dials, or
  any structural or owner-held one
- Say what budget a question will take before spending a long one
- Report the level and lens behind every figure

### Commands (a sketch)

```
tune dials [--family enemy] [--tower ziggurat]   # list dials, defaults, ranges, readers
tune metrics                                     # list metrics, levels, noise
tune probe --class knight --tower ziggurat       # L1 fight table
tune measure --set a.json --level 2 --tower beacon
tune map --dials 'enemy.ziggurat.*' --metrics 'tower.hours,class.parity'
tune explain class.parity.xp --tower ziggurat
tune calibrate --set dr.json --hold tower.hours --with 'enemy.<tower>.scale'
tune search --rules parity,hours --allow 'stat.curve.speed.*,enemy.ziggurat.*'
tune compare a.json b.json
tune drift                                       # this commit against the last baseline
tune apply a.json                                # write a set into the defaults (reviewed)
```

## Building it, in order

The rework session is running experiments on the same files, and the rework
lands before this does. So:

**Phase 0: agree with the rework session** on the dial names for the
`Design` fields, the skills redesign and prestige, and on where the
rework's code will live in `src/game/` (not decided yet; everything is in
`scripts/rework-sim.ts`, and all of `Design` already goes through `--set`
as plain JSON). Nothing in this plan changes
`scripts/rework-sim.ts` while that session uses it.

**Phase 1: foundations** (after the rework's design settles)
- The tuning object and registry, built from the defaults; every reader moved
  onto it; numbers in function bodies lifted out
- The identity test (no overrides: the same journeys, bit for bit)
- Read tracking
- `--set` in the rework sim and `balance.cjs` takes any dial id
- Luck split by job (with a save migration), then new pinned figures

**Phase 2: measuring**
- Fixtures (recorded and built), with staleness
- The fight probe (from the rework session's `fights.cjs`) as L1
- The tower slice as L2
- The metrics catalogue, with noise measured for each metric at each level
- The cache

**Phase 3: the map**
- One-at-a-time sensitivity for every dial at L1 and L2, family screening for
  L3
- The atlas page and its lint check
- The ledger, read by the metrics dashboard

**Phase 4: decisions**
- The outlier finder: the three-way split, trend removal, flags and
  margins, as a rule in the balance report in place of tower-by-tower parity
- Explain, calibrate, compare, drift (drift in CI)

**Phase 5: search**
- Elementary effects and pairs
- The search, with invariants and robustness checks

**Phase 6: one harness**
- When the rework is in `src/game/`, `progression.ts`, the rework sim and
  the suite share one set of rules, one report and one dashboard; the
  rework sim's copies retire.

## Open questions for the owner

1. Which dials are owner-held (never moved by a search without asking)? For
   example `POINT_VALUE`, the class bases, the tower rules.
2. The outlier margins: `outlierRatio`, `outlierMinutes`, `outlierSeeds`
   and `paceBound` (the plan's suggestions are 1.5x, 15 game minutes, three
   seeds in four, and 1.6x). Which of the other `RULES` are hard limits and
   which may a search trade off? The rework already dropped the hour
   targets in favour of even classes and meaningful steps.
3. How much compute may one question spend before asking?
4. Should balance be judged by the bot, the meditating player, or both with
   a band between them?
5. The prestige system and the skills redesign: which numbers will they
   have? The registry reserves families for them.
