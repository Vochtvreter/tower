# Graphics performance: what the game costs the tabs next to it

Investigated 2026-12-07, after the owner saw YouTube stutter with the game
open. An idle game has to be cheap to leave running beside other things; this
is what it cost, why, and what to change, in order of what it buys. Change
(2) is done; (3) was done and then turned back to an option, and (1) is
turned down, both because the owner found fewer frames too choppy: the way
on is a cheaper frame, not fewer frames. The figures under "What it costs
now" are from before the changes, and "What (2) and (3) bought" has the
figures after. (6), found later the same day by measuring the way a machine
with a GPU works, is done and was the largest cost left in the room.

## The short answer

The game makes Chrome redraw its window about 60 times a second, all the
time, even when nothing in the game is happening. Chrome draws every window
and tab through one display compositor in its GPU process (the
`VizCompositorThread`, and the GPU behind it), so every frame the game sends
is a frame YouTube's video waits behind.

Three things keep that compositor busy:

1. **Looping CSS animations.** A torch flicker, a pulsing "you are here"
   mark, twinkling stars, a bobbing climber and drifting clouds on the tower
   map: eight small loops. Each runs on its own smooth 60 fps clock, so each
   one alone makes the browser build and draw a new frame of the *whole
   window* every frame. At the gate, with the climber standing still, they
   multiply the compositor's work by 12 (on a 1920x1080 screen at 2x, by 20).
2. **Transitions on values that already change every frame.** The cooldown
   shades (`.cd`), the climb's progress bar (`.climb-fill`) and the health
   bars (`.bar-fill`, `.bar-ghost`) are restyled on every drawn frame and also
   ease towards each new value. Those eases fill in every frame in between, so
   capping the game's frame rate would not cap the compositor's.
3. **The room's canvas at full rate and full size.** It is cleared and
   redrawn 60 times a second at up to 2.5 megapixels (`PIXEL_BUDGET` in
   `FxLayer.tsx`). That is drawing work, then a 2.5 MP image to put on screen,
   every frame.

What is *not* the problem: the simulation (the fight's own code is under 1%
of the main thread), forecasts (they stop at 50 climbs a build; no worker is
busy during a climb), garbage collection (about 1%), sound (1 to 4 ms a
second on the audio thread), and a background tab (animation frames, CSS and
music all stop there; the climb goes on from a timer).

## How it was measured

`node scripts/neighbours.cjs` (see its header) opens a neighbour page
playing a 720p video, then the built game beside it in each state, and
records for 10 seconds: each Chrome process's CPU, the busy time of the
display compositor's thread and the game's main thread, and the neighbour's
frame rate and stutters (frames more than 25 ms apart). `--css` and `--init`
try a change without rebuilding; the stand-ins used below are listed at the
end.

The cloud session has no GPU, so Chrome composites and draws canvases in
software there. That makes the absolute numbers larger than on a laptop with
graphics hardware, where much of this work is done by the GPU instead, but the
GPU is shared in the same way. Read the tables as "how much work the game
asks of the shared compositor", and compare rows with each other.

Chrome can be made to take its GPU path here: under a virtual display
(`xvfb-run -a`) with `--enable-gpu --use-angle=swiftshader
--enable-unsafe-swiftshader --ignore-gpu-blocklist` it draws canvases,
rasterises the page and composites on the GPU process, as on a laptop, with
the processor standing in for the GPU (Mesa's llvmpipe). That moves the work
to the GPU process's main thread (`CrGpuMain`, "GPU main ms/s" in
`neighbours.cjs`), which every tab shares, YouTube's video included. Filling
pixels there is far slower than on a GPU, so its totals run high, but what it
counts (tiles rasterised, layers drawn) is what a GPU is asked to do. The
figures for (6) are from this path.

## What it costs now (before the changes)

1920x1080 at 2x (a big dense screen), game at 4x speed, video next to it. The
compositor's figure is milliseconds of work a second on its one thread: 1000
would be that thread fully busy. The video alone needs about 33.

| Game state | Compositor ms/s | Game main thread ms/s | GPU process CPU | Neighbour stutters in 10 s |
| --- | ---: | ---: | ---: | ---: |
| No game | 31 | — | 4% | 0 |
| At the gate, nothing happening | 612 | 39 | 61% | 1 |
| Climbing, room view | 788 | 705 | 78% | 65 |
| Climbing, tower map | 794 | 95 | 81% | 1 |

At 1420x800 at 1x (a laptop window) the same states cost 399, 441 and 572
ms/s of compositor; the room's main thread 294 ms/s and the neighbour
stuttered 18 times. Under the 4x CPU throttle `scripts/bench.cjs` uses for a
laptop, the room view's main thread is 79% busy and the game itself only
manages 44 fps.

The proof that the loops are the gate's whole cost: pause every CSS
animation and the gate drops from 387 to 33 ms/s at 1420x800, the same as no
game at all. Make them step instead (`steps(4)`) and it is 61.

## What to change

In order of what each buys for the owner's case (game open beside something
else). The figures are from the stand-ins below at 1920x1080 at 2x, in the
order gate / room / tower map.

### 1. Rest when the player is looking elsewhere (turned down)

The owner turned this down (2026-12-07): 10 frames a second would look bad,
and 30 already looked too choppy. Kept for the figures.

When the game's window does not have focus (`blur`, `document.hasFocus()`),
the player is watching or doing something else. Then:

- draw at about 10 fps: `drawGate.setRate` (`src/frameRate.ts`), which both
  loops already ask. The climb keeps its own time, so nothing is lost; sounds
  still play;
- hold the CSS loops still: `keepTime` (`src/beat.ts`) already sets them in
  drawn frames only, so resting can simply stop moving them on the beat.

(Written before (2) and (3); the stand-in below paused CSS animations and
transitions outright, which (2) now gets from `keepTime`.)

| | Compositor ms/s | Game main ms/s | Neighbour stutters |
| --- | --- | --- | --- |
| Now | 612 / 788 / 794 | 39 / 705 / 95 | 1 / 65 / 1 |
| Resting | 35 / 149 / 43 | 14 / 255 / 30 | 0 / 1 / 0 |

The gate and tower map then cost nothing beyond the neighbour's own 33, and
the room a fifth of what it does now. This is the change that answers the
complaint. It wants a setting ("When the game is in the background: rest /
keep moving") for a player who watches it on a second screen, and the room's
canvas can treat resting like `prefers-reduced-motion` (idle loops stand
still, `reducedMotion()` in `render/loop.ts`) to save the rest.

### 2. Put every movement on the game's frames (done)

Nothing may change the window in a frame the game does not draw. Done
2026-12-07:

- **The game loop keeps every CSS animation and transition in its frames**
  (`keepTime` in `src/beat.ts`, called by `store/loop.ts` in each drawn
  frame). It pauses each one the first time it sees it and sets its time
  from then on: the loops (`infinite`) on a shared beat of `BEAT_HZ` (10) a
  second, all together, and everything else (plates sliding in, the gold
  pop, the room's slide-in, the climber's plate and shadow, hover
  transitions) in every frame drawn, finishing it at its end. It runs at the
  end of the frame, after the redraw, so what the redraw starts is paused
  before the browser can run it (7). This covers
  the room's torch flames and glows too, so they stay in the DOM rather than
  moving to the canvas, and every animation added later is covered with no
  work. Left alone: the camera's zoom on `.layer` (stepping a zoomed layer
  from the page could make the browser paint it again each step; a zoom is
  brief and watched) and the meditation screen (left as it is for now).
- **No transitions on what the climb restyles** (`.cd`, `.climb-fill`,
  `.bar-fill`, `.bar-ghost`, `.pips i`). The bars that slide (the health bars
  with a ghost) do it in `Bar`, worked out from the time since the change in
  each drawn frame, as the transitions did (fill 0.16 s easing out; ghost
  waits 0.22 s, then 0.55 s easing in). `useSettle` gives a bar still easing
  its frames once the climb stops redrawing it. Other bars show their value
  at once.

How many frames the display compositor drew a second (Chrome's
`Display::DrawAndSwap`, 1420x800): at the gate 10 (was 60), on the tower map
while climbing 30 (was 60), in the room 33 (was 60; the 3 are new animations
in the frame before the game loop first sees them).

### 3. Draw at 30 fps by default (now an option)

With (2) in place, the frame rate sets the compositor's load directly. At
1920x1080 at 2x with every CSS loop and transition still, the room costs
595 ms/s of compositor at 60 fps, 320 at 30 and 180 at 10; the game's main
thread 748, 450 and 290. Done 2026-12-07, then turned back the same day:
the owner found 30 too choppy. The page draws 60 frames a second, or 30 with
"Light" under Motion in Settings (`motion` in `settings.ts`, `MOTION_FPS`
and `drawGate.setRate` in `frameRate.ts`).

With (2) in place, 60 costs little more than 30 except in the room, whose
canvas is redrawn every frame (1420x800, beside the video, gate / room at
4x / tower map at 4x; video alone about 32):

| | Compositor ms/s | Game main ms/s | Neighbour stutters in 10 s |
| --- | --- | --- | --- |
| 60 a second | 97 / 333 / 130 | 21 / 255 / 43 | 0 / 11 / 0 |
| 30 a second | 106 / 173 / 110 | 24 / 171 / 38 | 0 / 0 / 0 |
| Before any change (60) | 399 / 441 / 572 | 37 / 294 / 94 | 0 / 18 / 0 |

So what is left is the room's frame, which (4) makes cheaper.

### What (2) and (3) bought

`scripts/neighbours.cjs` beside the video, gate / room at 4x / tower map at
4x. Where two runs differed, both are shown; the room varies most.

| | Compositor ms/s | Game main ms/s | Neighbour stutters in 10 s |
| --- | --- | --- | --- |
| 1920x1080 at 2x, before | 612 / 788 / 794 | 39 / 705 / 95 | 1 / 65 / 1 |
| 1920x1080 at 2x, after | 135 / 452–463 / 188–193 | 22 / 491–593 / 64–68 | 0 / 11–32 / 0 |
| 1420x800 at 1x, before | 399 / 441 / 572 | 37 / 294 / 94 | 0 / 18 / 0 |
| 1420x800 at 1x, after | 111 / 229 / 145 | 26 / 222 / 64 | 0 / 2 / 0 |

Under the 4x CPU throttle (a laptop), 30 frames a second saves about 15% of
the room's main thread against 60 on the same build (about 710 to 590 ms/s,
three runs each with pinned luck): much of what is left is per second, not
per frame (the fight itself, sound). With the room drawing only the frames it
should, what is left there is the cost of each frame, which is where (1) and
(4) come in. Each frame of the room redraws its canvas, and here the
compositor also puts most of the window together again.

The panel's health bar was taken out next (2026-12-07, the owner's call: the
room shows the climber's health over its figure). It changed every frame on
the far side of the window from the room, so the changes of each frame
spanned most of the window. Taking it out spared the main thread a part
redrawn every frame (the room at 4x, 1420x800: 222 to 161 ms/s, one run
each), but the compositor's work did not move here (229 to 249, and 452–463
to 475 at 1920x1080 at 2x, within the runs' spread): this software
compositor seems to put the whole window together whatever changed. A GPU
may differ.

### 6. A layer for everything that moves (done)

On the GPU path the room's cost was neither the canvas (taking it away saved
nothing measurable: about 48 images drawn a frame, a third of a megapixel)
nor the compositor, but **rasterising**: turning page content back into
pixels, 765 ms a second on the GPU process's main thread, 180 tiles a second.
Chrome's layer tree (`LayerTree` in the DevTools protocol, each layer's
`paintCount`) showed why: the root layer, the whole 1420x800 window, was
painted again in every frame (52 a second), and the climber's layer
(`.authored`) 37 times a second.

Two things did it:

- **Small things restyled every frame had no layer of their own.** The health
  bars' fills and ghosts, the cooldown shades and the countdown are scaled
  with `transform`, which is free only on an element with a compositor layer.
  Without one, each frame's few changed pixels dirtied the layer they sat on,
  and with GPU rasterisation Chrome redraws whole tiles (full-width strips of
  the window), about four a frame: most of the window, every frame.
- **The CSS animations the game loop holds (2) lost their layers.** A running
  CSS animation of `transform` or `opacity` gets a layer and is rasterised
  once; one paused and set from script does not, so each step painted again.
  A step in scale even had the browser rasterise the element again at its new
  size: every torch's flame and glow, 10 times a second.

The fix: `.bar-fill, .bar-ghost, .cd, .climb-fill { will-change: transform }`
in the stylesheet (plain fills; text on a layer of its own can go soft when
the camera zooms), and `keepTime` gives each animation it holds that moves by
`transform` or `opacity` a matching `will-change` (`src/beat.ts`), as the
browser does for animations it runs. (At first it took the layer back when
the animation ended; that made the browser rasterise the element again at
every start and end, see (7), so a layer now stays as long as its element.) Screenshots before and after match (room, torches, plates,
skill tiles, tower map, gate, the camera's zoom).

What it changed (1420x800, beside the video, GPU path):

| | Before | After |
| --- | --- | --- |
| Root layer painted, room at 4x | 52 a second | 10 a second |
| Tiles rasterised a second: gate / room / tower map | 20 / 180 / 62 | 0 / 66 / 17 |
| GPU main ms/s at the gate | 89 | 39 (video alone 26) |
| GPU main ms/s, room at 4x, per frame drawn | about 20 ms | about 14.5 ms |
| Room at 4x under the 4x CPU throttle (`bench.cjs`) | 31 fps, 87 frames over 33 ms | 46.5 fps, 37 over 33 ms |

The room's GPU thread is still busy on this path, but what is left is mostly
compositing the window's layers each frame and the canvas's own drawing,
which a GPU does in a small fraction of the time it takes a processor; tiles
rasterised are what a GPU also pays for. The rule this leaves: anything
changed in every frame must be on a layer of its own, or be the canvas.

### 7. Frames out of step (done)

On the owner's PC (Windows, Brave, a 120 Hz ultrawide and a 60 Hz 1080p
screen) the video still stuttered with the game maximized on the 60 Hz
screen, even after (2) and (6). Measured there, in a fresh profile, by a
session on that machine (2026-12-07): the GPU process's main thread waited
about 8 ms a frame in `DXGISwapChainImageBacking::Present`, 800 ms a second,
and the video's frames waited behind it. Only `?hide=still` (no CSS
animations or transitions at all) stopped it; holding every animation still
without removing it (`?hide=loops,moves`) did not, and "Light" motion mostly
did.

What it is: the browser presents both windows on the faster screen's clock
(120 Hz), and the game draws every other tick of it (60 a second, `drawGate`).
The 60 Hz screen takes one frame a refresh. If the game presents two frames
in one refresh (one too many, or one a tick late and the next on time), the
second waits in that screen's queue, and from then on every Present there
waits for a refresh: the queue empties only when the game skips a frame. A
plain 60 fps canvas page never waits; the same page with one extra frame a
second waits like the game. In the game's waiting traces 5 to 22% of its
frames came one tick after the one before; in the ones that did not wait,
4% or fewer.

Where the frames out of step came from, found on the cloud's GPU path with
`scripts/frame-steps.cjs` (Light motion on a 60 Hz clock stands in for 60 a
second on 120 Hz: there a gap of one tick is the same mistake):

- **Changes in the frames the gate skips.** The room's shake was restarted
  by taking an attribute off and putting it back in the browser's next frame
  (`useReplay`), which the gate skips; Preact runs `useEffect` callbacks after
  the next frame, also skipped; and `keepTime` ran before the redraw, so an
  animation the redraw started ran on its own for a tick. Each made the
  browser draw a frame of its own. Now everything the game changes happens in
  its frames (`src/drawnFrame.ts`): Preact's effects wait for the next frame
  drawn and its renders are run before the frame's end, a replay puts its
  attribute back at the end of the same frame (after a restyle, which costs
  little there), and `keepTime` comes last.
- **Layers made and dropped.** `keepTime` gave a moving animation a layer
  and took it back at its end, so each start and end had the browser
  rasterise the element again: about 20 new GPU images a second. The slowest
  frames came late. A layer now stays as long as its element.
- **The room's shake and the Bell Warden's quake** were dropped (the owner's
  call): each jolt moved the whole room. The bell still answers the toll.
- **The camera's zoom** still runs on the browser's clock, about two a climb
  (stepped from the page, a zoomed layer could be painted again each step).
  So, as a safety net, **the gate leaves out one frame a second** on a screen
  faster than its rate, at 50 a second or more (`DRAIN_MS` in
  `src/frameRate.ts`): one frame shows for 25 ms instead of 16.7, and
  whatever filled the slower screen's queue (a zoom, a click, a late frame)
  drains within the second. `?hide=drain` turns it off to compare. Not
  measurable in the cloud (its clock is 60 Hz); to check on a computer with
  two screens.

What it changed (`frame-steps.cjs`, Light motion on the cloud's 60 Hz
clock, three runs of 20 s each):

| | Before | After | `?hide=still` |
| --- | --- | --- | --- |
| Frames presented a second (the gate draws 30) | 32.1 to 32.3 | 29.1 to 29.8 | 29.6 |
| Frames one tick after the one before | 24 to 27% | 9 to 11% | 4 to 5% |
| Compositor animations started a second | 13 to 16 | about 1 | 0 |
| New GPU images a second | 13 to 15 | 11 to 20 | about 4 |

What is left between "after" and `still` is frames presented late, not
extra ones, mostly as a room changes and its new parts are rasterised.

### 4. Draw the canvas smaller

`PIXEL_BUDGET` lets the room's canvas reach 2.5 megapixels; at one canvas
pixel per CSS pixel it is 0.76 MP on a 1920x1080 screen at 2x (1208x633
instead of 2185x1144), scaled up pixelated by the browser. With (2) and (3), that took the game's main
thread from 389 to 239 ms/s (here the canvas is drawn in software; on a GPU
it is 3.3 times less to fill each frame, on the processor YouTube is
also using). The art survives it (an art pixel is still two or more screen
pixels); gradients, rings and the floating numbers get coarser, so it wants a
look by eye before it is the default, or a quality setting.

### 4b. Draw the canvas smaller when frames come late (done, playtest round 3)

On a throttled laptop the late towers were at 20-32 frames a second (round
3: the Needle's figures and a Spellwright's frost and auras fill 270k canvas
pixels a frame against the Spire's 23k). The canvas now steps its
resolution down a quarter, to half at most, whenever a second of its frames
averages more than 1.25 times the motion setting's frame time
(`paceShare` in `render/pace.ts`), and comes back in full in the next tower.
Since 22 December 2026 it also comes back in full where half the pixels bring
no more frames: an iPhone in Low Power Mode and Chrome's Energy Saver hand
every page 30 frames a second however little it draws, which read as a slow
machine and left the room at half its sharpness in every tower.
With it, sounds at 4x play at most once in 80 ms each and eight at a time
(`sound.ts`), `keepTime` asks the document for its animations only when
something could have started one (`beat.ts`), and `textWidth` builds no
string per call. `scripts/bench.cjs --size 1366x768`, 4x CPU throttle, 4x
game speed, room view, software path, before / after:

| Scene | fps | p95 ms | script ms a frame | canvas kpx a frame |
| --- | --- | --- | --- | --- |
| New Knight, Spire (default) | 54.4 / 56.0 | 33.3 / 33.3 | 5.25 / 5.17 | 27 / 17 |
| Spellwright, Beacon (`spellwright-beacon`) | 33.3 / 46.0 | 50 / 33.4 | 11.17 / 9.40 | 185 / 57 |
| Spellwright, Needle door (`spellwright-s7919-door5-needle`) | 27.2 / 38.2 | 66.6 / 49.9 | 13.68 / 11.16 | 273 / 93 |

`scripts/frame-steps.cjs` (2 runs): one-tick gaps 1.3% and 1.3%, against
1.5% and 2.0% before. On a machine with a GPU the canvas costs less and the
step down should rarely come.

### 8. Draw only the art (done, 2026-12-11)

On the software path the room's canvas costs what it covers. Every figure
part was painted as an image of the whole figure grid plus a margin, though
a part's art fills about a third of it, so a six-part boss drew its 240px
box six times a frame, and an outlined figure (elite, tainted, frozen, Iron
Will) five times more. Now a part's image is only its art's box
(`trimmed`, `artBox` in `render/bitmaps.ts`) and an outline is baked into
one image a part (`edgeBitmap`, `drawEdge` in `render/figure.ts`). Frames
are the same pixel for pixel apart from the outlines, whose offsets are now
whole image pixels.

Measured with the round-2 QA scripts (cloud, no GPU, one browser; device
pixels the room's canvas draws a frame, `bench.cjs --pixels`), two to four
runs each:

| Scene | before | after |
| --- | --- | --- |
| Unsealed, phase 3, 1920x1080, 1x (`--boss`) | 38-42 fps, main thread 995-1002 ms/s, 2.7 M px | 50-59 fps, 802 ms/s, 1.09 M px |
| Beacon, Spellwright, 1920x1080, 4x | 48-55 fps, 700-711 ms/s, 0.98 M px | 44-55 fps, 446-455 ms/s, 0.28 M px |
| Fangs, Knight, 1366x768, 4x, 4x throttle | 30-39 fps, 175 k px | 45-50 fps, 61 k px |
| Spire, same | 42-46 fps, 92 k px | 50-54 fps, 31 k px |
| `?crowd=40`, Spire, 1420x800, 4x throttle | 10-14 fps, 1.0-1.2 M px | 18-25 fps, 0.25-0.29 M px |

In the Beacon the main thread's work fell by a third but the frame rate
stayed where it was: there the ceiling is elsewhere (the compositor's
thread, which these figures do not count). `scripts/frame-steps.cjs` is
unchanged (30.1 a second, 2-3% one-tick gaps before and after). Watch the
canvas's pixels a frame beside the frame rate when changing what the room
draws: it is the steadier figure. Under throttle what is left a frame in
the Fangs is script (about 8 ms: Preact's renders and
`document.getAnimations()` in `keepTime`, `src/beat.ts`, the largest single
cost at 2.5% of self time; cache its list between redraws if it grows),
`Layerize` (about 2.4 ms) and `Commit` (about 6 ms).

### 9. What the audits of 22 December 2026 took off

Not one big thing but many small ones: the page is drawn again only when the
climb changes it, countdowns draw on the page's beat, icons, stones and wide
glows are painted into images once, the canvas loop asks the canvas for less,
a potion's clock no longer starts the forecast over, and a fight's step reads
the climber's stats once. The build before and the build after, both as really
built, one after the other on the same machine (no GPU):

| `scripts/bench.cjs`, 4x speed, 4x CPU throttle | Before | After |
| --- | --- | --- |
| Room, Spellwright in the Blood Needle, 1920x1080 | 43.8 fps, script 8.9 ms a frame | 53.1 fps, 5.9 ms |
| Tower map, the same save | 55.1 fps, script 205 ms/s | 55.6 fps, 119 |
| Upgrades window, the same save | 60 fps, script 149 ms/s | 60 fps, 88 |
| Room, new Knight, 1420x800 | 57.7 fps, script 220 ms/s | 58.0 fps, 205 |
| Tower map, new Knight | script 130 ms/s, main thread 414 | 89 and 292 |
| Upgrades window, new Knight | script 95 ms/s, main thread 156 | 47 and 94 |
| The Unsealed, Knight, 1920x1080 (`--boss`) | 58.3 fps, script 219 ms/s | 58.5 fps, 189 |

| `scripts/neighbours.cjs`, GPU path in software | Gate | Room, 1x | Room, 4x | Map, 4x | Window |
| --- | --- | --- | --- | --- | --- |
| Compositor ms/s, before and after | 33, 23 | 87, 75 | 79, 68 | 39, 30 | 21, 18 |
| Game main thread ms/s | 33, 25 | 138, 108 | 146, 131 | 92, 55 | 49, 32 |
| Neighbour stutters in 10 s | 0, 0 | 5, 3 | 13, 10 | 3, 5 | 0, 0 |

`scripts/frame-steps.cjs` finds the frames as well in step as before (1 to 4%
of gaps are one tick, in four runs of each). Since then the climb also goes on
behind the Towers tab, where it used to stand still: that screen's script went
from 19 to 129 ms/s for it (late game, 4x speed, 4x throttle).

### 5. Smaller things

- **Meditation** plays its climbs on up to six workers (`poolSize` in
  `src/meditating.ts`: every core but one). For its 10 to 40 seconds that
  starves everything else on the machine. Half the cores, at most four,
  would leave room. (Left for later, at the owner's word: the meditation
  screen is left as it is for now.)
- **`saveShown`** (`store/redraw.ts`) wrote the whole save as JSON on every
  drawn frame, because the climb's shape (`climbShape`) held it. It is asked
  only by the parts drawn with the page now: with that and the log's last line
  out of the shape, script on the tower map late in the game at 4x fell from
  306 to 159 ms a second and behind the Upgrades window from 269 to 139 (4x
  throttle; 2026-12-22).
- **Per-frame lookups**: every `useFrame` part asks `el.closest(OUT_OF_SIGHT)`
  every frame (about 2% of the room's script time under throttle).
- **Sound at 4x** creates oscillators, gains and filters for every hit on the
  main thread (about 10 ms a second under throttle). Capping sounds a second
  at high speed would trim it.
- On a 120 or 144 Hz screen both loops still wake every refresh and skip the
  frames they do not draw. While resting, a timer would wake them only when
  they draw.

## Checking a change

Build, serve `dist/`, and run before and after:

    node scripts/neighbours.cjs --video clip.webm --size 1920x1080 --dpr 2

(any WebM works; without `--video` the neighbour is a canvas animation).
`scripts/bench.cjs` still measures the game's own frame rate under the 4x
throttle; also run it where the room is heaviest, which the default (a new
Knight in Tower I at 1420x800) is not: `--save` a climber in a later tower
at `--size 1920x1080`, and `--boss --save` a climber at the summit, with
`--pixels` for the canvas's pixels a frame. Run both again on the GPU path (`xvfb-run -a` and the `--chrome`
flags under "How it was measured") for what a machine with a GPU is asked to
do. Then check the change on a machine with a GPU, with a video playing
in another window: the cloud cannot say how a real GPU shares out.

Whether the frames keep in step (7): `xvfb-run -a node
scripts/frame-steps.cjs`, against the build before and `--query
"?hide=still"`. A one-tick gap is a frame the gate did not mean to draw, or one
drawn late.

What a frame repaints: Chrome's DevTools protocol lists the layers
(`LayerTree.enable`, `layerTreeDidChange`) with a `paintCount` each; two
readings a few seconds apart show which layers are painted again and how
often. A large layer painted in every frame is the thing to fix.

Stand-ins used above (`--css` / `--init` values):

- loops stepped: `*,*::before,*::after{animation-timing-function:steps(4)!important}`
- per-frame transitions off: `.cd,.bar-ghost{transition:none!important}`
- resting stillness: `*,*::before,*::after{animation-play-state:paused!important;transition:none!important}`
- canvas at one pixel per CSS pixel: `Object.defineProperty(window,'devicePixelRatio',{get:()=>1})`
- 30 or 10 fps: wrap `requestAnimationFrame` so its callbacks run every second
  (or sixth) frame.
