# Known issues

Problems found and not fixed yet, with the evidence for each. Add an entry
when you find one; delete it in the commit that fixes it. "Rooms" below is
forecast depth (the Crooked Spire has 23 rooms, the Twin Fangs 24); one
climb's luck moves a result by about ±0.8 rooms.


## The secret climber: his second act, and what was not tried (docs/specs/clown.md, 2026-12-22)

The owner: his balance is for later. The bot's medians against the pacing function (`node scripts/pacing.cjs --class
clown`; 24 seeds of set one, 4 hunts, 16 climbs of set two). None of it is in `scripts/pacing/known.json`, which is the
owner's, so `npm run pacing` exits with 1 for him:

- Set one is in every band: 1.9, 2.5, 5.2, 8.2 and 10.7 h, 28.5 in all (target 30.2). His hunt takes 30.8 h (band to
  31.3) with one wait of 115 minutes for something new (line 60).
- Set two takes him 60.2 h (band 71.5 to 96.8). Every climb finishes it, but unevenly: 5.7, 8.3, 17.9 and 27.6 h, then
  1.3 h in the Blood Needle (band from 23.2). He is 4 to 5 levels short up to the Blood Beacon's clear and at the cap of
  60 before the Blood Ziggurat's. That tower's boss asks for all of that growth, and in the Needle every gag of his
  echoes, so about two thirds of it would do there. His blood bands (`band.clown.size.5` to `.9`) move both together:
  parting them takes a rule that all climbers share.
- The second final boss falls to him (`scripts/bloodfinal.cjs` from four of those clears, 30 h at most each) after 7.0,
  15.8 and 23.4 h of the Blood Needle with his whole board, and once not at all; with an empty board never.
- On the sheet he is not the light climber the spec's C5 asks for. At the same level, ranks and points as the others he
  has the most health and does the most damage a second of the four from the Beacon's door on: at the Ziggurat's 494 and
  306 (the Demon Hunter 383 and 230, the Spellwright 364 and 203, the Knight 337 and 172). From the Beacon's door to the
  Needle's he stands 1.3 to 1.6 times the blows the Knight does, before any of them misses him. His class's own numbers
  are near the Demon Hunter's; his tables in the fights (`REAL_HEALTH.clown`, `REAL_POWER.clown`: fitted to the pacing's
  hours and to nothing else) and his first gear bands are not.
- Not measured: his drops and gold tower by tower (`MAT_YIELD.clown` was fitted to his pace, not counted), the worth of
  each gag and alteration by itself, and the calendar.

Not tried, or seen and left:

- Nobody has heard his sounds: the honk, the pies, the applause, the clown car and the cushion above all. They were
  judged by their loudness and their spectrograms.
- The peek was tried on Chromium's emulated phones and tablet, never on a real one.
- What he costs a machine with a GPU is not measured. Without one, on a processor slowed four times (`scripts/bench.cjs
  --only room`, the Blood Spire at 4x), the room draws about 30 frames a second with him as with the Knight (two runs of
  each: 29 and 32 with him, 32 and 29 with the Knight), though he is 60 drawings a frame against 45. Seltzer Spray makes
  the most drawings of any effect (27 in its busiest frame, 12 the most of the others') but takes no more time than
  theirs. The peek keeps the frames in step (counted as `scripts/frame-steps.cjs` does).
- His Upgrades and meditation pictures are painted once, so both graphics settings show the same ones
  (`actorSheetAuthoring.ts` and the `build-actor-*` scripts do not know him).
- With four cards on the class select a pedestal is 300 wide: the tip of the Knight's sword and of the mallet leave its
  frame for 3 to 5 of the 49 frames of a lunge (a little with three cards too).
- A save the game cannot read loses who was found, though its backup still says so.
- He adds 31 kB to the script every player loads (gzipped; 26 of it before the first picture), and his nine loops on
  the Gags page weigh 5.4 MB (the other climbers' 21 weigh 7.1), each loaded when its gag is looked at. A player who
  has not met him loads none of his picture files (his menu icon and five small meditation pictures, 5 kB in all, ride
  in that script).
- The Demon Hunter's loops were recorded while real time leaked into the recorder's clock, and play up to three times
  too fast (his shots come about every 5 frames, not 14). `scripts/upgrades-art/loops.cjs` is right now; the approved
  loops were left as they are.

## The Eclipse keeps a stun it withdrew with (the secret climber's review, 2026-12-22)

When a stun is on the Crimson Eclipse as it withdraws behind its shards (`withdraw` in `combat.ts`), nothing of it wears
off there: `stepPack` leaves a withdrawn enemy before `wearOff`. Shield Bash, Glacial Tomb (its ice too) and Flash of the
Cross all do it when their own hit is the one that sends it back: 1.25, 2.75 and 1.6 seconds were all still there after
30 seconds behind the shards, on `main` without the secret climber. So it stands there under its stars, or in ice, for
the whole phase, and steps up again with the rest of the stun to serve. Clearing it in `withdraw` (as its slip and the
custard are) is a line, but takes those moments from every climber's last fight, which was sized with them.

## A tab that slept while another took the game over writes its old save back (2026-12-23)

"Play here" in a second tab asks the first to save and let go, and takes the game by force when it hears nothing for
`TAKE_WAIT_MS` (`src/tabLock.ts`), as from a tab that the browser or the phone has put to sleep. When that one wakes, it
hears the old request first, and saves before it steps back (`channel.onmessage`); or its loop saves on its first turn,
before any word reaches it. What was done in the second tab since is gone if that is closed by then, and else until its
next save. Shown with the first tab's process stopped (a level bought in the second was gone, three times in three); a
tab that Chrome itself froze lost nothing, and a real phone was not at hand. A page from before a deploy does the same,
over a save of a newer version too, which it only looks at as it loads: no mend reaches that one.

Tried, and it held in six of six: the request says when it was sent, and one heard later than `TAKE_WAIT_MS` saves
nothing; and the loop's first turn after so long a gap asks `navigator.locks.query()` whether the lock is still this
page's before it does anything. A query that fails must not leave the game standing, and a tab hidden for over five
minutes, whose timers Chrome slows, is still to be tried. No help: no save where the stamp beside it is not the page's
own (a page that has just woken still reads its old copy of the storage).

## A long climb history makes every save large, and Chrome then writes it late (code audit, 2026-12-22)

One climb in the history takes about 235 characters, and `CLIMBS_KEPT` (200) are kept for each class in each tower:
up to 470,000 characters for one climber through ten towers and 1.4 million for three. All of it is stored again
with every save, every few seconds. (The page no longer spends time on it: its text is kept and only put together
again when a climb is recorded, `historyText` in `store/saving.ts`.) Chrome writes a page's storage to disk at a
limited rate: with a save of 470,000 characters a browser killed after nine minutes of play came back a minute behind
(the same with 1.4 million), with a small one 5 seconds behind. Closing the tab or the browser loses nothing; a crash
or a power cut does. (The usage log had the same effect ten times over, and is small and seldom written since this
audit.) Fix: keep the history under a key of its own, written when a climb ends, or fewer climbs of the towers left
behind.

## What is left of the wait after a night away (2026-12-22)

Time away is counted in the background (idle.md A11) and freezes nothing. Two waits are left:

- A farming plan at the very end of the game counts for about 14 s on four cores (four steps in the last tower: 163
  climbs, 26 s of one core's work), a phone longer. A step often ends a little short of its count where `payPlanned`
  splits the stretch, and what is left of it is sampled afresh: 8 legs for 4 steps there. Fix: take that remainder at
  the rate its first leg found; it moves what such a plan is paid a little.
- Opening the game takes 0.9 s to its first picture for a new player and 1.6 to 1.9 s with a late save, on a cloud CPU
  slowed four times (medians of five cold starts, `scripts/bench-scenery-startup.mjs` for the painting alone; 1.2 and
  2.0 to 2.5 s before each tower's scenery and figures waited until they are seen, 2026-12-22). What is left is spread
  thin: the script itself, the page's first tree and first layout, the Spire's scenery (about 0.1 s of it) and the
  figures in the first room.

## What the audits of 2026-12-22 saw and left

Two audits in one day: the code read whole, then speed, drawing and the player's side by measuring, by pictures at many
window sizes and by play at every stage, each finding checked by someone who had not made it. What was certain is mended.
Left, as each is a choice, rare, or not certain:

**Choices for the owner**

- An alteration's Learn takes two presses because it cannot be undone, and a double click gives both (`learnTwice` in
  `ui/Upgrades.tsx`; `pressTwice` in `store/upgrades.ts` is written the same way). Passing over a second press within
  about 400 ms of the first would close it; the comment there says that nothing runs on a clock.
- A second tap lands on what has come under the finger: Settings' Close and then the Timewarp's button (phones), the top
  bar's Warp and then the rift's page, Retreat and then Meditate, the plan's X twice for two steps. One press undoes
  each. A guard over every button was built and left out: it would also swallow a quick press on another button. If it is
  taken up, place by place, as `LeaveAsk` does (what comes under the finger is harmless, or dead for a moment).
- On a phone held upright the Towers screen opens at Tower I: from Tower V on the climber's own tower is out of view (the
  Codex brings it into view). And the "... cleared!" button leaves the window's header as the next climb sets off, which
  moves the page under it up 41 pixels beneath the finger.
- The welcome card after time away stands on the Climb tab only, and the map's gate card then names nothing to do where
  the room's does.
- The merchant says "He takes it at a fair price" beside "10% under usual"; and his whole stall falls by 40% in front of
  the player as the climber first sets foot in the next tower (`WORTH_BEHIND`).
- The plan's − and + do not come back to the same count (60, 54, 59), and it offers what brings 0 an hour.
- The last monster of a room fades within 0.2 s as the climber walks on, so that nobody walks through it
  (`DYING_FADE_MS` in `render/scene.ts`). In a room with a ladder, where the elites stand, it falls to the end and the
  climber walks through it on the way up. Fading it there too is one word in `follow` (`ui/FxLayer.tsx`), but takes
  every elite's collapse out of sight; a climber who sets off half a second later would show both, and cost each floor
  that half second.
- Smaller words and figures: regen reads "0.0" early on; the Pentagram's page can say "7 better stones" and then "Set 8
  better stones" (one of them only once the others are in); Research's Repeat does not start again after a short batch
  (its tip says so); meditation's first guess of its length was 5 to 7 minutes where it took 45 seconds; the Handbook
  writes 2,152 where the panel writes 2152; the bag's filters are gone once the window closes; on the Towers screen the
  tune stays the gate's while the climb's own sounds go on.
- Toasts stand over the gate card and, on a phone, over the Map and Room tabs; the welcome card and a clear's card up
  together squeeze the chart low; a summit reads "Floor 1 of 1"; the text font's made-up bold on "Cleared.", on the
  tower's name in the clear's news and on the rules' names in Tower lore.

**Drawing, small or rare**

- The strip "Progress is not saving" covers the words of meditation's buttons for as long as the browser refuses to save.
- Near-square windows under 500 high take the phone-on-its-side layout with a panel too narrow for it (575x499: 141
  pixels); from 700 wide it is fine. On a phone on its side the longest names in meditation's "Weighed" list end in dots.
- A pack's status words end in "2 m..." on phones; a claw or the hammer crosses the last digit of the climber's health for
  one to three frames, and so do the Unsealed's flames; a flying jelly's or a Bone Guard's head covers a letter or two of
  the status words under its plate; with three shards standing the tips of the Eclipse's corona still touch the first
  letters of the nearest one's name; at 1420x800 a star peeks out behind the "F12" of the map.
- Back in the room in the middle of a walk or a climb up, that walk starts over; and one of a pack that steps up stands in
  its new place at once, its lunge cut off.
- Back in the room while the victory banner is up, a boss that fell within half a second of the tab being left (two
  seconds in a first clear's last stretch at 4x) has its last blow, that number and its gold played over it where it lies:
  the climb's clock stands still from the win, and `JUMP_S` in `ui/FxLayer.tsx` reads that clock. Asking
  `scene.wasAway(now)` there too, as the figures do, closes it (tried; no move of a climb in view was lost).
- At 2x and 4x on a phone, a number that is still adding up keeps the height it started at while the enemy's plate grows
  under it as its status line takes a second row, and lies over part of the name: at 390x844 in 23% of a Knight's fight
  frames in the Blood Spire at 4x (a third of the letters as a rule) and in 9% at 2x. Lifting it to where a new number
  would stand, before `merge` in `addFloats` (`ui/floats.ts`), brings that to 8% and 3% (tried, before the plates beside
  a boss had places of their own).
- The status words of a shard in front of the Eclipse run under its corona at 1420x800 where they are longer than the
  plate: "Stunned · Wounded · Cowed" reads "Stunned · Wounded" (a phone wraps them). Letting the line wrap there needs its
  second row counted in `plateHeight` (`ui/floats.ts`) too, or the numbers land on the name (tried together: all is read).
- A Glass Shard whose Mirror fells the climber on the very blow that breaks it stays standing there with nothing left on
  its plate, and falls in the same place as well: `enemyDies` (`game/combat.ts`) leaves it in the climb of a climber who
  is down. Rare: of 1,800 climbs simulated from the Blood Needle's door the Mirror ended 75, none of them on that blow.
  Mend it where it is drawn (tried, alone and in a pack): `foesOf` (`ui/climbView.ts`) leaves out who has no health once
  `run.phase` is `dead`. Taken out of the climb itself, the climb would count as less deep (`runDepth`).
- Meditation's answer for experience or gold loses the ends of its row of towers, the best one first: at 1420x800 and
  smaller with ten towers open (1920x1080 has the room), on a phone held upright from six, and from eight the best is out
  of view there (the words over the row name it). Letting the bars shrink (`flex: 0 1 150px; min-width: 0` on
  `.med-towers > span`, the row stretched and centred) and showing five at most upright, the best being first, closes it
  (tried on the page as it is served).
- The page's very first frame shows the room without its wall for about a tenth of a second, while its pictures decode;
  meditation's first opening shows the climber on black for one frame; switching from Classic to Enhanced and opening the
  Towers screen at once can show the plain shapes for a moment.
- Chrome on Android may flash its pale blue tap highlight over the game's buttons (nothing in the stylesheet turns it off;
  not seen, as no real phone was at hand). On an iPhone that flash may be a tap's only answer: try both before changing it.
- The dials page is 68 pixels wider than a phone.

**Cost, small**

- The action bar's skill tiles are the largest part left that Preact draws in a fight (about 14 ms a second), and the
  enemy's tip is put together again in every frame (`foeTip` in `ui/room/Foe.tsx`).
- In Enhanced graphics a monster's detailed art is worked out in the frame it first shows in (2 to 37 ms at a 4x throttle,
  once a kind). The Pentagram's first opening still paints and encodes up to 60 pictures of stones.
- The page's script is one file of 940 kB (344 kB gzipped). What few players open at once (the Codex, meditation,
  the Pentagram's painter, the end screen) could load when first opened; a tab left open over a deploy would then ask for
  files that are gone.
- The sound's audio context runs on, silent, while the tab is hidden, and the music's volume is set again about
  twelve times a second (`tick` in `music.ts`). Suspending it as the tab hides would let a phone's sound rest; not
  measured, and coming back must be tried on a real iPhone.
- An addition that ends with its bottle counts in the forecast for up to one climb longer.
- The bot leaves a recipe be once its shelf has run dry, where a player's climber drinks again as soon as a bottle
  stands there (`keepUp`), so the pacing counts fewer potions than a player with Auto-drink on drinks.

**Code and tools**

- A tab frozen (or a computer asleep) mid-climb, with a farming plan whose first step is in another tower, comes
  back with that climb gone from the history: `payPlanned` goes to the step's tower without ending it. The time is
  paid right.
- The enemy in the room leads to its Bestiary entry (`role="button"` in `room/Foe.tsx`), but the keyboard cannot
  reach it: a stop that comes and goes with every fight would be worse. The Codex has the same page.
- `index.html` forbids zooming by pinch (`maximum-scale=1`): Android follows it (iPhones do not), and the small text
  on a phone cannot be made larger there.
- A page the browser brings back over a new version starts its forecasts from the script it kept (`src/startWorker.ts`),
  which leans on the browser calling such a page `back_forward` and holding it in its cache: tried in Chromium only. The
  sure way is to build the worker into the page (`./forecast.worker?worker&inline`), for 50 kB more gzipped at every start.
- The Check workflow runs twice for every push to a branch with an open pull request.
- `scripts/` is not type checked: the actor art scripts had been broken unseen. `tsc` over them finds nothing else
  today (the frozen copies in `scripts/baselines/` apart).
- `stepUpCost`, `graftStepUps`, `junkSpare` and `afterSet` in `pentagram.ts` are used by tests alone since the
  page's rework, as `transmute` is (below).
- Many entries in this file are from before the retune and name things that are gone (`skillLean`, `bulwarkArmor`,
  `UP_PAY`, `FIRST_RANK_PRICE`): worth a pass that measures each again or drops it.

Not tried in either: a real phone or tablet, Safari and Firefox, and a machine with a graphics card. Nine and ten hours
of play through the real page, on a fast clock and with every window opened each ten minutes, left its memory flat.

## Set two is off the pacing function (2026-12-20)

`npm run pacing` holds the game against the pacing function (`docs/specs/pacing-function.md`). On main 5372d10
(24 seeds through set one, 4 hunts, 6 climbs of set two from each win) set one and the hunt are on the curve for
all three classes; set two has 11 known misses, kept in `scripts/pacing/known.json` (a change may move them towards
the curve, never away). Medians against the targets:

- The classes are far apart: set two takes the Knight 103 game hours, the Spellwright 85 and the Demon Hunter 69
  (target 84, band ±15%; the Hunter misses, the Knight is unsure).
- The Blood Spire is 10.3 hours for the Knight and 4.4 for the Hunter (target 7, ±25%), and the Knight's Blood
  Fangs is no longer than his Blood Spire (0.99x; target 1.45x, at least 1.20x).
- The Knight's Blood Beacon is a wall: 21.3 hours (target 14.7), 2.3x his Blood Fangs.
- The Hunter's Blood Ziggurat is shorter than his Blood Beacon: 13.1 hours (target 21.3), 0.90x.
- Levels come late and then all at once: the Spellwright and the Hunter gain 2 levels in the Blood Spire (37,
  target 40) and the Spellwright is at 46 after the Blood Beacon (target 50), while the Knight reaches the moon's cap
  of 60 at the Blood Ziggurat's clear, a tower early (see also the level cap at the Blood Needle's door).
- Unsure (outside the band, within luck): the Spellwright's Beacon is 2.23x her Fangs (band to 2.12x) and her
  typical wait there 6.2 minutes (line 6.15).

Played figures and the full table: project files, `pacing-function/`.

On main dc12f09 the same run gave 8 misses (the Hunter's set two total and the Knight's Blood Beacon now worse than
known; the Knight's Blood Beacon and Blood Ziggurat jumps and the Spellwright's and Hunter's Blood Fangs levels new).
With the merchant branch (2026-12-20) 6: those last five, plus the Spellwright's Beacon jump at 2.34x (band to
2.12x; main 2.22x, unsure), from her Fangs 3% quicker and her Beacon 2% slower. Logs: project files,
`merchant-tab/pacing-fn-*.log`.

After the audits of 2026-12-22 the run gives those six again and no other (the Spellwright's Beacon jump at 2.34x, her
and the Hunter's Blood Fangs levels at 42, the Knight's Blood Beacon and Blood Ziggurat jumps at 2.29x and 1.11x and his
set two at 102 hours), 10 known misses hold and 8 are unsure. The Knight's Blood Spire is in its band again (8.5 hours):
`known.json` can drop it when the owner next changes that file.

## The UI sweep: what was seen and left (2026-12-17)

Every screen was photographed at 48 window sizes from saves at six stages and read by a detector for clipped,
cut-off and overlapping text (the scripts and the pictures are in the project files, `ui-sweep/`). Fixed in the same
change: see its commit. Seen and not fixed, as each is a layout decision and not a slip:

- A small window that is neither upright nor a phone on its side (a folding phone open on its side at 717x512, a
  browser window of 800x600 or 500x500) gets the wide layout shrunk to fit: its text is 5 to 7 CSS pixels. Neither
  the upright column nor the side layout fits there as they are (the side layout's panel would be 300 design pixels).
- A phone on its side draws its text at 6 to 8 CSS pixels (known since the mobile pass), and at 400x300 the Hunt's
  perk names and the progress tiles touch.
- The Pentagram's readout on a phone gives a bound pact's words a column 70 design pixels wide: seven lines.
- On a phone the away notice is under the fold: the gate card says the climbs made away, the notice needs a scroll.
- On a screen wider than 2.1 to 1 the game is letterboxed on plain black.
- Not checked: a real phone or tablet (Chromium's emulation only), Safari, a browser zoomed by its user or with a
  minimum font size.

## Buying from meditation: what is left (2026-12-16)

Built: the answer opens on the path, with Buy on its next step, on every row under it and one button for
every step that is ready (`docs/specs/meditation-path.md`, "Buying"). Not built or not checked:

- The tree's cards still only have Show and Follow: a branch is bought from by following it.
- After any buy the tree's tab is shut until the climber meditates again (the answer no longer fits the
  climber, `planProblem`), where the path keeps counting.
- With the path bought, "Weigh the next steps" on a save in the Ziggurat answered "nothing here is surely
  worth buying" while a point move of +11% stood in the rows: the path does not start on a point move alone.
- A tablet held upright shows the path and only the head of the rows under it; the rows need a scroll.
- Checked in a cloud browser only (1420x800, 1920x1080, iPhone 13 both ways, 360x780, an iPad upright), on
  bot saves: a Spellwright in the Ziggurat, a Knight in the Fangs, and a Knight in the Hunt with the final boss as
  the goal, a perk bought from its row. Not checked: a real phone, `scripts/frame-steps.cjs` and the bench.

## Experience has nothing to buy for the last third of the game (idle audit, 2026-12-16)

The bot's Knight reaches `MOON_LEVEL_CAP` at the Blood Needle's door (125
game hours) and plays 82 hours more: 1.3 million experience banked at the
door, 7.7 million at the summit, 11 million at the end (Spellwright 4.4
million, Hunter 2.8 million). Knowledge takes experience but its gold is
the brake, so the pile grows. One seed a class.

## The Blood Moon's slower growth: what it did to the worth of each thing is not measured (2026-12-16)

Under the moon a climber's hits grow by less than its sheet does
(`MOON_SLOW`, `docs/specs/retune.md`, T8), and the blood towers' health is
fitted to the bot's journeys. Power, speed and crit keep their worth beside
each other; what the sheet does not hold counts for more beside them: skill
ranks, the large stones (the Gravestone's reap, the Soul stone), a pact's
clock, Bloodthorn. Before it, what was not a plain hit was already 35 to
43% of a late climber's damage (one climb from each idle-audit save). The
balance report plays set one only, so no rule looks at act two: nobody has
checked that a spread of points still beats a dump there, or how much more
the Pentagram now carries. A save already past the win reads smaller numbers
after the update (a Knight at the Reborn's door about 1,800 a usual hit
where it was 7,300); its fights are as hard as they were.

## A rank of a speed line can lower the Power shown by a fraction of a point (2026-12-16)

The Power shown is what a swing does. Where a class's damage table is
nearly flat, speed from a gear rank or a level adds less to a swing's weight
than the swing rate takes from it, and the Power shown falls by up to 0.4
(the Hunter's Trigger at the win: 581 to 580.7; 17 of the 57 idle-audit
saves have one such line, in both sets, and one a level, by 0.04), and by more for a
new climber: a level 2 Knight's first rank of Balance takes it from 24.5 to 23.4. Damage a second rises every time.
A level can take more in a build whose gear is many bands ahead of it: a Knight of level 2 with power at rank 8 loses 5%
of it, a level 1 secret climber with power at rank 5 and no speed 3.6%. In the bot's journeys through set one (three
seeds a class, 92 to 97 levels each) no level lowered it for any of the four (measured 2026-12-22).
It was there before the Blood Moon's slowing, which makes it smaller. The
owner's rule is that numbers never go down: the fix is a table whose slope
stays over the swing rate's (about 0.16 late), and a refit of both sets
against the pins.

## The Unsealed's new phases: what was not measured (2026-12-16)

The phases were refitted so a keystone helps and does not unlock (`docs/specs/final-boss.md`, F16 and its log).
Fitted on one seed a class (a save every two hours of the bot's Hunt, attempts off) and held by the hunt pins
(Knight +10.9%, Spellwright +13.5%, Hunter +9.3%, as before the refit). Not measured or still open:

- Set two's pins: the first values (lighter top phases, the Echo at half) let the bot win a keystone short, two to
  three hours sooner, and broke two of set two's pins on main (Spellwright Blood Spire hours +42%, Knight Blood
  Spire level -5.1%). Mended the same day (the Echo at a fifth without Stillness, the heavier phases): the Hunt
  ends when it did before (28.7 / 26.7 / 22.2 h) and 71 of 72 pins hold. The one left is the Spellwright's Blood
  Ziggurat level, 53 against a pin of 57 (-7.0%, band 5%): with the boss exactly as it was before the refit the
  same run reads 54.5 (-4.4%), with the heavier phases and the Echo at half 54, so the pin sits at its band's
  edge and one level of luck breaks it. Not mended: nothing in the boss moves it reliably.
- Fresh from the Needle a usual attempt takes 6 to 10% of its health, and the Knight stands at 11 to 13% from
  hour 2 to hour 6, until Unshaken: the Toll without it is still the flattest stretch.
- A climber with no keystones at all, late in the Hunt (a player who never buys one), was measured by
  `final.cjs --ladder` on one seed only: 58% at 20 h for the Spellwright.
- `npm run balance`, set one's and set two's pins were not rerun: nothing before the summit reads the phases, and
  the golden fingerprints (69) match main.
- The Unsealed Reborn for a climber short of a keystone now meets the softer keyless rules too (half the damage
  bites, slow pressure). The bot holds all five there, where attempts are equal to main's to the digit; a climber
  a keystone short was not measured.

## The fights' scales: climbers off the bot's journey fight differently, and nothing measures it

Since health and damage are small for real (`docs/specs/retune.md`, T5),
the tables and the towers' blows and lives are fitted to the bot's
journeys, and the pins hold those. A climber far from them is not held by
anything: levels alone carry a gearless climber less far (the away tests'
gearless Knight needed level 13, then 15, where 12 cleared the Spire), a
tower's middle floors are lighter and its top heavier in the Spire, the
Fangs and the Blood Ziggurat (one test seed clears the Fangs in 83
minutes, the bound was 90), and percent bonuses laid over a hit (skills,
crits, perks, pacts) are worth more against monsters whose health grew
less. Late hits also read two to three times what the lens showed (a level
60 Hunter's crits 2,800 to 16,500 against about 4,500). The balance
report's rules pass (0 failed); a playtest of real builds has not been
done.

## The retune's gold: the Blood Ziggurat took hours from the Blood Needle, and nobody knows why

After the gold shrink (docs/specs/retune.md, T4), with trainings and gear
bought as before, every class is slower in the Blood Ziggurat and quicker in
the Blood Needle by about as much, set two's hours held (pins' seeds: Knight
+10% / -5%, Spellwright +9% / 0%; the Hunter +19% / -16%, band 30; on 12
other seeds the Hunter's are 12.2 against 14.3 hours and 24.9 against 20.5,
the set 63 against 64). The Ziggurat's band of gold 27% under its measured
worth and a little more experience there (`tower.bloodziggurat.xp` 0.47) hold
the pins, but the Hunter's are touchy there (more experience and he leaves
it at level 58, pin 55; before his speed points were trimmed, 0.54 gave +32%
hours) and the cause is not found. Guess, not checked: gold now grows gently with depth, so
low in a long tower it is plentiful and near its top short, where the band's
dearest ranks are bought.

## Set two: the classes are far apart

After the unification pass (docs/specs/alchemy.md: crit and haste past their
caps, moon levels at `MOON_XP_STEP` 3 times the curve, stones at
`STONE_TIER_POWER` 1.2, the bot brewing at the cap; `node scripts/blood.cjs
--from` the three harness saves at the win, one seed a class), set two takes
the Knight 48.3 game hours, the Spellwright 49.0 and the Demon Hunter 27.9
(target 52.5). Levels now arrive through all five blood towers (58, 57 and 54
at the Blood Needle's top; before, 60 in the Blood Ziggurat). The step alone
made it 55 / 55 / 33; the stone curve at 1.3 cut that to 40 / 37 / 29, so it
was set to 1.2. One seed a class moves a tower by hours: judge the next change
on more. The Hunter stays a third quicker everywhere past the Fangs and no
single number of his explains it (round 2's notes: `skillnum.hallowedHoly` is
about 5% of his damage). Next: the class gap under the moon (the Hunter's
`band.hunter.size.*`, Hallowed Bolt's pierce through packs, the Knight's kill
speed). Not every tower is longer than the one before: the Knight's Needle
(8.8) is shorter than his Ziggurat (15.9).

## The Blood Moon's final boss: sized on one seed, and its hours are a lottery

The Unsealed Reborn (docs/specs/blood-final.md) is sized so the Pentagram's
power wins it, with no lock. Measured with `node scripts/bloodfinal.cjs`
(seed 1 of each class, an attempt every 15 game minutes, `final.blood.hp`
180, on main with the Pentagram starting empty): hours of the Blood Needle to
its fall with the whole board / no pact / an empty board are Knight 5.2 /
19.3 / not in 40, Spellwright 12.2 / 21.1 / not in 40, Hunter 0.9 / 12.2 /
21.1. So the board is needed and the pact is 7 to 14 hours. Open: stone
tiers III against V are inside the luck (the Hunter was quicker at tier
III); one class's attempts swing 20 to 40 points of the boss's health from
one to the next, so the hours are a lottery and the Hunter can win within
the hour; the classes are far apart. Pyrestone, Soulstone and Gravestone do
nothing in a one-room fight, and the bot never rerolls a pact. Not measured:
more seeds, real players, the calendar. Meditation's boss goal does not
cover it, and it has no tune of its own (its face-off scene is its own since
2026-12-21: the red moon's light coming down into the ring of shards).

## The alchemist: what is left (docs/specs/alchemy.md)

- The alchemist's finds (alchemy.md A23 to A25) are sized by a first guess.
  What was measured is in alchemy.md's progress log (forecasts from audit
  saves, a potion or addition working against none); nothing plays them
  over a whole game: the bot finds none and uses none, so no pin, balance
  rule or calendar counts them, and a player with every rare addition, new
  recipe and lasting gift working climbs faster than the bot by more than
  the chest additions' few percent. Not measured at all: what the five
  lasting gifts are worth over days (a sixth still, 25% longer bottles, 25%
  faster brewing, 10% stronger potions, knowledge at half price).
- Finds come with climbing time in the tower, not kill by kill as the plan
  put to the owner said: a kill's chance would have made a fast farmer find
  them several times sooner than the times the owner picked. They come in
  the pale towers only (a blood tower brings none), and a legendary means
  72 hours of climbing one old tower, which nothing else asks of a late
  climber.
- The five new recipes' bottles are the old bottle with a purple stopper,
  and the fifteen finds' icons are existing material shapes recoloured: no
  art of their own.
- Additions are sized by a first guess and measured only with forecasts
  (alchemy.md's progress log, 13 saves, 100 climbs): each a quarter to a
  half of a potion in its field, Myrrh's (skill haste) too noisy to call.
  The bot uses none, so no pin counts them; a player with all five working
  climbs a few percent faster than the bot. Antivenom gives health where
  the mockup said "5% less damage taken". Supply is no limit (the bot ends
  the game holding 60 to 266 of each chest find; a brew takes one).
- The blood towers' chest finds (the twins) are not additions and cannot
  be researched.
- Moon forms (alchemy.md A26) are sized by a first guess (`MOON_POTENCY`
  1.5, `STEEP_SHARE` 0.35, `STEEP_TIME` 0.25) and not measured in a climb.
  The bot brews none, so set two's pins and the economy figures count
  neither the forms nor the blood twins they take beside gear bands VI to X:
  watch whether brewing them starves a band. Their bottles are the pale
  bottle recoloured, no art of their own.
- The blood towers' finds (alchemy.md A27) are sized by a first guess and
  not measured in a climb; like the first set's they come only in the live
  game, so no pin counts them. Their icons are the material shapes
  recoloured, the five blood recipes' bottles the epic bottle recoloured.
- The Research tab's journal starts empty on a save from before it; the
  materials of known recipes are counted as researched, others studied
  before then are not known.
- Meditation does not weigh brewing or drinking a potion: they are not
  upgrades (nothing permanent), but a "keep Fury up" row could still help.
- The bot brews only from what nothing else wants, so set one's pacing does
  not count potions; a player who keeps one up there climbs faster than the
  bot, by design (it costs about a third of what the climbs bring).
- The rift craves the same first-set commons the potions take, once their
  bands are bought. Both are sinks for the same spare; watch whether players
  feed one and starve the other.
- Knowledge's gold price is the bottleneck for the bot at the moon's cap
  (gold goes to gear far ahead): it spends a quarter of its gold there
  (`BOT_ALCHEMY_GOLD`). Players held 100 to 500 million gold, so they are not.
- A return still moves a climber about one tower of set two
  (`scripts/calendar.cjs --from` the win, casual, evening and sitdown players,
  20 minutes back): 0.92 to 1.33 before this pass, 0.75 to 1.25 after, and
  set two still takes a casual player 3 to 5 days. The level step and the
  potions slowed the climb, not the absence: what a return brings is set by
  the away window (`AWAY_FULL_HOURS`, `AWAY_TOWER_HOURS`), which players
  liked most. The owner's call (2026-12-12): keep the window; once the
  balance paces well, everything is slowed down across the board instead.

## The Blood Needle's last fight: the Knight's slowest seed sets its size

The Eclipse's three phases (blood-moon.md, B21) made its fight two to three
and a half minutes and the hours at the boss 2.6 to 3.3 on average (nine
doors; the spec's "Pacing"), but the Needle is still
18.3 hours against 20 to 23: its halls are 15. More of the boss was a cliff
for one door: the Knight's second seed (21.7 hours to reach it) never beat
it in 60 hours at `moon.eclipse.hp` 2 (with any `mend` or `enrage` tried) or
at 1.75 with `mend` 1.5%, while every other seed cleared within 15 hours of
reaching it (at `hp` 2 the Needle averaged 22.8). His fights there run out
on the clock: the first third takes him 70 to 105 seconds of an 80-second
clock. The Hunter takes it in one to five tries, the Spellwright in five to
twelve. Next: once the class gap under the moon is narrowed (entry above),
raise `moon.eclipse.hp` toward 2. (Since the round 2 retune the Blood Needle's `hp` is 17, not 12.5, and
`moon.eclipse.hp` 1.287 is the same health as 1.75 was; 2 then is about 1.47 now.)

## Moon moves that are not blows skip the climber's softening

`strikeHero` in `combat.ts` (Mirror's shard, a jelly's Burst) takes the
monster's power through armor and ward only: not the Hunt's perks that
soften the moon-touched (`perkVs(...).soften`) nor Dread's pact. A Glass
Shard's Mirror at the Blood Needle's top took 141k of a door Demon Hunter's
147k health in one throw (`/tmp/pt/saves/hunter-s1-door10-bloodneedle.json`,
a crit on a fresh shard); his own blows from the same shard would have been
softened. The Eclipse's shards (B21) throw nothing back for this. Softening
them like a blow is a balance change to the Blood Needle's and the Blood
Beacon's halls, so it waits for a pacing pass.

## Moon move poses move the whole figure, and their sounds were never heard

Every monster strikes a pose for its moon move (`src/render/moonPose.ts`:
five poses of the whole figure, picked by monster) and the moves have nine
sounds between them (`MOON_SFX` in `soundEvents.ts`). The design page's
`attackM` meant a move of the rig's own parts (a spider's legs throwing a
web, the priest's arms raised): that is not built, and a charge still
holds the usual wind-up. The sounds were written in a cloud session with
no speakers: the tests check they are short and each move picks one, and
nobody has listened to them.

## The Demon Hunter's Hanging Ziggurat has an hour of nothing new

`npm run balance` (12 seeds): on a typical seed nothing new happens for 65
game minutes at a stretch there (worst 108; line 60), and the boss farm
after the clear takes 73 minutes. His Ziggurat is 487 minutes against the
Knight's 566, so it is a gap, not a slow tower: his speed carries him while
his ranks wait on the Ziggurat's materials.

## The progress chart fills the panel and starts empty (UI audit, I2)

The last open finding of `docs/ui-audit.md`'s first walk (2026-12-08): the owner's call is a strip in the panel with
the chart a click away. "Dead space left in a few boxes" below has what round 4 did about the empty chart.

## Dead space left in a few boxes (playtest round 3, ux T12)

Eight players pointed at empty boxes. Done: the Spells page's alterations
show in full (they fill part of the card). Left, each with why:
- The Spells page's loop cannot simply grow into the free height: its art
  (880x400) is width-bound, so a taller box only adds bands, and cropping
  cuts the climber or the enemy. It wants the loops re-cut taller, or the
  card's free height given to something else.
- The progress chart in a tower with no climbs (I2): round 4 has it say
  where the next climb should end and how the tower before went, over the
  empty plot; the plot itself is still empty. Drawing the forecast's place
  on the floors (and the rule) wants the panel laid out again for a new
  tower.
- The gear page's figure box and Meditation's Path view: the free height is
  in the other column from the list that could use it.
- During an attempt the panel shows the Towers screen's summit card
  (round 4); the space under it is still empty. Attempts as bars (share
  taken, phase reached) would fill it.
- The gear page's right column for a piece with three lines or fewer, and
  the Character page's figure (round 4, ux T8.3): not done.

## The game keeps the browser's compositor busy and makes other tabs stutter

Found 2026-12-07 (the owner saw YouTube stutter beside it). Chrome draws
every tab and window through one display compositor, so every frame the game
sends is one its neighbours wait behind. Partly fixed the same day: every
CSS animation and transition moves only in the frames the game draws, the
loops on a 10 a second beat (`src/beat.ts`), and the page draws 60 frames a
second (30 with "Light" motion in Settings; the owner found 30 too choppy
for the default, and turned down dropping to 10 when the window loses
focus). Measured with `scripts/neighbours.cjs` at 1420x800 at 60 a second
beside a playing video, the compositor's thread does about 97 / 333 / 130 ms
of work a second (gate / room at 4x / tower map at 4x), from 399 / 441 /
572, against about 32 for the video alone; beside the room view the video
page still stutters about 11 times in 10 s (was 18). Then, measured on
Chrome's GPU path (as on a machine with a GPU), the room's frames were
mostly rasterising: the whole window's layer was painted again every frame
because the bar fills and cooldown shades had no layer of their own, and the
animations the game loop holds lost theirs. Both now have one (graphics doc,
(6)): tiles rasterised a second fell from 180 to 66 in the room and from 20
to 0 at the gate. What is left is compositing the window's layers and the
canvas each frame, which is cheap on a real GPU; it still wants checking on
one, beside a video.

On the owner's PC (two screens, 120 Hz and 60 Hz) the video still stuttered
with the game maximized on the 60 Hz screen: a frame the game presented
outside its own (or late) left a frame waiting on that screen's queue, and
from then on every window there waited for its refresh (graphics doc, (7)).
Fixed in the cloud on its stand-in (`scripts/frame-steps.cjs`): every change
now lands in the game's frames (`src/drawnFrame.ts`), layers stay with their
element, the room's shake is gone, and the gate leaves out a frame a second
on a faster screen so any wait drains. Not yet checked on the owner's PC:
the drain cannot be measured in the cloud. The camera's zoom still runs on
the browser's clock. Still to do, in `docs/graphics-performance.md`: a
smaller room canvas (`PIXEL_BUDGET`), and the meditation screen's worker
pool, which the owner has put off for now.

## The rework is in the engine in stages; its tools and its numbers are not caught up

In so far: gear raised with materials (`src/game/gear.ts`, design in
`docs/material-rework.md`), one piece of each kind a class whose tier is its
look, raised with boss drops (forms and signature steps are gone), levels
bought with experience, skills that are always in use and
grow with skill points, and the Upgrades window that replaced the build
planner. Saves from before all this (version 11 and older) are backed up and
the game starts over. The game is retuned for it and the climber wears its
looks in the room and on the panel's portrait. Still to come: the docs. What
that leaves open:

- `node scripts/drops.cjs` runs but no longer plays the game: its climber
  never raises a piece's tier, so its gear stops at the first band, the
  Fangs take it 4.5 hours and it does not clear the Ziggurat (found
  2026-12-09; it was so before the pacing retune too). `docs/drop-economy.md`
  was measured on 2026-12-05, before materials were in the game, and its
  tables are from that game. Point the script at `autoplay` with the boss
  farm, as `scripts/calendar.ts` does, then take the tables again.
- The Upgrades window's art (`src/ui/upgrades/`) was painted by Python
  scripts that are not in the repository yet.
- Retuned for pacing on 2026-12-09 (`docs/specs/pacing.md`, its progress
  log has the before and after). Every test passes. `npm run balance`, 12
  seeds a class: every seed clears every tower, no rule fails, 34.7 game
  hours for the Knight and 35.2 for the Spellwright (medians by tower:
  Knight 103, 195, 317, 597, 871 minutes; Spellwright 101, 167, 325, 638,
  878). Levels at each tower's top: 6 or 7, 13, 17 or 18, 25 (Knight) or 27
  (Spellwright), and 28 or 30. The Spellwright's Needle is 1.38 times her
  Ziggurat (line 1.4); luck alone moves a Needle's median by 30 minutes. What it still warns about has its own
  entries below: quiet stretches in the last three towers, levels carrying
  the middle towers, lumps on some seeds, an even split close to the best,
  and Ward Page's ranks.
- A stat point is 5% of its stat now (`POINT_SHARE`, was 2%; balance B5,
  2026-12-11, after the first playtest found 2% too small to feel), with
  the level growth's curve cut to match (`GROWTH_CURVE` 0.006, was 0.032),
  so the towers keep their lengths. The best split now beats even by 1.8
  to 2.3 rooms in the Beacon (was 0.8 to 1.5) and by up to 6 in the
  Ziggurat for the Knight, and a sixth in
  wisdom or luck is their best share (was a fifth to a third). Elsewhere
  an even split is still within a room of the best: see "An even split of
  stat points is always close to the best one".
- Skills no longer grow with the points' lean (`skillLean` in `stats.ts`
  gives every build what an even one had). With a point at 2%, putting every
  point in armor cost the Knight almost nothing and tripled Bulwark: it
  forecast 23.4 rooms against 11.3 for an even split at the Needle's floor 8.
  The numbers `bashArmor`, `bulwarkArmor`, `tombPower`, `frostPower` and
  `wardHealth` are still there as a quarter-strength bonus; skill ranks are
  to replace them.
- The rule that no tower needs a lucky find (journeys keeping nothing above
  rare) was removed with rarities. Rares have a pity (`RARE_EVERY`), but no rule
  plays a climber with the worst luck.
- A new climber can wait many climbs for a first material. Early climbs end
  on floor 1, where a common drops on about one kill in ten (`DROP_BOTTOM`
  over `DROP_COMMON`): on ten seeds the Knight held nothing after six climbs on
  five of them, the Spellwright on three. The first upgrade should come sooner.
- The Spellwright starts with the Ward Codex, whose ward is renewed at every
  door. On easy floors it never breaks, and Ward Page only casts with no ward
  up, so the spell does nothing there. The old codex did the same, but it was
  a choice then.
- `balance.test.ts`'s bounds are wide.
- Entries below without a 2026-12-07 or later date were measured on the
  game with found items and levels past 100. Their figures need taking
  again before any of them is acted on.

## Boss farms: what is left

2026-12-10: a tier costs one boss drop, not two (`TIER_BOSS`; the owner's
call). The clear itself raises a piece, and the boss is beaten twice more
for the other two. The farm was five more kills of one fight: 21, 28, 86
and 101 minutes for the Knight in towers I to IV and 30, 40, 69 and 95 for
the Spellwright (12 seeds, medians, on the day's `main`). It is 11, 15, 34
and 43 minutes now, and 17, 18, 22 and 42 (`npm run balance`, 12 seeds).
What is left:

- **A tier must not hand over the next band** (the owner's condition). It
  does not: at the gate where a tier is bought the bot buys 0 to 3 ranks of
  the next band (7 at most, of 35 to 70), and on leaving a tower it owns 0%
  to 4% of the next band, but for the Beacon's, where it owns 17% (29% on
  the worst of 24 seeds): about one rank a line, paid with Fangs and Spire
  commons at ten to one (`UP_PAY`, gone since 2026-12-19: a rank now takes
  its own tower's material only, so this share should now be nearly 0%;
  not yet remeasured), since the Beacon's band is the cheapest in materials. Every band is half bought at about half of its tower and
  bought out at 90% to 113% of the climb. Two things hold it: the next
  band is paid in the next tower's own materials, and its gold is what the
  next tower pays (the Fangs' band costs four times what the whole Spire
  pays, the Beacon's about what the whole Fangs pays, the Ziggurat's three
  times the Beacon, the Needle's twice the Ziggurat), so a stock of old
  materials cannot buy it either. `RULES.aheadShare` fails the report when
  a typical seed leaves a tower owning more than 25% of the next band, and
  `RULES.farmMinutes` warns when a farm is over an hour.
- **Climbers reach each tower a little weaker**, since the farm's
  experience and gold are gone, and the next tower's climb is longer for
  it. The set is about as long as it was (34.5 and 34.0 hours on 12 seeds,
  35.3 and 34.2 on 48). The Beacon's and the Needle's first floors are
  lower for it (`open` 3 and 1.5), the Needle pays a little more
  experience (`xp` 0.37 for 0.345), and the Beacon's bands cost less gold
  (580k and 760k for 650k and 900k). The Needle's enemies were not made
  lighter: at `hp` 1.5 for 1.61 every point in health beat an even split
  for the Knight at four of seven checkpoints, and the report failed.
- **The Spire is a little under its two hours**: 106 and 112 minutes for
  116 and 124 (1.76 and 1.87 hours on 48 seeds), inside its line of 1.5.
  Nothing was changed for it.
- **The late farms are still half an hour to three quarters** for two
  kills (34 and 43 minutes for the Knight in the Beacon and the Ziggurat,
  up to 115 and 159 on the worst of 24 seeds): a clear there often comes on
  a lucky climb ("The Knight's best floor waits on a lucky climb"), and a
  tier cannot cost less than one drop. A second drop from the first clear
  would end the farm at one more kill.
- A player who pushes on without farming plays a different curve; nothing
  measures that yet.
- The ranks past the last band need Ascended, which costs the Needle's own
  boss drop, so they are bought after the Needle is cleared.
- `balance.test.ts` counts the farm apart, and lets a boss farm run out
  with a piece short of its tier (it did for the Knight's Ziggurat in about
  one seed in ten before the retune; not measured since).

The last tier (Ascended, the Needle's, which opens the ranks past every
band) wears the piece's last look: it has no art of its own.

## The bot's point orders are rules of thumb, and forecasts disagree with some

The bot spends points by a fixed order per tower (`ORDER` in
`src/game/bot.ts`). `npm run balance`, 2026-12-09, says where a forecast of
one seed rates another split higher (splits are health/armor/power/speed in
quarters):

- Knight, Beacon F12: 1.2 rooms behind 2002. Ziggurat F8 and F12: 1.8 and
  3.2 rooms behind 2101 (the bot gives up armor there; the forecast would
  give up power). Needle F8 and F12: 2.3 behind 0022 and 2.0 behind 2002.
- Spellwright, Beacon F12: 2.1 rooms behind 0031. Needle F12: 1.1 behind
  2020.

Forecast depth is not the whole story (see "An even split of stat points is
always close to the best one": offence also levels faster), so settle each
with journeys, the bot playing the lean from the tower's door, before
changing `ORDER`. The Knight's Ziggurat was settled that way on 2026-12-09
(health up, armor given up). `scripts/tune.cjs leans` did this once and no
longer runs (see the first entry).

## Where each resource runs short, and where it still piles up

2026-12-11, after balance B3, B5 and B8 (`npm run balance`, 12 seeds,
medians): gold spent of what each tower paid, Knight 64%, 100%, 77%, 95%,
99%; Spellwright 66%, 103%, 87%, 94%, 99%. Held at each tower's end:
Knight 22k, 25k, 205k, 447k, 578k; Spellwright 27k, 21k, 158k, 501k,
705k. The bot holds about twice what it did at the end of the last three
towers (bigger late bands buy more per gold, the band prices are as they
were), still a few percent of what those towers pay. A tower left behind
now pays 40% of the newest tower's XP and gold rate (`BEHIND_PAY`), so a
player who farms an old tower for materials earns less gold there; the
bot never does. Next band owned on leaving the Fangs is 18% to 20% (line
25%; was 14% to 15%).

2026-12-10: gold no longer piles up in the last two towers. `BAND_GOLD`
for the Ziggurat and the Needle is about twice what it was (Knight 3.0 and
8.2 million for 1.5 and 5.6; Spellwright 4.6 and 11.0 for 3.2 and 7.8).
The bands had been sized from what a climb pays, and the gold of the boss
farm before each tower was carried in on top: the bot's next rank never
once waited on gold in either tower, and the Knight ended the Needle with
3.9 million and the Spellwright with 4.7. The figures here are from after
the boss farms were shortened the same day ("Boss farms: what is left"),
which also made the Beacon's bands cheaper. Gold spent of what each tower
paid (12 seeds, medians): Knight 70%, 103%, 88%, 103%, 99%; Spellwright
61%, 101%, 92%, 97%, 99%. Held at each tower's end: Knight 21k, 19k,
135k, 163k, 293k; Spellwright 33k, 10k, 76k, 294k, 315k. How much of a
tower's time the bot's next rank waits on gold (alone, or with its
material; 24 seeds, taken before the Spire was made flat): Knight 9%, 13%,
21%, 16%, 11%; Spellwright 7%, 31%, 51%, 26%, 10%. In the Ziggurat the
next rank waits on its band's rare about 40% of the time for both: the
last rank of each line is what is left, and Sun Discs come slowly.
Three things to know:

- **Training gives way to gear when gold is short.** The bot buys ranks at
  every gate and a training only when the gold for it is there, so with
  gold short a training waits and the experience goes to levels first
  (the Knight trains once less in the Needle). That is the likely reason
  the Ziggurat came out about 40 minutes shorter for both (592 and 584
  minutes for 636 and 623) with the same levels gained (7 and 9). The
  Spellwright's Needle band is a little bigger (3.78 for 3.6) to keep her
  Needle its length with less gold carried in.
- **The Beacon is where gold is shortest**, above all for the Spellwright
  (her next rank waits on gold half of the tower's time).
- **The Spire spends 68% to 72%** of what it pays, and the rest is spent
  in the Fangs. Its band was left alone: a dearer one puts the first rank
  later in the first minutes.

After the Needle the ranks past the last band and the Hunt's perks take
gold (they are priced from the Needle's band, so they are dearer now too;
the perks' `PERK_GOLD` is 15,000 since playtest round 3, so the tree takes
2.6M, and what the rift may take is what is beyond the ranks the materials
held pay for and the perks not yet held: `goldNeeds`, `huntGold`). When the next
set of towers comes, size its first band with the gold carried out of the
Needle's farm counted in.

2026-12-09: the pacing retune sized `MAT_YIELD` and `BAND_GOLD` for towers
III to V again, from what the bot gathers at each tower's new length; the
longer bands and `UP_PAY` at ten to one came after, with the band prices
left as they were, but for the Beacon's: its commons' `MAT_YIELD` is about
0.6 of what it was, since its enemies have twice the health now and fewer
of them are killed on the way up (at the old prices its band was not
bought out by the clear). Each band is bought out at 91% to 102% of the
way to its tower's clear, so the materials are about right. What an
earlier tower leaves over no longer buys much of a later band; the rift
takes it (the bot feeds it 350 to 450 materials over the five towers when
asked, for two warps). The tallies below (what stops each purchase, rares,
boss drops) were not taken again: rerun them before acting on any.

Measured 2026-12-07, after capstone rares (`CAP_RARES`), each rare monster's
own rate (`RARE_EVERY`) and gold per class (`BAND_GOLD`): the bot plays all
five towers on 12 seeds a class and then farms the Needle for 2 hours, and
every resource earned, spent and held is tallied at each gate, with why each
gear line could not be bought after shopping (medians). The aim is that
every resource runs short somewhere, so that spending is a choice and
farming has a target. Before the change gold alone stopped no purchase in
towers I to IV (half of it was still held at each tower's end), the Needle's
rare could never be spent, and the looks needed 12 rares in all against
about 28 dropped.

Now gold stops a line at 7 to 28% of the Knight's gates in towers II to IV
and 48 to 82% in the Needle, and at 24 to 62% of the Spellwright's in the
Fangs and the Beacon; materials stop most of the rest; a rare stops 13 to
24% of the Knight's in the Beacon and the Ziggurat. 65 to 99% of the gold
earned in each of towers I to IV is spent there, and all of it in the Needle. Every rare and boss drop is spent or
waiting for a rank that will take it. What is left:

- **The Spellwright's rares outpace her capstones in the middle towers.**
  She kills more of each rare monster than the Knight (Lockets 7 to 9 to his
  6 to 8, Sun Discs 11 to his 7), and her lines wait on materials, so a rare
  stops her at under 3% of gates after the Fangs. Since 2026-12-19 no other band
  takes them (a rank takes its own tower's rare only); the merchant buys them. In the Beacon and
  the Ziggurat she has no reason to farm one. Rares are per monster, not per
  class; a per-class `CAP_RARES` would fix it.
- **Wraith Lanterns pile up for the Spellwright in the Needle**: wraiths
  hold its first two floors, about 13 Lanterns a climb-through, worth one
  Fallen Star at ten to one: they are for the rift.
- **Fallen Stars wait while gold holds the Knight back**: 11 dropped by the
  end of the farm, 8 spent; the next ones are for ranks 30, 35 and 40.
- **The Knight's defense commons are not all spent** (Star Iron 54%, Grave
  Linen 66%, Shell 69%, Granite Chip 74% over the journey): his defense
  lines wait on gold and rares, and `MAT_YIELD` was measured before this
  change. Remeasure it with the bot.
- **Boss drops** were short (one a clear, three reforges a tower). Since
  tiers (below) a tower's boss is farmed until its drops have raised every
  piece, so they are spent as they come; Corona Embers only buy the last
  tier, so they pile up after it.
- Pacing moved (balance report, 12 seeds): Knight 82, 161, 277, 431, 434
  minutes (was 80, 165, 308, 372, 518), Spellwright 84, 146, 233, 373, 412
  (was 84, 171, 273, 359, 403). The Knight's Ziggurat got slower and his
  Needle quicker, so his Needle now takes under 1.1 times his Ziggurat (a
  warning); counted over both classes each tower is still longer than the
  last, and the Needle's class gap is gone (434 against 412). The Spellwright's
  first climb in the Beacon now typically ends on floor 2 (a warning; the
  pacing test's three-climb rule for floor 3 holds).

The bot moves on the moment it clears a tower and never farms on purpose;
a player who farms will be ahead of all of this.

## The first set is over in a week of real play

Measured 2026-12-09 with `scripts/calendar.cjs` (2 seeds a class, the rift
fed), after the pacing retune made the towers about 35 game hours (they
were 21 to 26). Days from the first session to the Needle's clear: at the
game all day, 1.5 to 1.6 days (27 to 31 hours at the game); five check-ins
a day with the tab open, 1.5 to 1.8 days; twice a day, 4 to 5 days; one
sitting a day, 6 to 7 days, with the tab left open after or the game
closed. Before the retune: 1.0 to 1.1, 1.4 to 1.5, 3 to 3.5 and 5 days.
`docs/specs/pacing.md` (L2) asked for about 3 days for the engaged player
and 10 to 14 for one sitting a day; the owner has said these five towers
are the first of five sets, so the rest is to come from the set's final
boss and what is farmed for it, not from longer towers.

Also found with it:

- **Things to buy in the Needle.** The Knight has about 22 in 11 to 14
  game hours (2 or 3 levels, 2 trainings, 17 to 19 gear ranks) and the
  Spellwright about 34 in 15 (4 levels, 2 or 3 trainings, 25 to 27 ranks),
  against about 48 in the Spire's two hours. That is more than one an
  hour (R2), but they bunch: see the next entry.
- **The longest wait for one floor** is 0.5, 0.8, 1.5, 1.9 and 4.0 game
  hours in the Knight's five towers and 0.4, 0.8, 1.6, 2.1 and 5.7 in the
  Spellwright's (27% to 42% of the climb to the clear), under the spec's
  six hours but only just in the Needle.
- **The rift readies 2 to 4 warps in the whole set** (the starting one
  counted): one in about a day for the engaged player, one in two days for
  the casual one. For the player at the game the rest between feeds
  (`WARP_REST`) is what holds it there, as meant; for the others it is what
  is spare. Doubling or tripling `WARP_BAND_FILL` added no warp for anyone,
  so the rift's numbers were left as they are.

## The Needle still has gaps of three quarters of an hour

`npm run balance`, 12 seeds a class, 2026-12-09: the longest stretch with
no new floor, level or gear change is, on a typical seed, 44, 54 and 50
game minutes in the Knight's last three towers (worst seeds 62, 76, 108)
and 26, 33 and 44 in the Spellwright's (42, 63, 58). It was 86, 102 and 111
for the Knight and up to 82 for her before the bands got longer and
`UP_PAY` dearer; the line is 60 (`RULES.quietMinutes`) and no tower's
typical seed is over it. The longest wait for a new floor is 2.4 to 5 game
hours on a typical seed of the Ziggurat and the Needle (line 6).

What is left follows from the count. The Needle has about 85 things to buy
or reach in 15 hours (62 ranks, 12 floors, 4 levels, 3 trainings), one
every 10 minutes, and with luck in when they land the longest gap is about
that times the log of the count: 45 minutes. More ranks did not help (9
and 12 a line in the last two bands, 16 seeds), nor cheaper first ranks
(`BAND_RISE` 3.5: the dry spot moved from the tower's bottom to its top),
nor flatter drops (`DROP_BOTTOM` 0.7 or 0.8). Two things would: purchases
that land evenly rather than by luck, and the first third of the Needle,
where one material's monster (the Star Herald, Star Iron, three of the
Knight's seven lines) only appeared from floor 5 and a rank came every
half hour (since round 4, T4, it comes from floor 3). The owner does not want more levels (2026-12-09), so levels
are not the lever.

## The Knight's first ten minutes still have three-minute gaps

2026-12-09: a line's first rank costs a quarter of its price
(`FIRST_RANK_PRICE`, the rest of the first band pays for it), the first
level 60 experience (`FIRST_LEVEL_XP`) and levels 2 to 4 two to four fifths
of the curve (`XP_EASE_LEVELS`). A new climber at 1x, the bot buying at
every gate, 4 seeds a class, before and after: purchases in the first ten
minutes 2 or 3, now 5 (Knight) and 4 to 8 (Spellwright); the first gear
rank at minute 8 to 14, now 3 to 5 (Knight) and 2.5 to 3 (Spellwright);
the longest gap 4 to 7 minutes, now about 3 (Knight) and 2 to 3.5
(Spellwright). The spec (R1) asks for a purchase every 90 seconds and no
gap of 3 minutes. The Knight is short of it because his first climbs are
slow: 8 or 9 climbs in ten minutes against her 9 to 12, each ending on
floor 1 or 2 with about 100 experience and 100 gold a minute. His first
floors' rewards, or how fast he kills there, are the levers left. The
Spire now takes about 1.7 game hours (it was 2).

Measured again 2026-12-10 on 24 seeds, the bot buying at every gate:

| First ten minutes | Knight | Spellwright |
| --- | --- | --- |
| Gates with a purchase | 5 (least 4) | 6 (least 4) |
| First gear rank | 4.1 min (worst 5.1) | 2.7 min (worst 4.6) |
| Longest gap between purchases | 3.0 min (worst 4.3) | 2.5 min (worst 4.0) |
| Gear ranks bought | 3 | 5 |

There are ten things to buy in that time (two levels, a training, seven
first ranks) and a gate every 80 to 130 seconds from the third minute, so
a purchase every 90 seconds is out of the bot's reach whatever the prices:
it buys only at the gate. A player can buy during a climb. A cheaper first
rank (`FIRST_RANK_PRICE` 0.15, 125 gold for 208) brings the first rank to
3.0 and 2.0 minutes and the Knight's ranks in ten minutes to 6, but the
bot then buys them in bunches (her longest gap grows to 3.1 minutes), and
the Knight's Spire leans harder on floor 11 (38% for 34%). Not kept. More
drops low in a tower (`DROP_BOTTOM` 0.6) changed little.

After the Spire was made flat (2026-12-10, same day, 24 seeds, the wait at
each gate counted, which the table above does not): the Knight's first gear
rank comes at 4.2 minutes (it was 4.8 by this count) and his longest gap is
2.7 minutes (3.1); the Spellwright's are 3.5 (3.6) and 2.6 (2.4). Both make
4 or 5 purchases, as before. The first two floors are easier than they were
(`open` 3) and the third is harder, so a new climber's best floor after ten
minutes is the third or fourth, where it was the fourth to sixth. The
Knight is still short of R1, and the levers left are the same: what his
first floors pay, or how fast he kills there (the owner keeps the Knight as
he is).

2026-12-11 (playtest round 2, R2-B8): the third floor was a wall (Sam died
in the Mess Hall to the Bone Guard ten climbs running): it got the new
monster and the end of `open` at once, and held 16% of the Knight's Spire
deaths (`node scripts/deaths.cjs crooked --class knight --seeds 8`; F2 5%,
F4 2%). `open` now runs out over three floors (all, a half, a quarter):
F3 holds 8% and F4 8%, no early floor more, and a climber with nothing
raised still almost never passes floor 2 (`balance.test.ts`). `tune.cjs
run`, 24 seeds, median hours, before and after: the Spire 1.81 and 1.82
(Knight), 1.79 and 1.80 (Spellwright); the Beacon, which has `open` 3 too,
4.77 and 4.92, 5.47 and 5.27. (A third of it off the third floor, two
thirds off the second, took F3 to 4% but let a raw climber past floor 2 on
3 seeds of 30, and moved the wall to F4, 9%.)

## Luck does not speed the climb

Measured 2026-12-07 with `npm run balance -- --bot-boons 0,0.3334` (the bot
puts a third of its points in luck): the whole climb takes 1% (Knight) and 5%
(Spellwright) longer than with none, and a sixth in luck 3% longer for both.
Gold earned is up 13 to 82% a tower, but the bot spends only 57 to 76% of it
in towers III and IV (78 to 89% without): gear waits on materials more than
gold, gear carries little of most towers, and the points luck takes are
fighting points. Wisdom, by contrast, takes 1 to 10% off. Figures in
`docs/wisdom-luck.md`. Not a bug: luck pays as gold a minute. But a player
told luck means "more gold and drops" may expect it to help them climb.

## The Knight's best floor waits on a lucky climb

His Beacon stood at one floor for 43% of a typical climb (48 seeds; 29 of
them at 40% or more, worst 81%; the line is 40%, `RULES.wallShare`). It is
at 37% now (15 of 48, and 38% on the balance report's 12 seeds, worst
45%), with no rule failing. The Spellwright's is 28%. The spec's line is
30% (R3).

What it was, found with `node scripts/deaths.cjs` (where climbs end, by
room and by what struck last), fixed 2026-12-09:

- **Visiting monsters.** A Lantern Wraith or a Spire Serpent hits at its
  own tower's rate, half as much again a second as anything of the
  Beacon's own, more with the Beacon's tuning on top. Wraiths on floors 8
  and 9 ended 30% of his climbs; with them gone and the fights longer,
  serpents on floors 3 and 4 ended 45%, and 70% of all his climbs fell on
  those two floors, up to the clear. The Beacon has neither now.
- **A tower that started far under him.** Its first floor is below the
  Fangs' top, so he walked eight floors in twenty minutes and the tower
  was its last four. It is flat now (`rise` under zero, twice the health),
  with a way in (`open`).

What did not move it, each on 48 seeds: the elites' and the boss's mending
(his Rend stops it), a bigger band (`band.knight.size.2` 2.7 or 3.2: a
shorter tower, the same 37%), softer hits (`power` 1.0: 38%), jellies only
on the first two floors, six slopes.

What is left is the class, measured 2026-12-10. On 96 seeds his Beacon
is at 36% with 33 seeds at 40% or more (worst 90%); 12 seeds move the
figure by about 4, 48 by about 3, so judge it on 96 (`npm run balance --
--seeds 96 --class knight --sweep off --skills off --power off --rift off
--boons off`).

- His climbs do spread wider than hers at the Beacon's door (300 forecast
  climbs on one save: 2.2 rooms against 1.3, and he stands three rooms
  further up), and about the same from an hour in (2.7 against 2.4).
- No one source of luck is it. Room size (`ROOM_THREE_CHANCE` 0), the
  enemies' health and power spreads, his hits' spread and heavy blows,
  each switched off alone, leave the spread within 0.5 of where it was;
  all of them off leave 2.0 of 2.2, and with venom, crits and parries off
  too it is 0.8. It is many small lucks added up.
- They weigh more on him because he lives by healing: Second Wind gives
  back about half of what he takes, so what a room costs him is the small
  difference between two big numbers, and a small swing in damage is a
  big swing in how far he gets.
- **The one thing that moved the figure**: less healing and more health.
  Second Wind at 15% of health (2% a rank) for 35% (5%), half as much
  health again (`class.knight.base.health` 255, `growth.health` 135) and
  a Beacon band of 3.2 to keep the tower's length: 31%, 14 seeds of 96 at
  40% or more, worst 53%, with the Spire, Fangs and Beacon as long as
  now. Half the dose (25%, a fifth more health) gave 34% and 28 seeds.
  Not done, by the owner's call (2026-12-10: leave the Knight as he
  is): it is a change to what the Knight is, his last two towers would
  need sizing again, and the point splits and the skill-point tables
  would move. So 36% stands for his Beacon, under the report's 40% line
  and over the spec's 30%.
- Did nothing, each on 48 or 96 seeds: Second Wind firing sooner
  (`secondwindBelow` 0.6: 37% on 96, though 33% on 48, which is how far
  48 seeds can mislead), Second Wind coming back slower
  (`secondwindRecharge` 0.5 with more health: 36%), shrugging off more
  venom (`ironwillVenom` 0.85: 37%), no heavy blows, a smaller Fangs band
  with a bigger Beacon band (34% to 39%, and the Fangs 27 minutes
  longer). Armor losing no grip with depth (`HIT_GROWTH` 1) made it
  worse, 45%: the boss became the wall.

Measured again 2026-12-10 after the Spire was made flat, 48 seeds: 37% on
a typical seed (22 of 48 at 40% or more; with the old Spire on the same
seeds 36%, 15 of 48: inside what luck moves). On the balance report's own
12 seeds it now reads 46% and **the report fails the wall rule there**
(it warned before, at 38%, 5 of 12): those seeds' luck by the 48, but
the Beacon was never far under the line. Tried from the Beacon's
door on those 48 seeds with `scripts/tune.cjs`, none of which moved it
(37% to 41%): flatter still (`rise` -0.16 with `hp` 2.7), less flat
(`rise` -0.06 with `hp` 1.9), no way in or twice the way in (`open` 0, 4),
softer elites (`elite` 0.6), less health with harder hits and more health
with softer ones. His share of each floor is even on a typical seed (7% to
16% on floors 6 to 11); the wall is a different floor on every seed, which
is few climbs (about 30 to the clear) each waiting on luck.

The other visitors were checked the same way (2026-12-10, 8 seeds a class
in the Fangs, 6 in the Needle) and are left as they are:

- **The Fangs' wraiths, floors 8 and 9.** They end 41% of the climbs that
  end on those floors, for both classes, from a third of the pool: 1.2
  times their share, against twice for the Beacon's serpents. The Fangs'
  own monsters hit nearly as hard (a serpent at three quarters of a
  wraith's rate, a Beacon crab at half). Where climbs end is spread from
  floor 7 to 11, and the tower's biggest floor is 25% and 32% of a
  typical climb. Its hardest room is its first elite room, The Pinch on
  floor 7, where 21% and 23% of climbs end.
- **The Needle's wraiths, floors 1 and 2.** They are nearly all that ends
  a climb there (92 of 100 falls), but only 6% to 7% of climbs end on
  those floors at all. The Needle's step was floor 5, where the Star
  Heralds came (from floor 3 since round 4, T4): 44% of the Knight's climbs and 53% of the Spellwright's
  end on floors 5 to 7. Its biggest floor is 32% and 33%.

Round 3 (2026-12-11): the report's 12 seeds show no wall in his Beacon
now (none of 12 at 40% or more; 5 before), with his Fangs band 3.5 and his
Beacon band 2.66 (were 2.9 and 2.35) and the Beacon's health 2.32 (was
2.19). Not yet measured on 96 seeds.

## An even split of stat points is always close to the best one

2026-12-10: the rule that no stat does every job (`RULES.dumpShare`: one
stat's dump ahead of an even split at more than half a class's
checkpoints) is counted on two seeds' checkpoints now (`Extras.dumps`, 14
of them where it was 7). On one seed the same stats put the Knight's
all-health ahead at 2 of 7 checkpoints with the old Spire and 4 of 7 with
the new, and 1 and 2 on the next seed: the journeys differ, nothing about
the stats does. Over both seeds it is 6 of 14 now, so health is the
Knight's nearest thing to a stat that does every job, mostly in the Beacon
(0.5 to 1.7 rooms ahead there on every seed and build).

Found 2026-12-02, after the stats got their own jobs (armor against small
hits, power through enemy armor, speed for skills, fury against long fights;
levels give only points).

Dumping all points into one stat now costs 1 to 12 rooms, and the best split
differs by class and stage. But spreading points evenly is never more than
about 0.6 rooms behind the best split, so a player who never thinks about it
still does fine. Measured on the item-rework gear (bot-played saves, seed
7919, every split of the points in quarters, 30 forecast climbs each; splits
are health/armor/power/speed):

| Checkpoint | best split | even split | all health | all armor | all power | all speed |
| --- | --- | --- | --- | --- | --- | --- |
| Knight, Spire F8 | 2020: 16.2 | 15.7 | 15.1 | 13.4 | 14.4 | 12.9 |
| Spellwright, Spire F8 | 1120: 16.7 | 16.1 | 14.7 | 14.0 | 15.3 | 13.6 |
| Knight, Spire top | 1021: 22.7 | 22.4 | 19.9 | 17.6 | 19.2 | 18.1 |
| Spellwright, Spire top | 1111: 22.7 | 22.7 | 18.8 | 21.4 | 18.5 | 17.0 |
| Knight, Fangs F8 | 1012: 15.0 | 15.0 | 13.0 | 6.2 | 8.2 | 8.7 |
| Spellwright, Fangs F8 | 1111: 16.0 | 16.0 | 10.8 | 13.1 | 10.2 | 10.1 |
| Knight, Fangs F11 | 3100: 19.3 | 19.1 | 15.1 | 7.5 | 8.7 | 8.1 |
| Spellwright, Fangs F11 | 1111: 23.1 | 23.1 | 13.5 | 15.7 | 11.6 | 12.2 |

The table predates the item cost retune. The same sweep after it (seed 7919,
checkpoints a little earlier) still puts the even split within 0.8 rooms of
the best: Knight Spire F8 −0.2, Spire top −0.5, Fangs 0.0; Spellwright Spire
F8 −0.8, Spire top −0.1, Fangs 0.0. Dumps cost 0.8 to 3 rooms in the Spire
and 4 to 12 in the Fangs.

Fewer, bigger points did not change this on their own. With one point a
level (about ten times the old size, levels about 2.5 times as slow), same
sweep, seed 7919: Knight Spire F8 (4 points) best 2110 16.4, even 15.8;
Spire top (10 points) best 2200 23.5, even 23.1. Spellwright Spire F8 (3
points) best 2020 16.0, even 15.5; Spire top (10 points) best 1120 22.4,
even 22.3. With so few points early on, "even" can only be rough.

Why: how far a climb gets follows roughly the product of what the stats do,
and a product is flat around a balanced mix. A formula alone will not move
the best split far from even. What can is situational pressure: floors whose
enemies lean hard on one threat (swarms of small hits, armored foes, big
hitters, venom), and item costs that leave a hole for points to fill. The
item costs are the natural lever (the item session is tuning them against the
stat jobs). Measure with the quarter-split sweep, not by feel.

`npm run balance` warns about this at every checkpoint: after the Fangs'
second knee, the best split beats even by 0.0 to 0.9 rooms for both classes
(seed 7919). Second Wind coming back with damage took away most of the
Knight's lean on health in the Fangs (top: best 3100 beat even by 1.6 rooms
before, 2101 by 0.6 after; F8: even is best).

The bot's own Spellwright spread (2:1:2:1, `ORDER` in `bot.ts`) is 1.7 rooms
behind an even split at the top of the Fangs (20.8 against 22.4), and about
level with it elsewhere.

Kits can do it too: Iron Will (armor held against big hits, poison halved)
made health the Knight's best stat in the Fangs for a while.

Forecast depth is not the whole story. Giving the bot's Knight a
health-heavy order (about 2:1:½:½, what the sweeps rated best) made it
slower, not faster: Spire 107 to 120 minutes, Fangs 157 to 192 (30 seeds).
Power and speed also earn XP and gold faster, which a forecast of one climb
does not see. Skills show the same: in forecasts every Knight tree skill
rates above Cleave (Unbroken in its place: +0.4 to +0.6 rooms), but a bot
that swaps Cleave for Unbroken from level 10 clears the Spire in 111 minutes
instead of 101 (60 seeds). Judge offense by climbs played, not by one
forecast.

## A climber whose points go unspent stops growing

Found 2026-12-02. Levels give only points now, with no automatic health or
power, so a player who never opens the build planner grows only through gear.
The gate card and the count on the Plan build button call out unspent points; watch
whether players miss them. If they do, the fix is in the UI, not an
automatic spend. The same goes for a row of the skill tree with nothing chosen
in it: a new row is not filled by itself, and the level bar, the log, the
Plan build button and the gate card call it out instead.

## The Spire's last four floors are still two thirds of it

Measured 2026-12-10 on 48 seeds a class, before and after the Spire was
made flat (`TOWER_TUNE` crooked: `rise` -0.2, `hp` 1.75, `power` 1.55,
`open` 3; its top floor is about where it was). Share of the time to the
first clear (medians), and the seeds where one floor takes 40% or more:

| | 1 to 8 | 9 | 10 | 11 | 12 | Biggest floor | 40% or more |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Knight, before | 25% | 14% | 18% | 30% | 12% | 34% | 12 of 48 |
| Knight, now | 32% | 20% | 14% | 24% | 6% | 30% | 5 of 48 |
| Spellwright, before | 24% | 14% | 10% | 34% | 15% | 36% | 20 of 48 |
| Spellwright, now | 33% | 14% | 21% | 19% | 11% | 31% | 5 of 48 |

The tower takes 116 and 124 game minutes with the boss farm (it took 100
and 99; its target is two hours), and the towers after it take what they
did (48 whole journeys a class, old Spire and new: every later tower
within 5%).
`npm run balance` no longer warns about a wall in the Spire. The spec's
line is 30% for the biggest floor (R3), so it is at the line, not under.

Floor 11 is the second elite room (the Antechamber) and still the biggest
floor on most seeds. Tried and not kept: lighter elites (`ELITE_HP` 1.8 or
1.6, the Spire's `elite` 0.8) and more floors eased at the top
(`TOP_EASE_FLOORS` 3 or 4) move the wait from floor 11 to the boss and
shorten the tower; more experience in the Spire with more health leaves the
shares where they were; a little flatter (`rise` -0.1) helps half as much
and steeper flattening (`rise` -0.25) no more than this. One seed's
biggest floor moves by ten points between two builds of the game that
differ only in the first two floors: judge the Spire on 48 seeds
(`node scripts/tune.cjs run --seeds 48`), not on the report's 12.

What would spread it further is something to buy or reach that carries a
climber through floors 9 to 12 a floor at a time: it is the same question
as the engines (the entry below), not a dial of the tower.

## Levels carry most of the middle towers

The power check in `npm run balance` (forecast depth at each tower's top
floor, then with the levels or the gear gained in that tower put back as
they were on entry; first three seeds), 2026-12-09, levels and gear share
by tower:

| Class | I | II | III | IV | V |
| --- | --- | --- | --- | --- | --- |
| Knight | 45%, 25% | 70%, 20% | 75%, 22% | 66%, 40% | 37%, 52% |
| Spellwright | 54%, 20% | 82%, 17% | 69%, 30% | 85%, 20% | 48%, 65% |

The warning line is 65% for levels; the spec's aim (S1) is levels at most
half and gear at least 30%, which only the Needle and the Spellwright's
Beacon meet. Before the pacing retune gear carried 2% to 12% of the
Knight's last three towers (bought during the boss farm before). Skills are
not measured yet. Levers: `BAND_SIZE` up with enemies to match, and the
growth a level gives down (not more levels: the owner wants them as often
as they come now).

2026-12-11 (balance B3, B5): the bands grow at least 1.4x a tower
(`BAND_GROWTH_MIN`; the Knight's Beacon band was 1.37x, the Spellwright's
Ziggurat 1.25x), the first rank is 43% of the first band's top (was 66%),
the speed lines are worth 1.6 times what they were, and a level's growth
curve is flatter. Levels and gear share, `npm run balance` 12 seeds, before
and after:

| Class | I | II | III | IV | V |
| --- | --- | --- | --- | --- | --- |
| Knight, before | 56%, 30% | 70%, 16% | 83%, 27% | 74%, 37% | 40%, 37% |
| Knight, after | 52%, 32% | 71%, 38% | 79%, 47% | 64%, 50% | 44%, 47% |
| Spellwright, before | 69%, 26% | 81%, 26% | 76%, 42% | 84%, 20% | 59%, 52% |
| Spellwright, after | 68%, 27% | 76%, 21% | 68%, 56% | 73%, 38% | 43%, 63% |

Six warnings where there were seven; gear's share rose most where the
bands were flat. Levels still carry the Fangs for both classes (the Fangs'
band was left alone, as the Spire's first minutes hang on it).

2026-12-11 (playtest round 3, B2): the Fangs' bands end about twice the
Spire's (Knight 3.5, Spellwright 2.65: hers ended 1.70x and its ranks were
smaller than the Spire's), the Knight's Beacon band follows (2.66), the soft
lines grow 1.25x a band at least (late ranks about 40% bigger), and
meditation weighs every rank of a piece the climber can pay now as one row
(`ranks`). `npm run balance`, 12 seeds, levels and gear share:

| Class | I | II | III | IV | V |
| --- | --- | --- | --- | --- | --- |
| Knight | 56%, 31% | 61%, 41% | 76%, 44% | 73%, 40% | 46%, 68% |
| Spellwright | 65%, 28% | 70%, 33% | 76%, 51% | 67%, 47% | 52%, 55% |

The Knight's Fangs no longer warns; his Beacon and Ziggurat and her Fangs,
Beacon and Ziggurat still do (the left-behind pay of B1 makes the boss
farms pay less, so levels come from the towers themselves). Not done:
taking a level's growth down (`GROWTH_CURVE`), which moves every tower.

## The Needle's echoes lift every build more than they reshape it

2026-12-09: echoes are at full strength now (`ECHO_SHARE` 1, was 0.5) and
the Needle's enemies have 1.68 times the health and hit at 0.7 times the
power, so its fights are long and skills decide them. The comparison below
was not taken again.

Found 2026-12-02, with the tower rules. Forecasts on bot-played saves (60
climbs, depth in rooms, rule on / off): Spellwright Ward Page / Siphon Verse
4.6 / 7.1 against 3.8 / 6.0; Meteor Verse / Storm Canto 6.9 / 7.1 against 5.0
/ 6.0; Knight Second Wind / Unbroken 12.3 / 10.9 against 6.6 / 4.7. Echoes add
1 to 6 rooms to everything; only Meteor Verse against Storm Canto narrows
much. Siphon Verse stays ahead of Ward Page because echoed hits leech too.
The Needle's enemies have more health to make up for the lift. If the Needle
should ask for a different build, an echo that only repeats damage and
control (not leech, heals or wards), or a weaker echo with a bigger share for
skills that fire rarely (Meteor Verse, Glacial Tomb), would tip the rows
more; measure with the same forecasts.

## Stacking venom barely moves the best build in the Fangs

Found 2026-12-02, with the tower rules. It makes the Fangs about 20 minutes
longer for each class, but the best split of points hardly changes: Knight
at the Spire's top, Fangs forecasts (rooms, rule on / off): even split 8.7 /
9.1, health-heavy 8.7 / 9.0, armor-heavy 5.5 / 5.7. Poison is small next to a
bite (`VENOM_SHARE`), so even three stacks do not shift health against armor.
A bigger share in the Fangs only, or a poison that grows with each stack,
would; retune the Fangs' pacing after.

## The Weighing punishes giving up speed very hard

Found 2026-12-02. Playing the Ziggurat with each lean (bot, two seeds,
minutes to clear): any lean that puts the fewest points in speed takes over
12 hours for either class, against 2.5 to 5 for the others. Speed feeds hits,
skills (`tempo`) and through them how fast fights end, so a quarter less of
it compounds with fury. It is a real lesson for the tower, but a player
testing leans at the gate could read it as broken. The planner's forecast
shows it before the climb.

## Fury never builds against the Knight

Found 2026-12-09. Shield Bash calms the enemy it hits (`e.calmed = e.age`
in `moves.ts`), and the Knight bashes every few seconds, so `furyOf` stays
near nothing for him however long the fight runs: `FURY_MAX` at 3 changed
none of his tower times. Only the enrage at 40 seconds times him out. Fury
is meant to be what makes a long fight costly and gives power and speed
their worth to a climber built to last, and it does that for the
Spellwright only. Tried and put back: a bash that calms only part of the
fury (it made all-health win more, not less, while his hits were still a
third of his health). With the last three towers hitting softer it could
be tried again.

## The Spellwright's damage ranks forecast no better than none late on

Round 3 (B4, 2026-12-11): `emberRank`, `frostRank`, `stormRank` and
`meteorRank` are 1.75 times what they were (0.35, 0.17, 0.27, 0.7). In the
skill-point tables a rank now reads about +2% to +7% XP a minute and
-0.6 to +1.4 rooms (it read -0.9 to +1.0 rooms and about 0% to 2%), still
noisy cell by cell: read on more seeds before calling S6 met. The towers'
dials took back what it sped up.

`npm run balance`, 2026-12-09: a rank in Ember Glyph, Frost Script or Storm
Canto forecasts a little worse than none at most checkpoints from the
Ziggurat on (0.1 to 1.6 rooms, inside the forecast's error of 0.8). The
spec (S6) wants a rank worth a third of an alteration; the `<name>Rank`
numbers in `src/game/skills.ts` are the dials.

Ward Page's ranks were the worst of them (at most 0.2 rooms anywhere) and
are mended (2026-12-10): a rank adds 5% of health to every ward the climber
has (`wardGrowth`: the page's own, Mirror Page's at the door, the most
Lifebind builds), where it added 2% to the page's own. On its own ward a
bigger rank was not enough (6% a rank: 0.1 to 0.5 rooms), because with
either alteration a ward is nearly always up and the page only casts with
none. Now a rank forecasts 0.1 to 0.2 rooms in the first two towers and 0.5
to 0.65 from the Beacon on (4 seeds, 80 climbs a forecast); its best
alteration, Mirror Page, is worth 1.6 at its best, so the third is met from
the Beacon on. The bot does not buy Ward Page's ranks early (`BOT_SKILLS`),
so the pacing did not move.

## Speed does defence's job for the Knight

Found 2026-12-09 (forecasts of an even split and each single-stat dump at
the ten checkpoints, 30 climbs each, the bot's journey on the first seed).
Putting every point in speed beats an even split for the Knight by 1.7 and
1.4 rooms at the Needle's two checkpoints and sits within 0.3 rooms of it
in the Fangs and at the Beacon's floor 8; every point in power is 2 to 5
rooms behind every point in speed in the Needle. Speed shortens cooldowns
(`tempo`, `TEMPO_POWER` 0.25), and the Knight's timed skills are his
defence (Shield Bash's stun, Second Wind, Bulwark), so for him speed is
hits and defence at once, and in the Needle echoes double it. The rule
(no stat wins as a dump at more than half a class's checkpoints) holds at
2 or 3 of 7, but at 15 climbs a split, as `splits.test.ts` played it,
luck made it 4; the test plays 30 now. With `TEMPO_POWER` at 0.2 the
speed dump wins nowhere (same forecasts, journeys played under it); it
moves every tower's pace for both classes, so it wants the pacing retuned
with it. An echo's stun at half length did not do it (speed won the
Needle's floor 8 by more).

## The Hunt and the final boss: what is still open

Built 2026-12-10 from `docs/specs/perks.md` and `final-boss.md`; their
progress logs hold the figures. What is open:

- **The last stretch of the grind is thin.** `node scripts/hunt.cjs
  --seeds 3` (round 4, with `TROPHY_WEIGHT`): the boss falls after 22 to
  25 game hours, and the wait between things to buy or reach is 11 to 13
  minutes at the median, but a quarter of the waits are over 20 minutes
  and the longest are 75 to 94. The last phase still takes 7 to 9 hours
  against about 3 to 5 for the others. They fall between hours 14 and 23, when the tree's ranks are
  mostly bought and the bot hunts the Needle's warden for the 20 Star
  Seals Stillness takes. Flat keystone prices and a bot working on two
  perks at once were tried: the keystones then came out of order and the
  Knight forced the last phase without Stillness. What would fill it:
  more to buy late (the Blood Moon's first purchases, or ranks past the
  tree's top), or a shorter last rung.
- **Unshaken can be skipped.** Fully geared with the whole tree but
  Unshaken, both classes win 100% (`scripts/final.cjs`): the Toll is the
  first fifth, and a strong climber burns through it before its shock
  grows; `TOLL_SHOCK` at 0.02 or 0.03 moved none of it. Every other
  keystone is needed by both (0 to 4% without it, round 5). The
  no-keystone rung runs a little high twenty hours into the hunt (Knight
  21%, Spellwright 36% of the boss's health, the rung's top is 20%).
- **A climber fresh from the Needle** lasts into the Toll for 5% (Knight)
  or 18% (Spellwright) of its health. The aim was 10 to 15% for both.
- **One seed, few attempts.** The ladder and the grind were sized on one
  to three seeds a class with 12 attempts a case. `npm run balance` has no
  endgame lines yet.
- **The bot keeps to one perk at a time** (`BOT_PERKS`), and climbs the
  Needle plainly every third climb for its last gear ranks. A player who
  mixes targets may find the pace different.
- **What is still placeholder.** The Unsealed is the Eclipse's silhouette,
  rig and attack effects in its own colours with the five seals; it fights
  in the Needle's rooms to the Needle's boss tune. The face-off's backdrop
  is painted in code and its climber is stepped as a whole figure. Trophies
  have no icons of their own (their lines show the monster). The tainted's
  look is still a tone.
- **Keystones are not felt outside the boss fight**, and the balance report
  has no lines for the Hunt or the boss (`scripts/hunt.cjs` and
  `scripts/final.cjs --ladder` report them instead).
- Meditation weighs perk ranks and has the boss as a goal (the list only):
  its path and tree are not weighed for the boss, since a path waits at what
  one climb brings and what the boss takes comes from hunts in several
  towers (`planProblem` says so). A wait across towers (`waitAcross`) adds
  up the time in each and does not count what the other hunts bring
  meanwhile, so it is a little long.

## The phone held upright: what the portrait layout leaves (round 4)

The portrait layout (`layout.portrait`, README "Phones") was built after
playtest rounds 2-4 (Pia, ux T15) and checked in Playwright on an iPhone 13
(390x664 of page), 360x660 and 430x800. Left for the next round:
- **The room's own text is small.** The scene is drawn at half size, so the
  floating numbers on the canvas are about 7-9 CSS pixels and the name
  plates (drawn 1.45x, the climber's 2.2x, so they do not meet) about 7.
  `floats.ts` now lays floats out around those larger plates (`FloatPlace`,
  Blood Moon round 1, T11), but draws them no larger.
- **Upgrades' header**: since Blood Moon round 1 (T15) its pages are
  icons on one row (the page shown names itself under its icon since
  round 2, systems 2.13) with the forecast and
  Meditate on the next, about a quarter of an iPhone 13's screen (was a
  third and more with six pages). A first clear's button and the climb's
  strip, when they show, still add a row each.
- The main screen scrolls as one page under the top bar (the room scrolls
  away with the panel); a player who scrolled down to the chart has to
  scroll back to see the room.
- While meditation searches, what is being weighed (its name, the stat points,
  the verdict) runs over the climber's head and chest: the scene is a strip at
  the top there, with no sky left above the figure (all four climbers,
  2026-12-22).

## A monster rearing up covers its own name for a moment (UI audit, A8; measured 2026-12-22)

No monster's art covers its plate as it arrives any more (every kind measured frame by frame; an elite wraith's hood
takes 7% of it). As they strike or make their moon move some still do, for a tenth of a second to half a second: a
slime 35 to 45% of its plate, a gargoyle 24 to 41%, a Sun Priest's moon move 43 to 60%, and the bosses' second attack
and moon moves most of all (the Bell Warden 47%, the Fang Matriarch 52%, the Lamp Keeper's moon move 81% for 0.6
s). The plate is in the page under the canvas, so it cannot be raised over the figure; a higher plate (`plate` in
`render/looks.ts`, as the Eclipse has) clears it at the price of a gap over its head the rest of the time.

## The Twin Fangs' room costs a little more to draw than the Spire's

Measured 2026-12-11 (playtest round 1, room-bugs T15) with
`scripts/bench.cjs` at 1420x800, 4x throttle, 4x speed, on the same Knight
standing in each tower (`--save`; cloud, no GPU): about 38-43 frames a
second in the Fangs against about 50 in the Spire, with the main thread
saturated in both. A trace splits it: script per second is the same
(~350 ms/s of animation frames), `Commit` is about 25% higher (388 against
311 ms/s: the canvas handed to the compositor on the software path, which a
GPU mostly does not pay) and `Layout` is 50% higher but small (22 against
14 ms/s, likely the poisoned climber's plate text changing with each tick).
No Fangs-only cliff and nothing cheap to cut on the main thread; QA's
GPU-path figures (swiftshader) were equal, 44 and 43. Since each part's
image is only as big as its art (2026-12-11, round 2), the canvas draws a
third of the pixels it did (Fangs 177k to 60k device pixels a frame, Spire
92k to 31k) and the same throttled runs (1366x768) give 45-48 in the Fangs
against 50-54 in the Spire (were 35-39 and 42-46). Still to do: measure it
on a machine with a GPU, and if the plate's text is the layout, keep its
number in a box of fixed width (`contain: layout`).

## The Blood Needle's room costs more to draw than the pale Needle's (Blood Moon round 1, T14)

QA measured (`scripts/bench.cjs --size 1366x768`, 4x throttle, 4x speed,
Nico's Demon Hunter, the same save with its tower changed; cloud, no GPU)
the Blood Needle at 45-50 frames a second against 48-57 in the pale
Needle, with 2-2.5x the frames over 33 ms and 2.5-4.7x the canvas's device
pixels a frame (78-103k against 22-32k): packs of three, each figure drawn
twice for its moon outline, and the moon moves' effects. Script per frame
is the same. The room stream of round 1 changed no drawing that costs
(plates, floats' places, filters on static DOM): on the same save,
interleaved runs gave 39-43 fps before and 39-43 after (canvas 85-102k
against 83-100k device pixels, 30-38 draws a frame against 31-37), the
same within the machine's noise.

Round 2 (QA room, section 1a): a blood pack fight costs about twice a pale
one a frame (script 32 against 17 ms, 139k device pixels and 90 draws a
frame on Nico's Hunter); not a regression between builds. The room stream
of round 2 (R12, items 1 and 2) has a pack's members behind the front
hold still and, while none of their parts moves, drawn from two baked
images (outline with the moon rim, and body) under the whole figure's
flinch, attack and wind-up, instead of two images a part. Interleaved
runs on `blood-needle-hunter.json` (`bench.cjs --only room --seconds 15
--pixels`, 4x throttle, 4x speed, 1420x800, cloud, no GPU; load average
5-8 on 4 cores, other agents' simulations running), median of four:
24.4 fps before, 27.6 after; script 18.0 against 16.1 ms a frame; canvas
204k against 190k device pixels; 92.5 against 93.5 draws a frame. Within
the noise: about half of the members' frames are baked (the rest have a
part attacking, winding up or flinching, which Hunter's sweeps make
common), and their parts were a few draws of the ~93; most draws are the
floats' glyphs and the effects. Not yet done (R12 items 3-5): Moonfall's
full-room red fill replaced by a band round the climber with the hit at
`ON_FOE` size (Nico 031: the burst hides the climber; the finale stream is
changing the Eclipse's moves), "Light" also capping the canvas at the
touch pixel budget and skipping idle sub-parts, and floats drawn at full
resolution when `paceShare` halves the canvas (Nico 017b: smeared words).
Also not yet done: a run on the swiftshader GPU path and on a real GPU.

## Room odds and ends left from Blood Moon round 2 (QA room R10, R13)

- At 1280x720 the gate card covers the map's right-hand rooms of the top
  floors (checked on the Blood Ziggurat: F7-F12's right column), the
  "To floor N" sign can hang over a sun ornament, and the Towers screen's
  card titles wrap unevenly (Ada). Cosmetic; not changed.
- The Demon Hunter's pinning bolt hangs just under a bat instead of in it, and in the cheer of a victory or a level a
  raised weapon crosses the climber's own name for a moment (the audit of 2026-12-22).

## After playtest round 2's balance stream: what moved and what is left

2026-12-11, `npm run balance` (12 seeds) against the report before the
round: 0 failed rules, 14 to look at (13 before). Game minutes: Knight
114, 190, 289, 602, 923 (was 109, 195, 288, 600, 867); Spellwright 116,
170, 281, 497, 898 (was 106, 163, 312, 543, 903). Left open:

- **The Knight's Beacon is a wall on 5 of 12 seeds** (40%+ of the climb on
  one floor, floors 7 to 12, worst 55%; a new warn). Look at where the
  climbs end (`scripts/deaths.cjs beacon --class knight`) before turning
  the tower's dials.
- **The Knight's Needle has one seed with 259 minutes of nothing new**
  (median 50, was 53; the worst was 112). The Needle's tower total is 7%
  longer, mostly from the enraged rule (`RAGE_BREAKS`: from the first
  enraged swing it was 16.2 game hours on 24 seeds, at the fourth 14.7,
  the same as without the rule).
- **The Seals line is still weak**: the Wards line is now worth 0.5 to 1.2
  rooms for the whole line (it was 0.04 to 0.2), Margins 0.8 to 1.2, Seals
  0.16 to 0.65 (`spellPower`, 0.06 x `SWIFT_WORTH`). Not changed here.
- **A fresh Spellwright with every keystone** took 81% of the final boss's
  health and won 15% of attempts (`final.cjs --ladder`, 2 seeds; was 97%
  and 28%), and her hunt to the boss's fall took 23.0 game hours, not 21.8,
  with a longest wait of 117 minutes (was 76). The Knight's went from 15.9
  to 15.5 hours. Two seeds, so it may be luck; rerun on more.
- **Time away pays a hunt's trophies at the hunt's own rate**: 6 hours
  hunting the Fangs at level 24 brought 2,632 trophies. That is what an
  open tab earns, but a climber far past a tower farms it very fast; check
  the trophy prices against hunting an easy tower.
- **Not done, the owner's call**: dropping the capstone rare from the first
  band only (R2-B3 option 5: the Spire's rare comes from floor 7, so the
  Plain lines wait at rank 4). The Meditation row that weighs all a
  piece's affordable ranks as one (R2-B5 option 4) was built in round 3.
- **The bot rarely feeds gold to the rift** (it spends all it has): the
  balance report's "Gold fed" column was 0, as `goldNeeds` reserved every
  open rank whether or not its materials were held. Round 3 (B3) reserves
  only the ranks the materials held pay for and one more; the column now
  shows gold fed in the late towers.

## After playtest round 3's balance stream: what moved and what is left

2026-12-11, `npm run balance` (12 seeds) against the report before the
round: 0 failed rules, 22 to look at (14 before). Game minutes: Knight
114, 206, 267, 586, 916 (was 114, 190, 289, 602, 923); Spellwright 117,
167, 323, 480, 872 (was 116, 170, 281, 497, 898). On 48 seeds
(`scripts/tune.cjs run`) the towers are within 5% of before but the
Knight's Fangs (+5%) and Beacon (-9%) and her Beacon (+7%). Left open:

- **The Knight's Beacon wall is gone from the report** (it warned on 5 of
  12 seeds; none now): his Beacon band is bigger (2.66, for the bigger
  Fangs band's growth). Check it on 96 seeds before calling it fixed (see
  "The Knight's best floor waits on a lucky climb").
- **Her Beacon is 15% longer on the report's 12 seeds** (7% on 48).
- **Casual players take longer from the Beacon on** (`scripts/calendar.cjs`):
  a few check-ins a day clear the Needle in 5.0 / 4.8 days (was 4.0 / 4.0),
  the engaged player in 2.4 / 2.3 (was 2.2 / 2.1); the marathon and
  one-sitting players are unchanged. Farming a cleared tower pays the
  left-behind rate now (B1), and these players farm most. The hunt from the
  Needle's fall to the boss's: Knight 19.8 h (was 15.5; 17.6 while he could
  skip Stillness), Spellwright 20.9 h (was 23.0), something new about every
  12 minutes for both (`scripts/hunt.cjs`, seed 1).


## After playtest round 4's balance stream: what moved and what is left

2026-12-11, `npm run balance` (12 seeds) against the report before the
round (`before.json`, before T1): 0 failed rules, 12 to look at (22
before). Game minutes: Knight 113, 208, 320, 566, 898 (was 114, 206, 267,
586, 916); Spellwright 102, 169, 310, 518, 796 (was 117, 167, 323, 480,
872). Gone: the Knight's Beacon under 1.4x his Fangs, the Ziggurat's
boss farms over the hour, her Ziggurat under 8 game hours. On 48 seeds
(`scripts/tune.cjs run`, with T3 to T10 against before them) each class's
whole journey is within 1%, the Knight's Beacon +24%, his Ziggurat -7%,
her Spire -7%. Beating the final boss is the end of the game for now (the
owner, round 4 T9): nothing to spend after the win is planned, so the
gold and experience a winner holds have no use, by decision. Left open:

- **Levels still carry five tower/class cells** (65% line: the Knight's
  Beacon 79% and Ziggurat 75%, her Fangs 71%, Beacon 70%, Ziggurat 67%),
  and seven checkpoints still say the even point split is within a room
  of the best (see "Levels carry most of the middle towers" and "An even
  split of stat points is always close to the best one").
- **The Knight's Mending is still the weakest line at the Needle**: a
  whole band is worth 0.2% of depth per 100k gold against Padding's 1.1%,
  at a price weight of 0.6 (round 4 T3 asked for a third of Padding's). A
  bigger Mending changed nothing there; regeneration does little against
  the Needle's blows. Point (0.5%) is next. Mending now also heals on a
  kill (`MEND_KILL` 12, 2026-12-13), which helps up to the Ziggurat and in
  the blood towers but not at either Needle; the owner's figure was 30,
  which the pacing pins refuse (the Knight's Beacon 22% quicker): 30 needs
  the Beacon's pin moved on purpose, or the Beacon given back to the Knight.
- **The hunt has longer quiet stretches**: with the trophy weights (T5)
  the longest wait between things bought or reached is 75 to 94 minutes
  (it was 34 to 92), a quarter of the waits over 20 minutes as before
  (`scripts/hunt.cjs --seeds 3`).
- **The casual and evening Knights are slower on the calendar**: a few
  check-ins a day clear the Needle in 5.3 days (was 4.5), one evening a
  day in 9.5 (was 8.5); the Spellwright, the marathon, the engaged (2.4 /
  2.2) and the one-sitting players are within half a day
  (`scripts/calendar.cjs`, 2 seeds). The Knight's longer Beacon (T8) and
  his Needle carry it; the 48-seed journeys are within 1%, so part of it
  is luck in the away windows.
- **`TRAIN_EASE` 5** (steps of 3.0) played the same as 4 on 48 seeds but
  took one pacing-test seed's Beacon to 464 minutes (the pin is 420); it
  is 4 (steps of 3.5).

## Meditation calls a clear gain near a tower's top "no significant impact" (playtest round 4, ux T3)

The depth goal scores climbs in rooms (`goalScore`, `gainOver` in
`optimize.ts`), and `SMALL` is 5% of the climber's rooms. At a tower's top,
turning 35% clears into 100% adds well under a room against roughly 48, so a
point move that made the corner read "Clears every climb" showed "+1%", and
rows that lift the clear share are filed under "no significant impact"
(Carl, Max). The fix wants a second unit for the depth goal once the start
or a row clears at least a tenth of its climbs: judge and show the gain as
clear-share points ("+65% clears", `SMALL` as 5 points), in `gainOver`'s
depth branch, the points search and the rows' figures together, with
CLAUDE.md's Meditation paragraph saying so. Left for now: it changes how
every row and the points search are judged, which wants its own pass and a
test at a tower's top. Round 4 did give the header the corner's words
("now Clears 80% of climbs"), a time from this browser's last meditation,
and a level's point in the live label.

## The first wisdom and luck point is worth nearly the cap early on (playtest round 5, Max)

Not a display bug: the figures are `boonAt` as written. A boon point is a
share of the points owned with the knee at a third, so at level 2 (one
point owned) one point is past the knee and gives the whole 25%; at level 5
(four owned) one point gives 23.4% and the second 1.6%; at level 30 one
point gives about 4.9%. Max (L2 to L12): "1 Wisdom + 1 Luck is always
right", each for 0.1 to 0.2 rooms. `sweepBoons` checks a dump never wins,
not that the first point is not a free pick at low levels. Owner's call
whether the curve should start from a floor of points owned
(docs/wisdom-luck.md).

Max also read every stat point as the same "+7.5 rooms" in the Upgrades
footer: real, not a bug. The footer counts from the climber when the window
opened (four levels bought), and points are 5% of a stat each. Forecast of
the door-2 Knight (L6, Crooked Spire, 200 climbs) with 4 more points in one
stat: depth 23.23 to 23.36-23.46 rooms (the Spire is nearly cleared), but
clears 150 to 178-190 and XP a minute 643 to 687 (armor) - 772 (speed). The
choice shows in clears and XP a minute, not in rooms near a tower's top.

## The room sometimes shows only its back wall mid-climb (playtest round 5, Sam)

Sam caught twice, at 4x, a room with only its brick wall: no floor, pillars, doors, climber or enemies, while the
title said "Enemy 1 of 2". The audit of 2026-12-22 found one cause and mended it: the first frame of every new room
was the bare wall, its scenery and figures still at the very start of their fade (`SCENE_HEAD` in `FxLayer.tsx` and
`sceneIn` in the stylesheet now start them a little way in). Kept until a player says it is gone: what they saw may
have lasted longer than one frame.

## Meditation's red rows on gear and skill ranks are unexplained (playtest round 5, Mia)

Mia (Spellwright, door-3 save, goal Push floors) saw "Ward Codex: Wards 16,
Seals 16" at -7% and Storm Canto rank 2 at -18% in red, with no reason
given; after buying the Ward Codex ranks anyway the forecast went from
"Clears 95%" to "Clears every climb". A row is red only when surely worse
on the same dice (`SURE`), so either the rows were real for that goal (a
faster Storm Canto or bigger wards changing which room ends a climb) or the
weighing is off. Not checked in this pass: replay her save
(/tmp/pt/r5/saves/spellwright-s7919-door3-beacon.json after her buys) with
`gainOver` for those two upgrades, and if real, say why on the row.

## Menu and Codex: open findings from the test rounds (2026-12-13)

- The Codex has no pages for skills, gear, stones or pacts, no experience or gold per kill, and no way in from
  the panel (`docs/specs/menu.md`, M6; the room's enemy leads to its entry since the dock); there is no Records page (M7).
- The dock (`docs/specs/dock.md`, 2026-12-15) was checked in Chromium only: not on a real phone, and the test
  audience tried the design page, not the built game. The windows no longer take keyboard focus when they
  open (their Close button did); Escape still closes them.
- The wide Upgrades window's left column holds three or four rows, the forecast and Meditate beside the
  dock's rail: two columns of navigation (an open question in the spec).
- A phone on its side with the dock: the panel is 64 design pixels narrower; not polished (the owner's call).

## The Pentagram page: what is left (2026-12-16)

The page is "the board is the page" (the owner's pick of a UI expert's
design, 2026-12-16; CLAUDE.md has its rules). Not built, or not checked:

- Transmuting a stone (`transmute`) and carving or recutting a shard of any
  stone picked have no button any more (the owner: no shard choices, no
  "reroll kind"). Recut and Carve are reached from a dark line's panel only;
  `transmute` is a rule with no way to it on the page.
- The vision is offered only with all ten places full and a line dark (the
  design's rule). With every line lit and higher tiers in the pouch, "Set
  all" does the work and the vision cannot be asked for.
- A phone's page in a short browser window (390x664) leaves the board about
  210 design pixels a side so that the sheet never covers it.
- The design's hover preview is a row of a dark line's list under the
  pointer; on a touch screen a row's Set acts at once, with no preview.
- The design's tier plates move at tiers IV and V (wisps, a glint); the
  page has no tier plates now: a tier is a numeral on a stone's cell and in
  its name.
- Cost: with the page open the board repaints 20 times a second. On a cloud
  machine with no GPU, under a 4x CPU throttle at 1420x800, the page holds 60
  frames a second with about 300 ms of main-thread work a second (365 and 375
  for two late climbers before the stones and the disc were kept as images,
  2026-12-22; 314 and 294 since). Not measured on a real GPU or a real phone,
  and `scripts/frame-steps.cjs` and `neighbours.cjs` were not run on it.
- A tablet on its side shows the board square with empty space above and
  below it; a phone on its side scrolls the whole page.
- For a fraction of a second after the board changes the Grind button counts the dust of stones not weighed again yet;
  a press grinds only the weighed ones.
