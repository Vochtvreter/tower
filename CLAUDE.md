# Tower

Idle auto-battler. Vite + TypeScript + Preact. See README.md for how it plays.

## Finding your way

`docs/code-index.md` lists every file: what it is for, its size, what it
exports, what each test file covers, the stylesheet's sections, and where to
start for the usual jobs. Read it before searching the code. It is made by
`npm run index` from each file's leading comment and exports, and
`npm run lint` fails when it is out of date, so:

- Every source file starts with a comment saying what it is for (one or two
  sentences; the index shows the first paragraph). Give a new file one, and
  update it when a file's job changes.
- After adding, removing or renaming a file or an export, run `npm run index`
  and commit `docs/code-index.md` with the change.

## Skills

`.claude/skills/` holds the project's skills (validate, merge and deploy;
design mockups; balance checks; UI sweeps; playtest loops; stage saves), and
`AGENTS.md` lists them with a line each for agents that do not load skills by
themselves. Keep the two in step when a skill is added or renamed.

## Structure

How the code is layered, and the patterns to follow when adding to it (a
table keyed by an id type, one owner for each rule, a facade per area), are
in `docs/refactoring.md` under "Design rules"; read them before adding a
module or a new kind of content. `src/architecture.test.ts` enforces the
layers: if it fails, move the code to where it belongs rather than loosening
the test.

## Known issues

`ISSUES.md` is the running log of problems found and not yet fixed, with the
evidence behind each. Read it at the start of a session. When you find an
issue, add it there; when you fix one, remove its entry in the same commit.

## Specs

`docs/specs/` holds a spec for each larger feature before and while it is
built: numbered requirements, the owner's open questions and a progress log
(`docs/specs/README.md` says how they work). When you build from one, read
it first, keep its progress log current as steps land, and when it is done
move its lasting rules into this file and `README.md`.

## Commands

- `npm run dev` / `npm run build` / `npm test` / `npm run typecheck` / `npm run lint`
  (oxlint: hook order and plain mistakes; typescript-eslint cannot run on
  TypeScript 7; then it checks the code index is current, see "Finding your
  way"). The Check workflow runs all four on every pull request and branch
  push; the deploy runs them on `main`.
- `node scripts/bench.cjs [url]` plays a climb in the built game (serve `dist/`
  first) and reports frame rate and main-thread work under a 4x CPU throttle.
  Compare against the previous build before and after anything that could
  cost frames. On a new save it makes the save first and gives it a running
  warp, since 4x needs one; `--save file.json` starts from a save instead.
  Cloud sessions have no GPU, so canvas drawing shows up there as a large
  "Commit" time that real graphics hardware mostly does not pay; add
  `--chrome "--disable-gpu"` to measure Chrome's plain software path, and check
  canvas work on a machine with a GPU before trusting a frame rate. `--dpr 3`
  emulates a dense screen; the canvas's cost grows with its pixel count.
  The default scenario is the lightest: check a drawing change also on a
  later tower at 1920x1080 (`--save`) and on the final boss (`--boss --save`
  with a climber at the summit), and add `--pixels` for the device pixels
  the room's canvas draws a frame (`docs/graphics-performance.md`, (8)).
- `xvfb-run -a node scripts/frame-steps.cjs [url]` checks that the game's
  frames keep in step: it counts the frames presented one tick after the one
  before (a frame drawn outside the game's frames, or late), which on a
  computer with two screens at different rates make the slower screen's
  windows stutter (`docs/graphics-performance.md`, "Frames out of step").
  Compare with the build before and with `--query "?hide=still"`.
- `node scripts/neighbours.cjs [url]` runs the built game beside a page
  playing a video (`--video clip.webm`) and reports what the game costs the
  machine's other tabs: Chrome's shared display compositor, the game's main
  thread and the neighbour's stutters, for each state of the game.
  `docs/graphics-performance.md` holds its figures and what to change; run it
  before and after anything that adds motion or frames. Under `xvfb-run -a`
  with `--chrome "--enable-gpu --use-angle=swiftshader
  --enable-unsafe-swiftshader --ignore-gpu-blocklist"` it (and `bench.cjs`)
  measures Chrome's GPU path, as on a machine with a GPU: rasterising and the
  canvas land on the GPU process's main thread, which every tab shares
  ("GPU main ms/s"). The doc says how to see which layers a frame paints.
- `npm run balance` plays every class through every tower on 12 seeds with
  the balance bot and checks the progression curve (every seed clears, no
  floor is a wall, classes keep pace with each other, the point split still
  matters, every rank and alteration is worth a skill point somewhere, something new comes along
  often enough, later towers take longer, gold gets used, no one system
  carries a tower). It also reports each tower's time at 1x and 4x, the gold
  earned, spent and held, and how much of each tower's progress its levels
  and its gear carry. Prints a Markdown report and
  exits with 1 when a rule fails. Save the figures with `--json before.json`
  before a balance change and pass `--compare before.json` after it. Takes
  about four minutes on four cores; `--sweep off` skips the point-split sweeps
  and `--skills off` the skill-point sweeps.
- `npm run pacing` (`scripts/pacing.cjs`) holds the game's pace against the
  pacing function (`scripts/pacing/curve.ts`, `docs/specs/pacing-function.md`;
  the owner's call, 2026-12-20, in place of the pins of 2026-12-13): what
  the pace should be for the mostly idle player, made from the idle-game
  research (each stage `growth` times the one before within a part, a reset
  at each set, the same count of levels a stage, the wait for something new
  growing with the stage). The bot plays set one on 24 seeds, the hunt to
  the final boss on 4 and the blood towers 6 times from each win (game
  hours at 1x: no warps, no merchant; active play may be faster, the idle
  pace may not move), and each class's hours a stage, the jump from the
  stage before, its level, its typical and longest wait for something new
  and each set's total must lie in their bands. A figure misses only when
  its whole 90% range (the seeds drawn again) is outside its band: luck is
  printed as "unsure" and passes. What missed when the function came in is
  in `scripts/pacing/known.json` (each in `ISSUES.md`) and passes while not
  surely worse; moving towards the curve is always free. It exits with 1 on
  a new miss. About 35 minutes; `--only one` checks set one in a minute,
  `--set` lays a tuning set over the dials, `--json` keeps what was played
  and `--measured` judges it again without playing. Retune the game onto
  the curve, never the curve onto the game: its numbers and `known.json`
  change only with the owner (`--keep-misses`).
- `node scripts/calendar.cjs` plays the towers on a real calendar, which
  `npm run balance` does not: the days each tower takes a player at the game
  all day, one who checks in a few times a day with the tab open, and one
  who plays one sitting a day (`PLAYERS` in `scripts/calendar.ts`), with the
  away rule and the rift's warps counted. `--towers` adds each tower's game
  hours, what was bought in it and the longest wait for a floor; `--set`
  takes a tuning set. `docs/specs/pacing.md` holds its figures and the
  targets; rerun it after anything that changes the pacing, the rift or the
  away window.
- `node scripts/deaths.cjs <tower>` plays each class up to a tower and
  through it and counts where its climbs end, by room and by what struck
  last (`--class`, `--seeds`, `--set`). `npm run balance` says that a floor
  is a wall; this says which room and which monster.
- `node scripts/final.cjs` plays each class through the towers with the bot
  and forecasts the final boss (`docs/specs/final-boss.md`, F16): as the
  Needle falls, with every gear rank, with the Hunt's whole tree, with the
  keystones alone and with each one left out (`--class`, `--seeds`,
  `--attempts`, `--set`). `--ladder 0.1,3,10,20` adds the share of its
  health taken with the first k keystones at those hours of hunting: the
  share should rise with every keystone and every hour, with no phase a
  wall and none falling by itself (the owner's rule, 2026-12-16: a keystone
  helps, it does not unlock; each phase is tougher than the last, `tough`
  and `blow` in `FINAL_PHASES`, and the pressures without a keystone grow
  slowly: never make one a hard stop again; the Echo's `guard` is a fifth so
  the win waits for Stillness, which set two's pacing needs: after changing
  when the boss falls, run the whole `npm run pacing`, not `--only hunt`). Rerun it after changing the boss's dials
  (`FINAL_*`, `TOLL_*`, `final.boss.*`, `final.phase.*`), the perks or the
  gear's top.
- `node scripts/hunt.cjs` plays the grind from the Needle's fall to the
  boss's with the hunting bot (`autohunt`, `BOT_PERKS` in `bot.ts`): when
  each perk, phase and the win come and the waits between things to buy or
  reach (`--class`, `--seeds`, `--hours`, `--list`, `--set`). The owner's
  rule is something about every 20 minutes and a phase about every 5 hours
  (`docs/specs/perks.md`, P20); rerun it after changing perk prices, taint
  rates or the boss.
- `node scripts/drops.cjs` counts kills by monster through every tower (on
  the way up, farming after each clear, coming back later) and turns them
  into materials at a set of drop rates. `docs/drop-economy.md` holds its
  figures, the drop table, the formulas and how other games set upgrade
  costs: a reference for tuning drops and costs, not a rule. Rerun it after
  changing enemies, pools, towers or pacing, and update the doc's tables.
- `node scripts/golden.cjs --out before.json`, then `--check before.json`
  after a change that must not alter how the game plays (a refactor): it
  fingerprints the bot's journeys, forecasts and frame-stepped climbs, and
  the blood towers from the saves in `scripts/golden/`, and names any that
  moved (`docs/refactoring.md`, "How a step is checked"). The scripts share
  their options, worker pool and tables in `scripts/lib.cjs`, and the bot's
  seeds and tower runs in `scripts/kit.ts`: use them in a new script.
- `node scripts/tune.cjs` is the tuning suite (`docs/tuning-suite.md`):
  every tuning number in the game is a dial (`src/game/tuning.ts`, 450+ of
  them), and an experiment is a tuning set (JSON) laid over them, never a
  patch to the source. The game's own balance bot plays (`journeyFrom` in
  `progression.ts`, as `npm run balance` does, boss farm included), in
  seconds where the report takes minutes. `dials [pattern]` lists them;
  `fixtures --out fx.json` records baseline journeys with a save at every
  tower's door; `run --set ...` plays a set (from scratch, or
  `--fixtures fx.json --from <tower>` for one tower alone); `sens --dials a,b`
  moves each dial (or pattern) 15% each way on the same seeds and shows what
  it moved, per class and tower, and the class gap; `probe` tallies every
  fight by monster (seconds, swings, blocks, XP a second);
  `leans --from <tower>` plays every point lean the bot could take there (its
  `ORDER` is a rule of thumb: check it before blaming the game's numbers);
  `outliers` flags the floors where one class is held back well past its own
  pace (the fairness rule: outliers, not trends). With no set, the game
  plays exactly as it does without the suite (tested). One seed's floors
  move a lot with luck: judge a change on 48 seeds, not 12.
- `npm run metrics:run -- <name>` plays the balance report and saves it in
  `metrics/runs/<name>.json` (arguments after a lone `--` go to the report);
  `npm run metrics` rebuilds the dashboard from every saved run, and
  `metrics/index.html` opens it from disk (sections, a class switch, a run
  picker and "compare with" for before and after a change). Not part of the
  game. See `metrics/README.md`.
- The dials page shows every dial (`DIALS` in `src/game/tuning.ts`) with its
  value and the comment over it in the source, and the figures they make
  (level and training prices, each floor's enemies and rewards, every gear
  rank's size and price): `dials.html`, or `?dials` on the game's address
  (`npm run dev`, then `/?dials`; live at
  https://vochtvreter.github.io/tower/?dials). A value can be changed there
  to see what it moves and copied as a tuning set; nothing is saved and the
  game does not start. It reads the dials and the game's formulas, so it
  follows them with no upkeep (`src/dials/`, a second entry in
  `vite.config.ts`).

## Deploying

Pushing to `main` deploys to GitHub Pages: https://vochtvreter.github.io/tower/

**Always validate the live site after a deploy. A green workflow is not enough.**
The owner asked for this after a deploy that reported success while the site
was serving a broken page.

1. Wait for the "Deploy to GitHub Pages" run for the pushed commit to finish.
   Its last step checks that the live site serves the new build.
2. Then load the real site in a browser and play the first steps:
   `node scripts/check-live.cjs` (needs Playwright; fails on any failed
   request, console error or missing screen).
3. Report what the check showed. If the live site cannot be reached from the
   session, say so plainly instead of assuming the deploy worked.

Known trap: if Settings > Pages > Source is "Deploy from a branch", GitHub also
publishes the raw repository on every push and races the workflow. The raw
copy shows a blank page with a 404 for `/src/main.tsx`. Source must be
"GitHub Actions".

## Conventions

- The simulation in `src/game/` is DOM-free and repeatable for a given seed:
  all luck comes from `rand(g)` (`random.ts`), never `Math.random()`. Keep it
  that way so it stays testable and forecasts stay stable. Each room's luck
  starts afresh from the climb's own seed and the room's place (`roomSeed` in
  `run.ts`), so two climbs on the same seed meet the same rooms even after
  one fight went differently: that is what lets meditation set an imagined
  upgrade beside the climber climb by climb (`gainOver`). How much luck there
  is lives in the spread constants in `src/game/data/classes.ts`. UI state lives in
  the store (`src/store.ts`, which passes on the modules in `src/store/`:
  the shared state, redrawing, saving and `act`, tips and toasts, the camera,
  the Upgrades window, the other actions and the game loop; code outside
  `src/store/` imports only `store.ts`). The simulation's code is split by job, each module
  importing only from those before it: `random.ts`, `skills.ts` (skill
  numbers, ranks, training and alterations), `character.ts`, `gear.ts` (what the gear gives,
  prices, buying, drops), `stats.ts` (`heroStats`, skill timings and `skillText`),
  `save.ts` (new saves, `migrateSave`, climb history), `run.ts` (a climb's
  state, the gate, rooms and how a climb ends), `combat.ts` (hits, kills,
  poison, burns, stuns, the rules that change a fight), `moves.ts` (each
  timed skill's move and echo, `SKILL_MOVES`), `actions.ts` (the player's
  changes: levels, points, training, ranks, alterations, builds) and `sim.ts`
  (the tick, `step`). `sim.ts` is the public face: it passes on what code
  outside `src/game/` may use, by name, so code there imports from `./sim`
  and the modules behind it can change freely. `src/architecture.test.ts`
  fails on a module that imports from one after it, or on any import cycle.
  Under all of them are the tables and tuning numbers, one module a kind in
  `src/game/data/` (`classes.ts` with levels and stats, `skills.ts`,
  `gear.ts`, `enemies.ts` with depth scaling and rewards, `rules.ts`,
  `towers.ts` with the climb's timings), which import only each other and
  `types.ts`. `data.ts` passes them all on: import from `./data`, not from
  `data/`. A new single-number tuning constant is an `export let` with an
  entry in its own module's `*_DIALS` (only that module can set it);
  `data.ts` gathers them into `SCALAR_DIALS`.
- Progress is each climber's own (`docs/specs/character-progress.md`, the
  owner's call): gold (`c.gold`), the towers (`c.towers`: best floor,
  cleared, last death, and the summit's attempts), the tower it stands at
  (`c.towerId`), its hunts (`c.hunt`) and its firsts (`c.firsts`) are on the
  `Character` with its level, gear and materials. Nothing of it is on the
  save, and nothing moves from one climber to another: a tower opens for the
  climber who cleared the one before it (`towerOpen`), and the away window
  and the gear bands count that climber's clears. Read it through `hero(g)`
  (or `charOf(save)` where there is only a save); a function that works on
  a climber takes the climber. What is the player's stays on the save: the
  seed, the speed, `runCount` and the climb history. The one
  thing that counts across climbers is the account record, `save.cleared`
  (for each stage in `STAGES`, the classes whose climber has cleared it):
  `noteCleared` writes it where a clear is noticed (`noteReached`, for a live climb and for time away), it is
  never taken back, and an unlock that needs several climbers asks
  `clearedBy(save, stage)` and nothing else. A save from before `OWN_SINCE`
  held progress once for all climbers and does not say who earned what:
  `shareOut` (`save.ts`) gives each climber the towers its own materials,
  gear and climbs show it earned (`earned`), never more than the save held,
  and what nobody accounts for, with the gold, to the climber being played
  (the owner's call: each keeps what it earned itself). New progress goes on the `Character`, with its repair
  in `repairProgress` (`save.ts`).
- Gear: every class has one piece of each kind for good (`PIECES`: weapon,
  off hand, armor; named in `pieces` on the class). Nothing is found and
  there are no weapon types to choose between: a piece's **lines** (`GEAR_LINES`, seven a
  class, one stat or one thing skills do) are raised a rank at a time with
  materials and gold (`rankCost`, `buyRank` in `gear.ts`; a line's first
  three ranks cost `FIRST_RANKS` (a quarter, a half, three quarters) of
  their price and the rest of the first band pays for them, so the gear is
  met in the first minutes and no rank is five times the one before). Ranks come in
  bands, one band per tower, paid in that tower's material for the line's
  role (`TOWER_MATS`). A band has `BAND_RANKS` ranks a line, more in the
  long towers (`bandRanks`, `bandTop`, `bandOf`, `stretchOf` in `gear.ts`:
  never count ranks in fives), so that there is something to buy all the
  way up; its prices rise evenly to `BAND_RISE` times the first rank's.
  `scaleAt` says how big a line is at a rank (`BAND_SIZE` per class,
  `TIER_SCALE`, then `ASCEND_RANKS` small ranks in stretches of
  `ASCEND_BAND`). Every band ends at least `BAND_GROWTH_MIN` times the one
  before, the soft lines' (speed, crit, the skill lines: `TIER_SCALE_SOFT`)
  at least `BAND_GROWTH_MIN_SOFT` (a test checks): a flat band's ranks were
  a few points each and levels carried its tower, and a late soft rank
  changed no climb at all (playtest round 3). The first band rises in even steps from nothing
  (each rank a fifth of its top), so rank 2 is worth what rank 1 was:
  starting it from a third of the top made rank 1 17 to 25 times the worth
  of rank 2 a gold, and players called rank 2 a rip-off.
  Each piece has a tier (`c.tiers`; `tierOf`), which is its look (`looks` on
  the piece; `lookOf`, `lookName`; the last tier, Ascended, wears the last
  look): a piece's lines stop at the top of its tier's band (`rankCap`,
  `pieceCap`; checked in `rankProblem`), and `tierUp` raises it with
  `TIER_BOSS` of the boss drop of the tower whose band it finished
  (`tierCost`, `tierProblem`), which also makes its lines `TIER_BONUS`
  bigger. `TIER_BOSS` is one: the clear raises a piece and the boss is
  beaten twice more before every piece moves on (at two, the farm was five
  more kills of one fight and ran to two hours; the owner had it
  shortened). The bot farms in `autoplay` and reports the minutes apart
  (`farmSeconds`). A shorter farm sends climbers to the next tower weaker:
  give that back in the next tower's first floors (`open`) or its
  experience, not by making its enemies lighter, which turns every point
  to health. A tier opens the next band and must not hand it over (the
  owner's condition): the band is paid in its own tower's materials and
  its gold is what that tower pays, and the balance report fails when the
  bot leaves a tower owning more than `RULES.aheadShare` of the next band
  (`bandOwned`), or does after `RULES.farmAheadHours` farming the cleared
  tower with the game closed (`farmAhead` in `progression.ts`: a player
  farms where the bot leaves at once). A
  line's last rank in each band (and every `ASCEND_BAND`th past the last
  band: `isCapstone`) also takes
  `CAP_RARES` of its band's rare (`rankCost`, `rankProblem`, `buyRank`). A
  price takes its own tower's material and nothing else (`matFor`,
  `canPay`, `payMats`; the owner's call, 2026-12-19: other towers'
  materials no longer stand in unseen, which bought ranks the player was
  "4/4" for holding none): a tier's boss drop and chest find too. Turning one
  material into another is a trade with the merchant (below). Drops
  are `dropMaterials` (`DROPS` says what each monster carries; the commons'
  rates are the `DROP_*` dials and each rare's rate and pity is
  `RARE_EVERY`), and materials are the climber's own (`c.mats`). Gold per
  band is `BAND_GOLD`, per class: what its tower pays and what the boss
  farm before it carries in, less the tower's trainings (sized from the
  climb alone, the last two towers left millions unspent). Every resource is meant to run short
  somewhere (gold, each tower's commons, its rare, its boss drop), so that
  spending is a choice and farming has a target: size costs and rates from
  what the bot gathers and spends (the economy figures in `ISSUES.md`), not
  so that one of them piles up unused. Every gear number is a dial
  (`SCALAR_DIALS` family 'gear', and `line.*`, `band.*`, `yield.*`, `rare.*`
  in `tuning.ts`). Do not add a single "gear
  score" or a pick-best to the game. The balance bot has its own rule of
  thumb (`shop` in `src/game/bot.ts`) and nothing in the UI may use it.
  Buying is done on the Upgrades window's Gear page (`src/ui/UpgradesGear.tsx`)
  and is immediate: materials are spent, not forecast. There is no shop for
  gold alone and no tempering (the owner removed tempering as not fun);
  spare gold may go to the rift, as a craving under the rift's rest like
  any other (playtest round 2: gold piled unused in the middle towers). After
  changing gear or stat numbers, run the pacing test and look at more than
  its three seeds: luck moves single floors a lot.
- Stats: each of the four has a job (README "Stats"). Armor is weighed
  against hit size (`blockShare(armor, size)`; an enemy hit counts as
  `hitSize(depth)` when it is `USUAL_HIT` times its depth's base power: 100
  up to the second tower's top, then 7% more per depth, because gear tiers
  and points keep piling on armor and it would otherwise stop nearly every
  hit, and Iron Will would make the knight untouchable), enemy armor against the
  hit's damage, speed is swings a second only up to `SWING_KNEE` and past
  it makes each swing heavier instead (`swingOf` in `data/classes.ts`, the
  one rule: the rate rises with the logarithm of speed and a swing stands
  for `heft` plain ones, weighed by armor as those, so damage a second is
  still power times speed; the owner's call after late climbers swung 30
  to 50 times a second: never tie anything new to the number of swings
  without scaling it by `heft`; what comes every nth hit counts the plain
  hits swings stand for, `run.plain` and `count` in `stepFight`, and lands
  as its own hit beside the plain ones, so Cleave, Hallowed Bolt and Storm
  Canto come as often and get through armor as they did), speed also
  shortens cooldowns through
  `tempo`, and fury
  (`furyOf`) makes long fights costly, which is the one thing health cannot
  fix. Experience is banked and a level is bought with it (`levelUp` in
  `actions.ts`, `levelProblem` in `character.ts`; the price is `xpToNext`, with
  the first level at `FIRST_LEVEL_XP` and those under `XP_EASE_LEVELS` cheaper
  than the curve, so a new climber's first minutes have levels in them; the
  cap `LEVEL_CAP`); nothing levels a climber for the player, and the bot buys
  every level it can at the gate. Experience is small on purpose (the owner's
  retune, `docs/specs/retune.md`): a kill's grows gently with depth
  (`FLOOR_XP_GROWTH`) and every price in experience is times `xpWorth` of the
  climber's level (the table `XP_WORTH` in `data/classes.ts`, measured from
  the bot's journeys and fitted to the pacing pins of the time), so a level or a training
  takes as long to earn as it did. A new price in experience must be times
  `xpWorth` too, and the table is changed only against `npm run pacing`. Gold
  is small the same way (`FLOOR_GOLD_GROWTH`; the floor reward through
  `floorReward` in `run.ts`, `FLOOR_REWARD_STEP`): the gear bands' gold
  (`BAND_GOLD`) is in the gold of its tower, a training's by its count
  (`TRAIN_GOLD_WORTH` in `data/skills.ts`), the perks' in the Hunt's
  (`PERK_GOLD`), and `GOLD_SHRINK` in `save.ts` says what the old gold was
  worth in each tower, for saves. Gold carried through a tower's door is
  worth more than it was, which pulled trainings early and levels late:
  the Beacon's and the Ziggurat's trainings are priced dearer for it. Size
  a new gold price from what its tower pays now, and check it against
  `npm run pacing`. A level gives the class's growth in every
  stat (`growth` on the class, more each level by `GROWTH_CURVE`; `growthAt`)
  and one point (`POINTS_PER_LEVEL`). A point adds `POINT_SHARE` of its
  stat's whole total, growth and gear included, so a stat is
  `(base + growth + gear) x (1 + POINT_SHARE x points)`; a class may give
  a stat its own share (`pointShare` on the class, `pointShareOf`: the
  Spellwright's armor, whose total is small, takes 7.5%, or Armor was in
  none of her best splits, playtest round 3). Skills do not grow
  with where the points go (they grow with their ranks): with points this
  small, an all-in lean cost nothing. Keep the roles sharp: a
  change that makes one stat good at everything flattens the build choice
  again. Judge stat changes by forecasting every split of the points in
  quarters at a few checkpoints, not only by the pacing test.
  `heroStats` keeps its last answer for each climber under each tower's rule
  until something it reads changes (level, points, gear ranks, tiers, the
  skill-ranks object, or any dial: every dial's setter bumps `tuningChanges`).
  Its answer is shared, so never change it; and anything new it reads must
  be a dial or be added to `inputsOf` in `stats.ts`, or it will be stale.
- The fights' health scale (the owner's call, 2026-12-15: the fights are
  shrunk for real, `docs/specs/retune.md`, T5; stage 1 of it): a climber's
  health is small in the fights themselves. `realHealth` reads the health of
  the class, its levels and its gear off the class's table (`REAL_HEALTH` in
  `data/classes.ts`: half the plain total for a new climber, a few thousand
  where it was a few hundred thousand), and a monster's blows are put on the
  same scale floor by floor (`blowAt` in `data/towers.ts`: `blow` and
  `blowTop` on a tower's tune, `taintBlow` for a tainted monster,
  `FINAL_BLOW` and `BLOOD_FINAL_BLOW` for the final bosses). The tables and
  the towers' blows were fitted together from the bot's journeys so the fight
  at a climber's frontier is the fight it was: change one only with the
  other, against `npm run pacing` (the fit's scripts and samples are in the
  project files, `slowdown/fights-fit/`). What is laid over health in shares
  (stat points, the Weighing, stones, potions, a pact) multiplies the health
  on the scale, so it keeps its worth: a new share of health goes there, after
  `hpScale` in `workOutStats`, never into `core`. Anything counted in health
  that is not a share of it must be scaled with it: regen is (`hpScale` on
  the stats), and so is health made from damage dealt (Siphon Verse, Blood
  Tithe). A new flat amount of health, or one made from an amount of damage,
  needs `hpScale` too. `REAL_FIGHTS` at 0 plays the plain numbers.
- The fights' damage scale (stage 2 of the same call, `docs/specs/retune.md`,
  T5d): a climber's hits are small for real too. `dmgScaleOf` in
  `data/classes.ts` reads the class's table (`REAL_POWER`, through
  `realPower`) at the power of the class, its levels and its gear times how
  far their speed has grown from the class's own: damage a second is power
  times speed, and with power alone on the scale a late hit still read in
  the tens of thousands. A new climber's hits are half the plain ones and a
  late climber's a few thousandths. `dmgScale` on the stats is that one
  factor, and `strike` in `combat.ts` (the one place a climber's hit is
  sized) lays it on every hit after armor has weighed the plain hit, so a
  swing, a skill and a burn keep their shares of the damage.
  A monster's health is on the same scale floor by floor (`lifeAt` in
  `data/towers.ts`: `life` on a tower's first two floors, even steps to
  `lifeTop` on its last, `taintLife` for a tainted monster, `FINAL_LIFE` and
  `BLOOD_FINAL_LIFE` for the final bosses). Everything that multiplies a hit
  (stat points in power and in speed, skills, crits, perks, stones, pacts)
  multiplies it as before, so every stat keeps its worth: never weigh one of
  them down to make hits smaller (a first build weighed heavy swings for
  less, speed lost its worth and the point-split rule failed). Only what
  the class, its levels and its gear give is read off the table. Health made
  from damage is counted from the plain hit (`healFrom`). Three things the
  tables carry that a plain fit does not, each found on the pins: a tower's
  low floors are walked by a climber whose hits grew by less than they had,
  so the tables sit above the exact fit and the first two towers start
  lighter; through the hunt the monsters stand still (the tainted, the final
  boss) while the climber grows, so the table keeps the plain growth across
  the hunt's range of power and every blood tower's life carries it; and a
  new climber's first two floors are exactly the plain fights (a test: with
  nothing raised it falls on floor 2). A table can only rise and so cannot
  slow a class in one tower by much: when hours held but a tower was left
  a level or more short (cleared on fewer kills), its own floors were made
  steeper instead (lighter middle floors, a heavier top: the Spire, the
  Fangs, the Blood Ziggurat). The tables never fall: more plain
  power is always more power. Change a table or a tower's life only with
  the other, against `npm run pacing` (the fit's script, corrections and
  samples are in the project files, `slowdown/fights-fit/`). `REAL_DAMAGE`
  at 0 plays the plain damage.
- The Blood Moon grows slower (`docs/specs/retune.md`, T8; the owner's
  rule, 2026-12-16: numbers always go up, never down, only not as
  rampantly): once a climber's Blood Moon has risen, what its hits do grows
  by the power `1 - MOON_SLOW` of what the Power shown grows past the win
  (`moonMeasure` in `data/classes.ts`: what a swing does on average, crits
  counted, before the slowing; from `MOON_FROM` of its class, or its own
  measure at the win when that was more, `c.moonFrom`, written by
  `noteReached`, so no hit falls as the moon rises). The measure is the
  Power shown and nothing else on purpose: with swings a second in it, a
  rank of speed bought under the moon made the Power shown fall. It is one
  more factor in `dmgScale` (`workOutStats`), so `strike` needs nothing and
  every hit keeps its share; power, speed and crit keep their worth beside
  each other, and what the sheet does not hold (skill ranks, the large
  stones, a pact) counts for more beside them. Set one and the hunt never
  read it. The blood towers' `life` and `BLOOD_FINAL_LIFE` are fitted to
  it: change `MOON_SLOW`, `MOON_SLOW_OF` or `MOON_FROM` only with them,
  against set two's pacing (`node scripts/pacing.cjs --keep-wins wins.json`
  once, then `--wins wins.json` plays set two alone from those wins; the
  fit's sets and logs are in the project files, `big-numbers/`), and
  remeasure the Reborn (`scripts/bloodfinal.cjs`). Never shrink act two's
  numbers with anything that can make a number fall: a factor by floor or
  tower makes hits fall as the climber walks up, and a factor read off
  anything the Power shown does not count makes the sheet fall when that
  is bought. `MOON_SLOW` at 0 plays act two as it grew before.
- Numbers on screen are the fights' own (the owner's calls, 2026-12-13 and
  2026-12-15: the numbers had been far too high; first a display scale made
  them smaller on screen only, then the fights were shrunk for real,
  `docs/specs/retune.md`, T5, and the display scale was taken out). Health,
  hits, a monster's health and armor are shown as the fights count them:
  never add a scale between a fight's number and the screen. Armor is small
  for real in its own way (`REAL_ARMOR`, `realArmor` in `data/classes.ts`):
  the armor a climber has is its plain total on a curve (half of it for a
  new climber, a hundred or two late), and a hit is weighed against what
  that armor weighs (`armorWeight` on the stats, the plain total; read it
  with `weightOf(stats)`). So `blockShare` takes `weightOf(stats)`, never
  `stats.armor`, and what multiplies armor (points, stones, potions, Iron
  Will) multiplies its weight; no fight changed when armor went small (the
  golden fingerprints matched). What is left of the old scale is
  `src/game/shown.ts`: a part of a climber's plain total (a level's growth,
  a gear line's size, plain power) is shown times the climber's own factor
  for that stat (`shownPart`; `hpScale`, `dmgScale`, armor over its weight;
  the UI asks `lens()` in `src/ui/lens.ts`), so it stands beside the total.
  Power is shown as what a swing does on average, crits counted
  (`shownPower`: plain power on the damage scale times the plain swings a
  swing stands for, `heft`, times `critWorth`; the owner's call, 2026-12-16:
  the Blood Moon's slowing reads crit, and without it in the Power shown a
  rank of crit bought under the moon made that fall), and a part
  of power on the same scale: the scale alone reads power times speed's
  growth, so the Power shown fell with every level (the idle audit,
  2026-12-16). What a level gives is read off the climber a level on
  (`levelGains` in `store/upgrades.ts`), never off a growth times today's
  scale, and the Codex's monsters are on the fights' scales (`figuresAt`).
  `hpText` and `dmgText` only write an amount whole and compact. Experience,
  gold, materials and the dials page are as they are. Saves hold none of
  these numbers (a climb underway is ended when the game opens), so the
  fights' scales needed no migration.
- Wisdom and luck (`BoonId`; `POINT_IDS` is the four stats and these two, and
  `c.points` and a `Build` hold all six) take points but do not fight:
  wisdom adds to experience gained (`gainXp`), luck to kill gold, the floor
  reward and the common and rare drop chances (not boss drops or the rare's
  pity). `boonAt` / `boonOf` in `character.ts`: a share of every point the
  levels gave (`pointsOwned`, placed or not), worth less for each point and
  nothing past the knee (`WISDOM_KNEE`, `LUCK_KNEE`, a third; `*_MAX` 25%).
  This is what keeps a dump into one from being the answer to "experience a
  minute": a straight bonus a point was measured and cannot be both worth
  taking and short of a dump (`docs/wisdom-luck.md`). `npm run balance`
  checks a dump never wins (`sweepBoons`). The Weighing does not weigh them,
  and the bot leaves them at 0, so pacing is tuned without them.
- Speed: 1x is free; 2x and 4x only while a warp runs (`speedProblem`,
  `setSpeed` refuses the rest, and the loop falls back to 1x with
  `settleSpeed`). Warps come from the rift (`src/game/rift.ts`, numbers in
  `data/rift.ts`, family 'rift'): it is a place for what is left over
  (the owner's call), so it craves only what the gear can spare (`spareOf`:
  held beyond `gearNeeds` in `gear.ts`, what the material's own band still
  costs, and gold held beyond `goldNeeds`, the ranks the materials held pay
  for and one more and the next training, and beyond `huntGold`, the perks
  not yet held once the Hunt shows itself; `WARP_GOLD`. The gold tips say
  it, `src/ui/goldTip.ts`; and the Hunt's trophies held beyond what the
  perks not yet bought take, `TROPHY`, `perkTrophiesLeft`, measured against
  what the whole tree takes of each); `newCraving` is the craving rule's one owner, on the rift's own
  seed with `randOf`, so a reload brings the same cravings). A craving
  fills the gauge by the share of a band it is worth (`gaugeWorth`,
  `WARP_BAND_FILL`, `WARP_WORTH` less per tower back) and its place then
  rests in climbing time (`feedCraving`, `restRift`, `WARP_REST`), which
  caps the gauge at one fill in about twelve hours however much is fed:
  never make a warp something farming can loop. A full gauge readies
  a warp, at most `WARP_MAX`. A warp is `WARP_GAIN` game seconds gained
  beyond 1x, paid by the loop as the climb moves (`spendWarp`, never at the
  gate, in a tower's first clear's victory, which the loop holds for its
  real seconds at any speed so the moment is seen, in that clear's last
  stretch (its boss under a quarter of its health and the climber further
  from falling: `finishing` in `store/loop.ts` plays the same game steps in
  real time, so the kill is seen), or while the game is held); when spent, the game drops to 1x
  with a toast. The climb never reads any of it: speed changes no outcome,
  so forecasts, meditation and the pacing test are in game time. The
  UI says why something cannot be done from the rift's `*Problem`s, never
  works it out again. The Timewarp page (`src/ui/UpgradesRift.tsx`) draws
  the scene on one small canvas (`src/render/timewarp.ts`) from sheets
  painted by `scripts/rift-art/timewarp.py` and `altar.py` into
  `src/ui/timewarp/`, a frame only when it changes and only while the page
  is open. The scene fills the page (the owner's call) and the gauge and
  cravings float over its dark corner as meditation's goals do; a page near
  4:3 (a tablet on its side) is shown the tall scene (`RIFT_TALL=1` paints
  it into `src/ui/timewarp/tall/`; `tallPage` in `UpgradesRift.tsx`), so
  repaint both after changing the painter. The balance bot does not feed the rift unless asked
  (`botFeedsRift`): the report measures it beside the plain journeys, and
  `scripts/calendar.cjs` counts the warps each kind of player gets.
- Time away (`docs/specs/idle.md`): a climber left alone earns as play does
  for `AWAY_GRACE_MINUTES`, then `AWAY_SHARE` of it (a half; the owner's
  call, 2026-12-16: a night away is a step, never a pile of levels, and the
  warp is the fast way to power: do not raise what time away pays without
  asking) up to `AWAY_FULL_HOURS`, then less, and nothing from
  `AWAY_CAP_HOURS` on, and keeps climbing. `earnRate(g)` in `src/game/away.ts` is the one rule; every
  earning goes through `earn` (experience, gold) or `keep` (drops), so a new
  kind of earning must too. The window is the climber's (`awayWindow(save)`
  reads the climber the save plays) and grows `AWAY_TOWER_HOURS` for each
  tower that climber has cleared. The simulation never reads the clock:
  `g.away` (real seconds since the player was last seen, never saved) is set
  by `src/store/away.ts` each frame, and is unset in forecasts, meditation,
  the bot and tests, which therefore play exactly as before (`keep` draws
  luck only when the rate is under 1). The player is seen on any input and
  when the tab is shown or hidden; back after `AWAY_GRACE_MINUTES` from a
  real absence (the tab hidden or the window unfocused, the game closed or
  frozen, or earnings faded: a player watching is not greeted), the
  notice (`AwayNotice.tsx`, `ui.away`) says what the absence brought. Time
  the game did not play through (the page closed, or more than `MAX_AWAY`
  between the loop's turns: a frozen tab, a sleeping computer) is paid as
  time away by the same rule: `payAbsence` in `src/game/absence.ts` plays
  climbs on a copy of the save (8, up to 32 for a long stretch) and pays
  their earnings for `earningSeconds` of the stretch (rares kill by kill
  with the pity running on, `rareDraws`; the boss's drop kill by kill at
  the sample's clear rate), and credits the deepest of the first climbs the
  stretch holds, and a clear from the climbs past them at that rate, as an
  open tab playing them all would, through
  `noteReached` in `run.ts`, the one writer of the best floor and a clear;
  nothing for a climber that never set out. The store knows how
  long the game was gone from a stamp beside the save (`STAMP_KEY`: when it
  last saved and last saw the player; `settleClosed`, `settleGap` in
  `store/away.ts`). So closing the game is never better or worse than
  leaving it open: keep it that way. Those climbs are seconds of work, so
  the page never plays them itself (idle.md A11; the owner had the freeze
  after a night fixed, 2026-12-22): the pay (`payingAbsence`) asks for
  climbs a round at a time, `countAbsence` (`src/counting.ts`) has workers
  play them for a copy of the game, and once all are in `land` pays the
  game from them in one go, to the last figure what `payAbsence` pays on
  the spot (the bot, the calendar and tests use that). While it counts
  (`ui.counting`) the game stands as it is: the loop steps nothing and
  climbs those seconds after, every save keeps the old stamp
  (`presence.owed`), so a page closed in the middle is owed it all, and
  `act` refuses with a word (`waitsForCount`). So whatever changes the game
  goes through `act` (or asks `waitsForCount` first), and whatever only
  changes what the page shows through `look`, which never waits. A new part
  of the pay that needs climbs asks for them as `payClimbs` does (`yield*
  climbsOf`), never with `simulate`.
- Forecasts (`src/game/forecast.ts`) replay climbs on a JSON copy of the save
  in a web worker, so everything in the save and the run must stay plain data.
  A change to combat needs no forecast changes; a new way for a climb to end
  does (see `simulate`). What a climb is played on is in `buildKey`: a new key
  plays the forecast again, so nothing that merely counts down goes in as it
  is (what the potions at work have left goes in as `coverKey`, which stands
  still while they outlast a climb), and code that asks whether the climber is
  the one it was (the path's mark, "since you opened this") leaves the clocks
  out of it (`timed`).
- Meditation (`src/game/optimize.ts`, `src/game/upgrades.ts`, `src/meditating.ts`,
  `src/ui/Meditation.tsx`) is the one place the game looks for what to aim
  for next for the player, for a goal the player picks (`Goal`: deeper,
  experience or gold a minute, or, once the final boss shows itself, the
  share of its health an attempt takes; `goalScore` / `goalFigure`), for free, at the
  gate (the climbs wait while `ui.meditation` is set; the main
  screen underneath is inert and held). Climbs loop by themselves (the
  owner's call, 2026-12-13: there is no auto-climb switch and no button to
  press between climbs): the gate rests `T_GATE` real seconds and the next
  climb sets off (`idleAtGate` in `run.ts` is the one rule: only a climber's
  very first climb and an attempt on the final boss wait for the player),
  and nothing holds that rest but a first clear's card in front of a player
  who is there. Meditating is the one thing that stops the climbs:
  `openMeditation` ends a climb underway as a retreat and sits down (an
  attempt on the final boss is finished first, `meditationWaits`), and the
  rest starts afresh when the climber rises. So do not add anything that
  holds the gate for a window or for activity (the climb goes on behind the
  Towers tab as behind the others; only the class select and the big scenes
  hold it, `loop.test.ts`). There is no button to start
  the next climb either: the gate shows its rest as a line (`GateRest`) and
  the Farm / Progress switch (`OnwardSwitch`, also on the Towers screen;
  `c.onward`). `onwardTower` in `run.ts` is the one rule for moving on: as
  the rest runs out at the gate of a tower the climber has cleared, the
  climb sets off in the tower that clear opened, never from an attempt's
  gate and never for a climber left alone past `AWAY_GRACE_MINUTES` (time
  away skips no part of the game, and the game closed pays the tower it
  stood at); the loop says it with a toast. The goal is the only choice (the
  owner's call): the climber is taken as they are and everything is weighed,
  and the answer is narrowed and sorted on the spot, not set up beforehand.
  The tower is part of the answer: `meditationTowers` (the newest for depth,
  every one unlocked for XP or gold, played first to pick the best a
  minute). Every upgrade (`Upgrade`: a level, a gear rank, every rank of a
  piece the climber can pay now as one (`ranks`, `payableRanks`: a single
  rank is a few points and never passes `SMALL`, playtest round 3), a
  piece's next tier (with
  the ranks of the band it opens that the climber can pay, once every line
  of the piece stands at its tier's top: `tierRanks`),
  a skill rank or alteration with the training it takes, a rank of a
  perk of the Hunt when the climb meets the tainted: the boss goal, or a
  hunt switched on, `WEIGH_HUNT`; never the Pentagram's stones or pacts
  (the owner's call, 2026-12-19: the board and the pacts are weighed on
  their own page, by its visions); `upgradesOf`) is
  imagined bought with its price unpaid (`imagine`, which a test holds equal
  to buying it) and ranked by worth, its gain over the wait until it can be
  paid (`costOf`, `waitFor` from what a climb brings) plus a climb
  (`searchUpgrades`, `UpgradeRow`; for the boss an attempt pays nothing, so
  the climber is first played on a climb and a hunt in every tower and each
  wait is counted across them, `waitAcross`, and a perk's row names the
  trophies short and the tower to hunt in); and the stat points (`searchPoints`; the
  four stats and the goal's own boon, `searchIds`). The search generators only
  ask for climbs and never play one, so tests feed them made-up tallies;
  every want says why it is played (`Why`, and its `upgrade`), which is what
  the screen puts into words. The answer opens on the path (below) and
  under it everything else as rows (point moves and upgrades, each with its
  impact, wait and price), sorted by the player (best value, soonest,
  biggest; `ui.meditation.sort`) and narrowed by kind (`show`); every such
  row is weighed alone against the climber now, which is what keeps any
  order honest. Impact is a percentage of the climber now,
  and a row surely under `SMALL` (5%) says "no significant impact" (owner's
  call, after rows judged on ten climbs showed upgrades losing floors):
  never show a gain as a figure it is not sure of, and never drop a real
  gain early. So every upgrade is set beside the climber on the same dice,
  climb by climb (`gainOver`), and played step by step (`STEPS`) until it
  is decided (surely better, or surely under `SMALL`); one luck still cannot
  decide after the last step says "under +X%", its sure upper bound, when
  that is under twice `SMALL`, and "unclear" otherwise; a figure is red only
  when it is surely worse (by `SURE`, the bar "better" clears). The most worth and the biggest
  gains are played to the last step, and the finalists on fresh dice too.
  A level is weighed once for each place its new point could go
  (`levelPoints`; `point` on the level), every place still in the running
  played to the last step, and only the best is shown, with every other
  place luck cannot tell from it (`alike`), so the row says where to put
  the point. `src/meditating.ts` plays them on its own pool
  of forecast workers and keeps a log of every batch; the screen replays that
  log at a pace the eye can follow (`SHOW_SECONDS`), so what it shows is what
  the search looked at, in order. The answer is bought from (the owner's call,
  2026-12-16, `docs/specs/meditation-path.md`, "Buying"): a row or the
  path's next step the climber can pay for has Buy, and one button buys
  every step of the path that is ready, in its order. A press buys exactly
  what the row names, trainings included, all or nothing, through `purchase`
  in `upgrades.ts` (the player's own actions; a test holds it equal to
  `buyImagined`), and a step of the path bought before its turn or in part by
  hand is bought only for what is left of it (`leftOf`; ask `left` on
  `onPath()`, never the step's own upgrade); an alteration takes two presses, as on the Skills page
  (`ui.meditation.armed`); "Use" places the points in place. Nothing is ever
  bought without a press, and meditating stays free. A bought row stays
  where it stood; the other rows' prices and waits are worked out again
  from what is held, and a gain weighed before the buy is marked "~". A
  press on the rest of a row is "Show": it opens the Upgrades window on the
  upgrade. The last answer is kept
  for the page's life (`kept`, not in the save) with the climber as it was,
  so meditating again shows it and what was bought since (`changedSince`).
  The path is part of the answer and the tree its other view
  (`ui.meditation.view`, `docs/specs/meditation-path.md`): the path is
  weighed as soon as the search ends, while the screen is still replaying
  it, the tree only when its tab is tapped, and both only while the answer
  still fits the climber (`planProblem`; with no path, the rows stand
  alone): the path is
  the best step by value, then the best with it bought **and paid**
  (`buyImagined`, held equal to buying by a test) after waiting for it at
  the pace of the climber before (`earn`), up to `PATH_STEPS`; the tree grows
  the `TREE_WIDTH` best first steps the same way, side by side, joins
  branches that bought the same, and ranks them by the gain held over
  `TREE_SPAN`. Both come from one generator (`searchTree`), which only asks
  for climbs, each step saying the save it plays on (`SearchStep.save`).
  They are kept with the answer, not in the save; "Follow" makes a branch
  the path, and the Upgrades window marks its next step (`nextOnPath`,
  `src/ui/PathMark.tsx`), never buying it.
  It has its own tune (`meditation` in `tunes.ts`, picked by `tuneFor` while
  `ui.meditation` is set).
- The meditation scene is pixel art at one size (355x200, four design pixels
  to an art pixel at 1420x800), painted by the Python scripts in
  `scripts/meditation-art/` (`make.sh`; needs Pillow) into PNGs in
  `src/ui/meditation/`, and drawn every frame on one small canvas
  (`src/render/meditation.ts`) scaled up without smoothing to cover the
  stage, so every loop moves in whole art pixels. The climbers sit with
  closed eyes; each class needs a figure in `FIGURES` there (a base, a
  breathing upper half and a swaying part) and a ghost. The terrace uses the
  Crooked Spire's painted wall, floor and banner from `inputs/`.
- Preact 11 does not add `px` to numeric inline styles. Use `css()` from
  `src/ui/css.ts` for inline style objects.
- Drawing the room: everything that moves in the room (the climber, the
  enemies, every effect and the floating numbers) is painted on one canvas,
  `FxLayer`, from data in `src/render/`. The DOM keeps the scenery, plates,
  bars, shadows and text: `RoomView` puts together the parts in `src/ui/room/`
  (scenery, title plate, enemy, climber's plate, the bell's answer, feed,
  action bar, minimap). Nothing in `src/render/` uses Preact: the canvas
  loop (`render/loop.ts`) paints every frame straight from the run, so a new
  move, flinch or effect is noticed from the run's ids and counters, not from
  a re-render. Keep it to one canvas: every canvas costs the browser a
  full-size image each frame. Its backing store is capped at a pixel budget
  (`PIXEL_BUDGET` in `FxLayer.tsx`, less on touch screens) and scaled up
  pixelated above it, since a full redraw costs per pixel; when its frames
  come late it steps down further, to half at most, until the next tower,
  but where half the pixels bring no more frames it is sharp again (a browser
  that caps every page at 30 a second, as an iPhone in Low Power Mode does:
  `paceShare` in `render/pace.ts`). Nothing animated
  goes in the room's DOM spread over a large area: an animating element makes
  the browser lift everything painted after it into layers (the dust motes
  are on the canvas for this, and the torch glow and flame sit in boxes that
  clip them). The room's DOM motion that is left (plates and shadows
  following their figures) is in the last section of `styles.css`. The room
  itself does not shake (the owner dropped it: each jolt gave the whole room a
  layer and had it rasterised again). The treasure room's chest is static art in the DOM (`src/ui/chestArt.ts`, which also says
  where it stands); what it gives pops out on the canvas (`chestFx`, `chestGold` in `effects.ts`), started by
  `FxLayer` from the loot phase and the climb's gold, for as long as the loot lasts (`T_LOOT`) and no longer. Outside the room, `HeroFigure` draws a climber
  from its rig on a small canvas of its own (the class select pedestals).
- Class animations: the simulation only reports what happened (`run.acts`, one
  entry per move). The climber is a rig in `src/render/hero.ts` (stance loops,
  a clip per move, walking, falling), and each move's effect is a tree in
  `moveFx` in `src/render/effects.ts`. A new skill needs an `ActKind`, a clip
  for its pose and an effect. Clips that run at the game speed are `scaled`.
  `src/ui/climbView.ts` works out what the climber shows; the canvas and the
  climber's plate and shadow both read it. The ward and Bulwark auras are
  drawn where the climber stands (`heroPlace` in `hero.ts`), so they walk,
  climb and fall with it. A rig may also carry what only one move shows
  (`props`: the pie in his hand, or the peel), little squares while it
  stands (`idleBits`), a part that goes its own way in a move (`loose`: a hat
  left hanging in the air) and a part's own flinch (`hurt`). An outline is
  baked as an image for every size a part is drawn at, so a part that turns
  round flips in `steps`, not through every width on the way.
- Figures: climbers and monsters are Lantern-lit sprites in `src/ui/lantern.ts`
  (the first two towers' monsters) and `src/ui/towers/<tower>.ts` (each later
  tower's, with the shared palette, rims and `Figure` shape in
  `src/ui/lanternKit.ts`; a figure may add its own palette keys),
  written as rows of palette keys on a 32px grid (48px for a boss) and used
  exactly as drawn; the rim light is added in code. A climber's parts wear
  the looks of the gear they show: each look is the part's rows recoloured
  and patched (`PART_LOOKS` in `lantern.ts`, drawn as `<part>@<look>`;
  `lookPart` picks it, the room passes the climber's looks to its rig, and
  `climberLook` names the whole figure for the panel's portrait). What a
  piece shows is one number, `wornOf` in `gear.ts` (its look, and past
  Ascended the last look plus its moon tier); the room, the portraits, the
  scenes and the Upgrades window's figure (`ClimberArt`) all draw from it,
  a moon tier as the last look in its cast (`src/ui/moonCast.ts`, baked into
  the pixel art and the same filter on the painted pieces). A test
  checks every piece changes the figure at every look. Draw them at whole
  multiples of the grid so pixels stay square: the climber is 96px in the
  room, an enemy 128, an elite 160 and a boss 240 (`enemySizeOf` in
  `climbView.ts`, all centred on `ENEMY_MID`), so monsters stand a little
  taller than the climber and bosses well over twice its height. A part's pivot in its rig is its hand, neck or shoulder as a
  fraction of the grid, so moving a part in the art means moving its pivot.
- Enemy animations work the same way from what the simulation already exposes:
  `enemyAttackSeq` and `enemyHurtSeq` replay the attack and flinch, the wind-up
  shows while `enemy.timer` is nearly out, and whoever stood in the room and is
  gone after a kill plays its death to the end, however many fall together
  (`Falls` in `src/ui/room/falls.ts`; `run.dying` is only the last of them, for
  0.7 s), or fades as the climber walks on (`DYING_FADE_MS`). Every enemy is a
  rig in `FOE_RIGS` (`src/render/foes.ts`, which also takes the
  later towers' rigs from `src/render/towers/index.ts`, which gathers each
  `src/render/towers/<tower>.ts`, written with `rigKit.ts`) and is placed in the
  room by `FoeFigure`, which notes when each move starts, joins the room's scene
  (`SceneLayer`) and leaves an empty box for the plate and shadow. The canvas
  moves the enemies with the room's slide-in. What happened while the room was
  out of sight (a window, the map, the Towers tab, another browser tab) is
  history: whoever is already fighting makes no entrance, flinch or swing as it
  comes back (`Scene.wasAway`, `fightBegun`), so a new motion that starts from
  a counter asks that too. Ice, flames,
  stars and the elite embers are `foeStatusFx` / `eliteEmbers` in
  `effects.ts` (a frozen enemy is held still in the frost tone with a rim of
  frost, `drawFoe`, and pixel crystals at its feet: no boxes); an attack's
  lunge stops where any part of its art, a swinging claw or leg included,
  meets the climber's front (`reach` on the figure's look from `HERO_FRONT`;
  `attackShift` in `figure.ts` measures each rig's attack once from its
  parts' art boxes; a test checks every rig); what an attack does to the climber is `foeFx`, from one table
  per tower (`SPIRE_FOE_FX` in `effects.ts`, `<TOWER>_FOE_FX` in each later
  tower's file). A new enemy needs its art split into parts (in `lantern.ts`;
  `FOE_PARTS` is worked out from each figure's parts), a rig, and an attack
  effect. For a later tower all three go in that tower's two files (the
  attack effect written with `fxKit.ts`), plus its sound in `FOE_ATTACK` (or
  `BOSS_ATTACK` for a boss's two attacks) in `soundEvents.ts`, and its face in
  `FOE_FACES` (`looks.ts`: where a pie lands), with a `slip` on its look when
  it would not fall on its back. A new tower
  file is added once to `src/ui/towers/index.ts` and once to
  `src/render/towers/index.ts`. A test checks every enemy has art, a rig and
  an effect.
- Scenery: the walls, floors, ceilings, pillars, windows, doors, lights,
  hangings, ladders and bridges of the room, and the tower map's stonework,
  roofs, ground and moon, are pixel art painted once (`src/ui/scenery/`): the
  first tower's at startup, every other tower's the first time the climber
  stands in it (`installTower`, asked by `App`), and what the Towers screen
  shows of the blood towers with that screen (`installMoonShapes`). A screen
  that shows another tower's pictures has to ask for them. Each tower is
  built its own way, not reskinned: a
  castle hall, an overgrown ruin, a lighthouse, a sun temple, a spire of
  black glass. What dresses its rooms (pieces on the wall, how they are lit:
  torches, lanterns, braziers or crystals) is data in `sets.ts`
  (`ROOM_SETS`, per room kind: hall, boss, corridor), placed by `RoomView`;
  its pieces are painted by `towers/<tower>.ts` (the first tower's in
  `pieces.ts`), which may also replace the common ones (floor, ceiling,
  pillars, doors, the bridge's rail and deck). `pieces.ts` paints the common
  pieces from a tower's materials, `themes.ts` holds those materials
  (`SCENERY`: ramps of five steps, darkest first, how its walls are laid,
  its touch on its stones, and its `pics`), and `install.ts` turns them into
  `--sc-<name>` image variables on `.theme-<theme>` (the first tower's also
  on `:root`). Sizes are three design pixels to a pixel in the room (a test
  checks every piece in `ROOM_SETS`), two on the map; ceiling depths and each
  tower's light on its walls are in the stylesheet's "Each tower's rooms"
  section. All luck is from seeded `rng()`, so a wall looks the same on every
  visit. A tower's halls are not all dressed alike: `dressFor` picks one of
  its halls (`hall` and `more`), mirrored or not, by a hash of the room's
  name, and a room may have pieces of its own (`named`: nets in the Net
  Loft); corridors are mirrored by name, the boss's hall never changes. A new tower needs a `SceneryTheme`, a `TowerSet` and its painters
  (a test checks every `var(--sc-…)` and every piece is painted, and that no
  two towers share most of their pieces). These are static
  backgrounds: nothing in them may animate.
- Looks: how an enemy stands in the room (flying height, plate and stun-star
  positions, where its feet are, whose attack effect it borrows, and for a boss others may join how far its art
  reaches to the sides, `shoulders`, which their plates make way for, `packPlate` in `floats.ts`) and what each move does to the
  room (whether Siphon Verse draws through it, whether it gets the climber out
  of a blow's way) are
  records in `src/render/looks.ts`, read by the canvas, `RoomView`,
  `climbView` and the stylesheet. Add a field there; never branch on an enemy
  or move name. How a class presents itself (skill and attack words, play
  style, gear in words, the class screen's showcase) is in `CLASSES`.
- Rigs: a rig has the same layers the CSS enemies had (root flinch,
  entrance/death, attack/wind-up, idle, then each part's idle, flinch and
  move; see `figure.ts`). Motion is `clip()`s in `src/render/anim.ts`, which
  read like CSS keyframes: same percentages, per-key easing, `steps`,
  `hold` for `forwards`, `loop` / `alternate`, `delay`, `scaled` for
  durations divided by `--gs`. Translations are fractions of the figure's
  box, angles degrees, applied as translate, rotate, skewX, scale. Filters are
  brightness, grayscale and a glow in the part's colour; a key that sets one
  clears the others, as a CSS filter list does. `attackB` / `windupB` are the
  second attack form, `NONE` is `animation: none`, `still()` a pose held while
  it applies, `scaleFirst` the CSS order `scale() rotate()`. A glow is a CSS
  drop-shadow: sprite glows are baked once per sprite, colour and blur step
  (`glowBitmap`), never blurred live; where a canvas blur is unavoidable its
  `shadowBlur` is twice the CSS radius. The art is unchanged: `bitmaps.ts`
  paints a sprite's text art into an image once and reuses it, also for
  tinted versions (frost, gray, venom) and with an `ink` for sprites drawn in
  `currentColor`. The room draws only a part's art (`trimmed`: the box
  round its art, not its whole grid, which it fills a third of) and an
  outline (elite, tainted, frozen, Iron Will) as one baked image a part
  (`edgeBitmap`, `drawEdge`), never a pass of the figure per offset. The cache keeps the most recently used
  images and empties the ones it drops (iOS counts all canvases against one
  memory budget). A browser that loses its graphics (a driver reset, its graphics process
  started again) hands every kept canvas back blank: whatever keeps painted canvases says how to forget them with
  `whenGraphicsLost` (`src/render/kept.ts`), or its figures stay invisible until the page is loaded again.
- Effects (`src/render/fx.ts`) are small trees of boxes written the way the
  CSS effects were: each node is a box in its parent's coordinates, turns
  about its own origin, may have a clip and paints one thing (a sprite, a
  fill or gradient, a ring, box-shadow squares, or text). `both` is
  `animation-fill-mode: both`. The climber's effects must not bury the
  monster they land on: anything drawn over an enemy goes in `onFoe` (in
  `effects.ts`, a little see-through, `ON_FOE`) and stays about the enemy's
  size or smaller, with small glows. Floating numbers and words are laid
  out in `src/ui/floats.ts`: an enemy's rise in a band above its name plate
  (beside it, at its chest, when a boss or tall elite leaves no room above),
  at most `FOE_FLOATS` (3; `FOE_FLOATS_FAST`, 2, at 4x) at once (older ones
  fade, and a fading one leaves the stack so the column is never deeper), each
  on a soft dark backing so it reads over flames, and the climber's above its
  own plate; words about the climber end left of its plate; a kill's gold
  rises with a coin low on the fallen enemy, apart from the hits. Each group
  stacks, the newest at the bottom pushing the others up, so none crosses
  another; hits on one target within `MERGE_S` (`MERGE_FAST_S` at 4x) add up
  into one number at 2x and 4x (and in one frame at any speed); a word still
  floating starts over rather than showing twice, the words of one blow
  share a line (two at most), and a word the enemy's plate shows
  (`PLATE_WORDS` in `climbView.ts`: Wounded, Cowed...) is never floated too.
  Every float fades when the climber leaves the room or falls, when the
  victory banner shows, and when the room changes, and one over the enemy that comes with no enemy there or as
  the climber leaves fades at once. So neither hides a figure or a health
  bar. Storm Canto's bolt passes behind the enemy's plate and its number
  column (`plateBand` in `floats.ts`, `gap` in `MoveFxParams`), sized from
  the real column (crits, their rise, and where a float fades; a test checks
  no float stands above it). Text is
  stamped from cached glyph images with an ink line all round, as setting a
  canvas font and drawing text are slow. Trees drawn every frame
  (auras, status) are built once and reused; building clips costs.
- `?crowd=40` adds 40 enemies of every kind to the room for measuring how
  drawing scales; run the bench with it before and after a drawing change.
- Layout: sizes in CSS are design pixels. `src/ui/stage.ts` works out the scale
  and layout for the window (stage and panel size, room and tower zoom); do
  not assume the stage is 900 wide. Check a change at a laptop size and at
  1920x1080. A phone or tablet held upright (`isPortrait`: narrower than
  `PORTRAIT_MAX_W` and taller than wide) gets the portrait layout
  (`layout.portrait`, `.portrait` on the viewport): one column `PORTRAIT_W`
  (440) design pixels wide scaled to the phone's width (a tablet's column
  is wider, its scale capped at `PORTRAIT_MAX_SCALE`, and so is a wide
  phone's: an upright window is given `PORTRAIT_FULL_H` design pixels of
  height before its design pixels grow past a CSS pixel, since scaled by
  width alone a 669x951 folding phone was 634 tall and its menus took half
  the screen), the stage `PORTRAIT_STAGE_H` tall with the room at
  `PORTRAIT_ROOM_ZOOM` (half size; both grow with a wider column, up to
  `PORTRAIT_ROOM_ZOOM_MAX`) and the panel scrolling under it. A new game
  there opens on the room, with the start button and how the game goes
  (`pickClass`), and the map key is closed until asked for and lies along
  the ground, in place of the tower's rule tag while open: nothing may
  stand over the tower (the owner: "too cluttered"). Menus there
  stay short (the owner's call): the Upgrades window's header, page icons
  and forecast are three rows, about a quarter of a phone's height, and a
  page's tabs share one row; measure before adding a row to them. Its styles are all under `.portrait` in
  the stylesheet's last section, so the wide layouts never see them; a new
  screen or window needs its portrait rules there (one column, buttons a
  thumb presses at least 54 design pixels, 44 CSS pixels on a 360 wide
  phone, text at least 12 design pixels). Code that places things by the
  layout's size (tips, meditation's answer and scene) asks
  `ui.layout.portrait`. A phone on its side (`isSideways`: under
  `SIDE_MAX_H` tall) is the portrait layout too with `layout.side`
  (`.portrait.side`, the last section of the stylesheet): `SIDE_H` design
  pixels tall, the stage at the column's width beside the panel, which
  scrolls, and the Upgrades window's pages down the left; a portrait rule
  that does not suit it is undone there. The window's size is the root's
  `clientWidth`/`clientHeight` (a zoom does not shrink them), read again a
  few times after any change (`SETTLE_MS` in `App.tsx`: a turned phone
  reports its old size first), and the page is pinned so it never slides
  under the game. Check a change on a phone held upright too
  (Playwright's `devices['iPhone 13']`, and 360x780), on its side
  (`devices['iPhone 13 landscape']`) and on a tablet upright
  (`devices['iPad (gen 7)']`).
- The room scene is 840x440. The climber and its effects, and the enemies'
  attack effects, are authored 1.5x larger (144px climber, floor at 150 from
  the bottom of a 900x744 space) and drawn scaled by 2/3 (the canvas does
  what `.authored` does in the DOM). Enemies are drawn at the scene's own
  scale, so their motion is written in fractions of the sprite.
- Towers are data (`TOWERS` in `src/game/data/towers.ts`): floors, rooms in walking
  order, optional `scenery` blocks, a `baseDepth`, enemy `pools`, a `boss` and
  a `theme`. Difficulty is counted in depth across towers (`floorDepth`,
  `depthSteps`), not in floor numbers. Past `LATE_KNEE` (the second tower's
  top) enemies grow more gently per depth (`LATE_SOFTEN`) and so do the XP
  and gold they give (`rewardSteps`, `REWARD_SOFTEN`): gear bands can only
  step about 1.85x (`TIER_SCALE`), so without this levels
  had to carry the late towers alone and ran past 300. The Fangs and the
  Beacon start two or three depths under the top of the tower before (its
  `baseDepth`); the Ziggurat and the Needle start where the one before
  ended. Each tower then has its own tuning (`TOWER_TUNE` in
  `data/towers.ts`, dials `tower.<id>.<field>`): multipliers on its enemies'
  health, power, XP and gold, `elite` on its elites' blows, `rise`, growth
  steps added per floor (over zero for a tower that starts gently and ends
  hard, under zero for a flat one), and `open`, steps taken off its first
  floor, half as many off its second and a quarter off its third. The Beacon is flat with a way in:
  starting far under the climber, it was eight floors walked in twenty
  minutes and then one floor for 43% of the Knight's climb. The Spire is
  flat too, with its top about where it was and its first two floors eased:
  its last four floors were three quarters of the climb. A monster
  from an earlier tower keeps its own damage rate (power over interval),
  so check it against the pool it joins: the Beacon's own monsters hit at
  half the rate of a Spire Serpent or a Lantern Wraith, which ended most
  of the Knight's climbs there, low in the tower, and are gone from it.
  The Fangs' and the Needle's wraiths stay: their own monsters hit about
  as hard, and the wraith ends no more climbs than its share. When a floor
  is a wall, look at where climbs end (`scripts/deaths.cjs`) before
  turning the tower's dials.
  A tower left behind pays less: once a climber has cleared a tower with
  another after it, kills and floor rewards there pay the lowest `xp` and
  `gold` of it, the next tower and every later tower entered, times
  `BEHIND_PAY` (`towerPay` in `run.ts`, the one rule; the Towers screen's
  tip says it; the climb that clears it is paid in full).
  And a kill left behind pays `BEHIND_XP_STEP` and `BEHIND_GOLD_STEP` times
  less for every step of reward its depth lies under the climber's frontier
  (`payAt` in `run.ts`, `front` on the pay): rewards grow gently with depth
  since the retune, which alone would make an old tower pay several times
  more against the frontier than it did; with the steps it pays exactly the
  old ratio. Change them with `FLOOR_XP_GROWTH` and `FLOOR_GOLD_GROWTH`.
  Farming the tower just cleared paid two to three times the XP a minute of
  pushing the new one, so moving up was a pay cut; counted from entering
  the next tower, as it first was, a night in the tower just cleared still
  levelled a climber past the next one (playtest round 3, B1). The bot's
  boss farm after a clear is paid at that rate; it never goes further
  back. Materials and trophies are not touched.
  They set its length (about 2, 3, 5, 10 and 15 game hours:
  `docs/specs/pacing.md`) and the shape of its fights. Watch that shape:
  past the second tower enemy power outgrows a climber's health, and when a
  usual hit after armor took a third to half of it, climbers lived by stuns
  and blocks, died to two blows in a row, and every point belonged in
  health. The last three towers hit softer for that, and the Ziggurat's and
  the Needle's enemies have more health (a usual hit is about a quarter of
  the bot's health there, an eighth in the first two), so fights last long
  enough for kill speed to count and a spread beats every single stat. Past `LATE_KNEE` an elite has
  `ELITE_HP_LATE` of an ordinary enemy's health, not the full `ELITE_HP`:
  one elite was worth many floors of the gentle late growth and stood a
  climber at one floor for half a tower. The tower map and minimap draw any layout from that data; a new
  tower is one entry in `TOWER_LIST` (`TOWERS` and `TOWER_ORDER` follow) and
  needs a theme (`TowerTheme`, a block in `styles.css`, its materials and
  painters in `SCENERY`, its rooms in `ROOM_SETS` (with its sign), its roof
  and boss mark in `THEME_LOOKS` in `src/ui/themes.ts`), a silhouette in
  `SHAPES` on the Towers screen, a tune (the last three keyed by
  `TowerTheme`, so a missing one does not compile), a band of gear ranks (`TIER_SCALE`,
  `TIER_SCALE_SOFT`, `TIER_NAME`, `BAND_SIZE`, `BAND_GOLD`, its materials in
  `TOWER_MATS`, `MAT_NAME`, `MAT_YIELD` and `DROPS`) and its monsters. Pacing for
  every tower is pinned in `src/game/balance.test.ts` (all five towers, three
  seeds, both classes: about 50 seconds): each tower takes longer than the
  one before, counting both classes together.
  Retune there, with the bot, not by feel, and look at more seeds than the
  test does.
- Tower rules: every tower after the first has one (`rule` on `TowerDef`,
  described in `TOWER_RULES`, numbers next to it in `data/rules.ts`): stacking
  venom in the Fangs, the sea mends in the Beacon, the Weighing in the
  Ziggurat, echoes in the Needle (`docs/tower-mechanics.md`). Each bends how
  a climber is best built, and they live in the simulation, so forecasts and
  the Upgrades window count them with no special case (a test checks a forecast of
  each tower matches a real climb, and that taking a rule away changes it).
  The Weighing changes stats, so `heroStats(c, rule)` takes the tower's rule:
  combat uses `statsAt(g)`, the UI `heroStatsNow()`, and anything that shows
  stats for a tower must pass its rule. The UI states a rule (gate card,
  Towers screen, the tag by the map key, the weighed points on the Upgrades
  window's Character page) and
  never says what to build. The bot has its own point spread (`ORDER`) per
  tower; when a rule changes, check it against forecasts and the pacing
  test. Tower I stays raw.
- Progression across classes and towers is checked by
  `src/game/progression.ts` (rules in `RULES`, run by `npm run balance` and,
  on fewer seeds, by `progression.test.ts` and `splits.test.ts`). It reads
  classes from `CLASSES` and towers from `TOWER_ORDER`, so a new class or
  tower is covered as soon as the bot can play it: a new class needs its
  entries in `ORDER` and `BOT_SKILLS` in `bot.ts` (`botGaps` says what is
  missing). Run it after any change to stats, gear, enemies, towers or
  skills, and log what it warns about in `ISSUES.md`. Its skill-point tables
  try one more thing bought at every checkpoint (a rank in each of the five,
  each alteration not yet learned), and judge by forecast depth and XP per
  minute together: depth alone undervalues offense (faster
  kills level faster). One cell is one seed and one checkpoint, so read them
  for patterns, and settle a close call with journeys (the bot playing it),
  not one forecast.
- Skills: a class has five (`CLASS_SKILLS` in `src/game/data/skills.ts`) and all
  five fight from level 1; there are no rows, no slots and no choice between
  skills. They grow two ways, both bought with skill points and never taken
  back: a **rank** (`rankUp`; 1 to `SKILL_MAX_RANK`, one point each, kept in
  `c.skillRanks`) and an **alteration** (`learn`; a `SkillDef` with `alters`
  and a `cost`, added to `c.skills`), which changes what its skill does.
  Skill points come from training (`train`: `trainCost(c.trained, c.level)` in XP and
  gold, so experience is a choice between levels and skills). The checks are
  `trainProblem`, `skillRankProblem` and `learnProblem` in `skills.ts`.
  What every skill does comes from `skillNumbers` in `src/game/skills.ts`,
  where a number that grows with rank has a `<name>Rank` twin and is read
  with `ranked(ranks, name)`; a timed skill's cooldown shortens by
  `cooldownRank` a rank (`skillCooldown`). Ward Page's ranks lift every ward
  the climber has by the same share of health (`wardGrowth`; `wardTop` in
  `run.ts` is the biggest ward a climber can have, which the room's ward
  bar is drawn against). Combat, `skillText` and `rankGain`
  (the words the UI shows) and the bot all read them there. An alteration
  that changes its skill's move (`move` on the `SkillDef`: Rend, War Cry,
  Glacial Tomb) reports the move under its own `ActKind`, so it has its own
  pose, effect and sound. A new skill is a `SkillDef`, a place in
  `CLASS_SKILLS` or an `alters`, its numbers, a case in `skillText`, a
  12-grid icon in `sprites.ts`, for a timed skill its move and its echo in
  `SKILL_MOVES` (`moves.ts`), and, if it fires as a move, a pose, effect
  and sound recipe (`ActKind` and `Sfx` follow from its `kind`), and a loop
  of the move for the Skills page (`src/ui/upgrades/loops/<id>.webp`; a test
  checks every skill has one). Skills are not part of a `Build` (a build is
  the stat points), and buying one cannot be undone, so the Skills page
  says in words what a rank or alteration does now and next, and an
  alteration's Learn takes two presses (the first arms it, names it on the
  button and says what it will do; picking another skill disarms it; no dialog: playtest round 2, players asked twice). Meditation may
  imagine any upgrade, skill ranks and alterations included, to weigh them
  against each other (the owner lifted the old rule against forecasting
  skills, 2026-12-07); imagining is not buying. The bot's order of buying is `BOT_SKILLS` in `bot.ts`, and it splits
  its XP between levels and training by price (`spendXp`). After changing
  skill numbers or costs, read the skill-point tables in `npm run balance`,
  then rerun the pacing test.
- The panel shows; the Upgrades window changes. The main screen's panel is
  the climber (with the experience banked and when a level is ready), the
  build bar (the forecast) and the progress chart. Every change to the
  climber is made in the Upgrades window (`src/ui/Upgrades.tsx`,
  `src/ui/UpgradesGear.tsx`, `ui.upgrades` in the store): a full-stage
  window with Character, Skills and Gear behind the dock's Climber tab and
  the alchemist, the merchant, the Pentagram, the Timewarp, the Hunt and the plan behind its
  Camp tab (in that order: the owner's, 2026-12-19 and 2026-12-20), following the owner's design canvas (no empty pages for systems not
  built yet). Levels, points, training, ranks, alterations, gear ranks and
  tiers are all bought or placed on the spot, and the forecast at the foot
  of its menu moves with them. A new upgrade system is a page there, in one
  of the two tabs (`DOCK_PAGES`). Do not add build controls to the panel.
  Change class and resetting progress are in Settings.
- The dock and the Codex (`docs/specs/dock.md`, the owner's pick of five
  designs, 2026-12-15; `docs/specs/menu.md` for the Codex): five labelled
  tabs are always in view, Climb, Climber, Camp, Towers and Codex
  (`src/ui/Dock.tsx`, `src/store/dock.ts`), a rail left of the wide layout
  and of a phone on its side, a bar under a phone held upright. Never more
  than five, never hidden behind a button, and no list of chores as a way
  to get around (the owner: navigation is for things to look at, not "a
  click every button simulator"): a tab only carries a mark when something
  waits behind it (`dockMarks`). The dock stands outside the game's area
  (`dockW`, `dockH` on the layout, `computeLayout(w, h, true)`), so
  `layout.width` and `height` still mean the game and no screen makes room
  for it; it is drawn outside `.viewport`, so nothing in it may animate and
  a tip cannot stand on it. `dockTab` is the one rule for which tab the
  player is on and `dockTo` the one way to another; a new page is a row in
  its window and an entry in `DOCK_PAGES` (or the Codex's `CODEX_TABS`), a
  new screen belongs behind one of the five. Windows have no Close: the
  Climb tab and Escape lead back. A link from one page to another goes
  through `follow`, which keeps the way back (`ui.cameFrom`, shown as
  `BackChip` in the header of the page it led to; `goBack`): the room's
  enemy leads to its Bestiary entry and the climber to Character
  (`toMonster`, `toClimber`). The Codex (`src/ui/Codex.tsx`, `ui.codex`) is the
  game's reference: Bestiary, Handbook, Materials, and Tower lore, which
  stands behind the Towers tab (`openLore`). It makes up
  nothing: every figure comes from the game's tables and formulas through
  `src/codex.ts`, so a new monster, stat or material shows there with no
  upkeep; a new kind of content (skills, stones, pacts) is a new tab. It
  shows what the climber has met, an unmet monster as "? ? ?" with its
  floor and drops.
- Climb history: `save.climbs` holds the last `CLIMBS_KEPT` climbs of each
  class in each tower (`ClimbRecord`), written by `backAtGate` in `store/actions.ts`
  through `recordClimb`; the simulation never reads it. It is left out of
  forecast jobs and of `saveShown()` (which stands it in by the newest
  climb's number), since both copy the save often. Depth is in rooms, as
  forecasts count it (`runDepth`), so the chart can set the forecast beside
  past climbs. A climb underway is written beside the save as it is stored
  (`underwayOf`, `save.underway`, never on the save in play), and when the
  game opens again it ends where it stood and is recorded like any other
  (`resumeClimb`, `settleUnderway` in `store/actions.ts`), so closing the
  game loses no climb; travelling or changing class mid-climb ends it the
  same way (`endClimb`), after asking.
- Words on screen (the owner's rule, `docs/ui-audit.md`, second pass): as
  little standing text as will do. A sentence read once (what a setting or a
  rule does, how a page works) goes in a tip on the thing it explains, and a
  sentence that repeats what a picture shows goes. Before adding a caption,
  ask whether an icon, a bar or a tip says it. The Hunt's perks and the final
  boss's phases share their icons (`src/ui/huntArt.ts`), and the boss's
  health is drawn the same way wherever it shows (`.boss-bar`: the fight's
  plate, the result card, the Towers screen's card).
- The Hunt is folded away once its tree is whole (the owner's call,
  2026-12-13: a finished tree was dead UI). `huntShown(c)` in `perks.ts` is
  the one rule for whether it has a page, a menu row and a place at the
  gate (from the first trophy until `huntDone`); `huntProblem` then refuses
  every hunt, so a switch left on hunts no more. The perks go on counting
  (`perkVs`), and the Character page's figure says so in one line with a
  tip (`huntText`). Anything new that points at the Hunt asks `huntShown`,
  never `huntOpen` (which still says the climber has met it: the rift's
  gold and the trophies' cravings).
- The Blood Moon begins when the final boss falls, and `bloodMoon(g)`
  (`run.ts`, passed on by `sim.ts`, asking `moonRisen(c)` in
  `character.ts`) is the one place that says so: whatever the Blood Moon
  brings opens on it, never on the summit's record read directly. Nothing
  is reset by it (the owner's call). The page's root has `.blood-moon` from
  then on (a red moon and a red sky on the maps). It opens set two
  (`docs/specs/blood-moon.md`): five blood towers, VI to X (`SET_TWO` in
  `data/towers.ts`, made from the pale towers by `bloodTower`, with
  `moon.pale` naming the pale one), so `TOWER_ORDER` is both sets and
  `SET_ONE_ORDER` / `SET_TWO_ORDER` each set. The sets are a table
  (`TOWER_SETS` in `data/towers.ts`; `setOf` says a tower's): a new set is
  one entry there with its towers, and the Towers screen's switch and the
  gear ladder's stretch after a set's last band follow it; code that means the first
  five (the balance report, the Hunt, the final boss) says
  `SET_ONE_ORDER`, and "the last tower of the first set" is
  `SUMMIT.requires`. The Blood Spire requires the summit. A blood tower
  wears its pale tower's theme with `.moonlit` (its scenery painted
  stained red by `installTower` the first time the climber stands in it, and
  a static shaft of moonlight with its pool on the floor, `.moonlight`,
  where the climber wears a red rim, `moonlit` on its look; a blood tower
  with an entry in `MOON_SETS` (`scenery/sets.ts`: all five; a bridge is out under the red sky and stays stained)
  is rebuilt, not tinted, as the owner's design page has it: its rooms keep
  the pale tower's stone, floor and lights, unstained
  (`.room-view.theme-<theme>.moonlit`, `.rebuilt`), and have pieces of their
  own painted by `scenery/towers/blood<tower>.ts` (`moonPics`), a still
  shaft of moonlight from the room's own window (`MoonShaft`, `shaftFloor`)
  and, on the room's canvas behind the figures, what moves: dust in the
  shaft, drips, swinging cages, the rune's lights, swaying cocoons, an egg sac's glow, a tentacle through a porthole, a block hanging in the air, a ring of shards (`moonRoomFx` in
  `render/moonRoom.ts`, few nodes on purpose: each costs every frame; a test
  checks every rebuilt room's pieces, light and motion; on the Towers
  screen each blood tower's silhouette has what the moon did to it laid
  over as one still picture, `scenery/moonTowers.ts`, `BloodArt`), its
  pale tower's tune a step lower and slower (`moon-<theme>`, `moonTune`),
  and every monster in it is moon-touched (`Enemy.moon`: named by `MOON_NAMES`, drawn in
  its own colours with only its glows burned red (`moonBurn`), a crest of
  spines (`moonArt` in `lantern.ts`), a red rim on its light-facing side and
  a dark red outline, and the Hunt's perks count against it, `perkVs`; no
  trophies, and no hunts there). Its monsters drop the twins of what they
  drop in the pale tower (`TWINS`, `dropsOf`), which pay its band. The
  gear ladder is bands I to V, the Ascended stretch, then bands VI to X and
  a last stretch (`bandStart`, `bandTop`, `bandEnd`, `pastBand` in
  `gear.ts`, worked out once per tuning); a rank keeps its number and size
  in old saves. Under the moon a line in the Ascended stretch steps
  straight into band VI (`rankAfter`): finishing the stretch took hundreds
  of the Needle's materials a rank. The level cap is `MOON_LEVEL_CAP`
  under the moon (`levelCap(c)`; `LEVEL_CAP` before it). The Towers screen
  shows one set at a time with a switch (`ui.towersSet`). In a blood
  tower a hall's monster may come in a pack (`data/moon.ts`, `Run.pack`:
  the rest stand behind the one in front, strike on their own timers and
  step up when it falls; `sweep` is how a move reaches them), and every
  monster makes its moon move (`MOON_MOVES`, keyed by `EnemyType`, so a new
  monster needs one; `moveOf`). A move's effect is `moonMoveFx` and the marks it
  leaves on the climber `heroMoonFx` (`src/render/moonFx.ts`), drawn from
  `run.moonSeq` and `run.moonBy`; the monster strikes a pose of its whole
  figure for it (`moonPose` in `src/render/moonPose.ts`, by its type) and
  the move has its sound (`MOON_SFX` in `soundEvents.ts`, by its type too,
  so a new monster needs both). Only a blood tower draws luck for a pack
  or a move, so set one plays exactly as without them: keep it so.
  `node scripts/blood.cjs` paces set two with the bot (`--save` the game at
  the win, `--from` it). The Blood Needle's boss is the act's last fight, in
  three phases at marks of its health (`MOON_MOVES.eclipse`, blood-moon.md
  B21: the moon called down, the shards it withdraws behind, Totality), and
  the fall of the Blood Moon's final boss (below) plays the act's ending once for each
  climber when the player is there to see it (`endingDue`, `playEnding` in
  `store/actions.ts`, `ending` in `c.firsts`; again from the Towers
  screen): a clear made away stays credited away (the away rule), and the
  ending waits for the player instead. The win also gives the climber the Pentagram,
  empty (`newPenta`; the owner's call: it is built up from the blood towers' drops;
  `fullPenta`, a stone in every place, is for tests)
  (`c.penta`, B16): numbers in `data/pentagram.ts` (family `moon`), every
  rule in `pentagram.ts`, which is the one owner of them (settling the
  shards, `stonePowers`, drops live and away, dust, `repairPenta`,
  `givePenta` at the win and for saves past it). Small stones are in
  `heroStats` (the board's `rev` is an input); large stones act in
  `combat.ts`. The board has its own luck (`randOf(p)`), so drops do not
  move a climb's dice. A stone's tier is rolled round its tower's own
  (`rollStoneTier` from `stoneTierOdds`, dials `STONE_TIER_UP` and
  `STONE_TIER_DOWN`; the owner's call: every tower drops every tier, a
  quick tower with long odds of a high one, a slow tower with good odds):
  anything that gives a stone (a kill, a chest, time away) rolls its tier
  there, and `stoneTierOf` is only the tower's own tier.
  `node scripts/stones.cjs --from win.json` measures the farm (stones an
  hour by tower, hours to a tier V board); rerun it after changing the
  drop chance, the odds or the blood towers' pacing. The vision is the
  board's own meditation (the owner's call: it costs souls to run):
  `arrange` searches the stones held for the arrangement worth the most
  (`worthOf`), the store runs it a little each drawn frame on a copy
  (`arranging`, `stepVision` in `store/upgrades.ts`) and pays the soul when
  it lands (`keepVision`, `visionCost`), and the page's panel shows it on the
  board to lay or let go (`takeVision`); it only ever sets stones, and a crossing
  keeps its kind. The bot uses `botPenta`, never the UI. The page is "the board is the page"
  (the owner's pick of a UI expert's design, 2026-12-16; the owner: the Pentagram is a "click to upgrade" feature,
  nobody wants to weigh shards): no tabs. The board with what it gives, one panel for whatever is picked, and the
  pouch. What is tapped is the thing itself: a place, a dark line (a mark at its middle, whose panel lists every way
  to light it, `lineFixes`: a new way to light a line is a row there), the eye in the middle (the pacts), a stone of
  the pouch. Every change is shown on the board before it is made (`previewOf`: the board drawn from a copy, lines
  gained and lost and the places that change marked over it, the figures it moves in the readout and in the panel's
  lines, `moves`): a new action that changes the board gets a preview there. A stone has one mark, "better" (`betterOf`:
  the best stone for an empty place, `emptyFills`; a sure step up, `stepUps`; or a Set that lights more lines,
  `lightsAt`, a search a stone, so the store weighs a few a frame, `pentaLights`, `stepMarks`), and one button, Set:
  the game picks the way in (`putWay`, `put`: a Set, or a graft over its own kind where the board is worth more with
  the old shards kept), and "Set all" does every better stone at once (`putBetter`). Hovering a stone says what it
  does and what it is to the board (a tip); its panel says only what setting it would change. Never bring a choice of
  shards, a graft button or transmuting back to the page; recutting and carving live in a dark line's panel. Stones
  that are no better anywhere and light no line are the pouch's spare group, ground at one press with one undo
  (`grindStones`, `undoGrind`), and its switch (`p.auto`, `setAuto`) grinds such stones as they drop, in `findStone`,
  on the same luck (never one that would light a line). With nothing picked the panel lists what there is to do
  (`IdleCard`), only "Set all" loud. A stone found in a climb is said in a toast (`watchStones`). On a phone the
  board stays put at the top with the readout beside it, sized from the page's height (`--pgb`), the pouch scrolls
  under it and the panel is a sheet at the foot that never covers the board (`.pg-cardwrap`), so a new panel goes
  inside it. The page
  (`src/ui/UpgradesPentagram.tsx`) follows the owner's design page: the
  board is pixel art on one small canvas (`src/render/pentagram.ts`, 240
  art pixels square, 20 frames a second and only while the page is open),
  with a button over each place; a new stone kind needs its rune and
  colour there (`STONE_GLYPH`, `STONE_INK`). A demon
  (`DEMONS` in `data/pacts.ts`) answers when all twenty lines are lit and
  every stone is at its tier (`calling`, `answer`, run on every change to
  the board), offering three pacts with rolled figures (`Pact.q`); one is
  bound (`bind`, `reroll` with soul power, `gainSoul`), and
  `pactPowers(c)` is what it does, nothing unless every line is lit: read
  it there, never the bound pact directly. The vision of the pacts (`src/pactVision.ts`, the owner's
  ask, 2026-12-19) plays the climber's climbs where it stands with each pact and each roll on offer bound in turn
  and with none, on the same dice (`pactChoices`, `imaginePact`, `gainOver`), and keeps which took it deepest
  (`keepPactVision`, the board vision's price, paid when it lands; `pactVisionOf` drops rows whose figures are
  gone); the Pacts panel names the pick and a figure on every row, and never binds without a press. The pacts take the whole page as an altar (the owner's pick, 2026-12-21): one demon's
  portrait large, the five in a row, its three pacts beside them, and while the vision weighs and after it, until a
  demon is picked, the altar plays the moon's eye sweeping the demons and holding on the pick (`render/pactVision.ts`,
  one small canvas while the page is open). The portraits are painted by `scripts/pact-art/demons.py` into
  `src/ui/pacts/`: a new demon needs one there and in `DEMON_FACES` / `DEMON_FIGURES` (a test checks).
- The Blood Moon's final boss (`docs/specs/blood-final.md`): the Unsealed
  Reborn, on a summit of its own over the Blood Needle (`BLOOD_SUMMIT`,
  `BLOOD_FINAL_BOSS`, `BLOOD_FINAL_DEPTH` in `data/`; dials `final.blood.*`).
  The summits are a list (`SUMMITS`; `isSummit`, `finalOf(towerId)` for a
  summit's boss and depth, `summitNow(g)` for the one a climber faces): code
  that means "an attempt on a final boss" asks those, and code that means
  the first one (the Hunt showing itself, the Blood Moon rising) says
  `SUMMIT` and `finalOpen`. It is the first boss's fight (`e.final`, the
  five phases, the keystones the climber already holds), moon-touched, far
  stronger. It wears its own figure (`BLOOD_FINAL_WEARS`, `reborn` in the
  summit's two files), drawn bigger than a boss: a figure's own box is
  `size` on its look (`FINAL_LOOKS` in `looks.ts`), which `enemySizeOf` asks
  first. Nothing locks it (the owner's call, 2026-12-13: not a lock like
  the Hunt's keystones): it is sized so that a burning Pentagram and a pact
  bound for the fight are the power that wins it. Never add a guard or a
  phase that asks for a pact. `node scripts/bloodfinal.cjs` measures it
  with the bot (`autofinal` in `bot.ts`): what an attempt takes at the
  Blood Needle's clear and the hours to its fall, with the whole Pentagram,
  with no pact, with no stone over tier III and with an empty board. Rerun
  it after changing `final.blood.*`, the stones, the pacts or set two's
  pacing. Meditation's boss goal is the first boss's only.
- The end screen (`src/ui/EndScreen.tsx`, figures in `src/endStats.ts`; the owner's ask, 2026-12-16: stats, time,
  power, "fun stuff to look at", easy to move behind whatever the latest content is) closes the game as it stands:
  it shows when the boss of `LAST_SUMMIT` (the last entry of `SUMMITS`) falls, after that act's ending scene
  (`MoonWane` today), and again from the Towers screen's card. `endingDue` and the card ask `LAST_SUMMIT`, never a
  summit by name, so a new set's summit takes the screen with it: its ending scene only has to show `EndScreen` when
  it is done. The road is the time between each stage's first clear (`roadOf`, in `roadOrder`: each set's towers,
  then its summit), from `c.deeds.at`, written by `noteReached`; the counters are the climber's deeds (`deedsOf` in
  `character.ts`: climbs, falls, kills, bosses, gold, chests, the hardest hit, what felled it), counted in
  `finishRun`, `strike`, `openChest` and, at the sample's rates with no luck drawn, `payAbsence`. Nothing in a fight
  reads them. They count from when they were first kept (`since`), and the screen says so: a clear from before is
  part of one leg, "Before the record". A new counter is a field on `Deeds`, its repair in `repairDeeds` and a row
  in `counters`.
- The farming plan (`docs/specs/plan.md`, the owner's ask, 2026-12-20; layout "the route"): Camp's Plan page
  (`src/ui/UpgradesPlan.tsx`) holds the climber's steps (`c.plan`): farm this many of a material, gold or
  experience in an open tower. Every rule is in `src/game/plan.ts`, numbers in `data/plan.ts` (family 'plan'), the
  repair in `repairPlan` (`save.ts`). The first step counts what is gained of its thing from when it came to the top
  (`countPlan`, around `step` and each leg of time away), never what is spent. The gate asks `planTower` before
  `onwardTower`: while followed, the climbs go to the first step's tower. It plays only with `g.away` set and in
  `payAbsence` (`payPlanned` splits the stretch where a trial run finishes the step), so forecasts, meditation, the
  bot and `npm run pacing` never follow it: keep it so (the pacing measures the mostly idle player). More slots cost
  experience (`slotPrice`: through `xpToNext`, so `xpWorth` is in it). What a tower gives is `towerGives` in
  `gear.ts`: a new drop shows in the picker with no upkeep.
- The alchemist (`docs/specs/alchemy.md`, the owner's answer to the late
  piles of experience and gold): every rule in `src/game/alchemy.ts`, numbers
  in `data/alchemy.ts` (family 'alchemy'), the page `src/ui/UpgradesAlchemy.tsx`.
  The page is "the lane" (the owner's pick, 2026-12-16, after a UI expert's
  review: lay it out along a bottle's path, not by kind of thing). Two tabs.
  Potions: a line a potion read left to right (what a brew takes, Brew, the
  still, the shelf, in use, Auto-drink) under the stations as headings
  (knowledge with its price on the Make button, the still, the shelf, in
  use); what a brew takes is always on show, and what is short is red with
  what is held and the tower it comes from; a pressed potion opens mastery,
  Brew ×5, Drink one and its addition; the still's head opens its queue and
  upgrades; a recipe not found keeps its place, dashed, and leads to
  Research. Research is a tab of its own (the owner: "so that we can see
  which things we researched and which we have not"): recipes and additions
  found and unknown, the materials tower by tower (each tower's name over
  all its researchable drops, the owner's layout), each in a box of its
  rarity's colour with a tick once researched and a dot while never, and a
  journal of what each research found (`studied`, `journal` on the alchemy,
  `JOURNAL_KEPT`). A new thing a potion goes through is a column of the
  lane; a new thing to learn is a list in Research. The words on the page
  are Make (condense) and Auto-drink (keep up); the code keeps its names.
  Rarity is a table (`Rarity`, `KIND_RARITY`, `rarityOf` in `data/gear.ts`:
  commons common, a chest's find uncommon, a tower's rare rare, a boss's
  drop epic, nothing legendary yet), its colours grey, silver, gold, purple
  and red (`--r-<rarity>`, `.rar-<rarity>` in the stylesheet; the owner's
  call): a new kind of drop is an entry in `KIND_RARITY`, and anything that
  shows a drop's rarity asks `rarityOf`. How long a find takes is never
  shown on the alchemist's page (the owner's call).
  Additions (the owner's call, 2026-12-16: chest finds keep a use after the
  alchemist's upgrades): what a first-set tower's chests alone hold can be
  researched (`ADDITIONS` in `data/alchemy.ts`, keyed by the material), and
  is then set on a recipe (`setAddition`, one a recipe): every next brew
  takes `ADD_COST` of it more and its bottle carries a second, small effect
  while it works (`infused`, `plusActive`, `uncork`; Sealing Wax makes the
  bottle last longer instead). The same addition in two potions counts once
  (`potionPowers`), so nine potions cannot stack one effect. A new addition
  is a row in `ADDITIONS` and its dial; size it well under a potion and
  measure it (`ISSUES.md` has the figures).
  Moon forms (the owner's pick, 2026-12-20; alchemy.md A26): every recipe
  has a moon form (`moonOf`, `paleOf`, `pale` on the recipe), `MOON_POTENCY`
  as strong, brewed from the blood twins of its reagents and found by
  researching them with the pale recipe known, or steeped from a pale bottle
  (`steep`: the bottle and `STEEP_SHARE` of the twins, no knowledge). The two
  forms share a mastery and never stack: the pale one waits while the moon
  form works (`potionWaits`). The page shows a moon form only once the moon
  has risen. The bot brews none (set two's pacing counts none): keep it so, or
  measure set two again.
  Each blood tower has its own rare, epic and legendary find too (A27): a
  rare is an addition `ADD_BLOOD_RARE` its pale twin's, an epic teaches a
  blood-only recipe (`BLOOD_IDS`, no moon form), a legendary a gift for the
  moon's alchemy (`moonbrew`, `shelf`, `steep`, `mastery`, `condense`; ask
  `shelfMax`, `condenseSeconds(c)`, `steepCost(id, c)`, never the constants).
  The alchemist's finds (the owner's go, 2026-12-16; alchemy.md A23 to A25):
  each first-set tower has a rare, an epic and a legendary find made for the
  alchemist alone (`FINDS` in `data/gear.ts`; no gear takes them, the rift
  does not crave them, the Gear page's bag leaves them out). They come with
  the time climbed in their tower (`tickFinds`, the one owner: a wait drawn
  round `FIND_*_HOURS` on the alchemy's own luck, never past twice it,
  counted at what the time earns, so away through `payAbsence`), and only in
  the game itself (`g.away` set): never in a forecast, for the bot or in a
  sample, so no climb's dice and no pin move. A rare is a stronger addition
  at one a brew, an epic teaches the recipe it is the `key` of, a legendary
  gives something for good (`BOONS`; ask `hasBoon`, `bottleSeconds`,
  `stills`, `brewSeconds`, `potionShare`, `knowPrice`, never the constants).
  A find is "?" on the page until held once (`findSeen`). A new find is a
  row in `FINDS`, its name and art, and what it teaches.
  It opens with the first clear (`alchemyOpen`). Knowledge is condensed from
  experience and gold priced from an ordinary kill at the climber's frontier
  (`frontierKill`, `knowPrice`), so it follows what the climber earns and an
  old tower never makes it cheaper (paid when set, made one at a time,
  `CONDENSE_SECONDS` each, `tickCondense`); potions are brewed from a knowledge and a
  first-set tower's common (`POTIONS`, one recipe a tower: the owner wants the
  first set's materials, gathered again under the moon), kept on a shelf,
  and drunk for `POTION_SECONDS` of climbing (never at the gate). A brew is
  paid when set and waits at the still, which brews one at a time
  (`BREW_SECONDS` over `BREW_SPEED`, `BREW_STILLS` at once, at most `BREW_QUEUE`; `tickBrews` in
  every step, at the gate too, and for the whole of a time away; the owner
  wants brewing slow, with faster brewing from upgrades later). A recipe
  kept up drinks the next when one runs out, live and away (`tickPotions`,
  which `step` and `payAbsence` both call; the absence pays the share of the
  stretch the potions cover with them and the rest without), and drinks again
  once a bottle stands on a shelf that had run dry (`keepUp`: in the game itself
  and for time away only, never in a forecast or for the bot). Brews master a
  recipe (`masteryOf`). A recipe is brewed only once research has put it in
  the climber's book (each material's research fills a gauge of three tiers a pass at a time, A28: its first
  tier full teaches, the later ones make what it teaches `RESEARCH_TIER_POTENCY` stronger; `researchTier`,
  `researchBonus`, `additionSize`: ask these, never the passes) (`known`, `research`, `discoveries`; a save from before
  the book keeps what it could brew then, `repairAlchemy`). What the potions give is `potionPowers`, read in
  `heroStats` (and the drinks for drops, gold and experience in
  `dropMaterials`, the kill and floor gold and `gainXp`) (the alchemy's `rev` is an input: bump it on any change to
  what works). The bot brews only from what nothing else of its wants
  (`brewSpare` in `bot.ts`), so set one's pacing does not count potions.
  Levels past `LEVEL_CAP` cost `MOON_XP_STEP` times the curve (`xpToNext`), the
  step between the sets, so a pile carried to a set's door never buys the set.
  Crit past `MAX_CRIT` and haste past `HASTE_CAP` are never wasted: they turn
  into crit damage (`critOver` on the stats, added to the Hunt's Killing Blow
  too) and skill damage (`pastCap` names a line past its cap, for words only).
  A pact's reroll is an offer (`Pact.offer`) the player keeps or drops.
  `scripts/calendar.cjs` reports the biggest return (the most of a set one
  absence and the session after it moved a climber): keep it small.
- The merchant (`docs/specs/merchant.md`; the owner's design, 2026-12-19): a
  page of its own in Camp (`src/ui/UpgradesMerchant.tsx`, "the stall": a card
  an offer, each traded once, with what the climber holds of each thing on the
  card itself: the owner's calls, 2026-12-21), every rule in `src/game/merchant.ts`, numbers in
  `data/merchant.ts` (family 'merchant'). He comes with the first clear
  (`merchantOpen`) and deals in the materials of every tower the climber has
  set foot in (`dealtTowers`), never one ahead, so he cannot hand over the
  next band. A material's usual price (`usualPrice`) is the gold its own
  band's middle rank asks a material, its rare, boss drop and chest find
  `WORTH_*` commons, times `WORTH_BEHIND` for each tower behind the newest
  the climber has entered. A visit (`newStall`, on his own luck, `randOf(m)`) brings
  `MERCHANT_OFFERS` offers of five kinds (he buys, he sells, a swap, a rare
  find, a clear-out), leaning to what the climber holds in plenty and what
  its next ranks and tiers are short of, each with a mood from `MOOD_LOW`
  to `MOOD_HIGH`. He pays `MERCHANT_PAYS` of today's price and asks
  `MERCHANT_ASKS`: the gap is the gold and item sink (the owner's ask). Each
  lot traded moves the price of what went (`SELL_STEP` down) and what came
  (`BUY_STEP` up) in `m.glut`, which drifts back over
  `MARKET_MEMORY_HOURS` (`tickMerchant`). "New offers" sends him away
  `MERCHANT_AWAY_MINUTES` of game time (`sendAway`) and he comes back with a
  new stall. His clock runs in the game itself (`step` with `g.away`
  set, and `payAbsence`) and never in a forecast or a sample. He is not
  part of the pacing (the owner's call, 2026-12-20: he is an active
  mechanic, and active play may speed a player up; the mostly idle pace is
  what `npm run pacing` holds): the bot does not trade (`botMerchant` in `bot.ts`
  is off unless `botUsesMerchant(true)`, for measuring him). The first
  set's bands after the first take `BAND_SHARE_LATER` of what a climb
  gathers instead of `BAND_SHARE`, which carries what the old silent pay
  in other towers' materials gave the idle pace. He never sells a boss's
  drop (a bought one skipped the farm for a tier). Nothing on the Gear page points at him yet (the owner:
  "we will add it properly later"). The usage record says a trade's kind and
  the gold it moved, never the materials.
- Treasure chests (`docs/specs/chests.md`): a room's chest is rolled on a
  loot table (`CHEST_TABLE` in `data/chests.ts`, family 'chest') by its one
  owner, `openChest` in `chest.ts`, in the loot phase on the room's own luck
  (after its fights, so no fight moves with it): gold, a handful of one of
  the tower's commons (as `CHEST_COMMON_KILLS` kills there drop, often none
  low in a tower; `DROP_COMMON` gave up that share, so retune the two
  together), the
  material only that tower's chests hold (`TOWER_MATS[tower].chest`, kind
  `chest`: about every other chest, never more than `CHEST_ONLY_DRY` dry),
  under the Blood Moon sometimes a stone (through `dropStone`, at
  `CHEST_STONE_KILLS` kills' chance: never fix its tier here), and rarely a
  bonus (`CHEST_BONUSES`, `giveBonus`). What it held is on `run.chest` and
  pops over the gold (`chestLoot` in `render/effects.ts`). Chest materials
  pay a piece's tier beside the boss's drop (`TIER_CHEST`, `tierChest`,
  `tierPayable`: ask these, not the boss drop alone), the alchemist's
  upgrades (`buyUpgrade`: bellows, stills) and the Seeker's Philter; the
  Moon Chisel (`carve` in `pentagram.ts`) is the blood chests' bonus. Time
  away draws bonuses from `Run.bonusChance` (`bonusesAway`); everything else
  a chest gives is in the sampled climbs already. Keep every chest size a
  ratio of a drop or price that exists. A new thing for chests to hold is a
  row in the table and a line in `chestLoot` and `chestWords`.
- The Demon Hunter (`hunter`, `docs/specs/demon-hunter.md`) is the third
  class and joins when the Blood Moon rises: `classProblem` (`actions.ts`)
  refuses him until any climber has beaten the final boss (`clearedBy` the
  summit), and the class select shows why; the bot and tests may choose him
  at any time. He starts at the first tower like any climber. His Hallowed
  Bolt sears (the Beacon) and hurts the unholy more (`unholy` in
  `combat.ts`: moon-touched or tainted). The Skills page's loops of every
  class are recorded from the game by `scripts/upgrades-art/loops.cjs`
  (serve the dev build first); his Upgrades art is made from his parts by
  `scripts/upgrades-art/make.sh hunter`.
- The secret climber (`clown`, `docs/specs/clown.md`; the owner's easter egg):
  a class whose `joins` is `'found'` is shown, named and counted nowhere until
  `save.found` holds it (`findClass` in `actions.ts` writes it, for good:
  `keepFound` in `store/saving.ts` carries it over a progress reset and a
  loaded save). So a list of classes on screen asks `classesShown(save)`, never
  `CLASS_IDS`; the dials page leaves his numbers out (`isSecret` in
  `src/dials/sheet.ts`); nothing in the usage log names him before he is found;
  and the README does not name him. The only way in is the peek
  (`store/peek.ts`, `src/ui/ClownPeek.tsx`; the owner's rule): rolled once a
  minute (`PEEK_CHANCE`, on the page's luck, never the simulation's) while the
  player is there to see the main screen, and a click on him finds him. A new
  window or full-screen view over the main screen belongs in `inView` there. A
  class found is welcomed once on the class select (`ui.welcome`,
  `meetClasses`). In a fight he lives by the blows that miss him, so what makes
  one miss is counted out: custard never turns two blows running, however fast
  the pies come (`Enemy.blind`, `wary`: without that no slow boss ever touched
  him), an echoed pie blinds nobody, a Pratfall comes every so many of the other
  blows (`run.trip`; rolled, it carried one climb in a few far past where he
  stood), and none of them turns a blow that `unstoppable` covers. A passive
  that is seen when it works is a move too (`shows` on the `SkillDef`), and a
  move that comes a moment after another waits in `LATE_MOVES` (`moves.ts`).
  His head is a part of its own (`clownHead`), so that it can spin on his neck
  when a blow lands (`hurt` on a part of the rig): it shows no gear, so no look
  and no moon tier's cast is on his face (`face` in `gearArt.ts`), and it is lit
  as one with the body (`half` on the part, `partLight`), or a seam would show.
  His Upgrades sheets are his own (`scripts/upgrades-art/make.sh clown`, which
  prints the numbers `gearArt.ts` has to hold), so the others' stay as the owner
  approved them. His balance waits for the owner
  (what is measured is in `ISSUES.md`).
- Tips: use `tipProps` / `tipHandlers` from `src/store.ts` for anything that
  explains itself on hover. They also open on a tap, so touch screens get the
  same information; do not wire `onMouseEnter` by hand. A touch opens a tip
  as the finger lifts where it landed, never under a finger that drags to
  scroll (the owner's report), and a scroll closes a tip a touch opened. A tap
  on a button does its job and opens nothing; on one greyed out (`disabled` or
  `aria-disabled`) it opens the tip, so say there why it cannot be pressed. `Tooltip` is mounted
  in `App`, over every screen. A tip opens on hover only once the pointer has
  moved in its element (browsers send "enter" when the page changes under a
  still pointer), on focus only for the keyboard, and `checkTip` closes it in
  the game loop's frame once its element is gone or left.
  The game's text cannot be selected (`.viewport`, `.dock`): a held finger
  asks for a tip, not for the browser's copy menu. Only what is typed and a
  notice's words can.
- One-time milestones on the gate card are worked out in `src/milestones.ts`
  from the climb's result and remembered on the climber (`c.firsts`), so each
  climber is shown its own firsts. On the gate
  card, everything above the buttons is in `.gate-body`, which scrolls if it
  outgrows the stage, so the buttons always stay in view. Put new rows there,
  and check the fullest case at 1420x800 so scrolling stays the exception.
- Sound works like the animations: the simulation knows nothing about it.
  `src/soundEvents.ts` compares the run with how it looked a frame ago and
  names the sounds (`Sfx`); `src/sound.ts` has a recipe for each, synthesized
  with Web Audio (no audio files). A new move or enemy needs an `Sfx`, a
  recipe and a line in `soundEvents.ts`. Nothing plays before the first click
  (browser rule), while the tab is hidden, or when sound is off in settings.
- Music is data in `src/tunes.ts`: a chord per bar, a melody on a 16-step grid
  and one-bar bass, arpeggio and drum patterns; `tuneFor` picks the tune from
  the screen and the run, `src/music.ts` plays it. Nobody can hear a tune in a
  test, so `tunes.test.ts` checks the rules instead: every melody note is in
  the scale or the bar's chord, and beats one and three land on a chord note.
  `tuneFor` picks a tower's tune by its theme, so a new tower needs a tune
  named like its theme. Effects and music share
  the context in `src/audio.ts`; route new audio through its buses.
- Content tables: a table that needs an entry for every skill, enemy, class
  or move is keyed by its id type (`SkillId`, `CooldownSkillId`, `EnemyType`,
  `BossType` in `data/`, `ClassId`, `ActKind`), so a new one missing from
  it does not compile; a switch that must name every case ends in
  `unhandled()` (`skills.ts`). The lookup tables (`SKILLS`, `ENEMIES`) stay
  `Record<string, …>` because saves hold plain strings. What the compiler
  cannot check (icons, rig clips, tower tiers, tunes, theme styles) is
  checked from the data in `src/content.test.ts` and the render tests; loop
  over `CLASS_IDS` and `classMoves`, never a hand-written list.
- Saves: `src/persist.ts` reads the save and `migrateSave` upgrades it. Raise
  `SAVE_VERSION` (and `Save['version']`) with every migration. Saves older
  than `OLDEST_SAVE` (from before the gear rework) are retired: backed up,
  and the game starts over with a notice (`isRetired`). Nothing may
  write over a save the game could not read: it is backed up first, and a
  save from a newer version is never touched. Saving and the climb run only
  while `live()` in `store/state.ts` holds (this tab plays, no notice is up), so new
  writes go through `saveNow()`. The loops ask for their next frame before
  doing the work, so an error stops the game with a notice, not a freeze.
  A new field on the save or the climber needs its repair beside the others
  (`repairCharacter`, `repairProgress`, or its system's own `repair…`):
  `save.test.ts` damages every field of a late save in turn and expects it
  to play on. Keep what is stored beside the save small and seldom written:
  Chrome writes a page's storage to disk at a limited rate, everything in
  turn, and the usage log once kept the save waiting for minutes, which a
  crash then lost (`LOG_CHARS`, `KEEP_MS` in `usage.ts`; the log makes way
  when a save finds no room, `writeSave`).
- Usage tracking (`docs/usage-tracking.md`): `src/usage.ts` records where
  the player goes in the UI, what they click and the tips they read;
  `src/store/usage.ts` works out the place from `ui` (`placeOf`) once a frame.
  It also records how the game plays, for tuning (the owner asked for it,
  2026-12-10): every climb's end with the forecast it set off under
  (`forecastData`; the one known then, never one asked for) and the build
  that made it (`buildData`), attempts on the final boss, everything bought
  (`noteBuys`, read after every `act` from how the climber changed, so a new
  thing to buy is a field there), the rift and what time away brought. Every
  event sent names the build it came from. A new part of the build, a new way
  for a climb to end or a new thing to buy belongs in those.
  A new screen, window or page is a new place there, so the paths show it
  (`usage.test.ts` checks the names). Clicks are named by a control's
  `data-track`, `aria-label` or words: give a control whose words change or
  say little (an icon) a `data-track`, and anything that explains itself a
  `tipProps` (its `data-tip` keeps a click on it from counting as a click on
  nothing). Never record anything of the save beyond those figures (no
  materials held, no climb history, no seed), typed text, names, or anything that
  identifies a player; the only ids are
  random (`visitorId`, the page load's `session`). It sends to the game's
  PostHog project (`POSTHOG` in `src/usage.ts`, EU Cloud, the one place its
  host and public key are named) from the live site only (`collectorFor`:
  never from `localhost` or development, never with `?notrack`; `?track`
  forces it), fire and forget, and never changes the page.
  `docs/ui-audit.md` lists the UI's open findings to judge against the data.
- Settings (`src/settings.ts`, the `settings` object in the store) are browser
  preferences, stored apart from the save so a progress reset keeps them. A
  new one needs a default, a line in `readSettings` and a `Choice` or `Slider`
  in `src/ui/Settings.tsx`.
- What the page remembers of a climber outside the save (its welcome card, a
  page's place, meditation's last answer) goes when another is played or
  progress starts over: `forgetClimber` in `store/actions.ts`, where a module
  above it registers its own with `whenClimberChanges`. A new thing kept in
  `ui` or a module about a climber belongs in one of the two.
- Performance: a moving climb redraws in two lanes (`store/redraw.ts`). The
  whole page redraws only when the climb's shape changes (`climbShape`: a new
  room, enemy, phase or kill), on `notify()`, when the camera
  steps and at least every `FULL_REDRAW_MS`. The shape is asked in every
  frame, so it holds nothing that has to be worked out: with the save as text
  in it (`saveShown()`) every frame wrote the whole save, a quarter of a late
  climb's script, and with the log's last line in it the page redrew twenty
  times a second at 4x for the feed alone. Every other frame only the parts
  that show the climb as it moves redraw themselves, each with `useFrame(ref)`:
  the enemy (`FoeSpot`), the climber's plate (`HeroSpot`), the feed, the action
  bar and the room's bell (all in `src/ui/room/`), the Upgrades
  window's live strip, the gate's countdown and the tower map's focus bar. A
  part that changes only now and then gives `useFrame` what it shows as one
  value (`news`, as the feed does) and is drawn when that is a new one, and one
  that only counts down (a potion's minutes, a brew's bar) gives it `onBeat`:
  drawn in every frame, the alchemist's page redid over a thousand of them a
  second. A clock is never part of `saveShown()`, which says only that it runs. A
  part skips its frame while `ref` is inside `OUT_OF_SIGHT`. So anything drawn
  with the page must follow from `climbShape`; a new readout that changes
  mid-fight is a small `useFrame` part, never a reason to redraw the page.
  Keep per-frame work small. The page draws 60 frames a second, or 30 with
  Settings' "Light" motion (`motion`; the owner found 30 too choppy for the
  default, so a cheaper frame is the way to spend less, not fewer of them): both loops that draw (the game
  loop in `store/loop.ts`, the canvas loop in `render/loop.ts`) ask
  `drawGate` (`src/frameRate.ts`) and skip the frames the screen asks for in
  between; the climb keeps its own time, so nothing is lost. Every frame the
  page sends, the browser's compositor has to draw, and it is shared with
  every other tab and window (`docs/graphics-performance.md`), so nothing may
  change the page outside the frames the game draws: the game loop pauses
  every CSS animation and transition and sets its time in each drawn frame,
  the loops (`infinite`) only on a beat of `BEAT_HZ` a second (`keepTime` in
  `src/beat.ts`; the camera's zoom on `.layer` and the meditation screen run
  on their own), and gives each one that moves by transform or opacity a
  `will-change` that stays with its element, so its steps are not painted
  and no layer is made and dropped at each start. Everything else the page
  changes is in those frames too (`src/drawnFrame.ts`): Preact's effects wait
  for the next frame drawn, its renders run before the frame's end, and
  `keepTime` comes last, so what a redraw starts never runs a tick on its
  own. A change outside them (a timer, a `requestAnimationFrame` of its own,
  an attribute put back "next frame") makes the browser draw a frame the game
  skipped, and on a computer with two screens at different rates one such
  frame a second makes every window on the slower screen wait; the gate
  leaves out one frame a second on a faster screen (`DRAIN_MS`) so that wait
  ends, but do not lean on it. Check with `scripts/frame-steps.cjs`. So a new CSS
  animation needs nothing special, but a value
  that slides with the climb is eased in drawn frames (as `Bar` does with
  `useSettle`), never with a CSS transition on something restyled every
  frame, and nothing is animated from script with its own clock. Anything
  restyled in every frame is moved with `transform` on an element with a
  layer of its own (`will-change: transform`, as the bar fills, ghosts,
  cooldown shades and countdown have), or is drawn on the canvas: without a
  layer, each small change had the browser paint and rasterise again the
  whole window's layer it sat on, every frame. Nothing is drawn that cannot be seen: the Upgrades window
  covers the whole screen, so the main screen under it is held and
  `.covered` (not painted), and the room's canvas stops whenever it is out of
  sight (`OUT_OF_SIGHT` in `store/redraw.ts`). A new full-screen window does the
  same. Parts that do not show the climb are held with
  `Hold` (`src/ui/Hold.tsx`): the camera layer out of view (also `.asleep`,
  so the browser skips it), the build bar, the progress chart, the
  Upgrades window's body (its header's live strip follows the climb) and the
  Codex's pages. They redraw only when their inputs change: the save, the
  layout and `changeCount()`, which every `notify()` bumps but the climb's
  own redraws do not. So a held part must never show the climb
  itself, and UI state must change through `act()` / `look()` / `notify()`. News that
  can arrive many times a frame (forecast batches) uses `notifySoon()`. Parts
  of the room that only change with a few inputs (the scenery, the title and
  pips, the feed, the minimap, the top bar), the tower map (which changes
  from room to room), the gate card's result and the panel's climber (which
  has no health bar: the room shows it over the climber) are wrapped in `Keep` with those inputs and
  `changeCount()`; what follows from the save alone is keyed on `saveShown()`
  (`heroStats` keeps its own last answer, so `heroStatsNow()` is cheap to ask
  every frame). Animate bars and sweeps with `transform`, not `width` or
  `height`. Never put a blurred `filter` over a large area that has anything
  animating inside or near it: the browser redoes the blur every frame
  (the tower's glow is a static box-shadow layer, `.tower-glow`, for this).
  No `filter` at all on anything the camera zooms: the compositor redoes a
  filter every frame at the zoomed size (5x for the tower), even with nothing
  animating inside it. The tower's ink outline is a static copy behind it for
  this (`TowerInk`, `.tower-ink`); a drop-shadow outline there halved the frame
  rate of the zoom. The frame a zoom starts in must stay light: move the
  camera with `moveCamera` in `store/camera.ts`, which wakes the layer it goes to
  out of view a step a frame (`WakeStep`: drawn while still asleep, then
  painted at opacity 0) before the zoom starts, and change nothing inherited
  (`visibility`, `pointer-events`) on a layer when the camera moves (the layer
  in view takes clicks by being on top): either one restyled and repainted
  both views in that frame, which made the end of a climb stutter.
- Before pushing: `npm test` and `npm run build`, then look at the game in a
  browser (`npm run preview`), not just the tests.
