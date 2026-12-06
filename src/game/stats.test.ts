import { describe, expect, it } from 'vitest';
import { CLASSES, ENRAGE_AFTER, FURY_GRACE, HIT_SIZE, POINT_VALUE, POINTS_PER_LEVEL, SKILLS, TEMPO_POWER, blockShare, furyOf } from './data';
import { allocate, beginClimb, chooseClass, enterTower, gearTotals, hero, heroStats, newGame, skillCooldown, step, unspentPoints } from './sim';
import type { Game } from './types';

/** A knight at the gate with points spent, so fights last a while. */
function knight(level = 8, armorPoints = 0): Game {
  const g = newGame(4242);
  chooseClass(g, 'knight');
  enterTower(g);
  const c = hero(g);
  c.level = level;
  c.points = { health: unspentPoints(c) - armorPoints, armor: armorPoints, power: 0, speed: 0 };
  return g;
}

/** Walk into the first fight and stop just before the enemy's first swing lands. */
function intoFight(g: Game) {
  beginClimb(g);
  for (let t = 0; t < 600 && !(g.run!.phase === 'fight' && g.run!.enemy); t += 0.05) step(g, 0.05);
  expect(g.run!.enemy).toBeTruthy();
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
  it('levels bring points and nothing else', () => {
    const g = knight(1);
    const low = heroStats(hero(g));
    hero(g).level = 12;
    expect(unspentPoints(hero(g))).toBe(11 * POINTS_PER_LEVEL);
    expect(heroStats(hero(g)).maxHp).toBe(low.maxHp);
    expect(heroStats(hero(g)).power).toBe(low.power);
    expect(allocate(g, 'health', 1)).toBe(true);
    // A point is worth its full value less the share the gear's forms take of the stat.
    const kept = 1 - gearTotals(hero(g)).cost.health;
    expect(kept).toBeLessThan(1);
    expect(Math.abs(heroStats(hero(g)).maxHp - (low.maxHp + POINT_VALUE.health * kept))).toBeLessThanOrEqual(1);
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
    const g = knight(8, 0);
    const c = hero(g);
    // Forms that take nothing from speed, so the climber with no speed points is at the class's base speed.
    c.form = { weapon: 'sword', offhand: 'buckler', armor: 'pilgrim' };
    const slow = heroStats(c);
    expect(slow.speed).toBeCloseTo(CLASSES.knight.base.speed, 5);
    c.points = { health: 0, armor: 0, power: 0, speed: 0 };
    c.points.speed = Math.round(1 / POINT_VALUE.speed); // about +1.0 speed: close to twice the knight's base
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
    expect(e.age).toBeLessThan(1);
  });
});
