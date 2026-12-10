/**
 * Sprites as images for the canvas: text art painted once per sharpness and tone
 * (frost, gray, venom, elite outline, glows) and cached.
 */

import { spriteArt } from '../ui/sprites';

/**
 * Sprites as images for canvas drawing. The art stays as text (lantern.ts,
 * sprites.ts); the first time a sprite is drawn at a given sharpness and tone
 * it is painted once, cell by cell, onto an offscreen canvas, and that image
 * is reused for every frame after.
 *
 * `cell` is how many image pixels one art pixel gets. It is a whole number so
 * every art pixel stays square; the figure is then drawn at whatever size the
 * room needs, which only ever shrinks it slightly.
 *
 * A tone recolours the art while it is painted, so a tinted figure costs no
 * more per frame than a plain one: `chill` is the frost look (what was CSS
 * sepia, hue-rotate and saturate), `gray` is filter: grayscale(1) (on its own or over the frost),
 * and any colour string paints a flat silhouette in it.
 */
/** A painted sprite. The image has one empty cell all round, for the outline refined sprites draw just outside their grid. */
export type Bitmap = HTMLCanvasElement;
export type Tone = 'plain' | 'chill' | 'gray' | 'chill-gray' | 'venom' | 'ghost' | 'iceseal' | 'taint' | string;
/** Cells of margin round every bitmap. */
export const PAD = 1;

const cache = new Map<string, Bitmap>();
const RECT = /M(-?\d+) (-?\d+)h(\d+)v(\d+)h-\d+z/g;

/* ------------------------------------------------------------------ */
/* CSS filter colour maths (Filter Effects spec), for tones             */
/* ------------------------------------------------------------------ */
type Matrix = number[]; // 3x3, row major

const sepia = (): Matrix => [0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131];

function hueRotate(deg: number): Matrix {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  ];
}

function saturate(v: number): Matrix {
  return [
    0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v,
    0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v,
    0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v,
  ];
}

const brightness = (v: number): Matrix => [v, 0, 0, 0, v, 0, 0, 0, v];

/** `.foe-fx.venom`: hue-rotate(100deg) saturate(1.3), the poisoned bites. */
const VENOM = [hueRotate(100), saturate(1.3)];
/** `.k-cleave .arc.ghost`: brightness(.9) sepia(1) saturate(3), the arc's afterimage. */
const GHOST = [brightness(0.9), sepia(), saturate(3)];
/** `.w-tomb .seal`: sepia(1) hue-rotate(160deg) saturate(3). */
const ICESEAL = [sepia(), hueRotate(160), saturate(3)];

/** The tainted (docs/specs/perks.md, P10): darkened, half drained of colour and turned toward violet. GUESS at the look. */
const TAINT = [saturate(0.55), brightness(0.6), hueRotate(-55), saturate(1.5)];

const GRAY: Matrix = [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722];

function applyMatrix(m: Matrix, rgb: number[]): number[] {
  return [0, 1, 2].map((r) => Math.min(1, Math.max(0, m[r * 3] * rgb[0] + m[r * 3 + 1] * rgb[1] + m[r * 3 + 2] * rgb[2])));
}

/** An echo in the Needle's glass: everything violet. */
const ECHO = [sepia(), hueRotate(220), saturate(3), brightness(1.1)];

/** `.chilled`: sepia(1) hue-rotate(160deg) saturate(1.9) brightness(1.08), one step after another. */
const CHILL = [sepia(), hueRotate(160), saturate(1.9), brightness(1.08)];

function parseColor(c: string): [number[], number] {
  const rgba = c.match(/rgba?\(([^)]+)\)/);
  if (rgba) {
    const v = rgba[1].split(',').map((x) => parseFloat(x));
    return [[v[0] / 255, v[1] / 255, v[2] / 255], v[3] ?? 1];
  }
  const n = parseInt(c.slice(1), 16);
  return [[((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255], 1];
}

function through(color: string, steps: Matrix[]): string {
  const [rgb, a] = parseColor(color);
  const out = steps.reduce((v, m) => applyMatrix(m, v), rgb).map((x) => Math.round(x * 255));
  return `rgba(${out[0]}, ${out[1]}, ${out[2]}, ${a})`;
}

/** A colour through the frost filter. */
export function chilled(color: string): string {
  return toned(color, 'chill');
}

const tones = new Map<string, string>();

/** A colour in a tone: through a filter, or replaced by the tone's own colour for a silhouette. Cached. */
export function toned(fill: string, tone: Tone): string {
  if (tone === 'plain') return fill;
  const key = `${fill}|${tone}`;
  let out = tones.get(key);
  if (out === undefined) {
    out = tonedNow(fill, tone);
    tones.set(key, out);
  }
  return out;
}

function tonedNow(fill: string, tone: Tone): string {
  if (fill === 'transparent') return fill;
  if (tone === 'venom') return through(fill, VENOM);
  if (tone === 'echo') return through(fill, ECHO);
  if (tone === 'ghost') return through(fill, GHOST);
  if (tone === 'iceseal') return through(fill, ICESEAL);
  if (tone === 'chill') return through(fill, CHILL);
  if (tone === 'taint') return through(fill, TAINT);
  if (tone === 'gray') return through(fill, [GRAY]);
  if (tone === 'chill-gray') return through(fill, [...CHILL, GRAY]);
  return tone;
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */
function paint(name: string, cell: number, tone: Tone, ink: string): Bitmap {
  const art = spriteArt(name);
  const canvas = document.createElement('canvas');
  canvas.width = (art.size + 2 * PAD) * cell;
  canvas.height = (art.size + 2 * PAD) * cell;
  const g = canvas.getContext('2d')!;
  for (const [fill, d] of art.layers) {
    // effect sprites drawn in `currentColor` take the colour of the effect they are part of
    g.fillStyle = toned(fill === 'currentColor' ? ink : fill, tone);
    for (const m of d.matchAll(RECT)) g.fillRect((+m[1] + PAD) * cell, (+m[2] + PAD) * cell, +m[3] * cell, +m[4] * cell);
  }
  return canvas;
}

/**
 * The cache keeps the images drawn most recently and lets the oldest go once
 * it holds more than this many. Images are small, but every sharpness, tone
 * and glow is one more; iOS Safari counts all canvases against one memory
 * budget and frees dropped ones slowly, so a dropped image is emptied first.
 */
const MAX_CACHED = 600;

function remember(key: string, b: Bitmap) {
  cache.set(key, b);
  if (cache.size > MAX_CACHED) {
    const oldest = cache.keys().next().value as string;
    const gone = cache.get(oldest)!;
    cache.delete(oldest);
    gone.width = 0;
    gone.height = 0;
  }
}

function cached(key: string): Bitmap | undefined {
  const b = cache.get(key);
  if (b) {
    // most recently used last, so the oldest is first in line to go
    cache.delete(key);
    cache.set(key, b);
  }
  return b;
}

/** A sprite painted at `cell` image pixels per art pixel, in a tone; `ink` stands in for `currentColor`. */
export function bitmap(name: string, cell: number, tone: Tone = 'plain', ink = '#ffffff'): Bitmap {
  const key = `${name}@${cell}:${tone}:${ink}`;
  let b = cached(key);
  if (!b) {
    b = paint(name, cell, tone, ink);
    remember(key, b);
  }
  return b;
}

/**
 * A sprite's glow on its own: its shape blurred in a colour, as a CSS
 * drop-shadow draws it, painted once and drawn under the sprite. Blurring
 * live every frame is the costliest thing a canvas does, and it grows with
 * the screen's pixel density. `sigma` is the blur in image pixels, a whole
 * number, so a glow that swells and fades uses a handful of images. The image
 * reaches `margin` image pixels further than the sprite's own on every side.
 */
export function glowBitmap(name: string, cell: number, tone: Tone, ink: string, color: string, sigma: number): { img: Bitmap; margin: number } {
  const margin = Math.ceil(sigma * 3);
  const key = `${name}@${cell}:${tone}:${ink}:glow:${color}:${sigma}`;
  let b = cached(key);
  if (!b) {
    const src = bitmap(name, cell, tone, ink);
    b = document.createElement('canvas');
    b.width = src.width + 2 * margin;
    b.height = src.height + 2 * margin;
    const g = b.getContext('2d')!;
    // Draw the sprite far off the image so that only its shadow lands on it.
    g.shadowColor = color;
    g.shadowBlur = 2 * sigma;
    g.shadowOffsetX = b.width + src.width;
    g.drawImage(src, margin - b.width - src.width, margin);
    remember(key, b);
  }
  return { img: b, margin };
}

/** The art grid size of a sprite (32 for most figures, 48 for a boss). */
export function gridOf(name: string): number {
  return spriteArt(name).size;
}

/**
 * The whole number of image pixels per art pixel that keeps a sprite drawn
 * `px` device pixels wide sharp: at least as many as it shows.
 */
export function cellFor(name: string, px: number): number {
  return Math.max(1, Math.min(16, Math.ceil(px / gridOf(name) - 1e-6)));
}
