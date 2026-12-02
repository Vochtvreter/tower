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

Kits can do it too. Since Iron Will holds the Knight's armor against big hits
and halves poison, his best split in the Fangs leans on health (2101 or 2200),
and the even split falls about 2 rooms behind it (Fangs F11: best 23.2, even
21.2; Fangs F8: 17.0 against 16.2).

## The first level-up comes late

Found 2026-12-02, after levels were made slower (`xpToNext` in
`src/game/data.ts`). The bot's first level-up now comes on climb 5 to 11
(seeds 1 to 6, both classes), where it came on climb 2 or 3, and the second
skill (Shield Bash, Ward Page) comes with it. After that a level comes about
every five climbs. Until then a new player has no points to spend. Gear
still arrives within three climbs (pacing test). If the start feels empty,
a cheaper first level (only `xpToNext(1)`) would fix it without moving the
rest of the curve.

## A climber whose points go unspent stops growing

Found 2026-12-02. Levels give only points now, with no automatic health or
power, so a player who never opens the Build tab grows only through gear. The
gate card and the Build tab badge already call out unspent points; watch
whether players miss them. If they do, the fix is in the UI, not an
automatic spend. The same goes for a row of the skill tree with nothing chosen
in it: a new row is not filled by itself, and the level bar, the log, the Tree
and Build tabs and the gate card call it out instead.

## Progress in tower II comes in lumps

Found 2026-12-02, after fixing the Knight's Fang Root wall (Iron Will now holds
armor against big hits and halves poison; Shield Bash starts an enemy's fury
over). Six seeds by hand (bot, seeds 1 to 6 × 7919): the Knight clears the
Fangs in 134 to 194 minutes and spends 8 to 63 on Fang Root, level with the
Spellwright (137 to 180, and 23 to 61 on Fang Root). But on two of the six
seeds one floor still takes 43 to 46% of his climb (the test's ceiling is 40%;
its own seed is at 27%), against at most 35% for the Spellwright. It is not a
wall on one floor: when he first reaches floor 11 or 12, most of his climbs
still die on floors 9 to 11 (Spire Serpents), and one lucky climb then carries
him through two floors at once. The bot's point split also leaves about 2
rooms on the table there (see above), so a player who builds well gets through
sooner than the bot.

Since the slower levels it hits both classes: over seeds 1 to 6, one floor
takes over 40% of the climb on about one seed in six for each (Knight 48%,
Spellwright 49% with one point a level; 46% and 51% with three). The seed the
pacing test used landed on one, so the test now looks at three seeds: the
median under 40% and none over 55%.

With the skill tree as rows of two (merged on top of the slower levels), seeds
1 to 6 show no floor over 40% for either class: Knight Spire 102 to 124
minutes (biggest step 23 to 26%), Fangs 123 to 180 (20 to 37%); Spellwright
Spire 108 to 138 (23 to 33%), Fangs 161 to 207 (23 to 32%). That rests on the
bot taking Glacial Tomb over Frost Script: with Frost Script the Bell Warden
held one Spellwright seed in three at 42 to 45% of her Spire climb. Six seeds
is a small sample for something one seed in six showed before, so this stays
open until more seeds agree.

## Gold has little to buy

Found 2026-12-02, with the item rework. Gold upgrades are gone, and the shop
sells rare at most and only what the collection would keep, so once a
climber holds rares of their kinds the shop has nothing for them. A
bot-played Spellwright save had 16,000 gold by floor 9 of the Spire. Gold
still pays for new stock, but nothing meaningful scales with it. Needs a new
use for gold (one that does not bring back an item score or an equip-best).
With five towers it only grows: the bot holds about 1 million gold after the
Beacon, 3 million after the Ziggurat and 10 to 20 million after the Needle,
while a rare tier V item costs about 280,000.

Tree resets are a use for gold now, but an occasional one: a bot-played
Knight (seed 7919) holds about 63,000 gold when the Spire is cleared, around
level 11, where resets cost 2,750, 5,500, 11,000 and 22,000 in turn, so only
the fourth bites. Measured income (before the slower levels, in game time):
about 5,000 gold by 20 minutes, 35,000 by 75, 65,000 at the Spire's clear and
350,000 at the end of the Fangs.

## In the Twin Fangs, Siphon Verse leads Ward Page

Found 2026-12-02, with the skill tree as rows of two. Each row's two skills
were tuned to come out close in forecasts (bot-played saves, seed 7919, 40
climbs each, the bot's other picks kept). They do in the Spire: no pair is
more than 0.7 rooms apart. In the Fangs two Spellwright pairs lean one way:

| Checkpoint | Ward Page / Siphon Verse | Frost Script / Glacial Tomb | each row left empty |
| --- | --- | --- | --- |
| Fangs F7 | 12.9 / 14.0 | 14.0 / 13.8 | 11.6 / 12.5 |
| Fangs F9 | 15.4 / 16.2 | 16.2 / 15.3 | 14.5 / 14.7 |
| Fangs F11 | 18.8 / 20.7 | 20.7 / 19.9 | 16.8 / 17.0 |

Healing answers poison and a ward does not, so Siphon pulls ahead the longer a
climb runs into venom. Frost Script's lead over Glacial Tomb is smaller (up to
0.9 rooms at the top) and may be luck between checkpoints. A lean by tower is
what the rows are for (Iron Will leads Riposte in the Fangs by 0.6 to 1.6
rooms for the same reason, and the two are even in the Spire), but 2 rooms is
more than a pick should decide. If Ward Page should hold its own there, the
lever is something wards do about poison, not a bigger ward: a bigger ward
also lifts it in the Spire, where it is even now.

## The classes take the later towers at different speeds

Found 2026-12-02, with towers III to V and their rules. Bot-played, seeds 1
to 4 (× 7919), median minutes to clear (Knight / Spellwright): Spire 114 /
126, Fangs 156 / 206, Beacon 184 / 218, Ziggurat 271 / 190, Needle 268 /
368. Both classes together take longer tower by tower (that is what the
pacing test checks), but each class has a flat spot: the Knight takes about
as long in the Needle as in the Ziggurat, and the Spellwright clears the
Ziggurat faster than the Beacon, because her best lean under the Weighing
(speed up, armor down) pays her more than his (armor up, power down) pays
him. The Spellwright is also slower than the Knight everywhere but the
Ziggurat; before the usual hit counted for more against armor past the
second tower (`hitSize`), the gap was about 2x. In the Beacon the Brine
Crab's armor and the Storm Jelly's poison cost her most (a measurement from
before the rules: at crab armor [20, 2] her median dropped from about 245 to
200 minutes). Luck between seeds is large in the late towers (one Needle
climb took 48 minutes, another 549), so look at four or more seeds.

## The Needle's echoes lift every build more than they reshape it

Found 2026-12-02, with the tower rules. Forecasts on bot-played saves (60
climbs, depth in rooms, rule on / off): Spellwright Ward Page / Siphon Verse
4.6 / 7.1 against 3.8 / 6.0; Meteor Verse / Storm Canto 6.9 / 7.1 against 5.0
/ 6.0; Knight Second Wind / Unbroken 12.3 / 10.9 against 6.6 / 4.7. Echoes add
1 to 6 rooms to everything; only Meteor Verse against Storm Canto narrows
much. Siphon Verse stays ahead of Ward Page because echoed hits leech too.
The Needle's enemies have more health to make up for the lift. If the Needle
should ask for a different build, an echo that only repeats damage and
control (not leech, heals or wards), or a weaker echo with a bigger share for
skills that fire rarely (Meteor Verse, Glacial Tomb), would tip the rows
more; measure with the same forecasts.

## Stacking venom barely moves the best build in the Fangs

Found 2026-12-02, with the tower rules. It makes the Fangs about 20 minutes
longer for each class, but the best split of points hardly changes: Knight
at the Spire's top, Fangs forecasts (rooms, rule on / off): even split 8.7 /
9.1, health-heavy 8.7 / 9.0, armor-heavy 5.5 / 5.7. Poison is small next to a
bite (`VENOM_SHARE`), so even three stacks do not shift health against armor.
A bigger share in the Fangs only, or a poison that grows with each stack,
would; retune the Fangs' pacing after.

## The Weighing punishes giving up speed very hard

Found 2026-12-02. Playing the Ziggurat with each lean (bot, two seeds,
minutes to clear): any lean that puts the fewest points in speed takes over
12 hours for either class, against 2.5 to 5 for the others. Speed feeds hits,
skills (`tempo`) and through them how fast fights end, so a quarter less of
it compounds with fury. It is a real lesson for the tower, but a player
testing leans at the gate could read it as broken. The planner's forecast
shows it before the climb.

## Levels run past 100 by the last tower

Found 2026-12-02, with towers III to V. Levels give only points, so they are
one of the two engines that carry a climber up (gear tiers are the other, and
can only step about 1.85x a tower). With experience growing more gently past
the second tower (`REWARD_SOFTEN`), the bot is around level 50 to 65 at the
Beacon's top, 65 to 125 at the Ziggurat's and 90 to 145 at the Needle's (it
was 300 before that; a long tower brings more levels into the next one, which
then goes faster). That is 20 to 35 levels a tower where the first two take about a dozen,
and with flat points (225 health each) a late point means less. The skill
tree is full by level 14, so nothing new arrives with those levels. If later
levels should feel like events again, the lever is fewer, bigger points late
(points that grow with level or tower), retuned with the pacing test.

## Late towers can still go in lumps

Found 2026-12-02. Over seeds 1 to 4, the biggest wait between first reaching
one floor and the next is usually 25 to 45% of a later tower's climb, but one
lucky climb can reach a floor early and make the next step look like a wall:
the Spellwright on seeds 1 and 2 first reached the Needle's top floor at about
40% of her climb, then took the rest to clear it, dying mostly on floors 6 to
11, not to the Eclipse (2 of 79 climbs). The pacing test holds the median step
under 45% and every step under 75% (with the tower rules one Needle climb
came to 67%).
