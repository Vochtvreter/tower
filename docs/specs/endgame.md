# The endgame: from the last tower to the Blood Moon

**Status: Building** (first version of the Hunt and the boss, 2026-12-10).

The shape of the game's first cycle ("prestige 0"), from the first climb to
the first Blood Moon. This page says what comes in which order and why. Each
part has its own spec with the requirements.

## The goals of prestige 0

1. **Beat all five towers.** This is the game as it is now: climb, buy
   levels, skills and gear, and clear the Spire, the Fangs, the Beacon, the
   Ziggurat and the Needle.
2. **Beat the final boss.** It shows itself once the Needle is cleared. It
   can be attempted any time after that, as often as the player likes, but
   it cannot be beaten without a fully upgraded climber and the Hunt.

## The story

The owner's Blood Moon design (the "The Blood Moon" artifact, 2026-12-04)
is the reference for everything after the Needle: "When the Eclipse fell,
something beneath the five towers broke loose. Its power has soaked into
the moon and stained it red." The endgame fills in what comes before that:

- The five towers stand on the points of a pentagram, a **seal** over the
  thing beneath. Each tower's boss is a **warden**, and each clear breaks a
  point.
- Through every broken point the thing leaks up: the cleared towers'
  monsters start coming up **tainted**, and each kind drops its own
  **trophy**. The trophies buy the **Hunt**, a tree of perks: what the
  climber learns about the thing and its brood ([perks.md](perks.md)).
- When the Eclipse falls, the seal is broken everywhere, and the thing
  rises through the Needle to its summit: the **final boss**
  ([final-boss.md](final-boss.md)).
- When the thing falls, its power pours into the moon and stains it red,
  and the Blood Moon's own cutscene plays: the pulse throws the climber off
  the summit, and the fall is the reset.

Between the two goals lies the **grind**: the last gear ranks, and the Hunt.
Perks act only against the tainted, who only appear in towers already
cleared, so they never help the climb through a new tower; they answer the
final boss's five phases, and they carry into the Blood Moon, where every
moon-touched monster counts as tainted. The choosing lives in which monster
to hunt for which perk, and in the order the tree is bought in.

Beating the final boss starts the **Blood Moon**, with the Pentagram, the
stones and the pacts as its design has them; it gets its own spec later.
(The Pentagram's locked page in the Upgrades window was removed on
2026-12-08, `docs/ui-audit.md` N6. It comes back with the Blood Moon.)

## The order, and why

```
towers I–V  ──►  the grind: gear to the top, the Hunt  ──►  final boss  ──►  Blood Moon ─► Pentagram
 (goal 1)          (the tainted from the first clear)          (goal 2)        (later spec)
```

| Part | Spec | Opens when |
| --- | --- | --- |
| Progress per character | [character-progress.md](character-progress.md) | first: everything below is per character |
| Timewarp (speed is fed, not free) | [time-magic.md](time-magic.md) | from the start; a sink that runs through the whole game |
| The Hunt (perks, the tainted, trophies) | [perks.md](perks.md) | the tainted from a tower's clear; the page with the first trophy |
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
3. **The tainted and the Hunt.** Tainted monsters in cleared towers, their
   trophies, the tree's data, prices and page, hunting at the gate. They
   change no climb through a new tower, and a test holds that from the first
   commit.
4. **The final boss's fight**: an attempt as a run of one room, the five
   phases on the tower rules' code, keystones, the enrage clock, the win
   and its record; forecasts learn it.
5. **Its art and the face-off**: sprite, rig, effects, sounds, arena, tune,
   and the cutscene at the level the owner picks.
6. **Meditation and the bot**: the boss goal and the trophies goal; the bot
   hunts, buys the tree and attempts the boss; `npm run balance` gains the
   endgame lines.
7. **The economy pass**: the owner's planned rebalance of item drops and
   resource gain, to fix the climb's pacing, done once the endgame exists so
   it is tuned against the whole of prestige 0. Towers first (drops, gear
   costs, gold), then the taint chances and perk prices (`perks.md`, P29)
   and the boss's numbers, sized to real nights. Trophies are kept apart
   from the materials so this pass cannot break the tree.
8. **Blood Moon last**, from its own spec, written from the owner's design
   page. Until then, beating the boss records the win and shows that the
   Blood Moon has begun, and nothing more.

## Rules that hold across all of it

- Nothing in the endgame changes the climb through towers I to V. The
  pacing test (`src/game/balance.test.ts`) and `npm run balance`'s tower
  times stay as they are: the tainted only appear in towers already
  cleared, perks act only against them, and the boss opens after the
  Needle. (Farming a cleared tower meets the tainted, so the bot's farm
  trips are measured, `perks.md` P28.)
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
  - the first perk ranks are already bought before the Needle falls,
    so the grind starts with progress;
  - each night brings a keystone or a good run of ranks, so each night has
    a clear target;
  - the night's choices are which monster to hunt for which perk, whether
    to hunt or farm gear, and how much of the surplus to burn on speed
    instead ([perks.md](perks.md)). That is the choosing for an idle
    player;
  - the boss's first win is possible before the tree is full, around
    night 5 or 6 for a player who picks well
    ([final-boss.md](final-boss.md), F16).

  Perk prices and the boss's numbers are sized to this once the owner
  agrees on the number of nights and the rift's numbers are set.
- **Q2. The Blood Moon is a reset.** The owner's design page has it a true
  prestige: levels, gear, gold and tower clears start over; Moonsworn, the
  Pentagram, its stones and dust are kept. Perks are kept too (the owner,
  2026-12-08). Parts of that page predate the gear rework (item kinds, skill
  rows, save version 9) and are rewritten in its spec.
- **Q5. The Blood Moon cutscene moves.** The design page plays it after the
  Needle's first clear; with the final boss between, it plays after the
  boss's win ([final-boss.md](final-boss.md), F22). *Recommendation:* yes.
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
- 2026-12-08: the Bloodline (perks as a tree, bought with souls, against
  demons only), the face-off and the boss goal in meditation; the building
  order gains the economy pass. Mockups in `docs/designs/final-boss/`.
- 2026-12-08: the story set against the owner's Blood Moon design: the
  towers are a seal, the tainted leak through cleared towers and drop
  trophies, the Hunt is bought with them, the thing beneath is fought on the
  Needle's summit, and its win plays the Blood Moon cutscene.
- 2026-12-10: first version of the Hunt and the final boss built on the
  pacing branch (see the logs in [perks.md](perks.md) and
  [final-boss.md](final-boss.md)). The tainted come up only on a hunt the
  player switches on at a cleared tower's gate, so pacing is untouched.
  Prices and the boss are rough: the grind is not yet measured against L4.

