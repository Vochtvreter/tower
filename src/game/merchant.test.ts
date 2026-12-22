/** The merchant (docs/specs/merchant.md): when he comes, what he deals in, how trading moves his prices, and his visits. */

import { describe, expect, it } from 'vitest';
import { BUY_STEP, MARKET_MEMORY_HOURS, MERCHANT_ASKS, MERCHANT_AWAY_MINUTES, MERCHANT_OFFERS, MERCHANT_PAYS, SELL_STEP, TOWER_MATS, TOWER_ORDER } from './data';
import type { Game } from './types';
import { charOf, chooseClass, enterTower, hero, matInfo, merchantOpen, migrateSave, newGame, offerSides, sendAway, step, tickMerchant, trade, tradeProblem, usualPrice, vsUsual } from './sim';

/** A Knight who has cleared the first tower and stands in the second, holding some of both towers' materials. */
function inFangs(): Game {
  const g = newGame(42);
  chooseClass(g, 'knight');
  enterTower(g);
  const c = hero(g);
  c.towers.crooked = { best: 6, cleared: true, lastDeath: null };
  c.towers.fangs = { best: 3, cleared: false, lastDeath: null };
  c.mats = { iron: 120, hide: 80, gel: 40, wick: 30, wax: 12, fang: 30, granite: 25, sinew: 20 };
  c.gold = 1e6;
  return g;
}

describe('the merchant', () => {
  it('comes with the first clear, and only in the game itself: never in a forecast or for the bot', () => {
    const g = newGame(42);
    chooseClass(g, 'knight');
    enterTower(g);
    const c = hero(g);
    expect(merchantOpen(c)).toBe(false);
    tickMerchant(c, 1);
    expect(c.merchant).toBeUndefined();
    c.towers.crooked = { best: 6, cleared: true, lastDeath: null };
    // A step without `g.away` (a forecast, the bot) does not bring him.
    step(g, 0.05);
    expect(c.merchant).toBeUndefined();
    g.away = 0;
    step(g, 0.05);
    expect(c.merchant?.offers.length).toBeGreaterThan(0);
  });

  it('deals only in the towers the climber has set foot in, never one ahead', () => {
    const g = inFangs();
    const c = hero(g);
    tickMerchant(c, 1);
    const m = c.merchant!;
    expect(m.offers.length).toBeLessThanOrEqual(MERCHANT_OFFERS);
    expect(new Set(m.offers.map((o) => o.kind)).size).toBeGreaterThanOrEqual(4);
    const towers = new Set<string>();
    for (const o of m.offers) for (const s of [...o.give, ...o.get]) if (s.mat !== 'gold') towers.add(matInfo(s.mat)!.towerId);
    expect([...towers].every((t) => t === 'crooked' || t === 'fangs')).toBe(true);
  });

  it('pays less than he asks, and an old tower\'s goods are worth less than the newest\'s', () => {
    const c = hero(inFangs());
    // The Spire's iron is a tower behind the Fangs': worth a share of a fang.
    expect(usualPrice(c, 'iron')).toBeLessThan(usualPrice(c, 'fang'));
    expect(usualPrice(c, TOWER_MATS.fangs.rare)).toBeGreaterThan(usualPrice(c, 'fang'));
    expect(MERCHANT_PAYS).toBeLessThan(MERCHANT_ASKS);
  });

  it('trades a lot: what goes goes, what comes comes, and the price moves with supply and demand', () => {
    const g = inFangs();
    const c = hero(g);
    tickMerchant(c, 1);
    const m = c.merchant!;
    const buys = m.offers.find((o) => o.kind === 'buys')!;
    expect(buys).toBeTruthy();
    const first = offerSides(c, buys);
    const before = { mat: c.mats[buys.mat], gold: c.gold, vs: vsUsual(m, buys), left: buys.left };
    expect(tradeProblem(c, buys.id)).toBeNull();
    expect(trade(c, buys.id)).toBe(true);
    expect(c.mats[buys.mat]).toBe(before.mat - first.give[0].n);
    expect(c.gold).toBe(before.gold + first.get[0].n);
    expect(buys.left).toBe(before.left - 1);
    // He has more of it now: he pays less for it at his next offers.
    expect(vsUsual(m, buys)).toBeCloseTo(before.vs * (1 - SELL_STEP));
    const sells = m.offers.find((o) => o.kind === 'sells')!;
    const was = vsUsual(m, sells);
    expect(trade(c, sells.id)).toBe(true);
    expect(vsUsual(m, sells)).toBeCloseTo(was * (1 + BUY_STEP));
  });

  it('refuses what cannot be paid, and a lot sold out', () => {
    const g = inFangs();
    const c = hero(g);
    tickMerchant(c, 1);
    const sells = c.merchant!.offers.find((o) => o.kind === 'sells')!;
    c.gold = 0;
    expect(tradeProblem(c, sells.id)).toMatch(/gold/);
    expect(trade(c, sells.id)).toBe(false);
    c.gold = 1e9;
    // Each offer is traded once (the owner's call, 2026-12-21).
    expect(c.merchant!.offers.every((o) => o.left === 1)).toBe(true);
    expect(trade(c, sells.id)).toBe(true);
    expect(tradeProblem(c, sells.id)).toMatch(/Sold out/);
    expect(trade(c, sells.id)).toBe(false);
  });

  it('keeps on a sold-out offer what it was traded at, though the trade moved the price', () => {
    const g = inFangs();
    const c = hero(g);
    tickMerchant(c, 1);
    const m = c.merchant!;
    for (const kind of ['buys', 'sells'] as const) {
      const o = m.offers.find((x) => x.kind === kind)!;
      const said = structuredClone(offerSides(c, o));
      const vs = vsUsual(m, o);
      expect(trade(c, o.id)).toBe(true);
      expect(offerSides(c, o)).toEqual(said);
      expect(o.mood).toBeCloseTo(vs);
      // And it stays so in the save.
      const back = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
      expect(charOf(back).merchant!.offers.find((x) => x.id === o.id)).toEqual(o);
    }
  });

  it('goes away for new offers and comes back with a new stall; what trading moved drifts back', () => {
    const g = inFangs();
    const c = hero(g);
    tickMerchant(c, 1);
    const m = c.merchant!;
    const buys = m.offers.find((o) => o.kind === 'buys')!;
    trade(c, buys.id);
    const moved = m.glut[buys.mat];
    expect(moved).toBeLessThan(1);
    const old = m.offers.map((o) => o.id);
    expect(sendAway(c)).toBe(true);
    expect(m.offers).toEqual([]);
    expect(tradeProblem(c, old[0])).toMatch(/away/);
    tickMerchant(c, MERCHANT_AWAY_MINUTES * 60 - 10);
    expect(m.away).toBeGreaterThan(0);
    tickMerchant(c, 20);
    expect(m.away).toBe(0);
    expect(m.offers.length).toBeGreaterThan(0);
    expect(m.offers.some((o) => old.includes(o.id))).toBe(false);
    // Thirty minutes in, the price has drifted a little way back; a day on, nearly all the way.
    expect(m.glut[buys.mat]).toBeGreaterThan(moved);
    tickMerchant(c, MARKET_MEMORY_HOURS * 3600 * 4);
    expect(m.glut[buys.mat] ?? 1).toBeCloseTo(1, 1);
  });

  it('brings the same stall on the same luck, so a reload changes nothing', () => {
    const a = hero(inFangs());
    const b = hero(inFangs());
    tickMerchant(a, 1);
    tickMerchant(b, 1);
    expect(JSON.stringify(a.merchant)).toBe(JSON.stringify(b.merchant));
    expect(TOWER_ORDER.length).toBeGreaterThan(2);
  });
});
