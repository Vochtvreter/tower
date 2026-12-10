/**
 * The Unsealed, the final boss, as a Lantern-lit figure: the Eclipse's dead
 * sun gone the colour of the Blood Moon, with one pale eye and the five
 * broken seals of the towers turning about it.
 */

import type { Rim } from '../pixel';
import type { Figure } from '../lanternKit';
import { NEEDLE_FIGURES } from './needle';

/** A red light catches its edges: the moon it is about to stain. */
const BLOODLIGHT: Rim = { side: '#ff9a8a', top: '#a03a48' };

/** The Eclipse's glass and starlight, turned to cinder and blood; then the eye's own cold light and the five seals. */
const UNSEALED_PALETTE: Record<string, string> = {
  '1': '#140a10',
  '2': '#24121c',
  '3': '#3a1c2a',
  '4': '#5a2c3c',
  v: '#5a1020',
  V: '#d8343f',
  x: '#ff7a3c',
  M: '#ff5d4a',
  i: '#ffd0b0',
  w: '#fff0e0',
  E: '#3fe0c5',
  F: '#b8fff0',
  // One seal for each tower's point: the Spire, the Fangs, the Beacon, the Ziggurat, the Needle.
  a: '#ffb84a',
  g: '#9af08a',
  f: '#6c9bf0',
  H: '#ffe9a8',
  I: '#c08bff',
};

/** The eye keeps a cold light of its own in all that red. */
const EYE_KEYS: Record<string, string> = { i: 'F', w: 'W', x: 'E' };

/** The five seals, each a small shard, set evenly on a ring about the disk's middle (24, 20.5 on the 48 grid). */
function seals(): string[] {
  const grid = Array.from({ length: 48 }, () => Array<string>(48).fill('.'));
  ['a', 'g', 'f', 'H', 'I'].forEach((key, i) => {
    const turn = (-90 + i * 72) * (Math.PI / 180);
    const x = Math.round(24 + 19 * Math.cos(turn));
    const y = Math.round(20.5 + 18 * Math.sin(turn));
    for (const [dx, dy] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]) if (grid[y + dy]?.[x + dx]) grid[y + dy][x + dx] = key;
    grid[y][x] = 'W';
  });
  return grid.map((row) => row.join(''));
}

const eclipse = NEEDLE_FIGURES.eclipse;

/** The Unsealed. It is no tower's monster: only the summit's fight wears it (`FINAL_WEARS`). */
export const SUMMIT_FIGURES: Record<string, Figure> = {
  unsealed: {
    ...eclipse,
    rim: BLOODLIGHT,
    palette: { ...eclipse.palette, ...UNSEALED_PALETTE },
    glowKeys: `${eclipse.glowKeys ?? ''}EFagfHI`,
    glow: [...(eclipse.glow ?? []), 'Seals'],
    parts: [
      ...eclipse.parts.map(([name, rows]): [string, string[]] => (name === 'Eye' ? [name, rows.map((row) => row.replace(/[iwx]/g, (k) => EYE_KEYS[k]))] : [name, rows])),
      ['Seals', seals()],
    ],
  },
};
