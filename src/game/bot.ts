import { allocate, beginClimb, buyItem, buyPrice, canUse, enterTower, equipBest, hero, itemPower, itemSlot, sellWeaker, step, unspentPoints, upgradeCost, upgradeItem } from './sim';
import type { Game, Item, StatId } from './types';
import { SLOTS } from './types';

const ORDER: Record<string, StatId[]> = {
  knight: ['power', 'health', 'armor', 'power', 'health', 'speed'],
  spellwright: ['power', 'health', 'power', 'health', 'armor', 'speed'],
};

/** What a sensible player does at the gate: spend points, shop, wear the best gear, sell the rest, upgrade. */
export function manage(g: Game) {
  const c = hero(g);
  let n = c.points.health + c.points.armor + c.points.power + c.points.speed;
  while (unspentPoints(c) > 0) {
    const order = ORDER[c.classId];
    allocate(g, order[n % order.length], 1);
    n++;
  }
  equipBest(g);
  // Buy shop offers that clearly beat what is worn, best improvement first.
  const offers = g.save.shop
    .filter((item) => canUse(item, c.classId))
    .map((item) => ({ item, gain: itemPower(item) - (c.equipment[itemSlot(item)] ? itemPower(c.equipment[itemSlot(item)]!) : 0) }))
    .filter((o) => o.gain > 0)
    .sort((a, b) => b.gain / buyPrice(b.item) - a.gain / buyPrice(a.item));
  for (const offer of offers) {
    const worn = c.equipment[itemSlot(offer.item)];
    if (worn && itemPower(offer.item) <= itemPower(worn)) continue;
    if (buyItem(g, offer.item.id)) equipBest(g);
  }
  sellWeaker(g);
  for (let guard = 0; guard < 50; guard++) {
    const worn = SLOTS.map((s) => c.equipment[s]).filter((i): i is Item => !!i);
    worn.sort((a, b) => upgradeCost(a) - upgradeCost(b));
    if (!worn.length || !upgradeItem(g, worn[0].id)) break;
  }
}

export interface BotResult {
  cleared: boolean;
  /** Seconds spent climbing (time waiting at the gate is not counted). */
  seconds: number;
  runs: number;
  level: number;
  best: number;
  /** Run number and minutes played when each floor was first reached. */
  reached: Record<number, { run: number; minutes: number }>;
}

/** Play one tower until it is cleared or the time budget runs out. */
export function autoplay(g: Game, maxSeconds: number, towerId = g.save.towerId): BotResult {
  const dt = 0.05;
  let t = 0;
  const startRuns = g.save.runCount;
  if (!g.run || g.run.towerId !== towerId) enterTower(g, towerId);
  const progress = g.save.towers[towerId];
  const reached: BotResult['reached'] = {};
  while (t < maxSeconds && !progress.cleared) {
    if (g.run!.phase === 'gate') {
      manage(g);
      beginClimb(g);
    }
    step(g, dt);
    t += dt;
    if (reached[progress.best] === undefined) reached[progress.best] = { run: g.save.runCount - startRuns, minutes: t / 60 };
  }
  return { cleared: progress.cleared, seconds: t, runs: g.save.runCount - startRuns, level: hero(g).level, best: progress.best, reached };
}
