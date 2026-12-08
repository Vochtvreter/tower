import { describe, expect, it } from 'vitest';
import { AWAY_CAP_HOURS, AWAY_FULL_HOURS } from './data';
import { beginClimb, chooseClass, earnRate, enterTower, hero, newGame, rateAfter, step } from './sim';
import type { ClassId, Game } from './types';

function fresh(classId: ClassId = 'knight', seed = 11): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  hero(g).level = 5;
  return g;
}

/** Auto-climb for `seconds` of game time; returns what was earned and how far it got. */
function play(g: Game, seconds: number) {
  const c = hero(g);
  const before = { xp: c.xp, gold: g.save.gold, mats: Object.values(c.mats).reduce((a, b) => a + b, 0), runs: g.save.runCount };
  for (let t = 0; t < seconds; t += 0.05) {
    if (g.run!.phase === 'gate') beginClimb(g);
    step(g, 0.05);
  }
  return {
    xp: c.xp - before.xp,
    gold: g.save.gold - before.gold,
    mats: Object.values(c.mats).reduce((a, b) => a + b, 0) - before.mats,
    runs: g.save.runCount - before.runs,
  };
}

describe('time away (docs/specs/idle.md)', () => {
  it('keeps earnings full for the full window, then falls evenly to nothing at the cap', () => {
    const c = fresh().save.chars.knight;
    const h = 3600;
    expect(rateAfter(c, 0)).toBe(1);
    expect(rateAfter(c, AWAY_FULL_HOURS * h)).toBe(1);
    expect(rateAfter(c, ((AWAY_FULL_HOURS + AWAY_CAP_HOURS) / 2) * h)).toBeCloseTo(0.5);
    expect(rateAfter(c, AWAY_CAP_HOURS * h)).toBe(0);
    expect(rateAfter(c, 100 * h)).toBe(0);
  });

  it('reads as present when the loop has not set it, as in forecasts and the bot', () => {
    const g = fresh();
    expect(earnRate(g)).toBe(1);
    g.away = AWAY_CAP_HOURS * 3600;
    expect(earnRate(g)).toBe(0);
  });

  it('changes nothing inside the full window: the same climbs, step for step', () => {
    const a = fresh();
    const b = fresh();
    b.away = AWAY_FULL_HOURS * 3600 - 1;
    play(a, 1200);
    play(b, 1200);
    expect(b.save).toEqual(a.save);
  });

  it('past the cap the climber keeps climbing and brings nothing', () => {
    const present = play(fresh(), 1200);
    const g = fresh();
    g.away = AWAY_CAP_HOURS * 3600 + 1;
    const away = play(g, 1200);
    expect(present.xp).toBeGreaterThan(0);
    expect(present.mats).toBeGreaterThan(0);
    expect(away).toMatchObject({ xp: 0, gold: 0, mats: 0 });
    expect(away.runs).toBeGreaterThan(1);
  });

  it('halfway through the fade brings about half', () => {
    const present = play(fresh(), 1800);
    const g = fresh();
    g.away = ((AWAY_FULL_HOURS + AWAY_CAP_HOURS) / 2) * 3600;
    const half = play(g, 1800);
    for (const k of ['xp', 'gold', 'mats'] as const) {
      expect(half[k]).toBeGreaterThan(present[k] * 0.3);
      expect(half[k]).toBeLessThan(present[k] * 0.7);
    }
  });
});
