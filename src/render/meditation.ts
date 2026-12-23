/**
 * The meditation scene: pixel art from src/ui/meditation/ painted every frame on one
 * small canvas, the climbers breathing and their ghosts acting out climbs.
 */

import type { ClassId } from '../game/types';
import clBase from '../ui/meditation/cl-base.png';
import clBubble from '../ui/meditation/cl-bubble.png';
import clFlower from '../ui/meditation/cl-flower.png';
import clFly from '../ui/meditation/cl-fly.png';
import clPuff from '../ui/meditation/cl-puff.png';
import clUpper from '../ui/meditation/cl-upper.png';
import dhBase from '../ui/meditation/dh-base.png';
import dhScarf from '../ui/meditation/dh-scarf.png';
import dhUpper from '../ui/meditation/dh-upper.png';
import knBase from '../ui/meditation/kn-base.png';
import knPlume from '../ui/meditation/kn-plume.png';
import knUpper from '../ui/meditation/kn-upper.png';
import scBeam from '../ui/meditation/sc-beam.png';
import scClouds from '../ui/meditation/sc-clouds.png';
import scFlame from '../ui/meditation/sc-flame.png';
import scFore from '../ui/meditation/sc-fore.png';
import scSky from '../ui/meditation/sc-sky.png';
import scSkyBlood from '../ui/meditation/sc-sky-blood.png';
import scTwinkleA from '../ui/meditation/sc-twinkle-a.png';
import scTwinkleB from '../ui/meditation/sc-twinkle-b.png';
import swBase from '../ui/meditation/sw-base.png';
import swBook from '../ui/meditation/sw-book.png';
import swTip from '../ui/meditation/sw-tip.png';
import swUpper from '../ui/meditation/sw-upper.png';
import { reducedMotion } from './loop';
import { img } from './images';

/**
 * The meditation screen's scene: the terrace on top of the Crooked Spire at
 * night, the climber sitting in the middle with closed eyes. It is pixel art
 * at one size (`ART_W` x `ART_H`), painted by scripts/meditation-art/ into
 * src/ui/meditation/, and drawn here every frame on one small canvas that the
 * page scales up without smoothing, so every loop moves in whole art pixels:
 * the climber breathing, the plume or hat tip in the wind, candles, fireflies,
 * twinkling stars, drifting clouds, the Beacon's sweep, a shooting star, for
 * the spellwright a floating book and circling runes, and for the clown a
 * butterfly on his nose and what his cushion has to say. While meditating,
 * motes rise from the climber's head and the glow deepens (and the clown nods
 * off).
 */

export const ART_W = 355;
export const ART_H = 200;

interface Figure {
  base: string;
  upper: string;
  /** The part that sways in the wind: four frames side by side. */
  sway: string;
  swaySeconds: number;
  /** What else it alone has about it (drawn by name in `paintMeditation`). */
  more?: string[];
  x: number;
  y: number;
  w: number;
  h: number;
  /** Glow colour, as r,g,b. */
  glow: string;
}

const FIGURES: Record<ClassId, Figure> = {
  knight: { base: knBase, upper: knUpper, sway: knPlume, swaySeconds: 2.8, x: 114, y: 76, w: 128, h: 116, glow: '255,184,74' },
  spellwright: { base: swBase, upper: swUpper, sway: swTip, swaySeconds: 3.6, more: [swBook], x: 114, y: 60, w: 128, h: 132, glow: '63,224,197' },
  hunter: { base: dhBase, upper: dhUpper, sway: dhScarf, swaySeconds: 3, x: 114, y: 60, w: 128, h: 132, glow: '255,233,168' },
  clown: { base: clBase, upper: clUpper, sway: clFlower, swaySeconds: 1.6, more: [clFly, clBubble, clPuff], x: 102, y: 54, w: 152, h: 140, glow: '255,111,181' },
};

/** Where the climber's head is in the art, for the motes of a meditation under way. */
export const HEAD: Record<ClassId, { x: number; y: number }> = { knight: { x: 177, y: 80 }, spellwright: { x: 177, y: 74 }, hunter: { x: 177, y: 72 }, clown: { x: 176, y: 68 } };

/** Candles on the terrace: the left of each flame, and its top. */
const FLAMES: [number, number, number][] = [
  [69, 170, 0.52],
  [77, 164, 0.6],
  [87, 173, 0.46],
  [263, 172, 0.58],
  [272, 165, 0.52],
  [281, 170, 0.64],
];

/** Fireflies: where each starts, its path (offsets in art pixels with opacity), seconds round, and a head start. */
type Path = [at: number, x: number, y: number, o: number][];
const PATH_A: Path = [[0, 0, 0, 0], [0.1, 3, -4, 1], [0.35, 7, -9, 1], [0.6, -2, -18, 0.3], [0.8, 2, -24, 1], [1, 5, -30, 0]];
const PATH_B: Path = [[0, 0, 0, 0], [0.12, -3, -3, 1], [0.4, -8, -7, 1], [0.55, -6, -12, 0.2], [0.7, -3, -21, 1], [1, -11, -33, 0]];
const PATH_C: Path = [[0, 0, 0, 0], [0.15, 4, -2, 0.9], [0.45, 10, -5, 0.2], [0.65, 12, -12, 1], [1, 16, -24, 0]];
const FIREFLIES: { x: number; y: number; path: Path; secs: number; delay: number; teal: boolean }[] = [
  { x: 74, y: 160, path: PATH_A, secs: 9, delay: 0, teal: false },
  { x: 95, y: 140, path: PATH_B, secs: 11, delay: 3, teal: true },
  { x: 265, y: 155, path: PATH_C, secs: 13, delay: 6, teal: false },
  { x: 285, y: 140, path: PATH_A, secs: 9, delay: 4.5, teal: true },
  { x: 50, y: 125, path: PATH_B, secs: 11, delay: 8, teal: false },
  { x: 245, y: 120, path: PATH_C, secs: 13, delay: 1.5, teal: true },
  { x: 155, y: 75, path: PATH_A, secs: 9, delay: 7, teal: false },
  { x: 215, y: 85, path: PATH_B, secs: 11, delay: 5, teal: false },
];


/** Start loading everything a climber of this class sits among, so the first frames are not empty (and nothing of another's, least of all a secret one's). */
export function preloadMeditation(classId: ClassId): void {
  const { base, upper, sway, more = [] } = FIGURES[classId];
  for (const src of [scSky, scSkyBlood, scClouds, scFore, scTwinkleA, scTwinkleB, scFlame, scBeam, base, upper, sway, ...more]) img(src);
}

function along(path: Path, p: number): [number, number, number] {
  for (let i = 1; i < path.length; i++) {
    const [b, bx, by, bo] = path[i];
    const [a, ax, ay, ao] = path[i - 1];
    if (p <= b) {
      const f = (p - a) / (b - a);
      return [ax + (bx - ax) * f, ay + (by - ay) * f, ao + (bo - ao) * f];
    }
  }
  const last = path[path.length - 1];
  return [last[1], last[2], last[3]];
}

function draw(ctx: CanvasRenderingContext2D, src: string, x: number, y: number) {
  const im = img(src);
  if (im) ctx.drawImage(im, Math.round(x), Math.round(y));
}

/** One frame of a sheet of `frames` side by side. */
function frame(ctx: CanvasRenderingContext2D, src: string, frames: number, i: number, x: number, y: number) {
  const im = img(src);
  if (!im) return;
  const w = im.naturalWidth / frames;
  ctx.drawImage(im, w * i, 0, w, im.naturalHeight, Math.round(x), Math.round(y), w, im.naturalHeight);
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rgb: string, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, halo: string, alpha: number) {
  if (alpha <= 0.02) return;
  ctx.globalAlpha = alpha * 0.35;
  ctx.fillStyle = halo;
  ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  ctx.globalAlpha = 1;
}

/** A step function of time: `n` evenly spaced values over `secs`. */
const stepOf = (t: number, secs: number, n: number) => Math.floor(((t % secs) / secs) * n) % n;

/**
 * Paint the scene at `seconds`. `deep` while a meditation is under way: the
 * glow deepens and motes rise from the climber's head.
 */
export function paintMeditation(ctx: CanvasRenderingContext2D, classId: ClassId, seconds: number, deep: boolean, moon = false): void {
  const t = reducedMotion() ? 0 : seconds;
  const fig = FIGURES[classId];
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, ART_W, ART_H);
  // once the climber has seen the Blood Moon rise, its moon is red here too (Blood Moon round 1, Pia)
  draw(ctx, moon ? scSkyBlood : scSky, 0, 0);

  // The Beacon's light sweeps one way, then the other.
  const beam = (phase: number) => {
    const p = ((t + phase) % 7) / 7;
    return p < 0.18 ? p / 0.18 : p < 0.34 ? 1 : p < 0.5 ? 1 - (p - 0.34) / 0.16 : 0;
  };
  const beamImg = img(scBeam);
  if (beamImg) {
    ctx.globalAlpha = Math.round(beam(0) * 6) / 6 * 0.85;
    ctx.drawImage(beamImg, 270, 72);
    ctx.save();
    ctx.globalAlpha = Math.round(beam(3.5) * 6) / 6 * 0.85;
    ctx.scale(-1, 1);
    ctx.drawImage(beamImg, -263, 72);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // Two sets of stars take turns to twinkle.
  const tw = (Math.cos(((t % 3.6) / 3.6) * Math.PI * 2) + 1) / 2;
  ctx.globalAlpha = 0.1 + 0.9 * Math.round(tw * 3) / 3;
  draw(ctx, scTwinkleA, 0, 0);
  ctx.globalAlpha = 0.1 + 0.9 * Math.round((1 - tw) * 3) / 3;
  draw(ctx, scTwinkleB, 0, 0);
  ctx.globalAlpha = 1;
  // Now and then a shooting star.
  const sp = ((t + 9) % 13) / 13;
  if (sp > 0.94) {
    const f = (sp - 0.94) / 0.06;
    const sx = 262 - 75 * f;
    const sy = 15 + 27 * f;
    for (let i = 0; i < 10; i++) {
      ctx.globalAlpha = (1 - f) * (1 - i / 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(sx + i), Math.round(sy - i * 0.36), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
  // Clouds drift right to left, round and round.
  const clouds = img(scClouds);
  if (clouds) {
    const x = -Math.floor(((t % 240) / 240) * clouds.naturalWidth);
    ctx.drawImage(clouds, x, 0);
    ctx.drawImage(clouds, x + clouds.naturalWidth, 0);
  }
  draw(ctx, scFore, 0, 0);

  // Candlelight, and the climber's own glow.
  const breathe = (Math.sin((t / 5.2) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
  glow(ctx, 178, fig.y + fig.h * 0.6, 75, 64, deep ? '255,240,200' : fig.glow, (deep ? 0.22 : 0.14) + 0.06 * breathe);
  for (const [x, y] of [FLAMES[1], FLAMES[4]]) glow(ctx, x + 3, y + 6, 26, 26, '255,184,74', 0.16 + 0.05 * Math.sin(t * 2.4 + x));
  for (const [x, y, secs] of FLAMES) frame(ctx, scFlame, 4, stepOf(t, secs, 4), x, y);

  // The climber: the lower half sits still, the upper half breathes a pixel, the plume or hat tip sways.
  const p = (t % 5.2) / 5.2;
  const lift = p >= 0.38 && p < 0.72 ? -1 : 0;
  const spell = classId === 'spellwright';
  const runes = spell ? runePositions(t) : [];
  for (const r of runes) if (r.behind) dot(ctx, r.x, r.y, '#9ff7e6', '#3fe0c5', 0.8);
  draw(ctx, fig.base, fig.x, fig.y);
  frame(ctx, fig.sway, 4, stepOf(t, fig.swaySeconds, 4), fig.x, fig.y + lift);
  draw(ctx, fig.upper, fig.x, fig.y + lift);
  if (spell) {
    const bob = (t % 3.4) / 3.4 >= 0.5 ? -2 : 0;
    glow(ctx, 178, 156 + bob, 26, 14, '63,224,197', 0.22);
    frame(ctx, swBook, 3, stepOf(t, 4.2, 3), 156, 144 + bob);
    for (const r of runes) if (!r.behind) dot(ctx, r.x, r.y, '#b8fff0', '#3fe0c5', 1);
  }
  if (classId === 'clown') {
    // A butterfly sits on his nose until he meditates. Then he is fast asleep, and a bubble swells there with every breath out. The cushion breathes out too, past a candle.
    if (deep) frame(ctx, clBubble, 8, Math.round(3.5 + 3.5 * Math.cos(p * Math.PI * 2)), fig.x + 79, fig.y + 49 + lift);
    else frame(ctx, clFly, 6, stepOf(t, 3.6, 6), fig.x + 71, fig.y + 34 + lift);
    if (p >= 0.72) frame(ctx, clPuff, 6, Math.floor(((p - 0.72) / 0.28) * 6), fig.x - 26, fig.y + 96);
  }

  // Fireflies.
  for (const f of FIREFLIES) {
    const [dx, dy, o] = along(f.path, ((t + f.delay) % f.secs) / f.secs);
    dot(ctx, f.x + dx, f.y + dy, f.teal ? '#9ff7e6' : '#ffe9a8', f.teal ? '#3fe0c5' : '#ffb84a', o);
  }

  // While meditating, motes rise from the head.
  if (deep) {
    const head = HEAD[classId];
    for (let i = 0; i < 4; i++) {
      const q = ((t + i * 0.6) % 2.4) / 2.4;
      const x = head.x - 4 + ((i * 5) % 9);
      dot(ctx, x, head.y - 4 - q * 38, '#ffffff', `rgb(${fig.glow})`, q < 0.15 ? q / 0.15 : 1 - q);
    }
  }
}

/** The spellwright's runes: two rings round her, the far side drawn behind her. */
function runePositions(t: number): { x: number; y: number; behind: boolean }[] {
  const out: { x: number; y: number; behind: boolean }[] = [];
  const ring = (count: number, rx: number, ry: number, secs: number, dir: number) => {
    for (let i = 0; i < count; i++) {
      const a = dir * ((t % secs) / secs) * Math.PI * 2 + (i / count) * Math.PI * 2;
      out.push({ x: 178 + Math.cos(a) * rx, y: 130 + Math.sin(a) * ry, behind: Math.sin(a) < 0 });
    }
  };
  ring(3, 62, 20, 16, 1);
  ring(4, 75, 24, 23, -1);
  return out;
}
