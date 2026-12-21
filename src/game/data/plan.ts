/**
 * The farming plan's numbers (docs/specs/plan.md): how many steps come free, how many there can be, and what a
 * further step costs in experience. The rules that use them are in `plan.ts` one level up.
 */

import type { ScalarDial } from './dials';

/** A plan step's thing that is not a material. */
export const PLAN_GOLD = 'gold';
export const PLAN_XP = 'xp';

/** Steps every climber's plan has from the start (the owner's call, 2026-12-20: three). */
export let PLAN_FREE_STEPS = 3;
/** The most steps a plan can be unlocked to. */
export let PLAN_MAX_STEPS = 8;
/**
 * The first step past the free ones costs this share of the climber's next level in experience (`xpToNext`, which is
 * priced in `xpWorth`, so it keeps its worth at every level); each one after it `PLAN_STEP_GROWTH` times the one before.
 */
export let PLAN_STEP_PRICE = 0.5;
export let PLAN_STEP_GROWTH = 2;

export const PLAN_DIALS: Record<string, ScalarDial> = {
  PLAN_FREE_STEPS: { family: 'plan', get: () => PLAN_FREE_STEPS, set: (v) => (PLAN_FREE_STEPS = v) },
  PLAN_MAX_STEPS: { family: 'plan', get: () => PLAN_MAX_STEPS, set: (v) => (PLAN_MAX_STEPS = v) },
  PLAN_STEP_PRICE: { family: 'plan', get: () => PLAN_STEP_PRICE, set: (v) => (PLAN_STEP_PRICE = v) },
  PLAN_STEP_GROWTH: { family: 'plan', get: () => PLAN_STEP_GROWTH, set: (v) => (PLAN_STEP_GROWTH = v) },
};
