import { describe, expect, it } from 'vitest';
import { CLASS_IDS, ECHO_DELAY, LEVEL_CAP, MEND_RATE, TOWERS, SET_ONE_ORDER, VENOM_STACKS, WEIGH } from './data';
import { forecast, placeAt } from './forecast';
import { beginClimb, chooseClass, enterTower, hero, heroStats, newGame, statsAt, step, weighedStats } from './sim';
import type { Act, ClassId, Game } from './types';

/** A climber at the gate of a tower, every tower before it cleared. */
function at(towerId: string, classId: ClassId = 'knight', seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  for (const id of SET_ONE_ORDER) if (id !== towerId) hero(g).towers[id].cleared = true;
  enterTower(g, towerId);
  return g;
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

/** Into the first fight, with the enemy made too tough to fall and the climber too tough to fall either. */
function standoff(g: Game) {
  const c = hero(g);
  c.level = LEVEL_CAP;
  c.points = { health: LEVEL_CAP - 1, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 };
  beginClimb(g);
  runUntil(g, (x) => x.run!.phase === 'fight' && x.run!.enemy !== null);
  const e = g.run!.enemy!;
  e.maxHp = 1e7;
  e.hp = 1e7;
  return e;
}

describe('the first tower', () => {
  it('has no rule, and every later tower has one of its own', () => {
    expect(TOWERS.crooked.rule).toBeUndefined();
    const rules = SET_ONE_ORDER.slice(1).map((id) => TOWERS[id].rule);
    expect(rules.every(Boolean)).toBe(true);
    expect(new Set(rules).size).toBe(rules.length);
  });
});

describe('stacking venom (the Twin Fangs)', () => {
  it('stacks bites up to the limit, each running its own course', () => {
    const g = at('fangs');
    const e = standoff(g);
    e.venom = true;
    e.interval = 0.3;
    runUntil(g, (x) => (x.run!.poison?.stacks?.length ?? 0) >= VENOM_STACKS, 30);
    const p = g.run!.poison!;
    expect(p.stacks).toHaveLength(VENOM_STACKS);
    expect(p.dps).toBeCloseTo(p.stacks!.reduce((t, x) => t + x.dps, 0));
    // More bites never pile on past the limit.
    runUntil(g, () => false, 3);
    expect(g.run!.poison!.stacks!.length).toBeLessThanOrEqual(VENOM_STACKS);
  });

  it('only refreshes the poison everywhere else', () => {
    const g = at('beacon');
    const e = standoff(g);
    e.venom = true;
    e.interval = 0.3;
    runUntil(g, () => false, 3);
    expect(g.run!.poison).not.toBeNull();
    expect(g.run!.poison!.stacks).toBeUndefined();
  });
});

describe('the sea mends (the Drowned Beacon)', () => {
  it('heals an enemy every second, unless it is wounded, seared or burning', () => {
    const g = at('beacon');
    const e = standoff(g);
    e.hp = e.maxHp / 2;
    e.stun = 99;
    const start = e.hp;
    runUntil(g, () => false, 1);
    // The climber's own hits are a rounding error against ten million health.
    expect(e.hp - start).toBeGreaterThan(e.maxHp * MEND_RATE * 0.9);
    for (const hold of [(x: typeof e) => (x.open = 5), (x: typeof e) => (x.sear = 5), (x: typeof e) => (x.burn = { dmg: 1, ticks: 5, next: 1 })]) {
      const g2 = at('beacon');
      const e2 = standoff(g2);
      e2.hp = e2.maxHp / 2;
      e2.stun = 99;
      hold(e2);
      runUntil(g2, () => false, 1);
      expect(e2.hp).toBeLessThanOrEqual(e2.maxHp / 2);
    }
  });

  it('cannot be stood off by a climber who turns every blow aside: past the enrage the blows land', () => {
    const g = at('beacon');
    const e = standoff(g);
    e.hp = e.maxHp / 2;
    // Bulwark up before every blow, and the enemy mending faster than the climber hurts it.
    for (let t = 0; t < 600 && g.run!.phase === 'fight'; t += 0.05) {
      g.run!.bulwark = true;
      step(g, 0.05);
    }
    expect(g.run!.phase).toBe('dead');
    expect(e.rage ?? 0).toBeGreaterThan(0);
  });

  it('does not mend anything in other towers', () => {
    const g = at('fangs');
    const e = standoff(g);
    e.hp = e.maxHp / 2;
    e.stun = 99;
    runUntil(g, () => false, 1);
    expect(e.hp).toBeLessThanOrEqual(e.maxHp / 2);
  });

  it('is held off by Ember Glyph, which sears what it hits', () => {
    const g = at('beacon', 'spellwright');
    const e = standoff(g);
    runUntil(g, (x) => (x.run!.enemy?.sear ?? 0) > 0, 10);
    expect(e.sear).toBeGreaterThan(0);
  });
});

describe('the Weighing (the Hanging Ziggurat)', () => {
  it('finds the heaviest stat and every lightest one, and leaves an even split alone', () => {
    expect(weighedStats({ health: 3, armor: 1, power: 2, speed: 0 })).toEqual({ heavy: 'health', light: ['speed'] });
    expect(weighedStats({ health: 2, armor: 2, power: 1, speed: 0 })).toEqual({ heavy: null, light: ['speed'] });
    expect(weighedStats({ health: 2, armor: 2, power: 2, speed: 2 })).toEqual({ heavy: null, light: [] });
    // Leaning on one stat and spreading the rest evenly weighs all the rest down.
    expect(weighedStats({ health: 5, armor: 1, power: 1, speed: 1 })).toEqual({ heavy: 'health', light: ['armor', 'power', 'speed'] });
  });

  it('counts the heaviest stat more and the lightest less, only in the Ziggurat', () => {
    const g = at('ziggurat');
    const c = hero(g);
    c.level = 7;
    c.points = { health: 3, armor: 1, power: 2, speed: 0, wisdom: 0, luck: 0 };
    const plain = heroStats(c);
    const weighed = heroStats(c, 'weighing');
    expect(weighed.maxHp).toBe(Math.round(plain.maxHp * (1 + WEIGH)));
    expect(weighed.speed).toBeCloseTo(plain.speed * (1 - WEIGH), 1);
    expect(weighed.armor).toBe(plain.armor);
    expect(weighed.power).toBe(plain.power);
    expect(statsAt(g)).toEqual(weighed);
    // An even split is weighed as it is.
    c.points = { health: 1, armor: 1, power: 1, speed: 1, wisdom: 0, luck: 0 };
    expect(heroStats(c, 'weighing')).toEqual(heroStats(c));
  });
});

describe('echoes (the Starless Needle)', () => {
  it('echo every timed skill a moment later, without moving the climber, only in the Needle', () => {
    const echoes = (towerId: string, classId: ClassId) => {
      const g = at(towerId, classId);
      standoff(g);
      if (classId === 'knight') hero(g).skills = ['cleave', 'bash'];
      // The run keeps only its latest moves, so watch them go by.
      const seen: Act[] = [];
      runUntil(g, (x) => {
        for (const act of x.run!.acts) if (act.echo && !seen.some((s) => s.id === act.id)) seen.push(act);
        return false;
      }, 6);
      return seen;
    };
    const spell = echoes('needle', 'spellwright');
    expect(spell.some((a) => a.kind === 'ember')).toBe(true);
    // Cleave comes with hits, not on a timer: it does not echo. Shield Bash does.
    const knight = echoes('needle', 'knight');
    expect(knight.some((a) => a.kind === 'cleave')).toBe(false);
    expect(knight.some((a) => a.kind === 'bash')).toBe(true);
    expect(echoes('ziggurat', 'spellwright')).toHaveLength(0);
  });

  it('land half as hard, ECHO_DELAY after the skill', () => {
    const g = at('needle', 'spellwright');
    const e = standoff(g);
    e.armor = 0;
    runUntil(g, (x) => x.run!.acts.some((a) => a.kind === 'ember' && !a.echo), 10);
    const cast = g.run!.acts.find((a) => a.kind === 'ember' && !a.echo)!;
    runUntil(g, (x) => x.run!.acts.some((a) => a.kind === 'ember' && a.echo), 2);
    const echo = g.run!.acts.find((a) => a.kind === 'ember' && a.echo)!;
    expect(echo.at - cast.at).toBeGreaterThanOrEqual(ECHO_DELAY - 0.05);
    expect(echo.at - cast.at).toBeLessThan(ECHO_DELAY + 0.1);
  });
});

describe('the forecast', () => {
  it('plays every tower rule exactly as a real climb does', () => {
    for (const id of SET_ONE_ORDER.slice(1)) {
      for (const classId of CLASS_IDS) {
        const g = at(id, classId, 7);
        const c = hero(g);
        c.level = 30;
        c.points = classId === 'knight' ? { health: 12, armor: 9, power: 6, speed: 2, wisdom: 0, luck: 0 } : { health: 8, armor: 3, power: 13, speed: 5, wisdom: 0, luck: 0 };
        const one = forecast(g.save, { climbs: 1, towerId: id });
        g.save.seed = Math.imul(1, 0x9e3779b1) >>> 0;
        g.save.autoClimb = false;
        enterTower(g, id);
        beginClimb(g);
        while (g.run!.phase !== 'gate') step(g, 0.05);
        const result = g.run!.result!;
        expect(placeAt(id, one.depth).floor, `${id} ${classId}`).toBe(result.floor);
        expect(placeAt(id, one.depth).roomName, `${id} ${classId}`).toBe(result.roomName);
        expect(one.seconds, `${id} ${classId}`).toBeCloseTo(result.time, 5);
      }
    }
  });

  it('counts each rule: taking a rule away changes the forecast for the same build', () => {
    for (const id of SET_ONE_ORDER.slice(1)) {
      // Strong enough to get some way in with no gear at all, so the rule has time to matter.
      const g = at(id, 'spellwright', 7);
      const c = hero(g);
      c.level = 22;
      c.points = { health: 8, armor: 3, power: 7, speed: 3, wisdom: 0, luck: 0 };
      const tower = TOWERS[id];
      const rule = tower.rule;
      const withRule = forecast(g.save, { climbs: 10, towerId: id });
      try {
        tower.rule = undefined;
        expect(forecast(g.save, { climbs: 10, towerId: id }), id).not.toEqual(withRule);
      } finally {
        tower.rule = rule;
      }
    }
  });
});
