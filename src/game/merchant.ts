/**
 * The merchant (docs/specs/merchant.md; the owner's design, 2026-12-19): the one owner of his rules. He deals in the
 * materials of every tower the climber has set foot in, at prices that move with supply and demand, and the gap
 * between what he pays and asks takes gold and spare materials out of the game. A visit brings a stall of offers;
 * "New offers" sends him away a while. He keeps his own luck, so no climb's dice move with him, and his time runs only
 * in the game itself (`tickMerchant`), never in a forecast or for the bot.
 */

import {
  BUY_STEP,
  GEAR_LINES,
  LOT_CHEST,
  LOT_COMMON,
  MARKET_MEMORY_HOURS,
  MERCHANT_ASKS,
  MERCHANT_AWAY_MINUTES,
  MERCHANT_CLEAR,
  MERCHANT_OFFERS,
  MERCHANT_PAYS,
  MERCHANT_SWAP,
  MOOD_HIGH,
  MOOD_LOW,
  SELL_STEP,
  TOWER_MATS,
  TOWER_ORDER,
  WORTH_BEHIND,
  WORTH_BOSS,
  WORTH_CHEST,
  WORTH_RARE,
} from './data';
import type { MatKind } from './data';
import { randOf } from './random';
import { alchemyOpen } from './alchemy';
import { bandStart, bandTop, matInfo, nextRank, rankCost, tierChest, tierCost, tierOf } from './gear';
import type { Character, Merchant, MerchantOffer, OfferKind, TradeSide } from './types';
import { PIECES } from './types';

/** The merchant comes with the first clear, as the alchemist does, so his page is never empty. */
export function merchantOpen(c: Pick<Character, 'towers'>): boolean {
  return alchemyOpen(c);
}

/** The towers he deals in: every one the climber has set foot in, in order. Never one ahead, so he cannot hand over the next band. */
export function dealtTowers(c: Pick<Character, 'towers'>): string[] {
  return TOWER_ORDER.filter((t) => (c.towers[t]?.best ?? 0) > 0);
}

/** Every material of a tower he deals in, commons first, then its chest find, rare and boss drop. */
function towerGoods(t: string): string[] {
  const kinds: MatKind[] = ['offense', 'defense', 'swift', 'arcane', 'chest', 'rare', 'boss'];
  return [...new Set(kinds.map((k) => TOWER_MATS[t][k]))];
}

/**
 * What one of a material is usually worth in gold to this climber: the gold its own band's middle rank asks for each
 * of it, for the lines that take it (a common); a tower's rare, boss drop and chest find are worth `WORTH_*` of its
 * commons. A tower behind the newest the climber has set foot in is worth `WORTH_BEHIND` of it for each tower back
 * (under the Blood Moon the first set's too), so old stock sells cheap.
 */
export function usualPrice(c: Pick<Character, 'classId' | 'towers'>, mat: string): number {
  const info = matInfo(mat);
  if (!info) return 0;
  const k = TOWER_ORDER.indexOf(info.towerId) + 1;
  const lines = GEAR_LINES[c.classId];
  // A rare, a boss drop and a chest find are priced from every line, a common from the lines that take it.
  const special = info.kind === 'rare' || info.kind === 'boss' || info.kind === 'chest';
  const takes = special ? lines : lines.filter((l) => TOWER_MATS[info.towerId][l.role] === mat);
  const mid = Math.max(1, Math.round((bandStart(k) + bandTop(k)) / 2));
  let per = 0;
  for (const l of takes.length ? takes : lines) {
    const r = rankCost(c.classId, l, mid);
    per += r.gold / Math.max(1, r.n);
  }
  per /= Math.max(1, (takes.length ? takes : lines).length);
  const mult = info.kind === 'rare' ? WORTH_RARE : info.kind === 'boss' ? WORTH_BOSS : info.kind === 'chest' ? WORTH_CHEST : 1;
  const newest = dealtTowers(c).map((t) => TOWER_ORDER.indexOf(t) + 1);
  const behind = Math.max(0, (newest.length ? Math.max(...newest) : k) - k);
  return Math.max(1, per * mult * Math.pow(WORTH_BEHIND, behind));
}

/** A lot of a material: how many one trade moves. */
export function lotOf(mat: string): number {
  const kind = matInfo(mat)?.kind;
  return kind === 'rare' || kind === 'boss' ? 1 : kind === 'chest' ? Math.max(1, Math.round(LOT_CHEST)) : Math.max(1, Math.round(LOT_COMMON));
}

/** A gold figure as he says it: two figures that count, so prices read like a stall's. */
export function niceGold(x: number): number {
  if (x < 20) return Math.max(1, Math.round(x));
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}

/** How the climber's trades have moved a material's price (1: not at all). */
export function glutOf(m: Pick<Merchant, 'glut'> | undefined, mat: string): number {
  return m?.glut[mat] ?? 1;
}

/** An offer's price against the material's usual price as it stands now: the visit's mood times what trading moved. */
export function vsUsual(m: Merchant, o: MerchantOffer): number {
  return o.mood * glutOf(m, o.mat);
}

/** What one lot of an offer takes and gives now: he buys and sells at a price that moves as you trade (`glut`). */
export function offerSides(c: Character, o: MerchantOffer): { give: TradeSide[]; get: TradeSide[] } {
  const m = c.merchant;
  // Sold out: what it was traded at, not what the trade made of the price since.
  if (o.left <= 0 && o.give.length && o.get.length) return { give: o.give, get: o.get };
  if (o.kind === 'buys') {
    const n = o.give[0].n;
    return { give: o.give, get: [{ mat: 'gold', n: niceGold(n * usualPrice(c, o.mat) * vsUsual(m!, o) * MERCHANT_PAYS) }] };
  }
  if (o.kind === 'sells') {
    const n = o.get[0].n;
    return { give: [{ mat: 'gold', n: niceGold(n * usualPrice(c, o.mat) * vsUsual(m!, o) * MERCHANT_ASKS) }], get: o.get };
  }
  return { give: o.give, get: o.get };
}

const held = (c: Character, s: TradeSide) => (s.mat === 'gold' ? c.gold : (c.mats[s.mat] ?? 0));

/** Why an offer cannot be traded now, in words, or null if it can. */
export function tradeProblem(c: Character, id: number): string | null {
  const m = c.merchant;
  if (!m || m.away > 0) return 'The merchant is away.';
  const o = m.offers.find((x) => x.id === id);
  if (!o) return 'He has no such offer.';
  if (o.left <= 0) return 'Sold out.';
  const short = offerSides(c, o).give.find((s) => held(c, s) < s.n);
  if (short) return short.mat === 'gold' ? 'Not enough gold.' : 'You hold too few.';
  return null;
}

/** Make one lot of an offer: what is given goes, what is got comes, and the prices of both move (supply and demand). */
export function trade(c: Character, id: number): boolean {
  if (tradeProblem(c, id)) return false;
  const m = c.merchant!;
  const o = m.offers.find((x) => x.id === id)!;
  const { give, get } = offerSides(c, o);
  const mood = vsUsual(m, o);
  for (const s of give) {
    if (s.mat === 'gold') c.gold -= s.n;
    else {
      c.mats[s.mat] = (c.mats[s.mat] ?? 0) - s.n;
      m.glut[s.mat] = glutOf(m, s.mat) * (1 - SELL_STEP);
    }
  }
  for (const s of get) {
    if (s.mat === 'gold') c.gold += s.n;
    else {
      c.mats[s.mat] = (c.mats[s.mat] ?? 0) + s.n;
      m.glut[s.mat] = glutOf(m, s.mat) * (1 + BUY_STEP);
    }
  }
  o.left--;
  if (o.left <= 0) Object.assign(o, { give, get, mood });
  return true;
}

/** "New offers": he leaves with his stall and comes back after `MERCHANT_AWAY_MINUTES` of game time with a new one. */
export function sendAway(c: Character): boolean {
  const m = c.merchant;
  if (!m || m.away > 0) return false;
  m.away = MERCHANT_AWAY_MINUTES * 60;
  m.offers = [];
  return true;
}

/**
 * The merchant's time, `dt` game seconds on: what trading moved drifts back toward the usual price, and once he is
 * due back he comes with a new stall. He first comes once he is open (`merchantOpen`). Only the game itself calls
 * this (`step` while `g.away` is set, and `payAbsence`), so forecasts and the bot never meet him.
 */
export function tickMerchant(c: Character, dt: number): void {
  if (!merchantOpen(c)) return;
  if (!c.merchant) {
    c.merchant = { seed: ((c.rift?.seed ?? 1) ^ 0x5bd1e995) >>> 0, away: 0, offers: [], glut: {}, visits: 0 };
    newStall(c);
    return;
  }
  const m = c.merchant;
  if (dt > 0) {
    const keep = Math.exp(-dt / (MARKET_MEMORY_HOURS * 3600));
    for (const mat of Object.keys(m.glut)) {
      m.glut[mat] = 1 + (m.glut[mat] - 1) * keep;
      if (Math.abs(m.glut[mat] - 1) < 0.005) delete m.glut[mat];
    }
  }
  if (m.away > 0) {
    m.away -= dt;
    if (m.away <= 0) {
      m.away = 0;
      newStall(c);
    }
  }
}

/** What the climber's next steps in the gear are short of, in the towers he deals in: the lines' next ranks and the pieces' next tiers. */
function wants(c: Character, dealt: Set<string>): string[] {
  const out: string[] = [];
  const add = (mat: string, n: number) => {
    const info = matInfo(mat);
    if (info && dealt.has(info.towerId) && (c.mats[mat] ?? 0) < n && !out.includes(mat)) out.push(mat);
  };
  for (const l of GEAR_LINES[c.classId]) {
    const next = nextRank(c, l.id);
    if (!next) continue;
    add(next.mat, next.n);
    if (next.rares > 0) add(next.rare, next.rares);
  }
  for (const p of PIECES) {
    const tier = tierOf(c, p) + 1;
    if (tier > TOWER_ORDER.length) continue;
    add(tierCost(tier).mat, tierCost(tier).n);
    add(tierChest(tier).mat, tierChest(tier).n);
  }
  return out;
}

/** A visit's stall (the merchant's own luck): what he buys, sells, swaps, a find and a clear-out, as many as `MERCHANT_OFFERS`. */
function newStall(c: Character): void {
  const m = c.merchant!;
  m.visits++;
  m.offers = [];
  const r = () => randOf(m);
  const pick = <T>(xs: T[]): T => xs[Math.floor(r() * xs.length)];
  const dealt = dealtTowers(c);
  if (!dealt.length) return;
  const goods = dealt.flatMap(towerGoods);
  const kindOf = (mat: string) => matInfo(mat)?.kind;
  const plain = goods.filter((mat) => kindOf(mat) !== 'rare' && kindOf(mat) !== 'boss');
  const value = (mat: string) => (c.mats[mat] ?? 0) * usualPrice(c, mat);
  const mood = () => MOOD_LOW + r() * (MOOD_HIGH - MOOD_LOW);
  const used = new Set<string>();
  const offers: MerchantOffer[] = [];
  // Each offer is traded once (the owner's call, 2026-12-21): a stall is a handful of single deals, not a shop.
  const push = (kind: OfferKind, mat: string, give: TradeSide[], get: TradeSide[], moodOf: number) => {
    used.add(`${kind}|${mat}`);
    offers.push({ id: m.visits * 100 + offers.length, kind, mat, give, get, mood: moodOf, left: 1 });
  };
  // Weighted by what is held, so he mostly buys what the climber has plenty of.
  const weighted = (xs: string[]) => {
    const total = xs.reduce((s, x) => s + value(x), 0);
    if (total <= 0) return pick(xs);
    let at = r() * total;
    for (const x of xs) if ((at -= value(x)) <= 0) return x;
    return xs[xs.length - 1];
  };
  const buys = (mat: string) => push('buys', mat, [{ mat, n: lotOf(mat) }], [], mood());
  const sells = (mat: string) => push('sells', mat, [], [{ mat, n: lotOf(mat) }], mood());
  const surplus = plain.filter((mat) => (c.mats[mat] ?? 0) >= lotOf(mat));
  const want = wants(c, new Set(dealt));
  const frontier = dealt[dealt.length - 1];
  // He buys: two of what the climber holds most of.
  for (let i = 0; i < 2; i++) {
    const from = surplus.filter((mat) => !used.has(`buys|${mat}`));
    if (from.length) buys(weighted(from));
  }
  // He sells: two of what the next ranks and tiers are short of, else the newest tower's commons.
  for (let i = 0; i < 2; i++) {
    const from = want.filter((mat) => !used.has(`sells|${mat}`) && kindOf(mat) !== 'boss');
    const fall = towerGoods(frontier).filter((mat) => !used.has(`sells|${mat}`) && kindOf(mat) !== 'boss' && kindOf(mat) !== 'rare');
    if (from.length || fall.length) sells(from.length ? pick(from) : pick(fall));
  }
  // A swap: a material held in plenty for one that is wanted, a little worse than even, no gold.
  const swapGet = pick(want.filter((mat) => kindOf(mat) !== 'boss' && kindOf(mat) !== 'rare').concat(towerGoods(frontier).filter((mat) => kindOf(mat) !== 'boss' && kindOf(mat) !== 'rare')));
  const swapFrom = surplus.filter((mat) => mat !== swapGet);
  if (swapGet && swapFrom.length) {
    const give = weighted(swapFrom);
    const n = lotOf(swapGet);
    const pay = Math.max(1, Math.ceil((n * usualPrice(c, swapGet) * MERCHANT_SWAP) / usualPrice(c, give)));
    push('swap', swapGet, [{ mat: give, n: pay }], [{ mat: swapGet, n }], 1);
  }
  // A find: a tower's rare, one only and dear; sometimes asked partly in a material held.
  // From the newest two towers he deals in: an old tower's rare is worth little by now.
  // Never a boss's drop: that is won from the boss (a bought one skipped the farm for a piece's tier).
  const rareFrom = dealt.slice(-2).map((t) => TOWER_MATS[t].rare);
  const findMat = rareFrom.find((mat) => want.includes(mat)) ?? pick(rareFrom);
  if (findMat) {
    const moodOf = 1.1 + r() * 0.5;
    const gold = usualPrice(c, findMat) * moodOf * MERCHANT_ASKS;
    const part = surplus.length && r() < 0.4 ? weighted(surplus) : null;
    const partN = part ? Math.ceil((gold * 0.4) / (usualPrice(c, part) * MERCHANT_PAYS)) : 0;
    const give: TradeSide[] = part && partN >= 2 ? [{ mat: 'gold', n: niceGold(gold * 0.6) }, { mat: part, n: partN }] : [{ mat: 'gold', n: niceGold(gold) }];
    push('find', findMat, give, [{ mat: findMat, n: 1 }], moodOf);
  }
  // A clear-out: everything held of up to three old towers' commons, at once and cheap.
  const old = plain.filter((mat) => matInfo(mat)?.towerId !== frontier && kindOf(mat) !== 'chest' && (c.mats[mat] ?? 0) > 0).sort((a, b) => value(b) - value(a)).slice(0, 3);
  if (old.length) {
    const gold = old.reduce((s, mat) => s + (c.mats[mat] ?? 0) * usualPrice(c, mat) * glutOf(m, mat) * MERCHANT_PAYS * MERCHANT_CLEAR, 0);
    push('clear', old[0], old.map((mat) => ({ mat, n: c.mats[mat] ?? 0 })), [{ mat: 'gold', n: niceGold(gold) }], MERCHANT_CLEAR);
  }
  // The rest: more variety, anything of the towers he deals in, bought or sold.
  for (let tries = 0; offers.length < MERCHANT_OFFERS && tries < 40; tries++) {
    const mat = pick(goods);
    const sell = kindOf(mat) === 'boss' || r() < 0.5;
    if (sell && kindOf(mat) !== 'boss' && !used.has(`sells|${mat}`)) sells(mat);
    else if (!sell && !used.has(`buys|${mat}`)) buys(mat);
  }
  m.offers = offers.slice(0, Math.max(1, Math.round(MERCHANT_OFFERS)));
}
