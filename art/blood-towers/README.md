# Approved Blood Moon tower artwork

The owner approved all five textured hybrid tower illustrations in the Tower conversation on 20 December 2026 and requested a pull request. The climbing-map wall proposal was explicitly rejected.

These PNG files are the full-resolution image-generation masters. They were created from the approved normal-tower raster references to retain each silhouette while adding readable stone, slate, bronze and obsidian surfaces. The sources are retained for future art revisions; they are not imported by the game.

Runtime assets are `src/assets/refinement/blood-tower-{spire,fangs,beacon,ziggurat,needle}.webp`. They are byte-identical to the five approved 224 × 420 review candidates, not a new repaint. `docs/blood-tower-graphics-approval.json` records their SHA-256 values, sizes, sources and approved scope.

## Export recipe

The approved exports used Sharp's transparent-margin trim with threshold 8, a 224 × 420 contain resize anchored at the bottom, transparent padding, and WebP quality 86, alpha quality 100, effort 6. Preserve the committed WebP bytes when reproducing the approved revision; encoder versions can produce different compressed output. Enlarged 448 × 840 images are used only on the review site and are not shipped in the game.

## Scope

Only the five Enhanced Blood Moon tower-selection illustrations are approved here. The native layout, lock badges, normal-set art, Classic mode, map walls, map skies, room interiors, controls and gameplay retain their existing implementation. The Spire reuses its approved image for the existing saved floor-progress bands.
