/**
 * The Blood Fangs' own scenery pieces (the owner's design page "The Blood Moon", rooms): the Twin Fangs' ruin as
 * the red moon rebuilt it. The fieldstone, the witch-light and the floor are the pale tower's own; the ivy has
 * died back to black thorned vines, the breach and the slits look out on a red night and the bleeding moon, webs
 * fill the corners, an egg sac clings to the wall and thorns have come up through the floor.
 */

import { get, line, mix, pic, put, rng } from '../paint';
import type { Pic } from '../paint';
import type { SceneryTheme } from '../pieces';
import { fangsPics } from './fangs';

/** The bleeding moon's five steps, darkest first. */
const MOON = ['#2a0a14', '#5a1020', '#8a2432', '#c22a3a', '#ff7a6a'];
/** Thorn black with blood in it: pure black is lost on the ruin's dark stone. */
const THORN = '#12060a';
const THORN_LIT = '#5c2430';
const THORN_TIP = '#d0a8ac';
const WEB = '#c2bedbb4';
const WEB_RING = '#7b77aab4';
/** The pale tower's ivy, as its painters colour it: what dies back to thorn. */
const IVY: Record<string, string> = { '#0f2418': THORN, '#1f4430': THORN, '#2a5a3a': THORN_LIT, '#3f7a48': THORN_LIT, '#6a9e5a': THORN_TIP };

/**
 * A view of the night as the blood moon has it: every colour of the pale night in an opening (sky, stars, the far
 * peaks, the other fang's window, the moon) turned to the red night's, the stone round it left alone.
 */
function redNight(p: Pic, t: SceneryTheme, top: number, bottom: number): Pic {
  const out = pic(p.w, p.h);
  const sky = new Set(t.sky.bands);
  const far = new Set(['#16262c', '#0a1216', '#060c0f', '#0e1a1f', t.ground.grass[2], t.ground.soil[1]]);
  const moon = t.sky.moon;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const c = get(p, x, y, false);
      if (!c) continue;
      const f = Math.max(0, Math.min(1, (y - top) / (bottom - top)));
      let to = c;
      if (sky.has(c)) to = mix('#120306', '#4a0e18', Math.floor(f * 6) / 5);
      else if (far.has(c)) to = c === '#16262c' ? '#2a0a10' : '#0c0204';
      else if (t.sky.stars.includes(c)) to = '#7a3a48';
      else if (moon.includes(c)) to = MOON[moon.indexOf(c)];
      else if (c === '#9ff7e6') to = '#ffb0a0';
      else if (c === '#3fe0c5') to = '#ff3446';
      else if (IVY[c]) to = IVY[c];
      put(out, x, y, to, false);
    }
  return out;
}

/** The breach on the red night: the moon bleeds down the sky under it. */
function breach(t: SceneryTheme): Pic {
  const p = redNight(fangsPics(t).breach, t, 3, 37);
  const night = (x: number, y: number) => /^#(12|1d|28|33|3f|4a)/.test(get(p, x, y, false) ?? '') && !MOON.includes(get(p, x, y, false) ?? '');
  for (const [x, y, n] of [[14, 14, 5], [16, 14, 9], [18, 13, 4]]) for (let k = 0; k < n; k++) if (night(x, y + k)) put(p, x, y + k, k === n - 1 ? MOON[2] : MOON[1], false);
  for (const [x, y] of [[12, 9], [12, 10], [20, 9], [16, 6], [20, 11]]) if (night(x, y)) put(p, x, y, mix('#4a0e18', MOON[3], 0.4), false);
  return p;
}

/** A black vine, thorned: the ivy's stem with its leaves gone and a thorn every few rows, the light catching the tips. */
function thornVine(w: number, h: number, seed: number): Pic {
  const p = pic(w, h);
  const r = rng(seed);
  const strand = (x0: number, len: number) => {
    let x = x0;
    for (let y = 0; y < len; y++) {
      if (y > 0 && r() < 0.3) x += r() < 0.5 ? -1 : 1;
      x = Math.max(3, Math.min(w - 4, x));
      put(p, x, y, THORN, false);
      put(p, x + 1, y, THORN_LIT, false);
      if (y % 3 === 1) {
        const side = (y / 3) % 2 < 1 ? -1 : 1;
        const tx = side < 0 ? x - 1 : x + 2;
        put(p, tx, y, THORN_LIT, false);
        put(p, tx + side, y - 1, THORN_TIP, false);
      }
    }
    put(p, x, len, THORN, false);
  };
  strand(Math.floor(w / 2), h - 1);
  strand(Math.floor(w / 2) + (r() < 0.5 ? -3 : 3), Math.floor(h * 0.55));
  return p;
}

/** A web spun into an upper corner (the left one; flipped for the right): six threads from the corner and four rings across them. */
function web(): Pic {
  const S = 48;
  const p = pic(S, S);
  for (const rr of [12, 22, 32, 42])
    for (let k = 0; k < 5; k++) {
      const a0 = ((k / 5) * Math.PI) / 2;
      const a1 = (((k + 1) / 5) * Math.PI) / 2;
      // each span sags toward the corner
      const [x0, y0, x1, y1] = [Math.cos(a0) * rr, Math.sin(a0) * rr, Math.cos(a1) * rr, Math.sin(a1) * rr];
      const [mx, my] = [((x0 + x1) / 2) * 0.9, ((y0 + y1) / 2) * 0.9];
      line(p, Math.round(x0), Math.round(y0), Math.round(mx), Math.round(my), (x, y) => (x < S && y < S ? WEB_RING : null));
      line(p, Math.round(mx), Math.round(my), Math.round(x1), Math.round(y1), (x, y) => (x < S && y < S ? WEB_RING : null));
    }
  for (let k = 0; k < 6; k++) {
    const a = ((k / 5) * Math.PI) / 2;
    line(p, 0, 0, Math.round(Math.cos(a) * 46), Math.round(Math.sin(a) * 46), (x, y) => (x < S && y < S ? WEB : null));
  }
  return p;
}

/** The egg sac on the wall: four pale green eggs in a cluster, a thread of web holding them. */
function eggs(): Pic {
  const p = pic(20, 18);
  for (const [x, y] of [[2, 0], [9, 1], [16, 0]]) line(p, x, y, 9, 6, WEB_RING);
  for (const [cx, cy, rad] of [[10, 6, 4], [15, 10, 3], [11, 13, 3], [5, 12, 3]])
    for (let yy = -rad; yy <= rad; yy++)
      for (let xx = -rad; xx <= rad; xx++) {
        const d = Math.hypot(xx, yy);
        if (d > rad) continue;
        put(p, cx + xx, cy + yy, Math.hypot(xx + 1, yy + 1) < rad - 1 ? '#d8ffd0' : d > rad - 1 ? '#1f4430' : '#6fae7a', false);
      }
  return p;
}

/** Thorns come up through the floor: a few black spikes of uneven height, their tips lit. */
function spikes(): Pic {
  const p = pic(14, 9);
  for (const [x, h] of [[1, 7], [5, 4], [9, 8], [12, 5]]) {
    for (let k = 0; k < h; k++) {
      put(p, x, 8 - k, THORN, false);
      if (k < h - 1) put(p, x + 1, 8 - k, THORN_LIT, false);
      if (k < h - 3) put(p, x - 1, 8 - k, THORN, false);
    }
    put(p, x, 8 - h, THORN_TIP, false);
  }
  return p;
}

/** The Blood Fangs' pieces, over the Twin Fangs' own. */
export function bloodFangsPics(t: SceneryTheme): Record<string, Pic> {
  return {
    'breach-red': breach(t),
    'slit-red': redNight(fangsPics(t).slit, t, 2, 27),
    thorn: thornVine(12, 46, 141),
    'thorn-short': thornVine(10, 34, 142),
    web: web(),
    eggs: eggs(),
    spikes: spikes(),
  };
}
