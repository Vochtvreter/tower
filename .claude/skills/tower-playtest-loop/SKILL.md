---
name: "tower-playtest-loop"
description: "Use when the owner asks for a playtest of The Tower or a part of it: simulated player profiles play, experts triage, devs fix, replay until feedback is mostly positive."
---

# Simulated playtest loop (The Tower)

Owner's goal: several player profiles play and report to an overseer; a QA team of experts checks which feedback is valid and hands tasks to devs; fixes go back to the players; loop until feedback is mostly or only positive. Systems with consistently negative feedback get reworked.

## Harness
- `/mnt/project-files/playtest/harness/` (driver.cjs + pt.cjs Playwright client, personas, PLAYER_BRIEF) for phase one; `/mnt/project-files/playtest/bloodmoon/harness/` (personas.json, pt-saves) for set two.
- Late-game starts come from bot-made saves (`/mnt/project-files/idle-audit/saves/` or pt-saves), not debug toggles.

## Steps
1. Branch off main; all fixes stay on that branch until validated.
2. Round: ~8 personas (casual, min-maxer, idle-away, phone-only, completionist, etc.) play via the harness, each scoring 1-5 on UX, balance, pacing, art, layout, idle-away, and overall, with concrete notes.
3. Triage: ~6 expert reviewers (idle design, UX, balance, art, performance, QA) judge validity, merge duplicates, rank.
4. Dev round: fix the valid items; balance changes go through tower-balance-check.
5. Replay with the same personas; compare scores per category. Usually ~3 rounds; stop when most personas score 4+.
6. Save each round's report in `playtest/<topic>/roundN/` and a final report with scores, changes, and open owner calls.
7. Merge via tower-validate-merge-deploy. Bring only genuine design choices to the owner, with options and a recommendation.

Respect owner decisions in CLAUDE.md and project memory (e.g. meditation stays free; away time must not skip chunks of the game).