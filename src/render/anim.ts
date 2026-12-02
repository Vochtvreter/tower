/**
 * Keyframe animation as data, for figures drawn on a canvas. A clip works
 * like a CSS animation, so motion in foes.css / heroes.css translates line
 * by line:
 *
 *   @keyframes slimeCoil { 0% { transform: scale(1, 1); } 100% { transform: scale(1.24, .66); } }
 *   .slime.windup .fs-all { animation: slimeCoil calc(.26s / var(--gs)) ease-out forwards; }
 *
 * becomes
 *
 *   clip(0.26, 'ease-out', [[0, { s: 1 }], [1, { sx: 1.24, sy: 0.66 }]], { hold: true })
 *
 * As in CSS, each property group (the transform, opacity, brightness) is
 * interpolated only between the keys that set it, an easing given on a key
 * applies from that key to the next, and a group missing at 0 or 1 falls
 * back to its resting value there. Translations are fractions of the
 * figure's box (CSS percentages: -1.2 is -120%), rotations are degrees.
 *
 * Nothing here touches the DOM, so it is testable as it is.
 */

export type Ease = 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | [number, number, number, number];

/** One keyframe. Any of x, y, rot, s, sx, sy sets the whole transform; missing parts are identity. */
export interface Key {
  x?: number;
  y?: number;
  rot?: number;
  /** Uniform scale; sx / sy override it per axis. */
  s?: number;
  sx?: number;
  sy?: number;
  /** Opacity, 0..1. */
  o?: number;
  /** Brightness, as CSS filter: brightness(); 1 is unchanged. */
  b?: number;
  /** Easing from this key to the next (CSS animation-timing-function on a keyframe). */
  ease?: Ease;
}

export interface Clip {
  /** Seconds, before dividing by the game speed. */
  dur: number;
  ease: Ease;
  keys: [number, Key][];
  /** Repeat forever (animation-iteration-count: infinite). */
  loop: boolean;
  /** Keep the last frame once done (animation-fill-mode: forwards). */
  hold: boolean;
  /** Runs at the game speed (calc(... / var(--gs))). Idle loops and entrances do not. */
  scaled: boolean;
  /** The keys of each property group, worked out once (see `tracks`). */
  tracks: Record<Group, Point[]>;
}

export function clip(dur: number, e: Ease, keys: [number, Key][], opts: Partial<Pick<Clip, 'loop' | 'hold' | 'scaled'>> = {}): Clip {
  return { dur, ease: e, keys, loop: opts.loop ?? false, hold: opts.hold ?? false, scaled: opts.scaled ?? true, tracks: { t: track(keys, e, 't'), o: track(keys, e, 'o'), b: track(keys, e, 'b') } };
}

/** Where a layer stands at one moment: a transform about its pivot, opacity and brightness. */
export interface Pose {
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  o: number;
  b: number;
}

export const REST: Readonly<Pose> = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, o: 1, b: 1 };

/* ------------------------------------------------------------------ */
/* Easing: the CSS cubic-bezier curves                                  */
/* ------------------------------------------------------------------ */
const NAMED: Record<Exclude<Ease, number[]>, [number, number, number, number] | null> = {
  linear: null,
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
};

function bezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
  // Solve x(t) = x by bisection: exact enough for drawing and never fails to converge.
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < 24; i++) {
    const cx = at(x1, x2, t);
    if (Math.abs(cx - x) < 1e-5) break;
    if (cx < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return at(y1, y2, t);
}

export function ease(e: Ease, x: number): number {
  const c = typeof e === 'string' ? NAMED[e] : e;
  if (!c || x <= 0 || x >= 1) return x;
  return bezier(c[0], c[1], c[2], c[3], x);
}

/* ------------------------------------------------------------------ */
/* Evaluating a clip                                                    */
/* ------------------------------------------------------------------ */
type Group = 't' | 'o' | 'b';
type Values = number[];
interface Point {
  at: number;
  v: Values;
  ease: Ease;
}

const hasTransform = (k: Key) => k.x !== undefined || k.y !== undefined || k.rot !== undefined || k.s !== undefined || k.sx !== undefined || k.sy !== undefined;

function read(k: Key, g: Group): Values | null {
  if (g === 't') return hasTransform(k) ? [k.x ?? 0, k.y ?? 0, k.rot ?? 0, k.sx ?? k.s ?? 1, k.sy ?? k.s ?? 1] : null;
  if (g === 'o') return k.o === undefined ? null : [k.o];
  return k.b === undefined ? null : [k.b];
}

const RESTING: Record<Group, Values> = { t: [0, 0, 0, 1, 1], o: [1], b: [1] };

/** The keys that set one property group, with the resting value filling in 0 and 1 as CSS does. */
function track(keys: [number, Key][], e: Ease, g: Group): Point[] {
  const pts: Point[] = [];
  for (const [at, k] of keys) {
    const v = read(k, g);
    if (v) pts.push({ at, v, ease: k.ease ?? e });
  }
  if (pts.length === 0) return pts;
  if (pts[0].at > 0) pts.unshift({ at: 0, v: RESTING[g], ease: e });
  if (pts[pts.length - 1].at < 1) pts.push({ at: 1, v: RESTING[g], ease: e });
  return pts;
}

/** The value of one property group at progress p (0..1) through the clip. */
function sample(c: Clip, g: Group, p: number): Values {
  const pts = c.tracks[g];
  if (pts.length === 0) return RESTING[g];
  let i = 0;
  while (i < pts.length - 2 && p >= pts[i + 1].at) i++;
  const a = pts[i];
  const b = pts[i + 1];
  const span = b.at - a.at;
  const t = span > 0 ? ease(a.ease, Math.min(1, Math.max(0, (p - a.at) / span))) : 1;
  return a.v.map((av, j) => av + (b.v[j] - av) * t);
}

/** Progress through a clip `elapsed` seconds after it started, or null once it has finished and is not held. */
export function progress(c: Clip, elapsed: number, speed: number): number | null {
  const dur = c.scaled ? c.dur / speed : c.dur;
  if (elapsed < 0) return 0;
  if (c.loop) return (elapsed % dur) / dur;
  if (elapsed < dur) return elapsed / dur;
  return c.hold ? 1 : null;
}

/** The pose a clip gives at progress p. */
export function poseAt(c: Clip, p: number): Pose {
  const [x, y, rot, sx, sy] = sample(c, 't', p);
  return { x, y, rot, sx, sy, o: sample(c, 'o', p)[0], b: sample(c, 'b', p)[0] };
}

/** The pose a clip gives `elapsed` seconds after it started, or null if it is over. */
export function play(c: Clip, elapsed: number, speed: number): Pose | null {
  const p = progress(c, elapsed, speed);
  return p === null ? null : poseAt(c, p);
}
