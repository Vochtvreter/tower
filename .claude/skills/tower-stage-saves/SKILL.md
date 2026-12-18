---
name: "tower-stage-saves"
description: "Use when work on The Tower needs a save at a specific game stage (late towers, Blood Moon, ending): make or reuse bot-played saves instead of adding debug skips."
---

# Stage saves by bot play (The Tower)

No debug toggles or cheat code in the game. Late-game states come from a bot that plays the real game.

## Existing saves
- `/mnt/project-files/idle-audit/saves/`: 57 bot saves, three classes, 19 stages from first fight to the ending. They migrate to newer save versions on load.
- Blood Moon door saves: `/mnt/project-files/playtest/bloodmoon/harness/pt-saves` (at the win and each blood door, firsts set, newClear cleared).

## Making new ones
1. Use `/mnt/project-files/idle-audit/scripts/saves.ts` (autoplay per tower, autohunt, set two, autofinal) built to .cjs; keep the seed fixed.
2. Save at the stage needed; record class, stage, game hours and save version in the filename or a sidecar note.
3. Load into a browser via localStorage, with `?notrack`.
4. If the save version changed, confirm old saves still load before relying on them; regenerate if migration fails.

## Use
Screenshots, UI sweeps, playtests, balance checks and audits should all start from these, so results are comparable across work.