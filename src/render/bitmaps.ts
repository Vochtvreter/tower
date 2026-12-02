import { spriteArt } from '../ui/sprites';

/**
 * Sprites as images for canvas drawing. The art stays as text (lantern.ts,
 * sprites.tsx); the first time a sprite is drawn at a given sharpness and tone
 * it is painted once, cell by cell, onto an offscreen canvas, and that image
 * is reused for every frame after.
 *
 * `cell` is how many image pixels one art pixel gets. It is a whole number so
 * every art pixel stays square; the figure is then drawn at whatever size the
 * room needs, which only ever shrinks it slightly.
 *
 * A tone recolours the art while it is painted, so a tinted figure costs no
 * more per frame than a plain one: `chill` is the frost look (`.chilled` in
 * heroes.css), `gray` is filter: grayscale(1) (on its own or over the frost),
 * and any colour string paints a flat silhouette in it.
 */
export type Bitmap = HTMLCanvasElement;
export type Tone = 'plain' | 'chill' | 'gray' | 'chill-gray' | string;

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

const GRAY: Matrix = [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722];

function applyMatrix(m: Matrix, rgb: number[]): number[] {
  return [0, 1, 2].map((r) => Math.min(1, Math.max(0, m[r * 3] * rgb[0] + m[r * 3 + 1] * rgb[1] + m[r * 3 + 2] * rgb[2])));
}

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
  return through(color, CHILL);
}

function toned(fill: string, tone: Tone): string {
  if (tone === 'plain') return fill;
  if (tone === 'chill') return through(fill, CHILL);
  if (tone === 'gray') return through(fill, [GRAY]);
  if (tone === 'chill-gray') return through(fill, [...CHILL, GRAY]);
  return tone;
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */
function paint(name: string, cell: number, tone: Tone): Bitmap {
  const art = spriteArt(name);
  const canvas = document.createElement('canvas');
  canvas.width = art.size * cell;
  canvas.height = art.size * cell;
  const g = canvas.getContext('2d')!;
  for (const [fill, d] of art.layers) {
    g.fillStyle = toned(fill, tone);
    for (const m of d.matchAll(RECT)) g.fillRect(+m[1] * cell, +m[2] * cell, +m[3] * cell, +m[4] * cell);
  }
  return canvas;
}

/** A sprite painted at `cell` image pixels per art pixel, in a tone. */
export function bitmap(name: string, cell: number, tone: Tone = 'plain'): Bitmap {
  const key = `${name}@${cell}:${tone}`;
  let b = cache.get(key);
  if (!b) {
    b = paint(name, cell, tone);
    cache.set(key, b);
  }
  return b;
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
