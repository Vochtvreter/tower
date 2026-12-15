// The fights' own scales (docs/specs/retune.md, T5): a climber's health and a monster's blows are small for real, and
// so are a climber's hits and a monster's health; what is laid over them in shares keeps its share, and with the
// scales off the plain numbers play.
import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_IDS, POINT_SHARE, REAL_HEALTH, REAL_POWER, TOWERS, TOWER_ORDER, TOWER_TUNE, blowAt, growthAt, lifeAt, realHealth, realPower } from './data';
import { beginClimb, chooseClass, enterTower, hero, heroStats, newGame, step } from './sim';
import { applyTuning, resetTuning } from './tuning';
import type { ClassId } from './types';

const climber = (classId: ClassId, level: number) => {
  const g = newGame(1);
  chooseClass(g, classId);
  hero(g).level = level;
  return g;
};

describe("a climber's health on the fights' scale", () => {
  it('is about half the plain total for a new climber of every class', () => {
    for (const id of CLASS_IDS) {
      const share = realHealth(CLASSES[id].base.health, id) / CLASSES[id].base.health;
      // The Hunter's is a little under: at half, his first climb got past the second floor one time in six.
      expect(share, id).toBeGreaterThanOrEqual(0.45);
      expect(share, id).toBeLessThanOrEqual(0.5);
      expect(heroStats(hero(climber(id, 1))).maxHp).toBe(Math.round(CLASSES[id].base.health * share));
    }
  });

  it('grows with the plain total everywhere, and by less than it', () => {
    for (const id of CLASS_IDS) {
      const top = REAL_HEALTH[id].knots[REAL_HEALTH[id].knots.length - 1][0] * 4;
      for (let plain = CLASSES[id].base.health; plain < top; plain *= 1.07) {
        const grown = realHealth(plain * 1.07, id) / realHealth(plain, id);
        expect(grown, `${id} at ${Math.round(plain)}`).toBeGreaterThan(1.005);
        expect(grown, `${id} at ${Math.round(plain)}`).toBeLessThanOrEqual(1.07);
      }
    }
  });

  it('ends a climber in the thousands where the plain total is in the hundreds of thousands', () => {
    for (const id of CLASS_IDS) {
      expect(realHealth(300000, id)).toBeGreaterThan(1500);
      expect(realHealth(300000, id)).toBeLessThan(4000);
    }
  });

  it('gives a point in health its whole share, and regen its share of health', () => {
    const g = climber('knight', 30);
    const c = hero(g);
    c.ranks = { padding: 12, mending: 12 };
    const before = heroStats(c);
    c.points = { ...c.points, health: 10 };
    const after = heroStats(c);
    expect(after.maxHp / before.maxHp).toBeCloseTo(1 + POINT_SHARE * 10, 2);
    // What the scale takes from the class's, the levels' and the gear's health, it takes from regen.
    const plain = CLASSES.knight.base.health + growthAt('knight', 30).health;
    expect(before.hpScale).toBeLessThan(realHealth(plain, 'knight') / plain + 1e-9);
    expect(before.hpScale).toBeGreaterThan(0);
    expect(after.hpScale).toBe(before.hpScale);
    expect(after.regen).toBe(before.regen);
  });
});

describe("a monster's blows on the fights' scale", () => {
  it('go evenly from the tower\'s first floor to its last, and are smaller in every tower than in the one before', () => {
    let last = 1;
    for (const id of TOWER_ORDER) {
      const tune = TOWER_TUNE[id];
      const floors = TOWERS[id].floors.length;
      expect(blowAt(tune, 1, floors)).toBeCloseTo(tune.blow, 9);
      expect(blowAt(tune, floors, floors)).toBeCloseTo(tune.blowTop, 9);
      for (let f = 2; f <= floors; f++) expect(blowAt(tune, f, floors) / blowAt(tune, f - 1, floors)).toBeCloseTo(Math.pow(tune.blowTop / tune.blow, 1 / (floors - 1)), 9);
      expect(tune.blowTop, id).toBeLessThan(tune.blow);
      expect(tune.blowTop, id).toBeLessThan(last);
      last = tune.blowTop;
    }
  });

  it('are a tainted monster\'s own on a hunt', () => {
    expect(blowAt(TOWER_TUNE.crooked, 3, 12, true)).toBe(TOWER_TUNE.crooked.taintBlow);
  });

  it('take from a new climber what the plain blow took from the plain health', () => {
    const first = (set: Record<string, number>) => {
      applyTuning(set);
      try {
        const g = climber('knight', 1);
        enterTower(g);
        beginClimb(g);
        for (let i = 0; i < 4000 && !g.run?.enemy; i++) step(g, 0.05);
        // The slime's blow before its roll: the same dice both ways, so the roll cancels.
        return g.run!.enemy!.power / heroStats(hero(g)).maxHp;
      } finally {
        resetTuning();
      }
    };
    // Half the health and about half the blow (the first floor's scale is fitted, not exactly a half).
    expect(first({}) / first({ REAL_FIGHTS: 0 })).toBeGreaterThan(0.85);
    expect(first({}) / first({ REAL_FIGHTS: 0 })).toBeLessThan(1.15);
  });
});

describe("a climber's hits on the fights' scale", () => {
  it('are half the plain power for a new climber of every class', () => {
    for (const id of CLASS_IDS) {
      expect(realPower(CLASSES[id].base.power, id) / CLASSES[id].base.power, id).toBeCloseTo(0.5, 6);
      expect(heroStats(hero(climber(id, 1))).dmgScale, id).toBeCloseTo(0.5, 6);
    }
  });

  it('grow with the plain power everywhere: more power is never less', () => {
    for (const id of CLASS_IDS) {
      const top = REAL_POWER[id].knots[REAL_POWER[id].knots.length - 1][0] * 4;
      for (let plain = CLASSES[id].base.power; plain < top; plain *= 1.05) {
        expect(realPower(plain * 1.05, id) / realPower(plain, id), `${id} at ${Math.round(plain)}`).toBeGreaterThan(1.005);
      }
    }
  });

  it('end a climber in the hundreds where the plain power is in the tens of thousands', () => {
    for (const id of CLASS_IDS) {
      expect(realPower(30000, id)).toBeGreaterThan(150);
      expect(realPower(30000, id)).toBeLessThan(1000);
    }
  });

  it('give a point in power its whole share', () => {
    const c = hero(climber('hunter', 30));
    const before = heroStats(c);
    c.points = { ...c.points, power: 10 };
    const after = heroStats(c);
    expect(after.power / before.power).toBeCloseTo(1 + POINT_SHARE * 10, 2);
    expect(after.dmgScale).toBe(before.dmgScale);
  });
});

describe("a monster's health on the fights' scale", () => {
  it('goes evenly from the tower\'s first floor to its last, and is smaller at every tower\'s top than at the one before', () => {
    let last = 1;
    for (const id of TOWER_ORDER) {
      const tune = TOWER_TUNE[id];
      const floors = TOWERS[id].floors.length;
      expect(lifeAt(tune, 1, floors)).toBeCloseTo(tune.life, 9);
      // The first two floors share it: a new climber falls on the second.
      expect(lifeAt(tune, 2, floors)).toBeCloseTo(tune.life, 9);
      expect(lifeAt(tune, floors, floors)).toBeCloseTo(tune.lifeTop, 9);
      expect(tune.lifeTop, id).toBeLessThan(tune.life);
      expect(tune.lifeTop, id).toBeLessThan(last);
      last = tune.lifeTop;
    }
  });

  it('is a tainted monster\'s own on a hunt', () => {
    expect(lifeAt(TOWER_TUNE.fangs, 3, 12, true)).toBe(TOWER_TUNE.fangs.taintLife);
  });

  it('is to a new climber\'s hit what the plain health was to the plain hit', () => {
    const first = (set: Record<string, number>) => {
      applyTuning(set);
      try {
        const g = climber('knight', 1);
        enterTower(g);
        beginClimb(g);
        for (let i = 0; i < 4000 && !g.run?.enemy; i++) step(g, 0.05);
        const stats = heroStats(hero(g));
        return g.run!.enemy!.maxHp / (stats.power * (stats.dmgScale ?? 1));
      } finally {
        resetTuning();
      }
    };
    // Half the hit and half the health on the first two floors: a new climber's fights are the plain ones.
    expect(first({}) / first({ REAL_DAMAGE: 0 })).toBeGreaterThan(0.97);
    expect(first({}) / first({ REAL_DAMAGE: 0 })).toBeLessThan(1.03);
  });
});

describe('with the scales off', () => {
  it('plays the plain numbers', () => {
    applyTuning({ REAL_FIGHTS: 0, REAL_DAMAGE: 0 });
    try {
      const c = hero(climber('spellwright', 20));
      const stats = heroStats(c);
      expect(stats.maxHp).toBe(Math.round(CLASSES.spellwright.base.health + growthAt('spellwright', 20).health));
      expect(stats.hpScale).toBe(1);
      expect(blowAt(TOWER_TUNE.needle, 7, 12)).toBe(1);
      expect(realHealth(12345, 'hunter')).toBe(12345);
      expect(stats.dmgScale).toBe(1);
      expect(lifeAt(TOWER_TUNE.needle, 7, 12)).toBe(1);
      expect(realPower(12345, 'hunter')).toBe(12345);
    } finally {
      resetTuning();
    }
  });
});
