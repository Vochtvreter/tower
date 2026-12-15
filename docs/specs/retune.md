# The retune: real numbers as small as the shown ones

**Status: Building** (the owner's ask, 2026-12-13 and 14; branch `claude/project-thread-51rvqu`).

## Why

The owner:

> All of the numbers are way too high now. I want the same scaling and pacing
> as we have now. But I want to slow everything way down.

Three steps came before this one and are live: swings slowed (`swingOf`),
health and damage shown on a smaller scale (`src/game/shown.ts`, the lens),
and the pacing pins (`npm run pacing`). The owner then chose what the retune
behind the scenes covers: **fights, experience and gold**. The real health and
damage become what the lens shows now, the lens goes, saves are migrated, and
experience and gold are shrunk too, prices and rewards together.

## The owner's rule

- **T1 (must).** Every step holds `npm run pacing`: each class's hours a
  tower, levels and hunt hours stay inside the bands of the pins recorded
  before the retune. Never `--record` to make a step pass.

## What a shrink can and cannot keep

Only multiplying everything by one constant keeps a game exactly as it
plays. A real shrink makes growth gentler (a number that grew a millionfold
grows a thousandfold), and that changes ratios between things on different
steps of the growth. The pins hold what a player's progress takes; they do
not hold these, so each step says what it moves:

- Experience and gold: a tower left behind pays relatively more than it did
  against the frontier (a kill twenty depths back paid a 470th of one at the
  frontier and now pays a 22nd). `towerPay` and `BEHIND_PAY` still cut it;
  check farming back does not beat pushing on (`npm run balance`).
- Fights: within a tower, low floors become relatively tougher and its top
  relatively gentler, bosses and elites relatively lighter, and what is not
  a stat (a skill's share, crit damage, perks, pacts) relatively stronger.
  This is put to the owner before the fights step is built.

## Requirements

- **T2 (must). Experience.** A kill's experience grows by the square root of
  what it did a step of depth (`FLOOR_XP_GROWTH` 1.36 to 1.166). Everything
  priced in experience (a level, `xpToNext`; a training, `trainCost`) is
  multiplied by what experience is worth at the climber's level (`xpWorth`,
  the table `XP_WORTH` in `data/classes.ts`), so each takes as long to earn
  as it did. Condensed knowledge is priced from a frontier kill and follows
  by itself.
- **T3 (must).** A save from before it keeps the same share of its next
  level: banked experience, the climbs remembered and a climb underway are
  multiplied by `xpWorth` of their level (`SMALL_XP_SINCE`).
- **T4 (must). Gold.** A kill's gold, a chest's and the floor reward grow by
  the square root of what they did a step of depth (`FLOOR_GOLD_GROWTH` 1.3
  to 1.14, `FLOOR_REWARD_STEP`), and every gold price shrinks with them so
  each takes as long to pay for: the gear bands by what gold is worth in
  their tower (`BAND_GOLD`; the rift's gold, the alchemist's upgrades and
  knowledge follow them or the frontier kill by themselves), a training by
  its count (`TRAIN_GOLD_WORTH`), the Hunt's perks by the Hunt's
  (`PERK_GOLD`). A save's purse is turned into the gold of its climber's
  frontier (`goldShrink`, `SMALL_GOLD_SINCE`).
- **T7 (must). A tower left behind pays against the frontier what it did.**
  Gentler rewards alone make an old tower pay several times more against
  the frontier than before, and farming back a pay rise. A kill left behind
  pays `BEHIND_XP_STEP` and `BEHIND_GOLD_STEP` times less for every step of
  reward its depth lies under the climber's frontier (`payAt` in run.ts):
  with the new growth that is exactly the old ratio.
- **T5 (must). Fights.** Real health and damage become what the lens shows
  now; the lens (`SHOWN_POWER`, `SHOWN_DIV`) ends at 1 and is removed; saves
  migrated. Not built yet.
- **T6 (should).** The Knight's Mending heals on a kill (`MEND_KILL`): done,
  at 12; the owner's 30 breaks the Beacon's pin.

## How the worth of experience was measured

The bot played each class through both sets on two seeds with every gain of
experience counted twice: as it was, and as it would be on the square-root
growth (the old amount times `1.36^(-rewardSteps(depth) / 2)`), added up by
the level the climber had. Their ratio by level is the worth. It fell from 1
at level 1 to 0.02 at level 30 and 0.004 at level 60. Classes differ by up
to 1.5 times at a tower's door in set two, so one table cannot be exact for
all three. The raw table was smoothed over five levels, then fitted to the
pins: times 0.95 from level 6, 0.94 more for levels 7 to 12 and 1.03 more
for levels 19 to 25. A 10% change in a stretch of the table moves its
tower's hours about 10%.

Other designs were weighed and dropped: a price that follows the frontier
(it falls as the climber climbs and rewards hoarding), and experience
counted per tower (the bank would need converting at every door).

What it looks like: a kill at the Needle's top pays hundreds, not 280,000;
the level after 34 costs 116,000 where it cost 6.2 million; the levels of
set two cost about 360,000 to 410,000 each where they ran to 107 million.

## Progress log

- 2026-12-14: measured today's real numbers at every tower's clear (Knight,
  seed 1: health 972 to 298,597, power 153 to 89,647, enemy health to 1.5
  billion, kill experience to 278,466, a level to 107 million, gold a kill
  to 70,467).
- 2026-12-14: experience (T2, T3) built. Set one's 33 pins hold on the pins'
  own seeds (largest moves: Knight's Ziggurat +8.0%, Hunter's Beacon -8.2%,
  Knight's set +4.1% of a 5% band). The hunt and set two: see the pull
  request. Left: gold (T4), fights (T5).
- 2026-12-14: experience merged and live (pull request 61).
- 2026-12-14: gold (T4) and the left-behind rule (T7) built. What gold is
  worth by tower, measured on six journeys (classes within 3% of each
  other): 0.40, 0.16, 0.077, 0.053, 0.037 in set one, 0.033 in the Hunt,
  0.028, 0.021, 0.016, 0.011, 0.008 in set two. The first try ran the
  Beacon 8 to 11% and the Ziggurat 3 to 10% slow for every class (72 seeds
  against main): gold is relatively plentiful low in a tower and what is
  carried through a door is worth more, so the first training of a tower
  came a floor or two early and a level late. A training's gold priced by
  level made it worse; priced by count, with the Beacon's and the
  Ziggurat's dearer (`TRAIN_GOLD_WORTH`), every set is within 3% of main on
  72 seeds. Level prices were then trimmed 3% for levels 7 to 12 and 5% for
  25 to 34 (`XP_WORTH`). Set one's 33 pins hold on their own seeds. The
  floor reward had to be shrunk too (`FLOOR_REWARD_STEP`): it is a
  polynomial of depth, not a share of a kill, and left whole it paid
  several times a late climb's kills.
- 2026-12-14, later: the full pins showed set two wrong in a way set one
  hid. Under the moon every class bought 2 to 9 trainings where it had
  bought 11 to 13 (and levels with the experience left over): what gold is
  worth falls there as fast as the training curve rises, and the table had
  been held rising, so a training cost about twice the gold it used to. A
  training's gold is now about level from the 25th on (36 to 39 thousand)
  and six journeys buy as many as before. Lesson: compare what is held at
  every tower's clear (level, trainings, ranks) before trusting the pins.
  Then the Blood Ziggurat ran 17 to 36% slow for every class with the
  Blood Needle as much quicker (the Hunter on 12 other seeds: set two 63
  against 64 hours, the Ziggurat 12.2 against 14.3). Its band's gold
  lowered 27% under the measured worth took the Knight and the Spellwright
  to 13%; the Hunter did not move with gold at all, and took 13% more
  experience in that tower (`tower.bloodziggurat.xp` 0.45 to 0.47). Why
  the hours move between those two towers is not understood. Left: fights
  (T5).
- 2026-12-14, later still: `npm run balance` and `splits.test.ts` failed one
  rule: for the Hunter every point in speed beat an even split at 10 of
  the 15 checkpoints the rule reads (two journeys; the line is half). On
  six journeys it was 40% on main and 49% with the gold: he sat close to
  the line and his journeys moved. A point of his speed is now 4.7% of it,
  not 5% (`pointShare`): 12 of 28 on four journeys, the test passes.
- 2026-12-15: gold checked on its final numbers: all 72 pins hold (largest:
  the Hunter's Blood Ziggurat +19% of 30, the Spellwright's Blood Beacon
  +16% of 30; set totals within 7%), `npm run balance` 0 failed, 758 tests.
  Three saves of version 19 load with their gold shrunk. Left: fights (T5).
