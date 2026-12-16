/**
 * Time away (docs/specs/idle.md): how long a climber left alone keeps
 * earning in full, when its earnings reach nothing, and how short an
 * absence does not count. The rule that uses them is `away.ts` one level up.
 */

import type { ScalarDial } from './dials';

/** Hours away with full earnings; from here they fall evenly to nothing at `AWAY_CAP_HOURS`. */
export let AWAY_FULL_HOURS = 2;
export let AWAY_CAP_HOURS = 4;
/** Hours the window grows, full and cap alike, for each tower cleared: the towers get longer, and so does the absence worth coming back from. */
export let AWAY_TOWER_HOURS = 1;
/** Minutes away that are not idle yet: shorter absences bring no notice on return, and earn as play does. */
export let AWAY_GRACE_MINUTES = 10;
/**
 * The share of live play a climber left alone earns once the grace is over (the owner's call, 2026-12-16: a night
 * away brought seven levels at once, which "defeats the purpose of earning your climb" and made sleeping a better
 * way to power than a warp). The window still fades it to nothing. Sized with `scripts/calendar.cjs` so the most
 * one absence and the session after it move a climber is about a third of a tower.
 */
export let AWAY_SHARE = 0.5;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const AWAY_DIALS: Record<string, ScalarDial> = {
  AWAY_FULL_HOURS: { family: 'away', get: () => AWAY_FULL_HOURS, set: (v) => (AWAY_FULL_HOURS = v) },
  AWAY_CAP_HOURS: { family: 'away', get: () => AWAY_CAP_HOURS, set: (v) => (AWAY_CAP_HOURS = v) },
  AWAY_TOWER_HOURS: { family: 'away', get: () => AWAY_TOWER_HOURS, set: (v) => (AWAY_TOWER_HOURS = v) },
  AWAY_GRACE_MINUTES: { family: 'away', get: () => AWAY_GRACE_MINUTES, set: (v) => (AWAY_GRACE_MINUTES = v) },
  AWAY_SHARE: { family: 'away', get: () => AWAY_SHARE, set: (v) => (AWAY_SHARE = v) },
};
