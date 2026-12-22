// The Blood Moon's slower growth (`MOON_SLOW` in data/classes.ts): before the moon nothing reads it, under the moon
// every hit grows by less than it did and never falls, and no hit falls as the moon rises.
import { describe, expect, it } from 'vitest';
import { CLASS_IDS, GEAR_LINES, MOON_FROM, SUMMIT, critWorth, moonSlowOf, swingOf } from './data';
import { chooseClass, hero, heroStats, migrateSave, newGame, noteReached, shownPower } from './sim';
import { applyTuning, resetTuning } from './tuning';
import type { Character, Game } from './types';
import door from '../../scripts/golden/hunter-s1-door10-bloodneedle.json?raw';

/** A late climber of the Blood Moon: the bot's Demon Hunter at the Blood Needle's door. */
const late = (): Game => ({ save: migrateSave(JSON.parse(door))!, run: null });
/** The damage a second the sheet stands for: Power, crits counted, times swings a second. */
const output = (c: Character) => shownPower(heroStats(c)) * swingOf(heroStats(c).speed).rate;
const without = <T>(read: () => T): T => {
  applyTuning({ MOON_SLOW: 0 });
  try {
    return read();
  } finally {
    resetTuning();
  }
};

describe("the Blood Moon's slower growth", () => {
  it('is not read before the moon rises, however strong the climber', () => {
    for (const classId of CLASS_IDS) {
      const g = newGame(1);
      chooseClass(g, classId);
      const c = hero(g);
      c.level = 60;
      for (const line of GEAR_LINES[classId]) c.ranks[line.id] = 40;
      expect(heroStats(c).dmgScale, classId).toBe(without(() => heroStats(c).dmgScale));
    }
  });

  it('makes a late climber of the Blood Moon hit for less than it did, and its sheet say so', () => {
    const c = hero(late());
    const slowed = heroStats(c).dmgScale! / without(() => heroStats(c).dmgScale!);
    expect(slowed).toBeLessThan(0.5);
    expect(slowed).toBeGreaterThan(0.2);
    expect(output(c) / without(() => output(c))).toBeCloseTo(slowed, 6);
  });

  it('never makes more of anything less: a level, a point, a rank of any gear line', () => {
    const more: [string, (c: Character) => void][] = [
      ['a level', (c) => void (c.level += 1)],
      ['a point in power', (c) => void (c.points.power += 1)],
      ['a point in speed', (c) => void (c.points.speed += 1)],
    ];
    const g = late();
    for (const line of GEAR_LINES[hero(g).classId]) more.push([`a rank of ${line.id}`, (c) => void (c.ranks[line.id] = (c.ranks[line.id] ?? 0) + 1)]);
    for (const [what, give] of more) {
      const c = hero(late());
      const before = { out: output(c), power: shownPower(heroStats(c)) };
      give(c);
      expect(output(c), what).toBeGreaterThanOrEqual(before.out);
      expect(shownPower(heroStats(c)), what).toBeGreaterThanOrEqual(before.power * 0.999);
    }
  });

  it('counts crits in the Power shown, so a crit bought under the moon raises it', () => {
    const c = hero(late());
    const stats = heroStats(c);
    expect(shownPower(stats)).toBeCloseTo(stats.power * stats.dmgScale! * swingOf(stats.speed).heft * critWorth(stats.crit, stats.critOver), 9);
    expect(shownPower({ ...stats, critOver: stats.critOver + 0.1 })).toBeGreaterThan(shownPower(stats));
  });

  it('starts from the climber\'s own measure at the win when that is over its class\'s, so no hit falls as the moon rises', () => {
    // Far stronger than the bot at its win: a climber of the Blood Needle's door, as if it had only now beaten the boss.
    const g = late();
    const c = hero(g);
    c.towers[SUMMIT.id].cleared = false;
    delete c.moonFrom;
    const before = heroStats(c).dmgScale;
    noteReached(g, SUMMIT.id, 1, true);
    expect(c.moonFrom).toBeGreaterThan(MOON_FROM[c.classId]);
    expect(heroStats(c).dmgScale).toBe(before);
    // And from there on it is slowed like any other.
    c.level += 3;
    expect(heroStats(c).dmgScale!).toBeLessThan(without(() => heroStats(c).dmgScale!));
  });

  it('slows nothing up to where it starts and by the same share for every class\'s measure past it', () => {
    for (const classId of CLASS_IDS) {
      expect(moonSlowOf(MOON_FROM[classId], classId)).toBe(1);
      expect(moonSlowOf(MOON_FROM[classId] * 10, classId)).toBeLessThan(moonSlowOf(MOON_FROM[classId] * 5, classId));
      // More measure is still more damage.
      expect(10 * moonSlowOf(MOON_FROM[classId] * 10, classId)).toBeGreaterThan(5 * moonSlowOf(MOON_FROM[classId] * 5, classId));
    }
  });
});
