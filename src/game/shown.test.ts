import { describe, expect, it } from 'vitest';
import { chooseClass, enterTower, hero, heroStats, newGame } from './sim';
import { SHOWN_DIV, SHOWN_POWER } from './data';
import { applyTuning, resetTuning } from './tuning';
import { shownAmount, shownLine, shownOf, shownPart, shownTotal } from './shown';

describe('the scale health and damage are shown on', () => {
  it('shows a level 1 climber the plain numbers over the divisor, and grows by the power from there', () => {
    expect(shownTotal('health', 180)).toBeCloseTo(180 / SHOWN_DIV, 9);
    expect(shownTotal('health', 180 * 16)).toBeCloseTo((180 / SHOWN_DIV) * 16 ** SHOWN_POWER, 9);
    expect(shownTotal('health', 300000)).toBeLessThan(3000);
    expect(shownTotal('speed', 12.5)).toBe(12.5);
    expect(shownTotal('crit', 40)).toBe(40);
  });

  it('keeps the shares of a fight: a blow and the health it lands on are on one scale', () => {
    const g = newGame(1);
    chooseClass(g, 'knight');
    enterTower(g);
    const stats = heroStats(hero(g));
    const by = shownOf(stats);
    // The climber's health, and a blow that takes a third of it: still a third as shown.
    expect(stats.maxHp * by.hp).toBeCloseTo(shownTotal('health', stats.maxHp), 9);
    expect(((stats.maxHp / 3) * by.hp) / (stats.maxHp * by.hp)).toBeCloseTo(1 / 3, 9);
    // A monster's health and the hit that lands on it share the damage scale.
    const hit = stats.power * 2;
    const foe = hit * 7.5;
    expect((foe * by.dmg) / (hit * by.dmg)).toBeCloseTo(7.5, 9);
    // A part of a stat stands beside its total on the same scale.
    expect(shownPart('health', stats.maxHp, by)).toBeCloseTo(shownTotal('health', stats.maxHp), 9);
    expect(shownPart('power', stats.power, by)).toBeCloseTo(shownTotal('power', stats.power), 9);
  });

  it('never shows nothing for something, and rewrites only the first number of a line', () => {
    expect(shownAmount(3, 0.01)).toBe(1);
    expect(shownAmount(0, 0.01)).toBe(0);
    expect(shownLine('Cleave 13358880 crit · Glass Shard', 0.0001)).toBe('Cleave 1336 crit · Glass Shard');
    expect(shownLine('Bulwark turns the blow.', 0.5)).toBe('Bulwark turns the blow.');
  });

  it('is off at a power and a divisor of one', () => {
    applyTuning({ SHOWN_POWER: 1, SHOWN_DIV: 1 });
    try {
      expect(shownTotal('health', 248000)).toBeCloseTo(248000, 6);
      for (const by of Object.values(shownOf({ maxHp: 248000, power: 60825, speed: 33.8, armor: 37030 }))) expect(by).toBeCloseTo(1, 9);
    } finally {
      resetTuning();
    }
  });
});
