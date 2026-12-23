# Every system keeps a use

Status: Draft (2026-12-22). The owner has not picked anything yet, and nothing here is built but M1, M2 and M3, which
main mended on its own the same day. The same ideas as pictures, drawn into the game's own screens:
[Keeping every system alive](https://claude.ai/artifact/RKcS8KPNNmXdG286eFQBVF).

## Why

The owner (2026-12-22): "Look at all systems we have in place and figure out ways to make all of them relevant after
they are unlocked. Make suggestions with design documents or pages or whatever so that I can review and try to
understand."

Every system was read in the code, and the balance bot played six climbers (two of each class) through the whole game
(one Knight never beat the last boss). At each stage every system was asked four questions:

- **News**: does it still bring something new?
- **Weight**: does what it gives still move anything?
- **Choice**: is there still something to choose in it?
- **Flow**: does it still take or give what another system uses?

The answer is one light a system a stage: **lit** (something in it is worth the player's time here), **dim** (it still
runs and hands over little that is new) or **dark** (it could be skipped here and nothing would be lost).

| Lit systems of those open | I | II, III | IV, V | The Hunt | VI, VII | VIII to X | The Reborn | After |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hours of climbing, about | 2 | 8 | 20 | 27 | 17 | 64 | 0 to 43 | |
| Today | 17 of 17 | 22 of 25 | 20 of 25 | 11 of 27 | 25 of 32 | 18 of 32 | 9 of 33 | 1 of 33 |
| With all of this (an estimate) | 17 | 23 | 22 | 20 | 28 | 23 | 19 | 1 |

So the game goes quiet twice: in the Hunt, and after tower X. Five things cause it:

1. **It runs out.** Levels, skill ranks and raises are all bought before the end, and the perks nearly all when the
   Unsealed falls.
2. **One answer fits all.** A climber wears one spread of points and one pact, whatever it is doing.
3. **Nobody wants what it makes.** Rares, boss's drops, trophies and what blood chests hold pile up.
4. **Nobody sends the player there.** It would help now, and the page where the player is stuck seldom says so.
5. **It is switched off**, by a fault or by its own words.

## Words

- **Stage**: one of the eight columns above.
- **Fetch**: a step of the farming plan that a price's own link put there.
- **Setup**: a stat-point spread, a bound pact and the potions kept up, worn together for one job.
- **Last ranks**: the fifteen gear ranks after a set's fifth band (`ASCEND_RANKS`, `pastBand`), in both sets.
- **Chest materials**: what only chests hold (`TOWER_MATS[tower].chest`). **Finds** are the alchemist's (`FINDS`).
- **Risen**: a beaten final boss that came back a step stronger.

## The rules

- R1 (must) What ends in one set gets its next step in the next, or folds away (as the Hunt's page does). "What a new
  set brings" below is filled in before a set is built.
- R2 (must) Everything the game makes has a taker to the end: a material, a trophy, experience, gold. Stones, dust and
  chisels are the exception: they end with a whole Pentagram ("Left alone").
- R3 (must) A system that can help where the player is stuck is one press away from there: a quiet link on the price,
  never a list of chores and never a mark that nags.
- R4 (must) Nothing here moves the mostly idle pace: a point that could says so and waits for `npm run pacing`. Nothing
  resets or takes back anything, adds a dock tab, or says outside meditation which build is best.
- R5 (must) No system that works is touched to make this list look complete. "Left alone" says which and why.

## 1. Repair what stops by itself

Small, and what is left of it (M4 to M7) moves no pace. M1 went into the game on 2026-12-22 for players; the bot leaves
a recipe be once its shelf has run dry, so the pacing run plays as before and does not see it. What it does to a player
who keeps every recipe up was measured with a bot that does: set one's run misses the same single figure with it as
without it (the Spellwright's Beacon jump, `ISSUES.md`), and the blood towers get a little shorter. The same climbs played
again on the same dice (48 pairs a class) take 1.7 hours less of 87 for the five towers together (90%: 4.2 less to 0.8
more), and 16 fresh games a class with it and without 4.2 less (9.4 less to 0.9 more): about 2 hours in all, well inside
the band. The Knight's Blood Beacon gets about 2 hours longer (24 without it, wanted 15) and the Hunter's five towers
about 3 hours shorter (67 without it, wanted 84): worth counting at the next retune of the blood towers.

- M1 (built on main) A recipe kept up opens the next bottle whenever one stands on the shelf and none is at work, also
  when it was brewed after the last one ran out, and in time away as in an open tab (`keepUp` in `alchemy.ts`). Until
  then an empty shelf stopped Auto-drink until the player drank one or turned the switch off and on, and the switch said
  On all the while.
- M2 (built on main) The climb goes on while the Towers screen is open, and with it the brews, the merchant, the rift's
  rest and a running warp: until then a closed game was paid for minutes that an open one lost.
- M3 (built on main) A climber sent back by hand stays: travelling to a cleared tower, to farm or to hunt, turns the
  switch to Farm (`travel` in `store/actions.ts`).
- M4 (must) The words say what is true. The Hunt's perks count against every moon-touched monster: the tips say so by
  now, each perk's own text does not yet (`perkText` in `perks.ts`). The first clear's card names the alchemist, the
  merchant and the plan it opened (`milestones.ts`). The Blood Moon's card names the new level cap, the new gear bands
  and the moon forms (`BloodMoon.tsx`). The Blood Fangs' and the Blood Beacon's rules say which perk holds them down. At
  the last level the dead Level up button makes room for what experience buys now.
- M5 (should) The board's vision takes its souls only when it found a better board. Today it takes them "whatever it
  shows" (`blood-moon.md`), and it found nothing on 16 of 16 boards with every line lit, for 600 or 750 souls each time.
- M6 (must) The merchant's clear-out follows his own rule: every lot sold lowers the price by 8% (`SELL_STEP`), the
  price he remembers falls with it, and in return its flat cut goes (`MERCHANT_CLEAR`, 0.6). Today that one card buys a
  whole heap at one price. It also leaves alone what the gear still asks for. Nothing else about him changes: he is an
  active mechanic (`merchant.md`, 2026-12-20).
- M7 (should) What waits is said where it waits. Camp's dot also lights when a demon has answered (`pactNews`), five
  times in a game. The card after a lost attempt on the Reborn also says that a pact is rolled low or that bottles stand
  undrunk. Meditation weighs the Hunt's missing perks in the blood towers too (`WEIGH_HUNT`).

Measured, before M1: all six climbers of the bot stood at tower X's clear with 12 to 34 bottles on the shelf, Auto-drink
on for six recipes, and no potion at work. At the end one Knight had made 147 attempts on the Reborn with Judgement
rolled near the bottom of its range (0.11 and 0.05 of it) and 206,524 souls unspent, where a new roll costs 200. The
merchant's clear-out, for climbers that had never traded:

| One press pays, in gold | V's clear | VII's | IX's | X's |
| --- | --- | --- | --- | --- |
| Today | 11,000 to 34,000 | 38,000 to 118,000 | 510,000 to 1,520,000 | 316,000 to 1,150,000 |
| By his own rule | 13,000 to 28,000 | 39,000 to 81,000 | 398,000 to 686,000 | 243,000 to 469,000 |

At X's clear those climbers held 32,000 to 62,000 gold and earned 55,000 to 100,000 an hour.

## 2. A Fetch link on every price

Medium. No pace moves: the bot, forecasts and the pacing run never follow a plan (`plan.md`, P6).

- F1 (must) Where a price is short of something an open tower gives, the short part is a link: "Fetch 12 Blood Iron".
  Today a missing rare, boss's drop or chest material (`GoChip`) and a missing trophy (`HuntGo`) have a link that
  travels, a missing common has none, and none counts what is needed or brings the climber home. A brew and a research
  get it too. It is as quiet as today's links.
- F2 (must) A press puts a step at the head of the farming plan. The climb underway is played out, so it need not ask
  first, as travelling does. The step takes a slot like any other (three are free, the owner's rule of 2026-12-20); with
  none free the link opens the Plan page. The step it pushed aside keeps its count (today a step that loses the top
  starts over, `plan.md` P4), and a plan set aside is followed again only for the fetch.
- F3 (must) The link then counts: "7 of 12", with a cross to call it back. When the count is full and no other step
  waits, the climber goes home: to the tower it was sent from (kept on the climber), with the switch as it was.
- F4 (must) A step can also be a trophy (it switches the hunt on in that tower and off again) or a tower's next find. A
  step for a common switches a hunt off while it lasts: a hunt drops none. A find's step never says how long (the
  owner's call, `alchemy.md` A25).
- F5 (must) The welcome card opens with what was fetched and what it can buy now.
- F6 (should) What is wanted is worked out in one place, `wantsOf(c)`: the gear's next ranks and tiers, a perk's
  trophies, the recipes kept up, research. The plan's picker, the merchant (`wants` in `merchant.ts` reads the gear
  only) and a material's row in the Codex read it. The rift does not: it is for what is left over.
- F7 (must) Nothing is bought for the player, nothing asks to be pressed, and nothing on the Gear page points at the
  merchant (the owner, 2026-12-19: "we will add it properly later").

Measured in the bot's six games. In two a gear line stood still for want of an older tower's material: a Demon Hunter's
power line at rank 58 from tower VII to the end, 12 Blood Iron short, where the other Demon Hunter's passed rank 100; and
a Spellwright's crit line at rank 15 from the end of tower III through all of V, for one Drowned Locket. In all six the
last two to six ranks of the Hunt's tree waited for a few trophies of the first towers, above all the Graven Skull of
tower I (0 to 5 held, 28 to 48 asked), while 590 to 800 others lay spare. Fetching the Blood Iron at tower X's clear
takes 348 seconds of climbing.

## 3. A setup for each job

Medium. The pacing run does not move: its bot picks its own points and pact at every gate already. Active play gets
faster.

- S1 (must) From the first clear on a climber has two setups, Climbing and Farming, and from the Unsealed's fall a third,
  The boss. Each holds the stat points, the bound pact and the recipes kept up.
- S2 (must) A setup starts as a copy of Climbing and follows it until it is changed, so a player who never opens it
  notices nothing.
- S3 (must) What is worn follows from what the next climb is for. It changes at the gate, never during a climb:
  - **Climbing** wherever the top matters: a tower not yet cleared, a cleared one while a piece still waits for its boss's
    drop or a keystone for its boss's seal shard, and the Unsealed until its first fall.
  - **Farming** in every other cleared tower, hunts included, and on a Fetch for anything but those two.
  - **The boss** on an attempt on a last boss after that. It comes off at the next gate.

  The Farm / Progress switch alone cannot say it: it stands on Farm until the player moves it (2026-12-13), also in a
  tower not yet cleared. The gate says what is worn ("Wearing Farming"), and a press on it opens the setups on the
  Character page, where another can be worn in this tower: the gate gets no build control (`CLAUDE.md`, "The panel
  shows; the Upgrades window changes"). The forecast is of the setup the next climb wears.
- S4 (must) The change is made only in the game itself and in its time away, as the plan's is (`g.away`), and never in
  `beginClimb`, which every forecast calls after laying on what it tries. A forecast, meditation and the bot play the save
  they are handed.
- S5 (must) The Character page's stat points get two small tabs, later three, each with what the forecast says of it:
  how often it clears, experience and gold a minute, or the share of the boss's health. Shown, never recommended. It
  opens on the setup worn.
- S6 (must) A level stays one press: its point goes where the player puts it in the setup on show, and every other
  changed setup places it by the shares the player gave it.
- S7 (must) Meditation's "Use" and "Buy" write into the setup its goal belongs to, and it gets the goal "Face the Reborn"
  (`blood-final.md`, R7, not built). The vision of the pacts can weigh the Reborn, not only the tower the climber stands
  in (`pactVision.ts`).
- S8 (must, question C) What a night away wears waits for the owner. Until then it is Climbing.
- S9 (should) The pacts that do next to nothing are made worth wearing, so that each demon has something for more than
  one job. Set two's pacing run comes first: its bot wears pacts.

Measured at tower X's clear with every line of the board lit, 300 climbs a cell. Farming here is power and speed, a sixth
of the points in Wisdom, and Covenant. The boss is power and speed. Judgement is bound in every row but Farming's, each
pact at a middling roll, so the last two rows differ in the points alone.

| | Hunter 1 | Hunter 2 | Knight 1 | Knight 2 | Spellwright 1 | Spellwright 2 |
| --- | --- | --- | --- | --- | --- | --- |
| Experience a minute, Farming over Climbing | +32% | +29% | +45% | +50% | +36% | +31% |
| Gold a minute | +13% | +11% | +24% | +23% | +16% | +13% |
| Rooms climbed | 3 lower | 4 lower | 6 lower | 3 lower | 7 lower | 7 lower |
| Wins in 40 on the Reborn, points as worn | 10 | 27 | 2 | 0 | 0 | 0 |
| ... in the boss's setup | 11 | 29 | 15 | 12 | 4 | 4 |

In the Needle and in the Hunt Farming brought all six 23 to 58% more experience, at the clears of towers VII to IX the
Knights 30 to 72% and the others 3 to 29%, in the Ziggurat 17% less to 33% more. From tower IV on it hardly ever beats
the boss of the tower just cleared (0 to 10% of climbs), which is why S3 keeps Climbing while a raise waits. On a hunt
it mostly brings more trophies an hour: 0 to 27% more in towers I to III, up to 76% more in IV and V. The exception is
tower IV for the two Demon Hunters: a fifth fewer as the Hunt starts, 4% fewer at its end. Sent back to an old tower
with a sixth of the points in Luck, it brings 16 to 49% more commons and 21 to 52% more rares an hour than the points as
worn.

The pacts, on a whole board at a middling roll, the mean of the six climbers:

| | Climbing tower X | Farming it, experience | The Reborn, of its health |
| --- | --- | --- | --- |
| Tidebound | **3.1 rooms higher** | +12% | nothing |
| Covenant | 2.4 | **+21%** | 1 point |
| Judgement | 2.0 | +6% | **24 points** |
| Bloodthorn | 1.9 | +11% | 11 points |
| Dirge, Pressure, Stillness | 1.1 to 1.5 | 0 to +9% | 0 to 3 points |
| Noon | 0.6 | nothing | 19 points |
| Tithe | nothing (it pays in souls) | | |
| Dread, Requiem, Snare, Undertow, Balance, Hunger | under 1 | 0 to +4% | 0 to 3 points |

So each job has a pact of its own, and six of the fifteen have none. Some only need bigger numbers: at two and a half
times its size Requiem farms like Covenant (24% more experience), and Snare (2.6 rooms) and Dread (1.9) become pacts to
climb with, as does Pressure (2.7), which is worth a little today. Undertow and Hunger still do nothing: those want
another effect.

What a night in Farming is worth in days (`scripts/calendar.cjs`: four kinds of player, 36 games through towers I to V,
12 through the blood towers): by S3 nothing moves. A player who pushes on is away in a tower not yet cleared, or in one
where a raise still waits. In none of 142 absences would Farming have been worn, and all 48 games end on the day they do
today. It matters for a climber left in an old tower: on the Hunt, on a Fetch and after tower X. Worn in every absence,
new towers included, it would bring tower V a tenth sooner (238 days to 211 over the 36 games, the Knights' a fifth) and
the blood towers no sooner (124 and 124).

## 4. The last gear ranks ask for rare things

Medium: the rule is one table, and a dozen places read what a price takes (T4). The Hunt's pace holds: six hunts took
21.9 to 28.6 hours with it and 21.9 to 28.7 without. Nothing holds the pace after tower X.

- T1 (must) Each of the fifteen last ranks of a set asks for its gold and one special thing: a rare, a boss's drop or a
  chest material. A set's five towers hold exactly fifteen of them, so a line asks for each once, every rank another
  tower's, and the first five ranks touch all five towers. Today all fifteen ask for one common of the last tower, and
  every fifth for one of its rares too.
- T2 (must) Three rares, one boss's drop or two chest materials a rank: 30 a line, 210 for all seven. Few on purpose: the
  owner found "one fight repeated for up to two hours" no fun (2026-12-10) and wants chest materials "needed in small
  quantities" (2026-12-13).
- T3 (must) The line shows five small pictures at a time, one a tower, and the given ones are lit. The next five come
  when those are given. All fifteen at once would stand there unfinished: few climbers get past the sixth before the
  moon rises.
- T4 (must) A price is paid by the thing it names, not by its rank's own tower (`canPay`, `payMats`, `matFor`), and
  whoever asks what the gear needs reads it: `rankCost`, `rankProblem`, `buyRank`, `gearNeeds`, `goldNeeds` (`gear.ts`),
  meditation's `payableRanks` and its waits, counted across towers (`upgrades.ts`), the merchant, the rift, the plan's
  picker, the bot's farming (`bot.ts`), the gear page's `LineCost` and the dials page's rank table. Under the moon the
  first set's ranks a line has skipped (`rankAfter`) are asked for by nobody.
- T5 (must) No rank bought before is taken back, and a save's materials stay.

How far it reaches. As the Hunt starts climbers hold no boss's drop but at most one, so the first ranks point back to
towers II to V, where the trophies are as well; by its end they hold plenty of everything. In the Hunt a climber buys
the first four to six of the fifteen on every line, gold being the brake, and then the moon's bands open and skip the
rest. When tower X falls no climber has one of the second set's yet, and twenty hours after the Reborn they had 0 to 15
of 105. So it gives the Hunt's gold and the first set's spare things a use, and it is what is left to buy until there is
a third set. A line's fifteen take 715 to 3,404 of one common today (926 to 4,427 in the second set). At the end of the
Hunt climbers held 207 to 246 rares, 249 to 301 boss's drops and 601 to 663 chest materials that no gear asked for.

## 5. New work for the alchemist

Small. The bot uses no additions and learns no moon form, so no pace moves.

- K1 (must) The alchemist studies the chest materials of the five blood towers as he does the first set's: five more rows
  in `ADDITIONS` (`data/alchemy.ts`), each its pale twin's effect `ADD_BLOOD_RARE` as large. Today four of the five have
  no use but the merchant once six of each are spent, two for each piece's raise.
- K2 (must) A pale addition and its blood twin never count together. Today they would, set on two potions
  (`potionPowers` counts each addition once, and these are two).
- K3 (should) Once a recipe's moon form is in the book, its old bottle works an hour in place of half an hour. The moon
  form stays short and half as strong again. Today both take one knowledge and the old one is only weaker to drink, so
  it is worth brewing only to steep it, and nobody keeps an old bottle up: steeping is the one late job the alchemist
  has for the first set's commons. An hour gives a third more in all for a knowledge, the strong one more while it
  counts: a choice in one glance, long for a night, strong for a boss. Not the drinks for gold, experience, drops or
  stones: an hour of Gilt would pay for itself.
- K4 (should) A material's row in the Codex says who else wants it than the gear, which it names today: a potion,
  research, the merchant.

Two bottles a brew would do the same for the old recipes and is left out: a pale bottle is steeped into a strong one
with no knowledge, so it would also halve the price of the strong ones.

## 6. Two more skill ranks

Small. The pacing run holds nothing after tower X.

- X1 (must) From the Blood Needle's clear on, a climber's skills go to rank 8 (`SKILL_MAX_RANK` asked per climber).
- X2 (must) The ten trainings follow today's price curve (`trainCost`): 1.7 to 1.9 million experience and 0.5 to 0.6
  million gold for all ten, 5 to 10 hours of tower X's gold. Two of the six climbers held that experience three times
  over.
- X3 (must, with 3) The Reborn grows a fifth stronger in health and blows (`final.blood.hp`, `final.blood.power`),
  fitted again when this is built. The owner (2026-12-13) wants the Pentagram and a pact to be what wins it, "a soft
  requirement", and the two ideas together would take that away.

- X4 (should) From then on a knowledge can also be paid with experience alone: about four times as much of it (91,000 at
  tower X) and no gold. After the ten trainings only knowledge and the plan's slots take experience, and gold is what is
  short.

Wins in 100 on the Reborn at tower X's clear, on the boards and pacts the climbers really had then:

| | Hunter 1 | Hunter 2 | Knight 1 | Knight 2 | Spellwright 1 | Spellwright 2 |
| --- | --- | --- | --- | --- | --- | --- |
| Today | 0 | 23 | 0 | 0 | 0 | 0 |
| In the boss's setup, at rank 8 | 28 | 53 | 7 | 52 | 5 | 3 |
| ... the Reborn a fifth stronger | 1 | 15 | 0 | 24 | 0 | 0 |
| ... a third stronger | 0 | 4 | 0 | 6 | 0 | 0 |

With every line of the board lit and Judgement bound, one rank alone seldom shows (7 of 30 single ranks took a climber
5% higher in tower X), and all ten took it 5 to 19% higher. On the boards they really had, all ten were worth about two
to six rooms. Opened from tower VII on instead, the ranks made both Hunters and both Spellwrights 9 to 20% faster to the
Blood Needle's clear, one Knight 21% faster and the other 54% slower.

## 7. The Unsealed rises again

Small.

- B1 (must) The Unsealed can be fought again today, always the same. With this, every win makes it a tenth stronger, in
  health and in blows, until the climber stops beating it. (should) A win in under 90 seconds counts as two, so that a
  climber who comes back late does not face a dozen easy ones first.
- B2 (must) A win adds one to the count on its card and in the Record, and pays nothing, as every attempt (F5 in
  `final-boss.md`). The count is the climber's, with its repair, and is read where the boss is made, so the card's
  forecast knows how strong it is (`buildKey` in `forecast.ts` has to know the count too).
- B3 (must) Only its first fall sets the Blood Moon's mark and plays the scene, as today (`noteReached`, the milestone
  `final`).
- B4 (should) The card says how strong it now is and how often it has fallen. What a usual attempt takes it says already.
  Once tower X is cleared its card on the Towers screen is the only way to it: the Needle's gate offers the Reborn then.
- B5 (must) When a third set comes, the Reborn does the same all through it.

Measured, how many wins in all the middle one of six climbers had in reach (half its attempts won) as it stood: 1 at the
Unsealed's fall, 6 after tower VI, 9 after VII, 12 after VIII, 15 after IX, 16 after X. The Reborn can do none of this
yet: at tower X's clear the middle climber beats it at six tenths of its strength.

## 8. A record from the first day

Small. It is the Records page `menu.md` has had open since 2026-12-13 (M7).

- C1 (must) The Codex gets a Record page from the first clear on: the road (hours and level at each first clear), the
  fastest climb to the top of each tower, the deeds, and the climbers side by side. The road and the deeds are kept
  since 2026-12-16 (`c.deeds`) and shown only after the last boss (`EndScreen.tsx`); for an older climber the page says
  that it counts from then.
- C2 (must) The fastest clear of each tower is kept with the deeds. It starts from the climbs the save still holds
  (`save.climbs`, the last 200 of each climber in each tower).
- C3 (must) The forecast of a tower the climber always clears also says how long a clear takes ("Clears every climb in
  3:22"), beside the health left that it shows today, so getting stronger still shows there. The game works it out
  already and draws it nowhere.
- C4 (must) The end screen stays, on the same parts, behind whatever the last content is.

## 9. Old towers under other rules

Large, and it wants its own spec first. This is the shape, with no musts in it yet, and what was measured. The first
step would be one climb as a try-out, the Crooked Spire under the Weighing: there the measurements below show a real
choice, and if it is no fun the rest need not be built.

- G1 A cleared tower can also be climbed with the rule of another tower of its set in it: first at about seven tenths of
  the newest cleared tower's strength, then growing with the climber. The towers' own climbs stay as they are, tower I
  raw.
- G2 Sixteen such climbs open when the Needle falls (four in the Crooked Spire, three in each of the others), and the
  blood towers' when the Blood Needle does: the two places where the game goes quiet.
- G3 Each is won once and lights a small sign on its tower's plate. No page, no list, no count, no mark on the dock.
- G4 A tower's first sign brings its rare find and its last one its epic (the alchemist's, `FINDS`). The legendary stays
  with time. That softens the owner's pick of 2026-12-16 ("Scarce"): today a rare takes about 2 hours in its tower, an
  epic 12, a legendary 72.
- G5 A climb pays what the newest tower pays a minute, so it is never a better farm, and it is never a hunt as well.

Measured in the Crooked Spire's rooms, wins in 20, two climbers a class (the two Knights at the start and the two Demon
Hunters at the end are the same climber in all a fight reads):

| | Demon Hunters | Knights | Spellwrights |
| --- | --- | --- | --- |
| Fresh from the Needle, 70% of its strength: stacking venom, every monster made venomous | 0, 1 | 1, 1 | 0, 0 |
| ... the sea mends | 6, 2 | 6, 6 | 0, 0 |
| ... the Weighing | 1, 2 | 8, 8 | 0, 0 |
| ... echoes | 10, 10 | 9, 9 | 0, 5 |
| At the Hunt's end, 100%: stacking venom, every monster made venomous | 12, 12 | 17, 15 | 14, 13 |
| ... the sea mends | 12, 12 | 18, 15 | 14, 10 |
| ... the Weighing | 13, 13 | 3, 2 | 15, 18 |
| ... the Weighing, leaning on health | 0, 0 | 19, 18 | 0, 0 |
| ... echoes | 17, 17 | 20, 20 | 18, 17 |

So a rule can turn a build round (the Knights' under the Weighing), but each rule and each class needs its own strength,
which is most of the work, and the other twelve climbs are not measured at all. Towers I, IV and V have no venomous
monster of their own, so there the first rule has to bring the venom. A climb takes four to nine minutes.

## What a new set brings

Filled in before a set is built. An old system with nothing in its row for two sets in a row is woken or folded away.

| System | What it gets |
| --- | --- |
| Levels | The set's own stretch |
| Skills | Two more ranks |
| Gear | Five bands, five tiers, and fifteen last ranks that ask for the set's own fifteen things (idea 4) |
| The Hunt | A few new perks, paid with the trophies that lie spare; its page folds away again when they are learned. Or what [perks-rethought.md](perks-rethought.md) brings, once the owner has picked there |
| The last boss | The one before rises again through the whole set (idea 7) |
| Tower rules | One new rule, also laid on a few old towers (idea 9) |
| The alchemist | Recipes that take one new thing and one old |
| The Pentagram | Its next step, or it folds away |
| Other climbers | One question asked of the account record, such as a door that wants two climbers |
| Merchant, plan, Timewarp, time away | Nothing: they grow by themselves |
| Something new | One mechanic of its own, and one new page at most |

Two of these are the owner's own: later sets bring a new mechanic (2026-12-09), and a later unlock asks for clears on
two climbers (2026-12-07, `endgame.md`). One goes back on a call of the owner's: since 2026-12-13 the Hunt folds away
when its tree is whole, in place of more ranks under the moon.

## Left alone

- **Gear tiers**, **blood towers**, **moon forms** and **the Timewarp** do their work as they are. A warp is rare on
  purpose.
- **How fast knowledge comes.** Three an hour is what makes every bottle a choice.
- **What time away pays** is the owner's call (2026-12-16) and stays.
- **The Pentagram** was whole 92 to 127 hours after the moon rose for five of the six climbers, and then its dust and
  chisels are worth nothing. That end is right: its next step belongs to the next set.
- **The Hunt's page** stays folded away once its tree is whole, unless the perks are built anew: the owner asked for that
  the same day, and [perks-rethought.md](perks-rethought.md) has five designs for it. The one recommended there keeps the
  page for good, and then M4's word on the perks and the trophies of idea 2 follow that spec.
- **No new levels.** Eight more past 60 are worth one or two rooms in tower X, two more ranks in every skill two to six.
- **The price of a training** in towers VI and VII. It looks steep (36,000 to 39,000 gold from the 25th on) and the bot
  buys none, but that is the bot never saving up: the best training did as much there as the gear the same gold buys.
- **After the last boss** the game ends until the next set. Nothing here pretends otherwise.

Worth keeping for later: upgrades that lengthen the time away window (the owner's wish of 2026-12-08, `idle.md` Q1), which
a new set could sell.

## How it was measured

Six journeys of the balance bot (Knight, Spellwright, Demon Hunter, two seeds each) from a new climber to the Reborn: 121
to 279 game hours, 177 in the middle, with a save at the end of every stage. The rest are forecasts, whole hunts and set
two again from those saves with one thing changed. One Knight never beat the Reborn (147 attempts in 100 hours), so what
is said of the time after it rests on five.

The bot uses no merchant, Timewarp, plan, additions, moon form or find, so what is said of those was read from the code.
It also ran into the Auto-drink fault (M1, mended since) itself: from the Hunt on no potion worked in any of the six
saves, so these are climbers without potions. What real players do is in the PostHog project (`docs/usage-tracking.md`),
which could not be reached from here: look there, before 2 and 3 are built, which pages players stop opening, and when.

Five other plans were drawn up without seeing this one, and three judges (one for the owner's taste, one for the economy,
one for the code) weighed all six. All three put 1 first and 2 before 3, and none would build 9 now, though one would try
a single climb. What they improved is worked in. They differ on one point: two want the merchant to pay for everything
from a purse (the gold of 500 kills, full again in 12 hours). It is left out here, because the owner said on 2026-12-20
that active play may be faster.

## Where it goes in the code

The requirements name the functions. In short:

| Idea | Where |
| --- | --- |
| 1 | `alchemy.ts` and `absence.ts` (M1), the words in the files named in M4, `pentagram.ts` (M5), `merchant.ts` (M6), `ui/Dock.tsx` (M7) |
| 2 | Grows from `plan.ts`: a step that knows where it came from. The links stand on the prices (`UpgradesGear.tsx`, `UpgradesHunt.tsx`, `UpgradesAlchemy.tsx`), the card in `AwayNotice.tsx` |
| 3 | A module of its own in `src/game/`, before `run.ts`, with its repair in `save.ts`. The setup goes on where the next climb sets off, `Upgrades.tsx` shows them, `meditating.ts` writes meditation's answers into them |
| 4 | A table beside `TOWER_MATS` (`data/gear.ts`), read through `gear.ts` by everything named in T4 |
| 5 | `ADDITIONS` in `data/alchemy.ts`, `alchemy.ts`, `Codex.tsx` |
| 6 | `skills.ts` and `data/skills.ts`, `alchemy.ts` (X4), the `final.blood.*` dials (X3) |
| 7 | `run.ts` where the boss is made, a count on the climber with its repair, `TowerSelect.tsx` |
| 8 | `endStats.ts` and the parts of `EndScreen.tsx`, `Codex.tsx`, `ForecastView.tsx` |

## Checks

- `npm run pacing`, whole, after 1, 4, S9 and the mend of question F: no new miss.
- `node scripts/golden.cjs` before and after 2, 3, 5, 7 and 8: none of them may change how the bot's games play.
- `node scripts/hunt.cjs` after 4, and `node scripts/bloodfinal.cjs` after 6 and S9.
- `node scripts/calendar.cjs` after S8: the biggest return stays as small as it is.
- A test for every must, and `save.test.ts` for every new field.

## Open questions

Each with a recommendation. The letters are the page's; a letter with a number behind it is always a requirement.

- **A. Which ideas, in what order?** What is left of 1, then 2 and 3: they reach the most systems and move no pace.
  Before 2 and 3 are built, look in PostHog which pages players stop opening. Then 4 to 8 in any order; 7 and 8 are
  small and touch nothing, so they can also go in earlier. 9 after a spec of its own.
- **B. May the gate change the setup by itself (S3)?** Yes. It says which is worn, and every setup starts as a copy.
- **C. May a night away wear Farming (S8)?** Yes, by S3's rule and still at half pay. For a player who
  pushes on no day changes, and it helps a climber left in an old tower: on the Hunt, on a Fetch and after tower X. Not in
  a tower still being climbed, where it would bring tower V a tenth sooner.
- **D. May the last gear ranks ask for other towers' things (T1)?** Yes. On 2026-12-19 the owner ended other towers'
  materials paying for a rank unseen; here the price names them.
- **E. Is "What a new set brings" the rule from now on (R1)?** Yes. It says yes to 4, 7 and a part of 9 for every new
  set as well. The Hunt's row goes back on the owner's call of 2026-12-13, or follows the pick in
  [perks-rethought.md](perks-rethought.md).
- **F. What to do about the Blood Moon's mark?** The first time the Unsealed falls, the points and potions worn in that
  second set how hard the climber hits for the rest of the game, if that is above its class's own mark (`moonFrom`,
  `MOON_FROM`). A build made for it (two thirds in power, a third in speed) keeps 15 to 31% more for good, 34 to 54%
  with four potions, and nothing says so. Advice: read the mark as if every climber wore that build, so there is nothing
  to know, and fit set two's monsters to it again. The smaller mend: leave the potions out and say on the Unsealed's card
  what its fall fixes. Either way no hit may fall as the moon rises.

Smaller ones, taken as written unless the owner says otherwise: the vision is free when it finds nothing (M5); the
merchant's clear-out pays less for each lot (M6); a plan slot stays three times as dear from level 35 on, before the
moon has risen (`ISSUES.md`); the ranks open after tower X, not inside the blood towers (X1); the Reborn grows by a
fifth (X3); a win over a risen boss pays nothing, which is taste and not pace (B2); which find a sign brings (G4); the
second setup is called Farming, though the switch at the gate says Farm and means "stay here" (Earning would keep the
two apart).

One that is not in any idea: the first clear opens five things in the same minute (the next tower, the alchemist, the
merchant, the plan and a longer time away), and then no new system comes until the Hunt, a day or more of climbing later.
The merchant could come with tower II's clear instead, for new climbers only. Worth a try.

## Progress log

- 2026-12-22: every system read, six journeys measured, the ideas drawn into the game's own screens for a page the
  owner can look through (link at the top). Five other plans and three judges weighed in ("How it was measured"). The
  faults found on the way are in `ISSUES.md`. Nothing is built.
- 2026-12-22, later: the Auto-drink change (M1) played through the Hunt and the blood towers, replayed and in fresh
  games: about 2% shorter there, two known misses a little worse (idea 1).
- 2026-12-22, evening: main mended the Auto-drink fault itself (M1), for players and not for the bot, so the pacing run
  does not move.
- 2026-12-22, evening: the owner asked for the perks to be rethought. That has a spec of its own,
  [perks-rethought.md](perks-rethought.md); the Hunt's lines here point to it.
