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

## The Bell Warden holds the Spellwright at the top of the Spire

Found 2026-12-02 on 60 seeds per class (`npm run balance -- --seeds 60
--sweep off --skills off`), after merging the slower levels and the tree of
rows into the progression checks. 10 of 60 Spellwright seeds spend 40% or
more of the Spire on floor 12 (worst 48%); the boss takes a median 27% of her
Spire, against 16% for the Knight. Main's own note already pointed at it: it
rests on the bot taking Glacial Tomb over Frost Script, and with Frost Script
the Warden held one seed in three.

The Twin Fangs are smooth for both now: 4 and 5 seeds in 60 over 40%, spread
over floors 8 to 12. Without the second depth knee, the lighter deep elites
and Second Wind's recharge, the Spellwright's Fang Root went back to 26% of
her climb and 13 seeds in 60 over 40% (Fangs 181 minutes against 149).

## Gold has little to buy

Found 2026-12-02, with the item rework. Gold upgrades are gone, and the shop
sells rare at most and only what the collection would keep, so once a
climber holds rares of their kinds the shop has nothing for them. A
bot-played Spellwright save had 16,000 gold by floor 9 of the Spire. Gold
still pays for new stock, but nothing meaningful scales with it. Needs a new
use for gold (one that does not bring back an item score or an equip-best).

Tree resets are a use for gold now, but an occasional one: a bot-played
Knight (seed 7919) holds about 63,000 gold when the Spire is cleared, around
level 11, where resets cost 2,750, 5,500, 11,000 and 22,000 in turn, so only
the fourth bites. Measured income (before the slower levels, in game time):
about 5,000 gold by 20 minutes, 35,000 by 75, 65,000 at the Spire's clear and
350,000 at the end of the Fangs.

`npm run balance` now measures it and warns (12 seeds, medians): the bot
spends 1 to 2% of the gold it earns. Knight: 57,000 earned in the Spire,
1,100 spent; 212,000 in the Fangs, 4,900 spent. Spellwright: 84,000 and
760; 297,000 and 4,900. Its line is 25% over a whole journey.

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
