/**
 * Time away (docs/specs/idle.md): a climber left alone earns in full for a
 * while, then less, then nothing, and keeps climbing. `earnRate` is the one
 * rule, and every earning (experience, gold, drops) goes through it.
 */

import { AWAY_CAP_HOURS, AWAY_FULL_HOURS, AWAY_TOWER_HOURS, TOWER_ORDER } from './data';
import type { Game, Save } from './types';
import { rand } from './random';
import { charOf } from './character';

/**
 * Seconds away with full earnings, and seconds away when they reach nothing.
 * Both grow by `AWAY_TOWER_HOURS` for each tower the save's climber has cleared.
 */
export function awayWindow(save: Save): { full: number; cap: number } {
  const more = AWAY_TOWER_HOURS * TOWER_ORDER.filter((t) => charOf(save).towers[t]?.cleared).length;
  const full = (AWAY_FULL_HOURS + more) * 3600;
  return { full, cap: Math.max(full, (AWAY_CAP_HOURS + more) * 3600) };
}

/** The share of its earnings a climber keeps after `away` seconds alone: 1 up to the window's full, falling evenly to 0 at its cap. */
export function rateAfter(save: Save, away: number): number {
  const { full, cap } = awayWindow(save);
  if (away <= full) return 1;
  if (away >= cap) return 0;
  return 1 - (away - full) / (cap - full);
}

/**
 * How many seconds of full earnings the stretch from `from` to `to` seconds
 * away is worth: the rate summed over it. What an absence the game did not
 * play through is paid by (`payAbsence` in absence.ts).
 */
export function earningSeconds(save: Save, from: number, to: number): number {
  const { full, cap } = awayWindow(save);
  // Seconds of full earnings in everything up to `t` seconds away.
  const upTo = (t: number) => {
    if (t <= full) return Math.max(0, t);
    const into = Math.min(t, cap) - full;
    return cap > full ? full + into - (into * into) / (2 * (cap - full)) : full;
  };
  return Math.max(0, upTo(to) - upTo(from));
}

/** The share of its earnings the climber keeps now. 1 while the player is there (`g.away` unset), as in forecasts and the bot. */
export function earnRate(g: Game): number {
  return g.away ? rateAfter(g.save, g.away) : 1;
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
