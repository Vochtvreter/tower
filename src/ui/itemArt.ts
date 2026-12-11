/**
 * How items look (docs/specs/items.md): the icon for each item (art in
 * `sprites.ts`) and the colour of each rarity, used for an item's frame and
 * name wherever it shows.
 */

import type { ItemId, Rarity } from '../game/data';

/** The sprite for each item. Keyed by `ItemId`, so a new item without one does not compile. */
export const ITEM_ICON: Record<ItemId, string> = {
  ember: 'item_ember',
  shell: 'item_shell',
  whetstone: 'item_whetstone',
  feather: 'item_feather',
  quill: 'item_quill',
  purse: 'purse',
  hook: 'item_hook',
  magpie: 'item_magpie',
  lure: 'item_lure',
};

/** Each rarity's colour: grey, green, blue, violet and amber, as players know them. */
export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#c2bedb',
  uncommon: '#8be05c',
  rare: '#6c9bf0',
  epic: '#b08cff',
  legendary: '#ffb84a',
};
