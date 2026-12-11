/**
 * Time the game did not play through (docs/specs/idle.md, A10): the page was
 * closed, or the browser had frozen it. The climber is paid for it as time
 * away, by the same rule as a tab left open (`earningSeconds`), from what a
 * few climbs played now bring, and is credited the floors and the clear the
 * first of those climbs reach, never more than a tab left open would reach.
 */

import { DROPS, TOWERS } from './data';
import type { EnemyType } from './data';
import type { Game } from './types';
import { placeAt, simulate } from './forecast';
import { earningSeconds, hero, matInfo, noteReached, rand, rareDraws, restRift, totalRooms, towerOpen } from './sim';

/** Climbs played to see what the climber earns in a second, and how far its climbs reach. */
const SAMPLE_CLIMBS = 8;

/** What a stretch the game did not play through brought the climber. */
export interface AbsencePay {
  /** Seconds of full earnings the stretch was worth. */
  earning: number;
  xp: number;
  gold: number;
  mats: Record<string, number>;
  /** Trophies of the Hunt, when the climber was hunting: the sample's hunts paid by the same rule as the rest. */
  trophies: Record<string, number>;
  /** Climbs the climber would have made in the whole stretch. */
  climbs: number;
  /** The new best floor its climbs reached, if they beat the old one. */
  reached?: number;
  /** Its climbs cleared the tower for the first time. */
  cleared?: boolean;
  /** The climbs the progress was credited from (the first of the stretch, at most the sample): the history records them. */
  played: { depth: number; xp: number; gold: number; seconds: number }[];
  /** The tower they climbed. */
  towerId: string;
}

/** A whole number from a share of one: the part is a chance of one more. */
function whole(g: Game, exact: number): number {
  return Math.floor(exact) + (rand(g) < exact - Math.floor(exact) ? 1 : 0);
}

/**
 * Pay the climber for the stretch from `from` to `to` seconds away that the
 * game did not play: experience, gold and drops at the rate its climbs earn
 * them here (a few played on a copy of the save, as a forecast does), for as
 * many seconds as the away rule counts. Rares come from the kills the
 * stretch is worth, at each kill's chance and with the pity counter running
 * on, as in a live climb (`rareDraws`), not in lumps of whatever the sample
 * met. Progress counts as with the tab open: the deepest of the first climbs
 * the stretch holds (at most the sample) sets the best floor and may clear
 * the tower (`noteReached`); a tab left open plays all of them and keeps the
 * best, so this is never more. A climber out hunting brings its trophies home
 * at the same rate as the rest. The rift's places rest through all of it.
 * Null when no climber was climbing (none chosen, one that never set out, or
 * auto-climb off).
 */
export function payAbsence(g: Game, from: number, to: number): AbsencePay | null {
  // A climber who has never set out, or who waits at the gate for the player (auto-climb off), does not climb alone.
  if (!g.save.classId || !(to > from) || !g.save.autoClimb || g.save.runCount === 0) return null;
  const c = hero(g);
  const towerId = g.run?.towerId ?? hero(g).towerId;
  if (!TOWERS[towerId] || !towerOpen(g, towerId)) return null;
  restRift(c, to - from);
  // Before any clear is credited: the window grows with the towers cleared, and this stretch began before.
  const earning = earningSeconds(g.save, from, to);
  const sample = simulate(g.save, { towerId, climbs: SAMPLE_CLIMBS, from: g.save.runCount });
  const pay: AbsencePay = { earning, xp: 0, gold: 0, mats: {}, trophies: {}, climbs: Math.round(((to - from) * sample.climbs) / sample.elapsed), played: [], towerId };
  // How far the climbs reach counts past the cap too: the climber keeps climbing (A2).
  const first = (sample.each ?? []).slice(0, Math.min(pay.climbs, SAMPLE_CLIMBS));
  pay.played = first.map(([, depth, xp, gold, seconds]) => ({ depth, xp, gold, seconds }));
  const reach = first.reduce((most, e) => Math.max(most, e[1]), -1);
  if (reach >= 0) {
    const cleared = reach >= totalRooms(towerId);
    const news = noteReached(g, towerId, placeAt(towerId, reach).floor, cleared);
    if (news === 'cleared') {
      pay.cleared = true;
      // The gate shows it until the player has seen it, as after a live first clear.
      hero(g).newClear = towerId;
      // The first clear is claimed here, as a live one claims it, or the next clear seen live is called the first
      // (playtest round 3: "First tower cleared" on the Fangs).
      const c = hero(g);
      if (!(c.firsts ?? []).includes('cleared')) c.firsts = [...(c.firsts ?? []), 'cleared'];
    }
    if (news) pay.reached = hero(g).towers[towerId].best;
  }
  if (earning <= 0) return pay;
  const share = earning / sample.elapsed;
  pay.xp = Math.round(sample.xp[0] * share);
  pay.gold = Math.round(sample.gold[0] * share);
  for (const [m, n] of Object.entries(sample.mats)) {
    // Rares are paid from the kills below.
    if (matInfo(m)?.kind === 'rare') continue;
    const k = whole(g, n * share);
    if (k > 0) pay.mats[m] = k;
  }
  // A hunt's trophies, as a hunt left open would bring them (a live kill keeps its trophy at the away rate, `keep`).
  for (const [type, n] of Object.entries(sample.trophies ?? {})) {
    const k = whole(g, n * share);
    if (k > 0) pay.trophies[type] = k;
  }
  c.xp += pay.xp;
  hero(g).gold += pay.gold;
  for (const [m, n] of Object.entries(pay.mats)) c.mats[m] = (c.mats[m] ?? 0) + n;
  for (const [type, n] of Object.entries(pay.trophies)) c.trophies[type] = (c.trophies[type] ?? 0) + n;
  for (const [type, [kills, chance]] of Object.entries(sample.odds ?? {})) {
    const k = whole(g, kills * share);
    const rare = rareDraws(g, type, k, kills > 0 ? chance / kills : 0);
    const m = DROPS[type as EnemyType]?.[1];
    if (rare > 0 && m) pay.mats[m] = (pay.mats[m] ?? 0) + rare;
  }
  return pay;
}
