/**
 * Time away (docs/specs/idle.md): a climber left alone earns in full for a
 * while, then less, then nothing, and keeps climbing. `earnRate` is the one
 * rule, and every earning (experience, gold, drops) goes through it.
 */

import { AWAY_CAP_HOURS, AWAY_FULL_HOURS, AWAY_GRACE_MINUTES, AWAY_SHARE, AWAY_TOWER_HOURS, TOWER_ORDER } from './data';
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

/** Seconds alone that still earn as play does (`AWAY_GRACE_MINUTES`, never past the window's full). */
function graceOf(full: number): number {
  return Math.min(full, AWAY_GRACE_MINUTES * 60);
}

/**
 * The share of its earnings a climber keeps after `away` seconds alone: all of it through the grace, then
 * `AWAY_SHARE` of it up to the window's full, falling evenly from there to 0 at its cap.
 */
export function rateAfter(save: Save, away: number): number {
  const { full, cap } = awayWindow(save);
  if (away <= graceOf(full)) return 1;
  if (away <= full) return AWAY_SHARE;
  if (away >= cap) return 0;
  return AWAY_SHARE * (1 - (away - full) / (cap - full));
}

/**
 * How many seconds of full earnings the stretch from `from` to `to` seconds
 * away is worth: the rate summed over it. What an absence the game did not
 * play through is paid by (`payAbsence` in absence.ts).
 */
export function earningSeconds(save: Save, from: number, to: number): number {
  const { full, cap } = awayWindow(save);
  const grace = graceOf(full);
  // Seconds of full earnings in everything up to `t` seconds away: the grace in full, the rest at the share.
  const upTo = (t: number) => {
    if (t <= grace) return Math.max(0, t);
    if (t <= full) return grace + AWAY_SHARE * (t - grace);
    const into = Math.min(t, cap) - full;
    return grace + AWAY_SHARE * (full - grace + (cap > full ? into - (into * into) / (2 * (cap - full)) : 0));
  };
  return Math.max(0, upTo(to) - upTo(from));
}

/** The share of its earnings the climber keeps now. 1 while the player is there (`g.away` unset), as in forecasts and the bot. */
export function earnRate(g: Game): number {
  // Within the grace of a climber who has cleared nothing, the shortest there is, no clears need counting (asked in every step of the climb).
  if (!g.away || g.away <= graceOf(AWAY_FULL_HOURS * 3600)) return 1;
  return rateAfter(g.save, g.away);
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
