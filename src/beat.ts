/**
 * Keeps the page's CSS animations and transitions in the frames the game
 * draws: each is paused and set to its time by the game loop, the loops on a
 * beat of `BEAT_HZ` a second and the rest in every frame drawn, so nothing in
 * the page makes the browser draw a frame of its own
 * (docs/graphics-performance.md).
 */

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
  const beat = (Math.floor((now * BEAT_HZ) / 1000) * 1000) / BEAT_HZ;
  for (const a of document.getAnimations()) {
    if (free.has(a)) continue;
    let k = kept.get(a);
    if (!k) {
      const effect = a.effect;
      const target = effect instanceof KeyframeEffect ? effect.target : null;
      if (!effect || !fromCss(a) || !target || runsFree(target)) {
        free.add(a);
        continue;
      }
      // First seen: it keeps the place it started from, and any delay it has. Asking an animation
      // for its timing is slow, so it is asked once (a change of game speed mid-way is not followed).
      const end = Number(effect.getComputedTiming().endTime);
      k = { origin: a.startTime !== null ? Number(a.startTime) : now - Number(a.currentTime ?? 0), loop: end === Infinity, end, set: NaN };
      kept.set(a, k);
      a.pause();
    }
    const time = Math.max(0, (k.loop ? beat : now) - k.origin);
    // Done: it finishes as it would have on its own, and leaves the page's list.
    if (time >= k.end) a.finish();
    else if (time !== k.set) a.currentTime = k.set = time;
  }
}
