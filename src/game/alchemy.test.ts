import { describe, expect, it } from 'vitest';
import { SCALAR_DIALS, LEVEL_CAP, MOON_XP_STEP, XP_CURVE_BASE, XP_CURVE_POWER, xpToNext, BREW_QUEUE, KNOW_SHELF, MASTERY_FIRST, MASTERY_STEP, POTIONS, POTION_SECONDS, REWIND_DROPS, SET_ONE_ORDER, SET_TWO_ORDER, SUMMIT, TOWER_ORDER } from './data';
import { alchemyOf, discoveries, research, researchProblem, researchSeconds, tickResearch, repairAlchemy, alchemyOpen, condenseLeft, condenseSeconds, condensing, tickCondense, brew, brewProblem, brewSeconds, brewing, stillLeft, tickBrews, condense, condenseProblem, drink, enterTower, hero, heroStats, knowPrice, masteryOf, migrateSave, newGame, potionPowers, rewinding, setKeep, step, tickPotions, beginClimb } from './sim';
import { payAbsence } from './absence';
import { gainXp } from './run';
import type { Character, Game } from './types';
import type { PotionId } from './data';

/** Condense `n` knowledge and wait for it. */
function known(c: Character, n: number): boolean {
  const ok = condense(c, n);
  tickCondense(c, n * condenseSeconds());
  return ok;
}

/** Brew one and wait for the still to finish it. */
function made(c: Character, id: PotionId): boolean {
  const ok = brew(c, id);
  tickBrews(c, brewSeconds());
  return ok;
}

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
  // The book holds the recipes of the towers reached (research is tested on its own).
  alchemyOf(c).known = ['vigor', 'fury'];
  return g;
}

describe('the recipe book', () => {
  it('starts empty, and research finds every recipe made only of the materials studied together', () => {
    const g = newGame(3);
    g.save.classId = 'knight';
    const c = hero(g);
    c.towers[TOWER_ORDER[0]] = { ...c.towers[TOWER_ORDER[0]], best: 5, cleared: true };
    c.mats = { hide: 30, wick: 30, gel: 30, iron: 30, lantern: 30 };
    expect(alchemyOf(c).known).toEqual([]);
    expect(researchProblem(c, ['lantern'])).toMatch(/reagent/);
    expect(researchProblem(c, ['hide', 'wick', 'gel', 'iron'])).toMatch(/at most/);
    expect(research(c, ['hide', 'wick', 'gel'])).toBe(true);
    expect(c.mats).toMatchObject({ hide: 20, wick: 20, gel: 20 });
    expect(researchProblem(c, ['iron'])).toMatch(/already/);
    tickResearch(c, researchSeconds(3) - 1);
    expect(c.alchemy!.known).toEqual([]);
    tickResearch(c, 1);
    // Hide alone makes Vigor; wick and gel together make Plenty.
    expect(c.alchemy!.known!.sort()).toEqual(['plenty', 'vigor']);
    expect(c.alchemy!.found!.sort()).toEqual(['plenty', 'vigor']);
    // One of a pair alone finds nothing, and the batch is spent all the same.
    expect(discoveries([], ['wick'])).toEqual([]);
    research(c, ['iron']);
    tickResearch(c, researchSeconds(1));
    expect(c.alchemy!.found).toEqual([]);
    expect(c.mats.iron).toBe(20);
  });

  it('keeps the recipes an old save could brew, and adds none it could not', () => {
    const g = newGame(4);
    g.save.classId = 'knight';
    const c = hero(g);
    c.towers[TOWER_ORDER[0]] = { ...c.towers[TOWER_ORDER[0]], best: 5, cleared: true };
    c.towers[TOWER_ORDER[1]] = { ...c.towers[TOWER_ORDER[1]], best: 2 };
    c.alchemy = { know: 2, shelf: { vigor: 1 }, active: {}, keep: {}, brewed: { vigor: 3 }, still: [], rev: 0 };
    repairAlchemy(c);
    expect(c.alchemy!.known).toEqual(['vigor', 'fury']);
    // A climber who never used the alchemist starts with an empty book.
    const fresh = hero(newGame(5));
    fresh.alchemy = alchemyOf({ ...fresh, alchemy: undefined } as typeof fresh);
    expect(fresh.alchemy.known).toEqual([]);
  });

  it('brews the drinks of what a climb brings: experience, gold and drops', () => {
    const g = alchemist();
    const c = hero(g);
    c.alchemy!.known = ['sage', 'gilt', 'plenty'];
    c.mats = { pearl: 10, stormgel: 10, scarab: 20, linen: 20, wick: 10, gel: 10 };
    known(c, 3);
    made(c, 'sage');
    made(c, 'gilt');
    made(c, 'plenty');
    const stats = heroStats(c);
    drink(c, 'sage');
    drink(c, 'gilt');
    drink(c, 'plenty');
    expect(potionPowers(c)).toMatchObject({ xp: POTIONS.sage.share, gold: POTIONS.gilt.share, drops: POTIONS.plenty.share });
    // They strengthen what the climb brings, not the climber.
    expect(heroStats(c)).toEqual(stats);
    enterTower(g);
    beginClimb(g);
    expect(gainXp(g, g.run!, 1000)).toBe(Math.round(1000 * (1 + POTIONS.sage.share)));
  });
});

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
    // Paid now, held once condensed: 20 minutes each, one at a time.
    expect(c.alchemy!.know).toBe(0);
    expect(condensing(c)).toBe(3);
    expect(condenseSeconds()).toBe(20 * 60);
    expect(condenseLeft(c)).toBe(3 * condenseSeconds());
    tickCondense(c, condenseSeconds() + 1);
    expect(c.alchemy!.know).toBe(1);
    expect(condenseLeft(c)).toBe(2 * condenseSeconds() - 1);
    tickCondense(c, 10 * condenseSeconds());
    expect(c.alchemy!.know).toBe(3);
    expect(condensing(c)).toBe(0);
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
    known(c, 5);
    expect(brewProblem(c, 'shell')).toMatch(/book/);
    const hide = c.mats.hide;
    expect(brew(c, 'vigor')).toBe(true);
    expect(c.mats.hide).toBe(hide - POTIONS.vigor.mats.hide);
    expect(c.alchemy!.know).toBe(4);
    // Paid now, on the shelf once brewed.
    expect(c.alchemy!.shelf.vigor ?? 0).toBe(0);
    expect(brewing(c, 'vigor')).toBe(1);
    tickBrews(c, brewSeconds());
    expect(c.alchemy!.shelf.vigor).toBe(1);
    expect(brewing(c)).toBe(0);
  });

  it('brews one at a time, in order, for a good while each', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 4);
    brew(c, 'vigor');
    brew(c, 'fury');
    brew(c, 'vigor');
    expect(brewSeconds()).toBeGreaterThanOrEqual(15 * 60);
    expect(stillLeft(c)).toBeCloseTo(3 * brewSeconds(), 6);
    tickBrews(c, brewSeconds() - 1);
    expect(c.alchemy!.shelf.vigor ?? 0).toBe(0);
    tickBrews(c, 2);
    expect(c.alchemy!.shelf.vigor).toBe(1);
    expect(c.alchemy!.still.map((b) => b.id)).toEqual(['fury', 'vigor']);
    expect(c.alchemy!.brewed.vigor).toBe(1);
    // A long stretch finishes the rest at once.
    tickBrews(c, 10 * brewSeconds());
    expect(c.alchemy!.shelf).toEqual({ vigor: 2, fury: 1 });
    expect(brewing(c)).toBe(0);
  });

  it('makes several at once with more stills (an upgrade to come)', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 3);
    SCALAR_DIALS.BREW_STILLS.set(2);
    try {
      brew(c, 'vigor');
      brew(c, 'fury');
      brew(c, 'vigor');
      expect(stillLeft(c)).toBeCloseTo(2 * brewSeconds(), 6);
      tickBrews(c, brewSeconds());
      expect(c.alchemy!.shelf).toEqual({ vigor: 1, fury: 1 });
      tickBrews(c, brewSeconds());
      expect(c.alchemy!.shelf.vigor).toBe(2);
    } finally {
      SCALAR_DIALS.BREW_STILLS.set(1);
    }
  });

  it('brews on at the gate, and counts what is brewing against the shelf and the still', () => {
    const g = alchemist();
    const c = hero(g);
    c.mats.hide = 1e6;
    known(c, KNOW_SHELF);
    enterTower(g);
    brew(c, 'vigor');
    for (let i = 0; i < 20; i++) step(g, 0.5);
    expect(c.alchemy!.still[0].left).toBeCloseTo(brewSeconds() - 10, 6);
    let n = 1;
    while (brew(c, 'vigor')) n++;
    expect(n).toBe(Math.min(BREW_QUEUE, 24));
    expect(brewProblem(c, 'vigor')).toMatch(/shelf|still/);
  });

  it('condenses on at the gate and through time away, and counts what is condensing against the shelf', () => {
    const g = alchemist(9);
    const c = hero(g);
    // A climber who has not set out waits at the gate, and is paid no climbs for time away.
    g.save.runCount = 0;
    enterTower(g);
    g.run!.timer = 1e9;
    condense(c, 2);
    for (let i = 0; i < 20; i++) step(g, 0.5);
    expect(c.alchemy!.condenseLeft).toBeCloseTo(condenseSeconds() - 10, 6);
    expect(condense(c, KNOW_SHELF - 1)).toBe(false);
    expect(payAbsence(g, 0, 2 * condenseSeconds())).toBeNull();
    expect(c.alchemy!.know).toBe(2);
  });

  it('brews through time away, climbing or not', () => {
    const g = alchemist(9);
    const c = hero(g);
    g.save.runCount = 0;
    known(c, 2);
    brew(c, 'vigor');
    brew(c, 'vigor');
    expect(payAbsence(g, 0, 3 * brewSeconds())).toBeNull();
    expect(c.alchemy!.shelf.vigor).toBe(2);
  });

  it('makes the climber stronger while a potion works, and not after', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 2);
    made(c, 'vigor');
    made(c, 'fury');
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
    known(c, 3);
    made(c, 'vigor');
    made(c, 'vigor');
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
      known(c, 1);
      made(c, 'vigor');
    }
    expect(masteryOf(c, 'vigor')).toBe(1);
    drink(c, 'vigor');
    expect(potionPowers(c).health).toBeCloseTo(POTIONS.vigor.share * (1 + MASTERY_STEP), 6);
  });

  it('keeps its alchemy through a save, and puts a broken one right', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 2);
    made(c, 'vigor');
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
    g.save.runCount = 1;
    enterTower(g, TOWER_ORDER[0]);
    known(c, 2);
    made(c, 'vigor');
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
