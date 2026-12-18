# Crooked Spire hybrid material

`spire-wall-source.png` is the generated source asset. The game loads the
visually inspected `src/assets/refinement/spire-wall-hybrid.webp` instead.
The WebP keeps the source dimensions, 1731 × 908, and is 50,114 bytes (48.9 KiB).
It was encoded at quality 84 with Pillow's WebP encoder, method 6; no creative
changes or resizing were made during encoding.

Generated with the built-in ImageGen tool on 2026-12-18. The first partial
graphics comparison board was supplied only as palette and style reference.
The image replaces a static room-wall background in ordinary Spire rooms;
native props, floors, torches, sprites and animation rigs remain separate.

## Art brief

One high-quality material plate for a dark fantasy 2D game: an edge-to-edge,
straight-on, wide orthographic wall face with staggered ashlar stone courses.
Hand-painted 2.5D treatment with bevelled corners, restrained cracks, chisel
marks, quiet broad faces and baked mortar occlusion. Deep violet-slate colors
from Tower (#110e20, #1f1b38, #352b52), desaturated lavender edge highlights,
and restrained warm catches at the sides. No perspective, floor, ceiling,
columns, text, interface, characters, props, doors, windows, fire, fog, beams
or particles baked into the image.

## Runtime treatment

The material replaces the existing CSS background image layer at 840 × 440
design pixels. Smooth sampling is limited to that background; the foreground
scene and figure canvas retain pixel sampling. Existing contextual boss and
treasure tints remain. No extra per-frame canvas, animated backdrop, full-room
filter, blur or parallax is introduced.
