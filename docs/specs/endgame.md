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

Beating the final boss starts the **Blood Moon**. The Pentagram belongs to
that stage and gets its own spec later. (Its locked page in the Upgrades
window was removed on 2026-12-08, `docs/ui-audit.md` N6: an empty page for a
system that did not exist yet. It comes back with the Blood Moon.)

## The order, and why

```
towers I–V  ──►  the grind: gear to the top, perks  ──►  final boss  ──►  Blood Moon ─► Pentagram
 (goal 1)          (opens when the Needle is cleared)       (goal 2)        (later spec)
```

| Part | Spec | Opens when |
| --- | --- | --- |
| Progress per character | [character-progress.md](character-progress.md) | first: everything below is per character |
| Timewarp (speed is fed, not free) | [time-magic.md](time-magic.md) | from the start; a sink that runs through the whole game |
| Perks | [perks.md](perks.md) | the Needle is cleared |
| The final boss | [final-boss.md](final-boss.md) | the Needle is cleared |
| Blood Moon and the Pentagram | not written yet | the final boss is beaten |

## Building order

1. **Progress per character** ([character-progress.md](character-progress.md)).
   Today tower progress and gold are shared by the whole save; every goal
   here is a character's own, so that move comes first.
2. **Timewarp** ([time-magic.md](time-magic.md)). 2x and 4x stop being
   free: the rift craves gold and materials, and its gauge readies warps
   of 4x. This sets what "a
   night" means in real play, so the endgame's length can be sized against
   it. It is also the sink that never runs dry, beside the perks.
3. **Perks next.** They work without the boss: an endgame sink for the
   materials and gold that pile up (`ISSUES.md`, "Where each resource runs
   short"). The bot learns to farm for them here.
4. **The final boss after them**, tuned against climbers with and without perks.
   Its numbers can only be set once perks exist.
5. **Blood Moon last**, from its own spec. Until then, beating the boss
   records the win and shows that the Blood Moon has begun, and nothing more.

## Rules that hold across all of it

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

- **Q1. How long should the grind take?** It is measured in **real
  nights**, not hours at 1x. A tab left open keeps climbing in the
  background, so a night is about 8 hours of play. With speed free, a night
  at 4x was about 32 hours at 1x, more than the bot's whole climb through
  towers I to V (about 23 hours at 1x). With the timewarp
  ([time-magic.md](time-magic.md)) a night is 8 hours at 1x plus whatever
  warps the character has readied. `npm run balance` reports the real
  time with the warps the bot readies (time-magic R17), and the
  endgame is sized against that. *Recommendation:* the bot goes from
  clearing the Needle to beating the final boss in about **a week of
  nights** of real time:
  - the first perk ranks land in the first evening, so the grind starts
    with progress;
  - maxing a perk takes one to two nights, so each night has a clear target;
  - the night's choices are which tower to leave farming (which perk it
    feeds, one tower per perk, [perks.md](perks.md)) and how much of the
    surplus to burn on speed instead. That is the min-maxing for an idle
    player;
  - the boss's first win is possible before every perk is maxed, around
    night 5 or 6 for a player who picks well
    ([final-boss.md](final-boss.md), F9).

  Perk prices and the boss's numbers are sized to this once the owner
  agrees on the number of nights and the rift's numbers are set.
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
- **Q4. The towers were one night too.** The bot climbs all five in about
  23 hours at 1x, about 6 at a free 4x. The timewarp answers that: 4x has to
  be earned. Whether the towers' real-time length is then right is for
  the owner to check once the rift's numbers are set (see `ISSUES.md`).

## Settled by the owner

- 2026-12-07: progress is not shared between characters; later stages
  unlock from clears on several characters.

- 2026-12-09: four more sets of five towers are planned, each with its own
  final boss and each bringing new mechanics; these five towers are the
  beginning. How the later sets sit beside the Blood Moon is not said yet
  ([pacing.md](pacing.md), Q7, which also restates Q1's nights as earning
  hours: a night away is three since the away rule).

## Progress log

- 2026-12-07: written from the owner's direction (perks lead to a final boss
  after tower V; beating it starts the Blood Moon, where the Pentagram
  lives). Nothing built.
- 2026-12-07: progress made per character (owner); its own spec added as
  step 0.
- 2026-12-07: grind length restated in nights at 4x. The owner pointed out
  that 7 hours is one overnight idle session.
- 2026-12-07: timewarp added (owner): 2x and 4x are earned with gold and
  materials. It is built before perks, and the endgame's real time is sized
  with it.
- 2026-12-07: the timewarp became the rift's craving gauge (owner); see
  time-magic.md and its canvas.
