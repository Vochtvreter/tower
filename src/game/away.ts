/**
 * Time away (docs/specs/idle.md): a climber left alone earns in full for a
 * while, then less, then nothing, and keeps climbing. `earnRate` is the one
 * rule, and every earning (experience, gold, drops) goes through it.
 */

import { AWAY_CAP_HOURS, AWAY_FULL_HOURS } from './data';
import type { Character, Game } from './types';
import { hero } from './character';
import { rand } from './random';

/**
 * Seconds away with full earnings, and seconds away when they reach nothing.
 * The climber's, so upgrades can lengthen it later.
 */
export function awayWindow(_c: Character): { full: number; cap: number } {
  const full = AWAY_FULL_HOURS * 3600;
  return { full, cap: Math.max(full, AWAY_CAP_HOURS * 3600) };
}

/** The share of its earnings a climber keeps after `away` seconds alone: 1 up to the window's full, falling evenly to 0 at its cap. */
export function rateAfter(c: Character, away: number): number {
  const { full, cap } = awayWindow(c);
  if (away <= full) return 1;
  if (away >= cap) return 0;
  return 1 - (away - full) / (cap - full);
}

/** The share of its earnings the climber keeps now. 1 while the player is there (`g.away` unset), as in forecasts and the bot. */
export function earnRate(g: Game): number {
  return g.away ? rateAfter(hero(g), g.away) : 1;
}

/** Experience or gold earned, at the rate. */
export function earn(g: Game, amount: number): number {
  const rate = earnRate(g);
  return rate === 1 ? amount : Math.round(amount * rate);
}

/** How many of `n` dropped pieces are kept: each with the rate's chance. Luck is drawn only when the rate is under 1. */
export function keep(g: Game, n: number): number {
  const rate = earnRate(g);
  if (rate === 1) return n;
  if (rate === 0) return 0;
  let kept = 0;
  for (let i = 0; i < n; i++) if (rand(g) < rate) kept++;
  return kept;
}
