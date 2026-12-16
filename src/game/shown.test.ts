import { describe, expect, it } from 'vitest';
import { blockShare, realArmor, weightOf } from './data';
import { chooseClass, hero, heroStats, newGame } from './sim';
import { applyTuning, resetTuning } from './tuning';
import { shownAmount, shownLine, shownOf, shownPart } from './shown';

const newClimber = () => {
  const g = newGame(1);
  chooseClass(g, 'knight');
  return g;
};

describe('how a climber’s numbers are shown', () => {
  it('puts a part of a plain total beside the total the climber has', () => {
    const stats = heroStats(hero(newClimber()));
    const by = shownOf(stats);
    // A part of the plain health (a level's growth, a gear line) is shown as its share of the health the fights count.
    expect(by.part).toBe(stats.hpScale);
    expect(shownPart('health', stats.maxHp / stats.hpScale!, by)).toBeCloseTo(stats.maxHp, 9);
    // Plain power is on the scale the climber's hits are on.
    expect(by.power).toBe(stats.dmgScale);
    expect(shownPart('power', 15, { ...by, power: 0.5 })).toBe(7.5);
    // The whole of the armor's weight is the armor the climber has.
    expect(shownPart('armor', weightOf(stats), by)).toBeCloseTo(stats.armor, 9);
    expect(shownPart('speed', 12.5, by)).toBe(12.5);
    expect(shownPart('crit', 40, by)).toBe(40);
  });

  it('never shows nothing for something, and rewrites only the first number of a line', () => {
    expect(shownAmount(0.3)).toBe(1);
    expect(shownAmount(0)).toBe(0);
    expect(shownLine('Cleave 1336 crit · Glass Shard', (n) => `<${n}>`)).toBe('Cleave <1336> crit · Glass Shard');
    expect(shownLine('Bulwark turns the blow.')).toBe('Bulwark turns the blow.');
  });
});

describe('armor on its curve (docs/specs/retune.md, T5e)', () => {
  it('is half the plain total for a new climber and a hundred or two late', () => {
    expect(realArmor(10)).toBeCloseTo(5, 9);
    expect(realArmor(160)).toBeCloseTo(5 * 16 ** 0.45, 9);
    expect(realArmor(40000)).toBeLessThan(400);
    expect(realArmor(0)).toBe(0);
    for (let w = 10; w < 100000; w *= 1.3) expect(realArmor(w * 1.05)).toBeGreaterThan(realArmor(w));
  });

  it('changes the number a climber has and no fight: a hit is weighed against the plain total', () => {
    const c = hero(newClimber());
    c.level = 30;
    c.points.armor = 12;
    const stats = heroStats(c);
    applyTuning({ REAL_ARMOR: 0 });
    try {
      const plain = heroStats(c);
      expect(weightOf(stats)).toBe(plain.armor);
      expect(weightOf(plain)).toBe(plain.armor);
      expect(stats.armor).toBeLessThan(plain.armor / 3);
      expect(blockShare(weightOf(stats), 100)).toBe(blockShare(plain.armor, 100));
    } finally {
      resetTuning();
    }
    expect(stats.armor).toBeCloseTo(realArmor(weightOf(stats)), 1);
  });
});
