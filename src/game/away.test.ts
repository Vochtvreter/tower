import { describe, expect, it } from 'vitest';
import { payAbsence } from './absence';
import { AWAY_CAP_HOURS, AWAY_FULL_HOURS, AWAY_TOWER_HOURS, TOWER_ORDER } from './data';
import { awayWindow, beginClimb, chooseClass, earnRate, earningSeconds, enterTower, hero, newGame, rateAfter, step } from './sim';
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
  const before = { xp: c.xp, gold: hero(g).gold, mats: Object.values(c.mats).reduce((a, b) => a + b, 0), runs: g.save.runCount };
  for (let t = 0; t < seconds; t += 0.05) {
    if (g.run!.phase === 'gate') beginClimb(g);
    step(g, 0.05);
  }
  return {
    xp: c.xp - before.xp,
    gold: hero(g).gold - before.gold,
    mats: Object.values(c.mats).reduce((a, b) => a + b, 0) - before.mats,
    runs: g.save.runCount - before.runs,
  };
}

describe('time away (docs/specs/idle.md)', () => {
  it('keeps earnings full for the full window, then falls evenly to nothing at the cap', () => {
    const c = fresh().save;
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

describe('time the game did not play (docs/specs/idle.md)', () => {
  const h = 3600;

  it('counts the seconds of full earnings in a stretch away', () => {
    const save = fresh().save;
    const full = AWAY_FULL_HOURS * h;
    const cap = AWAY_CAP_HOURS * h;
    expect(earningSeconds(save, 0, full)).toBe(full);
    // The fading part is worth half its length.
    expect(earningSeconds(save, 0, cap)).toBeCloseTo(full + (cap - full) / 2);
    expect(earningSeconds(save, 0, 100 * h)).toBeCloseTo(full + (cap - full) / 2);
    expect(earningSeconds(save, cap, 100 * h)).toBe(0);
    // In pieces it adds up to the whole.
    expect(earningSeconds(save, 0, 1.5 * h) + earningSeconds(save, 1.5 * h, 2.7 * h) + earningSeconds(save, 2.7 * h, 9 * h)).toBeCloseTo(earningSeconds(save, 0, 9 * h));
  });

  it('lengthens the window an hour for each tower cleared', () => {
    const save = fresh().save;
    const before = awayWindow(save);
    save.chars[save.classId!].towers[TOWER_ORDER[0]].cleared = true;
    save.chars[save.classId!].towers[TOWER_ORDER[1]].cleared = true;
    const after = awayWindow(save);
    expect(after.full - before.full).toBe(2 * AWAY_TOWER_HOURS * h);
    expect(after.cap - before.cap).toBe(2 * AWAY_TOWER_HOURS * h);
    expect(rateAfter(save, before.cap)).toBe(1);
  });

  it('pays an absence about what the same time away with the game open earns, and no more past the cap', () => {
    const open = fresh();
    const closed = fresh();
    // A climber that has never set out is paid nothing, nor one that waits for the player at the gate.
    expect(payAbsence(closed, 0, h)).toBeNull();
    closed.save.runCount = 1;
    closed.save.autoClimb = false;
    expect(payAbsence(closed, 0, h)).toBeNull();
    closed.save.autoClimb = true;
    // An hour away with the game running, at the full rate.
    open.away = 1;
    const played = play(open, h);
    const paid = payAbsence(closed, 0, h)!;
    expect(paid.earning).toBe(h);
    expect(paid.xp).toBeGreaterThan(played.xp * 0.6);
    expect(paid.xp).toBeLessThan(played.xp * 1.6);
    expect(paid.gold).toBeGreaterThan(played.gold * 0.6);
    expect(paid.gold).toBeLessThan(played.gold * 1.6);
    expect(paid.climbs).toBeGreaterThan(0);
    expect(hero(closed).xp).toBe(paid.xp);
    expect(Object.values(hero(closed).mats).reduce((a, b) => a + b, 0)).toBe(Object.values(paid.mats).reduce((a, b) => a + b, 0));
    // The climber is where it was: floors are for a game that is running.
    expect(hero(closed).towers[TOWER_ORDER[0]].best).toBe(hero(fresh()).towers[TOWER_ORDER[0]].best);
    expect(closed.save.runCount).toBe(1);
    // A day gone is worth the window and no more.
    const day = fresh();
    day.save.runCount = 1;
    const long = payAbsence(day, 0, 24 * h)!;
    expect(long.earning).toBeCloseTo(earningSeconds(day.save, 0, AWAY_CAP_HOURS * h));
    expect(long.xp).toBeLessThan(paid.xp * (long.earning / h) * 1.01 + 1);
    // Past the cap there is nothing, but the rift's places still rest.
    const late = fresh();
    late.save.runCount = 1;
    hero(late).rift.resting = [5000];
    const none = payAbsence(late, AWAY_CAP_HOURS * h, AWAY_CAP_HOURS * h + 6000)!;
    expect(none).toMatchObject({ xp: 0, gold: 0, mats: {} });
    expect(hero(late).rift.resting).toEqual([]);
  });
});
