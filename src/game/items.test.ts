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
  spareItems,
  takeOff,
  wear,
  wearProblem,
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

  it('drops more often with luck, deeper, from elites and bosses, and with a Magpie’s Eye worn', () => {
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
    expect(wear(c, 'magpie.rare')).toBe(true);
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

describe('items: wearing', () => {
  it('opens a place at the start and more as towers are cleared, up to the most', () => {
    const g = game();
    const c = hero(g);
    expect(itemSlots(c)).toBe(1);
    clear(g, 2);
    expect(itemSlots(c)).toBe(2);
    clear(g, 5);
    expect(itemSlots(c)).toBe(ITEM_SLOTS_MAX);
  });

  it('wears one of each item, a rarer one in its place, and only as many as there are places', () => {
    const c = hero(game());
    c.items.held = { 'ember.common': 2, 'ember.rare': 1, 'shell.common': 1 };
    expect(wearProblem(c, 'whetstone.common')).toMatch(/do not have/);
    expect(wear(c, 'ember.common')).toBe(true);
    expect(wearProblem(c, 'ember.common')).toMatch(/wearing/);
    expect(wear(c, 'ember.rare')).toBe(true);
    expect(c.items.worn).toEqual(['ember.rare']);
    expect(wearProblem(c, 'shell.common')).toMatch(/take one off/);
    expect(takeOff(c, 'ember.rare')).toBe(true);
    expect(wear(c, 'shell.common')).toBe(true);
    expect(spareItems(c)).toEqual({ 'ember.common': 2, 'ember.rare': 1 });
  });

  it('adds a worn stat item to the stats, and takes it away again', () => {
    const c = hero(game());
    const before = heroStats(c).maxHp;
    c.items.held['ember.epic'] = 1;
    wear(c, 'ember.epic');
    const worn = heroStats(c).maxHp;
    expect(worn / before).toBeCloseTo(1 + itemBonus(c, 'health'), 2);
    takeOff(c, 'ember.epic');
    expect(heroStats(c).maxHp).toBe(before);
  });

  it('adds to experience with a Scholar’s Quill worn', () => {
    const g = game();
    const c = hero(g);
    const plain = gainXp(g, g.run!, 1000);
    c.items.held['quill.legendary'] = 1;
    wear(c, 'quill.legendary');
    expect(gainXp(g, g.run!, 1000)).toBe(Math.round(1000 * (1 + ITEMS.quill.step * RARITY.legendary.size)));
    expect(plain).toBe(1000);
  });
});

describe('items: the rift', () => {
  it('now and then craves a spare item, never a worn one, and feeding it fills the gauge', () => {
    const c = hero(game());
    applyTuning({ ITEM_CRAVE: 1 });
    try {
      c.items.held = { 'shell.rare': 1 };
      wear(c, 'shell.rare');
      // Worn and the only one: nothing to spare.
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
      expect(c.items.worn).toEqual(['shell.rare']);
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
    expect(old.chars.knight.items.worn).toEqual([]);

    const broken = JSON.parse(JSON.stringify(g.save));
    broken.chars.knight.items = { held: { 'ember.rare': 2, 'ember.common': 1, 'sword.rare': 3, 'shell.epic': -1 }, worn: ['ember.rare', 'ember.common', 'shell.epic', 7], seed: 'x' };
    const fixed = migrateSave(broken)!.chars.knight.items;
    expect(fixed.held).toEqual({ 'ember.rare': 2, 'ember.common': 1 });
    expect(fixed.worn).toEqual(['ember.rare']);
    expect(Number.isInteger(fixed.seed)).toBe(true);
  });

  it('keeps no more worn than the places the towers cleared give', () => {
    const g = game();
    const raw = JSON.parse(JSON.stringify(g.save));
    raw.chars.knight.items = { held: { 'ember.rare': 1, 'shell.rare': 1, 'quill.rare': 1 }, worn: ['ember.rare', 'shell.rare', 'quill.rare'], seed: 3 };
    expect(migrateSave(raw)!.chars.knight.items.worn).toEqual(['ember.rare']);
  });
});
