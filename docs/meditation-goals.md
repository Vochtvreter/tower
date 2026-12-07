# Meditation goals: what time is for

The planner that grows out of this (what to buy next, the way to a goal) is
designed in `docs/meditation-planner.md`.

A design for the Upgrades rework (`docs/material-rework.md`). Built so far:
the goals Deeper, Experience and Gold (`Goal` in `src/game/optimize.ts`, the
"What for" row on the meditation screen). Not built: material and upgrade
goals (the rework is not in the game yet), "any open tower", and goals with an
end that stop the climber.

Which goal when, measured (`scripts/rework-sim.ts`, `meditateGoal`, 4 seeds a
class, hours to clear each tower in turn, Knight / Spellwright):

| Player | Crooked | Fangs | Beacon | Ziggurat | Needle | All |
|---|---|---|---|---|---|---|
| Deeper always, Experience only at a wall it cannot clear (`wall`) | 2.8 / 2.4 | 2.0 / 1.8 | 1.5 / 2.5 | 1.4 / 6.3 | 5.1 / 6.9 | 12.8 / 19.9 |
| Experience on every farming trip (`split`) | 2.9 / 2.4 | 1.9 / 2.5 | 2.6 / 2.0 | 3.0 / 7.5 | 6.8 / 8.5 | 17.2 / 22.9 |

Pushing for depth and switching to experience only at a wall is the faster
player for both classes: farming for experience every trip costs the depth
that brings richer rooms. (The Knight's 1.4 h Ziggurat is the speed lockout,
see ISSUES.md.)

## The aim

Progress comes from goals the player sets, not from a button that always wants
pressing. To reach new power a climber needs experience (levels and points),
gold and materials (upgrades). What to spend the next hour on is the
player's choice: push deeper, gain levels, save gold, or gather what one
upgrade needs. Meditation is the tool that helps with that choice. It finds
the stat split, the forms and the tower that serve the chosen goal best.
The player decides; meditation advises; the climb does the rest while the
player is away.

Two things this must not become:

- **A chore.** No stream of small purchases to click. An upgrade is a goal
  reached, not a notification every few minutes. The rework is tuned for this
  (five ranks a band, not ten: fewer and bigger upgrades).
- **The game playing itself.** Meditation stays what it is today: free, at the
  gate, a suggestion that opens in the planner next to the player's own build.
  Nothing is applied for the player, and outside meditation the UI never says
  what to build (CLAUDE.md, Meditation).

## The loop

1. **Pick a goal** at the gate: deeper, experience, gold, or an upgrade's
   materials. A goal can have an end ("until I can buy Edge rank 12", "until
   level 60") or none.
2. **Meditate** (optional): it searches points, forms and towers for the
   goal and opens its answer in the planner. The player applies it or not.
3. **Climb.** The climber climbs the chosen tower again and again, as today.
4. **Reached.** A goal with an end stops the climber at the gate when it is
   met, with the upgrade ready to buy, and says so. Nothing is lost by being
   away: what the climber gathered is waiting. The offline catch-up stays
   capped at 10 minutes (`MAX_AWAY`), so a goal is a reason to come back, not a
   reward for being gone.

## Goals

| Goal | Yardstick (per forecast climb) | Comes from |
|---|---|---|
| Deeper | rooms reached (today's yardstick) | `Tally.depth` |
| Experience | XP per minute, the wait at the gate counted | `Tally.xp`, `Tally.elapsed` |
| Gold | gold per minute, likewise | `Tally.gold`, `Tally.elapsed` |
| A material | that material per minute | kills by monster and floor (new in `Tally`) times the drop table |
| An upgrade | minutes until every material and the gold it costs are in hand | the same, for each thing it needs; the slowest one counts |

Per minute, not per climb: a short climb that dies on floor 3 can beat a long
one that clears, and that is exactly the choice a farming player makes. Depth
still matters for every goal, since deeper floors drop more (floor
weighting) and pay more XP and gold. So the search does not fall back to
"die fast on floor 1".

## What meditation searches

Today it searches stat points, owned gear, or both, for one tower the player
picks ("For the climb of"). With goals:

- **Points:** as today.
- **Forms** (in place of owned gear): each piece's form, from its three.
  Ranks are bought, never searched.
- **Tower:** a new choice, "any open tower", lets it try every open tower,
  each with its best split. The answer names the tower. Picking one tower
  keeps today's behaviour.

The search is the same Monte Carlo search: every build is judged on the same
dice as every other, the finalists play again on fresh dice, and a build that
beats the start by no more than luck leaves the start be. Only the number it
sorts by changes: `depth` becomes `score(tally, goal)`. A tower search runs the
points search once per open tower (scan only, then a closer look at the best
two), so it costs about as much as a "long" meditation.

The screen keeps showing what the search looks at, in words. A new `Why`
kind, `{ kind: 'tower'; towerId }`, reads "trying the Drowned Beacon". The
answer reads in the goal's terms: "Climb the Drowned Beacon with this split:
1.9 Shell a minute, against 1.1 now", or "Edge rank 12 in about 40 minutes,
against 65".

## Is the choice real?

If one tower were best for everything, a goal would have one answer and no
choice in it. `node scripts/rework-sim.cjs --farm` measures it on the real
engine: right after each tower's first clear, the climber spends half an hour
in every open tower, buying nothing, and counts XP, gold and each material a
minute.

| Class | After clearing | Most XP a minute | Most gold a minute | Newest open tower's XP, against the best |
|---|---|---|---|---|
| Knight | Spire | Spire | Spire | 89% |
| Knight | Fangs | Fangs | Fangs | 85% |
| Knight | Beacon | Beacon | Fangs | 42% |
| Knight | Ziggurat | Beacon | Beacon | 78% |
| Knight | Needle | Beacon | Beacon | 92% |
| Spellwright | Spire | Fangs | Spire | 100% |
| Spellwright | Fangs | Beacon | Fangs | 100% |
| Spellwright | Beacon | Ziggurat | Ziggurat | 100% |
| Spellwright | Ziggurat | Ziggurat | Ziggurat | 46% |
| Spellwright | Needle | Ziggurat | Ziggurat | 48% |

- Early on, the newest tower is best for everything. Later a middle tower is
  best for XP and gold: the Beacon for the Knight, the Ziggurat for the
  Spellwright. Pushing the newest tower is a choice to go deeper, not the
  fastest way to level.
- Each material comes in quantity only from its own tower, so a material or
  upgrade goal sends the climber elsewhere than an XP goal does: levels
  against gear.
- XP and gold nearly always point to the same tower, so between those two
  there is no choice yet.

## What changes in the code

- `src/game/forecast.ts`: `Tally` gains kills by monster and floor
  (`kills: Record<string, number[]>`, added together by `merge`), so a forecast
  knows what a climb would have dropped. Nothing else in the forecast changes.
- `src/game/optimize.ts`: a `Goal` type and `score(tally, goal)`; the search
  sorts and decides by it instead of depth; `Trials` keys gain the tower; a
  `searchTowers` round over open towers; the `Why` kind `tower`. The tests
  feed made-up tallies as today, now with a goal.
- `src/meditating.ts`: jobs carry their tower (they already carry `towerId`);
  the config gains `goal` and `towerId: string | 'any'`.
- `src/ui/Meditation.tsx`: a "What for" row (Deeper, Experience, Gold, an
  upgrade or material), "any open tower" in the tower row, and answers worded
  for the goal.
- `src/store.ts` and the save: the climber's goal (`save.goal`, plain data,
  with a migration); `backAtGate` holds the climb when a goal with an end is
  met, the way `ui.meditation` holds it today; a gate-card line says so.
- The planner: an upgrade can be set as the goal from where it is bought.

## Open questions

- Should "an upgrade" be the main way to set a goal, with plain materials
  under it? (Proposed: yes. It names a target the player wants.)
- Should a goal with an end stop the climber, or only tell them and keep
  climbing? (Proposed: stop at the gate. Nothing more is gained by going on,
  and stopping is the reason to come back.)
- Should meditation be able to suggest a tower the climber has not cleared?
  (Proposed: only open towers; an uncleared one only for Deeper.)
- XP and gold point to the same tower. Should gold have its own best place,
  for example more gold from bosses and treasure rooms? (Proposed: yes, as a
  later tuning step, so that gold is a goal of its own.)
