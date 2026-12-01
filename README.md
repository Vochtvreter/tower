# Tower

An idle auto-battler about climbing a tower. Pick a climber, build their stats,
skills and items, and watch them fight upward room by room. When health hits 0
you fall back to the gate, keep everything you earned, and climb again stronger.

This is the MVP: one tower (The Crooked Spire, 12 floors) and two classes.

## Run it

```sh
npm install
npm run dev      # play at the printed local address
npm test         # game rules + balance checks
npm run build    # type-check and build to dist/
```

## Play it online

Every push to `main` runs the tests, builds the game and publishes it to
GitHub Pages: <https://vochtvreter.github.io/tower/>

The workflow is `.github/workflows/pages.yml`. It needs Pages switched on once
in the repository: **Settings → Pages → Build and deployment → Source: GitHub
Actions**.

## How it plays

Everything happens on one screen: the tower on the left, your climber's build,
items and the shop in the panel on the right. The climb keeps running while you
manage things.

- **Classes.** The **Knight** fights with sword and shield and leans on armor.
  The **Spellwright** casts from books: fragile, fast, hard-hitting.
- **Stats.** Health (you fall at 0), Armor (blocks `armor / (armor + 100)` of
  every hit), Power (damage per hit) and Speed (hits per second). Each level
  gives 3 points to spend; points can be moved around freely. Items can also
  grant Crit (chance to deal double damage) and Regen (health per second).
- **Luck.** No two climbs go the same way. Every hit lands for 70% to 130% of
  its usual damage, each enemy rolls its own health and power (70% to 130%)
  when it appears, and one enemy hit in ten is a heavy blow for 75% more. A
  tough boss or a soft one can decide a climb, so a build has odds of getting
  somewhere, not a fixed end point.
- **Skills.** Up to four slots, opening at levels 1, 3, 6 and 10. Skills fire
  on their own in battle.
- **Items.** Weapon, off hand, armor and trinket, in four rarities. Rarer items
  roll more bonus stats. Hover any item to see its stats compared with what you
  wear; a green arrow marks an upgrade. Items can be equipped, upgraded with
  gold, or sold, one at a time or all the weaker ones at once.
- **Forecast.** The line under your stats shows what the build you have right
  now is likely to do on its next climb: where it ends, how long it takes and
  the gold it earns per minute. It is an average of climbs played ahead of
  time on a copy of your save, and it updates whenever your build changes,
  with the change since your last edit next to each figure. A `≈` means the
  change is smaller than the luck between one climb and the next.
- **Build planner.** The Plan button on the forecast line opens a window for
  trying things out without changing anything: move stat points, switch
  skills, and try on anything you wear, carry or could buy. It simulates 100,
  500 or 1,000 runs for your current build and for the plan and shows them
  side by side: how often each clears the tower, where the runs ended room by
  room, the average run, climb time and gold per minute, plus the resulting
  stats. Plans can be kept to compare with one another, and Apply puts the
  chosen one on, buying its shop items if the shop is open. The climb keeps
  running while the window is open.
- **The gate.** Every climb starts and ends at the gate. The shop is open there
  and restocks after each climb; it closes while you climb.
- **The tower.** The view zooms from the whole tower into the room the climber
  is in. Toggle between the two views at any time.
- **Falling.** Defeat sends the climber back to the gate. Level, experience,
  gold and items are kept, you are paid gold for the floor you reached
  (`10 x (floor - 1) x floor`, more for a full clear), and the next climb
  starts by itself after a short wait unless auto-climb is switched off.

Progress is saved in the browser (`localStorage`); older saves are upgraded
when loaded. There is no offline progress yet.

## Code map

| Path | What it holds |
| --- | --- |
| `src/game/data.ts` | Classes, skills, items, enemies, the tower layout, tuning numbers |
| `src/game/sim.ts` | The simulation: combat, loot, item stats, the gate shop, rewards, player actions |
| `src/game/bot.ts` | An autoplay bot used by the balance test |
| `src/game/forecast.ts` | Forecasts: plays climbs ahead of time on a copy of the save and averages them |
| `src/store.ts` | Game loop, saving, camera, tabs and tooltip state |
| `src/forecasting.ts` | Asks for forecasts, keeps the answers and refines them; the climbs run in `src/forecast.worker.ts` |
| `src/ui/Planner.tsx` | The build planner window; the draft it edits lives in `ui.planner` in the store |
| `src/ui/` | The main screen (stage + management panel), class and tower screens, sprites |
| `src/ui/pixel.ts` | Doubles sprite resolution (Scale2x), adds shading and outlines |

The simulation draws all its luck from a seeded generator, so it is repeatable
for a given seed, and it has no DOM dependencies,
so it runs headless in tests. `src/game/balance.test.ts` plays full games with
the bot and checks that a first clear takes a sensible amount of time.

## Not in the MVP

Towers II to IV are shown locked on the tower select screen but are not built.
Other things left out on purpose: offline progress, sound, a phone layout.
