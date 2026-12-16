/**
 * The scale the screen shows the climber's health and damage on (`src/game/shown.ts`), for the climber as it stands
 * where it is: one answer kept until its stats or the scale's dials change. Everything on screen that is an amount of
 * health or damage goes through `hpText` or `dmgText` (or the plain factors in `lens()`).
 */

import { shownAmount, shownOf } from '../game/sim';
import type { Shown } from '../game/sim';
import { REAL_DAMAGE, REAL_FIGHTS, SHOWN_DIV, SHOWN_POWER } from '../game/data';
import { heroStatsNow } from '../store';
import { compact } from './common';

let kept: { key: string; shown: Shown } | null = null;

/** The factors for the climber now, under its tower's rule (the room's health bar is drawn against those stats). */
export function lens(): Shown {
  const s = heroStatsNow();
  const key = `${s.maxHp}|${s.power}|${s.speed}|${s.armor}|${s.hpScale}|${s.dmgScale}|${SHOWN_POWER}|${SHOWN_DIV}|${REAL_FIGHTS}|${REAL_DAMAGE}`;
  if (kept?.key !== key) kept = { key, shown: shownOf(s) };
  return kept.shown;
}

/** An amount of the climber's health (its health, a ward, a heal, a monster's blow) as shown. */
export const hpShown = (raw: number) => shownAmount(raw, lens().hp);
/** An amount of the climber's damage (a hit, a burn, a monster's health) as shown. */
export const dmgShown = (raw: number) => shownAmount(raw, lens().dmg);
export const hpText = (raw: number) => compact(hpShown(raw));
export const dmgText = (raw: number) => compact(dmgShown(raw));
