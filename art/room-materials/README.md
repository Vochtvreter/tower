# All-room material candidate

This is the extension of the accepted hybrid Spire treatment to the whole playable room inventory. The project owner approved all 254 room entries on 18 December 2026. The approved visual candidate is `all-rooms-05d1202882823e8900c3`, based on `2a633bc82074ed37cc3b327ba8e29fb82223e657`; see `docs/room-graphics-approval.json` and the [hosted review](https://tower-all-rooms-review.leaflessbluebird32.chatgpt.site/).

The built-in `image_gen.imagegen` tool generated four separate materials using the accepted Spire wall as a style reference. Exact prompts, source paths and runtime encoding are recorded in `prompts.json`. The source PNGs are preserved without creative editing. Runtime images were downsampled to 1260 × 660 using Lanczos and encoded as WebP quality 84, method 6. This is 1.5 times the native room resolution in each direction and reduces the image decoding and memory budget. The approved Spire material is unchanged.

| Family | Art direction | Runtime file |
| --- | --- | --- |
| Fangs | Damp, rounded blue-teal fieldstone; sparse moss in irregular seams | `src/assets/refinement/fangs-wall-hybrid.webp` |
| Beacon | Small, regular sea-bricks; worn salt edges and damp green-slate faces | `src/assets/refinement/beacon-wall-hybrid.webp` |
| Ziggurat | Three broad courses of massive sandstone; restrained warm bevels and chisel scars | `src/assets/refinement/ziggurat-wall-hybrid.webp` |
| Needle | Full-height dark glass slabs; dim violet seams and quiet faceted reflections | `src/assets/refinement/needle-wall-hybrid.webp` |

Blood Moon interiors deliberately retain their tower's material identity and native red windows, cracks, shafts, webs, cages, and other dressing. They reuse these five base materials. Both summits use the Needle material. All 24 bridge scenes receive smoother versions of the existing sky gradients and painted material on their existing narrow stone faces. Rails, deck planks, props, floor, ceiling, figures, effects, and room geometry stay native.

`src/room-materials.css` contains the production candidate. It is scoped to Enhanced graphics and `data-room-materials="expanded"`. The review's Before frame explicitly selects `approved`, preserving the accepted CSS treatment. The new rules use existing background and glow elements; they add no scene nodes, animation loops, keyframes, filters, or canvases.

The complete review includes all 254 playable rooms. The 23 ordinary Spire rooms already use the accepted wall and intentionally compare identically. The other 207 interiors and 24 bridges change. The owner approved all entries. The approval record retains each room ID and image-pair hashes. New graphics remain subject to a separate review and cannot inherit this approval.
