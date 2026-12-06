/** The Twin Fangs' own scenery pieces. */

import { edgeOf, fromRows, get, line, masonry, mirror, mix, paintEach, pic, put, rect, rng } from '../paint';
import type { Pic, Ramp } from '../paint';
import { nightAt } from '../pieces';
import type { SceneryTheme } from '../pieces';

/**
 * The Twin Fangs: a ruin the mountain is taking back. Rough fieldstone
 * instead of cut blocks, rock teeth hanging from the ceiling, the wall broken
 * open on the night (the other fang stands out there), ivy, a torn rag on a
 * branch for a banner, torches lashed to stakes, rubble on the floor.
 */

const LEAF: Ramp = ['#0f2418', '#1f4430', '#2a5a3a', '#3f7a48', '#6a9e5a'];
const STEM = '#2a2a18';
const ROPE: [string, string, string] = ['#5a4a2c', '#8a7448', '#c8b078'];

/** Hanging ivy: a stem wandering down with leaves on alternate sides, thinning toward its end. */
function vine(w: number, h: number, seed: number): Pic {
  const p = pic(w, h);
  const r = rng(seed);
  const strand = (x0: number, len: number, lush: number) => {
    let x = x0;
    for (let y = 0; y < len; y++) {
      if (y > 0 && r() < 0.3) x += r() < 0.5 ? -1 : 1;
      x = Math.max(2, Math.min(w - 3, x));
      put(p, x, y, STEM, false);
      const left = len - y;
      if (y % 3 === 1 && r() < lush * Math.min(1, left / (len * 0.5))) {
        const side = (y / 3) % 2 < 1 ? -1 : 1;
        const big = left > len * 0.4;
        const lx = x + side;
        // A leaf: lit on its upper left, a dark vein side, bigger high up the vine.
        put(p, lx, y, LEAF[3], false);
        put(p, lx + side, y, side < 0 ? LEAF[4] : LEAF[2], false);
        put(p, lx, y + 1, LEAF[1], false);
        if (big) {
          put(p, lx + side, y + 1, LEAF[2], false);
          put(p, lx + side * 2, y, LEAF[2], false);
          put(p, lx, y - 1, LEAF[2], false);
        }
      }
    }
    put(p, x, len, LEAF[3], false);
  };
  strand(Math.floor(w / 2), h - 1, 0.95);
  strand(Math.floor(w / 2) + (r() < 0.5 ? -3 : 3), Math.floor(h * 0.55), 0.8);
  return p;
}

/** The ceiling: a rough band of rock with teeth of stone hanging from it, roots between them. Tiles across, 80x20. */
function ceiling(t: SceneryTheme): Pic {
  const W = 80;
  const p = pic(W, 20);
  const r = rng(43);
  const [deep, shadow, base, light, hi] = t.ceiling.ramp;
  const foot: number[] = [];
  for (let x = 0; x < W; x++) {
    foot[x] = 5 + (Math.sin(x * 0.7) > 0.4 ? 1 : 0) + (r() < 0.25 ? 1 : 0);
    for (let y = 0; y < foot[x]; y++) put(p, x, y, y < 2 ? deep : r() < 0.18 ? shadow : base);
    put(p, x, foot[x] - 1, r() < 0.3 ? hi : light);
  }
  // Roots hanging out of the cracks.
  for (let i = 0; i < 5; i++) {
    let x = Math.floor(r() * W);
    const len = 3 + Math.floor(r() * 6);
    for (let k = 0; k < len; k++) {
      put(p, x, foot[(x + W) % W] + k, k % 3 === 2 ? '#3a2a1c' : '#2a1d14');
      if (r() < 0.3) x += r() < 0.5 ? -1 : 1;
    }
  }
  // The teeth: rock lit down its left side, in shadow on the right, a drip of wet light at the tip.
  const [rd, rs, rb, rl, rh] = t.dressed;
  let x = 2;
  while (x < W - 2) {
    const tw = 4 + Math.floor(r() * 3) * 2;
    const len = 6 + Math.floor(r() * 10);
    const cx = x + Math.floor(tw / 2);
    const top = foot[cx] - 2;
    for (let k = 0; k < len; k++) {
      const half = Math.max(0, Math.round((tw / 2) * (1 - k / len) ** 0.8 - 0.2));
      for (let dx = -half; dx <= half; dx++) {
        const c = dx === -half ? (k < 2 ? rh : rl) : dx === half ? rd : dx < 0 ? rb : dx === 0 ? rb : rs;
        put(p, cx + dx, top + k, c);
      }
      if (k % 4 === 2 && half > 1) put(p, cx + half - 1, top + k, rd);
    }
    put(p, cx, top + len, mix(rl, '#9ff7e6', 0.35));
    x += tw + 2 + Math.floor(r() * 7);
  }
  return p;
}

/**
 * A breach in the wall, 50x44: broken stone round a ragged hole, the night
 * outside with the other fang standing in it, ivy over the top.
 */
function breach(t: SceneryTheme): Pic {
  const W = 50;
  const H = 44;
  const r = rng(61);
  const open = pic(W, H);
  const cx = 25;
  const cy = 20;
  let jl = 0;
  let jr = 0;
  for (let y = 3; y <= 36; y++) {
    if (y % 2 === 0) {
      jl = Math.max(-2, Math.min(2, jl + Math.floor(r() * 3) - 1));
      jr = Math.max(-2, Math.min(2, jr + Math.floor(r() * 3) - 1));
    }
    const k = Math.max(0, 1 - ((y - cy) / 18) ** 2);
    const half = 18 * Math.sqrt(k) * (y > 30 ? 1 : 1);
    const l = Math.round(cx - half - jl);
    const rr = Math.round(cx + half + jr);
    for (let x = l; x <= rr; x++) put(open, x, y, '#000000', false);
  }
  const p = pic(W, H);
  // The broken rim: three rings of stone round the hole, ragged on the outside.
  const ring1 = pic(W, H);
  const ring2 = pic(W, H);
  const ring3 = pic(W, H);
  paintEach(ring1, (x, y) => (edgeOf(open, x, y) ? '#1' : null));
  const both1 = (x: number, y: number) => !!get(open, x, y, false) || !!get(ring1, x, y, false);
  paintEach(ring2, (x, y) => (!both1(x, y) && (both1(x - 1, y) || both1(x + 1, y) || both1(x, y - 1) || both1(x, y + 1)) ? '#2' : null));
  const both2 = (x: number, y: number) => both1(x, y) || !!get(ring2, x, y, false);
  paintEach(ring3, (x, y) => (!both2(x, y) && (both2(x - 1, y) || both2(x + 1, y) || both2(x, y - 1) || both2(x, y + 1)) && r() < 0.6 ? '#3' : null));
  const [deep, shadow, base, light, hi] = t.wall.stone;
  const [, , dBase, dLight, dHi] = t.dressed;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (get(open, x, y, false)) {
        // The night: sky bands, stars, and the mountains low down.
        put(p, x, y, nightAt(t, (y - 3) / 34, 2), false);
        continue;
      }
      if (get(ring1, x, y, false)) {
        // The broken face: lit where it faces up (the sill) or right, dark under the lintel.
        const below = !!get(open, x, y + 1, false);
        const above = !!get(open, x, y - 1, false);
        const right = !!get(open, x + 1, y, false);
        put(p, x, y, above ? dHi : below ? deep : right ? shadow : dLight, false);
      } else if (get(ring2, x, y, false)) put(p, x, y, (x + y) % 5 === 0 ? shadow : dBase, false);
      else if (get(ring3, x, y, false)) put(p, x, y, r() < 0.3 ? light : base, false);
    }
  // Cracks running out from the hole into the wall.
  for (const [x0, y0, x1, y1] of [[8, 9, 4, 4], [42, 12, 47, 8], [40, 33, 45, 38], [10, 32, 5, 37]]) line(p, x0, y0, x1, y1, (x, y) => (get(p, x, y, false) ? deep : null));
  // Mountains along the bottom of the view.
  for (let x = 0; x < W; x++) {
    const top = 31 - Math.round(Math.abs(Math.sin(x * 0.21)) * 3 + (x > 30 ? 1 : 0));
    for (let y = top; y < H; y++) if (get(open, x, y, false)) put(p, x, y, y === top ? '#16262c' : '#0a1216', false);
  }
  // The other fang, out in the night: a dark spire, lit on its left, one window burning.
  for (let y = 8; y < 34; y++) {
    const half = Math.min(4, Math.floor((y - 8) / 3));
    for (let x = 33 - half; x <= 33 + half; x++) if (get(open, x, y, false)) put(p, x, y, x === 33 - half ? '#2c4a55' : x > 33 + half - 2 ? '#060c0f' : '#0e1a1f', false);
  }
  put(p, 33, 19, '#9ff7e6', false);
  put(p, 33, 20, '#3fe0c5', false);
  // Stars, and the moon high on the left.
  for (const [x, y] of [[14, 8], [21, 5], [40, 6], [12, 17], [27, 13], [44, 16]]) if (get(open, x, y, false)) put(p, x, y, t.sky.stars[0], false);
  const [md, ms, mb, ml, mh] = t.sky.moon;
  ['..lll..', '.lhhbb.', 'lhhbbbs', 'lhbbbss', 'lbbbbss', '.bbsss.', '..sss..'].forEach((row, yy) =>
    [...row].forEach((k, xx) => {
      const c = { l: ml, h: mh, b: mb, s: ms, d: md }[k];
      if (c && get(open, 13 + xx, 7 + yy, false)) put(p, 13 + xx, 7 + yy, c, false);
    }),
  );
  // Ivy hanging over the lintel into the opening.
  for (const [x0, len] of [[17, 9], [29, 6], [36, 11]]) {
    let x = x0;
    let y = 0;
    while (y < 50 && get(p, x, y, false) && !get(open, x, y, false)) y++;
    for (let k = -1; k < len; k++) {
      put(p, x, y + k, k % 3 === 1 ? LEAF[3] : k % 3 === 2 ? LEAF[1] : LEAF[2], false);
      if (k % 3 === 1) put(p, x + (k % 2 ? 1 : -1), y + k, LEAF[2], false);
      if (r() < 0.25) x += r() < 0.5 ? -1 : 1;
    }
  }
  // Fallen stones on the sill.
  for (const [x, y, w] of [[9, 38, 3], [36, 39, 4], [26, 40, 2]]) {
    rect(p, x, y, w, 2, base, false);
    rect(p, x, y, w, 1, hi, false);
    put(p, x + w - 1, y + 1, deep, false);
  }
  return p;
}

/** An arrow slit, 8x30: rough jambs splaying in to a narrow line of night. */
function slit(t: SceneryTheme): Pic {
  const p = pic(8, 30);
  const [deep, shadow, base, light, hi] = t.dressed;
  for (let y = 0; y < 30; y++)
    for (let x = 0; x < 8; x++) {
      const inner = y > 1 && y < 27 && x >= 3 && x <= 4;
      if (inner) {
        put(p, x, y, nightAt(t, (y - 2) / 25, 0.85), false);
        continue;
      }
      const splay = y > 1 && y < 28 && (x === 2 || x === 5);
      put(p, x, y, splay ? (x === 2 ? deep : light) : x < 4 ? base : shadow, false);
    }
  for (const y of [7, 15, 22]) {
    rect(p, 0, y, 2, 1, deep, false);
    rect(p, 6, y, 2, 1, deep, false);
  }
  rect(p, 0, 0, 8, 1, light, false);
  rect(p, 0, 27, 8, 1, hi, false);
  rect(p, 0, 28, 8, 2, shadow, false);
  put(p, 3, 9, t.sky.stars[0], false);
  return p;
}

/** A crooked branch wedged into the wall, the rag's rod: 24x6, bark lit on top, a twig, a knot. */
function branch(): Pic {
  const p = pic(24, 6);
  const bark: Ramp = ['#1e140c', '#3a2616', '#5a3c22', '#7a5634', '#9a7448'];
  const ys = [3, 3, 3, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4];
  ys.forEach((y, x) => {
    put(p, x, y - 1, x % 7 === 3 ? bark[4] : bark[3], false);
    put(p, x, y, bark[2], false);
    put(p, x, y + 1, bark[1], false);
  });
  put(p, 9, 3, bark[0], false);
  put(p, 10, 3, bark[1], false);
  line(p, 6, 1, 4, 0, bark[2]);
  line(p, 18, 2, 20, 0, bark[2]);
  put(p, 23, 4, bark[0], false);
  // A lashing of rope near each end.
  for (const x of [2, 21]) {
    put(p, x, ys[x] - 1, ROPE[2], false);
    put(p, x, ys[x], ROPE[1], false);
    put(p, x, ys[x] + 1, ROPE[0], false);
  }
  return p;
}

/** The torn rag hung from the branch, 19x40: folds, holes, a ragged hem, threads, stains. */
function rag(t: SceneryTheme): Pic {
  const W = 19;
  const H = 40;
  const p = pic(W, H);
  const r = rng(67);
  const [d, s, b, l, h] = t.cloth.ramp;
  const fold = [s, s, b, l, l, b, b, s, b, l, h, l, b, s, s, b, l, b, s];
  const hem: number[] = [];
  for (let x = 0; x < W; x++) hem[x] = 28 + Math.floor(Math.abs(Math.sin(x * 1.7 + 1)) * 8 + r() * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (y > hem[x]) continue;
      put(p, x, y, y > hem[x] - 2 ? d : fold[x], false);
    }
  // Two tears up from the hem.
  for (const [x, len] of [[6, 9], [13, 6]]) for (let k = 0; k < len; k++) put(p, x, hem[x] - k, null, false);
  // Holes, each with a frayed dark edge.
  for (const [x, y] of [[4, 20], [12, 14], [15, 26]]) {
    rect(p, x, y, 2, 2, null, false);
    for (const [dx, dy] of [[-1, 0], [2, 1], [0, -1], [1, 2]]) if (get(p, x + dx, y + dy, false)) put(p, x + dx, y + dy, d, false);
  }
  // Loose threads under the hem.
  for (let x = 1; x < W; x += 3) if (r() < 0.6) put(p, x, hem[x] + 1 + Math.floor(r() * 2), s, false);
  // A water stain, and the cloth bunched over the branch at the top.
  for (const [x, y] of [[8, 30], [9, 31], [10, 30], [7, 31]]) if (get(p, x, y, false)) put(p, x, y, mix(b, '#1a1a10', 0.4), false);
  rect(p, 0, 0, W, 2, s, false);
  for (let x = 0; x < W; x += 2) put(p, x, 0, l, false);
  rect(p, 0, 2, W, 1, d, false);
  for (let y = 0; y < H; y++) {
    if (get(p, 0, y, false)) put(p, 0, y, d, false);
    if (get(p, W - 1, y, false)) put(p, W - 1, y, d, false);
  }
  return p;
}

/** A torch lashed to a stake driven into the wall, 8x9 (the flame sits on top). */
function stake(): Pic {
  return fromRows(
    ['..lbs...', '..lbs...', '.RrrrR..', '..lbs...', '.RrrrR..', '..lbsd..', 'kkkbsd..', 'kKKKKkk.', '...bs...'],
    { l: '#9a7448', b: '#6a4a2a', s: '#3a2616', d: '#1e140c', R: ROPE[2], r: ROPE[1], k: '#2a2838', K: '#5a5878' },
  );
}

/** A heap of fallen stones, 20x8, lit on their tops, the back ones darker. */
function rubbleHeap(t: SceneryTheme): Pic {
  const p = pic(20, 8);
  const r = rng(73);
  const [deep, shadow, base, light, hi] = t.dressed;
  const stones: [number, number, number, number][] = [[2, 3, 6, 5], [7, 1, 7, 7], [12, 3, 6, 5], [0, 5, 5, 3], [15, 5, 5, 3], [5, 5, 6, 3], [10, 5, 5, 3]];
  for (const [x, y, w, h] of stones) {
    for (let yy = 0; yy < h; yy++)
      for (let xx = 0; xx < w; xx++) {
        const corner = (xx === 0 || xx === w - 1) && (yy === 0 || yy === h - 1);
        if (corner && yy === 0) continue;
        const c = yy === 0 ? (xx < w / 2 ? hi : light) : xx === w - 1 || yy === h - 1 ? shadow : xx === 0 ? light : base;
        put(p, x + xx, y + yy, c, false);
      }
    put(p, x + w - 1, y + h - 1, deep, false);
    if (r() < 0.5) put(p, x + 1 + Math.floor(r() * (w - 2)), y + 1 + Math.floor(r() * (h - 1)), shadow, false);
  }
  // Moss on the heap.
  for (const [x, y] of [[8, 1], [9, 1], [3, 3], [13, 3]]) put(p, x, y, LEAF[3], false);
  return p;
}

/** A pillar of rough rock, 10x16: its edges wander, its face is cracked, a strand of ivy crosses it. */
function shaft(t: SceneryTheme, litRight: boolean): Pic {
  const [deep, shadow, base, light, hi] = t.dressed;
  const p = pic(10, 16);
  const r = rng(77);
  for (let y = 0; y < 16; y++) {
    const off = Math.round(Math.sin(y * 0.9) * 0.8);
    const cols = [deep, shadow, shadow, base, base, base, light, hi, light, shadow];
    for (let x = 0; x < 10; x++) put(p, x, y, cols[Math.max(0, Math.min(9, x - off))]);
  }
  // Ledges where the rock splits.
  for (const y of [5, 12]) for (let x = 1; x < 9; x++) {
    put(p, x, y, deep);
    put(p, x, y + 1, x > 5 ? hi : light);
  }
  put(p, 3, 9, shadow);
  put(p, 4, 2, shadow);
  // Ivy over the face.
  for (let y = 0; y < 16; y += 1) {
    const x = 2 + Math.round((Math.sin(y * 0.4) + 1) * 2.5);
    if (r() < 0.75) put(p, x, y, y % 3 ? LEAF[2] : LEAF[3]);
    if (y % 4 === 1) put(p, x + 1, y, LEAF[4]);
  }
  return litRight ? p : mirror(p);
}

/** The pillar's top (broken off, ivy hanging) or foot (rubble and grass), 10x6. */
function shaftEnd(t: SceneryTheme, litRight: boolean, top: boolean): Pic {
  const [deep, shadow, base, light, hi] = t.dressed;
  const p = pic(10, 6);
  if (top) {
    // Rock widening into the ceiling, ragged where it meets it.
    for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) put(p, x, y, x > 5 ? (y < 2 ? light : base) : y < 1 ? shadow : x < 2 ? deep : base);
    for (let x = 0; x < 10; x++) put(p, x, 5, x % 3 ? deep : shadow);
    for (const [x, len] of [[3, 5], [7, 3]]) for (let k = 0; k < len; k++) put(p, x, k + 1, k % 2 ? LEAF[3] : LEAF[2]);
  } else {
    for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) put(p, x, y, x > 5 ? light : x < 2 ? shadow : base);
    for (const [x, y, w] of [[0, 3, 4], [5, 2, 5], [2, 4, 5]]) {
      rect(p, x, y, w, 1, hi);
      rect(p, x, y + 1, w, 1, shadow);
    }
    rect(p, 0, 5, 10, 1, deep);
    for (const x of [1, 4, 8]) put(p, x, 1, LEAF[3]);
    for (const x of [1, 4, 8]) put(p, x, 2, LEAF[2]);
  }
  return litRight ? p : mirror(p);
}

/** The floor: cobbles worn round, moss in the gaps, over a course of rough stone. 96x20. */
function floor(t: SceneryTheme): Pic {
  const W = 96;
  const p = pic(W, 20, t.floor.mortar);
  const r = rng(33);
  for (let x = 0; x < W; x++) put(p, x, 0, r() < 0.2 ? LEAF[3] : t.floor.lip);
  const cobbles = masonry({ w: W, h: 6, course: 3, widths: [5, 6, 7, 8], stone: t.floor.top, mortar: '#0a1410', tone: 0.12, chips: 0, cracks: 0, pits: 0.4, round: 0.9, seed: 35 });
  paintEach(cobbles, (_x, _y, c) => (c === '#0a1410' && r() < 0.35 ? LEAF[r() < 0.5 ? 1 : 2] : c));
  for (let y = 0; y < 6; y++) for (let x = 0; x < W; x++) put(p, x, 1 + y, get(cobbles, x, y));
  rect(p, 0, 7, W, 1, t.floor.face[0]);
  const face = masonry({ w: W, h: 12, course: 6, courses: [5, 7], widths: [8, 10, 12, 14], stone: t.floor.face, mortar: t.floor.mortar, tone: 0.1, chips: 0.2, cracks: 0.1, pits: 1.2, round: 0.6, seed: 37 });
  for (let y = 0; y < 12; y++) for (let x = 0; x < W; x++) put(p, x, 8 + y, get(face, x, y));
  return p;
}

/** A doorway hacked through the rough wall and propped with timber: posts, a lintel log, a rough sill. */
function door(t: SceneryTheme, gate: boolean): Pic {
  const W = gate ? 32 : 24;
  const H = gate ? 54 : 42;
  const p = pic(W, H);
  const r = rng(gate ? 59 : 55);
  const log: Ramp = ['#1e140c', '#3a2616', '#5a3c22', '#7a5634', '#9a7448'];
  const [deep, shadow, base, light, hi] = t.dressed;
  const top = gate ? 7 : 6;
  // Rough stone round the frame.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const rim = x < 3 || x >= W - 3 || y < top - 2;
      const ragged = (x === 0 || x === W - 1 || y === 0) && r() < 0.4;
      if (rim && !ragged) put(p, x, y, (x + y * 3) % 7 === 0 ? deep : x < W / 2 ? base : shadow, false);
    }
  for (let x = 0; x < W; x += 4) put(p, x, 1, light, false);
  // The opening: the dark passage, or the night outside the gate.
  for (let y = top + 1; y < H; y++)
    for (let x = 5; x < W - 5; x++) {
      const f = (y - top) / (H - top);
      put(p, x, y, gate ? nightAt(t, f, 0.66) : y > H - 6 ? mix('#0b0a14', t.floor.top[1], (y - (H - 6)) / 7) : '#0b0a14', false);
    }
  if (gate) {
    // The gate's leaf hanging off one hinge, leaning into the opening.
    for (let k = 0; k < 18; k++) {
      const x = W - 7 - Math.floor(k / 3);
      for (let w = 0; w < 4; w++) put(p, x + w, top + 3 + k, w === 0 ? log[3] : w === 3 ? log[0] : log[2], false);
    }
    for (const y of [top + 7, top + 15]) for (let x = W - 13; x < W - 5; x++) if (get(p, x, y, false) === log[2]) put(p, x, y, '#2a2838', false);
  }
  // Posts and lintel: logs, lit on the left, bark lines, the lintel's sawn ends showing rings.
  for (const x0 of [3, W - 5])
    for (let y = top; y < H; y++) {
      put(p, x0, y, log[3], false);
      put(p, x0 + 1, y, y % 6 === 2 ? log[1] : log[2], false);
    }
  for (let x = 1; x < W - 1; x++) {
    put(p, x, top - 1, log[3], false);
    put(p, x, top, x % 5 === 2 ? log[1] : log[2], false);
    put(p, x, top + 1, log[0], false);
  }
  for (const x of [1, W - 2]) {
    put(p, x, top - 1, log[4], false);
    put(p, x, top, '#b89060', false);
    put(p, x, top + 1, log[1], false);
  }
  // The sill: a slab worn smooth.
  rect(p, 2, H - 2, W - 4, 1, hi, false);
  rect(p, 2, H - 1, W - 4, 1, shadow, false);
  return p;
}

export function fangsPics(t: SceneryTheme): Record<string, Pic> {
  return {
    ceiling: ceiling(t),
    floor: floor(t),
    'pillar-l': shaft(t, true),
    'pillar-r': shaft(t, false),
    'cap-l': shaftEnd(t, true, true),
    'cap-r': shaftEnd(t, false, true),
    'base-l': shaftEnd(t, true, false),
    'base-r': shaftEnd(t, false, false),
    door: door(t, false),
    gate: door(t, true),
    breach: breach(t),
    slit: slit(t),
    vine: vine(12, 46, 81),
    'vine-short': vine(10, 34, 82),
    branch: branch(),
    rag: rag(t),
    sconce: stake(),
    rubble: rubbleHeap(t),
  };
}

