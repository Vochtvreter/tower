import { play, REST } from './anim';
import type { Clip, Pose } from './anim';
import { bitmap, cellFor, chilled } from './bitmaps';
import type { Tone } from './bitmaps';

/**
 * A figure drawn on a canvas from loose parts, each moving about its own
 * pivot. The layers are the same as the CSS enemies in foes.css, so an enemy
 * can move over one layer at a time:
 *
 *   root      flinch                      hurt
 *   enter     entrance, death             enter / die (and the stun tilt)
 *   all       attack, wind-up pose        attack / windup
 *   idle      idle loop                   idle
 *   part      a part's idle loop          parts[].idle / die
 *   react     a part's flinch             parts[].hurt
 *   act       a part's attack / wind-up   parts[].attack / windup
 *
 * Pivots are fractions of the figure's box, like CSS transform-origin
 * percentages. Nothing here knows about Preact or the room; drawFoe paints
 * into any 2D context whose origin is the top-left of the figure's box and
 * whose unit is one design pixel, so the same rig can be drawn on a canvas of
 * its own or on one shared by the whole scene.
 */
export type Pivot = [number, number];

export interface RigPart {
  /** Sprite name (see ART in ui/sprites.tsx). */
  art: string;
  pivot: Pivot;
  idle?: Clip;
  die?: Clip;
  hurt?: Clip;
  attack?: Clip;
  windup?: Clip;
}

/** Little squares thrown off on a hit, like the slime's drops. Moved by a clip whose x / y are design pixels. */
export interface Bits {
  /** Where they start, as a fraction of the box. */
  at: Pivot;
  /** Side of a square, design pixels. */
  size: number;
  /** Each square: offset from `at` in design pixels, and colour. */
  squares: [number, number, string][];
  clip: Clip;
}

export interface FoeRig {
  /** Back to front. */
  parts: RigPart[];
  /** Pivot of the whole-figure layers (enter, all, idle). */
  pivot: Pivot;
  /** Pivot of the flinch. */
  hurtPivot: Pivot;
  /** How far the figure can move outside its box, in box sizes, so its canvas leaves room. */
  reach: { left: number; right: number; top: number; bottom: number };
  enter?: Clip;
  die?: Clip;
  attack?: Clip;
  windup?: Clip;
  idle?: Clip;
  hurt?: Clip;
  bits?: Bits;
}

/** Tilt of a stunned enemy, degrees, as `.enemy-wrap.stunned .foe .fs-enter` in foes.css. */
const STUN_TILT = 7;

/**
 * What a figure is doing: when each move started (performance.now() times),
 * and how its idle clock stands. The UI fills this in from what the
 * simulation reports; drawing only reads it.
 */
export interface FoeLook {
  rig: FoeRig;
  /** Box size, design pixels. */
  size: number;
  /** Game speed: moves that run at the game speed are divided by it. */
  speed: number;
  enterAt: number;
  actAt: number | null;
  windupAt: number | null;
  hurtAt: number | null;
  dyingAt: number | null;
  stunned: boolean;
  /** Elites have a red outline (`.foe.elite`). */
  elite: boolean;
  /** Slowed by frost: drawn in the frost tone (`.chilled`). */
  chilled: boolean;
  /** Idle loops pause while stunned: total time spent paused, and when the current pause began. */
  pausedFor: number;
  pausedSince: number | null;
}

export function newLook(rig: FoeRig, size: number, now: number): FoeLook {
  return { rig, size, speed: 1, enterAt: now, actAt: null, windupAt: null, hurtAt: null, dyingAt: null, stunned: false, elite: false, chilled: false, pausedFor: 0, pausedSince: null };
}

/** Seconds of idle motion so far: wall time since the entrance, less any time stunned. */
function idleClock(l: FoeLook, now: number): number {
  const paused = l.pausedFor + (l.pausedSince !== null ? now - l.pausedSince : 0);
  return (now - l.enterAt - paused) / 1000;
}

const since = (at: number | null, now: number) => (at === null ? null : (now - at) / 1000);

function run(c: Clip | undefined, elapsed: number | null, speed: number): Pose | null {
  return c && elapsed !== null ? play(c, elapsed, speed) : null;
}

/** Light and opacity carried down the layers, as CSS filter: brightness() and opacity multiply. */
interface Tint {
  o: number;
  b: number;
}

/** Apply one layer's pose about its pivot, the way a CSS transform with transform-origin does. */
function apply(g: CanvasRenderingContext2D, p: Pose | null, pivot: Pivot, size: number, tint: Tint) {
  if (!p || p === REST) return;
  const ox = pivot[0] * size;
  const oy = pivot[1] * size;
  g.translate(ox + p.x * size, oy + p.y * size);
  if (p.rot) g.rotate((p.rot * Math.PI) / 180);
  if (p.sx !== 1 || p.sy !== 1) g.scale(p.sx, p.sy);
  g.translate(-ox, -oy);
  tint.o *= p.o;
  tint.b *= p.b;
}

/**
 * Draw an image with a brightness above one the way CSS filter: brightness()
 * does it, multiplying every colour: add the image onto itself.
 */
function drawLit(g: CanvasRenderingContext2D, img: CanvasImageSource, size: number, tint: Tint) {
  if (tint.o <= 0) return;
  g.globalAlpha = Math.min(1, tint.o);
  g.drawImage(img, 0, 0, size, size);
  let extra = tint.b - 1;
  if (extra > 0.01) {
    g.globalCompositeOperation = 'lighter';
    while (extra > 0.01) {
      g.globalAlpha = Math.min(1, tint.o) * Math.min(1, extra);
      g.drawImage(img, 0, 0, size, size);
      extra -= 1;
    }
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
}

/** The elite outline: `.foe.elite` in foes.css, three chained red drop-shadows, drawn as offset silhouettes. */
const ELITE_EDGE = 'rgba(255, 93, 108, 1)';
const ELITE_ALPHA = 0.75;
/** Each chained drop-shadow also shadows the ones before it, so the corners fill in too. */
const ELITE_OFFSETS: [number, number][] = [
  [3, -3],
  [-3, -3],
  [0, -3],
  [-3, 0],
  [3, 0],
];

/**
 * Paint the figure's parts with every layer below the flinch applied: the
 * entrance or death, the attack or wind-up, the idle loop, and each part's
 * own moves. `tone` recolours the parts (see bitmaps.ts).
 */
function drawBody(g: CanvasRenderingContext2D, l: FoeLook, now: number, px: number, still: boolean, tone: Tone, rootTint: Tint) {
  const { rig, size, speed } = l;
  const dying = l.dyingAt !== null;
  const tint: Tint = { ...rootTint };
  const idleAt = idleClock(l, now);
  g.save();

  // enter: the death wins over the entrance; a stunned enemy leans over once neither plays
  const enter = dying ? run(rig.die, since(l.dyingAt, now), speed) : run(rig.enter, since(l.enterAt, now), speed);
  if (enter) apply(g, enter, rig.pivot, size, tint);
  else if (l.stunned) apply(g, { ...REST, rot: STUN_TILT }, rig.pivot, size, tint);

  // all: the wind-up wins over the last attack
  const windup = l.windupAt !== null;
  apply(g, windup ? run(rig.windup, since(l.windupAt, now), speed) : run(rig.attack, since(l.actAt, now), speed), rig.pivot, size, tint);

  // idle: stops while dying, for reduced motion, and holds still (paused) while stunned
  if (!dying && !still) apply(g, run(rig.idle, idleAt, 1), rig.pivot, size, tint);

  for (const part of rig.parts) {
    g.save();
    const t = { ...tint };
    const partPose = dying && part.die ? run(part.die, since(l.dyingAt, now), speed) : !dying && !still ? run(part.idle, idleAt, 1) : null;
    apply(g, partPose, part.pivot, size, t);
    apply(g, run(part.hurt, since(l.hurtAt, now), speed), part.pivot, size, t);
    apply(g, windup ? run(part.windup, since(l.windupAt, now), speed) : run(part.attack, since(l.actAt, now), speed), part.pivot, size, t);
    drawLit(g, bitmap(part.art, cellFor(part.art, size * px), tone), size, t);
    g.restore();
  }
  g.restore();
}

/**
 * Paint a figure. `g` must already map one unit to one design pixel with the
 * origin at the top-left of the figure's box; `px` is how many device pixels
 * one design pixel covers, which picks how sharp the part images are.
 * `still` stops the idle loops (reduced motion).
 */
export function drawFoe(g: CanvasRenderingContext2D, l: FoeLook, now: number, px: number, still: boolean) {
  const { rig, size, speed } = l;
  const tint: Tint = { o: 1, b: 1 };

  g.save();
  // root: the flinch
  apply(g, run(rig.hurt, since(l.hurtAt, now), speed), rig.hurtPivot, size, tint);

  if (l.elite) {
    const edge = l.chilled ? chilled(ELITE_EDGE) : ELITE_EDGE;
    for (const [dx, dy] of ELITE_OFFSETS) {
      g.save();
      g.translate(dx, dy);
      // a silhouette is one flat colour, so brightness has nothing to add to it
      drawBody(g, l, now, px, still, edge, { o: tint.o * ELITE_ALPHA, b: 1 });
      g.restore();
    }
  }
  drawBody(g, l, now, px, still, l.chilled ? 'chill' : 'plain', tint);

  // the drops thrown off a hit move with the flinch, not with the rest of the figure
  const bits = rig.bits;
  const bitsPose = bits ? run(bits.clip, since(l.hurtAt, now), speed) : null;
  if (bits && bitsPose && bitsPose.o * tint.o > 0) {
    const cx = bits.at[0] * size + bits.size / 2 + bitsPose.x;
    const cy = bits.at[1] * size + bits.size / 2 + bitsPose.y;
    const s = bitsPose.sx;
    g.globalAlpha = Math.min(1, bitsPose.o * tint.o);
    for (const [dx, dy, color] of bits.squares) {
      g.fillStyle = l.chilled ? chilled(color) : color;
      g.fillRect(cx + dx * s - (bits.size * s) / 2, cy + dy * s - (bits.size * s) / 2, bits.size * s, bits.size * s);
    }
    g.globalAlpha = 1;
  }
  g.restore();
}
