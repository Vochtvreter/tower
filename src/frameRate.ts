/**
 * How often the page draws: at most `MAX_FPS` frames a second, whatever the
 * screen's refresh rate. A 120 or 144 Hz screen asks for a frame two or more
 * times as often, and every one redraws the page and the room's canvas for no
 * difference the eye can see. The game loop (store.ts) and the canvas loop
 * (render/loop.ts) both ask `drawsAt` with the frame's timestamp, so they draw
 * in the same frames. The climb keeps its own time, so skipping a frame costs
 * no progress.
 */

export const MAX_FPS = 60;

const GAP = 1000 / MAX_FPS;
/**
 * How early a frame may come and still be drawn. Screen frames do not divide a
 * 60th of a second evenly (a 144 Hz screen's come every 6.9 ms), so a frame a
 * little early is drawn and the next due time moves on by a whole gap: over a
 * second that still makes 60.
 */
const EARLY = GAP / 4;

export interface FrameGate {
  /** Whether the frame with this timestamp is drawn. Asked again for the same frame, it gives the same answer. */
  drawsAt(now: number): boolean;
}

export function frameGate(): FrameGate {
  let due = -Infinity;
  let askedAt = NaN;
  let answer = true;
  return {
    drawsAt(now) {
      if (now === askedAt) return answer;
      askedAt = now;
      if (now < due - EARLY) return (answer = false);
      // Far behind (a slow frame, or a screen slower than 60 Hz): count from now rather than catch up.
      due = now - due >= GAP ? now + GAP : due + GAP;
      return (answer = true);
    },
  };
}

/** The page's one gate: every loop that draws asks it. */
export const drawGate = frameGate();
