/**
 * How often the page draws: 60 frames a second, or 30 when the player picks
 * light motion in Settings, whatever the screen's refresh rate. Every frame
 * drawn is a frame the browser's compositor has to put together, and that
 * compositor is shared with every other tab and window, so the page draws no
 * more often than that (docs/graphics-performance.md).
 */

/** Frames a second for each choice of motion in Settings. */
export const MOTION_FPS = { smooth: 60, light: 30 } as const;
export type Motion = keyof typeof MOTION_FPS;
/** The owner found 30 a second too choppy to be the default (2026-12-07). */
export const DEFAULT_MOTION: Motion = 'smooth';

export interface FrameGate {
  /** Whether the frame with this timestamp is drawn. Asked again for the same frame, it gives the same answer. */
  drawsAt(now: number): boolean;
  /** Draw at most this many frames a second from now on. */
  setRate(fps: number): void;
}

/**
 * A gate that lets through at most `fps` frames a second. The game loop
 * (store/loop.ts) and the canvas loop (render/loop.ts) both ask the page's
 * gate with the frame's timestamp, so they draw in the same frames. A 120 or
 * 144 Hz screen, or a 60 Hz one at 30, asks for frames more often; the ones
 * between are skipped. The climb keeps its own time, so skipping a frame
 * costs no progress.
 */
export function frameGate(fps: number = MOTION_FPS[DEFAULT_MOTION]): FrameGate {
  let gap = 1000 / fps;
  let due = -Infinity;
  let askedAt = NaN;
  let answer = true;
  return {
    drawsAt(now) {
      if (now === askedAt) return answer;
      askedAt = now;
      // How early a frame may come and still be drawn. Screen frames do not divide the gap evenly
      // (a 144 Hz screen's come every 6.9 ms), so a frame a little early is drawn and the next due
      // time moves on by a whole gap: over a second that still makes the rate.
      if (now < due - gap / 4) return (answer = false);
      // Far behind (a slow frame, or a screen slower than the rate): count from now rather than catch up.
      due = now - due >= gap ? now + gap : due + gap;
      return (answer = true);
    },
    setRate(rate) {
      gap = 1000 / rate;
      due = -Infinity;
    },
  };
}

/** The page's one gate: every loop that draws asks it. Its rate follows the setting (`motion`). */
export const drawGate = frameGate();
