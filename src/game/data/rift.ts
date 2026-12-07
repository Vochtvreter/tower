/**
 * The rift's numbers (docs/specs/time-magic.md): what it craves and how much,
 * how far a craving fills its gauge, and how long a warp lasts. The rules that
 * use them are in `rift.ts` one level up.
 */

import type { ScalarDial } from './dials';

/** How many cravings the rift shows at a time. */
export let CRAVINGS = 3;
/**
 * A material's worth to the rift is this to the power of its tower's place
 * (0 for the first tower), so a later tower's material weighs more.
 */
export let WARP_WORTH = 3;
/** A rare is worth this many of its tower's commons to the rift, and a boss drop this many. */
export let WARP_RARE = 8;
export let WARP_BOSS = 12;

/** The chance a new craving asks for gold. Asks this share of the gold held, from the first to the second. Fills the gauge this many percent, from the first to the second. */
export let WARP_GOLD_CHANCE = 0.15;
export let WARP_GOLD_ASK = 0.08;
export let WARP_GOLD_ASK_TOP = 0.2;
export let WARP_GOLD_FILL = 10;
export let WARP_GOLD_FILL_TOP = 18;
/** The rift asks for gold only from a climber holding at least this much. */
export let WARP_GOLD_MIN = 2000;

/**
 * The chance a new craving is a hunger: for something the climber is short
 * of, picked by its worth over one more than is held. Asks this many times
 * what is held, from the first to the second, and always at least a few more
 * than is held (from the first to the second). Fills the gauge about twice
 * as far as an easy craving.
 */
export let WARP_HUNGER_CHANCE = 0.25;
export let WARP_HUNGER_ASK = 1.5;
export let WARP_HUNGER_ASK_TOP = 2.5;
export let WARP_HUNGER_MORE = 3;
export let WARP_HUNGER_MORE_TOP = 10;
export let WARP_HUNGER_FILL = 28;
export let WARP_HUNGER_FILL_TOP = 40;

/**
 * Easy cravings (the rest) are dumps of a stack the climber holds plenty of:
 * a stack of at least `WARP_EASY_STACK`, picked by (held × worth) to this
 * power, so the biggest piles come up most. Asks this share of the stack,
 * from the first to the second. Fills the gauge this many percent.
 */
export let WARP_EASY_STACK = 10;
export let WARP_EASY_LEAN = 0.7;
export let WARP_EASY_ASK = 0.1;
export let WARP_EASY_ASK_TOP = 0.35;
export let WARP_EASY_FILL = 12;
export let WARP_EASY_FILL_TOP = 20;

/** Soothing (replacing the top craving) costs this share of the gold held, and never less than the second. */
export let WARP_SOOTHE = 0.04;
export let WARP_SOOTHE_MIN = 500;

/** Most warps held at once; while every one is held, the gauge stops at full and cravings cannot be fed. */
export let WARP_MAX = 3;
/** Game seconds a warp gains beyond 1x: 90 minutes, which is 30 minutes of real time at 4x or 90 at 2x. */
export let WARP_GAIN = 5400;
/** Warps a new climber starts with (and a climber from before the rift is given), so the speed control can be tried at once. */
export let WARP_START = 1;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const RIFT_DIALS: Record<string, ScalarDial> = {
  CRAVINGS: { family: 'rift', get: () => CRAVINGS, set: (v) => (CRAVINGS = v) },
  WARP_WORTH: { family: 'rift', get: () => WARP_WORTH, set: (v) => (WARP_WORTH = v) },
  WARP_RARE: { family: 'rift', get: () => WARP_RARE, set: (v) => (WARP_RARE = v) },
  WARP_BOSS: { family: 'rift', get: () => WARP_BOSS, set: (v) => (WARP_BOSS = v) },
  WARP_GOLD_CHANCE: { family: 'rift', get: () => WARP_GOLD_CHANCE, set: (v) => (WARP_GOLD_CHANCE = v) },
  WARP_GOLD_ASK: { family: 'rift', get: () => WARP_GOLD_ASK, set: (v) => (WARP_GOLD_ASK = v) },
  WARP_GOLD_ASK_TOP: { family: 'rift', get: () => WARP_GOLD_ASK_TOP, set: (v) => (WARP_GOLD_ASK_TOP = v) },
  WARP_GOLD_FILL: { family: 'rift', get: () => WARP_GOLD_FILL, set: (v) => (WARP_GOLD_FILL = v) },
  WARP_GOLD_FILL_TOP: { family: 'rift', get: () => WARP_GOLD_FILL_TOP, set: (v) => (WARP_GOLD_FILL_TOP = v) },
  WARP_GOLD_MIN: { family: 'rift', get: () => WARP_GOLD_MIN, set: (v) => (WARP_GOLD_MIN = v) },
  WARP_HUNGER_CHANCE: { family: 'rift', get: () => WARP_HUNGER_CHANCE, set: (v) => (WARP_HUNGER_CHANCE = v) },
  WARP_HUNGER_ASK: { family: 'rift', get: () => WARP_HUNGER_ASK, set: (v) => (WARP_HUNGER_ASK = v) },
  WARP_HUNGER_ASK_TOP: { family: 'rift', get: () => WARP_HUNGER_ASK_TOP, set: (v) => (WARP_HUNGER_ASK_TOP = v) },
  WARP_HUNGER_MORE: { family: 'rift', get: () => WARP_HUNGER_MORE, set: (v) => (WARP_HUNGER_MORE = v) },
  WARP_HUNGER_MORE_TOP: { family: 'rift', get: () => WARP_HUNGER_MORE_TOP, set: (v) => (WARP_HUNGER_MORE_TOP = v) },
  WARP_HUNGER_FILL: { family: 'rift', get: () => WARP_HUNGER_FILL, set: (v) => (WARP_HUNGER_FILL = v) },
  WARP_HUNGER_FILL_TOP: { family: 'rift', get: () => WARP_HUNGER_FILL_TOP, set: (v) => (WARP_HUNGER_FILL_TOP = v) },
  WARP_EASY_STACK: { family: 'rift', get: () => WARP_EASY_STACK, set: (v) => (WARP_EASY_STACK = v) },
  WARP_EASY_LEAN: { family: 'rift', get: () => WARP_EASY_LEAN, set: (v) => (WARP_EASY_LEAN = v) },
  WARP_EASY_ASK: { family: 'rift', get: () => WARP_EASY_ASK, set: (v) => (WARP_EASY_ASK = v) },
  WARP_EASY_ASK_TOP: { family: 'rift', get: () => WARP_EASY_ASK_TOP, set: (v) => (WARP_EASY_ASK_TOP = v) },
  WARP_EASY_FILL: { family: 'rift', get: () => WARP_EASY_FILL, set: (v) => (WARP_EASY_FILL = v) },
  WARP_EASY_FILL_TOP: { family: 'rift', get: () => WARP_EASY_FILL_TOP, set: (v) => (WARP_EASY_FILL_TOP = v) },
  WARP_SOOTHE: { family: 'rift', get: () => WARP_SOOTHE, set: (v) => (WARP_SOOTHE = v) },
  WARP_SOOTHE_MIN: { family: 'rift', get: () => WARP_SOOTHE_MIN, set: (v) => (WARP_SOOTHE_MIN = v) },
  WARP_MAX: { family: 'rift', get: () => WARP_MAX, set: (v) => (WARP_MAX = v) },
  WARP_GAIN: { family: 'rift', get: () => WARP_GAIN, set: (v) => (WARP_GAIN = v) },
  WARP_START: { family: 'rift', get: () => WARP_START, set: (v) => (WARP_START = v) },
};
