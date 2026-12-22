# Pacing: how long the game lasts, and what a day of it feels like

**Status: Draft** (a proposal, 2026-12-09: the owner asked for a take on
pacing for an idle game, for players who play actively and passively, with
every system usable and none overpowered. The owner answered its first
questions the same day, under "Settled by the owner"; the rest is not agreed
yet, and nothing is built.)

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

## Settled by the owner

- 2026-12-09: **These five towers are the beginning.** Four more sets of
  five towers are planned, each with its own final boss and each bringing
  new mechanics. So the game's length comes from the sets, and the first set
  does not have to carry it (L1 was "about four times today" before this).
- 2026-12-09: **The rift is far too strong.** It should be a dump for excess
  that builds toward a speed buff used occasionally (S2).
- 2026-12-09: **Time with the game closed should earn**, capped or with
  diminishing returns (S4).

## The proposal

### How long

- **L1 (Must)** The first set's towers take the bot about **35 game hours**
  (today 21 to 26). By tower, about **2, 3, 5, 10 and 15**: the first three
  as they are, the Ziggurat about what the Knight's is now, and the Needle
  two to three times today's, so that it is the longest and has a band's
  worth to buy in it (R2). The Spire is the first sitting, and it is the
  right length for one.
- **L2 (Must)** On the calendar, for one character, with the rift as S2
  makes it (speed no longer decides it) and the window as S3 and S4 make it.
  These are read off the measured runs between today's length and the
  stretch below, not played: measure them when L1 is built.

  | Player | The first set's towers | To its final boss |
  | --- | --- | --- |
  | marathon | about 33 hours at the game | about 55 hours |
  | engaged | about 3 days | 5 days |
  | casual | about a week | 2 weeks |
  | one sitting a day (with offline earnings, S4) | 10 to 14 days | about 3 weeks |

  A second character is the same again ([character-progress.md](character-progress.md)).
- **L3 (Must)** Each tower takes each class clearly longer than the one
  before it, 1.4 times or more (`RULES.towerGrowth` is 1.1 today, and the
  Needle fails even that for both classes).
- **L4 (Should)** The endgame is sized in earning hours, not nights. A night
  with the tab open is three earning hours since the away rule, not eight,
  and not thirty-two ([endgame.md](endgame.md), Q1 predates the rule). The
  first set's grind, from the Needle to its final boss, is about as long as
  its last two towers together: about **25 earning hours**, two days for the
  engaged player and a week for the casual one.
- **L5 (Should)** Each later set takes about one and a half times as long as
  the set before it. Five sets are then about two months for the engaged
  player and five or six for the casual one, with the first set a week or
  two of that: short enough that most players who start it finish it.

Why not longer for the first set: a tower cannot hold more earning hours
than it has purchases, or a player comes back from an absence with nothing
to buy (R2). There are about 235 purchases in these towers, 50 to 60 in each
of the first four, and the stretch below shows what four times the length
does to the late ones. Playtime comes from more sets and more to buy, not
from thinner earnings.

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
- **S2 (Must)** The rift is a dump for excess that builds toward a speed
  buff used occasionally (owner). A warp comes about once every 12 hours of
  earning: one or two a day for a player who checks in, one every few days
  for one sitting a day, and at the game the towers take about as many real
  hours as game hours (3.5 times fewer today). So speed stops deciding the
  pacing, and the towers can be sized in game time again. Cravings are
  dumps of what is piled up; nothing jams, so nothing needs soothing to keep
  the gauge moving. Numbers under "The rift" below.
- **S3 (Must)** Time away stays as it is in rate: an hour away is worth
  two thirds to four fifths of an hour at the game. The window grows with the
  towers (`awayWindow(c)` was made the climber's for this): an hour longer,
  full and cap alike, for each tower cleared, so 2 and 4 hours in the Spire
  and 6 and 8 in the Needle. The towers get longer; the absence that is
  worth coming back from should too.
- **S4 (Must)** Time with the game closed earns, capped and with
  diminishing returns (owner): it counts as time away, through the same
  window and the same rule as a tab left open (`earnRate`: full, then
  fading, then nothing), so there is one rule for being gone and closing the
  game is never better or worse than leaving it open. Without it "passive"
  means "left a tab open", which most players will not do. How it is paid is
  Q4.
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

L1 asks for a small stretch of the last two towers. A big one was tested
before the owner said four more sets follow (L1 was "four times today"
then): `docs/specs/pacing-stretch.json`, a tuning set of prices only. It is
kept here for what it shows: how to lengthen a tower, and what lengthening
does to one.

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

The owner's direction (2026-12-09): a dump for excess that builds toward a
speed buff used occasionally. Three things make it the default speed today:

- **Soothing keeps it fed.** When cravings jam on things worth keeping,
  `soothe` swaps the top one for 4% of the gold held, so the gauge never
  waits long. With soothing priced out of reach, the bot readies one warp in
  the whole five towers.
- **Hungers and gold are what jam it.** A hunger asks for more than is held
  of something scarce, and a gold craving for gold the gear wants. They are
  the opposite of a dump.
- **A fill is big.** An easy dump fills 12 to 20% of the gauge.

Measured on today's towers, the bot feeding as it does
(`node scripts/calendar.cjs --players marathon,engaged --seeds 3 --set '{...}'`;
"no soothing" is `WARP_SOOTHE_MIN` out of reach, "dumps only" is
`WARP_HUNGER_CHANCE` and `WARP_GOLD_CHANCE` at 0):

| Rift | At the game: warps, hours for the five towers | Engaged: warps, days |
| --- | --- | --- |
| today | 11 to 13, 6.0 to 7.4 | 8 to 9, 1.2 to 1.4 |
| no soothing | 1, 21 to 25 | 1, 1.5 to 2.0 |
| dumps only, no soothing | 5, 13 to 17 | 7 to 9, 1.2 to 1.5 |
| the same, fills halved (6 to 10%) | 3, 19 to 22 | 6 to 7, 1.4 to 1.5 |
| the same, fills a quarter (3 to 5%) | 2, 20 to 24 | 3 to 4, 1.6 to 2.0 |

The towers are 21 to 26 game hours, so the last row is a warp about every
12 hours of earning. That is S2: the engaged player readies one or two a
day, the player at the game one in a long day, and the five towers take
about as many real hours as game hours.

*Built (2026-12-09), and not as the table's last row.* Smaller fills alone
left two holes. A dump was still a share of any stack, the current tower's
too, which the gear wants. And the count of cravings, not the amount fed,
filled the gauge, so a player willing to feed everything, or to farm an old
tower for fodder, could still keep a warp running: a warp gains more game
time than the farming for it costs. So:

- The rift craves only what the gear can **spare**: what is held beyond what
  the material's own band still costs. Feeding never takes a rank away.
- A craving fills the gauge by **how much of a band it is worth** (a whole
  band of one material is 30%), and a tower back counts a third.
- A place **rests** after its craving is fed, 22.5 minutes of climbing for
  each percent, so the gauge fills at most once in 12.5 hours of climbing.
  No amount of farming beats that.

Hungers, gold cravings and Soothe are gone. Measured (3 seeds a class, the
bot feeding every craving; the first warp is the one a new climber is
given):

| Player | Warps started in the five towers | Hours at the game | Days |
| --- | --- | --- | --- |
| marathon | 2 to 3 | 19 to 23 (21 to 25 game hours) | 1.1 to 1.3 |
| engaged | 3 | 3.3 to 3.8 | 1.5 to 1.6 |
| casual | 3 to 4 | 2.1 to 2.5 | 4.0 to 4.5 |
| evening | 2 | 4.3 to 4.5 | 8 to 9 |

Real time is game time again, so the towers can be sized in game hours.
The numbers (`WARP_BAND_FILL`, `WARP_FILL`, `WARP_REST`) are to be set
again once the towers' lengths and prices are (they follow what is spare).

Before this was settled, a third of the fills was tried with soothing left
in, the window growing an hour a tower (S3, `--window 1`), on the stretched
towers. It is kept for what it shows about the window and about closing the
game:

| Player | Days (hours at the game) | Warps |
| --- | --- | --- |
| marathon | 2.8 to 3.3 (47 to 55) | 29 to 54 |
| engaged | 4.9 to 5.2 (10) | 4 to 7 |
| casual | 9.3 to 10.8 (5) | 4 to 5 |
| evening | 26 to 32 (13 to 16) | 6 to 21 |
| sitdown | 63 to 73 (47 to 55) | 29 to 54 |
| offline | 14.5 to 15.5 (11 to 12) | 8 to 17 |

The growing window takes a third off the casual player's time (15 to 18
days without it, in the table above this section). With a lean rift and no
earnings while the game is closed, the sit-down player takes four times as
long as the same player with them (sitdown against offline): S4 has to come
with S2, not after it.

### Order of work

1. **The rift** (S2): agreed, small, and it moves no game time (the bot does
   not feed it in the pacing test). Until it is done every real-time figure
   is three times too fast.
2. **Earnings while the game is closed** (S4), with **the growing window**
   (S3): its own spec. Together with the rift, since a lean rift alone
   leaves the players who close the game with nothing.
3. **Flatten the walls** (R3): the boss floors, the Knight's first. Nothing
   about a tower's length can be judged while one floor is half of it.
4. **Even the engines** (S1): gear bigger late and levels smaller, and the
   Needle given its own band's worth to buy while it is climbed (the ranks
   past the last band opened by something found in the Needle, not after
   it). Skill ranks worth more (S6).
5. **The first ten minutes** (R1).
6. **The Needle's length** (L1, L3), by prices as the stretch above does,
   re-pinning `balance.test.ts` and `RULES.towerHours`.
7. **Then perks and the first final boss** are sized (L4), against a climber
   and a calendar that will not move under them. The same order serves each
   later set: its towers by the rules above, then its grind and boss.

## Checks that prove it works

- `node scripts/calendar.cjs --seeds 3 --rift on,off`: L2's table for both
  classes, and S2: with the rift fed, a warp about every 12 hours of
  earning, and the marathon player's hours at the game within a tenth of
  the game hours.
- `node scripts/calendar.cjs --players marathon --rift off --towers`: L1 and
  L3 by tower, R2 (purchases against game hours) and R3 (the longest wait).
- `npm run balance`: no wall fails at the 30% line, the power shares inside
  S1, wisdom and luck inside S5, and its tower hours inside the new
  `RULES.towerHours`.
- The first ten minutes (R1) want a check of their own in
  `progression.test.ts`: the minute of each first purchase.
- `src/game/balance.test.ts` re-pinned for every tower.

## Open questions for the owner

- **Q1. How long is the first set?** L1 and L2: about 35 game hours of
  towers, three days for the engaged player and a week for the casual one,
  five days and two weeks to its final boss. *Recommendation:* that, with
  each later set about one and a half times the one before (L5). It is the
  set every player sees, so it should be the one most players finish.
- **Q2. How occasional is a warp?** *Recommendation:* about one every 12
  hours of earning (dumps fill 3 to 5%): one or two a day for a player who
  checks in. Twice that (fills of 6 to 10%) is a warp at most check-ins,
  which is closer to a habit than an occasion.
- **Q3. Do hungers and gold cravings go?** They are what jams the rift, and
  they are not excess. *Recommendation:* yes, dumps only. If a target to
  farm is wanted from the rift, a hunger could come back as a bonus craving
  beside the three, one that fills more and never blocks them.
- **Q4. How are earnings paid for time with the game closed?**
  *Recommendation:* on loading, the climber is given what its last climbs
  in this tower brought a minute (`save.climbs` has them), for the time
  gone, through `earnRate`, with the same notice as coming back to an open
  tab. No climbs are played for it, so loading is instant and no floor is
  reached while closed: floors are for a game that is running. Playing the
  climbs for real (as the ten-minute catch-up does) would be exact, but
  eight hours is about half a million steps on loading.
- **Q5. Does the window grow by itself with towers cleared, or is it
  bought?** ([idle.md](idle.md), Q1.) *Recommendation:* by itself within a
  set, so it cannot be missed; bought upgrades on top belong to perks or
  the Pentagram.
- **Q6. A warp that runs while away** is worth 1.5 earning hours on top of
  the window's 3 ([idle.md](idle.md), Q2). *Recommendation:* keep it. With
  warps scarce it is a real choice: spend one watching, or let it carry the
  night.
- **Q7. How do the later sets sit beside the Blood Moon?**
  [endgame.md](endgame.md) has the first final boss start the Blood Moon,
  where the Pentagram lives. Is the second set of towers the Blood Moon, or
  beside it? This spec assumes nothing; L5 only says how long a set is.
- **Q8. Should the bot place points in wisdom?** Players who meditate for
  experience will, and it takes up to 10% off the towers.
  *Recommendation:* tune without it, as now, and report it beside.

## Progress log

- 2026-12-09: written as a proposal, with `scripts/calendar.cjs` and
  `scripts/calendar.ts` to measure it and `pacing-stretch.json` as the
  tested stretch. Nothing in the game changed.
- 2026-12-09: the owner answered: these five towers are the first of five
  sets, each with a final boss and new mechanics; the rift is to be a dump
  for excess toward an occasional speed buff; time with the game closed
  earns, capped or fading. L1, L2 and L4 came down from "four times today"
  to about 35 game hours, L5 added, S2 and S4 rewritten, the rift measured
  with dumps only and smaller fills, the order of work turned round (the
  rift and closed-game earnings first). Nothing built.
- 2026-12-09: the owner gave full control of the game's numbers and code
  for pacing. Step 1 built: the rift craves only what is spare, sized by its
  band, and rests after ("The rift" above; [time-magic.md](time-magic.md),
  R1b to R6b).
- 2026-12-09: step 2 built: time the game did not play through earns as
  time away, and the window grows an hour a tower ([idle.md](idle.md), A7
  and A10). Days to clear the five towers now, 3 seeds a class, rift fed:
  marathon 1.0 to 1.1 (17 to 18 hours at the game), engaged 1.4 to 1.5,
  casual 3 to 3.5, evening 5, sitdown 5. The towers are still 21 to 26 game
  hours; their length is step 6.
- 2026-12-09: step 3 built, with step 6 and part of step 4, since none of
  them could be judged alone. `npm run balance`, 12 seeds a class, before
  and after (medians):

  | | Before | After |
  | --- | --- | --- |
  | Knight, minutes by tower | 106, 168, 304, 548, 427 (25.9 h) | 126, 202, 312, 591, 840 (34.5 h) |
  | Spellwright, minutes by tower | 110, 173, 324, 366, 303 (21.3 h) | 115, 171, 332, 621, 888 (35.5 h) |
  | Biggest floor, Knight | 25%, 29%, 51%, 67%, 49% | 28%, 27%, 38%, 32%, 30% |
  | Biggest floor, Spellwright | 28%, 29%, 36%, 40%, 35% | 29%, 28%, 33%, 33%, 34% |
  | Gear's share, Knight | 27%, 38%, 8%, 12%, 2% | 25%, 24%, 22%, 29%, 47% |
  | Gear's share, Spellwright | 20%, 13%, 20%, -2%, 56% | 23%, 14%, 34%, 24%, 50% |
  | Rules failed | 4 (walls) | 0 |

  What was changed, and why:
  - **The walls were a fight shape, not a price.** Past the second tower
    enemy power outgrew a climber's health: a usual hit after armor took a
    third to half of the Knight's health, so he lived by stuns and blocks
    and died to two blows in a row, mostly at a boss, and only health was
    worth a point. Each tower now has its own tuning (`TOWER_TUNE`: health,
    power, experience, gold, its elites' blows, and a rise per floor); the
    last three hit softer and the last two have more health, the Needle
    starts where the Ziggurat ends, and a late elite has 1.5 times an
    ordinary enemy's health, not 2.2. The bosses were resized to match.
  - **The Knight was all armor.** His armor grew faster than anything
    could hit through, which is what made his bosses a race against the
    enrage. His levels and gear give less health and armor and more power.
  - **Lengths** (L1, L3) come from each tower's experience and its band's
    prices, sized from what the bot gathers at the target pace
    (`MAT_YIELD`, `BAND_GOLD`, `BAND_SIZE` for towers III to V).
    `RULES.towerHours`, `towerGrowth` (1.4), `quietMinutes` (60) and
    `dryMinutes` (360) are the spec's now, and `balance.test.ts` is
    re-pinned.
  - **Echoes** are at full strength: at half the Needle's rule was too
    slight to build around.
  - Tried and dropped: a bash that calms only part of an enemy's fury, a
    higher fury ceiling, points that crowd each other out in one stat,
    tougher monsters with the same blows. None stopped all-health from
    winning while a hit was a third of his health.

  Still short: R3's 30% line (medians are 27% to 38%), R2 in feel (60 to
  100 game minutes with nothing new in the last three towers, though there
  is more than one purchase an hour), S1 (levels carry 68% to 88% of towers
  II and IV, and the Knight's III), S6 (Ward Page's ranks). On the calendar
  (2 seeds, rift fed): marathon 1.5 to 1.6 days and 27 to 31 hours at the
  game, engaged 1.5 to 1.8, casual 4 to 5, one sitting a day 6 to 7. The
  rift readies 2 to 4 warps in the set and wants sizing again for 35 hours.
- 2026-12-09: the rift measured again on the longer towers (calendar, 2
  seeds a class). It readies 2 to 4 warps in the set, the starting one
  counted. `WARP_BAND_FILL` at 60 and at 100 added none: at the game the
  rest between feeds is the limit, as meant, and for the others what is
  spare. Left as it is.
- 2026-12-09: step 5 built in part (R1). A line's first rank costs a
  quarter (`FIRST_RANK_PRICE`; the rest of the first band pays for it, so
  the band costs the same), the first level 60 experience and levels 2 to 4
  less than the curve (`XP_EASE_LEVELS`). A new climber's first ten
  minutes, 4 seeds a class, before and after: 2 or 3 purchases, now 5
  (Knight) and 4 to 8 (Spellwright); the first gear rank at minute 8 to 14,
  now 3 to 5 and 2.5 to 3. R1's 90 seconds is met for neither class on
  every seed, and the Knight still has gaps of 3 minutes (`ISSUES.md`).
  The Spire takes about 1.7 game hours now. `npm run balance`: 0 rules
  fail; Knight 103, 195, 317, 597, 871 minutes (34.7 h), Spellwright 101,
  167, 325, 638, 878 (35.2 h).
- 2026-12-09: looked for the cause of what is left of the walls and the
  quiet stretches, in the Knight's Beacon. It is not the tower's slope, its
  rule or its elites: he gains 2 levels on the way to its top floor, and a
  level is worth a floor or more, so he waits at one floor and then takes
  two. Step 4 (smaller steps that come oftener: levels, the ranks past the
  last band, skill ranks) is what R2, R3 and S1 all wait on, and speed
  shortening the Knight's defensive cooldowns is to be settled with it
  (`ISSUES.md`, "Speed does defence's job for the Knight").
- 2026-12-09: the owner does not want more levels: they come about as
  often as they should. Tested from the door instead (16 seeds a class,
  every tower): levels a fifth smaller with bigger gear changed nothing, so
  the note above was wrong about level size. The quiet stretches come from
  gear. While farming a tower's boss the next band was open and a third of
  it was bought with the old tower's materials at three to one, so the
  band was bought out at about 80% of the way up its own tower, and the
  longest stretch with nothing new sat right after that. Built: a band has
  more, smaller ranks in the long towers (`BAND_RANKS` 5, 5, 6, 8, 10 a
  line; prices rise evenly to `BAND_RISE` times the first rank's, however
  many ranks), and an earlier tower's material pays a later band at ten to
  one (`UP_PAY`), so what is left over goes to the rift. A save keeps each
  line's place in its band (version 17). Longest stretch with no new floor,
  level, rank, tier or skill point, medians, towers III to V: Knight 42,
  52, 107 game minutes before and 28, 31, 53 after; Spellwright 21, 41, 72
  and 22, 26, 49. Levels a tower are unchanged. Tried and dropped, as none
  shortened the stretch further: 9 and 12 ranks in the last two bands,
  cheaper first ranks in a band (it moved the dry spot from the bottom of
  the tower to its top), flatter drops from bottom to top. What is left
  follows from the count: with about 85 things to buy or reach in the
  Needle's 15 hours, luck alone leaves one gap of 45 minutes. The towers
  run long now (the Beacon about 6 hours, the Needle 16 to 18) and are
  sized again next.
- 2026-12-09: the towers sized again after the longer bands, by enemy
  numbers and no experience (levels a tower are as they were: 5, 7, 4, 7,
  4 for the Knight and 6, 6, 4, 9, 5 for the Spellwright). The Beacon's
  blows are softer (`power` 0.72), the Ziggurat's and the Needle's enemies
  have a little less health (`hp` 1.17 and 1.61), the Spellwright's last
  band is a little bigger (3.6). `npm run balance`, 12 seeds: Knight 98,
  210, 344, 617, 877 minutes (35.8 h), Spellwright 102, 179, 343, 618, 948
  (36.5 h); every seed clears. Longest stretch with nothing new, typical
  seed, last three towers: Knight 44, 54, 50 minutes (86, 102, 111
  before), Spellwright 26, 33, 44 (up to 82 before); no tower is over the
  60 line. **One rule fails**: the Knight's Beacon spends 41% of a typical
  climb on one floor (line 40%; 39% before, on the same lump). Nine ways
  to move it from the tower's dials left it between 37% and 47%
  (`ISSUES.md`); it wants the Beacon's elite rooms looked at, not its
  numbers. R2 and the quiet half of R3 are met; R3's 30% is not, for any
  tower's worst seeds.
- 2026-12-09: the calendar on the new pacing (`scripts/calendar.cjs`, rift
  fed). Days to clear the set: marathon 1.5 to 1.6 (29 to 31 hours at the
  game), engaged 2.2 (4.3 hours at the game; 1.5 to 1.8 before), casual 4.3
  to 5.0, one sitting an evening 7, one short sitting a day 7. The rift
  readies 2 to 4 warps in the set, as before.
- 2026-12-09: the Knight's Beacon lump. It was not the elite rooms: the
  elites' and the boss's mending changed nothing for him (Rend stops it).
  `node scripts/deaths.cjs` (new: where climbs end, by room and by what
  struck last) showed three things. Lantern Wraiths on floors 8 and 9
  ended 30% of his climbs: a visitor from the Spire hits at twice the rate
  of the Beacon's own monsters. With them gone, Spire Serpents on floors 3
  and 4 were the same, and 70% of his climbs fell there. And the tower
  started so far under him that he walked eight floors in twenty minutes
  and spent the rest on four. So the Beacon has no visitors now, and is
  flat: twice the health, harder blows and a `rise` under zero (`hp` 2.3,
  `power` 1.12, `rise` -0.11), with `open`, a new tuning field that takes
  growth steps off a tower's first floor and half as many off its second,
  so the first climb still gets to floor 3 or 4. Its band costs about 0.6
  of the materials it did (fewer enemies are killed on the way up), the
  Spellwright's Beacon band is bigger (3.7) and the Knight's Ziggurat band
  a little (2.33). On 48 seeds his biggest floor is 37% of a typical climb
  (43% before), 15 seeds at 40% or more (29 before), and where his climbs
  end is spread over every floor from the third; hers is 28%. `npm run
  balance`, 12 seeds: **no rule fails**; Knight 98, 206, 307, 636, 920
  minutes (36.1 h), Spellwright 102, 178, 329, 623, 926 (36.0 h); levels a
  tower 5, 7, 4, 7, 4 and 6, 6, 4, 9, 4; longest stretch with nothing new
  in the last three towers 36, 37, 59 minutes for the Knight and 28, 43,
  45 for the Spellwright. What is left of the lump is the Knight's luck
  from climb to climb, not the tower (`ISSUES.md`, "The Knight's best
  floor waits on a lucky climb"); R3's 30% is still not met for him. The
  calendar was not run again (the set's length moved by under 1%).
- 2026-12-10: the other visitors and the Knight's luck, no game numbers
  changed. The Fangs' and the Needle's wraiths end no more climbs than
  their share and stay. For the Knight's Beacon (36% on 96 seeds) no one
  source of luck is the cause and none of nine Knight-only dials moved
  it, but for one trade: Second Wind healing 15% for 35% with half as
  much health again brings it to 31% and the seeds at 40% or more from
  33 of 96 to 14. It changes what the Knight is, and the owner chose to
  leave him as he is (`ISSUES.md`, "The Knight's best floor waits on a
  lucky climb"). Step 3 ends here: R3's 30% is met by neither class's
  Spire (35% to 38%) nor the Knight's Beacon (36%).
- 2026-12-10: the first ten minutes and the Spire's shape measured, no
  game numbers changed (`ISSUES.md`). R1: the Knight's first rank comes at
  4.1 minutes and his longest gap is 3.0; a cheaper first rank helps the
  first three minutes and costs the Spire's evenness, so it was not kept.
  The Spire is a quarter of its time on floors 1 to 8 and 29% to 32% on
  floor 11, its second elite room; lighter elites only move the wait to
  the boss.
- 2026-12-10: gold no longer piles up in the last two towers. `BAND_GOLD`
  for the Ziggurat and the Needle is about twice what it was (Knight 3.0
  and 8.2 million, Spellwright 4.6 and 11.0), and the Spellwright's Needle
  band is a little bigger (3.87). The old prices were sized from a climb's
  gold alone, and the boss farm's came on top: the next rank never waited
  on gold in either tower and 3.9 to 4.7 million was left at the Needle's
  end. Now 94% to 100% of what the two towers pay is spent, under 510k is
  held at any tower's end, and the bot's next rank waits on gold for 12%
  to 32% of their time. `npm run balance`, 12 seeds: **no rule fails**;
  Knight 98, 206, 307, 592, 906 minutes (35.2 h), Spellwright 102, 178,
  325, 584, 950 (35.7 h); levels a tower 5, 7, 4, 7, 4 and 6, 6, 5, 9, 4
  (as before, but the Spellwright's Beacon: 5 for 4). The Ziggurat is about 40 minutes shorter for both: with
  gold short a training waits and the experience goes to levels first.
  Calendar (rift fed), days to clear the set: marathon 1.5 to 1.6 (29
  hours at the game), engaged 2.0 (4 hours at the game), casual 3.8, one
  sitting an evening 6.5 to 7, one short sitting a day 6 to 6.5. The
  Spire's and the Beacon's bands were left alone (`ISSUES.md`, "Where each
  resource runs short, and where it still piles up").
- 2026-12-10: the Spire made flat (R3), Ward Page's ranks (S6), the tuning
  suite back. `TOWER_TUNE` crooked: `rise` -0.2, `hp` 1.75, `power` 1.55,
  `open` 3. On 48 seeds a class its biggest floor is 30% and 31% of a
  typical climb (34% and 36%), with 5 seeds of 48 at 40% or more for each
  class (12 and 20), floor 11 is 24% and 19% (30% and 34%), and the tower
  takes 116 and 124 minutes (100 and 99): its two hours. A rank in Ward
  Page lifts every ward by 5% of health and forecasts half a room from the
  Beacon on (0.2 at most before). `scripts/tune.cjs` plays the game's own
  bot again (12 journeys a class in half a minute), which is what the 48
  seeds were played with. `npm run balance`, 12 seeds: 9 warnings (17), and
  **one rule fails: the Knight's Beacon**, 46% on a typical seed of those
  12 (38% before); on 48 seeds it is 37% with the new Spire and 36% with
  the old, and eight changes to the Beacon's dials did not move it
  (`ISSUES.md`). Knight 116, 209, 306, 591, 962 minutes (36.4 h),
  Spellwright 124, 178, 316, 592, 858 (34.5 h). The first ten minutes
  (R1) are about where they were.
- 2026-12-10: boss farms shortened (the owner's call: one fight repeated
  for up to two hours is not fun, with the condition that a tier must not
  let the next band be bought at once). A tier costs one boss drop, not two
  (`TIER_BOSS`): the clear raises a piece and two more kills the other
  two. Farms are 11, 15, 34 and 43 minutes for the Knight in towers I to IV
  (21, 28, 86 and 101 before) and 17, 18, 22 and 42 for the Spellwright
  (30, 40, 69 and 95). Climbers reach the next tower weaker without the
  farm's experience and gold, so the Beacon's and the Needle's first
  floors are lower (`open` 3 and 1.5), the Needle pays a little more
  experience (0.37), the Beacon's bands cost less gold, and three bands
  are re-pinned. `npm run balance`, 12 seeds: **no rule fails** (one did,
  the Knight's Beacon wall: its biggest floor is 30% now), 14 warnings;
  Knight 106, 194, 288, 547, 937 minutes (34.5 h), Spellwright 112, 163,
  302, 594, 866 (34.0 h); on 48 seeds 35.3 and 34.2 hours; levels a tower
  5, 6, 5, 7, 5 and 5, 6, 5, 9, 5. On leaving a tower the bot owns 0% to
  4% of the next band, 17% of the Beacon's, and every band is bought out
  at about its tower's clear; `RULES.aheadShare` (25%) and
  `RULES.farmMinutes` (60) hold both (`ISSUES.md`, "Boss farms: what is
  left"). The numbers were first found in this spec's own session (commit
  da80c77, never merged) and hold on the day's `main`. The calendar was
  not run again.
- 2026-12-11: playtest round 1, flow and time away (room-bugs T1, T2, T4,
  T5; balance B1, B2, B9). The gate's countdown is 12 real seconds at every
  speed and spends no warp; time with the game closed reaches floors and
  clears (`noteReached`) and pays rares by kills with the pity; a first
  clear holds the gate until the player has seen it (the calendar counts an
  open tab left alone at a held gate as standing there). Days to clear
  I / II / III / IV / V, `node scripts/calendar.cjs` (2 seeds a class, rift
  fed), before and after:

  | Player | Class | Before | After |
  | --- | --- | --- | --- |
  | marathon | knight | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 |
  | marathon | spellwright | 0.0 / 0.1 / 0.4 / 1.0 / 1.6 | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 |
  | engaged | knight | 0.2 / 0.5 / 0.5 / 1.4 / 2.1 | 0.2 / 0.5 / 0.9 / 1.5 / 2.4 |
  | engaged | spellwright | 0.2 / 0.4 / 0.6 / 1.4 / 2.0 | 0.2 / 0.5 / 0.5 / 1.3 / 1.9 |
  | casual | knight | 0.5 / 1.3 / 2.0 / 3.3 / 4.3 | 0.5 / 1.5 / 2.5 / 4.0 / 4.5 |
  | casual | spellwright | 0.5 / 1.3 / 1.8 / 3.0 / 4.3 | 0.5 / 1.3 / 2.0 / 3.3 / 4.0 |
  | evening | knight | 0.5 / 2.0 / 3.5 / 5.5 / 7.0 | 1.0 / 2.0 / 3.5 / 5.5 / 8.5 |
  | evening | spellwright | 0.5 / 2.0 / 3.0 / 5.0 / 7.5 | 1.0 / 2.0 / 3.5 / 6.0 / 8.0 |
  | sitdown | knight | 0.0 / 2.0 / 3.0 / 4.5 / 7.0 | 0.0 / 2.0 / 2.5 / 5.0 / 6.5 |
  | sitdown | spellwright | 0.0 / 1.5 / 2.5 / 4.5 / 6.5 | 0.5 / 2.0 / 2.5 / 4.5 / 6.0 |

  The closed-game player (sitdown) finishes half a day sooner. The players
  who leave the tab open lost up to half a day to the held gate; the next
  entry takes the hold away. Two seeds move single towers by half a day
  either way.
- 2026-12-11: playtest round 1, UI stream: a first clear no longer holds
  the gate (an open tab left alone lost its boss farm to it); the gate and
  the welcome-back card show the clear until the player puts it away or
  travels (`Character.newClear`). Days to clear I / II / III / IV / V, same
  run as above (2 seeds a class, rift fed):

  | Player | Class | Held gate | Shown, not held |
  | --- | --- | --- | --- |
  | marathon | knight | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 |
  | marathon | spellwright | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 |
  | engaged | knight | 0.2 / 0.5 / 0.9 / 1.5 / 2.4 | 0.2 / 0.5 / 0.6 / 1.4 / 2.2 |
  | engaged | spellwright | 0.2 / 0.5 / 0.5 / 1.3 / 1.9 | 0.2 / 0.5 / 0.5 / 1.4 / 1.6 |
  | casual | knight | 0.5 / 1.5 / 2.5 / 4.0 / 4.5 | 0.5 / 1.5 / 1.5 / 3.0 / 4.0 |
  | casual | spellwright | 0.5 / 1.3 / 2.0 / 3.3 / 4.0 | 0.5 / 1.3 / 1.8 / 3.0 / 4.0 |
  | evening | knight | 1.0 / 2.0 / 3.5 / 5.5 / 8.5 | 1.0 / 2.0 / 3.5 / 5.5 / 7.5 |
  | evening | spellwright | 1.0 / 2.0 / 3.5 / 6.0 / 8.0 | 1.0 / 2.0 / 3.5 / 5.0 / 8.0 |
  | sitdown | knight | 0.0 / 2.0 / 2.5 / 5.0 / 6.5 | 0.0 / 2.0 / 2.5 / 5.0 / 6.5 |
  | sitdown | spellwright | 0.5 / 2.0 / 2.5 / 4.5 / 6.0 | 0.5 / 2.0 / 2.5 / 4.5 / 6.0 |

  The open-tab players get their half day back (casual 4.0 days, evening
  7.5 to 8.0, engaged 1.6 to 2.2); the others are unchanged.
- 2026-12-11: playtest round 1, balance and economy (balance B3, B4, B5,
  B8). Gear ranks: the first rank is 43% of the first band's top (was 66%:
  rank 2 then added a tenth of rank 1 for five times its price), every band
  ends at least 1.4 times the one before (`BAND_GROWTH_MIN`; `BAND_SIZE`
  Knight 2.73, 2.9, 2.35, 2.5, 2.85, Spellwright 2.5, 2.3, 3.7, 2.88, 4.0),
  and the speed lines are worth 1.6 times what they were (`SPEED_WORTH`).
  A stat point is 5% of its stat (was 2%), and the level growth's curve is
  0.006 (was 0.032), so the towers keep their lengths; the Fangs', the
  Beacon's and the Ziggurat's enemies have a little less health (`hp`
  0.81, 2.19, 1.08). A tower left behind pays 40% of the newest tower's rate
  (`BEHIND_PAY`, `towerPay`), which the bot never meets. Game hours by
  tower, `node scripts/tune.cjs run --seeds 48`, medians:

  | Class | Before | After |
  | --- | --- | --- |
  | Knight | 1.76 / 3.35 / 4.73 / 9.62 / 15.82 (35.3 h) | 1.81 / 3.28 / 4.76 / 9.85 / 15.29 (35.0 h) |
  | Spellwright | 1.87 / 2.78 / 5.13 / 9.83 / 14.62 (34.2 h) | 1.79 / 2.83 / 5.36 / 9.38 / 14.45 (33.8 h) |

  Days to clear I / II / III / IV / V, `node scripts/calendar.cjs` (2 seeds
  a class, rift fed), against the entry above:

  | Player | Class | Before | After |
  | --- | --- | --- | --- |
  | marathon | knight | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 |
  | marathon | spellwright | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 | 0.0 / 0.1 / 0.4 / 1.0 / 1.5 |
  | engaged | knight | 0.2 / 0.5 / 0.6 / 1.4 / 2.2 | 0.2 / 0.5 / 0.6 / 1.4 / 2.2 |
  | engaged | spellwright | 0.2 / 0.5 / 0.5 / 1.4 / 1.6 | 0.2 / 0.5 / 0.6 / 1.4 / 2.0 |
  | casual | knight | 0.5 / 1.5 / 1.5 / 3.0 / 4.0 | 0.5 / 1.5 / 2.0 / 3.0 / 4.0 |
  | casual | spellwright | 0.5 / 1.3 / 1.8 / 3.0 / 4.0 | 0.5 / 1.3 / 1.8 / 2.8 / 12.0 |
  | evening | knight | 1.0 / 2.0 / 3.5 / 5.5 / 7.5 | 1.0 / 2.0 / 4.0 / 5.5 / 8.5 |
  | evening | spellwright | 1.0 / 2.0 / 3.5 / 5.0 / 8.0 | 1.0 / 2.0 / 3.5 / 5.5 / 7.5 |
  | sitdown | knight | 0.0 / 2.0 / 2.5 / 5.0 / 6.5 | 0.0 / 2.0 / 2.0 / 4.0 / 6.5 |
  | sitdown | spellwright | 0.5 / 2.0 / 2.5 / 4.5 / 6.0 | 0.0 / 1.5 / 3.0 / 4.5 / 7.0 |

  The casual Spellwright's 12 days are one seed that left the Ziggurat a
  tier short and then stood at the Needle's top at the level cap: levels
  no longer carry a climber past a missing tier, and the calendar's player
  never goes back for it (`ISSUES.md`). The rest moves by half a day either
  way, as two seeds do.
- 2026-12-11 (playtest round 2, R2-B3 and R2-B6): the calendar's player
  (and the bot) goes back for a tier: when a piece has every line at its
  tier's top and waits on an earlier tower's boss drop (`goBackFor`,
  `wayBack` in `bot.ts`), it climbs that tower until the drop comes, then
  returns. And spare gold feeds the rift (`goldNeeds`, `WARP_GOLD`).
  `node scripts/calendar.cjs`, days to clear I to V (warps), before, with
  the way back only (`WARP_GOLD` 0), and with both:

  | Player | Class | Before | Way back | Both |
  | --- | --- | --- | --- | --- |
  | marathon | knight | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 (2) | same (2) | same (2) |
  | marathon | spellwright | 0.0 / 0.1 / 0.4 / 1.0 / 1.5 (2) | same (2) | same (2) |
  | engaged | knight | 0.2 / 0.5 / 0.6 / 1.4 / 2.2 (3) | same (3) | same (3) |
  | engaged | spellwright | 0.2 / 0.5 / 0.6 / 1.4 / 2.0 (3) | same (3) | same (3) |
  | casual | knight | 0.5 / 1.5 / 2.0 / 3.0 / 4.0 (3) | 0.5 / 1.5 / 1.8 / 3.0 / 3.8 (3) | 0.5 / 1.5 / 1.5 / 3.0 / 4.3 (3) |
  | casual | spellwright | 0.5 / 1.3 / 1.8 / 2.8 / **12.0** (9) | 0.5 / 1.3 / 1.8 / 2.8 / **4.3** (4) | 0.5 / 1.3 / 2.0 / 3.0 / 4.0 (4) |
  | evening | knight | 1.0 / 2.0 / 4.0 / 5.5 / 8.5 (3) | same (3) | 1.0 / 2.0 / 4.0 / 6.0 / 8.0 (3) |
  | evening | spellwright | 1.0 / 2.0 / 3.5 / 5.5 / 7.5 (3) | same (3) | 1.0 / 2.0 / 4.0 / 5.5 / 8.5 (3) |
  | sitdown | knight | 0.0 / 2.0 / 2.0 / 4.0 / 6.5 (2) | 0.0 / 2.0 / 2.0 / 4.0 / 7.0 (2) | 0.0 / 2.0 / 2.0 / 4.5 / 7.5 (3) |
  | sitdown | spellwright | 0.0 / 1.5 / 3.0 / 4.5 / 7.0 (3) | same (3) | 0.0 / 1.5 / 3.0 / 5.0 / 7.0 (3) |

  The casual Spellwright's twelve days are gone. Spare gold changes the
  warps little (the rest caps them, as meant); the rest is the half day a
  changed craving's luck moves.
  After the whole round (also the Spire's way in, the linear first band,
  the Wards line and `RAGE_BREAKS`): casual knight 0.5 / 1.5 / 1.5 / 3.0 /
  4.0 (3), casual spellwright 0.5 / 1.3 / 1.8 / 2.8 / 4.0 (4), evening
  knight 1.0 / 2.0 / 4.0 / 6.0 / 8.0, evening spellwright 1.0 / 2.0 / 3.5 /
  5.5 / 7.5, sitdown knight 1.0 / 2.0 / 3.0 / 5.5 / 7.5 (3), sitdown
  spellwright 0.5 / 2.0 / 3.0 / 4.5 / 6.5; marathon and engaged within a
  tenth of a day of before.
- 2026-12-11 (playtest round 4, balance T1 to T10): a closed tab credits
  clears and boss drops from all its climbs (T1); spare gold fills the
  rift three times as fast (T2, `WARP_GOLD` 3); soft gear lines cost what
  they give (T3, `LineDef.price`); every tower's floor-5 common comes from
  floor 3 (T4); the Hunt weighs its trophies by how fast they are hunted
  (T5); a line's first band eases in over three ranks (T6,
  `FIRST_RANKS`); the Knight's Beacon hits harder (T8); training's eased
  start is four steps of 3.5 (T10, `TRAIN_EASE` 4). Beating the final
  boss is the end of the game for now (the owner, T9). `npm run balance`
  (12 seeds): 0 rules fail; game minutes Knight 113, 208, 320, 566, 898
  (was 114, 206, 267, 586, 916), Spellwright 102, 169, 310, 518, 796 (was
  117, 167, 323, 480, 872); on 48 seeds each journey within 1% of before.
  `node scripts/calendar.cjs`, days to clear I to V (warps), before and
  after:

  | Player | Class | Before | After |
  | --- | --- | --- | --- |
  | marathon | knight | 0.0 / 0.2 / 0.4 / 1.0 / 1.5 (2) | same (2) |
  | marathon | spellwright | 0.0 / 0.2 / 0.4 / 1.0 / 1.4 (2) | 0.0 / 0.1 / 0.4 / 1.0 / 1.4 (3) |
  | engaged | knight | 0.2 / 0.5 / 1.0 / 1.5 / 2.3 (3) | 0.2 / 0.5 / 1.0 / 1.5 / 2.4 (4) |
  | engaged | spellwright | 0.2 / 0.5 / 1.0 / 1.5 / 2.3 (3) | 0.2 / 0.5 / 1.0 / 1.5 / 2.2 (4) |
  | casual | knight | 0.5 / 1.5 / 2.0 / 3.5 / 4.5 (4) | 0.5 / 1.5 / 2.5 / 3.8 / 5.3 (4) |
  | casual | spellwright | 0.5 / 1.5 / 2.5 / 3.5 / 4.8 (4) | same (4) |
  | evening | knight | 1.0 / 2.0 / 4.0 / 6.5 / 8.5 (3) | 1.0 / 2.5 / 3.5 / 6.5 / 9.5 (3) |
  | evening | spellwright | 1.0 / 2.0 / 4.0 / 5.5 / 8.0 (3) | same (3) |
  | sitdown | knight | 0.0 / 2.0 / 3.0 / 5.0 / 7.5 (3) | 0.0 / 2.0 / 3.0 / 5.0 / 7.0 (2) |
  | sitdown | spellwright | 0.0 / 2.0 / 3.0 / 5.0 / 7.0 (3) | 0.0 / 1.0 / 3.0 / 4.5 / 7.0 (3) |

  The Knight's Beacon no longer falls in one away for the casual Knight,
  as meant; his Needle on the calendar is longer too (`ISSUES.md`). The
  grind from the Needle to the final boss (`scripts/hunt.cjs --seeds 3`):
  Knight 24.3 / 23.3 / 25.4 h, Spellwright 22.9 / 21.8 / 22.6 h (was 19.8
  / 21.9 / 22.9 and 20.9 / 20.6 / 21.3).
- 2026-12-16: time away earns a half (`AWAY_SHARE`, `idle.md`), the owner's
  call. Days to clear I / II / III / IV / V, `node scripts/calendar.cjs`
  (2 seeds a class, rift fed), before and after, Knight then Spellwright:
  marathon 0.0 / 0.2 / 0.4 / 1.0 / 1.6 to 1.8 and 1.1 to 1.2 for V; engaged
  V at 2.1 to 3.3 and 1.5 to 2.5; casual 4.5 to 7.0 and 3.8 to 5.3; evening
  7.0 to 10.5 and 5.5 to 9.0; sitdown 6.0 to 9.0 and 5.5 to 7.5. So a
  player who is mostly away takes about half again as long over set one.
  At a third (`AWAY_SHARE` 0.33) it was nearly twice as long (casual 8.5
  and 7.0, evening 13 and 11.5). The "biggest return" column cannot judge
  this: it reads 0.83 for nearly every player at every share, since the
  first night clears most of the first tower's six floors.
- 2026-12-20: the pacing pins are replaced by the pacing function
  ([pacing-function.md](pacing-function.md)): this spec's L1, L3, L4, R1
  and R2 are now targets `npm run pacing` holds the bot against (set one
  on a curve of 1.75 hours times 1.65 a tower, the hunt about 25 hours,
  levels and the wait for something new growing as the curve does), with
  luck counted, for the mostly idle player only.
