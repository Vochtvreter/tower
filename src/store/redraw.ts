/**
 * Redrawing: the listeners every component registers (`useGame` for the page,
 * `useFrame` for the few parts that show the climb as it moves), `notify` for
 * a change the player or the UI made, `notifySoon` for news that can come many
 * times a frame, the frame's own redraw while the climb moves, and what held
 * parts of the page key on (`changeCount`, `saveShown`).
 */

import type { RefObject } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { BEAT_HZ } from '../beat';
import type { Character, Save } from '../game/types';
import { game } from './state';

/** The page: redrawn whenever anything but the climb's own motion changes (`useGame`, on the root). */
const listeners = new Set<() => void>();

/** The parts that show the climb as it moves, redrawn on every frame it moves too (`useFrame`). */
const frameListeners = new Set<() => void>();

/**
 * What hides a part of the page, for anything that would otherwise draw it
 * every frame: its camera layer asleep, the meditation screen over the game,
 * the Upgrades window over the top bar and the stage (MainScreen.tsx). Each is
 * named with the element it is put on: under a bare `.behind` the monsters of a
 * pack, who stand `.behind` the one in front, were never in sight, and were
 * drawn only with the whole page, their plates and blows half a second late.
 */
export const OUT_OF_SIGHT = '.layer.asleep, .main-wrap.behind, .covered > .hud, .covered > .main-body';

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
 * The climber as the held parts of the page show it. Its clocks (a warp, the rift's rests, potions, brews, research)
 * are only said to run: each one on screen is a part of its own that follows the climb (`useFrame`, `onBeat`), and
 * with the seconds in here everything held was drawn again every second. The luck of the next find is private to the
 * simulation.
 */
function shownCharacter(c: Character) {
  const running = (times: Record<string, number>) => Object.keys(times).filter((id) => times[id] > 0);
  const a = c.alchemy;
  const r = c.rift;
  const m = c.merchant;
  return {
    ...c,
    // The merchant's clock and the slow drift of his prices are not shown; his arrival and a price that moved are.
    merchant: m && { ...m, seed: 0, away: m.away > 0, glut: Object.fromEntries(Object.entries(m.glut).map(([k, v]) => [k, Math.round(v * 100)])) },
    rift: { ...r, resting: r.resting.length, running: r.running !== null },
    alchemy: a && {
      ...a,
      finds: a.finds?.n ?? 0,
      active: running(a.active),
      plusActive: Object.entries(a.plusActive ?? {}).map(([id, times]) => [id, running(times)]),
      still: a.still.map((b) => ({ ...b, left: 0 })),
      condenseLeft: 0,
      research: a.research && { ...a.research, left: 0 },
    },
  };
}

/**
 * The save as text, for telling whether anything a held part of the page
 * shows has changed. The seed is left out: it is the luck's state, moves on
 * every hit of a fight, and nothing on screen shows it.
 */
export function saveShown(): string {
  const save = game.save;
  if (!saveText || saveText.draw !== draws || saveText.save !== save) {
    const id = save.classId;
    const chars = id ? { ...save.chars, [id]: shownCharacter(save.chars[id]) } : save.chars;
    saveText = { draw: draws, save, text: JSON.stringify({ ...save, chars, seed: 0, climbs: lastClimb(save) }) };
  }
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

/**
 * How the climb stands, in everything the page shows that does not move from
 * frame to frame: the room and the enemy in it, the phase, the tallies and
 * the result at the gate. A frame of the climb that leaves it as it was
 * redraws only the parts that show the climb as it moves (`useFrame`).
 *
 * It is asked in every frame, so it holds nothing that has to be worked out.
 * What a climb brings (gold, experience, finds) comes in with a kill, a floor
 * or a chest, which the tallies and the phase show; the clocks that run in the
 * save beside it (a brew, a potion, the rift's rest) are shown in minutes, and
 * `FULL_REDRAW_MS` is soon enough for them. The feed follows the log by itself
 * (`Feed`, room/RoomHud.tsx).
 */
function climbShape(): unknown[] {
  const run = game.run;
  if (!run) return [run];
  return [run, run.phase, run.towerId, run.floor, run.room, run.roomIndex, run.roomTotal, run.queue.length, run.enemy, run.pack?.length ?? 0, run.dying, run.gold, run.xp, run.kills, run.beatenBefore, run.result];
}

let shownShape: unknown[] = [];

function sameShape(shape: unknown[]): boolean {
  return shape.length === shownShape.length && shape.every((x, i) => x === shownShape[i]);
}

/**
 * The longest the page goes without a full redraw while the climb moves: a
 * safety net, so a part that follows something the climb's shape leaves out
 * is never more than this far behind.
 */
const FULL_REDRAW_MS = 500;
let fullAt = 0;

/** Redraw the page (`full`), or only the parts that show the climb as it moves. */
function redraw(full: boolean) {
  draws++;
  const shape = climbShape();
  const now = performance.now();
  if (!full) full = !sameShape(shape) || now - fullAt >= FULL_REDRAW_MS;
  if (full) {
    shownShape = shape;
    fullAt = now;
    for (const fn of listeners) fn();
  }
  // A part already redrawn with the page is not drawn twice: Preact renders each one once per pass.
  for (const fn of frameListeners) fn();
}

/** Redraw everything after something other than the climb has changed. */
export function notify() {
  changes++;
  redraw(true);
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

/**
 * Redraw for this frame: the whole page if anything but the climb changed
 * (news, or the camera taking a step), or if the climb's shape did; only the
 * parts that show the climb as it moves if it just moved on.
 */
export function redrawFrame(climbMoved: boolean, cameraStepped = false) {
  let full = cameraStepped;
  if (notifyPending) {
    notifyPending = false;
    changes++;
    full = true;
  }
  if (!climbMoved && !full) {
    if (!document.hidden) settle();
    return;
  }
  if (document.hidden) missedRedraw = true;
  else redraw(full);
}

/** Parts still easing towards where the climb left them (`useSettle`). */
const settlers = new Set<() => void>();

/** Give every part that is still easing its next frame, in a frame where nothing else redraws. */
function settle() {
  for (const fn of [...settlers]) fn();
}

/** Draw the page once it is back in view, if a redraw was skipped while it was hidden. */
export function redrawMissed() {
  if (!missedRedraw) return;
  missedRedraw = false;
  redraw(true);
}

/**
 * Re-render the calling component on every frame the climb moves, not only
 * when the page is redrawn: for the parts that show the climb as it goes
 * (health and cooldowns, the enemy, the countdown). Skipped while `ref`'s
 * element is out of sight (`OUT_OF_SIGHT`); the frame it is back, it is
 * drawn again. Keep such a part small: everything it renders is redone up to
 * 60 times a second. One that changes only now and then gives `news`, what it
 * shows as one value read from the game (never from its props), and is drawn
 * only in the frames that value is a new one.
 */
export function useFrame(ref: RefObject<Element | null>, news?: () => unknown) {
  const [, setVersion] = useState(0);
  useEffect(() => {
    let shown: unknown;
    const fn = () => {
      if (ref.current?.closest(OUT_OF_SIGHT)) return;
      if (news) {
        const now = news();
        if (now === shown) return;
        shown = now;
      }
      setVersion((v) => (v + 1) % 1_000_000);
    };
    frameListeners.add(fn);
    return () => {
      frameListeners.delete(fn);
    };
  }, []);
}

/**
 * `useFrame`'s `news` for a part that only counts down (a potion's minutes, a brew's bar, the rift's rest): new on
 * each of the page's beats. Drawn in every frame, the alchemist's page alone redid over a thousand such parts a
 * second to move bars by a hundredth of a pixel.
 */
export const onBeat = (): number => Math.floor((performance.now() * BEAT_HZ) / 1000);

/**
 * For a part that eases from one value to the next in drawn frames (a live
 * `Bar`): while `moving`, it is redrawn in the frames the page draws, even
 * once the climb stops redrawing its parent, so it never stops halfway. Its
 * parent's own redraws (`useFrame`) carry it while the climb moves.
 */
export function useSettle(moving: boolean) {
  const [, setVersion] = useState(0);
  useEffect(() => {
    if (!moving) return;
    const fn = () => setVersion((v) => (v + 1) % 1_000_000);
    settlers.add(fn);
    return () => {
      settlers.delete(fn);
    };
  });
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
