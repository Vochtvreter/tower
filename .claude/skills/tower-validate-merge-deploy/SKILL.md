---
name: "tower-validate-merge-deploy"
description: "Use when a Tower PR is finished: validate it, merge to main, check the deploy and live site, then report honestly to the owner."
---

# Validate, merge, deploy (The Tower)

The owner never reviews diffs by hand and has said: "never ask, only validate and if confirmed through validation, you can merge to main". No go/no-go cards for merges.

## Steps
1. Rebase or merge main into the branch; resolve conflicts.
2. Run the test suite and type check. Any failure stops the merge.
3. If the save format changed, confirm the save version was bumped and an old save loads (migration path).
4. Run the game in a headless browser at desktop, phone portrait and phone landscape sizes; screenshot the changed screens and look at them.
5. For balance changes, run the progression/sim scripts and compare key figures against main.
6. Merge to main, wait for the GitHub Pages deploy, then run check-live.cjs against vochtvreter.github.io and look at the changed screen live.
7. Update project memory with what shipped (PR number, save version, owner calls).

## Report
One short post: what changed for the player, what was verified (tests, sizes, live check), and plainly what was NOT verified (real devices, Safari, zoom, specific fights). Never write "waiting for your review".

If auto mode blocks the merge, ask the coordinator to attach the owner's standing merge message rather than asking the owner.