/**
 * Keyframe animation as data, for figures drawn on a canvas. A clip works
 * like a CSS animation, so motion written for CSS translates line by line:
 *
 *   @keyframes slimeCoil { 0% { transform: scale(1, 1); } 100% { transform: scale(1.24, .66); } }
 *   .slime.windup .fs-all { animation: slimeCoil calc(.26s / var(--gs)) ease-out forwards; }
 *
 * becomes
 *
 *   clip(0.26, 'ease-out', [[0, { s: 1 }], [1, { sx: 1.24, sy: 0.66 }]], { hold: true })
 *
 * As in CSS, each property is interpolated only between the keys that set it,
 * an easing given on a key applies from that key to the next, and a property
 * missing at 0 or 1 falls back to its resting value there. There are three
 * properties, as in CSS: the transform (x, y, rot, skew, s / sx / sy), the
 * opacity (o) and the filter (b, glow, gray). A key that sets any part of one
 * sets all of it, the rest at identity, just as `filter: brightness(2)` drops
 * a drop-shadow the element had a moment before.
 *
 * Translations are fractions of the figure's box (CSS percentages: -1.2 is
 * -120%), angles are degrees. The transform is applied in the order
 * translate, rotate, skewX, scale, the order the enemies' CSS used.
 *
 * Nothing here touches the DOM, so it is testable as it is.
 */

/** CSS timing functions; 'steps' is steps(1): hold each key until the next. */
export type Ease = 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'steps' | [number, number, number, number];

/** One keyframe. */
export interface Key {
  x?: number;
  y?: number;
  rot?: number;
  /** skewX, degrees. */
  skew?: number;
  /** Uniform scale; sx / sy override it per axis. */
  s?: number;
  sx?: number;
  sy?: number;
  /** Opacity, 0..1. */
  o?: number;
  /** filter: brightness(); 1 is unchanged. */
  b?: number;
  /** filter: drop-shadow(0 0 <glow>px) in the part's glow colour (see RigPart.glow). */
  glow?: number;
  /** filter: grayscale(), 0..1. */
  gray?: number;
  /** Easing from this key to the next (CSS animation-timing-function on a keyframe). */
  ease?: Ease;
}

/** A transform-origin: fractions of the box for figures, design pixels for effects (see figure.ts / fx.ts). */
export type Pivot = [number, number];

type Group = 't' | 'o' | 'f';
type Values = number[];
interface Point {
  at: number;
  v: Values;
  ease: Ease;
  /** The next key is the same: nothing to work out between them. */
  held?: boolean;
}

export interface Clip {
  /** Seconds, before dividing by the game speed. */
  dur: number;
  ease: Ease;
  keys: [number, Key][];
  /** Repeat forever (animation-iteration-count: infinite). */
  loop: boolean;
  /** Every other round runs backwards (animation-direction: alternate). */
  alternate: boolean;
  /** Keep the last frame once done (animation-fill-mode: forwards). */
  hold: boolean;
  /** Runs at the game speed (calc(... / var(--gs))). Idle loops and entrances do not. */
  scaled: boolean;
  /** Seconds before it starts (animation-delay; negative starts part way in); nothing shows until then unless `backwards`. */
  delay: number;
  /** Show the first frame during the delay (animation-fill-mode: backwards; with `hold`, `both`). */
  backwards: boolean;
  /** Its own transform-origin, where it differs from the layer's (a rule that sets transform-origin with the animation). */
  pivot?: Pivot;
  /** Scale before rotating, for keyframes written `scale(...) rotate(...)` where the scale is uneven or mirrored. */
  scaleFirst: boolean;
  /** Colour of the glow its keys set (the colour in its drop-shadow). */
  glowColor?: string;
  /** The keys of each property, worked out once. */
  tracks: Record<Group, Point[]>;
  /** The pose last asked for, and when it was of: an outlined figure is drawn twice in the same poses. */
  last: { elapsed: number; speed: number; pose: Pose | null };
}

export interface ClipOptions {
  loop?: boolean;
  alternate?: boolean;
  hold?: boolean;
  scaled?: boolean;
  delay?: number;
  backwards?: boolean;
  /** `both`: hold and backwards. */
  both?: boolean;
  pivot?: Pivot;
  scaleFirst?: boolean;
  glowColor?: string;
}

export function clip(dur: number, e: Ease, keys: [number, Key][], opts: ClipOptions = {}): Clip {
  return {
    dur,
    ease: e,
    keys,
    loop: opts.loop ?? false,
    alternate: opts.alternate ?? false,
    hold: opts.hold ?? opts.both ?? false,
    scaled: opts.scaled ?? true,
    delay: opts.delay ?? 0,
    backwards: opts.backwards ?? opts.both ?? false,
    pivot: opts.pivot,
    scaleFirst: opts.scaleFirst ?? false,
    glowColor: opts.glowColor,
    tracks: { t: track(keys, e, 't'), o: track(keys, e, 'o'), f: track(keys, e, 'f') },
    last: { elapsed: NaN, speed: 1, pose: null },
  };
}

/** A pose held for as long as it applies: a CSS rule that sets `transform` with no animation. */
export function still(k: Key): Clip {
  return clip(1, 'linear', [[0, k], [1, k]], { hold: true, scaled: false });
}

/** No motion at all: `animation: none` where a more general rule would otherwise apply. */
export const NONE: Clip = clip(1, 'linear', [], { hold: true, scaled: false });

/** Where a layer stands at one moment: a transform about its pivot, opacity and filter. */
export interface Pose {
  x: number;
  y: number;
  rot: number;
  skew: number;
  sx: number;
  sy: number;
  o: number;
  b: number;
  glow: number;
  gray: number;
  /** The clip's own transform-origin, if it has one. */
  pivot?: Pivot;
  /** Scale before rotating (see Clip). */
  scaleFirst?: boolean;
  /** Colour of the glow, if the clip says. */
  glowColor?: string;
}

export const REST: Readonly<Pose> = { x: 0, y: 0, rot: 0, skew: 0, sx: 1, sy: 1, o: 1, b: 1, glow: 0, gray: 0 };

/* ------------------------------------------------------------------ */
/* Easing: the CSS cubic-bezier curves                                  */
/* ------------------------------------------------------------------ */
const NAMED: Record<'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out', [number, number, number, number] | null> = {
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
  if (e === 'steps') return x >= 1 ? 1 : 0;
  const c = typeof e === 'string' ? NAMED[e] : e;
  if (!c || x <= 0 || x >= 1) return x;
  return bezier(c[0], c[1], c[2], c[3], x);
}

/* ------------------------------------------------------------------ */
/* Evaluating a clip                                                    */
/* ------------------------------------------------------------------ */
const setsTransform = (k: Key) => k.x !== undefined || k.y !== undefined || k.rot !== undefined || k.skew !== undefined || k.s !== undefined || k.sx !== undefined || k.sy !== undefined;
const setsFilter = (k: Key) => k.b !== undefined || k.glow !== undefined || k.gray !== undefined;

function read(k: Key, g: Group): Values | null {
  if (g === 't') return setsTransform(k) ? [k.x ?? 0, k.y ?? 0, k.rot ?? 0, k.skew ?? 0, k.sx ?? k.s ?? 1, k.sy ?? k.s ?? 1] : null;
  if (g === 'o') return k.o === undefined ? null : [k.o];
  return setsFilter(k) ? [k.b ?? 1, k.glow ?? 0, k.gray ?? 0] : null;
}

const RESTING: Record<Group, Values> = { t: [0, 0, 0, 0, 1, 1], o: [1], f: [1, 0, 0] };

/** The keys that set one property, with the resting value filling in 0 and 1 as CSS does. */
function track(keys: [number, Key][], e: Ease, g: Group): Point[] {
  const pts: Point[] = [];
  for (const [at, k] of keys) {
    const v = read(k, g);
    if (v) pts.push({ at, v, ease: k.ease ?? e });
  }
  if (pts.length === 0) return pts;
  if (pts[0].at > 0) pts.unshift({ at: 0, v: RESTING[g], ease: e });
  if (pts[pts.length - 1].at < 1) pts.push({ at: 1, v: RESTING[g], ease: e });
  for (let i = 0; i < pts.length - 1; i++) pts[i].held = pts[i].v.every((x, j) => x === pts[i + 1].v[j]);
  return pts;
}

/** The value of one property at progress p (0..1) through the clip. */
function sample(c: Clip, g: Group, p: number): Values {
  const pts = c.tracks[g];
  if (pts.length === 0) return RESTING[g];
  let i = 0;
  while (i < pts.length - 2 && p >= pts[i + 1].at) i++;
  const a = pts[i];
  if (a.held) return a.v;
  const b = pts[i + 1];
  const span = b.at - a.at;
  const t = span > 0 ? ease(a.ease, Math.min(1, Math.max(0, (p - a.at) / span))) : 1;
  const out: Values = [];
  for (let j = 0; j < a.v.length; j++) out.push(a.v[j] + (b.v[j] - a.v[j]) * t);
  return out;
}

/** Progress through a clip `elapsed` seconds after it was started, or null when it shows nothing (not begun, or over and not held). */
export function progress(c: Clip, elapsed: number, speed: number): number | null {
  const k = c.scaled ? speed : 1;
  const dur = c.dur / k;
  const t = elapsed - c.delay / k;
  // A frame can start a moment before the move was noted: that still counts as its start.
  if (t < 0) return c.backwards || c.delay <= 0 ? 0 : null;
  if (c.loop) {
    const round = Math.floor(t / dur);
    const p = (t - round * dur) / dur;
    return c.alternate && round % 2 === 1 ? 1 - p : p;
  }
  if (t < dur) return t / dur;
  return c.hold ? 1 : null;
}

/** The pose a clip gives at progress p. */
export function poseAt(c: Clip, p: number): Pose {
  const [x, y, rot, skew, sx, sy] = sample(c, 't', p);
  const [b, glow, gray] = sample(c, 'f', p);
  return { x, y, rot, skew, sx, sy, o: sample(c, 'o', p)[0], b, glow, gray, pivot: c.pivot, scaleFirst: c.scaleFirst, glowColor: c.glowColor };
}

/** The pose a clip gives `elapsed` seconds after it was started, or null if it shows nothing then. */
export function play(c: Clip, elapsed: number, speed: number): Pose | null {
  const { last } = c;
  if (last.elapsed === elapsed && last.speed === speed) return last.pose;
  const p = progress(c, elapsed, speed);
  last.elapsed = elapsed;
  last.speed = speed;
  last.pose = p === null ? null : poseAt(c, p);
  return last.pose;
}

/**
 * Several animations on one layer (`animation: a, b`): the last one that is
 * showing wins, as in CSS. Used for a part that lands and then starts looping.
 */
export function playAll(cs: Clip | Clip[], elapsed: number, speed: number): Pose | null {
  if (!Array.isArray(cs)) return play(cs, elapsed, speed);
  let out: Pose | null = null;
  for (const c of cs) out = play(c, elapsed, speed) ?? out;
  return out;
}
