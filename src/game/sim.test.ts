import { describe, expect, it } from 'vitest';
import { BACKPACK_SIZE, CROOKED_SPIRE, DEPTH_KNEE, ENEMIES, ENEMY_HP_SPREAD, ENEMY_POWER_SPREAD, FLOOR_HP_BASE, FLOOR_POWER_BASE, RARITY_AFFIXES, SHOP_SIZE, TWIN_FANGS, T_GATE, VENOM_TIME, blockShare, climbReward, depthSteps, floorDepth, skillSlots } from './data';
import {
  allocate,
  applyBuild,
  beginClimb,
  buildCost,
  buildProblem,
  buyItem,
  buyPrice,
  cancelOrder,
  chooseClass,
  currentRoom,
  enterTower,
  equipBest,
  equipItem,
  floorsBeaten,
  hero,
  heroStats,
  itemPower,
  itemStats,
  migrateSave,
  newGame,
  orderFor,
  orderItem,
  orderedBuild,
  ordersCost,
  rerollCost,
  rerollShop,
  retreat,
  sellItem,
  sellValue,
  sellWeaker,
  step,
  toggleSkill,
  towerOpen,
  unequipSlot,
  unspentPoints,
  upgradeCost,
  upgradeItem,
  weakerItems,
} from './sim';
import type { Build, Game, Item } from './types';

/** A game standing at the gate, ready to climb. */
function atGate(classId: 'knight' | 'spellwright' = 'knight', seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

function climbing(classId: 'knight' | 'spellwright' = 'knight', seed = 42): Game {
  const g = atGate(classId, seed);
  beginClimb(g);
  return g;
}

/** Make the climber strong enough to get past the first floors, for tests about what comes after. */
function strengthen(g: Game) {
  const c = hero(g);
  c.level = 12;
  c.points = { health: 13, armor: 5, power: 15, speed: 0 };
  if (g.run) g.run.hp = heroStats(c).maxHp;
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 3600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

const item = (id: number, base: string, rarity: Item['rarity'], level: number, affixes: Item['affixes'] = []): Item => ({ id, base, rarity, level, affixes });

describe('armor', () => {
  it('blocks a growing share of each hit, never all of it', () => {
    expect(blockShare(0)).toBe(0);
    expect(blockShare(32)).toBeCloseTo(0.2424, 3);
    expect(blockShare(100)).toBe(0.5);
    expect(blockShare(10_000)).toBeLessThan(1);
  });
});

describe('the gate', () => {
  it('waits for the player before the first climb', () => {
    const g = atGate();
    expect(g.run!.phase).toBe('gate');
    runUntil(g, () => false, T_GATE * 3);
    expect(g.run!.phase).toBe('gate');
    expect(g.save.runCount).toBe(0);
  });

  it('starts the next climb by itself after a fall, unless auto-climb is off', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(g.run!.result).not.toBeNull();
    const runs = g.save.runCount;
    runUntil(g, (x) => x.run!.phase !== 'gate', T_GATE + 1);
    expect(g.save.runCount).toBe(runs + 1);

    const h = climbing();
    h.save.autoClimb = false;
    runUntil(h, (x) => x.run!.phase === 'gate');
    runUntil(h, () => false, T_GATE * 3);
    expect(h.run!.phase).toBe('gate');
  });
});

describe('a climb', () => {
  it('leaves the gate with full health and walks into the tower', () => {
    const g = climbing();
    expect(g.run!.phase).toBe('intro');
    expect(g.run!.hp).toBe(heroStats(hero(g)).maxHp);
    runUntil(g, (x) => x.run!.phase === 'fight');
    expect(g.run!.floor).toBe(0);
    expect(g.run!.room).toBe(1);
    expect(g.run!.enemy).not.toBeNull();
  });

  it('ends in defeat at 0 health, pays gold for the floor reached and returns to the gate with everything kept', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'dead');
    expect(g.run!.hp).toBe(0);
    const c = hero(g);
    const before = { level: c.level, xp: c.xp, gold: g.save.gold, floor: g.run!.floor + 1, items: g.save.backpack.length };
    expect(before.xp + before.level).toBeGreaterThan(1);
    expect(before.gold).toBeGreaterThan(0);

    runUntil(g, (x) => x.run!.phase === 'gate');
    const result = g.run!.result!;
    expect(result.outcome).toBe('fell');
    expect(result.floor).toBe(before.floor);
    expect(result.reward).toBe(climbReward(CROOKED_SPIRE, before.floor, 'fell'));
    expect(result.lastHit).not.toBeNull();
    expect(g.save.gold).toBe(before.gold + result.reward);
    expect(g.save.towers.crooked.lastDeath).not.toBeNull();
    expect(g.run!.floor).toBe(0);
    expect(g.run!.room).toBe(0);
    expect(g.run!.hp).toBe(heroStats(c).maxHp);
    expect(c.level).toBe(before.level);
    expect(c.xp).toBe(before.xp);
    expect(g.save.backpack.length).toBe(before.items);
  });

  it('pays more for higher floors, nothing for floor 1, and a bonus for a clear', () => {
    expect(climbReward(CROOKED_SPIRE, 1, 'fell')).toBe(0);
    expect(climbReward(CROOKED_SPIRE, 6, 'fell')).toBeGreaterThan(climbReward(CROOKED_SPIRE, 3, 'fell'));
    expect(climbReward(CROOKED_SPIRE, 12, 'cleared')).toBeGreaterThan(climbReward(CROOKED_SPIRE, 12, 'fell'));
    // A deeper tower pays more for the same climb, but still nothing for its first floor.
    expect(climbReward(TWIN_FANGS, 1, 'retreated')).toBe(0);
    expect(climbReward(TWIN_FANGS, 3, 'fell')).toBeGreaterThan(climbReward(CROOKED_SPIRE, 3, 'fell'));
  });

  it('lets the player retreat to the gate and still pays the floor reward', () => {
    const g = atGate();
    strengthen(g);
    beginClimb(g);
    runUntil(g, (x) => x.run!.floor >= 1 && x.run!.phase === 'fight');
    expect(g.run!.floor).toBe(1);
    const gold = g.save.gold;
    expect(retreat(g)).toBe(true);
    expect(g.run!.phase).toBe('gate');
    expect(g.run!.result!.outcome).toBe('retreated');
    expect(g.save.gold).toBe(gold + climbReward(CROOKED_SPIRE, 2, 'retreated'));
    expect(retreat(g)).toBe(false);
  });

  it('remembers the floors beaten on earlier climbs as the personal best', () => {
    const g = atGate();
    expect(floorsBeaten(g, 'crooked')).toBe(0);
    strengthen(g);
    beginClimb(g);
    expect(g.run!.beatenBefore).toBe(0);
    runUntil(g, (x) => x.run!.floor >= 2 && x.run!.phase === 'fight');
    // Floors passed on this climb count right away, but the climb is still measured against the old record.
    expect(floorsBeaten(g, 'crooked')).toBe(2);
    expect(g.run!.beatenBefore).toBe(0);
    expect(g.run!.log.some((l) => l.text === 'New personal best: floor 1 beaten.')).toBe(true);
    retreat(g);
    expect(g.run!.result!.newBest).toBe(true);
    expect(g.run!.beatenBefore).toBe(2);

    // Matching the record is not a new best.
    beginClimb(g);
    runUntil(g, (x) => x.run!.floor >= 1 && x.run!.phase === 'fight');
    retreat(g);
    expect(g.run!.result!.newBest).toBe(false);
    expect(g.run!.beatenBefore).toBe(2);
  });

  it('is deterministic for a given seed', () => {
    const a = climbing('spellwright', 7);
    const b = climbing('spellwright', 7);
    runUntil(a, (x) => x.run!.phase === 'gate');
    runUntil(b, (x) => x.run!.phase === 'gate');
    expect(a.run!.result!.time).toBe(b.run!.result!.time);
    expect(a.save.gold).toBe(b.save.gold);
  });
});

describe('luck', () => {
  /** The first enemy met on floor 1 for a given seed. */
  function firstEnemy(seed: number) {
    const g = atGate('knight', seed);
    beginClimb(g);
    while (!g.run!.enemy) step(g, 0.05);
    return g.run!.enemy!;
  }

  it('rolls each enemy its own health and power, inside the spread', () => {
    const met = Array.from({ length: 60 }, (_, i) => firstEnemy(i + 1));
    expect(met.every((e) => e.type === 'slime')).toBe(true);
    const hp = met.map((e) => e.maxHp);
    const power = met.map((e) => e.power);
    // A floor 1 slime is 24 health and 5 power before the roll.
    expect(Math.min(...hp)).toBeGreaterThanOrEqual(Math.round(FLOOR_HP_BASE * (1 - ENEMY_HP_SPREAD)));
    expect(Math.max(...hp)).toBeLessThanOrEqual(Math.round(FLOOR_HP_BASE * (1 + ENEMY_HP_SPREAD)));
    expect(Math.max(...hp) - Math.min(...hp)).toBeGreaterThan(FLOOR_HP_BASE * ENEMY_HP_SPREAD);
    expect(Math.min(...power)).toBeGreaterThanOrEqual(FLOOR_POWER_BASE * (1 - ENEMY_POWER_SPREAD));
    expect(Math.max(...power)).toBeLessThanOrEqual(FLOOR_POWER_BASE * (1 + ENEMY_POWER_SPREAD));
    expect(Math.max(...power) - Math.min(...power)).toBeGreaterThan(FLOOR_POWER_BASE * ENEMY_POWER_SPREAD);
  });

  it('gives the same seed the same enemy', () => {
    expect(firstEnemy(7)).toEqual(firstEnemy(7));
  });
});

describe('items', () => {
  it('are not handed out at the start: a new climber wears nothing', () => {
    const g = atGate();
    expect(hero(g).equipment).toEqual({});
    expect(g.save.backpack).toEqual([]);
    expect(g.save.gold).toBe(0);
  });

  it('rolls more bonus stats on rarer items and counts them in the item stats', () => {
    expect(RARITY_AFFIXES.common).toBe(0);
    expect(RARITY_AFFIXES.epic).toBe(3);
    const plain = item(1, 'sword', 'common', 5);
    const fancy = item(2, 'sword', 'rare', 5, [{ stat: 'crit', roll: 1 }, { stat: 'health', roll: 0.8 }]);
    expect(Object.keys(itemStats(plain))).toEqual(['power']);
    const stats = itemStats(fancy);
    expect(stats.power).toBeGreaterThan(itemStats(plain).power!);
    expect(stats.crit).toBeGreaterThan(0);
    expect(stats.health).toBeGreaterThan(0);
    expect(itemPower(fancy)).toBeGreaterThan(itemPower(plain));
  });

  it('feeds crit and regen from items into the climber', () => {
    const g = atGate();
    const c = hero(g);
    const base = heroStats(c);
    g.save.backpack.push(item(700, 'band', 'epic', 6, [{ stat: 'crit', roll: 1 }, { stat: 'regen', roll: 1 }, { stat: 'armor', roll: 1 }]));
    expect(equipItem(g, 700)).toBe(true);
    const after = heroStats(c);
    expect(after.crit).toBeGreaterThan(base.crit);
    expect(after.regen).toBeGreaterThan(base.regen);
    expect(after.armor).toBeGreaterThan(base.armor);
  });

  it('only lets a class wear its own gear, and swaps with the backpack', () => {
    const g = atGate('knight');
    const c = hero(g);
    g.save.backpack.push(item(500, 'grimoire', 'rare', 5), item(501, 'sword', 'rare', 5));
    expect(equipItem(g, 500)).toBe(false);
    const power = heroStats(c).power;
    expect(equipItem(g, 501)).toBe(true);
    expect(heroStats(c).power).toBeGreaterThan(power);
    expect(c.equipment.weapon!.id).toBe(501);
    expect(unequipSlot(g, 'weapon')).toBe(true);
    expect(c.equipment.weapon).toBeUndefined();
    expect(g.save.backpack.length).toBeLessThanOrEqual(BACKPACK_SIZE);
  });

  it('sells items for a quarter of their shop price, one by one or all the weaker ones at once', () => {
    const g = atGate('knight');
    const junk = item(600, 'band', 'common', 1);
    g.save.backpack.push(junk);
    expect(sellValue(junk)).toBe(Math.max(1, Math.round(buyPrice(junk) * 0.25)));
    expect(sellItem(g, 600)).toBe(true);
    expect(g.save.gold).toBe(sellValue(junk));

    g.save.backpack.push(item(604, 'sword', 'common', 3));
    expect(equipItem(g, 604)).toBe(true);
    g.save.backpack.push(item(601, 'grimoire', 'epic', 9), item(602, 'sword', 'common', 1), item(603, 'sword', 'rare', 8));
    expect(weakerItems(g).map((i) => i.id).sort()).toEqual([601, 602]);
    const gold = g.save.gold;
    expect(sellWeaker(g)).toBeGreaterThan(0);
    expect(g.save.gold).toBeGreaterThan(gold);
    expect(g.save.backpack.map((i) => i.id)).toEqual([603]);
    expect(equipBest(g)).toBe(1);
    expect(hero(g).equipment.weapon!.id).toBe(603);
    expect(g.save.backpack.map((i) => i.id)).toEqual([604]);
  });

  it('upgrades items for gold', () => {
    const g = atGate();
    const sword = item(610, 'sword', 'common', 1);
    g.save.backpack.push(sword);
    expect(equipItem(g, 610)).toBe(true);
    expect(upgradeItem(g, sword.id)).toBe(false);
    g.save.gold = upgradeCost(sword);
    expect(upgradeItem(g, sword.id)).toBe(true);
    expect(sword.level).toBe(2);
    expect(g.save.gold).toBe(0);
  });
});

describe('the shop', () => {
  it('stocks usable items at the gate and sells them for gold', () => {
    const g = atGate('spellwright');
    expect(g.save.shop.length).toBe(SHOP_SIZE);
    const offer = g.save.shop[0];
    expect(buyItem(g, offer.id)).toBe(false);
    g.save.gold = buyPrice(offer);
    expect(buyItem(g, offer.id)).toBe(true);
    expect(g.save.gold).toBe(0);
    expect(g.save.shop.length).toBe(SHOP_SIZE - 1);
    expect(g.save.backpack.some((i) => i.id === offer.id)).toBe(true);
  });

  it('is closed while climbing and restocks after every climb', () => {
    const g = atGate();
    const first = g.save.shop.map((i) => i.id);
    g.save.gold = 100_000;
    beginClimb(g);
    expect(buyItem(g, first[0])).toBe(false);
    expect(rerollShop(g)).toBe(false);
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(g.save.shop.map((i) => i.id)).not.toEqual(first);

    const gold = g.save.gold;
    const cost = rerollCost(g);
    const second = g.save.shop.map((i) => i.id);
    expect(rerollShop(g)).toBe(true);
    expect(g.save.gold).toBe(gold - cost);
    expect(g.save.shop.map((i) => i.id)).not.toEqual(second);
  });
});

describe('orders', () => {
  it('put shop items aside while the shop is closed and buy them on the way back, before the restock', () => {
    const g = atGate();
    const [a, b] = g.save.shop;
    expect(orderItem(g, a.id)).toBe(false);
    beginClimb(g);
    expect(orderItem(g, a.id)).toBe(true);
    expect(orderItem(g, b.id)).toBe(true);
    expect(orderItem(g, 99_999)).toBe(false);
    expect(ordersCost(g)).toBe(buyPrice(a) + buyPrice(b));
    expect(cancelOrder(g, b.id)).toBe(true);
    expect(g.save.orders).toEqual([{ itemId: a.id, equip: false }]);

    g.save.gold = 100_000;
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(g.save.backpack.some((i) => i.id === a.id)).toBe(true);
    expect(g.save.backpack.some((i) => i.id === b.id)).toBe(false);
    expect(g.run!.result!.bought.map((i) => i.id)).toEqual([a.id]);
    expect(g.save.orders).toEqual([]);
    expect(g.save.shop.some((i) => i.id === a.id || i.id === b.id)).toBe(false);
  });

  it('are let go when the gold is not there, and the gold is kept', () => {
    const g = climbing();
    const offer = g.save.shop[0];
    orderItem(g, offer.id, true);
    retreat(g);
    expect(g.run!.result!.missed.map((i) => i.id)).toEqual([offer.id]);
    expect(g.run!.result!.bought).toEqual([]);
    expect(hero(g).equipment).toEqual({});
    expect(g.save.orders).toEqual([]);
  });

  it('are filled at the gate when the page was closed mid-climb', () => {
    const g = climbing();
    const offer = g.save.shop[0];
    orderItem(g, offer.id);
    g.save.gold = buyPrice(offer);
    const reloaded: Game = { save: migrateSave(JSON.parse(JSON.stringify(g.save)))!, run: null };
    enterTower(reloaded);
    expect(reloaded.save.backpack.map((i) => i.id)).toContain(offer.id);
    expect(reloaded.save.gold).toBe(0);
  });
});

describe('building a character', () => {
  it('spends and refunds stat points', () => {
    const g = atGate();
    const c = hero(g);
    expect(allocate(g, 'power', 1)).toBe(false);
    c.level = 3;
    expect(unspentPoints(c)).toBe(6);
    const before = heroStats(c);
    expect(allocate(g, 'health', 1)).toBe(true);
    expect(allocate(g, 'armor', 1)).toBe(true);
    const after = heroStats(c);
    expect(after.maxHp).toBeGreaterThan(before.maxHp);
    expect(after.armor).toBeGreaterThan(before.armor);
    expect(allocate(g, 'health', -1)).toBe(true);
    expect(allocate(g, 'speed', -1)).toBe(false);
    expect(unspentPoints(c)).toBe(5);
  });

  it('limits equipped skills to the unlocked slots', () => {
    const g = atGate();
    const c = hero(g);
    expect(skillSlots(1)).toBe(1);
    expect(skillSlots(10)).toBe(4);
    expect(toggleSkill(g, 'bash')).toBe(false);
    c.level = 3;
    expect(toggleSkill(g, 'bash')).toBe(true);
    expect(toggleSkill(g, 'ember')).toBe(false);
    expect(toggleSkill(g, 'cleave')).toBe(true);
    expect(c.skills).toEqual(['bash']);
  });
});

describe('towers', () => {
  it('grow harder with depth, more gently past the knee', () => {
    const step = (d: number) => depthSteps(d + 1) - depthSteps(d);
    expect(depthSteps(1)).toBe(0);
    expect(step(2)).toBe(1);
    expect(step(DEPTH_KNEE + 2)).toBeLessThan(1);
    expect(step(DEPTH_KNEE + 2)).toBeGreaterThan(0);
    expect(floorDepth(TWIN_FANGS, 1)).toBeGreaterThan(floorDepth(CROOKED_SPIRE, 1));
  });

  it('keep the second tower shut until the first is cleared', () => {
    const g = atGate();
    expect(towerOpen(g, 'crooked')).toBe(true);
    expect(towerOpen(g, 'fangs')).toBe(false);
    expect(enterTower(g, 'fangs')).toBe(false);
    expect(g.run!.towerId).toBe('crooked');

    g.save.towers.crooked.cleared = true;
    const stock = g.save.shop.map((i) => i.id);
    expect(enterTower(g, 'fangs')).toBe(true);
    expect(g.run!.towerId).toBe('fangs');
    expect(g.save.towerId).toBe('fangs');
    expect(g.run!.phase).toBe('gate');
    // The shop restocks for the new tower, with gear to match its depth.
    expect(g.save.shop.map((i) => i.id)).not.toEqual(stock);
    expect(Math.min(...g.save.shop.map((i) => i.level))).toBeGreaterThanOrEqual(floorDepth(TWIN_FANGS, 1) - 1);
  });

  it('end a climb in progress as a retreat when the climber moves to another tower', () => {
    const g = atGate();
    g.save.towers.crooked.cleared = true;
    strengthen(g);
    beginClimb(g);
    runUntil(g, (x) => x.run!.floor >= 1 && x.run!.phase === 'fight');
    const gold = g.save.gold;
    expect(enterTower(g, 'fangs')).toBe(true);
    expect(g.save.gold).toBe(gold + climbReward(CROOKED_SPIRE, 2, 'retreated'));
    expect(g.run!.result).toBeNull();
  });

  it('have open bridges in the second tower that are crossed without a fight', () => {
    const g = atGate();
    g.save.towers.crooked.cleared = true;
    enterTower(g, 'fangs');
    const c = hero(g);
    c.level = 200;
    c.points = { health: 197, armor: 100, power: 300, speed: 0 };
    beginClimb(g);
    runUntil(g, (x) => currentRoom(x.run!).type === 'bridge' || x.run!.phase === 'gate');
    expect(currentRoom(g.run!).type).toBe('bridge');
    expect(g.run!.enemy).toBeNull();
    expect(g.run!.phase).toBe('walk');
    const kills = g.run!.kills;
    runUntil(g, (x) => currentRoom(x.run!).type !== 'bridge');
    expect(g.run!.kills).toBe(kills);
    expect(g.run!.floor).toBe(3);
  });
});

describe('poison', () => {
  it('is left by venomous enemies, ignores armor and wears off', () => {
    expect(ENEMIES.spider.venom).toBe(true);
    const g = atGate();
    g.save.towers.crooked.cleared = true;
    enterTower(g, 'fangs');
    const c = hero(g);
    c.level = 40;
    c.points = { health: 40, armor: 60, power: 17, speed: 0 };
    beginClimb(g);
    runUntil(g, (x) => x.run!.poison !== null || x.run!.phase === 'gate');
    const p = g.run!.poison!;
    expect(p).not.toBeNull();
    expect(p.dps).toBeGreaterThan(0);

    // With the enemy gone, the poison alone keeps draining health for its full duration.
    g.run!.enemy = null;
    g.run!.queue = [];
    g.run!.phase = 'walk';
    g.run!.timer = 999;
    g.run!.poison = { ...p, time: VENOM_TIME };
    const before = g.run!.hp;
    runUntil(g, (x) => x.run!.poison === null, VENOM_TIME + 1);
    expect(g.run!.poison).toBeNull();
    expect(before - g.run!.hp).toBeCloseTo(p.dps * VENOM_TIME, 0);
  });

  it('can finish a climber, and is named as the cause', () => {
    const g = atGate();
    g.save.towers.crooked.cleared = true;
    enterTower(g, 'fangs');
    beginClimb(g);
    g.run!.phase = 'walk';
    g.run!.timer = 999;
    g.run!.hp = 3;
    g.run!.poison = { dps: 10, time: VENOM_TIME, from: 'Fang Spider', fromType: 'spider' };
    runUntil(g, (x) => x.run!.phase === 'gate', 30);
    expect(g.run!.result!.outcome).toBe('fell');
    expect(g.run!.result!.lastHit!.enemy).toBe("Fang Spider's venom");
  });
});

describe('moves', () => {
  /** Every kind of move the climber makes over a stretch of fighting. */
  function movesOf(classId: 'knight' | 'spellwright', skills: string[]): Set<string> {
    const g = climbing(classId);
    strengthen(g);
    hero(g).skills = skills;
    const seen = new Set<string>();
    let last = 0;
    for (let t = 0; t < 240 && g.run!.phase !== 'gate'; t += 0.05) {
      step(g, 0.05);
      for (const act of g.run!.acts) {
        if (act.id > last) seen.add(act.kind);
      }
      last = Math.max(last, ...g.run!.acts.map((a) => a.id));
    }
    return seen;
  }

  it('reports the knight\'s moves so the room can animate them', () => {
    const seen = movesOf('knight', ['cleave', 'bash', 'bulwark']);
    for (const kind of ['attack', 'cleave', 'bash', 'bulwark', 'block']) expect(seen).toContain(kind);
    expect(seen).not.toContain('ember');
  });

  it('reports the spellwright\'s moves so the room can animate them', () => {
    const seen = movesOf('spellwright', ['ember', 'ward', 'frost', 'storm']);
    for (const kind of ['attack', 'ember', 'ward', 'frost', 'storm']) expect(seen).toContain(kind);
    expect(seen).not.toContain('cleave');
  });

  it('forgets a move shortly after it happened', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.acts.length > 0);
    const first = g.run!.acts[0];
    expect(first.kind).toBe('attack');
    runUntil(g, (x) => !x.run!.acts.some((a) => a.id === first.id), 5);
    expect(g.run!.acts.some((a) => a.id === first.id)).toBe(false);
    expect(g.run!.time - first.at).toBeLessThan(2);
  });
});

describe('old saves', () => {
  it('are upgraded in place', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 1;
    delete old.autoClimb;
    delete old.shop;
    delete old.orders;
    old.chars.knight.equipment = { weapon: { id: 5, base: 'sword', rarity: 'common', level: 1 } };
    old.backpack = [{ id: 900, base: 'band', rarity: 'rare', level: 3 }];
    const save = migrateSave(old)!;
    expect(save.version).toBe(2);
    expect(save.autoClimb).toBe(true);
    expect(save.shop).toEqual([]);
    expect(save.orders).toEqual([]);
    expect(save.chars.knight.equipment.weapon!.affixes).toEqual([]);
    expect(save.backpack[0].affixes).toEqual([]);
    delete (old as { towerId?: string }).towerId;
    delete old.towers.fangs;
    const again = migrateSave(old)!;
    expect(again.towerId).toBe('crooked');
    expect(again.towers.fangs).toEqual({ best: 0, cleared: false, lastDeath: null });
    expect(migrateSave({ version: 99 })).toBeNull();
    expect(migrateSave(null)).toBeNull();
  });
});

describe('applying a whole build', () => {
  const blade = (id: number): Item => ({ id, base: 'sword', rarity: 'rare', level: 4, affixes: [] });

  /** A level 6 knight at the gate with a spare sword in the backpack and one in the shop. */
  function planning(): { g: Game; packed: Item; offered: Item; build: Build } {
    const g = atGate();
    const c = hero(g);
    c.level = 6;
    // Climbers start with nothing equipped, so give this one a sword to swap out.
    c.equipment.weapon = blade(7000);
    const packed = blade(7001);
    const offered = blade(7002);
    g.save.backpack.push(packed);
    g.save.shop = [offered];
    g.save.gold = 10_000;
    return { g, packed, offered, build: { points: { health: 5, armor: 0, power: 8, speed: 2 }, skills: ['cleave', 'bash'], equipment: { ...c.equipment } } };
  }

  it('sets points and skills and wears a backpack item, putting the old one away', () => {
    const { g, packed, build } = planning();
    const c = hero(g);
    const old = c.equipment.weapon!;
    build.equipment.weapon = packed;
    expect(buildProblem(g, build)).toBeNull();
    expect(applyBuild(g, build)).toBe(true);
    expect(c.points).toEqual({ health: 5, armor: 0, power: 8, speed: 2 });
    expect(c.skills).toEqual(['cleave', 'bash']);
    expect(c.equipment.weapon).toBe(packed);
    expect(g.save.backpack).toContain(old);
    expect(g.save.backpack).not.toContain(packed);
    expect(g.run!.hp).toBe(heroStats(c).maxHp);
  });

  it('buys a shop item in the plan and wears it', () => {
    const { g, offered, build } = planning();
    build.equipment.weapon = offered;
    expect(buildCost(g, build)).toBe(buyPrice(offered));
    expect(applyBuild(g, build)).toBe(true);
    expect(hero(g).equipment.weapon).toBe(offered);
    expect(g.save.shop).toHaveLength(0);
    expect(g.save.gold).toBe(10_000 - buyPrice(offered));
  });

  it('changes nothing when the plan cannot be carried out', () => {
    const { g, offered, build } = planning();
    const before = JSON.stringify(g.save);
    const refuse = (b: Build, reason: RegExp) => {
      expect(buildProblem(g, b)).toMatch(reason);
      expect(applyBuild(g, b)).toBe(false);
      expect(JSON.stringify(g.save)).toBe(before);
    };
    refuse({ ...build, points: { ...build.points, power: 80 } }, /more stat points/);
    refuse({ ...build, skills: ['cleave', 'bash', 'ironwill', 'secondwind'] }, /skill slots/);
    refuse({ ...build, skills: ['bulwark'] }, /not unlocked/);
    refuse({ ...build, skills: ['ember'] }, /not unlocked/);
    refuse({ ...build, equipment: { ...build.equipment, weapon: blade(9999) } }, /no longer yours/);
    refuse({ ...build, equipment: { ...build.equipment, offhand: offered } }, /cannot be worn there/);
  });

  it('will not buy without the gold or the room', () => {
    const { g, offered, build } = planning();
    build.equipment.weapon = offered;
    g.save.gold = 1;
    expect(buildProblem(g, build)).toMatch(/gold/);
    g.save.gold = 10_000;
    while (g.save.backpack.length < BACKPACK_SIZE) g.save.backpack.push(blade(8000 + g.save.backpack.length));
    expect(buildProblem(g, build)).toMatch(/backpack/);
    g.save.backpack.length = 1;
    expect(buildProblem(g, build)).toBeNull();
  });

  it('orders the shop items during a climb, to be bought and worn back at the gate', () => {
    const { g, offered, packed, build } = planning();
    beginClimb(g);
    build.equipment.weapon = offered;
    build.equipment.trinket = undefined;
    g.save.gold = 1;
    // Gold is counted when the order is filled, not now.
    expect(buildProblem(g, build)).toBeNull();
    expect(applyBuild(g, build)).toBe(true);
    expect(hero(g).points).toEqual(build.points);
    expect(hero(g).equipment.weapon!.id).toBe(7000);
    expect(orderFor(g, offered.id)).toEqual({ itemId: offered.id, equip: true });
    expect(orderedBuild(g).equipment.weapon).toBe(offered);
    // Going back to a backpack item keeps the order, but only to buy it.
    expect(applyBuild(g, { ...build, equipment: { weapon: packed } })).toBe(true);
    expect(orderFor(g, offered.id)!.equip).toBe(false);
    expect(applyBuild(g, build)).toBe(true);

    g.save.gold = 10_000;
    retreat(g);
    expect(hero(g).equipment.weapon).toBe(offered);
    expect(g.save.gold).toBe(10_000 - buyPrice(offered) + g.run!.result!.reward);
    expect(g.run!.result!.bought).toEqual([offered]);
    expect(g.save.orders).toEqual([]);
  });

  it('can still move points and backpack items around during a climb', () => {
    const { g, packed, build } = planning();
    beginClimb(g);
    build.equipment.weapon = packed;
    expect(applyBuild(g, build)).toBe(true);
    expect(hero(g).equipment.weapon).toBe(packed);
  });
});
