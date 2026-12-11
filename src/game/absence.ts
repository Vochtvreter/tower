/**
 * Time the game did not play through (docs/specs/idle.md): the page was
 * closed, or the browser had frozen it. The climber is paid for it as time
 * away, by the same rule as a tab left open (`earningSeconds`), from what a
 * few climbs played now bring. No floor is reached that way: floors are for
 * a game that is running.
 */

import { TOWERS } from './data';
import type { Game } from './types';
import { simulate } from './forecast';
import { earningSeconds, giveItem, hero, rand, restRift, tickBuffs, towerOpen } from './sim';

/** Climbs played to see what the climber earns in a second. */
const SAMPLE_CLIMBS = 4;

/** What a stretch the game did not play through brought the climber. */
export interface AbsencePay {
  /** Seconds of full earnings the stretch was worth. */
  earning: number;
  xp: number;
  gold: number;
  mats: Record<string, number>;
  /** Items found, by key (docs/specs/items.md). */
  items: Record<string, number>;
  /** Climbs the climber would have made in the whole stretch. */
  climbs: number;
}

/**
 * Pay the climber for the stretch from `from` to `to` seconds away that the
 * game did not play: experience, gold and drops at the rate its climbs earn
 * them here (a few played on a copy of the save, as a forecast does), for as
 * many seconds as the away rule counts. The rift's places rest through all
 * of it. Items come at the odds the sample's kills had. Null when no climber
 * was climbing (none chosen, one that never set out, or auto-climb off).
 */
export function payAbsence(g: Game, from: number, to: number): AbsencePay | null {
  // A climber who has never set out, or who waits at the gate for the player (auto-climb off), does not climb alone.
  if (!g.save.classId || !(to > from) || !g.save.autoClimb || g.save.runCount === 0) return null;
  const c = hero(g);
  const towerId = g.run?.towerId ?? hero(g).towerId;
  if (!TOWERS[towerId] || !towerOpen(g, towerId)) return null;
  restRift(c, to - from);
  const earning = earningSeconds(g.save, from, to);
  const sample = simulate(g.save, { towerId, climbs: SAMPLE_CLIMBS, from: g.save.runCount });
  const pay: AbsencePay = { earning, xp: 0, gold: 0, mats: {}, items: {}, climbs: Math.round(((to - from) * sample.climbs) / sample.elapsed) };
  // The buffs ran while the climber climbed alone (the sample above played with them as they stood).
  tickBuffs(c, to - from);
  if (earning <= 0) return pay;
  const share = earning / sample.elapsed;
  pay.xp = Math.round(sample.xp[0] * share);
  pay.gold = Math.round(sample.gold[0] * share);
  for (const [m, n] of Object.entries(sample.mats)) {
    // A part of a piece is a chance of one.
    const exact = n * share;
    const whole = Math.floor(exact) + (rand(g) < exact - Math.floor(exact) ? 1 : 0);
    if (whole > 0) pay.mats[m] = whole;
  }
  // Items by the chances every kill had, not by the few the sample found, so one lucky climb is not paid many times over.
  for (const [key, p] of Object.entries(sample.items ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const exact = p * share;
    if (exact <= 0) continue;
    const whole = Math.floor(exact) + (rand(g) < exact - Math.floor(exact) ? 1 : 0);
    if (whole > 0) pay.items[key] = whole;
  }
  c.xp += pay.xp;
  for (const [key, n] of Object.entries(pay.items)) giveItem(c, key, n);
  hero(g).gold += pay.gold;
  for (const [m, n] of Object.entries(pay.mats)) c.mats[m] = (c.mats[m] ?? 0) + n;
  return pay;
}
