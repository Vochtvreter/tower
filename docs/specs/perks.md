# Perks: the Hunt

**Status: Building** (first version 2026-12-10; the design itself is still the owner's to review, and the log at the foot lists the guesses).

The mockups in `docs/designs/final-boss/` show the earlier "Bloodline and
souls" version. They are redrawn once this text is agreed.

## Why

The owner wants three things from perks:

1. **A reason to farm specific things.** "Which perk next?" should send the
   player to a particular monster in a particular tower.
2. **Inherent to the character.** Not stats, skills or gear: permanent
   ("demons take 1%, 2%, … more damage"), carried into the Blood Moon with
   everything else the character has (nothing is reset there, owner
   2026-12-10), and no real help in climbing the current towers.
3. **What beats the final boss.** The tree unlocks the answers to its
   phases.

A single currency failed the first: it pays best at the deepest floor, so
there is one right answer and nothing to choose (the 2026-12-08 "souls"
draft, dropped). Perks are instead paid in **trophies**: each monster kind
has its own, it drops only from that kind's **tainted** form, and each perk
names the trophies it takes.

## The story it hangs on

The owner's Blood Moon design (the "The Blood Moon" artifact, 2026-12-04)
says: "When the Eclipse fell, something beneath the five towers broke
loose. Its power has soaked into the moon and stained it red." This spec
builds on that:

- **The five towers are a seal.** They stand on the five points of a
  pentagram over the thing beneath, and each tower's boss is a **warden** of
  its point. The Eclipse was the last warden; the pentagram it guarded (the
  one the Blood Moon design keeps) is the seal itself.
- **Clearing a tower breaks its point.** The thing beneath leaks up through
  it. From then on, some of that tower's monsters come up **tainted**:
  dark-veined, eyes lit, much stronger. That is the first glimpse of what the
  Blood Moon makes of every monster.
- **Every tainted kill teaches the climber something about the thing and
  its brood.** That is the Hunt: what the climber has learned, kept as
  perks. It is knowledge of the thing itself, which is why it goes on
  counting under the Blood Moon, where every monster is touched by it.
- **When the Needle's point breaks, the thing rises** through the Needle,
  and the final boss is fought on its summit
  ([final-boss.md](final-boss.md)).

## Words used here

- **Tainted**: anything the thing beneath has touched. In the first set that
  is the tainted monsters and the final boss itself. In the Blood Moon,
  whose red comes from the same power, every moon-touched monster counts
  too (P5). Perks act against the tainted and nothing else.
- **Tainted monster**: a tower monster in its tainted form (P6). Each kind
  has one, the wardens (bosses) too.
- **Trophy**: what a tainted monster drops, one kind per monster kind
  (`TrophyId`). A tainted warden drops a **seal shard** of its tower's
  point.
- **The Hunt**: the perk tree. One per character.
- **Perk**: a node of the tree with ranks from 0 to its top, bought one at a
  time and never taken back (`PerkId`). **Keystone**: a one-rank perk that
  answers one of the final boss's phases. **Capstone**: a one-rank perk at
  the top of a branch.
- **Hunting**: climbing a cleared tower with its tainted sought out (P11).

## Requirements

### What a perk is

- **P1 (Must)** A perk is a permanent bonus to the climber **against the
  tainted**, bought in ranks. Ranks are kept in the climber (`c.perks`, by
  `PerkId`), are never lost on a fall or when points are moved, and can
  never be sold back.
- **P2 (Must)** Perks change nothing outside a fight with the tainted. No
  perk touches `heroStats`, levels, experience, gold, drops, the rift or
  time away. Tainted monsters only appear on a hunt in a tower the
  character has cleared (P6, P11), so every other climb plays the same
  with every perk as with none. A test holds this.
- **P3 (Must)** Perks belong to one character and are paid with that
  character's own trophies and gold. Nothing is shared between characters.
- **P4 (Must)** Perks are kept for good, like everything a character has:
  the Blood Moon resets nothing (the owner, 2026-12-10;
  [endgame.md](endgame.md), "Nothing is reset"). A later set may add perks
  to the tree, never take ranks away.
- **P5 (Must)** In the Blood Moon, moon-touched monsters count as tainted,
  so the whole tree works there. The Blood Moon's numbers are set with that
  in mind (Q6).

### The tainted

- **P6 (Must)** On a hunt (P11) in a tower the character has cleared, each
  monster that appears may be tainted instead: `TAINT_CHANCE` on the tower's first
  floor, rising by `TAINT_GROWTH` a floor, so a tower's top floors are where
  they gather; an elite twice that. A cleared tower's warden is tainted in
  `TAINT_BOSS` of its fights. Never in a tower not yet cleared. Luck comes
  from `rand(g)` on the room's seed, like every roll.
- **P7 (Must)** A tainted monster fights as one `TAINT_DEPTH` depths deeper
  (default 8) and pays that depth's experience and gold. So a tower's
  tainted are only farmed comfortably by a climber who has moved well past
  that tower: the trophies are "scaled at a much higher floor" by the
  monsters themselves, and a stronger climber farms them faster.
- **P8 (Must)** A tainted kill drops one of its kind's trophy (an elite
  two, a warden one seal shard), always, through `keep`
  (`src/game/away.ts`). It drops its usual materials too.
- **P9 (Must)** Each kind has a pity counter, as rares do (`c.dry`): after
  `TAINT_EVERY` kills of a kind in a cleared tower with none of them
  tainted, the next one is.
- **P10 (Must)** Tainted monsters look and sound tainted: a tint in
  `bitmaps.ts` beside frost, gray and venom (dark veins, the glowing parts
  turned), a mark on the name plate, a line in the feed the first time a
  kind is met. No new art per monster.
- **P11 (Must)** **Hunting.** The tainted come up only on a hunt (the
  owner, 2026-12-10): a switch at a cleared tower's gate (`save.hunt`,
  `setHunt`), counted from the next climb. A hunt drops no common gear
  materials (rares and boss drops still drop), so a sitting's farming is a
  real choice between gear and perks, and no ordinary climb or boss farm
  ever meets the tainted. The switch shows once that climber has seen
  the final boss (`finalOpen`) or holds a trophy (playtest Blood Moon
  round 3: a new climber in tower I was offered it).
- **P12 (Must)** Wisdom and luck do not raise taint chances or trophies
  (the owner, 2026-12-10), and no perk does (P2). A perk that paid out
  more of what it is bought with would feed on itself.

### Trophies

- **P13 (Must)** One trophy per monster kind, 21 in all, kept in the climber
  (`c.trophies`). They are not materials: gear never takes them, the rift
  never craves them, and they pay nothing but perks. Their names (a
  proposal):

  | Tower | Monster → trophy | Warden → seal shard |
  | --- | --- | --- |
  | Crooked Spire | Gloom Slime → Gloom Heart · Belfry Bat → Black Wing · Bone Guard → Graven Skull · Lantern Wraith → Guttered Flame | Bell Warden → Bell Seal |
  | Twin Fangs | Fang Spider → Venom Sac · Spire Serpent → Shed Coil · Stone Gargoyle → Weeping Stone | Fang Matriarch → Brood Seal |
  | Drowned Beacon | Brine Crab → Black Claw · Storm Jelly → Stormglass · Drowned Sailor → Rotted Compass | Lamp Keeper → Tide Seal |
  | Hanging Ziggurat | Gilded Scarab → Gilt Carapace · Chained Mummy → Broken Chain · Sun Priest → Ashen Mask | Hanged King → Sun Seal |
  | Starless Needle | Glass Shard → Black Splinter · Void Eye → Lidless Eye · Star Herald → Herald's Tongue | The Eclipse → Star Seal |

  A new monster needs a trophy: the table is keyed by `EnemyType`, so a
  missing one does not compile.
- **P14 (Must)** The Upgrades window shows the trophies held, and for each:
  the monster, the tower and the floors it is met on, and the perks that
  want it (the way the material bag names where materials drop).

### The tree

- **P15 (Must)** The tree is data (`PERKS`, keyed by `PerkId`): each perk
  has a name, a branch, a top rank, what each rank does, the perks it needs,
  the trophies a rank takes, and for a keystone the phase it answers. A perk
  opens when a perk it needs has a rank (a capstone needs both). The
  proposal, three branches from one root:

  | Perk | Branch | Ranks | Each rank, against the tainted | Takes | Needs |
  | --- | --- | --- | --- | --- | --- |
  | Hunter's Eye | root | 1 | they take 2% more damage from you | Graven Skull, Black Wing | — |
  | Bane | Strike | 5 | they take 2% more damage | Black Wing, Venom Sac | the root |
  | Sundering | Strike | 5 | your hits ignore 3% of their armor | Black Claw, Gilt Carapace | Bane |
  | Hexbreaker | Strike | 3 | your skills come back 3% sooner | Ashen Mask, Herald's Tongue | Bane |
  | Rending Light | Strike, keystone | 1 | each hit stops their mending for 2 s (phase 3, the Tide; the only sear the final boss's Tide heeds) | Tide Seal, Stormglass | Sundering |
  | Killing Blow | Strike, capstone | 1 | your crits on them deal triple, not double | Lidless Eye, Guttered Flame | Rending Light and Hexbreaker |
  | Warding | Endure | 5 | they hit you 2% softer | Graven Skull, Weeping Stone | the root |
  | Unshaken | Endure, keystone | 1 | their tolling no longer stuns you or shakes your health loose (phase 1, the Toll) | Bell Seal, Graven Skull | Warding |
  | Thick Blood | Endure | 5 | their poison stacks 6% lower | Venom Sac, Shed Coil | Warding |
  | Clean Blood | Endure, keystone | 1 | their poison is 75% weaker, no longer grows with every blow and no longer stops your healing (phase 2, Venom) | Brood Seal, Shed Coil | Thick Blood |
  | Last Vigil | Endure, capstone | 1 | once a fight, a blow that would fell you leaves 1 health and a 2 s ward | Rotted Compass, Broken Chain | Unshaken and Clean Blood |
  | Patience | Rite | 5 | they enrage 4% later | Gloom Heart, Broken Chain | the root |
  | Steady Heart | Rite | 3 | their tipping moves your stats, and blunts your blows, 15% less | Gilt Carapace, Ashen Mask | Patience |
  | Iron Breath | Rite | 5 | fury builds 5% slower against them | Rotted Compass, Black Splinter | Patience |
  | Unweighed | Rite, keystone | 1 | they can no longer tip your stats or blunt your blows (phase 4, the Weighing) | Sun Seal, Ashen Mask | Steady Heart |
  | Stillness | Rite, keystone | 1 | their echoes stay a murmur and grow no louder (phase 5, the Echo) | Star Seal, Black Splinter | Iron Breath |

  44 ranks (Bane and Warding were ten ranks of 1%: rows of +1% blur
  together, so they are five bigger ones), every trophy wanted somewhere, most by two perks, so no trophy
  is a dead end and some are contested. Each keystone takes the seal shard
  of the warden whose point its phase echoes: the seal's own piece is what
  answers that power. Each perk raises one thing, so the stats' roles stay
  sharp (`CLAUDE.md`, "Stats").
- **P16 (Must)** The tree follows the climb: the root wants Spire trophies,
  so it opens soon after the Spire is cleared, and each later tower's
  trophies open more of it. The Needle's (the Star Seal) come last.
- **P17 (Must)** Until the Needle is cleared, keystones say they answer
  "something beneath the towers", so the tree does not give the boss away
  ([final-boss.md](final-boss.md), F1).

### What a rank costs

- **P18 (Must)** Rank `r` of a perk takes `PERK_COUNT × PERK_GROWTH^(r-1)`
  of each trophy it names (rounded up), and `PERK_GOLD × PERK_GROWTH^(r-1)`
  gold. A keystone takes `PERK_SEALS` seal shards and `PERK_KEY_COUNT` of
  its other trophy, and each later keystone (by the phase it answers)
  `PERK_KEY_RISE` of that more, so the ladder's rungs get further apart.
  As sized with the bot (2026-12-10): `PERK_COUNT` 4, `PERK_GROWTH` 1.35,
  `PERK_SEALS` 8, `PERK_KEY_COUNT` 50, `PERK_KEY_RISE` 0.35; `PERK_GOLD`
  45,000 since 2026-12-13 (5,000 at first, and the tree's 0.87M never
  bound against the 14M to 34M a climber held after the Needle; 15,000
  from playtest round 3 left 5M to 7.6M unspent at the win; the owner asked
  for dearer perks, and the whole tree now takes 7.8M, and the gold the Hunt has yet to take is kept
  from the rift, `huntGold`). Each count is then multiplied by its
  monster's `TROPHY_WEIGHT` (dials `trophy.<monster>`, rounded up), so a
  tower hunted fast asks more of its trophies and the Ziggurat less
  (playtest round 4, T5: 1,541 Graven Skulls in a night against a cost of
  4): the Spire's 1.1 to 2.25, the Fangs' 1.1 to 2, the Beacon's 1 to 1.5,
  the Ziggurat's mummy 0.5 and priest 0.3, the Needle's 1. So Unshaken is
  14 Bell Seals and 100 Graven Skulls, and Stillness 20 Star Seals and 120
  Black Splinters.
- **P19 (Must)** Only the named trophies pay; nothing stands in for them,
  so the farm target stays clear. The other way round is allowed: the
  rift craves trophies held beyond what the perks not yet bought take
  (playtest round 3, B6: a night's hunt brought hundreds against a need of
  4 to 50 a rank, and the surplus had no use). A trophy is measured
  against what the whole tree takes of it, as a material against its band,
  under the same rest.
- **P20 (Must)** It is sized by **the grind rule** ([endgame.md](endgame.md)):
  from the Needle to the boss's fall is about 25 earning hours, with
  something to buy or reach about every 20 minutes and a keystone, and
  with it a new phase of the boss, about every 5 hours. Where the bot
  cannot hit that, the grind is shortened, not thinned.
  `node scripts/hunt.cjs` measures it. The boss's first win needs the five
  keystones and most of the ranks between them, not the whole tree.
- **P21 (Must)** Every number is a dial: `TAINT_*` and `PERK_*` scalars in a
  new `src/game/data/perks.ts` with its own `PERK_DIALS`, gathered into
  `SCALAR_DIALS` (family `'perk'`), and each perk's step as a `perk.<id>`
  dial in `tuning.ts`. The dials page shows taint chances by floor and each
  rank's price.

### Where it shows and how it plays

- **P22 (Must)** The Hunt is a page of the Upgrades window, beside
  Character, Skills, Gear and the Timewarp (`CLAUDE.md`: "A new upgrade
  system is a page there"). It shows the tree and, for the chosen perk, its
  rank, what it does now and next in words, the phase a keystone answers,
  the next rank's price against the trophies held (each naming its monster
  and tower), and a Buy button with the reason it cannot be bought from the
  game (`perkProblem`), never worked out again in the UI.
- **P23 (Must)** The page appears in the menu with the first trophy (a toast
  and a line in the feed say what it is), so it arrives during the climb as
  a discovery, not as an empty page (`docs/ui-audit.md` N6).
- **P24 (Must)** The page never recommends a perk or ranks them (`CLAUDE.md`,
  "Gear": no score, no pick-best). Meditation is the one place that weighs
  them.
- **P25 (Must)** Meditation:
  - weighs a perk rank as an `Upgrade` kind (`upgradesOf`, `imagine`,
    `costOf`, `waitFor`), with `imagine` equal to buying it (the existing
    test pattern), under the boss goal only: under deeper, XP and gold a
    perk changes nothing (P2), so it is left out;
  - gets a **trophies** goal for one trophy the player picks: it weighs the
    towers where that kind lives, hunting or not, and the points, as the
    gold goal weighs where to farm gold. `waitFor` for a perk rank is
    measured the same way, from climbs where its trophies drop.
- **P26 (Must)** The bot hunts in its own order (`BOT_PERKS` in `bot.ts`)
  once a tower is cleared, splitting its farming between gear and trophies
  by its own rule of thumb, and buys every perk rank it can pay.
  `npm run balance` reports, per class, the trophies gathered and the ranks
  held at each tower's clear, the minutes from the Needle's clear to each
  keystone and to the full tree, and the check in P2.
- **P27 (Should)** Buying a rank has a sound and a toast from the existing
  purchase recipes; a keystone gets a one-time milestone on the gate card.
  A rank that can be paid counts in the Upgrades button's `chores()`.

### Measuring

- **P28 (Must)** Farming a cleared tower meets the tainted, and they are
  tougher, so the bot's farm trips for boss drops (`farmSeconds`) get a
  little slower. `npm run balance --compare` shows by how much; if tower
  times move past the pacing test's bounds, `TAINT_BOSS` and `TAINT_CHANCE`
  come down, not the test.
- **P29 (Must)** Measure before settling prices: the bot plays every class
  through every tower on 12 seeds, tallying trophies a minute by kind,
  hunting and not. The `TAINT_*` and `PERK_*` values are set from those
  tallies, **after** the drop and resource rebalance
  ([endgame.md](endgame.md), step 7). Write the tallies and the chosen values
  here.

### Simulation, saves and tools

- **P30 (Must)** Save: `c.perks` and `c.trophies` (both by id, empty for a
  new climber), the tainted counters in `c.dry`, and the hunt choice per
  cleared tower. Raise `SAVE_VERSION` (15 to 16 today); `migrateSave` adds
  them. `c.perks` is replaced, never changed in place.
- **P31 (Must)** Perks act in combat, not in stats: `combat.ts` asks
  `perkVs(c, enemy)` (in `perks.ts`) when the enemy is tainted. `heroStats`
  and its cache are untouched.
- **P32 (Must)** A tainted monster is a flag on the run's enemy
  (`enemy.tainted`), set when the room is rolled, so forecasts and replays
  meet the same ones. Everything stays plain data and seeded.
- **P33 (Must)** Tables keyed by `PerkId`, `TrophyId` and `EnemyType`, so
  a missing entry does not compile. Each perk and trophy has an icon in
  `sprites.ts`, checked in `content.test.ts`.

## Where it goes in the code

Follows the layers in `docs/refactoring.md`; `src/architecture.test.ts` must
still pass.

| Part | Place |
| --- | --- |
| `PerkId`, `PERKS`, `TrophyId`, `TROPHIES` (by `EnemyType`), `TAINT_*`, `PERK_*` dials | new `src/game/data/perks.ts`, passed on by `data.ts` |
| `taintChance`, `perkPrice`, `perkOpen`, `perkProblem`, `buyPerk`, `perkVs`, `hasKeystone` | new `src/game/perks.ts`, after `gear.ts` and before `stats.ts` in the layer order (add it to `architecture.test.ts`, `CLAUDE.md` and `docs/refactoring.md`) |
| rolling the tainted, the pity, hunting | `run.ts` (rooms) |
| a tainted fight: its depth, trophies, the perk bonuses | `combat.ts` |
| `perks`, `trophies` on `Character`, the migration | `types.ts`, `save.ts` |
| the tint and plate mark | `src/render/bitmaps.ts`, `src/ui/room/` |
| the page and the trophy list | new `src/ui/UpgradesHunt.tsx`, a menu entry in `Upgrades.tsx`, a place in `src/store/usage.ts` |
| the hunt choice at the gate | `src/ui/gate.tsx` |
| meditation | an `Upgrade` kind and the trophies goal in `upgrades.ts`, `optimize.ts`, `Meditation.tsx` |
| the bot and the report | `bot.ts`, `progression.ts` |
| dials page | `src/dials/` |

## Checks that prove it works

- Unit tests (`src/game/perks.test.ts`): no tainted in a tower not yet
  cleared; taint chances follow P6 by floor; the pity forces one; a tainted
  kill drops its own trophy; a rank costs exactly `perkPrice`, in the named
  trophies only; a perk opens only when a perk it needs has a rank; nothing
  buys past a perk's top; `perkProblem` names what is short and where it is
  found.
- P2: a journey through every tower on 3 seeds per class plays the same,
  event for event, with the tree empty and full; so do forecasts.
- `migrateSave` from version 15; meditation's `imagine` of a perk rank equals
  buying it; `content.test.ts` covers every perk, trophy and tint.
- `npm run balance -- --compare before.json`: P28's bounds; the endgame
  lines show every class filling the tree.
- `npm test`, `npm run typecheck`, `npm run lint` (with `npm run index`),
  `npm run build`, then `npm run preview` with a save that has cleared the
  Fangs: meet a tainted, take its trophy, buy a rank, and see the tower's
  forecast stay put.
- When done: `README.md` gets a **The Hunt** paragraph and `CLAUDE.md` a
  convention (the tainted only in cleared towers, trophies apart from
  materials, perks in combat not in stats). This spec moves to Done.

## Settled by the owner

- 2026-12-07: nothing is shared between characters.
- 2026-12-08: perks are a tree, invested in during the climb, at a cost
  scaled at a much higher floor and on a steep curve.
- 2026-12-08: perks are inherent, permanent, carry into the Blood Moon and
  do not significantly help the current towers; the tree unlocks what beats
  the final boss.
- 2026-12-10: the Blood Moon resets nothing, so perks are kept like
  everything else. The tainted appear only on a hunt switched on at a
  cleared tower's gate. Luck does not raise taint chances. Perk ranks are
  not refunded. The grind may take about 25 earning hours if there is
  something to do all the way.
- 2026-12-08: perks must give a reason to farm specific things; a single
  new currency ("souls") does not.

## Open questions for the owner

- **Q1. The story: towers as a seal, wardens, the thing beneath leaking
  through?** It builds on the Blood Moon design's "something beneath the
  five towers broke loose". *Recommendation:* yes; it explains the tainted,
  why they only come after a clear, the final boss, and the pentagram the
  Blood Moon keeps.
- **Q2. Names: the Hunt, tainted, trophies, seal shards, the 21 trophy
  names.** All proposals. ("Moon-touched" and "soul power" are kept for the
  Blood Moon, which already uses them.)
- **Q6. The whole tree works on every moon-touched monster (P5).** With
  no reset, a character arrives in set two with the tree it has. The Blood
  Moon's spec sizes its monsters against that, or counts moon-touched
  monsters at a share of a perk's effect.

## Progress log

- 2026-12-07: first draft, perks as a general sink for spare materials;
  then one perk per tower, paid in its tower's materials, with seals for the
  final boss.
- 2026-12-08: a tree (the Bloodline) bought with souls, against demons only.
  The owner: perks must send the player to farm specific things, and the
  story must fit the Blood Moon.
- 2026-12-08: rewritten around the seal: the tainted appear in cleared
  towers, each kind drops its own trophy, each perk names the trophies it
  takes, keystones take the wardens' seal shards. For review; nothing built.
- 2026-12-10: **first version built** (branch `claude/project-thread-4msd4k`,
  on top of the pacing branch). In the game: the dials and tables
  (`data/perks.ts`), the rules (`perks.ts`: taint, trophies, the tree,
  `perkProblem`, `buyPerk`, `perkVs`), combat reading `perkVs`, the Hunt
  page in the Upgrades window, the trophy feed and milestone, a violet
  look for the tainted, save version 18. **Guesses to settle:**
  - **The tainted only come up on a hunt** (P11 made the only way): a
    switch at a cleared tower's gate (`save.hunt`, `setHunt`); a hunt
    drops no common materials. With the tainted always present in cleared
    towers (P5) the bot's boss farms ran out of time (`balance.test.ts`)
    and the pacing moved, so ordinary climbs are untouched.
  - Perks and trophies are on the Character, but progress is still
    save-wide until [character-progress.md](character-progress.md) is built.
  - Last Vigil works once a room. A capstone takes `PERK_KEY_COUNT` of
    both its trophies; keystones and capstones cost the gold of a tenth rank.
  - **Prices are not sized.** `PERK_COUNT`, `PERK_GROWTH`, `PERK_GOLD` and
    the taint chances are first guesses; pacing L4 (about 25 earning hours
    for the grind) needs the bot to hunt, which it does not yet.
  - Not built: the bot hunting and the endgame lines in `npm run balance`
    (P20 to P22), the meditation goal for trophies, perk and trophy icons
    (the page uses text tiles), the dials page rows, the README section.
- 2026-12-10: rewritten for the owner's decisions of the day (no reset,
  hunts only, no luck, no refunds; Q3 to Q5 settled). **Sized with the
  bot**, which now hunts (`autohunt` in `bot.ts`, `node scripts/hunt.cjs`):
  on three seeds a class the boss falls after 20 to 24 game hours, the
  keystones come at about 2, 4, 8, 13 and 22 hours and each brings its
  phase with it; the wait between things to buy or reach is 11 to 13
  minutes at the median, under 25 to 40 nine times in ten, and up to an
  hour and a half in the last stretch (`ISSUES.md`). Bane and Warding are
  five ranks of 2%; keystones cost more the later their phase.
- 2026-12-10: P25's first half built: meditation weighs a perk rank as an `Upgrade` (`kind: 'perk'`: its trophies and gold in `costOf`, `imagine` and `buyImagined` held equal to `buyPerk` by a test, trophies a minute in forecasts and `Income`). It is weighed under the boss goal and also when a hunt is switched on, since a hunt meets the tainted (`WEIGH_HUNT`); P25 says the boss goal only, so say if that should be cut back. The trophies goal is not built. The dials page lists every perk rank with its price and the taint chances by floor.
- 2026-12-11 (playtest round 2, R2-B4): a hunt left alone with the game
  closed brings its trophies home (`payAbsence`), as one left open does;
  it paid none before. `scripts/hunt.cjs` plays live and does not move.
- 2026-12-11 (playtest round 3): with the Echo sounding behind Bulwark
  (final-boss.md's log), the Knight needs Stillness again and the boss
  falls when it comes. `node scripts/hunt.cjs`, seed 1: Knight 19.8 h
  (17.6 before the fix, when he won without Stillness), phases at 2.0, 4.1,
  7.8 and 13.4 h; Spellwright 20.9 h, phases at 0.0, 4.4, 7.9, 12.2 h.
  Something new every 12 / 11 minutes at the median, nine in ten under 25
  / 31, longest 34 / 69.
- 2026-12-11 (playtest round 4, T5): the trophies are weighed by how fast
  their monsters are hunted (`TROPHY_WEIGHT`, P18). A first guess (the
  Spire's 3 to 3.5, the Fangs' 2 to 3) took the grind to 25 to 30 hours
  with the first phase 4 to 7 hours in; at half of it, `node
  scripts/hunt.cjs --seeds 3`: the boss falls after 24.3 / 23.3 / 25.4 h
  (Knight) and 22.9 / 21.8 / 22.6 h (Spellwright), was 19.8 / 21.9 / 22.9
  and 20.9 / 20.6 / 21.3. The Knight's phases at 3.3, 7.6, 12.3 and 15.2 h
  (was 2.0, 4.1, 7.8, 13.4), the last rung 7 to 9 hours. Something new
  every 11 to 13 minutes at the median, the longest wait 75 to 94 minutes
  (was 34 to 92). `scripts/final.cjs --ladder 0.1,3,10,20`: the first k
  keystones take the same share of the boss as before, within a few
  points; all five win 85% (Knight) and 60% (Spellwright) of attempts
  three hours into the hunt (was 98% and 95%: three hours buy fewer ranks
  now), 100% from ten as before. The tree is the end of the
  game for now: after the win there is nothing more to buy (the owner).
- 2026-12-12 (round 5): Clean Blood and Rending Light are needed by the
  Spellwright too. Her Ember Glyph no longer sears the final boss, and its
  Venom passes through wards and, without Clean Blood, stops all healing
  while it runs (final-boss.md's log has the figures). Without either
  keystone, fully geared with the rest of the tree, both classes win 0%
  (she won 100%). `hunt.cjs --seeds 3`: the boss falls after 23.4 to 24.3 h
  (Knight) and 22.7 to 24.7 h (Spellwright); something every 11 to 12
  minutes at the median.
- 2026-12-13: hunting starts from the Hunt page (the owner's ask). Each
  trophy a perk's price is short of names its tower as a quiet link on its line (first a boxed button; the owner asked for it subtler), and the
  Trophies card is a shelf for every first-set tower with all its trophies
  (one not held yet is dim) and the same link. In the tower the climber
  stands at it is the gate's switch; elsewhere it asks as every way of
  travelling does (`LeaveAsk`), and "Go" travels, makes the climbs there
  hunts and closes the window (`huntIn`, `huntArrive` in `store/actions.ts`).
  A tower not yet cleared shows a lock with why. Driven in a browser at
  1920x1080, 1280x720 and an iPhone 13 upright and on its side.
- 2026-12-13: a whole tree folds the Hunt away (the owner's pick of three:
  mastery ranks under the Blood Moon, trophies for the alchemist, or this).
  With every perk at its top (`huntDone`) the page, its menu row, its chore
  and the gate's hunt switch go (`huntShown`), `huntProblem` refuses every
  hunt, and the Character page's figure carries "The Hunt · complete" with
  what the perks come to in its tip (`huntText`). The last rank bought
  says so in a toast and turns the window to the Character page. Trophies
  left over can still be fed to the rift; no more come.
