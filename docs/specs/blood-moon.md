# The Blood Moon: set two

**Status: Building** (first step, the five towers, started 2026-12-12; the
owner picks how much a first pull request builds, see the progress log).

The owner's design page, "The Blood Moon" (2026-12-04,
https://claude.ai/artifact/5KveumNGs2F7EMFgCFQJ7L), is the reference for
everything here. It was written as a prestige that reset the climbers; the
owner has since ruled that **nothing is reset** (2026-12-10,
[endgame.md](endgame.md)) and that **set two is the Blood Moon towers, with
the Pentagram unlocked**. This spec is that page with the reset taken out.
Where the two differ, the owner's later calls win; where taking the reset
out leaves a question, it is under "Open questions" with a recommendation.

## Why

The Unsealed's fall ends set one. Since playtest round 4 it ends the game
("Leo held 120M experience and 53M gold with nothing to buy"). The Blood
Moon is what comes next: five more towers, each the tower below it rebuilt
by the red moon, climbed by the same climber with everything it has.

## Words used here

- **Pale towers**: the first five (I to V), as they were.
- **Blood towers**: the five of set two (VI to X): the Blood Spire, the
  Blood Fangs, the Blood Beacon, the Blood Ziggurat and the Blood Needle.
- **Moon-touched**: every monster met in a blood tower.
- **Twin**: a blood tower's material that stands where a pale tower's
  material stood (the Blood Spire's twin of Iron, and so on).

## Requirements

### The towers

- **B1 (Must)** Five blood towers follow the Needle in the order of climb,
  numbered VI to X. Each keeps its pale tower's floors, rooms, ladders,
  monsters, boss and rule ("the towers keep their layout, rooms and rules"),
  with the moon's own name and blurb.
- **B2 (Must)** The Blood Spire opens for the climber whose final boss has
  fallen (`bloodMoon`), and each later one when the one before is cleared
  (`towerOpen`, `requires`). Nothing about the pale towers changes: their
  pacing test and `npm run balance` figures stay as they are.
- **B3 (Must)** Difficulty is counted in depth, as across set one: the
  Blood Spire starts a little under the Needle's top and each blood tower
  starts about where the one before ended (`baseDepth`). Each has its own
  `TOWER_TUNE`.
- **B4 (Should)** Set two takes about one and a half times set one in game
  hours ([pacing.md](pacing.md), L5): about 3, 4.5, 7.5, 15 and 22.5 game
  hours, each tower longer than the one before. Measured with the bot,
  like set one.
- **B5 (Must)** Nothing is reset and nothing is taken back: levels, gear,
  gold, skills, perks, trophies and the pale towers' clears are all kept,
  and the pale towers stay open.

### Moon-touched monsters

- **B6 (Must)** Every monster in a blood tower is moon-touched: the Hunt's
  perks count against it as against the tainted ([endgame.md](endgame.md):
  "every moon-touched monster counts as tainted"). It drops no trophy:
  trophies stay what a hunt in a pale tower brings.
- **B7 (Should)** A moon-touched monster keeps its own art and rig; its
  glowing parts (eyes, lanterns, witch-light) burn red, as the design
  page's bestiary shows. Baked once per sprite in `bitmaps.ts`, like frost
  and venom.
- **B8 (Must, built)** A moon move for every monster, and a third attack
  for every boss: `MOON_MOVES` in `data/moon.ts`, keyed by `EnemyType` (a
  monster without one does not compile), each with its words and its
  numbers (dials `moon.<type>.<name>`). Only the moon-touched use them
  (`moveOf`). Every third blow: Hex Flame (a mark: the next blow lands 50%
  harder, a ward eats it), Web, Coil, Petrify, Bind, the Red Beam, Red Rite
  (a heal in place of the blow); charged on every third: Anchor Throw and
  Stare (held back, then struck big past any shield or parry; a stun
  breaks it). At marks of health: Split, Toll for the Pack, Brood (a
  summon each: no pay, no drops) and Moonfall. As it falls: Reknit and
  Burst. All the time: Drink, Shell Wall, Swarm, Mirror (once between its
  own blows), Call. Crown of Chains: the Blood Ziggurat's king comes with
  two attendants who act faster while he lives. A move shows as its name
  over the monster, a line in the feed and a sound (`moon`); a charge holds
  the monster's wind-up; what a move leaves on the climber is on its plate
  (Marked, Webbed, Coiled, Scorched). Moves of their own in the rigs (the
  design page's `attackM`) come later.
- **B9 (Must, built)** Packs: from the third floor (`PACK_FROM`) a hall's
  monster may come as a pair (30%), and from the seventh (`PACK_TRIO_FROM`)
  as a pair (35%) or a trio (15%); an elite comes with an attendant. Members
  split the health a lone monster has (0.6 each in a pair, 0.45 in a trio,
  the attendant 0.45) and keep their full power and their own timers; each
  pays and drops 1.1 times its share (`PACK_PAY`, `Enemy.part`), so many
  kills are no flood of materials. Corridors, the first two floors and the
  boss meet monsters alone. The climber fights the one in front; Cleave
  sweeps the pack behind for 60% (`cleaveReach`), Ember Glyph's ring burns it
  for 50%, Meteor Verse splashes onto it for 50% and Storm Canto chains to
  the nearest for 60%; Wildfire's flames pass to the next one up. Shield
  Bash, Glacial Tomb, Rend and the rest hit the one in front. Every number
  is a dial (`data/moon.ts`, the `*Reach` skill numbers).

### Gear

- **B10 (Must)** Every blood tower has its band of gear ranks, paid in its
  own materials (`TOWER_MATS`): the twins of its pale tower's commons, rare
  and boss drop. In a blood tower a monster drops the twin of what it drops
  in a pale one.
- **B11 (Must)** The bands come after the ranks past the Needle's band
  (the Ascended ranks the grind for the Unsealed buys): a rank a climber
  owns keeps its number and its size. A piece's tier VI is bought with the
  Blood Spire's boss drop, and so on to tier X. Under the moon a line still
  in the Ascended stretch steps straight into band VI (`rankAfter`): the
  stretch's prices keep rising (it was the endless sink of set one), and
  finishing it took hundreds of the Needle's materials a rank.
- **B12 (Must)** Every blood band follows set one's rules: a tier opens the
  next band and does not hand it over (`RULES.aheadShare`), every resource
  runs short somewhere, and every number is a dial.

- **B19 (Must)** Levels go on under the moon: the cap is `MOON_LEVEL_CAP`
  (60) once the final boss has fallen (`levelCap`), `LEVEL_CAP` (35)
  before. At 35 the bot's climbers stood still in level through set two.

### How it looks and sounds

- **B13 (Should)** A blood tower's rooms and its tower map are its pale
  tower's, darker and red ("on top of darker red materials"). New pieces
  for each blood tower (the design page's table: cracks and veins, thorns,
  the flooded floor, the drifting stones, the broken glass) come later.
- **B14 (Should)** The Towers screen shows the blood towers once the moon
  has turned, and the pale ones a tap away.
- **B15 (Should)** Each blood tower has its own tune: its pale tower's, a
  step lower and in minor (the design page's "Music").

### The act's last fight and its ending

- **B21 (Must, built)** The Blood Needle's boss is the act's last fight
  (owner, round 2: "rebalanced in an interesting way, not just more
  health"). The Eclipse under the moon fights in three phases at marks of
  its health, each a change of pattern answered by a part of a build, all
  of it `MOON_MOVES.eclipse` (dials `moon.eclipse.*`):
  - *Moonfall* (from the start): every third turn it calls the red moon
    down, a charge held for `charge` seconds (its wind-up and the charge's
    red ring show it); then the moon falls for `fall` of the climber's
    health, past armor, shield, parry and Iron Will. A ward softens it and
    a stun breaks the call (Shield Bash, Glacial Tomb, Dirge).
  - *Shards of the Needle* (at `below`, two thirds): it withdraws behind
    `shards` Glass Shards of its own (`share` of a Glass Shard's health
    each, in its armor, and they throw nothing back: `veil`), which step in
    front. Behind them it mends `mend` of its health a second, does not
    strike, and its clock stops (`withdrawn`); the shards step up past it
    and it comes back when the last falls. What reaches past the one in
    front (Cleave, Ember Glyph, Meteor Verse, Storm Canto, the Pyrestone's
    burst) keeps it from mending back what it lost.
  - *Totality* (at `last`, a third): the moon drops at once for `drop`
    (only a ward softens it), and the calls come every `lastEvery` turns.
  It has `hp` times the pale Eclipse's health and its own clock (`enrage`
  seconds, the towers' 40). The room names each phase over it and in the
  feed, draws the call, the fall and the shards breaking out
  (`moonMoveFx`, by `moonBy.move`), and the moon's fall has its own sound
  (`moonfall`); the shards' breaking is the glass's `shatter`.
- **B22 (Must, built)** The act's ending (owner, round 2). Since
  2026-12-13 it plays when the Blood Moon's final boss falls
  (`blood-final.md`), not at the Blood Needle's first clear: read "cleared
  the Blood Needle" below as "beaten the Unsealed Reborn". When a climber
  has cleared the Blood Needle and the player is there to see it (any
  input in the last `PRESENT_SECONDS`, or in the last `WATCHING_SECONDS`
  with the tab shown and in front since, `watching` in `store/away.ts`, so
  a player who watched the fight without touching anything sees it as the
  victory banner ends; the tab live, no window or notice over the game, a
  live clear's victory banner played out), a short scene
  plays once for that climber (`c.firsts` holds `ending`; `endingDue`,
  `playEnding` in `store/actions.ts`): on the Needle's broken tip the red
  drains from the moon like a phase until a thin red rim is left, the sky
  goes back to night and the ring of red shards goes dark and falls
  (`paintMoonwane` in `render/faceoff.ts`, one small canvas, a frame only
  when it changes). Then a few words and what the climber's run came to:
  towers cleared, the Unsealed, level, demons answered and hours climbed
  (`c.climbed`, game seconds climbing live and away, counted from this
  version, so a climber from before shows none). The game waits under it,
  as under the moon's rising. The Towers screen's blood set has a card,
  "The Blood Moon wanes", that plays it again.

  *First clears away (QA balance O2).* Holding the Blood Needle's first
  clear for a live climb was considered and left: it would make closing
  the game worse than leaving it open for one climb, which the away rule
  (CLAUDE.md, "Time away") forbids. The clear is credited away as before,
  and the ending plays when the player is next there, so the act's end is
  always seen once.

### Later steps, each its own pull request

- **B16** The Pentagram, its stones and dust, as the design page has them
  (built; the demons' pacts are B20). The win gives the board: ten places
  (five points, each for its own large stone, and five crossings for any
  small one), twenty lines, and no stones (the owner's call, 2026-12-13;
  the design page's ten tier I stones were given until then). A stone has
  four shards in five colours (one in 25 prismatic, matching any). A line lights where the two
  shards on it match; the shards turn by themselves to light the most. A
  stone burns at 40%, and 15% more for every lit line it meets. Large
  stones: Hourstone (fury builds 6% a tier slower, at most 60%), Pyrestone
  (a fallen enemy bursts for 4% a tier of its health onto the others in
  its room, its pack and those still to come; it never kills), Bloodstone (8% a tier of every blow
  taken bleeds out over 4 s, forgiven when the room is cleared; at most
  60%), Soulstone (every elite or boss slain this climb makes blows 0.5% a
  tier harder and blows taken as much softer), Gravestone (an enemy under
  2% a tier of its health falls, a boss under half that, never the final
  boss). Small stones: 2% a tier of health, armor, power or speed, or 1
  crit a tier. Stones drop in the blood towers: 1 in 250 kills, four times that
  from elites, one boss in four (`STONE_BOSS`); 40% are large. A stone's tier is rolled round
  the tower's own (I in VI to V in X; the owner's call, 2026-12-13): each
  tier above it a quarter as likely as the one before (`STONE_TIER_UP`),
  each tier below it half as likely (`STONE_TIER_DOWN`), so every tower
  can drop every tier and a player chooses between a quick tower with
  long odds of a high stone and a slow one with good odds
  (`stoneTierOdds`, `rollStoneTier`; `scripts/stones.cjs` measures the
  farm). The pouch holds 60; past that a find is ground. Dust:
  grinding gives 2, 4, 8, 16, 32 by tier (the junk box, Grind all, and
  undo while the dust is unspent); a recut (one shard's colour anew) costs
  twice a stone's grind, a graft (a pouch stone takes a place and keeps the
  shards of the stone there, which is used up) three times, a transmute
  (another kind of its size) three times. Every number is a dial (family
  `moon`). Time away finds stones from the kills it pays (`stonesAway`).
- **B20** The demons' pacts and soul power, as the design page has them
  (built). Owner, 2026-12-10: the five pact demons are pieces of the
  Unsealed. Five demons, one for each tier of stone (Vesh, Merrow, Ossuar,
  Sahn-Ka, Corvane): a demon answers the first time all twenty lines are
  lit and every place holds a stone of its tier or higher, and offers its
  three pacts with their figures rolled in the design page's ranges. One
  pact is bound at a time and works only while all twenty lines are lit.
  Soul power comes from every kill in a blood tower (1 to 5 by tower, a
  boss twice that; Tithe adds to it), live and in time away; a reroll
  costs 50 a tier of the demon, a bind is free (`PACT_BIND` 0, as the design page has it; it was 25 a tier, the first free)
  (the design page said only "the first pact is free"). Requiem's speed,
  Tidebound's power and the Soulstone's growth last the climb (or the
  seconds) and are kept on the run; the rest are in `pactPowers`. Dirge,
  Undertow, Judgement and Stillness strike on the pact's own clock in a
  fight. Numbers in `data/pacts.ts` (family `moon`).
- **B17 (Building)** The Demon Hunter: his own spec, `demon-hunter.md`.
- **B18** Moonlight in the rooms: the shaft, its pool on the floor and the
  red rim on every figure standing in it (built). The shaft falls from high
  on the left onto the fight's floor in every blood room, since the rooms'
  windows stand in different places; it and its pool are one static
  element (`.moonlight`, gradients only), and the climber wears a soft red
  rim there (`moonlit` on its look in `render/hero.ts`) as the
  moon-touched monsters wear theirs.

## Where it goes in the code

- `SET_TWO` in `data/towers.ts`: the blood towers are made from the pale
  ones (`bloodTower`), with their own ids, numerals, names, depth and
  `moon: { pale }`. `TowerTheme` is the pale tower's, so its scenery
  painters, room sets, roof and shape are reused; `.moonlit` is what
  changes them. `SET_ONE_ORDER` is what the balance report, the Hunt and
  the final boss play; "the Needle" is `SUMMIT.requires`.
- `data/gear.ts`: every per-tower table has five more entries; `TWINS`
  names each material's twin (`MAT_NAME`, `MAT_YIELD` follow).
  `dropsOf(towerId, type)` in `gear.ts` turns a drop into its twin in a
  blood tower.
- `gear.ts`: the ladder is bands I to V, the Ascended stretch, bands VI to
  X and a last stretch (`bandStart`, `bandTop`, `bandEnd`, `pastBand`,
  worked out once per tuning in `ladderOf`); `rankAfter` skips the rest
  of a stretch once the next band is open. `rankCost` keeps its answers
  per tuning (the rift and meditation ask for the same ranks many times).
- `run.ts`: a monster spawned in a blood tower is `moon`; `perkVs` counts
  it; it is not tainted, so it leaves no trophy, and there are no hunts in
  a blood tower (`huntProblem`).
- Packs: `spawnRoom` in `run.ts` makes them (`pack`, `member`, `lead`): a
  lead waits in the queue with the rest on `Enemy.with`, and `stepUp` stands
  them behind it in `Run.pack` as it steps up. `stepPack` in `combat.ts`
  ticks and swings them; `sweep` is what reaches them; `enemyDies` takes a
  member out of the pack or steps the next up at once. Only a blood tower
  draws luck for a pack, so set one plays exactly as before. The room draws
  the pack behind the one in front a box apart (`PACK_GAP`, `foesOf`,
  `lineupOf` in `climbView.ts`), each keyed by its `uid`, so a member keeps
  its figure as it steps up.
- UI: `.moonlit` on the room, the map and the Towers screen's shapes in a
  blood tower; `installTower` paints a blood tower's pictures stained
  (`moonStain`) the first time the climber stands in it, `installMoonShapes`
  what the Towers screen shows of them; `moon` tone and
  `MOON_EDGE` in `render/`; the set switch on the Towers screen
  (`ui.towersSet`); `moon-<theme>` tunes (`moonTune`).
- The Pentagram: numbers in `data/pentagram.ts`, every rule in
  `pentagram.ts` (`newPenta`, `givePenta` at the win and for saves past
  it, `settle`, `burnAt`, `stonePowers`, `dropStone`, `stonesAway`, the
  dust actions, `repairPenta`, `botPenta`). It is the climber's own
  (`c.penta`, with its own luck). The small stones are in `heroStats`
  (the board's `rev` is one of its inputs); the large ones act in
  `combat.ts` (`heroDeals`, `enemyHits`, `enemyDies`, `tickBleed`) and
  `roomCleared`. The page is `src/ui/UpgradesPentagram.tsx`, its board
  painted by `src/render/pentagram.ts`; the store's
  `penta*` actions note each change (`notePenta`).

## Checks

- The pacing test and the balance report for the pale towers are unchanged.
- A test that a blood tower opens only after the final boss, that its
  monsters are moon-touched and counted by the perks, that it drops twins,
  and that a save with Ascended ranks keeps every rank's size.
- The content tests cover the blood towers (scenery, sets, tunes).
- `scripts/blood.cjs` plays the blood towers with the bot from a climber
  who has beaten the Unsealed and reports each tower's game hours (B4).

## Pacing

`node scripts/blood.cjs --seeds 3`, from each class's game at the win (the
bot having cleared set one and beaten the Unsealed), with every system of
set two in: packs (B9), moon moves (B8), the Pentagram (B16), the pacts
(B20) and the Demon Hunter (B17). Game hours per tower, targets 3 / 4.5 /
7.5 / 15 / 22.5 (52.5 in all), after the exact settle of the shards (QA
round 1, systems 2.1) and the Ziggurat's and Needle's health raised for it
(`hp` 7.8 and 12):

| Class | VI | VII | VIII | IX | X | All |
| --- | --- | --- | --- | --- | --- | --- |
| Knight, seeds 1-3 | 5.5 / 6.9 / 6.8 | 6.0 / 6.5 / 5.0 | 8.6 / 8.7 / 9.1 | 22.0 / 15.5 / 18.3 | 13.9 / 15.1 / 17.5 | 56.0 / 52.7 / 56.7 |
| Spellwright, seeds 1-3 | 3.2 / 4.6 / 3.1 | 6.3 / 4.9 / 5.5 | 6.5 / 8.1 / 7.2 | 8.1 / 9.8 / 9.4 | 42.2 / 24.0 / 26.4 | 66.3 / 51.4 / 51.6 |
| Demon Hunter, seeds 1-3 | 2.7 / 3.0 / 2.6 | 4.6 / 4.4 / 4.5 | 6.5 / 6.3 / 5.3 | 5.2 / 6.3 / 6.1 | 34.0 / 14.0 / 18.7 | 53.0 / 34.0 / 37.2 |
| Average | 4.3 | 5.3 | 7.4 | 11.2 | 22.9 | 51.0 |

With the greedy settle (the pacing pass of 2026-12-12) the average was 4.1
/ 5.6 / 7.5 / 10.4 / 22.7 = 50.3; the exact settle alone, before the
health was raised, made it 4.3 / 5.3 / 7.4 / 9.1 / 20.0 = 46.1 (the Knight
48 to 50 hours where he had taken 48 to 75: the boards light about three
lines more, so the stones burn brighter and demons answer sooner).

Before the pass, set two was 24 to 38 hours and shrank tower by tower (the
Blood Spire 6 to 14 hours, the Needle 1 to 9): the level cap comes in the
Ziggurat, and by then the board's stones and the pacts carry a climber. The
pass took health off the first three (`hp` 2.6, 2.8, 5.5) and put it on the
last two (7 and 11), with softer blows in the Ziggurat (0.9; at 6.5 times
health and the old blows it walled the Knight) and the Needle (1.2). Every
seed of every class clears all five. The class gap and the Needle's luck
are in `ISSUES.md`; tune further with the owner's QA.

After playtest round 1 (balance T2, T7; same saves at the win): the Blood
Spire has the pale Spire's `open` (3), so a climber away straight after the
win climbs past F2 (the Knight's first forecast 3 rooms, now 6.3), and the
Blood Needle has `open` 2 with softer blows and more health (`power` 1.2 to
1.05, `hp` 11 to 12.5), which takes the Hunter's and the Spellwright's first
climb there from about 4 rooms to 6 and, played from the same doors, keeps
its hours. The Spire's way in shortened the towers after it (the Beacon
7.5 to 6.2 hours, the Needle 22.7 to 18): the Beacon has `hp` 6 (was 5.5)
for it; more health in the Needle was steep (13.5 left one Knight's Needle
at 52 hours, 15 one uncleared in 60) and made the Spellwright's halls longer,
so it waits for the next pass:

| Class | VI | VII | VIII | IX | X | All |
| --- | --- | --- | --- | --- | --- | --- |
| Knight, seeds 1-3 | 5.3 / 5.4 / 6.2 | 6.2 / 6.4 / 6.2 | 9.7 / 8.8 / 8.1 | 15.3 / 18.9 / 19.0 | 16.9 / 17.4 / 19.1 | 53.3 / 56.8 / 58.6 |
| Spellwright, seeds 1-3 | 3.4 / 3.5 / 2.8 | 5.2 / 5.4 / 5.4 | 8.7 / 7.5 / 7.4 | 7.7 / 8.6 / 10.5 | 37.1 / 21.6 / 21.5 | 62.1 / 46.6 / 47.7 |
| Demon Hunter, seeds 1-3 | 3.4 / 3.1 / 2.7 | 4.1 / 4.2 / 5.1 | 7.2 / 6.6 / 5.0 | 4.2 / 5.5 / 5.6 | 13.0 / 13.4 / 12.3 | 31.9 / 32.8 / 30.6 |
| Average | 4.0 | 5.4 | 7.7 | 10.6 | 19.1 | 46.7 |

After playtest Blood Moon round 2 (balance T1, T3, T4; the same nine saves
at the win, `/tmp/sys-scratch/win.json`): Last Vigil forgives the
Bloodstone's debt (nearly every Blood Spire climb had ended "bleeding" right
after the vigil), the bot leaves gear lines whose stat stands at its cap
(crit 75%, cooldowns 60%: `lineCap`) and binds the pact that forecasts
deepest of those offered (`pickPact` in bot.ts; a fixed order bound Noon at
the Needle's door, worth nothing in its halls). The Spire fell to 1.9 hours
and the Fangs to 3.9; their health went back (`hp` 2.6 to 3.3 and 2.8 to
3.3). The Needle's dials were left alone (its boss is being redesigned):

| Class | VI | VII | VIII | IX | X | All |
| --- | --- | --- | --- | --- | --- | --- |
| Knight, seeds 1-3 | 3.9 / 3.9 / 4.0 | 4.9 / 4.6 / 4.1 | 7.5 / 7.8 / 7.3 | 17.6 / 17.3 / 18.0 | 11.0 / 13.7 / 10.9 | 44.9 / 47.3 / 44.3 |
| Spellwright, seeds 1-3 | 2.5 / 2.7 / 2.5 | 5.2 / 4.9 / 6.4 | 7.9 / 8.6 / 7.3 | 9.7 / 10.4 / 17.9 | 16.3 / 16.1 / 12.6 | 41.6 / 42.7 / 46.7 |
| Demon Hunter, seeds 1-3 | 2.2 / 1.8 / 1.6 | 3.9 / 4.8 / 4.6 | 4.5 / 4.2 / 3.9 | 4.2 / 5.7 / 6.1 | 12.4 / 11.5 / 10.4 | 27.1 / 28.0 / 26.6 |
| Average | 2.8 | 4.8 | 6.6 | 11.9 | 12.8 | 38.8 |

Before them (`blood-r1.txt`, the same saves) it was 3.5 / 5.6 / 7.7 / 11.6
/ 17.6 = 46.0. The Needle (17.6 to 12.8) and the Beacon (7.7 to 6.6) are
shorter with the stronger bot, the Knight's Needle is shorter than his
Ziggurat again, and the Hunter's Beacon shorter than his Fangs: see
`ISSUES.md`.

After the Eclipse's three phases (B21), measured on the merged build from
the same nine saves at the win (`/tmp/pt/win-<class>.json`), set two was
2.8 / 4.8 / 6.6 / 11.9 / 13.3 = 39.4 hours (the Knight 45 to 47, the
Spellwright 43 to 48, the Hunter 26 to 29), the Needle shorter than the
Knight's Ziggurat. The round 2 retune: the Beacon `hp` 6 to 6.8; the
Ziggurat `hp` 7.8 to 8.5 and `power` 0.9 to 1.1, with the king's
attendants softer (`moon.king.haste` 0.15 to 0.1, `share` 0.25 to 0.18:
the Knight spent 6 to 16 hours at its top, now 3.5 to 7.5); the Needle's
halls `hp` 12.5 to 17 and `power` 1.05 to 0.95, with `moon.eclipse.hp`
1.75 to 1.287 so the Eclipse keeps its health (the boss hits a tenth
softer). `blood.cjs` now also prints "Top h", when the top floor was first
reached, so a tower's hours split into its halls and its boss:

| Class | VI | VII | VIII | IX | X | All |
| --- | --- | --- | --- | --- | --- | --- |
| Knight, seeds 1-3 | 3.9 / 3.9 / 4.0 | 4.9 / 4.6 / 4.1 | 7.4 / 9.8 / 11.8 | 18.5 / 14.4 / 18.3 | 15.9 / 25.3 / 14.8 | 50.6 / 58.0 / 52.9 |
| Spellwright, seeds 1-3 | 2.5 / 2.7 / 2.5 | 5.2 / 4.9 / 6.4 | 7.6 / 8.6 / 9.4 | 17.3 / 17.9 / 8.4 | 19.8 / 16.8 / 29.4 | 52.3 / 50.9 / 56.1 |
| Demon Hunter, seeds 1-3 | 2.2 / 1.8 / 1.6 | 3.9 / 4.8 / 4.6 | 6.4 / 5.9 / 4.2 | 5.5 / 6.5 / 6.6 | 15.1 / 11.0 / 18.5 | 33.0 / 30.1 / 35.5 |
| Average | 2.8 | 4.8 | 7.9 | 12.6 | 18.5 | 46.6 |

Every seed clears all five within 60 hours (the slowest, the Knight's
second, in 58). The hours at the Needle's boss are 3.1 on average (0 to
8.4), as before. It stays under its 52.5: the Knight's and the
Spellwright's slowest seeds are the ceiling, and the Hunter, at 30 to 36,
pulls the average down (`ISSUES.md`). Tried and left: the Needle's `hp` 18.5
(the Spellwright's weakest door 41 hours in its halls, 68 in all) and 17.5
with the Spire's 3.6 (two Knights at 59.5); the Ziggurat's `power` 1.15
with the old king (one Knight 28.7 hours there). Luck still moves one
class's Needle by 10 hours between seeds, and the Knight's Needle is
shorter than his Ziggurat on two seeds of three, the Spellwright's on one.

Set two on the calendar (`node scripts/calendar.cjs --from
/tmp/sys-scratch/win.json --players engaged,casual,evening,sitdown --rift
off`; the nine saves at the win, medians, days counted from the first
session after the win; `PLAYERS` in `scripts/calendar.ts`). Every kind of
player clears a blood tower about a day apart, and one who plays a sitting a
day clears each in the away after it (Leo's "a tower in one or two long
aways", owner's call O1):

| Player | Rift | Class | Days to clear VI / VII / VIII / IX / X | Hours at the game | Game hours | Warps |
| --- | --- | --- | --- | --- | --- | --- |
| engaged | none | knight | 0.5 / 1.0 / 1.4 / 2.2 / 3.0 | 6.1 | 70 | 0 |
| engaged | none | spellwright | 0.4 / 1.0 / 1.4 / 2.0 / 2.6 | 5.5 | 60 | 0 |
| engaged | none | hunter | 0.4 / 0.6 / 1.0 / 1.4 / 2.0 | 4.0 | 46 | 0 |
| casual | none | knight | 1.0 / 2.0 / 3.0 / 4.0 / 5.5 | 2.7 | 127 | 0 |
| casual | none | spellwright | 1.0 / 2.0 / 3.0 / 4.0 / 5.0 | 2.6 | 116 | 0 |
| casual | none | hunter | 1.0 / 1.5 / 2.5 / 3.0 / 4.0 | 2.0 | 92 | 0 |
| evening | none | knight | 2.0 / 3.0 / 5.0 / 7.0 / 9.0 | 4.5 | 30 | 0 |
| evening | none | spellwright | 1.0 / 2.0 / 4.0 / 6.0 / 8.0 | 4.1 | 27 | 0 |
| evening | none | hunter | 1.0 / 2.0 / 3.0 / 4.0 / 5.0 | 2.8 | 17 | 0 |
| sitdown | none | knight | 2.0 / 3.0 / 4.0 / 6.0 / 8.0 | 6.2 | 6 | 0 |
| sitdown | none | spellwright | 1.0 / 2.0 / 3.0 / 5.0 / 6.0 | 4.9 | 5 | 0 |
| sitdown | none | hunter | 1.0 / 2.0 / 3.0 / 4.0 / 5.0 | 4.0 | 4 | 0 |

The act's last fight (B21), the Needle alone from each class's door to it
(the nine doors played from the saves at the win; X's game hours, and the
hours spent once the boss was first reached):

| Class, seeds 1-3 | Before: X / at the boss | B21: X / at the boss | Boss fights to the first win |
| --- | --- | --- | --- |
| Knight | 13.8 / 2.7, 24.0 / 2.3, 8.8 / 0 | 13.4 / 2.3, 28.0 / 6.3, 8.8 / 0 | 4, 9, 1 |
| Spellwright | 22.2 / 5.2, 30.8 / 5.6, 22.6 / 6.0 | 21.2 / 4.2, 31.9 / 6.7, 23.7 / 7.1 | 5, 10, 12 |
| Demon Hunter | 12.0 / 1.3, 13.1 / 0, 10.7 / 0.1 | 13.4 / 2.7, 13.2 / 0.1, 10.7 / 0.1 | 5, 1, 1 |
| Average | 17.6 / 2.6 | 18.3 / 3.3 | |

A fight now lasts two to three and a half minutes, where it was about one.
More health was steep: at `hp` 1.75 with `mend` 1.5%, or at `hp` 2 with any
mend or clock tried, the Knight's second seed (the slowest door, 21.7
hours to reach the boss) never beat it in 60 hours, and every other seed
did; at `hp` 2 the Needle averaged 22.8 hours. So the Needle stays under
its 20 to 23 hours (its halls are 15 of them, the boss is tuned, not the
halls), and the class gap at the boss is wide (the Hunter's bolts take it
in one to five tries, the Spellwright needs about ten): `ISSUES.md`.

## Open questions for the owner

- **Q1. Moonsworn.** The design page gave +50% experience and gold for
  good, to carry a climber reset to level 1. Nothing resets now.
  *Recommendation:* drop it.
- **Q3. Gear in set two.** The page's stones were sized to carry a climber
  back from level 1 (a board "worth about a tier of gear"). Without a reset,
  gear goes on growing through bands VI to X (B10). *Recommendation:* that,
  with the stones as a smaller, separate layer when the Pentagram comes.
- **Q4. Hunts in the blood towers.** The tainted came up through towers
  whose boss had fallen. *Recommendation:* no hunts in blood towers for
  now: their monsters already count as tainted, and the Hunt's tree is
  bought.
- **Q5. Back to the pale towers.** The page's prestige made the moon a
  one-way door. *Recommendation:* the pale towers stay open (B5), their
  pay already falls behind (`BEHIND_PAY`). Built that way.

## Progress log

- 2026-12-12: written from the design page and the owner's later calls
  (endgame.md, pacing.md L5, the "Remaining work before Blood Moon" doc).
  The owner had the playtest branch merged into main first (PR 14), so
  set two goes live a step at a time.
- 2026-12-12: step one built (B1 to B7, B10 to B15, B19): the five towers,
  their bands, twins, moon-touched monsters, red scenery and monsters, the
  Towers screen's switch and the tunes. Paced with `scripts/blood.cjs`
  (see "Pacing" below). Next: the Pentagram (B16), then packs (B9), moon
  moves (B8), the Demon Hunter (B17) and moonlight (B18).
- 2026-12-12: packs built (B9): pairs from floor 3, trios from floor 7, an
  elite's attendant; the area skills reach the pack; the room draws it.
  Calls made where the design page was silent: a member's drops scale with
  its share like its pay (full drops flooded the bands: the Knight bought
  every band through); corridors stay single; echoes in the Needle do not
  reach the pack; no floating numbers over the members behind (their bars
  show it). The Blood Spire and Fangs hit softer for it. Next: moon moves
  (B8).
- 2026-12-12: the Pentagram (B16) built: board, stones, drops (live and
  away), dust, the stones' powers (the Pyrestone burns the pack too, the
  Soulstone counts in every blow, area ones included), its Upgrades page,
  the bot's use, tests (`pentagram.test.ts`). Blood towers' health up a
  fifth for it: with packs and stones, seed 1, the Knight takes 12.1 / 8.3 /
  4.9 / 7.7 / 4.2 = 37.2 hours and the Spellwright 15.3 / 6.8 / 2.7 / 4.9 /
  8.9 = 38.6. Next: the pacts (B20), moonlight (B18), then pacing on
  more seeds once everything is in (the shape still falls, `ISSUES.md`).
- 2026-12-12: the pacts and soul power built (B20): demons answer the
  board, pacts are bound and rerolled on the Pentagram page's Pacts tab,
  the bot recuts dark lines and binds the pact it likes best. With them,
  seed 1: the Knight 11.2 / 5.7 / 5.1 / 6.7 / 1.7 = 30.5 hours, the
  Spellwright 8.2 / 6.0 / 5.5 / 6.4 / 9.5 = 35.6. Set two is now short
  and its shape falls; the pacing pass on more seeds comes once moon moves
  are in (`ISSUES.md`). Next: moonlight (B18).
- 2026-12-12: moon moves built (B8), every number as the design page had it
  except where the bot met a wall: Mirror threw a shard at every crit (the
  Blood Needle's fourth floor stopped both classes), so once between its
  blows at a third; Brood laid two spiderlings twice in stacking venom (the
  Knight's Blood Fangs, 20 hours), so one; Red Rite heals 12% and Crown of
  Chains' attendants have a quarter of the health and act 15% faster (the
  Knight's Blood Ziggurat, 33 hours). Calls made where the page was silent:
  the crab's Shell Wall also holds a quarter of each hit (alone it did
  nothing); summons pay and drop nothing; Moonfall is softened by a ward
  only. The Blood Spire and Fangs have less health for the moves.
- 2026-12-12: the pacts live (PR 19). Moonlight built (B18). With it every
  step of the design page's set two is in; what is left is the pacing pass
  on more seeds (`ISSUES.md`) once moon moves land.
- 2026-12-12: the Demon Hunter (B17) built, in its own spec
  (`demon-hunter.md`). Owner, 2026-12-12: a fully working set two, so Q2's
  "later" is now; he joins once any climber has beaten the Unsealed.
- 2026-12-12: moonlight live (PR 22). Each moon move has its effect on the
  room's canvas (`src/render/moonFx.ts`), with a charge's red ring, Petrify's
  gray and the marks on the climber; the rig poses and a sound per move
  are still open (`ISSUES.md`).
- 2026-12-12: moon move effects live (PR 23). Pacing pass with all three
  classes on three seeds: set two 50 hours on average, each tower longer
  than the one before (see "Pacing").
- 2026-12-12: QA round 1 (systems). The shards now turn to light all they
  can (an exact search, `settle`; the greedy one stalled about three lines
  short), so set two fell to 46 hours; the Ziggurat and the Needle took a
  tenth more health back (51 hours, see "Pacing"). The Pentagram page aims
  before it sets and says what Set and Graft do to the lines, packs and
  moon moves are named at the gate, on the Towers screen and in the room,
  and the Demon Hunter is announced.
- 2026-12-12: QA round 2 (systems). The forecast follows the board and the
  bound pact (`buildKey` counts `stonePowers` and `pactPowers`). A full pouch
  grinds junk, then a spare stone for a step up, before the stone found
  (`findStone`). Graft aims at its own kind (`bestPlaceFor`) and a graft over
  another kind asks; the pouch grafts every sure step up at once (`stepUps`,
  `graftStepUps`); each recut shard shows the line it faces and a risky one
  asks (`shardLines`, `recutOdds`). The pacts' footer names only the next
  demon, rolls show their ranges (`pactRange`) and the Pacts tab's dot is
  news only (`Penta.seen`). Meditation weighs pacts and grafts (kind
  'penta').
- 2026-12-12: playtest Blood Moon round 2 (balance stream). Last Vigil
  forgives the Bloodstone's debt; capped gear lines say so and the bot skips
  them; the bot weighs pacts by forecast; the Blood Spire's and Fangs'
  health back to 3.3 (set two 38.8 hours, see "Pacing").
  `scripts/calendar.cjs --from <saves at the win>` plays set two on the
  calendar (days per tower for each kind of player, below).
- 2026-12-12: QA round 2 (owner's calls). The Blood Needle's boss is the
  act's last fight in three phases (B21: Moonfall's call, the Shards of the
  Needle, Totality), and the act has an ending scene after the Blood
  Needle's first clear, played again from the Towers screen (B22). A first
  clear made away stays credited away (the away rule); the ending plays
  when the player is back. Paced on the nine doors (see "Pacing").
- 2026-12-12: round 2 retune of set two's dials (Beacon, Ziggurat and its
  king's attendants, the Needle's halls with the Eclipse's health kept):
  39.4 to 46.6 hours on the nine saves at the win, every seed under 60;
  `blood.cjs` reports when the top floor was reached (see "Pacing").
- 2026-12-12: playtest Blood Moon round 3 (room and looks stream). The
  ending plays as a live clear's victory banner ends for a player watching
  without input (B22, `WATCHING_SECONDS`), not at their next click on the
  clear's card, and the climber breathes in its resting frame. The climber
  wears its moon tiers piece by piece everywhere, the ending included
  (`wornOf`, `src/ui/moonCast.ts`). The Blood Fangs and Blood Beacon have
  moonlit colours of their own on the Towers screen; a pack of four stands
  inside the room (`packGap`).
- 2026-12-13: audit against the owner's design page (thread "Audit Blood
  Moon against the design"). Fixed: every moon-touched monster has its
  moon name (`MOON_NAMES`, `monsterName`); binding a pact is free; Dirge
  and Stillness hold every enemy in the room, the pack included; the Blood
  Moon card lists what the moon brings; monsters keep their own colours
  with only their glows burned red, grow a crest of spines and wear the
  red rim on the light-facing side; the demons have the design's titles
  and colours again ("a piece of the Unsealed" is in the name's tip).
  Bands VI to X cost twice the gold (the owner's call): sized from the
  bot they ran short only for a player at the game all day, and a
  check-in player held up to 2.7 times a band's gold with every band
  owned (`calendar.cjs --towers`, which now prints gold held over the
  band's gold). Not built yet, approved by the owner: each blood tower's
  own room pieces and moving parts, the Towers screen's blood art, moon
  move poses and sounds, the cutscene's fall and replay.
  Measured with the doubled bands, seed 1 from the win: the bot's set two
  is 79.7 game hours for the Knight (45.4 before), 77.2 for the
  Spellwright (49.0) and 49.9 for the Hunter (27.9); a player at the game
  all day clears it in 3.6, 4.0 and 3.0 days (2.3, 2.4, 2.0) holding under
  0.02 of a band's gold; one who checks in twice a day in 6.0, 5.5 and 4.5
  days (5.5, 4.5, 4.0) holding at most 0.55. The hour figures under
  "Pacing" are from before this. One seed a class.
- 2026-12-13: the Blood Spire's rooms rebuilt after the design page, not
  tinted (`MOON_SETS`, `scenery/towers/bloodspire.ts`,
  `render/moonRoom.ts`): the Crooked Spire's own stone, floor and torches,
  with a shattered window on the bleeding moon, glowing cracks and veins,
  holes where bricks fell, the banner in shreds, bones, candles and a rune
  circle; moonlight from the room's own window; on the canvas dust in the
  shaft, drips, swinging cages and the rune's lights. Three halls (and
  their mirrors), the boss's hall and the corridor. Frame cost in a hall
  at 1920x1080 under a 4x CPU throttle, no GPU: about 5% more main-thread
  work than main (two runs each), frame rate within the runs' noise. Not
  built: a figure's rim picked each frame from where it stands in the
  light (it is worn everywhere), the candles' flicker and the rune's
  pulse. The other four blood towers and the Towers screen are still the
  stained pale ones.
- 2026-12-13: the Blood Fangs' rooms rebuilt the same way
  (`MOON_SETS.fangs`, `scenery/towers/bloodfangs.ts`): the Twin Fangs' own
  fieldstone, floor and witch-light, with the breach and the slits on a red
  night and the bleeding moon, thorned vines for the ivy, webs in the
  corners (none over a ladder), egg sacs and thorns through the floor; on
  the canvas swaying cocoons, the eggs' pulse and dust in the shaft. Three
  halls and their mirrors, the boss's hall and the corridor; seen in a
  browser: the gate, five halls and ladder rooms, and a phone upright (the
  boss's hall and the corridor only by the scenery test). `moonRoomFx` no
  longer reads the dress through every frame to find its tree (a
  `JSON.stringify` a frame, the Blood Spire's too). Frame cost in a hall at
  1920x1080 under a 4x CPU throttle, no GPU, three runs each: about 4% more
  main-thread work than main, inside the runs' spread. The Beacon, Ziggurat
  and Needle and the Towers screen are still the stained pale ones.
- 2026-12-13: the Blood Beacon's rooms rebuilt the same way
  (`MOON_SETS.beacon`, `scenery/towers/bloodbeacon.ts`): the Drowned
  Beacon's own brick, timber, lanterns and planks, with portholes on a red
  sea and the bleeding moon, one stove in with the wet down the wall,
  barnacles over the brick, weed from the beams and wrack on the floor; on
  the canvas a tentacle swaying through the stove-in porthole, sea-water
  drips and dust in the shaft. Four halls and their mirrors, the boss's
  hall and the corridor, all seen in a browser. A bridge of a rebuilt tower
  had lost its red sky (its room took the unstained pictures too, the
  Spire's and Fangs' as well): a bridge is not `rebuilt` and stays stained.
  The Ziggurat and Needle and the Towers screen are still the stained pale
  ones.
- 2026-12-13: the Blood Ziggurat's rooms rebuilt the same way
  (`MOON_SETS.ziggurat`, `scenery/towers/bloodziggurat.ts`): the Hanging
  Ziggurat's own blocks, frieze and braziers, with windows on a red night
  and the bleeding moon, the gold suns eclipsed and weeping down the wall,
  the gardens dead, glowing cracks in the walls and across the floor and a
  broken plinth; on the canvas the block torn from it hanging in the air,
  bronze cages and dust in the shaft. Four halls and their mirrors, the
  boss's hall and the corridor, all seen in a browser. The Needle and the
  Towers screen are still the stained pale ones.
- 2026-12-13: the Blood Needle's rooms rebuilt the same way
  (`MOON_SETS.needle`, `scenery/towers/bloodneedle.ts`), so every blood
  tower is now rebuilt: the Starless Needle's own black glass, floor and
  crystal lights, with the rift torn wide on the red night and the bleeding
  moon in it, red cracks through the glass, crystals grown up from the
  floor and the moon mirrored in it; on the canvas a ring of shards
  circling the room and dust in the shaft. Four halls and their mirrors,
  the boss's hall and the corridor, all seen in a browser. Kept against the
  design page: the floating crystal lights (it drops them; a room needs its
  light). The Towers screen is still the stained pale one.
- 2026-12-13: the Towers screen's blood towers after the design page's map
  (`scenery/moonTowers.ts`, `BloodArt` in `TowerSelect.tsx`): each
  silhouette keeps its stained shape and has what the moon did to it laid
  over as one still picture: the Spire split by glowing cracks, wound in
  flesh, with an eye and its roof torn off; the Fangs with thorns, a web
  for their bridges and a cocoon; the Beacon's lamp an eye, tentacles out
  of the red sea, a wreck's mast; the Ziggurat split by seams of red
  light, a flame on it, cages under it, one chain snapped; the Needle
  broken through with red crystal under a red halo and shards. Still, not
  animated as the design page's map is (bobbing pieces, the eye's beam,
  bats round the moon), and the screen's sky and moon are as they were.
- 2026-12-13: the Pentagram page rebuilt after the design page's look (the
  owner asked where the design had gone: the rules were built from it on
  2026-12-12, the page as a plain diagram). The board is pixel art on one
  small canvas (`src/render/pentagram.ts`: the black stone disc and its
  runes, sockets, cut stones wearing their shards, lit lines as red rifts,
  the eclipse that opens an eye at twenty lines, a mood word), with a
  button over each place for taps, tips and the keyboard. The stone card
  has the stone's art, tier plates, a small pentagram of where it fits, its
  figure by lines lit and its shards; the pouch is shelves by tier with a
  capacity bar, a filter by the place picked and by shard colour, and the
  junk box; "what it gives" sums the board; a pact's rolls show how good
  they are. No rule changed (`afterSet` only reads). What is not built is
  in `ISSUES.md`.
- 2026-12-13: the Pentagram starts empty (the owner's call: a player builds
  it up from the blood towers' drops and learns it on the way). `newPenta`
  gives no stones; a save from before `EMPTY_BOARD_SINCE` (version 20) has
  its board taken back whole, with its pouch, dust, soul power and pacts.
  `fullPenta` is the old starting board, for tests. Pacing with the bot
  (`blood.cjs`, seed 1), all five blood towers, full board then empty:
  Knight 49.7 to 51.1 game hours, Spellwright 53.1 to 46.7, Demon Hunter
  29.2 to 34.4; every tower cleared. One seed moves single towers by
  hours, so this shows no wall, not a pacing figure. The bot recuts only a
  dark line between two stones now.
- 2026-12-13: a stone's tier is rolled round its tower's own (the owner's
  call: with the tier fixed by tower the only place to farm the best
  stones was the last tower; an easy tower should drop low tiers more
  often than high ones and the player choose between farming fast with
  long odds or slow with good ones). `stoneTierOdds`: each tier above the
  tower's a quarter as likely as the one before, each below half
  (`STONE_TIER_UP`, `STONE_TIER_DOWN`), so the Blood Spire gives I to V at
  75 / 19 / 4.7 / 1.2 / 0.3% and the Blood Needle 3 / 6 / 13 / 26 / 52%.
  Kills, chests and time away all roll through `rollStoneTier`. Measured
  with `scripts/stones.cjs` (the bot after clearing all five, two game
  hours a tower, one seed): 290 stones an hour in the Blood Spire down to
  16 to 27 in the Blood Needle, which is 0.8 tier V stones an hour in the
  Spire, 2 in the Fangs, 4 to 5 in the Beacon, 7 to 13 in the Ziggurat
  and 8 to 14 in the Needle; a board of ten tier V stones by the bot's
  rule (no transmuting) is about 30 game hours of the Spire, 12 of the
  Fangs, 6 of the Beacon and 2 to 4 of the last two. Pacing with the bot
  (`blood.cjs`, seed 1), fixed tier then rolled, on the same build: Knight
  77.3 to 72.3 game hours, Spellwright 91.5 to 99.4, Demon Hunter 48.0 to
  43.9; every tower cleared. The owner then had stones made rarer, the
  same day: an ordinary kill drops one in 80 (`STONE_DROP`, from one in
  20; an elite still four times that, a boss always). Measured again the
  same way: 110 to 125 stones an hour in the Blood Spire (its boss, beaten
  sixty times an hour, gives half of them), 100 in the Fangs, 60 to 67 in
  the Beacon, 21 to 41 in the Ziggurat and 4 in the Needle, which is 0.35
  tier V stones an hour in the Spire, 0.9 in the Fangs, 2 in the Beacon,
  2.5 to 4.8 in the Ziggurat and 2 in the Needle; a tier V board by the
  bot's rule is about 75 game hours of the Spire, 28 of the Fangs, 15 of
  the Beacon, 6 to 11 of the Ziggurat and 12 of the Needle. Pacing: Knight
  74.2 game hours, Spellwright 73.9, Demon Hunter 55.6; every tower
  cleared.
- 2026-12-13: the owner, playing it live, found the board surprisingly easy
  to fill and asked for a meditation of the Pentagram's own that costs
  souls. Two changes. (1) A boss's stone is no longer certain: one in four
  (`STONE_BOSS`). A geared climber beats the Blood Spire's boss sixty times
  an hour, which was half of that tower's stones. For a climber new to the
  moon it changes nothing: the bot (`stones.cjs --fill on`, seed 1) has its
  first stone 2 to 17 minutes into the Blood Spire, five places set after
  about half an hour and all ten after 83 (Knight), 163 (Hunter) and 184
  (Spellwright) minutes, all before it first beats that boss. (2) The
  vision (the page's third tab): for soul power (`VISION_SOUL`, 150 for
  each tier of the highest stone held) the moon searches the stones held,
  set and in the pouch, for the arrangement worth the most (`arrange`,
  `worthOf`: each stone's tier at the game's curve times the share it burns
  at; with a pact bound, all twenty lines first), a little each frame
  (`arranging`, `stepVision`), and shows it: lines lit and power now and
  then, and each place it changes. "Lay it" sets the board so, free; the
  soul is paid when the vision lands, whatever it shows. A crossing keeps
  the kind of stone it holds (another kind is a different stat, which is
  the player's to choose); it never recuts, grafts or transmutes. It is a
  climbing search, not a proof.
- 2026-12-13: the cutscene's fall and replay, after the owner's design
  page: thrown off the summit, the climber is followed down the Needle's
  flank under the red moon, past hanging shards toward the clouds, and it
  is black before the climber lands; the words come over black. "Replay"
  on the Unsealed's card (Towers screen, once beaten) plays it again. Not
  built from the page: its first beats (the Eclipse sliding off the moon,
  the captions), since the game's scene tells the Unsealed's power going
  up into the moon (final-boss.md, F22). Left of the audit: moon move
  poses and sounds.
- 2026-12-13: a new board fills slowly (the owner's answer, "Slowly yes",
  to whether ten places in one and a half to three hours was too fast): an
  ordinary kill drops a stone one time in 250 (`STONE_DROP`, from one in
  80). The bot from the win (`stones.cjs --fill on`, seed 1), before and
  after: first stone after 2 to 17 minutes, now 3 to 92; five places set
  after about half an hour, now 83 to 158 minutes; all ten after 83 to 184
  minutes in the Blood Spire, now 260 (Spellwright, still in the Spire),
  628 (Hunter) and 1031 (Knight) minutes, the last two in the Blood Fangs.
  At one in 400 the same seed gave 270, 642 and 1284: with so few stones
  one seed is mostly luck, so these are a range, not a figure. Chest
  stones were not on main when this was measured.
- 2026-12-13: moon move poses and sounds, the last of the audit's list.
  As a monster makes its move its whole figure strikes a pose (`moonPose`:
  swelling for a summons or a burst, rearing up to cast, snapping at the
  climber, setting itself like stone, rising in jerks as bones knit; a
  charged blow landing snaps), and the one shared sound became nine by the
  kind of move (`MOON_SFX`: a summons, a mending, a curse, a snare, stone,
  bones, a burst, a beam, a heavy blow landing). Not built: the design
  page's per-part moves in each rig; and nobody has heard the sounds
  (`ISSUES.md`).
