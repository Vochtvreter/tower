/**
 * The merchant's numbers (docs/specs/merchant.md): what a material is usually worth, how far his prices swing and
 * move as you trade, the gap between what he pays and asks, how many offers a visit brings and how long he is away.
 * The rules are in `merchant.ts` one level up.
 */

import type { ScalarDial } from './dials';

/** Offers a visit brings. */
export let MERCHANT_OFFERS = 8;
/** How long "New offers" sends him away, in minutes of game time. */
export let MERCHANT_AWAY_MINUTES = 30;
/** What he pays for a material, as a share of today's price. */
export let MERCHANT_PAYS = 0.4;
/** What he asks for a material, as a multiple of today's price. The gap between the two is the sink. */
export let MERCHANT_ASKS = 1.5;
/** A clear-out pays this share of what he would pay lot by lot: all at once, cheap. */
export let MERCHANT_CLEAR = 0.6;
/** A swap asks this much more in value than it gives: a little worse than even, with no gold. */
export let MERCHANT_SWAP = 1.3;
/** The lowest and highest a visit's mood sets a material's price at, against its usual price. */
export let MOOD_LOW = 0.6;
export let MOOD_HIGH = 1.7;
/** Each lot sold to him lowers what he pays for the next of it by this share (supply). */
export let SELL_STEP = 0.08;
/** Each lot bought from him raises what he asks for the next of it by this share (demand). */
export let BUY_STEP = 0.1;
/** Hours over which a price moved by trading drifts most of the way back to usual (two thirds of it: a time constant). */
export let MARKET_MEMORY_HOURS = 12;
/** What a tower's rare, its boss's drop and its chest find are worth, in its commons. */
export let WORTH_RARE = 14;
export let WORTH_BOSS = 45;
export let WORTH_CHEST = 3;
/** A material is worth this share of itself for each tower its own lies behind the climber's newest. */
export let WORTH_BEHIND = 0.35;
/** A lot: how many of a common, a chest find, a rare and a boss drop one trade moves. */
export let LOT_COMMON = 10;
export let LOT_CHEST = 5;

export const MERCHANT_DIALS: Record<string, ScalarDial> = {
  MERCHANT_OFFERS: { family: 'merchant', get: () => MERCHANT_OFFERS, set: (v) => (MERCHANT_OFFERS = v) },
  MERCHANT_AWAY_MINUTES: { family: 'merchant', get: () => MERCHANT_AWAY_MINUTES, set: (v) => (MERCHANT_AWAY_MINUTES = v) },
  MERCHANT_PAYS: { family: 'merchant', get: () => MERCHANT_PAYS, set: (v) => (MERCHANT_PAYS = v) },
  MERCHANT_ASKS: { family: 'merchant', get: () => MERCHANT_ASKS, set: (v) => (MERCHANT_ASKS = v) },
  MERCHANT_CLEAR: { family: 'merchant', get: () => MERCHANT_CLEAR, set: (v) => (MERCHANT_CLEAR = v) },
  MERCHANT_SWAP: { family: 'merchant', get: () => MERCHANT_SWAP, set: (v) => (MERCHANT_SWAP = v) },
  MOOD_LOW: { family: 'merchant', get: () => MOOD_LOW, set: (v) => (MOOD_LOW = v) },
  MOOD_HIGH: { family: 'merchant', get: () => MOOD_HIGH, set: (v) => (MOOD_HIGH = v) },
  SELL_STEP: { family: 'merchant', get: () => SELL_STEP, set: (v) => (SELL_STEP = v) },
  BUY_STEP: { family: 'merchant', get: () => BUY_STEP, set: (v) => (BUY_STEP = v) },
  MARKET_MEMORY_HOURS: { family: 'merchant', get: () => MARKET_MEMORY_HOURS, set: (v) => (MARKET_MEMORY_HOURS = v) },
  WORTH_RARE: { family: 'merchant', get: () => WORTH_RARE, set: (v) => (WORTH_RARE = v) },
  WORTH_BOSS: { family: 'merchant', get: () => WORTH_BOSS, set: (v) => (WORTH_BOSS = v) },
  WORTH_CHEST: { family: 'merchant', get: () => WORTH_CHEST, set: (v) => (WORTH_CHEST = v) },
  WORTH_BEHIND: { family: 'merchant', get: () => WORTH_BEHIND, set: (v) => (WORTH_BEHIND = v) },
  LOT_COMMON: { family: 'merchant', get: () => LOT_COMMON, set: (v) => (LOT_COMMON = v) },
  LOT_CHEST: { family: 'merchant', get: () => LOT_CHEST, set: (v) => (LOT_CHEST = v) },
};
