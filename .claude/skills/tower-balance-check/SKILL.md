---
name: "tower-balance-check"
description: "Use for any Tower balance, pacing or number change: simulate progression before and after, compare against main, and report measured effects."
---

# Balance check by simulation (The Tower)

## Principles the owner set
- Always small steps of power to work on; being away must never skip chunks of the game.
- Game is slowed and numbers squished: smaller numbers, slower visible action, same pacing. Don't reintroduce huge numbers (Blood Moon uses MOON_SLOW).
- Keystones help, they don't hard-unlock bosses.
- Beating the final boss ends the game for now.

## Steps
1. Read the relevant memory notes first (retune.md, retune-damage.md, slowdown.md, blood-moon-slowing.md, unsealed-phases.md) and reuse existing fit scripts rather than writing new ones.
2. Run the bot/progression sim on main to get a baseline: time to each tower and boss, gold/XP curves, deaths, idle vs active.
3. Apply the change and rerun with the same seeds.
4. Compare: per-stage time, power steps between upgrades (no long flat stretches), away-time effect, and any overflow (crit/haste caps).
5. Plot before/after progression graphs and save them under `/mnt/project-files/<topic>/`.
6. For a change that can move how long anything takes, run `npm run pacing` (the pacing function, docs/specs/pacing-function.md): no new miss, no known miss worse. Move the game onto the curve, never the curve onto the game.
7. Report the measured differences in plain numbers, and name what the sim cannot show (feel, real player choices).