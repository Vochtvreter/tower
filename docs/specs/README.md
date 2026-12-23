# Specs

What we are building next, written down before it is built, so the work does
not depend on what one session remembers. A long session loses its early
context, and the next session starts with none. A spec keeps the agreed
requirements, the decisions, and how far the build has got.

## How to use one

- **Before building**, read the whole spec, then `CLAUDE.md` and
  `docs/refactoring.md` ("Design rules"). The spec says *what* and *why*;
  `CLAUDE.md` says how this codebase does things. Where they disagree, stop
  and ask the owner.
- **Requirements are numbered** (`P1`, `P2`, …) so commits, tests and the
  progress log can name them. *Must* is required. *Should* can be dropped
  if there is a reason, and the reason goes in the log.
- **Decisions the owner has not made yet** are listed under "Open
  questions", each with a recommendation. Build to the recommendation
  unless the owner has answered. When they answer, write the answer into
  the requirement and remove the question.
- **Keep the progress log current.** Add a line each time a step lands:
  date, what was done, and what is left. This lets a fresh session pick the
  work up.
- **Numbers in a spec are starting points.** Tune them with the tools
  (`npm run balance`, `scripts/drops.cjs`, the dials page), not by feel,
  and record the measured figures in the spec.

## Lifecycle

The status line at the top of each spec is one of:

| Status | Meaning |
| --- | --- |
| Draft | Requirements being written; not agreed yet. |
| Agreed | The owner has accepted the requirements; ready to build. |
| Building | Work has started; see the progress log. |
| Done | Built and deployed. The lasting rules have moved into `CLAUDE.md` (conventions) and `README.md` (how it plays). The spec stays as the record of why. |
| Dropped | Not built; the spec says why. |

When a spec is done, its rules must live in `CLAUDE.md` and the code, not
only here. A later change must not need to read an old spec to stay correct.

## Writing a new one

Copy the sections of an existing spec: status, why, the words it uses,
requirements, the proposed design and numbers, where it goes in the code,
the checks that prove it works, open questions, and the progress log. Write
it the way the rest of `docs/` is written: plain words and short sentences,
and name the code (`file.ts`, `function`) wherever a requirement touches it.

## Specs

- [endgame.md](endgame.md): the shape of prestige 0, from the last tower to
  the Blood Moon, and the order the parts below are built in.
- [character-progress.md](character-progress.md): progress belongs to each
  character; an account record counts clears across them.
- [time-magic.md](time-magic.md): the timewarp. The rift craves a portion
  of what you carry, its gauge readies warps of 4x, and 1x stays free; a
  sink that never runs dry. Its visual design is a canvas, linked there.
- [idle.md](idle.md): time away. Earnings are full for 2 hours away, fade
  to nothing at 4, and the climber keeps climbing; a notice on coming back.
- [retune.md](retune.md): the real numbers made as small as the shown ones:
  experience, gold, then health and damage, each step held inside the pacing
  pins of the time; what a shrink cannot keep.
- [pacing.md](pacing.md): how long the game should last and what a session
  should feel like, measured on a real calendar for players at the game and
  away from it; a proposal, with the order to get there.
- [pacing-function.md](pacing-function.md): the pace the game should have
  for the mostly idle player, as a curve made from the idle-game research
  (hours a stage, jumps, levels, the wait for something new), which
  `npm run pacing` holds the bot against with luck counted; it replaced
  the pacing pins.
- [perks.md](perks.md): the Hunt, a tree of perks against the tainted:
  monsters that come up tainted in cleared towers drop trophies of their
  kind, and each perk names the trophies it takes; its keystones answer the
  final boss's phases, and it carries into the Blood Moon.
- [final-boss.md](final-boss.md): the thing beneath the five towers, fought
  on the Needle's summit in five phases, opened by a face-off cutscene of
  the climber in its looks; a win plays the Blood Moon cutscene. Its
  mockups are linked there.
- [meditation-path.md](meditation-path.md): meditation's path, the next
  few upgrades in order, each weighed with the ones before it bought and
  paid, so it can be followed without meditating after every buy, and a
  tree of the top few options side by side. Its mockups are linked there.
- [plan.md](plan.md): the farming plan in Camp, a list of "farm this many of
  that" steps the climber works through, live and away; more steps cost
  experience.
- [relevance.md](relevance.md): keeping every system worth the player's time
  after it is unlocked: where each goes quiet and why, nine ideas with what
  was measured, and what a new set must bring to the old systems. A draft for
  the owner to pick from; its page of pictures is linked there.
- [perks-rethought.md](perks-rethought.md): perks that count from the second
  tower on and grow under the Blood Moon and after: five designs, one
  recommended (each boss leaves its power, two work at a time), with what
  was measured. A draft for the owner to pick from.
