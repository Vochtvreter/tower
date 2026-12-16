import { describe, expect, it } from 'vitest';
import { BASE_CRIT, CLASSES, CRIT_OVER, ENRAGE_AFTER, GEAR_LINES, HASTE_CAP, HASTE_OVER, MAX_CRIT, FURY_GRACE, HIT_SIZE, LEVEL_CAP, POINT_SHARE, POINTS_PER_LEVEL, SKILLS, SWING_KNEE, TEMPO_POWER, blockShare, swingHead, swingOf, furyOf, realHealth, realArmor, weightOf, growthAt, growthNext, xpToNext } from './data';
import { pastCap } from './sim';
import { allocate, beginClimb, chooseClass, enterTower, gearTotals, hero, heroStats, levelProblem, levelUp, levelsReady, newGame, skillCooldown, step, unspentPoints, xpEarned } from './sim';
import { STAT_IDS } from './types';
import type { Game } from './types';

/** A knight at the gate with points spent, so fights last a while. */
function knight(level = 8, armorPoints = 0): Game {
  const g = newGame(4242);
  chooseClass(g, 'knight');
  enterTower(g);
  const c = hero(g);
  c.level = level;
  c.points = { health: unspentPoints(c) - armorPoints, armor: armorPoints, power: 0, speed: 0, wisdom: 0, luck: 0 };
  return g;
}

/**
 * Walk into the first fight and stop as it starts. The enemy is made too
 * sturdy to fall: a climber's levels bring power too, and these tests are
 * about the enemy's swings.
 */
function intoFight(g: Game) {
  beginClimb(g);
  for (let t = 0; t < 600 && !(g.run!.phase === 'fight' && g.run!.enemy); t += 0.05) step(g, 0.05);
  expect(g.run!.enemy).toBeTruthy();
  const e = g.run!.enemy!;
  e.hp = e.maxHp = e.maxHp * 1e6;
}

/** Health lost to the next enemy swing. Same seed in, same dice out, so two copies can be compared. */
function nextHit(g: Game): number {
  const run = g.run!;
  const seq = run.enemyAttackSeq;
  const before = run.hp;
  for (let t = 0; t < 30 && run.enemyAttackSeq === seq; t += 0.05) step(g, 0.05);
  return before - run.hp;
}

const copy = (g: Game): Game => JSON.parse(JSON.stringify(g)) as Game;

describe('what each stat is for', () => {
  it("a level brings the class's growth in every stat and one point", () => {
    const g = knight(1);
    const c = hero(g);
    // Some ranks in the health and armor lines, so the gear gives both.
    Object.assign(c.ranks, { padding: 3, facing: 3 });
    const low = heroStats(c);
    const gear = gearTotals(c);
    expect(gear.stats.health).toBeGreaterThan(0);
    expect(gear.stats.armor).toBeGreaterThan(0);
    c.level = 12;
    expect(unspentPoints(c)).toBe(11 * POINTS_PER_LEVEL);
    const grown = growthAt('knight', 12);
    const high = heroStats(c);
    // With no points placed, each stat is the class's base, its growth and the gear.
    const total = (stat: (typeof STAT_IDS)[number]) => CLASSES.knight.base[stat] + grown[stat] + gear.stats[stat];
    // Health is that total on the fights' health scale (`realHealth`).
    expect(Math.abs(high.maxHp - realHealth(total('health'), 'knight'))).toBeLessThanOrEqual(1);
    // Armor's weight against a hit is that total; the armor the climber has is the total on armor's curve.
    expect(high.armor).toBeCloseTo(realArmor(weightOf(high)), 1);
    expect(Math.abs(weightOf(high) - total('armor'))).toBeLessThanOrEqual(1);
    for (const stat of STAT_IDS) expect(grown[stat], stat).toBeGreaterThan(0);
    expect(high.maxHp).toBeGreaterThan(low.maxHp);
    expect(high.power).toBeGreaterThan(low.power);
    expect(high.armor).toBeGreaterThan(low.armor);
    expect(high.speed).toBeGreaterThan(low.speed);
    // Every level gives a little more than the last.
    for (const stat of STAT_IDS) {
      expect(growthNext('knight', 12)[stat], stat).toBeGreaterThan(growthNext('knight', 11)[stat]);
      expect(growthAt('knight', 12)[stat] + growthNext('knight', 12)[stat], stat).toBeCloseTo(growthAt('knight', 13)[stat], 8);
    }
    expect(growthAt('knight', 1)).toEqual({ health: 0, armor: 0, power: 0, speed: 0 });
  });

  it("a point adds a share of its stat's whole total, growth and gear included", () => {
    const g = knight(1);
    const c = hero(g);
    c.level = 12;
    c.ranks.padding = 3;
    const before = heroStats(c);
    expect(gearTotals(c).stats.health).toBeGreaterThan(0);
    expect(allocate(g, 'health', 1)).toBe(true);
    const one = heroStats(c);
    expect(Math.abs(one.maxHp - before.maxHp * (1 + POINT_SHARE))).toBeLessThanOrEqual(1);
    // Nothing else moves, and a second point adds as much as the first (they add up, they do not compound).
    expect(one.power).toBe(before.power);
    expect(one.armor).toBe(before.armor);
    expect(allocate(g, 'health', 1)).toBe(true);
    expect(Math.abs(heroStats(c).maxHp - before.maxHp * (1 + 2 * POINT_SHARE))).toBeLessThanOrEqual(1);
    // The same share of a bigger stat is more health: a point is worth more at a higher level.
    const gain = heroStats(c).maxHp - one.maxHp;
    c.level = 20;
    const high = heroStats(c).maxHp;
    c.points.health++;
    expect(heroStats(c).maxHp - high).toBeGreaterThan(gain);
  });

  it('experience is banked: nothing levels a climber until a level is bought', () => {
    const g = knight(1);
    const c = hero(g);
    c.points = { health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 };
    // Many times what the first levels cost, earned in a climb.
    beginClimb(g);
    c.xp = xpToNext(1) + xpToNext(2) + xpToNext(3) - 1;
    const banked = c.xp;
    for (let t = 0; t < 600 && g.run!.kills < 2 && g.run!.phase !== 'gate'; t += 0.05) step(g, 0.05);
    expect(g.run!.kills).toBeGreaterThan(0);
    expect(c.level).toBe(1);
    expect(c.xp).toBe(banked + g.run!.xp);
    expect(g.run!.xp).toBeGreaterThan(0);
    expect(g.run!.log.some((l) => l.text.startsWith('Level '))).toBe(false);
  });

  it('a level is bought with banked experience, and what is left stays banked', () => {
    const g = knight(1);
    const c = hero(g);
    c.points = { health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 };
    // Short of the price: refused, in words, and nothing changes.
    c.xp = xpToNext(1) - 1;
    expect(levelsReady(c)).toBe(0);
    expect(levelProblem(c)).toMatch(/1 more XP to level 2/);
    expect(levelUp(g)).toBe(levelProblem(c));
    expect(c.level).toBe(1);
    expect(c.xp).toBe(xpToNext(1) - 1);
    // Enough for two levels and a bit: each is bought on its own, and the rest is kept.
    c.xp = xpToNext(1) + xpToNext(2) + 7;
    const earned = xpEarned(c.level, c.xp);
    expect(levelsReady(c)).toBe(2);
    expect(levelProblem(c)).toBeNull();
    expect(levelUp(g)).toBeNull();
    expect(c.level).toBe(2);
    expect(c.xp).toBe(xpToNext(2) + 7);
    expect(unspentPoints(c)).toBe(POINTS_PER_LEVEL);
    expect(levelsReady(c)).toBe(1);
    expect(levelUp(g)).toBeNull();
    expect(c.level).toBe(3);
    expect(c.xp).toBe(7);
    expect(levelUp(g)).not.toBeNull();
    expect(c.level).toBe(3);
    // Buying levels moves experience from the bank into the level: none is lost.
    expect(xpEarned(c.level, c.xp)).toBe(earned);
    // Each level costs more than the last.
    for (let l = 1; l < LEVEL_CAP; l++) expect(xpToNext(l + 1), `level ${l + 1}`).toBeGreaterThan(xpToNext(l));
  });

  it('no level is bought past the cap, whatever is banked', () => {
    const g = knight(1);
    const c = hero(g);
    c.level = LEVEL_CAP - 1;
    c.xp = xpToNext(LEVEL_CAP - 1) + xpToNext(LEVEL_CAP) * 3;
    expect(levelsReady(c)).toBe(1);
    expect(levelUp(g)).toBeNull();
    expect(c.level).toBe(LEVEL_CAP);
    const banked = c.xp;
    expect(banked).toBe(xpToNext(LEVEL_CAP) * 3);
    expect(levelsReady(c)).toBe(0);
    expect(levelProblem(c)).toMatch(new RegExp(`Level ${LEVEL_CAP} is the highest`));
    expect(levelUp(g)).toBe(levelProblem(c));
    expect(c.level).toBe(LEVEL_CAP);
    expect(c.xp).toBe(banked);
  });

  it('a level bought in a climb adds its health at once, and at the gate the climber is whole', () => {
    const g = knight(3);
    const c = hero(g);
    intoFight(g);
    const run = g.run!;
    run.hp = Math.round(heroStats(c).maxHp / 2);
    const hp = run.hp;
    const max = heroStats(c).maxHp;
    c.xp = xpToNext(c.level);
    expect(levelUp(g)).toBeNull();
    const grown = heroStats(c).maxHp - max;
    expect(grown).toBeGreaterThan(0);
    expect(run.hp).toBe(hp + grown);
    expect(run.leveledAt).toBe(run.time);
    expect(run.log.some((l) => l.text.startsWith(`Level ${c.level}!`))).toBe(true);
    // A climber who has fallen is not raised by it.
    run.phase = 'dead';
    run.hp = 0;
    c.xp = xpToNext(c.level);
    expect(levelUp(g)).toBeNull();
    expect(run.hp).toBe(0);
    // At the gate the climber stands at full health, whatever the level adds.
    const atGate = knight(3);
    hero(atGate).xp = xpToNext(3);
    expect(atGate.run!.phase).toBe('gate');
    expect(levelUp(atGate)).toBeNull();
    expect(atGate.run!.hp).toBe(heroStats(hero(atGate)).maxHp);
  });

  it('armor stops more of a small hit than of a big one', () => {
    expect(blockShare(80, HIT_SIZE / 2)).toBeGreaterThan(blockShare(80, HIT_SIZE));
    expect(blockShare(80, HIT_SIZE)).toBeGreaterThan(blockShare(80, HIT_SIZE * 2));
    // A usual hit for the depth is blocked as the plain formula says.
    expect(blockShare(100)).toBe(0.5);

    // In a fight: an enemy at half strength gets through with well under half the damage.
    const g = knight(8, 4);
    intoFight(g);
    const weak = copy(g);
    weak.run!.enemy!.power /= 2;
    const full = nextHit(g);
    const half = nextHit(weak);
    expect(full).toBeGreaterThan(0);
    expect(half).toBeLessThan(full * 0.45);
  });

  it('big hits punch through enemy armor', () => {
    expect(blockShare(60, 300)).toBeLessThan(blockShare(60, 60));
  });

  it('enemies hit harder the longer a fight lasts', () => {
    const g = knight(25, 0);
    intoFight(g);
    // Big hits, so rounding to whole health does not blur the comparison.
    g.run!.enemy!.power *= 20;
    g.run!.enemy!.scale *= 20;
    const late = copy(g);
    late.run!.enemy!.age += 20;
    const fresh = nextHit(g);
    const angry = nextHit(late);
    // Both clocks ran on until the swing; armor does not count fury as a bigger hit, so all of it comes through.
    const at = g.run!.enemy!.age;
    expect(angry / fresh).toBeCloseTo(furyOf(at + 20) / furyOf(at), 1);
    // The first seconds of a fight are free of it.
    expect(furyOf(FURY_GRACE)).toBe(1);
  });

  it('past the hard enrage every swing hits at least twice as hard as the last', () => {
    // Enough health to stand through both swings: a swing that kills takes only what health is left.
    const g = knight(40, 0);
    intoFight(g);
    g.run!.enemy!.power *= 20;
    g.run!.enemy!.scale *= 20;
    g.run!.enemy!.age = ENRAGE_AFTER;
    const calm = copy(g);
    calm.run!.enemy!.age = ENRAGE_AFTER - 30;
    const one = nextHit(g);
    expect(g.run!.enemy!.rage).toBe(1);
    // The same swing on the same dice, one rage further in. Armor stops less of a bigger hit, so it is at least twice.
    const two = copy(g);
    two.run!.enemy!.rage = 1;
    const before = copy(two);
    before.run!.enemy!.rage = 0;
    expect(nextHit(two)).toBeGreaterThanOrEqual(2 * nextHit(before) - 1);
    expect(one).toBeGreaterThan(nextHit(calm));
  });

  it('a fight the climber cannot win and cannot lose still ends', () => {
    const g = knight(25, 24);
    intoFight(g);
    const e = g.run!.enemy!;
    // An enemy nothing can kill, hitting so softly that armor stops nearly all of it.
    e.hp = e.maxHp = 1e15;
    e.power = 1;
    let t = 0;
    while (g.run!.phase === 'fight' && t < 600) {
      step(g, 0.05);
      t += 0.05;
    }
    expect(g.run!.phase).not.toBe('fight');
    expect(t).toBeLessThan(ENRAGE_AFTER + 120);
  });

  it('speed brings skills back sooner, by the fourth root of how much faster the hits come', () => {
    // Level 1, so no growth: with no speed points and no gear, the climber is at the class's base speed.
    const g = knight(1, 0);
    const c = hero(g);
    const slow = heroStats(c);
    expect(slow.speed).toBeCloseTo(CLASSES.knight.base.speed, 5);
    c.points = { health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 };
    c.points.speed = Math.ceil(0.9 / POINT_SHARE); // +90% speed or a little more: close to twice the knight's base
    const fast = heroStats(c);
    expect(fast.speed / CLASSES.knight.base.speed).toBeGreaterThan(1.8);
    expect(skillCooldown(fast, 'bash')).toBeLessThan(skillCooldown(slow, 'bash'));
    expect(skillCooldown(slow, 'bash') / skillCooldown(fast, 'bash')).toBeCloseTo((fast.speed / slow.speed) ** TEMPO_POWER, 2);
    expect(skillCooldown(slow, 'bash')).toBeCloseTo(SKILLS.bash.cooldown!, 5);
  });
});

describe("the knight's answers to tower II", () => {
  it('Iron Will keeps big hits from slipping past armor', () => {
    const g = knight(16, 6);
    hero(g).skills = ['cleave'];
    intoFight(g);
    // A slam three times the usual size.
    g.run!.enemy!.power = g.run!.enemy!.scale * 3;
    const willed = copy(g);
    hero(willed).skills = ['cleave', 'ironwill'];
    const plain = nextHit(g);
    const held = nextHit(willed);
    expect(held).toBeLessThan(plain * 0.8);
    // It blocks what a hit 25% over the usual would lose, and no less.
    const armor = heroStats(hero(willed)).armor;
    const raw = plain / (1 - blockShare(armor, HIT_SIZE * 3));
    expect(held).toBeCloseTo(raw * (1 - blockShare(armor, HIT_SIZE * 1.25)), -1);
  });

  it('Iron Will halves poison', () => {
    const lost = (skills: string[]) => {
      const g = knight(12, 0);
      hero(g).skills = skills;
      intoFight(g);
      const run = g.run!;
      run.phase = 'walk';
      run.timer = 1e9;
      const start = heroStats(hero(g)).maxHp - 100;
      run.hp = start;
      run.poison = { dps: 10, time: 3, from: 'Test', fromType: 'spider' };
      for (let t = 0; t < 2; t += 0.05) step(g, 0.05);
      return start - run.hp;
    };
    expect(lost(['cleave'])).toBeCloseTo(20, 0);
    expect(lost(['cleave', 'ironwill'])).toBeCloseTo(10, 0);
  });

  it("Shield Bash starts the enemy's fury over", () => {
    const g = knight(8, 0);
    hero(g).skills = ['cleave', 'bash'];
    intoFight(g);
    const e = g.run!.enemy!;
    e.age = 30;
    e.hp = e.maxHp * 100;
    g.run!.cds.bash = 0.01;
    for (let t = 0; t < 0.2; t += 0.05) step(g, 0.05);
    // Fury counts from the bash; the fight's own clock, which the hard enrage reads, runs on.
    expect(e.age - (e.calmed ?? 0)).toBeLessThan(1);
    expect(e.age).toBeGreaterThan(30);
  });
});

describe('capped gear lines', () => {
  it('says a crit or cooldown line is at its cap once the total before the cap reaches it, and only then', () => {
    const g = knight();
    const c = hero(g);
    const point = GEAR_LINES.knight.find((l) => l.id === 'point')!;
    const sigil = GEAR_LINES.knight.find((l) => l.id === 'sigil')!;
    const edge = GEAR_LINES.knight.find((l) => l.stats?.power !== undefined)!;
    expect(pastCap(c, point)).toBeNull();
    expect(pastCap(c, sigil)).toBeNull();
    for (const piece of ['weapon', 'offhand', 'armor'] as const) c.tiers[piece] = 9;
    c.ranks.point = 110;
    c.ranks.sigil = 110;
    c.ranks[edge.id] = 110;
    expect(gearTotals(c).fx.haste).toBeGreaterThanOrEqual(HASTE_CAP);
    expect(pastCap(c, point)).toEqual({ what: 'crit', cap: MAX_CRIT });
    expect(pastCap(c, sigil)).toEqual({ what: 'haste', cap: HASTE_CAP });
    expect(pastCap(c, edge)).toBeNull();
    expect(heroStats(c).crit).toBe(MAX_CRIT);
  });

  it('turns crit past its cap into crit damage and haste past its cap into skill damage', () => {
    const g = knight();
    const c = hero(g);
    expect(heroStats(c).critOver).toBe(0);
    for (const piece of ['weapon', 'offhand', 'armor'] as const) c.tiers[piece] = 9;
    c.ranks.point = 110;
    c.ranks.sigil = 110;
    const s = heroStats(c);
    const crit = BASE_CRIT + gearTotals(c).stats.crit;
    expect(s.critOver).toBeCloseTo((crit - MAX_CRIT) * CRIT_OVER, 2);
    expect(s.fx.haste).toBe(HASTE_CAP);
    expect(s.fx.spellPower).toBeCloseTo(gearTotals(c).fx.spellPower + (gearTotals(c).fx.haste - HASTE_CAP) * HASTE_OVER, 5);
  });
});

describe('speed past the knee makes swings heavier, not sooner', () => {
  it('keeps the swing rate times the heft at the speed, and the rate low', () => {
    expect(swingOf(SWING_KNEE * 0.8)).toEqual({ rate: SWING_KNEE * 0.8, heft: 1 });
    for (const speed of [1.3, 2, 7, 30, 60, 250]) {
      const { rate, heft } = swingOf(speed);
      expect(rate * heft).toBeCloseTo(speed, 9);
      expect(rate).toBeLessThan(speed);
      expect(rate).toBeLessThan(4);
      expect(rate).toBeGreaterThan(swingOf(speed * 0.9).rate);
    }
  });

  it('a fast climber swings at the rate and does a speed\'s worth of damage', () => {
    // Two knights alike but for speed: the damage done in a while follows the speed, the swings the rate.
    const fight = (speedPoints: number) => {
      const g = knight(40);
      const c = hero(g);
      c.points = { health: unspentPoints(c) + c.points.health - speedPoints, armor: 0, power: 0, speed: speedPoints, wisdom: 0, luck: 0 };
      intoFight(g);
      const run = g.run!;
      run.hp = 1e12;
      const e = run.enemy!;
      const hits = run.hits;
      const from = e.hp;
      for (let t = 0; t < 40; t += 0.05) {
        run.hp = 1e12;
        step(g, 0.05);
      }
      return { speed: heroStats(c).speed, swings: run.hits - hits, dealt: from - run.enemy!.hp };
    };
    const slow = fight(0);
    const fast = fight(30);
    expect(fast.speed).toBeGreaterThan(slow.speed * 1.5);
    expect(fast.swings / 40).toBeCloseTo(swingOf(fast.speed).rate, 0);
    expect(fast.swings / slow.swings).toBeLessThan(fast.speed / slow.speed);
    // Power and health are the same, so damage a second is in step with speed (crits and the spread aside).
    const perSpeed = (r: { dealt: number; speed: number }) => r.dealt / r.speed;
    expect(perSpeed(fast) / perSpeed(slow)).toBeGreaterThan(0.85);
    expect(perSpeed(fast) / perSpeed(slow)).toBeLessThan(1.15);
  });

  it('lets the first swing on a new enemy land when it always did', () => {
    const speed = 12;
    const { rate } = swingOf(speed);
    // The swing is `head` of the way there, so it lands after (1 - head) / rate seconds: 1 / speed.
    expect((1 - swingHead(speed)) / rate).toBeCloseTo(1 / speed, 9);
    expect(swingHead(1)).toBe(0);
  });
});
