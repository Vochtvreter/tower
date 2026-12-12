import { describe, expect, it } from 'vitest';
import { LEVEL_CAP, MOON_XP_STEP, XP_CURVE_BASE, XP_CURVE_POWER, xpToNext, KNOW_SHELF, MASTERY_FIRST, MASTERY_STEP, POTIONS, POTION_SECONDS, REWIND_DROPS, SET_ONE_ORDER, SET_TWO_ORDER, SUMMIT, TOWER_ORDER } from './data';
import { alchemyOpen, brew, brewProblem, condense, condenseProblem, drink, enterTower, hero, heroStats, knowPrice, masteryOf, migrateSave, newGame, potionPowers, rewinding, setKeep, step, tickPotions, beginClimb } from './sim';
import { payAbsence } from './absence';
import type { Game } from './types';

/** A knight who has cleared the first tower and reached the second, with plenty to spend. */
function alchemist(seed = 5): Game {
  const g = newGame(seed);
  g.save.classId = 'knight';
  const c = hero(g);
  c.towers[TOWER_ORDER[0]] = { ...c.towers[TOWER_ORDER[0]], best: 5, cleared: true };
  c.towers[TOWER_ORDER[1]] = { ...c.towers[TOWER_ORDER[1]], best: 3 };
  c.level = 12;
  c.xp = 1e9;
  c.gold = 1e9;
  c.mats = { hide: 500, fang: 500 };
  return g;
}

describe('the alchemist', () => {
  it('opens with the first clear, and prices knowledge from the climber’s frontier', () => {
    const g = newGame(1);
    g.save.classId = 'knight';
    const c = hero(g);
    expect(alchemyOpen(c)).toBe(false);
    expect(condenseProblem(c)).toMatch(/first tower/);
    const a = alchemist();
    const near = knowPrice(hero(a));
    hero(a).towers[TOWER_ORDER[1]].best = 9;
    const far = knowPrice(hero(a));
    expect(far.xp).toBeGreaterThan(near.xp);
    expect(far.gold).toBeGreaterThan(near.gold);
  });

  it('condenses experience and gold into knowledge, up to the shelf', () => {
    const g = alchemist();
    const c = hero(g);
    const p = knowPrice(c);
    expect(condense(c, 3)).toBe(true);
    expect(c.alchemy!.know).toBe(3);
    expect(c.xp).toBe(1e9 - 3 * p.xp);
    expect(c.gold).toBe(1e9 - 3 * p.gold);
    expect(condense(c, KNOW_SHELF)).toBe(false);
    c.xp = p.xp - 1;
    expect(condenseProblem(c)).toMatch(/experience/);
  });

  it('brews only recipes whose tower was reached, from knowledge and the tower’s material', () => {
    const g = alchemist();
    const c = hero(g);
    expect(brewProblem(c, 'vigor')).toMatch(/knowledge/);
    condense(c, 5);
    expect(brewProblem(c, 'shell')).toMatch(/Known once/);
    const hide = c.mats.hide;
    expect(brew(c, 'vigor')).toBe(true);
    expect(c.mats.hide).toBe(hide - POTIONS.vigor.n);
    expect(c.alchemy!.shelf.vigor).toBe(1);
    expect(c.alchemy!.know).toBe(4);
  });

  it('makes the climber stronger while a potion works, and not after', () => {
    const g = alchemist();
    const c = hero(g);
    condense(c, 2);
    brew(c, 'vigor');
    brew(c, 'fury');
    const before = heroStats(c);
    drink(c, 'vigor');
    drink(c, 'fury');
    const during = heroStats(c);
    expect(during.maxHp).toBeGreaterThan(before.maxHp * (1 + POTIONS.vigor.share) - 2);
    expect(during.power).toBeGreaterThan(before.power);
    tickPotions(c, POTION_SECONDS + 1);
    expect(potionPowers(c).health).toBe(0);
    expect(heroStats(c).maxHp).toBe(before.maxHp);
  });

  it('runs only while the climber climbs, and drinks the next when kept up', () => {
    const g = alchemist();
    const c = hero(g);
    condense(c, 3);
    brew(c, 'vigor');
    brew(c, 'vigor');
    setKeep(c, 'vigor', true);
    expect(c.alchemy!.active.vigor).toBe(POTION_SECONDS);
    expect(c.alchemy!.shelf.vigor).toBe(1);
    enterTower(g);
    // At the gate nothing runs.
    for (let i = 0; i < 100; i++) step(g, 0.1);
    beginClimb(g);
    const left = c.alchemy!.active.vigor;
    for (let i = 0; i < 50; i++) step(g, 0.1);
    expect(c.alchemy!.active.vigor).toBeLessThan(left);
    tickPotions(c, POTION_SECONDS);
    expect(c.alchemy!.shelf.vigor).toBe(0);
    expect(c.alchemy!.active.vigor).toBeGreaterThan(0);
  });

  it('masters a recipe by brewing it, a step at a time', () => {
    const g = alchemist();
    const c = hero(g);
    c.mats.hide = 1e6;
    expect(masteryOf(c, 'vigor')).toBe(0);
    for (let i = 0; i < MASTERY_FIRST; i++) {
      condense(c, 1);
      brew(c, 'vigor');
    }
    expect(masteryOf(c, 'vigor')).toBe(1);
    drink(c, 'vigor');
    expect(potionPowers(c).health).toBeCloseTo(POTIONS.vigor.share * (1 + MASTERY_STEP), 6);
  });

  it('keeps its alchemy through a save, and puts a broken one right', () => {
    const g = alchemist();
    const c = hero(g);
    condense(c, 2);
    brew(c, 'vigor');
    const json = JSON.parse(JSON.stringify(g.save));
    json.chars.knight.alchemy.shelf.vigor = -4;
    json.chars.knight.alchemy.shelf.nonsense = 3;
    json.chars.knight.alchemy.know = 'lots';
    const save = migrateSave(json)!;
    expect(save.chars.knight.alchemy!.shelf).toEqual({});
    expect(save.chars.knight.alchemy!.know).toBe(0);
    expect(save.chars.knight.alchemy!.brewed.vigor).toBe(1);
  });

  it('pays time away with the potions for the share of it they cover, and spends them', () => {
    const g = alchemist(9);
    const c = hero(g);
    g.save.autoClimb = true;
    g.save.runCount = 1;
    enterTower(g, TOWER_ORDER[0]);
    condense(c, 2);
    brew(c, 'vigor');
    drink(c, 'vigor');
    const pay = payAbsence(g, 0, 4 * 3600);
    expect(pay).not.toBeNull();
    expect(c.alchemy!.active.vigor ?? 0).toBe(0);
  });
});

describe('the step between the sets', () => {
  it('prices every level past the first set\'s cap at MOON_XP_STEP times the curve', () => {
    const plain = (level: number) => Math.round(XP_CURVE_BASE * Math.pow(level, XP_CURVE_POWER));
    expect(xpToNext(LEVEL_CAP - 1)).toBe(plain(LEVEL_CAP - 1));
    expect(xpToNext(LEVEL_CAP) / plain(LEVEL_CAP)).toBeCloseTo(MOON_XP_STEP, 5);
    expect(MOON_XP_STEP).toBeGreaterThan(1);
  });
});

describe('going back in time', () => {
  it('rewinds a warp spent in the first set under the moon, and nowhere else', () => {
    const g = alchemist();
    const c = hero(g);
    c.rift.running = 100;
    g.save.speed = 4;
    expect(rewinding(g.save, c, SET_ONE_ORDER[0])).toBe(false);
    c.towers[SUMMIT.id] = { ...c.towers[SUMMIT.id], cleared: true };
    expect(rewinding(g.save, c, SET_ONE_ORDER[0])).toBe(true);
    expect(rewinding(g.save, c, SET_TWO_ORDER[0])).toBe(false);
    g.save.speed = 1;
    expect(rewinding(g.save, c, SET_ONE_ORDER[0])).toBe(false);
    expect(REWIND_DROPS).toBeGreaterThan(1);
  });
});
