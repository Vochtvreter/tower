/**
 * Enemies drawn on a canvas from loose parts: the `FoeRig` shape (the layers the CSS
 * enemies had), playing a rig's clips and drawing it.
 */

import { playAll, REST } from './anim';
import type { Clip, Pivot, Pose } from './anim';
import { bitmap, cellFor, chilled, glowBitmap, gridOf, PAD } from './bitmaps';
import type { Tone } from './bitmaps';
import type { FoeStatus } from './effects';

/**
 * A figure drawn on a canvas from loose parts, each moving about its own
 * pivot. The layers are the ones the enemies had when they were DOM parts
 * moved by CSS (the right-hand column names those elements), so each layer
 * carries one kind of motion:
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
export type { Pivot };
export type Slot = Clip | Clip[];

export interface RigPart {
  /** Sprite name (see ART in ui/sprites.ts). */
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
  /** Side of a square, or its width and height, design pixels. */
  size: number | [number, number];
  /** Each square: offset from `at` in design pixels, and colour. */
  squares: [number, number, string][];
  clip: Clip;
}

export interface FoeRig {
  /** Back to front, as FOE_PARTS in ui/sprites.ts. */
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

/** Tilt of a stunned enemy, degrees: knocked askew. */
const STUN_TILT = 7;

/**
 * What a figure is doing: when each move started (performance.now() times),
 * which form of attack, and how its idle clock stands. The UI fills this in
 * from what the simulation reports; drawing only reads it.
 */
export interface FoeLook {
  rig: FoeRig;
  /** Enemy type id (slime, bat...): some effects sit differently on some enemies. */
  type: string;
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
  /** The tainted are drawn dark and violet, with a violet outline. Missing on any other. */
  tainted?: boolean;
  /** Slowed by frost: drawn in the frost tone (`.chilled`). */
  chilled: boolean;
  /**
   * The furthest its attack may carry it toward the climber, as a share of
   * its box: a lunge that would go further stops there, at the climber's
   * front, instead of landing on top of it. Unset: as the clip says.
   */
  reach?: number;
  /** What is being done to it, for the effects drawn on it (ice, flames, stars...). */
  status: FoeStatus;
  /** When the ice formed round it. */
  frozenAt: number | null;
  /** Idle loops pause while stunned: total time spent paused, and when the current pause began. */
  pausedFor: number;
  pausedSince: number | null;
}

/** The moment a move started, in seconds before `now`. */
export const since = (at: number | null, now: number) => (at === null ? null : (now - at) / 1000);

export function run(c: Slot | undefined, elapsed: number | null, speed: number): Pose | null {
  return c && elapsed !== null ? playAll(c, elapsed, speed) : null;
}

export function newLook(rig: FoeRig, size: number, now: number, type = ''): FoeLook {
  return { rig, type, size, speed: 1, enterAt: now, actAt: null, actB: false, windupAt: null, alt: false, hurtAt: null, dyingAt: null, stunned: false, elite: false, chilled: false, status: { stunned: false, frozen: false, slowed: false, burning: false, wounded: false }, frozenAt: null, pausedFor: 0, pausedSince: null };
}

/** Seconds of idle motion so far: wall time since the entrance, less any time stunned. */
function idleClock(l: FoeLook, now: number): number {
  const paused = l.pausedFor + (l.pausedSince !== null ? now - l.pausedSince : 0);
  return (now - l.enterAt - paused) / 1000;
}

/** Filters and opacity carried down the layers: opacity and brightness multiply, glow and grayscale take the strongest. */
export interface Tint {
  o: number;
  b: number;
  glow: number;
  gray: number;
  /** Colour of the glow, when a layer above gave one. */
  glowColor?: string;
}

/** Apply one layer's pose about its pivot, the way a CSS transform with transform-origin does. */
export function apply(g: CanvasRenderingContext2D, p: Pose | null, pivot: Pivot, size: number, tint: Tint) {
  if (!p) return;
  const at = p.pivot ?? pivot;
  const ox = at[0] * size;
  const oy = at[1] * size;
  g.translate(ox + p.x * size, oy + p.y * size);
  if (p.scaleFirst && (p.sx !== 1 || p.sy !== 1)) g.scale(p.sx, p.sy);
  if (p.rot) g.rotate((p.rot * Math.PI) / 180);
  if (p.skew) g.transform(1, 0, Math.tan((p.skew * Math.PI) / 180), 1, 0, 0);
  if (!p.scaleFirst && (p.sx !== 1 || p.sy !== 1)) g.scale(p.sx, p.sy);
  g.translate(-ox, -oy);
  tint.o *= p.o;
  tint.b *= p.b;
  if (p.glow > tint.glow) {
    tint.glow = p.glow;
    if (p.glowColor) tint.glowColor = p.glowColor;
  }
  tint.gray = Math.max(tint.gray, p.gray);
}

/**
 * Draw one part image with its filters, the way CSS filter does it:
 * brightness above one adds the image onto itself, below one lays its black
 * silhouette over it; grayscale lays the gray version over it; a glow is the
 * canvas shadow (a drop-shadow with no offset).
 */
export function drawPart(g: CanvasRenderingContext2D, art: string, size: number, px: number, tint: Tint, tone: Tone, glow: string | null, ink?: string) {
  const o = Math.min(1, tint.o);
  if (o <= 0) return;
  const glowColor = tint.glowColor ?? glow;
  const cell = cellFor(art, size * px);
  const img = bitmap(art, cell, tone, ink);
  // The image has a margin of PAD cells all round; the art's own grid fills `size`.
  const m = (PAD * size) / gridOf(art);
  const blit = (im: CanvasImageSource) => g.drawImage(im, -m, -m, size + 2 * m, size + 2 * m);
  g.globalAlpha = o;
  if (glowColor && tint.glow > 0.1) {
    // The glow is baked (see glowBitmap): a CSS drop-shadow of this radius in design pixels, measured
    // in the image's own pixels, so it scales with the sprite like the rest of it.
    const perImagePx = size / (gridOf(art) * cell);
    const sigma = Math.max(1, Math.round(tint.glow / perImagePx));
    const glowImg = glowBitmap(art, cell, tone, ink ?? '#ffffff', glowColor, sigma);
    const e = glowImg.margin * perImagePx;
    g.drawImage(glowImg.img, -m - e, -m - e, size + 2 * (m + e), size + 2 * (m + e));
  }
  blit(img);
  if (tint.gray > 0.01 && tone !== 'gray' && tone !== 'chill-gray' && !tone.startsWith('#') && !tone.startsWith('rgb')) {
    g.globalAlpha = o * Math.min(1, tint.gray);
    blit(bitmap(art, cell, tone === 'chill' ? 'chill-gray' : 'gray', ink));
  }
  let extra = tint.b - 1;
  if (extra > 0.01) {
    g.globalCompositeOperation = 'lighter';
    while (extra > 0.01) {
      g.globalAlpha = o * Math.min(1, extra);
      blit(img);
      extra -= 1;
    }
    g.globalCompositeOperation = 'source-over';
  } else if (extra < -0.01) {
    g.globalAlpha = o * Math.min(1, -extra);
    blit(bitmap(art, cell, '#000000', ink));
  }
  g.globalAlpha = 1;
}

/** Paint little squares (CSS box-shadow copies of one box) around a point, under one pose: the drops off a slime, sparks off steel. */
export function drawBits(g: CanvasRenderingContext2D, bits: Bits, pose: Pose, size: number, alpha: number, tone: Tone) {
  if (pose.o * alpha <= 0) return;
  const [w, h] = typeof bits.size === 'number' ? [bits.size, bits.size] : bits.size;
  g.save();
  // the box's centre, moved by the pose, is where every copy is measured from
  g.translate(bits.at[0] * size + w / 2 + pose.x, bits.at[1] * size + h / 2 + pose.y);
  if (pose.rot) g.rotate((pose.rot * Math.PI) / 180);
  g.scale(pose.sx, pose.sy);
  g.globalAlpha = Math.min(1, pose.o * alpha);
  for (const [dx, dy, color] of bits.squares) {
    g.fillStyle = tone === 'plain' ? color : chilled(color);
    g.fillRect(dx - w / 2, dy - h / 2, w, h);
  }
  g.restore();
}

/** The elite outline: what were three chained red CSS drop-shadows, drawn as offset silhouettes. */
const ELITE_EDGE = 'rgba(255, 93, 108, 1)';
const ELITE_ALPHA = 0.75;
/** The tainted's outline, in place of an elite's red. */
const TAINT_EDGE = 'rgba(176, 84, 255, 1)';
/** Frozen: a rim of frost round the silhouette, over any other outline. */
const ICE_EDGE = 'rgba(214, 242, 255, 1)';
/** Each chained drop-shadow (3px right, left and up) also shadows the ones before it, so the corners fill in too. */
export const EDGE_OFFSETS: [number, number][] = [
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
  let all = windup ? run(windupOf(rig), since(l.windupAt, now), speed) : run(attackOf(rig), since(l.actAt, now), speed);
  if (!windup && all && l.reach !== undefined && all.x < -l.reach) all = { ...all, x: -l.reach };
  apply(g, all, rig.pivot, size, tint);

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
export function drawFoe(g: CanvasRenderingContext2D, l: FoeLook, now: number, px: number, still: boolean, alpha = 1) {
  const { rig, size, speed } = l;
  const tint: Tint = { o: alpha, b: 1, glow: 0, gray: 0 };

  g.save();
  // root: the flinch
  apply(g, run(rig.hurt, since(l.hurtAt, now), speed), rig.hurtPivot, size, tint);

  // frozen: held still in the frost tone, with a rim of frost
  const frozen = l.status.frozen && l.dyingAt === null;
  const held = still || frozen;
  const chill = l.chilled || frozen;
  if (l.elite || l.tainted || frozen) {
    const own = frozen ? ICE_EDGE : l.tainted ? TAINT_EDGE : ELITE_EDGE;
    const edge = chill && !frozen ? chilled(own) : own;
    for (const [dx, dy] of EDGE_OFFSETS) {
      g.save();
      g.translate(dx, dy);
      drawBody(g, l, now, px, held, edge, { ...tint, o: tint.o * ELITE_ALPHA }, true);
      g.restore();
    }
  }
  drawBody(g, l, now, px, held, chill ? 'chill' : l.tainted ? 'taint' : 'plain', tint, false);

  // the drops thrown off a hit move with the flinch, not with the rest of the figure
  const bitsPose = rig.bits ? run(rig.bits.clip, since(l.hurtAt, now), speed) : null;
  if (rig.bits && bitsPose) drawBits(g, rig.bits, bitsPose, size, tint.o, chill ? 'chill' : 'plain');
  g.restore();
}
