/**
 * Enemies drawn on a canvas from loose parts: the `FoeRig` shape (the layers the CSS
 * enemies had), playing a rig's clips and drawing it.
 */

import { clip, playAll, REST } from './anim';
import type { Clip, Pivot, Pose } from './anim';
import { artBox, bakedRegion, cellFor, chilled, edgeBitmap, glowBitmap, gridOf, PAD, trimmed } from './bitmaps';
import type { ArtBox, BakedRegion, Tone } from './bitmaps';
import type { FoeStatus } from './effects';
import { foeFace, foeLook, SLIP } from './looks';
import { moonArt } from '../ui/lantern';
import { spriteArt } from '../ui/sprites';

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
  /** When its moon move began, and the pose it strikes for it (`moonPose`). Missing until it makes one. */
  moonAt?: number | null;
  moonClip?: Clip;
  /** The wind-up is for the second form (`.alt`). */
  alt: boolean;
  hurtAt: number | null;
  dyingAt: number | null;
  stunned: boolean;
  /** When a peel was thrown under its feet, and when it got up again: it lies where it fell in between (`slipPose`). Missing until it slips. */
  slipAt?: number | null;
  upAt?: number | null;
  /** Elites have a red outline (`.foe.elite`). */
  elite: boolean;
  /** The tainted are drawn dark and violet, with a violet outline. Missing on any other. */
  tainted?: boolean;
  /** Moon-touched, in a blood tower: drawn half red, with a dark red outline. Missing on any other. */
  moon?: boolean;
  /**
   * One of a pack standing behind the one in front (Blood Moon): it holds still between its own blows and flinches,
   * and at rest is drawn as one image baked with its outline (Blood Moon round 2, R12: a pack fight cost twice a pale
   * one a frame).
   */
  behind?: boolean;
  /** Slowed by frost: drawn in the frost tone (`.chilled`). */
  chilled: boolean;
  /**
   * How far left of its box's left edge its art may reach as it attacks, as
   * a share of the box (the climber's front): a lunge that would carry any
   * part of it further, a swinging claw or leg included, stops there instead
   * of landing on top of the climber (`attackShift`). Unset: as the clips say.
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
  const [dx, dy] = [ox + p.x * size, oy + p.y * size];
  if (dx !== 0 || dy !== 0) g.translate(dx, dy);
  if (p.scaleFirst && (p.sx !== 1 || p.sy !== 1)) g.scale(p.sx, p.sy);
  if (p.rot) g.rotate((p.rot * Math.PI) / 180);
  if (p.skew) g.transform(1, 0, Math.tan((p.skew * Math.PI) / 180), 1, 0, 0);
  if (!p.scaleFirst && (p.sx !== 1 || p.sy !== 1)) g.scale(p.sx, p.sy);
  if (ox !== 0 || oy !== 0) g.translate(-ox, -oy);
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
  const img = trimmed(art, cell, tone, ink);
  if (!img) return;
  // Only the art's own box is painted (see trimmed): it lies at box.x, box.y on the grid, which fills `size`.
  const k = size / gridOf(art);
  const box = artBox(art);
  const x = box.x * k;
  const y = box.y * k;
  const w = box.w * k;
  const h = box.h * k;
  const blit = (im: CanvasImageSource) => g.drawImage(im, x, y, w, h);
  g.globalAlpha = o;
  if (glowColor && tint.glow > 0.1) {
    // The glow is baked (see glowBitmap): a CSS drop-shadow of this radius in design pixels, measured
    // in the image's own pixels, so it scales with the sprite like the rest of it.
    const perImagePx = k / cell;
    const sigma = Math.max(1, Math.round(tint.glow / perImagePx));
    const glowImg = glowBitmap(art, cell, tone, ink ?? '#ffffff', glowColor, sigma);
    const e = glowImg.margin * perImagePx;
    g.drawImage(glowImg.img, x - e, y - e, w + 2 * e, h + 2 * e);
  }
  blit(img);
  if (tint.gray > 0.01 && tone !== 'gray' && tone !== 'chill-gray' && !tone.startsWith('#') && !tone.startsWith('rgb')) {
    g.globalAlpha = o * Math.min(1, tint.gray);
    blit(trimmed(art, cell, tone === 'chill' ? 'chill-gray' : 'gray', ink)!);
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
    blit(trimmed(art, cell, '#000000', ink)!);
  }
  g.globalAlpha = 1;
}

/**
 * Draw a part's outline: its silhouette in `color` at every one of
 * EDGE_OFFSETS (design pixels at the figure's own scale), each at `alpha`,
 * baked into one image (edgeBitmap), so an outlined figure costs one more
 * pass and not one an offset. `base` is the figure's own scale on the
 * canvas (`edgeBase`, taken before any part's pose): a part its pose
 * scales keeps an outline of the figure's width, as the offsets drawn under
 * the whole figure gave. A part's turn turns its outline with it, which a
 * few degrees of sway cannot show.
 */
export function drawEdge(g: CanvasRenderingContext2D, art: string, size: number, px: number, o: number, color: string, alpha: number, base: EdgeBase, rim?: string) {
  o = Math.min(1, o);
  if (o <= 0) return;
  const cell = cellFor(art, size * px);
  const t = g.getTransform();
  const imagePx = (cell * gridOf(art)) / size;
  const ix = imagePx * widened(base[0], Math.hypot(t.a, t.b));
  const iy = imagePx * widened(base[1], Math.hypot(t.c, t.d));
  const edge = edgeBitmap(art, cell, color, edgeOffsets(ix, iy), alpha, rim ? { color: rim, offsets: rimOffsets(ix, iy) } : undefined);
  if (!edge) return;
  const k = size / gridOf(art);
  g.globalAlpha = o;
  g.drawImage(edge.img, edge.x * k, edge.y * k, (edge.img.width / cell) * k, (edge.img.height / cell) * k);
  g.globalAlpha = 1;
}

/**
 * How many times wider than the figure's own an outline is painted at most. A part on its way through nothing (the
 * Spellwright turning on the spot as she wards, her spark going out under a storm) would else ask for one thousands of
 * pixels wide for a frame, or past what a canvas can be, which threw and lost the rest of that frame.
 */
const EDGE_WIDEN = 4;

/** How much wider an outline is painted for a part its pose draws at `scale`, so it shows as wide as the figure's at `base`. */
function widened(base: number, scale: number): number {
  return scale > 0 ? Math.min(EDGE_WIDEN, base / scale) : 1;
}

/** The scale of `g` across and down, where a figure's outline is measured from (see drawEdge). */
export type EdgeBase = [number, number];
export function edgeBase(g: CanvasRenderingContext2D): EdgeBase {
  const t = g.getTransform();
  return [Math.hypot(t.a, t.b), Math.hypot(t.c, t.d)];
}

const offsetsAt = new Map<string, [number, number][]>();
const rimsAt = new Map<string, [number, number][]>();

/** RIM_REACH design pixels each way, in whole image pixels (at least one). */
function rimOffsets(ix: number, iy: number): [number, number][] {
  const x = Math.max(1, Math.round(RIM_REACH * ix));
  const y = Math.max(1, Math.round(RIM_REACH * iy));
  const key = `${x},${y}`;
  let o = rimsAt.get(key);
  if (!o) {
    o = [[-x, 0], [0, -y], [-x, -y]];
    rimsAt.set(key, o);
  }
  return o;
}

/** EDGE_OFFSETS in whole image pixels, at `ix` and `iy` image pixels a design pixel across and down. */
function edgeOffsets(ix: number, iy: number): [number, number][] {
  // rounded away from zero both ways, so left and right stay the same width
  const whole = (v: number, k: number) => Math.sign(v) * Math.round(Math.abs(v * k));
  const key = `${whole(EDGE_REACH, ix)},${whole(EDGE_REACH, iy)}`;
  let o = offsetsAt.get(key);
  if (!o) {
    o = EDGE_OFFSETS.map(([dx, dy]) => [whole(dx, ix), whole(dy, iy)]);
    offsetsAt.set(key, o);
  }
  return o;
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

/** The elite outline: what were three chained red CSS drop-shadows, drawn as offset silhouettes baked into one image a part (drawEdge). */
const ELITE_EDGE = 'rgba(255, 93, 108, 1)';
const ELITE_ALPHA = 0.75;
/** The tainted's outline, in place of an elite's red. */
const TAINT_EDGE = 'rgba(176, 84, 255, 1)';
/** The moon-touched's outline (an elite's red stays brighter). */
const MOON_EDGE = 'rgba(160, 22, 44, 1)';
/**
 * Inside it, a thin rim of moonlight on the side of the figure that faces the shaft (up and to the left, where
 * `.moonlight` falls from): the design page's "the red on its body is light, not paint". Baked into the outline's
 * image, so it costs no draw. It ran pale all the way round while the monsters were painted red (round 2, O2).
 */
const MOON_RIM = 'rgba(255, 96, 112, 1)';
/** How far the moon rim reaches past the figure's own edge, design pixels. */
const RIM_REACH = 1;
/** Frozen: a rim of frost round the silhouette, over any other outline. */
const ICE_EDGE = 'rgba(214, 242, 255, 1)';
/** How far the outline reaches, design pixels: every offset is this, nothing or minus this. */
const EDGE_REACH = 3;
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
 * own moves. `tone` recolours the parts (see bitmaps.ts); given an `edge`
 * colour, each part's outline is drawn instead (drawEdge), with no glow and
 * no light.
 */
function drawBody(g: CanvasRenderingContext2D, l: FoeLook, now: number, px: number, still: boolean, tone: Tone, rootTint: Tint, edge: string | null, mode: 'live' | 'parts' | 'held' = 'live'): boolean {
  const { rig, size, speed } = l;
  const dying = l.dyingAt !== null;
  const tint: Tint = { ...rootTint };
  const idleAt = idleClock(l, now);
  const windup = l.windupAt !== null;
  const windupOf = (x: { windup?: Clip; windupB?: Clip }) => (l.alt && x.windupB ? x.windupB : x.windup);
  const base = edgeBase(g);
  const attackOf = (x: { attack?: Clip; attackB?: Clip }) => (l.actB && x.attackB ? x.attackB : x.attack);
  g.save();

  // enter: the death wins over the entrance; a stunned enemy leans over once neither plays (one that slipped does more, below)
  const { enter, enterPivot, slip, flat } = mode === 'parts' ? AT_REST : wholePose(l, now);
  if (enter) apply(g, enter, enterPivot, size, tint);
  else if (l.stunned && !slip && mode !== 'parts') apply(g, { ...REST, rot: STUN_TILT }, enterPivot, size, tint);

  // all: the wind-up wins over the last attack
  let all = mode === 'parts' ? null : windup ? run(windupOf(rig), since(l.windupAt, now), speed) : run(attackOf(rig), since(l.actAt, now), speed);
  if (mode !== 'parts' && !windup && l.reach !== undefined && l.actAt !== null) {
    const x = attackShift(rig, l.actB, (since(l.actAt, now) ?? 0) * speed, all?.x ?? 0, l.reach);
    if (x !== (all?.x ?? 0)) all = { ...(all ?? REST), x };
  }
  apply(g, all, rig.pivot, size, tint);
  // slipped on a peel, it goes right over, wherever its lunge (or its way in) has it
  apply(g, slip, rig.pivot, size, tint);
  // its moon move's pose, over whatever else it is doing
  if (mode !== 'parts' && !dying && l.moonClip && l.moonAt != null) apply(g, run(l.moonClip, since(l.moonAt, now), speed), rig.pivot, size, tint);

  // idle: stops while dying, for reduced motion, and holds still (paused) while stunned
  if (!dying && !still) apply(g, run(rig.idle, idleAt, 1), rig.pivot, size, tint);

  // held, with its parts at rest and nothing lighting it: the parts, outline and all, as one image under the moves of
  // the whole figure (its flinch, entrance, attack and wind-up are transforms of it)
  if (mode === 'held') {
    const plain = tint.b >= 1 && tint.glow === 0 && tint.gray === 0;
    if (plain) drawHeld(g, l, now, px, tone, edge, tint);
    g.restore();
    return plain;
  }

  // the part custard sits on, if it has any in its eyes
  const face = l.status.creamed && !edge ? `${l.type}${foeFace(l.type).part}` : null;
  const last = rig.parts[rig.parts.length - 1];
  for (const part of rig.parts) {
    const t = { ...tint };
    // a part's death replaces its idle loop; every part with an idle loop stops when the figure dies
    const partPose = dying ? (flat ? null : run(part.die, since(l.dyingAt, now), speed)) : !still ? run(part.idle, idleAt, 1) : null;
    const hurt = run(part.hurt, since(l.hurtAt, now), speed);
    const act = windup ? run(windupOf(part), since(l.windupAt, now), speed) : run(attackOf(part), since(l.actAt, now), speed);
    // nothing to put back after a part that nothing moves, nor after the last: the figure's own restore is next
    // (custard is drawn from its part's own place)
    const moved = part !== last && (partPose || hurt || act || part.art === face);
    if (moved) g.save();
    apply(g, partPose, part.pivot, size, t);
    apply(g, hurt, part.pivot, size, t);
    apply(g, act, part.pivot, size, t);
    // a static glow shows when no move of the part's own animates it
    if (!act && part.glow?.radius) t.glow = Math.max(t.glow, part.glow.radius);
    // a moon-touched monster's parts carry its crest of spines
    const art = l.moon ? moonArt(part.art) : part.art;
    // The outline of a falling one shrinks with it, so its fall is drawn from the images of the fight, and fades ahead
    // of the body, which it would else shine through.
    if (edge) drawEdge(g, art, size, px, dying ? t.o * t.o : t.o, edge, ELITE_ALPHA, dying ? edgeBase(g) : base, edge === MOON_EDGE ? MOON_RIM : undefined);
    else drawPart(g, art, size, px, t, tone, part.glow ? (l.chilled ? chilled(part.glow.color) : part.glow.color) : null);
    if (part.art === face) drawCream(g, l, px, t);
    if (moved) g.restore();
  }
  g.restore();
  return true;
}

/** What the whole figure is doing, its own moves aside: coming in or falling (`enter`, about `enterPivot`), and how far down a peel has it (`slip`). */
interface WholePose {
  enter: Pose | null;
  enterPivot: Pivot;
  slip: Pose | null;
  /** It was felled while it lay on its back, so it ends there, not on its feet: its parts do not play their own deaths. */
  flat: boolean;
}
const AT_REST: WholePose = { enter: null, enterPivot: [0.5, 0.5], slip: null, flat: false };
export function wholePose(l: FoeLook, now: number): WholePose {
  const { rig, speed } = l;
  const dying = l.dyingAt !== null;
  const slip = slipPose(l, now);
  const flat = dying && slip !== null && l.upAt == null;
  return {
    enter: dying ? run(flat ? slipClips(l).end : rig.die, since(l.dyingAt, now), speed) : comingIn(l, now),
    enterPivot: flat ? floorOf(l) : (rig.enterPivot ?? rig.pivot),
    slip,
    flat,
  };
}

/**
 * The way in, which lets go of a figure that slips as it comes, as its feet go from under it, and for good: a mummy still
 * turning up on to its feet would be turned over by the slip as well, on to its head.
 */
function comingIn(l: FoeLook, now: number): Pose | null {
  const pose = run(l.rig.enter, since(l.enterAt, now), l.speed);
  if (!pose || l.slipAt == null) return pose;
  const off = (since(l.slipAt, now)! * l.speed - SLIP_WAIT) / (SLIP_LANDS - SLIP_WAIT);
  if (off <= 0) return pose;
  if (off >= 1) return null;
  const to = (from: number, rest: number) => from + (rest - from) * off;
  return { ...pose, x: to(pose.x, 0), y: to(pose.y, 0), rot: to(pose.rot, 0), skew: to(pose.skew, 0), sx: to(pose.sx, 1), sy: to(pose.sy, 1), o: to(pose.o, 1), b: to(pose.b, 1), glow: to(pose.glow, 0), gray: to(pose.gray, 0) };
}

/** Custard on its face, in the monster's own pixels, going where the part it landed on goes. */
function drawCream(g: CanvasRenderingContext2D, l: FoeLook, px: number, tint: Tint) {
  const { part, at } = foeFace(l.type);
  const s = (l.size * gridOf('cream')) / gridOf(`${l.type}${part}`);
  g.translate(at[0] * l.size - s / 2, at[1] * l.size - s / 2);
  drawPart(g, 'cream', s, px, { ...tint, glow: 0 }, 'plain', null);
}

/* ------------------------------------------------------------------ */
/* Slipped on a peel                                                    */
/* ------------------------------------------------------------------ */
/** Seconds (at speed 1) from the peel being thrown, when the enemy counts as down, to its feet going from under it, and to its landing. */
const SLIP_WAIT = 0.24;
export const SLIP_LANDS = SLIP_WAIT + 0.24;

/** How a figure lies once it has slipped, as a pose about the middle of its box, with where its top and its face are then (shares of the box). */
export interface Lying {
  rot: number;
  x: number;
  y: number;
  top: number;
  face: [number, number];
}

const RECT = /M(-?[\d.]+) (-?[\d.]+)h([\d.]+)v([\d.]+)/g;
const lyings = new Map<string, Lying>();

/**
 * How a type of enemy lies at a size: turned over by its look's `slip`, let down on to the floor (from the air, for one
 * that flies) and kept in the middle of its own space, whatever its shape. Measured once from its art.
 */
export function lying(rig: FoeRig, type: string, size: number): Lying {
  const key = `${type}|${size}`;
  let at = lyings.get(key);
  if (!at) {
    const look = foeLook(type);
    const rot = look.slip ?? SLIP;
    const [cos, sin] = [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)];
    // a point of the box, turned about its middle
    const turn = (x: number, y: number): [number, number] => [(x - 0.5) * cos - (y - 0.5) * sin, (x - 0.5) * sin + (y - 0.5) * cos];
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const part of rig.parts) {
      const art = spriteArt(part.art);
      for (const [, path] of art.layers)
        for (const m of path.matchAll(RECT)) {
          const [ax, ay, w, h] = [+m[1] / art.size, +m[2] / art.size, +m[3] / art.size, +m[4] / art.size];
          for (const [cx, cy] of [[ax, ay], [ax + w, ay], [ax, ay + h], [ax + w, ay + h]]) {
            const [tx, ty] = turn(cx, cy);
            [x0, x1, y0, y1] = [Math.min(x0, tx), Math.max(x1, tx), Math.min(y0, ty), Math.max(y1, ty)];
          }
        }
    }
    const x = -(x0 + x1) / 2;
    const y = 0.5 + (look.lift ?? 0) / size - y1;
    const [fx, fy] = turn(...foeFace(type).at);
    at = { rot, x, y, top: 0.5 + y + y0, face: [0.5 + x + fx, 0.5 + y + fy] };
    lyings.set(key, at);
  }
  return at;
}

/** The floor under a figure, as a pivot of its box: lower than the box for one that flies. */
function floorOf(l: FoeLook): Pivot {
  return [0.5, 1 + (foeLook(l.type).lift ?? 0) / l.size];
}

/** The moves of a figure that slips: going down, getting up, and its end when it is felled lying there. */
interface Slip {
  fall: Clip;
  rise: Clip;
  end: Clip;
}
const slips = new Map<string, Slip>();
/** Where a slip has the figure now, or null once it is up again (or never slipped). It stands its ground until the peel gets there. */
function slipPose(l: FoeLook, now: number): Pose | null {
  if (l.slipAt == null) return null;
  const { fall, rise } = slipClips(l);
  return l.upAt != null ? run(rise, since(l.upAt, now), l.speed) : (run(fall, since(l.slipAt, now), l.speed) ?? REST);
}

/** Its feet shoot out from under it, it lands and bounces once, and lies there; and scrambles up again, or goes out flat on its back, as long as its own death takes. */
function slipClips(l: FoeLook): Slip {
  const key = `${l.type}|${l.size}`;
  let c = slips.get(key);
  if (!c) {
    const { x, y, rot } = lying(l.rig, l.type, l.size);
    const pivot: Pivot = [0.5, 0.5];
    c = {
      fall: clip(0.4, 'ease-out', [[0, { rot: 0, ease: 'linear' }], [0.35, { x: x * 0.5 - 0.06, y: y * 0.4 - 0.16, rot: rot * 0.6, ease: 'ease-in' }], [0.6, { x, y, rot: rot * 1.05 }], [0.78, { x, y: y - 0.07, rot: rot * 0.97, ease: 'ease-in' }], [1, { x, y, rot }]], { hold: true, delay: SLIP_WAIT, pivot }),
      rise: clip(0.26, 'ease-out', [[0, { x, y, rot, ease: 'ease-in' }], [0.55, { x: x * 0.3, y: Math.min(y * 0.3, 0) - 0.1, rot: rot * 0.25 }], [0.8, { rot: -5, sy: 0.96 }], [1, { rot: 0 }]], { pivot }),
      end: clip(l.rig.die?.dur ?? 0.6, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.2, { b: 1.2 }], [0.6, { o: 1, sx: 1, sy: 1 }], [1, { b: 0.8, sx: 1.12, sy: 0.22, o: 0 }]], { hold: true }),
    };
    slips.set(key, c);
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* How far an attack reaches                                            */
/* ------------------------------------------------------------------ */
/** A 2D transform worked out as the canvas does it, for measuring a pose without drawing it. */
class Affine {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;
  translate(x: number, y: number) {
    this.e += this.a * x + this.c * y;
    this.f += this.b * x + this.d * y;
  }
  scale(x: number, y: number) {
    this.a *= x;
    this.b *= x;
    this.c *= y;
    this.d *= y;
  }
  rotate(r: number) {
    const [cos, sin, a, b, c, d] = [Math.cos(r), Math.sin(r), this.a, this.b, this.c, this.d];
    this.a = a * cos + c * sin;
    this.b = b * cos + d * sin;
    this.c = c * cos - a * sin;
    this.d = d * cos - b * sin;
  }
  transform(a2: number, b2: number, c2: number, d2: number, e2: number, f2: number) {
    const { a, b, c, d, e, f } = this;
    this.a = a * a2 + c * b2;
    this.b = b * a2 + d * b2;
    this.c = a * c2 + c * d2;
    this.d = b * c2 + d * d2;
    this.e = a * e2 + c * f2 + e;
    this.f = b * e2 + d * f2 + f;
  }
}

/** Steps a second at which an attack's reach is measured. */
const REACH_STEPS = 120;
const reachTables = new WeakMap<FoeRig, [number[], number[]]>();

/**
 * The leftmost point of a figure's art, as a share of its box, `t` seconds
 * (at speed 1) into its attack (`b`: the second form), with its body's own
 * lunge left out: each part's art box, turned and moved by the attack's pose
 * of the whole figure (less its x) and its own attack pose.
 */
export function attackLeftmost(rig: FoeRig, b: boolean, t: number): number {
  const pick = (x: { attack?: Clip; attackB?: Clip }) => (b && x.attackB ? x.attackB : x.attack);
  const tint: Tint = { o: 1, b: 1, glow: 0, gray: 0 };
  const allPose = run(pick(rig), t, 1);
  let left = Infinity;
  for (const part of rig.parts) {
    const m = new Affine();
    const g = m as unknown as CanvasRenderingContext2D;
    if (allPose) apply(g, { ...allPose, x: 0 }, rig.pivot, 1, tint);
    apply(g, run(pick(part), t, 1), part.pivot, 1, tint);
    const box = artBox(part.art);
    if (box.w === 0) continue;
    const grid = gridOf(part.art);
    // the art itself, without the image's empty margin
    const [x0, y0, x1, y1] = [(box.x + PAD) / grid, (box.y + PAD) / grid, (box.x + box.w - PAD) / grid, (box.y + box.h - PAD) / grid];
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) left = Math.min(left, m.a * x + m.c * y + m.e);
  }
  return left;
}

/** The longest any of an attack's clips runs, seconds at speed 1. */
function attackLength(rig: FoeRig, b: boolean): number {
  const pick = (x: { attack?: Clip; attackB?: Clip }) => (b && x.attackB ? x.attackB : x.attack);
  const len = (c?: Clip) => (c ? (c.delay ?? 0) + c.dur : 0);
  return Math.max(len(pick(rig)), ...rig.parts.map((p) => len(pick(p))));
}

/** attackLeftmost measured once a step through each form of a rig's attack. */
function reachTable(rig: FoeRig, b: boolean): number[] {
  let t = reachTables.get(rig);
  if (!t) {
    const table = (form: boolean) => Array.from({ length: Math.ceil(attackLength(rig, form) * REACH_STEPS) + 1 }, (_, i) => attackLeftmost(rig, form, i / REACH_STEPS));
    t = [table(false), table(true)];
    reachTables.set(rig, t);
  }
  return t[b ? 1 : 0];
}

/**
 * The x of an attacking figure's whole-body pose (`x`, a share of its box)
 * that keeps every part of its art right of `reach` (see FoeLook.reach),
 * `t` seconds into its attack at speed 1: its lunge as written, or short of
 * it when a part would otherwise land past the climber's front.
 */
export function attackShift(rig: FoeRig, b: boolean, t: number, x: number, reach: number): number {
  const table = reachTable(rig, b);
  // over once its last clip ends
  if (t * REACH_STEPS > table.length) return x;
  // the nearest steps either side, the one reaching further
  const i = Math.max(0, Math.min(table.length - 1, Math.floor(t * REACH_STEPS)));
  const j = Math.min(table.length - 1, i + 1);
  const left = Math.min(table[i], table[j]);
  return Math.max(x, reach - left);
}

/** Whether a clip (or any of a slot's) is still playing `t` seconds after it started. */
function playing(c: Slot | undefined, t: number | null, speed: number): boolean {
  if (!c || t === null) return false;
  return (Array.isArray(c) ? c : [c]).some((x) => x.loop || t * (x.scaled ? speed : 1) < x.delay + x.dur);
}

/** A figure whose parts have no move of their own playing (flinch, attack, wind-up), alive: it can be drawn baked. */
function partsAtRest(l: FoeLook, now: number): boolean {
  if (l.dyingAt !== null) return false;
  const { rig, speed } = l;
  const act = since(l.actAt, now);
  const hurt = since(l.hurtAt, now);
  const wind = since(l.windupAt, now);
  const attack = (x: { attack?: Clip; attackB?: Clip }) => (l.actB && x.attackB ? x.attackB : x.attack);
  const windupOf = (x: { windup?: Clip; windupB?: Clip }) => (l.alt && x.windupB ? x.windupB : x.windup);
  return !rig.parts.some((p) => playing(p.hurt, hurt, speed) || (l.windupAt !== null ? playing(windupOf(p), wind, speed) : playing(attack(p), act, speed)));
}

/** Room round a held figure's box in its baked image, as a share of its size: its outline, glows and parts past the box. */
const HELD_MARGIN = 0.3;

/**
 * The rest pose's actual painted rectangle, inside the old padded square.
 * Parts have no local transforms in this pose, so their trimmed images and
 * cached glow/outline extents give exact conservative bounds without reading
 * pixels back from the GPU. Keep the old image's subpixel phase when cropping.
 */
function heldBox(l: FoeLook, px: number, tone: Tone, edge: string | null): ArtBox {
  const m = l.size * HELD_MARGIN;
  const side = Math.ceil((l.size + 2 * m) * px);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const include = (x: number, y: number, w: number, h: number) => {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h);
  };
  for (const part of l.rig.parts) {
    const art = l.moon ? moonArt(part.art) : part.art;
    const box = artBox(art);
    if (!box.w) continue;
    const grid = gridOf(art);
    const k = l.size / grid;
    const cell = cellFor(art, l.size * px);
    if (edge) {
      const imagePx = cell * grid / l.size;
      const offsets = edgeOffsets(imagePx, imagePx);
      const outline = edgeBitmap(art, cell, edge, offsets, ELITE_ALPHA, edge === MOON_EDGE ? { color: MOON_RIM, offsets: rimOffsets(imagePx, imagePx) } : undefined);
      if (outline) include(outline.x * k, outline.y * k, outline.img.width / cell * k, outline.img.height / cell * k);
    } else {
      const x = box.x * k, y = box.y * k, w = box.w * k, h = box.h * k;
      include(x, y, w, h);
      const radius = part.glow?.radius ?? 0;
      if (part.glow && radius > 0.1) {
        const perImagePx = k / cell;
        const sigma = Math.max(1, Math.round(radius / perImagePx));
        const color = l.chilled ? chilled(part.glow.color) : part.glow.color;
        const margin = glowBitmap(art, cell, tone, '#ffffff', color, sigma).margin * perImagePx;
        include(x - margin, y - margin, w + 2 * margin, h + 2 * margin);
      }
    }
  }
  if (!Number.isFinite(x0)) return { x: 0, y: 0, w: 1, h: 1 };
  const x = Math.max(0, Math.floor((x0 + m) * px));
  const y = Math.max(0, Math.floor((y0 + m) * px));
  const right = Math.min(side, Math.ceil((x1 + m) * px));
  const bottom = Math.min(side, Math.ceil((y1 + m) * px));
  return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) };
}

/** A figure held still with its parts at rest, drawn from an image of its outline and one of its body, each painted once a size, look and sharpness. */
function drawHeld(g: CanvasRenderingContext2D, l: FoeLook, now: number, px: number, tone: Tone, edge: string | null, tint: Tint) {
  const alpha = Math.min(1, tint.o);
  if (alpha <= 0) return;
  const m = l.size * HELD_MARGIN;
  const key = `held:${l.type}${l.moon ? ':moon' : ''}${l.chilled ? ':chilled' : ''}:${l.size}:${px.toFixed(3)}`;
  const rest: Tint = { o: 1, b: 1, glow: 0, gray: 0 };
  // its parts at rest, without the moves of the whole figure (drawn as transforms of the images)
  const still: FoeLook = { ...l, actAt: null, hurtAt: null, windupAt: null, dyingAt: null };
  const paint = (paintEdge: string | null, paintTone: Tone) => (b: CanvasRenderingContext2D, box: ArtBox) => {
    b.setTransform(px, 0, 0, px, m * px - box.x, m * px - box.y);
    drawBody(b, still, now, px, true, paintTone, rest, paintEdge, 'parts');
  };
  const at = ({ img, x, y }: BakedRegion) => g.drawImage(img, -m + x / px, -m + y / px, img.width / px, img.height / px);
  g.globalAlpha = alpha;
  if (edge) at(bakedRegion(`${key}:edge:${edge}`, () => heldBox(l, px, 'plain', edge), paint(edge, 'plain')));
  const body = bakedRegion(`${key}:${tone}`, () => heldBox(l, px, tone, null), paint(null, tone));
  at(body);
  // a flash brightens the body as drawPart does, by adding it again
  let extra = tint.b - 1;
  if (extra > 0.01) {
    g.globalCompositeOperation = 'lighter';
    for (; extra > 0.01; extra -= 1) {
      g.globalAlpha = alpha * Math.min(1, extra);
      at(body);
    }
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
}

/**
 * Paint a figure. `g` must already map one unit to one design pixel with the
 * origin at the top-left of the figure's box; `px` is how many device pixels
 * one design pixel covers, which picks how sharp the part images are.
 * `still` stops the idle loops (reduced motion).
 */
export function drawFoe(g: CanvasRenderingContext2D, l: FoeLook, now: number, px: number, still: boolean, alpha = 1) {
  const { rig, size, speed } = l;
  // turned to stone (Petrify): drawn gray
  const tint: Tint = { o: alpha, b: 1, glow: 0, gray: l.status.stone && l.dyingAt === null ? 0.9 : 0 };

  g.save();
  // root: the flinch
  apply(g, run(rig.hurt, since(l.hurtAt, now), speed), rig.hurtPivot, size, tint);

  // frozen: held still in the frost tone, with a rim of frost; one of a pack behind the front holds still too
  const frozen = l.status.frozen && l.dyingAt === null;
  const held = still || frozen || !!l.behind;
  const chill = l.chilled || frozen;
  // A moon-touched one keeps its dark red outline when frozen (the frost tone and the crystals say frozen), and its
  // red half when only slowed (Blood Moon round 1, Ada: a frozen moon monster was a white silhouette).
  const moonOnly = l.moon && !l.elite && !l.tainted;
  const own = l.elite || l.tainted || l.moon || frozen ? (frozen && !moonOnly ? ICE_EDGE : l.tainted ? TAINT_EDGE : l.elite ? ELITE_EDGE : MOON_EDGE) : null;
  const edge = own && chill && !frozen ? chilled(own) : own;
  const tone = frozen || (chill && !moonOnly) ? 'chill' : l.tainted ? 'taint' : l.moon ? 'moon' : 'plain';
  // behind the front, its parts at rest: the whole figure, outline and all, as one image
  const baked = !!l.behind && partsAtRest(l, now) && drawBody(g, l, now, px, true, tone, tint, edge, 'held');
  if (!baked) {
    if (edge) drawBody(g, l, now, px, held, 'plain', tint, edge);
    drawBody(g, l, now, px, held, tone, tint, null);
  }

  // the drops thrown off a hit move with the flinch, not with the rest of the figure
  const bitsPose = rig.bits ? run(rig.bits.clip, since(l.hurtAt, now), speed) : null;
  if (rig.bits && bitsPose) drawBits(g, rig.bits, bitsPose, size, tint.o, chill ? 'chill' : 'plain');
  g.restore();
}
