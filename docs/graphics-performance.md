# Graphics performance: what the game costs the tabs next to it

Investigated 2026-12-07, after the owner saw YouTube stutter with the game
open. An idle game has to be cheap to leave running beside other things; this
is what it costs now, why, and what to change, in order of what it buys.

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

## What it costs now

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

### 1. Rest when the player is looking elsewhere

When the game's window does not have focus (`blur`, `document.hasFocus()`),
the player is watching or doing something else. Then:

- put a class on the root that pauses every CSS animation and turns off
  transitions (`animation-play-state: paused; transition: none`), so the DOM
  sends no frames of its own;
- draw at about 10 fps: `drawGate` (`src/frameRate.ts`) takes a rate instead
  of the fixed `MAX_FPS`, and both loops already ask it. The climb keeps its
  own time, so nothing is lost; sounds still play.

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

### 2. Put every movement on the game's frames

While the game has focus, nothing should change the window in a frame the
game does not draw:

- **Drop the transitions on values that follow the climb** (`.cd`,
  `.climb-fill`, `.bar-fill`), and draw `.bar-ghost`'s slow drain from the
  time since the hit, in `useFrame`, so it moves in drawn frames.
- **Step the tower map's loops** (`twinkle`, `blink`, `herePulse`, `flick`,
  `bob`, `drift`) instead of easing them, on one shared beat: every step a
  whole multiple of, say, 125 ms, and all started together (a small helper
  can set `startTime` on `document.getAnimations()` once the map is drawn).
  Then they change in the same eight frames a second instead of in up to 60.
  Pixel art reads better stepped anyway; the climbers' sprites already are.
  Move the drifting clouds in whole art pixels, or leave them out.
- **Paint the room's torch flame and glow on the canvas** (they are DOM loops
  now, `.flick` and `.glow`): the canvas is redrawn every frame anyway, so
  there they cost no frames of their own.

Stand-in (loops `steps(4)`, not yet on a shared beat; `.cd` and `.bar-ghost`
transitions off): compositor 76 / 639 / 331, from 612 / 788 / 794. The tower
map's 331 is what unaligned steps and the remaining health-bar transition
still cost; on one beat it should come close to the gate's figure.

### 3. Draw the room at 30 fps by default

With (2) in place, the frame rate sets the compositor's load directly. At
1920x1080 at 2x with every CSS loop and transition still, the room costs
595 ms/s of compositor at 60 fps, 320 at 30 and 180 at 10; the game's main
thread 748, 450 and 290. 30 fps halves both and pixel-art motion stands it
well; offer "Smooth (60)" in Settings for those who want it. `MAX_FPS` in
`frameRate.ts` is the one place.

### 4. Draw the canvas smaller

`PIXEL_BUDGET` lets the room's canvas reach 2.5 megapixels; at one canvas
pixel per CSS pixel it is 0.76 MP on a 1920x1080 screen at 2x (1208x633
instead of 2185x1144), scaled up pixelated by the browser. With (2) and (3), that took the game's main
thread from 389 to 239 ms/s (here the canvas is drawn in software; on a GPU
it is 3.3 times less to fill each frame, on the processor YouTube is
also using). The art survives it (an art pixel is still two or more screen
pixels); gradients, rings and the floating numbers get coarser, so it wants a
look by eye before it is the default, or a quality setting.

### 5. Smaller things

- **Meditation** plays its climbs on up to six workers (`poolSize` in
  `src/meditating.ts`: every core but one). For its 10 to 40 seconds that
  starves everything else on the machine. Half the cores, at most four,
  would leave room.
- **`saveShown`** (`store/redraw.ts`) writes the whole save as JSON on every
  drawn frame, as its cache is keyed on the redraw count. Keying it on the
  save's identity and a counter bumped when the save changes would save that.
- **Per-frame lookups**: `textWidth` in `render/fx.ts` builds a cache key
  string for every text on every frame (about 7% of the room's script time
  under throttle), and every `useFrame` part asks `el.closest(OUT_OF_SIGHT)`
  every frame (about 2%).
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
throttle. Then check the change on a machine with a GPU, with a video playing
in another window: the cloud's software compositor cannot say how a real
GPU shares out.

Stand-ins used above (`--css` / `--init` values):

- loops stepped: `*,*::before,*::after{animation-timing-function:steps(4)!important}`
- per-frame transitions off: `.cd,.bar-ghost{transition:none!important}`
- resting stillness: `*,*::before,*::after{animation-play-state:paused!important;transition:none!important}`
- canvas at one pixel per CSS pixel: `Object.defineProperty(window,'devicePixelRatio',{get:()=>1})`
- 30 or 10 fps: wrap `requestAnimationFrame` so its callbacks run every second
  (or sixth) frame.
