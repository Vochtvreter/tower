/**
 * The Pentagram's board and its stones as pixel art, after the owner's design page "The Blood Moon": a disc of worn
 * black stone with a band of runes, a carved groove for each of the twenty lines and an iron socket for each place;
 * star-cut stones whose four shards are crystals of their colours aimed along their lines; lit lines that burn red
 * (the board never shows which colours met); and a blood eclipse at its heart that opens an eye when all twenty are
 * lit. Painted on one small canvas (240 art pixels square, scaled up without smoothing), a few times a second.
 */

import { LINES, PLACES, PRISM } from '../game/data';
import type { StoneKind } from '../game/data';
import { graphicsBack, whenGraphicsLost } from './kept';

/** The art's size, in art pixels: the canvas is this square. */
export const PENTA_ART = 240;
/** The board's middle and the circle's radius, in art pixels. */
const PB = { cx: 120, cy: 122, r: 84 };
/** Frames painted a second: the art moves in whole pixels, so more would show nothing new. */
const FPS = 20;

/** A shard's colour on the page, in the game's order (red, amber, green, blue, violet), and the prismatic one. */
export const SHARD_INK = ['#e5484d', '#ffb84a', '#8be05c', '#6c9bf0', '#b46cff'];
export const SHARD_HI = ['#ffb0a8', '#ffe9a8', '#d8ffc0', '#cfe0ff', '#e6ccff'];
export const SHARD_LO = ['#7a1a20', '#7a4a10', '#2a5a1a', '#24347a', '#4a1a7a'];
export const PRISM_INK = '#f4efe1';

/** Each kind's rune, burning in its stone's black glass and carved in a point's empty setting. */
export const STONE_GLYPH: Record<StoneKind, string[]> = {
  hour: ['xxxxx', '.x.x.', '..x..', '.x.x.', 'xxxxx'],
  pyre: ['..x..', '.xx..', '.xxx.', 'xxxxx', '.xxx.'],
  blood: ['..x..', '.xxx.', 'xxxxx', 'xxxxx', '.xxx.'],
  soul: ['.xxx.', 'x...x', '...x.', '..x..', '.x...'],
  grave: ['.xxx.', 'xx.xx', 'x...x', 'x...x', 'xxxxx'],
  heart: ['x.x', 'xxx', '.x.'],
  iron: ['xxx', 'xxx', '.x.'],
  wrath: ['.x.', 'xxx', '.x.'],
  quick: ['x.x', '.x.', 'x.x'],
  keen: ['x.x', '...', 'x.x'],
};
/** Each kind's own colour (the gem's, and its rune's). */
export const STONE_INK: Record<StoneKind, string> = {
  hour: '#ffd21f',
  pyre: '#ff7a1a',
  blood: '#ff1f3d',
  soul: '#a43cff',
  grave: '#9ab0a0',
  heart: '#e5484d',
  iron: '#6c9bf0',
  wrath: '#ffb84a',
  quick: '#8be05c',
  keen: '#b46cff',
};
/** A tier's metal, darkest first: copper, iron, silver, gold, blood. */
export const TIER_METAL = [
  ['#4a2a14', '#a8682e', '#e0a060'],
  ['#2e2c3a', '#7a7890', '#c4c2d8'],
  ['#5a5a70', '#c8c8dc', '#ffffff'],
  ['#6a4410', '#e0a030', '#fff0a0'],
  ['#5a0812', '#d8243a', '#ffc0a8'],
];

/** A stone as the painter needs it. */
export interface ArtStone {
  id: number;
  kind: StoneKind;
  tier: number;
  big: boolean;
}

/** What the board shows. */
export interface BoardView {
  /** The stone set in each place, or null. */
  stones: (ArtStone | null)[];
  /** The shard each place turns to each of its four lines (in `placeLines` order), or null with no stone. */
  shards: (number | null)[][];
  /** Which of the twenty lines are lit. */
  lit: boolean[];
  /** The place whose set stone is picked: a turning ring round it. */
  picked: number | null;
  /** The place marked with red corners (the one shown, or the picked stone's target). */
  marked: number | null;
  /** The places the stone in hand fits, or null with none in hand. */
  fits: boolean[] | null;
  /** A line shown apart (the one a shard under the pointer faces), or null. */
  face: number | null;
}

type Ctx = CanvasRenderingContext2D;

function hex2rgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const MIXED = new Map<string, string>();
function mix(a: string, b: string, t: number): string {
  const q = Math.round(t * 32);
  const key = a + b + q;
  let out = MIXED.get(key);
  if (out) return out;
  const A = hex2rgb(a);
  const B = hex2rgb(b);
  const u = q / 32;
  out = '#' + [0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round(A[i] + (B[i] - A[i]) * u))).toString(16).padStart(2, '0')).join('');
  if (MIXED.size > 4000) MIXED.clear();
  MIXED.set(key, out);
  return out;
}
function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
/** What `px` and `rect` paint with: a canvas, or a `plot`. */
type Pen = Pick<Ctx, 'fillStyle' | 'fillRect'>;
function px(g: Pen, x: number, y: number, c: string) {
  g.fillStyle = c;
  g.fillRect(x | 0, y | 0, 1, 1);
}
function rect(g: Pen, x: number, y: number, w: number, h: number, c: string) {
  g.fillStyle = c;
  g.fillRect(x | 0, y | 0, w | 0, h | 0);
}
/**
 * A pen for whole pixels of solid colour that writes them straight into one image, put on a canvas by `onto`. The
 * disc is some 65,000 of them, and with a canvas call each the page's first opening stood still for it.
 */
function plot(w: number, h: number): Pen & { dot(x: number, y: number, word: number): void; onto(g: Ctx): void } {
  const cells = new Uint32Array(w * h);
  let named = '';
  let ink = 0;
  return {
    get fillStyle() {
      return named;
    },
    set fillStyle(c) {
      if (c !== named) ink = abgr((named = c as string));
    },
    dot(x, y, word) {
      cells[y * w + x] = word;
    },
    fillRect(x, y, rw, rh) {
      for (let yy = Math.max(0, y); yy < Math.min(h, y + rh); yy++) for (let xx = Math.max(0, x); xx < Math.min(w, x + rw); xx++) cells[yy * w + xx] = ink;
    },
    onto(g) {
      const image = g.createImageData(w, h);
      new Uint32Array(image.data.buffer).set(cells);
      g.putImageData(image, 0, 0);
    },
  };
}
function glow(g: Ctx, cx: number, cy: number, r: number, color: string, a: number) {
  if (a <= 0) return;
  const grd = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  const [R, G, B] = hex2rgb(color);
  grd.addColorStop(0, `rgba(${R},${G},${B},${a})`);
  grd.addColorStop(1, `rgba(${R},${G},${B},0)`);
  g.fillStyle = grd;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
}
function sheet(w: number, h: number): { c: HTMLCanvasElement; d: Ctx } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.oncontextrestored = graphicsBack;
  const d = c.getContext('2d');
  return d ? { c, d } : null;
}

/* ---------------------------------------------------------------- the board's shape */

interface Node {
  p: [number, number];
  big: boolean;
  /** Its angle on the circle (points only). */
  a: number;
  /** Its lines, in `LINES` order, and the direction each leaves it in. */
  lines: number[];
  dirs: number[];
}

/** A line along the circle (between two points) is an arc; the star's are straight. */
const isArc = (line: number) => PLACES[LINES[line][0]].kind !== null && PLACES[LINES[line][1]].kind !== null;

const NODES: Node[] = PLACES.map((pl, n) => {
  const p: [number, number] = [PB.cx + pl.x * PB.r, PB.cy + pl.y * PB.r];
  const a = Math.atan2(pl.y, pl.x);
  const lines = LINES.flatMap(([x, y], i) => (x === n || y === n ? [i] : []));
  return { p, big: pl.kind !== null, a, lines, dirs: [] };
});
for (const [n, nd] of NODES.entries()) {
  nd.dirs = nd.lines.map((line) => {
    const [x, y] = LINES[line];
    const o = x === n ? y : x;
    if (!isArc(line)) return Math.atan2(NODES[o].p[1] - nd.p[1], NODES[o].p[0] - nd.p[0]);
    // along the circle's tangent, toward the other point
    let d = NODES[o].a - nd.a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return nd.a + (d > 0 ? Math.PI / 2 : -Math.PI / 2);
  });
}

/** Points along a line: a straight run, or the circle between two points. */
function pathOf(line: number): [number, number][] {
  const A = NODES[LINES[line][0]];
  const B = NODES[LINES[line][1]];
  const out: [number, number][] = [];
  if (!isArc(line)) {
    const len = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]);
    const steps = Math.ceil(len * 1.5);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      out.push([A.p[0] + (B.p[0] - A.p[0]) * u, A.p[1] + (B.p[1] - A.p[1]) * u]);
    }
    return out;
  }
  const a0 = A.a;
  let d = B.a - A.a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const steps = Math.ceil(Math.abs(d) * PB.r * 1.5);
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (d * i) / steps;
    out.push([PB.cx + Math.cos(a) * PB.r, PB.cy + Math.sin(a) * PB.r]);
  }
  return out;
}
const PATHS = LINES.map((_, i) => pathOf(i));
/** The star's outline (its points and crossings in turn round the middle), for the dark inside it. */
const STAR = NODES.map((nd) => nd.p).sort((a, b) => Math.atan2(a[1] - PB.cy, a[0] - PB.cx) - Math.atan2(b[1] - PB.cy, b[0] - PB.cx));

/** Where a place is on the board, as shares of its side (0 to 1), and how big its socket is: for the buttons over the canvas. */
export function placeBox(place: number): { x: number; y: number; r: number } {
  const nd = NODES[place];
  return { x: nd.p[0] / PENTA_ART, y: nd.p[1] / PENTA_ART, r: (nd.big ? 19 : 14) / PENTA_ART };
}

const SOCKET = { L: 17, S: 12 };
const RADIUS = { L: 17, S: 12 };
const BODY = { L: 10.5, S: 7 };
const CORE = { L: 4.5, S: 3 };
const ROOT = { L: 4.3, S: 3 };
const LIGHT = [-0.6, -0.8];
const sizeOf = (big: boolean) => (big ? 'L' : 'S');

/** Runes for the band round the circle: 3x5 marks. */
const STAVES = [
  ['x..', 'xx.', 'x.x', 'x..', 'x..'],
  ['xxx', 'x.x', 'x.x', 'x.x', 'x.x'],
  ['x..', 'xx.', 'x.x', 'xx.', 'x..'],
  ['x.x', 'x.x', '.x.', 'x.x', 'x.x'],
  ['xx.', 'x.x', 'xx.', 'x.x', 'x.x'],
  ['..x', '.x.', 'x..', '.x.', '..x'],
  ['x.x', 'x.x', 'xxx', 'x.x', 'x.x'],
  ['.x.', 'xx.', '.x.', '.xx', '.x.'],
  ['.x.', '.x.', '.x.', '.x.', '.x.'],
  ['x.x', 'xxx', '.x.', '.x.', '.x.'],
  ['.x.', 'xxx', 'x.x', '.x.', '.x.'],
  ['xx.', 'x.x', 'xx.', 'x.x', 'xx.'],
  ['.x.', 'x.x', '.x.', 'x.x', '.x.'],
  ['x.x', 'xxx', 'x.x', 'x.x', 'x.x'],
  ['x..', 'x..', 'x..', 'x..', 'xxx'],
];
const RUNE_R = PB.r + 14;
const RUNES = (() => {
  const rr = rng(404);
  const n = 40;
  return Array.from({ length: n }, (_, i) => ({ a: -Math.PI / 2 + (i / n) * Math.PI * 2, rows: STAVES[Math.floor(rr() * STAVES.length)] }));
})();
function runeAt(g: Pen, rune: { a: number; rows: string[] }, col: string, shadow: string | null) {
  const x0 = Math.round(PB.cx + Math.cos(rune.a) * RUNE_R) - 1;
  const y0 = Math.round(PB.cy + Math.sin(rune.a) * RUNE_R) - 2;
  rune.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== 'x') return;
      if (shadow) px(g, x0 + x + 1, y0 + y + 1, shadow);
      px(g, x0 + x, y0 + y, col);
    }),
  );
}

/* ---------------------------------------------------------------- the disc, cut once */

/** The steps `mix` takes from one colour to another, as words: the disc asks for one of them at every pixel. */
const ramp = (a: string, b: string) => Array.from({ length: 33 }, (_, q) => abgr(mix(a, b, q / 32)));

let DISC: HTMLCanvasElement | null = null;
function disc(): HTMLCanvasElement | null {
  if (DISC) return DISC;
  const s = sheet(PENTA_ART, PENTA_ART);
  if (!s) return null;
  const d = plot(PENTA_ART, PENTA_ART);
  const [stone, rim, band] = [ramp('#120b14', '#241824'), ramp('#1c1220', '#4a3646'), ramp('#0f0910', '#1a111a')];
  const [cut, ring] = [abgr('#0c070d'), abgr('#2e2030')];
  const R0 = PB.r + 25;
  for (let yy = -R0; yy <= R0; yy++)
    for (let xx = -R0; xx <= R0; xx++) {
      const dd = Math.hypot(xx, yy);
      if (dd > R0) continue;
      const n1 = hash((xx + 300) >> 3, (yy + 300) >> 3);
      const n2 = hash((xx + 300) >> 1, (yy + 300) >> 1);
      const n3 = hash(xx + 300, yy + 300);
      const v = n1 * 0.5 + n2 * 0.3 + n3 * 0.2;
      let col = stone[Math.round(v * 32)];
      const lightSide = (-xx - yy) / (dd || 1);
      if (dd > R0 - 3) col = rim[Math.round(Math.max(0, Math.min(1, 0.5 + 0.5 * lightSide * (dd > R0 - 1.5 ? 1 : -0.4))) * 32)];
      else if (dd > R0 - 5) col = cut;
      else if (dd > RUNE_R - 5 && dd < RUNE_R + 5) col = band[Math.round(n2 * 32)];
      else if (Math.abs(dd - (RUNE_R - 6)) < 0.7 || Math.abs(dd - (RUNE_R + 6)) < 0.7) col = ring;
      d.dot(PB.cx + xx, PB.cy + yy, col);
    }
  // hairline cracks wandering across the stone
  const cr = rng(31);
  for (let c = 0; c < 9; c++) {
    const a = cr() * Math.PI * 2;
    const r0 = 30 + cr() * 70;
    let x = PB.cx + Math.cos(a) * r0;
    let y = PB.cy + Math.sin(a) * r0;
    let dir = cr() * Math.PI * 2;
    const len = 14 + cr() * 24;
    for (let k = 0; k < len; k++) {
      dir += (cr() - 0.5) * 0.9;
      x += Math.cos(dir);
      y += Math.sin(dir);
      if (Math.hypot(x - PB.cx, y - PB.cy) > PB.r + 8) break;
      px(d, x, y, '#09050a');
      if (cr() < 0.3) px(d, x + 1, y + 1, '#2a1c2a');
    }
  }
  for (const rune of RUNES) runeAt(d, rune, '#2c1f2c', '#060306');
  // grooves: a dark cut with a lit lower lip
  for (const path of PATHS) for (const [x, y] of path) rect(d, x - 1, y - 1, 3, 3, '#0a060b');
  for (const path of PATHS)
    for (const [x, y] of path) {
      px(d, x + 1, y + 1, '#2a1c2a');
      px(d, x, y, '#050305');
    }
  // sockets: an iron collar with rivets round a dark hollow
  for (const nd of NODES) {
    const R = SOCKET[sizeOf(nd.big)];
    for (let yy = -R - 1; yy <= R + 1; yy++)
      for (let xx = -R - 1; xx <= R + 1; xx++) {
        const dd = Math.hypot(xx, yy);
        if (dd > R + 1) continue;
        const ls = (-xx - yy) / (dd || 1);
        const col =
          dd > R - 0.5
            ? '#060306'
            : dd > R - 3
              ? mix('#241a26', '#5a4858', Math.max(0, Math.min(1, 0.5 + 0.45 * ls)))
              : dd > R - 4
                ? '#0a060b'
                : mix('#050305', '#120b13', Math.max(0, Math.min(1, (dd / R) * (0.5 - 0.5 * ls))));
        px(d, nd.p[0] + xx, nd.p[1] + yy, col);
      }
    const rv = nd.big ? 8 : 6;
    for (let i = 0; i < rv; i++) {
      const a = (i / rv) * Math.PI * 2 + Math.PI / rv;
      const x = nd.p[0] + Math.cos(a) * (R - 1.5);
      const y = nd.p[1] + Math.sin(a) * (R - 1.5);
      px(d, x, y, '#8a7888');
      px(d, x + 1, y + 1, '#120b13');
    }
  }
  d.onto(s.d);
  DISC = s.c;
  return DISC;
}

/* ---------------------------------------------------------------- stones */

/** Four tones of crystal for a shard's colour, darkest first; prismatic is pearl. */
function crystal(c: number): string[] {
  if (c === PRISM) return ['#5a5270', '#b4acd0', '#ece6ff', '#ffffff'];
  const b = SHARD_INK[c] ?? SHARD_INK[0];
  return [mix(b, '#07040a', 0.5), mix(b, '#0a0610', 0.18), mix(b, '#ffffff', 0.12), mix(b, '#ffffff', 0.65)];
}

interface Sprite {
  c: HTMLCanvasElement;
  o: number;
  veins: [number, number][];
}
const SPRITES = new Map<string, Sprite>();
/** A pixel of a stone's image, counted from its middle, as one number, and back. */
const cellAt = (x: number, y: number) => (y + 32) * 64 + x + 32;
const cellX = (at: number) => (at & 63) - 32;
const cellY = (at: number) => (at >> 6) - 32;
const SHADOW = 0x80000000;
const round8 = (x: number, y: number) => Math.max(Math.hypot(x, y), (Math.abs(x) + Math.abs(y)) * 0.74);

/**
 * A stone's image: a star-cut crystal. Its shards grow from behind the gem along `dirs`, each cut from crystal of its
 * colour; the gem is blackened glass that takes its kind's colour where the light strikes, in a setting of its tier's
 * metal. With no `dirs` it is the gem alone (a stone off the board).
 */
function stoneSprite(s: ArtStone, dirs: number[], cols: (number | null)[]): Sprite | null {
  const key = `${s.id}|${s.kind}|${s.tier}|${cols.join('')}|${dirs.length}`;
  const had = SPRITES.get(key);
  if (had) return had;
  if (SPRITES.size > 300) SPRITES.clear();
  const sz = sizeOf(s.big);
  const L = s.big;
  const R = RADIUS[sz];
  const rb = BODY[sz];
  const M = TIER_METAL[Math.max(0, Math.min(TIER_METAL.length - 1, s.tier - 1))];
  const ink = STONE_INK[s.kind];
  const W = R * 2 + 5;
  const o = R + 2;
  const made = sheet(W, W);
  if (!made) return null;
  const d = plot(W, W);
  // 1. the shards
  const shards = new Map<number, { T: string[]; along: number; across: number; ux: number; uy: number; prism: boolean }>();
  dirs.forEach((a, p) => {
    const col = cols[p] ?? 0;
    const T = crystal(col);
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const w0 = ROOT[sz];
    const start = rb - 3;
    for (let y = -R - 1; y <= R + 1; y++)
      for (let x = -R - 1; x <= R + 1; x++) {
        const along = x * ux + y * uy;
        const across = -x * uy + y * ux;
        if (along < start - 1 || along > R) continue;
        const q = (along - start) / (R - start);
        const barb = (along + p * 0.7) % 2.6 < 0.9 && q > 0.15 && q < 0.8 ? 0.9 * (1 - q) : 0;
        const hw = w0 * (1 - q * q) + barb;
        if (Math.abs(across) > hw + 0.3) continue;
        const prev = shards.get(cellAt(x, y));
        if (prev && prev.along > along) continue;
        shards.set(cellAt(x, y), { T, along, across, ux, uy, prism: col === PRISM });
      }
  });
  // 2. the gem
  const body = new Map<number, number>();
  for (let y = -Math.ceil(rb); y <= rb; y++)
    for (let x = -Math.ceil(rb); x <= rb; x++) {
      const e = round8(x, y);
      if (e <= rb) body.set(cellAt(x, y), e);
    }
  const tones = ['#040206', '#0a060d', '#130c16', mix('#140c16', ink, 0.3), mix('#140c16', ink, 0.62)];
  const table = rb * 0.52;
  const facets = 8;
  // its shadow, half black, a pixel down and to the right
  for (const cells of [shards, body]) for (const at of cells.keys()) d.dot(o + cellX(at) + 1, o + cellY(at) + 1, SHADOW);
  // thorns of blackened iron between the shards
  const sorted = dirs.slice().sort((p, q) => p - q);
  sorted.forEach((a, i) => {
    let b = sorted[(i + 1) % sorted.length];
    if (b <= a) b += Math.PI * 2;
    const gap = b - a;
    if (gap < 0.8) return;
    const len = L ? 4.5 : 3.5;
    for (const off of gap > 2 ? [-0.25, 0.25] : [0]) {
      const ang = (a + b) / 2 + off * gap;
      for (let k2 = 0; k2 <= len * 2; k2++) {
        const u = k2 / (len * 2);
        const r = rb - 1 + u * len;
        const w = (1 - u) * (L ? 1 : 0.7);
        for (let o2 = -w; o2 <= w + 0.01; o2 += 0.5) {
          const X = Math.round(Math.cos(ang) * r - Math.sin(ang) * o2);
          const Y = Math.round(Math.sin(ang) * r + Math.cos(ang) * o2);
          const lit2 = Math.cos(ang) * LIGHT[0] + Math.sin(ang) * LIGHT[1] + o2 * 0.4;
          px(d, o + X, o + Y, u > 0.8 ? '#4a0a14' : lit2 > 0.3 ? '#4a3c48' : o2 < -0.3 ? '#0c080e' : '#241a24');
        }
      }
    }
  });
  for (const [key2, v] of shards) {
    if (body.has(key2)) continue;
    const [x, y] = [cellX(key2), cellY(key2)];
    const T = v.T;
    const side = v.across >= 0 ? 1 : -1;
    const lt = -v.uy * side * LIGHT[0] + v.ux * side * LIGHT[1];
    const tip = v.along / R;
    let col = lt > 0.3 ? T[2] : lt > -0.3 ? T[1] : T[0];
    if (Math.abs(v.across) < 0.55) col = mix(col, T[3], Math.min(1, 0.45 + 0.4 * tip));
    if (v.prism) col = mix(col, SHARD_INK[Math.floor(hash(x + 40, y + 40) * 5) % 5], 0.15);
    const edge = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([a, b]) => {
      const n = cellAt(x + a, y + b);
      return !shards.has(n) && !body.has(n);
    });
    if (edge) col = mix(T[1], '#000000', 0.55);
    if (tip > 0.9 && Math.abs(v.across) < 0.6) col = T[3];
    px(d, o + x, o + y, col);
  }
  for (const [key2, e] of body) {
    const [x, y] = [cellX(key2), cellY(key2)];
    const dd = Math.hypot(x, y);
    const ang = Math.atan2(y, x);
    const ls = (x * LIGHT[0] + y * LIGHT[1]) / (dd || 1);
    let col: string;
    if (e > rb - 1.2) col = e > rb - 0.5 ? '#050206' : mix(ls > 0.35 ? M[2] : ls > -0.35 ? M[1] : M[0], '#000000', 0.35);
    else if (e > table) {
      const turn = ((ang + Math.PI) / (Math.PI * 2)) * facets + 0.5;
      const f = Math.floor(turn) % facets;
      const fa = (f / facets) * Math.PI * 2 - Math.PI;
      const face = Math.cos(fa) * LIGHT[0] + Math.sin(fa) * LIGHT[1];
      col = tones[face > 0.7 ? 4 : face > 0.2 ? 3 : face > -0.3 ? 2 : face > -0.75 ? 1 : 0];
      const frac = turn % 1;
      if (frac < 0.06 || frac > 0.94) col = mix(col, '#000000', 0.25);
    } else {
      const across2 = (x - y) / (table * 1.4);
      const down = (x + y) / (table * 2);
      const glowIn = Math.max(0, 1 - Math.hypot(x, y) / table);
      col = mix(down > 0.25 ? tones[2] : down > -0.2 ? tones[1] : tones[0], mix(ink, '#000000', 0.45), glowIn * 0.8);
      if (Math.abs(e - table) < 0.7) col = mix(col, tones[3], 0.5);
      if (Math.abs(across2) < 0.15 && down < -0.1 && down > -0.45) col = mix(tones[3], '#ffffff', 0.15);
    }
    px(d, o + x, o + y, col);
  }
  // fissures where the stone's power shows through
  const veins: [number, number][] = [];
  const vr = rng(s.id * 97 + 13);
  for (let v = 0; v < (L ? 3 : 2); v++) {
    let a = vr() * Math.PI * 2;
    let x = Math.cos(a) * 1.5;
    let y = Math.sin(a) * 1.5;
    for (let step = 0; step < rb * 1.1; step++) {
      a += (vr() - 0.5) * 1.1;
      x += Math.cos(a) * 0.8;
      y += Math.sin(a) * 0.8;
      const X = Math.round(x);
      const Y = Math.round(y);
      const e = body.get(cellAt(X, Y));
      if (e == null || e > rb - 1.4) break;
      px(d, o + X, o + Y, mix(ink, '#000000', 0.4));
      veins.push([X, Y]);
      if (vr() < 0.2) {
        const bx = X + (vr() < 0.5 ? 1 : -1);
        const by = Y + (vr() < 0.5 ? 1 : 0);
        const e2 = body.get(cellAt(bx, by));
        if (e2 != null && e2 < rb - 1.4) px(d, o + bx, o + by, mix(ink, '#000000', 0.5));
      }
    }
  }
  d.onto(made.d);
  const out = { c: made.c, o, veins };
  // A stone off the board is painted once, into its own image (`stoneArt`).
  if (dirs.length) SPRITES.set(key, out);
  return out;
}

/** A slow surge of power: swells, holds a moment, ebbs. */
function surge(t: number, ph: number): number {
  const v = 0.5 + 0.5 * Math.sin(t * 1.5 + ph * 6.28);
  return v * v;
}

/** A stone, alive: its shards throwing light, its rune burning, power in its fissures; on the board it drips and smokes. */
function drawStone(g: Ctx, x0: number, y0: number, s: ArtStone, dirs: number[], cols: (number | null)[], t: number, picked: boolean, board: boolean) {
  const x = Math.round(x0);
  const y = Math.round(y0);
  const sz = sizeOf(s.big);
  const R = RADIUS[sz];
  const rb = BODY[sz];
  const ink = STONE_INK[s.kind];
  const shards = dirs.map((a, p) => {
    const c = cols[p] ?? 0;
    return { ux: Math.cos(a), uy: Math.sin(a), a, col: c === PRISM ? SHARD_INK[Math.floor(t * 2 + p) % 5] : SHARD_INK[c], beat: 0.5 + 0.5 * Math.sin(t * 2.6 + p * 1.7 + s.id) };
  });
  for (const sh of shards) glow(g, x + sh.ux * (rb + 2), y + sh.uy * (rb + 2), s.big ? 10 : 7, sh.col, 0.28 + 0.14 * sh.beat);
  const spr = stoneSprite(s, dirs, cols);
  if (!spr) return;
  g.drawImage(spr.c, x - spr.o, y - spr.o);
  g.globalCompositeOperation = 'lighter';
  for (const sh of shards) {
    glow(g, x + sh.ux * (R - 4), y + sh.uy * (R - 4), s.big ? 5.5 : 4, sh.col, 0.45 + 0.3 * sh.beat);
    for (let k2 = 0; k2 < 2; k2++) {
      const life = (t * 0.9 + k2 * 0.5 + hash(s.id, (sh.a * 10) | 0)) % 1;
      const rr = R + life * 7;
      const wob = Math.sin(t * 9 + k2 * 3) * 0.8;
      g.globalAlpha = (1 - life) * 0.9;
      px(g, x + sh.ux * rr - sh.uy * wob, y + sh.uy * rr + sh.ux * wob, mix(sh.col, '#ffffff', 0.35));
    }
    g.globalAlpha = 1;
  }
  g.globalCompositeOperation = 'source-over';
  const heart = surge(t, hash(s.id, 5));
  // the rune, burning in the black glass
  glow(g, x, y, CORE[sz] + 3, mix(ink, '#ffffff', 0.2), 0.15 + 0.25 * heart);
  const rows = STONE_GLYPH[s.kind];
  const gw = rows[0].length;
  const gh = rows.length;
  const on = (gx: number, gy: number) => rows[gy]?.[gx] === 'x';
  for (let gy = 0; gy < gh; gy++)
    for (let gx = 0; gx < gw; gx++) {
      if (!on(gx, gy)) continue;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
      ]) {
        if (on(gx + a, gy + b)) continue;
        g.globalAlpha = 0.55;
        px(g, x - (gw >> 1) + gx + a, y - (gh >> 1) + gy + b, '#05020a');
      }
    }
  g.globalAlpha = 1;
  const runeInk = mix(mix(ink, '#ff3446', 0.15), '#ffffff', 0.35 + 0.5 * heart);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) if (on(gx, gy)) px(g, x - (gw >> 1) + gx, y - (gh >> 1) + gy, runeInk);
  // power swells up the fissures, flowing out from the middle
  const veinInk = mix(ink, '#ffffff', 0.2);
  for (const [vx, vy] of spr.veins) {
    g.globalAlpha = 0.12 + 0.55 * surge(t - Math.hypot(vx, vy) * 0.08, hash(s.id, 5));
    px(g, x + vx, y + vy, veinInk);
  }
  g.globalAlpha = 1;
  glow(g, x, y, rb + 7, '#ff1a2a', 0.1 * heart);
  if (board) {
    // thick drops of its own colour well up under the gem, stretch, and fall
    for (let dI = 0; dI < 2; dI++) {
      const cyc = 4 + hash(s.id, 80 + dI) * 3;
      const p = (t + hash(s.id, 81 + dI) * 10) % cyc;
      const dx = Math.round((hash(s.id, 82 + dI) - 0.5) * rb * 1.1);
      const yb = y + Math.round(Math.sqrt(Math.max(0, rb * rb - dx * dx))) - 1;
      const hot = mix(ink, '#ffffff', 0.35);
      const dark = mix(ink, '#000000', 0.55);
      const grow = Math.min(1, p / 2);
      const stretch = p < 2 ? grow * 3 : 3 + (p - 2) * 1.5;
      const fall = p > 2.6 ? (p - 2.6) ** 2 * 18 : 0;
      const fade = fall > 0 ? Math.max(0, 1 - fall / 14) : 1;
      const neck = Math.min(stretch, fall > 0 ? Math.max(0, 3 - fall) : stretch);
      for (let yy = 0; yy < neck; yy++) {
        px(g, x + dx, yb + yy, yy < 1 ? hot : ink);
        px(g, x + dx + 1, yb + yy, dark);
      }
      if (fade > 0) {
        const dy = yb + stretch + fall;
        const w = grow > 0.5 ? 2 : 1;
        g.globalAlpha = fade;
        rect(g, x + dx, dy, w, w + 1, ink);
        px(g, x + dx, dy, hot);
        if (w > 1) px(g, x + dx + 1, dy + w, dark);
        g.globalCompositeOperation = 'lighter';
        glow(g, x + dx + 0.5, dy + 1, 4, ink, 0.35 * fade);
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;
      }
    }
    // smoke curls off it, and now and then an ember
    for (let k2 = 0; k2 < 3; k2++) {
      const life = (t * 0.28 + hash(s.id, k2 + 50)) % 1;
      const sx = x + (hash(s.id, k2 + 60) - 0.5) * rb * 1.2 + Math.sin(t * 1.5 + k2 * 2) * 2 * life;
      const sy = y - rb * 0.5 - life * 14;
      g.globalAlpha = (1 - life) * Math.min(1, life * 5) * 0.4;
      rect(g, sx - 1, sy - 1, 2 + (life > 0.5 ? 1 : 0), 2, life < 0.3 ? '#2a1420' : '#1a0c14');
    }
    g.globalAlpha = 1;
    const beat = t * 0.45 + hash(s.id, 70);
    if (hash(s.id, Math.floor(beat)) < 0.6) {
      const life = beat % 1;
      g.globalAlpha = 1 - life;
      px(g, x + Math.sin(t * 3 + s.id) * 3, y - rb * 0.6 - life * 16, life < 0.4 ? '#ffb070' : '#e8283c');
      g.globalAlpha = 1;
    }
  }
  if (picked) {
    const R2 = R + 5;
    for (let i = 0; i < 32; i += 2) {
      const a = (i / 32) * Math.PI * 2 + t * 1.5;
      px(g, x + Math.cos(a) * R2, y + Math.sin(a) * R2, '#ffffff');
      px(g, x + Math.cos(a + 0.05) * R2, y + Math.sin(a + 0.05) * R2, '#ffd0c8');
    }
  }
}

/** A cut chip of a shard's colour: a stone off the board shows its four as a row under its gem. */
const CHIP = ['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'];
const ART = new Map<string, string>();
/** The canvas they are painted on, one after another. */
let artSheet: ReturnType<typeof sheet> = null;

/**
 * A stone off the board (in the pouch, on its card) as an image address: its gem, and its shards as a row of four
 * cut chips under it, sorted, since on the board they settle by themselves and only how many of each it has matters.
 * 40 art pixels square. Empty where there is no canvas to paint on (tests).
 */
export function stoneArt(s: ArtStone, shards: number[]): string {
  const cols = shards.slice().sort((a, b) => a - b);
  const key = `${s.id}|${s.kind}|${s.tier}|${cols.join('')}`;
  const had = ART.get(key);
  if (had !== undefined) return had;
  if (ART.size > 400) ART.clear();
  let out = '';
  const made = (artSheet ??= sheet(40, 40));
  if (made) {
    const g = made.d;
    g.clearRect(0, 0, 40, 40);
    drawStone(g, 20, 14, s, [], [], 0.9, false, false);
    cols.forEach((c, i) => {
      const T = crystal(c);
      const cx = 20 - 12 + i * 8;
      CHIP.forEach((row, yy) =>
        [...row].forEach((ch, xx) => {
          if (ch !== 'x') return;
          const up = CHIP[yy - 1]?.[xx] === 'x';
          const down = CHIP[yy + 1]?.[xx] === 'x';
          const edge = !up || !down || row[xx - 1] !== 'x' || row[xx + 1] !== 'x';
          px(g, cx + xx - 3, 32 + yy - 3, edge ? (xx < 3 || yy < 3 ? T[1] : T[0]) : xx < 3 ? T[3] : T[2]);
        }),
      );
    });
    try {
      out = made.c.toDataURL();
    } catch {
      out = '';
    }
  }
  ART.set(key, out);
  return out;
}

/* ---------------------------------------------------------------- empty settings */

interface Seat {
  c: HTMLCanvasElement;
  o: number;
  grooves: [number, number, number, number][];
  edge: [number, number][];
}
const SEATS = new Map<number, Seat>();

/** How often the graphics were lost: what a board keeps for itself is painted anew after it. */
let losses = 0;
whenGraphicsLost(() => {
  DISC = null;
  artSheet = null;
  SPRITES.clear();
  SEATS.clear();
  losses++;
});

/** An empty setting: the seat of the missing stone cut into a plate, engraved with its facets, and on a point with the rune of the one stone it takes. */
function seatSprite(n: number): Seat | null {
  const had = SEATS.get(n);
  if (had) return had;
  const nd = NODES[n];
  const sz = sizeOf(nd.big);
  const R = SOCKET[sz];
  const rb = BODY[sz] + 0.4;
  const reach = R - 0.5;
  const w0 = ROOT[sz] * 0.85;
  const W = R * 2 + 5;
  const o = R + 2;
  const made = sheet(W, W);
  if (!made) return null;
  const d = made.d;
  const chan = (x: number, y: number) => {
    for (const a of nd.dirs) {
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const al = x * ux + y * uy;
      const ac = -x * uy + y * ux;
      if (al < rb - 3 || al > reach) continue;
      const q = (al - (rb - 3)) / (reach - rb + 3);
      if (Math.abs(ac) <= w0 * (1 - q * q) + 0.6) return { ac, q };
    }
    return null;
  };
  const inSeat = (x: number, y: number) => round8(x, y) <= rb || !!chan(x, y);
  const grooves: Seat['grooves'] = [];
  const edge: Seat['edge'] = [];
  for (let y = -R - 1; y <= R + 1; y++)
    for (let x = -R - 1; x <= R + 1; x++) {
      const dd = Math.hypot(x, y);
      if (!inSeat(x, y)) {
        if (dd > R - 3.2) continue;
        const v = hash((x + 60) >> 1, (y + 60) >> 1) * 0.6 + hash(x + 60, y + 60 + n) * 0.4;
        let col = mix('#2c2130', '#3e3042', v);
        if (inSeat(x + 1, y + 1) || inSeat(x + 1, y) || inSeat(x, y + 1)) col = '#7a6678';
        else if (inSeat(x - 1, y - 1) || inSeat(x - 1, y) || inSeat(x, y - 1)) col = '#160f18';
        px(d, o + x, o + y, col);
        continue;
      }
      let col = mix('#030104', '#0e0910', Math.min(1, Math.hypot(x, y) / rb));
      const wallUL = !inSeat(x - 1, y - 1) || !inSeat(x - 1, y) || !inSeat(x, y - 1);
      const wallDR = !inSeat(x + 1, y + 1) || !inSeat(x + 1, y) || !inSeat(x, y + 1);
      if (wallUL) col = '#020103';
      else if (wallDR) col = '#3a2c3c';
      if (wallUL || wallDR) edge.push([x, y]);
      px(d, o + x, o + y, col);
      const e = round8(x, y);
      const ch = e > rb ? chan(x, y) : null;
      if (!wallUL && !wallDR) {
        const table = Math.abs(e - rb * 0.52) < 0.55;
        const a8 = (Math.atan2(y, x) * 8) / (Math.PI * 2);
        const spoke = e > rb * 0.52 && e < rb - 1 && Math.abs(a8 - Math.round(a8)) * ((e * Math.PI * 2) / 8) < 0.5;
        const slot = !!ch && Math.abs(ch.ac) < 0.5 && ch.q < 0.85;
        if (table || spoke || slot) {
          px(d, o + x, o + y, '#150509');
          grooves.push([x, y, slot && ch ? 1 + ch.q : e / rb, spoke ? 0.45 : 1]);
        }
      }
    }
  const kind = PLACES[n].kind;
  if (kind) {
    const gl = STONE_GLYPH[kind];
    gl.forEach((row, gy) =>
      [...row].forEach((ch, gx) => {
        if (ch !== 'x') return;
        const x = gx - (gl[0].length >> 1);
        const y = gy - (gl.length >> 1);
        px(d, o + x, o + y, '#150509');
        px(d, o + x + 1, o + y + 1, '#2a1e2c');
        grooves.push([x, y, 0.2, 1]);
      }),
    );
  }
  const sp = { c: made.c, o, grooves, edge };
  SEATS.set(n, sp);
  return sp;
}

function drawWell(g: Ctx, n: number, t: number, want: boolean, heat: number) {
  const sp = seatSprite(n);
  if (!sp) return;
  const nd = NODES[n];
  const x = Math.round(nd.p[0]);
  const y = Math.round(nd.p[1]);
  const rb = BODY[sizeOf(nd.big)];
  g.drawImage(sp.c, x - sp.o, y - sp.o);
  const breath = surge(t * 0.6, hash(n, 2));
  const call = want ? 0.5 + 0.5 * Math.sin(t * 5 + n) : 0;
  g.globalCompositeOperation = 'lighter';
  glow(g, x, y, rb + 3, '#ff1a2c', 0.06 + 0.08 * breath + 0.12 * heat + 0.25 * call);
  g.globalCompositeOperation = 'source-over';
  for (const [gx, gy, r, wt] of sp.grooves) {
    const wave = surge(t * 0.6 - r * 0.6, hash(n, 2));
    g.globalAlpha = Math.min(1, (0.3 + 0.45 * wave + 0.25 * heat + 0.5 * call) * wt);
    px(g, x + gx, y + gy, wave > 0.7 || call > 0.6 ? '#ff3a44' : '#b0142a');
  }
  if (want) {
    g.globalAlpha = 0.35 + 0.5 * call;
    for (const [ex, ey] of sp.edge) px(g, x + ex, y + ey, '#ff5a5a');
  }
  g.globalAlpha = 1;
}

/** Four red corners round a place's socket, breathing slowly: the place shown; fainter, a place the stone in hand fits. */
function drawCorners(g: Ctx, n: number, t: number, strength: number) {
  const nd = NODES[n];
  const x = Math.round(nd.p[0]);
  const y = Math.round(nd.p[1]);
  const r = SOCKET[sizeOf(nd.big)] + 4;
  const arm = nd.big ? 5 : 4;
  g.globalAlpha = (0.75 + 0.25 * Math.sin(t * 3)) * strength;
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const cx = x + sx * r;
    const cy = y + sy * r;
    for (let i = 0; i < arm; i++) {
      px(g, cx - sx * i, cy, '#ff5a5a');
      px(g, cx, cy - sy * i, '#ff5a5a');
    }
    px(g, cx + sx, cy + sy, '#000');
  }
  g.globalAlpha = 1;
}

/* ---------------------------------------------------------------- the eclipse at its heart */

const SPIKES = Array.from({ length: 13 }, (_, k) => ({
  a: (k / 13) * Math.PI * 2 + (hash(k, 900) - 0.5) * 0.35,
  len: 0.55 + hash(k, 901) * 0.75,
  w: 0.18 + hash(k, 902) * 0.2,
  ph: hash(k, 903) * 6.28,
  sp: 1.2 + hash(k, 904) * 1.4,
}));
const CORONA = ['#fff4ec', '#ffb0a0', '#ff5a5a', '#e8283c', '#a0101e', '#5a0812'];
/** The corona's reach is worked out for this many directions a frame, not for every pixel. */
const RAYS = 180;
const flames = new Float32Array(RAYS);

/** The corona's own small image: its pixels as 32-bit words (alpha, blue, green, red). */
const CORONA_R = 50;
const CORONA_N = CORONA_R * 2 + 1;
const abgr = (hex: string, a = 255) => {
  const [r, gg, b] = hex2rgb(hex);
  return ((a << 24) | (b << 16) | (gg << 8) | r) >>> 0;
};
const CORONA_BGR = CORONA.map((c) => abgr(c, 0));
const BLACK = abgr('#000000');
const DISK_RIM = abgr('#1a0408');
const SPARK = abgr('#ff5a5a');
let coronaImg: { d: Ctx; data: ImageData; buf: Uint32Array; far: Float64Array; ray: Uint8Array } | null | undefined;
function coronaSheet() {
  if (coronaImg !== undefined) return coronaImg;
  const sh = sheet(CORONA_N, CORONA_N);
  if (!sh) return (coronaImg = null);
  const data = sh.d.createImageData(CORONA_N, CORONA_N);
  // How far each pixel lies from the middle and which ray it is in: the same in every frame.
  const far = new Float64Array(CORONA_N * CORONA_N);
  const ray = new Uint8Array(CORONA_N * CORONA_N);
  for (let at = 0; at < far.length; at++) {
    const [xx, yy] = [(at % CORONA_N) - CORONA_R, Math.floor(at / CORONA_N) - CORONA_R];
    far[at] = Math.hypot(xx, yy);
    ray[at] = Math.min(RAYS - 1, Math.floor(((Math.atan2(yy, xx) + Math.PI) / (Math.PI * 2)) * RAYS));
  }
  return (coronaImg = { d: sh.d, data, buf: new Uint32Array(data.data.buffer), far, ray });
}
function eclipse(g: Ctx, t: number, f: number, heat: number, eyeOpen: number) {
  const disk = 5 + 4 * f;
  const reach = 2 + 15 * (0.15 + 0.85 * heat);
  const breath = 1 + 0.06 * Math.sin(t * 2.6);
  const rot = t * 0.12;
  const tick = Math.floor(t * 10);
  glow(g, PB.cx, PB.cy, disk + reach * 2.2, '#ff2030', 0.08 + 0.35 * heat);
  for (let i = 0; i < RAYS; i++) {
    const ang = (i / RAYS) * Math.PI * 2 - Math.PI;
    let L = 0.28 + 0.06 * Math.sin(ang * 7 + t * 3);
    for (const sp of SPIKES) {
      const d = Math.abs(((((ang - sp.a - rot) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const k = Math.max(0, 1 - d / sp.w);
      if (k > 0) L += sp.len * k * k * (0.75 + 0.25 * Math.sin(t * sp.sp + sp.ph));
    }
    flames[i] = L * reach * breath;
  }
  const R = Math.min(CORONA_R, Math.ceil(disk + reach * 2.3));
  const alpha = 0.35 + 0.65 * Math.min(1, f * 1.4);
  // Thousands of pixels a frame: they are written into one small image and drawn once.
  const img = coronaSheet();
  if (img) {
    const { d, data, buf, far, ray } = img;
    buf.fill(0);
    const A = Math.round(alpha * 255) << 24;
    for (let yy = -R; yy <= R; yy++)
      for (let xx = -R; xx <= R; xx++) {
        const at = (yy + CORONA_R) * CORONA_N + xx + CORONA_R;
        const dd = far[at];
        if (dd > R) continue;
        if (dd <= disk) {
          buf[at] = dd > disk - 1 ? DISK_RIM : BLACK;
          continue;
        }
        const u = (dd - disk) / flames[ray[at]];
        if (u > 1) {
          if (u < 1.6 && hash(xx * 13 + yy, tick) > 1 - 0.03 * heat) buf[at] = SPARK;
          continue;
        }
        const i = Math.min(5, Math.floor(u * 6 * (0.65 + 0.35 * f) + (1 - heat) * 2.2));
        if (u > 0.8 && hash(xx + 99, yy + tick) < 0.35) continue;
        buf[at] = A | CORONA_BGR[i];
      }
    d.putImageData(data, 0, 0);
    g.drawImage(d.canvas, PB.cx - CORONA_R, PB.cy - CORONA_R);
  }
  g.globalAlpha = 1;
  // the black sun: a dark sheen turning on it, and red power seeping off its lower edge
  const sheen = Math.round(disk * 0.55);
  for (let k2 = -sheen; k2 <= sheen; k2++) {
    const a = t * 0.3 + k2 * 0.09;
    g.globalAlpha = (0.12 + 0.2 * f) * (1 - Math.abs(k2) / (sheen + 1));
    px(g, Math.round(PB.cx + Math.cos(a) * (disk - 2)), Math.round(PB.cy + Math.sin(a) * (disk - 2)), '#5a0812');
  }
  g.globalAlpha = 1;
  if (f > 0)
    for (let k2 = 0; k2 < 3; k2++) {
      const cyc = 3 + hash(k2, 950) * 2;
      const p = (t + hash(k2, 951) * 6) % cyc;
      const dx = Math.round((k2 - 1) * disk * 0.5);
      const yb = PB.cy + Math.round(Math.sqrt(Math.max(0, disk * disk - dx * dx)));
      const len = Math.min(p, 2) * (2 + 3 * f);
      const fall = p > 2 ? (p - 2) ** 2 * 10 : 0;
      const a = Math.min(1, f * 2);
      g.globalAlpha = a;
      for (let yy = 0; yy < len - fall * 0.3; yy++) px(g, PB.cx + dx, yb + yy, yy < 1 ? '#ff5a5a' : '#a0101e');
      if (fall < 12) {
        const dy = yb + len + fall;
        g.globalAlpha = a * (1 - fall / 12);
        rect(g, PB.cx + dx, dy, 1, 2, '#e8283c');
        px(g, PB.cx + dx, dy, '#ffb0a0');
      }
      g.globalAlpha = 1;
    }
  if (eyeOpen > 0.02) {
    // every line lit: the black sun opens, an eye with a slit pupil that looks about and blinks
    const open = eyeOpen * (t % 7 > 6.75 ? 0.1 : 1);
    const ew = Math.max(3, disk - 0.5);
    const eh = Math.max(0.5, ew * 0.62 * open);
    const look = Math.sin(t * 0.45) * ew * 0.25;
    for (let yy = -Math.ceil(eh); yy <= Math.ceil(eh); yy++)
      for (let xx = -Math.ceil(ew); xx <= Math.ceil(ew); xx++) {
        const lens = eh * (1 - (xx / ew) ** 2);
        if (Math.abs(yy) > lens || Math.abs(xx) > ew) continue;
        const di = Math.hypot(xx - look, yy) / (eh + 0.01);
        const lid = Math.abs(yy) > lens - 0.8;
        const slit = Math.abs(xx - look) < 0.75 && Math.abs(yy) < lens - 0.3;
        let col = lid ? '#4a0610' : di < 0.55 ? mix('#ffd0a0', '#ff5a3a', di / 0.55) : di < 1.05 ? mix('#e8283c', '#8a1424', (di - 0.55) / 0.5) : '#3a040c';
        if (slit) col = '#000000';
        px(g, PB.cx + xx, PB.cy + yy, col);
      }
  }
}

/* ---------------------------------------------------------------- the whole board */

/** What a board's painter remembers between frames. */
export interface BoardPainter {
  /** Paint the board for `now` (milliseconds), if a new frame is due; `still` holds one frame (reduced motion). */
  paint(ctx: CanvasRenderingContext2D, view: BoardView, now: number, still: boolean): void;
  /** Empty the images it kept (iOS counts every canvas against one budget). */
  drop(): void;
}

/** A burning line: its red halo, its edge with a wave of light running along it, the black of the rift and the dark specks in it. */
function rift(g: Ctx, ci: number, t: number, heat: number, fresh: number, reach: number, edgeCol: string): void {
  const path = PATHS[ci];
  const n = path.length - 1;
  const show = (i: number) => Math.min(i / n, 1 - i / n) <= reach / 2 + 0.001;
  for (let i = 0; i <= n; i += 2) {
    if (!show(i)) continue;
    const [x, y] = path[i];
    const wave = 0.5 + 0.5 * Math.sin((i / n) * 10 - t * 3 + ci);
    g.globalAlpha = Math.min(1, ((0.03 + 0.045 * heat) * (0.7 + 0.3 * wave) + 0.15 * fresh) * 2);
    rect(g, x - 7, y - 7, 14, 14, '#ff1a2a');
    g.globalAlpha = Math.min(1, ((0.06 + 0.1 * heat) * (0.75 + 0.25 * wave) + 0.25 * fresh) * 2);
    rect(g, x - 4, y - 4, 8, 8, '#ff2030');
  }
  g.globalAlpha = 1;
  for (let i = 0; i <= n; i++) {
    if (!show(i)) continue;
    const [x, y] = path[i];
    const wave = 0.5 + 0.5 * Math.sin((i / n) * 10 - t * 3 + ci);
    rect(g, x - 3, y - 3, 6, 6, mix(edgeCol, '#ff8a7a', Math.min(1, 0.25 * wave * heat + 0.6 * fresh)));
  }
  const core = fresh > 0 ? mix('#000000', '#ff5a5a', fresh * fresh) : '#000000';
  for (let i = 0; i <= n; i++) if (show(i)) rect(g, path[i][0] - 2, path[i][1] - 2, 4, 4, core);
  for (let i = 0; i <= n; i++) if (show(i) && Math.sin((i / n) * 22 - t * 3 + ci * 2) > 0.85) px(g, path[i][0] - 1, path[i][1] - 1, '#3a0610');
}
/** A settled line's wave comes round every `WAVE_S` seconds, in `WAVE_STEPS` steps: each step of all the settled lines is painted once and kept. */
const WAVE_S = (Math.PI * 2) / 3;
const WAVE_STEPS = 16;

/** How awake the board is, in a word: the canvas's caption. */
export function boardMood(lit: number): string {
  return lit >= LINES.length ? 'Awake' : lit >= 15 ? 'Burning' : lit >= 10 ? 'Stirring' : 'Dormant';
}

export function boardPainter(): BoardPainter {
  const litAt: (number | null)[] = LINES.map(() => null);
  const settle = PLACES.map(() => 0);
  let turns: string[] | null = null;
  let board = '';
  let flash = 0;
  let eyeOpen = 0;
  let frame = -1;
  let shown = '';
  let t0 = -1;
  // The settled lines, painted once for each step of their wave (`rift`), for the lines and heat in `kept`.
  const steps = new Map<number, HTMLCanvasElement>();
  let kept = '';
  const drop = () => {
    for (const c of steps.values()) c.width = c.height = 0;
    steps.clear();
  };
  return {
    drop,
    paint(ctx, view, now, still) {
      if (t0 < 0) t0 = now;
      const t = still ? 1.3 : (now - t0) / 1000 + 1.3;
      const f0 = Math.floor(t * FPS);
      const sig = still ? JSON.stringify(view) : '';
      if (still ? sig === shown : f0 === frame) return;
      const dt = frame < 0 ? 0 : Math.min(0.5, (f0 - frame) / FPS);
      frame = f0;
      shown = sig;
      const plate = disc();
      if (!plate) return;
      const g = ctx;
      // What changed on the board since the last frame: shards that turned land with a spark, and a change of stones flashes.
      const nowTurns = view.shards.map((x, n) => (view.stones[n] ? `${view.stones[n]!.id}:${x.join('')}` : ''));
      const nowBoard = view.stones.map((s) => (s ? `${s.id}${s.kind}${s.tier}` : '-')).join('|');
      if (turns && !still) {
        nowTurns.forEach((k, n) => {
          if (k && turns![n] && k !== turns![n]) settle[n] = 1;
        });
        if (nowBoard !== board) flash = 0.3;
      }
      turns = nowTurns;
      board = nowBoard;

      const lit = view.lit.filter(Boolean).length;
      const f = lit / LINES.length;
      const heat = f * f;
      const pulse = (Math.sin(t * (2 + 3 * f)) + 1) / 2;
      const N = PENTA_ART;
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      rect(g, 0, 0, N, N, '#060308');
      glow(g, PB.cx, PB.cy, 140, '#ff2030', 0.02 + 0.4 * heat + 0.08 * heat * pulse);
      g.drawImage(plate, 0, 0);
      // the runes wake in turn, from the top round
      const runesLit = Math.round(f * RUNES.length);
      for (let i = 0; i < runesLit; i++) runeAt(g, RUNES[i], mix('#8a1424', '#ff5a5a', (0.4 + 0.6 * heat) * (0.7 + 0.3 * hash(i, Math.floor(t * 6)))), null);
      // the star's inside is a hole that drinks the light
      g.save();
      g.beginPath();
      STAR.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      const deep = 0.5 + 0.45 * f;
      const vg = g.createRadialGradient(PB.cx, PB.cy, 0, PB.cx, PB.cy, PB.r);
      vg.addColorStop(0, `rgba(0,0,0,${deep})`);
      vg.addColorStop(0.5, `rgba(0,0,0,${deep * 0.85})`);
      vg.addColorStop(1, `rgba(10,0,4,${deep * 0.45})`);
      g.fillStyle = vg;
      g.fill();
      g.clip();
      for (const [w, a] of [
        [14, 0.04],
        [9, 0.07],
        [5, 0.1],
        [2, 0.16],
      ]) {
        g.lineWidth = w;
        g.strokeStyle = `rgba(232,40,60,${a * (0.2 + 1.7 * heat) * (0.8 + 0.2 * pulse)})`;
        g.stroke();
      }
      const threads = 14 + Math.round(40 * f);
      for (let i = 0; i < threads; i++) {
        const u = (t * (0.22 + 0.4 * f) + hash(i, 600)) % 1;
        const a = hash(i, 601) * Math.PI * 2 + u * 0.7;
        const r1 = 92 * (1 - u) ** 1.3;
        const len = 4 + 9 * (1 - u);
        for (let k = 0; k < len; k++) {
          const rr = r1 + k;
          g.globalAlpha = (0.07 + 0.35 * f) * (1 - k / len) * Math.min(1, (1 - u) * 3);
          px(g, PB.cx + Math.cos(a + k * 0.004) * rr, PB.cy + Math.sin(a + k * 0.004) * rr, u > 0.55 ? '#c0182c' : '#6a4a5a');
        }
      }
      g.globalAlpha = 1;
      g.restore();
      // motes of light pulled in and swallowed
      const motes = 18 + Math.round(50 * f);
      for (let i = 0; i < motes; i++) {
        const life = (t * (0.16 + 0.28 * f) + hash(i, 500)) % 1;
        const rr = (50 + hash(i, 501) * 62) * (1 - life) ** 1.6;
        const a = hash(i, 502) * Math.PI * 2 + life * (1.2 + 1.5 * f);
        g.globalAlpha = Math.min(1, life * 4) * (1 - life) * (0.35 + 0.65 * f);
        px(g, PB.cx + Math.cos(a) * rr, PB.cy + Math.sin(a) * rr, life > 0.6 ? '#ff3446' : i % 4 ? '#7a5a6a' : '#dcd2dc');
      }
      g.globalAlpha = 1;
      eyeOpen += ((f >= 1 ? 1 : 0) - eyeOpen) * Math.min(1, dt * 2.4);
      if (still) eyeOpen = f >= 1 ? 1 : 0;
      eclipse(g, t, f, heat, eyeOpen);
      // the lines: carved grooves until they catch, then rifts that burn red
      const edgeCol = mix('#6a0a16', '#e8283c', 0.35 + 0.65 * heat);
      // Lines that have burned a while are drawn from the kept steps of their wave; one that just caught is drawn live.
      view.lit.forEach((on, ci) => {
        if (!on) litAt[ci] = null;
        else if (litAt[ci] == null) litAt[ci] = !still && frame > 0 && dt > 0 ? t : t - 10;
      });
      const settled = view.lit.map((on, ci) => on && t - litAt[ci]! >= 1.2);
      const key = `${settled.map((x) => (x ? 1 : 0)).join('')}${lit}|${losses}`;
      if (key !== kept) {
        drop();
        kept = key;
      }
      if (settled.some(Boolean)) {
        const step = Math.floor(((t % WAVE_S) / WAVE_S) * WAVE_STEPS) % WAVE_STEPS;
        let layer = steps.get(step);
        if (!layer) {
          const sh = sheet(N, N);
          if (sh) {
            settled.forEach((x, ci) => x && rift(sh.d, ci, (step / WAVE_STEPS) * WAVE_S, heat, 0, 1, edgeCol));
            steps.set(step, (layer = sh.c));
          }
        }
        if (layer) g.drawImage(layer, 0, 0);
        else settled.fill(false);
      }
      view.lit.forEach((on, ci) => {
        const path = PATHS[ci];
        if (!on) return;
        const age = t - litAt[ci]!;
        const fresh = Math.max(0, 1 - age / 1.2);
        const reach = Math.min(1, age / 0.35);
        const n = path.length - 1;
        const tick2 = Math.floor(t * 14);
        if (!settled[ci]) rift(g, ci, t, heat, fresh, reach, edgeCol);
        if (reach === 1) {
          // specks of light drawn in from either side and swallowed by the black
          const rate = 0.5 + 0.4 * heat;
          for (let k = 0; k < 3 + Math.round(5 * heat); k++) {
            const beat = t * rate + hash(ci * 17 + k, 700);
            const life = beat % 1;
            const i = Math.min(n - 3, Math.floor(hash(ci * 17 + k, 701 + Math.floor(beat)) * n));
            const [x, y] = path[i];
            const [x2, y2] = path[i + 3];
            const dx = x2 - x;
            const dy = y2 - y;
            const l = Math.hypot(dx, dy) || 1;
            const side = k % 2 ? 1 : -1;
            const nx = (-dy / l) * side;
            const ny = (dx / l) * side;
            const dist = 4 + 11 * (1 - life) ** 1.5;
            g.globalAlpha = Math.min(1, life * 3) * (1 - life * 0.6) * (0.4 + 0.5 * heat);
            px(g, x + nx * dist, y + ny * dist, life > 0.7 ? '#ff5a5a' : '#c8b0b8');
            if (life < 0.5) px(g, x + nx * (dist + 1), y + ny * (dist + 1), '#5a4a52');
          }
          g.globalAlpha = 0.8;
          for (let k = 0; k < 1 + Math.round(2 * heat); k++) {
            const i = Math.min(n - 3, Math.floor(hash(ci * 31 + k, tick2) * n));
            const [x, y] = path[i];
            const [x2, y2] = path[i + 3];
            const side = hash(k, tick2 + ci) < 0.5 ? -1 : 1;
            const dx = x2 - x;
            const dy = y2 - y;
            const l = Math.hypot(dx, dy) || 1;
            px(g, x - (dy / l) * side * 3, y + (dx / l) * side * 3, '#ff6a5a');
          }
          g.globalAlpha = 1;
        }
        if (fresh > 0)
          for (const end of [path[0], path[n]]) {
            const rr = 4 + (1 - fresh) * 22;
            g.globalAlpha = fresh * 0.8;
            for (let a = 0; a < Math.PI * 2; a += 0.18) px(g, end[0] + Math.cos(a) * rr, end[1] + Math.sin(a) * rr, '#ff5a5a');
            g.globalAlpha = 1;
          }
      });
      // the line a shard under the pointer faces: pale marks along it
      if (view.face != null && PATHS[view.face]) {
        const path = PATHS[view.face];
        const march = Math.floor(t * 8);
        g.globalAlpha = 0.9;
        for (let i = 0; i < path.length; i++) if ((i + march) % 9 < 4) rect(g, path[i][0] - 1, path[i][1] - 1, 2, 2, '#fff4ec');
        g.globalAlpha = 1;
      }
      NODES.forEach((nd, n) => {
        const s = view.stones[n];
        const fits = !!view.fits?.[n];
        if (!s) {
          drawWell(g, n, t, fits || (view.marked === n && !view.fits), heat);
        } else {
          const mine = nd.lines.filter((line) => view.lit[line]).length;
          if (mine === 4) {
            g.globalCompositeOperation = 'lighter';
            glow(g, nd.p[0], nd.p[1], SOCKET[sizeOf(nd.big)] + 7, STONE_INK[s.kind], 0.18 + 0.08 * Math.sin(t * 2.4 + n));
            g.globalCompositeOperation = 'source-over';
          }
          drawStone(g, nd.p[0], nd.p[1], s, nd.dirs, view.shards[n], t, view.picked === n, true);
          if (settle[n] > 0) {
            const k = settle[n];
            const rb2 = BODY[sizeOf(nd.big)] + 3;
            g.globalCompositeOperation = 'lighter';
            for (const a of nd.dirs) {
              const sx = nd.p[0] + Math.cos(a) * rb2;
              const sy = nd.p[1] + Math.sin(a) * rb2;
              glow(g, sx, sy, 4 + 5 * (1 - k), '#ff5a5a', 0.6 * k);
              px(g, sx, sy, '#ffffff');
            }
            g.globalCompositeOperation = 'source-over';
            settle[n] = Math.max(0, k - dt * 2.1);
          }
        }
        if (view.marked === n) drawCorners(g, n, t, 1);
        else if (fits) drawCorners(g, n, t, 0.4);
      });
      if (flash > 0) {
        g.globalAlpha = flash * 0.5;
        rect(g, 0, 0, N, N, '#ff2030');
        g.globalAlpha = 1;
        flash = Math.max(0, flash - dt * 4.8);
      }
    },
  };
}
