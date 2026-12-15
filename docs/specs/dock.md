# The dock

Status: Building (replaces the Menu drawer of `menu.md`; the Codex of that spec stays)

The owner's ask (2026-12-15): the navigation is "sub-par and not very intuitive", with carte blanche to
rework all of it. It should be intuitive with little text, lead from one relevant screen to the next
without the player having to remember what they learned on the first, and work on every device. Five
designs were shown as an interactive page and tried by a test audience of 13 simulated players; the owner
scored them too (the dock 45 of 50, linked cards 40, touch the world 34, the camp 30, the to-do list 18).
The owner's reasons shape the rules below: navigation is about things to look at, not a list of things to
do ("a click every button simulator"); no sideways scrolling; it must scale to more pages; the game's
painted pages stay. A phone on its side only has to keep working (the owner's call).

## Requirements

- D1. *Must.* Five places are always in view as tabs with an icon and a word each: **Climb**, **Climber**,
  **Camp**, **Towers**, **Codex** (`DOCK_TABS` in `src/store/dock.ts`, drawn by `src/ui/Dock.tsx`). A rail on
  the left of the wide layout and of a phone on its side, a bar under a phone or tablet held upright. No
  tab is hidden behind a button, and there are never more than five.
- D2. *Must.* The dock stands outside the game's own area: `computeLayout(w, h, true)` keeps `dockW` /
  `dockH` design pixels for it and lays the game out in the rest, so no screen has to make room and
  `layout.width` / `height` still mean the game. Only the class select has no dock.
- D3. *Must.* One rule says which tab the player is on (`dockTab`), from `ui.screen`, `ui.upgrades` and
  `ui.codex`. The Upgrades window's pages are behind two tabs (`DOCK_PAGES`): Climber is Character, Skills
  and Gear; Camp is the Timewarp, the Hunt, the alchemist and the Pentagram (each only once the climber has
  it, `pageOpen`). The window's own row shows the pages of its tab. Tower lore stands behind Towers (the
  Towers screen's Lore button, `openLore`), not in the Codex's row.
- D4. *Must.* A tab opens on the page of it last seen (`dockTo`); pressing the tab one is on changes
  nothing. Climb closes whatever is open. The windows have no Close and no "back to menu".
- D5. *Must.* A tab says when something waits behind it (`dockMarks`): a count where there is a number to
  it (levels, points, skill points, gear upgrades on Climber; perks on Camp), a plain dot where there is
  not (a warp ready, a better stone, the final boss waiting). The marks do not move. This is all that is
  kept of the to-do list design: nothing lists chores as the way to get around.
- D6. *Must.* A link from one page to another keeps the way back (`follow`, `ui.cameFrom`): the page it
  led to shows "‹ where you were" in its header (`BackChip`), and pressing it puts that place back as it
  stood (`goBack`). Going anywhere by the dock forgets it. The trail is one step.
- D7. *Should.* Things in the room lead to their page: the enemy to its Bestiary entry (`toMonster`), the
  climber to Character (`toClimber`). The Codex's own links (a material to the monster that drops it, a
  tower's monsters) stay.
- D8. *Must.* The Menu drawer, its button in the build bar, the Towers button in the top bar and `ui.menu`
  are gone. Settings keeps its cog in the top bar.
- D9. *Must.* While something covers the whole game and takes every press (meditation, a scene, Settings,
  a notice) the dock stays where it is, dimmed and inert, so the layout never jumps.

## Open questions

- The wide Upgrades window keeps its left column (the tab's pages, the forecast, Meditate) beside the
  rail. The design page showed the pages as a row on top; the column was kept because the pages are
  laid out for the width it leaves and the forecast lives there. Recommendation: keep unless the owner
  finds two columns heavy.
- More links (D7): a gear rank's material to the Codex's Materials page, a Bestiary drop to the gear it
  pays for. The Gear page's material chips still lead to the Material bag inside the window (round 4's
  call). Recommendation: add them one at a time as the owner asks.
- A phone on its side: the rail takes 64 design pixels off the panel. Not polished (the owner's call).

## Progress log

- 2026-12-15: D1 to D9 built on `claude/project-thread-ctakgw`. Checked in a browser at 1420x800,
  1920x1080, iPhone 13 upright and on its side, 360x780, iPad upright and on its side.
