/**
 * The room canvas's share of its resolution: stepped down while its frames come late, and back in full where fewer
 * pixels bring no more frames (a browser that caps every page at 30 a second).
 */

/** What the rule remembers between frames. */
export interface Pace {
  share: number;
  tower: string;
  /** When the last frame was, and the milliseconds between the frames counted since the last judgement. */
  last: number;
  took: number[];
  /** The usual frame in full when it first came late, for telling whether the smallest canvas is any quicker. */
  full: number;
  /** Whether that has been asked of the smallest canvas. */
  asked: boolean;
  /** The usual frame where fewer pixels did not better it: at that pace the pixels are not what is late. */
  same: number;
}

export function newPace(): Pace {
  return { share: 1, tower: '', last: 0, took: [], full: 0, asked: false, same: 0 };
}

/** Frames counted before each judgement: a second of them at 60. */
export const PACE_FRAMES = 60;
/** How much over its time a frame may come before it is late. */
const PACE_LATE = 1.25;
const PACE_STEP = 0.25;
/** The least the share goes down to. */
export const PACE_FLOOR = 0.5;
/** The smallest canvas's usual frame is no quicker than a full one's when it takes more than this share of it... */
const PACE_SAME = 0.95;
/** ...and no more than this share of its frames came in time (one after a hiccup comes early even under a cap). */
const PACE_EARLY = 0.1;

/**
 * The canvas's share of its resolution for the frame at `now` (milliseconds) in `tower`, where a frame is asked for
 * every `gap` milliseconds. It goes down a quarter (to half at most) when frames come late, a second at a time: a
 * throttled laptop at 20-30 frames a second in the late towers, whose big figures and auras fill many pixels
 * (playtest round 3). It comes back in full in the next tower; never up within one, which would only swing back and
 * forth, but for one case: at half the pixels the frames come no sooner than they did in full. Then something else
 * holds them (an iPhone in Low Power Mode and Chrome's Energy Saver hand every page 30 a second, however little it
 * draws), so the canvas is sharp again, and stays so at that pace.
 */
export function paceShare(p: Pace, now: number, tower: string, gap: number): number {
  if (p.tower !== tower) Object.assign(p, { share: 1, took: [], tower });
  const dt = p.last ? now - p.last : 0;
  p.last = now;
  // a hidden tab or a held frame is no measure of the drawing
  if (dt > 0 && dt < 250) p.took.push(dt);
  if (p.took.length < PACE_FRAMES) return p.share;
  const took = p.took.sort((a, b) => a - b);
  p.took = [];
  const mean = took.reduce((a, b) => a + b, 0) / took.length;
  const usual = took[took.length >> 1];
  if (p.share > PACE_FLOOR) {
    if (mean > Math.max(gap, p.same) * PACE_LATE) {
      if (p.share === 1) p.full = usual;
      p.share = Math.max(PACE_FLOOR, p.share - PACE_STEP);
      p.asked = false;
    }
  } else if (!p.asked) {
    p.asked = true;
    const early = took.filter((t) => t <= gap * PACE_LATE).length;
    if (usual > p.full * PACE_SAME && early <= took.length * PACE_EARLY) {
      p.share = 1;
      p.same = usual;
    }
  }
  return p.share;
}
