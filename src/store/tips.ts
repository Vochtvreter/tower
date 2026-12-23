/**
 * Tips and toasts: the hint next to whatever the pointer is over (opened by
 * hover, focus or a tap: `tipProps`, `tipHandlers`), and the short message
 * that comes and goes (`toast`). On a touch screen a tip opens as the finger
 * lifts from a tap, never under a finger that drags to scroll.
 */

import { play } from '../sound';
import { tipClosed, tipOpened } from '../usage';
import { notify } from './redraw';
import { retiredAtLoad, riftArrivedAtLoad, ui } from './state';
import type { Tip } from './state';

let toastId = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string, tone: 'good' | 'bad' = 'good', ms = 2600, big = false) {
  play(tone);
  ui.toast = { id: ++toastId, text, tone, ms, big, upg: !!ui.upgrades };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ui.toast = null;
    notify();
  }, ms);
  notify();
}

// Progress from before the rework starts over (its save is backed up): say so once, on the first screen.
if (retiredAtLoad) toast('The game has changed: progress starts over. Your old save is kept as a backup.', 'good', 9000);
// Speed is earned since the rift: the game is back at 1x, with a warp ready to try (docs/specs/time-magic.md, R16).
else if (riftArrivedAtLoad) toast('Speed is earned now: the game runs at 1x, and 2x or 4x while a warp runs. You have a warp ready. Feed the rift in Camp > Timewarp for more.', 'good', 12000);

/** The element the open tip belongs to: the tip goes when it leaves the page or the pointer leaves it (`checkTip`). */
let anchor: Element | null = null;
/**
 * An element the pointer entered, waiting for the pointer to move in it. Browsers send "enter" when the page
 * changes under a pointer that has not moved (a screen opens, a bar turns into another, the page loads): only a
 * pointer that really moves opens a tip (playtest round 1, ux T1). A real move sends its "enter" just before.
 */
let entered: { el: Element; show: (el: Element) => void } | null = null;
/** A tip opened by a touch closes by itself after this long (there is no "mouse leave" on a touch screen), or when there has been time to read it: this much a letter. */
const TOUCH_TIP_MS = 6000;
const TOUCH_READ_MS = 60;
let touchTimer: ReturnType<typeof setTimeout> | undefined;

/** Show a tip anchored to an element (coordinates are converted into stage space). */
export function showTip(el: Element, tip: { kind: 'text'; title: string; body: string }) {
  anchor = el;
  const stage = document.querySelector('.viewport');
  if (!stage) return;
  const r = el.getBoundingClientRect();
  const v = stage.getBoundingClientRect();
  const s = ui.layout.scale || 1;
  tipOpened(tip.title);
  ui.tip = { ...tip, x: (r.left - v.left) / s, y: (r.top - v.top) / s, w: r.width / s, h: r.height / s } as Tip;
  notify();
}

export function hideTip() {
  anchor = null;
  clearTimeout(touchTimer);
  if (!ui.tip) return;
  tipClosed();
  ui.tip = null;
  notify();
}

/** The element whose tip a touch opened. */
let touchedTip: Element | null = null;
/**
 * A finger down on an element with a tip, not yet lifted: its tip opens (or closes, when it was `open` as the
 * finger landed) only if the finger lifts about where it landed. A drag is a scroll, and tips that opened under
 * the finger as it passed got in the way of it (the owner's report, on a phone).
 */
let pressed: { el: Element; show: (el: Element) => void; id: number; x: number; y: number; open: boolean } | null = null;
/** How far, in CSS pixels, a finger may wander and still be a tap. */
const TAP_SLOP = 10;

/** The finger lifted: open the tip of what it pressed, or close it when that tap is the second on it. */
function settleTap() {
  if (!pressed) return;
  const { el, show, open } = pressed;
  pressed = null;
  if (!el.isConnected) return;
  if (open) {
    if (touchedTip === el) {
      touchedTip = null;
      hideTip();
    }
    return;
  }
  touchedTip = el;
  show(el);
  clearTimeout(touchTimer);
  touchTimer = setTimeout(() => {
    if (touchedTip !== el) return;
    touchedTip = null;
    hideTip();
  }, Math.max(TOUCH_TIP_MS, TOUCH_READ_MS * (ui.tip?.body.length ?? 0)));
}
/**
 * True while the player is using a touch screen. Browsers follow every tap
 * with made-up mouse events (enter, leave), which would open and close tips
 * at the wrong moments, so those are ignored until a real mouse moves.
 */
let usingTouch = false;
let lastTouchAt = 0;

/** Whether an element is a button that does something when pressed: not one greyed out, by `disabled` or `aria-disabled`. */
const acts = (el: Element) => el.tagName === 'BUTTON' && !(el as HTMLButtonElement).disabled && el.getAttribute('aria-disabled') !== 'true';

/**
 * Handlers that show a tip for an element: on hover and focus, and on a tap
 * for touch screens, where there is no hover. A second tap, or a tap anywhere
 * else, closes it. A tap on a button is left alone so it just does its job.
 */
export function tipHandlers(show: (el: Element) => void) {
  const open = (e: Event) => {
    const el = e.currentTarget as Element;
    if (e.type === 'mouseenter') {
      if (!usingTouch) entered = { el, show };
      return;
    } else if (!el.matches(':focus-visible')) {
      // Focus opens a tip for the keyboard only; a click's focus would leave it standing after the click.
      return;
    }
    show(el);
  };
  const leave = (e: Event) => {
    if (entered?.el === e.currentTarget) entered = null;
    if (!usingTouch) hideTip();
  };
  const tap = (e: PointerEvent) => {
    const el = e.currentTarget as Element;
    // A button's tap does its job, so it opens no tip; one that cannot act has nothing else to do, so its tip, which says
    // why, is what a tap means (playtest Blood Moon round 2: Graft and Transmute explained nothing on a phone).
    if (e.pointerType !== 'touch' || acts(el)) return;
    // The tip waits for the finger to lift where it landed: a finger that drags is scrolling, not asking (`settleTap`).
    pressed = { el, show, id: e.pointerId, x: e.clientX, y: e.clientY, open: touchedTip === el && !!ui.tip };
  };
  // Only the element whose tip is open closes it on losing focus: a tap moves the focus after it has opened its own tip,
  // and the button it leaves closed that one (playtest Blood Moon round 2: no tip opened on a phone after a tab's tap).
  const blur = (e: Event) => {
    if (anchor === e.currentTarget) hideTip();
  };
  return { onMouseEnter: open, onFocus: open, onMouseLeave: leave, onBlur: blur, onPointerDown: tap };
}

/**
 * Props that make any element show a plain text tip on hover, focus or tap.
 * `data-tip` names it for usage tracking (a click on it is reading, not a dead click).
 */
export function tipProps(title: string, body: string) {
  return { ...tipHandlers((el) => showTip(el, { kind: 'text', title, body })), 'data-tip': title };
}

/** A touch that landed on the open tip itself: it closes the tip and presses nothing of what the tip hid. */
let onTip = false;
const inside = (e: PointerEvent) => {
  const r = document.querySelector('.tip')?.getBoundingClientRect();
  return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
};

/** Follow whether the player is on a touch screen, and close an open tip when a touch lands outside it. */
export function watchTouches() {
  // A touch anywhere outside an open tip closes it (there is no "mouse leave" on a touch screen).
  document.addEventListener(
    'pointerdown',
    (e) => {
      usingTouch = e.pointerType === 'touch';
      if (usingTouch) lastTouchAt = performance.now();
      pressed = null;
      onTip = usingTouch && !!ui.tip && inside(e);
      if (onTip) e.stopPropagation();
      else if (!usingTouch || !touchedTip || touchedTip.contains(e.target as Node)) return;
      touchedTip = null;
      hideTip();
    },
    true,
  );
  // A tap's tip opens as the finger lifts where it landed; a drag, a scroll or a touch the browser took over opens none.
  document.addEventListener('pointerup', (e) => {
    if (pressed && e.pointerId === pressed.id) settleTap();
  });
  document.addEventListener('pointercancel', () => {
    pressed = null;
    onTip = false;
  });
  document.addEventListener(
    'scroll',
    () => {
      pressed = null;
      // What a touch's tip pointed at has moved from under it.
      if (touchedTip) {
        touchedTip = null;
        hideTip();
      }
    },
    true,
  );
  // A click on a button with a tip does its job: the tip goes (its words may be stale now: ux T1).
  document.addEventListener(
    'click',
    (e) => {
      if (onTip) {
        onTip = false;
        e.preventDefault();
        // Nor is it a click on the button under it for the usage record, which listens here too, after this.
        e.stopImmediatePropagation();
        return;
      }
      // A button that cannot act keeps the tip its tap opened.
      const button = ui.tip && (e.target as Element | null)?.closest?.('button[data-tip]');
      if (button && acts(button)) hideTip();
    },
    true,
  );
  document.addEventListener('pointermove', (e) => {
    if (pressed && e.pointerId === pressed.id && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > TAP_SLOP) pressed = null;
    // The pointer moved in the element it entered: now its tip opens.
    if (entered && e.pointerType === 'mouse' && entered.el.isConnected && entered.el.contains(e.target as Node)) {
      const { el, show } = entered;
      entered = null;
      show(el);
    }
    // A mouse that moves well after the last touch is a real one; right after a tap it is the browser tidying up.
    if (e.pointerType === 'mouse' && performance.now() - lastTouchAt > 1000) usingTouch = false;
  });
}

/**
 * Once a drawn frame (store/loop.ts): close a tip whose element is gone from the page (the action bar
 * became the gate's, a screen changed) or that the pointer and focus have left without a "leave" (ux T1).
 * A tip a touch opened stays until the next tap or its time is up.
 */
export function checkTip() {
  if (!ui.tip || !anchor) return;
  if (!anchor.isConnected || (touchedTip !== anchor && !anchor.matches(':hover') && !anchor.matches(':focus-visible'))) hideTip();
}
