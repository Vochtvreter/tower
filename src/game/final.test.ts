import { describe, expect, it } from 'vitest';
import { FINAL_BOSS, FINAL_ECHO, FINAL_ENRAGE, FINAL_PHASES, FINAL_TIMEOUT, PERKS, PERK_IDS, SUMMIT, TOLL_SHOCK, SET_ONE_ORDER } from './data';
import { simulate, summarize } from './forecast';
import { farmClimbs, gainOver, goalFigure, goalScore, incomeOf, meditationTowers } from './optimize';
import { attemptFinal, bloodMoon, seaMends, beginClimb, chooseClass, costOf, enterTower, finalOpen, hero, heroStats, holdings, idleAtGate, isAttempt, newGame, ruleHere, statsAt, step, touchGate, waitAcross } from './sim';
import type { ClassId, Enemy, Game } from './types';

/** A climber at the Needle's gate with every tower cleared. */
function after(classId: ClassId = 'knight', seed = 5): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
  const c = hero(g);
  c.level = 80;
  c.points = { health: 30, armor: 15, power: 19, speed: 15, wisdom: 0, luck: 0 };
  enterTower(g, 'needle');
  return g;
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

/** Into the fight, with the boss and the climber both made too tough to fall, and the boss put in a phase (from 1). */
function standoff(g: Game, phase = 1): Enemy {
  expect(attemptFinal(g)).toBe(true);
  runUntil(g, (x) => x.run!.phase === 'fight' && x.run!.enemy !== null);
  const e = g.run!.enemy!;
  e.maxHp = 1e9;
  e.hp = 1e9 * (1 - (phase - 1) / FINAL_PHASES.length) - 1e6;
  g.run!.hp = 1e9;
  return e;
}

const full = () => Object.fromEntries(PERK_IDS.map((id) => [id, PERKS[id].max]));

describe('reaching the final boss', () => {
  it('is hidden until the Needle is cleared', () => {
    const g = newGame(5);
    chooseClass(g, 'knight');
    enterTower(g);
    expect(finalOpen(g)).toBe(false);
    expect(attemptFinal(g)).toBe(false);
    for (const id of SET_ONE_ORDER.slice(0, -1)) hero(g).towers[id].cleared = true;
    expect(finalOpen(g)).toBe(false);
    hero(g).towers.needle.cleared = true;
    expect(finalOpen(g)).toBe(true);
  });

  it('is one fight on the summit, counted as an attempt and not as a climb', () => {
    const g = after();
    const climbs = g.save.runCount;
    expect(attemptFinal(g)).toBe(true);
    expect(isAttempt(g.run)).toBe(true);
    expect(hero(g).towerId).toBe('needle');
    expect(g.save.runCount).toBe(climbs);
    expect(hero(g).towers[SUMMIT.id].attempts).toBe(1);
    runUntil(g, (x) => x.run!.phase === 'fight' && x.run!.enemy !== null);
    const e = g.run!.enemy!;
    expect(e.name).toBe(FINAL_BOSS.name);
    expect(e.final && e.tainted && e.boss).toBe(true);
    expect(g.run!.queue).toHaveLength(0);
    expect(e.xp + e.gold).toBe(0);
  });

  it('a fall ends back at the tower the climber came from, with the attempt to show, and nothing is paid', () => {
    const g = after();
    const gold = hero(g).gold;
    const xp = hero(g).xp;
    attemptFinal(g);
    runUntil(g, (x) => x.run!.phase === 'fight' && x.run!.enemy !== null);
    g.run!.enemy!.power = 1e9;
    runUntil(g, (x) => x.run!.phase === 'gate');
    const run = g.run!;
    expect(run.towerId).toBe('needle');
    expect(isAttempt(run)).toBe(false);
    expect(run.result?.towerId).toBe(SUMMIT.id);
    expect(run.result?.outcome).toBe('fell');
    expect(run.result?.final?.phase).toBe(1);
    expect(run.result?.final?.share).toBeLessThan(1);
    expect(hero(g).gold).toBe(gold);
    expect(hero(g).xp).toBe(xp);
    expect(hero(g).towers[SUMMIT.id].cleared).toBe(false);
    expect(bloodMoon(g)).toBe(false);
    expect(hero(g).towers[SUMMIT.id].share).toBe(run.result?.final?.share);
    // Back at a tower, the climbs go on as before.
    expect(idleAtGate(g)).toBe(false);
  });

  it("an attempt's result is shown as long again to a climber rising from meditation", () => {
    const g = after();
    attemptFinal(g);
    runUntil(g, (x) => x.run!.phase === 'fight' && x.run!.enemy !== null);
    g.run!.enemy!.power = 1e9;
    runUntil(g, (x) => x.run!.phase === 'gate');
    const rest = g.run!.timer;
    expect(rest).toBeGreaterThan(30);
    step(g, 20);
    touchGate(g);
    expect(g.run!.timer).toBeCloseTo(rest, 0);
    // An ordinary gate rests as briefly as ever.
    enterTower(g, 'needle');
    const usual = g.run!.timer;
    step(g, usual / 2);
    touchGate(g);
    expect(g.run!.timer).toBe(usual);
  });

  it('the gate never starts an attempt by itself', () => {
    const g = after();
    enterTower(g, SUMMIT.id);
    g.run!.result = null;
    expect(idleAtGate(g)).toBe(true);
    const at = g.run!.timer;
    step(g, 5);
    expect(g.run!.phase).toBe('gate');
    expect(g.run!.timer).toBe(at);
  });

  it('a win is recorded, pays nothing and can be tried again', () => {
    const g = after();
    const gold = hero(g).gold;
    attemptFinal(g);
    runUntil(g, (x) => x.run!.phase === 'fight' && x.run!.enemy !== null);
    g.run!.enemy!.hp = 1;
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(hero(g).towers[SUMMIT.id].cleared).toBe(true);
    // The Blood Moon begins with the win: the seam the next set attaches to.
    expect(bloodMoon(g)).toBe(true);
    expect(g.run!.result?.outcome).toBe('cleared');
    expect(g.run!.result?.final).toEqual({ share: 1, phase: expect.any(Number) });
    expect(hero(g).gold).toBe(gold);
    expect(hero(g).mats).toEqual({});
    expect(hero(g).trophies).toEqual({});
    expect(attemptFinal(g)).toBe(true);
    expect(hero(g).towers[SUMMIT.id].attempts).toBe(2);
  });
});

describe('the five phases', () => {
  it('change at even shares of its health, and a phase once reached is not left', () => {
    const g = after();
    const e = standoff(g);
    expect(e.phase).toBe(1);
    for (let phase = 2; phase <= FINAL_PHASES.length; phase++) {
      e.hp = e.maxHp * (1 - (phase - 1) / FINAL_PHASES.length) + 1;
      // Held off its mending, so one hit crosses the line.
      e.sear = 999;
      runUntil(g, () => e.phase === phase, 30);
      expect(e.phase).toBe(phase);
      expect(g.run!.finalPhase).toBe(phase);
    }
    e.hp = e.maxHp;
    runUntil(g, () => false, 5);
    expect(e.phase).toBe(FINAL_PHASES.length);
  });

  it('the Toll stuns the climber, unless they are Unshaken', () => {
    const stunned = (perks: Record<string, number>) => {
      const g = after();
      hero(g).perks = perks;
      const e = standoff(g, 1);
      e.timer = 0.01;
      runUntil(g, (x) => x.run!.heroHurtSeq > 0, 20);
      return g.run!.stunned ?? 0;
    };
    expect(stunned({})).toBeGreaterThan(0);
    expect(stunned({ unshaken: 1 })).toBe(0);
  });

  it('a stunned climber neither swings nor casts', () => {
    const g = after();
    standoff(g, 1);
    g.run!.stunned = 3;
    const hits = g.run!.hits;
    const acts = g.run!.actSeq;
    runUntil(g, () => false, 2);
    expect(g.run!.hits).toBe(hits);
    expect(g.run!.actSeq).toBe(acts);
  });

  it('Venom stacks poison with every blow, half as strong with Clean Blood', () => {
    const poison = (perks: Record<string, number>) => {
      const g = after();
      hero(g).perks = perks;
      const e = standoff(g, 2);
      runUntil(g, () => e.phase === 2, 30);
      expect(ruleHere(g)).toBe('stacking');
      e.interval = 0.4;
      runUntil(g, (x) => (x.run!.poison?.stacks?.length ?? 0) >= 2, 30);
      return g.run!.poison!.stacks![0].dps;
    };
    const plain = poison({});
    expect(plain).toBeGreaterThan(0);
    expect(poison({ clean: 1 }) / plain).toBeCloseTo(PERKS.clean.step, 1);
  });

  it('Venom passes through a ward, and without Clean Blood nothing heals while it runs', () => {
    // Before round 5's fix the Spellwright's wards soaked the poison and Siphon's healing outran it: she won without Clean Blood.
    const venom = (perks: Record<string, number>) => {
      const g = after('spellwright');
      const c = hero(g);
      c.perks = perks;
      c.skills = [];
      const e = standoff(g, 2);
      runUntil(g, () => e.phase === 2, 30);
      e.interval = 0.4;
      e.power = 0;
      runUntil(g, (x) => (x.run!.poison?.stacks?.length ?? 0) >= 3, 30);
      const stats = statsAt(g);
      const regen = stats.regen;
      // A ward far bigger than the poison, and healing far faster than it.
      (stats as { regen: number }).regen = stats.maxHp * 0.2;
      const run = g.run!;
      run.hp = stats.maxHp / 2;
      run.ward = stats.maxHp;
      const at = { hp: run.hp, ward: run.ward };
      runUntil(g, () => false, 1);
      (stats as { regen: number }).regen = regen;
      return { hp: (run.hp - at.hp) / stats.maxHp, ward: (at.ward - run.ward) / stats.maxHp };
    };
    const plain = venom({});
    expect(plain.hp).toBeLessThan(0);
    // The blows take a point each from the ward; the poison takes none of it.
    expect(plain.ward).toBeLessThan(0.005);
    const clean = venom({ clean: 1 });
    expect(clean.hp).toBeGreaterThan(0);
    expect(clean.ward).toBeLessThan(0.005);
  });

  it('Ember Glyph sears a tower’s enemy but not the final boss’s Tide: only Rending Light holds it off', () => {
    // Before round 5's fix the glyph's sear answered phase 3 for the Spellwright, and she needed no Rending Light.
    const g = after('spellwright');
    const c = hero(g);
    c.perks = {};
    c.skills = ['ember'];
    const e = standoff(g, 3);
    runUntil(g, () => e.phase === 3, 30);
    (statsAt(g) as { power: number }).power = 1;
    const seq = g.run!.actSeq;
    runUntil(g, (x) => x.run!.acts.some((a) => a.kind === 'ember') && x.run!.actSeq > seq, 30);
    expect(g.run!.acts.some((a) => a.kind === 'ember')).toBe(true);
    expect(e.sear ?? 0).toBe(0);
    expect(seaMends('mending', e)).toBe(true);
  });

  it('the Tide mends it, and Rending Light holds the mending off', () => {
    const mended = (classId: ClassId, perks: Record<string, number>) => {
      const g = after(classId);
      const c = hero(g);
      c.perks = perks;
      // No skills that press it on their own.
      c.skills = [];
      const e = standoff(g, 3);
      runUntil(g, () => e.phase === 3, 30);
      const stats = statsAt(g);
      // Hits too small to matter, so only the mending moves its health.
      (stats as { power: number }).power = 1;
      const at = e.hp;
      runUntil(g, () => false, 5);
      return e.hp - at;
    };
    expect(mended('knight', {})).toBeGreaterThan(0);
    expect(mended('knight', { rending: 1 })).toBeLessThan(0);
  });

  it('the Weighing tips the climber’s stats; Steady Heart blunts it and Unweighed ends it', () => {
    const power = (perks: Record<string, number>) => {
      const g = after();
      const c = hero(g);
      c.perks = perks;
      c.points = { health: 10, armor: 10, power: 50, speed: 9, wisdom: 0, luck: 0 };
      const e = standoff(g, 4);
      runUntil(g, () => e.phase === 4, 30);
      return { now: statsAt(g).power, plain: heroStats(c).power, weighed: heroStats(c, 'weighing').power };
    };
    const none = power({});
    expect(none.now).toBe(none.weighed);
    expect(none.weighed).not.toBe(none.plain);
    const steady = power({ steady: 2 });
    expect(steady.now).toBeCloseTo(steady.plain + (steady.weighed - steady.plain) * (1 - 2 * PERKS.steady.step));
    const un = power({ unweighed: 1 });
    expect(un.now).toBe(un.plain);
  });

  /** Into a phase with blows that do no harm of their own, so that what hurts is the phase: every loss of health over 12 seconds, as shares of the climber's health. */
  const pressure = (phase: number, perks: Record<string, number>, seconds = 12, shielded = false) => {
    const g = after();
    hero(g).perks = perks;
    hero(g).skills = [];
    const e = standoff(g, phase);
    runUntil(g, () => e.phase === phase, 30);
    e.power = 0;
    const maxHp = statsAt(g).maxHp;
    const hurts: number[] = [];
    for (let t = 0; t < seconds; t += 0.05) {
      const before = g.run!.hp;
      // Bulwark held up for good, turning every blow aside.
      if (shielded) g.run!.bulwark = true;
      step(g, 0.05);
      // A harmless blow takes 1; anything more in a step is the phase's own.
      const lost = before - g.run!.hp;
      if (lost > 2) hurts.push(lost / maxHp);
    }
    return hurts;
  };

  it('the Toll shakes the climber harder with every blow, shield or not, and Unshaken stops it', () => {
    const tolls = pressure(1, {});
    expect(tolls.length).toBeGreaterThanOrEqual(3);
    expect(tolls[0]).toBeCloseTo(TOLL_SHOCK * 1, 2);
    for (let i = 1; i < tolls.length; i++) expect(tolls[i]).toBeGreaterThan(tolls[i - 1]);
    expect(pressure(1, { unshaken: 1 })).toEqual([]);
  });

  it('the Echo sounds every blow again, louder each time, and Stillness holds it to a murmur', () => {
    const plain = pressure(5, {});
    expect(plain.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < plain.length; i++) expect(plain[i]).toBeGreaterThan(plain[i - 1]);
    const still = pressure(5, { stillness: 1 });
    expect(still.length).toBeGreaterThanOrEqual(3);
    for (const x of still) expect(x).toBeCloseTo(FINAL_ECHO * PERKS.stillness.step, 2);
  });

  it('each phase is tougher and hits harder than the one before, and without its keystone half a blow bites', () => {
    for (let i = 1; i < FINAL_PHASES.length; i++) {
      expect(FINAL_PHASES[i].tough).toBeGreaterThan(FINAL_PHASES[i - 1].tough);
      expect(FINAL_PHASES[i].blow).toBeGreaterThanOrEqual(FINAL_PHASES[i - 1].blow);
      // A keystone helps, it does not unlock (the owner's call, 2026-12-16): never a wall again. The last
      // phase's is the firmest, so the win waits for Stillness (set two's pins).
      expect(FINAL_PHASES[i].guard).toBeGreaterThanOrEqual(i === FINAL_PHASES.length - 1 ? 0.15 : 0.4);
    }
    // What a climber deals in a phase, per second of the fight, with its keystone and without.
    const dealt = (phase: number, perks: Record<string, number>) => {
      const g = after();
      hero(g).perks = perks;
      const e = standoff(g, phase);
      runUntil(g, () => e.phase === phase, 30);
      e.power = 0;
      const from = e.hp;
      runUntil(g, () => false, 20);
      return from - e.hp;
    };
    const key = (phase: number) => ({ [FINAL_PHASES[phase - 1].keystone]: 1 });
    // The Echo's health counts for more than Venom's by the two phases' toughness.
    expect(dealt(5, key(5)) / dealt(2, key(2))).toBeCloseTo(FINAL_PHASES[1].tough / FINAL_PHASES[4].tough, 1);
    expect(dealt(5, {}) / dealt(5, key(5))).toBeCloseTo(FINAL_PHASES[4].guard, 1);
  });

  it('the Unsealed Reborn does not read the phases\' toughness', () => {
    const g = after();
    const e = standoff(g, 5);
    runUntil(g, () => e.phase === 5, 30);
    e.power = 0;
    const plain = e.hp;
    runUntil(g, () => false, 10);
    const pale = plain - e.hp;
    const h = after();
    const f = standoff(h, 5);
    runUntil(h, () => f.phase === 5, 30);
    f.power = 0;
    f.moon = true;
    const before = f.hp;
    runUntil(h, () => false, 10);
    expect((before - f.hp) / pale).toBeGreaterThan(FINAL_PHASES[4].tough * 0.8);
  });

  it('the Echo sounds again behind a shield: Bulwark turns the blow aside, not its echo', () => {
    // Before round 3's fix a Knight whose Bulwark held every blow never heard the Echo and needed no Stillness.
    const shielded = pressure(5, {}, 12, true);
    expect(shielded.length).toBeGreaterThanOrEqual(3);
    expect(shielded[0]).toBeCloseTo(FINAL_ECHO, 2);
  });

  it('a later phase without its keystone lets only part of the climber’s damage bite', () => {
    const dealt = (perks: Record<string, number>) => {
      const g = after();
      hero(g).perks = perks;
      const e = standoff(g, 5);
      runUntil(g, () => e.phase === 5, 30);
      const at = e.hp;
      runUntil(g, () => false, 6);
      return at - e.hp;
    };
    const echo = FINAL_PHASES[4];
    expect(echo.guard).toBeLessThan(1);
    expect(FINAL_PHASES[0].guard).toBe(1);
    expect(dealt({}) / dealt({ stillness: 1 })).toBeCloseTo(echo.guard, 1);
  });

  it('keeps its own enrage clock, which Patience holds off', () => {
    const rages = (perks: Record<string, number>, age: number) => {
      const g = after();
      hero(g).perks = perks;
      const e = standoff(g, 1);
      e.age = age;
      e.timer = 0.01;
      runUntil(g, (x) => x.run!.enemyAttackSeq > 0, 20);
      return e.rage ?? 0;
    };
    expect(rages({}, FINAL_ENRAGE - 5)).toBe(0);
    expect(rages({}, FINAL_ENRAGE + 1)).toBe(1);
    expect(rages({ patience: 5 }, FINAL_ENRAGE + 1)).toBe(0);
  });

  it('past its enrage, Bulwark and Last Vigil no longer turn a blow aside whole', () => {
    const struck = (age: number, shielded: 'bulwark' | 'vigil') => {
      const g = after();
      hero(g).perks = { unshaken: 1 };
      const e = standoff(g, 1);
      e.age = age;
      e.timer = 0.01;
      if (shielded === 'bulwark') g.run!.bulwark = true;
      else g.run!.safe = 5;
      const hurt = g.run!.heroHurtSeq;
      runUntil(g, (x) => x.run!.enemyAttackSeq > 0, 20);
      return g.run!.heroHurtSeq > hurt;
    };
    for (const shield of ['bulwark', 'vigil'] as const) {
      expect(struck(FINAL_ENRAGE - 30, shield)).toBe(false);
      expect(struck(FINAL_ENRAGE + 1, shield)).toBe(true);
    }
  });

  it('an attempt that outlasts every clock ends as a loss in the phase it stood in', () => {
    const g = after();
    const e = standoff(g, 3);
    e.age = FINAL_TIMEOUT - 1;
    // Nothing the boss does can fell the climber here, so only the seal can end it.
    g.run!.hp = 1e30;
    runUntil(g, (x) => x.run!.phase !== 'fight', 5);
    expect(g.run!.phase).toBe('dead');
    expect(e.phase).toBe(3);
  });

  it('Last Vigil saves the climber once a room', () => {
    const g = after();
    hero(g).perks = { vigil: 1 };
    hero(g).skills = [];
    const e = standoff(g, 2);
    g.run!.hp = 5;
    g.run!.lastStand = true;
    e.timer = 0.01;
    runUntil(g, (x) => x.run!.enemyAttackSeq > 0, 20);
    expect(g.run!.phase).toBe('fight');
    expect(g.run!.vigil).toBe(true);
    expect(g.run!.safe).toBeGreaterThan(0);
    // The second time it does not.
    g.run!.safe = 0;
    g.run!.hp = 1;
    g.run!.poison = null;
    e.timer = 0.01;
    runUntil(g, (x) => x.run!.phase !== 'fight', 20);
    expect(g.run!.phase).toBe('dead');
  });
});

describe('forecasting an attempt', () => {
  it('plays it like a climb: depth is the room of the fight plus the share of its health taken', () => {
    const g = after();
    const tally = simulate(g.save, { towerId: SUMMIT.id, climbs: 4 });
    const f = summarize(tally);
    expect(f.totalRooms).toBe(2);
    expect(f.depth).toBeGreaterThanOrEqual(1);
    expect(f.depth).toBeLessThanOrEqual(3);
    // The real save is not touched, and the same dice give the same attempts.
    expect(hero(g).towers[SUMMIT.id].attempts).toBeUndefined();
    expect(simulate(g.save, { towerId: SUMMIT.id, climbs: 4 }).each).toEqual(tally.each);
    // A real attempt on the same dice ends where the forecast's did.
    const real: Game = { save: JSON.parse(JSON.stringify(g.save)), run: null };
    real.save.seed = Math.imul(1, 0x9e3779b1) >>> 0;
    enterTower(real, SUMMIT.id);
    beginClimb(real);
    runUntil(real, (x) => x.run!.phase === 'dead' || x.run!.phase === 'victory', 1800);
    const share = real.run!.phase === 'victory' ? 1 : 1 - Math.max(0, real.run!.enemy!.hp) / real.run!.enemy!.maxHp;
    if (real.run!.phase === 'dead') expect(tally.each![0][1]).toBeCloseTo(1 + Math.min(0.99, share), 5);
    else expect(tally.each![0][1]).toBeGreaterThanOrEqual(2);
  });

  it('a full tree takes more of its health than none', () => {
    const none = after();
    const all = after();
    hero(all).perks = full();
    const a = summarize(simulate(none.save, { towerId: SUMMIT.id, climbs: 6 }));
    const b = summarize(simulate(all.save, { towerId: SUMMIT.id, climbs: 6 }));
    expect(b.depth).toBeGreaterThan(a.depth);
  });
});

describe('meditating on the final boss', () => {
  it('is weighed on the summit, once the boss shows itself', () => {
    const g = newGame(5);
    chooseClass(g, 'knight');
    enterTower(g);
    expect(meditationTowers(g, 'boss')).toEqual([]);
    expect(meditationTowers(after(), 'boss')).toEqual([SUMMIT.id]);
  });

  it('counts its waits across the towers cleared, hunted only while a hunt still brings something', () => {
    const g = after();
    expect(farmClimbs(g)).toEqual(SET_ONE_ORDER.flatMap((towerId) => [true, false].map((hunt) => ({ towerId, hunt }))));
    // A whole tree ends the hunting, not the farming: with no climb played, every price left read "Needs experience".
    hero(g).perks = full();
    expect(farmClimbs(g)).toEqual(SET_ONE_ORDER.map((towerId) => ({ towerId, hunt: false })));
    const incomes = [incomeOf(simulate(g.save, { towerId: farmClimbs(g)[0].towerId, climbs: 2 }))];
    expect(waitAcross(costOf({ kind: 'level' }, hero(g)), holdings(g.save), incomes)).toBeGreaterThan(0);
  });

  it('scores an attempt by the share of its health taken, and sets a perk beside the climber on the same attempts', () => {
    const g = after();
    const base = simulate(g.save, { towerId: SUMMIT.id, climbs: 6 });
    const share = goalScore(base, 'boss');
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(1);
    expect(goalFigure(summarize(base), 'boss')[0]).toBeCloseTo(share);
    // A rank of Bane, imagined: the tainted take more damage, so more of its health goes on the very same dice.
    hero(g).perks = { eye: 1 };
    const from = simulate(g.save, { towerId: SUMMIT.id, climbs: 6 });
    hero(g).perks = { eye: 1, bane: 3 };
    const withIt = simulate(g.save, { towerId: SUMMIT.id, climbs: 6, upgrade: { kind: 'perk', perk: 'bane' } });
    const gain = gainOver(withIt, from, 'boss');
    expect(gain.climbs).toBe(6);
    expect(gain.gain).toBeGreaterThan(0);
  });

  it('a forecast of a hunt counts the trophies it brings a minute', () => {
    const g = after();
    hero(g).hunt = { crooked: true };
    const hunt = summarize(simulate(g.save, { towerId: 'crooked', climbs: 3 }));
    expect(Object.keys(hunt.trophiesPerMinute).length).toBeGreaterThan(0);
    delete hero(g).hunt;
    expect(summarize(simulate(g.save, { towerId: 'crooked', climbs: 3 })).trophiesPerMinute).toEqual({});
  });
});
