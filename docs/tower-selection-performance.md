# Approved tower selector: reproduction and performance

Approved candidate: `spire-selector-73d90b878aa8b9ed34e3`. The five ordinary picker illustrations, their open and locked states, and Spire progress lights reproduce the approved image hashes. Only the picker is promoted; climbing-map and floor-study assets are absent from this change.

## Measured footprint

| Measure | Result |
|---|---:|
| Deferred production stylesheet, gzip level 9 | 92,692 B (90.5 KiB) |
| Unique lossless images | 11 |
| Source dimensions per image | 224 × 420 |
| Embedded image payloads | 91,794 B |
| All-state raw RGBA upper bound | 3.95 MiB |
| Five visible illustrations plus progress overlay | 2.15 MiB |
| CPU decode median, 11 samples after 3 warm-ups | 17.06 ms |

In Enhanced graphics the stylesheet is requested three seconds after the game starts, or as the Towers screen opens or switches to Enhanced before that: asked for only at the opening, it came after the screen's first frames. Classic graphics and Blood Moon silhouettes retain the native art. There is no new runtime painting or animation loop. The production graph contains no authoring module or unrelated graphics study.

These figures describe encoded bytes, source-resolution RGBA, and CPU decoding on the execution host. They do not measure browser memory, GPU compositing, interaction or frame rate. Managed browser preview was unavailable during review, so no browser FPS claim is made.

## Checks

- All 11 WebP payloads and canonical decoded RGBA hashes match approval; committed CSS reproduces byte-for-byte from the independent editable painters.
- Enhanced ordinary towers use static 224×420 illustrations; original dimensions, compact portrait layout, lock badges and hit targets remain. Classic and Blood Moon selectors are outside the CSS scope.
- Native clip checks at best floors 0, 7 and 12 reveal exactly 0, 18 and 29 lamps; each source halo is restricted to its own 28-pixel floor band.
- The game's start and the Towers mount/mode observer request the stylesheet only in Enhanced mode. Entry HTML has no selector CSS; production has a dynamic import, no authoring module, and no pending map or floor study.
- Current emitted CSS and all image dimensions/bytes are measured; decoded RGBA is a source-resolution upper bound, not observed browser memory.

## Reproduce

Normal `npm ci`, `npm test`, and `npm run build` use the committed static stylesheet and do not require native image tools. Editable artwork lives in `src/ui/scenery/selectorArt.ts`. To rebuild or audit it, install optional pinned tools without changing the project's dependency manifests:

`npm install --no-save --package-lock=false @napi-rs/canvas@0.1.100 sharp@0.35.6`

Then run:

`node scripts/build-tower-selection.mjs --check` — verify the committed stylesheet reproduces exactly.

`node scripts/check-tower-selection.mjs` — verify approval hashes, lighting boundaries, scope and the production graph; measure the current budget.

`node scripts/build-tower-selection.mjs` — rebuild after an intentional artwork edit. New artwork must receive a new approval record before the approval checker passes.

`node scripts/check-tower-selection.mjs --report` — refresh the JSON and Markdown performance records.

The encoder is pinned to canvas 0.1.100, sharp 0.35.6 and libwebp 1.6.0. The bake preserves the reviewed Canvas → PNG → lossless WebP path and checks canonical straight-alpha RGBA equality. A different encoder is rejected rather than silently changing approved bytes.
