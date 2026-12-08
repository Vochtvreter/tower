# Perks: the Bloodline

**Status: Draft** (first written 2026-12-07; reworked 2026-12-08 from the
owner's new direction: a tree, earned through the whole climb, fighting
demons only. See [endgame.md](endgame.md) and
[final-boss.md](final-boss.md))

**Mockups:** `docs/designs/final-boss/index.html`, frame 4 (the page, with a
tree you can click and buy in) and frame 5 (meditation). The tree, its names
and every number there are proposals.

## Why

The final boss needs something beyond a fully upgraded climber, and the
Blood Moon after it needs something that carries over. **Perks** are that:
things inherent to the character, not stats, skills or gear. They are
permanent, and they fight **demons**: "demons take 1%, 2%, … more damage
from you". The Moon-Eater is the first demon; the Blood Moon brings more.
No monster in towers I to V is a demon, so perks do not help the climb
through the towers, which the owner asked for (they "should not assist
significantly in progressing the current towers").

They are a long grind. The currency trickles in from the first towers but
is scaled at a much higher floor, so it only really flows at the Needle and
after, and each rank costs more than the last on a steep curve. A player
finds the tree during the climb, buys its first ranks around the Ziggurat
or the Needle, and fills it in the endgame.

The tree is called **the Bloodline** here (inherent, and it leads to the
Blood Moon), and its currency **souls**. Both names are proposals (Q1).

## Words used here

- **Bloodline**: the perk tree. One per character.
- **Perk**: a node of the tree with ranks from 0 to its top, bought one at a
  time and never taken back (`PerkId`).
- **Keystone**: a one-rank perk that answers one of the final boss's phases
  ([final-boss.md](final-boss.md), F11).
- **Capstone**: a one-rank perk at the top of a branch, opened by two
  perks below it.
- **Souls**: what perks are bought with. Every kill gives some, steeply more
  the deeper it is (B5).
- **Demon**: an enemy kind (`kin: 'demon'`). Perks act against demons only.

## Requirements

### What a perk is

- **B1 (Must)** A perk is a permanent bonus to the climber **against
  demons**, bought in ranks. Ranks are kept in the climber (`c.perks`, by
  `PerkId`), are never lost on a fall or when points are moved, and can
  never be sold back.
- **B2 (Must)** **Perks change nothing outside a fight with a demon.** No
  perk touches `heroStats`, levels, experience, gold, drops, the rift or
  time away. Since towers I to V hold no demons, a climber with every perk
  plays every tower exactly as one with none. A test holds this: the same
  seeds, the same journeys and forecasts, with the Bloodline empty and full.
- **B3 (Must)** Perks belong to one character and are paid with that
  character's own souls. Nothing is shared with another character.
- **B4 (Must)** Perks are kept into the Blood Moon, whatever that spec
  resets (the owner, 2026-12-08). The Blood Moon spec builds on them; it
  may add perks to the tree, never take ranks away.

### Souls

- **B5 (Must)** Every kill gives souls:
  `SOUL_BASE × SOUL_GROWTH^(depth − SOUL_ANCHOR)`, times `SOUL_ELITE` for an
  elite and `SOUL_BOSS` for a boss. `SOUL_ANCHOR` is the depth where a kill
  gives `SOUL_BASE` (default the Needle's top, depth 49) and `SOUL_GROWTH`
  is steep (default 1.3 a depth). Souls are kept as a fraction and shown
  whole. At the defaults a kill gives:

  | Where | Depth | Souls a kill |
  | --- | --- | --- |
  | the Spire's top | 12 | 0.00006 |
  | the Fangs' top | 20 | 0.0005 |
  | the Beacon's top | 30 | 0.007 |
  | the Ziggurat's top | 39 | 0.07 |
  | the Needle's middle | 44 | 0.27 |
  | the Needle's top | 49 | 1 |

  So the early towers give almost nothing, the later ones a trickle, and
  the Needle the stream: "scaled at a much higher floor". Farming the Needle
  is the endgame's grind, and it is also where the last gear ranks come
  from.
- **B6 (Must)** A final-boss attempt gives souls for the share of its health
  taken ([final-boss.md](final-boss.md), F5).
- **B7 (Must)** Souls are earned through `earn` (`src/game/away.ts`), so time
  away pays them at the same rate as experience and gold.
- **B8 (Must)** Wisdom and luck do not add to souls, and no perk does: a
  perk that paid out more of what it is bought with would feed on itself.
- **B9 (Should)** The rift does not crave souls. They are the Bloodline's
  alone.

### What a rank costs

- **B10 (Must)** Every rank of every perk costs souls, and the price grows
  with the number of ranks bought **anywhere in the tree**:
  `PERK_BASE × PERK_GROWTH^(ranks bought)`. So the order a player buys in
  changes what they have first, never what the whole tree costs, and no
  branch is a cheap shortcut. At the proposed defaults (`PERK_BASE` 40,
  `PERK_GROWTH` 1.09, 54 ranks):

  | Ranks bought | Next costs | Spent so far |
  | --- | --- | --- |
  | 0 | 40 | 0 |
  | 10 | 95 | 609 |
  | 20 | 224 | 2,050 |
  | 30 | 531 | 5,455 |
  | 40 | 1,256 | 13,518 |
  | 53 (the last) | 3,852 | 46,207 in all |

  These show the shape; B21 sets the size.
- **B11 (Must)** It is a lot, sized in real nights, not hours: the bot
  fills the tree in about the endgame's target, counted with the warps it
  readies ([endgame.md](endgame.md), Q1; [time-magic.md](time-magic.md)).
  The first rank lands before the Needle is cleared, and the boss's first
  win needs most of the tree, not all of it.
- **B12 (Must)** Every perk number is a dial: `SOUL_*` and `PERK_*` scalars
  in a new `src/game/data/perks.ts` with its own `PERK_DIALS`, gathered into
  `SCALAR_DIALS` (family `'perk'`), and each perk's step as a `perk.<id>`
  dial in `tuning.ts`. The dials page shows the souls a kill gives at each
  depth and the price of every rank.

### The tree

- **B13 (Must)** The tree is data (`PERKS`, keyed by `PerkId`): each perk
  has a name, a branch, a top rank, what each rank does, the perks it
  needs, and for a keystone the phase it answers. A perk opens when a perk
  it needs has a rank (a capstone needs both). The proposal, three branches
  from one root (mockup frame 4):

  | Perk | Branch | Ranks | Each rank (against demons) | Needs |
  | --- | --- | --- | --- | --- |
  | Awakened Blood | root | 1 | demons take 2% more damage from you | — |
  | Demonbane | Bane | 10 | they take 1% more damage | the root |
  | Sundering | Bane | 5 | your hits ignore 3% of their armor | Demonbane |
  | Hexbreaker | Bane | 3 | your skills come back 3% sooner | Demonbane |
  | Rending Light | Bane, keystone | 1 | each hit stops their mending for 2 s (phase 3) | Sundering |
  | Moonpiercer | Bane, capstone | 1 | your crits on them deal triple, not double | Rending Light and Hexbreaker |
  | Hellward | Ward | 10 | they hit you 1% softer | the root |
  | Unshaken | Ward, keystone | 1 | their blows no longer stun you (phase 1) | Hellward |
  | Thick Blood | Ward | 5 | their poison stacks 6% lower | Hellward |
  | Clean Blood | Ward, keystone | 1 | their poison stacks half as high (phase 2) | Thick Blood |
  | Last Vigil | Ward, capstone | 1 | once a fight, a blow that would fell you leaves 1 health and a 2 s ward | Unshaken and Clean Blood |
  | Patience | Rite | 5 | the final boss enrages 4% later | the root |
  | Steady Heart | Rite | 3 | their tipping moves your stats 15% less | Patience |
  | Iron Breath | Rite | 5 | fury builds 5% slower against them | Patience |
  | Unweighed | Rite, keystone | 1 | they can no longer tip your stats (phase 4) | Steady Heart |
  | Stillness | Rite, keystone | 1 | their echoed blows land at half strength (phase 5) | Iron Breath |

  54 ranks in all. Each perk raises one thing, so the stats' roles stay
  sharp (`CLAUDE.md`, "Stats"); none adds a stat.
- **B14 (Must)** Until the Needle is cleared the keystones say they answer
  "something above the Needle", so the tree does not give the boss away
  ([final-boss.md](final-boss.md), F1).

### Where it shows and how it plays

- **B15 (Must)** The Bloodline is a page of the Upgrades window, beside
  Character, Skills, Gear and the Timewarp (`CLAUDE.md`: "A new upgrade
  system is a page there"). It shows the tree, the souls held and what
  they come in at now, and the next rank's price. Choosing a perk shows its
  rank, what it does now and at the next rank in words, the phase a
  keystone answers, the price, and a Buy button with the reason it cannot
  be bought from the game (`perkProblem`), never worked out again in the UI.
  A line says perks act against demons only.
- **B16 (Must)** The page appears in the menu once the character first
  holds enough souls for the first rank (a toast says so), so it arrives
  during the climb as a discovery, not as an empty page (`docs/ui-audit.md`
  N6). See Q3.
- **B17 (Must)** Meditation weighs a perk rank as an `Upgrade` kind
  (`upgradesOf`, `imagine`, `costOf`, `waitFor`), and `imagine` must equal
  buying it (the existing test pattern). Under the boss goal only
  ([final-boss.md](final-boss.md), F19): under deeper, XP and gold a perk
  changes nothing (B2), so it is left out rather than weighed. A
  **souls a minute** goal (`Goal` gains `'souls'`) picks the tower and
  build to grind in, as the gold goal does.
- **B18 (Must)** The page never recommends a perk or ranks them against
  each other (`CLAUDE.md`, "Gear": no score, no pick-best). Meditation is
  the one place that weighs them.
- **B19 (Must)** The bot buys the tree in its own order (`BOT_PERKS` in
  `bot.ts`, keystones first along each branch) whenever it can pay, and
  after the Needle it farms the Needle's top for souls and the last gear
  ranks. `npm run balance` reports, per class, the souls held at each
  tower's clear, the minutes from the Needle's clear to each keystone and to
  the full tree, and checks B2 (tower times unchanged with the tree full).
- **B20 (Should)** Buying a rank has a sound and a toast from the existing
  purchase recipes; a keystone gets a one-time milestone on the gate card.
  A rank that can be paid counts in the Upgrades button's `chores()`.

### Measuring

- **B21 (Must)** Measure before settling prices. The bot plays every class
  through every tower and then farms the Needle on 12 seeds, tallying souls
  per minute at each tower and from attempts. `SOUL_*` and `PERK_*` are set
  from those tallies so that the first rank comes before the Needle's
  clear and the tree fills in the endgame's target. Write the tallies and the
  chosen values here. This is done **after** the drop and resource
  rebalance ([endgame.md](endgame.md), step 7), since that pass moves how
  fast the bot reaches the Needle.

### Simulation, saves and tools

- **B22 (Must)** Save: `c.perks: Readonly<Record<string, number>>` and
  `c.souls: number`, empty and 0 for a new climber. Raise `SAVE_VERSION`
  (15 to 16 today); `migrateSave` adds them. `c.perks` is replaced, never
  changed in place.
- **B23 (Must)** Perks act in combat, not in stats: `combat.ts` asks
  `perkVs(c, enemy)` (in `perks.ts`) for its bonuses when the enemy is a
  demon. `heroStats` and its cache are untouched, so the stats the UI shows
  for a tower are right with no rule passed.
- **B24 (Must)** Everything stays plain data and seeded. Perks draw no luck
  (Last Vigil is a fixed once a fight), so forecasts need nothing beyond
  reading the new fields.
- **B25 (Must)** Content tables are keyed by `PerkId`, so a missing entry
  does not compile. Each perk has an icon in `sprites.ts`, checked in
  `content.test.ts`.

## Where it goes in the code

Follows the layers in `docs/refactoring.md`. `src/architecture.test.ts`
must still pass.

| Part | Place |
| --- | --- |
| `PerkId`, `PERKS` (name, branch, ranks, effect, needs, keystone), `SOUL_*`, `PERK_*` dials | new `src/game/data/perks.ts`, passed on by `data.ts` |
| `soulsFor(depth, kind)`, `perkPrice`, `perkOpen`, `perkProblem`, `buyPerk`, `perkVs`, `hasKeystone` | new `src/game/perks.ts`, after `gear.ts` and before `stats.ts` in the layer order (add it to `architecture.test.ts`, `CLAUDE.md` and `docs/refactoring.md`) |
| souls on a kill and on an attempt | `combat.ts` (kills, through `earn`), `run.ts` (attempts) |
| the bonuses in a demon fight | `combat.ts` (reads `perkVs`) |
| `perks`, `souls` on `Character`, the migration | `types.ts`, `save.ts` |
| passed on to the UI | `sim.ts` |
| the page | new `src/ui/UpgradesBloodline.tsx`, a menu entry in `Upgrades.tsx`, a place in `src/store/usage.ts` |
| meditation | an `Upgrade` kind in `src/game/upgrades.ts` / `optimize.ts`, the goals, their words in `Meditation.tsx` |
| the bot and the report | `bot.ts` (`BOT_PERKS`, the grind), `progression.ts` (the report, B2's check) |
| dials page | `src/dials/` (souls by depth, price by rank) |

## Checks that prove it works

- Unit tests (`src/game/perks.test.ts`): a perk opens only when a perk it
  needs has a rank (a capstone, both); a rank costs exactly `perkPrice`,
  whichever perk it is; nothing buys past a perk's top; `perkProblem` names
  what is short; souls a kill follow B5 at every depth.
- B2: a journey through every tower on 3 seeds per class plays the same,
  event for event, with the tree empty and full; so do forecasts.
- `migrateSave` turns a version-15 save into one with no perks and no souls,
  and leaves a version-16 save unchanged.
- Meditation: `imagine` of a perk rank equals buying it; under the depth,
  XP and gold goals no perk row appears.
- `content.test.ts`: every `PerkId` has an icon and an entry in every table.
- `npm run balance -- --compare before.json`: tower times unchanged; the new
  endgame lines show every class filling the tree.
- `npm test`, `npm run typecheck`, `npm run lint` (with `npm run index` for
  the new files), `npm run build`, then play it in `npm run preview` with a
  save at the Needle: buy a rank and watch the boss's forecast move and the
  tower's stay put.
- When done: `README.md` gets a **Bloodline** paragraph under "How it
  plays", and `CLAUDE.md` a convention (demons only, souls through `earn`,
  one price curve for the whole tree, perks in combat not in stats). This
  spec moves to Done.

## What to invest: the options weighed

The owner asked for help choosing what perks are bought with. The
recommendation is souls (B5); the others, for the record:

| Currency | For | Against |
| --- | --- | --- |
| **Souls** from every kill, steep by depth (recommended) | Earned through the whole climb but only really from the Needle on, as asked. Its own resource, so the coming drop and resource rebalance cannot break the tree, and the tree cannot starve gear. One number to tune the whole grind (`SOUL_GROWTH`). Fits demons and the Blood Moon. | One more thing to show. Does not soak up the materials that pile up today. |
| Each tower's materials (the 2026-12-07 draft) | Uses what piles up; "which tower to farm" becomes the choice. | Competes with gear for the same stock, so buying a perk during the climb would slow the climb; ties the tree to the drop tables just as they are about to be rebalanced. |
| Experience past the level cap | No new resource; a reason to keep wisdom. | The cap is far off for most of the climb, so the tree would open late; and experience already pays for levels and training. |
| Only from final-boss attempts | Ties the grind to the boss. | Nothing during the climb, against the owner's wish; repeating a fight you lose is a poor loop. |
| Gold | Simple. | Gold already buys training and gear; a gold sink this deep would leave the climb short. |

A middle way, if the material piles need a sink: keystones could also take
a few of each tower's boss drops (one tower each). Q2.

## Settled by the owner

- 2026-12-07: nothing is shared between characters: each grows its own
  Bloodline.
- 2026-12-08: perks are a **tree** that can be invested in during the climb,
  with a significant cost scaled at a much higher floor and a steep curve.
- 2026-12-08: perks are inherent to the character, not stats or skills;
  permanent; they carry into the Blood Moon ("demons take 1%, 2%, … more
  damage") and do not significantly help the current towers.
- 2026-12-08: the tree unlocks what helps beat the final boss.

(The 2026-12-07 draft's one perk per tower, paid in its tower's materials
and multiplying a stat, is replaced by this.)

## Open questions for the owner

- **Q1. Names: the Bloodline and souls?** *Recommendation:* yes; both fit
  the Blood Moon and demons.
- **Q2. Souls alone, or keystones also take boss drops?** *Recommendation:*
  souls alone for now. Decide after the economy pass shows what still piles
  up.
- **Q3. When does the page appear?** *Recommendation:* once the first rank
  can be paid (B16). The alternative is from the start, locked, which shows
  the long-term goal but is an empty page for most of the climb.
- **Q4. Zero help in towers I to V, or a little?** The owner said "not
  significantly". *Recommendation:* zero (B2): it keeps the pacing test and
  tower tuning entirely apart from the tree, which the coming rebalance
  needs. If the tree should feel useful earlier, the answer is a few demons
  as rare visitors in the Needle, not perks that help everywhere.
- **Q5. Can ranks be refunded?** *Recommendation:* no, as skills. One price
  curve for the whole tree means the order never wastes souls, only time.

## Progress log

- 2026-12-07: first draft, perks as a general sink for spare materials.
- 2026-12-07: reworked for the endgame: opened by the Needle, one perk per
  tower, a top rank, seals for the final boss. Nothing built.
- 2026-12-07: per character throughout (needs character-progress.md first).
- 2026-12-07: sized in nights at 4x (a week), not 7 hours at 1x.
- 2026-12-07: the timewarp comes first and competes for the same stock.
- 2026-12-08: rewritten from the owner's new direction: a tree (the
  Bloodline) bought with souls earned through the whole climb and scaled at
  the Needle's top, acting against demons only, so it changes no tower;
  keystones answer the final boss's phases; kept into the Blood Moon.
  Mockup in `docs/designs/final-boss/`. Nothing built.
