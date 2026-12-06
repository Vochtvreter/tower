import { describe, expect, it } from 'vitest';
import { CROOKED_SPIRE, GEAR_LINES } from './data';
import { buildKey, differs, forecast, merge, placeAt, simulate, summarize } from './forecast';
import { beginClimb, chooseClass, enterTower, hero, newGame, setForm, step } from './sim';
import { PIECES } from './types';
import type { Build, Game } from './types';

const ROOMS = CROOKED_SPIRE.floors.reduce((n, f) => n + f.rooms.length, 0);

function atGate(classId: 'knight' | 'spellwright' = 'knight', seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

/** Raise every line of the climber's gear to `rank`: gear well ahead of a fresh climber's. */
function raise(g: Game, rank: number) {
  const c = hero(g);
  for (const line of GEAR_LINES[c.classId]) c.ranks[line.id] = rank;
}

/** The climber's own build with some parts swapped. */
function buildOf(g: Game, change: Partial<Build> = {}): Build {
  const c = hero(g);
  return { points: { ...c.points }, skills: [...c.skills], form: { ...c.form }, ...change };
}

describe('forecast', () => {
  it('gives the same answer for the same build every time', () => {
    const g = atGate();
    expect(forecast(g.save)).toEqual(forecast(g.save));
  });

  it('does not depend on where the real dice stand', () => {
    const a = atGate('knight', 1);
    const b = atGate('knight', 999);
    // Only the seed differs between the two saves.
    expect(forecast(a.save)).toEqual(forecast(b.save));
  });

  it('leaves the save it was given untouched', () => {
    const g = atGate();
    const before = JSON.stringify(g.save);
    forecast(g.save, { build: buildOf(g, { form: { ...hero(g).form, weapon: 'axe' } }) });
    expect(JSON.stringify(g.save)).toBe(before);
  });

  it('describes a fresh climber falling well short of the top', () => {
    const f = forecast(atGate().save);
    expect(f.clears).toBe(0);
    expect(f.depth).toBeGreaterThan(1);
    expect(f.depth).toBeLessThan(ROOMS - 4);
    expect(f.seconds).toBeGreaterThan(5);
    expect(f.goldPerMinute).toBeGreaterThan(0);
    expect(f.xpPerMinute).toBeGreaterThan(0);
  });

  it('matches what a real climb with the same dice does', () => {
    const g = atGate();
    const one = forecast(g.save, { climbs: 1 });
    const tally = simulate(g.save, { climbs: 1 });
    // Replay the first forecast climb for real: same seed, same build.
    g.save.seed = Math.imul(1, 0x9e3779b1) >>> 0;
    g.save.autoClimb = false;
    enterTower(g);
    beginClimb(g);
    while (g.run!.phase !== 'gate') step(g, 0.05);
    const result = g.run!.result!;
    expect(result.outcome).toBe('fell');
    expect(placeAt('crooked', one.depth).floor).toBe(result.floor);
    expect(placeAt('crooked', one.depth).roomName).toBe(result.roomName);
    expect(one.seconds).toBeCloseTo(result.time, 5);
    expect(tally.xp[0]).toBe(result.xp);
  });

  it('forecasts further with the gear raised', () => {
    const g = atGate();
    const now = forecast(g.save);
    raise(g, 5);
    expect(forecast(g.save).depth).toBeGreaterThan(now.depth + 1);
  });

  it('forecasts a build tried on the same as actually having it', () => {
    const g = atGate();
    const c = hero(g);
    c.level = 3;
    const build: Build = { points: { health: 1, armor: 0, power: 1, speed: 0 }, skills: ['bash'], form: { ...c.form, weapon: 'axe' } };
    const tried = forecast(g.save, { build });
    expect(tried).not.toEqual(forecast(g.save));
    c.points = build.points;
    c.skills = build.skills;
    c.form.weapon = build.form.weapon;
    expect(forecast(g.save)).toEqual(tried);
  });

  it('forecasts forms tried on the same as changing to them', () => {
    // Every piece in another form, on gear that has ranks, a signature step and a reforge to carry over.
    const g = atGate();
    const c = hero(g);
    raise(g, 3);
    c.sig.weapon = 1;
    c.reforged.armor = 1;
    const tried: Build['form'] = { weapon: 'mace', offhand: 'buckler', armor: 'pilgrim' };
    const options = { climbs: 40, build: buildOf(g, { form: tried }) };
    const changed: Game = JSON.parse(JSON.stringify(g)) as Game;
    for (const piece of PIECES) expect(setForm(changed, piece, tried[piece])).toBe(true);
    expect(forecast(g.save, options)).toEqual(forecast(changed.save, { climbs: options.climbs }));
    expect(forecast(g.save, options)).not.toEqual(forecast(g.save, { climbs: options.climbs }));
  });

  it('keeps the ranks the gear has whatever build is tried', () => {
    const g = atGate();
    const bare = forecast(g.save, { build: buildOf(g) });
    expect(bare).toEqual(forecast(g.save));
    raise(g, 5);
    // The build names forms only: the ranks come from the save.
    expect(forecast(g.save, { build: buildOf(g) })).toEqual(forecast(g.save));
    expect(forecast(g.save, { build: buildOf(g) })).not.toEqual(bare);
  });

  it('counts a clear as every room plus the health left at the end', () => {
    const g = atGate();
    const c = hero(g);
    // Strong enough to clear every time, and not so strong that it arrives unhurt.
    c.level = 12;
    c.points.power = 3;
    c.points.health = 3;
    c.points.armor = 2;
    const f = forecast(g.save, { climbs: 3 });
    expect(f.clears).toBe(3);
    expect(f.totalRooms).toBe(ROOMS);
    expect(f.depth).toBeGreaterThan(ROOMS);
    expect(f.depth).toBeLessThanOrEqual(ROOMS + 1);
    // A sturdier climber finishes with more health, so the forecast is deeper still.
    c.points.health += 6;
    expect(forecast(g.save, { climbs: 3 }).depth).toBeGreaterThan(f.depth);
  });

  it('records the room every run ended in, with clears in a slot of their own', () => {
    const g = atGate();
    const weak = forecast(g.save);
    expect(weak.ends).toHaveLength(ROOMS + 1);
    expect(weak.ends.reduce((n, x) => n + x, 0)).toBe(weak.climbs);
    expect(weak.ends[ROOMS]).toBe(0);
    // The average depth falls inside the range of rooms the runs ended in.
    const first = weak.ends.findIndex((n) => n > 0);
    const last = weak.ends.length - 1 - [...weak.ends].reverse().findIndex((n) => n > 0);
    expect(weak.depth).toBeGreaterThanOrEqual(first);
    expect(weak.depth).toBeLessThan(last + 1);
    const c = hero(g);
    c.level = 25;
    c.points.power = 19;
    c.points.health = 19;
    c.points.armor = 12;
    const strong = forecast(g.save, { climbs: 3 });
    expect(strong.ends[ROOMS]).toBe(3);
  });

  it('does not end every run in the same place', () => {
    // Luck has to matter: a fresh climber's runs spread over more than one room.
    const f = forecast(atGate().save, { climbs: 60 });
    expect(f.ends.filter((n) => n > 0).length).toBeGreaterThan(1);
  });

  it('reports how far luck moves the averages', () => {
    const f = forecast(atGate().save);
    expect(f.depthError).toBeGreaterThan(0);
    expect(f.depthError).toBeLessThan(1);
    expect(f.secondsError).toBeGreaterThan(0);
    expect(f.goldError).toBeGreaterThan(0);
    expect(f.xpError).toBeGreaterThan(0);
  });

  it('adds up batches to the same result as one long run', () => {
    const g = atGate();
    const whole = summarize(simulate(g.save, { climbs: 8 }));
    const parts = summarize(merge(simulate(g.save, { climbs: 5 }), simulate(g.save, { from: 5, climbs: 3 })));
    expect(parts.climbs).toBe(8);
    expect(parts.clears).toBe(whole.clears);
    expect(parts.ends).toEqual(whole.ends);
    for (const key of ['depth', 'seconds', 'goldPerMinute', 'xpPerMinute', 'depthError', 'secondsError', 'goldError', 'xpError'] as const) {
      expect(parts[key]).toBeCloseTo(whole[key], 8);
    }
  });

  it('plays different climbs in each batch', () => {
    const g = atGate();
    expect(simulate(g.save, { from: 10 })).not.toEqual(simulate(g.save, { from: 0 }));
  });
  it('says plainly when asked about a tower the climber cannot enter', () => {
    const g = newGame(1);
    chooseClass(g, 'knight');
    expect(() => simulate(g.save, { towerId: 'fangs', climbs: 1 })).toThrow(/not open/);
    expect(() => simulate(newGame(1).save, { climbs: 1 })).toThrow(/no class/);
  });

});

describe('differs', () => {
  it('only calls a change real when it is well outside the margin of error', () => {
    expect(differs(10, 10.1, 0.1, 0.1)).toBe(false);
    expect(differs(10, 10.5, 0.1, 0.1)).toBe(true);
    expect(differs(10, 9.5, 0.1, 0.1)).toBe(true);
    expect(differs(10, 10.5, 0.3, 0.3)).toBe(false);
  });

  it('sees raised gear or a stat point as real', () => {
    const g = atGate();
    const now = forecast(g.save);
    const geared: Game = JSON.parse(JSON.stringify(g)) as Game;
    raise(geared, 5);
    const better = forecast(geared.save);
    expect(differs(better.depth, now.depth, better.depthError, now.depthError)).toBe(true);
    // A level gives one point, and one point should show.
    hero(g).level = 2;
    hero(g).points.power = 1;
    const point = forecast(g.save);
    expect(differs(point.depth, now.depth, point.depthError, now.depthError)).toBe(true);
  });
});

describe('placeAt', () => {
  it('turns a depth into a floor, a room and a share of that room', () => {
    expect(placeAt('crooked', 0)).toMatchObject({ floor: 1, roomName: 'The Gate', done: 0 });
    const boss = placeAt('crooked', ROOMS - 0.5);
    expect(boss).toMatchObject({ floor: 12, roomName: 'The Belfry' });
    expect(boss.done).toBeCloseTo(0.5);
    // Anything at or past the last room still names the last room.
    expect(placeAt('crooked', ROOMS + 0.4)).toMatchObject({ floor: 12, roomName: 'The Belfry', done: 1 });
  });
});

describe('buildKey', () => {
  it('changes with the build and not with experience', () => {
    const g = atGate();
    const c = hero(g);
    const key = buildKey(c, 'crooked');
    c.xp += 5;
    expect(buildKey(c, 'crooked')).toBe(key);
    c.points.power += 1;
    expect(buildKey(c, 'crooked')).not.toBe(key);
  });

  it('is the same for a build tried on and the same build worn, however it was put together', () => {
    const g = atGate();
    const c = hero(g);
    c.level = 3;
    const build: Build = { points: { health: 0, armor: 1, power: 1, speed: 0 }, skills: [...c.skills], form: { ...c.form, weapon: 'axe' } };
    const tried = buildKey(c, 'crooked', build);
    expect(tried).not.toBe(buildKey(c, 'crooked'));
    // Put the pieces together in another order than they are listed in.
    const had = c.form;
    c.form = { armor: had.armor, weapon: build.form.weapon, offhand: had.offhand };
    c.points = { speed: 0, power: 1, armor: 1, health: 0 };
    expect(buildKey(c, 'crooked')).toBe(tried);
  });

  it('changes when the gear is raised, strengthened or reforged', () => {
    const g = atGate();
    const c = hero(g);
    const keys = new Set([buildKey(c, 'crooked')]);
    c.ranks[GEAR_LINES[c.classId][0].id] = 1;
    keys.add(buildKey(c, 'crooked'));
    c.sig.weapon = 1;
    keys.add(buildKey(c, 'crooked'));
    c.reforged.armor = 1;
    keys.add(buildKey(c, 'crooked'));
    expect(keys.size).toBe(4);
  });
});
