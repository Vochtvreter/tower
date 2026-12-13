# Refactoring plan

A plan to make the code simpler and cheaper to run without changing the
game. Every step here must leave the game playing exactly as before: the same
seed gives the same climb, hit for hit.

## How a step is checked

Tests alone are not enough: they pin outcomes within bounds, and a refactor
can shift a climb's luck without failing one. Each step is checked with a
golden run before and after it:

- the balance bot's journeys through all five towers (two classes, two
  seeds), hashed with the save at every checkpoint;
- forecasts of 20 climbs from those checkpoints, hashed tally by tally;
- a dozen climbs stepped at 60 frames a second from those checkpoints, the
  whole run (log, effects, moves, enemies) hashed every few frames.

`node scripts/golden.cjs --out before.json` takes these fingerprints (every
class's journey on the first seed, a forecast and stepped climbs from each
checkpoint, and the same from the blood towers' doors in `scripts/golden/`,
about 20 seconds); `--check before.json` after the change names any that
moved. The hashes must match exactly. A step that cannot keep them (one that would
change the order of the dice or of floating-point sums) is not a refactor and
does not belong here. Then `npm test`, `npm run lint`, `npm run build`, the
frame bench (`scripts/bench.cjs`) against the build before, and a look at the
game in a browser.

## Done (first pass, 2026-12-07)

| Change | Why | Measured |
| --- | --- | --- |
| `heroStats` keeps its last answer per climber until a level, point, gear rank, reforge, skill-rank object, the tower's rule or a tuning dial changes (`tuningChanges` in `data.ts`, bumped by every dial's setter) | It was worked out from every gear line on every tick and took ~70% of the simulation's time | bot journey 17.3 s → 2.9 s; golden journeys 65 s → 10 s, forecasts 17 s → 3 s; `npm test` 148 s → 22 s |
| `heroStatsNow` in the store asks `heroStats` | Its own once-per-redraw cache is not needed any more | one cache instead of two |
| The eight gear effects nothing gives (`cleaveFaster`, `critDamage`, `armorDamage`, `reflect`, `avoid`, `fury`, `leech`, `mend`), `AVOID_CAP` and `effectText` removed | Dead since forms went (was in `ISSUES.md`) | ~100 lines |
| Dead exports removed: `renderTune`, `nowPlaying`, `RUN_CHOICES`, `checkProgression`, `GOALS` | Nothing called them | |
| The code index's "Where to start" no longer points at the removed planner | It sent readers to files that do not exist | |

## Second pass: structure (2026-12-07)

| Change | Why |
| --- | --- |
| `sim.ts` (1150 lines, four jobs) split into `run.ts` (a climb's state, the gate, rooms, how a climb ends), `combat.ts` (hits, kills, poison, burns, stuns), `moves.ts` (each timed skill's move and echo) and `actions.ts` (the player's changes); `sim.ts` keeps the tick and is the public face, passing on by name what code outside `src/game/` may use | Each file has one reason to change, and they import in one direction (`run` ← `combat` ← `moves`, `run` ← `actions`, all ← `sim`), so a change to combat cannot reach back into how rooms work |
| `src/architecture.test.ts` checks the layers on the real imports | The rules were prose in `CLAUDE.md`; now a change that tangles them fails the tests, with the offending import named |
| The room view asks the game whether the sea is mending an enemy (`seaMends`) instead of repeating the rule | A rule had two copies, one in the UI, that could drift apart |
| `sprites.tsx` split into the art (`sprites.ts`, plain data) and the `Sprite` component (`Sprite.tsx`) | The canvas renderer read its art from a Preact component file, against its own rule |
| The price glyphs moved to `common.tsx` | `Upgrades.tsx` and `UpgradesGear.tsx` imported each other |
| `data.ts` (1240 lines) split into a module a kind under `src/game/data/` (`classes`, `skills`, `gear`, `enemies`, `rules`, `towers`, and `dials` for what the tuning suite needs); `data.ts` passes them on, so no import outside changed. Each module keeps its own dials' setters (`CLASS_DIALS` and the rest) and `data.ts` gathers them into `SCALAR_DIALS`, family by family. The architecture test keeps the data modules under everything | A tuning number, its comment and its dial are now in one place, a file small enough to read; the tables' own dependencies are explicit imports (enemies read the classes' hit size and the towers' depths) |
| The dials page reads its notes from every data module (`src/dials/sources.ts`) | It read them from `data.ts` |
| Unused `PIECE_NAME` and `ROLE_NAME` removed | Nothing read them |
| `store.ts` (800 lines, imported by 22 modules) split by job into `src/store/`: `state.ts` (the shared state and its shapes), `redraw.ts` (listeners, `notify`, what held parts key on), `saving.ts` (`saveNow`, `act`, notices), `tips.ts` (tips and toasts), `camera.ts`, `upgrades.ts` (the Upgrades window), `actions.ts` (the player's other actions) and `loop.ts`; `store.ts` names what the UI may use, so no import changed. The architecture test keeps code outside `src/store/` going through `store.ts` | Each job can be read and changed on its own, and helpers only the store needs (`moveCamera`, `backAtGate`, `setTab`) are no longer reachable from components |
| `RoomView` (260 lines) split into parts under `src/ui/room/` (scenery, title plate, enemy, climber's plate, jolts, feed, action bar, minimap); the moving ones redraw themselves each frame with `useFrame` (`store/redraw.ts`) while the page redraws only when the climb's shape changes | Done with the per-frame UI work: the page no longer redraws every frame a climb moves |

Every step was checked as above: the golden hashes match, all tests pass.

## Third pass: less code, ready for more content (2026-12-12)

Done while two large branches were open (the progression rework,
`claude/project-thread-a0xd2s`, and the phone layout,
`claude/project-thread-yz4ce3`), so only in files neither touches:

| Change | Why |
| --- | --- |
| `scripts/lib.cjs`: options, tuning sets, loading TypeScript through Vite, the worker pool, medians, Markdown tables and the browser scripts' pinned luck | Each script wrote these out again (four worker pools, six option parsers, three medians); the balance report, tune, deaths, hunt and final print the same as before |
| `scripts/kit.ts`: the balance report's seeds and the bot clearing towers in order | blood, hunt, final and deaths each had their own copy |
| `scripts/golden.cjs`: the fingerprints above, as a script | The check was described here but not kept in the repository |
| `stamp` and `recolor` in `scenery/paint.ts` removed | Nothing used them |

Then, with both branches on `main`:

| Change | Why |
| --- | --- |
| `TOWER_SETS` in `data/towers.ts` (and `setOf`): the sets of towers as a table. The Towers screen's switch shows every open set, and the gear ladder's stretch after a set's last band reads the table | The switch was written for two sets by number, and the ladder found a set's end from `requires`. A third set is one entry and its towers |
| `wearOff` in `combat.ts` | The enemy in front (`sim.ts`) and the pack behind it (`stepPack`) each counted down the same timers and stun guard |
| `PointButtons` on the Character page; `render/images.ts` for the two small pixel canvases' image loader; `calendar.cjs` on `lib.cjs` | Each was written twice |

Each step left all 69 golden fingerprints as they were.

The code has little left to cut by copy: `jscpd` finds 0.35% of lines
duplicated, and `knip` two dead functions. What is left is structure, and
most of it is in the files the two branches change. The next steps below
are in order, each once those branches are on `main`.

## Design rules

What keeps the code from tangling, and the patterns it already uses. Follow
these before reaching for anything new.

- **Layers point one way.** `src/game/` (the simulation) imports nothing
  outside itself; inside it, modules import only from those before them
  (`random` → `skills` → `character` → `gear` → `stats` → `save` → `run` →
  `combat` → `moves` → `actions` → `sim`, with `data.ts` (the tables in
  `data/`, passed on) and `types.ts` under all). Code outside uses only the public modules (`sim`, `data`, `types`,
  `forecast`, `optimize`, `tuning`). `src/render/` draws on canvases and never
  reaches Preact. `src/architecture.test.ts` enforces all of it; if it fails,
  move the code to the layer it belongs in rather than loosening the test.
- **One owner for each rule.** Game rules live in `src/game/` and nowhere
  else. When the UI needs to show one (a status, a price, whether something
  can be bought), it asks the game (`seaMends`, `rankProblem`, `skillText`),
  never re-derives it.
- **A table keyed by an id type, not a switch scattered over files.** This
  is the game's main extension pattern (`CLASSES`, `SKILL_MOVES`,
  `FOE_RIGS`, `ROOM_SETS`, `THEME_LOOKS`, the tunes): adding a skill, enemy,
  tower or class is adding entries, and the compiler names any table that
  is missing one. Use it when the same set of cases is handled in two or more
  places. Do not use it for two or three small checks in one place (the
  tower rules are four one-line checks in `combat.ts` and `stats.ts`; if a new
  rule needs hooks in more places, then gather them into a table of rules).
- **A facade per area.** `sim.ts` names what the simulation offers; the
  modules behind it can be split or rearranged without touching the UI.
  `store.ts` is the same for UI state, over `src/store/`.
- **Observers, not polling or prop chains.** The store notifies its
  listeners (`notify`, `useGame`), the canvas loop calls registered painters
  (`addPainter`), and sounds are named by comparing the run with a frame ago
  (`soundsSince`). New UI that must follow the game subscribes the same way.
- **Plain data across boundaries.** Saves, runs and forecasts are JSON-safe
  data, so workers, forecasts and tests can copy them. Behaviour lives in
  functions over that data, not in classes with methods.
- **Small files with one job.** A file that has grown past about 400 lines,
  or a component past about 120, usually holds two jobs; split it along
  them when you next work in it.

## Next steps, in order

Each is its own branch and merge, checked as above. The ones that touch
files other sessions are working in wait until those land.

1. **The moon as a skin.** The sets are a table now (above), but what makes
   a blood tower look and play as one is `tower.moon`, checked in about 30
   files (`.moonlit`, the red rim, `moon-<theme>` tunes, packs, twin
   drops). When a third set is designed, decide whether it is a skin over
   the first towers too; if so, turn `moon` into a named skin on the set
   and move each check behind it.
2. **Scripts and reports for any set.** The balance report, the calendar
   and `blood.cjs` each name the set they play; one `--set-of-towers`
   option over `TOWER_SETS` would cover a third.
3. **Scalar dials (for the owner to decide, below).** About 140 lines of
   `get`/`set` pairs in `data/*.ts`.
4. **Long components split into parts:** `Meditation`'s `Vision` (270), the Gear page's `OnePiece` (150) and
   `Bag` (130), the Skills and Character pages (130 to 140), `TowerView`'s
   gate card. Each has sections that read as components of their own.
5. **`progression.ts` split** (1300 lines): journeys, sweeps, checks and the
   Markdown report are four jobs.
6. **The pixel art in its own layer.** The canvas renderer reads figures
   from `src/ui/lantern.ts`, `src/ui/sprites.ts` and `src/ui/meditation/`:
   art that both the UI and the renderer use, living in the UI's folder. A
   `src/art/` folder under both would make the layers honest; it moves many
   files, so do it when no branch is changing figures.
7. **Run and enemy fields always present.** `Run` and `Enemy` have optional
   fields read everywhere as `x ?? 0` (220 in `src/game/`). A run is never
   saved, so `freshRun` and `spawnEnemy` can set them all and the `?? 0`s
   go. (The golden frame hashes are then taken on a copy with the new
   fields' zeros left out.)
8. **Exports only where used.** `knip` lists about 60 exports and types
    used only in their own file; drop the `export` (dials stay exported:
    that is how they are set).

## For the owner to decide

- **Scalar dials.** Every single-number tuning constant is an `export let`
  with a getter and setter in `SCALAR_DIALS` (110 lines of boilerplate),
  because only its own module can reassign an export. Holding them in one
  object (`TUNE.FLOOR_HP_BASE`) would remove the table but touch every line
  that reads one.
- `clearDiff` in `ForecastView.tsx` is unused; left for now because the
  per-frame UI work was in that file.
- **Tower sets** (step 1): whether a third set would also be "the pale
  towers again, stained" (a skin over set one, as the blood towers are)
  or towers of its own. Not decided (2026-12-12); `TOWER_SETS` works for
  both.

## Working alongside other sessions

Sessions that will deploy are working in the same repository. Before a step,
check which files they touch and keep out of them, or wait for them to land
and rebase onto `main`. So far: the per-frame UI work (`src/ui/room/`, `useFrame` in
`store/redraw.ts`, `TowerView`, `Panel`, `Upgrades`, `scripts/bench.cjs`)
is done and on `main`; the drop economy owned the gear and drop tables (now
`data/gear.ts`), the drop code in `gear.ts` and its tests, and is done.
The unmerged clown climber (`claude/epic-johnson-cytrsp`) adds a class in
`data.ts` from before the gear rework; its hunks now go to `data/classes.ts`
and `data/skills.ts`.
