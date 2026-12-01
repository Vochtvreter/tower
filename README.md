# Tower

An idle auto-battler about climbing a tower. Pick a climber, build their stats,
skills and items, and watch them fight upward room by room. When health hits 0
you fall back to the gate, keep everything you earned, and climb again stronger.

Two towers are playable, each 12 floors with a boss at the top: The Crooked
Spire, and The Twin Fangs, which opens once the Spire is cleared. Two classes.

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
- **Skills.** Up to four slots, opening at levels 1, 3, 6 and 10. Skills fire
  on their own in battle.
- **Items.** Weapon, off hand, armor and trinket, in four rarities. Climbers
  start with nothing equipped: gear drops from enemies (with a guarantee after
  a dry spell) or is bought at the gate. Rarer items
  roll more bonus stats. Hover any item to see its stats compared with what you
  wear; a green arrow marks an upgrade. Items can be equipped, upgraded with
  gold, or sold, one at a time or all the weaker ones at once.
- **The gate.** Every climb starts and ends at the gate. The shop is open there
  and restocks after each climb; it closes while you climb.
- **The towers.** The view zooms from the whole tower into the room the climber
  is in. Toggle between the two views at any time. The Twin Fangs is two
  spires joined by rope bridges; its spiders and serpents leave a poison that
  ignores armor and keeps hurting for a few seconds. Regen works against it.
  A deeper tower has tougher enemies, better loot and a shop stocked to match.
- **Falling.** Defeat sends the climber back to the gate. Level, experience,
  gold and items are kept, you are paid gold for the floor you reached
  (`10 x (floor - 1) x floor`, more for a full clear), and the next climb
  starts by itself after a short wait unless auto-climb is switched off.

**Pacing.** The first climbs end on floor 1. Levels and found gear carry the
climber a floor or two further every few climbs. Enemy strength grows by a
fixed factor per floor up to a knee and more gently after it, so the top of a
tower is a slope and not a wall: an efficient player clears the Spire in a bit
over two hours and the Fangs in about four more. A new tower starts fast (the
first climb gets several floors in) before it slows again.
`src/game/balance.test.ts` pins all of this down.

Progress is saved in the browser (`localStorage`); older saves are upgraded
when loaded. There is no offline progress yet.

## Code map

| Path | What it holds |
| --- | --- |
| `src/game/data.ts` | Classes, skills, items, enemies, the tower layout, tuning numbers |
| `src/game/sim.ts` | The simulation: combat, loot, item stats, the gate shop, rewards, player actions |
| `src/game/bot.ts` | An autoplay bot used by the balance test |
| `src/store.ts` | Game loop, saving, camera, tabs and tooltip state |
| `src/ui/` | The main screen (stage + management panel), class and tower screens, sprites |
| `src/ui/pixel.ts` | Doubles sprite resolution (Scale2x), adds shading and outlines |

The simulation is deterministic for a given seed and has no DOM dependencies,
so it runs headless in tests. `src/game/balance.test.ts` plays full games with
the bot and checks that a first clear takes a sensible amount of time.

## Not in the MVP

Towers III and IV are shown on the tower screen but are not built.
Other things left out on purpose: offline progress, sound, a phone layout.
