# Tower — hybrid graphics and rendering work

This follow-up builds on the first partial graphics commit,
`8074fd0eee9581d0fa94dd1bc2123e3df749ab11`. It combines a richer static Spire
material with Tower's original pixel characters, while reducing measured
scenery setup and held-enemy drawing work.

## Review the graphics

Open `study.html` for a held-pose Original / Enhanced comparison. The stone
detail card uses the actual material displayed in the room. Open `play.html`
for the complete game; Settings → Graphics changes the visual mode. Existing
`?graphics=refined` links select Enhanced. Both visual modes use the optimized
renderer; the visual switch does not restore the older performance baseline.
The animated study uses the game's normal frame gate for figures, with torch
loops held on their shared ten-step beat. Numeric scene dimensions use the
project's Preact 11 style helper, with a responsive aspect-ratio fallback.

The enhanced wall is a generated, hand-painted violet stone material with
shaped bevels, worn faces, occasional cracks and baked ambient shading. It
replaces the existing static wall background in ordinary Spire rooms. Floor,
doors, pillars, props, characters, gear and their existing rigs remain native
pixel art. Boss and treasure room tints remain; Moon rooms and bridges keep
their existing materials. The previous small Knight equipment polish remains.

The runtime asset is **1731 × 908**, encoded as a **50,114-byte WebP (48.9 KiB)**.
Its source PNG is retained under `art/graphics-hybrid/`, with the art brief.
The approximate uncompressed RGBA size is **6.0 MiB**, a one-time texture cost;
the asset is not put into the per-frame figure canvas. The new background has
no animation, blur, filter or parallax. The existing flame and glow motion
remain; the prior added ember pseudo-element animation has been removed.

## Scenery setup

One scratch canvas now encodes a scenery installation. Repeated palette values
are decoded once, identical tile content reuses its encoded URL, only the nine
changed Spire pieces are generated for the override, and Moon styles reuse
base material pictures. Temporary encoder caches and the canvas are released
when each installation finishes.

| Work counted | Previous build | Optimized build |
| --- | ---: | ---: |
| Ordinary scenery canvas allocations | 194 | 1 |
| Ordinary scenery PNG encodes | 194 | 174 |
| Ordinary scenery color parse calls | 150,199 | 14,953 |
| Ordinary + Moon canvas allocations | 612 | 2 |
| Ordinary + Moon PNG encodes | 612 | 552 |
| Ordinary + Moon color parse calls | 456,878 | 46,944 |

`node scripts/bench-scenery-startup.mjs` verifies exact RGBA-derived CSS equality
for Original, Enhanced and Moon rules, counts the operations, and checks that
repeated installation does no work. PNG compression is represented by a pixel
hash in this harness. Its variable Node timings measure generation and packing
only; they are not browser startup times and are not used as a speed claim.

## Held enemy rendering

The existing held-enemy cache previously stored a square with substantial
transparent margins. It now stores a measured crop that includes the sprite,
glow and outline bounds. Crops are measured only on cache misses and retain
the old raster origin; their metadata follows normal eviction and mode changes.

The benchmark covers all **23 enemy rigs**, **four looks** and **three backing
scales** at a uniform 128-pixel figure size: **276 cases**. The aggregate image
area submitted by warm held-enemy draws changes from **46,633,489 to 18,667,772
pixels**, a **60.0% reduction**. A plain Bone Guard at 1× changes from **42,025
to 12,741 pixels**, or **69.7% less**. This applies to the held/resting drawing
path, such as enemies behind the active fighter; it is not a reduction in every
frame's total drawing work.

All 276 recorded source-draw traces match in colors, order, transforms, alpha
and compositing, and every new crop contains the original drawn sprite/glow
bounds. These are geometry and drawing-operation checks, not a browser pixel
screenshot comparison. Details and raw output are in
`docs/held-regions-performance.md` and `docs/held-regions-benchmark.json`.

Run `node scripts/bench-held-regions.cjs` to reproduce the comparison. Both
benchmark scripts include exact prior-build source snapshots, so their default
runs work without the original game's Git history.

## Practical limits

Frame cadence, the dynamic canvas resolution policy, combat, and animation
timing are unchanged. Lowering the frame rate was not used to obtain these
reductions. The figures above establish less setup work and less submitted
cached-image area; **they do not establish an FPS, GPU-time or whole-game CPU
percentage improvement**.

The managed preview relay was unavailable, so interactive browser performance
and visual QA could not be completed in this environment. The build, targeted
regression tests, deterministic output comparisons and asset inspection are
the available verification. The live comparison is provided for visual review.
