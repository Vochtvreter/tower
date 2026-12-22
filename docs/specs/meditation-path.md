# Meditation: the path

**Status: Built** (first written 2026-12-08; the tree added the same day; the
owner took every recommendation on the open questions and asked for it to be
built, and it was, the same day). Some checks are still to do (see "Checks").
Mockups: `docs/designs/meditation-planner/path.html` (open from disk).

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
  alike (luck cannot tell them apart by value), the second is named under
  the step as a hint, "or War Cry · alike · see the tree", which opens the
  tree (the owner's answer to question 7). Only the second best is named,
  and only at a real tie, so the path stays one line you can read.
- ~~**M15 (Should)** "Follow" on a fork weighs the steps after it again with
  the fork's upgrade instead.~~ Dropped (question 7): the tree is where
  alternatives live, and "Follow" is on its branches (M26).

### Following the path

- **M16 (Must)** The path is kept with the list (`kept` in
  `src/meditating.ts`, not in the save), with the climber as they were.
  Reopening meditation shows the view last used.
- **M17 (Must)** Reopened, the path ticks off the steps bought, in order, and
  lights the first one not bought (mockup frame 6, left). As built, its wait
  is counted from the last step done as weighed, not from the clock: the
  path cannot know how long the climber climbed since. `pathDone` in
  `optimize.ts` says how far along the climber is.
- **M18 (Must)** Off the path (something bought that the whole path does not
  hold), the path says what changed, marks the steps not done as maybe moved
  ("~", dimmed), and offers "Again from here" (mockup frame 6, right). It
  never quietly reweighs. As built, moving points is not off the path (they
  move freely; the point move is done when each stat has at least what it
  asked for), and buying a later step first is not either: the steps are
  ticked in order, so the earlier one stays lit.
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

**As built, M25:** the lit branch is the best over the span, but it is not
made the path on its own. The path is the best step by value, then the best
after it (M2, M3); the tree's best branch answers a different question (the
most gain held over 45 minutes), and the two can differ (a cheap step first
can hold more gain early). "Follow" on a branch makes it the path the
Upgrades window marks.

## Buying (2026-12-16)

The owner, on the idle audit's finding that every row of a big answer was a
trip to the Upgrades window: "We should be able to buy from the meditation
screen somehow", and "keep it free". Four mockups were shown
(`/mnt/project-files/meditation-buy/`); the owner picked **path first, then
the rest**. This replaces M1, M19, M20 and M28's "only suggests", and drops
M11 (the chart beside the path: the rows say the same).

- **B1 (Must)** The answer opens on the path. It is weighed as part of the
  meditation: at once when the search ends, while the screen is still
  replaying the search, and the screen waits for it only if it catches up
  first. Meditating stays free and asks nothing new.
- **B2 (Must)** The path's next step has Buy when the climber can pay for
  it, and one button buys every step that is ready, in the path's order
  (`stepPlans`, `buyReadySteps` in `src/meditating.ts`). Each step shows its
  price with the steps before it bought (a training is dearer after
  another). Bought in order, the path's figures stay exact. A step bought
  before its turn is ticked and never bought again, and one bought in part
  by hand (a tier raised without its ranks, some ranks of a bundle) is
  marked, priced and bought for what is left of it (`leftOf` in
  `src/game/upgrades.ts`), so the buttons end at the path's end and never
  past it.
- **B3 (Must)** Under the path, on the same screen, is everything else: the
  list's rows that the path does not hold, each weighed alone, with its
  price and Buy, sorted and narrowed as the list was. With no path (the boss
  goal, nothing surely better, woken early) the rows stand alone.
- **B4 (Must)** A press buys exactly what the row names, trainings included,
  all of it or nothing, by the game's own actions (`purchase` in
  `src/game/upgrades.ts`, held equal to `buyImagined` by a test). A level's
  point goes where the row says. Nothing is bought without a press.
- **B5 (Must)** An alteration takes two presses on the same button; between
  them its row says what it does, what it takes and that it is for good.
  "Buy the steps ready now" takes a second press when an alteration is among
  them.
- **B6 (Must)** A bought row stays where it stood, ticked. After a buy the
  other rows' prices and waits are worked out again from what is held, and
  a gain weighed alone before the buy is marked "~". A bundle of ranks partly
  bought another way says "changed since" and has no Buy.
- **B7 (Must)** Buying a row before the path is done is off the path (M18).
  A path walked to its end is done, not left: "Weigh the next steps"
  meditates again from the climber as they are.
- **B8 (Should)** A press on the rest of a row is Show, as before. The tree
  keeps Follow; a followed branch is bought as the path.
- **B9 (Must)** Held upright the path's rows take two lines (there were no
  portrait rules for them before), and a phone on its side starts the answer
  at the top.

Not done: buying from the tree's own cards; weighing the rows again in the
background after a buy (it is "Weigh again", one press, free).

## Design (as built)

### The search (`src/game/optimize.ts`)

One generator grows both: `searchTree(save, start, plan, { width })`, with
`width` 1 for the path and `TREE_WIDTH` for the tree.

1. The point move the list found, if it is surely better, is the trunk
   (`TreeResult.trunk`): every branch starts with it.
2. The first steps are the list's rows surely better than now, best by
   value first (`rowsOn` works their waits out again on the save with the
   points moved).
3. Branches grow a step at a time, breadth first, best first, so a later
   branch can join an earlier one. A tip's climber is a JSON copy of the
   save with its steps bought and paid (`buyImagined` in `upgrades.ts`)
   after earning the wait at the pace of the climber before it (`earn`,
   from that search's `income`). Each step is a full `searchUpgrades` on
   that copy, narrowed by M22 (`PATH_CARRY` 8 rows carried, plus the step
   just bought and every upgrade the search before did not weigh).
4. A search's steps say which save they play on (`SearchStep.save`), so
   the workers get the right climber; `playNow` honours it in tests.
5. Searches are kept by what was bought (`boughtKey`, any order), in a
   cache the path and the tree share: a tree weighed after the path reuses
   the path's steps.
6. A node that bought the same things as a node on another branch joins it
   (`TreeNode.joins`) and its branch ends. `finishTree` draws each branch's
   curve (a joined one goes on as the branch it joined), the area over the
   span and the best branch. It can be called at any time, so waking early
   keeps what was grown.

Following: `stepsOf(tree, branch)` lists a branch's steps (through a join),
and `pathDone` says how many are done and whether the climber is off the
path (M17, M18).

### Running it (`src/meditating.ts`)

One pool of forecast workers at a time (`openPool`) serves the list and
the path or tree. The path and tree are weighed from the kept answer
(`startPlanning`, on the save the list was weighed on), only while that
answer still fits the climber (`planProblem`). They are kept on `Kept`
(`path`, `tree`, `early`, `follow`, and the shared `cache`), not in the
save. `onPath()` is where the climber is on the path followed;
`nextOnPath()` is its next upgrade, which the Upgrades window marks
(`src/ui/PathMark.tsx`: beside the buy button, on a piece's tab, and beside
Train while a skill step still needs training). The tabs' time is guessed
from the list's own time (`planSeconds`, `PLAN_SHARE`).

### The screen (`src/ui/Meditation.tsx`)

`ui.meditation.view` is the List | Path | Tree switch, and `pick` the
tree's node said in full. `PathView` (rows `.med-prow`, a fork hint row,
the end's reason, `PathChart`), `TreeView` (nodes, edges and joins drawn
from the data, a sparkline, result and Follow a branch, a card for a picked
node) and `Weighing`, the screen while either is weighed.

Deviation from the mockup (frame 2): the weighing screen does not replay
the search with ghosts and the "Weighed" board. It names the branch and
step being weighed ("After Train ×2 → Unbroken?"), the steps before it, the
climbs imagined so far, and the steps as stages under a progress bar, with
"Wake ▸ path so far". A path's search is short, and its log would replay
several searches on different climbers that the board cannot set side by
side.

## Checks

Done (2026-12-08):

- Tests in `upgrades.test.ts` (paying an imagined upgrade equals buying it;
  earning what a climb brings) and `optimize.test.ts` (in a made-up world:
  the path takes the best step by value and weighs again with it bought;
  each step's wait counts what the steps before spent and is earned at the
  pace of the climber before; the tree grows the best first steps and joins
  branches that bought the same; a tree reuses the path's searches; the
  point move starts every branch; a path ends where nothing more is surely
  better; a joined branch is followed on; steps are ticked in order and
  buying off the path is noticed).
- Time, in this cloud container (four cores, three workers), Knight level 9
  at the Twin Fangs' gate, depth: the list shows in about 25 s (paced by
  `SHOW_SECONDS`), the path takes 6 to 9 s more, the tree 22 to 33 s more
  (with the path's searches reused). The tab guessed about 5 s and 20 s, so `PLAN_SHARE` went from 0.4 to 0.6.
- Look at 1420×800 and 1920×1080: the list with the tabs, weighing, the
  path (with alike hints and its end), the tree (with joins, when every step
  is paid for now), a picked node, Follow, the Upgrades window's marks
  (Character, Skills with Train, Gear and its tab), on the path after buying
  its first step, and off it after buying something else. No errors.

Still to do: the journeys check, the narrowing check, a phone profile,
1024×768, and a Spellwright on XP or gold, as planned below.

The checks as planned:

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

All answered (2026-12-08): the owner took every recommendation below.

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
- 2026-12-08: the owner took every recommendation on the open questions and
  asked for it to be built. Built: `searchTree` (path and tree from one
  generator), `buyImagined` and `earn`, the runner and the kept path and
  tree in `meditating.ts`, the List | Path | Tree views, the weighing screen
  and the Upgrades window's marks. Deviations are noted where they are
  (M14, M15, M17, M18, M25, the weighing screen). Measured and looked at as
  in "Checks"; the journeys check, the narrowing check and a phone profile
  are still to do.
