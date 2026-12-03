import { describe, expect, it } from 'vitest';
import { POINT_SEARCH_COST } from './data';
import type { Tally } from './forecast';
import { everySplit, optimizePoints, payForPointSearch, pointSearchProblem, quarterSplits, searchPoints } from './optimize';
import type { Points } from './optimize';
import { chooseClass, enterTower, hero, newGame } from './sim';
import type { Game } from './types';
import { STAT_IDS } from './types';

const sum = (p: Points) => STAT_IDS.reduce((n, s) => n + p[s], 0);

/** Climbs that all end at exactly `depth`, as many as were asked for. */
function tallyAt(depth: number, climbs: number): Tally {
  return { towerId: 'crooked', climbs, clears: 0, depth: [depth * climbs, depth * depth * climbs], seconds: [climbs, climbs], gold: [0, 0], xp: [0, 0], elapsed: climbs, ends: [climbs] };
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
    const peak: Points = { health: 7, armor: 23, power: 31, speed: 19 };
    const score = (p: Points) => 30 - STAT_IDS.reduce((n, s) => n + ((p[s] - peak[s]) / 10) ** 2, 0);
    const even: Points = { health: 20, armor: 20, power: 20, speed: 20 };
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
    const r = searchOn(3, { health: 0, armor: 0, power: 0, speed: 0 }, score);
    expect(r.tried).toBe(20);
    expect(r.points).toEqual({ health: 0, armor: 0, power: 3, speed: 0 });
  });

  it('leaves a split be when nothing beats it', () => {
    const flat = () => 12;
    const start: Points = { health: 5, armor: 5, power: 10, speed: 0 };
    const r = searchOn(20, start, flat);
    expect(r.points).toEqual(start);
    expect(r.better).toBe(false);
  });

  it('spends every point of a real climber and gets further than none spent', () => {
    const g = atGate(3);
    const c = hero(g);
    const r = optimizePoints(g.save, 'crooked', { points: { ...c.points }, skills: [...c.skills], equipment: { ...c.equipment } });
    expect(sum(r.points)).toBe(2);
    expect(r.best.depth).toBeGreaterThan(r.start.depth);
    // The same save always gets the same answer: all the luck is in the fixed climbs.
    expect(optimizePoints(g.save, 'crooked', { points: { ...c.points }, skills: [...c.skills], equipment: { ...c.equipment } })).toEqual(r);
  });

  it('costs gold, taken only once the answer is in', () => {
    const g = atGate(1);
    g.save.gold = POINT_SEARCH_COST * 2;
    expect(pointSearchProblem(g)).toMatch(/no points/);
    hero(g).level = 10;
    expect(pointSearchProblem(g)).toBeNull();
    expect(payForPointSearch(g)).toBe(true);
    expect(g.save.gold).toBe(POINT_SEARCH_COST);
    g.save.gold = POINT_SEARCH_COST - 1;
    expect(pointSearchProblem(g)).toMatch(/costs/);
    expect(payForPointSearch(g)).toBe(false);
    expect(g.save.gold).toBe(POINT_SEARCH_COST - 1);
  });
});
