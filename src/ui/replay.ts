/**
 * Restarting CSS animations by taking an attribute off and putting it back
 * at the end of the same frame.
 */

import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { atFrameEnd } from '../drawnFrame';

/** Replays waiting to be put back: for each element, the attributes and their values. Only the latest replay of each counts. */
const replays = new Map<HTMLElement, Map<string, string>>();

/**
 * Put back the attributes taken off in this frame. The browser has to see
 * the element without the attribute or the animation does not start over,
 * so its style is worked out first: at the end of the frame (`atFrameEnd`)
 * the redraw's other changes are made and that costs no more than the
 * restyle the frame makes anyway. Putting them back in the next frame
 * instead had the browser draw a frame the game skips (drawnFrame.ts), and
 * the move started a frame after the canvas's.
 */
function putBack() {
  for (const el of replays.keys()) void getComputedStyle(el).animationName;
  for (const [el, attrs] of replays) for (const [attr, value] of attrs) el.setAttribute(attr, value);
  replays.clear();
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
    if (attrs) attrs.set(attr, value);
    else replays.set(el, new Map([[attr, value]]));
    atFrameEnd(putBack);
  }, [value, id]);
}
