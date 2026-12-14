// The retune's rules (docs/specs/retune.md): experience is worth less at every level, every level still costs
// more than the one before, and a save from before the shrink keeps the same share of its next level.
import { describe, expect, it } from 'vitest';
import { MOON_LEVEL_CAP, trainCost, xpToNext, xpWorth } from './data';
import { SMALL_XP_SINCE, migrateSave, newSave } from './sim';

describe('the worth of experience', () => {
  it('is 1 at level 1 and falls at every level', () => {
    expect(xpWorth(1)).toBe(1);
    for (let level = 2; level <= MOON_LEVEL_CAP; level++) expect(xpWorth(level)).toBeLessThan(xpWorth(level - 1));
    expect(xpWorth(MOON_LEVEL_CAP + 5)).toBe(xpWorth(MOON_LEVEL_CAP));
  });

  it('leaves every level dearer than the one before', () => {
    for (let level = 2; level < MOON_LEVEL_CAP; level++) expect(xpToNext(level)).toBeGreaterThan(xpToNext(level - 1));
  });

  it('prices a training by the climber\'s level, in experience only', () => {
    expect(trainCost(5, 30).xp).toBe(Math.round(trainCost(5, 1).xp * xpWorth(30)));
    expect(trainCost(5, 30).gold).toBe(trainCost(5, 1).gold);
  });
});

describe('a save from before experience was shrunk', () => {
  it('keeps the same share of its next level', () => {
    const save = newSave();
    save.classId = 'knight';
    save.chars.knight.level = 20;
    save.chars.knight.xp = 1_000_000;
    const old = JSON.parse(JSON.stringify(save));
    old.version = SMALL_XP_SINCE - 1;
    expect(migrateSave(old)!.chars.knight.xp).toBe(Math.round(1_000_000 * xpWorth(20)));
    // A save of today is left as it is.
    expect(migrateSave(JSON.parse(JSON.stringify(save)))!.chars.knight.xp).toBe(1_000_000);
  });
});
