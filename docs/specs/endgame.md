# The endgame: from the last tower to the Blood Moon

**Status: Building** (the Hunt and the boss are in the game since
2026-12-10; the owner's decisions of that day are folded in below).

The shape of the game's **first set**: five towers, the grind after them
and the final boss whose fall starts the Blood Moon. This page says what
comes in which order and why. Each part has its own spec with the
requirements.

## Nothing is reset (owner, 2026-12-10)

The Blood Moon is **not** a prestige. A character keeps everything through
it: levels, gear, gold, skills, perks, trophies and every tower cleared.
The game is planned as **five sets of five towers**, each set ending in a
final boss, and a character carries everything across all of them. Only
after tower 25 comes a new mechanic that asks for a **rebirth**, and its
reward is what opens tower 26. Nothing before that takes anything away.

- **Set one** is this page: the Spire to the Needle, the Hunt, the
  Unsealed.
- **Set two** is the **Blood Moon towers**, with the **Pentagram**
  unlocked (its stones and pacts as the owner's design page has them).
  It opens when the Unsealed falls.
- Sets three to five are not designed yet. Each takes about one and a
  half times as long as the one before ([pacing.md](pacing.md), L5).

So every number here is sized for a character who will go on, not start
over: what the Hunt gives is small and narrow on purpose (it acts against
the tainted only), since it is carried into set two with everything else.

## The goals of the first set

1. **Beat all five towers.** This is the game as it is now: climb, buy
   levels, skills and gear, and clear the Spire, the Fangs, the Beacon, the
   Ziggurat and the Needle.
2. **Beat the final boss.** It shows itself once the Needle is cleared. It
   can be attempted any time after that, as often as the player likes, but
   it is a ladder of five phases, and each needs its keystone from the
   Hunt: the first attempts end in the first phase, and each keystone
   carries the climber about one phase further.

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
  the summit, and they wake under a red moon with everything they had. The
  fall resets nothing; the world has changed, not the climber.

Between the two goals lies the **grind**: the last gear ranks, and the Hunt.
Perks act only against the tainted, who only appear in towers already
cleared, so they never help the climb through a new tower; they answer the
final boss's five phases, and like everything else they are kept into the
Blood Moon, where every moon-touched monster counts as tainted. The choosing lives in which monster
to hunt for which perk, and in the order the tree is bought in.

Beating the final boss starts the **Blood Moon**: the second set of five
towers, with the Pentagram, the stones and the pacts as its design has
them. It gets its own spec later.
(The Pentagram's locked page in the Upgrades window was removed on
2026-12-08, `docs/ui-audit.md` N6. It comes back with the Blood Moon.)

## The order, and why

```
towers I–V  ──►  the grind: gear to the top, the Hunt  ──►  final boss  ──►  Blood Moon towers VI–X, the Pentagram
 (goal 1)          (the tainted, on a hunt)                    (goal 2)        (set two, later spec; nothing reset)
```

| Part | Spec | Opens when |
| --- | --- | --- |
| Progress per character | [character-progress.md](character-progress.md) | first: everything below is per character |
| Timewarp (speed is fed, not free) | [time-magic.md](time-magic.md) | from the start; a sink that runs through the whole game |
| The Hunt (perks, the tainted, trophies) | [perks.md](perks.md) | a hunt can be switched on at a cleared tower's gate; the page with the first trophy |
| The final boss and its face-off | [final-boss.md](final-boss.md) | the Needle is cleared |
| The economy pass (drops, resource gain, pacing) | not written yet; see step 7 below | after the boss's mechanics exist |
| Set two: the Blood Moon towers and the Pentagram | not written yet | the final boss is beaten |

## Building order

1. **Progress per character** ([character-progress.md](character-progress.md)).
   Today tower progress and gold are shared by the whole save; every goal
   here is a character's own, and later unlocks will ask for a character's
   progress (owner, 2026-12-10). **Not built yet**; the Hunt and the boss
   were built on the save as it is, and move with it.
2. **Timewarp** ([time-magic.md](time-magic.md)). 2x and 4x stop being
   free: the rift craves gold and materials, and its gauge readies warps
   of 4x. This sets what "a
   night" means in real play, so the endgame's length can be sized against
   it. It is also the sink that never runs dry, beside the perks.
3. **The tainted and the Hunt.** **Built.** Tainted monsters on a hunt in
   a cleared tower, their trophies, the tree's data, prices and page. They
   change no climb through a new tower.
4. **The final boss's fight**: **built**, as a ladder: an attempt is a
   run of one room, each of the five phases has a pressure only its
   keystone answers, and forecasts play it.
5. **Its art and the face-off**: sprite, rig, effects, sounds, arena, tune,
   and the cutscene at the level the owner picks.
6. **Meditation and the bot**: the boss goal and the trophies goal in
   meditation; the bot hunts, buys the tree and attempts the boss
   (**built**: `autohunt`, `node scripts/hunt.cjs`); `npm run balance`
   gains the endgame lines.
7. **The economy pass**: the owner's planned rebalance of item drops and
   resource gain, to fix the climb's pacing, done once the endgame exists so
   it is tuned against the whole of the first set. Towers first (drops, gear
   costs, gold), then the taint chances and perk prices (`perks.md`, P29)
   and the boss's numbers, sized to real nights. Trophies are kept apart
   from the materials so this pass cannot break the tree.
8. **Set two last**, from its own spec, written from the owner's design
   page with its reset taken out. Until then, beating the boss records the
   win and shows that the Blood Moon has begun, and nothing more.

## Rules that hold across all of it

- Nothing in the endgame changes the climb through towers I to V. The
  pacing test (`src/game/balance.test.ts`) and `npm run balance`'s tower
  times stay as they are: the tainted only appear in towers already
  cleared and only on a hunt the player switches on, perks act only
  against them, and the boss opens after the Needle.
- Every goal is a **character's**: each character clears its own towers,
  maxes its own perks and beats the boss itself. Nothing is shared between
  characters (owner, 2026-12-07). Only the account record
  (`save.cleared`, [character-progress.md](character-progress.md), C8)
  counts across them. Later stages unlock from clears on several characters
  ("beat the final boss with two classes").
- Everything is in the simulation, seeded and plain data, so forecasts,
  meditation and the bot play it like the rest (`CLAUDE.md`, "Conventions").
- The endgame's length is a target the bot measures, not a feel
  (`node scripts/hunt.cjs`). **The grind rule** (owner, 2026-12-10: about 25
  earning hours is fine, "but there needs to be stuff to do"): something to
  buy or reach about every 20 minutes, and a new phase of the boss about
  every 5 hours, counting perk ranks, the last gear ranks, levels, skill
  points, boss phases and hunts cleared. Where the bot cannot hit that, the
  grind is made shorter, not thinner.
- **Nothing is ever taken back** before tower 25: no reset, no refund, no
  loss on a fall.

## Open questions for the owner

- **Q5. The Blood Moon cutscene moves.** The design page plays it after the
  Needle's first clear; with the final boss between, it plays after the
  boss's win ([final-boss.md](final-boss.md), F22). *Recommendation:* yes.
- **Q3. Which character's win starts the Blood Moon?** Each character
  has its own progression (owner, 2026-12-10), so the recommendation
  stands: each character's win opens set two for that character. Still to
  confirm once [character-progress.md](character-progress.md) is built.
- **Q6. What does the rebirth after tower 25 keep?** Far off, and nothing
  built depends on it yet. It is written down so that no earlier system
  assumes a reset.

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

- 2026-12-10: **the Blood Moon does not reset characters.** Everything is
  carried across five sets of five towers; a rebirth comes only after
  tower 25, and its reward is needed for tower 26. Set two is the Blood
  Moon towers with the Pentagram unlocked. Each character has its own
  progression, because later unlocks will require it.
- 2026-12-10: the tainted appear only on a hunt switched on at a cleared
  tower's gate. The boss is named **the Unsealed** (the owner left the name
  to pick). The face-off is the medium one. Luck does not raise the taint
  chances, and perk ranks are not refunded.
- 2026-12-10: the grind from the Needle to the boss may take about 25
  earning hours, with things to do all the way (the grind rule above).
- 2026-12-11 (playtest round 4, balance T9): for now, beating the final
  boss is the end of the game. Nothing to spend experience, gold or
  materials on after the win is built or planned yet (Leo held 120M
  experience and 53M gold with nothing to buy); the Blood Moon's towers
  come later.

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
- 2026-12-10: rewritten for the owner's decisions of the day: no reset at
  the Blood Moon, five sets of five towers, set two named, the grind rule.
  Q1 (the grind's length) and Q2 (the Blood Moon as a reset) are settled
  and gone from the open questions; Q4 was answered by the pacing work.
  The boss is a ladder now and the bot hunts: the boss falls after 20 to 24
  game hours for both classes ([final-boss.md](final-boss.md)).
