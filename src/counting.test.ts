// The climbs of time away counted on workers bring exactly what paying for them on the spot brings, whatever becomes of
// the workers, and a count let go has changed nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { countAbsence } from './counting';
import type { Count } from './counting';
import { payAbsence } from './game/absence';
import { PLAN_GOLD, PLAN_XP, SET_ONE_ORDER } from './game/data';
import { simulate } from './game/forecast';
import { addStep, alchemyOf, beginClimb, chooseClass, enterTower, hero, newGame, noteReached, planOf, step } from './game/sim';
import type { Game } from './game/types';
import { settled, workers } from './testWorkers';

vi.mock('./forecast.worker?worker', () => import('./testWorkers'));
// Every climb played is counted, wherever it is.
vi.mock('./game/forecast', async (original) => {
  const real = await original<typeof import('./game/forecast')>();
  return { ...real, simulate: vi.fn(real.simulate) };
});

const H = 3600;

/** A climber who has set out before and cleared the first tower, with a history of climbs. */
function climber(): Game {
  const g = newGame(11);
  chooseClass(g, 'knight');
  enterTower(g);
  g.save.runCount = 3;
  const c = hero(g);
  c.level = 12;
  noteReached(g, SET_ONE_ORDER[0], 1, true);
  g.save.climbs = Array.from({ length: 50 }, (_, n) => ({ n, classId: 'knight', towerId: SET_ONE_ORDER[0], depth: 3, xp: 5, gold: 5, seconds: 60 }) as never);
  return g;
}

/** Everything the absence can be spent on at once: a plan of two steps, bottles working, one kept up and one brewing. */
function busy(): Game {
  const g = climber();
  const a = alchemyOf(hero(g));
  a.active = { vigor: 0.4 * H, fury: H };
  a.shelf = { vigor: 2 };
  a.keep = { vigor: true };
  a.still = [{ id: 'fury', left: 600 }];
  addStep(g, PLAN_GOLD, SET_ONE_ORDER[0], 30);
  addStep(g, PLAN_XP, SET_ONE_ORDER[1], 1e9);
  return g;
}

/** A plan whose step (27 hides) falls a little short where the pay splits the stretch, so that the next leg is for the same step. */
function shortStep(): Game {
  const g = climber();
  addStep(g, 'hide', SET_ONE_ORDER[0], 27);
  addStep(g, PLAN_XP, SET_ONE_ORDER[1], 1e9);
  return g;
}

/** A plan that is done part way: the climber farms on. */
function lastStep(): Game {
  const g = climber();
  addStep(g, PLAN_GOLD, SET_ONE_ORDER[0], 2000);
  return g;
}

/** What the game holds, to set two beside each other. */
const all = (g: Game) => JSON.stringify([g.save, g.run]);

/** Turn a count until it can land, a sixtieth of a second (or `seconds`) a turn, with the workers at work in between. */
async function counted(count: Count, seconds = 1 / 60): Promise<number> {
  let turns = 1;
  let share = 0;
  while (!count.turn(seconds)) {
    expect(count.share()).toBeGreaterThanOrEqual(share);
    share = count.share();
    expect(share).toBeLessThanOrEqual(1);
    await settled();
    if (++turns > 2000) throw new Error('the count never ends');
  }
  expect(count.share()).toBe(1);
  return turns;
}

describe('counting time away on workers (docs/specs/idle.md, A11)', () => {
  beforeEach(() => {
    workers.mode = 'play';
    workers.made = [];
    workers.jobs = 0;
  });

  it.each([
    ['a night', climber, 0, 9 * H],
    ['a moment', climber, 0, 90],
    ['a stretch that begins after the grace, with a plan and potions,', busy, 900, 900 + 2 * H],
    ['a plan that goes back to a step', shortStep, 0, 2 * H],
    ['a plan that ends', lastStep, 0, 2 * H],
  ])('pays %s exactly as it is paid on the spot', async (_, make, from, to) => {
    const spot = make();
    const want = payAbsence(spot, from, to);
    const g = make();
    const before = all(g);
    const count = countAbsence(g, from, to);
    await counted(count);
    // Until it lands, nothing has happened to the game.
    expect(all(g)).toBe(before);
    const climbs = vi.mocked(simulate).mock.calls.length;
    expect(count.land(g)).toEqual(want);
    expect(all(g)).toBe(all(spot));
    // Every climb was played by the workers: the landing plays none.
    expect(vi.mocked(simulate).mock.calls.length).toBe(climbs);
    expect(want!.gold).toBeGreaterThan(0);
    expect(workers.made.length).toBeGreaterThan(0);
    expect(workers.made.every((w) => w.ended)).toBe(true);
  }, 20000);

  it('counts a climb underway where the climber stands', async () => {
    const make = () => {
      const g = climber();
      beginClimb(g);
      for (let i = 0; i < 400; i++) step(g, 0.05);
      return g;
    };
    const spot = make();
    const want = payAbsence(spot, 60, 2 * H);
    const g = make();
    const count = countAbsence(g, 60, 2 * H);
    await counted(count);
    expect(count.land(g)).toEqual(want);
    expect(all(g)).toBe(all(spot));
  });

  it.each(['silent', 'break', 'none'] as const)('pays the same where workers fail (%s): the page plays the climbs left', async (mode) => {
    const spot = climber();
    const want = payAbsence(spot, 0, 3 * H);
    workers.mode = mode;
    const g = climber();
    const count = countAbsence(g, 0, 3 * H);
    const turns = await counted(count, 0.5);
    // Workers that say nothing are waited for a while; on the page the climbs are spread over turns.
    expect(turns).toBeGreaterThan(mode === 'silent' ? 30 : 2);
    expect(count.land(g)).toEqual(want);
    expect(all(g)).toBe(all(spot));
    expect(workers.made.every((w) => w.ended)).toBe(true);
  });

  it('waits by its own turns, so a page that slept does not give up on workers that slept too', async () => {
    workers.mode = 'silent';
    const count = countAbsence(climber(), 0, 3 * H);
    expect(count.turn(600)).toBe(false);
    expect(count.turn(600)).toBe(false);
    expect(workers.made.some((w) => w.ended)).toBe(false);
    count.stop();
  });

  it('changes nothing when it is let go', async () => {
    const g = busy();
    const before = all(g);
    const count = countAbsence(g, 0, 9 * H);
    count.turn(0);
    await settled();
    count.turn(0);
    count.stop();
    await settled();
    expect(all(g)).toBe(before);
    expect(workers.made.every((w) => w.ended)).toBe(true);
  });

  it('has nothing to play for a climber who never set out, and still lets the merchant and the still work', () => {
    const make = () => {
      const g = newGame(5);
      chooseClass(g, 'knight');
      enterTower(g);
      alchemyOf(hero(g)).still = [{ id: 'vigor', left: 600 }];
      return g;
    };
    const spot = make();
    expect(payAbsence(spot, 0, H)).toBeNull();
    const g = make();
    const count = countAbsence(g, 0, H);
    expect(count.turn(0)).toBe(true);
    expect(count.land(g)).toBeNull();
    expect(all(g)).toBe(all(spot));
    expect(workers.made).toHaveLength(0);
  });

  it('plays a climb on the spot if the pay asks for another than it was counted with', async () => {
    const make = () => {
      const g = climber();
      planOf(hero(g));
      return g;
    };
    const g = make();
    const count = countAbsence(g, 0, 2 * H);
    await counted(count);
    // The climber has climbed once more meanwhile: its next dice are others.
    g.save.runCount++;
    const spot = make();
    spot.save.runCount++;
    const want = payAbsence(spot, 0, 2 * H);
    expect(count.land(g)).toEqual(want);
    expect(all(g)).toBe(all(spot));
  });
});
