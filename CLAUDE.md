# Tower

Idle auto-battler. Vite + TypeScript + Preact. See README.md for how it plays
and where the code lives.

## Known issues

`ISSUES.md` is the running log of problems found and not yet fixed, with the
evidence behind each. Read it at the start of a session. When you find an
issue, add it there; when you fix one, remove its entry in the same commit.

## Commands

- `npm run dev` / `npm run build` / `npm test` / `npm run typecheck`
- `node scripts/bench.cjs [url]` plays a climb in the built game (serve `dist/`
  first) and reports frame rate and main-thread work under a 4x CPU throttle.
  Compare against the previous build before and after anything that could
  cost frames.
- `npm run balance` plays every class through every tower on 12 seeds with
  the balance bot and checks the progression curve (every seed clears, no
  floor is a wall, classes keep pace with each other, the point split still
  matters, every skill earns a slot somewhere). Prints a Markdown report and
  exits with 1 when a rule fails. Save the figures with `--json before.json`
  before a balance change and pass `--compare before.json` after it. Takes
  about two minutes on four cores; `--sweep off` skips the point-split sweeps
  and `--skills off` the skill swaps.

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
  all luck comes from `rand(g)`, never `Math.random()`. Keep it that way so it
  stays testable and forecasts stay stable. How much luck there is lives in the
  spread constants in `src/game/data.ts`. UI state lives in `src/store.ts`.
- Items: every kind (`ITEM_KINDS` in `src/game/data.ts`) is a trade-off: stats
  and at most one effect, against a `cost` that takes a share of one stat's
  total. The cost does not grow with tier or rarity, so within a kind bigger is
  always better and only kinds are a choice. Item stats are fixed by kind,
  tier and rarity; the only roll is a rare-or-better item's quality (one stat,
  up to `QUALITY_MAX`), and every rarity must beat the best quality of the one
  below (a test checks this). The collection (`save.collection`) holds one item
  per kind; `storeItem` in `sim.ts` is the only way in, and a better find keeps
  the old item's id so worn items, plans and orders follow it. Every class
  needs at least three kinds in every slot. Do not add a single "item score"
  or an equip-best to the game: choosing kinds is the player's job. The
  balance bot has its own rule of thumb (`buildWorth` in `src/game/bot.ts`)
  and nothing in the UI may use it. Drop rates are `RARITY_WEIGHTS`: rarer
  higher up a tower, a little better from bosses, uniques only from bosses;
  the shop never sells above rare. A tower's uniques must outrank the next
  tower's items up to rare and lose to its epics (tested, via `TIER_SCALE`
  and `RARITY_MULT`). After changing item or stat numbers, run the pacing
  test and look at more than its three seeds: luck moves single floors a lot.
- Stats: each of the four has a job (README "Stats"). Armor is weighed
  against hit size (`blockShare(armor, size)`; an enemy hit counts as 100 when
  it is `USUAL_HIT` times its depth's base power), enemy armor against the
  hit's damage, speed also shortens cooldowns through `tempo`, and fury
  (`furyOf`) makes long fights costly, which is the one thing health cannot
  fix. Levels give only points (`POINTS_PER_LEVEL`). Keep the roles sharp: a
  change that makes one stat good at everything flattens the build choice
  again. Judge stat changes by forecasting every split of the points in
  quarters at a few checkpoints, not only by the pacing test.
- Forecasts (`src/game/forecast.ts`) replay climbs on a JSON copy of the save
  in a web worker, so everything in the save and the run must stay plain data.
  A change to combat needs no forecast changes; a new way for a climb to end
  does (see `simulate`).
- Preact 11 does not add `px` to numeric inline styles. Use `css()` from
  `src/ui/css.ts` for inline style objects.
- Class animations: the simulation only reports what happened (`run.acts`, one
  entry per move). How it looks is CSS in `src/heroes.css`, keyed off the class
  name and the `data-act` attribute on `HeroSprite`, plus a one-shot effect in
  `ClassFx.tsx`. A new skill needs an `ActKind`, a pose and an effect for its
  class. Divide move durations by `--gs` so they keep up with the game speed.
- Figures: climbers and monsters are Lantern-lit sprites in `src/ui/lantern.ts`,
  written as rows of palette keys on a 32px grid (48px for a boss) and used
  exactly as drawn; the rim light is added in code. Draw them at whole
  multiples of the grid (96, 128, 160px; 192px for a boss) so pixels stay
  square. A part's pivot in `heroes.css` / `foes.css` is its hand, neck or
  shoulder as a percentage of the grid, so moving a part in the art means
  moving its `transform-origin`.
- Enemy animations work the same way from what the simulation already exposes:
  `enemyAttackSeq` and `enemyHurtSeq` replay the attack and flinch, the wind-up
  shows while `enemy.timer` is nearly out, `run.dying` plays the death. Looks
  are CSS in `src/foes.css` keyed off the enemy type on `FoeSprite`; the effect
  on the climber is in `FoeFx.tsx`. A new enemy needs its art split into parts
  (in `lantern.ts`, listed in `FOE_PARTS` in `sprites.tsx`) and a block in
  `foes.css`. In that file,
  wind-up rules must come after attack rules.
- Layout: sizes in CSS are design pixels. `src/ui/stage.ts` works out the scale
  and layout for the window (stage and panel size, room and tower zoom); do
  not assume the stage is 900 wide. Check a change at a laptop size and at
  1920x1080.
- The room scene is 840x440. The climber and everything in `heroes.css`,
  `ClassFx.tsx` and `FoeFx.tsx` are authored 1.5x larger (144px climber, floor
  at 150 from the bottom) and drawn inside `.authored`, which shrinks them to
  fit. Enemies (`FoeSprite`, `foes.css`) are drawn in the scene at its own
  scale, so their motion is written in percentages of the sprite.
- Towers are data (`TOWERS` in `src/game/data.ts`): floors, rooms in walking
  order, optional `scenery` blocks, a `baseDepth`, enemy `pools`, a `boss` and
  a `theme`. Difficulty is counted in depth across towers (`floorDepth`,
  `depthSteps`), not in floor numbers. The tower map and minimap draw any
  layout from that data; a new tower needs a theme block in `styles.css` and a
  silhouette on the Towers screen. Pacing for every tower is pinned in
  `src/game/balance.test.ts`: retune there, with the bot, not by feel.
- Progression across classes and towers is checked by
  `src/game/progression.ts` (rules in `RULES`, run by `npm run balance` and,
  on fewer seeds, by `progression.test.ts` and `splits.test.ts`). It reads
  classes from `CLASSES` and towers from `TOWER_ORDER`, so a new class or
  tower is covered as soon as the bot can play it: a new class needs its
  entries in `ORDER` and `SKILL_ORDER` in `bot.ts` (`botGaps` says what is
  missing). Run it after any change to stats, items, enemies, towers or the
  tree, and log what it warns about in `ISSUES.md`. Its skill-swap tables try
  every skill in every slot and judge by forecast depth and XP per minute
  together: depth alone undervalues offense (faster kills level faster). One
  cell is one seed and one checkpoint, so read them for patterns, and settle a
  close call with journeys (the bot playing it), not one forecast.
- Skill tree: the nodes are `TREE` in `src/game/data.ts`, one tree per class.
  Each node names its `parent` and the list is depth first; `TreeTab.tsx`
  lays the tree out from that alone (leaves side by side, parents centred over
  their children), so reshaping the tree is a data change. A node opens when
  its parent has `rankToOpen` ranks, and a minor also needs its skill known.
  What every skill does with the tree counted in comes from `skillNumbers` in `src/game/sim.ts`:
  combat, `skillText` (the descriptions the UI shows) and the bot all read it
  there, so a minor upgrade is one line in `skillNumbers`. A new tree skill is a
  `SkillDef` with `tree: true`, a node, its numbers, a 12-grid icon in
  `sprites.tsx`, and, if it fires as a move, an `ActKind`, pose, effect and
  `Sfx` like any other skill. Tree XP is a separate pool (`treeXp`) filled by
  every XP earned; spending it never touches the level. The balance bot walks
  the tree and picks skills by `SKILL_ORDER` in `bot.ts`; after changing tree
  numbers, read the skill-swap tables in `npm run balance` and rerun the
  pacing test.
- Tips: use `tipProps` / `tipHandlers` from `src/store.ts` for anything that
  explains itself on hover. They also open on a tap, so touch screens get the
  same information; do not wire `onMouseEnter` by hand.
- One-time milestones on the gate card are worked out in `src/milestones.ts`
  from the climb's result and remembered in `save.firsts`. On the gate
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
  A new tower needs a tune and a line in `tuneFor`. Effects and music share
  the context in `src/audio.ts`; route new audio through its buses.
- Settings (`src/settings.ts`, the `settings` object in the store) are browser
  preferences, stored apart from the save so a progress reset keeps them. A
  new one needs a default, a line in `readSettings` and a `Choice` or `Slider`
  in `src/ui/Settings.tsx`.
- Performance: the whole page redraws every frame while a climb moves, so
  keep per-frame work small. Parts that do not show the climb are held with
  `Hold` (`src/ui/Hold.tsx`): the camera layer out of view (also `.asleep`,
  so the browser skips it), the panel tabs, the build planner and the
  forecast strip. They redraw only when their inputs change: the save, the
  layout and `changeCount()`, which every `notify()` bumps but the climb's
  own per-frame redraw does not. So a held part must never show the climb
  itself, and UI state must change through `act()` / `notify()`. News that
  can arrive many times a frame (forecast batches) uses `notifySoon()`. Animate bars and sweeps with `transform`, not `width` or
  `height`. Never put a blurred `filter` over a large area that has anything
  animating inside or near it: the browser redoes the blur every frame
  (the tower's glow is a static box-shadow layer, `.tower-glow`, for this).
- Before pushing: `npm test` and `npm run build`, then look at the game in a
  browser (`npm run preview`), not just the tests.
