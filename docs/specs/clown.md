# The Clown

Status: Done (2026-12-23). The lasting rules are in `CLAUDE.md` ("The secret
climber"); the `README.md` only says that the game keeps a secret. His balance
is for later (the owner's call, C9): what is off is in `ISSUES.md`.

Pippo the Clown: the fourth climber, and the game's one secret. The owner asked
for him on 2026-12-06 ("an easter egg [...] that allows you to unlock a "clown"
climber with silly looks animations but a fully fleshed out climb"). He was
built once on the game as it was then (skills in rows, item kinds, a shared
collection) and never merged; the game changed under him, and on 2026-12-22 the
owner asked for him to be built to fit today's. This spec says who he is now.
His art, moves, sounds and the peek come from that first build (commit
`1efea9e`).

If you play the game and would rather find him yourself, stop reading.

## Words

- **The peek**: the clown's head coming up over the bottom edge of the screen
  for a few seconds.
- **Found**: the player clicked him on a peek. Until then he is a **secret**.
- **Gag**: what his skills are called, as the Spellwright's are spells.

## Requirements

- **C1 (Must)** He is a secret. Until he is found, no screen shows, names or
  counts him: no card on the class select, no line of text, no mark. Whatever
  lists classes to the player asks `classesShown(save)`, never `CLASS_IDS`. The
  published dials page leaves him out for good (it knows no save). The code, the
  docs and a save's own text are not screens.
- **C2 (Must)** The only way to find him is the peek (the owner, 2026-12-06:
  "the clown should pop out his head somewhere at the bottom of the screen on
  very very very rare occasions. when clicked, it becomes permanently unlocked
  [...] that's the only way to unlock it"). While the player is there and the
  main screen is in view with nothing over it, a roll a minute brings one about
  once in eight hours (`PEEK_CHANCE`): weeks for someone who looks in a few
  minutes a day, and the owner keeps it that rare (2026-12-23). He looks round
  for seven seconds and ducks down again. Clicked, he leaps out whole in a shower
  of confetti, says who he is, takes a bow and falls over his own shoes (with
  less motion asked for he stands there and goes). The luck is the page's own
  (`Math.random`), never the simulation's.
- **C3 (Must)** Found is for good: `save.found` outlives "Reset all progress"
  and a save loaded in this one's place, and a damaged save never locks the
  player out of a clown who has climbed. The save's version went up with him
  (25): a page from before him, still open or kept by the browser, leaves such a
  save alone instead of dropping him from it (but for one that slept while another
  took the game over: `ISSUES.md`). So he is never taken away by
  putting an older build back (every player would stand before a save it does not
  read), but by a `PEEK_CHANCE` of 0.
- **C4 (Must)** Found, he is a class like any other: his card is on the class
  select (which welcomes him the first time it opens), he starts at the first
  tower at level 1 with progress of his own, and he climbs all ten towers and
  faces both summits.
- **C5 (Must)** Slippery, not tough: health and armor near the Demon Hunter's,
  damage between his and the Knight's. He lives by the blows that miss him.
  (His numbers do not keep to it from the Beacon on: `ISSUES.md`.)
- **C6 (Must)** Three pieces, each with four looks after the plain one, and
  seven lines: the Squeaky Mallet (Bonk: power; Bounce: speed; Punchline: crit),
  the Bicycle Horn (Honk: his gags hit harder; Timing: they come back sooner)
  and the Baggy Suit (Stuffing: health; Patches: armor).
- **C7 (Must)** Five gags, all in use from level 1, and six alterations:

  | Gag | What it does | Alterations |
  | --- | --- | --- |
  | **Custard Pie** (timer) | A pie in the face. The enemy's next blow misses, never two in a row, and the cream sears, so the Beacon's sea cannot mend it. | *Encore*: a second pie half a second later. |
  | **Banana Peel** (timer) | The enemy slips and lies stunned, and takes more from everything while it is down. | *Seltzer Spray* (a move of its own): it gets up soaked, and slow. |
  | **Pratfall** (always) | One blow in so many sails over him as he trips over his own shoes, and his next gag that hits is a sure crit. | *Rubber Bones*: heavy blows land no harder than any other, and poison wears off twice as fast. |
  | **Take a Bow** (timer, once hurt) | Heals him, and even the enemy claps: its fury starts over. | *Applause*: every enemy that falls heals him. *Clown Car*: once a floor, the blow that would fell him is its cue: he piles back out of it. |
  | **Human Cannonball** (timer) | One big hit, which bowls over the pack behind too. | *Whoopee Cushion*: he lands on it, and so does the next blow, softened; the noise stuns the enemy. |

- **C8 (Must)** Silly to look at: art and motion as the other classes have, in
  both graphics styles, and every move a joke. A blow he falls out of the way of
  is a move he is seen to make (`shows` on the `SkillDef`), and custard and a
  slip show on the enemy. A blow that lands spins his head once round on his
  neck. He grins through all of it: his face is the same in every suit and every
  moon tier.
- **C9 (Must)** The balance bot plays him (`ORDER`, `BOT_SKILLS`) and every
  check that loops over the classes counts him. His balance is for later (the
  owner, 2026-12-06: "balance is not important for now, we will fix that
  later"): he is tuned as far as the tests ask, no check is loosened for him,
  and what is still off is in `ISSUES.md`.
- **C10 (Must)** Nothing about him changes how the other three play: no luck is
  drawn for them that was not drawn before, and no table of theirs moves.

## Rules he keeps

- A blow that misses him (custard, a pratfall) is turned aside as a Tumble is:
  never an enraged enemy's past its limit, nor a charged blow, and a final
  boss's phase does its own harm first. The cushion softens those too, as the
  Needle's glass shield does.
- Custard never turns two blows running, so however fast the pies come round,
  half of an enemy's blows still have to be met. (With one miss a pie and no such
  rule, a slow boss never touched him from the Beacon on.) Right after a miss the
  enemy finds him through the custard, which keeps for the blow after. A pie the
  Needle echoes only hits.
- A Pratfall is counted, not rolled (`run.trip`): with a roll, one climb in a
  few ran far past where he stood, and his floors came by luck. The count is
  the climb's and draws no luck.
- Custard sears as an Ember Glyph does, but never a final boss: its Tide is
  Rending Light's alone. Rubber Bones leaves its Venom alone.
- The Clown Car is the Last Stand's rule (`lastStand`): once a floor, shared by
  everything that can fell a climber. Everyone there stares at it, a pack to the
  last of it, whatever held them a moment ago.
- Encore's pie is his own doing, not an echo: it goes with the room when the first
  one wins it, and waits while the final boss's Toll holds him.
- What a gag says is what it does: the peel's own hit does not count the enemy as
  down, since it is what puts it there.
- A point in Health gives him 3% and one in Speed 4.2%, where the usual point is
  5% (`pointShare`): a bow heals a share of his health and his speed brings his
  gags round sooner, so at 5% every point in either beat any spread of them. The
  Character page says so, as it does for the Spellwright's armor. His health in
  the fights' table (`REAL_HEALTH`) makes up for it.
- His own numbers are in `SKILL_NUMBERS` and the class tables like everyone's.

## Seeing him on purpose

At those odds nobody can wait for him to look at a change. In development only
(`npm run dev`), set off on a climb and give the browser's console:

```js
const s = await import('/src/store.ts');
s.ui.peek = { at: performance.now(), x: 0.5, caught: false, acts: 0 }; s.notify();
```

He comes up as if the roll had been won, and a click finds him as ever. (The built
game's modules have no such names, so there the roll stays the only way, C2.)

## Calls made without the owner

- He is "he" (the owner's word on 2026-12-06: "his head").
- "Permanently" is read as outliving a progress reset too (C3).
- The eleven skills of his first build became five gags and six alterations,
  each kept. His nine items became three pieces.
- His figure is one of three that were drawn for him: the one with the largest
  face, which carries best at the room's size.
- His Upgrades art is on sheets of his own, so none of the owner-approved
  sheets changes; his Enhanced look follows the approved Forged II finish. The
  owner was sent pictures of him before he went to `main` and asked for no
  change, but the approval those sheets have does not cover him
  (`scripts/actor-art-runtime.ts`).
- The README says that the game keeps a secret, and nothing more.

## Open questions

None. (Q1, how rare the peek is, and Q2, whether he goes to `main` as he looks,
were answered by the owner on 2026-12-23: see C2 and the log.)

## Progress log

- 2026-12-22: `main` merged into the branch (826 commits); the first build taken
  out; this spec; the simulation (C4 to C7, C9) on today's tables.
- 2026-12-22: the secret (C1 to C3): the peek, being found, the class select's
  welcome, the save, and the dials page without him.
- 2026-12-22: his figure, motion, effects and sounds (C8), his Upgrades art and
  skill loops, and the terrace he meditates on (a whoopee cushion).
- 2026-12-22: `main` merged again as it moved; the other three climbers checked
  against it (forecasts, journeys and stepped climbs of one seed unchanged, C10).
- 2026-12-22: his second act measured and his blood bands sized (`BAND_SIZE`).
- 2026-12-22: five reviewers went over him (the secret, the page, the drawing,
  the rules, a player's hours up to both final bosses); what they found is
  mended. From it: custard never turns two blows running.
- 2026-12-22: tuned against the tests and the pacing function: his first act is in
  every band, with tables of his own for his health and hits in the fights and the
  smaller points above. `main` merged twice more, the other three climbers checked
  against it each time (C10). What is left of his balance, and what was not tried,
  is in `ISSUES.md`.
- 2026-12-22: four new reviewers over the first review's mends, the tuning and the
  fit with today's `main`, each checked by another; all they found was small and is
  mended (the drawing of a miss, a cushion used up out of view, a slip on the way in,
  the custard on one that falls, the map key under him on a short phone). `main`
  merged four times more, up to its room that plays nothing old when it comes back in
  view: forecasts, journeys and stepped climbs of the other three unchanged, and their
  room drawn the same pixel for pixel (C10).
- 2026-12-23: the owner keeps the peek as rare as it is (C2).
- 2026-12-23: `main` merged again (a room coming back into view plays nothing old). His
  gags keep to that rule: an enemy that slipped out of view lies there already, or is
  up again, with the custard on its face, and the cushion lies on the floor; none of it
  is played a second time. The other three are drawn the same pixel for pixel, in
  climbs that stay in the room and in climbs that leave it and come back (C10).
- 2026-12-23: four reviewers over that merge, each checked by another. What they found
  of his is mended: his welcome waits for the class select when the Blood Moon's rising
  comes in its place. Four rules of the page that no test noticed have one now, and
  what is `main`'s own is in `ISSUES.md`.
- 2026-12-23: `main` merged twice more (the plates beside a boss; every monster falls
  to the end, one that lies on his peel too), three reviewers over the first of them,
  each checked by another, and two over the second. From it: the save's version is
  raised for him (C3), and the stars over a boss that lies on his peel keep off the
  plate beside it. He went to `main` on the owner's word.
