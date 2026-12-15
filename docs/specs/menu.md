# Menu and Codex

Status: Done for the Codex; the Menu drawer was replaced by the dock (`dock.md`, 2026-12-15)

The owner's ask (2026-12-13): everything sits behind the Upgrades button. There
should be a menu that leads to Upgrades and to new things, such as a codex that
explains monsters (what they do, their stats, buffs and debuffs, drops) and
what every stat does, with room for more later. The owner asked for all three
designs to be built, shown to a test audience and A/B tested on how easily
players find their way; the winner becomes the game's menu and the others go.

## Requirements

- M1. *Must.* `settings.menu` (`MenuStyle`: `classic`, `hub`, `drawer`, `dock`;
  `?menu=` on the address overrides it for a page load; `menuStyle()` in the
  store is the one place that says which). `classic` is the default and plays
  exactly as before the trial.
- M2. *Must.* With a menu, the Upgrades window's pages are split in two
  (`GROUP_PAGES` in `store/upgrades.ts`): **Climber** (Character, Skills, Gear)
  and **Camp** (Alchemist, Timewarp, The Hunt, Pentagram). The window shows one
  half (`UpgradesView.group`); a page still appears only once the climber has
  it (`pageOpen`).
- M3. *Must.* **Hub**: the build bar's button reads Menu and opens a full page
  of tiles in four groups (Climber, Camp, Codex, Game), each tile with its
  page's status and a mark when something waits there (`menuGroups` in
  `src/ui/Menu.tsx`). **Drawer**: the same as rows over part of the screen,
  the climb still in view. **Tab bar**: Climb, Upgrades, Camp, Codex and
  Settings always on screen, along the bottom on an upright phone and in the
  top bar otherwise; its windows leave the bar in view.
- M4. *Must.* The **Codex** (`src/ui/Codex.tsx`, facts in `src/codex.ts`) is
  filled from the game's tables, never from text written beside them: the
  Bestiary (a tower's monsters; an entry's usual numbers on a floor, what it
  is like read off its numbers, its moon move, its drops with their rates and
  what is held), the Handbook (each stat's job from `STAT_INFO`, where the
  climber's number comes from, and the rules of the climb in the game's own
  numbers), the Towers and the Materials.
- M5. *Must.* A monster's entry is filled in once the climber has climbed to
  where it roams (`met`); until then it is a shadow. Blood towers are listed
  once the moon has risen.
- M6. *Should.* The Codex is reachable from where its subject shows (a
  monster's plate in the room, a stat on the panel). Not built yet.
- M7. *Should.* Records (every climb, bests, firsts) as a page of the Game
  group. Not built yet: the panel's chart still holds the history.

## Open questions

- Which menu becomes the game's. Decided by the test audience's feedback and
  the A/B test on behaviour; the report recommends one.
- Kill counts and "climbs ended by it" for an entry need a tally per monster
  on the climber, which the game does not keep. Recommendation: add it with
  the winning menu, in `repairProgress`.

## Progress log

- 2026-12-13: the three menus and the Codex built behind the switch (M1 to
  M5). Left: M6, M7, the test rounds, picking one.

### Test round 1 (2026-12-13)

Nine simulated players (three new, three active, three veterans; desktop, an upright phone and a phone on its
side) tried all three. First choice: tab bar 5, drawer 4, hub 0 (the hub was last for 8 of 9: a full screen
half empty, and the climb hidden). Fixed from it: the tab bar's windows keep their full height (pages were cut
off); its Upgrades tab opens where something waits and Camp where it was left; no second Settings; the hub and
the drawer keep every page in the Upgrades window's row (the split cost a press between Gear and the
alchemist); the alchemist shows as locked before it comes; the Codex says what a material pays for, labels
what is held, rounds drop chances, names a tower's rule as the tower's, and lists only rules already met.
Reports: project files, `menu-design/round1/`.

### Test round 2, on behaviour (2026-12-13)

Sixteen fresh simulated players, four to a design (the game as it is, hub, drawer, tab bar), the same four
kinds of player in each, were given the same things to find; the driver counted presses and places. Everyone
found everything. Presses for the five trips every design has (gear, alchemist, character, Timewarp, back):
classic 5.75, hub 6, drawer 6, tab bar 8.25 (its split of the pages costs a press on every hop between
Upgrades and Camp). A boss's drop: all who used the Codex went to the Bestiary first, where an unmet boss
showed nothing (fixed: its drops show). Armor's block share: 2 presses through the Handbook, 5 to 10 for those
who looked on the Character page first, whose tip gives no figure (open). Two of four veterans never opened
the Codex. Measurements: project files, `menu-design/round2/`.

### The owner's pick (2026-12-13)

The drawer, with the Codex. The hub, the tab bar, the `menu` setting and `?menu=` are removed; the drawer is
the game's menu. With it: the Character page's Armor tip gives the block figure, and an upright phone names
every page in the Upgrades window's row. Still open: M6 (ways into the Codex from the room and the panel), M7
(Records), and Codex pages for skills, gear, stones and pacts.
