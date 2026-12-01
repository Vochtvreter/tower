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

- **Classes.** The **Knight** fights with sword and shield and leans on armor.
  The **Spellwright** casts from books: fragile, fast, hard-hitting.
- **Stats.** Health (you fall at 0), Armor (blocks `armor / (armor + 100)` of
  every hit), Power (damage per hit) and Speed (hits per second). Each level
  gives 3 points to spend; points can be moved around freely.
- **Skills.** Up to four slots, opening at levels 1, 3, 6 and 10. Skills fire
  on their own in battle.
- **Items.** Weapon, off hand, armor and trinket. Enemies, elites and chests
  drop items; gold from the climb upgrades them. Spare items can be sold.
- **The tower.** Each climb opens zoomed out on the whole tower, then zooms in
  on the room the climber is in. Toggle between the two views at any time.
- **Falling.** Defeat sends the climber back to the gate. Level, experience,
  gold and items are kept, and the next climb starts automatically.

Progress is saved in the browser (`localStorage`). The climb pauses while the
build screen is open. There is no offline progress yet.

## Code map

| Path | What it holds |
| --- | --- |
| `src/game/data.ts` | Classes, skills, items, enemies, the tower layout, tuning numbers |
| `src/game/sim.ts` | The simulation: combat, loot, levelling, death and restart, player actions |
| `src/game/bot.ts` | An autoplay bot used by the balance test |
| `src/store.ts` | Game loop, saving, screen and camera state |
| `src/ui/` | Screens (class select, tower select, climb, build) and pixel-art sprites |

The simulation is deterministic for a given seed and has no DOM dependencies,
so it runs headless in tests. `src/game/balance.test.ts` plays full games with
the bot and checks that a first clear takes a sensible amount of time.

## Not in the MVP

Towers II to IV are shown locked on the tower select screen but are not built.
Other things left out on purpose: offline progress, sound, a phone layout.
