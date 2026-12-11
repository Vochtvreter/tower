import { describe, expect, it } from 'vitest';
import { ENEMIES, ITEMS, ITEM_DROPS, ITEM_IDS, ITEM_SLOTS_MAX, RARITIES, RARITY, TOWER_ORDER } from './data';
import type { EnemyType } from './data';
import { simulate } from './forecast';
import {
  SAVE_VERSION,
  beginClimb,
  chooseClass,
  cravingProblem,
  cravedItem,
  enterTower,
  feedCraving,
  findFactor,
  hero,
  heroStats,
  itemBonus,
  itemKey,
  itemName,
  itemSlots,
  itemText,
  migrateSave,
  newCraving,
  newGame,
  parseItem,
  rarityChances,
  rollItem,
  buffLeft,
  consumeItem,
  consumeProblem,
  itemLasts,
  runningBuffs,
  setAutoUse,
  spareItems,
  step,
  tickBuffs,
} from './sim';
import { applyTuning, resetTuning } from './tuning';
import { gainXp } from './run';
import type { Enemy, Game } from './types';

function game(seed = 11): Game {
  const g = newGame(seed);
  chooseClass(g, 'knight');
  enterTower(g);
  beginClimb(g);
  return g;
}

/** Just enough of a monster for `rollItem`. */
const foe = (type: string, extra: Partial<Enemy> = {}): Enemy => ({ type, elite: false, boss: false, ...extra }) as Enemy;

/** Clear the first `n` towers for a climber. */
function clear(g: Game, n: number) {
  TOWER_ORDER.slice(0, n).forEach((t) => (hero(g).towers[t].cleared = true));
}

describe('items: the tables', () => {
  it('gives every monster a drop table of items that exist, and puts every item in some table', () => {
    for (const type of Object.keys(ENEMIES) as EnemyType[]) {
      expect(ITEM_DROPS[type]?.length, type).toBeGreaterThan(0);
      for (const id of ITEM_DROPS[type]) expect(ITEMS[id], `${type}: ${id}`).toBeDefined();
    }
    for (const id of ITEM_IDS) expect(Object.values(ITEM_DROPS).some((t) => t.includes(id)), id).toBe(true);
  });

  it('makes each rarity rarer, deeper, bigger and worth more to the rift than the one before', () => {
    for (let i = 1; i < RARITIES.length; i++) {
      const [a, b] = [RARITY[RARITIES[i - 1]], RARITY[RARITIES[i]]];
      expect(b.every).toBeGreaterThan(a.every);
      expect(b.from).toBeGreaterThanOrEqual(a.from);
      expect(b.size).toBeGreaterThan(a.size);
      expect(b.fill).toBeGreaterThan(a.fill);
    }
  });

  it('names items by key, and reads back only keys it knows', () => {
    expect(itemKey('whetstone', 'rare')).toBe('whetstone.rare');
    expect(parseItem('whetstone.rare')).toEqual({ id: 'whetstone', rarity: 'rare' });
    expect(parseItem('whetstone.mythic')).toBeNull();
    expect(parseItem('sword.rare')).toBeNull();
    expect(itemName('whetstone.rare')).toBe('Rare Whetstone');
    expect(itemText('whetstone.rare')).toBe(`+${Math.round(ITEMS.whetstone.step * RARITY.rare.size * 1000) / 10}% power`);
  });
});

describe('items: drops', () => {
  it('rolls the rarest rarity first and goes down to nothing, never above what the level allows', () => {
    const g = game();
    const c = hero(g);
    // Level 1 (the Spire's first floor): only a common can drop.
    const low = rarityChances(c, 1, false, false);
    expect(low.map(([r]) => r)).toEqual([...RARITIES].reverse());
    for (const [r, p] of low) expect(p > 0, r).toBe(r === 'common');
    const deep = rarityChances(c, 60, false, false);
    for (const [, p] of deep) expect(p).toBeGreaterThan(0);
    // With every chance certain, the rarest is what drops.
    applyTuning(Object.fromEntries(RARITIES.map((r) => [`rarity.${r}.every`, 1e-9])));
    try {
      g.run!.floor = 0;
      const key = rollItem(g, g.run!, foe('slime', { tainted: false }));
      expect(parseItem(key!)!.rarity).toBe('common');
      g.run!.towerId = 'needle';
      g.run!.floor = 10;
      const deepKey = rollItem(g, g.run!, foe('glass'));
      expect(parseItem(deepKey!)!.rarity).toBe('legendary');
      expect(ITEM_DROPS.glass).toContain(parseItem(deepKey!)!.id);
      expect(g.run!.items).toEqual([key, deepKey]);
      expect(c.items.held[deepKey!]).toBe(1);
    } finally {
      resetTuning();
    }
  });

  it('is rare at the start: well under one kill in a thousand on the first floor', () => {
    const c = hero(game());
    const any = rarityChances(c, 1, false, false).reduce((n, [, p]) => n + p, 0);
    expect(any).toBeGreaterThan(0);
    expect(any).toBeLessThan(1 / 1000);
  });

  it('drops more often with luck, deeper, from elites and bosses, and while a Magpie’s Eye runs', () => {
    const g = game();
    const c = hero(g);
    const base = findFactor(c, 10, false, false);
    expect(findFactor(c, 20, false, false)).toBeGreaterThan(base);
    expect(findFactor(c, 10, true, false)).toBeGreaterThan(base);
    expect(findFactor(c, 10, false, true)).toBeGreaterThan(findFactor(c, 10, true, false));
    c.level = 30;
    c.points.luck = 10;
    const lucky = findFactor(c, 10, false, false);
    expect(lucky).toBeGreaterThan(base);
    c.items.held['magpie.rare'] = 1;
    expect(consumeItem(c, 'magpie.rare')).toBe(1);
    expect(findFactor(c, 10, false, false)).toBeCloseTo(lucky * (1 + ITEMS.magpie.step * RARITY.rare.size));
  });

  it('never moves the climb: a climber with other item dice climbs exactly the same', () => {
    const g = game();
    const other = structuredClone(g.save);
    other.chars.knight.items.seed ^= 0x5bd1e995;
    const a = simulate(g.save, { climbs: 3 });
    const b = simulate(other, { climbs: 3 });
    expect(b.depth).toEqual(a.depth);
    expect(b.xp).toEqual(a.xp);
    expect(b.mats).toEqual(a.mats);
  });

  it('counts what every kill could have dropped in a forecast, for time the game did not play', () => {
    const t = simulate(game().save, { climbs: 2 });
    const sum = Object.values(t.items ?? {}).reduce((a, b) => a + b, 0);
    expect(sum).toBeGreaterThan(0);
    expect(sum).toBeLessThan(1);
    for (const key of Object.keys(t.items ?? {})) expect(parseItem(key), key).not.toBeNull();
  });
});

describe('items: buffs', () => {
  it('opens a place at the start and more as towers are cleared, up to the most', () => {
    const g = game();
    const c = hero(g);
    expect(itemSlots(c)).toBe(1);
    clear(g, 2);
    expect(itemSlots(c)).toBe(2);
    clear(g, 5);
    expect(itemSlots(c)).toBe(ITEM_SLOTS_MAX);
  });

  it('uses an item from the bag for a timed buff, and more of it add their time', () => {
    const c = hero(game());
    c.items.held = { 'ember.common': 3, 'shell.common': 1 };
    expect(consumeProblem(c, 'whetstone.common')).toMatch(/do not have/);
    expect(consumeItem(c, 'ember.common')).toBe(1);
    expect(c.items.held['ember.common']).toBe(2);
    expect(buffLeft(c, 'ember')).toBe(itemLasts());
    expect(consumeItem(c, 'ember.common', 2)).toBe(2);
    expect(c.items.held['ember.common']).toBeUndefined();
    expect(buffLeft(c, 'ember')).toBe(3 * itemLasts());
    // One place at the start: a second item waits for it.
    expect(consumeProblem(c, 'shell.common')).toMatch(/Every place is taken/);
  });

  it('runs the rarest buff of an item first and keeps the others’ time for after', () => {
    const c = hero(game());
    c.items.held = { 'ember.common': 1, 'ember.rare': 1 };
    consumeItem(c, 'ember.common');
    consumeItem(c, 'ember.rare');
    expect(runningBuffs(c)).toEqual(['ember.rare']);
    tickBuffs(c, itemLasts() + 60);
    expect(runningBuffs(c)).toEqual(['ember.common']);
    expect(buffLeft(c, 'ember')).toBe(itemLasts() - 60);
    tickBuffs(c, itemLasts());
    expect(runningBuffs(c)).toEqual([]);
    expect(c.items.buffs).toEqual({});
  });

  it('keeps a buff going from the bag when set to', () => {
    const c = hero(game());
    c.items.held = { 'quill.common': 2, 'quill.uncommon': 1 };
    setAutoUse(c, 'quill', true);
    tickBuffs(c, 1);
    expect(runningBuffs(c)).toEqual(['quill.uncommon']);
    tickBuffs(c, 2.5 * itemLasts());
    expect(runningBuffs(c)).toEqual(['quill.common']);
    expect(c.items.held['quill.common']).toBeUndefined();
  });

  it('runs out as the climb runs, not at the gate', () => {
    const g = game();
    const c = hero(g);
    c.items.held = { 'ember.common': 1 };
    consumeItem(c, 'ember.common');
    for (let i = 0; i < 100; i++) step(g, 0.1);
    expect(buffLeft(c, 'ember')).toBeCloseTo(itemLasts() - 10, 3);
  });

  it('adds a running stat buff to the stats, and takes it away when it runs out', () => {
    const c = hero(game());
    const before = heroStats(c).maxHp;
    c.items.held['ember.epic'] = 1;
    consumeItem(c, 'ember.epic');
    expect(heroStats(c).maxHp / before).toBeCloseTo(1 + itemBonus(c, 'health'), 2);
    tickBuffs(c, itemLasts());
    expect(heroStats(c).maxHp).toBe(before);
  });

  it('adds to experience while a Scholar’s Quill runs', () => {
    const g = game();
    const c = hero(g);
    const plain = gainXp(g, g.run!, 1000);
    c.items.held['quill.legendary'] = 1;
    consumeItem(c, 'quill.legendary');
    expect(gainXp(g, g.run!, 1000)).toBe(Math.round(1000 * (1 + ITEMS.quill.step * RARITY.legendary.size)));
    expect(plain).toBe(1000);
  });
});

describe('items: the rift', () => {
  it('now and then craves an item from the bag, and feeding it fills the gauge', () => {
    const c = hero(game());
    applyTuning({ ITEM_CRAVE: 1 });
    try {
      c.items.held = { 'shell.rare': 1 };
      consumeItem(c, 'shell.rare');
      // Used up: nothing in the bag to spare.
      expect(newCraving(c)).toBeNull();
      c.items.held['shell.rare'] = 2;
      const k = newCraving(c)!;
      expect(cravedItem(k.id)).toBe('shell.rare');
      expect(k.fill).toBe(RARITY.rare.fill);
      c.rift.cravings = [k];
      expect(cravingProblem(c, 0)).toBeNull();
      const gauge = c.rift.gauge;
      expect(feedCraving(c, 0)).toBe(1);
      expect(c.rift.gauge).toBe(gauge + RARITY.rare.fill);
      expect(c.items.held['shell.rare']).toBe(1);
      expect(spareItems(c)).toEqual({ 'shell.rare': 1 });
    } finally {
      resetTuning();
    }
  });

  it('craves no item when none is spare, as before items', () => {
    const c = hero(game());
    applyTuning({ ITEM_CRAVE: 1 });
    try {
      c.mats = {};
      expect(newCraving(c)).toBeNull();
    } finally {
      resetTuning();
    }
  });
});

describe('items: saves', () => {
  it('gives a save from before items none, and puts right a broken one', () => {
    const g = game();
    const raw = JSON.parse(JSON.stringify(g.save));
    raw.version = 19;
    delete raw.chars.knight.items;
    const old = migrateSave(raw)!;
    expect(old.version).toBe(SAVE_VERSION);
    expect(old.chars.knight.items.held).toEqual({});
    expect(old.chars.knight.items.buffs).toEqual({});
    expect(old.chars.knight.items.auto).toEqual([]);

    const broken = JSON.parse(JSON.stringify(g.save));
    broken.chars.knight.items = { held: { 'ember.rare': 2, 'ember.common': 1, 'sword.rare': 3, 'shell.epic': -1 }, buffs: { 'ember.rare': 90, 'sword.rare': 5, 'shell.epic': -3 }, auto: ['ember', 'sword', 7], seed: 'x' };
    const fixed = migrateSave(broken)!.chars.knight.items;
    expect(fixed.held).toEqual({ 'ember.rare': 2, 'ember.common': 1 });
    expect(fixed.buffs).toEqual({ 'ember.rare': 90 });
    expect(fixed.auto).toEqual(['ember']);
    expect(Number.isInteger(fixed.seed)).toBe(true);
  });
});
