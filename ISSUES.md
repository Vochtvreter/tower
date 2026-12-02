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

Tree resets are a use for gold now, but an occasional one: a bot-played
Knight (seed 7919) holds about 63,000 gold when the Spire is cleared, around
level 11, where resets cost 2,750, 5,500, 11,000 and 22,000 in turn, so only
the fourth bites. Measured income (before the slower levels, in game time):
about 5,000 gold by 20 minutes, 35,000 by 75, 65,000 at the Spire's clear and
350,000 at the end of the Fangs.

## A save that fails to load is replaced and then overwritten

Found 2026-12-02 (scaling audit, `docs/scaling-audit.md`). `store.ts:61` is
`load() ?? freshSave()`, and `load()` returns null for bad JSON, a version
other than 1 to 6 (`sim.ts:641`), a save missing either climber or the
Crooked Spire (`sim.ts:642`), or a migration that throws. The fresh save is
written over the old key within 5 seconds, on any click or on unload. A
rollback after a deploy that raised the save version would wipe everyone who
loaded the newer build. Nothing is backed up, and there is no export.

## Two open tabs overwrite each other's progress

Found 2026-12-02. Nothing coordinates tabs (no `storage` listener, lock or
BroadcastChannel): both climb and both save every 5 seconds, and the last
write wins.

## One thrown error stops the climb or the canvas until reload

Found 2026-12-02. The game loop (`store.ts:498-501`) and the canvas loop
(`render/loop.ts:17-18`) schedule their next frame after doing the work, so
one exception ends them for good; the canvas loop also leaves `running` set,
so it never restarts. There is no error boundary in `App.tsx`. A class
missing from `HERO_RIGS` is one way in: `drawHero` reads `rig.wrap` on
undefined (`hero.ts:371`).

## Catch-up after a long sleep runs up to 144,000 steps in one frame

Found 2026-12-02. `advance()` caps catch-up at 600 seconds, times the game
speed (up to 4), stepped at 1/60 s. Measured in Node on a mid-Spire save:
144,000 steps take 0.74 s, so several seconds of frozen page on a phone.

## Text widths are cached forever

Found 2026-12-02. `textWidths` in `src/render/fx.ts:90` keys every distinct
floating number by font and text and never lets one go, so it grows for as
long as the tab is open, faster with the bigger numbers of later towers.

## A forecast of a tower the climber cannot enter throws

Found 2026-12-02. `forecast.ts:166-171` calls `enterTower` and then
`beginClimb` and reads `g.run!` without checking that `enterTower` let the
climber in (tower locked, no class chosen): a TypeError in the worker.

## `useRef` after early returns in the forecast strip

Found 2026-12-02. `BuildForecastStrip` (`ForecastView.tsx:239-253`) returns
early twice before calling `useRef`. It works only because it is the
component's one hook; a second hook added above the returns would break it.
