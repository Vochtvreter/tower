# Material rework: does it work, and is it better?

**Status: built.** The design below is the game now (`src/game/gear.ts`,
the tables in `src/game/data.ts`): found items are gone. This page is the
record of how it was designed and measured before that, on a sim beside the
item game; the sim (`scripts/rework-sim.ts`) no longer runs, since it rewrote
the item tables. Take new figures with `npm run balance`. In the port,
materials are each climber's own, chests give gold only, every combination
of forms is allowed, and the plain forms of armor cost nothing.

The Upgrades design (the "Upgrades Menu" canvas) replaces found gear with
three fixed pieces per class whose lines are raised with materials and gold.
This page gives every material a job and checks the design on the real
engine against today's game. Nothing in `src/` changes:
`scripts/rework-sim.ts` plays the rework through the game's own combat, bot
and forecasts, and `scripts/rework-sim.cjs` runs it. How meditation would
help the player choose what to spend time on is `docs/meditation-goals.md`.

Figures measured on 2026-12-05 with `node scripts/rework-sim.cjs --farm`
(Knight and Spellwright, 12 seeds each, push mode, medians). The design is
`DEFAULT` in `scripts/rework-sim.ts`.

## What we are after

The owner's aims, in order:

1. **Pacing that feels rewarding for both classes.** Upgrades often enough to
   look forward to, each one a visible step, no long droughts, and neither
   class left behind.
2. **Not a chore.** No stream of small purchases that always wants clicking:
   about as many upgrades as today, each bigger.
3. **Every material useful,** and meaningfully so, for some class or build.
4. **Where to spend time is a choice** (experience, gold, a material), which
   meditation helps with.

Tower hours are free to move: the hour targets in `RULES`
(`src/game/progression.ts`) are reported, not aimed at.

## Pacing

A gear moment is a purchase or a new form in the rework; today, it is a kept
find or a change of what is worn (both noted at the gate). Levels come on
top in both. A session is 20 minutes of real time (offline catch-up is
capped at 10 minutes, `MAX_AWAY`).

| Game | Tower | Per hour at 1x | Per session at 1x | Per session at 4x | Typical wait (min, 1x) | Longest wait at 1x | Longest wait at 4x |
|---|---|---|---|---|---|---|---|
| Today | crooked | 16.5 | 5.5 | 22.0 | 2.4 | 14 | 3 |
| Today | fangs | 9.5 | 3.2 | 12.7 | 4.0 | 21 | 5 |
| Today | beacon | 6.4 | 2.1 | 8.5 | 7.0 | 28 | 7 |
| Today | ziggurat | 5.6 | 1.9 | 7.4 | 10.4 | 37 | 9 |
| Today | needle | 5.0 | 1.7 | 6.7 | 7.5 | 50 | 13 |
| Rework | crooked | 14.8 | 4.9 | 19.7 | 2.9 | 15 | 4 |
| Rework | fangs | 11.0 | 3.7 | 14.7 | 4.4 | 14 | 3 |
| Rework | beacon | 6.5 | 2.2 | 8.7 | 7.7 | 20 | 5 |
| Rework | ziggurat | 5.8 | 1.9 | 7.7 | 10.9 | 26 | 6 |
| Rework | needle | 5.0 | 1.7 | 6.7 | 10.3 | 25 | 6 |

- **About as many upgrades as today, each bigger.** A 20-minute session at 1x
  brings 4.9 upgrades in the Spire down to 1.7 in the Needle (today 5.5 down
  to 1.7); at 4x, 19.7 down to 6.7.
- **No long droughts.** The longest wait for better gear is 14 to 26 minutes
  at 1x (today 14 to 50), and at most 6 minutes at 4x (today up to 13). The
  longest stretch with nothing new at all is 8 to 11 minutes (today up to 16).
- **Both classes keep pace:** within 15% of each other through the
  Ziggurat. The Needle is the exception: the Spellwright takes 5.6 hours
  against the Knight's 4.4 (her Needle band is a small step; see the
  materials).
- **About as long as today overall:** the whole climb takes the Knight
  16.4 hours and the Spellwright 17.6 (today 16.3 and 18.8).
- **Still long without a new floor** in the Ziggurat and the Needle (71 and
  111 minutes; today 101 and 114). That comes from the towers' own walls,
  not the gear.

**Today: 9 rule problems, 0% of gold spent**

| Tower | Cleared | knight h | spellwright h | Growth | Parity | Spread | Wall | Quiet min | Dry min | Problems |
|---|---|---|---|---|---|---|---|---|---|---|
| crooked | 24/24 | 1.8 | 1.9 | – | 1.05 | 1.34 | 0.28 | 11 | 30 | ok |
| fangs | 24/24 | 2.6 | 2.9 | 1.51 | 1.13 | 1.39 | 0.24 | 12 | 39 | ok |
| beacon | 24/24 | 2.6 | 3.3 | 1.07 | 1.28 | 1.45 | 0.31 | 12 | 57 | hours, growth, parity (warn) |
| ziggurat | 24/24 | 4.4 | 4.8 | 1.54 | 1.10 | 1.38 | 0.35 | 14 | 101 | hours, dry |
| needle | 24/24 | 4.9 | 5.9 | 1.18 | 1.21 | 2.04 | 0.33 | 16 | 114 | hours, spread, quiet, dry |

**Rework: 7 rule problems, 56% of gold spent**

| Tower | Cleared | knight h | spellwright h | Growth | Parity | Spread | Wall | Quiet min | Dry min | Problems |
|---|---|---|---|---|---|---|---|---|---|---|
| crooked | 24/24 | 2.4 | 2.1 | – | 1.15 | 1.20 | 0.21 | 11 | 28 | ok |
| fangs | 24/24 | 2.8 | 2.7 | 1.23 | 1.03 | 1.28 | 0.24 | 9 | 37 | ok |
| beacon | 24/24 | 3.1 | 3.0 | 1.09 | 1.04 | 1.44 | 0.29 | 8 | 52 | hours, growth |
| ziggurat | 24/24 | 3.8 | 4.3 | 1.35 | 1.12 | 1.63 | 0.30 | 9 | 71 | hours, dry |
| needle | 24/24 | 4.4 | 5.6 | 1.22 | 1.26 | 1.56 | 0.38 | 10 | 111 | hours, parity (warn), dry |

## Is every material useful?

Worth is measured by taking back what one material bought in its band at that
tower's clear, then forecasting the next tower on the same dice (48 climbs;
forms held fixed, so only that material's purchases differ). The rooms lost
are what the material was worth there. Spent is the share of everything
gathered over the journey that was used.

| Material | Tower | knight worth | knight spent | spellwright worth | spellwright spent |
|---|---|---|---|---|---|
| iron | crooked | 1.24 | 99% | 2.07 | 99% |
| hide | crooked | 2.76 | 100% | 1.43 | 100% |
| gel | crooked | 1.33 | 99% | 1.32 | 99% |
| wick | crooked | 0.34 | 96% | 0.56 | 98% |
| lantern | crooked | 0.18 | 86% | 0.28 | 57% |
| glyph | crooked | 0.28 | 100% | 0.25 | 100% |
| fang | fangs | 0.17 | 99% | 1.74 | 99% |
| granite | fangs | 1.09 | 99% | 0.67 | 99% |
| sinew | fangs | 0.27 | 99% | 0.44 | 99% |
| heartstone | fangs | 0.09 | 98% | 0.51 | 88% |
| broodsilk | fangs | 0.28 | 100% | 0.91 | 100% |
| pearl | beacon | 0.74 | 98% | 0.16 | 99% |
| shell | beacon | 1.75 | 99% | 0.55 | 100% |
| stormgel | beacon | 0.90 | 98% | 0.02 | 98% |
| locket | beacon | 0.41 | 100% | 0.13 | 100% |
| lens | beacon | 0.58 | 100% | 0.18 | 100% |
| scarab | ziggurat | 0.43 | 97% | 1.68 | 100% |
| linen | ziggurat | 0.98 | 98% | 1.52 | 99% |
| sunstone | ziggurat | 0.84 | 98% | 0.29 | 99% |
| sundisc | ziggurat | 0.00 | 100% | 0.33 | 89% |
| crown | ziggurat | 0.70 | 100% | 0.40 | 100% |
| glass | needle | 0.71 | 93% | -0.09 | 94% |
| stariron | needle | 1.92 | 81% | -0.02 | 91% |
| voidsilk | needle | 1.28 | 83% | -0.46 | 97% |
| fallenstar | needle | 0.00 | 100% | 0.20 | 99% |
| ember | needle | 0.81 | 100% | 0.44 | 100% |

Reading it, with about half a room as the line for "meaningful":

- **Every common counts for at least one class,** most of them clearly:
  Iron, Hide, Gloom Gel, Granite Chip, Shell and Grave Linen for both;
  Pearl, Storm Gel, Sunstone and the Needle's three for the Knight; Ghost
  Wick, Fang and Scarab Gold for the Spellwright. Sinew is the weakest
  common (0.27 / 0.44).
- **The Spellwright's Needle materials are worth nothing yet.** Her Needle
  band ends only 1.2x above her Ziggurat band, too small a step to show. The
  next tweak: a bigger Needle band for her, which would also bring her Needle
  time down to the Knight's.
- **Rares are the weak group:** the Wraith Lantern, the Sun Disc and the
  Fallen Star are worth under half a room for both. Two signature steps a
  tower move a form's effect by about a seventh, which forecasts barely see.
  The boss drops do better (the Crown Shard and the Corona Ember count for
  both classes).
- **Spent:** commons 81 to 100% for both classes, so no class ends up with a
  pile it cannot use. Rares 57 to 100%.

## Where to spend time

After each first clear, the climber spends half an hour in every open tower,
buying nothing, and counts XP, gold and each material a minute (`--farm`).

| Class | After clearing | Most XP a minute | Most gold a minute | Newest open tower's XP, against the best |
|---|---|---|---|---|
| Knight | Spire | Spire | Spire | 89% |
| Knight | Fangs | Fangs | Fangs | 85% |
| Knight | Beacon | Beacon | Fangs | 42% |
| Knight | Ziggurat | Beacon | Beacon | 78% |
| Knight | Needle | Beacon | Beacon | 92% |
| Spellwright | Spire | Fangs | Spire | 100% |
| Spellwright | Fangs | Beacon | Fangs | 100% |
| Spellwright | Beacon | Ziggurat | Ziggurat | 100% |
| Spellwright | Ziggurat | Ziggurat | Ziggurat | 46% |
| Spellwright | Needle | Ziggurat | Ziggurat | 48% |

- **There is a real choice.** Early on, the newest tower is best for
  everything. Later a middle tower is: the Beacon for the Knight, the
  Ziggurat for the Spellwright (after her Ziggurat clear, the Needle gives
  half the XP a minute). Pushing the newest tower is a choice to go deeper,
  not the fastest way to level.
- **Each material comes in quantity only from its own tower,** so gathering
  for an upgrade sends the climber somewhere other than the best tower for
  XP: levels against gear, the trade-off a goal is about.
- **XP and gold nearly always agree** on the tower. Choosing between them
  is no choice yet (an open question in `docs/meditation-goals.md`).

## The design

### Every material has a job

Each tower has one material per role, so what a monster drops says what it
is good for:

| Role | Buys | Spire | Fangs | Beacon | Ziggurat | Needle |
|---|---|---|---|---|---|---|
| Offense | power, crit | Iron | Fang | Pearl | Scarab Gold | Black Glass |
| Defense | armor, health, regen | Hide | Granite Chip | Shell | Grave Linen | Star Iron |
| Flow | speed, skill lines | Gloom Gel (speed), Ghost Wick (skill) | Sinew | Storm Gel | Sunstone | Void Silk |
| Rare | a piece's signature step | Wraith Lantern | Heartstone | Drowned Locket | Sun Disc | Fallen Star |
| Boss | a piece's next tier (was a reforge) | Bell Glyph | Brood Silk | Beacon Lens | Crown Shard | Corona Ember |

The first tower splits flow in two because it has four monsters, which makes
it the place to learn the roles one at a time.

### Lines, bands and ranks

Each class has seven lines over three pieces:

| | Weapon | Offhand | Armor |
|---|---|---|---|
| Knight | Edge (power), Balance (speed), Point (crit) | Facing (armor), Sigil (skill cooldowns) | Padding (health), Mending (regen) |
| Spellwright | Ink (power), Binding (speed), Margins (crit) | Wards (every ward bigger), Seals (spell power) | Lining (health), Weave (armor) |

- **Five bands of five ranks.** Band *k* opens when tower *k* does and is paid
  in tower *k*'s material for the line's role, plus gold. Five bigger ranks
  rather than ten small ones keep the count of upgrades near today's.
  (Since the pacing retune the long towers have longer bands, 6, 8 and 10
  ranks in the last three: at five, a 10 or 15 hour tower had a rank every
  half hour and then none. A rank there still comes far less often than in
  the Spire. `BAND_RANKS`.)
- **Sized per class.** Each class has its own band sizes and prices. A band
  costs about 90% of what that class gathers of its material on the way up
  through its tower (the classes kill at very different rates: the
  Spellwright about eight times the Knight in the Ziggurat), and each class's
  band sizes are set so the two keep pace. Every band ends at least 15%
  above the one before, so no rank lowers a stat.
- **Past the last band,** fifteen more ranks per line, each 4% more, paid in
  the Needle's materials at rising prices: something to gather for after
  the climb is done.
- **Materials cross bands:** a later tower's material pays earlier bands one
  for one, and an earlier one pays later (open) bands at `UP_PAY` to one
  (three at first; ten since the pacing retune, see `docs/specs/pacing.md`).

### Forms, rares and reforges

- **Forms** keep today's build choice. Each piece takes the effect and stat
  cost of one of today's three item kinds for its slot (sword, axe or mace;
  shield, buckler or horn; and so on), chosen freely at the gate.
- **Rares** buy signature steps, two per tower per piece. A form starts at
  30% of its item's effect and reaches the item's full effect with the last
  step. (Letting it grow past the item's effect made the mace, damage from
  armor, carry the Knight through the Ziggurat in half the time.)
- **Boss drops** buy reforges: each multiplies one piece's lines by 1.15,
  one per tower per piece. (In the game since: reforges became tiers. Two of
  a tower's boss drops raise a piece a tier, its look, which opens the next
  band of its lines' ranks; a piece's lines stop at its tier's band until
  then. Each tier multiplies the piece's lines by 1.1.)

### Drops

Commons on 1 in 4 kills, rares on 1 in 90 with a guarantee by the 90th, an
elite gives 3 commons and five times the rare chance, a boss always drops its
own. Drops grow with the floor, 0.4x on the first to 1.6x at the top.

## What the four fixes did

The first full run (before these fixes) left four things to do. In order:

1. **Even supply between classes.** Pricing each class from its own yields
   alone made it worse: a class that gets stuck farms more, which raised its
   prices. Kill counts by floor showed why. In the Ziggurat the Knight walked
   through in 4 climbs and 180 kills, while the Spellwright died on floors 2–6
   over 289 climbs and 4,982 kills. The fix is three parts: bands open with
   their tower (no buying a tower ahead), band sizes per class (both classes
   keep pace), and prices per class, calibrated where they do. The
   Spellwright no longer ends the Ziggurat with the Needle's band bought.
2. **Something to buy after the last band:** fifteen ranks past it.
   The Needle's longest wait for better gear went from 45 minutes to 25.
3. **Pacing.** Gear size turned out to move tower time little. Making every
   band 40% smaller changed most towers by about 10%; levels carry the climb.
   Shrinking gear to stretch towers toward the hour targets made the
   materials worth nothing, so the targets were dropped (the owner's call)
   for even classes and meaningful steps.
4. **Smaller fixes.** Ghost Wick buys the Knight's skill cooldowns (spell
   power was worth little to him). Rares are rarer (1 in 90) and buy two
   steps a tower, so fewer go unused. Reforges multiply, so a late one counts
   as much as an early one. Pearl and the Beacon Lens: see the materials
   table.

## Caveats

- The bot plays both games. It buys the lowest line first and picks forms by
  its own rule of thumb (`buildWorth`). It always takes the mace for the
  Knight late, which is why the Knight's offense materials late are worth
  little to it: with damage from armor, power hardly matters. A player with
  another weapon would value them.
- Push mode moves on at each first clear, as the balance bot does.
- Worth is one forecast per seed and tower: read it for patterns, not single
  cells. The Needle's row is measured in the Needle itself.
- Uniques, item names, the collection screen and the planner are not
  simulated. This tests the economy and the pacing, not the screens.

## Measuring again

```
node scripts/rework-sim.cjs --farm                # 12 seeds per class, about 20 minutes on four cores
node scripts/rework-sim.cjs --seeds 4 --knockout off
node scripts/rework-sim.cjs --set '{"ranks":10,"growth":1.08}'
node scripts/rework-sim.cjs --seeds 6 --knockout off --baseline off --calibrate
```

`--set` overrides any field of `DEFAULT` for one run. `--calibrate` prints each
class's yields for `YIELD`; rerun it after changing the drop table, the
floors or the band sizes, and paste the result in.
