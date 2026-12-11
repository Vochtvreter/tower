# Wisdom and luck

Two stat points that do not fight: **wisdom** adds to the experience a
climber gains, **luck** to the gold and the materials. The owner asked for
them on 2026-12-07: small, but worth weighing when building for a goal (and
weighed by meditation), and never worth every point, since a dump into one
stat would be the answer to "experience a minute" for every class at every
level.

## What they do

- Wisdom: every experience gain (kills, bosses) is worth `1 + wisdom bonus`.
- Luck: kill gold and the floor's reward are worth `1 + luck bonus`, and the
  chances of a common and of a rare dropping are multiplied by it (the rare's
  pity count is untouched). Boss drops and reforges are not luck.
- They have no base, no growth and no gear line, and the Weighing (the
  Ziggurat's rule) does not weigh them: it weighs the four fighting stats.

## The curve: why a share and a knee

Measured 2026-12-07 (forecasts at the progression checkpoints, both classes,
two to four seeds; scripts in the session scratchpad, figures below):

- The four fighting stats' points, as the bot places them, are worth about
  1% XP a minute each against no points at all; a dump into power or speed
  about 1.5%. Gold a minute follows experience.
- A straight bonus a point cannot be "small but worth weighing". At 1% a point
  wisdom is never worth taking (best share 0 at 30 of 36 checkpoints); at 2%
  the best share is 60 to 90% and a full dump is best or within a few percent
  at most checkpoints. There is no number between that does both, because the
  fighting points' worth flattens as they grow, so a straight line always
  overtakes them.

So a point of wisdom or luck is worth less the more of the climber's points it
already holds, and nothing past a share of them (the knee):

    share = min(1, points in it / (BOON_KNEE × points the climber has))
    bonus = BOON_MAX × (1 − (1 − share)²)

"Points the climber has" is every point its levels gave, placed or not, so
leaving the fighting points unplaced does not shrink the knee.

With `BOON_MAX` 25% and `BOON_KNEE` a third (both dials, one each for wisdom
and luck):

| | best wisdom share | XP a minute, best against none | everything in wisdom |
|---|---|---|---|
| Crooked Spire (2 to 5 points) | 20 to 50% | +12 to +31% | −10 to +21% |
| Fangs, Beacon | 22 to 43% | +15 to +25% | −13 to +13% |
| Ziggurat, Needle | 21 to 38% | +11 to +16% | −30 to 0% |

A dump is never the best build (0 of 40 checkpoints); past the first tower it
is about as good as no wisdom at all or worse. The best builds put a fifth to
a third of the points in, for 11 to 25% more experience, so building for
experience is a real choice between fighting faster and learning more.

(The same check with a knee of 40% and 30% at most: the dump is best at 1 of
36, and two thirds of the points in is about as good as a third early on.
A third and 25% is the line.)

## What it touches

- Points: `PointId` = the four stats, wisdom and luck (`POINT_IDS`,
  `BOON_IDS`); `c.points` holds all six. A save migration gives old saves 0 of
  each. Builds hold all six.
- The simulation: `boonAt` and `boonOf` (character.ts) read the dials; `gainXp`
  takes wisdom; kill gold, floor rewards and `dropMaterials` take luck.
- The Upgrades window's Character page: two more rows with what the bonus is
  now and what a point more adds (it shows when a point adds nothing).
- Meditation: the search moves points among the four stats and the goal's own
  boon (wisdom for experience, luck for gold, neither for depth), so the
  answer says how much of either is worth it.
- The bot leaves them at 0 for now, so the pacing and progression figures
  are unchanged; a progression rule checks that putting every point in one of
  them never beats the best split for its goal (`sweepBoons`: none, a sixth,
  a third and all, the rest in the best of the bot's proportions, even, all
  power or all speed; the bot's alone flattered the dump in the Knight's
  Ziggurat, where the Weighing turns his lean against him).

## Measured again with a point at 5% (2026-12-11, `npm run balance`, seed 0)

`POINT_SHARE` went from 2% to 5% (balance B5: a fighting point was too
small next to a boon point), with the level growth's curve cut to keep the
towers' lengths. A fighting point given up now costs more, so the boons'
best share fell: each against none, the goal a minute (none, a sixth, a
third, every point):

| Class | Checkpoint | Wisdom | Luck |
| --- | --- | --- | --- |
| Knight | Spire F8 | +20%, +10% (a third) | +19%, +11% |
| Knight | Fangs F12 | +12%, +14%, −18% | +12%, +11%, −6% |
| Knight | Beacon F12 | +7%, +6%, −27% | +5%, +4%, −30% |
| Knight | Ziggurat F12 | +11%, +5%, −27% | +7%, +2%, −28% |
| Knight | Needle F12 | +10%, +6%, −39% | +7%, +4%, −41% |
| Spellwright | Spire F8 | +23%, +12% (a third) | +21%, +12% |
| Spellwright | Fangs F12 | +5%, −5%, −28% | +6%, −4%, −19% |
| Spellwright | Beacon F12 | +9%, +5%, −28% | +5%, +1%, −30% |
| Spellwright | Ziggurat F12 | +7%, −1%, −46% | +2%, −5%, −47% |
| Spellwright | Needle F12 | +10%, +6%, −41% | +7%, +1%, −43% |

A sixth is the best share at most checkpoints past the Spire (a third only
in the Knight's Fangs; it was a fifth to a third), and a dump loses up to
47% (at best +6%, the Spellwright's luck at the Fangs' F8, still behind a
sixth): `sweepBoons` passes. Before, at 2%, "one wisdom and one luck and the
rest anywhere" was near the best everywhere; now the rest matters too.

## Measured in the game (2026-12-07, `npm run balance`, seed 0)

Each against none, the goal a minute:

- A sixth to a third of the points in wisdom: +11 to +24% experience
  (Crooked Spire up to +23% with one or two points); luck +6 to +22% gold.
- Every point in it: −21 to +14%, never the best at any checkpoint (no
  `build` failure).
- Meditation, Knight level 22 in the Crooked Spire, for experience: 7 of 21
  points in wisdom (the knee) and 13 in speed, 4,617 XP a minute against
  4,116 for the build it started from.

## What they would do to the pacing (2026-12-07)

The bot puts none in, so the pacing is tuned without them. To see what they
would do if players use them, `npm run balance -- --bot-boons W,L` has the bot
put those shares of its points in wisdom and luck (the rest in its usual
order) and plays every class through every tower on the usual 12 seeds.
Medians, change in time to clear against none:

| Bot puts in | Knight, all towers | Spellwright, all towers | Levels at the Needle's top |
|---|---|---|---|
| none (as tuned) | 23.1 h | 20.8 h | 31, 33 |
| a sixth in wisdom | −9% | −2% | 31.5, 34 |
| a third in wisdom | −10% | −1% | 32, 35 |
| a sixth in luck | +3% | +3% | 31, 32.5 |
| a third in luck | +1% | +5% | 31, 32 |
| a sixth in each | −8% | −7% | 32, 33 |
| a third in each | −4% | −6% | 33, 34 |

- **The curve barely moves.** At most a tenth off the whole climb, inside the
  17 to 39 hour target either way, and no new rule fails (the Knight's
  Ziggurat and Needle walls fail with or without them). A single tower moves
  10 to 20% either way between runs (one level landing before or after a wall
  changes a tower), so read the totals, not the towers.
- **Wisdom is worth taking, a little**: levels carry most of every tower
  (ISSUES.md, "Levels carry most of every tower"), so more experience is more
  power, less what the points give up. Half a level to two more by the top.
- **Luck does not speed the climb**: with a third of the points in it, gold
  earned is up 13 to 82% a tower (more of it from the slower climbs), but the
  bot spends only 57 to 76% of it in towers III and IV (78 to 89% without).
  Gear waits on materials more than gold (ISSUES.md, "Where each resource
  runs short"), gear carries a small share of most towers, and the points
  luck takes are fighting points. Luck pays as gold a minute, which is what
  it is for, but not as progress.

## Open

- Luck is a poor pick for progress (above). Whether that is fine (it is for
  farming gold, and a player who farms on purpose spends it) or luck should
  reach what holds gear back (boss drops, the rare's pity, or more commons
  than gold) is the owner's call.

- Whether the pacing should assume players use them (the bot would then put
  its share in, and the towers would be retuned).
- Their art: icons on the Character page and in meditation are drawn as the
  other stats' are.
