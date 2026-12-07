/**
 * Redrawing: the listeners every component registers (`useGame`), `notify`
 * for a change the player or the UI made, `notifySoon` for news that can
 * come many times a frame, the frame's own redraw while the climb moves, and
 * what held parts of the page key on (`changeCount`, `saveShown`).
 */

import { useEffect, useState } from 'preact/hooks';
import type { Save } from '../game/types';
import { game } from './state';

const listeners = new Set<() => void>();

/**
 * Counts redraws for any reason but the climb moving on by a frame: player
 * actions, tips, toasts, arriving forecasts. Parts of the page that do not
 * show the climb itself can skip a redraw while it stays the same.
 */
let changes = 0;

export function changeCount(): number {
  return changes;
}

/**
 * The save as text, for telling whether anything a held part of the page
 * shows has changed. The seed is left out: it is the luck's state, moves on
 * every hit of a fight, and nothing on screen shows it.
 */
export function saveShown(): string {
  if (!saveText || saveText.draw !== draws || saveText.save !== game.save) saveText = { draw: draws, save: game.save, text: JSON.stringify({ ...game.save, seed: 0, climbs: lastClimb(game.save) }) };
  return saveText.text;
}

/** The newest climb's number, which stands for the whole history in saveShown: the history only ever grows at its end. */
function lastClimb(save: Save): number {
  return save.climbs.length ? save.climbs[save.climbs.length - 1].n : 0;
}

/** saveShown for the current redraw: several parts of the page ask, and the save cannot change within one. */
let saveText: { draw: number; save: Save; text: string } | null = null;

/** Counts every redraw, so something worked out for one redraw can be reused within it. */
let draws = 0;

function redraw() {
  draws++;
  for (const fn of listeners) fn();
}

/** Redraw everything after something other than the climb has changed. */
export function notify() {
  changes++;
  redraw();
}

let notifyPending = false;

/**
 * Like `notify`, but the redraw waits for the next frame, where it joins the
 * one the climb makes anyway. For news that can arrive many times between
 * two frames, such as forecast batches.
 */
export function notifySoon() {
  notifyPending = true;
}

/**
 * A redraw skipped while the tab was in the background. The climb goes on
 * there, a few steps twice a second, but nobody sees the page, and an idle
 * game can sit in a background tab for hours: it is drawn once when it is
 * back in view.
 */
let missedRedraw = false;

/** Redraw for this frame: a full one if anything but the climb changed. */
export function redrawFrame(climbMoved: boolean) {
  if (notifyPending) {
    notifyPending = false;
    changes++;
  } else if (!climbMoved) return;
  if (document.hidden) missedRedraw = true;
  else redraw();
}

/** Draw the page once it is back in view, if a redraw was skipped while it was hidden. */
export function redrawMissed() {
  if (!missedRedraw) return;
  missedRedraw = false;
  redraw();
}

/** Re-render the calling component whenever the game or UI state changes. */
export function useGame() {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const fn = () => setVersion((v) => (v + 1) % 1_000_000);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
}
