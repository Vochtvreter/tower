# Cropped cached monster poses

## Change

Rear members of a monster pack already render from cached rest-pose bitmaps.
Those images previously used a square 1.6 times the figure's box in each
dimension, including transparent padding. Every displayed frame submitted that
whole square to the room canvas.

The cache now measures the union of the actual sprite, glow, and outline bounds
once when building the image. Body and outline images receive independent
crops. The crop retains the former canvas's fractional-pixel origin, so the
sprite rasterization phase and its placement stay the same. No GPU pixel
readback is used. Cache eviction and graphics-mode changes discard the image
and its crop together.

This changes image area, not frame cadence, resolution, simulation speed, or
the native animation rigs. It applies to the existing held rear-of-pack path;
the active front monster keeps its moving parts.

## Reproducible renderer measurement

Run from the source directory with Node 24:

```sh
node --disable-warning=ExperimentalWarning scripts/bench-held-regions.cjs
```

The bundled renderer baseline is from commit
`8074fd0eee9581d0fa94dd1bc2123e3df749ab11`. Both versions use the current artwork
and rigs. The benchmark uses a recording Canvas implementation, not a browser.
It compares all 23 enemy rigs at a uniform 128px figure size, in four looks
(plain, elite, Moon, chilled elite) and three backing scales (1, 1.375, 2).
That gives 276 warm-cache cases, including fractional-pixel placement.

For every case, it checks that flattened source rectangles and cached glow
images have the same colors, ordering, transforms, opacity, and compositing.
It separately checks that the new crop contains each formerly drawn sprite or
glow rectangle, after the old image's clipping. Submitted top-level draw area
counts image pixels including transparency; this is the work eliminated by
the crop.

| Warm cached image | Before | After | Area reduction |
| --- | ---: | ---: | ---: |
| All 276 cases, summed image pixels | 46,633,489 | 18,667,772 | 60.0% |
| Plain Bone Guard, 128px at 1× | 42,025 | 12,741 | 69.7% |
| Plain slime, 128px at 1× | 42,025 | 12,221 | 70.9% |
| Plain bat, 128px at 1× | 42,025 | 9,453 | 77.5% |

The drawing traces matched in all 276 cases, and all crop-containment checks
passed. The Bone Guard's cached image shrinks from 205 × 205 to 93 × 137
pixels. Its backing image memory shrinks in the same proportion.

These are deterministic renderer-operation and image-area measurements. They
are not measurements of browser frame rate, GPU time, or total game CPU use.
Actual benefit depends on how many held pack members are visible and the
browser's rendering path. Live browser performance profiling remains separate.

## Regression checks

`src/render/bitmaps.test.ts` checks that crops are measured only on a cache miss,
that graphics changes release old images and recompute registration, and that
ordinary cache eviction rebuilds image and crop together. All 25 targeted
bitmap, animation, and effects tests passed; TypeScript checking passed.

The full machine-readable measurement is in `held-regions-benchmark.json`.
