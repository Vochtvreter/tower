/**
 * Building blocks for writing effects (effects.ts and the later towers' enemy attacks
 * in render/towers/).
 */

import { clip } from './anim';
import type { Ease, Key } from './anim';
import type { FxNode, Grad } from './fx';

/**
 * The pieces effects are written with (see effects.ts and the towers' own
 * enemy attacks under src/render/towers/). Positions are design pixels in the
 * room's authored space (1.5x, see .authored).
 */

export type Keys = [number, Key][];

/** A one-shot at the game speed that shows its first frame while it waits and keeps its last (`both`). */
export const fx = (dur: number, ease: Ease, keys: Keys, delay = 0, opts: { scaleFirst?: boolean } = {}) => clip(dur, ease, keys, { both: true, delay, scaleFirst: opts.scaleFirst });
/** A loop in wall time. */
export const loop = (dur: number, ease: Ease, keys: Keys, opts: { delay?: number; alternate?: boolean; scaled?: boolean } = {}) =>
  clip(dur, ease, keys, { loop: true, scaled: opts.scaled ?? false, delay: opts.delay, alternate: opts.alternate });
/** A sprite centred on its anchor (ClassFx's Bit). */
export const bit = (sprite: string, size: number, more: Partial<FxNode> = {}): FxNode => ({ box: [-size / 2, -size / 2, size, size], paint: { sprite }, ...more });
/** A zero-sized anchor holding other boxes. */
export const at = (x: number, y: number, kids: FxNode[], more: Partial<FxNode> = {}): FxNode => ({ box: [x, y, 0, 0], kids, ...more });
/** A gradient across, clear at both ends: CSS linear-gradient(90deg, transparent, a p1, b 50%, a p2, transparent). */
export const streak = (a: string, b: string, edge = 0.3): Grad => ({ angle: 90, stops: [[0, clear(a)], [edge, a], [0.5, b], [1 - edge, a], [1, clear(a)]] });
/** A colour with no alpha (a CSS `transparent` that fades from that colour, as CSS does). */
export const clear = (hex: string) => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, 0)`;

/* ------------------------------------------------------------------ */
/* Shared keyframes                                                     */
/* ------------------------------------------------------------------ */
export const POW: Keys = [[0, { o: 0, s: 0.2, rot: 0 }], [0.25, { o: 1, s: 1.15, rot: 20 }], [0.6, { o: 1, s: 1, rot: 28 }], [1, { o: 0, s: 1.3, rot: 40 }]];
export const IMPACT: Keys = [[0, { o: 0, s: 0.2, rot: 0 }], [0.25, { o: 1, s: 1.15, rot: -20 }], [0.6, { o: 1, s: 1, rot: -28 }], [1, { o: 0, s: 1.3, rot: -40 }]];
export const GOO_BURST: Keys = [[0, { o: 0, s: 0.2 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.5, y: 21 }]];

/** Middle of the climber in the authored space, from the left and from the bottom (FoeFx's HERO_X, HERO_Y). */
export const HERO_X = 272;
export const HERO_Y = 222;

/** The whole room (840x440, `.room-frame`) as a box of a node that stands at (x, y) in the authored space: for light that fills it. */
export const wholeRoom = (x = 0, y = 0): [number, number, number, number] => [-175 - x, 24 - y, 1260, 660];

/**
 * Where an enemy attack is drawn from. A tower's attack effect returns boxes
 * placed around the middle of the climber (0, 0); `left`, `size` and `feet`
 * say where the enemy stands, for effects that fly from it.
 */
export interface FoeFxParams {
  type: string;
  /** The attack's number: the warden alternates its fist and its bell. */
  seq: number;
  /** Where the enemy stands in the authored space: left edge, size, and height of its feet above the room's bottom. */
  left: number;
  size: number;
  feet: number;
}

