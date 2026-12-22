# Time away: full earnings for a while, then fading, then none

**Status: Done** (idle upgrades still to come, Q1) (the owner's direction, 2026-12-08)

## Why

A tab left open keeps climbing in the background, with no limit. What the
climber earns while nobody is there waits unspent, and lands at once when
the player comes back: a night and a day away cleared the Spellwright's
Ziggurat and Needle in about 2 hours of play instead of 11
(the figures are under "Measured" below). An hour
away was already worth less than an hour played, since nothing is bought
while away. The trouble was the size of the lump, not its rate.

The owner's answer: idle earnings at full rate for a while, then
diminishing, with a hard cap. Idle play stays worth it, and coming back
often to spend is worth more. Later, upgrades will make the window longer.

## Words

- **Away**: the real time since the player was last seen (an input, or the
  tab being shown or hidden).
- **Earnings**: experience, gold (kills, chests, the climb's reward) and
  material drops (commons, rares, boss drops). Not progress: floors reached
  and towers cleared count as always.
- **The window**: how long earnings stay full (`AWAY_FULL_HOURS`) and when
  they reach nothing (`AWAY_CAP_HOURS`).

## Requirements

- **A1 (Must)** Earnings are full through the grace (`AWAY_GRACE_MINUTES`,
  10), then `AWAY_SHARE` (a half) of play's while away for less than
  `AWAY_FULL_HOURS` (2), fall evenly from there to nothing at
  `AWAY_CAP_HOURS` (4), and are nothing past it. *Until 2026-12-16 they
  were full up to the full window; the owner had the share added: a night
  away brought seven levels at once, and sleeping beat a warp.* One rule, `earnRate(g)` in `src/game/away.ts`,
  and every earning reads it: `gainXp`, a kill's gold, the chest, the
  climb's reward, `dropMaterials`.
- **A2 (Must)** Past the cap the climber keeps climbing (owner): climbs,
  kills and new floors go on, and bring nothing.
- **A3 (Must)** The simulation does not read the clock. How long the player
  has been away is `g.away` (seconds), set by the game loop and never saved;
  unset means present. Forecasts, meditation, the balance bot and the
  pacing test never set it, so they play exactly as before (tested).
- **A4 (Must)** A return is the tab being shown again, or any input (a
  pointer, a key, the wheel, a touch). Any of them sets the clock back to
  nothing. Hiding the tab counts as being seen: the player was there.
  A visible tab with no input also counts as away, so a window left open on
  a second screen or a sleeping display is away too.
- **A5 (Must)** Away less than `AWAY_GRACE_MINUTES` (10) is not idle: no
  notice (owner: otherwise every tab switch would pop one up). Earnings are
  full then anyway. *Revised 2026-12-11 (playtest round 1: a player who had
  watched for 13 minutes was welcomed back):* the notice also needs a real
  absence: the tab hidden, the window out of focus, the game closed or
  frozen, or away past the full window (earnings faded). A visible, focused
  tab with no input still counts as away for earnings (A4).
- **A6 (Must)** Coming back after longer shows a notice that does not block
  play: how long the player was away, the experience, gold and materials
  earned meanwhile, and, if away longer than the full window, that earnings
  faded after `AWAY_FULL_HOURS` and stopped at `AWAY_CAP_HOURS`. It has a
  close button and stays until closed (it went by itself after 10 seconds
  while it covered the climber; in the panel's flow it covers nothing, and
  players lost it before they could read it: playtest round 2, ux T8).
  *Since playtest round 3* it also puts itself away once the player has
  moved on: on travelling, and when a climb begun after it opened ends at
  least a minute after it opened, unless the pointer is on it (seven of
  eight players found it lingering for hours, through boss fights and
  travel). "+N more" opens the rest of the materials in place, boss drops
  and rares listed first. While it is up after time away played climbs, the
  gate (room and map) says what those climbs did ("While away · 84 climbs ·
  reached floor 11") in place of the climb the game closed on. A first clear
  shown at its gate holds the countdown only while the player was seen in
  the last 20 seconds; a tab left alone still farms on.
- **A7 (Must)** The window is the climber's (`awayWindow(c)`), so upgrades
  that lengthen it can be added later without touching the earnings.
  *Since 2026-12-09* it is the save's (`awayWindow(save)`) and grows
  `AWAY_TOWER_HOURS` (1) for each tower cleared, full and cap alike
  ([pacing.md](pacing.md), S3).
- **A10 (Must, 2026-12-09)** Time the game did not play through earns as
  time away (the owner: closed-tab time should earn, capped or with
  diminishing returns; [pacing.md](pacing.md), S4). That is the page
  closed, and any gap of more than ten minutes between the loop's turns (a
  frozen tab, a sleeping computer). The climber is paid for the stretch by
  A1's rule (`earningSeconds`), at the rate a few climbs played on a copy
  of the save earn (`payAbsence`): experience, gold and drops. A climber
  that never set out is paid nothing (there was an auto-climb switch until
  2026-12-13; climbs loop by themselves now), and the rift's
  places rest through it. *Revised 2026-12-11 (playtest, round 1: all eight
  players; the owner's rule that closing the game is never worse than
  leaving it open):* it reaches floors and clears as an open tab would. Of
  the sample climbs (eight, and up to 32 when the stretch holds more and
  not all eight cleared), the first as many as the stretch holds are
  looked at, and the deepest sets the best floor and, if it cleared, clears
  the tower (`noteReached` in `run.ts`, the one writer of both, which live
  climbs use too), after the window is counted. An open tab plays every
  climb of the stretch and keeps the best. *Revised 2026-12-11 (playtest
  round 4: eight climbs at a 10% clear left a closed tab uncleared 43% of
  the time where an open tab's 41 climbs cleared 99%, and often paid no
  boss drop):* the climbs past those played clear at the sample's rate
  (half a kill over the stretch at least, once a sample climb reached the
  boss), so the tower clears as often as with the tab open, and the boss
  drops one a kill, kill by kill at that rate over the climbs the stretch
  pays for. Rares are
  paid from the kills the stretch is worth, each at its chance with the
  pity counter running on (`rareDraws`), not in lumps of what the few
  samples met. The notice (A6) says "New best: floor N" or "Cleared …". A stamp beside the save
  holds when the game last saved and last saw the player, so time alone
  before the game closed counts toward the window. The notice (A6) shows
  what it brought.
- **A11 (Must, 2026-12-22)** Working out what an absence brought never
  holds the page (the owner, on the code audit's finding that the game froze
  for seconds after a night away). The page opens and answers at once; the
  climbs A10 plays are counted in the background, and what they brought is
  paid in one go when they are in, exactly as if paid on the spot. Until
  then the game stands as it is: the player can look at everything, and what
  would change the game (a buy, a level, travelling) is refused with a word
  rather than kept for later, since what the climber holds is about to move
  and nothing begun now may be given the hours that have passed. The seconds
  the count takes are climbed after it. A count that takes a while says so
  where the notice will stand (A6). The page closed, or another tab taking
  over, in the middle loses nothing: the whole time stays owed and is paid
  at the next opening. A second gap in the middle is one absence with the
  first. Where the browser has no workers, or they fail, the page plays the
  climbs a few milliseconds a frame.
- **A8 (Should)** The numbers are dials (family `away`), so the tuning
  suite and the dials page show them.
- **A9 (Should)** Being away never changes how a climb plays apart from what
  it brings: luck is drawn as before when earnings are full.

## Design

- `src/game/data/away.ts`: the three dials.
- `src/game/away.ts` (after `character.ts` in the simulation's chain):
  `awayWindow(c)`, `earnRate(g)`, `earn(g, n)` for experience and gold
  (rounded), `keep(g, n)` for a material count (each piece kept with the
  rate's chance, drawn from `rand(g)` only when the rate is under 1, so a
  present climb's luck is untouched).
- `src/store/away.ts`: when the player was last seen, `g.away` each frame
  (from `Date.now()`, so a sleeping computer counts), what the climber held
  when the absence began, and the notice on return (`ui.away`).
- `AwayNotice` (`src/ui/AwayNotice.tsx`), in the panel's flow.
- The count (A11): `payingAbsence` (`src/game/absence.ts`) is the pay as a
  generator that asks for climbs a round at a time (`climbsOf`; `payAbsence`
  runs it and plays them on the spot, for the bot, the calendar and tests).
  `countAbsence` (`src/counting.ts`) runs it on a copy of the game, has the
  climbs played by a pool of forecast workers (`src/climbPool.ts`,
  meditation's too) one climb a job, and keeps the answers; `land` pays the
  game itself from them. `store/away.ts` starts a count, gives it a turn a
  frame, lands it and lets it go; `ui.counting` is what the page knows of
  it; `presence.owed` is the stamp every save keeps until it lands; `act`
  asks `waitsForCount`, and `look` is `act` for what only the page shows.

## Checks

- `src/game/away.test.ts`: the rate at the window's edges; earnings at full
  rate are the same as with `g.away` unset, step for step; at the cap a
  climb brings nothing and still climbs.
- `src/counting.test.ts`: a count pays what the spot pays to the last
  figure, for a night, a moment, a plan with potions and a climb underway,
  with workers that work, fail, fall silent or are not there; let go, it
  has changed nothing.
- `src/store/away.test.ts`: a page opened after a night, one closed in the
  middle of the count, another tab taking over, a frozen page, a computer
  that sleeps twice, and who is greeted when.
- The idle experiment below, rerun.

## Measured

Before (2026-12-08; the balance bot plays to 20 minutes into a tower, the
climber auto-climbs for H hours buying nothing, then the bot buys and plays
on; climbing minutes left after coming back, two seeds):

| Left in | Stayed | 4 h away | 8 h | 16 h |
| --- | --- | --- | --- | --- |
| Spellwright, Ziggurat | 594 / 670 | 472 / 433 | 323 / 270 | 96 / 133 |
| Knight, Ziggurat | 967 / 913 | 742 / 752 | 589 / 415 | 378 / 351 |
| Knight, Fangs | 1401 / 1404 | 1257 / 1318 | 1278 / 1149 | 1031 / 1181 |

Experience carried it: with the experience put back as it was on leaving,
16 hours away left about as much as staying. Without the gold the Needle
took 3 times as long; materials moved little.

After (the same runs, with `g.away` counting the hours; the rate's own
luck makes 4 h and 16 h differ a little, as earnings are the same):

| Left in | Stayed | 4 h away | 16 h away |
| --- | --- | --- | --- |
| Spellwright, Ziggurat | 594 / 670 | 546 / 627 | 547 / 496 |
| Knight, Ziggurat | 967 / 913 | 861 / 723 | 690 / 844 |

A night and a day away now buy 1 to 3 levels in the Ziggurat, against 6 to
10 before: the return is a step, not the end of the game.

## Open questions

- **Q1.** Idle upgrades that lengthen the window: where they live (a page in
  the Upgrades window, perks, the Pentagram) and what they cost. Later.
- **Q2.** A warp running while away spends itself at 4x as usual and the
  window is counted in real time. *Recommendation:* leave it; a warp is
  for play.
- **Q3.** Time with the game closed. *Answered by the owner, 2026-12-09:* it
  should earn, capped or with diminishing returns. Built as A10.

## Progress log

- 2026-12-08: written from the owner's direction and answers (return = tab
  shown or input, 10-minute grace, a notice for 10 seconds, keep climbing
  past the cap, full 2 h, nothing past 4 h).
- 2026-12-08: built: the rule and its dials (`away.ts`, `data/away.ts`),
  every earning through it, the presence watch and notice
  (`store/away.ts`, `AwayNotice.tsx`), tests (`away.test.ts`), README and
  CLAUDE.md. Measured above; checked in the built game with a skewed clock
  (notice after 3 h away, gone after 10 s, none after 5 minutes). Left:
  idle upgrades that lengthen the window (Q1).
- 2026-12-09: A10 built (time the game did not play through is paid as time
  away) and the window grows an hour for each tower cleared (A7). On the
  calendar (`scripts/calendar.cjs`, 3 seeds a class), the player with one
  45-minute sitting a day and the game closed otherwise clears the five
  towers in 5 days, where it took about 30; the same as one who leaves the
  tab open for three hours after an evening sitting.
- 2026-12-11: A10 revised (playtest round 1): time with the game closed
  reaches floors and clears, through `noteReached`; eight sample climbs, not
  four; rares by expected kills with the pity counter (`rareDraws`); the
  notice names a new best floor or a clear, and a clear made while away
  is shown at the gate until the player has seen it (`Character.newClear`;
  it held the gate at first, which cost an open tab left alone its boss
  farm, so it no longer does). The notice shows only after a real absence
  (A5, revised below). Calendar figures in [pacing.md](pacing.md).
- 2026-12-11 (playtest round 2, R2-B4): time the game did not play
  through pays a hunt's trophies too. `payAbsence` paid the sample's
  experience, gold and drops but never read its trophies, so six hours
  closed while hunting the Fangs paid none where its sample climbs took
  93: the whole perk grind needed the tab open, against "closing the game
  is never better or worse". Now they are paid by the same share as the
  rest (`AbsencePay.trophies`), and the notice lists the trophies brought
  home, from a closed game or an open one (`Holding.trophies`).
- 2026-12-11: A10 revised again (playtest round 4: Nora's 41 climbs at a
  10% clear brought no clear and no boss drop; closing the game was worse
  than leaving it open): a long stretch plays up to 32 sample climbs, the
  climbs past them clear at the sample's rate, and the boss's drop comes
  kill by kill at that rate (`clearRate`, `binomial` in `absence.ts`). At a
  one-in-seven clear, two hours closed now clear 10 times in 10 (7 before).
  An eight-hour absence at a Needle-door save takes about 0.9 s to pay,
  where eight climbs took 0.25 s; a stretch whose first eight climbs all
  clear plays no more.
- 2026-12-16: the share (`AWAY_SHARE`, 0.5; the owner's pick of four options
  on the idle audit: coming back to a pile of upgrades "defeats the purpose
  of earning your climb" and takes power from the warp). After the grace a
  climber alone earns half of play's, and the window fades that as before
  (`rateAfter`, `earningSeconds`; the game closed is paid by the same
  rule). The notice says the share on every return and the Handbook states
  it. Nine hours away, from the audit's bot saves, with what came in spent
  on levels (full / half / a third): Knight mid tower II 9 to 17 / 14 / 13,
  Knight mid tower IV 21 to 27 / 24 / 23, Spellwright mid tower IV 22 to 29 /
  26 / 25, Knight mid tower V 26 to 29 / 28 / 27, Knight at tower VIII's
  door 43 to 46 / 45 / 44. What it costs on the calendar is in
  `pacing.md`'s log. A visible tab with no input for ten minutes earns the
  share too (A4): telling a watcher from a sleeper would let a tab left
  open overnight earn in full. Not rerun: `npm run pacing` and `npm run
  balance` (the bot is never away, so game-time pacing does not read it).
- 2026-12-22: A11 built (time away is counted in the background). Before
  the change the game's own code paid 198 absences (57 bot saves, every
  class at 19 stages: a night, 15 minutes, 90 seconds, plans, potions, a
  hunt, a climb underway); after it, counted on a copy and landed, all 198
  give the same pay, save and run to the last figure, with a climb history
  on the save too. A night took one thread 0.2 s early on, 1 s in the
  middle and up to 7.8 s at the very end, and up to 52 s with a farming plan
  there; a plan's climbs are now played once, not twice, which halved that.
  In the built game nine hours after it was left, an iPhone 13's size, the
  page's thread slowed four times (its workers are not): the longest stretch
  without a frame once the game shows went from 9.3 s to 0.3 s for a
  Spellwright at the Blood Needle (its earnings show 3.3 s after the game)
  and from 3.9 s to 0.4 s for a Knight in the middle of tower III (2.1 s
  after). The slowest count found, a plan of four steps in the last tower,
  takes about 14 s in the background on four cores. Landing it takes 1 to
  16 ms. Not tried: a real phone, Safari.
