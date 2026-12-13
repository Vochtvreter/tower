/**
 * The alchemist's numbers (docs/specs/alchemy.md): what condensing experience and gold into knowledge costs, the
 * potions brewed from knowledge and a first-set tower's materials, how long one lasts, how many are kept, how
 * brewing masters a recipe, and how a warp in the past multiplies its drops. The rules are in `alchemy.ts` one
 * level up.
 */

import type { ScalarDial } from './dials';

/** What a potion strengthens: a stat by a share of it, or skill damage (`spellPower`). */
export type PotionGives = 'health' | 'armor' | 'power' | 'speed' | 'skills';

/** A recipe: its name, what it strengthens and by how much at its first mastery, and its reagent from the first set. */
export interface PotionDef {
  name: string;
  /** Short, for chips and buttons. */
  short: string;
  gives: PotionGives;
  /** The share it adds to what it gives, before mastery. */
  share: number;
  /** The first-set tower whose material it takes; the recipe is known once the climber has reached it. */
  tower: string;
  /** The material, and how many a brew takes (times `REAGENT_MULT`). */
  mat: string;
  n: number;
  /** Its colour on the page and in the panel. */
  color: string;
}

/**
 * One recipe a first-set tower, each brewed from a common of that tower that is plentiful on its climb (counts are
 * about a twentieth of what the bot's climb up the tower brings: `MAT_YIELD`). The reagents are the pale towers'
 * on purpose (the owner's call): under the Blood Moon the climber goes back to the first set to gather them.
 */
export const POTIONS = {
  vigor: { name: 'Draught of Vigor', short: 'Vigor', gives: 'health', share: 0.12, tower: 'crooked', mat: 'hide', n: 7, color: '#e0584f' },
  fury: { name: 'Fang Tonic', short: 'Fury', gives: 'power', share: 0.1, tower: 'fangs', mat: 'fang', n: 9, color: '#f0a040' },
  shell: { name: 'Pearlshell Tincture', short: 'Shell', gives: 'armor', share: 0.15, tower: 'beacon', mat: 'shell', n: 4, color: '#6fb6e0' },
  sun: { name: 'Sunfire Elixir', short: 'Haste', gives: 'speed', share: 0.06, tower: 'ziggurat', mat: 'sunstone', n: 6, color: '#f2d45c' },
  void: { name: 'Starless Philter', short: 'Arcana', gives: 'skills', share: 0.15, tower: 'needle', mat: 'voidsilk', n: 9, color: '#b07ef0' },
} as const satisfies Record<string, PotionDef>;

export type PotionId = keyof typeof POTIONS;
export const POTION_IDS = Object.keys(POTIONS) as PotionId[];

/**
 * Condensing one knowledge costs the experience of this many ordinary kills at the climber's frontier (its deepest
 * floor in the newest tower it has entered), so its price follows what the climber earns, in every set, and farming
 * an old tower does not make it cheaper. Keeping one potion up takes about a third of the experience a climb brings
 * (15% to 50% by tower, measured with the bot): a choice beside levels and training in the first set, and
 * where the pile goes once they are bought.
 */
export let KNOW_KILLS = 30;
/** And the gold of this many ordinary kills there (the pile of gold goes the same way). */
export let KNOW_GOLD_KILLS = 30;
/** Game seconds of climbing a potion lasts (it runs only while the climber climbs, live or away, never at the gate). */
export let POTION_SECONDS = 1800;
/** Potions of one recipe kept on the shelf at most: twelve hours of one kept up, about an away window. */
export let POTION_SHELF = 24;
/**
 * Game seconds the alchemist takes over one brew: an hour (the owner's call, 2026-12-13; faster brewing and
 * brewing several at once are for upgrades to come). Twice a potion's working time, so the still alone keeps
 * no recipe up for good: the shelf is what was brewed while the climber was not drinking. It runs live, at
 * the gate and away.
 */
export let BREW_SECONDS = 3600;
/** Brews waiting at the still at most, those brewing among them (a day's work). */
export let BREW_QUEUE = 24;
/** A multiple on the alchemist's speed (upgrades to come raise it). */
export let BREW_SPEED = 1;
/** Brews made at the same time, the first ones waiting (upgrades to come raise it). */
export let BREW_STILLS = 1;
/**
 * Game seconds condensing one knowledge takes (the owner's call, 2026-12-13: 20 minutes). Paid when set, made one
 * at a time, live, at the gate and away, like the still's brews.
 */
export let CONDENSE_SECONDS = 1200;
/** Condensed knowledge kept at most (what is condensing counted). */
export let KNOW_SHELF = 60;
/** A multiple on every recipe's reagent count. */
export let REAGENT_MULT = 1;
/**
 * Mastery: a recipe's next mastery comes after twice the brews of the last (`MASTERY_FIRST`, then 3x, 7x, 15x
 * it...), each adding `MASTERY_STEP` of the potion's first strength, up to `MASTERY_MAX`. Small steps that keep
 * coming, slower and slower, in both sets.
 */
export let MASTERY_FIRST = 4;
export let MASTERY_STEP = 0.1;
export let MASTERY_MAX = 10;
/**
 * Under the Blood Moon a warp spent in a tower of the first set goes back in time (the owner's call): its kills
 * drop this many of their commons, so the materials the potions take are gathered quickly in the past.
 */
export let REWIND_DROPS = 3;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const ALCHEMY_DIALS: Record<string, ScalarDial> = {
  KNOW_KILLS: { family: 'alchemy', get: () => KNOW_KILLS, set: (v) => (KNOW_KILLS = v) },
  KNOW_GOLD_KILLS: { family: 'alchemy', get: () => KNOW_GOLD_KILLS, set: (v) => (KNOW_GOLD_KILLS = v) },
  POTION_SECONDS: { family: 'alchemy', get: () => POTION_SECONDS, set: (v) => (POTION_SECONDS = v) },
  POTION_SHELF: { family: 'alchemy', get: () => POTION_SHELF, set: (v) => (POTION_SHELF = v) },
  CONDENSE_SECONDS: { family: 'alchemy', get: () => CONDENSE_SECONDS, set: (v) => (CONDENSE_SECONDS = v) },
  KNOW_SHELF: { family: 'alchemy', get: () => KNOW_SHELF, set: (v) => (KNOW_SHELF = v) },
  REAGENT_MULT: { family: 'alchemy', get: () => REAGENT_MULT, set: (v) => (REAGENT_MULT = v) },
  MASTERY_FIRST: { family: 'alchemy', get: () => MASTERY_FIRST, set: (v) => (MASTERY_FIRST = v) },
  MASTERY_STEP: { family: 'alchemy', get: () => MASTERY_STEP, set: (v) => (MASTERY_STEP = v) },
  MASTERY_MAX: { family: 'alchemy', get: () => MASTERY_MAX, set: (v) => (MASTERY_MAX = v) },
  BREW_SECONDS: { family: 'alchemy', get: () => BREW_SECONDS, set: (v) => (BREW_SECONDS = v) },
  BREW_QUEUE: { family: 'alchemy', get: () => BREW_QUEUE, set: (v) => (BREW_QUEUE = v) },
  BREW_SPEED: { family: 'alchemy', get: () => BREW_SPEED, set: (v) => (BREW_SPEED = v) },
  BREW_STILLS: { family: 'alchemy', get: () => BREW_STILLS, set: (v) => (BREW_STILLS = v) },
  REWIND_DROPS: { family: 'alchemy', get: () => REWIND_DROPS, set: (v) => (REWIND_DROPS = v) },
};
