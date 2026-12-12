# Drop economy: materials, drops and upgrade costs

A reference for tuning materials: what drops, how fast it comes in through the
progression, and how other games set upgrade costs against that. Nothing here
is a rule. When a cost or a drop rate has to be set and there is no better
reason for a number, start from this.

Materials are not in the game yet. They belong to the Upgrades design (the
"Upgrades Menu" canvas: the Drops and Drop math boards hold this table and
these figures, with drop rates you can change). The kill counts are the game's
own, measured with the balance bot, so they hold for whatever drop table is
used in the end.

Figures measured on 2026-12-05 at commit `9ec6194` with
`node scripts/drops.cjs` (Knight and Spellwright, 12 seeds each, medians).
Rerun it after changing enemies, pools, towers or pacing, and update the
tables below (see "Measuring again").

## The drop table

- **Common:** every monster drops a material of its own, on 1 in 4 kills.
- **Rare:** five monsters also carry a rare one, on 1 in 60 kills: something
  worth going back for (targeted farming).
- **Boss:** every boss drops its own material on every kill.
- **Elite:** always 3 of its common, and 5x the rare chance.

A monster drops its materials wherever it lives, so the ones that appear in
several towers (the bat, the wraith, the serpent, the gargoyle) keep paying
after their own tower.

| Tower | Monster | Common | Rare | Floors |
|---|---|---|---|---|
| I Crooked Spire | Gloom Slime | Gloom Gel | | 1–4 |
| | Belfry Bat | Hide | | 2–8 (also Fangs 1–2, Ziggurat 1–2) |
| | Bone Guard | Iron | | 3–11 |
| | Lantern Wraith | Ghost Wick | Wraith Lantern | 7–11 (also Fangs 8–9, Needle 1–2) |
| | The Bell Warden (boss) | Bell Glyph | | top |
| II Twin Fangs | Fang Spider | Fang | | 1–7 |
| | Spire Serpent | Sinew | | 3–11 |
| | Stone Gargoyle | Granite Chip | Heartstone | 3–11 (also Ziggurat 8–9) |
| | The Fang Matriarch (boss) | Brood Silk | | top |
| III Drowned Beacon | Storm Jelly | Storm Gel | | 1–7 |
| | Brine Crab | Shell | | 1–11 |
| | Drowned Sailor | Pearl | Drowned Locket | 3–11 |
| | The Lamp Keeper (boss) | Beacon Lens | | top |
| IV Hanging Ziggurat | Gilded Scarab | Scarab Gold | | 1–11 |
| | Chained Mummy | Grave Linen | | 3–11 |
| | Sun Priest | Sunstone | Sun Disc | 3–11 |
| | The Hanged King (boss) | Crown Shard | | top |
| V Starless Needle | Glass Shard | Black Glass | | 1–11 |
| | Void Eye | Void Silk | | 3–9 |
| | Star Herald | Star Iron | Fallen Star | 3–11 |
| | The Eclipse (boss) | Corona Ember | | top |

26 materials: 16 commons, 5 rares, 5 boss drops. The rares sit on monsters of
the upper floors, so farming one means getting high in its tower. Floors are
where the bot met each monster. Since round 4 (T4) the gargoyle, the drowned
sailor, the priest and the herald join their towers' floor-3 pools (they came
from floor 5, and a climber held under it could not buy the lines paid in
their commons); the kill counts below are from before that.

## How fast materials come in

Three ways a climber meets a monster, each measured separately:

- **Up:** the climb from a tower's gate to its first clear, failed climbs
  included. What a player gets without trying.
- **Farm:** an hour of climbing in a tower right after its first clear, with
  the climber as they were then. The slowest farming will ever be.
- **Back:** an hour in a tower with the climber as they are after the last
  tower. How cheap a tower's materials become later.

All times are climbing time at 1x (time at the gate not counted). At 4x
divide by four.

### Pace

| Tower | Climbing | Cleared at (1x) | At 4x | Level | Climbs |
|---|---|---|---|---|---|
| I Crooked Spire | 1.8 h | 1.8 h | 28 min | 1 → 11 | 54 |
| II Twin Fangs | 2.7 h | 4.6 h | 1.1 h | 11 → 28 | 50 |
| III Drowned Beacon | 2.9 h | 7.5 h | 1.9 h | 28 → 48 | 28 |
| IV Hanging Ziggurat | 4.5 h | 12.0 h | 3.0 h | 48 → 75 | 99 |
| V Starless Needle | 5.4 h | 17.4 h | 4.3 h | 75 → 117 | 61 |

### Materials at the default rates

| Material | Kind | Up I | Up II | Up III | Up IV | Up V | All up | Best farm / h | Best back / h |
|---|---|---|---|---|---|---|---|---|---|
| Gloom Gel | common | 123 | | | | | 123 | 57 (I) | 134 (I) |
| Hide | common | 162 | 60 | | 54 | | 277 | 99 (I) | 236 (I) |
| Iron | common | 148 | | | | | 148 | 139 (I) | 359 (I) |
| Ghost Wick | common | 64 | 15 | 6.4 | | 41 | 126 | 96 (I) | 230 (I) |
| Wraith Lantern | rare | 3.2 | 1 | 0.3 | | 2.7 | 7.2 | 4.3 (I) | 10 (I) |
| Bell Glyph | boss | 1 | | | | | 1 | 20 (I) | 55 (I) |
| Fang | common | | 184 | | | | 184 | 63 (II) | 190 (II) |
| Sinew | common | | 145 | 17 | | | 163 | 83 (II) | 270 (II) |
| Granite Chip | common | | 94 | | 21 | | 115 | 69 (II) | 211 (II) |
| Heartstone | rare | | 4.9 | | 0.8 | | 5.7 | 3.3 (II) | 9.9 (II) |
| Brood Silk | boss | | 1 | | | | 1 | 11 (II) | 43 (II) |
| Storm Gel | common | | | 76 | | | 76 | 28 (III) | 77 (III) |
| Shell | common | | | 97 | | | 97 | 52 (III) | 150 (III) |
| Pearl | common | | | 39 | | | 39 | 32 (III) | 111 (III) |
| Drowned Locket | rare | | | 2.1 | | | 2.1 | 1.5 (III) | 5.1 (III) |
| Beacon Lens | boss | | | 1 | | | 1 | 5 (III) | 22 (III) |
| Scarab Gold | common | | | | 151 | | 151 | 44 (IV) | 81 (IV) |
| Grave Linen | common | | | | 102 | | 102 | 50 (IV) | 102 (IV) |
| Sunstone | common | | | | 50 | | 50 | 35 (IV) | 77 (IV) |
| Sun Disc | rare | | | | 2.8 | | 2.8 | 1.8 (IV) | 4.1 (IV) |
| Crown Shard | boss | | | | 1 | | 1 | 3 (IV) | 13 (IV) |
| Black Glass | common | | | | | 157 | 157 | 44 (V) | 44 (V) |
| Void Silk | common | | | | | 109 | 109 | 26 (V) | 26 (V) |
| Star Iron | common | | | | | 47 | 47 | 22 (V) | 22 (V) |
| Fallen Star | rare | | | | | 2.7 | 2.7 | 1.1 (V) | 1.1 (V) |
| Corona Ember | boss | | | | | 1 | 1 | 2 (V) | 2 (V) |

For another set of rates, run `node scripts/drops.cjs --common N --rare N
--elite N` rather than scaling this table: elites do not scale with the
common rate.

### Kills behind the table

Medians per journey. Floors are where the bot met each monster.

The Beacon has had no Spire Serpents or Lantern Wraiths since 2026-12-09
(they were the hardest thing on their floors: `ISSUES.md`), and its enemies
have twice the health, so fewer are killed there than this table says. It
was not taken again (`scripts/drops.cjs` does not play the game as it is:
`ISSUES.md`).

| Tower | Monster | Floors | Up | Elites up | Farm / h | Back / h |
|---|---|---|---|---|---|---|
| I | Gloom Slime | 1–4 | 491 | 0 | 227 | 536 |
| I | Belfry Bat | 2–8 | 545 | 9.5 | 310 | 744 |
| I | Bone Guard | 3–11 | 497 | 8.5 | 348 | 895 |
| I | Lantern Wraith | 7–11 | 153 | 9.5 | 185 | 434 |
| I | The Bell Warden | 12 | 1 | | 20 | 55 |
| II | Fang Spider | 1–7 | 620 | 11 | 203 | 606 |
| II | Belfry Bat | 1–2 | 240 | 0 | 70 | 216 |
| II | Spire Serpent | 3–11 | 461 | 11 | 212 | 662 |
| II | Stone Gargoyle | 5–11 | 251 | 12 | 153 | 447 |
| II | Lantern Wraith | 8–9 | 59 | 0 | 43 | 130 |
| II | The Fang Matriarch | 12 | 1 | | 11 | 43 |
| III | Brine Crab | 1–11 | 344 | 4 | 141 | 435 |
| III | Storm Jelly | 1–7 | 302 | 0 | 114 | 306 |
| III | Spire Serpent | 3–4 | 69 | 0 | 25 | 74 |
| III | Drowned Sailor | 5–11 | 111 | 4 | 72 | 224 |
| III | Lantern Wraith | 8–9 | 15 | 1 | 14 | 46 |
| III | The Lamp Keeper | 12 | 1 | | 5 | 22 |
| IV | Belfry Bat | 1–2 | 217 | 0 | 31 | 35 |
| IV | Gilded Scarab | 1–11 | 593 | 1 | 165 | 279 |
| IV | Chained Mummy | 3–11 | 352 | 5 | 158 | 277 |
| IV | Sun Priest | 5–11 | 146 | 5 | 90 | 210 |
| IV | Stone Gargoyle | 8–9 | 28 | 5 | 19 | 36 |
| IV | The Hanged King | 12 | 1 | | 3 | 13 |
| V | Lantern Wraith | 1–2 | 164 | 0 | 25 | (farm) |
| V | Glass Shard | 1–11 | 574 | 5 | 132 | (farm) |
| V | Void Eye | 3–9 | 383 | 5 | 83 | (farm) |
| V | Star Herald | 5–11 | 145 | 4 | 57 | (farm) |
| V | The Eclipse | 12 | 1 | | 2 | (farm) |

### What the numbers say

- **Every tower pays about the same on the way up.** A tower's commons come
  in at roughly 40 to 185 each during its climb-through, early or late,
  because later climb-throughs take longer. A cost meant to be paid while
  climbing a tower can ask about the same count in every tower.
- **Farming slows about threefold by the end.** Right after its clear, a
  Spire common farms at 57 to 139 an hour, a Needle common at 22 to 44. A
  cost meant to be farmed should be about a third the count in the Needle
  that it is in the Spire, or the later drop chance higher.
- **Early materials get cheap.** After the Needle the Spire's commons come in
  at 134 to 359 an hour and the Bell Warden falls 55 times an hour. Later
  upgrades should ask for later materials, or the early ones stop mattering.
- **Boss drops are scarce on the way up and plentiful later:** one of each
  per first clear; 20 an hour in the Spire right after its clear, 2 in the
  Needle.
- **Rares:** 2 to 5 of each on the way up, 1 to 4 an hour farming at the
  clear, 1 to 10 coming back stronger. The Wraith Lantern is the easy one: it
  lives in four towers, and on the Needle's first floors.
- **Elites weigh a lot.** At 3 commons and 5x the rare chance, the few
  elites (up to 12 of a monster per tower) give nearly half the Spire's
  Ghost Wick and a quarter of its Wraith Lanterns: the wraith is often the
  elite.

## Formulas

Expected drops from `n` kills of which `e` are elites, at common chance `c`,
rare chance `r`, elite commons `m`:

    commons = (n - e) * c + e * m
    rares   = (n - e) * r + e * min(1, 5r)
    boss    = kills

Odds of at least one rare in `n` kills at chance `r`: `1 - (1 - r)^n`. At 1 in
60, that is 63% after 60 kills, 90% after 137 and 95% after 179; half of all
players have one by kill 42. Drop rate is not time to get it: always check
the unlucky end (the Melvor Idle wiki makes the same point: a 1 in 33,333
drop needs 23,105 tries for a 50% chance and 153,504 for 99%).

Hours to afford something: `cost / (drops per hour)`, from the farm or back
column, or "free" if the up column already covers it.

A line's cost per rank, rising by `g` each rank from a base `b`:

    cost(rank) = b * g^(rank - 1)
    ranks 1..k cost b * (g^k - 1) / (g - 1)

| g | ranks 1–10 cost | last rank's share |
|---|---|---|
| 1.07 | 13.8 b | 13% |
| 1.08 | 14.5 b | 14% |
| 1.10 | 15.9 b | 15% |
| 1.6 (about Diablo 4's main material) | 182 b | 38% |

## Reference points from other games

Checked against the pages themselves on 2026-12-05. Useful shapes, not
targets: none of these games paces like Tower.

- **Costs climb faster than income.** Idle games "have costs grow
  exponentially while production grows at a linear or polynomial rate"; an
  AdVenture Capitalist lemonade stand costs 7% more than the last (base 4,
  x1.07 per stand). Each prestige "allows the player to get farther through
  the cost curve before falling behind" (Pecorella, *The Math of Idle Games,
  Part I*). In Tower the new tower is that reset: its materials come in fast
  at first.
- **One steep main material, flatter side costs.** Diablo 4's masterworking
  (patch 2.0.3, October 2024) asks 10, 20, 30, 40, 60, 120, 240, 360, 450,
  900, 1350 and 2250 Obducite for ranks 1 to 12 (about 1.6x a rank; the last
  rank is 39% of the 5,830 total), while Rawhide climbs only 40 to 180 and
  gold 64,000 to 3,000,000. Every fourth rank adds 25% to one affix instead
  of 5% to all. In Season 4 (May 2024) the material changed in bands instead
  (Obducite ranks 1–4, Ingolith 5–8, Neathiron 9–12); by 2.0.3 that was gone.
- **The scarce material only at the milestones.** A Genshin Impact talent
  from 1 to 10 costs 3, 21 and 38 books of its three grades, but weekly boss
  drops only at levels 7 to 10 (1, 1, 2, 2: six in all) and the
  near-unfarmable Crown only for level 10 (Game8's table).
- **Rare drops with a guaranteed route.** Monster Hunter Wilds' monster gems
  drop 3% of the time (5% carving a tail); saved Investigations give three
  guaranteed. Old School RuneScape's Vorkath head is 1 in 50 and certain on
  the 50th kill; other drops grow likelier as kills go by; the Brimstone ring
  is three drops instead of one rare, which keeps the average and cuts the
  unlucky tail; sets give no duplicate until each piece has dropped once.
- **Work backward from the pace you want.** Pick how often an upgrade should
  come, then set the cost from the earn rate; plot both and look for a cost
  that jumps where income does not (the "level 15 cliff").

Sources:
[The Math of Idle Games, Part I](https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i) ·
[Idle game math, the easy way](https://badduck.team/articles/math-of-idle-games/) ·
[Game economy balancing (DEV)](https://dev.to/hiroshi_takamura_c851fe71/game-economy-balancing-how-to-tune-rewards-costs-and-progression-2ale) ·
[Masterworking cost totals (Blizzard forums)](https://us.forums.blizzard.com/en/d4/t/masterworking-cost-totals/202561) ·
[Diablo 4 masterworking guide (Windows Central)](https://www.windowscentral.com/gaming/diablo-4-masterworking-guide) ·
[Genshin talent level-up materials (Game8)](https://game8.co/games/Genshin-Impact/archives/311474) ·
[Bad luck mitigation (OSRS wiki)](https://oldschool.runescape.wiki/w/Bad_luck_mitigation) ·
[Monster Hunter Wilds gems (Deltia's Gaming)](https://deltiasgaming.com/?p=175330) ·
[Melvor Idle FAQ](https://wiki.melvoridle.com/w/FAQ)

## Starting points for Tower

What the figures and the reference points suggest, as defaults to argue with.

- **Every material needs a use.** A material nothing asks for piles up and
  becomes noise. Before adding one, name what spends it.
- **A tower's band of ranks.** Each upgrade line could ask ranks 1–10 in
  Spire commons, 11–20 in Fangs commons, and so on, rising 7–10% a rank
  within the band. Later ranks then keep asking for the materials that are
  scarce at that point, and a new tower restarts the curve.
- **Size a band from the up column.** With 6 lines, a band of `b = 3`,
  `g = 1.08` costs about 43 a line, 261 for all six, against about 500
  Spire commons on the way up: the climb-through pays for roughly half, the
  rest is a short farm or the next visit. Keep the first rank of a band cheap
  so a new tower never opens on a wall.
- **Boss drops on the milestone ranks** (every tenth, where the gear changes
  its look): 1 or 2 of the band's boss drop, about one per line per band.
  Six lines need six: right after the clear that is about 20 minutes of
  farming in the Spire but 3 hours in the Needle (20 an hour against 2), so
  later bands may want one boss drop for two lines; coming back later, the
  early ones take minutes.
- **Rares for something special:** a new effect, or a band's last rank.
  With 2 to 5 coming in on the way up, ask for 1 to 3. Pair each with a
  guarantee (the 60th kill of that monster since its last rare always drops
  one), as the game already does for gear (`dropPityLimit`).
- **Fewer of a later material per rank** when it is meant to be farmed
  (farming slows threefold), the same count when it is meant to be paid
  while climbing.

## Measuring again

    node scripts/drops.cjs                  # the tables above, about a minute
    node scripts/drops.cjs --seeds 4        # quicker, noisier
    node scripts/drops.cjs --common 3 --rare 100 --elite 1
    node scripts/drops.cjs --json kills.json

The script plays the balance bot through every tower (`scripts/drops.ts`),
counts kills by monster, elite and boss, then farms each cleared tower for an
hour and goes back to each earlier one for half an hour, all on copies of the
game. Its drop table (`DROPS` in `scripts/drops.cjs`) mirrors the one above:
change both together. Medians: one seed can be far off (the Ziggurat's
scarab kills ran from 144 to 2,411 across seeds).

The bot clears a tower and moves on at once; real players who stay will hold
more than the "up" column.
