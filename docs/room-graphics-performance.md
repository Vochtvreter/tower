# All-room graphics: quick performance check

**Result:** the candidate adds four small static wall textures and keeps the approved renderer, frame policy, room mounting, and scenery generation unchanged. It adds about **90 KiB of compressed material data across the entire game**. Each new wall uses about **3.17 MiB of decoded RGBA pixels**. This is a bounded loading and image-memory cost; the check does **not** establish a browser frame-rate improvement.

This is an uncommitted review candidate. The comparison baseline is the approved hybrid preview at `2a633bc82074ed37cc3b327ba8e29fb82223e657`, not the original pixel-only game or the earlier partial-graphics experiment. No production deployment is part of this test.

Measured on 18 December 2026 at 21:36 CET (20:36 UTC). The complete run, hashes, sample ranges, and method are in [room-graphics-performance.json](./room-graphics-performance.json).

## Scope and active-room cost

The review inventory contains **254 playable room entries**: 230 interiors and 24 bridges, across the ten towers and both summits. They share **five material families**. The 23 ordinary Crooked Spire interiors already use the approved painted material; its image file is byte-identical in the candidate. The remaining 207 interiors gain painted materials. The 24 bridges reuse their tower's wall image on existing stone faces and replace existing sky gradients with smoother gradients.

| Material family | Room entries, including Blood Moon | Interiors | Bridges | Candidate material file | File size | Decoded RGBA pixels |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Crooked Spire | 46 | 46 | 0 | `spire-wall-hybrid.webp` | 48.9 KiB | 6.00 MiB |
| Twin Fangs | 48 | 44 | 4 | `fangs-wall-hybrid.webp` | 27.2 KiB | 3.17 MiB |
| Drowned Beacon | 50 | 46 | 4 | `beacon-wall-hybrid.webp` | 31.7 KiB | 3.17 MiB |
| Ziggurat | 50 | 48 | 2 | `ziggurat-wall-hybrid.webp` | 18.2 KiB | 3.17 MiB |
| Starless Needle, including both summits | 60 | 46 | 14 | `needle-wall-hybrid.webp` | 12.9 KiB | 3.17 MiB |

The four new runtime images are **1260 × 660**, or 1.5 times the native 840 × 440 room dimensions in each direction. The approved Spire image remains **1731 × 908**. Original generated source images are retained in the art directory; they are not shipped as runtime textures.

The production CSS references the material for the active tower. A bridge references the same image on its two existing stone faces; it does not introduce two different texture files. The expected cold material request is therefore one file, with zero new material transfer when that file is already cached. This describes the source's intended use; actual browser request and cache behavior was not measured.

| Material budget | Approved preview | All-room candidate | Change |
| --- | ---: | ---: | ---: |
| Distinct runtime wall images | 1 | 5 | +4 |
| Compressed size of all wall images | 50,114 B / 48.9 KiB | 142,224 B / 138.9 KiB | +92,110 B / 90.0 KiB |
| Largest individual wall file | 50,114 B | 50,114 B | None |
| Largest individual decoded wall | 6,286,992 B / 6.00 MiB | 6,286,992 B / 6.00 MiB | None |
| Decoded RGBA total if all five are retained | 6,286,992 B / 6.00 MiB | 19,592,592 B / 18.68 MiB | +12.69 MiB |
| Graphics refinement CSS source, including its imports | 4,326 B | 11,713 B | +7,387 B before bundling/compression |

The decoded figures are width × height × four bytes, not measured browser resident memory. A browser can retain previously visited images. GPU texture overhead, transient decoder memory, and cache eviction can change the real footprint. In a newly enhanced room this painted material is an additional image-memory cost compared with the accepted preview's small native pixel tile. Blood Moon Spire rooms reuse the existing Spire file; the other new rooms use their smaller family image.

## Runtime and startup checks

The benchmark compared **36 renderer, frame-policy, animation-beat, and room-mounting files** against the approved Git revision. All are byte-identical. It separately compared **15 scenery-generation source files**, also byte-identical. That preserves the existing figure cropping, bitmap caching, frame gate, hidden-tab policy, native effects, and room-node structure.

The new materials use backgrounds on existing elements. Existing glows receive new color gradients. The refinement CSS and imported material CSS contain **no new keyframes, animation declarations, filters, or `will-change` declarations**. This establishes that this pass does not add a separate animation loop, canvas, scene node, or explicitly animated CSS layer. It does not measure a browser compositor's treatment of the backgrounds.

The native scenery installer was run with the accepted and candidate source, using a recording canvas that hashes exact RGBA input instead of compressing PNGs. Every generated pixel and CSS rule matched. Repeated installation remained a no-op, and scratch canvases were released.

| Installer operation | Approved preview | Candidate |
| --- | ---: | ---: |
| Ordinary scenery: scratch canvas allocations | 1 | 1 |
| Ordinary scenery: PNG encoding calls | 174 | 174 |
| Ordinary scenery: encoded input pixels | 141,490 | 141,490 |
| Ordinary scenery: color parses | 14,953 | 14,953 |
| Ordinary + Blood Moon: scratch canvas allocations | 2 | 2 |
| Ordinary + Blood Moon: PNG encoding calls | 552 | 552 |
| Ordinary + Blood Moon: encoded input pixels | 469,226 | 469,226 |
| Ordinary + Blood Moon: color parses | 46,944 | 46,944 |

Seven interleaved runs produced median JavaScript generation/packing times of 16.39 ms before and 20.03 ms after for ordinary scenery, and 35.35 ms before and 34.72 ms after for the additional Blood Moon work. These are identical programs with identical operations; the mixed direction illustrates timing noise on this shared host. They are **not browser startup times** because PNG compression and DOM behavior are mocked. No speedup is inferred from them.

## Actual image decoding check

The five real WebP files were decoded with the installed Skia CPU implementation through `@napi-rs/canvas`. Each unique content hash had one warm-up and seven fresh-image decodes. File reading was outside the measured interval. The unchanged Spire asset was measured once and shares that result between before and after, so scheduler noise cannot appear as a change to an identical image.

| Material | Median CPU decode | Seven-sample range |
| --- | ---: | ---: |
| Spire, unchanged approved asset | 8.98 ms | 8.12–9.81 ms |
| Fangs | 4.87 ms | 4.64–5.43 ms |
| Beacon | 5.53 ms | 4.98–8.34 ms |
| Ziggurat | 4.93 ms | 3.40–22.11 ms |
| Needle | 4.21 ms | 3.40–5.64 ms |

These are real **CPU image-decoding** measurements, not per-frame costs or a device benchmark. A cached background is not intended to be decoded every animation frame. A browser may schedule decoding differently, and this test excludes GPU upload, rasterization, layout, networking, and rendering under combat load. The Ziggurat's outlier is retained in the report rather than discarded.

## Interpretation and remaining limit

The expansion keeps source-level per-frame work unchanged and uses a small number of reusable materials. It adds an explicit, modest compressed-data budget and a larger decoded-image budget; the gallery does not allocate a separate texture for every one of its 254 room entries. The approved rendering optimizations remain in place.

There is **no measured FPS, GPU-time, frame-stability, or battery result** for this candidate. This check did not run a browser rendering session, so it would be misleading to claim that the all-room pass runs faster. A browser trace on the target device is the remaining check for frame pacing, image cache retention, and any background rasterization regression. The offline result supports keeping this candidate within review; it does not replace that device-level check.

## Reproduce

From the candidate checkout, with Node 24 and the supplied runtime's `@napi-rs/canvas` available:

```bash
node scripts/bench-room-graphics.mjs 2a633bc82074ed37cc3b327ba8e29fb82223e657 > docs/room-graphics-performance.json
```

Fetch the PR branch with full history for reproduction. When publication assigns a new commit identity to the earlier hybrid pass, the checker resolves it by the exact approved Git tree (`dafa22cb69d568ecd5fec3ab4d6b77edea5daaf8`), never by a nearest or approximate revision. The original measurements below retain their original commit ID.

The script checks every local material URL, records exact file hashes and dimensions, audits the production refinement CSS import graph, compares source files, and runs the existing scenery startup harness. It does not change game data, saves, Git history, or any deployed site.
