# The usefulness suite: does everything have a use?

**Status: Building** (the owner's direction, 2026-12-08; first version built
the same day, see the progress log).

## Why

`npm run balance` checks pacing: how fast a climber climbs, whether a floor is
a wall, whether the classes keep pace. It says little about the balance
between the things that make a climber climb: whether a skill, an
alteration, a gear line, a stat or a tier is ever worth buying.

The owner's definition of that balance: **not everything worth the same, but
everything having a use at some point, for some reason.** A use may be in a
situation most players never reach (a lean they would not pick, a goal they
rarely climb for); the chance that someone does makes it not redundant, just
not good. What fails is an option with a use nowhere.

This lives apart from the pacing balancer, as its own command, because it
answers a different question: not how fast, but what is worth having.

## Words used here

- **Option**: something a climber can buy or place, as a step big enough to
  measure (R3): points in a stat, ranks of a skill, an alteration, a gear
  line raised through its band, a piece's next tier.
- **Kind**: what an option is bought with, and so what it competes with:
  points (where levels' points go), skills (skill points), gear (gold and
  materials), tiers (boss drops).
- **Situation**: a climber at a checkpoint of one of the bot's journeys,
  leaning their stat points one way, climbing for a goal (R2).
- **Gain**: what an option adds to the goal over the climber without it, on
  the same dice (meditation's `gainOver`). **Wait**: minutes of climbing
  until it is paid for (`waitFor`).
- **Has a use (in a situation)**: it gains surely more than nothing, and no
  option of its kind gains surely more for no more wait. It is on the front
  of gain against wait, where a player wanting the most, the soonest or the
  best value would pick it.

## Requirements

- **U1 (Must)** Its own command, `npm run usefulness`
  (`scripts/usefulness.cjs`), separate from `npm run balance`, with the
  maths in `src/game/usefulness.ts`. It shares the game's own pieces (the
  bot's journeys, forecasts, `gainOver`, `waitFor`, the dials) and changes
  nothing in the game.
- **U2 (Must)** Situations cover more than the bot's own path: every
  tower's door, two thirds up and its top along the bot's journeys; the
  climber's stat points as played and leaning half into each stat; every
  goal (depth, XP a minute, gold a minute); and the climber with their
  skill points unspent, so what the bot learns first is weighed too.
- **U3 (Must)** Every option of a class is weighed in every situation it
  can be bought in: points in each stat the goal can use (wisdom for XP,
  luck for gold), skill ranks, every alteration, every gear line, every
  piece's next tier. What a climb there never pays for is listed apart.
- **U4 (Must)** Each option is a step big enough to tell from luck and
  alike in size within its kind: a few points (15% of those held, at least
  2), skill ranks up to the dearest alteration's cost (3), a gear line to
  the top of the band its next rank is in, one tier.
- **U5 (Must)** Every comparison is on the same dice (paired climbs), and
  "surely" means more than two standard errors. An option luck cannot yet
  settle is played on more dice, up to three times as many.
- **U6 (Must)** Verdicts, per option over every situation: **useful** (a
  use somewhere, with where and why), **redundant** (it gains something
  somewhere but is dominated wherever it does), **inert** (it gains
  nothing measurable anywhere), **few** (weighed too rarely to say),
  **unseen** (never weighed). Redundant and inert are findings, and the
  command exits with 1 when there are any.
- **U7 (Must)** The report says, for every option, where it has a use
  (towers, leans, goals, whether only with skills unspent) and why (best
  value, biggest gain, soonest), and for one without, what beat it most.
- **U8 (Must)** Experiments without changing the source: `--set` lays a
  tuning set over the dials for the journeys and every weighing; `--json`
  and `--compare` show how each verdict moved.
- **U9 (Should)** A run of every default finishes in well under an hour on
  four cores, with options to narrow it (`--class`, `--floors`, `--leans`,
  `--goals`, `--bare`, `--climbs`, `--seeds`).
- **U10 (Must)** A use that rests on a few situations is not taken on one
  set of dice: an option that does nothing passes "surely more than nothing"
  in about one situation in 40. Every use of an option with at most 10 uses
  (or 5% of the situations it was weighed in) is weighed again on fresh dice,
  climbs the suite never plays otherwise, and counts only if it holds there.
  An option none of whose uses hold is **unconfirmed**, a finding.
- **U11 (Must)** A run can be narrowed to a few options (`--only`), to try a
  change to one option in minutes. Where it gains something, each is weighed
  beside the options of its kind that can beat it (those ready no later);
  where it gains nothing it has no use whatever they do. So its verdict is
  the one a full run would give on the same dice (tested), and only the
  classes that have it are played. Iron Will alone: 6 minutes on four cores
  (a full run, 37), with the same verdict.

## Where it goes in the code

- `src/game/usefulness.ts`: options (`optionsOf`, `everyOption`),
  situations (`situationsOf`, `leanPoints`, `unspendSkills`), weighing one
  (`weigh`, narrowed with `only`, on fresh dice with `from`), the uses to
  check (`isThin`, `checksWanted`), verdicts (`tallyUses`,
  `usefulnessFindings`), the report (`usefulnessReport`, `compareUses`).
- `scripts/usefulness.cjs`: plays the journeys and the situations on a pool
  of workers.
- Tests: `src/game/usefulness.test.ts`.

## Open questions

- **Q1. Is "dominated now" the same as "no use"?** Nothing is exclusive:
  every rank and alteration can be bought in the end. An option beaten by
  another of the same price everywhere (Iron Will ranks by Shield Bash
  ranks) still gets bought once the better one is used up. The suite calls
  it redundant because it is never the right buy in any situation it saw.
  *Recommendation:* keep it a finding, since being the lesser buy
  everywhere is what the owner asked to find; add situations where the
  better option is used up (its ranks at the top) if those findings turn
  out to be only that.
- **Q2. Older towers for XP and gold.** A player may farm an older tower for
  experience or gold; the suite weighs only the tower a checkpoint is in.
  *Recommendation:* add the tower before as a situation for the XP and gold
  goals if a boon or gold option comes out redundant.
- **Q3. How rare can a use be?** One situation in a hundred is a use under
  U6. *Recommendation:* keep it so (the owner's "even if players won't reach
  it"), and show how many situations each use is in, so a rare one is seen.
  But an option with no gain passes "surely more than nothing" about once in
  40 situations by luck, so a use that rests on a few situations is played
  again on fresh dice before it counts (U10, built).

## Progress log

- 2026-12-08: First version: `npm run usefulness` with U1 to U9; the first
  run's findings are in `ISSUES.md`. It replaces the meditation audit tried
  in `npm run balance` the same day (meditation's own picks along the bot's
  path), which kept to the bot's choices and could not weigh what the bot
  had already bought.

- 2026-12-08: First full run (every default, 411 situations): 37 minutes on
  four cores. One redundant option (Knight's Iron Will ranks), several with
  only a handful of uses; figures in `ISSUES.md`. Next: confirm thin uses on
  fresh dice (Q3).
- 2026-12-08: Fresh-dice checks (U10) and `--only` (U11) built. The thin
  options from the first run, narrowed (11 minutes): Bulwark ranks, Sigil,
  Glacial Tomb and the codex's next tier are unconfirmed (none of their uses
  held); Ward Page ranks, Binding and Wards keep two to five uses each.
