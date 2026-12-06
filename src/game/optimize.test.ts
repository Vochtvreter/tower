import { describe, expect, it } from 'vitest';
import type { Tally } from './forecast';
import { FORMS, formsOf } from './data';
import { everySplit, gearChoices, gearToWeigh, meditate, meditateNow, meditationProblem, quarterSplits, searchGear, searchPoints } from './optimize';
import type { Gear, Points, SearchStep } from './optimize';
import { chooseClass, enterTower, hero, newGame } from './sim';
import type { Game, Piece } from './types';
import { PIECES, STAT_IDS } from './types';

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
  it('with the experience goal, looks for the most experience a minute, not the deepest climb', () => {
    // A wall: piling into armor goes deeper, and power kills faster, which earns more a minute.
    const tally = (p: Points, climbs: number): Tally => {
      const t = tallyAt(3 + p.armor / 10, climbs);
      return { ...t, xp: [(100 + 10 * p.power) * climbs, 0], elapsed: 60 * climbs };
    };
    const run = (goal?: 'xp') => {
      const search = searchPoints(40, { health: 10, armor: 10, power: 10, speed: 10 }, {}, goal ? { goal } : {});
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
    const r = meditateNow(g.save, 'crooked', { points: { ...c.points }, skills: [...c.skills], form: { ...c.form } });
    expect(sum(r.points)).toBe(2);
    expect(r.best.depth).toBeGreaterThan(r.start.depth);
    // The same save always gets the same answer: all the luck is in the fixed climbs.
    expect(meditateNow(g.save, 'crooked', { points: { ...c.points }, skills: [...c.skills], form: { ...c.form } })).toEqual(r);
  }, 30_000);

  it('is free, and only at the gate with something to weigh', () => {
    const g = atGate(1);
    g.save.gold = 0;
    expect(meditationProblem(g, 'points')).toMatch(/no points/);
    // Every piece has forms to choose between from the start, so gear can always be weighed.
    expect(gearToWeigh(g)).toBe(PIECES.length);
    expect(meditationProblem(g, 'gear')).toBeNull();
    expect(meditationProblem(g, 'both')).toBeNull();
    hero(g).level = 10;
    expect(meditationProblem(g, 'points')).toBeNull();
    g.run!.phase = 'fight';
    for (const mode of ['points', 'gear', 'both'] as const) expect(meditationProblem(g, mode)).toMatch(/at the gate/);
  });

  it('says why each build is played', () => {
    const search = searchPoints(40, { health: 10, armor: 10, power: 10, speed: 10 });
    const kinds = new Set<string>();
    let step = search.next([]);
    while (!step.done) {
      for (const w of step.value.wants) kinds.add(w.why.kind);
      step = search.next(step.value.wants.map((w) => tallyAt(w.points.power, w.climbs)));
    }
    expect([...kinds].sort()).toEqual(['close', 'final', 'move', 'scan', 'start']);
  });
});

/** Play a gear or combined search against a made-up score with no luck at all. */
function run(search: Generator<SearchStep, ReturnType<typeof searchGear> extends Generator<SearchStep, infer R, never> ? R : never, Tally[]>, score: (p: Points, g: Gear) => number) {
  let step = search.next([]);
  const forms = new Set<string>();
  while (!step.done) {
    for (const w of step.value.wants) if (w.why.kind === 'form') forms.add(w.why.form);
    step = search.next(step.value.wants.map((w) => tallyAt(score(w.points, w.gear), w.climbs)));
  }
  return { ...step.value, forms };
}

describe('gear meditation', () => {
  // A made-up choice: three weapons, two off hands and an armor with one form only.
  const choices: Partial<Record<Piece, string[]>> = {
    weapon: ['sword', 'axe', 'mace'],
    offhand: ['shield', 'buckler'],
    armor: ['mail'],
  };
  const worth: Record<string, number> = { sword: 1, axe: 3, mace: 2, shield: 2, buckler: 1, mail: 0 };
  const score = (p: Points, g: Gear) => 10 + Object.values(g).reduce((n, f) => n + worth[f!], 0) + p.power * 0.1;
  const start: Gear = { weapon: 'sword', offhand: 'buckler', armor: 'mail' };
  const points: Points = { health: 2, armor: 2, power: 2, speed: 2 };

  it('finds the best form for each piece and tries only the ones it was given', () => {
    const r = run(searchGear(points, start, choices), score);
    expect(r.gear.weapon).toBe('axe');
    expect(r.gear.offhand).toBe('shield');
    expect(r.better).toBe(true);
    // The armor has one form, so there is nothing to try there; the sword is tried again once the axe is in hand.
    expect([...r.forms].sort()).toEqual(['axe', 'mace', 'shield', 'sword']);
  });

  it('keeps the gear when nothing beats it by more than luck', () => {
    const r = run(searchGear(points, start, choices), () => 12);
    expect(r.gear).toEqual(start);
    expect(r.better).toBe(false);
  });

  it('weighs gear and points in turn', () => {
    // Power is worth more with the axe: the best points depend on the gear.
    const both = (p: Points, g: Gear) => score(p, g) + (g.weapon === 'axe' ? p.power * 0.5 : p.health * 0.2);
    const r = run(meditate('both', 40, { points: { health: 10, armor: 10, power: 10, speed: 10 }, gear: start }, choices), both);
    expect(r.gear.weapon).toBe('axe');
    expect(r.points.power).toBe(40);
    expect(r.better).toBe(true);
  });

  it('lists every form each piece of the class can take', () => {
    const g = atGate(5);
    const c = hero(g);
    const ch = gearChoices(g.save);
    for (const piece of PIECES) {
      expect(ch[piece]).toEqual(formsOf(c.classId, piece).map((f) => f.id));
      expect(ch[piece]).toContain(c.form[piece]);
      for (const id of ch[piece]!) expect(FORMS[id]).toMatchObject({ piece, classId: c.classId });
    }
  });

  it('weighs the forms of a real climber and suggests ones the pieces can take', () => {
    const g = atGate(4);
    const c = hero(g);
    c.points = { health: 3, armor: 3, power: 3, speed: 0 };
    const build = { points: { ...c.points }, skills: [...c.skills], form: { ...c.form } };
    const r = meditateNow(g.save, 'crooked', build, 'gear', { scale: 0.25 });
    expect(r.points).toEqual(c.points);
    for (const piece of PIECES) expect(formsOf(c.classId, piece).map((f) => f.id)).toContain(r.gear[piece] ?? c.form[piece]);
    expect(r.best.depth).toBeGreaterThanOrEqual(r.start.depth);
  }, 30_000);
});
