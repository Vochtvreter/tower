import { allocate, canUse, equipItem, hero, itemSlot, itemStats, sellItem, step, startRun, unspentPoints, upgradeCost, upgradeItem } from './sim';
import type { Game, Item, StatId } from './types';
import { SLOTS } from './types';

/** Rough single-number worth of an item, used only by the autoplay bot. */
function score(item: Item): number {
  const s = itemStats(item);
  return (s.power ?? 0) * 6 + (s.armor ?? 0) * 3 + (s.health ?? 0) * 0.5 + (s.speed ?? 0) * 300;
}

const ORDER: Record<string, StatId[]> = {
  knight: ['power', 'health', 'armor', 'power', 'health', 'speed'],
  spellwright: ['power', 'health', 'power', 'health', 'armor', 'speed'],
};

/** Spend points, wear the best gear, sell the rest and upgrade with spare gold. */
export function manage(g: Game) {
  const c = hero(g);
  let n = c.points.health + c.points.armor + c.points.power + c.points.speed;
  while (unspentPoints(c) > 0) {
    const order = ORDER[c.classId];
    allocate(g, order[n % order.length], 1);
    n++;
  }
  for (const item of [...g.save.backpack]) {
    if (!canUse(item, c.classId)) {
      sellItem(g, item.id);
      continue;
    }
    const worn = c.equipment[itemSlot(item)];
    if (!worn || score(item) > score(worn)) equipItem(g, item.id);
  }
  for (const item of [...g.save.backpack]) sellItem(g, item.id);
  for (let guard = 0; guard < 50; guard++) {
    const worn = SLOTS.map((s) => c.equipment[s]).filter((i): i is Item => !!i);
    worn.sort((a, b) => upgradeCost(a) - upgradeCost(b));
    if (!worn.length || !upgradeItem(g, worn[0].id)) break;
  }
}

export interface BotResult {
  cleared: boolean;
  seconds: number;
  runs: number;
  level: number;
  best: number;
}

/** Play until the tower is cleared or the time budget runs out. */
export function autoplay(g: Game, maxSeconds: number, manageEvery = 0): BotResult {
  const dt = 0.05;
  let t = 0;
  let sinceManage = 0;
  if (!g.run) startRun(g);
  manage(g);
  while (t < maxSeconds && !g.save.towers.crooked.cleared) {
    const before = g.run!.phase;
    step(g, dt);
    t += dt;
    sinceManage += dt;
    const died = before !== 'dead' && g.run!.phase === 'dead';
    if (died || (manageEvery > 0 && sinceManage >= manageEvery)) {
      manage(g);
      sinceManage = 0;
    }
  }
  return { cleared: g.save.towers.crooked.cleared, seconds: t, runs: g.save.runCount, level: hero(g).level, best: g.save.towers.crooked.best };
}
