# Known issues

Problems found and not fixed yet, with the evidence for each. Add an entry
when you find one; delete it in the commit that fixes it. "Rooms" below is
forecast depth (the Crooked Spire has 23 rooms, the Twin Fangs 24); one
climb's luck moves a result by about ±0.8 rooms.


## Navigation is unintuitive in places (UI audit)

`docs/ui-audit.md` (2026-12-08) walked every screen. Open findings, each
numbered there with its evidence and recommendation: meditation takes two
steps to leave and ignores Escape (N1); the Towers screen has no back button
or Escape (N2); the camera moves by itself twice a climb because the gate
card exists only in the tower view (N3); auto-climb has two switches (N4);
the speed control shows four mostly disabled controls (N5); the Pentagram
holds an empty page in the Upgrades menu (N6); the gate card explains the
game again after every reload (I1); the progress chart fills the panel and
starts empty (I2); a static "Auto-battle" label looks like a switch (I3);
floors are counted three ways (W1). Usage tracking (`docs/usage-tracking.md`)
was added to judge them by; remove each line here as it is fixed.


## The game keeps the browser's compositor busy and makes other tabs stutter

Found 2026-12-07 (the owner saw YouTube stutter beside it). Chrome draws
every tab and window through one display compositor, so every frame the game
sends is one its neighbours wait behind. Partly fixed the same day: every
CSS animation and transition moves only in the frames the game draws, the
loops on a 10 a second beat (`src/beat.ts`), and the page draws 60 frames a
second (30 with "Light" motion in Settings; the owner found 30 too choppy
for the default, and turned down dropping to 10 when the window loses
focus). Measured with `scripts/neighbours.cjs` at 1420x800 at 60 a second
beside a playing video, the compositor's thread does about 97 / 333 / 130 ms
of work a second (gate / room at 4x / tower map at 4x), from 399 / 441 /
572, against about 32 for the video alone; beside the room view the video
page still stutters about 11 times in 10 s (was 18). Then, measured on
Chrome's GPU path (as on a machine with a GPU), the room's frames were
mostly rasterising: the whole window's layer was painted again every frame
because the bar fills and cooldown shades had no layer of their own, and the
animations the game loop holds lost theirs. Both now have one (graphics doc,
(6)): tiles rasterised a second fell from 180 to 66 in the room and from 20
to 0 at the gate. What is left is compositing the window's layers and the
canvas each frame, which is cheap on a real GPU; it still wants checking on
one, beside a video.

On the owner's PC (two screens, 120 Hz and 60 Hz) the video still stuttered
with the game maximized on the 60 Hz screen: a frame the game presented
outside its own (or late) left a frame waiting on that screen's queue, and
from then on every window there waited for its refresh (graphics doc, (7)).
Fixed in the cloud on its stand-in (`scripts/frame-steps.cjs`): every change
now lands in the game's frames (`src/drawnFrame.ts`), layers stay with their
element, the room's shake is gone, and the gate leaves out a frame a second
on a faster screen so any wait drains. Not yet checked on the owner's PC:
the drain cannot be measured in the cloud. The camera's zoom still runs on
the browser's clock. Still to do, in `docs/graphics-performance.md`: a
smaller room canvas (`PIXEL_BUDGET`), and the meditation screen's worker
pool, which the owner has put off for now.

## The rework is in the engine in stages; its tools and its numbers are not caught up

In so far: gear raised with materials (`src/game/gear.ts`, design in
`docs/material-rework.md`), one piece of each kind a class whose tier is its
look, raised with boss drops (forms and signature steps are gone), levels
bought with experience, skills that are always in use and
grow with skill points, and the Upgrades window that replaced the build
planner. Saves from before all this (version 11 and older) are backed up and
the game starts over. The game is retuned for it and the climber wears its
looks in the room and on the panel's portrait. Still to come: the docs. What
that leaves open:

- `scripts/rework-sim.ts` (and so `scripts/tune.ts` and `npm run metrics:run`,
  which play its journeys) no longer runs: it worked by rewriting `ITEM_KINDS`,
  which is gone, and it reads `POINT_VALUE`, which is gone too. The gear and
  growth numbers are dials in `src/game/tuning.ts` now, so the suite needs
  re-pointing at the game's own bot (`playJourney`), or retiring.
  `npm run balance`, `node scripts/drops.cjs` and the tests do run.
- The Upgrades window's art (`src/ui/upgrades/`) was painted by Python
  scripts that are not in the repository yet.
- Retuned on the real game (2026-12-07), then the economy (see "Where each
  resource runs short"). Every test passes. `npm run balance`, 12 seeds a
  class: every seed clears every tower, about 23 game hours for the Knight
  and 21 for the Spellwright (medians by tower: Knight 82, 161, 277, 431, 434
  minutes; Spellwright 84, 146, 233, 373, 412). Levels at each tower's top:
  5 to 6, 11 to 12, 17 to 19, 22 (Knight) or 25 (Spellwright), and 31 to 33.
  It fails two rules, both walls for the Knight at a tower's top: one floor
  takes 45% of his Ziggurat (floors 11 and 12) and 51% of his Needle (line
  40%). His boss fights are long, and since enemies enrage at 40 seconds
  (it was 60; at 60 every point in health or armor beat an even split for
  him) a slow kill is costly. It warns that:
  - the Knight's Needle takes under 1.1 times his Ziggurat (434 against 431);
  - from the Beacon on, the longest wait for a new floor is 1 to 4 game
    hours on a typical seed, and nothing at all happens (no floor, level or
    gear change) for 20 to 75 game minutes;
  - the Spire takes 1.4 game hours (target 1.5 to 3);
  - levels carry most of some towers (Knight Beacon 94%, Spellwright
    Ziggurat 95%) and gear little (9% to 27%).
- A stat point is worth little. At 2% of a stat, where the points go moves a
  forecast by about a room in most places (dump sweeps on one journey a
  class: every split within 1.5 rooms of even outside the Ziggurat, where the
  Weighing makes a lean worth 2 to 6 rooms). The rule that an even split must
  beat every all-in lean no longer fits points this small and now fails only
  when one stat wins that way at most of a class's checkpoints
  (`RULES.dumpShare`). Whether 2% is enough for a point to feel like a reward
  is the owner's call once it can be played.
- Skills no longer grow with the points' lean (`skillLean` in `stats.ts`
  gives every build what an even one had). With a point at 2%, putting every
  point in armor cost the Knight almost nothing and tripled Bulwark: it
  forecast 23.4 rooms against 11.3 for an even split at the Needle's floor 8.
  The numbers `bashArmor`, `bulwarkArmor`, `tombPower`, `frostPower` and
  `wardHealth` are still there as a quarter-strength bonus; skill ranks are
  to replace them.
- The rule that no tower needs a lucky find (journeys keeping nothing above
  rare) was removed with rarities. Rares have a pity (`RARE_EVERY`), but no rule
  plays a climber with the worst luck.
- A new climber can wait many climbs for a first material. Early climbs end
  on floor 1, where a common drops on about one kill in ten (`DROP_BOTTOM`
  over `DROP_COMMON`): on ten seeds the Knight held nothing after six climbs on
  five of them, the Spellwright on three. The first upgrade should come sooner.
- The Spellwright starts with the Ward Codex, whose ward is renewed at every
  door. On easy floors it never breaks, and Ward Page only casts with no ward
  up, so the spell does nothing there. The old codex did the same, but it was
  a choice then.
- `balance.test.ts`'s bounds are wide.
- Every entry below was measured on the game with found items and levels past
  100. The figures need taking again before any of them is acted on.

## Boss floors weigh more since tiers

Found 2026-12-07, when reforges became tiers: a piece's lines stop at the top
of its tier's band, and two of a tower's boss drops raise it a tier
(`TIER_BOSS`, each tier +10%: `TIER_BONUS`). The bot farms each tower's boss
after the clear until every piece has its tier (`FARM_SECONDS` at most). The
balance report (12 seeds a class, `--sweep off --skills off`), before and
after:

- Whole journey: Knight 23.0 to 26.2 h, Spellwright 20.8 to 21.6 h. The boss
  farm takes (medians) Knight 20, 34, 79, 124 minutes in towers I to IV,
  Spellwright 30, 32, 83, 62. Tower minutes with the farm: Knight 82 to 102,
  161 to 167, 277 to 329, 431 to 540, 434 to 433; Spellwright 84 to 116, 146
  to 176, 233 to 331, 373 to 339, 412 to 334.
- Better: first climbs in a new tower reach F4 to F8 (were F2 to F4; the
  Spellwright's Beacon warning is gone), the Spire is no longer too quick,
  and gold is spent (the Knight held 590k at the Ziggurat's end, now 47k).
- Worse: the top floors weigh more. While it farms tower k the bot has the
  next band open and pays for much of it with tower k's materials (`UP_PAY`
  3 to 1), so it takes tower k+1's low floors fast, its gear reaches the
  band's top early, and the boss is fought on levels alone (Knight, seed 3,
  Ziggurat: F12 reached at 94 minutes, was 334; the boss then takes about
  290). New fails: one floor takes 57% of the Knight's Beacon and 44% of the
  Spellwright's (line 40%); the Knight's Ziggurat wall went from 45% to 67%
  (worst seed 91%), his Needle's from 51% to 55%; the Knight takes 1.59x as
  long as the Spellwright in the Ziggurat (line 1.5x). Gear carries less of
  each tower (Knight Beacon 3%, Needle 4%; Spellwright Ziggurat 1%), since
  it was bought before. Counting its farm the Knight's Ziggurat outlasts his
  Needle (540 against 433); the Spellwright's Needle takes 5.6 game hours
  (target 6 to 14).
- `balance.test.ts` counts the farm apart and its floor-share ceilings were
  raised to fit (a typical tower II from 0.40 to 0.42, the worst late floor
  from 0.75 to 0.80); lower them again once this is fixed.

The bot gives up a boss farm at `FARM_SECONDS` (4 hours). The Knight's
Ziggurat boss runs it out with a piece short of its tier in about one seed in
ten (seeds 17 to 48: 2 of 32 before per-room luck, 3 of 32 after; 77 to 236
minutes otherwise), so the pacing test lets one seed of three run out there.

Knobs to try with the bot: `UP_PAY` (old materials buying the next band),
the per-band prices, `TIER_BOSS` and `TIER_BONUS`, and the Knight's bosses
(already a wall before this). A player who pushes on without farming plays a
different curve; nothing measures that yet.

Gear stops growing partway up the Needle. At Drowned (tier 4) a piece's
lines stop at rank 25, the top of the Needle's band, and the ranks past it
(26 to 40) need Ascended, which costs Corona Embers, the Needle's own boss
drop: so nothing opens them before the Needle is cleared. Before tiers those
ranks could be bought in the Needle. Bot, 6 seeds a class: the Knight has
every line at 25 by 233 to 344 minutes of a 379 to 490 minute climb (one
line is there on arrival) and ends it holding 1.6 to 2.4 million gold; the
Spellwright has six of seven at 25 by 175 to 240 minutes of 322 to 401 (the
seventh stops at 22 to 24) and holds 0.5 to 1.3 million. This is most of why
gear carries 4% of the Knight's Needle (was 9%).

The last tier (Ascended, the Needle's, which opens the ranks past every
band) wears the piece's last look: it has no art of its own.

## The bot's point orders are wrong for the rework, and the class gaps follow from them

Found 2026-12-06 with the tuning suite (the rework's design, the bot, 6 seeds
per class from each tower's door in `fixtures`). The bot spends points by a
fixed order per tower (`ORDER` in `src/game/bot.ts`), chosen before the
rework. Under the rework it is wrong in at least two towers, and that, not
the game's numbers, is most of the class gap the balance runs show:

- **Knight, Ziggurat.** His order leans on armor and gives up power, so the
  Weighing also cuts his gear's power by 25%: his power falls from about 500
  in the Beacon to about 270. The fight probe (`tune.cjs probe`) shows him
  taking 40 s to kill a Chained Mummy (her: 3.7 s), 24.5 s a Scarab (2.1 s),
  16.5 s a Sun Priest (1.4 s, and priests have no armor). His XP a minute
  stays at 16k from the Beacon (hers goes 22k to 97k); he reaches the Needle
  at level 65 against her 108. Leaning on power and giving up armor instead:
  6/6 cleared, 3.06 h instead of 4.42 h, XP a minute 51k instead of 15.6k,
  level 79 instead of 65. Even spread 7.6 h; giving up speed never clears.
- **Both classes, Needle.** Neither has a Needle order, so both fall back to
  their first tower's. The Knight on power and speed (health, no armor
  heavy) clears in 2.61 h instead of 4.67. The Spellwright's XP a minute is
  flat from the Ziggurat (96.8k both); leaning on speed more than doubles it
  (218k) but takes 9.1 h to clear instead of 5.0: fast levels and a fast
  clear pull apart for her there, so XP a minute alone misjudges her.

The cliff the Knight's Ziggurat sat on (Bash and Bulwark cooldowns a few
percent shorter halved his time, longer did nothing; his base speed lower
made him faster) belongs to the armor lean: his fights lasted 40 s, he
survived them only by Bulwark (it blocked 65% of a Mummy's swings: it lifts
after a block, so it blocks every second or third swing depending on
cooldown against swing time), so a step in that ratio moved the whole
tower. With power, fights are short and Bulwark blocks most of the few
swings there are.

Every tower, both classes (`leans`, hours to clear from the tower's door,
the bot's lean against the best one): Spire Knight 2.43 against 2.27,
Spellwright 2.16 against 2.05; Fangs 2.88 against 2.49 (even), 2.78 against
2.33 (power, no armor); Beacon 2.95 against 1.96 (speed, no health), 3.01
against 2.28 (speed, no armor); Ziggurat 4.42 against 0.71 (speed, no armor;
see the entry below), 4.40 against 3.64 (power, no armor); Needle 4.67
against 1.54 (speed, no power), 4.99 against 3.41 (even).

The Bulwark lockout (a speed Knight blocking 95-98% of swings) is gone:
speed now shortens cooldowns by the fourth root (`TEMPO_POWER` 0.25) and
armor strengthens Bulwark and Shield Bash instead (`bulwarkArmor`,
`bashArmor`). The leans above were measured before that.

To do: `node scripts/tune.cjs leans --fixtures fx.json --from <tower>` for
every tower, set `ORDER` from it, record new fixtures, then rerun the
balance report and the outliers before tuning any game number. The
meditating player (`meditate` lens) chooses its own points and should be
judged the same way.

## Where each resource runs short, and where it still piles up

Measured 2026-12-07, after capstone rares (`CAP_RARES`), each rare monster's
own rate (`RARE_EVERY`) and gold per class (`BAND_GOLD`): the bot plays all
five towers on 12 seeds a class and then farms the Needle for 2 hours, and
every resource earned, spent and held is tallied at each gate, with why each
gear line could not be bought after shopping (medians). The aim is that
every resource runs short somewhere, so that spending is a choice and
farming has a target. Before the change gold alone stopped no purchase in
towers I to IV (half of it was still held at each tower's end), the Needle's
rare could never be spent, and the looks needed 12 rares in all against
about 28 dropped.

Now gold stops a line at 7 to 28% of the Knight's gates in towers II to IV
and 48 to 82% in the Needle, and at 24 to 62% of the Spellwright's in the
Fangs and the Beacon; materials stop most of the rest; a rare stops 13 to
24% of the Knight's in the Beacon and the Ziggurat. 65 to 99% of the gold
earned in each of towers I to IV is spent there, and all of it in the Needle. Every rare and boss drop is spent or
waiting for a rank that will take it. What is left:

- **The Spellwright's rares outpace her capstones in the middle towers.**
  She kills more of each rare monster than the Knight (Lockets 7 to 9 to his
  6 to 8, Sun Discs 11 to his 7), and her lines wait on materials, so a rare
  stops her at under 3% of gates after the Fangs. They are spent later (an
  earlier tower's rare pays a later band at `UP_PAY` to one, and the ranks
  past the last band take 21 Fallen Stars a class), but in the Beacon and
  the Ziggurat she has no reason to farm one. Rares are per monster, not per
  class; a per-class `CAP_RARES` would fix it.
- **Wraith Lanterns pile up for the Spellwright in the Needle**: wraiths
  hold its first two floors, about 13 Lanterns a climb-through, worth 4
  Fallen Stars at 3 to 1.
- **Fallen Stars wait while gold holds the Knight back**: 11 dropped by the
  end of the farm, 8 spent; the next ones are for ranks 30, 35 and 40.
- **The Knight's defense commons are not all spent** (Star Iron 54%, Grave
  Linen 66%, Shell 69%, Granite Chip 74% over the journey): his defense
  lines wait on gold and rares, and `MAT_YIELD` was measured before this
  change. Remeasure it with the bot.
- **Boss drops** were short (one a clear, three reforges a tower). Since
  tiers (below) a tower's boss is farmed until its drops have raised every
  piece, so they are spent as they come; Corona Embers only buy the last
  tier, so they pile up after it.
- Pacing moved (balance report, 12 seeds): Knight 82, 161, 277, 431, 434
  minutes (was 80, 165, 308, 372, 518), Spellwright 84, 146, 233, 373, 412
  (was 84, 171, 273, 359, 403). The Knight's Ziggurat got slower and his
  Needle quicker, so his Needle now takes under 1.1 times his Ziggurat (a
  warning); counted over both classes each tower is still longer than the
  last, and the Needle's class gap is gone (434 against 412). The Spellwright's
  first climb in the Beacon now typically ends on floor 2 (a warning; the
  pacing test's three-climb rule for floor 3 holds).

The bot moves on the moment it clears a tower and never farms on purpose;
a player who farms will be ahead of all of this.

## At 4x, all five towers fit in one night

Found 2026-12-07, while sizing the endgame (`docs/specs/endgame.md`, Q1).
The balance bot climbs the five towers in about 82 + 161 + 277 + 431 + 434
minutes at 1x (the Knight's figures above), about 23 hours, so about 6
hours at 4x. A tab left open keeps climbing in the background, so one
night of idling at 4x (about 32 hours of 1x play) covers the whole climb.
The bot never farms on purpose and a player is slower, but prestige 0's
first goal may be shorter than intended for an idle player. Not a bug.
`docs/specs/time-magic.md` makes 2x and 4x something bought, which changes
this; check the towers' real time again once that is built.

## Luck does not speed the climb

Measured 2026-12-07 with `npm run balance -- --bot-boons 0,0.3334` (the bot
puts a third of its points in luck): the whole climb takes 1% (Knight) and 5%
(Spellwright) longer than with none, and a sixth in luck 3% longer for both.
Gold earned is up 13 to 82% a tower, but the bot spends only 57 to 76% of it
in towers III and IV (78 to 89% without): gear waits on materials more than
gold, gear carries little of most towers, and the points luck takes are
fighting points. Wisdom, by contrast, takes 1 to 10% off. Figures in
`docs/wisdom-luck.md`. Not a bug: luck pays as gold a minute. But a player
told luck means "more gold and drops" may expect it to help them climb.

## The Knight's Ziggurat leans on floors 8, 10 and 11

Found 2026-12-06, when speed began shortening cooldowns less (`TEMPO_POWER`
0.5 to 0.25), stat points began strengthening skills, the Needle's enemies
began hitting 15% softer and the Knight's bot got even splits for the Beacon
and the Needle. `npm run balance`, 12 seeds: on a typical seed one Ziggurat
floor takes 42% of his climb (fail, line 40%; before the change 37%, with 5
of 12 seeds past 40%); F10 is the worst (65% on one seed). His Ziggurat
(216 min) is also barely longer than his Beacon (202). The Knight's bot
splits for the Ziggurat (armor heavy, no power) predate the change.

Other effects (median minutes, before → after): Knight Spire 107 → 109,
Fangs 156 → 150, Beacon 157 → 202, Ziggurat 262 → 216, Needle 292 → 426;
Spellwright 113 → 107, 177 → 177, 200 → 251, 288 → 278, 355 → 378. The
Needle clears on every seed for both. In the Needle the bot's even split
leaves the Knight 6.6 rooms behind 1201 in forecasts (F12); played from the
door on 4 seeds before the softening, armor-heavy splits were not faster.

## The Spellwright's Needle is a wall

Since 2026-12-06 (speed shortens cooldowns less, the Needle's enemies hit
15% softer) this is a warning, not a fail: a typical seed's worst floor is
under 40%, but 5 of 12 seeds still spend 40%+ on floor 11 or 12, the worst
92% on F12. Her Needle runs 229 to 421 minutes (p10 to p90).

Found 2026-12-03, after tempering went. On a typical seed one floor of the
Needle (10, 11 or 12) takes 42% of her climb (`npm run balance`, 12 seeds:
fail, line 40%), and her Needle runs from 265 to 541 minutes (p10 to p90).
On seed 1 (7919) it takes 644 minutes, 270 of them stuck at The Last Hall
(F11, an elite room whose pool from F10 is only Star Heralds and Glass
Shards), so `balance.test.ts` now allows the Needle 700 minutes instead of
600. Moving the Needle's start does not fix it (at `baseDepth` 36 another
seed takes 120 minutes, under the 150 floor), nor do Void Eyes in the F10+
pool (seed 1: 720) or a Star Herald at power 1.0 (648). Put the ceiling
back to 600 once the wall is gone.

What was done on the way (same branch): stuns no longer hold an enemy still
for good (`STUN_GUARD`; the Knight's all-speed split was out-climbing every
spread build in the Needle by stun-locking with Shield Bash, and the
Spellwright's speed-heavy Ziggurat leaned on Glacial Tomb the same way), and
the Beacon and the Ziggurat start a depth lower (18, 27) so a new tower
opens fast again. That leaves the Knight's Beacon (2.6 h) and Ziggurat
(4.4 h) a little under their target hours, and the Knight's Beacon barely
longer than his Fangs (157 against 156 min).

The bot's Spellwright Ziggurat spread (speed first, armor given up) is 8 to
14 rooms behind 2:0:1:1 in forecasts, but a bot playing 2:0:1:1 climbed the
Ziggurat slower (387 to 710 min against 149 to 305), so it was left as is.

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
power, so a player who never opens the build planner grows only through gear.
The gate card and the count on the Plan build button call out unspent points; watch
whether players miss them. If they do, the fix is in the UI, not an
automatic spend. The same goes for a row of the skill tree with nothing chosen
in it: a new row is not filled by itself, and the level bar, the log, the
Plan build button and the gate card call it out instead.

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

Tempering (gold improving owned items a step at a time, up to epic) has
since been removed; the figures below were measured with it.

Tempering (gold improves an owned item a quality or rarity step at a time,
up to epic) gave gold a use (57 to 91% of it spent in every tower, against 1
to 22%) and shortened the waits for a new floor a little, but did not move
these shares: levels 66 to 76%,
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

Retuning all five towers toward the shares (2026-12-02, after towers III to
V; about 30 settings, 6 to 12 seeds each, none applied). Baseline: levels carry
62 to 94% of each tower. The levers move the shares as expected in the first
towers: items 1.5x with a 2.0x tier step (unique multiplier 3.1 for the tier
rule), health and armor points 0.6x, power 0.85x, speed 0.3, the Ziggurat and
Needle one depth deeper: levels 53 to 72% in towers I to III, tower order kept
(both classes 3.7 / 5.7 / 8.9 / 9.4 / 10.3 hours). What blocks it is the late
towers' class balance, which rests on each tower's rule:
- the Spellwright's Needle runs 1.5 to 2 hours longer than on main's numbers
  and, keeping nothing above rare, 3 of 12 seeds do not clear it in 12 hours.
  Her Needle build is speed and power from points, so smaller points cost her
  there more than bigger gear gives; how fast she clears the Ziggurat (the
  Weighing pays her lean) decides how many levels she brings, so the two move
  together;
- the Knight's Needle gets shorter (2.1 to 3.4 hours) as his armor-heavy gear
  grows; making the usual hit grow faster against armor (`HIT_GROWTH` 1.09 to
  1.10) lengthens his Ziggurat to 8 to 10 hours long before it touches his
  Needle; less Glass Shard armor speeds his Needle up more than hers;
- a per-class lever (the Spellwright's item kinds growing 5 to 15% faster per
  tier) evens her Needle but speeds her Spire and Ziggurat.
So the retune needs the late towers' class balance reworked with it (how
each rule meets each class, and the Spellwright's late gear), not only the
shared numbers. Echoes with no heal echo is not it: without Second Wind's
echo the Knight's Needle got quicker, not slower.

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

`npm run balance`'s wall rule (a typical seed's biggest floor under 40%) fails
for the late towers on main's own tuning. 24 seeds per class, seeds with 40%+
of a tower on one floor (main's tuning / with this branch's changes, which
leave towers III to V as tuned apart from tempering): Knight Ziggurat 9 / 11,
Needle 16 / 14; Spellwright Ziggurat 11 / 13, Needle 11 / 20 (a typical seed
40% / 54%). The Spellwright's Needle shifts with nothing that touches it: with
tempering off as well it is 19 of 24, so her path through towers I and II
moves which climbs of the Needle get lucky. Her floors 11 and 12 take about
29% each either way. The progression test checks the first two towers only
until this is settled.

2026-12-07, with each room's luck drawn from the climb's seed (`roomSeed` in
`run.ts`, for meditation): 16 seeds a class, towers III to V (96 climbs), the
median biggest floor was 46.0% of a climb before and 45.5% after (Knight 57%
and 56%, Spellwright 40% and 37%). The pacing test's 45% ceiling had been met
only by its three seeds; it is 50% until this is fixed. Its tower II check
takes five seeds now and holds the middle one under 42% (16 seeds, Knight:
four at 40 to 41% before, two at 46 to 50% after, the rest under 37%).

## Time away comes back as one lump of experience that clears the late towers

Found 2026-12-08 from the owner's play: a long absence, then a burst of
upgrades, cleared the next tower and nearly all the rest. Measured with the
balance bot (2 seeds a class, one seed a cell, so read for patterns): it plays
to 20 minutes into a tower, then the climber auto-climbs that tower for H
hours buying nothing (a tab left open climbs at 1x in the background with no
limit), then the bot buys everything and plays on. Climbing minutes left
after coming back (game time, gate not counted):

| Left in | Stayed (no time away) | 4 h away | 8 h | 16 h |
| --- | --- | --- | --- | --- |
| Spellwright, Ziggurat | 594 / 670 | 472 / 433 | 323 / 270 | 96 / 133 |
| Knight, Ziggurat | 967 / 913 | 742 / 752 | 589 / 415 | 378 / 351 |
| Knight, Fangs | 1401 / 1404 | 1257 / 1318 | 1278 / 1149 | 1031 / 1181 |

- An hour away is worth less than an hour played (about 20 to 60% of one, more
  in later towers): the climber does not get stronger while away. The trouble
  is the shape: everything earned waits unspent and lands at once, and towers
  IV and V together are only about 10 hours of play, less than one night and a
  working day.
- **Experience carries it.** 16 hours away with the experience put back to
  what was held on leaving: Spellwright 302 + 287 and 335 + 335 minutes left,
  Knight 506 + 453 (about as if they had stayed). Without the gold the Needle
  takes 3 times as long; the materials moved little. 16 hours in the
  Ziggurat bank 45M experience for the Spellwright (level 21 to 31, 12 to 20
  trainings) and 1.4 to 8.7M gold.
- A late tower is about 6 levels wide and a night away buys 6 to 10, at any
  depth, so the lump matters more the later the tower.
- With unspent experience held to the price of the next 5 levels while away
  (the rest dropped), the same 16 hours leave Spellwright 306 / 368, Knight
  774 / 699 minutes: a big step, not the end of the game. Active play is
  untouched (the bot spends at every gate).

The scripts were throwaway experiments; to rerun, `autoplay` to a point,
then `beginClimb` / `step` with no `manage`, then `manage` and `autoplay`.

## The camera's zoom can restart the gate countdown under a resting mouse

Found 2026-12-02. After a climb the camera zooms back out to the tower map,
and the map's rooms sweep under the mouse pointer even when it does not
move. The browser sends them hover events, so an element with a tip that
ends up under the pointer opens its tip, and `showTip` calls `touchGate`:
the auto-climb countdown starts over at 12 s, as if the player were busy.
Measured with the pointer resting at the top-left corner, auto-climb on,
4x speed, recording the countdown every frame: it went back to 12 about
0.8 s in on 2 of 20 climbs (current main), with the event log showing
`mouseover` on the scene, the tower grid and then rooms during the zoom and
nothing from the test itself. Harmless beyond a delay of a few seconds, but
a tip opened by the camera is not the player being busy. A fix would ignore
hover tips while the camera is moving, or only count a tip as busy after a
real pointer move.

## The ward bar in the room is always full

Found 2026-12-03. The room draws the climber's ward as a bar whose top is a
tenth of their health (`RoomView.tsx`, `max={stats.maxHp * 0.1}`), but every
ward is bigger than that: Ward Page gives 16% (`skillNumbers().ward`), Mirror
Page 20% on entering a room (`mirrorWard`), Lifebind up to 30% (`lifebind`),
and items add `roomWard` on top. `Bar` clamps, so the bar shows full until the
ward is nearly gone and says little about how much is left. Its top should be
the biggest ward the climber can have now, worked out from the same numbers.
