/** Tests for wisdom and luck (docs/wisdom-luck.md): the curve, what they add in a climb, and the save. */
import { sharedSave } from '../testSaves';
import { describe, expect, it } from 'vitest';
import { LUCK_MAX, WISDOM_MAX } from './data';
import { forecast } from './forecast';
import { SAVE_VERSION, boonAt, boonOf, chooseClass, enterTower, hero, migrateSave, newGame, unspentPoints } from './sim';
import type { Build, Game, PointId } from './types';

function atGate(level: number): Game {
  const g = newGame(42);
  chooseClass(g, 'knight');
  enterTower(g);
  hero(g).level = level;
  return g;
}

const points = (p: Partial<Record<PointId, number>>): Build => ({ points: { health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0, ...p } });

describe('wisdom and luck', () => {
  it('give less for each point, and nothing past a third of the points', () => {
    const owned = 30;
    const at = (n: number) => boonAt('wisdom', n, owned);
    expect(at(0)).toBe(0);
    for (let n = 1; n <= 10; n++) {
      expect(at(n)).toBeGreaterThan(at(n - 1));
      if (n > 1) expect(at(n) - at(n - 1)).toBeLessThan(at(n - 1) - at(Math.max(0, n - 2)) + 1e-12);
    }
    expect(at(10)).toBeCloseTo(WISDOM_MAX);
    expect(at(30)).toBe(at(10));
    expect(boonAt('luck', 30, owned)).toBeCloseTo(LUCK_MAX);
  });

  it('count every point the levels gave, so leaving the others unplaced does not help', () => {
    const g = atGate(31);
    const c = hero(g);
    c.points = points({ wisdom: 5 }).points;
    expect(unspentPoints(c)).toBe(25);
    expect(boonOf(c, 'wisdom')).toBeCloseTo(boonAt('wisdom', 5, 30));
    expect(boonOf(c, 'wisdom')).toBeLessThan(WISDOM_MAX);
  });

  it('wisdom brings more experience and the same gold; luck more gold and drops and the same experience', () => {
    const g = atGate(13);
    const plain = forecast(g.save, { build: points({ power: 12 }), climbs: 20 });
    const wise = forecast(g.save, { build: points({ power: 8, wisdom: 4 }), climbs: 20 });
    const lucky = forecast(g.save, { build: points({ power: 8, luck: 4 }), climbs: 20 });
    const fewer = forecast(g.save, { build: points({ power: 8 }), climbs: 20 });
    // Against the same fighting points, each adds to its own and nothing else.
    expect(wise.depth).toBe(fewer.depth);
    expect(wise.xpPerMinute).toBeGreaterThan(fewer.xpPerMinute * 1.15);
    expect(wise.goldPerMinute).toBeCloseTo(fewer.goldPerMinute, 6);
    expect(lucky.depth).toBe(fewer.depth);
    expect(lucky.goldPerMinute).toBeGreaterThan(fewer.goldPerMinute * 1.15);
    expect(lucky.xpPerMinute).toBeCloseTo(fewer.xpPerMinute, 6);
    const drops = (f: typeof plain) => Object.values(f.matsPerMinute).reduce((a, b) => a + b, 0);
    expect(drops(lucky)).toBeGreaterThan(drops(fewer));
    // And a third of the points in wisdom beats none of them, at this level, for experience.
    expect(wise.xpPerMinute).toBeGreaterThan(plain.xpPerMinute);
  });

  it('a save from before them gets none', () => {
    const g = atGate(4);
    const raw = sharedSave(g.save, 12);
    raw.chars.knight.points = { health: 1, armor: 0, power: 2, speed: 0 };
    const read = migrateSave(raw)!;
    expect(read.version).toBe(SAVE_VERSION);
    expect(read.chars.knight.points).toEqual({ health: 1, armor: 0, power: 2, speed: 0, wisdom: 0, luck: 0 });
  });
});
