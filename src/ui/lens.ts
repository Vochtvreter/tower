/**
 * The factors that put a part of the climber's plain numbers beside its totals (`src/game/shown.ts`), for the climber
 * as it stands where it is: one answer kept until its stats change. Amounts of health and damage are shown as the
 * fights count them; `hpText` and `dmgText` write them whole and compact.
 */

import { shownAmount, shownOf } from '../game/sim';
import type { Shown } from '../game/sim';
import { heroStatsNow } from '../store';
import { compact } from './common';

let kept: { key: string; shown: Shown } | null = null;

/** The factors for the climber now, under its tower's rule. */
export function lens(): Shown {
  const s = heroStatsNow();
  const key = `${s.armor}|${s.armorWeight}|${s.hpScale}|${s.dmgScale}|${s.speed}|${s.crit}|${s.critOver}`;
  if (kept?.key !== key) kept = { key, shown: shownOf(s) };
  return kept.shown;
}

/** An amount of the climber's health (its health, a ward, a heal, a monster's blow) as shown. */
export const hpShown = (raw: number) => shownAmount(raw);
/** An amount of the climber's damage (a hit, a burn, a monster's health) as shown. */
export const dmgShown = (raw: number) => shownAmount(raw);
export const hpText = (raw: number) => compact(hpShown(raw));
export const dmgText = (raw: number) => compact(dmgShown(raw));
