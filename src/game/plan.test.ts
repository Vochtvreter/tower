import { describe, expect, it } from 'vitest';
import { payAbsence } from './absence';
import { PLAN_FREE_STEPS, PLAN_GOLD, PLAN_MAX_STEPS, PLAN_STEP_GROWTH, PLAN_XP, SET_ONE_ORDER, xpToNext } from './data';
import { addStep, addStepProblem, beginClimb, chooseClass, countPlan, enterTower, hero, moveStep, newGame, planOf, planSlots, planStep, planTargets, planTower, removeStep, setPlanOn, slotPrice, step, unlockProblem, unlockStep } from './sim';
import { migrateSave } from './save';
import type { Game } from './types';

const [FIRST, SECOND] = SET_ONE_ORDER;

function fresh(): Game {
  const g = newGame(7);
  chooseClass(g, 'knight');
  enterTower(g);
  hero(g).level = 6;
  return g;
}

describe('the farming plan (docs/specs/plan.md)', () => {
  it('starts with the free steps and asks experience for each one more, twice the one before', () => {
    const g = fresh();
    const c = hero(g);
    expect(planSlots(c)).toBe(PLAN_FREE_STEPS);
    const first = slotPrice(c)!;
    expect(first).toBe(Math.round(xpToNext(c.level) / 2));
    expect(slotPrice(c, PLAN_FREE_STEPS + 2)).toBe(Math.round(first * PLAN_STEP_GROWTH));
    c.xp = first - 1;
    expect(unlockProblem(c)).not.toBeNull();
    expect(unlockStep(g)).toBe(false);
    c.xp = first + 5;
    expect(unlockStep(g)).toBe(true);
    expect(c.xp).toBe(5);
    expect(planSlots(c)).toBe(PLAN_FREE_STEPS + 1);
    c.xp = 1e12;
    while (unlockStep(g));
    expect(planSlots(c)).toBe(PLAN_MAX_STEPS);
    expect(slotPrice(c)).toBeNull();
  });

  it('takes only what an open tower gives, and no more steps than it has slots', () => {
    const g = fresh();
    const mats = planTargets(FIRST).filter((m) => m !== PLAN_GOLD && m !== PLAN_XP);
    expect(mats.length).toBeGreaterThan(0);
    expect(planTargets(FIRST)).toContain(PLAN_GOLD);
    expect(addStepProblem(g, mats[0], SECOND, 5)).not.toBeNull();
    expect(addStepProblem(g, 'nothing', FIRST, 5)).not.toBeNull();
    expect(addStepProblem(g, mats[0], FIRST, 0)).not.toBeNull();
    for (let i = 0; i < PLAN_FREE_STEPS; i++) expect(addStep(g, mats[0], FIRST, 5 + i)).toBe(true);
    expect(addStep(g, mats[0], FIRST, 5)).toBe(false);
  });

  it('counts what the first step gains, finishes it and starts the next from nothing', () => {
    const g = fresh();
    const c = hero(g);
    addStep(g, PLAN_GOLD, FIRST, 100);
    addStep(g, PLAN_XP, FIRST, 50);
    c.gold = 1000;
    countPlan(c, PLAN_GOLD, 1000); // nothing gained
    countPlan(c, PLAN_XP, 0); // not the step's thing
    expect(planStep(c)!.got).toBe(0);
    c.gold = 1060;
    countPlan(c, PLAN_GOLD, 1000);
    expect(planStep(c)!.got).toBe(60);
    c.gold = 900; // spending is not a loss to the step
    countPlan(c, PLAN_GOLD, 1060);
    expect(planStep(c)!.got).toBe(60);
    c.gold = 1000;
    countPlan(c, PLAN_GOLD, 900);
    expect(planStep(c)!.what).toBe(PLAN_XP);
    expect(planStep(c)!.got).toBe(0);
    expect(planOf(c).finished).toBe(1);
    expect(planOf(c).last?.what).toBe(PLAN_GOLD);
  });

  it('moves and removes steps, and a step that comes to the top starts counting again', () => {
    const g = fresh();
    const c = hero(g);
    addStep(g, PLAN_GOLD, FIRST, 100);
    addStep(g, PLAN_XP, FIRST, 50);
    c.plan!.steps[0].got = 40;
    c.plan!.steps[1].got = 7;
    const [a, b] = c.plan!.steps.map((s) => s.id);
    expect(moveStep(g, a, -1)).toBe(false);
    planStep(c)!.got = 3;
    expect(moveStep(g, b, -1)).toBe(true);
    // The one that comes to the top counts from here, and the one that left it keeps nothing: its time is for all of it.
    expect(planStep(c)!.id).toBe(b);
    expect(planOf(c).steps.map((s) => s.got)).toEqual([0, 0]);
    expect(removeStep(g, b)).toBe(true);
    expect(planStep(c)!.id).toBe(a);
    expect(planStep(c)!.got).toBe(0);
    setPlanOn(g, false);
    expect(planStep(c)).toBeNull();
  });

  it('steers the gate only in the game itself: never in a forecast, the bot or a test climb', () => {
    const g = fresh();
    const c = hero(g);
    c.towers[FIRST] = { ...(c.towers[FIRST] ?? { best: 0 }), cleared: true } as never;
    addStep(g, PLAN_GOLD, SECOND, 10);
    expect(g.run!.phase).toBe('gate');
    expect(planTower(g)).toBeUndefined();
    g.away = 0;
    expect(planTower(g)).toBe(SECOND);
    setPlanOn(g, false);
    expect(planTower(g)).toBeUndefined();
  });

  it('sends the climbs where the step farms, counts as they climb, and lets go when it is done', () => {
    const g = fresh();
    const c = hero(g);
    c.towers[FIRST] = { ...(c.towers[FIRST] ?? { best: 0 }), cleared: true } as never;
    c.onward = false;
    g.away = 0;
    // A climber's very first climb waits for the player: play one before the plan.
    beginClimb(g);
    for (let t = 0; t < 3600 && g.run!.phase !== 'gate'; t += 0.05) step(g, 0.05);
    expect(g.run!.phase).toBe('gate');
    addStep(g, PLAN_GOLD, SECOND, 1);
    for (let t = 0; t < 600 && planStep(c); t += 0.05) {
      if (g.run!.phase !== 'gate') expect(g.run!.towerId).toBe(SECOND);
      step(g, 0.05);
    }
    expect(planStep(c)).toBeNull();
    expect(planOf(c).finished).toBe(1);
    expect(g.run!.towerId).toBe(SECOND);
  });

  it('follows the plan while away: the stretch is split at the step and the next is farmed after', () => {
    const g = fresh();
    const c = hero(g);
    c.level = 12;
    c.towers[FIRST] = { ...(c.towers[FIRST] ?? { best: 0 }), cleared: true } as never;
    beginClimb(g);
    addStep(g, PLAN_GOLD, FIRST, 30);
    addStep(g, PLAN_XP, SECOND, 1e9);
    const pay = payAbsence(g, 0, 2 * 3600)!;
    expect(pay).not.toBeNull();
    expect(pay.legs?.length).toBeGreaterThanOrEqual(2);
    expect(planOf(c).finished).toBe(1);
    expect(planStep(c)!.what).toBe(PLAN_XP);
    expect(planStep(c)!.got).toBeGreaterThan(0);
    expect(g.run!.towerId).toBe(SECOND);
  });

  it('repairs a plan a save holds badly', () => {
    const g = fresh();
    const c = hero(g);
    c.plan = { steps: [
      { id: 1, what: PLAN_GOLD, n: 10, got: 99, tower: FIRST },
      { id: 2, what: 'nothing', n: 10, got: 0, tower: FIRST },
      { id: 3, what: PLAN_GOLD, n: -4, got: 0, tower: 'nowhere' },
    ], slots: 99, on: 'yes' as never, next: 0 };
    const fixed = hero({ ...g, save: migrateSave(JSON.parse(JSON.stringify(g.save)))! }).plan!;
    expect(fixed.steps.map((s) => s.id)).toEqual([1]);
    expect(fixed.steps[0].got).toBeLessThanOrEqual(10);
    expect(fixed.slots).toBe(PLAN_MAX_STEPS);
    expect(fixed.next).toBeGreaterThan(1);
    expect(typeof fixed.on).toBe('boolean');
  });
});
