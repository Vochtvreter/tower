import { playAll, REST } from './anim';
import type { Clip, Pose } from './anim';
import { bitmap, cellFor, chilled } from './bitmaps';
import type { Tone } from './bitmaps';

/**
 * A figure drawn on a canvas from loose parts, each moving about its own
 * pivot. The layers are the same as the CSS enemies in foes.css, so an enemy
 * moves over one rule at a time:
 *
 *   root      flinch                      hurt                 .foe[data-hurt]
 *   enter     entrance, death             enter / die          .fs-enter
 *   all       attack, wind-up pose        attack / windup      .fs-all
 *   idle      idle loop                   idle                 .fs-idle
 *   part      a part's idle loop          parts[].idle / die   .part
 *   react     a part's flinch             parts[].hurt         .part .react
 *   act       a part's attack / wind-up   parts[].attack ...   .part svg
 *
 * Enemies with two attacks have `attackB` for `[data-act="attack-b"]` and
 * `windupB` for `.windup.alt`; left out, the plain one is used, and NONE
 * stands for `animation: none`.
 *
 * Pivots are fractions of the figure's box, like CSS transform-origin
 * percentages. Nothing here knows about Preact or the room: drawFoe paints
 * into any 2D context whose origin is the top-left of the figure's box and
 * whose unit is one design pixel.
 */
export type Pivot = [number, number];
type Slot = Clip | Clip[];

export interface RigPart {
  /** Sprite name (see ART in ui/sprites.tsx). */
  art: string;
  pivot: Pivot;
  /** Colour of the part's glow, and how far it reaches when nothing animates it (a static drop-shadow). */
  glow?: { color: string; radius?: number };
  idle?: Slot;
  die?: Clip;
  hurt?: Clip;
  attack?: Clip;
  attackB?: Clip;
  windup?: Clip;
  windupB?: Clip;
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
  /** Back to front, as FOE_PARTS in ui/sprites.tsx. */
  parts: RigPart[];
  /** Pivot of the whole-figure layers (all, idle), and of enter unless `enterPivot` is given. */
  pivot: Pivot;
  enterPivot?: Pivot;
  /** Pivot of the flinch. */
  hurtPivot: Pivot;
  enter?: Clip;
  die?: Clip;
  attack?: Clip;
  attackB?: Clip;
  windup?: Clip;
  windupB?: Clip;
  idle?: Clip;
  hurt?: Clip;
  bits?: Bits;
}

/** Tilt of a stunned enemy, degrees, as `.enemy-wrap.stunned .foe .fs-enter` in foes.css. */
const STUN_TILT = 7;

/**
 * What a figure is doing: when each move started (performance.now() times),
 * which form of attack, and how its idle clock stands. The UI fills this in
 * from what the simulation reports; drawing only reads it.
 */
export interface FoeLook {
  rig: FoeRig;
  /** Box size, design pixels. */
  size: number;
  /** Game speed: moves that run at the game speed are divided by it. */
  speed: number;
  enterAt: number;
  actAt: number | null;
  /** The last attack was the second form (`attack-b`). */
  actB: boolean;
  windupAt: number | null;
  /** The wind-up is for the second form (`.alt`). */
  alt: boolean;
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
  return { rig, size, speed: 1, enterAt: now, actAt: null, actB: false, windupAt: null, alt: false, hurtAt: null, dyingAt: null, stunned: false, elite: false, chilled: false, pausedFor: 0, pausedSince: null };
}

/** Seconds of idle motion so far: wall time since the entrance, less any time stunned. */
function idleClock(l: FoeLook, now: number): number {
  const paused = l.pausedFor + (l.pausedSince !== null ? now - l.pausedSince : 0);
  return (now - l.enterAt - paused) / 1000;
}

const since = (at: number | null, now: number) => (at === null ? null : (now - at) / 1000);

function run(c: Slot | undefined, elapsed: number | null, speed: number): Pose | null {
  return c && elapsed !== null ? playAll(c, elapsed, speed) : null;
}

/** Filters and opacity carried down the layers: opacity and brightness multiply, glow and grayscale take the strongest. */
interface Tint {
  o: number;
  b: number;
  glow: number;
  gray: number;
}

/** Apply one layer's pose about its pivot, the way a CSS transform with transform-origin does. */
function apply(g: CanvasRenderingContext2D, p: Pose | null, pivot: Pivot, size: number, tint: Tint) {
  if (!p) return;
  const ox = pivot[0] * size;
  const oy = pivot[1] * size;
  g.translate(ox + p.x * size, oy + p.y * size);
  if (p.rot) g.rotate((p.rot * Math.PI) / 180);
  if (p.skew) g.transform(1, 0, Math.tan((p.skew * Math.PI) / 180), 1, 0, 0);
  if (p.sx !== 1 || p.sy !== 1) g.scale(p.sx, p.sy);
  g.translate(-ox, -oy);
  tint.o *= p.o;
  tint.b *= p.b;
  tint.glow = Math.max(tint.glow, p.glow);
  tint.gray = Math.max(tint.gray, p.gray);
}

/**
 * Draw one part image with its filters, the way CSS filter does it:
 * brightness above one adds the image onto itself, below one lays its black
 * silhouette over it; grayscale lays the gray version over it; a glow is the
 * canvas shadow (a drop-shadow with no offset).
 */
function drawPart(g: CanvasRenderingContext2D, art: string, size: number, px: number, tint: Tint, tone: Tone, glowColor: string | null) {
  const o = Math.min(1, tint.o);
  if (o <= 0) return;
  const cell = cellFor(art, size * px);
  const img = bitmap(art, cell, tone);
  g.globalAlpha = o;
  if (glowColor && tint.glow > 0.1) {
    // The shadow is measured in device pixels, whatever the transform: scale the radius by it.
    const m = g.getTransform();
    g.shadowColor = glowColor;
    g.shadowBlur = tint.glow * Math.hypot(m.a, m.b);
    g.drawImage(img, 0, 0, size, size);
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
  } else g.drawImage(img, 0, 0, size, size);
  if (tint.gray > 0.01 && (tone === 'plain' || tone === 'chill')) {
    g.globalAlpha = o * Math.min(1, tint.gray);
    g.drawImage(bitmap(art, cell, tone === 'chill' ? 'chill-gray' : 'gray'), 0, 0, size, size);
  }
  let extra = tint.b - 1;
  if (extra > 0.01) {
    g.globalCompositeOperation = 'lighter';
    while (extra > 0.01) {
      g.globalAlpha = o * Math.min(1, extra);
      g.drawImage(img, 0, 0, size, size);
      extra -= 1;
    }
    g.globalCompositeOperation = 'source-over';
  } else if (extra < -0.01) {
    g.globalAlpha = o * Math.min(1, -extra);
    g.drawImage(bitmap(art, cell, '#000000'), 0, 0, size, size);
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
 * own moves. `tone` recolours the parts (see bitmaps.ts); a silhouette has
 * no glow and no light.
 */
function drawBody(g: CanvasRenderingContext2D, l: FoeLook, now: number, px: number, still: boolean, tone: Tone, rootTint: Tint, silhouette: boolean) {
  const { rig, size, speed } = l;
  const dying = l.dyingAt !== null;
  const tint: Tint = { ...rootTint };
  const idleAt = idleClock(l, now);
  const windup = l.windupAt !== null;
  const windupOf = (x: { windup?: Clip; windupB?: Clip }) => (l.alt && x.windupB ? x.windupB : x.windup);
  const attackOf = (x: { attack?: Clip; attackB?: Clip }) => (l.actB && x.attackB ? x.attackB : x.attack);
  g.save();

  // enter: the death wins over the entrance; a stunned enemy leans over once neither plays
  const enterPivot = rig.enterPivot ?? rig.pivot;
  const enter = dying ? run(rig.die, since(l.dyingAt, now), speed) : run(rig.enter, since(l.enterAt, now), speed);
  if (enter) apply(g, enter, enterPivot, size, tint);
  else if (l.stunned) apply(g, { ...REST, rot: STUN_TILT }, enterPivot, size, tint);

  // all: the wind-up wins over the last attack
  apply(g, windup ? run(windupOf(rig), since(l.windupAt, now), speed) : run(attackOf(rig), since(l.actAt, now), speed), rig.pivot, size, tint);

  // idle: stops while dying, for reduced motion, and holds still (paused) while stunned
  if (!dying && !still) apply(g, run(rig.idle, idleAt, 1), rig.pivot, size, tint);

  for (const part of rig.parts) {
    g.save();
    const t = { ...tint };
    // a part's death replaces its idle loop; every part with an idle loop stops when the figure dies
    const partPose = dying ? run(part.die, since(l.dyingAt, now), speed) : !still ? run(part.idle, idleAt, 1) : null;
    apply(g, partPose, part.pivot, size, t);
    apply(g, run(part.hurt, since(l.hurtAt, now), speed), part.pivot, size, t);
    const act = windup ? run(windupOf(part), since(l.windupAt, now), speed) : run(attackOf(part), since(l.actAt, now), speed);
    apply(g, act, part.pivot, size, t);
    // a static glow shows when no move of the part's own animates it
    if (!act && part.glow?.radius) t.glow = Math.max(t.glow, part.glow.radius);
    if (silhouette) drawPart(g, part.art, size, px, { o: t.o, b: 1, glow: 0, gray: 0 }, tone, null);
    else drawPart(g, part.art, size, px, t, tone, part.glow ? (l.chilled ? chilled(part.glow.color) : part.glow.color) : null);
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
  const tint: Tint = { o: 1, b: 1, glow: 0, gray: 0 };

  g.save();
  // root: the flinch
  apply(g, run(rig.hurt, since(l.hurtAt, now), speed), rig.hurtPivot, size, tint);

  if (l.elite) {
    const edge = l.chilled ? chilled(ELITE_EDGE) : ELITE_EDGE;
    for (const [dx, dy] of ELITE_OFFSETS) {
      g.save();
      g.translate(dx, dy);
      drawBody(g, l, now, px, still, edge, { ...tint, o: tint.o * ELITE_ALPHA }, true);
      g.restore();
    }
  }
  drawBody(g, l, now, px, still, l.chilled ? 'chill' : 'plain', tint, false);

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
