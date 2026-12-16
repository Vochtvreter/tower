# Meditation as a planner: designs for "what to buy next"

The design work for turning meditation into the game's Monte Carlo planner:
it already finds where stat points go; this adds which upgrade to aim for
next, and the way to a goal. **The simple version is built** (2026-12-07,
build plan below); the aims, paths and odds are not. The mockups are in
`docs/designs/meditation-planner/` (open `index.html` from disk).

## Handoff (read this first after a context reset)

This file is the session's memory outside its context. Keep the status and the
decisions log below current with every step, and commit it with the step.

- Branch: `claude/meditation-optimization-calc-76xxn2`.
- Status (2026-12-07): owner answered the audits (see the decisions log):
  **a simple version first**. Mockups redrawn for it (section "The simple
  version"): setup with a "More choices" column, calculating, the answer, the
  kept answer, six states, and two more stage sizes; the aim, the path and
  the odds are kept as "Later". Question 1 answered: meditation weighs every
  upgrade, skills included (CLAUDE.md updated). Build plan written below.
- 2026-12-07 later: the owner **accepted the simple mockups** (provisional)
  and asked for two new stat points, **wisdom and luck**: designed and
  measured in `docs/wisdom-luck.md` (a bonus that tapers and stops at a third
  of the points, so a dump never wins). Being built first, since meditation
  must weigh them; then the build plan below.
- Wisdom and luck are in (save version 13, Character page rows, meditation
  moves the goal's own one, `npm run balance` checks no dump wins). Build
  step 1 (drops in forecasts) came with them.
- **Built (2026-12-07): the simple version, steps 1 to 9.** Meditation weighs
  the points and every upgrade (level, gear ranks, tiers, skill ranks and
  alterations with their training) for a goal, shows the answer (the upgrade
  worth the most, the points, every upgrade a row a tap into the Upgrades
  window) and keeps it. Looked at in the browser at 1420x800, 1920x1080 and
  4:3 with bot saves (Knight in the Beacon, Spellwright in the Fangs, Knight at
  level 2). Next, when the owner asks: the "Later" frames (aims, paths, odds),
  or a price for meditation. Points in `Points`/`Build` are
  `Record<PointId, number>` (six keys).
- Before writing code: merge `main` (f7ee6fb or later). Another session
  refactored it: `sim.ts` split into `run.ts`, `combat.ts`, `moves.ts`,
  `actions.ts` (`sim.ts` still re-exports them); `<Sprite>` moved to
  `src/ui/Sprite.tsx`; `src/architecture.test.ts` enforces layers (no import
  cycles, `src/game` imports nothing outside itself, code outside it imports
  only sim/data/types/forecast/optimize/tuning); rules in
  `docs/refactoring.md`. Since 59cf82d `src/game/data.ts` is split into
  `src/game/data/` (classes, skills, gear, enemies, rules, towers, dials;
  `data.ts` re-exports all): edit the matching module, and a new `export let`
  tuning number needs an entry in that module's `*_DIALS`. Since ccb358d
  `src/store.ts` is split into `src/store/` (`state.ts` holds `ui`, with
  `ui.meditation`, `game` and `settings`; the meditation wait is in
  `advance` in `loop.ts`; also `redraw`, `saving` (`act`), `tips`, `camera`,
  `upgrades`, `actions`). Code outside `src/store/` imports only from
  `store.ts`, a test checks it, so add new names to its export list.
- **Round 2 (2026-12-07, after the merge to main): the shopping list.** The
  owner found the setup and the answer hard to read. Redesigned as a shopping
  list (section "Round 2"; mockups in
  `docs/designs/meditation-planner/shopping-list.html`). **Built
  (2026-12-07)** after the owner's call that the goal is the only choice (no
  "⋯ More": the climber as they are, everything weighed), with the list
  narrowed by kind on the answer. Looked at with bot saves at 1420x800,
  1920x1080 and 1024x768, all three goals. Next, when the owner asks: aiming
  at a specific upgrade.
- 2026-12-08: the owner asked for a path (the next few upgrades in order, to
  follow without meditating after each). Drafted as its own spec,
  `docs/specs/meditation-path.md`, with mockups in `path.html` here: a small
  Engine B built on `searchUpgrades`, each step weighed with the ones before
  it bought and paid.
- 2026-12-08: the path and the tree are built (`searchTree` in
  `optimize.ts`; List | Path | Tree on the answer; the Upgrades window marks
  the path's next step). What was built and what is still to check is in
  the spec.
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
- Meditation may imagine **any upgrade, skill ranks and alterations
  included** (owner, 2026-12-07; CLAUDE.md's Skills rule now says so).
  Imagining is not buying: the player still buys in the Upgrades window.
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
| A piece's tier (three pieces, one a tower; was the reforge) | boss drops (`TIER_BOSS`) | `tierUp`, `tierProblem` |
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

## The simple version (the first to build, agreed 2026-12-07)

What the mockups now show (`docs/designs/meditation-planner/index.html`,
frames 1 to 7). Engine A only, plus the points search as today.

- **Setup**: one panel. *For* (Deeper, XP/min, Gold/min: the goal, set here
  only), *In* (the open towers), *Weigh* (tiles: Points, Level, Gear,
  Skills, Reforge, each with what is ready: "13", "ready", "2 ready", "4 min";
  off and dim when nothing can be had, with what it needs), the depth (Brief,
  Deep, Long) and "Close eyes ≈ 25 s". "More choices" opens a column beside
  the panel (the button does not move): keep gold or rares unspent, which gear
  lines and which skills may be weighed.
- **Calculating**: the present screen. The question is the upgrade ("Edge
  7?"), with F7.1 → F7.9 under it; the sentences that explained the ghosts
  and the glow are in tips ("?").
- **Answer**: the top upgrade big (icon, name, F7.1 → F7.9, a "now" or wait
  tag), buttons Show (opens it in the Upgrades window), Again, Rise; a points
  strip (Health −2 · Power +2, F7.9 → F8.2, Use); the list, one row an
  upgrade and one tap: icon, name, where the climb ends (glow = how sure, a
  blue tick where it ends now), wait, worth (dots against the best), ›.
  Sorted by worth only.
- **Kept answer**: reopening meditation shows the last answer: "Last
  meditation · 12 min ago", "Since: Edge 7 · Level 15", bought rows ticked
  and struck, the rest marked "~" and faded; Again leads.
- **States**: nothing beats now; nothing ready soon (the list with long waits
  and needs); too early (level 1, nothing to weigh: "Close eyes" off, "Climb
  first: nothing to weigh yet."); woken early (wider glows, "Woken early · 380
  climbs"); cannot imagine here (no workers); nothing left to buy (points only).
- **Sizes**: 1420x800 (and phones, at about half: rows are the tap areas),
  1669x939 (a 1920x1080 window: every row shows), 1422x1066 (4:3: the panel
  centred, the scene's pixels 6 instead of 4, as `SceneCanvas` does).
- **Words**: no paragraphs on screen; every chip, tile, header and "?" has a
  tip (`tipProps`) that holds the sentence. Tap areas: nothing tappable under
  56 design px; whole rows are tap targets.
- Skills: training is weighed together with what it buys, a rank ("Train →
  Cleave 4") or an alteration ("Train ×2 → Rend"); with points already in
  hand there is no training in the row ("Cleave 4", now).

Later (kept as frames under "Later"): S3 aims, R2 paths, R3 odds, and the
feature audit's gaps.

## UI designs, first round (see "Later" in the mockups)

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

## UX/UI audit of the mockups (2026-12-07)

Keyboard navigation left out, as the owner asked.

### Fixed in the mockups

- **Wrong fact:** "26 stat points" at level 14; a level gives one point
  (`POINTS_PER_LEVEL` 1), so 13.
- **Made-up floor names** in the tower vision and the odds: now the Beacon's
  real ones (F8 is The Undertow, an elite room; there is no boss on F8).
- **S2:** the presets callout covered the presets; the first column's goals
  were underlined across the whole column; "what may change" mixed the toggle
  with its currency ("Free", "Off", "Can't undo" in one column). Now: the
  toggle first, then the icon, the name, and what it costs as a note.
- **S3:** the Upgrades sketch was hidden under the scene; callouts covered
  rows and text. Its empty half now shows the aim on the main screen's panel
  (what is in hand against what the aim needs).
- **C:** the stage names ran together and were unreadable over the carpet:
  shorter names (Yours, Each one, Closer, Points, Make sure) on a dark
  backdrop. The weighed list sat on the moon: a haze behind it, as the
  choices have. A script error (`top` is a browser global) had blanked the
  tower vision's floors.
- **R1:** the "Show" links were 10px and hard to hit; the gain glow ran under
  its number; the worth dots did not follow the figures (now computed: gain
  over the wait plus a climb, against the best); "a Beacon Lens" wrapped in
  the wait column.
- **R2:** buy labels overlapped each other; the callout covered the curve; the
  plan's own line had no name.
- **R3:** only one of the two series had its percentage; now drawn for the
  Spellwright in her colours (every other frame is the Knight).

### Findings for the design (not fixed: they need a decision)

High:

1. **Training contradicts "Skills off".** S1 and S2 leave skills out
   ("can't be undone"), yet R1 and C rank "Train, then Cleave rank 4". A skill
   point does nothing until it is spent, so training can only be weighed
   together with what it buys: weighing training means forecasting a skill.
   Either open question 1 is answered yes, or training leaves the list.
2. **The answer is lost on the way to the Upgrades window.** Today "Use these
   points" calls `riseFromMeditation`, which drops the meditation. With a
   ranked list the player will want to buy the first, come back and look at
   the second. Keep the last answer: reopening meditation shows it, marked
   "made before you bought Edge 7" once the save has moved on.
3. **Too many words for one idea.** Goal, intention, aim, target; weigh,
   worth, gain. Proposed glossary for the UI: *What for* (the goal), *Aim* (a
   goal with an end), *Gain*, *Wait*, *Worth*. "Intention" and "target" stay out
   of the game's words.
4. **Mixed units.** Floors (F7.6), "+0.8 rooms" and minutes on one screen.
   Floors here have 1 to 4 rooms, so "a room" is not a steady unit to a
   player. Proposed: say where it gets (F7.1 → F7.9) and draw the gain as the
   glow bar, without the word "rooms".

Medium:

5. **Tap targets.** Close, Show, the sort words and the pills are 11 to 22px
   text. The game is played on touch (tips open on a tap), so every control
   needs a hit area of about 44px, padded where the text is small.
6. **S1 sets the goal in two places** (the "go deeper" pill and the "Go deeper
   means" row). The row should read as the pill's second half, worded for the
   goal picked ("Experience means: a minute / until level 20").
7. **S2 is dense** (some thirty controls). It fails "easy to use" as the first
   screen; keep it only as a "More choices" fold under S1.
8. **The worth dots are relative** to the best in the list; say so, or show
   worth as a plain figure on tap. An upgrade that needs a boss drop or a
   material from another tower has no wait to divide by: show where it drops
   ("only in the Fangs") instead of a dash.
9. **R2's labels crowd** where buys come close together (most in the first
   20 minutes). Cluster them ("3 buys") with a tap to open.
10. **Stale answers.** Every answer should carry what it was made on (level,
    points, ranks) and say when that no longer holds.

Low:

11. **Small pixel labels** (#7d76a6 at 11px) over the scene are near the edge
    of readable; keep them on hazed areas only.
12. **Final stage words must fit** five stages at 11px in about 520px.
13. **States not drawn:** nothing affordable within the look-ahead, everything
    at its top, level 1 (no points), woken early, failed (no workers).
14. **One stage size only.** Drawn at 1420x800; `stage.ts` lays out other
    windows. R1's six-column table needs a narrow form (name and gain on one
    line, wait and worth under it).

## Feature audit: do the requirements cover the ask? (2026-12-07)

| What was asked | Covered by | Verdict |
|---|---|---|
| Optimize for many things, stat points one of them | Goals: deeper, XP, gold, a material, an aim; points kept (the "Points" stage) | Covered, if materials get counted in forecasts (`Tally` has no drops yet) |
| Which upgrades to target next, for a goal | Engine A, R1 | Covered: gear, levels, reforges, skill ranks and alterations (with the training they need) |
| Like the Idle Obelisk Monte Carlo calculators | A = ROI analyzer, B = pathfinder, C = odds | Partly: see the gaps below |
| Built into the game, under meditation | Meditation screen, S1 to S3 | Covered |
| Easy to use | S1, presets, last choices kept | Partly: no one-tap "what next?" yet (gap 6) |
| A cost later | A place for it: the "N things to weigh · about N s" line by the begin button | Placed, not designed (as asked) |
| Keep the present UI, at least for calculating | C | Covered for engine A; **engine B's calculating screen is not drawn** (gap 5) |
| Setup before calculating | S1 to S3 | Covered |
| Designs first | This file, the mockups | Covered |
| Keep crucial data outside the context | This file, committed and pushed | Covered |

Gaps, in order of how much they matter:

1. **Nothing is bought while the player is away.** Every purchase is by hand,
   and time away counts at most 10 minutes (`MAX_AWAY`). A path that buys at
   every gate (engine B) is the path of a player who sits and watches. B needs
   a second mode, "I'm away for an hour": nothing bought, points placed once,
   which asks a different question: what to buy *before leaving*.
2. **Upgrades compete for the same gold and materials.** Engine A weighs each
   one alone, so it can rank two that cannot both be had, and a cheap buy that
   delays a big one looks free. Fine for "the next buy"; for anything further
   it is engine B's job. R1 should say "alone" and point to the path.
3. **No upgrades weighed together.** Some only pay together (armor lines with
   Bulwark, a look's rare and its rank). A "the top two together" row in A
   would show it cheaply.
4. **No way to try your own plan.** The Obelisk tools have a sandbox: the
   player sets a few upgrades "as if bought" and sees the forecast. Here,
   buying is immediate in the Upgrades window. "Weigh my plan" (the player
   ticks a few upgrades, meditation plays them) would answer "is this worth
   saving for?" directly.
5. **Engine B's calculating screen is not drawn.** The ghosts would climb a
   timeline (one ghost a journey) instead of the tower. It needs a frame
   before B is built.
6. **No one-tap path.** The most common question will be "what next, for what
   I did last time?". Meditate could open on the last answer with "Again"
   one tap away, skipping setup.
7. **Which tower to climb.** S2 offers "any open tower" and
   `docs/meditation-goals.md` measured that later the best XP tower is not the
   newest, but the engines above do not say how towers are searched (A over
   towers: scan each, a closer look at the best two).
8. **No history.** The Obelisk tool keeps its runs to compare. Keeping the
   last answer (UX finding 2) covers most of it; a short list of past answers
   is optional.
9. **Meditating stops the climb.** It is free today, but a Long or a path
   meditation (30 s on a desktop, minutes on a phone) costs climbing time.
   Either the climb goes on while it thinks (the answer arrives as a notice),
   or that wait is part of the cost the owner will set.

Out of scope on purpose: applying anything for the player, a gear score,
the bot's buying rules in the game, the price.

## Open questions for the owner

1. ~~May meditation weigh skill ranks and alterations?~~ Yes, every upgrade
   (2026-12-07).
2. Which goals? Proposed: Deeper, XP, gold, a material, and targets (a floor,
   a level, a line's rank).
3. Should a path plan stop the climber when its goal is met
   (`docs/meditation-goals.md` proposes it), or only say so?
4. Is "worth" (gain a minute of waiting) the right single sort, or should the
   player pick "biggest gain" vs "soonest"?
5. One result screen with tabs (next buy / path / odds) or one at a time by
   the goal chosen?
6. Should the climb go on while meditating (answer as a notice), or wait as
   today? (Feature gap 9.)
7. Should a path assume the player is there to buy at every gate, or offer
   "I'm away for an hour" too? (Feature gap 1.)
8. Wanted: "Weigh my plan", the player's own bundle as if bought? (Feature
   gap 4.)

## Round 2: the shopping list (mockups 2026-12-07)

The owner, after playing the simple version: pick a goal, and the Monte Carlo
gives a **shopping list**: the stat moves and the upgrades (level, skill, gear)
that help reach it, ordered, each with how much it does. Their decisions:

- **Start: one choice.** Push floors, More XP or More gold, as three cards; a
  tap starts. Nothing else is set up (owner, later the same day: "it should
  look at our character as it is and keep all parameters into account"): no
  depth, nothing left out, nothing kept back. The last goal used is lit, and
  "Last answer" opens the kept answer.
- **Narrowing is on the answer**: chips for All, Points, Level, Skills, Gear
  and Tiers with how many rows each has.
- **The tower is part of the answer, not the setup.** For XP and gold,
  meditation first plays the climber as they are in every tower unlocked,
  picks the best a minute and says so ("Farm the Crooked Spire · 2.4k
  gold/min"), with a strip comparing them; a tap on another tower shows its
  list (not built: it would mean a search per tower). For Push floors it is
  the newest tower unlocked (no strip).
  Calculating gains a first stage, "Where", for this.
- **One list**: the point move is a row like the upgrades (free, now, "Use");
  every other row is an upgrade ("Show" opens it in the Upgrades window).
- **Three sorts**, with plain names and a picture each; the column the list
  is sorted by is lit, the others stay quiet:
  - **Best value** ◆ (the default): most gain for each minute waited, the
    climb counted (`worth` today). Five diamonds against the best row.
  - **Soonest** ◷: what can be had first (a clock that fills with the wait; a
    green tick for "now"; "needs 2 Tide Pearls" when a climb here never
    brings it, sorted last).
  - **Biggest** ▲: the largest gain, however long. A bar as long as the gain,
    a glow round its end as wide as the doubt, then "+0.9 floors → F7.6".
- Rows are weighed each on its own against the climber now, so any order is
  honest. (This drops the "sequenced" list: re-sorting a sequence would make
  its later rows lie.) Two "now" rows may share the same XP or gold; the
  Upgrades window says so at the moment of buying.
- Later (owner's direction): **aim at a specific upgrade** (a weapon tier, a
  rank) and get what to buy and farm to reach it sooner (the "Aim" frames).

Built: `meditationTowers` (optimize.ts) says which towers; `meditating.ts`
plays the climber 40 climbs in each first ("where", logged with `where` so
the screen shows it as its own stage) and searches in the best; `Answer`
carries `towerId`, `towers` and `climbMinutes` (for the points row's value);
`ui.meditation` holds `goal`, `sort` and `show`; the depth choice and
`WeighChoices` are gone from the UI (meditation always weighs `WEIGH_ALL`).

## Decisions log

(Owner's answers and design choices, newest last, with the date.)

- 2026-12-07: designs drawn; waiting on the owner.
- 2026-12-07: owner asked for a UX/UI audit (no keyboard navigation), fixes to
  glitches and alignment, and a feature audit; done, see the two audit
  sections. Open questions 6 to 8 added from it.
- 2026-12-07, owner's answers to the audit:
  - **Simple version first**; the complex things (paths, odds, aims, weigh my
    plan, bundles, away mode, history) come later.
  - **Keep the latest meditation answer**: reopening meditation shows it,
    marked once the climber has changed since.
  - **As few words as possible** without becoming a jumble: no paragraphs on
    the screens; a chip, a figure or an icon where a sentence was, and the
    explanation in its tip (tips open on hover and on a tap).
  - **Gains as where the climb ends** (F7.1 → F7.9), not "+0.8 rooms".
  - Fix: tap areas, the goal set in one place, S2 only as a "More choices"
    fold under S1, draw the empty and error states and other stage sizes.
  - Question 1 (skills and training) asked again, explained simply.
- 2026-12-07: **meditation may weigh every upgrade, skills included**; the
  old rule against forecasting skills dates from before the rework. CLAUDE.md
  changed to say so. For the simple version the open questions default to:
  goals Deeper, XP/min, Gold/min (2); no aims or paths (3, 7); sorted by worth
  only (4); one answer screen (5); the climb waits while meditating, as today
  (6); no "weigh my plan" (8).
- 2026-12-07: owner: **the provisional mocks are accepted**; build. And: add
  two stats, **wisdom** (more experience) and **luck** (more gold and drops),
  small but worth optimizing for, counted by meditation, and never worth every
  point. Design and measurements in `docs/wisdom-luck.md`: a share of the
  points with a knee at a third, 25% at most each; the bot leaves them at 0
  for now so pacing is unchanged; meditation moves the goal's own one.
- 2026-12-07: the simple version is built (build plan, steps 2 to 9). Rows
  that are no better than yours beyond luck sort after those that are, so a
  cheap upgrade within luck never sits on top of the list.
- 2026-12-07: merged with `main`, where gear tiers replaced the reforge. The
  planner's reforge became `{ kind: 'tier'; piece }` (the "Tiers" tile), named
  by the look it raises to ("Engraved sword"); a gear rank above its piece's
  tier cap is not offered (the tier is). Wisdom and luck moved to save
  version 14 (13 is main's tiers).
- 2026-12-07: merged to `main` and deployed; live check passed.
- 2026-12-07: owner: the config and results are hard to understand; wants a
  shopping list. **One choice to start** (Push floors / More XP / More gold,
  the rest behind "⋯"); **the tower is part of the answer**, from every tower
  unlocked, named when a lower one pays better; **sortable** by shortest wait,
  biggest impact and gain per minute waited, with easy names and pictures.
  Round 2 mockups drawn (`shopping-list.html`); waiting on the owner.
- 2026-12-07: owner: the configuration should take the climber as they are,
  with everything counted; the player should not pick what to take into
  account. The results give the information and the player picks which rows
  to look at. So: no "⋯ More", a kind filter on the answer. Built.
- 2026-12-07: owner, on the live list: upgrades showed losing floors
  (Bulwark 3 −0.7, Shield Bash 2 −0.3), which makes no sense. Measured with
  300 climbs each (bot Knight, Beacon): no upgrade loses; the losses were
  rows judged on 10 climbs (Riposte −0.18 on 10, +1.92 on 300; Cleave −2.83
  against +0.30), only the best-looking few got a closer look, and Last
  Stand (truly third biggest) was never looked at again. Fixed: every
  upgrade gets 30 climbs, the five most worth and the five biggest 80, the
  finalists four by worth and two by gain; the rows then match the 300-climb
  figures. Owner: "just have a % impact where anything insignificant is
  marked as no significant impact": the row's forecast (F7.6) is gone, impact
  is "+25% deeper" against the climber now, and a row not beyond luck says
  "no significant impact" (a sure loss would show in red as "worse").
- 2026-12-07: owner: "judging something that's actually +1.9 vs +3.7 is
  actually rather significant if it gets disregarded so early", and "stop
  expressing improvements in floors". Measured: one random stream per climb
  lets a single changed fight shift every later room's dice, so an upgrade
  and the climber drift apart (paired difference 4.6 rooms a climb, Knight,
  Beacon); starting each room's luck afresh from the climb's seed and the
  room's place (`roomSeed`) brings it to 2.9 (a seed per enemy gains
  nothing more). Built: per-room luck; each climb's figures kept in the
  tally (`each`), so a row is set beside the climber climb by climb
  (`gainOver`, with XP and gold a minute weighed as ratios); every upgrade
  played 20, 35, 55, 80, 110 climbs (`STEPS`) until it is surely better
  (2.5 standard errors, for the five looks) or surely under 5% of the
  climber now (`SMALL`), else "unclear". Checked against 300 paired climbs
  each (Knight Beacon for depth, Spellwright Fangs for XP): every "better"
  row is truly better, every "small" one truly under 5%, and Riposte (the
  one the old search lost) is better after 35 climbs. The calculating
  screen shows "+12% deeper" against yours, not F7.0 → F7.6. Pacing: per-room
  luck moves no figure over 16 seeds a class; three seed-pinned pacing
  checks were re-pinned on their typical case (ISSUES.md).
- 2026-12-07: owner: "it should just say +x% not deeper". Impact is the
  bare percentage everywhere ("+12%", a loss "−3%" in red); the words for
  what it is more of stay in the tips.
- 2026-12-07: owner: "when it says 'level up' is your best impact, it should
  also mention where to put the point". The level was imagined with its
  point in the most-held stat. Now it is weighed once per place for the
  point (the four stats and the goal's boon), the places not surely small
  played to the last step, the best shown ("Its point in Wisdom"), and the
  places luck cannot tell from it listed with it ("Health, Armor, Power or
  Speed: alike"). Checked with 200 paired climbs a place: Spellwright,
  Fangs, XP: Wisdom +42% against +24 to 26% elsewhere, picked; Knight,
  Beacon, depth: all four within 14.6 to 16.6%, shown as alike.
- 2026-12-07: owner: "Level 9 -> Stat". The stat is in the row's name, not
  a line under it: "Level 9 → Wisdom", ties "Level 15 → Power / Speed", and
  "Level 15 → any stat" when all four are alike.

## Build plan (the simple version)

Each step ends with `npm test`, `npm run typecheck`, `npm run lint` green and a
commit; tick it here in the same commit. Layers: everything that judges or
imagines an upgrade lives in `src/game/` (plain data, no DOM); the UI imports
it through `sim`, `forecast` or `optimize` only (`src/architecture.test.ts`).

1. [x] **Drops in forecasts.** (Done with wisdom and luck: `Tally.mats`, `Forecast.matsPerMinute`.) `Tally` gains `mats: Record<string, number>`
   (what the climbs gathered, from `c.mats` before and after, in
   `simulate`), summed by `merge`; `summarize` gives each a minute. Tests:
   a forecast's drops match a real climb's on the same seed.
2. [x] **Upgrades as data.** (`src/game/upgrades.ts`: `imagine` sets what the climb reads directly, price unpaid, and a test checks it matches buying; `pointsAfter` places a level's point; `holdings` applies keep-gold and keep-rares; `outOfReach` says what a climb here never brings.) In `src/game/` (a new `upgrades.ts` after
   `actions.ts`, passed on by `sim.ts`): `Upgrade` = level | gear rank (line)
   | reforge (piece) | skill rank (skill, with the training it needs) |
   alteration (id, with the training it needs); `upgradesOf(save, choices)`
   lists what may be weighed (respecting the Weigh tiles, the lines and
   skills chosen, keep gold / keep rares); `costOf(up, c)` in XP, gold and
   materials (`rankCost`, `trainCost`, `xpToNext`, skill costs, the rare at a
   capstone, a boss drop); `imagine(save, up)` applies it to a copy with the
   price ignored, reusing `levelUp`/`train`/`rankUp`/`learn`/`buyRank`/
   `reforge` on a copy given what they need; `waitFor(up, have, income)`
   minutes until it can be paid (null when its material does not drop in
   this tower or it needs a boss drop not in hand), plus a name and icon key
   for the UI. Tests for each kind.
3. [x] **Forecast an upgrade.** `SimulateOptions` and `ForecastJob` gain
   `upgrade?: Upgrade`, imagined on the copy before the climbs. Test: a
   forecast with `Edge +1` equals a forecast of a save with it bought.
4. [x] **The search.** (Built as `searchUpgrades`, `PlanResult`, `UpgradeRow`. Changed from the plan: the points are searched on the climber as they are, not with the best upgrade imagined, since "Use these points" places them now; wants carry their `upgrade` rather than a new `Why`; the start's first `SCAN` climbs are kept apart so an upgrade only scanned is set beside the start on the same dice.) `searchUpgrades(start, candidates, options)` in
   `optimize.ts`, same shape as `searchPoints`: everything at `SCAN` climbs on
   the same dice, the best `KEEP` at `CLOSE`, then the points walk
   (`walkOnly`) with the best upgrade imagined, then the finalists and the
   start on fresh dice. Each want carries its upgrade; `Why` gains
   `{ kind: 'upgrade'; up }` and `'points'`. The result: every upgrade with
   its figure, spread, wait and worth (`(figure − start) / (wait + a
   climb)`), sorted by worth; the points answer as today. Tests with made-up
   tallies, as `optimize.test.ts` does.
5. [x] **Running it and keeping it.** (`kept` holds the last answer with the climber as it was; `changedSince` in `upgrades.ts` names what was bought since, tested there; `wakeEarly` ranks what was scanned with `rowsSoFar`.) `src/meditating.ts`: the config gains
   the Weigh choices; it runs `searchUpgrades`; the answer is kept when the
   player rises (not cleared by `riseFromMeditation` or "Use"), with what the
   climber was then (level, ranks, skills, reforges, points) so the screen
   can say "Since: Edge 7 · Level 15" and tick what was bought. Kept for the
   page's life, not in the save. Tests for the "since" list.
6. [x] **Setup screen.** (Tiles say what is ready from the climber's forecast income; a kind with nothing to weigh is off. `meditationProblem(g, weigh)` says "Nothing to weigh yet." when nothing chosen can be weighed.) `Meditation.tsx` `Choices` → the new panel (For, In,
   Weigh tiles with what is ready, depth, "More choices" column), every
   control a `tipProps` tip, 56 px hit areas. `meditationProblem` becomes
   "nothing to weigh" rather than "no points".
7. [x] **Calculating.** (Points-only meditations keep the old stages, renamed Yours, Around, Closer, Fine-tune, Make sure.) `Vision`: rows can be upgrades (icon, name); the
   question is the upgrade; the explaining sentences go to tips; the stages
   are Yours, Each one, Closer, Points, Make sure.
8. [x] **Answer, kept answer and states.** (Rows that beat yours beyond luck come first, each part by worth (`rowOrder`); a dash in Worth means within luck. The kept answer shows in full until something is bought or the points move, then as in frame 5.) `Found` → the answer (top
   upgrade, Show / Again / Rise, the points strip, the list); Show and a row's
   tap open the Upgrades window on that piece or skill (`ui.upgrades.gear` /
   `.skill`); the kept view; the six states.
9. [x] **Look at it.** `npm run build`, `npm run preview`, play to a gate,
   meditate at 1420x800 and 1920x1080, every state that can be reached;
   update CLAUDE.md's Meditation paragraph and `npm run index`.
