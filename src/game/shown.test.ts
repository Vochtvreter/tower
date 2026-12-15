import { describe, expect, it } from 'vitest';
import { chooseClass, enterTower, hero, heroStats, newGame } from './sim';
import { SHOWN_DIV, SHOWN_POWER } from './data';
import { applyTuning, resetTuning } from './tuning';
import { shownAmount, shownLine, shownOf, shownPart, shownTotal } from './shown';

const newClimber = () => {
  const g = newGame(1);
  chooseClass(g, 'knight');
  return g;
};

describe('the scale health and damage are shown on', () => {
  it('shows a level 1 climber the plain numbers over the divisor, and grows by the power from there', () => {
    expect(shownTotal('armor', 10)).toBeCloseTo(10 / SHOWN_DIV, 9);
    expect(shownTotal('armor', 10 * 16)).toBeCloseTo((10 / SHOWN_DIV) * 16 ** SHOWN_POWER, 9);
    expect(shownTotal('armor', 40000)).toBeLessThan(400);
    // Power is on the fights' own scale: the plain power times the climber's own factor, as its hits are.
    expect(shownTotal('power', 15, 0.5)).toBe(7.5);
    applyTuning({ REAL_DAMAGE: 0 });
    try {
      expect(shownTotal('power', 15)).toBeCloseTo(15 / SHOWN_DIV, 9);
      expect(shownTotal('power', 15 * 16)).toBeCloseTo((15 / SHOWN_DIV) * 16 ** SHOWN_POWER, 9);
    } finally {
      resetTuning();
    }
    expect(shownTotal('speed', 12.5)).toBe(12.5);
    expect(shownTotal('crit', 40)).toBe(40);
  });

  it('shows health as the fights count it, now that it is small for real', () => {
    expect(shownTotal('health', 2400)).toBe(2400);
    const stats = heroStats(hero(newClimber()));
    const by = shownOf(stats);
    expect(by.hp).toBe(1);
    // A part of the plain health (a level's growth, a gear line) is shown as its share of the health the fights count.
    expect(by.part).toBe(stats.hpScale);
    applyTuning({ REAL_FIGHTS: 0 });
    try {
      expect(shownTotal('health', 180)).toBeCloseTo(180 / SHOWN_DIV, 9);
      expect(shownTotal('health', 180 * 16)).toBeCloseTo((180 / SHOWN_DIV) * 16 ** SHOWN_POWER, 9);
      expect(shownTotal('health', 300000)).toBeLessThan(3000);
      const plain = heroStats(hero(newClimber()));
      expect(shownOf(plain).hp).toBeCloseTo(shownTotal('health', plain.maxHp) / plain.maxHp, 9);
      expect(shownOf(plain).part).toBe(shownOf(plain).hp);
    } finally {
      resetTuning();
    }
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
    expect(shownPart('health', stats.maxHp / stats.hpScale!, by)).toBeCloseTo(shownTotal('health', stats.maxHp), 9);
    expect(shownPart('power', stats.power, by)).toBeCloseTo(shownTotal('power', stats.power, stats.dmgScale), 9);
    // Damage is shown as the fights count it.
    expect(by.dmg).toBe(1);
    expect(by.power).toBe(stats.dmgScale);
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
      applyTuning({ SHOWN_POWER: 1, SHOWN_DIV: 1, REAL_FIGHTS: 0 });
      for (const by of Object.values(shownOf({ maxHp: 248000, power: 60825, speed: 33.8, armor: 37030 }))) expect(by).toBeCloseTo(1, 9);
    } finally {
      resetTuning();
    }
  });
});
