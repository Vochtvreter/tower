/**
 * The scale health and damage are shown on (the owner's call, 2026-12-13: the numbers had grown to hundreds of
 * thousands of health and billions on a boss). Nothing in a fight reads it: the climb plays in its own numbers, and
 * only what the screen says goes through here, so pacing cannot move with it.
 */

import { REAL_DAMAGE, REAL_FIGHTS, SHOWN_DIV, SHOWN_POWER } from './data';
import type { HeroStats } from './types';

/**
 * Where each scale meets the plain numbers divided by `SHOWN_DIV`: about a level 1 climber's health, power, speed and
 * armor, so a new climber's numbers are still big enough to tell apart (anchored at the first tower's top, a new
 * climber had 42 health and hit for 5).
 */
const HEALTH_AT = 180;
const POWER_AT = 15;
const SPEED_AT = 1;
const ARMOR_AT = 10;

/** A total as it is shown: the plain total over `SHOWN_DIV` at `at`, and growing from there by the power `SHOWN_POWER`. */
export function squash(x: number, at: number): number {
  if (x <= 0) return 0;
  return (at / SHOWN_DIV) * Math.pow(x / at, SHOWN_POWER);
}

/**
 * What a climber's numbers are multiplied by to be shown. They are the climber's own: everything counted in its
 * health (its health, wards and healing, what a monster's blow takes) by `hp`, everything counted in its damage (its
 * hits, burns, a monster's health) by `dmg`, so a hit takes the same share of a bar that it does in the fight and
 * what is shown adds up. A monster's numbers are therefore shown beside this climber: the same monster shows less
 * health to a stronger one. `power` and `armor` are for those two stats alone.
 *
 * Health is on the fights' own scale now (`REAL_FIGHTS` in data/classes.ts, the retune's first stage of the fights):
 * what a fight counts in health is shown as it is (`hp` is 1), and only a part of the climber's plain health (a
 * level's growth, a gear line's size) is still put on the climber's scale, by `part`. Damage is too (`REAL_DAMAGE`, the
 * second stage): a hit and a monster's health are shown as they are (`dmg` is 1), and the climber's plain power, or a
 * part of it, is put on the scale its hits are on by `power`.
 */
export interface Shown {
  hp: number;
  /** For a part of the climber's plain health or regen: what the whole of it is times to be the health shown. */
  part: number;
  dmg: number;
  power: number;
  armor: number;
}

const factor = (x: number, at: number) => (x > 0 ? squash(x, at) / x : 1);

export function shownOf(stats: Pick<HeroStats, 'maxHp' | 'power' | 'speed' | 'armor' | 'hpScale' | 'dmgScale'>): Shown {
  return {
    hp: REAL_FIGHTS ? 1 : factor(stats.maxHp, HEALTH_AT),
    part: REAL_FIGHTS ? (stats.hpScale ?? 1) : factor(stats.maxHp, HEALTH_AT),
    dmg: REAL_DAMAGE ? 1 : factor(stats.power * stats.speed, POWER_AT * SPEED_AT),
    power: REAL_DAMAGE ? (stats.dmgScale ?? 1) : factor(stats.power, POWER_AT),
    armor: factor(stats.armor, ARMOR_AT),
  };
}

/** An amount as shown: whole, and never nothing for something (a hit of 0.3 is a 1). */
export function shownAmount(raw: number, by: number): number {
  const n = Math.round(raw * by);
  return n === 0 && raw > 0 ? 1 : n;
}

/** A line of text with its first number put on a scale ("Cleave 13358880 crit" as "Cleave 1337 crit"), as written otherwise. */
export function shownLine(text: string, by: number, format: (n: number) => string = String): string {
  return text.replace(/\d+/, (d) => format(shownAmount(+d, by)));
}

/**
 * A stat's total as shown: health, power and armor on their scales, the others as they are. Power is the climber's
 * plain power, so on the fights' damage scale it takes the climber's own factor (`dmgScale` on its stats).
 */
export function shownTotal(stat: string, raw: number, dmgScale = 1): number {
  if (stat === 'health') return REAL_FIGHTS ? raw : squash(raw, HEALTH_AT);
  if (stat === 'power') return REAL_DAMAGE ? raw * dmgScale : squash(raw, POWER_AT);
  if (stat === 'armor') return squash(raw, ARMOR_AT);
  return raw;
}

/** A part of a stat (a level's growth, a gear line's size, a line's regen in health a second) as shown beside the climber's total of it. */
export function shownPart(stat: string, raw: number, by: Shown): number {
  if (stat === 'health' || stat === 'regen') return raw * by.part;
  if (stat === 'power') return raw * by.power;
  if (stat === 'armor') return raw * by.armor;
  return raw;
}
