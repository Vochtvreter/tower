/**
 * The merchant: other towers' materials buy a gear rank only through his trade, which the player agrees to each time.
 * His visits and time away, what he offers for a line's next rank, what he asks in gold, and the trade itself.
 */

import { TRADE_AWAY_MINUTES, TRADE_FEE, TRADE_PURSE, TRADE_VISIT } from './data';
import type { MatKind } from './data';
import type { Character, Game } from './types';
import { hero } from './character';
import { bandsOpen, canPay, lineOf, nextRank, payMats, payPlan, pieceCap } from './gear';
import { GOLD, spareOf } from './rift';

/**
 * The merchant (the owner's design, 2026-12-17). A rank takes its own tower's material and nothing else; what other
 * towers' materials stand in for is a trade with him, which the player agrees to each time (`tradeRank`; the Gear
 * page asks first, and nothing else in the game ever trades). He makes `TRADE_VISIT` trades a visit and then is away
 * `TRADE_AWAY_MINUTES` of game time, as he is when turned away (`sendAway`), so old towers' materials buy a new
 * band only at the pace of his visits. His time runs with the game's, at the gate and away too (`tickTrader`), and
 * does not pile up: back after any absence, he has one visit's trades.
 */
export interface Offer {
  line: string;
  rank: number;
  /** What the merchant takes: other towers' materials, each with how many. */
  gives: [mat: string, n: number][];
  /** What they stand in for: the rank's own material (and its rare), each with how many are short. */
  gets: [mat: string, n: number][];
  /** His fee in gold, and the rank's own gold price, which is paid with it. */
  fee: number;
  gold: number;
}

/** Where the climber's merchant stands: the trades left this visit, and the seconds until he is back (0: he is here). */
export function traderOf(c: Pick<Character, 'trader'>): { left: number; away: number } {
  return c.trader ?? { left: Math.max(1, Math.round(TRADE_VISIT)), away: 0 };
}

/** Whether the merchant is here to trade. */
export function traderHere(c: Pick<Character, 'trader'>): boolean {
  return traderOf(c).away <= 0;
}

/** The merchant's time: `dt` game seconds on, he comes back with a visit's trades. */
export function tickTrader(c: Character, dt: number): void {
  const t = c.trader;
  if (!t || t.away <= 0) return;
  t.away -= dt;
  if (t.away <= 0) c.trader = { left: Math.max(1, Math.round(TRADE_VISIT)), away: 0 };
}

/** The merchant leaves for `TRADE_AWAY_MINUTES`: his trades are made, or the player turned him away. */
export function sendAway(g: Game): void {
  hero(g).trader = { left: 0, away: TRADE_AWAY_MINUTES * 60 };
}

/**
 * The trade that would buy a line's next rank: what other towers' materials go for the material the climber is
 * short of, and the fee. Null when the rank needs no trade (its own material pays, or something else holds it back:
 * its band, its tier) or when even every other tower's material cannot pay it. Whether he is here and the gold is
 * there is `tradeProblem`'s to say.
 */
export function offerFor(c: Character, lineId: string): Offer | null {
  const line = lineOf(c.classId, lineId);
  const next = line && nextRank(c, lineId);
  if (!line || !next || next.band > bandsOpen(c) || next.rank > pieceCap(c, line.piece)) return null;
  const parts: [MatKind, string, number][] = [[line.role, next.mat, next.n]];
  if (next.rares > 0) parts.push(['rare', next.rare, next.rares]);
  if (parts.every(([kind, , n]) => canPay(c, next.band, kind) >= n)) return null;
  if (parts.some(([kind, , n]) => canPay(c, next.band, kind, 'all') < n)) return null;
  const gives: [string, number][] = [];
  const gets: [string, number][] = [];
  for (const [kind, mat, n] of parts) {
    const plan = payPlan(c, next.band, kind, n, 'all');
    const own = plan.find(([m]) => m === mat)?.[1] ?? 0;
    if (own < n) gets.push([mat, n - own]);
    for (const [m, taken] of plan) if (m !== mat) gives.push([m, taken]);
  }
  return { line: lineId, rank: next.rank, gives, gets, fee: tradeFee(c, next.gold), gold: next.gold };
}

/**
 * The merchant's gold for a trade, on top of the rank's own: `TRADE_PURSE` of the gold the climber can spare (the
 * rift's measure, `spareOf`: held beyond what the gear, the next training and the Hunt's perks still take), and never
 * less than `TRADE_FEE` of the rank's gold. The one rule for his price. Spare gold, not all of it: a share of the
 * whole purse took from what a climber was saving for its next rank, and six of set one's pins broke.
 */
export function tradeFee(c: Character, rankGold: number): number {
  return Math.max(Math.ceil(rankGold * TRADE_FEE), Math.ceil(spareOf(c, GOLD) * TRADE_PURSE));
}

/** Why the merchant's trade for a line's next rank cannot be made now, or null if it can. */
export function tradeProblem(g: Game, lineId: string): string | null {
  const c = hero(g);
  const offer = offerFor(c, lineId);
  if (!offer) return 'The merchant has no trade for this.';
  const t = traderOf(c);
  if (t.away > 0) return `The merchant is away: back in ${Math.max(1, Math.ceil(t.away / 60))} min.`;
  if (c.gold < offer.gold + offer.fee) return `Needs ${(offer.gold + offer.fee).toLocaleString('en-US')} gold: ${offer.gold.toLocaleString('en-US')} for the rank and the merchant's ${offer.fee.toLocaleString('en-US')}.`;
  return null;
}

/** Make the merchant's trade for a line's next rank and buy the rank with it. His last trade of a visit sends him away. */
export function tradeRank(g: Game, lineId: string): boolean {
  if (tradeProblem(g, lineId)) return false;
  const c = hero(g);
  const line = lineOf(c.classId, lineId)!;
  const next = nextRank(c, lineId)!;
  const offer = offerFor(c, lineId)!;
  if (next.rares > 0) payMats(c, next.band, 'rare', next.rares, 'all');
  payMats(c, next.band, line.role, next.n, 'all');
  c.gold -= offer.gold + offer.fee;
  c.ranks[lineId] = next.rank;
  const left = traderOf(c).left - 1;
  if (left <= 0) sendAway(g);
  else c.trader = { left, away: 0 };
  return true;
}
