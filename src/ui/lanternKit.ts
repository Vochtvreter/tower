/**
 * What every Lantern-lit figure is made of: the palette, the colours that glow, the
 * rims of light and the `Figure` shape.
 */

import type { Rim } from './pixel';

/**
 * What every Lantern-lit figure is made of (see lantern.ts): the palette of
 * one-character keys, the colours that glow on their own, the rims of light,
 * and the shape of a monster. The first two towers' monsters are in
 * lantern.ts, every later tower's in its own file under src/ui/towers/.
 */
export const PALETTE: Record<string, string> = {
  K: '#0d0b18',
  k: '#1b1832',
  d: '#2f2b52',
  m: '#4b4778',
  l: '#7b77aa',
  L: '#cfcbee',
  y: '#ffe9a8',
  o: '#ffb84a',
  r: '#d8434a',
  R: '#8a2432',
  t: '#3fe0c5',
  T: '#b8fff0',
  G: '#2a6e46',
  h: '#173d30',
  e: '#b8ffb0',
  z: '#ff5d6c',
  c: '#fff3d6',
  C: '#c9b88f',
  W: '#ffffff',
  b: '#3f5fbf',
  B: '#24347a',
  p: '#6a48cc',
  P: '#3d2a80',
  A: '#261a55',
  n: '#cfc9dd',
  N: '#8a86a6',
  q: '#55516f',
  u: '#6b4a2a',
  U: '#a8743a',
  j: '#5e6bb0',
  s: '#2c6a72',
  S: '#173d48',
};

/** Colours that give off their own light, or are deep shadow: the rim light leaves them alone. */
export const GLOW = new Set(['y', 'o', 't', 'T', 'z', 'c', 'W', 'e', 'L', 'K'].map((k) => PALETTE[k]));
export const WARM: Rim = { side: '#ffb84a', top: '#b06a3a' };
/** The wraith is lit by its own cold light, the slime by its own glow. */
export const COLD: Rim = { side: '#aab6f2', top: '#5e6bb0' };
export const GREEN: Rim = { side: '#9af08a', top: '#4fb060' };

export interface Figure {
  /** 32 for an ordinary monster, 48 for a boss. */
  size: number;
  rim: Rim;
  /** Parts that glow and take no rim light. */
  glow?: string[];
  /** Parts back to front, in the order FOE_PARTS lists them. */
  parts: [name: string, rows: string[]][];
  /** Extra palette keys for this figure only (they may also replace a shared key's colour). */
  palette?: Record<string, string>;
  /** Keys of `palette` that glow on their own, like the shared GLOW colours. */
  glowKeys?: string;
  /** For a boss: which row of its grid its 32px icon starts at (default 0). */
  iconTop?: number;
}
