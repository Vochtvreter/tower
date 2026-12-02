# Known issues

Problems found and not fixed yet, with the evidence for each. Add an entry
when you find one; delete it in the commit that fixes it. "Rooms" below is
forecast depth: the Crooked Spire has 23 rooms, and one climb's luck moves
the result by about ±0.8 rooms.

## Stat points barely matter, and health is never wrong

Found 2026-12-02. Owner's report: moving points in the build planner shows
almost no change, and dumping everything into health plus gear feels best for
both classes.

**Measured** (bot-played save, seed 7919, then the bot's own items and skills
with the points moved around; 80 forecast climbs each, error ±0.1):

| Spire checkpoint | no points | bot mix | all health | all armor | all power | all speed | even hp/armor/power | gear removed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Knight L10, 27 pts | 12.6 | 16.0 | 16.1 | 15.5 | 15.2 | 14.3 | 16.2 | 11.3 |
| Knight L17, 48 pts | 14.6 | 19.0 | 18.7 | 18.5 | 17.3 | 17.0 | 19.5 | 14.9 |
| Spellwright L10, 27 pts | 12.1 | 16.0 | 15.3 | 15.4 | 15.3 | 13.8 | 16.2 | 11.1 |
| Spellwright L19, 54 pts | 14.5 | 20.4 | 18.7 | 20.1 | 18.5 | 17.2 | 21.0 | 16.3 |

So all the points together are worth about 4 to 6 rooms, but any sensible
way of spending them lands within about 1 room of the best one, which is less
than one climb's luck. Health is not actually the best (an even split of
health, armor and power is), it is just never more than about a room behind.
Gear is worth as much as all the points (4 to 5 rooms) and grows further
with upgrades.

**Why:**

1. Every stat feeds the same number. Health and armor stretch how much
   damage you can take, power and speed how fast you deal it; how far a climb
   gets follows roughly their product. `POINT_VALUE` prices the first point of
   each at about the same share of what the climber already has (around 4 to
   6% at level 15 to 30), and each stat has diminishing returns. That makes
   the landscape flat: moving points between stats changes the product by a
   few percent, while one floor further takes about 1.68x
   (`FLOOR_HP_GROWTH * FLOOR_POWER_GROWTH`).
2. No stat has a job of its own. Armor is a percentage
   (`armor / (armor + 100)`), so it treats a bat's nibble and a boss's slam
   alike; no enemy or floor rewards one stat over another. Nothing in a climb
   asks for a different spread.
3. Health gets extra leverage: every heal in the game is a share of max health
   (room heal 10%, Second Wind, Ward Page, Ward Codex, Unbroken, Last Stand,
   Lifebind), and a big pool also soaks the luck (heavy blows, 3-enemy rooms,
   ±30% enemies). So a health dump is never punished.
4. Speed is a trap: 0.03 per point (about 2% of a climber's speed) against
   about 4% for power, and it does not speed up timed skills. All-speed is
   the worst build at every checkpoint, 2 to 3 rooms behind.
5. Points are under half of what grows: levels add health and power on their
   own (`perLevel`), and items with five upgrades (+90%) add as much as all
   the points.

**Not decided yet:** how to fix it. Options discussed: give stats distinct
jobs (flat armor that shines against swarms and fades against bosses; enemies
or floors that punish a one-sided build), make speed worth a point (bigger
step, or have it shorten cooldowns), shift growth from `perLevel` and gear
into points. Any change needs the pacing test (`src/game/balance.test.ts`)
and the bot's `ORDER` retuned.
