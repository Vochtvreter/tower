import { describe, expect, it } from 'vitest';
import { blockShare, CLASS_IDS, climbReward, CROOKED_SPIRE, DEPTH_KNEE, depthSteps, ELITE_HP, ELITE_HP_FADE_FROM, ELITE_HP_MIN, eliteHp, ENEMIES, ENEMY_HP_SPREAD, ENEMY_POWER_SPREAD, enemySteps, FLOOR_HP_BASE, FLOOR_POWER_BASE, floorDepth, HIT_SIZE, hitSize, ITEM_KINDS, LATE_KNEE, POINTS_PER_LEVEL, QUALITY_MAX, QUALITY_MIN, RARITY_MULT, RARITY_WEIGHTS, SHOP_SIZE, T_GATE, TEMPER_MAX, TIER_SCALE, TOP_EASE, TOP_EASE_FLOORS, TOWER_ORDER, TOWERS, TWIN_FANGS, VENOM_TIME, xpToNext } from './data';
import {
  CLIMBS_KEPT,
  SAVE_VERSION,
  climbsOf,
  recordClimb,
  totalRooms,
  allocate,
  cleaveEvery,
  itemEffect,
  itemRank,
  outranks,
  owned,
  storeItem,
  skillCooldown,
  skillNumbers,
  skillText,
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
  equipItem,
  floorsBeaten,
  hero,
  heroStats,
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
  step,
  towerOpen,
  unequipSlot,
  unspentPoints,
  wouldKeep,
  temperItem,
  temperPrice,
  temperProblem,
} from './sim';
import type { Build, ClimbRecord, Game, Item } from './types';
import { RARITIES, SLOTS, STAT_IDS } from './types';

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
  c.level = 5;
  c.points = { health: 1, armor: 1, power: 2, speed: 0 };
  if (g.run) g.run.hp = heroStats(c).maxHp;
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 3600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

const item = (id: number, base: string, rarity: Item['rarity'], tier = 1, quality?: Item['quality']): Item => (quality ? { id, base, rarity, tier, quality } : { id, base, rarity, tier });

/** Put an item straight into the collection, as if found, and wear it. */
function wear(g: Game, it: Item): boolean {
  g.save.collection = g.save.collection.filter((i) => i.base !== it.base);
  g.save.collection.push(it);
  return equipItem(g, it.id);
}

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
    const before = { level: c.level, xp: c.xp, gold: g.save.gold, floor: g.run!.floor + 1, items: g.save.collection.length };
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
    expect(g.save.collection.length).toBe(before.items);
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

describe('tempering', () => {
  it('raises an item one rarity for gold, keeping its id, and worn copies follow', () => {
    const g = atGate();
    wear(g, item(7, 'sword', 'common'));
    g.save.gold = 1_000_000;
    const price = temperPrice(g.save.collection[0])!;
    expect(price).toBeGreaterThan(0);
    const stored = temperItem(g, 7)!;
    expect(stored.id).toBe(7);
    expect(stored.rarity).toBe('uncommon');
    expect(hero(g).equipment.weapon?.rarity).toBe('uncommon');
    expect(g.save.gold).toBe(1_000_000 - price);
    // Each step costs more than the one before.
    expect(temperPrice(stored)!).toBeGreaterThan(price);
  });

  it('gives an item reaching rare the least quality, with no dice', () => {
    const g = atGate();
    wear(g, item(7, 'sword', 'uncommon'));
    g.save.gold = 1_000_000;
    const seed = g.save.seed;
    const rare = temperItem(g, 7)!;
    expect(rare.rarity).toBe('rare');
    expect(rare.quality).toEqual({ stat: 'power', bonus: QUALITY_MIN });
    expect(g.save.seed).toBe(seed);
  });

  it('raises a quality step by step to the most it can be, then the rarity, keeping the quality', () => {
    const g = atGate();
    wear(g, item(7, 'sword', 'rare', 1, { stat: 'speed', bonus: 0.08 }));
    g.save.gold = 1_000_000;
    const bonuses: number[] = [];
    let it = g.save.collection[0];
    while (it.rarity === 'rare') {
      it = temperItem(g, 7)!;
      bonuses.push(it.quality!.bonus);
    }
    expect(bonuses).toEqual([0.11, 0.14, QUALITY_MAX, QUALITY_MAX]);
    expect(it.rarity).toBe('epic');
    expect(it.quality).toEqual({ stat: 'speed', bonus: QUALITY_MAX });
    // A quality step costs less than a rarity step.
    const g2 = atGate();
    wear(g2, item(8, 'sword', 'rare', 1, { stat: 'power', bonus: 0.05 }));
    wear(g2, item(9, 'mail', 'uncommon'));
    expect(temperPrice(g2.save.collection.find((i) => i.id === 8)!)!).toBeLessThan(temperPrice(g2.save.collection.find((i) => i.id === 9)!)!);
  });

  it(`stops at ${TEMPER_MAX} with the best quality: rarer has to be found`, () => {
    const g = atGate();
    wear(g, item(7, 'sword', TEMPER_MAX, 1, { stat: 'power', bonus: QUALITY_MAX }));
    g.save.gold = 1_000_000;
    expect(temperPrice(g.save.collection[0])).toBeNull();
    expect(temperProblem(g, 7)).toMatch(/has to be found/);
    expect(temperItem(g, 7)).toBeNull();
    // A found legendary can still have its quality raised.
    wear(g, item(8, 'sword', 'legendary', 1, { stat: 'power', bonus: 0.04 }));
    expect(temperItem(g, 8)?.quality?.bonus).toBeCloseTo(0.07, 9);
  });

  it('needs the gold, and the gate', () => {
    const g = atGate();
    wear(g, item(7, 'sword', 'common'));
    g.save.gold = temperPrice(g.save.collection[0])! - 1;
    expect(temperProblem(g, 7)).toMatch(/costs/);
    g.save.gold += 1;
    beginClimb(g);
    expect(temperProblem(g, 7)).toMatch(/at the gate/);
    expect(temperItem(g, 7)).toBeNull();
    expect(temperProblem(g, 999)).toMatch(/collection/);
  });
});

describe('items', () => {
  it('are not handed out at the start: a new climber wears nothing', () => {
    const g = atGate();
    expect(hero(g).equipment).toEqual({});
    expect(g.save.collection).toEqual([]);
    expect(g.save.gold).toBe(0);
  });

  it('have fixed stats: the same kind, tier and rarity always give the same numbers', () => {
    expect(itemStats(item(1, 'axe', 'rare', 1))).toEqual(itemStats(item(2, 'axe', 'rare', 1)));
    expect(Object.keys(itemStats(item(1, 'sword', 'epic')))).toEqual(Object.keys(ITEM_KINDS.sword.stats));
  });

  it('grow with rarity, and a quality makes one stat a little bigger', () => {
    for (let i = 1; i < RARITIES.length; i++) {
      expect(RARITY_MULT[RARITIES[i]]).toBeGreaterThan(RARITY_MULT[RARITIES[i - 1]]);
    }
    const plain = itemStats(item(1, 'sword', 'rare'));
    const fine = itemStats(item(2, 'sword', 'rare', 1, { stat: 'power', bonus: 0.1 }));
    expect(fine.power).toBeCloseTo(plain.power! * 1.1, 0);
    expect(fine.speed).toBe(plain.speed);
  });

  it('make every rarity beat the best quality of the rarity below, in every stat of every kind', () => {
    for (const kind of Object.values(ITEM_KINDS)) {
      for (let i = 1; i < RARITIES.length; i++) {
        const next = itemStats(item(1, kind.id, RARITIES[i]));
        for (const stat of Object.keys(kind.stats) as (keyof typeof kind.stats)[]) {
          const best = itemStats(item(2, kind.id, RARITIES[i - 1], 1, { stat, bonus: QUALITY_MAX }));
          expect(next[stat]!).toBeGreaterThanOrEqual(best[stat]!);
          expect(itemRank(item(1, kind.id, RARITIES[i]))).toBeGreaterThan(itemRank(item(2, kind.id, RARITIES[i - 1], 1, { stat, bonus: QUALITY_MAX })));
        }
      }
    }
  });

  it('each cost a share of one stat, taken off the whole total', () => {
    const g = atGate('knight', 7);
    strengthen(g);
    const c = hero(g);
    const bare = heroStats(c);
    expect(wear(g, item(1, 'axe', 'common'))).toBe(true);
    // The Greataxe costs 12% of armor and gives no armor of its own.
    expect(heroStats(c).armor).toBe(Math.round(bare.armor * (1 - ITEM_KINDS.axe.cost.share)));
    expect(heroStats(c).power).toBeGreaterThan(bare.power);
    for (const kind of Object.values(ITEM_KINDS)) {
      expect(kind.cost.share).toBeGreaterThan(0);
      expect(kind.cost.share).toBeLessThan(0.25);
    }
  });

  it('gives every class at least three kinds to choose from in every slot', () => {
    for (const classId of CLASS_IDS) {
      for (const slot of SLOTS) {
        const kinds = Object.values(ITEM_KINDS).filter((k) => k.slot === slot && (k.classId === classId || k.classId === null));
        expect(kinds.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('feeds crit and regen from items into the climber', () => {
    const g = atGate();
    const c = hero(g);
    const base = heroStats(c);
    expect(wear(g, item(700, 'sword', 'epic'))).toBe(true);
    expect(heroStats(c).crit).toBeGreaterThan(base.crit);
    expect(wear(g, item(701, 'vial', 'rare'))).toBe(true);
    expect(heroStats(c).regen).toBeGreaterThan(base.regen);
  });

  it('only lets a class wear its own gear; taking an item off keeps it in the collection', () => {
    const g = atGate('knight');
    const c = hero(g);
    g.save.collection.push(item(500, 'grimoire', 'rare'), item(501, 'sword', 'rare'));
    expect(equipItem(g, 500)).toBe(false);
    const power = heroStats(c).power;
    expect(equipItem(g, 501)).toBe(true);
    expect(heroStats(c).power).toBeGreaterThan(power);
    expect(c.equipment.weapon!.id).toBe(501);
    expect(unequipSlot(g, 'weapon')).toBe(true);
    expect(c.equipment.weapon).toBeUndefined();
    expect(g.save.collection.map((i) => i.id)).toEqual([500, 501]);
  });

  it('keep one of each kind: a better find takes its place and id, and the worn one follows', () => {
    const g = atGate('knight');
    const c = hero(g);
    // A first item for an empty slot goes straight on.
    const first = storeItem(g, item(10, 'sword', 'common'))!;
    expect(c.equipment.weapon).toEqual(first);
    // Another kind for the same slot is kept but not worn.
    expect(storeItem(g, item(11, 'axe', 'uncommon'))).not.toBeNull();
    expect(c.equipment.weapon!.base).toBe('sword');
    // A bigger sword replaces the old one, keeps its id and is worn at once.
    expect(storeItem(g, item(12, 'sword', 'rare', 1, { stat: 'crit', bonus: 0.05 }))).toMatchObject({ id: 10, rarity: 'rare' });
    expect(c.equipment.weapon).toMatchObject({ id: 10, rarity: 'rare' });
    // Same rarity with a bigger quality is better; a smaller one or a commoner sword is not kept.
    expect(wouldKeep(g, item(13, 'sword', 'rare', 1, { stat: 'power', bonus: 0.08 }))).toBe(true);
    expect(storeItem(g, item(14, 'sword', 'rare', 1, { stat: 'power', bonus: 0.04 }))).toBeNull();
    expect(storeItem(g, item(15, 'sword', 'uncommon'))).toBeNull();
    // The other class's gear is collected for when that class climbs.
    expect(storeItem(g, item(16, 'grimoire', 'common'))).not.toBeNull();
    expect(c.equipment.weapon!.base).toBe('sword');
    expect(g.save.collection.map((i) => i.base).sort()).toEqual(['axe', 'grimoire', 'sword']);
    expect(owned(g, 'sword')!.rarity).toBe('rare');
  });

  it('keeps what a climb finds or pays for it: nothing is doubled and every find is accounted for', () => {
    const g = atGate('knight', 3);
    strengthen(g);
    for (let i = 0; i < 6; i++) {
      const gold = g.save.gold;
      beginClimb(g);
      runUntil(g, (x) => x.run!.phase === 'gate');
      const r = g.run!.result!;
      for (const found of r.loot) {
        if (r.sold.includes(found.id)) continue;
        const have = owned(g, found.base)!;
        expect(have.rarity === found.rarity || outranks(have, found)).toBe(true);
      }
      expect(g.save.gold).toBeGreaterThanOrEqual(gold);
    }
    expect(new Set(g.save.collection.map((i) => i.base)).size).toBe(g.save.collection.length);
    expect(g.save.collection.length).toBeGreaterThan(0);
  });

  it('ranks only items of the same kind against each other: tier, then rarity, then quality', () => {
    expect(outranks(item(1, 'sword', 'rare'), item(2, 'sword', 'common'))).toBe(true);
    expect(outranks(item(1, 'sword', 'common'), item(2, 'sword', 'common'))).toBe(false);
    expect(outranks(item(1, 'axe', 'epic', 2), item(2, 'sword', 'common', 1))).toBe(false);
    expect(outranks(item(1, 'sword', 'rare', 1, { stat: 'power', bonus: 0.1 }), item(2, 'sword', 'rare', 1, { stat: 'crit', bonus: 0.05 }))).toBe(true);
  });

  it('keep a unique from one tower ahead of the next tower\'s items up to rare, and behind its epics', () => {
    const lowest = { stat: 'power' as const, bonus: QUALITY_MIN };
    const highest = { stat: 'power' as const, bonus: QUALITY_MAX };
    for (let tier = 1; tier < TIER_SCALE.length; tier++) {
      for (const kind of Object.keys(ITEM_KINDS)) {
        const unique = (q: typeof lowest) => item(1, kind, 'unique', tier, q);
        for (const rarity of ['common', 'uncommon', 'rare'] as const) {
          expect(outranks(unique(lowest), item(2, kind, rarity, tier + 1, highest))).toBe(true);
        }
        expect(outranks(item(2, kind, 'epic', tier + 1, lowest), unique(highest))).toBe(true);
      }
    }
  });

  it('make each rarity from rare up rarer than the one before, from every source; the shop sells rare at most', () => {
    for (const source of ['normal', 'good', 'best'] as const) {
      for (const end of [0, 1]) {
        const w = RARITIES.slice(2).map((r) => RARITY_WEIGHTS[source][r][end]).filter((x) => x > 0);
        for (let i = 1; i < w.length; i++) expect(w[i]).toBeLessThan(w[i - 1]);
      }
    }
    for (const r of ['epic', 'legendary', 'unique'] as const) expect(RARITY_WEIGHTS.shop[r]).toEqual([0, 0]);
  });

  it('find rarer items higher up a tower, a little rarer still from bosses, and uniques only from bosses', () => {
    for (const source of ['normal', 'good'] as const) {
      expect(RARITY_WEIGHTS[source].unique).toEqual([0, 0]);
      const share = (end: 0 | 1) => {
        const w = RARITY_WEIGHTS[source];
        const total = Object.values(w).reduce((n, x) => n + x[end], 0);
        return (w.rare[end] + w.epic[end] + w.legendary[end]) / total;
      };
      expect(share(1)).toBeGreaterThan(share(0) * 2.5);
    }
    expect(RARITY_WEIGHTS.best.unique[1]).toBeGreaterThan(0);
    // A boss beats the top floor's elites, but only by a little.
    const rareUp = (source: 'good' | 'best') => {
      const w = RARITY_WEIGHTS[source];
      const total = Object.values(w).reduce((n, x) => n + x[1], 0);
      return (w.epic[1] + w.legendary[1] + w.unique[1]) / total;
    };
    expect(rareUp('best')).toBeGreaterThan(rareUp('good'));
    expect(rareUp('best')).toBeLessThan(rareUp('good') * 1.8);
  });

  it('come in tiers: the next tower\'s gear is bigger and dearer, but does the same thing', () => {
    const one = item(1, 'shield', 'common', 1);
    const two = item(2, 'shield', 'common', 2);
    expect(itemStats(two).armor!).toBeGreaterThan(itemStats(one).armor! * 1.5);
    expect(buyPrice(two)).toBeGreaterThan(buyPrice(one) * 3);
    expect(itemEffect(two)).toEqual(itemEffect(one));
    // Speed multiplies everything else, so it grows more gently from tier to tier.
    const band = (tier: number) => itemStats(item(3, 'band', 'common', tier)).speed!;
    expect(band(2) / band(1)).toBeLessThan(1.4);
  });

  it('every kind gives something and none of them takes anything away', () => {
    for (const kind of Object.values(ITEM_KINDS)) {
      const stats = itemStats(item(1, kind.id, 'common'));
      expect(Object.keys(stats).length + (kind.effect ? 1 : 0)).toBeGreaterThan(0);
      for (const value of Object.values(stats)) expect(value).toBeGreaterThan(0);
      if (kind.effect) expect(kind.effect.value).toBeGreaterThan(0);
    }
  });

  it('gives every slot at least two kinds to choose between, for both classes', () => {
    for (const classId of CLASS_IDS) {
      for (const slot of ['weapon', 'offhand', 'armor', 'trinket'] as const) {
        const kinds = Object.values(ITEM_KINDS).filter((k) => k.slot === slot && (k.classId === classId || k.classId === null));
        expect(kinds.length).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('what item kinds do', () => {
  /** A knight at level 12 wearing exactly these kinds. */
  function wearing(...kinds: string[]): Game {
    const g = atGate('knight', 7);
    strengthen(g);
    kinds.forEach((kind, i) => {
      expect(wear(g, item(800 + i, kind, 'common'))).toBe(true);
    });
    return g;
  }

  it('adds each worn kind\'s effect to the climber and nothing when nothing is worn', () => {
    const bare = heroStats(hero(wearing()));
    expect(Object.values(bare.fx).every((v) => v === 0)).toBe(true);
    const s = heroStats(hero(wearing('axe', 'buckler', 'harness', 'purse')));
    expect(s.fx.cleaveFaster).toBe(1);
    expect(s.fx.avoid).toBeCloseTo(0.12);
    expect(s.fx.fury).toBeCloseTo(ITEM_KINDS.harness.effect!.value);
    expect(s.fx.goldFind).toBeCloseTo(0.25);
    expect(cleaveEvery(s)).toBe(3);
    expect(cleaveEvery(bare)).toBe(4);
  });

  it('turns armor into power with the mace, and more armor into more power', () => {
    const light = heroStats(hero(wearing('mace')));
    const heavy = heroStats(hero(wearing('mace', 'shield', 'mail')));
    const without = heroStats(hero(wearing('shield', 'mail')));
    expect(heavy.power - light.power).toBeCloseTo((heavy.armor - light.armor) * ITEM_KINDS.mace.effect!.value, 0);
    expect(heavy.armor).toBe(without.armor);
  });

  it('shortens skill cooldowns with the orb', () => {
    const g = atGate('spellwright');
    const c = hero(g);
    const before = skillCooldown(heroStats(c), 'ember');
    wear(g, item(1, 'orb', 'common'));
    expect(skillCooldown(heroStats(c), 'ember')).toBeCloseTo(before * (1 - ITEM_KINDS.orb.effect!.value));
  });

  it('throws blocked damage back with the tower shield', () => {
    const g = wearing('shield');
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'fight' && !!x.run!.enemy);
    const e = g.run!.enemy!;
    // Stop the climber hitting, so anything the enemy loses came back off the shield.
    g.run!.swing = -1e9;
    g.run!.cds = { bash: 1e9 };
    const before = e.hp;
    runUntil(g, (x) => x.run!.heroHurtSeq > 0 || x.run!.enemy !== e, 30);
    expect(g.run!.heroHurtSeq).toBeGreaterThan(0);
    expect(e.hp).toBeLessThan(before);
  });

  it('pays a quarter more gold for a kill with the purse', () => {
    const g = wearing('purse');
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'fight' && !!x.run!.enemy);
    const e = g.run!.enemy!;
    e.hp = 1;
    const before = g.save.gold;
    runUntil(g, (x) => x.run!.enemy !== e, 30);
    expect(g.save.gold - before).toBe(Math.round(e.gold * 1.25));
  });

  it('blunts poison with the vial', () => {
    const hurt = (kinds: string[]) => {
      const g = wearing(...kinds);
      beginClimb(g);
      runUntil(g, (x) => x.run!.phase === 'fight');
      const run = g.run!;
      // Out of the fight, so only the poison ticks.
      run.phase = 'walk';
      run.timer = 1e9;
      // Well short of full health, so regen is never cut off at the top.
      const start = heroStats(hero(g)).maxHp - 100;
      run.hp = start;
      run.poison = { dps: 10, time: 3, from: 'Test', fromType: 'spider' };
      const regen = heroStats(hero(g)).regen;
      for (let t = 0; t < 2; t += 0.05) step(g, 0.05);
      return start - run.hp + regen * 2;
    };
    expect(hurt([])).toBeCloseTo(20, 0);
    expect(hurt(['vial'])).toBeCloseTo(8, 0);
  });

  it('opens every fight behind a ward with the ward codex', () => {
    const g = atGate('spellwright', 7);
    strengthen(g);
    wear(g, item(1, 'codex', 'common'));
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'fight');
    expect(g.run!.ward).toBe(Math.round(heroStats(hero(g)).maxHp * ITEM_KINDS.codex.effect!.value));
  });

  it('never drops or sells a kind that does not exist, and stocks the shop with one kind per slot', () => {
    const g = atGate('knight', 5);
    const slots = g.save.shop.map((i) => ITEM_KINDS[i.base].slot);
    for (const slot of ['weapon', 'offhand', 'armor', 'trinket']) expect(slots).toContain(slot);
    expect(new Set(g.save.shop.map((i) => i.base)).size).toBe(g.save.shop.length);
    expect(g.save.shop.every((i) => i.tier === 1 && ['common', 'uncommon', 'rare'].includes(i.rarity))).toBe(true);
  });
});

describe('the shop', () => {
  it('stocks usable items at the gate and sells them for gold', () => {
    const g = atGate('spellwright');
    expect(g.save.shop.length).toBe(SHOP_SIZE);
    const offer = g.save.shop[0];
    expect(buyItem(g, offer.id)).toBeNull();
    g.save.gold = buyPrice(offer);
    expect(buyItem(g, offer.id)).toMatchObject({ base: offer.base, rarity: offer.rarity });
    expect(g.save.gold).toBe(0);
    expect(g.save.shop.length).toBe(SHOP_SIZE - 1);
    expect(owned(g, offer.base)).toMatchObject({ id: offer.id });
  });

  it('only stocks what the collection would keep, and will not sell what it would not', () => {
    const g = atGate('knight', 9);
    // Hold the best there is of every kind: nothing in the shop is any use any more.
    for (const kind of Object.values(ITEM_KINDS)) g.save.collection.push(item(9000 + g.save.collection.length, kind.id, 'unique'));
    const offer = g.save.shop[0];
    g.save.gold = 1e6;
    expect(buyItem(g, offer.id)).toBeNull();
    expect(rerollShop(g)).toBe(true);
    expect(g.save.shop).toEqual([]);
  });

  it('is closed while climbing and restocks after every climb', () => {
    const g = atGate();
    const first = g.save.shop.map((i) => i.id);
    g.save.gold = 100_000;
    beginClimb(g);
    expect(buyItem(g, first[0])).toBeNull();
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
    expect(owned(g, a.base)?.id).toBe(a.id);
    expect(g.save.collection.some((i) => i.id === b.id)).toBe(false);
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
    expect(reloaded.save.collection.map((i) => i.id)).toContain(offer.id);
    expect(reloaded.save.gold).toBe(0);
  });
});

describe('building a character', () => {
  it('spends and refunds stat points', () => {
    const g = atGate();
    const c = hero(g);
    expect(allocate(g, 'power', 1)).toBe(false);
    c.level = 3;
    expect(unspentPoints(c)).toBe(2);
    const before = heroStats(c);
    expect(allocate(g, 'health', 1)).toBe(true);
    expect(allocate(g, 'armor', 1)).toBe(true);
    const after = heroStats(c);
    expect(after.maxHp).toBeGreaterThan(before.maxHp);
    expect(after.armor).toBeGreaterThan(before.armor);
    expect(allocate(g, 'health', -1)).toBe(true);
    expect(allocate(g, 'speed', -1)).toBe(false);
    expect(unspentPoints(c)).toBe(1);
  });

  it('brings Second Wind back sooner the harder the knight is hit', () => {
    const g = atGate('knight');
    const c = hero(g);
    strengthen(g);
    c.skills = ['secondwind'];
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'fight' && !!x.run!.enemy);
    const run = g.run!;
    const stats = heroStats(c);
    const full = skillCooldown(stats, 'secondwind');
    run.cds.secondwind = full;
    const seq = run.heroHurtSeq;
    let hp = run.hp;
    let cd = full;
    for (let t = 0; t < 30 && run.heroHurtSeq === seq; t += 0.05) {
      hp = run.hp;
      cd = run.cds.secondwind;
      step(g, 0.05);
    }
    expect(run.heroHurtSeq).toBe(seq + 1);
    const lost = hp - run.hp;
    expect(lost).toBeGreaterThan(0);
    // The clock ran for one step, and the hit took its share of health off the rest.
    const recharge = skillNumbers().secondwindRecharge;
    expect(run.cds.secondwind).toBeCloseTo(cd - 0.05 - (recharge * full * lost) / stats.maxHp, 5);
    expect(skillText(c, 'secondwind')).toContain(`${Math.round(100 / recharge)}% of your health`);
  });
});

describe('towers', () => {
  it('grow harder with depth, more gently past the knee', () => {
    const step = (d: number) => depthSteps(d + 1) - depthSteps(d);
    expect(depthSteps(1)).toBe(0);
    expect(step(2)).toBe(1);
    expect(step(DEPTH_KNEE + 2)).toBeLessThan(1);
    expect(step(DEPTH_KNEE + 2)).toBeGreaterThan(0);
  });

  it("ease over each tower's last floors, without carrying the ease into the next tower", () => {
    for (const id of TOWER_ORDER) {
      const tower = TOWERS[id];
      const n = tower.floors.length;
      // Past the late knee the towers were tuned without the ease.
      if (floorDepth(tower, n) > LATE_KNEE) {
        expect(enemySteps(tower, n)).toBe(depthSteps(floorDepth(tower, n)));
        continue;
      }
      const plain = (f: number) => depthSteps(floorDepth(tower, f + 1)) - depthSteps(floorDepth(tower, f));
      const grow = (f: number) => enemySteps(tower, f + 1) - enemySteps(tower, f);
      // Below the top floors, enemies grow by depth as usual; over them, by TOP_EASE of that, but still up.
      expect(enemySteps(tower, n - TOP_EASE_FLOORS)).toBe(depthSteps(floorDepth(tower, n - TOP_EASE_FLOORS)));
      expect(grow(n - 1)).toBeCloseTo(TOP_EASE * plain(n - 1), 9);
      expect(grow(n - 1)).toBeGreaterThan(0);
      // The next tower starts from its depth as if this one had not eased.
      const next = TOWERS[TOWER_ORDER[TOWER_ORDER.indexOf(id) + 1]];
      if (next) expect(enemySteps(next, 1)).toBe(depthSteps(floorDepth(next, 1)));
    }
  });

  it('weigh the usual hit against armor the same up to the second tower, and more after it', () => {
    expect(hitSize(1)).toBe(HIT_SIZE);
    expect(hitSize(LATE_KNEE)).toBe(HIT_SIZE);
    expect(hitSize(LATE_KNEE + 10)).toBeGreaterThan(HIT_SIZE * 1.5);
  });

  it('open the towers in order, each overlapping the top of the one before', () => {
    for (let i = 1; i < TOWER_ORDER.length; i++) {
      const tower = TOWERS[TOWER_ORDER[i]];
      const before = TOWERS[TOWER_ORDER[i - 1]];
      expect(tower.requires).toBe(before.id);
      expect(floorDepth(tower, 1)).toBeGreaterThan(floorDepth(before, 1));
      expect(floorDepth(tower, 1)).toBeLessThanOrEqual(floorDepth(before, before.floors.length));
    }
  });

  it('keep elites at full weight in the first tower and lighten them deeper down', () => {
    for (let d = 1; d <= ELITE_HP_FADE_FROM; d++) expect(eliteHp(d)).toBe(ELITE_HP);
    expect(eliteHp(floorDepth(CROOKED_SPIRE, CROOKED_SPIRE.floors.length))).toBe(ELITE_HP);
    expect(eliteHp(floorDepth(TWIN_FANGS, 11))).toBeLessThan(ELITE_HP);
    expect(eliteHp(floorDepth(TWIN_FANGS, 11))).toBeGreaterThan(ELITE_HP_MIN);
    // Past the late knee elites are back to full weight: later towers keep the elites they were tuned with.
    expect(eliteHp(LATE_KNEE + 1)).toBe(ELITE_HP);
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
    // The shop restocks for the new tower, with that tower's tier of gear.
    expect(g.save.shop.map((i) => i.id)).not.toEqual(stock);
    expect(g.save.shop.every((i) => i.tier === 2)).toBe(true);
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
    c.level = 80;
    c.points = { health: 19, armor: 10, power: 29, speed: 0 };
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
    c.level = 16;
    c.points = { health: 4, armor: 6, power: 2, speed: 0 };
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

describe('climb history', () => {
  const record = (n: number, towerId = 'crooked', classId: 'knight' | 'spellwright' = 'knight'): ClimbRecord => ({
    n,
    classId,
    towerId,
    level: 1,
    outcome: 'fell',
    depth: 3.5,
    floor: 2,
    roomName: 'Barracks',
    foe: 'Gloom Slime',
    time: 60,
    gold: 100,
    xp: 50,
    kills: 4,
    newBest: false,
    build: 'x',
  });

  it('keeps the newest climbs of each class in each tower, up to a limit', () => {
    const g = atGate();
    recordClimb(g.save, record(1, 'fangs'));
    recordClimb(g.save, record(2, 'crooked', 'spellwright'));
    for (let n = 3; n < CLIMBS_KEPT + 13; n++) recordClimb(g.save, record(n));
    const spire = climbsOf(g.save, 'knight', 'crooked');
    expect(spire).toHaveLength(CLIMBS_KEPT);
    expect(spire[0].n).toBe(13);
    expect(spire[spire.length - 1].n).toBe(CLIMBS_KEPT + 12);
    // Other towers and classes keep theirs.
    expect(climbsOf(g.save, 'knight', 'fangs').map((r) => r.n)).toEqual([1]);
    expect(climbsOf(g.save, 'spellwright', 'crooked').map((r) => r.n)).toEqual([2]);
  });

  it('starts empty in an older save, and drops records it cannot read', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 6;
    delete old.climbs;
    expect(migrateSave(old)!.climbs).toEqual([]);
    const kept = JSON.parse(JSON.stringify(g.save));
    kept.climbs = [record(1), { ...record(2), towerId: 'nowhere' }, { ...record(3), depth: 'deep' }, null, record(4)];
    expect(migrateSave(kept)!.climbs.map((r) => r.n)).toEqual([1, 4]);
  });

  it('measures how deep a climb got in rooms, as forecasts do', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'gate' && !!x.run!.result, 3600);
    const r = g.run!.result!;
    expect(r.outcome).toBe('fell');
    const floors = TOWERS.crooked.floors;
    const before = floors.slice(0, r.floor - 1).reduce((n, f) => n + f.rooms.length, 0);
    expect(r.depth).toBeGreaterThanOrEqual(before);
    expect(r.depth).toBeLessThan(before + floors[r.floor - 1].rooms.length);
    expect(r.depth).toBeLessThan(totalRooms('crooked'));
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
    delete old.collection;
    old.chars.knight.equipment = { weapon: { id: 5, base: 'sword', rarity: 'common', level: 1 } };
    old.backpack = [
      { id: 900, base: 'band', rarity: 'rare', level: 8 },
      { id: 901, base: 'mail', rarity: 'epic', level: 17, affixes: [] },
      { id: 902, base: 'gone', rarity: 'common', level: 2 },
      { id: 903, base: 'sword', rarity: 'rare', tier: 1, plus: 3, affixes: [{ stat: 'crit', roll: 1 }] },
      { id: 904, base: 'band', rarity: 'common', tier: 1, plus: 5, affixes: [] },
    ];
    const save = migrateSave(old)!;
    expect(save.version).toBe(SAVE_VERSION);
    // One item per kind, the biggest; upgrades and rolled stats are gone; kinds that no longer exist are dropped.
    expect(save.collection.map((i) => [i.id, i.base, i.rarity, i.tier]).sort()).toEqual([
      [900, 'band', 'rare', 1],
      [901, 'mail', 'epic', 2],
      [903, 'sword', 'rare', 1],
    ]);
    expect(save.collection.every((i) => !('plus' in i) && !('affixes' in i) && !('level' in i))).toBe(true);
    expect('backpack' in save).toBe(false);
    // What was worn is now the collection's best of its kind.
    expect(save.chars.knight.equipment.weapon).toEqual(save.collection.find((i) => i.id === 903));
    expect(save.nextItemId).toBeGreaterThan(903);
    expect(save.autoClimb).toBe(true);
    expect(save.shop).toEqual([]);
    expect(save.orders).toEqual([]);
    delete (old as { towerId?: string }).towerId;
    delete old.towers.fangs;
    const again = migrateSave(old)!;
    expect(again.towerId).toBe('crooked');
    expect(again.towers.fangs).toEqual({ best: 0, cleared: false, lastDeath: null });
    expect(migrateSave({ version: 99 })).toBeNull();
    expect(migrateSave(null)).toBeNull();
  });

  it('level a climber again on the slower curve, keeping the shape of the build', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 4;
    // Level 27 on the old curve, 104 points: 40 health, 20 armor, 32 power, 8 speed, 4 unspent.
    Object.assign(old.chars.knight, {
      level: 27,
      xp: 500,
      treeXp: 1234,
      points: { health: 40, armor: 20, power: 32, speed: 8 },
      skills: ['cleave', 'bash', 'ironwill', 'secondwind', 'rend'],
      tree: { honed: 3, rend: 1, ironhide: 3, laststand: 1, warcry: 1 },
    });
    const c = migrateSave(old)!.chars.knight;
    expect(c.level).toBe(11);
    expect(c.xp).toBeLessThan(xpToNext(11));
    const spent = STAT_IDS.reduce((n, s) => n + c.points[s], 0);
    expect(spent).toBeLessThanOrEqual((c.level - 1) * POINTS_PER_LEVEL);
    expect(unspentPoints(c)).toBe(0);
    expect(c.points).toEqual({ health: 4, armor: 2, power: 3, speed: 1 });
    // The old skill tree is gone; what was in use stays where its row is open (Rend's opens at level 14).
    expect('tree' in c).toBe(false);
    expect('treeXp' in c).toBe(false);
    expect(c.skills).toEqual(['cleave', 'bash', 'ironwill', 'secondwind']);
    // Once upgraded, nothing changes on the next load.
    expect(migrateSave(JSON.parse(JSON.stringify(migrateSave(old))))!.chars.knight).toEqual(c);
  });

  it('fit three points a level into one, three times the size', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 5;
    Object.assign(old.chars.knight, { level: 11, points: { health: 12, armor: 6, power: 9, speed: 2 } });
    const c = migrateSave(old)!.chars.knight;
    expect(c.level).toBe(11);
    expect(c.points).toEqual({ health: 4, armor: 2, power: 3, speed: 1 });
  });

  it('come through a save and load unchanged once upgraded', () => {
    const g = atGate('knight', 3);
    strengthen(g);
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'gate');
    const once = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    const twice = migrateSave(JSON.parse(JSON.stringify(once)))!;
    expect(twice).toEqual(once);
    expect(once.collection).toEqual(g.save.collection);
  });
});

describe('applying a whole build', () => {
  const blade = (id: number, base = 'sword'): Item => ({ id, base, rarity: 'rare', tier: 1 });

  /** A level 3 knight at the gate wearing a sword, with an axe in the collection and a mace in the shop. */
  function planning(): { g: Game; packed: Item; offered: Item; build: Build } {
    const g = atGate();
    const c = hero(g);
    c.level = 3;
    // Climbers start with nothing equipped, so give this one a sword to swap out.
    const worn = blade(7000);
    const packed = blade(7001, 'axe');
    const offered = blade(7002, 'mace');
    g.save.collection.push(worn, packed);
    c.equipment.weapon = worn;
    g.save.shop = [offered];
    g.save.gold = 10_000;
    return { g, packed, offered, build: { points: { health: 1, armor: 0, power: 1, speed: 0 }, skills: ['cleave', 'bash'], equipment: { ...c.equipment } } };
  }

  it('sets points and skills and wears an item from the collection, keeping the old one there', () => {
    const { g, packed, build } = planning();
    const c = hero(g);
    const old = c.equipment.weapon!;
    build.equipment.weapon = packed;
    expect(buildProblem(g, build)).toBeNull();
    expect(applyBuild(g, build)).toBe(true);
    expect(c.points).toEqual({ health: 1, armor: 0, power: 1, speed: 0 });
    expect(c.skills).toEqual(['cleave', 'bash']);
    expect(c.equipment.weapon).toBe(packed);
    expect(g.save.collection).toContain(old);
    expect(g.save.collection).toContain(packed);
    expect(g.run!.hp).toBe(heroStats(c).maxHp);
  });

  it('buys a shop item in the plan and wears it', () => {
    const { g, offered, build } = planning();
    build.equipment.weapon = offered;
    expect(buildCost(g, build)).toBe(buyPrice(offered));
    expect(applyBuild(g, build)).toBe(true);
    expect(hero(g).equipment.weapon).toEqual(offered);
    expect(owned(g, 'mace')).toEqual(offered);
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
    refuse({ ...build, skills: ['cleave', 'bash', 'warcry'] }, /same row/);
    refuse({ ...build, skills: ['bulwark'] }, /not open/);
    refuse({ ...build, skills: ['ember'] }, /not open/);
    refuse({ ...build, equipment: { ...build.equipment, weapon: blade(9999) } }, /no longer yours/);
    refuse({ ...build, equipment: { ...build.equipment, offhand: offered } }, /cannot be worn there/);
  });

  it('will not buy without the gold, or what the collection already has as good', () => {
    const { g, offered, build } = planning();
    build.equipment.weapon = offered;
    g.save.gold = 1;
    expect(buildProblem(g, build)).toMatch(/gold/);
    g.save.gold = 10_000;
    g.save.collection.push({ id: 7003, base: 'mace', rarity: 'epic', tier: 1 });
    expect(buildProblem(g, build)).toMatch(/as good/);
    g.save.collection.pop();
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
    // Going back to a collection item keeps the order, but only to buy it.
    expect(applyBuild(g, { ...build, equipment: { weapon: packed } })).toBe(true);
    expect(orderFor(g, offered.id)!.equip).toBe(false);
    expect(applyBuild(g, build)).toBe(true);

    g.save.gold = 10_000;
    retreat(g);
    expect(hero(g).equipment.weapon).toEqual(offered);
    expect(g.save.gold).toBe(10_000 - buyPrice(offered) + g.run!.result!.reward);
    expect(g.run!.result!.bought).toEqual([offered]);
    expect(g.save.orders).toEqual([]);
  });

  it('can still move points and items from the collection around during a climb', () => {
    const { g, packed, build } = planning();
    beginClimb(g);
    build.equipment.weapon = packed;
    expect(applyBuild(g, build)).toBe(true);
    expect(hero(g).equipment.weapon).toBe(packed);
  });
});
