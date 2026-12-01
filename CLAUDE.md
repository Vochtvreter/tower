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

- The simulation in `src/game/` is DOM-free and repeatable for a given seed:
  all luck comes from `rand(g)`, never `Math.random()`. Keep it that way so it
  stays testable and forecasts stay stable. How much luck there is lives in the
  spread constants in `src/game/data.ts`. UI state lives in `src/store.ts`.
- Forecasts (`src/game/forecast.ts`) replay climbs on a JSON copy of the save
  in a web worker, so everything in the save and the run must stay plain data.
  A change to combat needs no forecast changes; a new way for a climb to end
  does (see `simulate`).
- Preact 11 does not add `px` to numeric inline styles. Use `css()` from
  `src/ui/css.ts` for inline style objects.
- Before pushing: `npm test` and `npm run build`, then look at the game in a
  browser (`npm run preview`), not just the tests.
