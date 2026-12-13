/**
 * The treasure room's chest as pixel art: shut, and thrown open on its hoard. Rows of palette keys on a 32 grid,
 * used exactly as drawn (three design pixels to a pixel in the room, like the scenery).
 */

import { fromRows, plainLayers } from './pixel';
import type { Layers } from './pixel';

/** Banded wood, gold fittings, a crimson lining and the hoard's glints. */
const PALETTE: Record<string, string> = {
  K: '#0d0b18',
  w: '#4a2e1c',
  W: '#754a2a',
  v: '#9c6a38',
  h: '#c28a4c',
  s: '#7a4712',
  g: '#b06a1e',
  G: '#f2b53a',
  y: '#ffe9a8',
  c: '#fff8e0',
  i: '#1b1528',
  R: '#6e1d2c',
  r: '#a8323c',
  t: '#3fe0c5',
  T: '#b8fff0',
  z: '#ff5d6c',
};

const SIZE = 32;

const SHUT = [
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '......KKKKKKKKKKKKKKKKKKKK',
  '.....KhyGghhhhhhhhhhhhyGgWK',
  '....KhvyGgvvvvvvvvvvvvyGgvWK',
  '...KhvvyGgvvvvvvvhhhvvyGgvvwK',
  '...KhvvyGgvhhhhvvvvvvvyGgvvwK',
  '...KhwwyGgwwwwwwwwwwwwyGgwwwK',
  '...KhWWyGgWWvvvvWWWWWWyGgWWwK',
  '...KhWWyGgWWWWWWWWWWWWyGgWWwK',
  '...KwwwyGgwwwwcGGgwwwwyGgwwwK',
  '..KyyyyyyyGGGsyKKgsGGGGGgggggK',
  '...KwwwyGgwwwsyKigswwwyGgwwwK',
  '...KvvWyGgWWwsyGGgswvWyGgWWwK',
  '...KvvWyGgWWwvggggWwvWyGgWWwK',
  '...KvWWyGgWWwWWWWWWwWWyGgWWwK',
  '...KvWWycgWWwWWWWWWwWWycgWWwK',
  '...KvWWyggWWwWWWWWWwWWyggWWwK',
  '...KvWWyGgWWwWWWWWWwWWyGgWWwK',
  '...KvWWyGgWWwWWWWWWwWWyGgWWwK',
  '...KwwwyGgwwwwwwwwwwwwyGgwwwK',
  '...KGGGgggggggggggggggggggggK',
  '...KssssKKKKKKKKKKKKKKKKssssK',
  '....KKKK................KKKK',
];

/** The lid thrown back shows its lining; the hoard is heaped over the lip. */
const OPEN = [
  '',
  '',
  '',
  '',
  '',
  '......KKKKKKKKKKKKKKKKKKKK',
  '.....KyyyyyyyyGGGGGgggggggK',
  '....KyRRRRRRRRRRRRRRRRRRRRgK',
  '...KyRrrrrrrrrrrrrrrrrrrrrRgK',
  '...KyrRRRRRRRRRRRRRRRRRRRRRgK',
  '...KyrRRRrRRRRrRRRRrRRRRrRRgK',
  '...KyrRRRRRRRRRRRRRRRRRRRRRgK',
  '...KyrRrRRRRrRRRRrRRRRrRRRRgK',
  '...KGRRRRRRRRycGyygRRRRRRRRgK',
  '...KKKKKKKKyGyyTtGyygKKKKKKKK',
  '...KiiiiiycyGgGtsGgGyygiiiiiK',
  '...KiiiyyGgGyyGgGycGgzrygiiiK',
  '...KiiygGyyGgGyyGgGyyrgGygiiK',
  '...KiiyyGgGyyGgGyyGgGyyGggiiK',
  '..KyyyyyyyGGGGGGGGGGGGGGgggggK',
  '...KwwwyGgwwwwyGGgwwwwyGgwwwK',
  '...KvvWyGgWWwvyKKgWwvWyGgWWwK',
  '...KvvWyGgWWwvyKGgWwvWyGgWWwK',
  '...KvWWyGgWWwWggggWwWWyGgWWwK',
  '...KvWWycgWWwWWWWWWwWWycgWWwK',
  '...KvWWyggWWwWWWWWWwWWyggWWwK',
  '...KvWWyGgWWwWWWWWWwWWyGgWWwK',
  '...KvWWyGgWWwWWWWWWwWWyGgWWwK',
  '...KwwwyGgwwwwwwwwwwwwyGgwwwK',
  '...KGGGgggggggggggggggggggggK',
  '...KssssKKKKKKKKKKKKKKKKssssK',
  '....KKKK................KKKK',
];

const art = (rows: string[]): { size: number; plain: true; layers: Layers } => ({ size: SIZE, plain: true, layers: plainLayers(fromRows(SIZE, rows, PALETTE)) });

/** The chest's sprites by name (`ART` in sprites.ts takes them in). */
export const CHEST_ART = { bigChest: art(SHUT), bigChestOpen: art(OPEN) };

/** The chest's box in the room, design pixels: its left, its size, and its foot above the room's bottom (its feet on the floor's line). */
export const CHEST_BOX = { left: 628, size: 96, bottom: 57 };

/**
 * Where the hoard shows in the open chest, from its box's left and top, design pixels: what the chest gives pops
 * out from here (`chestFx` in render/effects.ts).
 */
export const CHEST_MOUTH: [number, number] = [CHEST_BOX.size / 2, (15 / SIZE) * CHEST_BOX.size];
