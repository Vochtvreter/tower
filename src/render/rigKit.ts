/**
 * Building blocks for writing enemy rigs (the later towers' rigs in render/towers/).
 */

import { clip } from './anim';
import type { Clip, Key } from './anim';

/**
 * The pieces every enemy rig is written with (see foes.ts and the towers'
 * own rigs under src/render/towers/).
 */

export type Keys = [number, Key][];
/** An idle loop: wall time, forever. */
export const loop = (dur: number, keys: Keys, alternate = false, ease: Clip['ease'] = 'ease-in-out') => clip(dur, ease, keys, { loop: true, alternate, scaled: false });
/** An entrance: wall time, once. */
export const entrance = (dur: number, ease: Clip['ease'], keys: Keys) => clip(dur, ease, keys, { scaled: false });
/** A move at the game speed, once. */
export const move = (dur: number, ease: Clip['ease'], keys: Keys) => clip(dur, ease, keys);
/** A move at the game speed that keeps its last frame (wind-ups, deaths). */
export const held = (dur: number, ease: Clip['ease'], keys: Keys) => clip(dur, ease, keys, { hold: true });

/** The flinch every enemy has unless it has its own (foeFlinch). */
export const FLINCH = move(0.34, 'ease-out', [
  [0, { b: 2.8, x: 0.06 }],
  [0.35, { x: -0.03 }],
  [0.65, { b: 1.2, x: 0.02 }],
  [1, { x: 0 }],
]);

