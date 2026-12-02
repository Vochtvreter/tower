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

Why: how far a climb gets follows roughly the product of what the stats do,
and a product is flat around a balanced mix. A formula alone will not move
the best split far from even. What can is situational pressure: floors whose
enemies lean hard on one threat (swarms of small hits, armored foes, big
hitters, venom), and item costs that leave a hole for points to fill. The
item costs are the natural lever (the item session is tuning them against the
stat jobs). Measure with the quarter-split sweep, not by feel.

## A climber whose points go unspent stops growing

Found 2026-12-02. Levels give only points now, with no automatic health or
power, so a player who never opens the Build tab grows only through gear. The
gate card and the Build tab badge already call out unspent points; watch
whether players miss them. If they do, the fix is in the UI, not an
automatic spend.

## The Knight is the slower class in tower II, and Fang Root can stall him

`balance.test.ts` plays tower II on one seed per class. After the item cost
retune, six seeds by hand (bot, seeds 1 to 6 × 7919): the Knight clears the
Fangs in 199 to 255 minutes, the Spellwright in 137 to 180, and all twelve
clear. The test's own seed passes, but on seed 2 the Knight spends 45% of the
Fangs on floor 11 (Fang Root, an elite room of Serpents and Gargoyles), over
the test's 40% ceiling for any one floor; on the other five seeds his
biggest floor is 23 to 35%. His deaths there are mostly big Serpent and
Wraith hits, which armor stops less of now. Levers: the Knight's tower II
kinds, `USUAL_HIT`, or Fang Root's mix. Rerun six seeds after any of them.

## Gold has little to buy

Found 2026-12-02, with the item rework. Gold upgrades are gone, and the shop
sells rare at most and only what the collection would keep, so once a
climber holds rares of their kinds the shop has nothing for them. A
bot-played Spellwright save had 16,000 gold by floor 9 of the Spire. Gold
still pays for new stock, but nothing meaningful scales with it. Needs a new
use for gold (one that does not bring back an item score or an equip-best).
