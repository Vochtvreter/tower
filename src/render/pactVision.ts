/**
 * The vision of the pacts as a scene (the owner's pick of three designs, 2026-12-21: "the altar"): the Blood Moon hangs
 * shut and cracked over the five demons on their plinths; while the vision weighs the pacts its eye opens, veins tear
 * across the sky and its gaze sweeps the demons that answered one by one; when it lands, the gaze holds on the demon
 * whose pact it picked. Drawn from `../ui/pacts/` (scripts/pact-art) on one small canvas, 240 art pixels wide and as tall
 * as its stage asks (135 at the least, more sky over the moon and a longer gaze down to the demons on a tall stage, so
 * the scene fills it: `sceneHeight`), scaled up without smoothing, a few times a second and only while the page is open.
 */

import { DEMONS } from '../game/data';
import { graphicsBack, whenGraphicsLost } from './kept';
import corvaneFace from '../ui/pacts/corvane-bg.png';
import corvane from '../ui/pacts/corvane.png';
import merrowFace from '../ui/pacts/merrow-bg.png';
import merrow from '../ui/pacts/merrow.png';
import ossuarFace from '../ui/pacts/ossuar-bg.png';
import ossuar from '../ui/pacts/ossuar.png';
import sahnkaFace from '../ui/pacts/sahnka-bg.png';
import sahnka from '../ui/pacts/sahnka.png';
import veshFace from '../ui/pacts/vesh-bg.png';
import vesh from '../ui/pacts/vesh.png';

/** The scene's width in art pixels, and its height on a stage no taller than wide by 16:9. */
export const SCENE_W = 240;
export const SCENE_H = 135;
/** The tallest the scene grows, in art pixels. */
const SCENE_MAX_H = 300;
const W = SCENE_W;
/** The scene's height in art pixels for a stage of this size (CSS pixels): what fills it, between 135 and 300. */
export function sceneHeight(w: number, h: number): number {
  return w > 0 && h > 0 ? Math.max(SCENE_H, Math.min(SCENE_MAX_H, Math.round((W * h) / w))) : SCENE_H;
}
/** Frames painted a second: the art moves in whole pixels. */
const FPS = 12;
/** Seconds the eye takes to open. */
const OPENING = 0.7;
/** The demons' figures in the order of `DEMONS`, for the scene. */
export const DEMON_FIGURES = [vesh, merrow, ossuar, sahnka, corvane];
/** The demons' portraits on their niches in the order of `DEMONS`, for the altar and its row (64 art pixels square). */
export const DEMON_FACES = [veshFace, merrowFace, ossuarFace, sahnkaFace, corvaneFace];

/** What the scene shows: the moon asleep, weighing, or holding its gaze on the demon it picked (its place in `DEMONS`). */
export interface SceneView {
  state: 'rest' | 'seek' | 'show';
  pick: number;
  /** How many demons have answered: the rest stand as shadows with no face. */
  answered: number;
}

type Ctx = CanvasRenderingContext2D;
interface Sprite {
  lit: HTMLCanvasElement;
  sil: HTMLCanvasElement;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hash = (x: number, y: number) => { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967296; };
const rgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const MIX: Record<string, string> = {};
const mix = (a: string, b: string, f: number): string => MIX[a + b + f] || (MIX[a + b + f] = (() => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * f).toString(16).padStart(2, '0')).join(''); })());
const pick = (ramp: string[], f: number, x: number, y: number) => { const v = Math.max(0, Math.min(0.9999, f)) * (ramp.length - 1); const i = Math.floor(v); return ramp[v - i > (BAYER[(x & 3) + (y & 3) * 4] + 0.5) / 16 ? i + 1 : i]; };
let g: Ctx;
const R = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const P = (x: number, y: number, c: string) => R(x, y, 1, 1, c);
const ring = (cx: number, cy: number, rx: number, ry: number, c: string, from = 0, to = Math.PI * 2) => { const n = Math.ceil(4 * (rx + ry)); for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; P(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, c); } };
const line = (x0: number, y0: number, x1: number, y1: number, c: string) => { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { P(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } };
const path = (pts: number[][], ox: number, oy: number, upto: number, c: string, tip?: string) => { for (let i = 1; i < Math.min(pts.length, upto); i++) line(ox + pts[i - 1][0], oy + pts[i - 1][1], ox + pts[i][0], oy + pts[i][1], i === upto - 1 && tip ? tip : c); };

const EYE = { cx: 120, cy: 40, r: 31, hw: 21, hh: 9.5 };
/** Laid out for the canvas's height (`layout`): the ground, the extra sky over the moon, the height. */
let LAND = 116;
let SKY = 0;
let H = SCENE_H;
/** Lays the scene out for a canvas this tall: the moon comes down by a third of the extra height, the ground by all of it. */
function layout(h: number) {
  H = h;
  SKY = Math.round((h - SCENE_H) / 3);
  EYE.cy = 40 + SKY;
  LAND = 116 + h - SCENE_H;
}
const XS = [32, 76, 120, 164, 208];
const COLS = DEMONS.map((d) => d.color);
const CRATERS: [number, number, number][] = [[-16, -14, 5], [14, -18, 3], [19, 11, 6], [-20, 12, 4], [3, 22, 3], [-6, -24, 3], [-26, -3, 2]];
const CRACKS = Array.from({ length: 10 }, (_, k) => {
  const a = (k / 10) * 6.283 + (hash(k, 7) - 0.5) * 0.4; let x = Math.cos(a) * 21, y = Math.sin(a) * 8; const pts: number[][] = [[x, y]]; let d = a;
  const n = 4 + Math.floor(hash(k, 3) * 6);
  for (let i = 0; i < n; i++) { d += (hash(k, i + 11) - 0.5) * 1.3; x += Math.cos(d) * 2.2; y += Math.sin(d) * 2.2; if (x * x + y * y > 28 * 28) break; pts.push([x, y]); }
  return pts;
});
const VEINS = Array.from({ length: 7 }, (_, k) => {
  const a = -3.3 + k * 0.58 + (hash(k, 21) - 0.5) * 0.3; let x = Math.cos(a) * 33, y = Math.sin(a) * 33; const pts: number[][] = [[x, y]]; let d = a;
  for (let i = 0; i < 12; i++) { d = a + (hash(k, i + 31) - 0.5) * 1.9; const l = 3 + hash(k, i + 51) * 3; x += Math.cos(d) * l; y += Math.sin(d) * l; pts.push([x, y]); }
  return pts;
});
const RIDGE = Array.from({ length: W }, (_, x) => Math.round(3 + Math.sin(x * 0.07) * 2 + Math.sin(x * 0.19 + 2) * 1.5 + hash(x >> 1, 77) * 2));

/** The demons as 32px sprites: their colours (from the 64px portrait, every other pixel) and their silhouette. */
function sprites(img: HTMLImageElement): Sprite {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d')!; x.drawImage(img, 0, 0, 64, 64);
  const d = x.getImageData(0, 0, 64, 64).data;
  const lit = document.createElement('canvas'); lit.width = 32; lit.height = 32; const lx = lit.getContext('2d')!;
  lit.oncontextrestored = graphicsBack;
  const sil = document.createElement('canvas'); sil.width = 32; sil.height = 32; const sx = sil.getContext('2d')!;
  const at = (X: number, Y: number) => d[(Y * 64 + X) * 4 + 3] > 0;
  for (let y = 0; y < 32; y++) for (let X = 0; X < 32; X++) {
    const xs = [[2 * X, 2 * y], [2 * X + 1, 2 * y], [2 * X, 2 * y + 1], [2 * X + 1, 2 * y + 1]].filter(([a, b]) => at(a, b));
    if (xs.length < 2) continue;
    // the brightest of the four keeps highlights alive at half size
    let best = 0, bv = -1;
    for (const [a, b] of xs) { const i = (b * 64 + a) * 4; const v = d[i] + d[i + 1] + d[i + 2]; if (v > bv && (bv < 0 || hash(a, b) > 0.35)) { bv = v; best = i; } }
    lx.fillStyle = `rgb(${d[best]},${d[best + 1]},${d[best + 2]})`; lx.fillRect(X, y, 1, 1);
    sx.fillStyle = '#050208'; sx.fillRect(X, y, 1, 1);
  }
  return { lit, sil };
}

const BACK: Record<string, HTMLCanvasElement> = {};
function backdrop(awake: number): HTMLCanvasElement {
  const key = `${awake}|${H}`;
  if (BACK[key]) return BACK[key];
  const c = document.createElement('canvas'); c.width = W; c.height = H; const keep = g; g = c.getContext('2d')!;
  const { cx, cy, r } = EYE;
  const sky = awake ? ['#040107', '#07020a', '#0c030e', '#130412', '#1d0515', '#2b0719', '#3f0a1d', '#5a0e21', '#7a1426'] : ['#030106', '#050208', '#08030b', '#0c040f', '#120513', '#190617', '#22071a'];
  for (let y = 0; y < LAND + 2; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - cx, (y - cy) * 1.12) - r;
    const halo = Math.pow(Math.max(0, 1 - d / (awake ? 70 : 46)), awake ? 2.2 : 2.6);
    const low = Math.pow(Math.max(0, (y - 60 - SKY) / (LAND - 58 - SKY)), 2) * (awake ? 0.3 : 0.14);
    P(x, y, pick(sky, halo * 0.92 + low + (hash(x >> 1, y >> 1) - 0.5) * 0.05, x, y));
  }
  const moon = awake ? ['#1c030a', '#32050f', '#4e0816', '#6e0c1c', '#931224', '#b81a2e', '#d6303c'] : ['#14030a', '#22040d', '#360611', '#4e0816', '#680b1b', '#821022', '#9a1628'];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const dd = x * x + y * y; if (dd > r * r) continue;
    let f = 0.78 - Math.hypot(x + 11, y + 12) / (r * 1.75);
    if (awake) f += Math.max(0, 0.34 - Math.hypot(x, y * 1.6) / 50);
    f += (hash(x + 99, y + 55) - 0.5) * 0.16 + (hash((x + 60) >> 2, (y + 60) >> 2) - 0.5) * 0.14;
    for (const [qx, qy, qr] of CRATERS) { const q = Math.hypot(x - qx, y - qy); if (q < qr) f -= 0.2 - (x - qx + y - qy > qr * 0.5 ? 0.3 : 0); else if (q < qr + 1 && x - qx + y - qy < 0) f -= 0.12; }
    if (dd > (r - 2) * (r - 2)) f -= 0.22;
    P(cx + x, cy + y, pick(moon, f, x + 40, y + 40));
  }
  // a far ridge and the near ground, the plinths the demons stand on
  const far = awake ? '#16050f' : '#0b040b', ink = '#030105';
  for (let x = 0; x < W; x++) R(x, LAND - 8 - RIDGE[(x * 3 + 40) % W], 1, 14, far);
  for (let x = 0; x < W; x++) R(x, LAND - RIDGE[x] + 3, 1, 40, ink);
  for (const x of XS) {
    R(x - 13, LAND - 2, 27, 3, '#0e0812'); R(x - 11, LAND - 4, 23, 2, '#1a1020'); R(x - 11, LAND - 4, 23, 1, awake ? '#3a1626' : '#24162a');
    R(x - 15, LAND + 1, 31, 4, '#08040a');
    for (let i = 0; i < 5; i++) P(x - 8 + i * 4, LAND - 1, awake ? '#5a1626' : '#2a1220');
  }
  g = keep;
  c.oncontextrestored = graphicsBack;
  return (BACK[key] = c);
}

function frame(ctx: Ctx, t: number, state: SceneView['state'], e: number, o: SceneView, figs: (Sprite | null)[]) {
  g = ctx;
  const awake = e > 0.35 ? 1 : 0;
  g.drawImage(backdrop(awake), 0, 0);
  const { cx, cy, r, hw } = EYE;
  const beat = (t * 0.9) % 1; const thump = beat < 0.12 || (beat > 0.22 && beat < 0.32);
  const n = o.answered;
  // where the gaze looks: sweeping the demons that answered while it weighs, held on the pick when it shows
  let tx = cx;
  if (state === 'seek') { const span = n > 1 ? XS[n - 1] - XS[0] : 0; tx = XS[0] + span * (0.5 - 0.5 * Math.cos(t * 1.4)); }
  if (state === 'show') tx = XS[o.pick];
  const look = (tx - cx) / 90;
  if (!awake) for (let i = 0; i < 30; i++) { const x = Math.floor(hash(i, 3) * W), y = Math.floor(hash(i, 9) * (70 + SKY)); if (Math.hypot(x - cx, y - cy) > r + 6 && Math.floor(t * 1.5 + hash(i, 5) * 9) % 6) P(x, y, hash(i, 2) > 0.75 ? '#a88a98' : '#4a3444'); }
  if (awake) VEINS.forEach((v, k) => { const m = state === 'show' ? v.length : Math.min(v.length, 2 + Math.floor(((t * 5 + k * 3.7) % 9) * 2)); const hot = state === 'seek' && Math.floor(t * 7 + k * 2) % 5 === 0; path(v, cx, cy, m, hot ? '#ff3a48' : '#6a1024', hot ? '#ffb0a0' : '#a01c30'); });
  if (awake) { const p = Math.floor(beat * 14); if (p < 9) ring(cx, cy, r + 2 + p * 2, (r + 2 + p * 2) / 1.12, ['#c8243a', '#a01c30', '#8a1628', '#6a1024', '#55101f', '#3f0a1d', '#2b0719', '#1d0515', '#130412'][p]); }
  ring(cx, cy, r + 1, r + 1, awake ? (thump ? '#ff5a4a' : '#a01c30') : '#2a0610');
  for (let k = 0; k < 3; k++) { const y = [10 + SKY, 27 + SKY, 70 + SKY + Math.round((LAND - 116 - SKY) / 2)][k], len = [70, 96, 110][k]; const x0 = ((t * [3, -2, 2.4][k] + k * 97) % (W + len * 2) + W + len * 2) % (W + len * 2) - len; for (let x = 0; x < len; x++) { const X = Math.round(x0 + x); if (X < 0 || X >= W) continue; const f = Math.sin((x / len) * Math.PI); const hh = Math.round(f * (2.2 + 1.3 * Math.sin(x * 0.21 + k * 2)) + hash(x >> 2, k) * 1.2); for (let y2 = -hh; y2 <= hh + 1; y2++) { const edge = y2 === -hh || y2 === hh + 1; if (!edge || ((X + y2) & 1)) P(X, y + y2, y2 === -hh && !edge ? '#0c030e' : '#040107'); } if (awake && hh > 1 && (X & 1)) P(X, y - hh - 1, '#3f0a1d'); } }
  const glow = awake ? (thump ? '#ffb070' : '#ff5a2a') : '#0c0206';
  CRACKS.forEach((cr, k) => { const m = awake ? cr.length : Math.max(2, Math.ceil(cr.length * 0.6)); path(cr, cx, cy, m, awake ? '#5a0a10' : '#0c0206'); if (awake) path(cr, cx, cy, Math.max(2, Math.ceil(m * (0.45 + 0.25 * Math.sin(t * 2 + k)))), glow); });
  // the eye
  const hh = e * EYE.hh;
  const top = (x: number) => -hh * (1 - (x * x) / (hw * hw)), bot = (x: number) => hh * (1 - (x * x) / (hw * hw)) * 0.78;
  if (hh < 0.8) {
    for (let x = -hw; x <= hw; x++) { const y = Math.round((1 - (x * x) / (hw * hw)) * 3); P(cx + x, cy + y, '#0a0105'); P(cx + x, cy + y + 1, '#1c030a'); }
    const leak = 0.5 + 0.5 * Math.sin(t * 1.6); for (let x = -8; x <= 8; x++) if (hash(x, Math.floor(t * 3)) < leak * 0.7) P(cx + x, cy + 3, Math.abs(x) < 4 ? '#c8243a' : '#6a1024');
  } else {
    const px = look * 9, py = 2 + (state === 'seek' ? Math.cos(t * 2.3) * 0.8 : 0.8);
    const ir = Math.min(8.5, hh + 2), pw = state === 'show' ? 3 : state === 'seek' ? 1 + (thump ? 0.6 : 0) : 1.8;
    for (let x = -hw - 1; x <= hw + 1; x++) {
      const a = Math.round(top(Math.max(-hw, Math.min(hw, x)))), b = Math.round(bot(Math.max(-hw, Math.min(hw, x))));
      P(cx + x, cy + a - 1, '#070104'); P(cx + x, cy + a - 2, '#1c030a'); P(cx + x, cy + b + 1, '#070104');
      if (Math.abs(x) > hw) continue;
      for (let y = a; y <= b; y++) {
        const dx = x - px, dy = y - py, d = Math.hypot(dx, dy); let c;
        if (d < ir) {
          const slit = Math.abs(dy) < ir - 1 ? pw * Math.sqrt(1 - (dy * dy) / ((ir - 1) * (ir - 1))) : 0;
          if (Math.abs(dx) <= slit - 0.3) c = '#020003';
          else if (Math.abs(dx) <= slit + 0.8) c = '#fff0b0';
          else { const fib = hash(Math.round(Math.atan2(dy, dx) * 9), 5); const f = 1 - d / ir; c = d > ir - 1.2 ? '#4a0606' : f > 0.55 ? (fib > 0.5 ? '#ffd24a' : '#ffa82a') : f > 0.25 ? (fib > 0.45 ? '#ff7a1a' : '#e0500c') : (fib > 0.5 ? '#c8360a' : '#8a1a08'); }
        } else { const edge = Math.min(y - a, b - y); c = hash(x * 3 + 7, y * 5) > 0.82 ? '#b8162c' : edge < 1 ? '#12020a' : d < ir + 3 ? '#3a0610' : '#24040c'; }
        if (y - a < 2 && c !== '#020003') c = y - a < 1 ? '#0c0206' : (c === '#fff0b0' ? '#c8a060' : c === '#ffd24a' || c === '#ffa82a' ? '#c86a10' : c);
        P(cx + x, cy + y, c);
      }
    }
    P(cx + Math.round(px) - 3, cy + Math.round(py) - 3, '#fff8e0');
  }
  // the gaze, a cone of red light from the moon's foot to the demon it weighs
  if (e > 0.6) {
    const y0 = cy + r + 2, y1 = LAND - 2;
    for (let y = y0; y < y1; y++) {
      const f = (y - y0) / (y1 - y0); const half = 4 + f * (state === 'show' ? 16 : 12); const mid = cx + look * 8 + (tx - cx - look * 8) * f;
      for (let x = Math.round(mid - half); x <= mid + half; x++) { const k = Math.abs(x - mid) / half; const m = (x * 3 + y * 5 + Math.floor(t * 10) * 2) % 7; if (m < (k < 0.35 ? 3 : k < 0.75 ? 2 : 1)) P(x, y, k < 0.35 ? '#c8243a' : '#7a1426'); }
    }
  }
  // the demons on their plinths: dark until the gaze finds them; those yet to answer stay shadows with no face
  for (let i = 0; i < 5; i++) {
    const s = figs[i]; const x = XS[i] - 16, y = LAND - 4 - 32 + (i === o.pick && state === 'show' ? -2 - Math.round(Math.sin(t * 2) * 1) : 0);
    const near = Math.abs(tx - XS[i]) < 14 && e > 0.6;
    const answered = i < n;
    if (!s) continue;
    const lit = answered && ((state === 'seek' && near) || (state === 'show' && i === o.pick));
    if (lit) {
      for (let k = 0; k < 3; k++) { const rr = 15 + k * 3 + (t * 6) % 3; ring(XS[i], y + 16, rr, rr * 0.9, mix(COLS[i], '#12040c', 0.4 + k * 0.2)); }
      g.drawImage(s.lit, x, y);
    } else {
      g.drawImage(s.sil, x, y);
      if (answered) { // a rim of its own colour on the side toward the moon
        g.globalAlpha = state === 'show' ? 0.3 : state === 'rest' ? 0.42 : 0.5; g.drawImage(s.lit, x, y); g.globalAlpha = 1;
      } else { P(XS[i] - 2, y + 12, '#3a1626'); P(XS[i] + 2, y + 12, '#3a1626'); }
    }
    if (state === 'show' && i === o.pick) for (let k = 0; k < 10; k++) { const f = (t * 0.5 + hash(k, 61)) % 1; P(XS[i] + (hash(k, 63) - 0.5) * 26, LAND - 6 - f * 40, f < 0.5 ? mix(COLS[i], '#ffffff', 0.4) : COLS[i]); }
  }
  // crows leave as it wakes; low mist
  if (state === 'seek') for (let i = 0; i < 7; i++) { const f = (t * 0.22 + hash(i, 41)) % 1; const sgn = i % 2 ? 1 : -1; const x = XS[i % 5] + sgn * f * (40 + hash(i, 2) * 60), y = LAND - 40 - f * (20 + hash(i, 6) * 26) + Math.sin(t * 3 + i) * 2; const w = Math.floor(t * 8 + i) % 2; P(x, y, '#020104'); P(x - 1, y - (w ? 1 : 0), '#020104'); P(x + 1, y - (w ? 1 : 0), '#020104'); if (!w) { P(x - 2, y + 1, '#020104'); P(x + 2, y + 1, '#020104'); } }
  for (let y = LAND - 3; y < LAND + 6; y++) for (let x = 0; x < W; x++) if (hash((x + Math.floor(t * 2.5) + y * 13) >> 1, y) > 0.76 && ((x + y) & 1)) P(x, y, awake ? '#3f0a1d' : '#140612');
}


let figures: (Sprite | null)[] | null = null;
whenGraphicsLost(() => {
  figures = null;
  for (const key of Object.keys(BACK)) delete BACK[key];
});
/** The demons' figures, loaded once; null until each has loaded. */
function figuresNow(): (Sprite | null)[] {
  if (!figures) {
    const got: (Sprite | null)[] = DEMON_FIGURES.map(() => null);
    figures = got;
    DEMON_FIGURES.forEach((src, i) => {
      const img = new Image();
      img.onload = () => (got[i] = sprites(img));
      img.src = src;
    });
  }
  return figures;
}

export interface ScenePainter {
  paint(ctx: Ctx, view: SceneView, now: number, still: boolean): void;
}

/** A painter for one canvas: keeps when the moon began to wake, so its eye opens the first time it weighs. */
export function scenePainter(): ScenePainter {
  let t0 = -1;
  let since = 0;
  let was = '';
  let frameAt = -1;
  let shown = '';
  return {
    paint(ctx, view, now, still) {
      if (t0 < 0) t0 = now;
      const h = ctx.canvas.height;
      const figs = figuresNow();
      const ready = figs.filter(Boolean).length;
      const t = (now - t0) / 1000;
      if (view.state !== was) {
        // Waking from rest opens the eye; from weighing to showing it is already open.
        if (was === 'rest' || was === '' || view.state === 'rest') since = t;
        was = view.state;
      }
      const sig = `${view.state}|${view.pick}|${view.answered}|${ready}|${h}`;
      const f = Math.floor(t * FPS);
      if (still ? sig === shown : f === frameAt && sig === shown) return;
      frameAt = f;
      shown = sig;
      const e = view.state === 'rest' ? 0 : still ? 1 : Math.min(1, (t - since) / OPENING);
      ctx.imageSmoothingEnabled = false;
      layout(h);
      frame(ctx, still ? 3 : t, view.state, e, view, figs);
    },
  };
}
