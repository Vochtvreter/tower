/**
 * The rift's numbers (docs/specs/time-magic.md): what it craves and how much,
 * how far a craving fills its gauge, how long it rests after, and how long a
 * warp lasts. The rules that
 * use them are in `rift.ts` one level up.
 */

import type { ScalarDial } from './dials';

/** How many cravings the rift shows at a time. */
export let CRAVINGS = 3;
/**
 * How far the gauge fills, in percent, for as much of one material as its
 * tower's whole band of gear costs (`bandCost`): the rift's measure of a
 * dump, so it follows whatever the gear is priced at.
 */
export let WARP_BAND_FILL = 30;
/**
 * A material of a tower behind the newest one entered is worth this many
 * times less to the rift for each tower back, so the old towers are not
 * worth farming for it.
 */
export let WARP_WORTH = 3;
/** A craving fills the gauge this many percent, from the first to the second (less when less is spare). */
export let WARP_FILL = 8;
export let WARP_FILL_TOP = 16;
/** A material is craved more the more of the gauge its spare stock is worth: to this power, so the biggest piles come up most. */
export let WARP_LEAN = 0.7;
/**
 * Once a craving is fed its place rests before the rift craves again: this
 * many game seconds of climbing for each percent it filled. With three
 * cravings that is a full gauge every 12.5 hours of climbing at the most,
 * however much is fed: the rift is a place for what is left over, not a
 * reason to farm.
 */
export let WARP_REST = 1350;

/**
 * Spare gold feeds the rift too (playtest round 2, R2-B6): gold held beyond what
 * the gear and the next training still take is craved like a material, a band's
 * gold (`BAND_GOLD`, the newest tower's) counting as this many bands of a
 * material. 0 and the rift never craves gold. Under the same rest as every
 * craving, so it adds fuel and never lifts the cap. At 1 a whole gauge in the
 * Needle was 27M to 37M gold and 2.8M spare filled 7% (playtest round 4: gold
 * piled with nothing to take it); at 3 a tower's spare gold fills about as fast
 * as its spare commons.
 */
export let WARP_GOLD = 3;

/** Most warps held at once; while every one is held, the gauge stops at full and cravings cannot be fed. */
export let WARP_MAX = 3;
/** Game seconds a warp gains beyond 1x: 90 minutes, which is 30 minutes of real time at 4x or 90 at 2x. */
export let WARP_GAIN = 5400;
/** Warps a new climber starts with (and a climber from before the rift is given), so the speed control can be tried at once. */
export let WARP_START = 1;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const RIFT_DIALS: Record<string, ScalarDial> = {
  CRAVINGS: { family: 'rift', get: () => CRAVINGS, set: (v) => (CRAVINGS = v) },
  WARP_BAND_FILL: { family: 'rift', get: () => WARP_BAND_FILL, set: (v) => (WARP_BAND_FILL = v) },
  WARP_WORTH: { family: 'rift', get: () => WARP_WORTH, set: (v) => (WARP_WORTH = v) },
  WARP_FILL: { family: 'rift', get: () => WARP_FILL, set: (v) => (WARP_FILL = v) },
  WARP_FILL_TOP: { family: 'rift', get: () => WARP_FILL_TOP, set: (v) => (WARP_FILL_TOP = v) },
  WARP_LEAN: { family: 'rift', get: () => WARP_LEAN, set: (v) => (WARP_LEAN = v) },
  WARP_REST: { family: 'rift', get: () => WARP_REST, set: (v) => (WARP_REST = v) },
  WARP_GOLD: { family: 'rift', get: () => WARP_GOLD, set: (v) => (WARP_GOLD = v) },
  WARP_MAX: { family: 'rift', get: () => WARP_MAX, set: (v) => (WARP_MAX = v) },
  WARP_GAIN: { family: 'rift', get: () => WARP_GAIN, set: (v) => (WARP_GAIN = v) },
  WARP_START: { family: 'rift', get: () => WARP_START, set: (v) => (WARP_START = v) },
};
