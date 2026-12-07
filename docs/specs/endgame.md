# The endgame: from the last tower to the Blood Moon

**Status: Draft** (the owner's direction, 2026-12-07; details in the specs
named below)

The shape of the game's first cycle ("prestige 0"), from the first climb to
the first Blood Moon. This page says what comes in which order and why. Each
part has its own spec with the requirements.

## The goals of prestige 0

1. **Beat all five towers.** This is the game as it is now: climb, buy
   levels, skills and gear, and clear the Spire, the Fangs, the Beacon, the
   Ziggurat and the Needle.
2. **Beat the final boss.** It opens once the Needle is cleared. It can be
   attempted any time after that, as often as the player likes, but it
   cannot be beaten without perks.

Between the two lies the **grind**. Once every tower is cleared, the player
maxes out the climber: the last gear ranks, and the **perks**. Perks are
permanent buffs bought with large amounts of materials and gold. Each perk
is paid mostly in one tower's materials, so choosing which perk to push next
means choosing which tower to farm. That is where the min-maxing lives. The
perks' buffs, and what a maxed perk unlocks, are what make the final boss
beatable.

Beating the final boss starts the **Blood Moon**. The Pentagram (its page
is already in the Upgrades window, "Opens after your first Blood Moon")
belongs to that stage and gets its own spec later.

## The order, and why

```
towers I–V  ──►  the grind: gear to the top, perks  ──►  final boss  ──►  Blood Moon ─► Pentagram
 (goal 1)          (opens when the Needle is cleared)       (goal 2)        (later spec)
```

| Part | Spec | Opens when |
| --- | --- | --- |
| Progress per character | [character-progress.md](character-progress.md) | first: everything below is per character |
| Perks | [perks.md](perks.md) | the Needle is cleared |
| The final boss | [final-boss.md](final-boss.md) | the Needle is cleared |
| Blood Moon and the Pentagram | not written yet | the final boss is beaten |

## Building order

0. **Progress per character** ([character-progress.md](character-progress.md)).
   Today tower progress and gold are shared by the whole save; every goal
   here is a character's own, so that move comes first.
1. **Perks next.** They work without the boss: an endgame sink for the
   materials and gold that pile up (`ISSUES.md`, "Where each resource runs
   short"). The bot learns to farm for them here.
2. **The final boss after them**, tuned against climbers with and without perks.
   Its numbers can only be set once perks exist.
3. **Blood Moon last**, from its own spec. Until then, beating the boss
   records the win and shows that the Blood Moon has begun, and nothing more.

## Rules that hold across all three

- Nothing in the endgame changes the climb through towers I to V. The
  pacing test (`src/game/balance.test.ts`) and `npm run balance`'s tower
  times stay as they are, because perks and the boss only open after the
  Needle.
- Every goal is a **character's**: each character clears its own towers,
  maxes its own perks and beats the boss itself. Nothing is shared between
  characters (owner, 2026-12-07). Only the account record
  (`save.cleared`, [character-progress.md](character-progress.md), C8)
  counts across them. Later stages unlock from clears on several characters
  ("beat the final boss with two classes").
- Everything is in the simulation, seeded and plain data, so forecasts,
  meditation and the bot play it like the rest (`CLAUDE.md`, "Conventions").
- The endgame's length is a target the bot measures, not a feel. See Q1.

## Open questions for the owner

- **Q1. How long should the grind take?** *Recommendation:* the bot should
  go from clearing the Needle to beating the final boss in about as long as
  it took to climb the Needle (currently about 7 hours at 1x, per
  `ISSUES.md`'s pacing figures). Per-perk costs and the boss's numbers are
  then sized to hit that. A player who min-maxes gets there sooner.
- **Q2. Is the Blood Moon a reset (a prestige), or a new stage on top of
  the same climber?** This decides whether perks survive it. It belongs in
  the Blood Moon spec, but perks and the boss should not assume an answer.
  *Working assumption:* everything bought in prestige 0 is kept until that
  spec says otherwise.
- **Q3. Which character's win starts the Blood Moon?** Each character
  beats the boss on its own. Does the first win by any character start the
  Blood Moon for the account, or does each character have its own Blood
  Moon? *Recommendation:* each character's win starts its own, and the
  Blood Moon spec decides what the account gets from wins on several
  characters.

## Settled by the owner

- 2026-12-07: progress is not shared between characters; later stages
  unlock from clears on several characters.

## Progress log

- 2026-12-07: written from the owner's direction (perks lead to a final boss
  after tower V; beating it starts the Blood Moon, where the Pentagram
  lives). Nothing built.
- 2026-12-07: progress made per character (owner); its own spec added as
  step 0.
