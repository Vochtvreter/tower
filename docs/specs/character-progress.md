# Progress belongs to each character

**Status: Built, waiting for the owner's go to merge** (the owner's direction, 2026-12-07; built 2026-12-10)

## Why

The owner wants every character's progress kept separate: what one climber
cleared, earned or unlocked does nothing for another. Later stages will then
**require clears on several characters** to open new things ("cleared the
final boss with two classes"), which only means something if each character
earned its own.

Today part of the progress is shared by the whole save:

| Shared now (`Save`) | What it is | Read in |
| --- | --- | --- |
| `towers` | each tower's best floor, cleared, last death | `run.ts`, `combat.ts`, `gear.ts`, `sim.ts`, `save.ts`, `bot.ts`, `TowerSelect.tsx`, `TowerView.tsx`, `UpgradesGear.tsx` (about 21 places) |
| `gold` | the gold held | `actions.ts`, `gear.ts`, `run.ts`, `combat.ts`, `upgrades.ts`, `forecast.ts`, `progression.ts`, `bot.ts`, `chores.ts`, `Upgrades.tsx`, `UpgradesGear.tsx`, `MainScreen.tsx` (about 26) |
| `towerId` | the tower the climber stands at | the store, the gate |
| `firsts` | one-time milestones celebrated | `milestones.ts` |

Already per character (`Character`): level, XP, points, skills, gear ranks
and tiers, materials. A second class's climber can now walk into the Needle
because the first one cleared the Ziggurat, and can spend the gold the first
one earned. This spec ends that.

## Words used here

- **Character**: one climber (`Character` in `save.chars`), today one per
  class. If the game ever allows two of one class, everything here still
  holds per character.
- **Account record**: what the save keeps about *all* characters together,
  for unlocks that count characters (C8). It is written from the
  characters' progress and is never spent or shared out.

## Requirements

- **C1 (Must)** Tower progress is per character: `c.towers` (best floor,
  cleared, last death for each tower) replaces `save.towers`. A tower opens
  for a character when *that character* has cleared the one before it
  (`requires`).
- **C2 (Must)** Gold is per character: `c.gold` replaces `save.gold`.
  Everything that pays or earns gold (training, gear ranks, perks, kill and
  floor rewards) uses the current character's.
- **C3 (Must)** The tower a character stands at is per character
  (`c.towerId`). Switching class puts you where that character was.
- **C4 (Must)** One-time milestones are per character where they celebrate
  a character's deed (first clear of a tower, first maxed perk, first
  final-boss win), so each character gets its own. Milestones about the
  account (the first Blood Moon) stay save-wide.
- **C5 (Must)** Nothing a character has can be moved to another, now or
  later, unless a later spec adds a deliberate way to do it.
- **C6 (Must)** Things that are the player's rather than a character's stay
  on the save: the seed, game speed, auto-climb, the climb count
  (`runCount`), the climb history (`climbs`, already tagged by class) and the
  settings.
- **C7 (Must)** Migration: raise `SAVE_VERSION`. Each character keeps what
  it earned itself (Q1, settled): `migrateSave` gives a character the towers
  its own materials, gear and climb history show it entered and cleared,
  never more than the save held. What nobody's things account for goes to
  the character being played, with the gold, so nothing a player can see is
  lost. A character that was never played starts fresh.
- **C8 (Must)** An **account record** on the save says, for each stage that
  can be cleared (each tower, the final boss), which characters have cleared
  it: `save.cleared: Record<stage, ClassId[]>`. The game keeps it in step
  when a character clears something (in `backAtGate` or the gate's clear
  logic), and it is never decremented. Later unlocks read it
  ("`cleared.final` has 2 classes"). One function asks it
  (`clearedBy(save, stage)`), so the rule has one owner.
- **C9 (Should)** The class-select screen shows each character's own
  progress (furthest tower, final boss beaten), so the player sees what
  each has earned.
- **C10 (Must)** Forecasts, meditation, the bot and `npm run balance` read
  the character's own towers and gold. The bot already plays one class at a
  time, so its figures should not change. `balance.test.ts` and the
  balance report's tower times must match before and after (this is a move
  of data, not a rule change).

## Where it goes in the code

| Part | Place |
| --- | --- |
| `towers`, `gold`, `towerId` on `Character`; `cleared` on `Save` | `types.ts` |
| new characters and the migration | `save.ts` (`freshChar` or its like, `migrateSave`) |
| every reader of `save.towers` / `save.gold` | the files listed above, through the current character (`hero(g)`) |
| `clearedBy` and keeping `cleared` | `save.ts` (or `run.ts`, where a clear is noticed), passed on by `sim.ts` |
| milestones | `src/milestones.ts`, split into the character's and the account's |
| class select | `src/ui/` class-select screen |

A reader that cannot see the character should be given it, rather than
reaching for `g.save` and guessing.

## Checks that prove it works

- A test: clearing a tower with one class does not open the next tower for
  the other, and gold earned by one is not there for the other.
- A test: `migrateSave` of a version-N save with shared progress gives each
  played character that progress and leaves an unplayed one fresh. A save
  already migrated is unchanged.
- A test: `save.cleared` gains a class when it clears a stage, and never
  loses one.
- The golden checks of `docs/refactoring.md` ("How a step is checked"): the
  bot's journeys and forecasts hash the same before and after, apart from
  where the data now lives.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and
  play it: switch class mid-game and see the other character's own towers
  and gold.
- When done: `CLAUDE.md` says progress is per character and the account
  record is the only thing that counts across them. `README.md`'s "How it
  plays" says so too.

## Settled by the owner

- 2026-12-07: progress is not shared between characters. Later stages will
  unlock from clears on several characters.
- 2026-12-10, Q1: in an old save each character keeps what it earned
  itself, worked out from its own gear, boss drops and climb history; the
  gold goes to the one being played. (A copy for every played character was
  built first and turned down: a level 3 second character stood in the
  second tower with all the gold and counted as having cleared the first.)

## Open questions for the owner

- **Q1 (settled 2026-12-10, see above). Existing saves: who gets the shared progress?** The save does not
  say which class cleared what. *Recommendation:* every character that has
  been played gets a copy of the towers and of the gold (C7). Nobody loses
  access, and the gold being copied once is a small gift. The other way is
  to give it all to the current class and start the rest fresh, which is
  cleaner but takes towers away from a class that may have cleared them.
- **Q2. Gold too, or only towers?** The owner said "progress". Gold is
  spent on the character, so it is assumed to be per character (C2).
  *Recommendation:* yes, per character.

## Progress log

- 2026-12-10: built on save version 19 (the spec was written against 14;
  pacing, the Hunt and the final boss came first). What it became:
  - C1 to C3: `gold`, `towers` and `towerId` are on `Character`; every
    reader goes through `hero(g)` or `charOf(save)`, or takes the climber
    (`bandsOpen(c)`, the rift's `gaugeWorth(c, mat)`).
  - Not in the spec, moved for the same reason: the hunt switch (`c.hunt`,
    a hunt needs the climber's own clear) and the away window (it counts
    the climber's own clears, so one climber's towers do not lengthen
    another's time away).
  - C4: every milestone there is today celebrates a climber's deed, so all
    of `firsts` moved to the climber. No account-wide milestone exists yet;
    the first Blood Moon will be one when it is built.
  - C7: `migrateSave` (`OWN_SINCE`), `shareOut` and `earned` in `save.ts`.
    A tower counts as entered by a climber that carries something that
    drops there, has a climb there in the history or a gear rank of its
    band; as cleared with its boss's drop, a climb that cleared it, a piece
    at its tier, or anything of a later tower. The summit's record, the
    hunts and the firsts go with the gold to the climber being played.
  - C8: `save.cleared`, `clearedBy`, `noteCleared` in `save.ts`, keyed by
    stage id (`STAGES`: the towers and `summit` for the final boss).
    Reading a save puts back any clear a climber holds, and drops none.
  - C9: the class screen shows each climber's furthest tower, gold and the
    final boss once beaten (`ownProgress`).
  - C10: `npm run balance` on main and on this branch give the same
    journeys (see the pull request).
  - Tests: `src/game/own.test.ts`.
- 2026-12-07: written. Nothing built. This comes before the endgame's
  parts ([endgame.md](endgame.md)), since perks and the final boss are per
  character.
