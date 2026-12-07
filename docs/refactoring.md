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

The hashes must match exactly. A step that cannot keep them (one that would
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

## Next steps, in order

Each is its own branch and merge, checked as above. The ones that touch
files other sessions are working in wait until those land (see
"Working alongside other sessions").

1. **One way to fire a skill, at any strength.** `fireSkills` and
   `landEchoes` in `sim.ts` are two parallel switches over the same seven
   skills; an echo is the same move at `ECHO_SHARE`. Give each cooldown skill
   one record (`when` it can fire, and `fire(ctx, share)`) in a table keyed by
   `CooldownSkillId`, so a new skill is one entry and the compiler checks it
   (open for extension, closed for change). The two differ in small ways that
   must be kept exactly (an echoed War Cry keeps the longer of two weakenings,
   an echoed Ward tops up rather than replaces, an echoed Bulwark is the glass
   guard), so each difference becomes an explicit branch on `share < 1`.
2. **`sim.ts` split by job** (it is 1150 lines): `climb.ts` (the gate,
   rooms, phases, finishing a climb), `combat.ts` (hits, skills, echoes,
   poison, burns), `actions.ts` (the player's changes: levels, points,
   training, ranks, alterations, builds). `sim.ts` stays the one module code
   outside `src/game/` imports from, as now. Pass the tick's stats down from
   `step` instead of calling `statsAt(g)` in eight places, so each function
   says what it reads.
3. **Run and enemy fields always present.** `Run` has optional fields
   (`cleave`, `quick`, `echoes`, `glassGuard`, `bulwarkHolds`,
   `bulwarkCarry`) and `Enemy` has six (`age`, `rage`, `calmed`, `steady`,
   `sear`, `mended`), read everywhere as `x ?? 0`. A run is never saved, so
   `freshRun` and `spawnEnemy` can set them all and the `?? 0`s go. (The run
   then serializes with more fields, so the golden frame hashes are taken on a
   copy with the new fields' zeros left out.)
4. **`store.ts` split by job** (814 lines): the game loop and saving,
   the camera, the Upgrades window, tips and toasts. `store.ts` keeps the
   shared state and re-exports.
5. **`data.ts` split by what it holds** (1200 lines): classes and stats,
   skills, gear, enemies, towers, timings, each a module under `game/data/`,
   with `data.ts` re-exporting them so no import changes.
6. **`progression.ts`** (1070 lines): journeys, sweeps, checks and the
   Markdown report are four jobs; the report alone is 180 lines.
7. **`Meditation.tsx`** (750 lines): `Vision` is a 270-line component;
   its presenter (`usePresenter`) and the ghosts belong in their own file.

## For the owner to decide

- **The rework's scripts.** `scripts/rework-sim.ts` (1000 lines),
  `scripts/tune.ts` / `tune.cjs` and `npm run metrics:run` no longer run
  (`ISSUES.md`). Re-point them at the game's own bot (`playJourney`) or retire
  them; until then they are code nobody can run.
- **Scalar dials.** Every single-number tuning constant is an `export let`
  with a getter and setter in `SCALAR_DIALS` (110 lines of boilerplate),
  because only its own module can reassign an export. Holding them in one
  object (`TUNE.FLOOR_HP_BASE`) would remove the table but touch every line
  that reads one.
- `PIECE_NAME` and `ROLE_NAME` in `data.ts` and `clearDiff` in
  `ForecastView.tsx` are unused; left for now because other sessions are
  working in those files.

## Working alongside other sessions

Sessions that will deploy are working in the same repository. Before a step,
check which files they touch and keep out of them, or wait for them to land
and rebase onto `main`. So far: the per-frame UI work owns `src/ui/`
(`TowerView`, `RoomView`, `Panel`, `ForecastView`, `Upgrades`) and
`scripts/bench.cjs`; the drop economy owns the gear and drop tables in
`data.ts`, the drop code in `gear.ts` and its tests.
