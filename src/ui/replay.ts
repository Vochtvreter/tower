/**
 * Restarting CSS animations by taking an attribute off and putting it back a frame
 * later.
 */

import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';

/**
 * Replays waiting to be put back: for each element and attribute, the value
 * and when it was taken off. Only the latest replay of each counts.
 */
const replays = new Map<HTMLElement, Map<string, { value: string; at: number }>>();
let putBackQueued = false;

/**
 * Put back the attributes taken off in an earlier frame. The browser has to
 * draw a frame without the attribute or the animation does not start over.
 * The usual trick is to force a restyle in between, but in a busy fight the
 * climber, the enemy, their flinches and the room's shake replay all the
 * time and each forced restyle costs a full pass over the page; waiting for
 * the frame the browser draws anyway costs nothing and delays a move by one
 * frame. Anything taken off during this frame (its time is after the frame
 * began) waits for the next one.
 */
function putBack(frameStart: number) {
  putBackQueued = false;
  for (const [el, attrs] of replays) {
    for (const [attr, r] of attrs) {
      if (r.at >= frameStart) continue;
      el.setAttribute(attr, r.value);
      attrs.delete(attr);
    }
    if (attrs.size === 0) replays.delete(el);
  }
  if (replays.size > 0) queuePutBack();
}

function queuePutBack() {
  if (putBackQueued) return;
  putBackQueued = true;
  requestAnimationFrame(putBack);
}

/**
 * Set `attr` to `value` on an element, restarting whatever CSS animations
 * hang off it every time `id` changes. Lets the same move play twice in a row.
 */
export function useReplay(ref: RefObject<HTMLElement | null>, attr: string, value: string | null, id: number) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.removeAttribute(attr);
    const attrs = replays.get(el);
    if (!value) {
      attrs?.delete(attr);
      return;
    }
    if (attrs) attrs.set(attr, { value, at: performance.now() });
    else replays.set(el, new Map([[attr, { value, at: performance.now() }]]));
    queuePutBack();
  }, [value, id]);
}
