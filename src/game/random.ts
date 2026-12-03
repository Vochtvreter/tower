/**
 * The simulation's luck: every random number comes from `rand(g)`, which
 * steps `save.seed`, so a climb plays the same for the same seed.
 */

import type { Game } from './types';

/* ------------------------------------------------------------------ */
/* Random numbers (deterministic from save.seed)                       */
/* ------------------------------------------------------------------ */

export function rand(g: Game): number {
  g.save.seed = (g.save.seed + 0x6d2b79f5) >>> 0;
  let t = g.save.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A random factor around 1: `spread(g, 0.2)` is anywhere from 0.8 to 1.2. */
export function spread(g: Game, by: number): number {
  return 1 - by + rand(g) * 2 * by;
}

export function pick<T>(g: Game, list: T[]): T {
  return list[Math.floor(rand(g) * list.length)];
}
