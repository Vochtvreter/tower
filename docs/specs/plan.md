# The farming plan

Status: Done (2026-12-20). The lasting rules are in `CLAUDE.md` ("The farming plan") and `README.md`.

## Why

The owner (2026-12-20): "in the camp, I want a plan function where I can plan steps. like farm x of this item, then
x of that item. And you can invest experience to unlock more steps. Start with 3 steps by default. build the design
first." Three layouts were shown (artifact "Farming plan designs",
https://claude.ai/artifact/NgZBPxyM5aHyksNxSJtV8o): A the route, B the trail, C the list. The owner picked **A, the
route**: step cards on the left, a picker on the right with each material of a tower, how many are held, how many an
hour of climbing there brings and how many the gear is short.

## Words

- **Plan**: the climber's list of steps (`c.plan`, `Plan` in `types.ts`).
- **Step**: what to farm (a material, gold or experience), how many, and the tower it is farmed in (`PlanStep`).
- **Slot**: room for one step. Three are free; more are bought with experience.
- **Following**: the plan steers the climbs. Set aside, it keeps its steps and does nothing.

## Requirements

- P1 (must) The plan is a page in Camp, last (after the owner's order: Alchemist, Pentagram, Timewarp, The Hunt), open once the alchemist is (`pageOpen('plan')`).
- P2 (must) A step is a thing and a count. Things are every material a tower's monsters, boss and chests give
  (`towerGives` in `gear.ts`), and gold and experience (`PLAN_GOLD`, `PLAN_XP`). Only open towers, never a summit.
- P3 (must) `PLAN_FREE_STEPS` (3) slots are free. The next costs `PLAN_STEP_PRICE` (half) of the climber's next
  level's experience (`xpToNext`, so `xpWorth` is in it), each after it `PLAN_STEP_GROWTH` (twice) the one before, up
  to `PLAN_MAX_STEPS` (8). Paid once, kept for good (`unlockStep`, `slotPrice`).
- P4 (must) The first step is worked on. It counts what is gained of its thing from when it came to the top, wherever
  it was gained; spending is not taken off (`countPlan`, called around every `step` and every leg of time away). When
  the count is reached the step goes, and the next starts from nothing. Moving a step to the top or off it, or
  removing the top step, starts the new top from nothing.
- P5 (must) While followed, the gate's rest sends the next climb to the first step's tower, and holds a climber
  who would move on (`planTower`, asked before `onwardTower`). With no step left the Farm / Progress switch rules as
  before.
- P6 (must) The plan plays only in the game itself (`g.away` set) and in time away. Forecasts, meditation, the bot
  and tests never follow it, so the pacing (`npm run pacing`, the mostly idle player) does not move.
- P7 (must) Time away follows it (owner's call, my recommendation, 2026-12-20): `payAbsence` splits the stretch at
  the point a trial run says the step is done (`payPlanned`, at most `PLAN_LEGS_MAX` legs, none under `PLAN_LEG_MIN`
  seconds), enters the next step's tower and pays the rest there. The trial's climbs pay the leg too: the same climber
  on the same dice (2026-12-22; they were played twice).
- P8 (should) The page shows each step's count, a live bar for the first, how long each will take at the forecast's
  rate there, and the whole plan's time; −/+ change a count, ▲▼ move a step, ✕ removes it. The picker suggests the
  count the gear is short, else a handful by rarity, or an hour's worth of gold or experience.
- P9 (should) A toast says when a step is done and what is next, and when the plan steers the climb to a tower.

## Checks

`src/game/plan.test.ts`: slot prices, what a step may take, counting and finishing, moving and removing, the gate
steered only with `g.away` set, a live climb sent to the step's tower, time away split into legs, and `repairPlan`.

## Progress log

- 2026-12-20: design (three layouts) shown; owner picked A. Built: `plan.ts`, `data/plan.ts` (family `plan`),
  `repairPlan` in `save.ts`, the gate in `sim.ts`, `payPlanned` in `absence.ts`, toasts in `store/loop.ts`, the page
  `src/ui/UpgradesPlan.tsx`, usage `plan` events. Known limits: a step finished while away gets no toast (the away
  notice shows what was gained); the hours shown are at the forecast's rate, not the away share.
