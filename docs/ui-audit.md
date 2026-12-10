# UI audit, December 2026

A walk through every screen after the reworks since the pre-alpha (gear lines
and tiers, the Upgrades window, meditation, the rift), looking for what makes
navigation unintuitive and what can be changed, removed or added. The owner's
rule for this audit: **informational features may be removed; functional ones
stay** (they may move).

Method: the built game at 1420x800 (the smallest layout), 1280x720 and
1920x1080, played twice: from a fresh start through the first fall, and from a
save the balance bot made (a level 6 Knight who has cleared the Spire). Every
screen, window, page and tab was opened and every exit tried. Usage tracking
(`docs/usage-tracking.md`) was added with this audit, so each finding says
what the data would show if it is right; settle the open ones with the data.

Findings are numbered so changes can name them: **N** navigation, **I**
information, **W** wording, **A** additions. Each is marked **functional** or
**informational**, and has a recommendation: **remove**, **change** or **add**.

## The map of the UI today

| Place | Ways in | Ways out | Escape |
| --- | --- | --- | --- |
| Class select | first visit; Settings > Change class | a class's Climb button | – |
| Main screen, tower view | the gate always showed it (until N3); the Tower button; the room's minimap | the Room button; a climb starting (to the default view) | – |
| Main screen, room view | the Room button; a climb starting; the focus card on the map | the Tower button; the minimap; the climb ending (back to the tower) | – |
| Upgrades window (Character, Skills, Gear and its four tabs, Timewarp; Pentagram until N6) | the Upgrades button; each "Before you climb" line on the gate card; the top bar's Rift or warp button (to Timewarp); a meditation answer's Show | Close; Escape | yes |
| Meditation (sitting, goal, search, answer) | the gate card's Meditate (only at the gate) | Rise (small text, bottom right); the goal picker's ✕ goes back to *sitting*, not to the game | **no** (yes since N1) |
| Towers screen | the top bar's Towers; "… is open" on the gate card after a clear | the current tower's "Back to this tower", or Travel here | **no** (Back and Escape since N2) |
| Settings | the cog (main screen); a Settings button (other screens) | Close; Escape; a click outside | yes |

Two screens have no Escape and no back button where one is expected, and the
camera moves by itself twice a climb. Those are the first things to fix.

## Navigation

**N1. Leaving meditation takes two steps, and the way out is hard to see.** **Done (2026-12-08):** the sitting step is gone; ✕ goes back to the list, or rises if there is none; Escape does the same anywhere in meditation (rises outside the goals); Rise is an outlined button.
Functional. The goal picker's ✕ does not return to the game: it drops to the
climber sitting on the terrace, where a large *Meditate* button sits next to
*Rise* in small plain text. Escape does nothing anywhere in meditation.
*Change:* ✕ and Escape leave meditation (rise) from the goal picker and the
answer; make Rise a button of the same weight as Meditate; consider opening
straight on the goal picker and dropping the sitting step.
*Data:* `meditation/config → meditation/idle → main/tower` paths, and time on
`meditation/idle`.

**N2. The Towers screen has no way back but finding your own tower's card.** **Done (2026-12-08):** a Back button at the top left, and Escape.
Functional. *Change:* a Back button at the top left and Escape, both back to
the main screen.
*Data:* time on `towers` before `main/tower`; dead clicks on `towers`.

**N3. The camera moves by itself, and the gate lives only in the tower view.** **Done (2026-12-08):** the room shows the gate under its scene (the result in a few words, the first chore, Climb again with its countdown, Meditate, auto-climb), and the camera no longer moves at a climb's end; a climb opens on the view the player last picked, or the default view until they pick one. This also ends the countdown restarting under a resting mouse as the map zoomed in after a climb (it was in `ISSUES.md`).
Functional. Each climb the view jumps to the default view (Room) as the
climber steps in, and back to the tower at the gate, because the gate card
(the result, Climb again, Meditate, "Before you climb") exists only on the
tower view; in the room view the gate says only "Waiting at the gate". A
player who likes the room is moved out of it every climb.
*Change:* give the room view a compact gate bar (Climb again with its
countdown, Meditate, and the chores count), then leave the camera where the
player put it; keep the default view setting only for the first climb.
*Data:* a manual switch soon after an automatic one (`main/tower →
main/room` within seconds of a climb ending).

**N4. Auto-climb has two switches.** **Done (2026-12-08):** the top bar's toggle is gone; the gate card's checkbox shows on every gate card. Functional (one of them can go). The top
bar has *Auto-climb on/off*; the gate card has *Climb again automatically*.
Both flip the same setting.
*Change:* keep one. Recommended: keep the gate card's checkbox (show it on
the first gate card too) and remove the top bar's toggle, which frees room
for N5. *Data:* clicks on `button:Auto-climb …` against `input:` on the gate.

**N5. The speed control is four controls for something that is mostly off.**
Functional. 1x / 2x / 4x are shown at all times with 2x and 4x greyed out
until a warp runs, beside a Rift gauge or a Warp button.
*Change:* one control: "1x · Rift 40%" (opens Timewarp) when no warp is
ready, "Warp ×1" when one is, and the 1x / 2x / 4x choice only while a warp
runs. *Data:* clicks on the greyed `Speed #x` buttons (dead in effect).

**N6. The Pentagram is a locked page in the Upgrades menu.** **Done (2026-12-08):** removed; it comes back with the Blood Moon. Informational.
It takes a menu slot and opens an empty page ("Opens after your first Blood
Moon") for a system that does not exist yet.
*Remove* until the Blood Moon is built (docs/specs/endgame.md).

**N7. The Upgrades button's caption leaves out the Timewarp.** **Done (2026-12-08):** the caption is removed. Informational.
"Level, skills, gear" sits under the button; the badge already counts what
is waiting. *Remove* the caption, or say "Level, skills, gear, timewarp".

**N8. The settings window ran off the screen at 1420x800.** Functional, fixed
with this audit: the title, Close and *Reset all progress* were cut off and
could not be scrolled to. It now scrolls inside the stage.

## Information

**I1. The gate card explains the game again after every reload.** **Done (2026-12-08):** the lines show before the first climb only (and "A new tower" until it is first climbed).
Informational. With no last climb to show (a fresh page load, a travel), the
Spire's gate card shows the first-visit lines ("Garrick climbs and fights
alone. You shape the build… Falling is part of it…"), even on climb 46.
*Change:* show them only before the first climb (`runCount === 0`).

**I2. The progress chart is most of the panel, and empty at first.**
Informational. It takes about 60% of the panel's height (more on a large
screen), with four figures to pick from, four window sizes, a legend of seven
marks and a *Last climbs* list; a new player sees an empty grid saying "Your
climbs show up here as you make them".
*Change:* in the panel, a compact strip: the last few climbs as small bars,
the best and the average; the full chart one click away (its own window, or
on the Towers screen). Hide it until there are three climbs.
*Data:* clicks on the chart's controls; tips read on its marks.

**I3. "Auto-battle" in the room's action bar is a label that looks like a
switch.** **Done (2026-12-08):** removed. Informational. A green square and the words, as on the top bar's
real Auto-climb toggle, but it does nothing.
*Remove.* *Data:* dead clicks on `.pix12` or `.auto` in `main/room`.

**I4. What the panel says about the next level is its reward, not its price.**
Informational. "Level 7: growth and 1 stat point" beside "8,237 XP banked";
how much XP level 7 costs is only in the Upgrades window.
*Change:* "Level 7 at 28,422 XP" (and "ready" when it is, as now).

**I5. The material bag pages through 26 rows, most of them towers not reached.**
Informational. 11 rows a page with Previous and Next, and every later tower's
materials listed as "not found yet".
*Change:* one scrolling list, the towers not yet open left out unless asked
for (the "Drops in" filter can still show them).

**I6. The forecast is shown in three places.** Informational, low priority: the
build bar, the Upgrades menu's corner and the chart's last square. The first
two are worth keeping (one outside the window, one that moves as you buy);
the chart's can go with I2.

**I7. The room's minimap repeats the Tower button.** Functional (it zooms
out), low priority. Keep it if the data shows it is used; otherwise give its
space to the climb's feed.

## Wording

**W1. Floors are counted three ways.** "Reached floor 2" on the gate card,
"1 of 12 floors beaten" as the best, "Best 1/12" in the chart, "Floor 1 of
12" over the map, and the forecast's "F2 · Low Passage 19%" (19% of the way
through floor 2). *Change:* one vocabulary: the best and records in floors
*beaten*, a climb's end as "fell on floor 2", and the forecast as "ends on
F2" (the share as a bar, not a bare percentage).

**W2. Old names for the Upgrades window.** Fixed with this audit: the gold tip
said to spend it "in the build planner (Plan)", two first-time milestones
said "build planner", and the Meditate tip said it looks only for "a better
split of points or better gear among what you own" (it weighs every upgrade
now).

## Additions

**A1. Usage tracking.** Added with this audit: where players go, what they
click and click on that does nothing, and the tips they read, kept in the
browser and sent to the game's PostHog project from the live site
(`docs/usage-tracking.md`).

**A2. Escape everywhere, and a few keys.** Escape should close whatever covers
the main screen (N1, N2). Worth considering: `U` for Upgrades, `T` / `R` for
the camera, `Space` to start the climb at the gate.

## Recommended order

1. ~~The exits: N1, N2 (small, no design questions).~~ Done.
2. ~~The duplicates and the dead weight: N4, N6, N7, I1, I3 (removals).~~ Done.
3. ~~The gate in the room and a camera that stays put: N3.~~ Done.
4. The panel: I2 with I4, and the top bar with N5.
5. W1, I5, then whatever the usage data points at.

Before 3 and 4, let the usage data run for a while, so the change can be
judged against it.

## Second pass, 10 December 2026

A second walk, on the build with the pacing, the Hunt and the final boss, on
a fresh start, a level 13 Knight at the Twin Fangs and a level 28 Knight with
every tower cleared and trophies in hand. The owner's rules for it: no
keyboard navigation; everything as intuitive as it can be with little text on
the screen. Ids: **A** misleads or breaks, **B** less text, **C** the Hunt
and the boss, **D** polish. All built in one change unless marked open.

**A1. A boss attempt's result was never seen.** Auto-climb started the next
climb after the usual wait. The gate now waits five times as long on an
attempt's result (`ATTEMPT_GATE` in `run.ts`), and the result card shows the
five phases as the fight's bar did.
**A2. The forecast compared unlike things.** After travel the build bar said
"worse" against the tower before. A change is shown only while the tower is
the same (`forecastForBuild`); an attempt reads "Takes 34% of its health".
**A3. A cost did not say where its material drops.** The Gear page's Uses
strip names the tower, and a click goes to the Towers screen.
**A4. Two forecasts of one climber disagreed** (10% and 8%): two roundings.
Both use `clearShare` now.
**A5. The boss's health was eight bare digits on a slime's plate.** See C6;
enemy health over 10,000 is written short everywhere (`compact`).
**A6. The feed cut its news.** Its lines lead with the news ("Trophy: Black
Wing, from a Tainted Belfry Bat").
**A7. "needs Needs 2 Beacon Lens"** in meditation's list. Fixed.
**A8. The first slime stands over its own name plate.** *Open:* the plate is
DOM under the canvas the figure is painted on (`ISSUES.md`).

**B1, B2. The gate card** names the tower's rule and keeps its words in a
tip (in full on the first visit); "12 floors, with a boss at the top" went.
**B3. The Gear page's note on tiers** is the tier's tip.
**B4. The Upgrades window's captions** are tips; a stat's change shows only
when there is one; the header's strip shows only while a climb runs.
**B5. Settings** is a label and a control a row, the words in tips, and fits
1420x800 without scrolling.
**B6. The progress chart.** *Open* (the owner's call: a strip in the panel
with the chart a click away). Done: no key under an empty chart, and the
chart stays on the climber's tower during an attempt.
**B7. The panel** says what the next level costs ("Level 2 at 60 XP").
**B8. The top bar** drops the run number, and shows the speeds only while a
warp runs (this is N5).
**B9. Map and Room**, not Tower and Room, beside the Towers button.
**B10. A point row** says nothing about a next point before there is one.
**B11. The material bag** is one scrolling list; towers not climbed yet wait
until asked for (this is I5).
**B12. Floors are counted one way**: the floor reached (this is W1; the
chart's Best tile still counts floors beaten).
**B13. Meditation's list** folds its "no significant impact" rows into one.

**C1 to C3. The Hunt page is a tree**: an icon a perk (`src/ui/huntArt.ts`),
lines for what stands on what, pips for ranks, a glow on what can be paid
for, a lock on what cannot be reached yet; a keystone is a diamond wearing
its phase's mark, the same mark the boss's bar wears. Trophies are chips by
tower, the chosen perk's two outlined.
**C4, C5. The hunt is a button** at the gate, lit while on, and a hunt climb
says so in its tallies and counts its trophies.
**C6. The boss fight has its own plate** (`BossPlate`): one bar in five
phases, the answered ones marked; no floor, pips, minimap or tallies.
**C7. The boss's card** on the Towers screen is the same bar, emptied as far
as a usual attempt gets, with its story in a tip. *Open:* its own place in
the skyline waits for its art.
**C8. The Hunt's menu entry** lines up with the others.

**D.** "This climb" went from the tallies; the forecast's title fits; a
cleared tower says "Tower cleared"; the Towers screen's cards are one height.

## Third pass, 10 December 2026

A third walk on main after the face-off, the boss's own look and the win
hand-off landed: a fresh start, a level 13 and a level 17 Knight, and a
level 28 Knight with trophies, at 1420x800 and 1280x720. Ids: **E**. All
built in one change unless marked open.

**E1. The climb's gold tally wore a milestone's box.** Its class name was
one the gate card's milestones style (`.first`); it is `.lead` now.
**E2. The Upgrades window forecast a boss attempt as a floor** ("F1 · 20%").
It says "Takes 19%", as the build bar does.
**E3. A forecast that had not moved was shown twice** ("F2 · 19% → F2 ·
19%"). One figure until something bought moves it.
**E4. The chart's Best tile and the Towers screen counted differently**
(1/12 and 2/12 for one climber). Both count the floor reached (this closes
B12 and W1).
**E5. A perk's gold line read "74,469 / 74,469"** with three million held.
It shows the price, green when it can be paid.
**E6. A perk said what it stands on three times** (a line, the problem
under the button, the tip). The line went.
**E7. A new phase's news was cut off in the feed.** The line is the phase's
name; what it does is the tip on its part of the bar.
**E8. Zeroes that say nothing**: "0 points · +0%" on a stat row, "· 0 done"
under Training. Gone.
**E9. Locked towers** say what to clear only on the next one; the lock says
the rest. The boss's card says "Free to try".
**E10. The Timewarp's empty altar** keeps its explanation in a tip.

*Open, for the owner:*
**E11. "F2 · Low Passage 19%"** in the build bar: the percentage (how much
of that room gets beaten) reads as a chance. A small bar under the room's
name would say it without a number.
**E12. The forecast's marker for a tower that is cleared** sits on the
chart's top edge like a stray square.
**E13. The Hunt's middle branch has no name over it** (Strike and Rite do);
the root's line runs where it would stand.
**E14. The class screen** has two standing sentences (under the title and
at the foot) that tips on the cards could carry.
**E15. "Still climbing"** in the Upgrades window's header also shows at the
gate's countdown and during a boss attempt ("Floor 1 · The Summit").
