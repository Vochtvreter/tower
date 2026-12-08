/**
 * Tips and toasts: the hint next to whatever the pointer is over (opened by
 * hover, focus or a tap: `tipProps`, `tipHandlers`), and the short message
 * that comes and goes (`toast`).
 */

import { touchGate } from '../game/sim';
import { play } from '../sound';
import { tipClosed, tipOpened } from '../usage';
import { notify } from './redraw';
import { game, retiredAtLoad, riftArrivedAtLoad, ui } from './state';
import type { Tip } from './state';

let toastId = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string, tone: 'good' | 'bad' = 'good', ms = 2600) {
  play(tone);
  ui.toast = { id: ++toastId, text, tone };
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
else if (riftArrivedAtLoad) toast('Speed is earned now: the game runs at 1x, and 2x or 4x while a warp runs. You have a warp ready. Feed the rift in Upgrades > Timewarp for more.', 'good', 12000);

/** Show a tip anchored to an element (coordinates are converted into stage space). */
export function showTip(el: Element, tip: { kind: 'text'; title: string; body: string }) {
  const stage = document.querySelector('.viewport');
  if (!stage) return;
  const r = el.getBoundingClientRect();
  const v = stage.getBoundingClientRect();
  const s = ui.layout.scale || 1;
  tipOpened(tip.title);
  ui.tip = { ...tip, x: (r.left - v.left) / s, y: (r.top - v.top) / s, w: r.width / s, h: r.height / s } as Tip;
  // Reading a tip counts as being busy, so the gate countdown waits.
  touchGate(game);
  notify();
}

export function hideTip() {
  if (!ui.tip) return;
  tipClosed();
  ui.tip = null;
  notify();
}

/** The element whose tip a touch opened. */
let touchedTip: Element | null = null;
/**
 * True while the player is using a touch screen. Browsers follow every tap
 * with made-up mouse events (enter, leave), which would open and close tips
 * at the wrong moments, so those are ignored until a real mouse moves.
 */
let usingTouch = false;
let lastTouchAt = 0;

/**
 * Handlers that show a tip for an element: on hover and focus, and on a tap
 * for touch screens, where there is no hover. A second tap, or a tap anywhere
 * else, closes it. A tap on a button is left alone so it just does its job.
 */
export function tipHandlers(show: (el: Element) => void) {
  const open = (e: Event) => {
    if (usingTouch && e.type === 'mouseenter') return;
    show(e.currentTarget as Element);
  };
  const leave = () => {
    if (!usingTouch) hideTip();
  };
  const tap = (e: PointerEvent) => {
    const el = e.currentTarget as Element;
    if (e.pointerType !== 'touch' || el.tagName === 'BUTTON') return;
    if (touchedTip === el && ui.tip) {
      touchedTip = null;
      hideTip();
    } else {
      touchedTip = el;
      show(el);
    }
  };
  return { onMouseEnter: open, onFocus: open, onMouseLeave: leave, onBlur: hideTip, onPointerDown: tap };
}

/**
 * Props that make any element show a plain text tip on hover, focus or tap.
 * `data-tip` names it for usage tracking (a click on it is reading, not a dead click).
 */
export function tipProps(title: string, body: string) {
  return { ...tipHandlers((el) => showTip(el, { kind: 'text', title, body })), 'data-tip': title };
}

/** Follow whether the player is on a touch screen, and close an open tip when a touch lands outside it. */
export function watchTouches() {
  // A touch anywhere outside an open tip closes it (there is no "mouse leave" on a touch screen).
  document.addEventListener(
    'pointerdown',
    (e) => {
      usingTouch = e.pointerType === 'touch';
      if (usingTouch) lastTouchAt = performance.now();
      if (!usingTouch || !touchedTip || touchedTip.contains(e.target as Node)) return;
      touchedTip = null;
      hideTip();
    },
    true,
  );
  document.addEventListener('pointermove', (e) => {
    // A mouse that moves well after the last touch is a real one; right after a tap it is the browser tidying up.
    if (e.pointerType === 'mouse' && performance.now() - lastTouchAt > 1000) usingTouch = false;
  });
}
