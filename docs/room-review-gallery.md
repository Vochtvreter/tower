# Every-room approval gallery

The gallery covers the 254 room entries in the game data, including the five original towers, five Blood Moon towers and both summits. Every entry begins pending and can be approved or marked for revision independently, even when two rooms share a visual design.

## Open and review

Open `review/tower-all-rooms-review.html` in a browser. The file is self-contained and works without a development server or network connection. It embeds the actual native scenery renderer, fonts and five painted wall assets. Only the currently selected before/after pair is mounted.

“Before” is the accepted preview at `2a633bc82074ed37cc3b327ba8e29fb82223e657`. “After” enables the expanded material treatment. Ordinary Spire rooms already used their approved painted material; those comparisons deliberately keep it. The scene uses the same fixed pose and clock on both sides, includes the Blood Moon room effects, and never starts the gameplay loop or accesses a gameplay save.

Use the place, room type, decision and text filters to find a room. Select **Before, large** or **After, large** for a larger view; **Show characters** can be disabled to inspect the scenery. Left and right arrow keys move through the current selection when no form field has focus.

**Approve this room**, **Request changes** and **Keep pending** apply only to the selected room. Notes are optional. Decisions are stored in the browser under a separate review key. **Export decisions** downloads `tower-room-approvals.json`; attach that file in the conversation to share the review. **Import decisions** restores an exported review for this exact candidate.

The storage key and import/export format include a candidate fingerprint derived from the material assets, CSS, native scenery/renderer source and fixed review pose. Changing those inputs creates a different candidate, so an earlier material revision cannot silently inherit approvals. The gallery cannot commit or publish any code.

## Rebuild and check

```bash
node scripts/package-room-review.mjs
node scripts/check-room-review-package.mjs
```

The packager uses separate Vite IIFE builds for the gallery and native scene, embeds all images and fonts, and puts the scene document in each isolated `srcdoc` frame. The checker parses all three embedded scripts, verifies that the current five WebP asset byte strings are present, checks for external script/style/CSS dependencies, and verifies the current candidate fingerprint. Its result is saved in `docs/room-review-package-validation.json`.

The regular Vite build also provides `room-review.html` and `room-scene.html` entries. Package checks and TypeScript validation are not browser rendering, interaction or frame-rate tests; live browser QA remains a separate verification step.
