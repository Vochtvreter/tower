/**
 * What moves in a rebuilt blood tower's room (the owner's design page "The Blood Moon", rooms): dust turning in the
 * shaft of moonlight, blood dripping from the ceiling, cages swinging on their chains and the lights circling the
 * rune on the floor. On the room's one canvas, behind the figures, in room pixels; the still pieces are scenery.
 */

import type { FxNode } from './fx';
import { loop } from './fxKit';
import type { Keys } from './fxKit';
import { FLOOR_Y, shaftFloor } from '../ui/scenery/sets';
import type { MoonDress } from '../ui/scenery/sets';

const BLOOD = '#8a1424';
const METAL = '#5b5580';
/** The ceiling's underside in the Blood Spire's halls. */
const HALL_CEILING = 21;
/** Left of here a cage hangs clear of a room's ladder and its sign. */
const LADDER_CLEAR = 620;

/** A number in 0..1 from two whole numbers, the same on every visit. */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ten specks of dust in the shaft, drifting together as the torchlight's motes do: one node, so a frame pays for one. */
function dust(w: MoonDress['window'], still: boolean): FxNode[] {
  if (w.x1 <= w.x0) return [];
  const { f0, f1 } = shaftFloor(w);
  const specks: [number, number, string][] = [];
  for (let i = 0; i < 10; i++) {
    const k = 0.08 + hash(i, 202) * 0.84;
    const left = w.x0 + (f0 - w.x0) * k;
    const right = w.x1 + (f1 - w.x1) * k;
    specks.push([Math.round(left + (0.1 + hash(i, 201) * 0.7) * (right - left)), Math.round(w.y + k * (FLOOR_Y - w.y)), `rgba(255, 176, 160, ${(0.3 + hash(i, 203) * 0.4).toFixed(2)})`]);
  }
  const [x0, y0] = specks[0];
  return [
    {
      box: [x0, y0, 3, 3],
      rest: { o: 0.5 },
      paint: { squares: specks.map(([x, y, c]) => [x - x0, y - y0, c] as [number, number, string]) },
      clip: still ? undefined : loop(8, 'ease-in-out', [[0, { x: 0, y: 0, o: 0.35 }], [0.5, { o: 0.9 }], [1, { x: w.left ? -15 : 15, y: -12, o: 0.45 }]], { alternate: true }),
    },
  ];
}

/** The drips: a stub of blood under the ceiling at each place, and a drop that falls from it to the floor and is gone. */
function drips(xs: number[], still: boolean, top: number): FxNode[] {
  if (!xs.length) return [];
  const stubs: FxNode = { box: [xs[0], top, 3, 9], paint: { squares: xs.map((x) => [x - xs[0], 0, BLOOD] as [number, number, string]) } };
  if (still) return [stubs];
  const fall = FLOOR_Y - top - 12;
  const keys: Keys = [[0, { y: 0, o: 0 }], [0.05, { o: 1 }], [0.2, { y: fall * 0.08 }], [0.4, { y: fall * 0.36 }], [0.58, { y: fall, o: 1 }], [0.6, { y: fall, o: 0 }], [1, { y: fall, o: 0 }]];
  return [stubs, ...xs.map((x, i): FxNode => ({ box: [x, top + 9, 3, 6], paint: { fill: BLOOD }, clip: loop(2.6 + hash(i, 61) * 1.8, 'linear', keys, { delay: hash(i, 62) * 3 }) }))];
}

/** A cage on its chain, a skull in it, swinging from the ceiling. */
function cage(x: number, len: number, i: number, still: boolean, CEILING: number): FxNode {
  return {
    box: [x, CEILING, 0, 0],
    clip: still ? undefined : loop(2.6, 'ease-in-out', [[0, { rot: -2.5 }], [1, { rot: 2.5 }]], { alternate: true, delay: i * 0.9 }),
    kids: [
      // the chain, link by link
      { box: [-1, 0, 3, 3], paint: { squares: Array.from({ length: Math.floor(len / 6) }, (_, k) => [0, k * 6, METAL] as [number, number, string]) } },
      { box: [-13, len, 27, 36], paint: { fill: '#0e0408' } },
      { box: [-4, len + 18, 6, 6], paint: { fill: '#d8c0b0' } },
      { box: [-4, len + 21, 3, 3], paint: { fill: '#0c0204' } },
      // the bars, as one
      { box: [-13, len, 3, 36], paint: { squares: [0, 6, 12, 18, 24].map((k) => [k, 0, METAL] as [number, number, string]) } },
      { box: [-13, len, 27, 3], paint: { fill: METAL } },
      { box: [-13, len + 33, 27, 3], paint: { fill: METAL } },
    ],
  };
}

/** A cocoon on its thread, swaying a little: something wrapped, hung from the ceiling. */
function cocoon(x: number, len: number, i: number, still: boolean, top: number): FxNode {
  return {
    box: [x, top, 0, 0],
    clip: still ? undefined : loop(3.4, 'ease-in-out', [[0, { rot: -1.6 }], [1, { rot: 1.6 }]], { alternate: true, delay: i * 1.1 }),
    kids: [
      { box: [-1, 0, 3, len], paint: { fill: 'rgba(194, 190, 219, .7)' } },
      { box: [-9, len + 3, 18, 27], paint: { fill: '#cfc9dd' } },
      { box: [-6, len, 12, 33], paint: { fill: '#cfc9dd' } },
      // the wrapping's turns and the shadow down one side, as one node
      { box: [-9, len + 6, 3, 3], paint: { squares: [...[1, 4, 7].flatMap((r) => [0, 1, 2, 3, 4].map((k) => [k * 3, r * 3, r === 7 ? '#a8a4c0' : '#8a86a6'] as [number, number, string])), ...[0, 1, 2, 3, 4, 5, 6].map((r) => [15, r * 3, '#8a86a6'] as [number, number, string])] } },
    ],
  };
}

/** The eggs of a sac, lit from inside on a slow pulse: one node over each sac's four eggs. */
function eggGlow(e: { x: number; y: number; flip?: boolean }, i: number, still: boolean): FxNode[] {
  if (still) return [];
  const k = e.flip ? -1 : 1;
  const eggs: [number, number, string][] = [[0, 0, 'rgba(184, 255, 176, .55)'], [15 * k, 12, 'rgba(184, 255, 176, .45)'], [3 * k, 21, 'rgba(184, 255, 176, .45)'], [-15 * k, 18, 'rgba(184, 255, 176, .4)']];
  return [{ box: [e.x + 27, e.y + 15, 6, 6], paint: { squares: eggs }, clip: loop(2.1, 'ease-in-out', [[0, { o: 0 }], [0.7, { o: 0 }], [0.85, { o: 1 }], [1, { o: 0 }]], { delay: i * 0.7 }) }];
}

/** Twelve lights going round the rune circle, slowly. */
function runeLights(g: { x: number; y: number; w: number; h: number }, still: boolean): FxNode[] {
  if (still) return [];
  const [cx, cy, rx, ry] = [g.x + g.w / 2, g.y + g.h / 2, g.w / 2 - 12, (g.w / 2 - 12) * 0.18];
  const out: FxNode[] = [];
  for (let i = 0; i < 6; i++) {
    const keys: Keys = [];
    for (let k = 0; k <= 16; k++) {
      const a = ((k / 16 + i / 6) % 1) * Math.PI * 2;
      keys.push([k / 16, { x: Math.cos(a) * rx, y: Math.sin(a) * ry, o: 0.55 + 0.35 * Math.sin(a) }]);
    }
    out.push({ box: [cx - 1, cy - 1, 3, 3], paint: { squares: [[0, 0, '#ff8a7a'], [3, 0, '#ff3446']] }, clip: loop(36, 'linear', keys) });
  }
  return out;
}

/** By the dress itself (`dressFor` keeps one object a room), so a frame pays a lookup and never reads the dress through. */
const built = new WeakMap<MoonDress, Map<string, FxNode>>();

/** Everything that moves in one blood room, built once for each way a room is dressed. */
/** `ladder`: the room has a ladder up on its right, which the cages keep clear of. */
export function moonRoomFx(m: MoonDress, still: boolean, ladder = false): FxNode {
  const key = `${still}|${ladder}`;
  const top = m.top ?? HALL_CEILING;
  let ways = built.get(m);
  if (!ways) built.set(m, (ways = new Map()));
  let node = ways.get(key);
  if (!node) {
    node = {
      box: [0, 0, 0, 0],
      kids: [...dust(m.window, still), ...drips(m.drips, still, top), ...m.cages.filter((c) => !ladder || c.x < LADDER_CLEAR).map((c, i) => cage(c.x, c.len, i, still, top)), ...m.ground.filter((p) => p.pic === 'rune').flatMap((p) => runeLights(p, still)),
        ...(m.cocoons ?? []).filter((c) => !ladder || c.x < LADDER_CLEAR).map((c, i) => cocoon(c.x, c.len, i, still, top)),
        ...(m.eggs ?? []).flatMap((e, i) => eggGlow(e, i, still)),
      ],
    };
    ways.set(key, node);
  }
  return node;
}
