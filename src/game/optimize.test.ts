import { describe, expect, it } from 'vitest';
import type { Tally } from './forecast';
import { everySplit, meditateNow, meditationProblem, quarterSplits, searchIds, searchPoints } from './optimize';
import { boonAt } from './sim';
import type { Points } from './optimize';
import { chooseClass, enterTower, hero, newGame } from './sim';
import type { Game } from './types';
import { POINT_IDS, STAT_IDS } from './types';

const sum = (p: Points) => POINT_IDS.reduce((n, s) => n + p[s], 0);

/** Climbs that all end at exactly `depth`, as many as were asked for. */
function tallyAt(depth: number, climbs: number): Tally {
  return { towerId: 'crooked', climbs, clears: 0, depth: [depth * climbs, depth * depth * climbs], seconds: [climbs, climbs], gold: [0, 0], xp: [0, 0], elapsed: climbs, ends: [climbs], mats: {} };
}

/** Run the search against a made-up tower where a split's depth is `score(points)`, with no luck at all. */
function searchOn(budget: number, start: Points, score: (p: Points) => number) {
  const search = searchPoints(budget, start);
  let played = 0;
  let step = search.next([]);
  while (!step.done) {
    played += step.value.wants.reduce((n, w) => n + w.climbs, 0);
    step = search.next(step.value.wants.map((w) => tallyAt(score(w.points), w.climbs)));
  }
  return { ...step.value, played };
}

function atGate(level: number): Game {
  const g = newGame(7);
  chooseClass(g, 'knight');
  enterTower(g);
  hero(g).level = level;
  return g;
}

describe('point search', () => {
  it('with the experience goal, looks for the most experience a minute, not the deepest climb', () => {
    // A wall: piling into armor goes deeper, and power kills faster, which earns more a minute.
    const tally = (p: Points, climbs: number): Tally => {
      const t = tallyAt(3 + p.armor / 10, climbs);
      return { ...t, xp: [(100 + 10 * p.power) * climbs, 0], elapsed: 60 * climbs };
    };
    const run = (goal?: 'xp') => {
      const search = searchPoints(40, { health: 10, armor: 10, power: 10, speed: 10, wisdom: 0, luck: 0 }, goal ? { goal } : {});
      let step = search.next([]);
      while (!step.done) step = search.next(step.value.wants.map((w) => tally(w.points, w.climbs)));
      return step.value;
    };
    expect(run().points.armor).toBe(40);
    const xp = run('xp');
    expect(xp.points.power).toBe(40);
    expect(xp.better).toBe(true);
    expect(xp.best.xpPerMinute).toBeCloseTo(500);
  });

  it('with the experience goal, weighs wisdom and stops well short of every point in it', () => {
    // Power earns 10 a minute a point; wisdom multiplies it, less for each point (the game's own curve).
    const tally = (p: Points, climbs: number): Tally => ({ ...tallyAt(3, climbs), xp: [(100 + 10 * p.power) * (1 + boonAt('wisdom', p.wisdom, 40)) * climbs, 0], elapsed: 60 * climbs });
    const search = searchPoints(40, { health: 10, armor: 10, power: 10, speed: 10, wisdom: 0, luck: 0 }, { goal: 'xp' });
    let step = search.next([]);
    while (!step.done) {
      // Luck does nothing for experience, so the search never tries it.
      expect(step.value.wants.every((w) => w.points.luck === 0)).toBe(true);
      step = search.next(step.value.wants.map((w) => tally(w.points, w.climbs)));
    }
    expect(step.value.points.wisdom).toBeGreaterThan(0);
    expect(step.value.points.wisdom).toBeLessThan(14);
    expect(step.value.points.power + step.value.points.wisdom).toBe(40);
  });

  it('moves the goal’s own boon only: wisdom for experience, luck for gold, neither for depth', () => {
    expect(searchIds('depth')).toEqual(STAT_IDS);
    expect(searchIds('xp')).toContain('wisdom');
    expect(searchIds('xp')).not.toContain('luck');
    expect(searchIds('gold')).toContain('luck');
    expect(quarterSplits(40, searchIds('gold'))).toHaveLength(70);
    expect(quarterSplits(41, searchIds('gold')).every((p) => sum(p) === 41 && p.wisdom === 0)).toBe(true);
  });

  it('lists every split, and the splits in quarters, of a budget', () => {
    expect(everySplit(3)).toHaveLength(20);
    expect(everySplit(3).every((p) => sum(p) === 3)).toBe(true);
    expect(quarterSplits(40)).toHaveLength(35);
    expect(quarterSplits(41).every((p) => sum(p) === 41)).toBe(true);
    // A small budget rounds some quarters together.
    expect(quarterSplits(2).length).toBeLessThan(35);
  });

  it('walks to the best split far from any quarter', () => {
    // A smooth hill whose top (7 / 23 / 31 / 19) sits between the quarters of 80 points.
    const peak: Points = { health: 7, armor: 23, power: 31, speed: 19, wisdom: 0, luck: 0 };
    const score = (p: Points) => 30 - STAT_IDS.reduce((n, s) => n + ((p[s] - peak[s]) / 10) ** 2, 0);
    const even: Points = { health: 20, armor: 20, power: 20, speed: 20, wisdom: 0, luck: 0 };
    const r = searchOn(80, even, score);
    expect(r.points).toEqual(peak);
    expect(r.better).toBe(true);
    expect(r.best.depth).toBeCloseTo(30);
    expect(r.start.depth).toBeLessThan(r.best.depth);
    // Thousands of climbs, not the hundred thousand it would take to try all 91,881 splits.
    expect(r.played).toBeLessThan(6000);
    expect(r.tried).toBeLessThan(400);
  });

  it('tries every split when there are only a few', () => {
    const score = (p: Points) => p.power * 2 + p.health;
    const r = searchOn(3, { health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 }, score);
    expect(r.tried).toBe(20);
    expect(r.points).toEqual({ health: 0, armor: 0, power: 3, speed: 0, wisdom: 0, luck: 0 });
  });

  it('leaves a split be when nothing beats it', () => {
    const flat = () => 12;
    const start: Points = { health: 5, armor: 5, power: 10, speed: 0, wisdom: 0, luck: 0 };
    const r = searchOn(20, start, flat);
    expect(r.points).toEqual(start);
    expect(r.better).toBe(false);
  });

  it('spends every point of a real climber and gets further than none spent', () => {
    const g = atGate(3);
    const c = hero(g);
    const r = meditateNow(g.save, 'crooked', { points: { ...c.points } });
    expect(sum(r.points)).toBe(2);
    expect(r.best.depth).toBeGreaterThan(r.start.depth);
    // The same save always gets the same answer: all the luck is in the fixed climbs.
    expect(meditateNow(g.save, 'crooked', { points: { ...c.points } })).toEqual(r);
  }, 90_000);

  it('is free, and only at the gate with points to weigh', () => {
    const g = atGate(1);
    g.save.gold = 0;
    expect(meditationProblem(g)).toMatch(/no points/);
    hero(g).level = 10;
    expect(meditationProblem(g)).toBeNull();
    g.run!.phase = 'fight';
    expect(meditationProblem(g)).toMatch(/at the gate/);
  });

  it('says why each build is played', () => {
    const search = searchPoints(40, { health: 10, armor: 10, power: 10, speed: 10, wisdom: 0, luck: 0 });
    const kinds = new Set<string>();
    let step = search.next([]);
    while (!step.done) {
      for (const w of step.value.wants) kinds.add(w.why.kind);
      step = search.next(step.value.wants.map((w) => tallyAt(w.points.power, w.climbs)));
    }
    expect([...kinds].sort()).toEqual(['close', 'final', 'move', 'scan', 'start']);
  });
});
