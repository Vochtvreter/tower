# Material rework: does it work, and is it better?

The Upgrades design (the "Upgrades Menu" canvas) replaces found gear with
three fixed pieces per class whose lines are raised with materials and gold.
This page aligns the materials so that each one has a job, and checks
the design on the real engine against today's game. Nothing in `src/`
changes: `scripts/rework-sim.ts` plays the rework through the game's own
combat, bot and forecasts, and `scripts/rework-sim.cjs` runs it.

Figures measured on 2026-12-05 at commit `9ec6194` with
`node scripts/rework-sim.cjs` (Knight and Spellwright, 12 seeds each, push
mode, medians).

## Pacing first

Pacing is what a player feels, so it is the first test: how long each tower
takes, how often the climber's gear gets better, and the longest wait for it.
The targets are `RULES` in `src/game/progression.ts`, the same as
`npm run balance` checks: towers at 1.5–3, 2–4.5, 3–7, 4.5–10 and 6–14 hours,
each tower at least 1.1x the one before, no stretch over 15 minutes with
nothing new, no hour without a new floor. Offline catch-up is capped at 10
minutes (`MAX_AWAY` in `src/store.ts`), so a "session" here is 20 minutes of
real time.

| Game | Tower | Per hour at 1x | Per session at 1x | Per session at 4x | Typical wait (min, 1x) | Longest wait at 1x | Longest wait at 4x |
|---|---|---|---|---|---|---|---|
| Today | crooked | 16.5 | 5.5 | 22.0 | 2.4 | 14 | 3 |
| Today | fangs | 9.5 | 3.2 | 12.7 | 4.0 | 21 | 5 |
| Today | beacon | 6.4 | 2.1 | 8.5 | 7.0 | 28 | 7 |
| Today | ziggurat | 5.6 | 1.9 | 7.4 | 10.4 | 37 | 9 |
| Today | needle | 5.0 | 1.7 | 6.7 | 7.5 | 50 | 13 |
| Rework | crooked | 23.2 | 7.7 | 31.0 | 2.3 | 7 | 2 |
| Rework | fangs | 17.2 | 5.7 | 22.9 | 3.2 | 6 | 2 |
| Rework | beacon | 9.7 | 3.2 | 12.9 | 6.0 | 11 | 3 |
| Rework | ziggurat | 10.0 | 3.3 | 13.3 | 7.7 | 14 | 4 |
| Rework | needle | 4.7 | 1.6 | 6.3 | 7.6 | 45 | 11 |

A gear moment is a purchase or a new form in the rework; today, it is a kept
find or a change of what is worn (both noted at the gate). Levels come on top
in both.

**Today: 9 rule problems, 0% of gold spent.**

| Tower | Cleared | knight h | spellwright h | Growth | Parity | Spread | Wall | Quiet min | Dry min | Problems |
|---|---|---|---|---|---|---|---|---|---|---|
| crooked | 24/24 | 1.8 | 1.9 | – | 1.05 | 1.34 | 0.28 | 11 | 30 | ok |
| fangs | 24/24 | 2.6 | 2.9 | 1.51 | 1.13 | 1.39 | 0.24 | 12 | 39 | ok |
| beacon | 24/24 | 2.6 | 3.3 | 1.07 | 1.28 | 1.45 | 0.31 | 12 | 57 | hours, growth, parity (warn) |
| ziggurat | 24/24 | 4.4 | 4.8 | 1.54 | 1.10 | 1.38 | 0.35 | 14 | 101 | hours, dry |
| needle | 24/24 | 4.9 | 5.9 | 1.18 | 1.21 | 2.04 | 0.33 | 16 | 114 | hours, spread, quiet, dry |

**Rework: 8 rule problems, 57% of gold spent.**

| Tower | Cleared | knight h | spellwright h | Growth | Parity | Spread | Wall | Quiet min | Dry min | Problems |
|---|---|---|---|---|---|---|---|---|---|---|
| crooked | 24/24 | 2.4 | 2.0 | – | 1.20 | 1.13 | 0.22 | 5 | 28 | ok |
| fangs | 24/24 | 2.2 | 2.2 | 0.99 | 1.01 | 1.18 | 0.24 | 6 | 32 | growth |
| beacon | 24/24 | 2.4 | 2.6 | 1.13 | 1.11 | 1.55 | 0.33 | 7 | 48 | hours |
| ziggurat | 24/24 | 2.8 | 3.9 | 1.35 | 1.37 | 1.36 | 0.33 | 8 | 72 | hours, parity (warn), dry |
| needle | 24/24 | 4.7 | 4.8 | 1.42 | 1.02 | 1.61 | 0.41 | 10 | 110 | hours, wall, dry |

What the tables say:

- **Gear gets better more often, and the waits are shorter, in the first four
  towers.** A 20-minute session at 1x brings 3.2 to 7.7 gear moments (today
  1.9 to 5.5), and the longest wait is 6 to 14 minutes (today 14 to 37); at
  4x, 2 to 4 minutes (today 3 to 9).
- **Fewer dead stretches.** The longest stretch with nothing new is 5 to 10
  minutes (today 11 to 16; today's Needle fails the 15-minute rule).
- **Steadier climbs.** Seeds spread less (1.13 to 1.61; today up to 2.04,
  which fails in the Needle), since gear no longer waits on a lucky find.
- **The Needle runs dry.** It has 4.7 gear moments an hour and a 45-minute
  longest wait, no better than today. The Spellwright has bought every rank by
  minute 114 of a 290-minute Needle: she kills about ten times as many
  monsters as the Knight in the Ziggurat, and her surplus pays the last band
  at three to one before she gets there. The Knight keeps buying to the end
  and never quite finishes the last band.
- **Too fast overall.** The whole climb takes the Knight 14.5 hours and the
  Spellwright 15.5 (today 16.3 and 18.8). The Fangs take no longer than the
  Spire (growth 0.99), and the Beacon, the Ziggurat and the Needle are under
  their hour targets. Today's game misses the same three, so the targets
  and the towers' length need a look of their own, apart from this rework.
- **Still failing:** dry stretches in the Ziggurat and the Needle (72 and 110
  minutes without a new floor; today 101 and 114), the Needle's wall just
  over the line (0.41), and the Knight well ahead of the Spellwright in the
  Ziggurat (parity 1.37).

## The design as simulated

### Every material has a job

Each tower has one material per role, so what a monster drops tells the
player what it is good for:

| Role | Buys | Spire | Fangs | Beacon | Ziggurat | Needle |
|---|---|---|---|---|---|---|
| Offense | power, crit | Iron | Fang | Pearl | Scarab Gold | Black Glass |
| Defense | armor, health, regen | Hide | Granite Chip | Shell | Grave Linen | Star Iron |
| Flow | speed, skill lines | Gloom Gel (speed), Ghost Wick (skill) | Sinew | Storm Gel | Sunstone | Void Silk |
| Rare | a piece's signature step | Wraith Lantern | Heartstone | Drowned Locket | Sun Disc | Fallen Star |
| Boss | a reforge | Bell Glyph | Brood Silk | Beacon Lens | Crown Shard | Corona Ember |

The first tower splits flow in two because it has four monsters, which makes
it the place to learn the roles one at a time.

### Lines and bands

Each class has seven lines over three pieces:

| | Weapon | Offhand | Armor |
|---|---|---|---|
| Knight | Edge (power), Balance (speed), Point (crit) | Facing (armor), Sigil (spell power) | Padding (health), Mending (regen) |
| Spellwright | Ink (power), Binding (speed), Margins (crit) | Wards (room ward), Seals (spell power) | Lining (health), Weave (armor) |

A line has 50 ranks in five bands of ten. Band *k* is paid in tower *k*'s
material for the line's role, plus gold. A band's top is about 1.4 times a
common item of that tower's tier (today's bot wears about 1.5–1.7x by the
time it clears a tower). Ranks get 8% dearer each within a band, and a band
costs about 90% of what its material yields on the way up through its own
tower, split over the lines that share it. Speed, crit and the skill lines
follow one rising curve across the bands; health, armor, power and regen take
a per-band size (`Kb`), the main tuning knob for how long each tower takes.

Materials cross bands both ways: a later tower's material pays earlier bands
one for one (a returning player is never stuck on an early band), and an
earlier one pays later bands three for one (farming the old tower is a slow
but real way forward).

### Forms, rares and reforges

- **Forms** keep today's build choice. Each piece takes the effect and stat
  cost of one of today's three item kinds for its slot (the sword, axe or
  mace; shield, buckler or horn; and so on), chosen freely at the gate.
- **Rares** buy signature steps: a form's effect starts at half strength and
  grows a fifth per step, one step per tower per piece.
- **Boss drops** buy reforges: each adds a fifth to one piece's lines, one
  per tower per piece.

### Drops

Commons on 1 in 4 kills, rares on 1 in 60 with a guarantee by the 60th, an
elite gives 3 commons and five times the rare chance, a boss always drops its
own. Drops grow with the floor, 0.4x on the first to 1.6x at the top, so
higher floors pay better without changing the average.

## Is every material useful?

Worth is measured by taking back what one material bought in its band at that
tower's clear, then forecasting the next tower on the same dice (48 climbs;
forms held fixed, so only that material's ranks differ). The rooms lost are
what the material was worth there. Spent is the share of everything gathered
over the journey that was used.

| Material | Tower | knight worth | knight spent | spellwright worth | spellwright spent |
|---|---|---|---|---|---|
| iron | crooked | 1.34 | 99% | 1.82 | 99% |
| hide | crooked | 2.69 | 99% | 1.29 | 93% |
| gel | crooked | 1.54 | 99% | 1.56 | 99% |
| wick | crooked | 0.12 | 98% | 0.54 | 88% |
| lantern | crooked | 0.67 | 34% | 0.62 | 25% |
| glyph | crooked | 0.49 | 100% | 0.41 | 100% |
| fang | fangs | 0.47 | 100% | 1.83 | 99% |
| granite | fangs | 1.28 | 99% | 0.54 | 68% |
| sinew | fangs | 0.42 | 99% | 0.87 | 99% |
| heartstone | fangs | 1.00 | 51% | 0.54 | 36% |
| broodsilk | fangs | 0.50 | 100% | 0.89 | 100% |
| pearl | beacon | 0.17 | 99% | 0.22 | 99% |
| shell | beacon | 0.59 | 99% | 0.40 | 98% |
| stormgel | beacon | 0.43 | 98% | 0.01 | 99% |
| locket | beacon | 0.65 | 100% | 0.07 | 76% |
| lens | beacon | 0.32 | 100% | 0.17 | 100% |
| scarab | ziggurat | -0.16 | 98% | 1.28 | 99% |
| linen | ziggurat | 0.38 | 99% | 1.95 | 34% |
| sunstone | ziggurat | 2.44 | 98% | 0.86 | 98% |
| sundisc | ziggurat | -0.04 | 100% | 0.29 | 27% |
| crown | ziggurat | 0.11 | 100% | 0.71 | 100% |
| glass | needle | 0.86 | 96% | 1.12 | 11% |
| stariron | needle | 2.69 | 80% | 1.98 | 0% |
| voidsilk | needle | 0.76 | 97% | 0.60 | 15% |
| fallenstar | needle | 0.81 | 100% | -0.26 | 33% |
| ember | needle | 0.37 | 100% | 1.25 | 100% |

Reading it, with about half a room as the line for "meaningful":

- **Useful to both classes:** Iron, Hide, Gloom Gel, Sunstone, Star Iron,
  Black Glass, Void Silk, and the rares and boss drops of the first two
  towers. Every role buys something that counts.
- **Useful to one class**, which is the intent (a role suits the classes
  differently): Fang, Scarab Gold, Grave Linen and Corona Ember carry the
  Spellwright; Granite, Storm Gel and the Drowned Locket carry the Knight.
- **Weak for both: the Beacon.** Pearl (0.17 / 0.22) and the Beacon Lens
  (0.32 / 0.17) are the weakest materials, and Shell is middling. The
  Beacon's band is the smallest step of gear (its `Kb` is 1.0 against 1.4
  either side), set small so the Beacon would not go faster still.
- **Weak for the Knight:** Ghost Wick (0.12): Sigil's spell power is worth
  little when his skills are a small share of his damage. Scarab Gold, the
  Sun Disc and the Crown Shard are at zero for him: his Needle climb turns
  on armor and speed (Sunstone is worth 2.44 rooms to him).
- **Spent:** commons are spent almost to the last (93 to 100%) except the
  Spellwright's late ones (Grave Linen 34%, Needle materials 0 to 15%: see
  the Needle above). Rares are in surplus: only 25 to 51% of the first
  towers' rares get used, since three signature steps a tower take fewer
  than drop. Boss drops are all used.

## Against today's game

| | Today | Rework |
|---|---|---|
| Whole climb, Knight / Spellwright | 16.3 h / 18.8 h | 14.5 h / 15.5 h |
| Rule problems | 9 | 8 |
| Gold spent | 0% | 57% |
| Longest stretch with nothing new | 11–16 min | 5–10 min |
| Longest wait for better gear, 1x (towers I–IV) | 14–37 min | 6–14 min |
| Longest wait for better gear, 1x, the Needle | 50 min | 45 min |
| Spread between seeds, worst tower | 2.04 | 1.61 |
| Class parity, worst tower | 1.28 (Beacon) | 1.37 (Ziggurat) |

The rework works: every tower clears on every seed, each role's material buys
something that shows up in the next tower's forecast, and gold finally has a
use. It is better where pacing is felt, in the first four towers: more
frequent upgrades, shorter dead stretches and steadier climbs. It is not yet
better at the end, where the Spellwright runs out of things to buy, and it
goes faster than today, which already runs short of its hour targets.

## What is left to tune

In order of what matters most for pacing:

1. **An even supply between classes.** The Spellwright's kill count in the
   Ziggurat is about ten times the Knight's, and costs are sized from the
   lower of the two, so she ends with a surplus that buys the Needle before
   she gets there. Either size costs per class, or tie drops to what a
   monster is worth (its XP) instead of to the kill.
2. **Something to buy after the last band:** reforges past the fifth, or a
   sixth band for returning players, so the Needle keeps a reason to farm.
3. **Pacing:** slow the Fangs (smaller `Kb` for band 2, or `alpha` above 1)
   and stretch the later towers toward their targets, deciding first whether
   today's hour targets stand.
4. **The Beacon:** give Pearl and the Lens a bigger part of the band (more of
   it through offense and reforges) rather than a bigger band, which would
   make the Beacon faster still.
5. **Rares:** rarer drops (1 in 120) or more signature steps per tower, so
   the surplus is gone.
6. **The Knight's arcane line:** something other than spell power for Ghost
   Wick (cooldowns, or a share of speed), and a look at the Ziggurat parity
   once the supply is even.

## Caveats

- The bot plays both games. It buys the lowest line first and picks forms by
  its own rule of thumb (`buildWorth`), which is not how every player would.
- Push mode moves on at each first clear, as the balance bot does. A player
  who stays to finish a band moves faster in the next tower;
  `--mode complete` measures that (farming each band took minutes, not
  hours, in the runs so far).
- Worth is one forecast per seed and tower: read it for patterns, not single
  cells. The Needle's row is measured in the Needle itself, since nothing
  comes after it.
- Uniques, item names, the collection screen and the planner are not
  simulated. This tests the economy and the pacing, not the screens.

## Measuring again

```
node scripts/rework-sim.cjs                       # 12 seeds per class, about 15 minutes on four cores
node scripts/rework-sim.cjs --seeds 4 --knockout off
node scripts/rework-sim.cjs --mode complete
node scripts/rework-sim.cjs --set '{"alpha":0.8,"Kb":[1.4,1.4,1,0.7,0.9]}'
```

The design's numbers are `DEFAULT` in `scripts/rework-sim.ts`; `--set`
overrides any of them for one run. Material yields there (`YIELD`) are the
rework's own, measured with deeper floors dropping more; rerun and update
them if the drop table or the floors change.
