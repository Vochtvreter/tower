/**
 * Keeps the page's CSS animations and transitions in the frames the game
 * draws: each is paused and set to its time by the game loop, the loops on a
 * beat of `BEAT_HZ` a second and the rest in every frame drawn, so nothing in
 * the page makes the browser draw a frame of its own
 * (docs/graphics-performance.md). What one moves by transform or opacity has
 * a compositor layer of its own while it plays, so each step is not painted.
 */

import { HIDDEN } from './render/flags';

/**
 * How often the loops move. A loop that ran on its own made the browser draw
 * the whole window up to 60 times a second for one flickering torch; on the
 * beat they all move together, a few times a second, which suits pixel art.
 */
export const BEAT_HZ = 10;

/**
 * Left to run on their own: the camera's zoom on its layers (stepping a zoomed
 * layer from the page could make the browser paint it again each step, and a
 * zoom is brief and watched) and anything on the meditation screen, which is
 * left as it is for now.
 */
function runsFree(target: Element): boolean {
  return target.matches('.layer') || !!target.closest('.meditation');
}

/** What is kept of each animation the game moves, worked out the first time it is seen. */
interface Kept {
  /** When it would have started, had it run on its own: its time is the frame's less this. */
  origin: number;
  /** One of the page's loops (`infinite`), moved on the beat. */
  loop: boolean;
  /** When it ends, from its start (delay included); infinite for a loop. */
  end: number;
  /** The time it was last set to: setting the same again would only make the browser restyle it. */
  set: number;
  /** The element it was given a layer on (see `layerFor`), if any. */
  layered: HTMLElement | SVGElement | null;
}

const kept = new WeakMap<Animation, Kept>();
/** Animations left to run on their own (see `runsFree`), or not from the stylesheet. */
const free = new WeakSet<Animation>();

/**
 * Layers given to the elements whose animations the game moves: how many of
 * them each element has, and its own `will-change` before (put back when the
 * last ends). The browser gives an animation it runs itself a layer of its own;
 * one moved from script has none, so every step of it made the browser paint
 * the layer it sits on again (the whole window's, for some), and a step in
 * scale had it rasterise the animated element again at the new size, 10 times
 * a second for every torch.
 */
const layers = new Map<Element, { count: number; before: string }>();
/** The animations holding one of those layers, and the frame they were last seen in. */
const holding = new Map<Animation, number>();
let frame = 0;

/** What an animation's keyframes change that a layer moves without painting: `will-change` for it, or ''. */
function layerFor(effect: KeyframeEffect): string {
  const props = new Set<string>();
  for (const key of effect.getKeyframes()) {
    for (const p of Object.keys(key)) {
      if (p === 'transform' || p === 'translate' || p === 'rotate' || p === 'scale' || p === 'opacity') props.add(p);
    }
  }
  return [...props].join(', ');
}

function hold(a: Animation, el: HTMLElement | SVGElement, change: string) {
  const had = layers.get(el);
  if (had) had.count++;
  else {
    layers.set(el, { count: 1, before: el.style.willChange });
    el.style.willChange = el.style.willChange ? `${el.style.willChange}, ${change}` : change;
  }
  holding.set(a, frame);
}

function release(el: Element) {
  const had = layers.get(el);
  if (!had) return;
  if (--had.count > 0) return;
  layers.delete(el);
  (el as HTMLElement).style.willChange = had.before;
}

/** Whether an animation comes from the stylesheet (a CSS animation or transition), not from script. */
function fromCss(a: Animation): boolean {
  return (typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation) || (typeof CSSTransition !== 'undefined' && a instanceof CSSTransition);
}

/**
 * Set every animation to where it is at `now`, the loops only on a beat.
 * Call it once in each frame the page draws (`drawGate`), with the frame's
 * timestamp.
 */
export function keepTime(now: number) {
  if (HIDDEN.has('beat')) return;
  const beat = (Math.floor((now * BEAT_HZ) / 1000) * 1000) / BEAT_HZ;
  frame++;
  for (const a of document.getAnimations()) {
    if (free.has(a)) continue;
    let k = kept.get(a);
    if (!k) {
      const effect = a.effect instanceof KeyframeEffect ? a.effect : null;
      const target = effect?.target;
      if (!effect || !fromCss(a) || !target || runsFree(target)) {
        free.add(a);
        continue;
      }
      // First seen: it keeps the place it started from, and any delay it has. Asking an animation
      // for its timing is slow, so it is asked once (a change of game speed mid-way is not followed).
      const end = Number(effect.getComputedTiming().endTime);
      // (A pseudo-element's animation is left without one: the layer would go on its element.)
      const change = effect.pseudoElement || HIDDEN.has('layers') ? '' : layerFor(effect);
      const el = change && 'style' in target ? (target as HTMLElement) : null;
      k = { origin: a.startTime !== null ? Number(a.startTime) : now - Number(a.currentTime ?? 0), loop: end === Infinity, end, set: NaN, layered: el };
      kept.set(a, k);
      a.pause();
      if (el) hold(a, el, change);
    } else if (k.set === k.end) continue;
    else if (k.layered) holding.set(a, frame);
    // (?hide=loops and ?hide=moves are for measuring: render/flags.ts.)
    const time = k.loop && HIDDEN.has('loops') ? 0 : !k.loop && HIDDEN.has('moves') ? k.end : Math.max(0, (k.loop ? beat : now) - k.origin);
    if (time >= k.end) {
      // Done: it finishes as it would have on its own (one that holds its last frame stays in the
      // page's list, and is not finished again) and gives its layer back.
      a.finish();
      k.set = k.end;
      if (k.layered) {
        holding.delete(a);
        release(k.layered);
      }
    } else if (time !== k.set) a.currentTime = k.set = time;
  }
  // An animation that finished or was taken away (its class or element gone) gives its layer back.
  for (const [a, seen] of holding) {
    if (seen === frame) continue;
    holding.delete(a);
    release(kept.get(a)!.layered!);
  }
}
