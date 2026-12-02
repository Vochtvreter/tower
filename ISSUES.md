# Known issues

Problems found and not fixed yet, with the evidence for each. Add an entry
when you find one; delete it in the commit that fixes it. "Rooms" below is
forecast depth (the Crooked Spire has 23 rooms, the Twin Fangs 24); one
climb's luck moves a result by about ±0.8 rooms.

## An even split of stat points is always close to the best one

Found 2026-12-02, after the stats got their own jobs (armor against small
hits, power through enemy armor, speed for skills, fury against long fights;
levels give only points).

Dumping all points into one stat now costs 1 to 12 rooms, and the best split
differs by class and stage. But spreading points evenly is never more than
about 0.6 rooms behind the best split, so a player who never thinks about it
still does fine. Measured on the item-rework gear (bot-played saves, seed
7919, every split of the points in quarters, 30 forecast climbs each; splits
are health/armor/power/speed):

| Checkpoint | best split | even split | all health | all armor | all power | all speed |
| --- | --- | --- | --- | --- | --- | --- |
| Knight, Spire F8 | 2020: 16.2 | 15.7 | 15.1 | 13.4 | 14.4 | 12.9 |
| Spellwright, Spire F8 | 1120: 16.7 | 16.1 | 14.7 | 14.0 | 15.3 | 13.6 |
| Knight, Spire top | 1021: 22.7 | 22.4 | 19.9 | 17.6 | 19.2 | 18.1 |
| Spellwright, Spire top | 1111: 22.7 | 22.7 | 18.8 | 21.4 | 18.5 | 17.0 |
| Knight, Fangs F8 | 1012: 15.0 | 15.0 | 13.0 | 6.2 | 8.2 | 8.7 |
| Spellwright, Fangs F8 | 1111: 16.0 | 16.0 | 10.8 | 13.1 | 10.2 | 10.1 |
| Knight, Fangs F11 | 3100: 19.3 | 19.1 | 15.1 | 7.5 | 8.7 | 8.1 |
| Spellwright, Fangs F11 | 1111: 23.1 | 23.1 | 13.5 | 15.7 | 11.6 | 12.2 |

The table predates the item cost retune. The same sweep after it (seed 7919,
checkpoints a little earlier) still puts the even split within 0.8 rooms of
the best: Knight Spire F8 −0.2, Spire top −0.5, Fangs 0.0; Spellwright Spire
F8 −0.8, Spire top −0.1, Fangs 0.0. Dumps cost 0.8 to 3 rooms in the Spire
and 4 to 12 in the Fangs.

Fewer, bigger points did not change this on their own. With one point a
level (about ten times the old size, levels about 2.5 times as slow), same
sweep, seed 7919: Knight Spire F8 (4 points) best 2110 16.4, even 15.8;
Spire top (10 points) best 2200 23.5, even 23.1. Spellwright Spire F8 (3
points) best 2020 16.0, even 15.5; Spire top (10 points) best 1120 22.4,
even 22.3. With so few points early on, "even" can only be rough.

Why: how far a climb gets follows roughly the product of what the stats do,
and a product is flat around a balanced mix. A formula alone will not move
the best split far from even. What can is situational pressure: floors whose
enemies lean hard on one threat (swarms of small hits, armored foes, big
hitters, venom), and item costs that leave a hole for points to fill. The
item costs are the natural lever (the item session is tuning them against the
stat jobs). Measure with the quarter-split sweep, not by feel.

`npm run balance` warns about this at every checkpoint: after the Fangs'
second knee, the best split beats even by 0.0 to 0.9 rooms for both classes
(seed 7919). Second Wind coming back with damage took away most of the
Knight's lean on health in the Fangs (top: best 3100 beat even by 1.6 rooms
before, 2101 by 0.6 after; F8: even is best).

The bot's own Spellwright spread (2:1:2:1, `ORDER` in `bot.ts`) is 1.7 rooms
behind an even split at the top of the Fangs (20.8 against 22.4), and about
level with it elsewhere.

Kits can do it too: Iron Will (armor held against big hits, poison halved)
made health the Knight's best stat in the Fangs for a while.

Forecast depth is not the whole story. Giving the bot's Knight a
health-heavy order (about 2:1:½:½, what the sweeps rated best) made it
slower, not faster: Spire 107 to 120 minutes, Fangs 157 to 192 (30 seeds).
Power and speed also earn XP and gold faster, which a forecast of one climb
does not see. Skills show the same: in forecasts every Knight tree skill
rates above Cleave (Unbroken in its place: +0.4 to +0.6 rooms), but a bot
that swaps Cleave for Unbroken from level 10 clears the Spire in 111 minutes
instead of 101 (60 seeds). Judge offense by climbs played, not by one
forecast.

## A climber whose points go unspent stops growing

Found 2026-12-02. Levels give only points now, with no automatic health or
power, so a player who never opens the Build tab grows only through gear. The
gate card and the Build tab badge already call out unspent points; watch
whether players miss them. If they do, the fix is in the UI, not an
automatic spend. The same goes for a row of the skill tree with nothing chosen
in it: a new row is not filled by itself, and the level bar, the log, the Tree
and Build tabs and the gate card call it out instead.

## Towers III to V: levels balloon with depth

Found 2026-12-02 by previewing towers III to V as copies of the Twin Fangs
placed at base depths 20, 32 and 44 (tier III to V gear; 3 seeds per class,
the bot playing all five in a row). XP grows by 36% per level of depth with
no knee, while the cost of a level grows by a power of the level, so the
climber's level runs away: about 11 after the Spire, 25 to 27 after the Fangs,
then about 100, 250 to 310 and 720 to 740 after III, IV and V. Times are in
range (game hours at 1x, Knight / Spellwright): III 5.8 / 6.5, IV 5.8 / 9.3,
V 7.3 / 3.9, with one Spellwright seed not clearing V in 12 hours; all five
in about 23 to 26 hours. With the top ease counted by depth instead of per
tower, III, IV and V went by in 80 to 90, 40 and 18 minutes.

For whoever builds the towers: level numbers in the hundreds, hundreds of
points to place one at a time, and the elites' health settling at its floor
of 1.5x from depth 22 (`eliteHp`) are worth deciding on before tuning
`baseDepth`. Run `npm run balance` with each new tower: it holds every tower
to `towerHours` and to taking longer than the one before.

## The Knight's Spire leans on floor 9

Found 2026-12-02, after the top-of-tower ease made the Spire's last two floors
gentler. On 60 seeds floor 9 takes a median 26% of the Knight's Spire (23%
before) and 5 seeds spend 40% or more there (2 before); the Spellwright's
floor 9 takes 21%. Floor 9 is where the pool turns to Bone Guards and Lantern
Wraiths only.

## Levels carry most of every tower

Found 2026-12-02 with the power check in `npm run balance` (forecast depth at
each tower's top floor, then with the levels or the gear gained in that tower
put back as they were on entry; first three seeds). Levels carry 64% of the
Spire's progress for both classes and 74 to 76% of the Fangs'; gear 19 to
31%. The line is 65%. The owner's aim is that stat points never make the other
systems pointless, and that gear matters through its tier, not through lucky
rarity: a climber keeping nothing above rare clears both towers on every seed,
5 to 16% slower, which is as it should be.

Tempering (gold raises an owned item one rarity at a time, up to epic) gave
gold a use (43 to 86% of it spent, against 1 to 2%) and shortened the waits
for a new floor a little, but did not move these shares: levels 66 to 76%,
gear 12 to 23% (30 seeds, power on 8). Climbers now enter the Fangs on
tempered tier I gear, so the Fangs add less gear on top.

A retune on top of tempering reaches the shares (items 1.6x bigger, with
TIER_SCALE [1.6, 3.52, 7.74, 17.03], a unique multiplier of 3.4 to keep the
tier rule, points 0.6x for health, armor and power and 0.27 for speed;
tempering 10/45/120): levels 45 to 61%, gear 31 to 53%, rare-only at most
1.3x slower. It was not applied, for what it costs (30 seeds):
- the waits for a new floor grow (Fangs median 54 to 67 minutes, against 35
  to 43), because gear comes in finds and tempering steps rather than every
  level;
- the Spellwright's Fang Root (floor 11) stalls on 7 of 30 seeds, and a
  typical seed of the pacing test's spends 42 to 46% of her Fangs on one
  floor, which the test pins under 40%;
- the early Spire goes 2 to 3 climbs quicker (floor 6 on climb 7 or 8,
  against 10), under the pacing test's floor of 8;
- with points smaller, putting every point in speed sits right at the line
  of beating an even split for the Spellwright at Fangs F8 (speed points at
  0.3 cross it; 0.27 stays 0.5 rooms under).
Harder easing at the top of the towers (0.3 instead of 0.5) made the
Spellwright's Fang Root worse, not better (11 of 30 seeds).


