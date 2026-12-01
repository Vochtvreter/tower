# Tower

Idle auto-battler. Vite + TypeScript + Preact. See README.md for how it plays
and where the code lives.

## Commands

- `npm run dev` / `npm run build` / `npm test` / `npm run typecheck`

## Deploying

Pushing to `main` deploys to GitHub Pages: https://vochtvreter.github.io/tower/

**Always validate the live site after a deploy. A green workflow is not enough.**
The owner asked for this after a deploy that reported success while the site
was serving a broken page.

1. Wait for the "Deploy to GitHub Pages" run for the pushed commit to finish.
   Its last step checks that the live site serves the new build.
2. Then load the real site in a browser and play the first steps:
   `node scripts/check-live.cjs` (needs Playwright; fails on any failed
   request, console error or missing screen).
3. Report what the check showed. If the live site cannot be reached from the
   session, say so plainly instead of assuming the deploy worked.

Known trap: if Settings > Pages > Source is "Deploy from a branch", GitHub also
publishes the raw repository on every push and races the workflow. The raw
copy shows a blank page with a 404 for `/src/main.tsx`. Source must be
"GitHub Actions".

## Conventions

- The simulation in `src/game/` is deterministic and DOM-free; keep it that way
  so it stays testable. UI state lives in `src/store.ts`.
- Preact 11 does not add `px` to numeric inline styles. Use `css()` from
  `src/ui/css.ts` for inline style objects.
- Class animations: the simulation only reports what happened (`run.acts`, one
  entry per move). How it looks is CSS in `src/heroes.css`, keyed off the class
  name and the `data-act` attribute on `HeroSprite`, plus a one-shot effect in
  `ClassFx.tsx`. A new skill needs an `ActKind`, a pose and an effect for its
  class. Divide move durations by `--gs` so they keep up with the game speed.
- Enemy animations work the same way from what the simulation already exposes:
  `enemyAttackSeq` and `enemyHurtSeq` replay the attack and flinch, the wind-up
  shows while `enemy.timer` is nearly out, `run.dying` plays the death. Looks
  are CSS in `src/foes.css` keyed off the enemy type on `FoeSprite`; the effect
  on the climber is in `FoeFx.tsx`. A new enemy needs its art split into parts
  (`FOE_PARTS` in `sprites.tsx`) and a block in `foes.css`. In that file,
  wind-up rules must come after attack rules.
- Before pushing: `npm test` and `npm run build`, then look at the game in a
  browser (`npm run preview`), not just the tests.
