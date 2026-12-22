/** The Starless Needle's own scenery pieces. */

import { alpha, fromRows, get, mirror, mix, pic, put, rect, rng } from '../paint';
import type { Pic, Ramp } from '../paint';
import type { SceneryTheme } from '../pieces';

/**
 * The Starless Needle: a spire of black glass with nothing outside it. The
 * walls are tall slabs, not stones; where a window would be, the glass has
 * split open on the void; crystals float in the air and give the only light;
 * a ring of runes hangs where a banner would; spikes of crystal hang from
 * above instead of a ceiling.
 */

const VIOLET: Ramp = ['#2a1a50', '#4a3590', '#6a48cc', '#a65bff', '#e0c8ff'];
const VOID = '#05030a';

/** The ceiling: dark, with spikes of crystal hanging from it, lit violet along one facet. 80x16, clear below. */
function ceiling(t: SceneryTheme): Pic {
  const W = 80;
  const p = pic(W, 16);
  const r = rng(49);
  const [deep, shadow, base] = t.ceiling.ramp;
  for (let x = 0; x < W; x++) {
    put(p, x, 0, deep);
    put(p, x, 1, deep);
    put(p, x, 2, r() < 0.3 ? base : shadow);
  }
  // Spikes of crystal: a bright facet on the left, a dark one on the right, a lit edge between.
  let x = 1;
  while (x < W - 1) {
    const w = 3 + Math.floor(r() * 3);
    const len = 5 + Math.floor(r() * 10);
    for (let k = 0; k < len; k++) {
      const span = Math.max(1, Math.round(w * (1 - k / len)));
      for (let dx = 0; dx < span; dx++) {
        const f = dx / span;
        const c = dx === 0 ? VIOLET[3] : f < 0.45 ? VIOLET[2] : f < 0.6 ? VIOLET[4] : dx === span - 1 ? '#140e28' : VIOLET[1];
        put(p, x + dx + Math.floor((w - span) / 2), 3 + k, c);
      }
    }
    put(p, x + Math.floor(w / 2), 3 + len, VIOLET[4]);
    x += w + 2 + Math.floor(r() * 5);
  }
  return p;
}

/**
 * A rift where the glass has split, `w`x44: a jagged tear lit violet at its
 * edges, a soft glow round it, the void inside with a wisp of colour and a
 * few far stars; `eye` puts the eclipse in it.
 */
function rift(w: number, seed: number, eye: boolean): Pic {
  const H = 44;
  const p = pic(w, H);
  const r = rng(seed);
  const c = (w - 1) / 2;
  let off = 0;
  const span: [number, number][] = [];
  for (let y = 0; y < H; y++) {
    if (y % 3 === 0) off = Math.max(-2, Math.min(2, off + (r() < 0.5 ? -1 : 1)));
    const k = Math.sin((Math.PI * y) / (H - 1));
    const half = (eye ? 5.6 : 4) * Math.pow(k, 0.7) + (r() < 0.3 ? 0.5 : 0);
    span[y] = [Math.round(c + off - half), Math.round(c + off + half)];
  }
  for (let y = 0; y < H; y++) {
    const [a, b] = span[y];
    if (b <= a) continue;
    for (let x = a - 2; x <= b + 2; x++) {
      if (x < a - 1 || x > b + 1) put(p, x, y, alpha(VIOLET[3], 0.18), false);
      else if (x === a - 1 || x === b + 1) put(p, x, y, alpha(VIOLET[3], 0.45), false);
      else if (x === a || x === b) put(p, x, y, x === a ? VIOLET[4] : VIOLET[3], false);
      else {
        const wisp = Math.sin(y * 0.35 + x * 0.6) > 0.55;
        put(p, x, y, wisp ? (Math.abs(x - c) < 2 ? '#2a1a50' : '#160e2c') : VOID, false);
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = 4 + Math.floor(r() * (H - 8));
    const [a, b] = span[y];
    if (b - a > 2) put(p, a + 1 + Math.floor(r() * (b - a - 1)), y, '#4a4060', false);
  }
  if (eye) {
    const cy = 21;
    for (let y = cy - 4; y <= cy + 4; y++)
      for (let x = Math.floor(c) - 4; x <= Math.ceil(c) + 4; x++) {
        const d = Math.hypot(x - c, y - cy);
        const [a, b] = span[y];
        if (x <= a || x >= b) continue;
        if (d < 2.6) put(p, x, y, '#0a0714', false);
        else if (d < 3.4) put(p, x, y, x < c && y < cy ? VIOLET[4] : VIOLET[3], false);
        else if (d < 4.2) put(p, x, y, VIOLET[1], false);
      }
  }
  return p;
}

/** A crystal floating in the air, 8x14: facets lit violet, a white heart. */
function crystal(): Pic {
  return fromRows(
    ['...h....', '..hlb...', '..hlbs..', '.hlwbsd.', '.hlwbsd.', 'hlwWbbsd', 'hlwWbbsd', 'hlwwbbsd', '.hlwbsd.', '.hlbbsd.', '..lbsd..', '..lbsd..', '...bd...', '...d....'],
    { h: VIOLET[4], l: VIOLET[3], w: '#f6f0ff', W: '#ffffff', b: VIOLET[2], s: VIOLET[1], d: VIOLET[0] },
  );
}

/** A splinter of glass hanging in the air, 4x7. */
function shard(): Pic {
  return fromRows(['.h..', 'hl..', 'hlb.', '.lbs', '.lbs', '..bs', '..s.'], { h: '#cdb4ff', l: VIOLET[2], b: '#2a2050', s: '#140e28' });
}

/** A ring of runes hanging in the air, 24x24 (the tower's star hangs in it): a bright ring, a dimmer one, runes between, a glow outside. */
function sigil(): Pic {
  const N = 24;
  const p = pic(N, N);
  const c = (N - 1) / 2;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = Math.hypot(x - c, y - c);
      if (Math.abs(d - 11) < 0.55) put(p, x, y, x + y < N - 1 ? VIOLET[4] : VIOLET[3]);
      else if (Math.abs(d - 11.9) < 0.5) put(p, x, y, alpha(VIOLET[3], 0.35));
      else if (Math.abs(d - 7.6) < 0.5) put(p, x, y, VIOLET[2]);
    }
  const RUNES = [['x.x', '.x.', 'x.x'], ['xx.', '.x.', '.xx'], ['.x.', 'xxx', '.x.'], ['x..', 'xxx', '..x']];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rx = Math.round(c + Math.cos(a) * 9.3) - 1;
    const ry = Math.round(c + Math.sin(a) * 9.3) - 1;
    RUNES[i % RUNES.length].forEach((row, yy) => [...row].forEach((k, xx) => k === 'x' && put(p, rx + xx, ry + yy, i % 2 ? VIOLET[3] : '#cdb4ff')));
  }
  return p;
}

/** A column of black glass, 10x16: facets catching violet light along one edge. */
function obsidian(t: SceneryTheme, litRight: boolean): Pic {
  const [deep, shadow, base, light] = t.dressed;
  const cols = [deep, deep, shadow, shadow, base, VIOLET[2], VIOLET[4], light, shadow, deep];
  const p = pic(10, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) put(p, x, y, cols[x]);
  // A sheen running down the dark facet.
  for (let y = 0; y < 16; y++) if ((y + 2) % 8 < 3) put(p, 3, y, base);
  put(p, 6, 4, '#ffffff');
  return litRight ? p : mirror(p);
}

/** The column's head and foot: crystals breaking out of it. 10x6. */
function obsidianEnd(t: SceneryTheme, litRight: boolean, top: boolean): Pic {
  const [deep, shadow, base] = t.dressed;
  const rows = top
    ? ['dddsssbbbd', 'dsbbLHhlsd', '.dsbLHhsd.', '..dsHhsd..', '..dsbhsd..', '.dsbbLHsd.']
    : ['.dsbbLhsd.', '.dsLHhbsd.', 'dsbLHhlbsd', 'dsHhdsLHsd', 'sLHhsbLHhs', 'dddddddddd'];
  const p = fromRows(rows, { d: deep, s: shadow, b: base, L: VIOLET[2], H: VIOLET[4], h: VIOLET[3], l: VIOLET[1] });
  return litRight ? p : mirror(p);
}

/** The floor: polished black glass reflecting the light, violet seams glowing, over dark slabs with lit cracks. 96x20. */
function floor(t: SceneryTheme): Pic {
  const W = 96;
  const p = pic(W, 20, t.floor.mortar);
  const r = rng(51);
  const [deep, shadow, base, light] = t.floor.top;
  for (let x = 0; x < W; x++) {
    put(p, x, 0, VIOLET[3]);
    put(p, x, 1, x % 16 < 1 ? VIOLET[2] : light);
    for (let y = 2; y < 7; y++) put(p, x, y, y < 4 ? base : y < 6 ? shadow : deep);
  }
  // Seams running toward the viewer, slanting out from the middle, glowing.
  for (let k = -6; k <= 6; k++) {
    const x0 = 48 + k * 9;
    for (let y = 1; y < 7; y++) put(p, x0 + Math.round(k * 0.5 * y), y, y < 3 ? VIOLET[2] : VIOLET[1]);
  }
  // Reflections: streaks of the room's light lying in the glass.
  for (let i = 0; i < 7; i++) {
    const x = Math.floor(r() * W);
    const len = 3 + Math.floor(r() * 6);
    for (let k = 0; k < len; k++) put(p, x + k, 3, mix(base, '#cdb4ff', 0.25));
  }
  rect(p, 0, 7, W, 1, VIOLET[0]);
  // The face: slabs as tall as the face, cracks lit from inside.
  let x = 4;
  const [fd, fs, fb, fl] = t.floor.face;
  while (x < W + 4) {
    const w = 12 + Math.floor(r() * 3) * 4;
    for (let y = 8; y < 20; y++)
      for (let k = 0; k < w - 1; k++) put(p, x + k, y, k === 0 ? fl : k === w - 2 ? fd : y === 8 ? fl : y === 19 ? fd : fb);
    if (r() < 0.6) {
      let cx = x + 3 + Math.floor(r() * (w - 6));
      for (let y = 9; y < 19; y++) {
        put(p, cx, y, y % 4 === 1 ? VIOLET[3] : VIOLET[1]);
        if (r() < 0.35) cx += r() < 0.5 ? -1 : 1;
      }
    }
    void fs;
    x += w;
  }
  return p;
}

/** A pointed portal in the glass, 24x42 (or 32x54, the gate): a rim lit violet, the void inside it, stars in the gate. */
function portal(t: SceneryTheme, gate: boolean): Pic {
  const W = gate ? 32 : 24;
  const H = gate ? 54 : 42;
  const p = pic(W, H);
  const [deep, shadow, base, light] = t.dressed;
  const c = (W - 1) / 2;
  const peak = gate ? 20 : 16;
  const half = (y: number, inset: number) => {
    const full = W / 2 - inset;
    if (y >= peak) return full;
    return full * Math.sqrt(Math.max(0, y - inset) / (peak - inset));
  };
  const r = rng(gate ? 63 : 65);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - c);
      const outer = half(y, 0);
      if (dx > outer) continue;
      const inner = half(y, 3);
      if (dx < inner - 0.4 && y > 3 && y < H - 2) {
        const f = y / H;
        let col = VOID;
        if (Math.sin(y * 0.3 + x * 0.5) > 0.6) col = '#140c28';
        if (gate && r() < 0.03) col = '#4a4060';
        if (!gate && y > H - 6) col = mix(VOID, VIOLET[0], (y - (H - 6)) / 6);
        void f;
        put(p, x, y, col, false);
        continue;
      }
      const rim = dx >= inner - 0.4 && dx < inner + 0.8;
      put(p, x, y, rim ? (x < c ? VIOLET[4] : VIOLET[3]) : dx > outer - 1 ? (x < c ? light : deep) : x < c ? base : shadow, false);
    }
  if (gate) {
    // The eclipse, far off through the gate.
    for (let y = 26; y < 36; y++)
      for (let x = 10; x < 22; x++) {
        const d = Math.hypot(x - c, y - 31);
        if (d < 3) put(p, x, y, '#0a0714', false);
        else if (d < 3.9) put(p, x, y, x < c ? VIOLET[4] : VIOLET[3], false);
        else if (d < 4.8) put(p, x, y, VIOLET[1], false);
      }
  }
  rect(p, 0, H - 2, W, 1, VIOLET[3], false);
  rect(p, 0, H - 1, W, 1, VIOLET[0], false);
  void get;
  return p;
}

/** A bridge's railing of light, a tile 15x19: a crystal post and a thin bright rail. */
function lightRail(): Pic {
  const p = pic(15, 19);
  for (let x = 0; x < 15; x++) {
    put(p, x, 3, VIOLET[4]);
    put(p, x, 4, alpha(VIOLET[3], 0.5));
    put(p, x, 11, alpha(VIOLET[3], 0.7));
  }
  for (let y = 2; y < 19; y++) {
    put(p, 0, y, y < 4 ? '#ffffff' : VIOLET[3]);
    put(p, 1, y, VIOLET[1]);
  }
  put(p, 0, 1, VIOLET[4]);
  return p;
}

/** A bridge's deck of glass, 16x6: violet panes, a bright edge, seams. */
function glassDeck(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.deck ?? VIOLET;
  const p = pic(16, 6, s);
  rect(p, 0, 0, 16, 1, h);
  rect(p, 0, 1, 16, 1, l);
  rect(p, 0, 2, 16, 2, b);
  rect(p, 0, 5, 16, 1, d);
  for (let y = 1; y < 5; y++) put(p, 7, y, d);
  put(p, 3, 2, h);
  return p;
}

export function needlePics(t: SceneryTheme): Record<string, Pic> {
  return {
    ceiling: ceiling(t),
    floor: floor(t),
    'pillar-l': obsidian(t, true),
    'pillar-r': obsidian(t, false),
    'cap-l': obsidianEnd(t, true, true),
    'cap-r': obsidianEnd(t, false, true),
    'base-l': obsidianEnd(t, true, false),
    'base-r': obsidianEnd(t, false, false),
    door: portal(t, false),
    gate: portal(t, true),
    rail: lightRail(),
    deck: glassDeck(t),
    rift: rift(14, 101, false),
    'rift-eye': rift(16, 103, true),
    crystal: crystal(),
    shard: shard(),
    sigil: sigil(),
  };
}
