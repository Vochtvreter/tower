import { describe, expect, it } from 'vitest';
import { BACKPACK_SIZE, blockShare, skillSlots } from './data';
import { allocate, chooseClass, equipItem, hero, heroStats, newGame, sellItem, startRun, step, toggleSkill, unequipSlot, unspentPoints, upgradeCost, upgradeItem } from './sim';
import type { Game } from './types';

function fresh(classId: 'knight' | 'spellwright' = 'knight', seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  startRun(g);
  return g;
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 3600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

describe('armor', () => {
  it('blocks a growing share of each hit, never all of it', () => {
    expect(blockShare(0)).toBe(0);
    expect(blockShare(32)).toBeCloseTo(0.2424, 3);
    expect(blockShare(100)).toBe(0.5);
    expect(blockShare(10_000)).toBeLessThan(1);
  });
});

describe('a climb', () => {
  it('starts at the gate with full health and walks into the tower', () => {
    const g = fresh();
    expect(g.run!.floor).toBe(0);
    expect(g.run!.room).toBe(0);
    expect(g.run!.phase).toBe('intro');
    expect(g.run!.hp).toBe(heroStats(hero(g)).maxHp);
    runUntil(g, (x) => x.run!.phase === 'fight');
    expect(g.run!.room).toBe(1);
    expect(g.run!.enemy).not.toBeNull();
  });

  it('ends in defeat at 0 health, then sends the climber back to the gate with everything kept', () => {
    const g = fresh();
    runUntil(g, (x) => x.run!.phase === 'dead');
    const run = g.run!;
    expect(run.phase).toBe('dead');
    expect(run.hp).toBe(0);
    expect(run.lastHit).not.toBeNull();
    expect(g.save.towers.crooked.lastDeath).toEqual({ floor: run.floor, room: run.room });

    const c = hero(g);
    const kept = { level: c.level, xp: c.xp, gold: g.save.gold, items: g.save.backpack.length, runs: g.save.runCount };
    expect(kept.level).toBeGreaterThan(1);
    expect(kept.gold).toBeGreaterThan(0);

    runUntil(g, (x) => x.run!.phase !== 'dead');
    expect(g.save.runCount).toBe(kept.runs + 1);
    expect(g.run!.floor).toBe(0);
    expect(g.run!.room).toBe(0);
    expect(g.run!.hp).toBe(heroStats(c).maxHp);
    expect(c.level).toBe(kept.level);
    expect(c.xp).toBe(kept.xp);
    expect(g.save.gold).toBe(kept.gold);
    expect(g.save.backpack.length).toBe(kept.items);
  });

  it('is deterministic for a given seed', () => {
    const a = fresh('spellwright', 7);
    const b = fresh('spellwright', 7);
    runUntil(a, (x) => x.run!.phase === 'dead');
    runUntil(b, (x) => x.run!.phase === 'dead');
    expect(a.run!.time).toBe(b.run!.time);
    expect(a.save.gold).toBe(b.save.gold);
  });
});

describe('building a character', () => {
  it('spends and refunds stat points', () => {
    const g = fresh();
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
    expect(unspentPoints(c)).toBe(4);
    expect(allocate(g, 'health', -1)).toBe(true);
    expect(allocate(g, 'speed', -1)).toBe(false);
    expect(unspentPoints(c)).toBe(5);
  });

  it('only lets a class wear its own gear, and swaps with the backpack', () => {
    const g = fresh('knight');
    const c = hero(g);
    g.save.backpack.push({ id: 500, base: 'grimoire', rarity: 'rare', level: 5 }, { id: 501, base: 'sword', rarity: 'rare', level: 5 });
    expect(equipItem(g, 500)).toBe(false);
    const power = heroStats(c).power;
    expect(equipItem(g, 501)).toBe(true);
    expect(heroStats(c).power).toBeGreaterThan(power);
    expect(c.equipment.weapon!.id).toBe(501);
    expect(g.save.backpack.some((i) => i.base === 'sword' && i.id !== 501)).toBe(true);
    expect(unequipSlot(g, 'weapon')).toBe(true);
    expect(c.equipment.weapon).toBeUndefined();
    expect(g.save.backpack.length).toBeLessThanOrEqual(BACKPACK_SIZE);
  });

  it('sells and upgrades items for gold', () => {
    const g = fresh();
    const c = hero(g);
    const sword = c.equipment.weapon!;
    expect(upgradeItem(g, sword.id)).toBe(false);
    g.save.gold = upgradeCost(sword);
    expect(upgradeItem(g, sword.id)).toBe(true);
    expect(sword.level).toBe(2);
    expect(g.save.gold).toBe(0);
    g.save.backpack.push({ id: 600, base: 'band', rarity: 'common', level: 1 });
    expect(sellItem(g, 600)).toBe(true);
    expect(g.save.gold).toBeGreaterThan(0);
  });

  it('limits equipped skills to the unlocked slots', () => {
    const g = fresh();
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
