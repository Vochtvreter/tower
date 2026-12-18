/** Authoring-only painters for the approved ordinary tower picker; the game loads their baked illustrations from tower-selection-refined.css. */
import type { TowerTheme } from '../../game/data';
import type { Pic } from './paint';
import { get, mix, pic, put, rect } from './paint';

export const SELECTOR_ART_SIZE = { w: 224, h: 420 } as const;
export const SELECTOR_THEMES = ['spire', 'fangs', 'beacon', 'ziggurat', 'needle'] as const;

type Point = readonly [number, number];
interface Palette { dark: string; shade: string; stone: string; light: string; edge: string; metal: string; roof: string; roofHi: string; lamp: string; ink: string }
const PALETTES: Record<TowerTheme, Palette> = {
  spire: { dark: '#282337', shade: '#433b55', stone: '#625775', light: '#8e809c', edge: '#c4b8c2', metal: '#ac8059', roof: '#743644', roofHi: '#c26a6a', lamp: '#ffc776', ink: '#100e1b' },
  fangs: { dark: '#14282d', shade: '#25434a', stone: '#41636a', light: '#749499', edge: '#a9bdba', metal: '#a69a6b', roof: '#23464e', roofHi: '#5d8e92', lamp: '#e8b87b', ink: '#08161b' },
  beacon: { dark: '#12272d', shade: '#23434a', stone: '#44666c', light: '#75999b', edge: '#b3c9c4', metal: '#b69c58', roof: '#244951', roofHi: '#608f91', lamp: '#ffda86', ink: '#07151b' },
  ziggurat: { dark: '#382a27', shade: '#634939', stone: '#92704c', light: '#c6a06b', edge: '#ead1a0', metal: '#e3b65e', roof: '#8b6340', roofHi: '#cfac6d', lamp: '#83d7c4', ink: '#1b141d' },
  needle: { dark: '#100e20', shade: '#221d3b', stone: '#3b315a', light: '#675986', edge: '#bca8d4', metal: '#9b89bd', roof: '#372c58', roofHi: '#7c67a7', lamp: '#d3b6ff', ink: '#070610' },
};

function color(theme: TowerTheme): Palette {
  return { ...PALETTES[theme] };
}
function rgba(c: string, a: number) { return c + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0'); }
function fill(p: Pic, x: number, y: number, w: number, h: number, c: string | null) { rect(p, Math.round(x), Math.round(y), Math.round(w), Math.round(h), c, false); }
function dot(p: Pic, x: number, y: number, c: string | null) { put(p, Math.round(x), Math.round(y), c, false); }
function line(p: Pic, x0: number, y0: number, x1: number, y1: number, c: string, width = 1) {
  const count = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= count; i++) fill(p, x0 + (x1 - x0) * i / count - (width - 1) / 2, y0 + (y1 - y0) * i / count - (width - 1) / 2, width, width, c);
}
function polygon(p: Pic, points: readonly Point[], c: string) {
  const top = Math.max(0, Math.floor(Math.min(...points.map(v => v[1]))));
  const bottom = Math.min(p.h - 1, Math.ceil(Math.max(...points.map(v => v[1]))));
  for (let y = top; y <= bottom; y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) fill(p, Math.ceil(xs[i]), y, Math.floor(xs[i + 1]) - Math.ceil(xs[i]) + 1, 1, c);
  }
}
function ellipse(p: Pic, x: number, y: number, rx: number, ry: number, c: string | null) {
  for (let yy = Math.floor(y - ry); yy <= y + ry; yy++) {
    const span = rx * Math.sqrt(Math.max(0, 1 - ((yy - y) / ry) ** 2));
    fill(p, x - span, yy, span * 2, 1, c);
  }
}
function glow(p: Pic, cx: number, cy: number, rx: number, ry: number, c: string, strength: number) {
  for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(p.h, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(p.w, cx + rx); x++) {
    const f = Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2);
    const a = Math.round(f * f * strength * 96) / 96;
    if (!a) continue;
    const old = get(p, x, y, false);
    if (old && old.length === 7) dot(p, x, y, mix(old, c, a));
    else dot(p, x, y, rgba(c, Math.max(a, old ? parseInt(old.slice(7, 9), 16) / 255 : 0)));
  }
}

function arch(p: Pic, x: number, y: number, w: number, h: number, c: string, thickness = 1) {
  const rise = Math.min(8, Math.floor(w / 3));
  line(p, x, y + rise, x, y + h, c, thickness);
  line(p, x + w, y + rise, x + w, y + h, c, thickness);
  line(p, x, y + rise, x + w / 2, y, c, thickness);
  line(p, x + w / 2, y, x + w, y + rise, c, thickness);
}
function masonryFace(p: Pic, x: number, y: number, w: number, h: number, c: Palette, course = 10) {
  fill(p, x, y, w, h, c.shade);
  for (let row = 0; row * course < h; row++) {
    const yy = y + row * course, off = row % 2 ? 9 : 0;
    for (let xx = x - off; xx < x + w; xx += 18) {
      const a = Math.max(x, xx), b = Math.min(x + w, xx + 17), hh = Math.min(course - 1, y + h - yy);
      if (b <= a || hh <= 0) continue;
      const stone = mix(c.stone, c.shade, ((row * 17 + xx * 7) % 13 + 13) % 13 / 100);
      fill(p, a, yy, b - a, hh, stone);
      fill(p, a, yy, b - a, 1, mix(c.light, stone, 0.6));
      fill(p, b - 1, yy + 1, 1, Math.max(1, hh - 1), mix(c.shade, c.dark, 0.2));
    }
  }
  for (let dx = 0; dx < w; dx++) {
    const shade = Math.max(0, dx / w - 0.55) * 0.6;
    if (!shade) continue;
    for (let yy = y; yy < y + h; yy++) {
      const old = get(p, x + dx, yy, false);
      if (old) dot(p, x + dx, yy, mix(old, c.dark, shade));
    }
  }
}
function ledge(p: Pic, x: number, y: number, w: number, c: Palette, metal = false) {
  fill(p, x - 2, y, w + 4, 2, c.ink);
  fill(p, x - 2, y + 2, w + 4, 2, metal ? c.metal : c.light);
  fill(p, x - 1, y + 4, w + 2, 3, metal ? mix(c.metal, c.shade, 0.5) : c.shade);
  fill(p, x + 1, y + 7, w - 2, 2, rgba(c.ink, 0.85));
}
function block(p: Pic, x: number, y: number, w: number, h: number, c: Palette, depth = 7, course = 10) {
  fill(p, x - 2, y - 2, w + 4, h + 4, c.ink);
  polygon(p, [[x + w - depth, y], [x + w, y - 3], [x + w, y + h - 4], [x + w - depth, y + h]], c.dark);
  masonryFace(p, x, y, w - depth, h, c, course);
  fill(p, x, y, 2, h, c.light);
  fill(p, x + w - depth - 2, y, 2, h, c.shade);
  for (let yy = y + 2; yy < y + h - 3; yy += course) {
    fill(p, x, yy, 5, Math.min(5, y + h - yy), mix(c.light, c.stone, 0.3));
    fill(p, x + w - depth - 6, yy, 4, Math.min(5, y + h - yy), c.shade);
  }
  line(p, x + w - depth, y, x + w - depth, y + h, c.ink);
  line(p, x + w - depth + 1, y + 1, x + w - depth + 1, y + h - 2, mix(c.light, c.dark, 0.6));
}
function window(p: Pic, x: number, y: number, w: number, h: number, c: Palette, lit = false, onlyLight = false) {
  if (!onlyLight) {
    polygon(p, [[x - 2, y + 4], [x + w / 2, y - 2], [x + w + 2, y + 4], [x + w + 2, y + h + 2], [x - 2, y + h + 2]], c.shade);
    arch(p, x - 1, y - 1, w + 2, h + 1, c.light);
    polygon(p, [[x, y + 4], [x + w / 2, y], [x + w, y + 4], [x + w, y + h], [x, y + h]], c.ink);
    fill(p, x - 2, y + h, w + 4, 2, c.light);
    fill(p, x - 1, y + h + 2, w + 3, 2, c.dark);
  }
  if (lit) {
    glow(p, x + w / 2, y + h / 2 + 1, w + 8, h + 6, c.lamp, 0.23);
    polygon(p, [[x + 1, y + 4], [x + w / 2, y + 1], [x + w - 1, y + 4], [x + w - 1, y + h - 1], [x + 1, y + h - 1]], mix(c.lamp, c.roof, 0.25));
    fill(p, x + 2, y + 5, Math.max(1, w - 4), h - 7, c.lamp);
    line(p, x + w / 2, y + 3, x + w / 2, y + h, c.dark);
    if (h > 14) line(p, x, y + 9, x + w, y + 9, c.dark);
  }
}
function roof(p: Pic, cx: number, y: number, w: number, h: number, c: Palette) {
  polygon(p, [[cx, y - 3], [cx + w / 2 + 3, y + h], [cx - w / 2 - 3, y + h]], c.ink);
  for (let row = 0; row < h; row++) {
    const span = row / h * w / 2;
    fill(p, cx - span, y + row, span * 2, 1, mix(c.roofHi, c.roof, row / h * 0.5));
    fill(p, cx + span * 0.14, y + row, span * 0.86, 1, mix(c.roof, c.dark, 0.22));
    if (row % 6 === 5) line(p, cx - span, y + row, cx + span, y + row, c.dark);
    if (row % 6 === 0) line(p, cx - span, y + row, cx + span * 0.14, y + row, mix(c.roofHi, c.edge, 0.18));
    for (let xx = Math.ceil(cx - span); xx < cx + span; xx++) if ((xx + (Math.floor(row / 6) % 2 ? 5 : 0)) % 10 === 0 && row % 6 > 0) dot(p, xx, y + row, mix(c.roof, c.dark, 0.45));
  }
  ledge(p, cx - w / 2, y + h, w, c);
}
function battlements(p: Pic, x: number, y: number, w: number, c: Palette) {
  ledge(p, x, y, w, c);
  for (let xx = x; xx < x + w - 3; xx += 12) {
    fill(p, xx, y - 6, 7, 7, c.stone);
    fill(p, xx, y - 6, 7, 1, c.edge);
    fill(p, xx + 6, y - 5, 1, 6, c.dark);
  }
}
function bridge(p: Pic, x: number, y: number, w: number, c: Palette) {
  fill(p, x, y + 7, w, 9, c.ink);
  fill(p, x, y + 7, w, 3, c.light);
  fill(p, x, y + 10, w, 4, c.shade);
  for (let xx = x + 3; xx < x + w; xx += 9) {
    fill(p, xx, y - 3, 2, 11, c.light);
    line(p, xx, y + 15, xx + 6, y + 20, c.shade, 2);
  }
  line(p, x, y - 3, x + w, y - 3, c.metal, 2);
}
function flag(p: Pic, x: number, y: number, c: Palette, red = false) {
  fill(p, x, y, 2, 22, c.light);
  polygon(p, [[x + 2, y + 1], [x + 17, y + 3], [x + 13, y + 8], [x + 16, y + 12], [x + 2, y + 10]], red ? '#a64e5c' : c.lamp);
  line(p, x + 3, y + 2, x + 15, y + 4, red ? '#d38c8b' : '#ffe9bb');
}
/** Spire lamps stay in the native 12 bottom-up 28px progress bands, independently of its exterior masses. */
export const SPIRE_SELECTOR_LIGHTS = [
  [[60, 7, 12], [158, 7, 12]],
  [[71, 8, 15], [143, 8, 15]],
  [[74, 8, 15], [137, 8, 15]],
  [[48, 6, 13], [87, 8, 13], [139, 8, 13]],
  [[47, 7, 16], [91, 8, 16], [136, 8, 16]],
  [[47, 7, 14], [88, 8, 14], [130, 8, 14]],
  [[47, 7, 13], [91, 8, 13], [144, 8, 13]],
  [[96, 8, 14], [148, 8, 14]],
  [[110, 8, 16], [151, 8, 16]],
  [[110, 8, 16], [151, 8, 16], [186, 7, 16]],
  [[110, 8, 16], [151, 8, 16]],
  [[112, 8, 12], [150, 8, 12]],
].map((row, floor) => ({
  floor,
  top: SELECTOR_ART_SIZE.h - (floor + 1) * 28,
  bottom: SELECTOR_ART_SIZE.h - floor * 28,
  windows: row.map(([x, w, h]) => ({ x, y: SELECTOR_ART_SIZE.h - (floor + 1) * 28 + [7, 7, 7, 12, 7, 11, 10, 11, 7, 7, 7, 12][floor], w, h })),
}));

/** The Spire alone has a leaning roof ridge, with unequal slopes and a swept lower edge. */
function spireRoof(p: Pic, c: Palette) {
  const apex: Point = [146, 17], left: Point = [82, 84], right: Point = [189, 84];
  polygon(p, [[146, 13], [194, 86], [77, 86]], c.ink);
  for (let y = 17; y < 85; y++) {
    const t = (y - apex[1]) / (left[1] - apex[1]);
    const sweep = t > 0.8 ? (t - 0.8) * 20 : 0;
    const x0 = apex[0] + (left[0] - apex[0]) * t - sweep;
    const x1 = apex[0] + (right[0] - apex[0]) * t + sweep;
    const ridge = apex[0] - t * 9;
    fill(p, x0, y, ridge - x0, 1, mix(c.roofHi, c.roof, 0.1 + t * 0.3));
    fill(p, ridge, y, x1 - ridge, 1, mix(c.roof, c.dark, 0.2));
    if ((y - 17) % 6 === 0) line(p, x0, y, ridge, y, mix(c.roofHi, c.edge, 0.22));
    if ((y - 17) % 6 === 5) line(p, x0, y, x1, y, c.dark);
    for (let x = Math.ceil(x0); x < x1; x++) if ((x + (Math.floor((y - 17) / 6) % 2 ? 5 : 0)) % 10 === 0 && (y - 17) % 6 > 0) dot(p, x, y, mix(c.roof, c.dark, 0.4));
  }
  line(p, 146, 17, 137, 84, mix(c.roofHi, c.edge, 0.2));
  ledge(p, 80, 84, 112, c);
  // A small dormer and chimney make the profile recognisable without more tiers.
  fill(p, 112, 59, 15, 19, c.shade);
  roof(p, 119, 49, 23, 12, c);
  window(p, 116, 64, 5, 10, c);
  flag(p, 145, 0, c);
}

function spire(p: Pic, c: Palette, onlyLight = false) {
  if (!onlyLight) {
    // Broad overlapping bodies carry each offset. The spine never narrows to a neck.
    block(p, 45, 308, 143, 110, c, 11, 10);
    block(p, 54, 252, 116, 65, c, 9, 10);
    block(p, 75, 196, 108, 65, c, 9, 10);
    block(p, 94, 88, 88, 118, c, 9, 10);

    // Splayed buttresses tie the shifted masses into the base and middle keep.
    polygon(p, [[54, 258], [66, 258], [62, 399], [37, 413], [40, 389]], c.ink);
    polygon(p, [[55, 261], [63, 261], [59, 397], [41, 408], [44, 388]], c.shade);
    line(p, 55, 261, 44, 390, c.light, 2);
    for (let y = 281; y < 392; y += 20) line(p, 52 - (y - 281) / 20, y, 61, y, c.dark);
    polygon(p, [[163, 270], [174, 277], [197, 414], [177, 414]], c.ink);
    polygon(p, [[166, 276], [172, 280], [192, 410], [181, 410]], c.shade);
    line(p, 166, 276, 181, 409, c.light, 2);
    for (let y = 301; y < 405; y += 20) line(p, 170 + (y - 301) / 8, y, 178 + (y - 301) / 7, y, c.dark);

    ledge(p, 45, 306, 143, c);
    ledge(p, 54, 250, 116, c);
    ledge(p, 75, 194, 108, c);
    // Closely spaced supports replace the old unsupported shelf-like cantilevers.
    for (const [x, y] of [[61, 315], [156, 259], [83, 203], [171, 203]]) {
      polygon(p, [[x, y], [x + 11, y], [x + 9, y + 13], [x + 4, y + 20]], c.dark);
      polygon(p, [[x + 1, y], [x + 7, y], [x + 5, y + 13], [x + 3, y + 17]], c.light);
    }

    // One attached stair turret, grounded by its support instead of floating apart.
    block(p, 33, 225, 39, 112, c, 7, 8);
    polygon(p, [[33, 337], [72, 337], [66, 351], [56, 364], [43, 351]], c.dark);
    polygon(p, [[35, 337], [60, 337], [54, 356], [44, 347]], c.stone);
    line(p, 35, 339, 45, 347, c.light);
    roof(p, 52, 172, 55, 47, c);
    fill(p, 51, 160, 2, 14, c.metal); ellipse(p, 52, 159, 3, 3, c.edge);
    ledge(p, 33, 223, 39, c);

    // A compact upper oriel is supported directly against the main keep.
    block(p, 175, 140, 30, 30, c, 6, 8);
    roof(p, 189, 122, 34, 15, c);
    polygon(p, [[175, 170], [205, 170], [196, 180], [180, 191]], c.dark);
    polygon(p, [[177, 171], [196, 171], [180, 186]], c.light);
    fill(p, 112, 37, 9, 19, c.shade); ledge(p, 111, 35, 11, c);
    spireRoof(p, c);

    // A proper gate and stepped plinth give the whole leaning keep a firm foot.
    fill(p, 41, 410, 151, 8, c.ink);
    fill(p, 42, 411, 150, 2, c.light);
    fill(p, 39, 416, 157, 4, c.shade);
    window(p, 103, 378, 23, 38, c);
    polygon(p, [[105, 386], [114, 380], [124, 386], [124, 415], [105, 415]], '#392932');
    for (const x of [108, 112, 116, 120]) line(p, x, 387, x, 414, '#523842');
    line(p, 115, 382, 115, 415, c.ink);
    fill(p, 104, 393, 21, 2, c.dark); fill(p, 104, 407, 21, 2, c.dark);
    dot(p, 112, 402, c.metal); dot(p, 118, 402, c.metal);

    for (const [x, y, h] of [[169, 207, 32], [57, 343, 22]]) {
      fill(p, x - 2, y - 2, 15, 2, c.metal);
      polygon(p, [[x, y], [x + 11, y], [x + 11, y + h], [x + 6, y + h - 5], [x, y + h]], '#854450');
      fill(p, x + 1, y + 1, 2, h - 4, '#af6570');
      fill(p, x + 4, y + 5, 3, 2, c.metal);
    }
  }

  for (const band of SPIRE_SELECTOR_LIGHTS) {
    const target = onlyLight ? pic(p.w, p.h) : p;
    for (const w of band.windows) window(target, w.x, w.y, w.w, w.h, c, onlyLight, onlyLight);
    if (onlyLight) {
      // Future-floor halos cannot leak into a lower, already-beaten progress bin.
      for (let y = band.top; y < band.bottom; y++) for (let x = 0; x < p.w; x++) {
        const v = get(target, x, y, false);
        if (v) dot(p, x, y, v);
      }
    }
  }
}
function fangs(p: Pic, c: Palette) {
  glow(p, 112, 279, 108, 132, c.lamp, 0.1);
  bridge(p, 73, 179, 77, c); bridge(p, 73, 302, 77, c);
  block(p, 10, 391, 204, 27, c, 8);
  for (const [x, y, w] of [[17, 103, 70], [137, 72, 70]]) {
    block(p, x + 10, y, w - 20, 399 - y, c, 7);
    block(p, x, y + 21, w, 29, c, 7);
    ledge(p, x, y + 17, w, c);
    for (let yy = y + 69; yy < 380; yy += 66) { ledge(p, x + 8, yy, w - 16, c); window(p, x + 25, yy + 19, 10, 24, c, yy % 3 !== 0); }
    polygon(p, [[x + 3, y + 62], [x + 9, y + 62], [x + 12, 391], [x - 6, 391]], c.shade);
    line(p, x + 4, y + 64, x - 4, 390, c.light, 2);
    polygon(p, [[x + w - 7, y + 63], [x + w - 1, y + 63], [x + w + 5, 391], [x + w - 13, 391]], c.dark);
    roof(p, x + w / 2, y - 57, w + 4, 54, c);
    flag(p, x + w / 2 - 1, y - 79, c, true);
    window(p, x + 24, y + 20, 13, 24, c, true);
    for (let j = 0; j < 17; j++) fill(p, x + 4 + j % 3, 345 + j * 3, 3 + j % 4, 2, j % 3 ? '#395b46' : '#63836a');
  }
  window(p, 101, 395, 14, 23, c, true);
  fill(p, 155, 246, 11, 29, '#663b48');
  polygon(p, [[155, 275], [160, 269], [166, 275], [166, 246], [155, 246]], '#8b5160');
  line(p, 156, 248, 164, 248, c.metal);
}
function beacon(p: Pic, c: Palette) {
  glow(p, 112, 91, 94, 70, c.lamp, 0.26);
  block(p, 65, 138, 98, 273, c, 14, 10);
  for (const x of [70, 141]) { fill(p, x, 147, 6, 256, c.shade); fill(p, x, 147, 2, 256, c.edge); }
  for (const y of [187, 252, 320]) { ledge(p, 62, y, 103, c); window(p, 103, y + 20, 12, 30, c, y !== 252); }
  block(p, 48, 113, 130, 23, c, 9); ledge(p, 47, 108, 132, c, true);
  block(p, 62, 57, 103, 53, c, 11);
  fill(p, 73, 64, 77, 42, c.dark);
  glow(p, 112, 84, 48, 30, c.lamp, 0.4);
  fill(p, 77, 67, 69, 33, mix(c.lamp, '#ffffff', 0.12));
  fill(p, 83, 71, 57, 25, '#fff1bb');
  for (const x of [77, 99, 123, 145]) { fill(p, x, 63, 3, 42, c.shade); fill(p, x, 63, 1, 42, c.edge); }
  fill(p, 73, 81, 77, 3, c.metal);
  roof(p, 111, 23, 115, 30, c);
  fill(p, 109, 12, 3, 13, c.metal); ellipse(p, 110, 11, 4, 4, c.edge);
  for (let x = 49; x < 179; x += 10) fill(p, x, 98, 2, 15, c.light);
  fill(p, 46, 98, 135, 2, c.metal);
  block(p, 15, 328, 55, 81, c, 8); roof(p, 40, 300, 58, 25, c); window(p, 31, 347, 12, 25, c, true);
  block(p, 160, 353, 48, 57, c, 7); roof(p, 182, 333, 49, 18, c); window(p, 174, 365, 10, 20, c);
  for (let yy = 357; yy < 420; yy++) {
    const amount = (yy - 357) / 63;
    for (let xx = 0; xx < p.w; xx++) {
      const old = get(p, xx, yy, false);
      if (old) dot(p, xx, yy, mix(old.slice(0, 7), '#0c4853', 0.27 + amount * 0.55));
    }
  }
  for (let row = 0; row < 7; row++) {
    const y = 367 + row * 8;
    for (let x = (row % 2) * 12; x < 224; x += 31) {
      fill(p, x, y, 15 + row % 3 * 3, 1, rgba(row === 0 ? '#99d4ce' : '#5a9f9e', 0.7 - row * 0.06));
      fill(p, x + 5, y + 2, 9, 1, '#164f59');
    }
  }
}
function chain(p: Pic, x: number, from: number, to: number, c: Palette) {
  for (let y = from; y < to; y += 14) {
    ellipse(p, x + 1, y + 7, 6, 9, c.ink); ellipse(p, x, y + 6, 4, 7, c.metal); ellipse(p, x, y + 6, 2, 4, null);
    line(p, x - 3, y + 3, x - 3, y + 8, c.edge);
  }
}
function ziggurat(p: Pic, c: Palette) {
  glow(p, 112, 280, 105, 138, c.lamp, 0.11);
  chain(p, 25, 0, 119, c); chain(p, 199, 0, 119, c);
  for (const [x, y, w, h] of [[10, 111, 204, 58], [30, 169, 164, 51], [51, 220, 122, 50], [72, 270, 80, 46], [90, 316, 44, 37], [103, 353, 18, 30]]) {
    block(p, x, y, w, h, c, Math.min(9, w / 4), 12);
    ledge(p, x, y, w, c, true);
    for (let xx = x + 10; xx < x + w - 14; xx += 24) {
      fill(p, xx, y + 17, 9, Math.min(20, h - 19), c.dark);
      fill(p, xx + 1, y + 18, 7, 1, c.light);
      if (y < 275) { fill(p, xx + 4, y + 21, 1, 9, c.metal); fill(p, xx + 2, y + 25, 5, 1, c.metal); }
    }
    fill(p, x + 3, y + h - 4, w - 12, 2, c.metal);
    for (let xx = x + 8; xx < x + w - 8; xx += 16) fill(p, xx, y + h - 3, 4, 4, c.shade);
  }
  battlements(p, 7, 104, 210, c);
  block(p, 77, 72, 70, 33, c, 6, 8); roof(p, 111, 52, 74, 16, c);
  window(p, 102, 80, 14, 25, c, true);
  for (const x of [24, 196]) { fill(p, x - 6, 99, 14, 15, c.metal); fill(p, x - 3, 101, 7, 9, c.dark); }
  polygon(p, [[112, 379], [125, 393], [112, 413], [99, 393]], c.ink);
  glow(p, 112, 395, 27, 24, c.lamp, 0.24);
  polygon(p, [[112, 383], [120, 393], [112, 408], [104, 393]], '#4e9e9a');
  polygon(p, [[112, 383], [112, 403], [106, 393]], '#9ae1cf');
  ellipse(p, 112, 417, 49, 2, '#0b0a1480');
}
function glassSpire(p: Pic, x: number, y: number, w: number, h: number, c: Palette) {
  polygon(p, [[x + w / 2, y], [x + w * 0.72, y + h * 0.24], [x + w, y + h - 18], [x + w * 0.78, y + h], [x + w * 0.2, y + h], [x, y + h - 18], [x + w * 0.27, y + h * 0.24]], c.ink);
  polygon(p, [[x + w / 2, y + 5], [x + w * 0.54, y + h - 3], [x + 3, y + h - 18], [x + w * 0.3, y + h * 0.25]], c.shade);
  polygon(p, [[x + w / 2, y + 5], [x + w * 0.7, y + h * 0.25], [x + w - 3, y + h - 18], [x + w * 0.54, y + h - 3]], c.dark);
  polygon(p, [[x + w * 0.36, y + h * 0.26], [x + w * 0.45, y + h * 0.18], [x + w * 0.2, y + h * 0.88], [x + w * 0.11, y + h * 0.85]], mix(c.light, c.shade, 0.55));
  line(p, x + w / 2, y + 4, x + w * 0.54, y + h - 3, c.light);
  line(p, x + w * 0.3, y + h * 0.25, x + 3, y + h - 19, mix(c.edge, c.shade, 0.35));
}
function star(p: Pic, x: number, y: number, c: Palette, size = 8) {
  glow(p, x, y, size * 3, size * 3, c.lamp, 0.25);
  polygon(p, [[x, y - size], [x + 2, y - 2], [x + size, y], [x + 2, y + 2], [x, y + size], [x - 2, y + 2], [x - size, y], [x - 2, y - 2]], c.lamp);
  fill(p, x - 1, y - 1, 3, 3, '#f4eaff');
}
function needle(p: Pic, c: Palette) {
  glow(p, 112, 262, 92, 152, c.lamp, 0.1);
  for (const [x, y, w, h] of [[6, 232, 58, 52], [163, 147, 54, 51], [170, 335, 48, 43]]) {
    polygon(p, [[x, y + 20], [x + w, y + 20], [x + w - 9, y + h], [x + w / 2, y + h + 23], [x + 8, y + h]], c.ink);
    polygon(p, [[x + 3, y + 23], [x + w - 3, y + 23], [x + w / 2, y + h + 18]], c.shade);
    polygon(p, [[x + w / 2, y + 23], [x + w - 3, y + 23], [x + w / 2, y + h + 18]], c.dark);
    block(p, x + 3, y + 11, w - 6, 23, c, 6, 12); ledge(p, x + 1, y + 8, w - 2, c);
    roof(p, x + w / 2, y - 11, w - 4, 17, c);
    window(p, x + w / 2 - 5, y + 15, 8, 15, c, true);
    line(p, x + w / 2, y + h + 17, x + w / 2 + 2, y + h - 8, c.light);
  }
  line(p, 56, 253, 92, 238, rgba(c.metal, 0.65)); line(p, 135, 183, 166, 170, rgba(c.metal, 0.65)); line(p, 139, 357, 172, 353, rgba(c.metal, 0.65));
  glassSpire(p, 76, 46, 73, 370, c);
  for (const [y, w] of [[143, 43], [230, 52], [319, 63]]) {
    const x = 112 - w / 2;
    ledge(p, x, y, w, c, true);
    window(p, 106, y + 22, 10, 30, c, y !== 230);
    line(p, 95, y + 12, 91, y + 61, rgba(c.edge, 0.36));
  }
  polygon(p, [[112, 7], [129, 27], [112, 51], [95, 27]], c.ink);
  line(p, 112, 8, 127, 27, c.metal, 2); line(p, 127, 27, 112, 49, c.metal, 2); line(p, 112, 49, 97, 27, c.shade, 2); line(p, 97, 27, 112, 8, c.edge, 2);
  star(p, 112, 28, c, 10);
  for (const [x, y] of [[101, 114], [126, 202], [93, 298], [134, 385]]) star(p, x, y, c, 3);
}

const PAINTERS: Record<TowerTheme, (p: Pic, c: Palette) => void> = { spire, fangs, beacon, ziggurat, needle };

/** Bounded static illustration for ordinary selector towers; locked state is baked, never filtered at runtime. */
export function selectorTowerPic(theme: TowerTheme, { locked = false }: { locked?: boolean } = {}): Pic {
  const p = pic(SELECTOR_ART_SIZE.w, SELECTOR_ART_SIZE.h);
  PAINTERS[theme](p, color(theme));
  if (locked) for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v) continue;
    const n = parseInt(v.slice(1, 7), 16), l = ((n >> 16 & 255) * 0.2126 + (n >> 8 & 255) * 0.7152 + (n & 255) * 0.0722) / 255;
    const gray = mix('#141320', '#706a82', Math.min(1, l * 0.8));
    p.px[i] = gray + (v.length > 7 ? v.slice(7) : '');
  }
  return p;
}

/** The Crooked Spire's native best-floor lighting, clipped from below by its existing progress value. */
export function selectorProgressPic(): Pic {
  const p = pic(SELECTOR_ART_SIZE.w, SELECTOR_ART_SIZE.h);
  spire(p, color('spire'), true);
  return p;
}
