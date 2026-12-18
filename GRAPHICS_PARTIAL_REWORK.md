# Tower — partial graphics rework

This document records the first partial pass. The current follow-up adds the
hybrid material and rendering optimizations described in `GRAPHICS_HYBRID_REWORK.md`.

This branch explores a small, integrated visual upgrade to Tower's existing pixel art.
It starts from `Vochtvreter/tower` commit `d3fadd72a19dc2d921217e78230532c7b9f2ae18`.

## Review

Run `npm ci`, then `npm run dev`, and open `/study.html` for the focused comparison.
The study mounts the native Crooked Spire room scenery and character rigs at the
original 840 × 440 design size. Original and Refined share one scene and clock.
The detail cards enlarge actual native art so individual changes are reviewable.

Open `/play.html` or `/index.html` for the full game. Settings → Graphics switches
between Original and Refined while playing. Both entries accept
`?graphics=original` or `?graphics=refined`.

## Scope

- **Spire stone:** shallow block bevels, broad worn faces, clearer floor slab
  corners, restrained moss seams, and cut pillar flutes. The existing tile grid,
  dimensions, layout seeds, and material palette remain the basis of the art.
- **Spire lighting:** warmer torch cores, small stepped embers, crisp contact
  shadows, and subtle architectural occlusion. Boss rooms retain their red glow.
  This lighting and the stone overrides apply to ordinary Spire rooms, excluding
  bridges and Blood Moon scenery.
- **Knight equipment:** a narrow blade reflection, darker steel facets, and
  localized shield rim, rivet, and enamel details. Wooden equipment remains
  wooden. Base and equipped variants retain their original occupied-pixel masks,
  hand positions, and rig pivots. Other characters keep their original art.

This is a presentation pass. Combat rules, progression, economy, equipment stats,
room layout, character movement, save format, and the other towers' materials
are unchanged. The full-game preview has its own browser-origin save, separate
from the original GitHub Pages game.

## Implementation

`src/graphics.ts` controls presentation mode without importing the save store.
The game entry subscribes its normal UI redraw callback. Scenery generates its
original and refined CSS image variables once; switching changes a root data
attribute. Character art is generated lazily, and bitmap caches are released
only when the mode changes. There is no new per-frame material generation.

The original art remains available in the source. `setStoneRefinement(false)`
reproduces the original generated materials. `knightRefinement(name)` supplies
optional equipment details without mutating `LANTERN`; `spriteArt` selects the
appropriate version for the active graphics mode.

## Verification

- The existing scenery, animation, effects, and settings suites pass: 40 tests.
- Original-mode sprite output matched the pinned source in 430 checked cases.
- Original scenery CSS and Blood Moon scenery CSS matched the pinned source.
- The Knight's occupied-pixel masks remain exact across 58 equipment, Moon,
  portrait, and base cases; the base portrait changes 23 cells.
- Native stone comparisons preserved all 35 original-mode cases and all 28
  checked cases from the other towers.
- Recorded Canvas operations confirmed cache release and exact art restoration
  across Refined → Original → Refined, with unchanged art bounds.

These are source, build, and rendering-data checks. They do not substitute for
interactive visual review in a browser.
