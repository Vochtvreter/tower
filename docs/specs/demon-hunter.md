# The Demon Hunter

Status: Building

The third climber, from the owner's design page "The Blood Moon"
(B17 and Q2 in `blood-moon.md`). The page drew him joining at the Blood Moon
with a skill tree in rows and a reset behind him; the owner has since ruled
that nothing resets (endgame.md), and the game's skills became five per class
with ranks and alterations. This spec says how he fits the game as it is now.

## Requirements

- **H1 (Must)** A third class, `hunter`: Corvin the Demon Hunter, with a Hand
  Crossbow (weapon), a Holy Cross (off hand) and a Hunter's Coat (armor), each
  with four looks, as the design page draws him (`CLASSES.hunter`).
- **H2 (Must)** He joins when the Blood Moon rises: once any climber has
  beaten the Unsealed (`classProblem` in `actions.ts`, asking `clearedBy` for
  the summit). Until then his card on the class select is dark under a red sky
  and its button says when he joins. Nothing is carried over to him: he
  starts at the first tower at level 1 like any climber (progress is each
  climber's own), and the moon is risen for him only once he beats the
  Unsealed himself (`moonRisen(c)`), like any climber.
- **H3 (Must)** The fastest climber, with health between the other two and
  little armor: he lives by ending fights. Base and growth in
  `CLASSES.hunter`; seven gear lines (draw, trigger, sights, relic, rosary,
  leather, studs) in `GEAR_LINES.hunter`.
- **H4 (Must)** Five skills, all fighting from level 1, each with one
  alteration, taken from the page's rows:
  - **Hallowed Bolt** (every third shot): a blessed bolt for more damage, more
    again against the unholy (`unholy`: the moon-touched, the tainted, and the
    pale towers' elites and bosses until his own Blood Moon has risen), and it sears,
    holding off the Beacon's mending as Ember Glyph does; under the Blood
    Moon it pierces the pack behind for 30% (`hallowedReach`; the page had
    60%). *Last Rites*: an
    ordinary enemy under a share of its health is killed outright; a boss
    takes double instead.
  - **Pinning Bolt** (timer): damage and a slow. *Flash of the Cross*: a stun
    instead of the slow.
  - **Hallowed Ground** (timer): blessed ground under him for a few seconds,
    taking a share off every blow. *Tumble*: on it, he may dodge a blow
    outright.
  - **Volley** (timer): five quick bolts. *Heartseeker*: one bolt for much
    more, sure to crit against an elite or a boss.
  - **Prayer Beads** (timer): heals him when hurt, like Second Wind. *Blood
    Tithe*: every hit heals him a little, more against the unholy.
- **H5 (Must)** Art and motion like the other two: Lantern sprite with looks,
  a rig with a pose for each move, an effect and a sound for each, icons,
  the Upgrades window's figure, pieces and nav icons
  (`scripts/upgrades-art/`), the meditation figure and ghost
  (`scripts/meditation-art/hunter.py`) and a loop of every move for the
  Skills page (`scripts/upgrades-art/loops.cjs`).
- **H6 (Must)** The balance bot plays him (`ORDER`, `BOT_SKILLS`) and
  `npm run balance` holds him to the same rules as the other two.
- **H7 (Should)** Brand of the Hunt (the page's sixth row) was left out: the
  game has five skills a class.

## Owner's calls

- Blood Moon round 2: the holy bonus (`hallowedHoly`, and Blood Tithe's
  `titheHoly`) also counts elites and bosses in the pale towers until that
  climber's own Blood Moon has risen (`moonRisen(c)`); before it, the bonus
  hardly ever counted. The final boss is left out (its numbers are its own,
  F16). Hallowed Bolt's text and the class card say it.

## Calls made without the owner

- He joins under the Blood Moon but starts at tower I, as the no-reset ruling
  leaves no other start that keeps progress each climber's own.
- The row-based tree became five skills and five alterations (above).
- Hallowed Bolt sears: without a way past the sea's mending the Beacon was a
  wall for him (21.9 game hours on the bot).

## Progress log

- 2026-12-12: built H1 to H6 in one step (the class, skills, art, sounds,
  bot, unlock). Paced with the tuning suite on 8 seeds and `npm run balance`
  (figures below).
- 2026-12-12: merged with the Pentagram and packs. `npm run balance`
  (12 seeds): no failures; the first five towers take him 120 / 197 / 310 /
  487 / 801 game minutes, 31.9 hours in all (Knight 35.1, Spellwright
  31.6); the 1.25x parity warnings are gone after his Fangs band went to
  3.4 and his Needle band to 2.85. Set two (`scripts/blood.cjs`, seed 1)
  first took him 21.2 hours against the Knight's 36.0: every blood monster
  is unholy, so his holy bonus counted on every blow. With the bonus at
  15% (was 50%), Blood Tithe's at 3% (was 7%), the pierce at 30% and his
  bands VI to X at 3.0, he takes 12.8 / 7.3 / 2.2 / 2.5 / 9.7 = 34.5
  hours. One seed: check on more once the moon moves are in.
- 2026-12-12: with the pacts merged in, set two takes him 7.0 / 6.5 / 4.1 /
  2.4 / 4.4 = 24.4 hours on seed 1 (the Knight 30.5, the Spellwright 35.6).
  Left for the pass on more seeds once the moon moves are in.
- 2026-12-12 (Blood Moon round 2): the holy bonus counts the pale towers'
  elites and bosses before his moon rises (owner's call, above). Set one with
  the bot (`scripts/tune.cjs run`, 12 seeds, medians): 2.00 / 3.28 / 5.17 /
  8.12 / 13.36 = 31.9 game hours before, 1.79 / 3.18 / 5.19 / 7.81 / 12.44 =
  30.4 after (the Knight 35.1 both); still each tower longer than the one
  before, and no floor outliers. Set two is unchanged: there every monster
  was unholy already.
