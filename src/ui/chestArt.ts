/**
 * The treasure room's chest as pixel art: shut, and thrown open and empty. Rows of palette keys on a 32 grid,
 * used exactly as drawn (three design pixels to a pixel in the room, like the scenery).
 */

import { fromRows, plainLayers } from './pixel';
import type { Layers } from './pixel';

/** Banded wood, gold fittings and a crimson lining. */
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
  M: '#541624',
  R: '#6e1d2c',
  r: '#a8323c',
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

/**
 * The lid thrown back shows its lining, which meets the box's lip: no hoard and no dark mouth (the owner's calls: what
 * it held is what pops out, and a dark gap under the lid read as out of place).
 */
const OPEN = [
  '',
  '',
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
  '...KyrRRRRRRRRRRRRRRRRRRRRRgK',
  '...KyrRRRrRRRRrRRRRrRRRRrRRgK',
  '...KGrRRRRRRRRRRRRRRRRRRRRRgK',
  '...KGMMMMMMMMMMMMMMMMMMMMMMgK',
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
 * The middle of the open chest's mouth, behind its lip, from its box's left and top, design pixels: what the chest gives pops
 * out from here (`chestFx` in render/effects.ts).
 */
export const CHEST_MOUTH: [number, number] = [CHEST_BOX.size / 2, (18 / SIZE) * CHEST_BOX.size];
