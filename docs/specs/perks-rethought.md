# Perks that count from the second tower on

Status: Draft (2026-12-22). The owner has not picked anything yet, and nothing here is built. The five designs side by
side, drawn into the game's own screens: [Perks, rethought](https://claude.ai/artifact/XvdmatnD5tac5C7oTq6dox).

## Why

The owner (2026-12-22): "rethink perks so that it has impact in phase 1 but carries into the future".

"Phase 1" is read as the first set, towers I to V before the Blood Moon, as [blood-final.md](blood-final.md) and
[alchemy.md](alchemy.md) use the word. "The future" is the blood towers and every set after them.

Today a perk counts against the tainted alone ([perks.md](perks.md), P1 and P2), who come up only on a hunt in a tower
already cleared. So every ordinary climb in towers I to V plays the same with all 44 ranks as with none, and a test in
`perks.test.ts` holds it to that. The perks earn their keep between the Needle's fall and the final boss, and against
the moon-touched of the blood towers. Then the tree is whole, its page folds away, and nothing in towers VI to X adds to
it.

## Five designs

All five count against every monster, take nothing back, and go on growing under the Blood Moon.

| Design | In a line | For it | Against it |
| --- | --- | --- | --- |
| A. Tower powers (recommended) | Beat a boss, take its power; one works at first, two from the third clear | Big, visible and few; never picking keeps today's pace | The pair that comes by itself is nearly the best, so picking is worth two hours in thirty |
| B. One from each tower | Fight a kind long enough and its trick is yours; one trick of each tower is in use | A choice in every row; never opening the page keeps today's pace | Twenty-one tricks to read, ten at work by tower X |
| C. Wear what you have beaten | Beat a hundred of a kind and wear its trophy; one hook, later five | Starts ten minutes in; no shop; choosing well pays the most | Nothing to buy, and twenty-one tricks to read |
| D. Know your monsters | The more of a kind you fell, the better you fight, by itself | No page, no shop, no upkeep | Nothing to decide, and trophies lose their use |
| E. The same tree, earlier | Today's sixteen perks from the first elite on, against everything; ten more ranks with every set | Nothing new to learn; the most to do for a hunter | Small percentages hardly seen in a fight; the best order and its reverse are 4% apart |

The rest of this spec is design A.

## Words

- **Power**: what a boss leaves behind the first time it falls, one a tower: Toll, Venom, Tide, Scales, Echo. Each is its
  tower's own rule turned to the climber's side.
- **At work**: a power that counts in the fight. The others **rest**.
- **Place**: room for one power at work. One from the first clear, two from the third, a third with the third set.
- **Trophy**: what a monster leaves, one kind a monster, as now. **Red** trophies are the moon-touched ones'.

## Requirements

### Getting them

- **T1 (must)** A boss's first fall gives its power at rank 1, for nothing. The clear's card says it in one line. Before
  the first clear there is no page, no trophy and no word of perks: tower I stays raw.
- **T2 (must)** A power goes to work by itself while a place is free, and never takes the place of one at work. When the
  second place opens, the first won of those at rest takes it. So nobody has to open the page to have one, and nobody
  who raises powers and never picks falls behind (measured below: with the newest at work instead, that player lost
  seven hours).
- **T3 (must)** Choosing what works is free, counts from the next climb, and each tower remembers it. A tower not chosen
  for yet takes the choice of the tower the climber came from.
- **T4 (must)** In its own tower, pale or red, and in the final boss's phase of its name, a power works by itself and
  takes no place.
- **T5 (must)** Powers count in every fight, against every monster (in place of P1, P2 and P5).

### Raising them

- **T6 (must)** A power has ten ranks in the first set and five red ones under the Blood Moon. Ranks 5, 10 and 15 each
  add something new. A rank takes one kind of trophy and gold, so "which next?" names one monster in one tower.
- **T7 (must)** Ranks 2 to 5 take trophies of the tower after the power's own, so the climber raises it on what it is
  fighting now. Ranks 6 to 9 take the power's own tower's, rank 10 its boss's seals. Echo's all come from the Needle and
  the wraiths.
- **T8 (must)** From the first clear on, a boss and an elite always leave their trophy, and any other monster one time in
  25. The tainted leave theirs on a hunt, as now. Luck raises none of it. Time away pays it by the same rule, a boss's
  seal kill by kill with the boss's drop, never as a share of the sample (`absence.ts`).
- **T9 (must)** Hunts open with the second clear, at the gate of a cleared tower, on the switch there is now. A new
  climber in tower I or II is offered none.
- **T10 (must)** Each of ranks 6 to 10, at work or not, takes a fifth off the final boss's phase of the same name. Rank
  10 is today's keystone in full: it helps and does not unlock (the owner, 2026-12-16), in five steps instead of one.
  Ranks 1 to 5 do nothing there but fight, so the Hunt goes on answering the boss, and the Echo's guard goes last.

### Under the Blood Moon and after

- **T11 (must)** The moon-touched leave red trophies by the rule of T8; there are no hunts there. A blood boss's first
  fall turns the power of its pale tower red, which gives it its new effect at whatever rank it stands. Ranks 11 to 15
  make it bigger and take red trophies of that blood tower, from the day it opens. Their counts are still to be sized.
- **T12 (must)** A new set brings a power a tower and a third place, and nothing is reset or replaced. A later set's power
  comes strong enough to earn a place on the day it is won (at rank 10 in the third set, say). Every figure is a share or
  a time, so none has to be made bigger for a later tower; its worth is measured in each.

### Pace, saves and the page

- **T13 (must)** The mostly idle pace stands where `npm run pacing` holds it. The towers pay for the powers: the monsters
  of towers II to V get 10, 19, 28 and 36% more health and hit 5, 9.5, 14 and 18% harder (`tower.<id>.hp` and `.power`).
  No figure on the climber's sheet falls. The powers' sizes and these are tuned together, class by class, when it is
  built.
- **T14 (must)** Saves lose no rank: a cleared tower gives its power, at rank 5 if the tower after it is cleared too; a
  keystone held gives rank 10 of the power of its name; a climber who has beaten the Unsealed has all five at rank 10, and
  a cleared blood tower turns its power red with all fifteen. Trophies held are kept, and those paid for perks that go
  are given back. The blood towers are eased in the same release, by as much as a climber in them would otherwise fall
  short, so that no save's forecast in the tower it stands in is lower than before.
- **T15 (must)** The page is **Perks**, in the Climber tab, from the first clear on. Camp's Hunt page goes. The five
  towers stand side by side, the ones at work lit, each with its power above it, its ranks and its monsters' trophies
  below; a trophy a next rank takes has an amber edge. On a phone the picked power is a card at the foot.
- **T16 (must)** The page never ranks or recommends a power. The forecast moves with the choice, and meditation weighs a
  rank and a change of what works as any other step.
- **T17 (must)** Each power has one mark in the room, readable at 4x: the bell's ring, the poisoned end of the monster's
  bar, the part of the climber's bar that will flow back, the scales between the bars, the paler second strike.
- **T18 (should)** The Plan page takes a trophy as a step, as it takes a material.
- **T19 (should)** The merchant comes with the second clear for new climbers, so that perks are not a sixth thing to open
  in the first clear's minute.

### The five powers

| Power | From | What it does | Rank 1, 5, 10 | At rank 5 | At rank 10 | Red |
| --- | --- | --- | --- | --- | --- | --- |
| Toll | Bell Warden, I | The first blow in a room stuns that monster | 1.5, 1.9, 2.4 s | rings again under half health, once a room | what is stunned takes 25% more | stuns the whole pack |
| Venom | Fang Matriarch, II | A share of each blow again over 4 s, past armor; the poisoned mend half as fast | 30, 46, 66% | what is left passes on as a monster falls | the poisoned hit 10% softer | poisons the pack at half strength |
| Tide | Lamp Keeper, III | When a monster falls, a share of what it took flows back (the Knight: half) | 30, 50, 75% | the ward's part too | once a floor a felling blow leaves you standing | the pack strikes a fifth slower for 4 s |
| Scales | Hanged King, IV | Ahead in health you hit harder, behind it its blows are softer | 12, 16, 21% | as they tip your way, it loses 4% of its health, once a fight | once tipped your way, they stay | weighs the whole pack |
| Echo | Eclipse, V | A timed skill sounds again (the Knight from 10%, 2 a rank) | 20, 32, 47% | the skills that come with blows too | the first skill in a room in full | every echo once more, at half |

Toll keeps to the stun guard (`stunFor`, `STUN_GUARD`): nothing else can stun what it holds, nor for half a second after.
A longer stun that lands on Toll's lengthens it to its own time instead of being lost.

### What each rank takes

Gold for ranks 2 to 5 is about one gear rank of the tower they are raised in (1,700 to 6,500); ranks 6 to 10 take 3,000,
5,000, 8,000, 12,000 and 17,000. In all 188 trophies on the way up and 1,357 in the Hunt, where today's tree takes 1,510.

| Rank | Toll | Venom | Tide | Scales | Echo |
| --- | --- | --- | --- | --- | --- |
| 2 | 4 Venom Sac | 4 Black Claw | 3 Gilt Carapace | 3 Black Splinter | 10 Black Splinter |
| 3 | 12 Weeping Stone | 10 Stormglass | 10 Ashen Mask | 8 Herald's Tongue | 15 Herald's Tongue |
| 4 | 20 Shed Coil | 7 Rotted Compass | 14 Broken Chain | 14 Lidless Eye | 20 Lidless Eye |
| 5 | 14 Black Wing | 20 Black Claw | 25 Gilt Carapace | 20 Guttered Flame | 40 Guttered Flame |
| 6 | 40 Gloom Heart | 50 Shed Coil | 40 Stormglass | 50 Broken Chain | 50 Black Splinter |
| 7 | 50 Black Wing | 65 Weeping Stone | 60 Black Claw | 65 Gilt Carapace | 35 Herald's Tongue |
| 8 | 65 Graven Skull | 80 Venom Sac | 65 Rotted Compass | 40 Ashen Mask | 45 Lidless Eye |
| 9 | 80 Guttered Flame | 90 Shed Coil | 60 Stormglass | 80 Broken Chain | 80 Black Splinter |
| 10 | 14 Bell Seal | 17 Brood Seal | 14 Tide Seal | 17 Sun Seal | 20 Star Seal |

## What it is worth, measured

All of it was played by the balance bot in a copy of the game, with the towers as tough as T13 says. Nothing has been
through `npm run pacing` yet.

**The hours of towers I to V**, the mean of 24 whole games a case, eight a class. The bot finds trophies in passing, buys
a rank as soon as it can and never hunts.

| Game hours | I | II | III | IV | V | All |
| --- | --- | --- | --- | --- | --- | --- |
| Asked by the pacing function | 1.75 | 2.9 | 4.8 | 7.9 | 13 | 30.4 |
| Today | 1.7 | 2.7 | 5.2 | 7.8 | 12.5 | 29.9 |
| Powers raised, never picked | 1.6 | 2.6 | 6.1 | 7.1 | 12.9 | 30.3 |
| Powers raised, a good pair for each class and tower | 1.6 | 2.6 | 5.2 | 8.1 | 11.0 | 28.4 |
| The page never opened, no rank bought | 1.6 | 2.8 | 6.7 | 9.0 | 14.6 | 34.7 |
| Powers raised and the towers left as they are today | 1.6 | 2.1 | 4.1 | 5.4 | 7.7 | 20.8 |

"Raised, never picked" is the player the pace is held for: one who raises powers as they raise gear and never thinks
about which two work. Toll and Venom do. By class that player takes 34.3, 30.3 and 26.2 hours (Knight, Spellwright, Demon
Hunter; 34.4, 28.1 and 27.3 today), with the clears at levels 6, 12, 18, 26 and 31 (6, 12, 17, 25 and 30 today) and all 16
ranks of the way up bought in 20 of the 24 games. Judged class by class as the pacing check does, two are surely outside
their bands: the Spellwright's Beacon (7.6 hours, median) is too long and the Demon Hunter's Ziggurat (5.4) too short. So
the Beacon wants to be made a little less tough than T13 has it and the Ziggurat a little more.

The first default tried put the newest powers to work. With it the Needle took 19.6 hours even with every rank bought,
because the two newest there, Tide and Scales, are one of its weakest pairs. That is why T2 says what it does.

**Rooms gained at rank 5**, partway up each tower (five climbers, two or three saves each, 20 climbs on the same dice;
good to about half a room):

| Tower | Without | Toll | Venom | Toll, Venom | Toll, Tide | Venom, Tide | Toll, Scales | Venom, Scales | Tide, Scales | All held |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| II | 14.0 | +2.2 | | | | | | | | |
| III | 11.2 | +1.3 | +2.0 | | | | | | | |
| IV | 6.3 | | | +2.8 | +2.2 | +2.7 | | | | +4.3 |
| V | 6.9 | | | +3.3 | +1.4 | +2.7 | +3.0 | +3.3 | +2.2 | +5.6 |

The best pair differs from class to class, but not by enough. In IV it is Toll and Tide for the Knight (+3.1), Toll and
Venom for the Spellwright (+3.1), Venom and Tide for the Demon Hunter (+3.7). In V: Toll and Scales for the Knight (+4.9),
Venom and Tide for the other two (+3.0, +2.8). Toll and Venom is never more than three quarters of a room behind any of
them, which is close to what luck does here. So the choice is light as the sizes stand, and Venom, which is in most of the
good pairs, is the first to turn down.

**In the blood towers**, at each tower's own clear (six climbers, 12 climbs each), every power at rank 10:

| Rooms gained | VI | VII | VIII | IX | X |
| --- | --- | --- | --- | --- | --- |
| Without | 14.0 | 9.5 | 10.5 | 15.1 | 7.3 |
| Today's tree as bought | +6.2 | +10.4 | +9.1 | +8.0 | +10.7 |
| The tower's own and two more | +3.3 | +5.2 | +4.9 | +6.3 | +8.8 |
| All five | +5.6 | +7.1 | +8.8 | +7.0 | +10.5 |

So before any red rank a climber stands about three rooms short of today. The red ranks have to make that up, or the
blood towers' monsters get lighter: that is to be fitted with `scripts/blood.cjs`.

**The Hunt**, worked out from what an hour of hunting leaves in each tower at levels 25 to 35, not played: 29 ranks (6 to
10 of all five powers, and 2 to 5 of Echo) in about 14 hours of hunting, as today's tree takes, for 251,000 gold (260,000
today). With today's gear ranks, boss phases and levels counted in, there is something to buy or reach about every 19
minutes of the 27 hours.

Not measured: the Unsealed and the Reborn, the red ranks, and what ranks 5 and 10 of Echo add.

## Why not all five at work

All five carry a climber about two rooms further than three do (the tables above), so the towers could be made to bear
it. Two reasons speak against it. Nothing would be left to choose: the climber would own five things that are always on.
And each new set would put five more to work, so either the towers outgrow them or the powers shrink as they come. With a
place a set, a new set adds a choice and the numbers stand still.

## Where it goes in the code

- `data/perks.ts`: five powers in place of sixteen perks: sizes, ranks, prices, trophies by monster, as dials.
- `perks.ts`: what is at work (`atWork(c, towerId)`), what a rank gives, prices, the answers (T10).
- `combat.ts`, `moves.ts`, `sim.ts`: the five rules, at the places the towers' own rules stand.
- `run.ts`: `noteReached` gives a power with the first clear; `huntProblem` asks for two clears.
- `gear.ts`, `absence.ts`, `plan.ts`: trophies from ordinary kills, in time away and in the plan.
- `forecast.ts`: what is at work is part of what a climb is played on, in every tower.
- `optimize.ts`, `upgrades.ts` (meditation), `bot.ts`, `rift.ts` (what counts as spare), `save.ts` (T14).
- `UpgradesHunt.tsx` becomes the Perks page; `store/dock.ts`, `gate.tsx`, `TowerSelect.tsx`, `Codex.tsx`, the room's bars,
  `effects.ts` and `soundEvents.ts` follow. `huntShown` goes.

A good order: ranks 1 to 5, the page and towers II to V first; then the Hunt and the Unsealed; then the blood towers and
the Reborn. Each part can be played and judged alone.

## Checks that prove it works

- `npm run pacing`: no new miss in set one, the Hunt or set two.
- Every power and every pair, by class and tower, on many saves, at the ranks a climber really has there: no pair stands
  within half a room of the best in every class and tower, and every power is in some class's best pair somewhere.
- `node scripts/final.cjs --ladder`: the Unsealed's share rises with every rank and every hour, no phase is a wall.
- `node scripts/bloodfinal.cjs`: the Reborn does not fall to five red powers without a pact.
- Red Toll with the pact Dirge: the two stuns do not cancel each other.
- `npm run balance`: no class held back more than the others.
- A save from each stage before opens with nothing lost, and no figure on the sheet falls.

## Open questions for the owner

1. **Which of the five designs?** Recommended: A.
2. **Two powers at a time, or all five at once?** Recommended: two. See "Why not all five at work".
3. **May towers II to V get tougher to make room?** Recommended: yes; without it the powers cut the first five towers from
   30 hours to 21.
4. **May a player who never opens the page fall behind?** Recommended: a little, as with gear. The first powers go to work
   by themselves; raised and never picked they keep today's 30 hours, and without a single rank it is 35.
5. **Should tower I get something too?** Recommended: no; it stays raw and has enough to teach.

## Earlier calls this changes

- 2026-12-08, "do not significantly help the current towers": they now help in every climb from tower II on.
- 2026-12-08, the perks as a tree: five powers with ranks in its place. The other half of that call, that the next perk
  should send you to a particular monster in a particular tower, stays and starts in tower II.
- [perks.md](perks.md) P1, P2 and P5: they count against every monster, not the tainted alone. [endgame.md](endgame.md)
  says that nothing in the endgame changes the climb through towers I to V; this does.
- [perks.md](perks.md): trophies come from ordinary kills too, not from the tainted alone.
- 2026-12-13, the Hunt folds away once its tree is whole: the page stays, for what to use is a question in every tower.
- 2026-12-13, mastery ranks under the Blood Moon, offered and not taken: the red ranks come close to them. The difference
  is that each blood boss changes what the power does.
- [blood-moon.md](blood-moon.md) B6, no trophies in the blood towers: they leave red ones.

Not changed: nothing is shared between climbers, nothing is reset or refunded, luck raises no taint chance, the tainted
come only on a hunt switched on at a cleared tower's gate, tower I stays raw, and the Unsealed Reborn is not locked behind
any of it.

## Progress log

- 2026-12-22: written. Five designs drawn into a copy of the game. A, B, C and E were played by the balance bot in copies
  of it, over whole games of towers I to V; D is the first half of B, whose worth in rooms was measured.
- 2026-12-22: three independent checks of the page and this draft. They found that the newest powers are the wrong ones to
  put to work by default (T2 changed and played again), that a third set's power had no way to catch up (T12), that the
  red ranks could not be built from the text (T11), and that a tenth a rank would have answered half the final boss on the
  way up (T10).
