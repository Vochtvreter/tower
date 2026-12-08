# Meditation: the path

**Status: Draft** (first written 2026-12-08; the tree added the same day). Mockups:
`docs/designs/meditation-planner/path.html` (open from disk).

## Why

The owner asked (2026-12-08): can meditation lay out the next few upgrades
in order, so you can follow a set path without meditating again after every
point?

Meditation's answer today is a list (`docs/meditation-planner.md`, "Round
2"). Every row is weighed **on its own** against the climber as they are
now. That is what lets the list be sorted three ways and stay true. It also
means the list cannot say what to buy *after* the first row. Once that row is
bought, the climber has changed, the other rows' gains and waits have moved,
and the honest thing to do is meditate again. Two rows can even need the
same gold (gap 2 in `docs/meditation-planner.md`).

The **path** answers the other question: given this goal, what are the next
few things to buy, in order, and when does each come? It is the "Engine B"
of the planner design, made small enough to build on the search we already
have.

## Words used here

- **The list**: the answer as built (`AnswerView` in `src/ui/Meditation.tsx`),
  every row on its own against the climber now.
- **The path**: up to `PATH_STEPS` steps, in the order to buy them. Each step
  is weighed on the climber with every earlier step **bought and paid**.
- **Step**: one row of the path. An upgrade (`Upgrade` in
  `src/game/upgrades.ts`), or the point move, which can only be step 1.
- **When**: minutes from now until a step can be bought, if the climber
  climbs here and buys each earlier step as soon as it can.
- **Fork**: a step where luck cannot tell the best upgrade from the next
  best (they are **alike**). The path follows the first and shows the
  second under it.
- **On / off the path**: after the path was weighed, the climber bought only
  its steps, in order (on), or bought something else or moved points (off).

## Requirements

### What the path is

- **M1 (Must)** The path is a second view of the same meditation answer, next
  to the list (a `List | Path` switch, mockup frame 1). Starting a meditation
  stays one choice (the goal). Nothing new is asked before it starts.
- **M2 (Must)** Step 1 of the path is the list's best row by value (`worth`).
  The path does not weigh step 1 again: the list already has.
- **M3 (Must)** Each later step is found by the same search as the list
  (`searchUpgrades` in `src/game/optimize.ts`), run on a copy of the save
  with every earlier step imagined bought **and paid** (M6). The step taken is
  that search's best row by value that is surely better than the climber at
  that point (`better`).
- **M4 (Must)** The path has at most `PATH_STEPS` steps (default 5). It
  stops early, and says why, when no row is surely better (all within luck),
  or the best row's wait is past `PATH_HORIZON` (default 120 minutes of
  climbing). Mockup frame 5.
- **M5 (Must)** The goal and the tower stay those of the list for the whole
  path. (For XP or gold, the tower that pays best can change as the climber
  grows. Open question 3.)

### Paying and waiting

- **M6 (Must)** A step is paid: its `costOf` is taken from what the climber
  holds (XP, gold, materials through `paidWith`, as buying does) before the
  next step is weighed. `imagine` stays as it is (it does not pay). Paying is
  a new function next to it, held equal to buying by a test, as `imagine` is.
- **M7 (Must)** **When** adds up. Step k can be bought at
  `when(k) = when(k-1) + waitFor(cost(k), held(k), income(k))`, where
  `held(k)` is what is left after step k-1 is paid, and `income(k)` is what
  a climb earns for the climber with steps 1 to k-1 bought. That income comes
  from the search's own first climbs on that climber (`incomeOf`), so it
  costs nothing extra. What is earned while waiting counts toward what is
  held: `held(k) = held(k-1) + income(k-1) × wait(k-1) − cost(k-1)`.
- **M8 (Must)** Several steps can be "now", when what is held pays for all of
  them. The screen shows each wait from now (mockup frame 3: "now, now, in 14
  min, in 27 min").

### Gains

- **M9 (Must)** Each step shows what it adds and what the climber is then,
  both as a share of the climber **now** ("+21% · +37%"), so the figures add
  up down the path. The "adds" figure is that step's gain over the climber
  with the earlier steps bought (the step's own search), on the same dice
  (`gainOver`).
- **M10 (Must)** A step's gain must be surely better than the climber
  before it (the list's own rule, `SURE`). A step is never shown as a figure
  the search is not sure of. If the last steps cannot be decided, the path is
  shorter (M4).
- **M11 (Should)** A chart beside the path shows the goal's figure over
  minutes: flat for the climber as they are, a step up at each step's
  **when** (mockup frame 3). It is the same data as the rows.

### Levels and points

- **M12 (Must)** A level step names where its point goes, as the list does
  ("Level 15 → Power / Speed"), weighed the same way (`levelPoints`). The
  path then climbs with that point placed.
- **M13 (Must)** The point move, if the list found one, is step 1 (it is free
  and now). Later steps do not move points again. (Open question 4.)

### Forks

- **M14 (Should)** When a step's best row and the next best by value are
  alike (luck cannot tell which gains more, after the last `STEPS` climbs),
  the second is shown under the step as a fork, with its own gain and when
  (mockup frame 4). Only the second best is shown, and only at a real tie,
  so the path stays one line you can read.
- **M15 (Should)** "Follow" on a fork weighs the steps after it again with
  the fork's upgrade instead, and replaces the rest of the path. The path
  never weighs both branches unless asked: a full tree grows too fast (three
  choices at each of three steps is already 27 searches).

### Following the path

- **M16 (Must)** The path is kept with the list (`kept` in
  `src/meditating.ts`, not in the save), with the climber as they were.
  Reopening meditation shows the view last used.
- **M17 (Must)** Reopened, the path ticks off the steps bought, in order, and
  lights the first one not bought, with its wait from now (mockup frame 6,
  left). `boughtSince` and `changedSince` already tell what was bought.
- **M18 (Must)** Off the path (something bought that is not the next step,
  or points moved), the path says what changed, marks the steps after it as
  maybe moved ("~", dimmed), and offers "Again from here" (mockup frame 6,
  right). It never quietly reweighs.
- **M19 (Must)** As everywhere in meditation, the path only suggests. "Show"
  opens the step in the Upgrades window; "Use" places the points. Nothing is
  bought for the player, and the balance bot's buying rules (`shop`, `ORDER`
  in `src/game/bot.ts`) are not used.

### Cost of thinking

- **M20 (Must)** The path is weighed only when asked (the Path tab), after
  the list. Its tab says roughly how long it will take before it is tapped
  ("≈ 40 s more").
- **M21 (Must)** The climb waits while the path is weighed, as it does for
  the list. Waking early keeps the steps finished so far (mockup frame 2).
- **M22 (Should)** Later steps weigh fewer upgrades. Step k weighs the
  `PATH_CARRY` (default 8) best rows by value from step k-1, plus every
  upgrade that step k-1 opened (the next rank of a line just bought, an
  alteration now affordable in points, the next level). A row judged
  "surely small" stays out. Measure what this misses before relying on it
  (see "Checks").

### The tree

The owner asked next (2026-12-08) for a tree view: branching paths for the
top options, side by side, and then (the same day) that it should cover
the next **5** best upgrades. Mockup frames 7 and 8.

- **M23 (Should)** A third view, `List | Path | Tree`. The tree starts from
  the climber now, then the point move if there is one (shared by every
  branch: it is free and now), then splits into the `TREE_WIDTH` (5, the
  owner's call) best first steps by value: the list's top five rows that
  are surely better than the climber now. When fewer than five are, the
  tree has fewer branches. Each first step grows into its own path, by
  M3 to M10, so every node is weighed with the steps before it on its own
  branch bought and paid.
- **M24 (Should)** **Joins.** Two branches whose climbers have bought the
  same things (the same levels and points, ranks, tiers, skill ranks and
  alterations) are the same climber from there on, only at a different
  time. The later one joins the earlier with a dashed line, and is not
  weighed again. In practice most branches are the same few upgrades in
  another order, so this keeps the tree as small as what is really
  different, and saves searches.
- **M25 (Should)** **Comparing branches.** Branches end at different times,
  so each is shown over the same span, `TREE_SPAN` (default 45 minutes, or
  the longest branch if shorter): a small chart of the goal's figure over
  time, set against the best branch's (dashed), where it ends ("+58%") and
  when ("by 34 min"). The best branch is the one with the most gain over
  that span, counted minute by minute (the area under its chart), so a
  branch that ends as high but starts slow comes second. That best branch
  is lit, and it is the path.
- **M26 (Should)** Steps go left to right in buying order, one column a
  step, each node with its icon, its name and when it comes. A tap on a
  node shows that step (when, adds, you then, what it costs) with Show,
  and dims the other branches. "Follow" on a branch (on its result or on a
  step's card) makes it the path, kept and ticked off as in M16 to M18.
- ~~**M27 (Could)** A bushier tree: also split each first step into its
  two best second steps.~~ Dropped (2026-12-08): with five first steps it
  would be ten branch ends, more than the stage can show legibly. Five
  wide, one step deep, is the tree.
- **M28 (Must)** The tree only suggests, as the path does (M19), is weighed
  only when asked, with its cost on its tab (M20), and keeps the branches
  finished so far when woken early (M21).

**What the tree costs.** One search at a node ranks every next step, so
branching itself is free: what costs is growing each branch. A tree of 5
branches of 4 steps is 5 × 3 = 15 searches after the list, fewer with joins
(the mockup needs 12: two of its five branches join the best one), against
4 for the path. With M22's narrowing, the guess is the tree takes about
three times the path (≈ 2 min on a desktop late on, more on a phone). To be
measured with the path ("Checks"). If it proves too slow, the later
branches can be weighed on fewer climbs, since they only need to show how
far behind the best they are.

## Proposed design

### The search

A new generator in `src/game/optimize.ts`:

```ts
export function* searchPath(save: Save, list: PlanResult, options: PathOptions): Generator<SearchStep, PathResult, Tally[]>
```

It takes the list's answer as step 1 and loops:

1. Copy the save, apply every step so far with `imagine` and pay it (the new
   `pay` in `src/game/upgrades.ts`, M6).
2. Work out the candidates (all of `upgradesOf`, narrowed by M22).
3. `yield*` a `searchUpgrades` on that copy, at a lower `scale` for later
   steps if measuring shows it holds (M22).
4. Take the best `better` row by `worth`. Note a fork if the next best is
   alike (M14). Add up `when` (M7). Stop on M4.

Like the list, the generator only asks for climbs. `src/meditating.ts` plays
them on its pool of forecast workers and logs every batch, so the
calculating screen replays the path's search the same way it replays the
list's. The tests can feed it made-up tallies, as `optimize.test.ts` does.

Each step's search plays on its own copy of the save, so the forecast
worker gets the copy with the earlier steps bought (`simulate`'s `save`).
That copy must stay plain data, as every forecast save does.

```ts
export interface PathStep {
  up: Upgrade | null;      // null: the point move
  points?: Points;         // the move, for step 1
  when: number;            // minutes from now
  adds: number; error: number; // the gain over the step before, in the goal's units
  figure: number;          // the goal's figure with this step bought
  fork?: { up: Upgrade; when: number; adds: number };
}
export interface PathResult { steps: PathStep[]; stop: 'steps' | 'luck' | 'horizon'; climbs: number }
```

### What it costs

From `docs/meditation-planner.md` ("What it costs to think"): one list
search in a late tower takes about 10 to 30 s on a desktop with five
workers. A path of five steps is four more searches. With M22's narrowing
(about 10 rows a step against 15 to 25 for the list) and the start's climbs
reused as income, the guess is two to three times the list's time. That
needs measuring (see "Checks") before the tab's "≈ 40 s more" can be
trusted. Phones are a few times slower, which is why the path is asked for
and not weighed every time (M20).

### The screen

All of it in `src/ui/Meditation.tsx`, next to `AnswerView`:

- `ui.meditation.view: 'list' | 'path'` in the store, set through `act()`.
- A `PathView` with one row a step (`.med-prow`): a node on a line, the
  icon, the name (the list's `upText`), **when** (the list's clock), the
  gain bar (the whole bar is "you then", its lit end what the step adds),
  and Show / Use.
- The chart (M11) as one small inline SVG, drawn with the page. It changes
  only with the answer, so it is part of the held answer, not a per-frame
  part.
- The calculating screen keeps its look. Its stage strip names the steps
  ("List ✓ · Step 2 ✓ · Step 3 · …") and the vision asks "After Second
  Wind 3?" (mockup frame 2), from a new `Why` kind, `{ kind: 'step'; n }`.

Words: as few as the list uses, with the explanations in tips (the owner's
rule). The foot reads "Each step weighed with the steps before it bought
and paid".

## Checks

- **Pay equals buying**: a test imagines and pays each kind of upgrade on a
  save, buys it for real on another, and compares the two (as the test for
  `imagine` does).
- **When adds up**: tests with made-up tallies and incomes for M7 and M8
  (two steps paid now, a third that waits for what both spent).
- **The path is honest**: on the bot's Knight in the Beacon (depth) and
  Spellwright in the Fangs (XP), play the path's steps as real journeys
  (buy each when it says, on 40 seeds) and compare the figure reached and
  the minutes taken with what the path said. Record the figures here.
- **M22 misses little**: on the same saves, weigh steps 2 to 5 with every
  upgrade and with the narrowed set, and record how often the step taken
  differs and by how much.
- **Time**: how long a five-step path takes on the desktop and a phone
  profile (4x CPU throttle), for the tab's estimate.
- **Look**: the path at 1420×800, 1920×1080 and 1024×768, with the
  fullest case (five steps and a fork), with bot saves of both classes.

## Open questions for the owner

1. **How many steps?** Recommended: 5, cut short when luck cannot tell (M4).
   More steps take longer to think about and are less sure.
2. **Forks or a plain line?** Recommended: forks only at a real tie, with
   "Follow" (M14, M15). A plain line is simpler but hides a real choice. A
   full tree costs too much and reads badly.
3. **Change tower along the path (XP and gold)?** Recommended: no, the path
   stays in the list's tower (M5), and the path says "meditate again" at its
   end. Changing tower mid-path would mean weighing every tower at every
   step.
4. **Move points again along the path?** Recommended: no (M13). Each level
   step already says where its point goes. A full points search at each step
   doubles the cost, and moving points back and forth is not a path anyone
   wants to follow.
5. **Show the next step outside meditation?** For example a small "next on
   your path" mark on that item in the Upgrades window. Recommended: yes, in
   the Upgrades window only (it is where buying happens); nothing on the
   main panel, which shows the climber and has no build controls
   (`CLAUDE.md`). Not in the mockups yet.
6. **Which sort picks each step?** Recommended: best value only (gain for
   each minute waited). A path picked by "biggest" waits a long time for
   its first step; one picked by "soonest" buys small things.
7. **Tree and forks.** With a tree, the path's forks (M14, M15) say much
   the same thing. Recommended: keep the forks in the path only as a hint
   ("Unbroken is alike: see the tree"), and let the tree be where
   alternatives live.
8. **What "best branch" means.** Recommended: the most gain over the span,
   minute by minute (M25), which rewards gains that come early. The
   alternative, the highest figure at the end of the span, calls a slow
   start and a quick one equal.

## Progress log

- 2026-12-08: draft spec and mockups (`path.html`: the switch on the list,
  calculating, the path, a fork, a short XP path, on and off the path, and
  1920×1080). The numbers in the mockups are made up, not measured. Waiting
  on the owner's answers.
- 2026-12-08: the owner asked for a tree view of the top options. Added
  M23 to M28, "What the tree costs" and questions 7 to 9; mockup frames 7
  to 9 (the tree, a bushier tree, one step looked at), and the `Tree` tab on
  the list and path frames. Still waiting on the owner's answers.
- 2026-12-08: owner: the tree covers the next 5 best upgrades. `TREE_WIDTH`
  is 5; the bushier tree (M27) is dropped, as ten branch ends would not
  read; the cost is redone (about 12 to 15 searches); question 7 answered
  and removed. Mockups: the tree redrawn with five branches (two join the
  best), the bushy frame removed.
