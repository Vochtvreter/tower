# Approved tower-selection graphics

The five ordinary towers use the owner-approved illustrated silhouettes on the
Towers screen in Enhanced graphics mode. Each keeps its native palette and
distinct shape. Crooked Spire is a connected, crooked stone keep with supporting
buttresses, an asymmetric red roof, a side turret, banners and floor-progress
window lights.

## Approval

The owner approved Twin Fangs, Drowned Beacon, Hanging Ziggurat and Starless
Needle with “improve the crooked spire, the rest is good”. After the Spire
revision, the owner said “perfect make a pr for this”.

`docs/tower-selection-approval.json` records both statements, the final candidate
`spire-selector-73d90b878aa8b9ed34e3`, all 11 runtime image identities and the 14
approved final review images. It retains the full earlier four-tower approval
record. All eight earlier-approved open/locked tower images keep their exact
encoded bytes and decoded pixels.

The review is at:
https://tower-all-rooms-review.leaflessbluebird32.chatgpt.site/tower-selection/#picker-screen

Those desktop and portrait visuals are source-composed CPU studies of the
native selector with played saves. They are not browser screenshots. The
portrait image includes the complete scrolling list, rather than only the
visible part of one viewport. Typography and compositing may differ in a browser.

## Player behavior

The selector stylesheet loads apart from the game's own, in Enhanced graphics
mode only: a few seconds after the game stands (`src/main.tsx`), or when the
Towers screen opens if that comes first. Loaded only as the screen opened, it
came after the first frames, which showed the plain shapes. It uses the
existing graphics preference, including the normal settings control; no study
query parameter is needed. Classic graphics keeps the native selector
presentation, and switching modes remains reversible.

The five cards keep their existing positions, labels, unlock rules and actions.
Crooked Spire's window overlay follows the existing best-floor value in the
native 28-pixel bands. A fresh Spire shows no cleared-floor lights, best floor 7
shows 18 lamps, and a cleared Spire shows all 29. Each lamp halo is confined to
its own band.

Blood Moon selector silhouettes retain their existing art. Room interiors,
climbing maps, simulation, saves, progression and frame cadence are outside this
change. The current main branch's original Knight sprite and graphics-setting
persistence are preserved.

## Assets and validation

`src/ui/scenery/selectorArt.ts` is the editable native drawing source. Its output
is baked into `src/tower-selection-refined.css` as lossless WebP images. The
running game loads those static assets and does not import the authoring module
or run its painters. The stylesheet adds no animation loop or live filter.

There are ten open/locked tower images and one progress overlay, each 224 × 420.
The shared image geometry keeps the existing desktop and portrait scale and
card layout. Promoting the reviewed candidate changes its loading and CSS scope,
while retaining every approved image payload.

`docs/tower-selection-performance.md` documents the reproducible asset checks,
production chunk isolation, size and decode measurements. CPU decode timing and
raw pixel storage are not browser frame time or measured browser memory.

The managed browser preview relay was unavailable during PR preparation. The
repository tests, type check, lint, production build and asset-preservation
checks cover the available automated validation; live interaction, device FPS,
Safari and real-device layout still need a working browser environment.
