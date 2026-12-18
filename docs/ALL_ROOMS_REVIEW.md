# Tower: all rooms, before and after

## Review status

The project owner approved **all 254 room entries across 12 places** on **18 December 2026** and requested a pull request. The reviewed visual candidate is `all-rooms-05d1202882823e8900c3`, based on the previously accepted `2a633bc82074ed37cc3b327ba8e29fb82223e657` revision. The explicit approval and all 254 image-pair hashes are preserved in `docs/room-graphics-approval.json`.

The review is available at [Tower all-room review](https://tower-all-rooms-review.leaflessbluebird32.chatgpt.site/). The source is being prepared for the approved PR; the next graphics round is isolated from this work. Opening the PR does not merge or deploy the game.

After approval, runtime imports in the review data and scene were routed through the existing public game-data facade to satisfy the architecture gate. This changes the source fingerprint to `all-rooms-74abb60794fd4688c12d` without changing the imported values, artwork or scene output. Code-index maintenance and Settings copy were also corrected. The original approval identity is retained rather than silently relabelled.

The five base towers, five Blood Moon variants, and both final summits are included. There are 230 interiors and 24 bridges. The 23 ordinary Crooked Spire rooms already had the approved treatment; their before/after images intentionally match. This pass adds treatment to 207 interiors and 24 bridges.

## Review each room

Use the hosted review above for the already approved comparisons. To rebuild the offline native gallery, generate `review/tower-all-rooms-review.html` with the commands below. Native game scenery, scripts, fonts, and material assets are embedded in that file. Generated PDFs, stills, and bundles are intentionally excluded from the game-source PR.

1. Select a tower, room type, name, or stable room ID.
2. Compare **Before: approved preview** with **After: proposed graphics**. The room, dressing, enemy representative, and frozen pose match. Use the large views or hide characters to inspect materials.
3. Choose **Approve this room**, **Request changes**, or leave it **Pending**. Add a note if useful. Every room has its own decision, including repeated layouts.
4. Export the decisions JSON and attach it in the conversation. Decisions are stored in that browser and are not sent automatically. Import restores an exported review of the same visual candidate. If local browser storage is blocked, export before closing.

The gallery only mounts the current room's two comparison scenes. It does not open or modify game saves, run combat, commit source, or publish anything. Approval files include a fingerprint of the actual visual sources so a later revision cannot silently inherit approvals for earlier graphics.

The PDF contains a before/after page for every room, with stable IDs for written feedback. The `docs/room-review-stills` folder contains all 508 individual 840 × 440 images and a manifest. The PDF and stills are **source-rendered compositions**, using the real game painters and rigs with CSS mounting reproduced by a CPU compositor. They are not live browser screenshots; browser font rendering, gradient antialiasing and animation phases may differ. The HTML gallery uses the actual native scene and CSS.

## Visual changes

- The accepted Spire stone remains the reference for painterly material quality.
- The Fangs gain damp blue-teal fieldstone; the Beacon gains salt-worn regular sea-bricks.
- The Ziggurat gains massive sandstone blocks; the Needle and summits gain dark glass panes.
- Blood Moon rooms retain their own windows, cracks, webs, shafts, cages, tentacles and other native details.
- Bridges gain smoother atmospheric sky gradients and painted material on their existing stone faces.
- New light cores and narrow pillar shadows integrate the higher-resolution walls with native pixel foregrounds.

The four new runtime textures total 92,110 bytes. All five wall materials together total 142,224 bytes. Source PNGs remain in `art/room-materials`; they are not shipped as gameplay assets.

## Validation and performance

- Production TypeScript/Vite build passes for the native game, existing study, and new review entries.
- **63 targeted tests pass** across scenery, rig animation, effects, bitmap caching, settings, frame gating, shared CSS beat, and Moon effects/poses.
- Inventory coverage is 254/254 with unique IDs. Every before/after file exists; 23 approved Spire pairs are identical and 231 newly covered pairs change.
- The standalone package has valid inline JavaScript, embeds all five exact material files, and contains no external script, stylesheet, or CSS asset dependency.
- The approved renderer/frame policy and scenery-generation sources are byte-identical. Exact native scenery output and startup operation counts match the accepted baseline.
- Actual Skia CPU decoding of the new WebPs has medians of 4.21–5.53 ms; this is a one-off image decode test, not a frame-time benchmark.
- The four new materials are 1260 × 660 and each represents 3.17 MiB of decoded RGBA pixels. All five images, if retained, represent 18.68 MiB before browser/GPU overhead. This extra image-memory cost is explicit.

The managed preview relay was unavailable, so browser layout/interactions, FPS, GPU time, frame stability and device memory are unverified. No browser speedup is claimed. Full methods, sample ranges, exact hashes and limitations are in `docs/room-graphics-performance.md` and `.json`.

## Reproduce the review outputs

Run the production build and the standalone gallery packager from this checkout:

```bash
npm run build
node scripts/package-room-review.mjs
node scripts/check-room-review-package.mjs
```

The source-composition exporter uses the supplied runtime's `@napi-rs/canvas`; the PDF packager uses Pillow and ReportLab:

```bash
node scripts/export-room-stills.mjs
python3 scripts/package-room-review-pdf.py
```

The performance check compares against the approved revision. In a clone of the PR, fetch its full history. If the historical local commit ID differs from the published commit ID, the checker accepts only a commit whose complete Git tree exactly matches the approved hybrid baseline (`dafa22cb69d568ecd5fec3ab4d6b77edea5daaf8`). The reported output records the historical ID, resolved ID, and tree ID:

```bash
node scripts/bench-room-graphics.mjs 2a633bc82074ed37cc3b327ba8e29fb82223e657
```
