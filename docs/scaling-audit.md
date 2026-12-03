# Scaling audit (2026-12-02)

A read-through of the whole codebase (about 16,000 lines) with one question:
what has to change before the game can grow? Growth here means four things:

- more content: Towers III and IV, a third class, more enemies, skills and items;
- saves that live for months and go through more format changes;
- a bigger codebase with more people or sessions working on it;
- more work per frame and per forecast as content piles up.

Line numbers are as of commit `759d9e1`. **[V]** means the code was read or the
number was measured. **[S]** means extrapolated or suspected. Concrete bugs are
also logged in `ISSUES.md`.

## Verdict

The foundations are sound. The simulation has no DOM, and every roll comes from
the seeded generator (no `Math.random` or `Date.now` in `src/game`). Run state
is capped, so nothing grows over a long session. The save is small (about 3 KB
for a bot save in mid-Spire). The bundle is 85 KB gzipped. Typecheck, the 194
tests and the build all pass, with tests taking about 15 s.

Three things should be fixed before any new content goes in:

1. **Progress can be wiped without warning** by a save that fails to load. Every
   new migration and every rollback makes this more likely.
2. **One thrown error freezes the game until reload.** Both frame loops stop for
   good, and nothing on screen says so. A missing table entry is the most likely
   way content changes would cause this.
3. **Content is not data yet.** A new class, tower, enemy or skill means
   editing ten to twenty places across logic, drawing, sound, UI, CSS and tests.
   Most of those misses compile fine and fail silently (a skill that never
   fires, a skull for a sprite, a "thump" for an attack sound, the Spire's tune).

The balance formulas also need a decision before Towers III and IV, because
several of them stop working at that depth (see P2).

---

## P0: Do not lose progress, and do not freeze

> **Fixed** on 2026-12-02, apart from the parts noted below:
> - **Unreadable save:** it is backed up and the player is told (`src/persist.ts`).
> - **Newer save:** it is never written over.
> - **Two tabs:** one tab plays at a time (`src/tabLock.ts`).
> - **Crashes:** both loops survive a throw, and an error boundary and notice stop the game cleanly (`src/ui/Notice.tsx`).
> - **Catch-up:** it runs in 0.05 s steps within 8 ms a frame. Under a 4x CPU throttle, the longest frame after ten minutes away went from 1.8 s to 0.24 s.
> - **Export and import:** these are in Settings.
>
> Since then, loading also repairs `points`, `level`, `gold` and tower
> progress. Hidden-tab progress (up to ten minutes) is kept as the intended
> behaviour.

### Unreadable save is replaced and then overwritten [V]
`store.ts:61` does `load() ?? freshSave()`. `load()` returns null in four cases:
the JSON is bad, the version is not 1–6 (`sim.ts:641`), the save lacks
`chars.knight`, `chars.spellwright` or `towers.crooked` (`sim.ts:642`), or
`migrateSave` throws. The fresh save is then written over the old key within
5 s (`store.ts:482`), on any click (`act()`), or on unload.

So a rollback after a deploy that bumped the save version wipes every player
who loaded the newer build. So does a stale cached bundle, or one bug in a
future migration.

**Do:**
- Copy the raw text to a backup key before anything replaces it.
- Treat a newer version as "cannot load", never as "start over", and do not
  autosave over it.
- Tell the player what happened.
- Add save export and import as text. There is no backup of any kind today, and
  "Reset all progress" cannot be undone.

### Two tabs overwrite each other [V]
There is no `storage` listener, BroadcastChannel or lock. Both tabs climb and
both write every 5 s, so the last writer wins.

**Do:** have one tab claim play with `navigator.locks` or a BroadcastChannel.
The other tab shows "playing in another tab".

### One exception stops the game loop or the canvas loop [V]
- In `store.ts:498-501`, `advance()` runs before the next `requestAnimationFrame`
  is scheduled, so if it throws, the climb stops, and so do autosaves.
- In `render/loop.ts:17-18`, a throwing painter stops every canvas, and
  `running` stays true, so the loop never restarts.
- There is no error boundary in `App.tsx`.

A likely trigger is a class with no `HERO_RIGS` entry. `drawHero` then reads
`rig.wrap` on `undefined` (`hero.ts:371`).

**Do:**
- Schedule the next frame first, or in `finally`.
- Wrap each painter in try/catch and log the error once.
- Add an error boundary that offers "copy save" and "reload".

### Catch-up after sleep can freeze the page for seconds [V, measured]
`store.ts:452` caps catch-up at 600 s of real time. That is multiplied by the
game speed (up to 4x) and stepped at `DT = 1/60`, so it comes to 144,000 steps
in one synchronous call. That measured 0.74 s in Node on a mid-Spire save. A
phone is several times slower, and each new skill and effect makes a step
cheaper to add but the total slower.

**Do:**
- Catch up at the coarser step the forecasts use (0.05).
- Spread the catch-up over several frames.
- Decide whether up to 10 minutes of hidden or asleep progress is intended. The
  README says there is no offline progress.

---

## P1: Make content data, and let the compiler find what is missing

> **Partly fixed** on 2026-12-02 (steps 2 and 3 of the suggested order):
> - **Ids typed from the data:** skill, cooldown-skill, enemy and boss ids
>   now come from the data.
> - **Exhaustive switches:** `skillText` and `fireSkills` must name every
>   skill.
> - **Tables keyed by id:**
>   - move effects and sounds, by move;
>   - enemy and boss attack sounds, by enemy (no more silent thump);
>   - climber rigs, plain attacks and attack sounds, by class.
> - **Coverage tests:** class lists come from `CLASS_IDS` and `classMoves`.
>   `content.test.ts` checks skills, icons, tower order, tier tables, tunes
>   and theme styles.
> - **Saves:** they make and fill climbers from `CLASSES`, and repair bad
>   numbers on load.
> - **Tooling:** a Check workflow and oxlint (hook order) run on every branch.
> - **Already done by the five-towers work:** tier tables, tunes and themes
>   for every tower.
>
> **Mostly fixed** in a second pass on 2026-12-02 (step 4, without the split):
> - **Skill checks:** combat asks `uses(c, id)` with a `SkillId`, so a
>   misspelt skill does not compile. The echo switch must name every cooldown
>   skill.
> - **Skill numbers:** the stray ones (Frost Script's slow, Second Wind's
>   trigger, the Iron Will and Unbroken thresholds) are in `skillNumbers`.
>   Exact bot and forecast outcomes are unchanged.
> - **Not done on purpose: skill hooks.** The checks are one-line formulas at
>   points in combat whose order decides the dice. Hooks would move them away
>   from their step without making a new skill less work.
> - **Enemy and move looks:** they are records in `src/render/looks.ts`, read by
>   the canvas, the room, the placement maths and the styles.
> - **Class presentation:** how a class presents itself is in `CLASSES`. The
>   class screen draws a card per class, and "X only" names the item's class.
>
> A third pass on 2026-12-03 (no change to the simulation's numbers or dice):
> - **Towers:** `TOWERS` and `TOWER_ORDER` come from one `TOWER_LIST`. Each
>   theme's map roof and boss mark are one record in `THEME_LOOKS`
>   (`src/ui/themes.ts`); the rooms' sign and bell are in `ROOM_SETS`. The Towers screen draws its
>   silhouettes from `SHAPES`. `TowerTheme` keys those records and the
>   tunes, so a theme missing from any of them does not compile.
> - **Later towers' files:** `src/ui/towers/index.ts` and
>   `src/render/towers/index.ts` gather them in one line each.
>   `FOE_PARTS` is worked out from every figure. The first tower's
>   attack effects are a table like the later towers', not a switch.
> - **Moves:** `ActKind` and the move sounds follow from the skills' kinds.
>   The skills' `desc` text, which repeated their numbers, is gone.
> - **Bot:** its tables are keyed by `ClassId` and `SkillId`. Venom follows
>   the tower's rule, not its look.
>
> Still open:
> - Splitting `sim.ts`: done 2026-12-03, by job (random, items, skills,
>   character, stats, save; the climb and combat stay in `sim.ts`, which
>   passes the rest on). Spawning, the run's lifecycle and combat were left
>   together.
> - Every boss uses the Bell Warden's land, slam and toll quake. That is a
>   design choice the towers kept, not a branch on a name.


### What adding something touches today [V]

| Adding | Places to edit (beyond its own art and data) |
| --- | --- |
| **Class** | See [Adding a class](#adding-a-class). |
| **Tower** | See [Adding a tower](#adding-a-tower). |
| **Enemy** | `ENEMIES` and pools, `MONSTERS` in lantern, `FOE_PARTS` (repeats `MONSTERS[].parts`), `FOE_RIGS`, a `foeFx` case or the `LOOK` table, `VENOMOUS`, flyer and plate CSS, `climbView.ts:72,78`, stun-star height (`effects.ts:440`), `FOE_ATTACK` sound, and the boss quake if it is a boss |
| **Skill** | `ActKind`, `MOVES`, clips on each part, `HEAVY` (in both `FxLayer.tsx:38` and `RoomView.tsx:122`), `DRAINS`, shake delays (in both TS and `styles.css:896`), the hand-written skill list in `effects.test.ts:8`, a `fireSkills` case, the scattered `skills.includes` checks, `skillText`, `Sfx` and its recipe, and the bot's `spellHits` and `buildWorth` |

#### Adding a class
- **Types and data:** the `ClassId` union, `CLASSES`, `SKILLS`, `SKILL_ROWS`, and at least 9 `ITEM_KINDS`.
- **Save:** `newSave` and `migrateSave`, which never add a character for a class the save does not have, so every old save breaks.
- **Combat:** `skillNumbers`, `skillText` and `fireSkills`.
- **Bot:** `ORDER`, `BOT_PICKS` and `spellHits`.
- **Drawing:** `HERO_RIGS` and the climber parts, plus the basic-attack effect. That effect is a `knight ? slash : bolt` branch at `effects.ts:266`.
- **Sound:** a `swing` or `cast` branch at `soundEvents.ts:142`.
- **UI:**
  - The "Knight only" / "Spellwright only" text assumes two classes (`common.tsx:72,341`, `Panel.tsx:336`).
  - "Skills" and "Spells" is decided in code in four places.
  - `ClassSelect` has two literal cards and hard-coded showcase, play-style and gear tables.
  - The CSS fits only two 520px cards at the minimum width.
- **Tests:** the class list is hard-coded in `balance.test.ts:8`, `sim.test.ts:286,433` and `tree.test.ts:58`.

#### Adding a tower
- **Data:** `TOWERS`, plus `TOWER_ORDER`, which repeats `requires`.
- **Theme:** the closed union `'spire' | 'fangs'`, a CSS theme block, and roof colours in `TowerView.tsx:97-106`, which repeat the CSS hex values.
- **Tier tables:** `TIER_SCALE`, `TIER_SCALE_SOFT`, `TIER_GOLD` and `TIER_NAME` have exactly 4 entries. `tierIndex` treats tier 5 as tier 4 without warning.
- **Drawing:** the boss icon and emblem branches (`RoomView.tsx:108,227`). Every boss gets the Bell Warden's quake (`FxLayer.tsx:160`).
- **Tower select:** a hand-written silhouette component, and `TowerSelect` edits (it reads `towers.crooked` and `'fangs'` by id). The 4-column grid is fixed.
- **Music:** a tune. `tuneFor` picks by `index % 2` (`tunes.ts:236`), so Tower III would get the Spire's music without anyone noticing.
- **Bot:** venom is decided by `theme === 'fangs'` (`bot.ts:71`), and `BOT_PICKS` falls back to Crooked.
- **Defaults:** `'crooked'` fallbacks in `forecast.ts:144`, `forecasting.ts:95` and `Planner.tsx:331`.
- **Tests:** a new hand-written pacing test.

### Misses that fail silently [V]
- **`fireSkills`** (`sim.ts:1420-1493`) has no default. A new cooldown skill
  left out of it counts down to 0 and never fires.
- **`skillText`** falls back to `desc`.
- **Sprites:** `ART[name] ?? ART.skull` draws a skull.
- **Sound:** `FOE_ATTACK[type] ?? 'thump'` plays a thump. The Bell Warden is
  special-cased at `soundEvents.ts:150`.
- **Effects:** `foeFx`'s `default: return null` draws nothing.
- **Hero rigs:** `HERO_RIGS` is `Record<string, …>` even though `ClassId` is a
  union, so a missing rig is caught only when the canvas crashes.

### Do
1. **Close the id types.** Derive `SkillId`, `EnemyType` and `TowerId` from the
   data (`keyof typeof SKILLS` and so on). Type every per-id table as
   `Record<Id, …>`, so a missing entry is a compile error.
2. **Move per-thing behaviour into records keyed by id:**
   - **Skill hooks:** `onFire`, `onDeal`, `onHit`, `onHeal`, `text`, `botValue`.
     Today there are 19 `c.skills.includes('<id>')` checks across 12 functions in
     `sim.ts`.
   - **Enemy look:** hover, plate and star offsets, effect style, venom, quake.
   - **Act look:** shake, drains, heavy, effect, sound.
   - **Class look:** basic attack, arrival, skill noun, attack verb, play style,
     showcase.
   - **Tower look:** tier, roof palette, boss icon, emblem, tune, silhouette.
3. **Derive the lists** that are written out twice: `TOWER_ORDER` from
   `requires`, `FOE_PARTS` from `MONSTERS`, and test lists from
   `CLASSES`, `SKILL_ROWS` and `ActKind`.
4. **Add "every id has every entry" tests**, like the one in `anim.test.ts:94`,
   for each table that cannot be typed exhaustively. Add tests that the tier
   tables are long enough for every tower, and that the kinds per slot fit the
   collection grid's 4 columns.
5. **Fill missing characters and towers in `migrateSave`** from `CLASSES` and
   `TOWERS`. Towers already get this (`sim.ts:700`); classes do not.

### Save migration [V]
- `migrateSave` is one 68-line pass with version checks mixed into it. It runs
  on every load, so every step has to stay safe to run twice, forever.
- The version number is written in four places.
- Some fields are never checked: `classId`, `points`, `level`, `gold`. A bad
  `classId` throws while the store module is being imported (`store.ts:63`),
  where nothing can recover from it.

**Do:**
- An ordered `migrations[v]` list, each step run once.
- Then a separate check-and-repair pass.
- A fixture save for every past version in the tests.

---

## P2: Balance formulas that break by Tower III or IV [V for the formulas, S for the numbers]

These are rough figures, assuming `baseDepth` 16 and 24 for the new towers.

| Tower top | Enemy health | Enemy power |
| --- | --- | --- |
| II | 18k | 1.2k |
| III | 137k | 5.7k |
| IV | 1.0M | 27k |

- **Enemy armor stops mattering.** It is a flat number plus a little per depth
  (`data.ts:399`, `sim.ts:785`), while the climber's hits grow about tenfold.
  Power's job of punching through armor goes away.
- **Climber armor starts doing everything.** It is an absolute number weighed
  against a normalized hit of 100 (`sim.ts:1314`). At high levels, a quarter of
  the points in armor blocks nearly every usual hit. That is the "one stat good
  at everything" CLAUDE.md warns about.
- **Levels balloon.** XP per kill grows about 12x per tower, but XP per level
  grows only as `L^1.7`. That rough guess puts the end of Tower III near level
  70 and the end of Tower IV much higher. The last skill row opens at level 14.
- **Gold sinks fall further behind.** Reroll cost grows linearly with depth,
  tree resets linearly with level, and the climb reward quadratically. Income
  grows as `1.3^depth`. This is ISSUES.md's "Gold has little to buy", getting
  worse.

**Do:**
- Scale enemy armor to the climber's typical hit at that depth, the way enemy
  hits are already scaled for climber armor.
- Settle the level curve and gold sinks for III and IV on paper, with the bot,
  before building their content.

---

## P3: Per-frame and memory cost as content grows

**Drawing** [V]
- **Bitmap cache:** `bitmaps.ts:131` caps it at 600 images, counted, not
  measured by pixels.
  - Glow blur steps are one image pixel each (`figure.ts:185`), so a dense screen
    bakes about 21 glow images per animated glow, each about 0.6 MB.
  - A resize changes the cell size and starts a whole new set.
  - At 2–4x the content, that heads for iOS's canvas memory limit [S].
  - **Do:** cap the cache by total pixels, quantize glow sigma in design pixels,
    and drop old cell sizes on resize.
- **Elite and Iron Will outlines draw the whole body 6 times**
  (`figure.ts:300-309`, `hero.ts:381-388`). This is the biggest multiplier in
  crowds. **Do:** bake one outline image per part.
- **Live `shadowBlur` and new gradients every frame** (`fx.ts:85,145-168`), for
  example each frozen enemy's ice block. **Do:** cache box glows like sprite
  glows.
- **About 25 allocations per part per frame:** pose arrays in `anim.ts`, tint
  spreads, string cache keys and LRU moves on every hit, a `[...figures].sort`.
  **Do:** use scratch poses, cache the bitmap on the part object, and hoist the
  constant arrays.
- **`textWidths` in `fx.ts:90` grows without limit** over a long session. **Do:**
  sum the cached glyph widths instead.
- **All 45 sprites are built when `lantern.ts` loads,** and the cost grows with
  every enemy. **Do:** build each one the first time it is asked for. Code
  splitting per tower would save little: lantern is 5 KB gzipped.

**UI and store** [V]
- **`act()` writes the whole save on every click,** pure UI clicks included
  (tabs, selection, planner +/−). The volume slider writes on every input.
  **Do:** use a dirty flag with a debounced save, or a separate `uiAct` that
  does not save.
- **The whole save is turned into JSON every frame** for change detection:
  `saveShown()` (`store.ts:113`) through `BuildForecastStrip` and
  `forecasting.ts`. `Panel.tsx:480` and `Planner.tsx:312` add layout, plan
  and kept-plan JSON on top. This is cheap at 3 KB but grows with classes,
  towers and the collection. **Do:** keep a save revision counter and compare
  numbers.
- **Forecasts use one worker, one job at a time** (`forecasting.ts:110-162`).
  - Every 10-climb batch posts the whole save, and the worker parses it again
    for every climb.
  - A planner run at 1,000 climbs with kept plans is hundreds of batches in a
    row.
  - Each batch also bumps `changeCount`, so held tabs redraw anyway.
  - **Do:** use a small worker pool, send the save once per revision, and give
    forecasts their own change counter.
- **The tower map redraws every `RoomCell` every frame** while the tower view is
  shown (`TowerView.tsx:545`), and builds `floorColumns` sets for each cell.
  **Do:** wrap it in `Keep`.
- **Layout constants measured by hand:** `Panel.tsx:43-50`, the 4-column
  collection, the 5-column plan options, and the 2 skills per row in the planner.
  These break quietly once there is a fifth kind in a slot or a third skill in
  a row.

---

## P4: Codebase, tests and tooling

- **`sim.ts` is 1,773 lines** with clear sections. Split it into rng, items,
  collection, stats, skills/tree, save/migrate, spawn, shop, run lifecycle,
  combat and actions, and keep `sim.ts` as a re-export barrel so no imports
  elsewhere change. No single function is over 100 lines, so this is mechanical.
- **Global mutable `ui` store** with about 17 fields, mutated from many modules.
  `App` is the only subscriber, so the whole tree renders every frame and
  correctness depends on hand-kept `Keep` dependency lists. `resetProgress`
  clears the fields one by one and already misses some (`climbStart`,
  `plannerRuns`, `settingsOpen`). **Do:** add an `initialUi()` factory, and
  keep separate counters for the save, the UI and forecasts.
- **Balance tests grow quadratically.** The Tower II test replays the Tower I
  clear first (`balance.test.ts:87-92`): 4.0–4.2 s each against 1.7 s. A Tower
  III test would replay I and II. **Do:** play one chain per seed (I→II→III→IV)
  with checks along the way, or build fixture saves per cleared tower. Run
  balance as its own `test:balance` script.
- **One random stream for combat, loot and the shop.** One new item kind or
  one extra `rand()` call shifts every later roll, so the three pinned seeds
  move with every content change. That is a large part of why pacing feels
  seed-sensitive (see ISSUES.md). **Do:** use a separate stream for each,
  seeded from the save, and test more seeds once tests are cheaper.
- **CI only runs on a push to `main`, and that push is also the deploy.**
  Branches and pull requests are never tested before merge. There is no linter
  or formatter. **Do:** add a `pull_request` workflow running typecheck, tests
  and build, and a lint step for at least `react-hooks/rules-of-hooks`.
  `ForecastView.tsx:250` already calls `useRef` after two early returns.
- **Duplicated logic in the UI:**
  - `Panel.StatRow` and `Planner.PointRow`
  - `listNames` and `listText`
  - `minutes` and `clock`
  - three rarity-name styles
  - three places that build "A or B" row names
- **i18n and accessibility:**
  - Every string is inline English with hand-written plurals.
  - `fmt` is fixed to `en-US`.
  - Dialogs set `aria-modal` but do not trap focus.
  - Fine for now, but a later translation would touch every component.

## Smaller things found along the way [V]
- **Last Stand:** its comment says "once per climb" (`sim.ts:1236`), but the code
  readies it again every floor (`sim.ts:1599`). Decide which is intended.
- **Numbers outside `skillNumbers`:** Frost Script's 4 s slow, Second Wind's 35%
  trigger and Storm Canto's "5th hit" are written in the code, outside
  `skillNumbers`.
- **Milestones:**
  - `milestones.ts:32` finds a room by its name rather than its index.
  - "First tower cleared" fires once per save, never for later towers.
- **Forecast crash:** `forecast.ts:166` crashes with a TypeError if
  `enterTower` refuses (tower locked, no class).

## Suggested order
1. **Make the save and loop safe (P0).** Backup and refuse instead of wipe, one
   tab, loops that survive a throw, an error boundary, and chunked catch-up.
   This is small and self-contained.
2. **Add a pull-request CI workflow and a hooks lint rule.** This is cheap and
   protects everything after it.
3. **Close the id types and add the missing-entry tests (P1.1, P1.4).** No
   behaviour changes, and the compiler then lists what a new class or tower
   needs.
4. **Split `sim.ts`, and add the skill-hook and look records (P1.2).** Do it one
   table at a time, with the forecasts unchanged before and after.
5. **Separate random streams, and turn balance tests into chains.** Then
   re-pin pacing.
6. **Settle the formulas for III and IV (P2)** with the bot.
7. **Do the performance work (P3)** as content lands, measuring with
   `scripts/bench.cjs` and `?crowd=40` before and after each change.
