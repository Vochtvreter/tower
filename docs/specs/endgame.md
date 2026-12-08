# The endgame: from the last tower to the Blood Moon

**Status: Draft** (the owner's direction, 2026-12-07, and 2026-12-08 for
the Bloodline and the face-off; details in the specs named below)

The shape of the game's first cycle ("prestige 0"), from the first climb to
the first Blood Moon. This page says what comes in which order and why. Each
part has its own spec with the requirements.

## The goals of prestige 0

1. **Beat all five towers.** This is the game as it is now: climb, buy
   levels, skills and gear, and clear the Spire, the Fangs, the Beacon, the
   Ziggurat and the Needle.
2. **Beat the final boss.** It shows itself once the Needle is cleared. It
   can be attempted any time after that, as often as the player likes, but
   it cannot be beaten without a fully upgraded climber and the Bloodline.

Between the two lies the **grind**. Once every tower is cleared, the player
maxes out the climber: the last gear ranks, and the **Bloodline**, a tree of
perks bought with **souls** ([perks.md](perks.md)). Souls come from every
kill, steeply more the deeper it is, so the tree is found during the climb
and filled after the Needle. Perks act against **demons** only, and no
monster in towers I to V is one: they never help the towers, only the final
boss (a demon) and the Blood Moon after it, into which they carry. The
choosing lives in the order the tree is bought in, and its keystones answer
the boss's five phases.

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
| The Bloodline (perks) | [perks.md](perks.md) | souls from the first kill; the page once a rank can be paid |
| The final boss and its face-off | [final-boss.md](final-boss.md) | the Needle is cleared |
| The economy pass (drops, resource gain, pacing) | not written yet; see step 7 below | after the boss's mechanics exist |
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
3. **Souls and the Bloodline.** Demons as an enemy kind, souls on every
   kill (through `earn`), the tree's data, prices and page. They change no
   tower, and a test holds that from the first commit.
4. **The final boss's fight**: an attempt as a run of one room, the five
   phases on the tower rules' code, keystones, the enrage clock, the win
   and its record; forecasts learn it.
5. **Its art and the face-off**: sprite, rig, effects, sounds, arena, tune,
   and the cutscene at the level the owner picks.
6. **Meditation and the bot**: the boss goal and the souls goal; the bot
   grinds the tree and attempts the boss; `npm run balance` gains the
   endgame lines.
7. **The economy pass**: the owner's planned rebalance of item drops and
   resource gain, to fix the climb's pacing, done once the endgame exists so
   it is tuned against the whole of prestige 0. Towers first (drops, gear
   costs, gold), then the souls curve and perk prices (`perks.md`, B21) and
   the boss's numbers, sized to real nights. Souls are kept apart from the
   materials so this pass cannot break the tree.
8. **Blood Moon last**, from its own spec. Until then, beating the boss
   records the win and shows that the Blood Moon has begun, and nothing more.

## Rules that hold across all of it

- Nothing in the endgame changes the climb through towers I to V. The
  pacing test (`src/game/balance.test.ts`) and `npm run balance`'s tower
  times stay as they are: souls are earned during the climb, but perks act
  only against demons, and the boss opens after the Needle.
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
  - the first Bloodline ranks are already bought before the Needle falls,
    so the grind starts with progress;
  - each night brings a keystone or a good run of ranks, so each night has
    a clear target;
  - the night's choices are which branch of the tree to push and how much
    of the surplus to burn on speed instead ([perks.md](perks.md)). That is
    the choosing for an idle player;
  - the boss's first win is possible before the tree is full, around
    night 5 or 6 for a player who picks well
    ([final-boss.md](final-boss.md), F16).

  Perk prices and the boss's numbers are sized to this once the owner
  agrees on the number of nights and the rift's numbers are set.
- **Q2. Is the Blood Moon a reset (a prestige), or a new stage on top of
  the same climber?** Perks are kept either way (the owner, 2026-12-08). For
  the rest, it belongs in the Blood Moon spec. *Working assumption:*
  everything bought in prestige 0 is kept until that spec says otherwise.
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
- 2026-12-08: perks are a tree, invested in during the climb at a steep,
  late-scaled cost; they are the character's own, permanent, carry into the
  Blood Moon and do not help the current towers. The boss shows itself only
  after the Needle, opens with a face-off cutscene and counts in meditation.
  Item drops and resource gain get a rebalance pass later (step 7).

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
- 2026-12-08: the Bloodline (perks as a tree, bought with souls, against
  demons only), the face-off and the boss goal in meditation; the building
  order gains the economy pass. Mockups in `docs/designs/final-boss/`.
