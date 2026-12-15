// The retune's rules (docs/specs/retune.md): experience is worth less at every level, every level still costs
// more than the one before, and a save from before the shrink keeps the same share of its next level.
import { describe, expect, it } from 'vitest';
import { BEHIND_GOLD_STEP, BEHIND_XP_STEP, FLOOR_GOLD_GROWTH, FLOOR_REWARD_STEP, FLOOR_XP_GROWTH, MOON_LEVEL_CAP, TOWERS, climbReward, floorDepth, rewardSteps, trainCost, xpToNext, xpWorth } from './data';
import { GOLD_SHRINK, GOLD_SHRINK_HUNT, SMALL_GOLD_SINCE, SMALL_XP_SINCE, floorReward, goldShrink, migrateSave, newSave, payAt } from './sim';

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

  it('asks more gold for every training than for the one before', () => {
    for (let n = 1; n < 45; n++) expect(trainCost(n, 1).gold).toBeGreaterThan(trainCost(n - 1, 1).gold);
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

describe('a tower left behind, since rewards grow gently', () => {
  it('pays against the frontier what it did when rewards grew at the old rate', () => {
    const pay = { xp: 0.4, gold: 0.4, behind: true, front: 30 };
    const steps = rewardSteps(30) - rewardSteps(12);
    // A kill at depth 12 against one at depth 30: the new growth and the step together are the old growth.
    expect(Math.pow(FLOOR_XP_GROWTH * BEHIND_XP_STEP, -steps)).toBeCloseTo(Math.pow(1.36, -steps), 1);
    expect(payAt(pay, 12).xp).toBeCloseTo(0.4 * Math.pow(BEHIND_XP_STEP, -steps), 10);
    expect(payAt(pay, 12).gold).toBeCloseTo(0.4 * Math.pow(BEHIND_GOLD_STEP, -steps), 10);
    // At the frontier's depth or past it (a tainted monster) nothing is taken off.
    expect(payAt(pay, 30)).toEqual({ xp: 0.4, gold: 0.4 });
    expect(payAt(pay, 33)).toEqual({ xp: 0.4, gold: 0.4 });
    // A tower not left behind pays by its own depth alone.
    expect(payAt({ xp: 1, gold: 1, behind: false, front: 0 }, 5)).toEqual({ xp: 1, gold: 1 });
  });

  it('keeps the steps the growths gave up', () => {
    expect(FLOOR_XP_GROWTH * BEHIND_XP_STEP).toBeCloseTo(1.36, 2);
    expect(FLOOR_GOLD_GROWTH * BEHIND_GOLD_STEP).toBeCloseTo(1.3, 2);
    expect(FLOOR_GOLD_GROWTH * FLOOR_REWARD_STEP).toBeCloseTo(1.3, 2);
  });
});

describe('the floor reward', () => {
  it('is shrunk as a kill\'s gold was, by the depth of the floor reached', () => {
    const floor = 6;
    const depth = floorDepth(TOWERS.needle, floor);
    expect(floorReward('needle', floor, 'fell')).toBeCloseTo(climbReward(TOWERS.needle, floor, 'fell') * Math.pow(FLOOR_REWARD_STEP, -rewardSteps(depth)), 6);
    expect(floorReward('crooked', 1, 'fell')).toBe(0);
  });
});

describe('a save from before gold was shrunk', () => {
  it('turns the purse into the gold of the climber\'s frontier', () => {
    const save = newSave();
    save.classId = 'knight';
    const c = save.chars.knight;
    c.gold = 1_000_000;
    c.towers.crooked = { ...c.towers.crooked, best: 12, cleared: true };
    c.towers.fangs = { ...c.towers.fangs, best: 8, cleared: true };
    c.towers.beacon = { ...c.towers.beacon, best: 3 };
    expect(goldShrink(c)).toBe(GOLD_SHRINK[2]);
    const old = JSON.parse(JSON.stringify(save));
    old.version = SMALL_GOLD_SINCE - 1;
    expect(migrateSave(old)!.chars.knight.gold).toBe(Math.round(1_000_000 * GOLD_SHRINK[2]));
    // A save of today is left as it is.
    expect(migrateSave(JSON.parse(JSON.stringify(save)))!.chars.knight.gold).toBe(1_000_000);
  });

  it('counts a new climber\'s gold in the first tower\'s, and the Hunt\'s between the sets', () => {
    const c = newSave().chars.knight;
    expect(goldShrink(c)).toBe(GOLD_SHRINK[0]);
    for (const id of ['crooked', 'fangs', 'beacon', 'ziggurat', 'needle']) c.towers[id] = { ...c.towers[id], best: TOWERS[id].floors.length, cleared: true };
    expect(goldShrink(c)).toBe(GOLD_SHRINK_HUNT);
  });
});
