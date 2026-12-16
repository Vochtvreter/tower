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
- **T5 (must). Fights.** Real health and damage become small; the lens
  (`SHOWN_POWER`, `SHOWN_DIV`) ends at 1 and is removed; saves migrated.
  The owner's calls (2026-12-15, two cards): shrink the fights for real,
  and do the full rebalance it takes (every class in every tower refitted,
  health first, then damage, in stages; class and build balance will shift
  in ways the pins cannot catch). The stages:
  - **T5a (must). Health, stage 1.** A climber's health is on the fights'
    own scale (`REAL_FIGHTS`, `realHealth`, the tables `REAL_HEALTH` in
    data/classes.ts): the health of the class, its levels and its gear is
    read off the class's table, half the plain total for a new climber and
    a few thousand where it was a few hundred thousand. A monster's blows
    are put on the same scale floor by floor (`blow`, `blowTop` on a
    tower's tune, `blowAt`; a tainted monster's `taintBlow`, a final
    boss's `FINAL_BLOW`, `BLOOD_FINAL_BLOW`). Both are measured (below),
    so the fight at a climber's frontier is the fight it was.
  - **T5b (must). What is laid over health in shares keeps its share.**
    Stat points, the Weighing, stones, potions and a pact multiply the
    health on the scale; regen is scaled with it (`hpScale` on the stats),
    and so is health made from damage dealt (Siphon Verse, Blood Tithe).
    Without this a point in health was worth under half a point in
    anything else and the point-split rule failed (speed beat an even
    split for two classes).
  - **T5c (must). The lens follows.** Health is shown as the fights count
    it (`Shown.hp` is 1); a part of the plain health (a level's growth, a
    gear line) is shown as its share of it (`Shown.part`).
  - **T5d (must). Damage, stage 2.** A climber's hits are on the fights'
    own scale (`REAL_DAMAGE`, `dmgScaleOf`, the tables `REAL_POWER`,
    `dmgScale` on the stats, laid on in `strike` after armor has weighed
    the plain hit): one factor for every hit, read off the class's table at
    the power of the class, its levels and its gear times how far their
    speed has grown. Half the plain hit for a new climber, a few
    thousandths late. A monster's health is on the same scale floor by
    floor (`life`, `lifeTop`, `lifeAt`; `taintLife`, `FINAL_LIFE`,
    `BLOOD_FINAL_LIFE`). What multiplies a hit keeps its whole worth: stat
    points, skills, crits, perks, stones and pacts. Health made from
    damage is counted from the plain hit. The lens follows: damage is
    shown as it is (`Shown.dmg` is 1) and plain power times the climber's
    `dmgScale`.
  - **T5e (must). Armor, the lens removed, saves.** Armor is small for
    real (`REAL_ARMOR`, `realArmor`): the armor a climber has is its plain
    total on the curve the lens showed it on (half for a new climber, by
    the power 0.45 from there), and a hit is weighed against what the
    armor weighs (`armorWeight`, the plain total; `weightOf`). Armor only
    ever acts as a share against a hit's size, so this changes no fight:
    unlike health and damage it needed no fit. The lens is gone
    (`SHOWN_POWER`, `SHOWN_DIV`, `squash`, `shownTotal`): `shown.ts` only
    puts a part of a plain total beside the climber's total. Saves hold
    none of the fights' numbers, so nothing is migrated.
- **T6 (should).** The Knight's Mending heals on a kill (`MEND_KILL`): done,
  at 12; the owner's 30 breaks the Beacon's pin.
- **T8 (must). The Blood Moon grows slower** (the owner's calls,
  2026-12-16: "numbers should always go up, never down, just the scale at
  which they grow should not be as rampant"; about 4 times slower; Power
  counts crits). Through act two a climber's damage a second grew about 35
  times (the Spellwright's 50) where the sheet's Power grew 5: the scales
  of T5 hold the class, its levels and its gear, and act two is where
  crit, stat points and skills pile on outside them. So once a climber's
  Blood Moon has risen, what its hits do grows by the power `1 -
  MOON_SLOW` (0.63; `MOON_SLOW_OF` a class) of what the Power shown grows
  past the win (`moonMeasure`: what a swing does on average, crits
  counted; `MOON_FROM` a class, or the
  climber's own at its win if that was more, `moonFrom`, so no hit falls
  as the moon rises). It is one more factor in `dmgScale`, so every hit
  keeps its share and power, speed and crit keep their worth beside each
  other; what the sheet does not hold (skill ranks, the large stones, a
  pact) counts for more beside them. The blood towers' `life` and
  `BLOOD_FINAL_LIFE` are fitted to it against set two's pins; set one and
  the hunt do not read it and play exactly as before. The Power shown is
  what a swing does on average, crits counted (`shownPower`, `critWorth`):
  with crit in the measure and out of the Power shown, a rank of crit
  bought under the moon made the Power shown fall.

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

## How the fights' health scale was measured

Only one factor for both sides keeps a fight exactly, and the lens took it
from the climber, so a monster showed differently to each climber. For
real numbers each side needs its own: a monster's from its tower and
floor, a climber's from its own health. They agree only along one journey,
so the bot's journey is the reference: four journeys a class through both
sets with the scale off, sampled at the gate every ten game minutes (the
climber's health without points or anything laid over it, and its frontier
floor). Fitted together: a blow scale a tower, even in the logarithm from
its first floor to its last, and a health table a class over the logarithm
of plain health, smooth (its slope between 0.25 and 0.75 of plain growth).
After the fit each class's health is within 2% of the exact scale in every
tower. What it cannot keep: a climber off the reference (floors under the
frontier are tougher, health beyond the journey's is worth under half what
it was, so the bot buys more speed and armor), which moved single towers
by up to 18%; three local corrections of a few percent on the tables (the
Knight's Ziggurat and Needle, the Hunter's Ziggurat) brought set one's
pins in. The scripts and samples are in the project files
(`slowdown/fights-fit/`): rerun them when a class's growth, the gear's
sizes or a tower's depth change by much.

A first fit put the points inside the scale. It held the pins too, but
only with a dozen corrections, and the point-split rule failed: with the
bot's points changing from tower to tower, no smooth table fits.

## How the fights' damage scale was measured

As health was: the same four journeys a class, sampled at the gate with
the scale off (the climber's power without points or anything laid over
it, and its frontier floor), a life scale a tower and a power table a
class fitted together. The exact fit left every pin about 20% slow, and
these things were learnt on the pins:

- **A tower's low floors.** A climb walks every floor under the frontier,
  and there the monsters' health now stands higher against the climber's
  hits than it did (the hits grew by less than the plain ones had). So
  each table sits above the exact fit, by a correction a class and tower
  (on a straight line between towers; `corr-damage.json`), and the first
  two towers start lighter than their fit.
- **The hunt.** The tainted and the final boss stand still while the
  climber's power grows by a third; on a compressed table its hits grew
  by a seventh and the hunt took 35% longer for every class. The tables
  keep the plain growth across the hunt's range (a ramp of 26% to 45%),
  and every blood tower's life carries it. Making the hunt's
  monsters lighter did nothing: it was the climber's growth that was
  missing.
- **Heavy swings.** A first build weighed a swing that stands for many
  plain ones for less than their sum, to keep single hits small. Speed
  then lost most of its worth, and putting every point in health beat an
  even split of the Knight's points at 9 of 14 checkpoints. Taken out:
  hits are bigger where speed is high, and every stat is worth what it
  was.
- **A new climber.** With the first floors lighter a climber with nothing
  raised got past floor 2 on 10 to 18 of 30 first climbs (the rule is 1),
  and at a third of the plain numbers the least hit of 1 was a bias of
  its own. A tower's first two floors share one life, the tables start
  at half the plain power as the first tower starts at half the plain
  health, and a new climber's first fights are the plain ones exactly.

- **Speed.** With power alone on the scale all 72 pins held, and a level
  60 Hunter's hits still read 15,000 to 115,000 where the lens had shown
  a few thousand: late speed is thirty times the first and multiplied
  every hit in full. The table is read at power times speed's growth
  (of the class, its levels and its gear; points stay outside), the
  journeys were sampled again and everything refitted: late hits came out
  about nine times smaller.

- **How hard to squeeze.** That fit grew the table by 0.45 of the plain
  growth; all 72 pins held and a level 60 Hunter's crits still read up to
  27,000 where the lens had shown about 4,500, since stat points multiply
  the hit outside the table. The tables now grow by 0.30: his crits read
  3,000 to 16,000. On the stronger squeeze levels came short where hours
  held (the Knight left the Spire at level 5 for 6 whatever its hours, the
  Spellwright the Fangs at 11 for 12 and the Blood Ziggurat at 53 for
  57): a climber walked the middle floors slower and the top quicker, so
  a tower was cleared on fewer kills. A table cannot answer that (it may
  not fall, and between two towers it was already as flat as allowed):
  the tower's own floors do. The Spire, the Fangs and the Blood Ziggurat
  rise more steeply than their fit (lighter middle floors, a heavier
  top), and the Blood Needle's life is 7% over its fit for the stronger
  climbers that now reach it.

The tables never fall (a slope of at least 0.15 of plain growth), so more
plain power is always more power. The script, its corrections and the
samples are in the project files (`slowdown/fights-fit/`: `alsd.cjs`,
`corr-damage.json`, `refx/`, `damage-sampler.ts`).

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
- 2026-12-15, fights, stage 1 (health, T5a to T5c): built and fitted as
  described under "How the fights' health scale was measured". A full
  `npm run pacing` before the Hunter's first level was lowered: all 72 pins
  hold (set one's towers within 8.4%, totals within 2.4%; hunts +0.4%,
  +5.9%, +9.4%; closest to their lines the Hunter's Blood Spire +27% and
  Blood Needle -26% of 30). A new Hunter then got past the second floor on
  5 of 30 first climbs (the rule is 1): his health at level 1 is 46% of
  the plain total, and the table is met again a quarter over it; his set
  one pins were refitted for it (three corrections), and his 24 pins
  replayed: all hold (set one's towers within 3.7%, hunt +2.0%, Blood
  Ziggurat +22.8% of 30, set two -0.4%). 767 tests pass; `npm run
  balance` 0 failed, 23 to look at. Three late saves load in the built
  game (a Knight at the Needle shows 732 health). Left: damage (T5d),
  armor, the lens and saves (T5e).
- 2026-12-16, fights, stage 2 (damage, T5d): built and fitted as described
  under "How the fights' damage scale was measured", three designs in
  (power alone, then power times speed's growth, then a stronger
  squeeze). A full `npm run pacing` on the final tables: all 72 pins hold
  (set one's towers within 8.1%, totals within 2.7%; hunts +10.4%,
  +13.7%, +9.4%; set two's totals -11.9%, -1.1%, -3.0%; closest to their
  lines the Knight's Blood Needle -19.8% of 30 and the Spellwright's hunt
  +13.7% of 15). `npm run balance`: 0 failed, 25 to look at (the Needle's
  parity between Knight and Hunter failed at 1.67 on the way and was
  brought to 1.39 by two corrections). 777 tests pass, three of them
  with fixtures moved: two gearless climbers in the away tests were given
  two more levels (levels alone carry less far), and a Fangs climb's
  lower bound went from 90 to 80 minutes. Three late saves load in the
  built game with no errors: a level 60 Hunter at the Blood Needle shows
  power 108 and crits of 2,800 to 16,500 (the lens showed about 4,500),
  a level 35 Knight at the Needle hits of 170 to 1,700. Not measured:
  builds off the bot's journey (a climber far ahead in levels and behind
  in gear, or the other way) fight differently than they did, and the
  pins cannot see it. Left: armor, the lens and saves (T5e).
- 2026-12-16, fights, last stage (T5e): armor on its curve in the stats
  and the lens removed. `scripts/golden.cjs`: all 69 fingerprints match
  the game before (with the journeys' reported armor held equal, the one
  thing in them that is meant to change), so the pins stand as measured
  for stage 2.
- 2026-12-16, the Blood Moon grows slower (T8): built and fitted. The
  first build measured a climber by damage a second on the sheet (power
  times speed's growth times crit) and held set two's pins, but in the
  built game a level that brought speed made the Power shown fall (the
  level card read "-0.8 power"): the measure is now the Power shown itself,
  and a test buys every level, point and gear rank on a late save and
  checks none lowers what a swing does. Fitted on set two alone from the
  games at the win (`--keep-wins`, `--wins`), six rounds: `MOON_SLOW` 0.63,
  `MOON_SLOW_OF` 1.115 / 0.985 / 0.972, `MOON_FROM` 500 / 450 / 588, the
  blood towers' `life` lower tower by tower (the Blood Spire's door as it
  was and its top 0.83 of it, the Blood Needle's 0.32 and 0.27),
  `BLOOD_FINAL_LIFE` a quarter, and the Blood
  Ziggurat's experience 0.47 to 0.52 (the Spellwright cleared it at 54
  for her pin's 57 with its hours held). The full `npm run pacing` on the
  code as built: all 72 pins hold. Set one's totals -1.7 / +2.7 / -0.6%
  and the hunts +10.4 / +13.7 / +9.4%, as before it; set two's totals
  -1.0 / -4.8 / -0.7%, its largest moves the Knight's Blood Beacon +18.9%
  and the Spellwright's Blood Ziggurat -13.2% (band 30%). Two full runs
  before it each broke one of the Spellwright's level pins by a level
  (her levels sit a level under their pins at every blood tower): a kept
  win from before `moonFrom` plays her differently than a full run, so
  keep the wins afresh. One climb from each idle-audit save, before and
  after: a Knight at the end hits for 1.8K where it was 7.6K (the Hunter
  3.5K for 12K, the Spellwright 2.5K for 10K), monsters stand at up to
  1.2M where it was 4.7M, the Blood Needle's boss as fought about 2M for 7.4M and
  the Reborn about 5M for 20M; the Power shown runs 424 at the win to 915
  (the Hunter 581 to 1,336, the Spellwright 440 to 1,073). The Reborn
  (`scripts/bloodfinal.cjs`, one seed a class, played before the Blood
  Ziggurat's experience was raised): an attempt at the Blood Needle's
  clear with the whole Pentagram takes 84 / 63 / 91% of its health where
  it took 81 / 84 / 74%, and it falls after 7.8 / 9.2 / 0.1 hours where
  it took 12.6 / 3.6 / 0.1; an empty board takes 38 / 46 / 29% where it
  took 32 / 34 / 25%, and the Hunter with an empty board now wins after
  17.7 hours where 40 were not enough: what the sheet does not hold counts
  for more, as T8 says, and one seed cannot size it. Not measured: the
  stones' farm, the worth of each thing in act two (ISSUES.md), and no
  save was migrated: a climber past the win reads smaller numbers and
  fights as it did.
- 2026-12-16, later (T8 on the main of that evening): the Unsealed's new
  phases landed meanwhile and shorten the hunt, so a climber wins with two
  or three fewer trainings and starts act two weaker. Main itself then
  holds 70 of the 72 pins: the Spellwright's Blood Spire takes 9.0 hours
  for a pin of 6.34 (+42%) and the Knight clears it at level 37 for 39
  (set two alone from main's own wins; the log is in the project files,
  `big-numbers/main-moon.log`). With this merged in, the fit of the entry
  above broke four pins, the Knight a sixth slower than main's, so his
  `MOON_SLOW_OF` went from 1.115 to 1.04. From the same wins it then holds
  69 of 72: main's two (the Spellwright's Blood Spire +51%, the Knight's
  level there 37) and the Knight's Blood Fangs level, 42 for a pin of 45
  where main has 43 (band 5%). Set one and the hunts are main's (hunts
  +5.4 / +0.3 / -6.9%); set two's totals are +3.4 / +4.3 / +2.9% of the
  pins where main's are +1.4 / +4.1 / -4.1%. The pins were not recorded
  again: that is the owner's to say. The Knight's figures above were
  measured with 1.115; with 1.04 his late hits are a little larger.
- 2026-12-16, night (T8 on main dff4480): the Unsealed's pacing was put
  right on main (the hunts are +10.9 / +13.5 / +9.3% again), and with that
  merged in the full `npm run pacing` on this code holds all 72 pins, the
  Knight's `MOON_SLOW_OF` at 1.04: set one's totals -1.7 / +2.7 / -0.6%,
  set two's +2.4 / -8.2 / +0.2%. No pin was recorded again. The wins of
  that run are kept (`big-numbers/wins4.json`).
