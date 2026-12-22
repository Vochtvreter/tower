/**
 * How often the page draws: 60 frames a second, or 30 when the player picks
 * light motion in Settings, whatever the screen's refresh rate. Every frame
 * drawn is a frame the browser's compositor has to put together, and that
 * compositor is shared with every other tab and window, so the page draws no
 * more often than that (docs/graphics-performance.md).
 */

import { HIDDEN } from './render/flags';

/** Frames a second for each choice of motion in Settings. */
export const MOTION_FPS = { smooth: 60, light: 30 } as const;
export type Motion = keyof typeof MOTION_FPS;
/** The owner found 30 a second too choppy to be the default (2026-12-07). */
export const DEFAULT_MOTION: Motion = 'smooth';

/**
 * How often the gate leaves out a frame it would have drawn, on a screen that
 * asks for frames faster than the gate draws them, at 50 a second or more:
 * once a second (`DRAIN_MS`). On a computer with two screens at different
 * rates, the browser presents the game on the clock of the faster one; one
 * frame too many (a zoom, a click, a frame a little late) leaves a frame
 * waiting on the slower screen, and from then on every frame of every window
 * there waits for it, which is what made a video on the other screen stutter.
 * The wait ends only when the game skips a frame (docs/graphics-performance.md,
 * "Frames out of step"). At 60 a second on a 120 Hz screen, one frame shows
 * for 25 ms instead of 16.7, once a second.
 */
export const DRAIN_MS = 1000;

export interface FrameGate {
  /** Whether the frame with this timestamp is drawn. Asked again for the same frame, it gives the same answer. */
  drawsAt(now: number): boolean;
  /** Draw at most this many frames a second from now on. */
  setRate(fps: number): void;
  /** Draw the very next frame the screen asks for, whatever is due: the page has just shown again what a window covered. */
  drawNext(): void;
}

/**
 * A gate that lets through at most `fps` frames a second. The game loop
 * (store/loop.ts) and the canvas loop (render/loop.ts) both ask the page's
 * gate with the frame's timestamp, so they draw in the same frames. A 120 or
 * 144 Hz screen, or a 60 Hz one at 30, asks for frames more often; the ones
 * between are skipped. The climb keeps its own time, so skipping a frame
 * costs no progress.
 */
export function frameGate(fps: number = MOTION_FPS[DEFAULT_MOTION], drainMs: number = DRAIN_MS): FrameGate {
  let gap = 1000 / fps;
  let due = -Infinity;
  let askedAt = NaN;
  let answer = true;
  /** How often the screen asks for a frame, smoothed. */
  let tick = gap;
  let drainedAt = -Infinity;
  let wanted = false;
  return {
    drawsAt(now) {
      if (now === askedAt) return answer;
      const since = now - askedAt;
      if (since > 0 && since < 100) tick += (since - tick) / 8;
      askedAt = now;
      if (wanted) {
        wanted = false;
        due = now + gap;
        return (answer = true);
      }
      // How early a frame may come and still be drawn. Screen frames do not divide the gap evenly
      // (a 144 Hz screen's come every 6.9 ms), so a frame a little early is drawn and the next due
      // time moves on by a whole gap: over a second that still makes the rate.
      if (now < due - gap / 4) return (answer = false);
      // Now and then a frame it would draw is left out, so nothing waits on a slower screen (`DRAIN_MS`).
      // The next frame the screen asks for is drawn, and the gate counts on from that.
      if (drainMs > 0 && gap < 25 && tick < gap * 0.75 && now - drainedAt >= drainMs) {
        drainedAt = now;
        due = now + tick;
        return (answer = false);
      }
      // Far behind (a slow frame, or a screen slower than the rate): count from now rather than catch up.
      due = now - due >= gap ? now + gap : due + gap;
      return (answer = true);
    },
    setRate(rate) {
      gap = 1000 / rate;
      due = -Infinity;
      tick = gap;
    },
    drawNext() {
      wanted = true;
    },
  };
}

/** The page's one gate: every loop that draws asks it. Its rate follows the setting (`motion`). (`?hide=drain` turns the drain off, to measure it: render/flags.ts.) */
export const drawGate = frameGate(MOTION_FPS[DEFAULT_MOTION], HIDDEN.has('drain') ? 0 : DRAIN_MS);
