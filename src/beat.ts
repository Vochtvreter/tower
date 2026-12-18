/**
 * Keeps the page's CSS animations and transitions in the frames the game
 * draws: each is paused and set to its time by the game loop, the loops on a
 * beat of `BEAT_HZ` a second and the rest in every frame drawn, so nothing in
 * the page makes the browser draw a frame of its own
 * (docs/graphics-performance.md). What one moves by transform or opacity has
 * a compositor layer of its own from its first step, so no step is painted.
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
}

const kept = new WeakMap<Animation, Kept>();
/** Animations left to run on their own (see `runsFree`), or not from the stylesheet. */
const free = new WeakSet<Animation>();

/**
 * The layers given to the elements whose animations the game moves: what
 * each element's `will-change` has been given. The browser gives an
 * animation it runs itself a layer of its own; one moved from script has
 * none, so every step of it made the browser paint the layer it sits on
 * again (the whole window's, for some), and a step in scale had it rasterise
 * the animated element again at the new size, 10 times a second for every
 * torch. A layer, once given, stays as long as its element: taking it away
 * at the animation's end and giving it again at the next had the browser
 * rasterise the element twice each time (the whole room, for every heavy
 * blow's shake), which could make a frame late.
 */
const layered = new WeakMap<Element, Set<string>>();

/** What an animation's keyframes change that a layer moves without painting, or none. */
function layerFor(effect: KeyframeEffect): string[] {
  const props = new Set<string>();
  for (const key of effect.getKeyframes()) {
    for (const p of Object.keys(key)) {
      if (p === 'transform' || p === 'translate' || p === 'rotate' || p === 'scale' || p === 'opacity') props.add(p);
    }
  }
  return [...props];
}

/** Give an element a layer for what its animation changes, unless it has one for it already. */
function hold(el: HTMLElement | SVGElement, change: string[]) {
  let given = layered.get(el);
  if (!given) layered.set(el, (given = new Set()));
  const add = change.filter((p) => !given.has(p));
  if (add.length === 0) return;
  for (const p of add) given.add(p);
  el.style.willChange = el.style.willChange ? `${el.style.willChange}, ${add.join(', ')}` : add.join(', ');
}

/**
 * The page's animations. Asking the document for them every frame cost about 20 ms of every second on a throttled
 * laptop (playtest round 3's profile), so they are asked for again only when something could have started one: an
 * element added or removed, a class or state attribute changed, or the pointer or focus moved (a `:hover` or `:focus`
 * transition). Otherwise the list from the last time is used; an animation in it that has gone is cancelled, and
 * moving it is harmless. Without a MutationObserver (tests), every frame asks.
 */
let known: Animation[] = [];
let watcher: MutationObserver | null = null;
let stirred = true;
function animations(): Animation[] {
  if (typeof MutationObserver === 'undefined' || typeof document.addEventListener !== 'function') return document.getAnimations();
  if (!watcher) {
    watcher = new MutationObserver(() => (stirred = true));
    watcher.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: STATE_ATTRIBUTES });
    for (const type of STIRS) document.addEventListener(type, () => (stirred = true), { capture: true, passive: true });
    window.addEventListener('resize', () => (stirred = true));
  }
  // Records not yet delivered count too: a render in this frame changed the page.
  if (watcher.takeRecords().length) stirred = true;
  if (stirred) {
    stirred = false;
    known = document.getAnimations();
  }
  return known;
}
/** Attributes a style can start an animation on. */
const STATE_ATTRIBUTES = ['class', 'data-graphics', 'aria-pressed', 'aria-current', 'aria-expanded', 'aria-selected', 'disabled', 'open', 'hidden'];
/** Events after which `:hover`, `:active` or `:focus` may start a transition, and a resize a media query's. */
const STIRS = ['pointerover', 'pointerout', 'pointerdown', 'pointerup', 'focusin', 'focusout', 'animationstart', 'transitionrun'];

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
  for (const a of animations()) {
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
      const change = effect.pseudoElement || HIDDEN.has('layers') ? [] : layerFor(effect);
      k = { origin: a.startTime !== null ? Number(a.startTime) : now - Number(a.currentTime ?? 0), loop: end === Infinity, end, set: NaN };
      kept.set(a, k);
      a.pause();
      if (change.length && 'style' in target) hold(target as HTMLElement, change);
    } else if (k.set === k.end) continue;
    // (?hide=loops and ?hide=moves are for measuring: render/flags.ts.)
    const time = k.loop && HIDDEN.has('loops') ? 0 : !k.loop && HIDDEN.has('moves') ? k.end : Math.max(0, (k.loop ? beat : now) - k.origin);
    if (time >= k.end) {
      // Done: it finishes as it would have on its own (one that holds its last frame stays in the
      // page's list, and is not finished again).
      a.finish();
      k.set = k.end;
    } else if (time !== k.set) a.currentTime = k.set = time;
  }
}
