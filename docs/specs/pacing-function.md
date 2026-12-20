# The pacing function: what the pace should be, not what it was

**Status: Building** (the owner's ask, 2026-12-20: "I'm not sure if the pacing
pins are what we want, but rather a pacing function?", and "use the
information we did research on about idle games pacing and math to do it").

## Why

The pacing pins (`scripts/pacing/pins.json`, 2026-12-13 to 2026-12-20) held
each class's median hours and level at every stage against a recording of
the bot. They said whether anything moved, never whether the pace was right:
a stage that was already a wall was pinned as a wall, a set whose towers
came in the wrong order was pinned in that order, and a figure luck moved by
11% broke a pin of 10% while a real change of 9% passed.

The pacing function is a target for each stage, made from a few numbers that
say what an idle game's pace should look like, and the bot's journeys are
held against it with luck counted. It is for the mostly idle player only
(the owner's rule, 2026-12-20): game hours at 1x, played by the balance bot
with no warps and no merchant, which is what an idle player earns, slower or
faster in real time by the away rule and the rift (`scripts/calendar.cjs`
turns it into days). Active play may make the game faster; nothing may make
the idle pace slower or faster than the function without the owner's say.

## Words used here

- **Stage**: a tower, or the hunt (from the Needle's clear to the final
  boss's fall). Its hours are game hours from entering it to clearing it,
  the bot's boss farm for tiers included, as the pins counted them.
- **Part**: set one, the hunt, set two. A part's stages lie on one curve.
- **Something new**: a level, a skill point, a skill rank or alteration, a
  gear rank or tier, a perk, a stone set on the Pentagram, or a new best
  floor. Things that came at one gate are one moment.
- **Wait**: the game minutes between two moments with something new.

## What the research says

From the reference points in [../drop-economy.md](../drop-economy.md) ("Reference
points from other games"), the pacing spec [pacing.md](pacing.md) and its
sources (Pecorella, *The Math of Idle Games*, parts I to III; Eric Guan,
*Idle Game Design Principles*):

1. **Costs grow exponentially, income more slowly**, so each stretch takes
   longer than the one before, and a reset (a prestige) lets the player
   "get farther through the cost curve before falling behind". In Tower a
   new tower is that reset, and a new set a bigger one.
2. **Progress is felt on a log scale.** Growth is made exponential to match
   how people perceive change; stretches whose length grows by one ratio
   feel evenly spaced, and a fixed count of levels a stretch is levels
   growing with the logarithm of time.
3. **Waits grow, and should grow smoothly.** Each clock's best wait is
   longer than the last (Guan: 20 minutes, 5 hours, 2 days); pacing follows
   a player's engagement as it decays. A cost that jumps where income does
   not (the "level 15 cliff") is the thing to look for; prestige cycles may
   be bumpy, but not walled.
4. **Work backward from the pace you want**: pick how often something new
   should come, then size costs from what is earned.

## Requirements

- **F1 (Must)** Each stage's hours lie on its part's curve: the part's first
  stage takes `first` game hours, and each stage after it `growth` times the
  one before (research 1, 2). Today (`scripts/pacing/curve.ts`):

  | Part | First stage | Growth | Targets (game hours) | Band |
  | --- | --- | --- | --- | --- |
  | Set one | 1.75 | 1.65 | 1.75, 2.9, 4.8, 7.9, 13.0 (30 in all) | ±20% |
  | The hunt | 25 | | 25 | ±25% |
  | Set two | 7 | 1.45 | 7, 10.2, 14.7, 21.3, 30.9 (84 in all) | ±25% |

  Set one's curve is the draft pacing spec's L1 (about 2, 3, 5, 10 and 15)
  and fits all three classes within 17% at every tower. The hunt is L4's
  "about 25 earning hours". Set two opens at about half the Needle's hours,
  the reset that makes a new set quick at first, and grows more gently; it
  was fitted on the three classes together, since no spec set it.
- **F2 (Must)** No jumps and no flat stretches: within a part, a stage's
  hours over the stage before's, seed by seed, lie between `growth^0.5` and
  `growth^1.5` (set one 1.28x to 2.12x, set two 1.20x to 1.75x). Under it a
  tower is no longer than the one before (L3), over it a wall (research 3).
- **F3 (Must)** Each part's total lies within 15% of its targets' sum, so
  small misses in the same direction cannot pile up.
- **F4 (Must)** Levels grow by the same count each stage (research 2): 6 a
  tower in set one, the cap of 35 in the hunt, then 5 a tower to the moon's
  cap of 60 at the Blood Needle, each within 2 levels.
- **F5 (Must)** The typical wait between new things grows with the stage
  (research 3, 4): its median is at most 1.5 times 0.86 game minutes for
  every target hour of the stage, which is 1.5 minutes in the Spire (the
  pacing spec's R1, something every 90 seconds at the start) and 21 in the
  hunt (perks.md P20, something about every 20 minutes).
- **F6 (Must)** No stretch with nothing new is longer than 60 game minutes
  on a typical seed: something new every earning hour (the pacing spec's
  R2; `RULES.quietMinutes`).
- **F7 (Must)** Luck is not a miss. A figure's median over the seeds is
  given with its 90% range (the seeds drawn again with replacement, 2000
  times; set two's climbs from one game at the win are drawn together, as
  they share its luck). A figure **misses** only when the whole range lies
  outside its band; outside with the range overlapping is **unsure**, and
  printed, but passes.
- **F8 (Must)** Every class is held against the same curve: a class gap is
  a miss of the class that is off it.
- **F9 (Must)** Known misses: what missed on the day the function came in
  is kept in `scripts/pacing/known.json` with its median, and logged in
  `ISSUES.md`. A known miss passes while it is not surely further off than
  that (the nearest end of its range is no further from the band than the
  kept median), so a change may move it towards the curve but never away.
  When it comes onto the curve, it leaves the file. Only the owner adds to
  it (`--keep-misses`); never to make a change pass.
- **F10 (Should)** The curve's numbers change only with the owner: they are
  the pace the game is meant to have. A retune moves the game onto the
  curve, not the curve onto the game.

## Where it is in the code

- `scripts/pacing/curve.ts`: the function (`PARTS`, `targetOf`, the bands).
- `scripts/pacing.ts`: plays the jobs (set one from a new game as the
  balance report's journeys do, the hunt with `autohunt`, set two from each
  win) and notes each stage's hours, level and moments.
- `scripts/pacing.cjs`: gathers the seeds, draws the ranges, judges each
  figure and prints a table a part. `--json` keeps what was played and
  `--measured` checks it again without playing, so a change to the curve
  takes a second, not an hour.

## Checks

- `npm run pacing` (about 35 minutes on four cores): exits with 1 on a new
  miss, or a known miss grown.
- `node scripts/pacing.cjs --only one` (a minute): set one alone.
- `node scripts/pacing.cjs --keep-wins wins.json`, then `--wins wins.json`:
  set two alone from those wins.

## Open questions for the owner

- **Q1. How long is set two meant to be against set one?** The draft
  pacing spec's L5 said each later set takes about 1.5 times the one
  before; today set two takes 2.8 times set one (84 hours against 30).
  *Recommendation:* keep today's, as fitted, since the moon's systems (the
  Pentagram, the moon's alchemy) were sized for it; L5 was written before
  set two existed.
- **Q2. Should set two's levels come evenly?** Today the Spellwright and
  the Hunter gain only 2 levels in the Blood Spire and the Knight reaches
  the cap a tower early (ISSUES.md, the level cap at the Blood Needle's
  door). *Recommendation:* yes, 5 a tower, as F4 says.

## Measured

On main 5372d10 (2026-12-20), 24 seeds a class through set one, 4 hunts a
class and 6 climbs of set two from each win (the run took 35 minutes):

- **Set one is on the curve** for every class: hours within 17% of every
  target, every jump, level and wait in its band. Unsure only: the
  Spellwright's Beacon is 2.23x her Fangs (band to 2.12x) and her typical
  wait there 6.2 minutes (line 6.15).
- **The hunt is on the curve**: 28.7, 26.7 and 22.2 hours (target 25),
  something new every 11 to 15 minutes, never more than 47 minutes apart.
- **Set two has 11 misses**, all kept as known (ISSUES.md, "Set two is off
  the pacing function"): the classes 103, 85 and 69 hours (target 84), the
  Knight's Blood Spire long and his Blood Beacon a wall, the Hunter's Blood
  Ziggurat shorter than his Blood Beacon, and levels late and then at the
  cap a tower early. Its waits for something new are all in band.

The longest wait for something new is under 60 minutes on a typical seed
in every stage (57 at most, the Knight's Blood Beacon). Played figures, the
table and a chart: project files, `pacing-function/`.

## Progress log

- 2026-12-20: built (`scripts/pacing/curve.ts`, `scripts/pacing.cjs`
  rewritten, `scripts/pacing.ts` notes moments). The pins are gone. Set
  one's stage figures are the pins' own measure (the same journeys, to the
  minute). 11 known misses, all in set two.
