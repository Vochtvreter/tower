/**
 * Sprites as images for the canvas: text art painted once per sharpness and tone
 * (frost, gray, venom, elite outline, glows) and cached.
 */

import { spriteArt } from '../ui/sprites';
import type { Refined } from '../ui/pixel';
import { graphicsBack, whenGraphicsLost } from './kept';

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
export type Tone = 'plain' | 'chill' | 'gray' | 'chill-gray' | 'venom' | 'ghost' | 'iceseal' | 'taint' | 'moon' | string;
/** Cells of margin round every bitmap. */
export const PAD = 1;

/** An image and when it was last drawn, counted in images asked for. */
interface Held {
  img: Bitmap;
  used: number;
}
const cache = new Map<string, Held>();
let asked = 0;
whenGraphicsLost(() => cache.clear());
// Optional material details use half-cell rectangles over the original opaque cells; bitmap dimensions stay native.
const RECT = /M(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)h(\d+(?:\.\d+)?)v(\d+(?:\.\d+)?)h-\d+(?:\.\d+)?z/g;
type SpriteRect = [x: number, y: number, w: number, h: number];
type ParsedLayer = { fill: string; rects: SpriteRect[] };
let geometry = new WeakMap<Refined, ParsedLayer[]>();

/** Parse source paths once per art identity, shared by bounds and every sharpness/tone cache miss. */
function parsedLayers(art: Refined): ParsedLayer[] {
  let layers = geometry.get(art);
  if (!layers) {
    layers = art.layers.map(([fill, path]) => ({ fill, rects: [...path.matchAll(RECT)].map(m => [+m[1], +m[2], +m[3], +m[4]] as SpriteRect) }));
    geometry.set(art, layers);
  }
  return layers;
}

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

/**
 * Moon-touched (docs/specs/blood-moon.md, B7; the design page's bestiary): a monster of a blood tower keeps its own
 * colours. Only what glows on it burns red: its eyes, lanterns and witch-light (the shared palette's glow keys, and
 * any bright, saturated green, teal, blue or violet of its own). The red on its body is light, not paint: the rim
 * baked into its outline (`MOON_RIM` in figure.ts). It was drawn most of the way to red until the audit of
 * 2026-12-13, which made every monster one red shape.
 */
const MOON_GLOW: Record<string, string> = { '#3fe0c5': '#ff3446', '#b8fff0': '#ffb0a0', '#b8ffb0': '#ffb0a0', '#ff5d6c': '#ff3446', '#ffe9a8': '#ff6a5a' };

function moonBurn(fill: string): string {
  const known = MOON_GLOW[fill.toLowerCase()];
  if (known) return known;
  const [[r, g, b], a] = parseColor(fill);
  if (a < 1) return fill;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return fill;
  const sat = d / (1 - Math.abs(2 * l - 1));
  const h = ((max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  return sat > 0.6 && l > 0.5 && h > 90 && h < 330 ? (l > 0.78 ? '#ffb0a0' : '#ff3446') : fill;
}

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
  if (tone === 'moon') return moonBurn(fill);
  if (tone === 'gray') return through(fill, [GRAY]);
  if (tone === 'chill-gray') return through(fill, [...CHILL, GRAY]);
  return tone;
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */
/**
 * Where a sprite's art lies on its grid, in cells: the box round every art
 * pixel, widened by PAD all round, and never past the image `bitmap` paints
 * (the grid and its PAD). A part's art fills about a third of its grid on
 * average, so drawing only this box draws a third of the pixels.
 */
export interface ArtBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const boxes = new Map<string, ArtBox>();

/** Release painted variants when the review switches its source art. */
export function clearBitmapCache() {
  for (const { img } of cache.values()) img.width = img.height = 0;
  cache.clear();
  boxes.clear();
  geometry = new WeakMap();
}

export function artBox(name: string): ArtBox {
  let b = boxes.get(name);
  if (!b) {
    const art = spriteArt(name);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const { rects } of parsedLayers(art))
      for (const [x, y, w, h] of rects) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x + w);
        y1 = Math.max(y1, y + h);
      }
    if (x0 === Infinity) b = { x: 0, y: 0, w: 0, h: 0 };
    else {
      const lo = -PAD;
      const hi = art.size + PAD;
      x0 = Math.max(lo, x0 - PAD);
      y0 = Math.max(lo, y0 - PAD);
      x1 = Math.min(hi, x1 + PAD);
      y1 = Math.min(hi, y1 + PAD);
      b = { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
    }
    boxes.set(name, b);
  }
  return b;
}

/** Paint a sprite's cells inside `box` (grid cells) onto a canvas of the box's size. */
function paint(name: string, cell: number, tone: Tone, ink: string, box: ArtBox): Bitmap {
  const art = spriteArt(name);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, box.w * cell);
  canvas.height = Math.max(1, box.h * cell);
  const g = canvas.getContext('2d')!;
  for (const { fill, rects } of parsedLayers(art)) {
    // effect sprites drawn in `currentColor` take the colour of the effect they are part of
    g.fillStyle = toned(fill === 'currentColor' ? ink : fill, tone);
    for (const [x, y, w, h] of rects) g.fillRect((x - box.x) * cell, (y - box.y) * cell, w * cell, h * cell);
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
  cache.set(key, { img: b, used: ++asked });
  b.oncontextrestored = graphicsBack;
  if (cache.size > MAX_CACHED) {
    let oldest = key;
    let since = Infinity;
    for (const [k, h] of cache) if (h.used < since) [oldest, since] = [k, h.used];
    const gone = cache.get(oldest)!.img;
    cache.delete(oldest);
    gone.width = 0;
    gone.height = 0;
  }
}

function cached(key: string): Bitmap | undefined {
  const h = cache.get(key);
  if (!h) return undefined;
  h.used = ++asked;
  return h.img;
}

/**
 * An image of `w` x `h` pixels painted once by `paint` and kept in the cache under `key` with every other: a whole
 * figure baked in one pose (`drawFoe`'s held members).
 */
export function baked(key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): Bitmap {
  let b = cached(key);
  if (!b) {
    b = document.createElement('canvas');
    b.width = w;
    b.height = h;
    paint(b.getContext('2d')!);
    remember(key, b);
  }
  return b;
}

/** A cached image's crop in the original, uncropped image's pixel coordinates. */
export interface BakedRegion {
  img: Bitmap;
  x: number;
  y: number;
}
const regions = new WeakMap<Bitmap, BakedRegion>();

/**
 * Bake only a measured part of an image. Measuring happens on a cache miss,
 * never in an ordinary frame. The crop follows the image's cache lifetime,
 * so a graphics switch or eviction cannot leave stale geometry behind.
 */
export function bakedRegion(key: string, measure: () => ArtBox, paint: (g: CanvasRenderingContext2D, box: ArtBox) => void): BakedRegion {
  let b = cached(key);
  if (!b) {
    const box = measure();
    b = document.createElement('canvas');
    b.width = box.w;
    b.height = box.h;
    paint(b.getContext('2d')!, box);
    regions.set(b, { img: b, x: box.x, y: box.y });
    remember(key, b);
  }
  return regions.get(b)!;
}

/** A sprite painted at `cell` image pixels per art pixel, in a tone; `ink` stands in for `currentColor`. */
export function bitmap(name: string, cell: number, tone: Tone = 'plain', ink = '#ffffff'): Bitmap {
  const key = `${name}@${cell}:${tone}:${ink}`;
  let b = cached(key);
  if (!b) {
    const size = spriteArt(name).size + 2 * PAD;
    b = paint(name, cell, tone, ink, { x: -PAD, y: -PAD, w: size, h: size });
    remember(key, b);
  }
  return b;
}

/**
 * A sprite painted as `bitmap` paints it, but only its art's box (`artBox`):
 * what the room draws, every part of every figure every frame. Its top-left
 * is at `artBox(name).x, .y` on the grid. Null for a sprite with no art.
 */
export function trimmed(name: string, cell: number, tone: Tone = 'plain', ink = '#ffffff'): Bitmap | null {
  const box = artBox(name);
  if (box.w === 0) return null;
  const key = `${name}@${cell}:${tone}:${ink}:trim`;
  let b = cached(key);
  if (!b) {
    b = paint(name, cell, tone, ink, box);
    remember(key, b);
  }
  return b;
}

type Offsets = readonly (readonly [number, number])[];
/** A set of offsets as text and how far it reaches, worked out once for each list (figure.ts keeps one a width). */
const stamps = new WeakMap<Offsets, { text: string; reach: number }>();
function stampOf(offsets: Offsets): { text: string; reach: number } {
  let s = stamps.get(offsets);
  if (!s) stamps.set(offsets, (s = { text: offsets.join(';'), reach: Math.max(0, ...offsets.map(([dx, dy]) => Math.max(Math.abs(dx), Math.abs(dy)))) }));
  return s;
}

/**
 * The outline of a sprite, baked: its silhouette in `color`, stamped at each
 * of `offsets` (image pixels) with `alpha`, into one image, so an outline is
 * drawn once a part instead of once an offset. Stamps of one colour add up
 * the same in any order, so this is what drawing them one by one gave.
 * `x`, `y` is the image's top-left on the grid, in cells.
 */
export function edgeBitmap(name: string, cell: number, color: string, offsets: Offsets, alpha: number, rim?: { color: string; offsets: Offsets }): { img: Bitmap; x: number; y: number } | null {
  const box = artBox(name);
  if (box.w === 0) return null;
  const { text, reach } = stampOf(offsets);
  const key = `${name}@${cell}:${color}:edge:${text}:${alpha}${rim ? `:rim:${rim.color}:${stampOf(rim.offsets).text}` : ''}`;
  let b = cached(key);
  if (!b) {
    const src = trimmed(name, cell, color)!;
    b = document.createElement('canvas');
    b.width = src.width + 2 * reach;
    b.height = src.height + 2 * reach;
    const g = b.getContext('2d')!;
    g.globalAlpha = alpha;
    for (const [dx, dy] of offsets) g.drawImage(src, reach + dx, reach + dy);
    // a thin rim in another colour, hugging the silhouette inside the outline (the body covers the rest of it)
    if (rim) {
      const inner = trimmed(name, cell, rim.color);
      if (inner) for (const [dx, dy] of rim.offsets) g.drawImage(inner, reach + dx, reach + dy);
    }
    remember(key, b);
  }
  return { img: b, x: box.x - reach / cell, y: box.y - reach / cell };
}

/**
 * A sprite's glow on its own: its shape blurred in a colour, as a CSS
 * drop-shadow draws it, painted once and drawn under the sprite (round its
 * `trimmed` image, which it reaches `margin` beyond). Blurring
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
    const src = trimmed(name, cell, tone, ink) ?? bitmap(name, cell, tone, ink);
    const w = src.width + 2 * margin;
    const h = src.height + 2 * margin;
    // A wide blur holds nothing fine: it is kept at a half or a quarter of its size and drawn to the same box.
    const shrink = sigma >= 32 ? 4 : sigma >= 16 ? 2 : 1;
    b = document.createElement('canvas');
    b.width = Math.ceil(w / shrink);
    b.height = Math.ceil(h / shrink);
    const g = b.getContext('2d')!;
    // Draw the sprite far off the image so that only its shadow lands on it (a shadow does not follow the scale).
    const away = b.width + src.width;
    g.shadowColor = color;
    g.shadowBlur = (2 * sigma * b.width) / w;
    g.shadowOffsetX = away;
    g.scale(b.width / w, b.height / h);
    // shrunk by more than the default smoothing looks at, a thin ray would come out a little too bright or too dim
    g.imageSmoothingQuality = 'medium';
    g.drawImage(src, margin - (away * w) / b.width, margin);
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
