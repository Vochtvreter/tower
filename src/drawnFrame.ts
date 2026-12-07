/**
 * Keeps every change the game makes to the page inside the frames it draws
 * (`drawGate`): Preact's renders and effects, restarted animations
 * (`atFrameEnd`) and the CSS animations' times (`keepTime`). A change in a
 * frame the gate skips makes the browser draw that frame too, and on a
 * computer with two screens at different rates one frame too many a second
 * is enough to have every window on the slower screen wait for it
 * (docs/graphics-performance.md, "Frames out of step").
 */

import { options } from 'preact';
import { keepTime } from './beat';

/** Preact's render pass, waiting to run (`options.debounceRendering`). */
let renders: (() => void) | null = null;
/** Preact's `useEffect` callbacks, waiting for the next frame drawn (`options.requestAnimationFrame`). */
let effects: (() => void) | null = null;
/** Work for the end of the frame being drawn (`atFrameEnd`). */
const ending = new Set<() => void>();
let beatFailed = false;

/**
 * Hold Preact's work for the frames the page draws. Preact renders a
 * component in a microtask after its state changes, which in a frame drawn
 * is still in that frame, and anywhere else (a click) is where the page
 * changes anyway; this only lets `drawnFrame` run that pass before the
 * frame's animations are set. Its `useEffect` callbacks, which Preact runs
 * after the next frame the screen shows, wait for the next frame drawn.
 */
export function holdPreactWork() {
  options.debounceRendering = (pass) => {
    renders = pass;
    queueMicrotask(flushRenders);
  };
  options.requestAnimationFrame = (run) => {
    effects = run;
  };
}

function flushRenders() {
  // A pass that changes state again (a layout effect) asks for another; a few rounds at most.
  for (let i = 0; renders && i < 10; i++) {
    const pass = renders;
    renders = null;
    pass();
  }
}

/** Run the `useEffect` callbacks waiting: in each frame drawn, and twice a second while the tab is hidden and draws none. */
export function runEffects() {
  const run = effects;
  effects = null;
  run?.();
}

/**
 * Do `fn` at the end of the frame being drawn, after its redraw and before
 * its animations are set, so an animation it starts starts in this frame
 * (`useReplay`). The same function asked for twice runs once.
 */
export function atFrameEnd(fn: () => void) {
  ending.add(fn);
}

/**
 * One frame drawn, in order: the effects left by the last one, the frame's
 * own work (`draw`: the climb's step and the redraw), Preact's render of it,
 * what waits for the frame's end, and the time of every CSS animation, which
 * also pauses the ones the frame started before the browser can run them.
 */
export function drawnFrame(now: number, draw: () => void) {
  runEffects();
  draw();
  flushRenders();
  for (const fn of ending) {
    ending.delete(fn);
    fn();
  }
  flushRenders();
  // The animations are only decoration: if this fails, the climb goes on and they stand where they are.
  if (beatFailed) return;
  try {
    keepTime(now);
  } catch (e) {
    beatFailed = true;
    console.error(e);
  }
}
