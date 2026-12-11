/**
 * Items (docs/specs/items.md): the rarities and how often each drops, the
 * items and what each does, and what every monster can drop (`ITEM_DROPS`).
 * The rules that use them are in `items.ts` one level up; every number is a
 * first guess, sized by `scripts/items.cjs`.
 */

import type { ScalarDial } from './dials';
import type { EnemyType } from './enemies';

/** How rare an item is. A rarer one of the same item does more. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
/** Every rarity, commonest first. A kill is rolled for the rarest first (`rollItem`). */
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export interface RarityDef {
  name: string;
  /** One kill in this many drops an item of this rarity, from a monster of level 1 (`ITEM_FIND_GROWTH` makes it likelier the higher the level). */
  every: number;
  /** The lowest monster level that can drop it: the rarer, the deeper. */
  from: number;
  /** How much more an item of this rarity does than a common one of the same item. */
  size: number;
  /** Percent of the rift's gauge it fills when the rift craves it. */
  fill: number;
}

/** The rarities' numbers (dials: `rarity.<rarity>.<field>`). */
export const RARITY: Record<Rarity, RarityDef> = {
  common: { name: 'Common', every: 2500, from: 1, size: 1, fill: 4 },
  uncommon: { name: 'Uncommon', every: 7000, from: 5, size: 1.75, fill: 8 },
  rare: { name: 'Rare', every: 18000, from: 12, size: 2.75, fill: 14 },
  epic: { name: 'Epic', every: 45000, from: 24, size: 4, fill: 24 },
  legendary: { name: 'Legendary', every: 150000, from: 40, size: 6, fill: 40 },
};

/**
 * A monster drops items this much more often for every level it has above 1:
 * a monster's level is the depth it fights at (`floorDepth`, and a tainted one
 * `TAINT_DEPTH` deeper), 1 to about 55 in the first five towers. At 0.1 a
 * level-12 monster drops twice as often as a level-1 one and a level-55 one
 * six times as often, so items are a rare sight in the first tower.
 */
export let ITEM_FIND_GROWTH = 0.1;
/** An elite rolls this many times as likely for an item, a tower's boss `ITEM_BOSS` times. */
export let ITEM_ELITE = 3;
export let ITEM_BOSS = 10;
/** Seconds of climbing one item's buff lasts (docs/specs/items.md, consumables); using several adds their time. */
export let ITEM_LASTS = 3600;
/** Items whose buffs can run at once: `ITEM_SLOTS_FIRST`, and one more for every `ITEM_SLOT_EVERY` towers cleared, up to `ITEM_SLOTS_MAX`. */
export let ITEM_SLOTS_FIRST = 1;
export let ITEM_SLOT_EVERY = 2;
export let ITEM_SLOTS_MAX = 3;
/** When the rift names a new craving and the climber has an item in the bag, the chance it craves an item instead of a material. */
export let ITEM_CRAVE = 0.3;

/** What an item does: a share more of one fighting stat, or of experience, gold, materials, items or tainted monsters. */
export type ItemEffect = 'health' | 'armor' | 'power' | 'speed' | 'xp' | 'gold' | 'mats' | 'find' | 'taint';

export interface ItemDef {
  name: string;
  effect: ItemEffect;
  /** What a common one's buff gives, as a share (0.03 is 3% more); a rarer one gives `size` times this. A dial: `item.<id>`. */
  step: number;
  /** A line about where it came from, for its tip. */
  lore: string;
}

const ITEM_DEFS = {
  ember: { name: 'Ember Heart', effect: 'health', step: 0.09, lore: 'Still warm, long after the fire went out.' },
  shell: { name: 'Tortoise Shell', effect: 'armor', step: 0.09, lore: 'Older than the tower, and harder.' },
  whetstone: { name: 'Whetstone', effect: 'power', step: 0.09, lore: 'Every edge it touches remembers.' },
  feather: { name: 'Quickfeather', effect: 'speed', step: 0.06, lore: 'It never quite settles on the ground.' },
  quill: { name: "Scholar's Quill", effect: 'xp', step: 0.12, lore: 'Writes down what you learn before you forget it.' },
  purse: { name: "Miser's Purse", effect: 'gold', step: 0.12, lore: 'Coins go in more easily than they come out.' },
  hook: { name: "Scavenger's Hook", effect: 'mats', step: 0.24, lore: 'Finds the useful bits in what is left behind.' },
  magpie: { name: "Magpie's Eye", effect: 'find', step: 0.3, lore: 'Drawn to anything that glitters.' },
  lure: { name: "Hunter's Lure", effect: 'taint', step: 0.24, lore: 'The tainted can smell it from the next floor.' },
} satisfies Record<string, ItemDef>;

/** Every item's id. Tables that need an entry for every item are keyed by it. */
export type ItemId = keyof typeof ITEM_DEFS;
export const ITEMS: Record<ItemId, ItemDef> = ITEM_DEFS as Record<ItemId, ItemDef>;
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

/**
 * Each monster's drop table: the items it can drop. Which rarity is rolled
 * first (`rollItem`); the item is then one of these, each as likely. Keyed by
 * `EnemyType`, so a new monster without one does not compile.
 */
export const ITEM_DROPS: Record<EnemyType, ItemId[]> = {
  slime: ['ember', 'purse', 'hook'],
  bat: ['feather', 'magpie', 'hook'],
  bones: ['shell', 'whetstone', 'purse'],
  wraith: ['quill', 'ember', 'magpie'],
  warden: ['shell', 'quill', 'purse', 'lure'],

  spider: ['feather', 'hook', 'lure'],
  serpent: ['whetstone', 'feather', 'quill'],
  gargoyle: ['shell', 'ember', 'hook'],
  matriarch: ['lure', 'feather', 'whetstone', 'magpie'],

  crab: ['shell', 'purse', 'hook'],
  jelly: ['quill', 'feather', 'magpie'],
  drowned: ['purse', 'hook', 'ember'],
  keeper: ['magpie', 'quill', 'ember', 'shell'],

  scarab: ['purse', 'magpie', 'shell'],
  mummy: ['ember', 'shell', 'lure'],
  priest: ['quill', 'whetstone', 'lure'],
  king: ['purse', 'whetstone', 'quill', 'magpie'],

  glass: ['whetstone', 'feather', 'shell'],
  eye: ['magpie', 'quill', 'lure'],
  herald: ['feather', 'whetstone', 'ember'],
  eclipse: ['lure', 'magpie', 'feather', 'whetstone'],
};

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const ITEM_DIALS: Record<string, ScalarDial> = {
  ITEM_FIND_GROWTH: { family: 'item', get: () => ITEM_FIND_GROWTH, set: (v) => (ITEM_FIND_GROWTH = v) },
  ITEM_ELITE: { family: 'item', get: () => ITEM_ELITE, set: (v) => (ITEM_ELITE = v) },
  ITEM_BOSS: { family: 'item', get: () => ITEM_BOSS, set: (v) => (ITEM_BOSS = v) },
  ITEM_LASTS: { family: 'item', get: () => ITEM_LASTS, set: (v) => (ITEM_LASTS = v) },
  ITEM_SLOTS_FIRST: { family: 'item', get: () => ITEM_SLOTS_FIRST, set: (v) => (ITEM_SLOTS_FIRST = v) },
  ITEM_SLOT_EVERY: { family: 'item', get: () => ITEM_SLOT_EVERY, set: (v) => (ITEM_SLOT_EVERY = v) },
  ITEM_SLOTS_MAX: { family: 'item', get: () => ITEM_SLOTS_MAX, set: (v) => (ITEM_SLOTS_MAX = v) },
  ITEM_CRAVE: { family: 'item', get: () => ITEM_CRAVE, set: (v) => (ITEM_CRAVE = v) },
};
