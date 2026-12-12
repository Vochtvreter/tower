/**
 * What the Blood Moon does to its monsters beyond their numbers
 * (docs/specs/blood-moon.md): from a floor up, a hall's monster may come in a
 * pack of two or three that fight at once. Where packs form and how big they
 * are is in `spawnRoom` (`run.ts`); how a pack fights is in `combat.ts`.
 */

import type { ScalarDial } from './dials';

/** The first floor (1-based) of a blood tower whose halls may hold packs; lower floors and every corridor meet monsters alone. */
export let PACK_FROM = 3;
/** The first floor on which a pack may be three strong. */
export let PACK_TRIO_FROM = 7;
/** The chance a hall's monster comes as a pair, from `PACK_FROM` up to `PACK_TRIO_FROM`. */
export let PACK_PAIR = 0.3;
/** From `PACK_TRIO_FROM` up: the chance of a pair, and of a trio. */
export let PACK_PAIR_LATE = 0.35;
export let PACK_TRIO_LATE = 0.15;
/**
 * Each member's health, as a share of the monster it is: members split the
 * health a lone monster would have (a little more of it in all), but keep
 * their full power and their own timers, so a pack lands more blows a second.
 */
export let PACK_HP_PAIR = 0.6;
export let PACK_HP_TRIO = 0.45;
/** An elite room's elite comes with an attendant from `PACK_FROM` up, with this share of its health. */
export let PACK_ATTENDANT = 0.45;
/** A member's experience and gold, over its share of health: a pack pays a little more than the health it brings. */
export let PACK_PAY = 1.1;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const MOON_DIALS: Record<string, ScalarDial> = {
  PACK_FROM: { family: 'enemy', get: () => PACK_FROM, set: (v) => (PACK_FROM = v) },
  PACK_TRIO_FROM: { family: 'enemy', get: () => PACK_TRIO_FROM, set: (v) => (PACK_TRIO_FROM = v) },
  PACK_PAIR: { family: 'enemy', get: () => PACK_PAIR, set: (v) => (PACK_PAIR = v) },
  PACK_PAIR_LATE: { family: 'enemy', get: () => PACK_PAIR_LATE, set: (v) => (PACK_PAIR_LATE = v) },
  PACK_TRIO_LATE: { family: 'enemy', get: () => PACK_TRIO_LATE, set: (v) => (PACK_TRIO_LATE = v) },
  PACK_HP_PAIR: { family: 'enemy', get: () => PACK_HP_PAIR, set: (v) => (PACK_HP_PAIR = v) },
  PACK_HP_TRIO: { family: 'enemy', get: () => PACK_HP_TRIO, set: (v) => (PACK_HP_TRIO = v) },
  PACK_ATTENDANT: { family: 'enemy', get: () => PACK_ATTENDANT, set: (v) => (PACK_ATTENDANT = v) },
  PACK_PAY: { family: 'enemy', get: () => PACK_PAY, set: (v) => (PACK_PAY = v) },
};
