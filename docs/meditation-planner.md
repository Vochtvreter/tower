# Meditation as a planner: designs for "what to buy next"

The design work for turning meditation into the game's Monte Carlo planner:
it already finds where stat points go; this adds which upgrade to aim for
next, and the way to a goal. **Nothing here is built yet.** The mockups are in
`docs/designs/meditation-planner/` (open `index.html` from disk).

## Handoff (read this first after a context reset)

This file is the session's memory outside its context. Keep the status and the
decisions log below current with every step, and commit it with the step.

- Branch: `claude/meditation-optimization-calc-76xxn2`.
- Status (2026-12-07): designs drawn and sent to the owner. **Waiting on the
  owner's pick** (setup layout, results layout, which engines) before any code.
- Next: once the owner picks, write the build plan under "Build plan" below,
  then build in the order given there, one engine at a time, each with tests.
- Do not: apply anything for the player, use the balance bot's rule of thumb
  (`shop`, `manage`, `ORDER` in `bot.ts`) in the game, or add a price for
  meditation yet (the owner will invent one once it plays well).

## What the owner asked for (2026-12-07)

- Meditation "lets you optimize for many things"; stat redistribution is one.
  Also wanted: **which upgrades to target next** to reach a goal, like the
  community Monte Carlo calculators for Idle Obelisk Miner (archaeology and
  others), built into the game **under meditation**.
- Once it is liked and easy to use, **a cost will be invented for it** (not now).
- It is fine to trash the meditation UI if needed, but the owner **really likes
  it** and wants to **keep it, at least as the "calculating" screen**, with the
  setup and configuration done somewhere before it.
- **Designs first**, before implementing.
- Keep crucial data outside the session context (this file, committed).

## The reference: Idle Obelisk Miner's optimizers

Community calculators for that game (for example the Arch Optimizer,
github.com/lobogrande/IoM-Arch-Optimizer-Web, which runs fully in the browser
on web workers) offer three tools that map straight onto what this game can do:

| Their tool | What it does | Ours |
|---|---|---|
| Marginal ROI Analyzer | +1 to every stat and un-maxed upgrade, ranked by gain | **Weigh** (engine A) |
| Ascension Pathfinder | target level; simulates runs over time, auto-buying, plots a timeline | **Path** (engine B) |
| Progression Forecaster | target floor; "50% coin flip" and "90% safe" bounds, says why it fails | **Odds** (engine C, from B's runs) |

Patterns worth taking: rank by gain on the player's own goal, not by raw stat;
give a coin-flip and a safe figure, not one number; settle near-ties with a
second Monte Carlo pass (we already do: fresh dice for finalists).

## What binds the design (from CLAUDE.md)

- Meditation is **the one place the game looks for a build for the player**,
  free, at the gate; the climb waits while it is open. Its answer is a
  **suggestion**: nothing is applied; "Use these points" opens the Upgrades
  window. The panel shows, the Upgrades window changes.
- The search generators **only ask for climbs** (`Want`, `Why`) and never play
  one, so tests feed them made-up tallies. Every want says **why** it is
  played: that is what the screen puts into words.
- Forecasts replay climbs on a **JSON copy of the save** in web workers.
- The balance bot's rule of thumb (`shop` in `bot.ts`) must not be used by the
  UI. A path planner needs a buying policy; it must be meditation's own.
- Skills "are not forecast before they are bought, since it cannot be undone"
  (CLAUDE.md, Skills). **Weighing a skill rank or alteration in meditation
  changes this rule**: owner's call (open question 1).
- Do not add a single "gear score" or a pick-best to the game. A ranked list
  of upgrades for the player's own goal is a meditation answer, not a gear
  score; it must stay inside meditation.

## What there is to buy

Everything is bought in the Upgrades window. What each costs, and so what a
planner has to weigh:

| Upgrade | Paid with | Code |
|---|---|---|
| A level (growth in every stat + a point) | XP (`xpToNext`) | `levelUp`, `levelProblem` |
| Training (a skill point) | XP + gold (`trainCost`) | `train`, `trainProblem` |
| A skill rank (1 to 6, five skills) | a skill point | `rankUp`, `skillRankProblem` |
| An alteration (2 or 3 points) | skill points | `learn`, `learnProblem` |
| A gear line's rank (seven lines) | a material + gold, a rare at each new look | `buyRank`, `rankCost`, `rankProblem` |
| A reforge (three pieces, one a tower) | a boss drop | `reforge`, `reforgeProblem` |
| Stat points | free, move freely | `applyBuild` (what meditation does today) |

XP is a choice between levels and training; gold between training and gear;
materials come only from their tower (and stand in for earlier towers'
commons at `UP_PAY`). That is why "what next" is a real question.

## What it costs to think (measured 2026-12-07)

One seed, the bot's climber at each tower's door, node on one core:

| Tower | Knight: ms a forecast climb | Spellwright | Knight: CPU s to play the tower through (game min) | Spellwright |
|---|---|---|---|---|
| Crooked | 5.8 | 3.1 | 0.9 (94) | 0.7 (78) |
| Fangs | 16.8 | 12.5 | 1.3 (134) | 1.6 (167) |
| Beacon | 36 | 15.8 | 3.0 (305) | 2.6 (264) |
| Ziggurat | 61 | 17.9 | 4.3 (356) | 4.5 (342) |
| Needle | 88 | 16.7 | 3.7 (360, cut off) | 3.7 (360, cut off) |

So with five workers: weighing ~20 upgrades at ~40 climbs each is ~800
climbs, about a "Deep" meditation today (10 to 30 s late on). Playing whole
journeys to a goal (engine B) costs 1 to 5 CPU seconds each: 3 plans x 20
seeds is ~30 s on a desktop, which fits "Long". Phones are a few times slower.

## Engines

### A. Weigh: the next upgrade (marginal gain)

For every upgrade the climber can buy now or soon, play the next climb as if
it were bought (on a copy of the save, price ignored), on the same dice as the
climber's own build, and measure the gain on the goal. Then:

- **Gain**: the goal's figure with it, against without (rooms, XP a minute,
  gold a minute, a material a minute).
- **Wait**: minutes until it can be paid, from the climber's own income now
  (XP, gold and each material a minute, from the start build's climbs; needs
  drops in `Tally`). Zero if it can be paid now.
- **Worth**: gain per minute of waiting (plus the time to climb it back), the
  ROI column. Sorted by worth; gain and wait shown beside it.
- Optionally **re-weigh points** for the top 2 or 3 (a short `walkOnly`
  points search with the upgrade bought), since a new rank can move the best
  split. Costs more; a "Long" option.

Search shape: the same as the points search. Scan every candidate at 10
climbs, a closer look at the best 5 at 30, the top 3 and the start on fresh
dice at 80. `Why` gains `{ kind: 'upgrade'; up: Upgrade }`, read "What if Edge
went to rank 7?". Cheap, honest, and fits the screen as it is.

### B. Path: the way to a goal (journeys over time)

Play the climber forward in time, climb after climb, buying as a plan says,
until a goal is reached or a time limit, on many seeds. Each plan is a
**buying order**, meditation's own (not the bot's):

- "Gear first", "Levels first", "Skills first", "Even" (the cheapest wait
  first), and "Greedy" (the best of engine A at every gate: costly, so only a
  few seeds, or engine A on a coarse budget).
- Every plan re-places stat points the same way (the split meditation found,
  scaled as points come), so plans differ only in what they buy.

Answer: time to the goal for each plan (median, and the 90% safe figure), the
first five buys of the best plan with when each comes, and a forecast curve of
depth (or level) over time against "keep going as you are". Needs a goal with
an end ("clear floor 9 of the Beacon", "level 20", "Edge rank 12") and a
time limit. Costly; the screen's ghosts become whole journeys.

### C. Odds: will it get there?

From B's journeys (or from A's climbs for "this climb"): the chance to reach
the goal within 30 min, 1 h, 2 h; a coin-flip time (50%) and a safe time
(90%); and, when it fails, why (the floor most journeys stall on, and what
killed them: from `ends`). Free once B has run.

## UI designs (see `docs/designs/meditation-planner/index.html`)

Kept in every design: the terrace scene, the climber with closed eyes, the
vision while calculating (ghosts, "The build being tried", the weighed list
with its glow for how sure, the stages, "Wake · keep the best so far").

**Setup (before the eyes close)**, three options:

1. **S1 The intention sentence.** The present "Choices" panel, rewritten as
   one sentence the player fills in: "I want to [go deeper / earn XP / earn
   gold / gather a material / reach a target] in [tower], weighing [points,
   the next upgrade, the way there], [brief / deep / long]". Smallest change.
2. **S2 The intention scroll.** A full-stage setup before meditating, three
   columns: Goal (with targets: floor, level, a line's rank), What may change
   (toggles per kind: points, levels, training, skill ranks, alterations,
   gear lines, reforges; "save my gold" locks), How (depth, time limit for a
   path). The obelisk-calculator form, in the game's look.
3. **S3 Aim from the Upgrades window.** Every upgrade in the Upgrades window
   gets an "Aim here" mark; meditation opens with that target set ("Edge rank
   12: how soon, and what to buy on the way?"). Pairs with S1 or S2; the
   fastest way to set a target the player already wants.

**Calculating**: the present vision, unchanged in layout. The right column's
rows can be upgrades (an icon, a name, "+1 rank") as well as splits; the
thought over the head asks "What if Edge went to rank 7?"; the stages name
the engine's steps. For a path, the ghosts climb a timeline instead of the
tower (each ghost a journey, rising as time passes, stopping at the goal).

**Results**, three options:

1. **R1 The next buy.** A ranked list: upgrade, gain on the goal (with its
   glow), wait, worth. The top one is named in words: "Edge rank 7 next: in
   about 6 min, +0.8 rooms". "Show in Upgrades" opens it where it is bought.
2. **R2 The path.** A timeline across the stage: the buys as marks at the time
   each comes, the forecast curve against "as you are", the goal line, and
   the coin-flip and safe times. Plans compared below in one line each.
3. **R3 The odds.** Chance to reach the goal by time, as a bar per time
   (30 min, 1 h, 2 h, 4 h), with why it stalls when it does.

Recommended first: **S1 + S3, the present calculating screen, R1**, then B
and R2/R3 on top once R1 plays well.

## Open questions for the owner

1. May meditation weigh **skill ranks and alterations** (it means forecasting
   something that cannot be undone, which CLAUDE.md rules out today)? Or only
   gear, levels and training?
2. Which goals? Proposed: Deeper, XP, gold, a material, and targets (a floor,
   a level, a line's rank).
3. Should a path plan stop the climber when its goal is met
   (`docs/meditation-goals.md` proposes it), or only say so?
4. Is "worth" (gain a minute of waiting) the right single sort, or should the
   player pick "biggest gain" vs "soonest"?
5. One result screen with tabs (next buy / path / odds) or one at a time by
   the goal chosen?

## Decisions log

(Owner's answers and design choices, newest last, with the date.)

- 2026-12-07: designs drawn; waiting on the owner.

## Build plan

(Written once the owner picks.)
