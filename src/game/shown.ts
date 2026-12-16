/**
 * How the parts of a climber's numbers are shown. Health, damage and armor are small in the fights themselves (the
 * fights' scales, `REAL_FIGHTS`, `REAL_DAMAGE` and `REAL_ARMOR` in data/classes.ts), so what a fight counts is shown as
 * it is. Only a part of a climber's plain total (a level's growth, a gear line's size) still needs a factor to stand
 * beside the total: the climber's own, which its stats carry. Nothing in a fight reads this.
 */

import type { HeroStats } from './types';

/** What a part of each plain total is times to be shown beside the climber's total of it. */
export interface Shown {
  /** For a part of the climber's plain health or regen (`hpScale`). */
  part: number;
  /** For the climber's plain power, or a part of it: the scale its hits are on (`dmgScale`). */
  power: number;
  /** For a part of the climber's plain armor: the armor it has over what that armor weighs. */
  armor: number;
}

export function shownOf(stats: Pick<HeroStats, 'armor' | 'armorWeight' | 'hpScale' | 'dmgScale'>): Shown {
  const weight = stats.armorWeight ?? stats.armor;
  return { part: stats.hpScale ?? 1, power: stats.dmgScale ?? 1, armor: weight > 0 ? stats.armor / weight : 1 };
}

/** An amount as shown: whole, and never nothing for something (a hit of 0.3 is a 1). */
export function shownAmount(raw: number, by = 1): number {
  const n = Math.round(raw * by);
  return n === 0 && raw > 0 ? 1 : n;
}

/** A line of text with its first number written as amounts are ("Cleave 13358 crit" as "Cleave 13.4k crit"), as written otherwise. */
export function shownLine(text: string, format: (n: number) => string = String): string {
  return text.replace(/\d+/, (d) => format(shownAmount(+d)));
}

/** A part of a stat (a level's growth, a gear line's size, a line's regen in health a second) as shown beside the climber's total of it. */
export function shownPart(stat: string, raw: number, by: Shown): number {
  if (stat === 'health' || stat === 'regen') return raw * by.part;
  if (stat === 'power') return raw * by.power;
  if (stat === 'armor') return raw * by.armor;
  return raw;
}
