/**
 * Painting the scenery's pixel art: a small canvas of colours, a seeded
 * random source, and the masonry every tower is built from. Nothing here
 * touches the page; `install.ts` turns finished pictures into images for the
 * stylesheet. All luck comes from `rng(seed)`, so the walls look the same on
 * every visit.
 */

/** A picture: `w` by `h` pixels, each a colour ('#rrggbb' or '#rrggbbaa') or null for clear. */
export interface Pic {
  w: number;
  h: number;
  px: (string | null)[];
}

export function pic(w: number, h: number, fill: string | null = null): Pic {
  return { w, h, px: Array<string | null>(w * h).fill(fill) };
}

/** Set a pixel. Tiles wrap, so a stone that runs off the right edge comes back on the left. */
export function put(p: Pic, x: number, y: number, c: string | null, wrap = true) {
  if (wrap) {
    x = ((x % p.w) + p.w) % p.w;
    y = ((y % p.h) + p.h) % p.h;
  } else if (x < 0 || y < 0 || x >= p.w || y >= p.h) return;
  p.px[y * p.w + x] = c;
}

export function get(p: Pic, x: number, y: number, wrap = true): string | null {
  if (wrap) {
    x = ((x % p.w) + p.w) % p.w;
    y = ((y % p.h) + p.h) % p.h;
  } else if (x < 0 || y < 0 || x >= p.w || y >= p.h) return null;
  return p.px[y * p.w + x];
}

export function rect(p: Pic, x: number, y: number, w: number, h: number, c: string | null, wrap = true) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) put(p, xx, yy, c, wrap);
}

/** Copy `src` onto `dst` at x, y; clear pixels in `src` leave `dst` as it was. */
export function stamp(dst: Pic, src: Pic, x: number, y: number, wrap = false) {
  for (let yy = 0; yy < src.h; yy++)
    for (let xx = 0; xx < src.w; xx++) {
      const c = src.px[yy * src.w + xx];
      if (c) put(dst, x + xx, y + yy, c, wrap);
    }
}

export function mirror(p: Pic): Pic {
  const out = pic(p.w, p.h);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) out.px[y * p.w + (p.w - 1 - x)] = p.px[y * p.w + x];
  return out;
}

/**
 * A picture from rows of one-character palette keys, the way the figures are
 * written (lanternKit.ts). '.' and ' ' are clear.
 */
export function fromRows(rows: string[], palette: Record<string, string>): Pic {
  const w = Math.max(...rows.map((r) => r.length));
  const p = pic(w, rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const k = row[x];
      if (k === '.' || k === ' ') continue;
      const c = palette[k];
      if (!c) throw new Error(`scenery: no colour for '${k}'`);
      p.px[y * w + x] = c;
    }
  });
  return p;
}

/** A small seeded random source (mulberry32): the same seed paints the same wall. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Blend two '#rrggbb' colours: 0 is `a`, 1 is `b`. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1, 7), 16);
  const pb = parseInt(b.slice(1, 7), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

/**
 * Five steps of one material, darkest first: the deep cracks, the shadow
 * side, the face, the lit edge and the highlight. Shadows lean cool and
 * highlights warm, as in the figures.
 */
export type Ramp = [deep: string, shadow: string, base: string, light: string, hi: string];

/** A ramp nudged lighter (t > 0) or darker (t < 0), for stones that are not all cut from one block. */
export function shiftRamp(r: Ramp, t: number): Ramp {
  const to = t > 0 ? '#fff4e0' : '#05040c';
  return r.map((c) => mix(c, to, Math.abs(t))) as Ramp;
}

export interface Masonry {
  /** Tile size in pixels; `h` must be a whole number of courses. */
  w: number;
  h: number;
  /** Height of a course of stones, mortar included. */
  course: number;
  /** The widths a stone may have, mortar included; each course is made up to `w` from these. */
  widths: number[];
  stone: Ramp;
  mortar: string;
  /** How far a stone's colour may wander from the ramp (0..0.2). */
  tone?: number;
  /** Share of stones with a chipped corner, and with a crack. */
  chips?: number;
  cracks?: number;
  /** Small pits and flecks in the faces, per 100 pixels of face. */
  pits?: number;
  seed: number;
  /** Course heights, top to bottom, if they are not all `course` (rough stone); they must add up to `h`. */
  courses?: number[];
  /** Share of a stone's corners knocked round, for fieldstone rather than cut blocks. */
  round?: number;
  /** Called for every stone once it is shaded, to add a tower's own touches (moss, glyphs, glints). */
  decor?: (p: Pic, s: StoneBox, r: () => number) => void;
}

/** Where a stone's face is: its top left corner and size, mortar not included. */
export interface StoneBox {
  x: number;
  y: number;
  w: number;
  h: number;
  ramp: Ramp;
  /** Which course, counted from the top of the tile. */
  row: number;
}

/** Split `total` into widths from `widths`, the last one stretched or shrunk to fit. */
function splitCourse(total: number, widths: number[], r: () => number): number[] {
  const out: number[] = [];
  let left = total;
  const min = Math.min(...widths);
  while (left > 0) {
    let w = widths[Math.floor(r() * widths.length)];
    if (left - w < min) w = left;
    out.push(w);
    left -= w;
  }
  return out;
}

/** Shade one stone's face: lit along the top and left, in shadow along the bottom and right. */
export function shadeStone(p: Pic, s: StoneBox, r: () => number, o: { chips?: number; cracks?: number; pits?: number; mortar: string }) {
  const [deep, shadow, base, light, hi] = s.ramp;
  const { x, y, w, h } = s;
  rect(p, x, y, w, h, base);
  // Lit top edge and upper left side, a highlight where they meet.
  rect(p, x, y, w - 1, 1, light);
  for (let yy = 0; yy < Math.ceil(h * 0.6); yy++) put(p, x, y + yy, light);
  put(p, x, y, hi);
  if (w > 6) put(p, x + 1, y, hi);
  // Shadow along the bottom and right, darkest in the far corner.
  rect(p, x + 1, y + h - 1, w - 1, 1, shadow);
  for (let yy = 1; yy < h; yy++) put(p, x + w - 1, y + yy, shadow);
  put(p, x + w - 1, y + h - 1, deep);
  // Pits: a dark pixel with its lit lip above it, so it reads as a hollow.
  const face = (w - 2) * (h - 2);
  const pits = Math.round(((o.pits ?? 1.2) * face) / 100 + r() * 0.8);
  for (let i = 0; i < pits; i++) {
    const px = x + 2 + Math.floor(r() * Math.max(1, w - 4));
    const py = y + 2 + Math.floor(r() * Math.max(1, h - 3));
    put(p, px, py, shadow);
    if (r() < 0.5) put(p, px + 1, py, shadow);
    put(p, px, py - 1, light);
  }
  // A chipped corner shows the mortar behind it.
  if (r() < (o.chips ?? 0.18)) {
    const right = r() < 0.5;
    const bottom = r() < 0.6;
    const cx = right ? x + w - 1 : x;
    const cy = bottom ? y + h - 1 : y;
    put(p, cx, cy, o.mortar);
    put(p, cx + (right ? -1 : 1), cy, bottom ? shadow : light);
    put(p, cx, cy + (bottom ? -1 : 1), right ? shadow : light);
  }
  // A crack: a short dark line wandering down from an edge, lit on its left.
  if (h > 5 && w > 8 && r() < (o.cracks ?? 0.1)) {
    let cx = x + 3 + Math.floor(r() * (w - 6));
    const len = 2 + Math.floor(r() * (h - 3));
    for (let i = 0; i < len; i++) {
      put(p, cx, y + i, deep);
      if (get(p, cx - 1, y + i) === base) put(p, cx - 1, y + i, light);
      if (r() < 0.45) cx += r() < 0.5 ? -1 : 1;
    }
  }
}

/** A tiling wall of stones in courses, each course offset from the one above. */
export function masonry(m: Masonry): Pic {
  const r = rng(m.seed);
  const p = pic(m.w, m.h, m.mortar);
  const heights = m.courses ?? Array<number>(Math.round(m.h / m.course)).fill(m.course);
  let start = 0;
  let y = 0;
  heights.forEach((course, row) => {
    const widths = splitCourse(m.w, m.widths, r);
    // Each course starts about half a stone along from the last, so joints never line up.
    start += Math.round(widths[0] * (0.4 + r() * 0.2));
    let x = start;
    for (const w of widths) {
      const t = (r() * 2 - 1) * (m.tone ?? 0.06);
      const box: StoneBox = { x, y, w: w - 1, h: course - 1, ramp: shiftRamp(m.stone, t), row };
      shadeStone(p, box, r, { chips: m.chips, cracks: m.cracks, pits: m.pits, mortar: m.mortar });
      if (m.round) roundCorners(p, box, r, m.round, m.mortar);
      m.decor?.(p, box, r);
      x += w;
    }
    y += course;
  });
  return p;
}

/** Knock a stone's corners round: the corner pixel goes to mortar and its neighbours to shadow. */
function roundCorners(p: Pic, s: StoneBox, r: () => number, share: number, mortar: string) {
  for (const [cx, cy, dx, dy] of [
    [s.x, s.y, 1, 1],
    [s.x + s.w - 1, s.y, -1, 1],
    [s.x, s.y + s.h - 1, 1, -1],
    [s.x + s.w - 1, s.y + s.h - 1, -1, -1],
  ]) {
    if (r() > share) continue;
    put(p, cx, cy, mortar);
    if (s.w > 5 && s.h > 4 && r() < 0.5) {
      put(p, cx + dx, cy, mortar);
      put(p, cx, cy + dy, mortar);
      put(p, cx + dx, cy + dy, dy > 0 ? s.ramp[3] : s.ramp[1]);
    }
  }
}

/** A line from (x0, y0) to (x1, y1), one pixel wide. */
export function line(p: Pic, x0: number, y0: number, x1: number, y1: number, c: string | ((x: number, y: number, i: number) => string | null), wrap = false) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    const col = typeof c === 'string' ? c : c(x, y, i);
    if (col) put(p, x, y, col, wrap);
  }
}

/** Every pixel of `p` for which `f` gives a colour gets it (null leaves it as it is). */
export function paintEach(p: Pic, f: (x: number, y: number, now: string | null) => string | null | undefined) {
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const c = f(x, y, p.px[y * p.w + x]);
      if (c !== undefined && c !== null) p.px[y * p.w + x] = c;
    }
}

/** Clear pixels next to a filled one, in the four directions: for outlining a shape. */
export function edgeOf(p: Pic, x: number, y: number): boolean {
  if (p.px[y * p.w + x]) return false;
  return !!(get(p, x - 1, y, false) || get(p, x + 1, y, false) || get(p, x, y - 1, false) || get(p, x, y + 1, false));
}

/** A colour with an alpha channel, for see-through pixels: light shafts, mist, glow. */
export function alpha(c: string, a: number): string {
  return c.slice(0, 7) + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
}

/** Paint a picture's pixels with a colour change: every pixel `from` becomes `to`. */
export function recolor(p: Pic, map: Record<string, string>): Pic {
  return { w: p.w, h: p.h, px: p.px.map((c) => (c && map[c] ? map[c] : c)) };
}
