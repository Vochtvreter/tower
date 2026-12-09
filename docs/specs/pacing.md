# Pacing: how long the game lasts, and what a day of it feels like

**Status: Draft** (a proposal, 2026-12-09: the owner asked for a take on
pacing for an idle game, for players who play actively and passively, with
every system usable and none overpowered. Nothing here is built or agreed.)

## Why

The towers are tuned in **game time**: `npm run balance` plays the bot through
them at 1x and pins how long each takes. Nothing measured **real time**: how
many days a tower takes someone who checks in three times a day, or how many
hours someone who sits at the game. Since then the rift made speed something
earned ([time-magic.md](time-magic.md)) and time away got a window
([idle.md](idle.md)), and both change real time by more than any tuning
number changes game time.

`scripts/calendar.cjs` now plays the towers on a calendar, for kinds of
player (below). What it shows is that the game is short: the five towers are
one sitting for a player at the game and two days for an idle player who
cares. This spec says how long it should be instead, what a session should
feel like, how big each system may be, and the order to get there.

## Words used here

- **Game hour**: an hour of climbing at 1x. What `npm run balance` counts.
- **Earning hour**: a game hour in which the climber earns in full. An hour
  at the game at 1x is one. An hour under a warp at 4x is four. An absence
  with the tab open gives at most three (two in full, then the fade to
  nothing at four: `earnRate`).
- **Purchase**: a level, a training, a gear rank or a tier. The things a
  player comes back to buy.
- **The players** (`PLAYERS` in `scripts/calendar.ts`), each played by the
  balance bot, which buys at every gate while the player is at the game and
  nothing while they are away:

  | Player | A day |
  | --- | --- |
  | marathon | at the game 16 hours |
  | engaged | five check-ins, 2 hours at the game in all, the tab always open |
  | casual | 10 minutes in the morning, 20 in the evening, the tab always open |
  | evening | 30 minutes, the tab open 3 hours after, then closed |
  | sitdown | 45 minutes, the game closed otherwise |
  | offline | the sit-down player, if time with the game closed counted as time away |

## Measured today

All on 2026-12-09, medians, Knight and Spellwright. "Rift fed" is the bot
feeding the rift and soothing as `feedRift` does, and starting every warp at
4x as soon as it is ready.

### The calendar

Days from the first session to the Needle's clear, and hours at the game
(`node scripts/calendar.cjs --seeds 3 --rift on,off`):

| Player | Rift fed: days (hours at the game) | No rift: days (hours at the game) |
| --- | --- | --- |
| marathon | 0.3 (6.0 to 7.4) | 1.3 to 1.4 (22 to 27) |
| engaged | 1.2 to 1.4 (2.3 to 2.7) | 2.0 to 2.4 (4.1 to 4.5) |
| casual | 3.5 (1.8 to 2.0) | 5.0 to 5.5 (2.6 to 2.7) |
| evening | 6 (3.1 to 3.3) | 9 to 11 (4.9 to 5.5) |
| sitdown | 8 to 9 (6.0 to 7.4) | 29 to 35 (22 to 27) |
| offline | 4 to 5 (3.1 to 3.9) | 9 to 10 (6.8 to 7.6) |

- **The towers are one sitting.** At the game with the rift fed, all five
  fall the same day.
- **Idle does most of an idle player's work, as it should.** The engaged
  player without warps needs about 4 hours at the game where the marathon
  player needs 22 to 27: time away carries four fifths. Over every run here,
  an earning hour away is worth two thirds to four fifths of one at the game
  (nothing is bought meanwhile). That part of the design is sound.
- **The rift decides everything for a player who is present.** With it fed
  the game runs at about 3.5 times 1x; without it the sit-down player needs
  a month. No other system is worth more than about a quarter (wisdom takes
  up to 10% off the towers, a point 2% of a stat).
- **A player who closes the game gets nothing.** For the same time at the
  game, the evening and sit-down players take two to three times as long as
  the ones who leave a tab open (evening against casual, sitdown against
  offline), and the sit-down player lives on the rift alone.

### Each tower

The bot at the game at 1x, no rift
(`node scripts/calendar.cjs --players marathon --rift off --seeds 4 --towers`),
with the purchases made in each tower (levels + trainings + gear ranks +
tiers) and the longest wait between first reaching one floor and the next:

| Tower | Knight: game hours | purchases | longest wait for a floor | Spellwright: game hours | purchases | longest wait for a floor |
| --- | --- | --- | --- | --- | --- | --- |
| I | 1.8 | 49 | 0.4 h (26% of the climb) | 2.0 | 52 | 0.5 h (31%) |
| II | 2.9 | 60 | 1.0 h (43%) | 3.0 | 53 | 0.8 h (31%) |
| III | 5.1 | 57 | 1.6 h (47%) | 4.9 | 53 | 1.0 h (29%) |
| IV | 9.3 | 54 | 4.6 h (72%) | 6.1 | 46 | 1.8 h (39%) |
| V | 7.4 | 16 | 4.1 h (56%) | 4.8 | 29 | 1.9 h (38%) |

- **Time is in the wrong places.** The longest wait for one floor is a
  quarter to three quarters of the climb to each tower's clear, and it is
  nearly always the boss floor (`ISSUES.md`, "Boss floors weigh more since tiers").
- **The last tower is the emptiest.** The Knight has about 16 things to buy
  in all of the Needle, because the Ziggurat's boss farm already paid for
  the Needle's band with old materials (`UP_PAY`) and the ranks past it open
  only after the Needle (`ISSUES.md`, "Gear stops growing partway up the
  Needle"). The Spire has 49 in under two hours.
- **The Needle is shorter than the Ziggurat** for both classes.

### The first twenty minutes

A new climber at 1x, the bot buying at every gate (three seeds a class,
gate waits counted): level 2 at minute 3, the first training at minute 6 to
9, the first gear rank at minute 10 to 19, level 3 at minute 13 to 21. Four
or five purchases in twenty minutes, and usually nothing at all between
minute 8 and minute 15. Gear, the system with the most to buy, does not
appear until the first session is half over.

### Where the power is

From `npm run balance` (12 seeds a class, the same day):

- Levels carry 45% to 103% of each tower's progress, gear 2% to 38% (56%
  once, the Spellwright's Needle). The line is 65% (`RULES.powerShareMax`).
- An alteration is worth 1 to 4 rooms and up to a fifth more experience a
  minute; a skill rank 0.1 to 0.5 rooms and 2 to 5%.
- Where the stat points go moves a forecast by under a room at most
  checkpoints.
- The rift, fed, takes 73% off the real time of every tower.

## The proposal

### How long

- **L1 (Must)** The five towers take the bot about **90 to 100 game hours**
  (today 21 to 26). By tower, about **2, 5, 14, 26 and 45** (today 2, 3, 5,
  6 to 9, 5 to 7). The Spire stays as it is: it is the first sitting, and it
  is the right length for one.
- **L2 (Must)** On the calendar, for one character:

  | Player | Towers I to V | To the first Blood Moon |
  | --- | --- | --- |
  | marathon | 40 to 55 hours at the game | about 120 hours |
  | engaged | 5 to 7 days | about 2 weeks |
  | casual | 9 to 14 days | 3 to 4 weeks |
  | one sitting a day (with offline earnings, S4) | 2 to 3 weeks | about 5 weeks |

  A second character is the same again ([character-progress.md](character-progress.md)).
- **L3 (Must)** Each tower takes each class at least 1.6 times as long as
  the one before it (`RULES.towerGrowth` is 1.1 today, and the Needle fails
  it for both classes).
- **L4 (Should)** The endgame is sized in earning hours, not nights. A night
  with the tab open is three earning hours since the away rule, not eight,
  and not thirty-two ([endgame.md](endgame.md), Q1 predates the rule). The
  grind from the Needle to the final boss is about **120 to 150 earning
  hours**: a week for the engaged player and about ten days for the casual
  one, with the window as S3 grows it. It has about 160 purchases to fill
  them (50 perk ranks, the 105 ranks past the last band, three tiers).

Why about four times today and not ten: there are about 235 purchases in
the towers, 50 to 60 in each of the first four. A player back from a full
absence should always have a few things to buy (R2), so a tower cannot hold
more earning hours than it has purchases. At 45 game hours the Needle is at
that line even after it is given a band's worth to buy. Past this, more
playtime has to come from more to buy and from the endgame, not from
thinner earnings.

### What a session feels like

- **R1 (Must)** The first ten minutes at 1x: a purchase at least every 90
  seconds, the first gear rank by minute 5, and no gap of 3 minutes with
  nothing new. (`DROP_BOTTOM` and the first rank's price are the dials: a
  first-floor kill drops a common one time in ten.)
- **R2 (Must)** Back from a full absence, in any tower: at least three
  purchases can be paid, and the forecast is a floor further after them. So
  no tower has fewer than one purchase per earning hour, counted by
  `scripts/calendar.cjs --towers`.
- **R3 (Must)** No floor takes more than 30% of its tower on a typical seed
  (`RULES.wallShare` is 40% and four legs fail it today), and the longest
  wait for a new floor in any tower is under 6 game hours: two full
  absences.
- **R4 (Must)** A new tower opens fast: the first climb gets four floors up.
  It does today (`RULES.handoffFloor`); keep it through the stretch.
- **R5 (Should)** The first sitting ends with the Spire's boss in sight: the
  Spire stays at 1.5 to 2 game hours, and the starting warp
  (`WARP_START`) makes it 30 to 45 minutes.

### Every system has a job, and none does another's

- **S1 (Must)** Three engines carry a tower: its levels at most half, its
  gear at least 30%, its skills at least 15% (the power check in
  `progression.ts` measures the first two; skills need adding to it).
- **S2 (Must)** The rift is a treat for being there. A player at the game
  runs under a warp about half the time, an average of 1.6x to 2x (3.5x
  today). A player who checks in readies a warp or two a day.
- **S3 (Must)** Time away stays as it is in rate: an hour away is worth
  two thirds to four fifths of an hour at the game. The window grows with the
  towers (`awayWindow(c)` was made the climber's for this): an hour longer,
  full and cap alike, for each tower cleared, so 2 and 4 hours in the Spire
  and 6 and 8 in the Needle. The towers get longer; the absence that is
  worth coming back from should too.
- **S4 (Should)** Time with the game closed counts as time away, through the
  same window and the same rule, paid on loading from what the last climbs
  brought (`save.climbs`). Without it "passive" means "left a tab open",
  which most players will not do, and they are left with the rift as their
  only way forward.
- **S5 (Must)** Wisdom and luck stay small: neither takes more than 15% off
  a tower. Luck should reach something that holds gear back (the rare's
  pity, or boss drops), since today it does not shorten the climb at all
  (`docs/wisdom-luck.md`).
- **S6 (Should)** A skill rank is worth at least a third of an alteration at
  the checkpoint where it is best, so the 25 ranks are purchases worth
  coming back for, not filler between alterations.
- **S7 (Must)** The stat points stay a lean, not an engine. They are fine
  as they are.
- **S8 (Must)** Meditation stays free. It is how a returning player turns a
  pile of earnings into a plan, and it costs only the time it holds the
  climb.

## How to get there

### The stretch: prices, not earnings

Tested: `docs/specs/pacing-stretch.json`, a tuning set of prices only.

- Each tower's band costs more gold and more of its materials: times 2, 3,
  4.5 and 7 for towers II to V (`band.<class>.gold.<n>`, `yield.<class>.<material>`),
  and its rare comes as much less often (`rare.<monster>`).
- Levels and training rise on a steeper curve (`XP_CURVE_POWER` 3.1 to 4.1,
  `TRAIN_XP_POWER` 3.1 to 4.2, the bases set so the fifth level and the
  fourth training cost what they do today, and the ones before them a little
  less).

Prices, because thinner earnings in a later tower would make the tower
before it the better place to earn, and meditation would say so. Enemies are
untouched, so every fight plays as it does today.

| Tower | Knight: game hours | purchases | longest wait for a floor | Spellwright: game hours | purchases | longest wait for a floor |
| --- | --- | --- | --- | --- | --- | --- |
| I | 1.5 | 44 | 0.3 h | 1.8 | 49 | 0.4 h |
| II | 4.3 | 52 | 1.1 h | 4.7 | 47 | 1.2 h |
| III | 13.5 | 56 | 5.0 h | 14.3 | 53 | 3.4 h |
| IV | 21.5 | 36 | 8.6 h | 25.6 | 44 | 8.2 h |
| V | 49.2 | 31 | 23.7 h | 39.4 | 35 | 10.9 h |
| all | 90 | | | 86 | | |

Every seed clears every tower, the classes are closer together than today,
and the purchases are the same ones, spread over more climbs. On the
calendar (`--set docs/specs/pacing-stretch.json --seeds 2 --rift on,off --days 150`):

| Player | Rift fed as today: days (hours at the game) | No rift: days (hours at the game) |
| --- | --- | --- |
| marathon | 1.5 (28) | 5.3 to 5.8 (88 to 96) |
| engaged | 5.5 to 6.9 (11 to 14) | 6.5 to 7.5 (13 to 15) |
| casual | 15 to 18 (7 to 9) | 21 to 24 (10 to 12) |
| evening | 21 to 23 (11 to 12) | 32 (16) |
| sitdown | 37 (28) | 117 to 128 (88 to 96) |
| offline | 19 to 21 (14 to 16) | 40 to 46 (30 to 34) |

Two seeds a class, and the Knight's walls make them swing: one run of the
same set put his engaged clear at 5.0 days and another at 6.9.

Two things it does not fix, which is why it is not a set to apply:

- **It multiplies every wait.** The Knight sits 9 game hours on the
  Ziggurat's top floor and 24 on the Needle's eleventh. The walls have to
  go first.
- **The late towers fall under one purchase an hour** (the Knight's Needle:
  31 purchases in 49 hours). The Knight also leaves the Ziggurat a tier
  short: the bot gives up its boss farm at `FARM_SECONDS`.

### The rift

Halving every craving's fill changes little: at the game on the stretched
towers the Spellwright started 52 warps against 50 to 58, the Knight 42
against 46 to 47. When cravings jam, `soothe` swaps the top one for 4% of
the gold held, so the gauge never waits on materials for long. A third of
the fills (the six `WARP_*_FILL` dials), with the window growing an hour a
tower (S3, `--window 1`), on the stretched towers:

| Player | Days (hours at the game) | Warps |
| --- | --- | --- |
| marathon | 2.8 to 3.3 (47 to 55) | 29 to 54 |
| engaged | 4.9 to 5.2 (10) | 4 to 7 |
| casual | 9.3 to 10.8 (5) | 4 to 5 |
| evening | 26 to 32 (13 to 16) | 6 to 21 |
| sitdown | 63 to 73 (47 to 55) | 29 to 54 |
| offline | 14.5 to 15.5 (11 to 12) | 8 to 17 |

That is L2 for every player but the two who close the game, who need S4:
with a leaner rift and no offline earnings the sit-down player takes two
months. The Spellwright at the game still runs at 2.7 times 1x (the Knight
at 1.7), so the fills alone do not settle S2.

The dials to settle it are the fills, `WARP_SOOTHE` (or a limit of soothes
per warp) and `WARP_GAIN`; measure with `scripts/calendar.cjs`, marathon
against engaged.

### Order of work

1. **Flatten the walls** (R3): the boss floors, the Knight's first. Nothing
   else here can be judged while one floor is half a tower.
2. **Even the engines** (S1): gear bigger late and levels smaller, and the
   Needle given its own band's worth to buy while it is climbed (the ranks
   past the last band opened by something found in the Needle, not after
   it). Skill ranks worth more (S6).
3. **The first ten minutes** (R1).
4. **The stretch** (L1, L3), a tower at a time, re-pinning
   `balance.test.ts`, `RULES.towerHours` and the bot's budgets
   (`TOWER_BUDGET_HOURS` is 12, `FARM_SECONDS` 4 hours).
5. **The rift's price** (S2) and **the growing window** (S3), measured
   together on the calendar.
6. **Offline earnings** (S4), its own spec.
7. **Then perks and the final boss** are sized (L4), against a climber and
   a calendar that will not move under them.

## Checks that prove it works

- `node scripts/calendar.cjs --seeds 3 --rift on,off`: L2's table, within
  its ranges, for both classes.
- `node scripts/calendar.cjs --players marathon --rift off --towers`: L1 and
  L3 by tower, R2 (purchases against game hours) and R3 (the longest wait).
- `npm run balance`: no wall fails at the 30% line, the power shares inside
  S1, wisdom and luck inside S5, and its tower hours inside the new
  `RULES.towerHours`.
- The first ten minutes (R1) want a check of their own in
  `progression.test.ts`: the minute of each first purchase.
- `src/game/balance.test.ts` re-pinned for every tower.

## Open questions for the owner

- **Q1. How long?** L2 is a week of towers for the engaged player and two
  for the casual one, about four times today. *Recommendation:* that. Twice
  today is still a long weekend; ten times needs twice as much to buy in the
  late towers before it is fun.
- **Q2. Is a present player meant to be at 4x nearly always?**
  ([time-magic.md](time-magic.md), Q7.) *Recommendation:* no: about half the
  time (S2). At 3.5x the rift is worth more than every other system
  together, and the towers have to be sized for it, which makes them a slog
  for anyone who does not feed it.
- **Q3. Offline earnings?** *Recommendation:* yes (S4), through the away
  rule that exists, before the endgame is sized. The README lists it as left
  out on purpose.
- **Q4. Does the window grow by itself with towers cleared, or is it
  bought?** ([idle.md](idle.md), Q1.) *Recommendation:* by itself for towers
  I to V, so it cannot be missed; bought upgrades on top belong to perks or
  the Pentagram.
- **Q5. A warp that runs while away** is worth 1.5 earning hours on top of
  the window's 3 ([idle.md](idle.md), Q2). *Recommendation:* keep it. With
  warps scarcer it is a real choice: spend one watching, or let it carry the
  night.
- **Q6. Should the bot place points in wisdom?** Players who meditate for
  experience will, and it takes up to 10% off the towers.
  *Recommendation:* tune without it, as now, and report it beside.

## Progress log

- 2026-12-09: written as a proposal, with `scripts/calendar.cjs` and
  `scripts/calendar.ts` to measure it and `pacing-stretch.json` as the
  tested stretch. Nothing in the game changed.
