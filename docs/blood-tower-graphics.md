# Approved Blood Moon tower illustrations

## Owner decision

On 20 December 2026 the owner approved the five textured hybrid Blood Moon tower illustrations and requested a PR, while explicitly rejecting the climbing-map wall section. This change starts from current main and includes the tower illustrations only. It supersedes the older PR #114 proposal containing unapproved map and skyline changes.

Review: https://tower-all-rooms-review.leaflessbluebird32.chatgpt.site/blood-moon/

The machine-readable approval and exact asset hashes are in `blood-tower-graphics-approval.json`. Full-resolution editable raster masters are in `art/blood-towers/`.

## Player-facing behavior

When the Towers screen is opened with Enhanced graphics, the five Blood Moon silhouettes use the approved static WebP illustrations. The stylesheet loads through the existing deferred tower-selection path. Normal towers and Classic mode keep their current art. Existing labels, controls, lock badges and portrait positioning are retained.

The Crooked/Blood Spire already exposes its saved best-floor height in 28 px bands, or 420 px once cleared. The Blood Moon illustration uses that same value for complementary clips of one approved image: uncleared floors at 0.46 opacity and cleared floors at full opacity. The copies do not overlap, so the transparent image edge is not composited twice. This avoids applying the rejected SVG window overlay to new window positions.

## Explicit exclusions

There are no changes to climbing-map walls, map textures, map sky, aura, edge treatment, picker skyline, room interiors, gameplay, saves or progression. The rejected room architectural overlays and map engraving assets are not included.

## Asset cost

| Illustration | Runtime bytes | Dimensions |
| --- | ---: | --- |
| Blood Spire | 31,136 | 224 × 420 |
| Blood Fangs | 34,536 | 224 × 420 |
| Blood Beacon | 27,608 | 224 × 420 |
| Blood Ziggurat | 32,698 | 224 × 420 |
| Blood Needle | 21,702 | 224 × 420 |
| **Total** | **147,680 (144.2 KiB)** | Five static images |

Calculated RGBA pixel storage is 1,881,600 bytes (about 1.79 MiB), excluding browser overhead. The same Spire URL is reused for its two clipped views. These figures are file measurements and arithmetic, not a measured browser-memory or FPS result.

The new assets are larger downloads than the rejected five SVG illustrations (37,071 bytes) and the approved normal-tower reference WebPs (57,436 bytes). The new CSS adds no animation, filter, canvas, image-painting code or frame loop. No performance improvement is claimed without a real game comparison.

## Validation

The PR includes focused checks for the five image formats/dimensions/alpha channels and total budget, approved-asset identity, Enhanced/Blood Moon scope, deferred loading, preserved lock layering and saved Spire progress. The full test, typecheck, lint/index and build gates are run before publication. Browser QA and device FPS are reported separately in the PR rather than inferred from a static review.
