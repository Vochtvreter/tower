import { describe, expect, it } from 'vitest';
import { CROOKED_SPIRE, GEAR_LINES, SET_ONE_ORDER, STONES, SUMMIT } from './data';
import { buildKey, changed, compareOver, differs, forecast, merge, placeAt, simulate, summarize } from './forecast';
import { alchemyOf, drink, setHunt, stock, tickPotions, beginClimb, bind, chooseClass, enterTower, fullPenta, graft, hero, newGame, noteReached, pouchOf, recut, setStone, step, takeOut } from './sim';
import type { Build, ClassId, Game } from './types';

const ROOMS = CROOKED_SPIRE.floors.reduce((n, f) => n + f.rooms.length, 0);

function atGate(classId: ClassId = 'knight', seed = 42): Game {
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
  return { points: { ...c.points }, ...change };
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
    hero(g).level = 3;
    const before = JSON.stringify(g.save);
    forecast(g.save, { build: buildOf(g, { points: { health: 0, armor: 0, power: 2, speed: 0, wisdom: 0, luck: 0 } }) });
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

  it('counts the materials a climb drops as a real climb does', () => {
    const g = atGate();
    raise(g, 8);
    const tally = simulate(g.save, { climbs: 1 });
    g.save.seed = Math.imul(1, 0x9e3779b1) >>> 0;
    enterTower(g);
    beginClimb(g);
    while (g.run!.phase !== 'gate') step(g, 0.05);
    // The climber had none before.
    expect(Object.keys(tally.mats).length).toBeGreaterThan(0);
    expect(tally.mats).toEqual(hero(g).mats);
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
    const build: Build = { points: { health: 1, armor: 0, power: 1, speed: 0, wisdom: 0, luck: 0 } };
    const tried = forecast(g.save, { build });
    expect(tried).not.toEqual(forecast(g.save));
    c.points = build.points;
    expect(forecast(g.save)).toEqual(tried);
  });

  it('keeps the ranks the gear has whatever build is tried', () => {
    const g = atGate();
    const bare = forecast(g.save, { build: buildOf(g) });
    expect(bare).toEqual(forecast(g.save));
    raise(g, 5);
    // The build names points only: the ranks come from the save.
    expect(forecast(g.save, { build: buildOf(g) })).toEqual(forecast(g.save));
    expect(forecast(g.save, { build: buildOf(g) })).not.toEqual(bare);
  });

  it('counts a clear as every room plus the health left at the end', () => {
    const g = atGate();
    const c = hero(g);
    // Strong enough to clear every time, and not so strong that it arrives unhurt.
    c.level = 14;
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
    for (const [m, n] of Object.entries(whole.matsPerMinute)) expect(parts.matsPerMinute[m]).toBeCloseTo(n, 8);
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

describe('compareOver', () => {
  it('sets two builds side by side over the climbs both played, on the same dice', () => {
    const g = atGate();
    const before = summarize(simulate(g.save, { climbs: 30 }));
    const geared: Game = JSON.parse(JSON.stringify(g)) as Game;
    raise(geared, 5);
    // The new build has only played its first ten: only those ten are compared.
    const now = summarize(simulate(geared.save, { climbs: 10 }));
    const c = compareOver(now, before)!;
    expect(c.climbs).toBe(10);
    expect(c.depth.gain).toBeGreaterThan(0);
    expect(changed(c.depth)).toBe(true);
    expect(c.gold.gain).toBeGreaterThan(0);
  });

  it('finds no change between a build and itself, however few climbs one has', () => {
    const g = atGate();
    const c = compareOver(summarize(simulate(g.save, { climbs: 10 })), summarize(simulate(g.save, { climbs: 30 })))!;
    for (const k of ['depth', 'clears', 'seconds', 'gold', 'xp'] as const) {
      expect(c[k].gain).toBeCloseTo(0, 9);
      expect(changed(c[k])).toBe(false);
    }
  });

  it('cannot pair forecasts with no shared climbs', () => {
    const g = atGate();
    expect(compareOver(summarize(simulate(g.save, { climbs: 10, from: 10 })), summarize(simulate(g.save, { climbs: 10 })))).toBeNull();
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
  it('distinguishes tower pay, hunts, perks, moon state and potion effects', () => {
    const g = atGate();
    const c = hero(g);
    const key = () => buildKey(c, 'crooked');
    const before = key();
    noteReached(g, 'crooked', 1, true);
    const farm = key();
    expect(farm).not.toBe(before);
    expect(setHunt(g, 'crooked', true)).toBe(true);
    const hunt = key();
    expect(hunt).not.toBe(farm);
    c.perks = { eye: 1 };
    expect(key()).not.toBe(hunt);
    setHunt(g, 'crooked', false);
    expect(key()).toBe(farm);
    stock(c, 'gilt');
    drink(c, 'gilt');
    const gilt = key();
    expect(gilt).not.toBe(farm);
    tickPotions(c, 0.01);
    expect(key()).toBe(gilt);
    tickPotions(c, 31);
    expect(key()).not.toBe(gilt);
    tickPotions(c, alchemyOf(c).active.gilt);
    expect(key()).toBe(farm);
    noteReached(g, SUMMIT.id, 1, true);
    expect(key()).not.toBe(farm);
  });

  it('leaves the forecast alone while a potion kept up runs down, and follows the last bottle in ever finer steps', () => {
    const c = hero(atGate());
    const a = alchemyOf(c);
    const key = () => buildKey(c, 'crooked');
    Object.assign(a, { active: { fury: 1800 }, keep: { fury: true }, shelf: { fury: 2 } });
    const full = key();
    const plain = buildKey(c, 'crooked', null, false);
    a.active.fury = 31;
    expect(key()).toBe(full);
    a.shelf.fury = 0;
    expect(key()).not.toBe(full);
    // The last bottle, from full to empty: a restart now and then, and the player's build all the while the same.
    const keys: string[] = [];
    for (let left = 1800; left > 0; left -= 5) {
      a.active.fury = left;
      if (keys.at(-1) !== key()) keys.push(key());
      expect(buildKey(c, 'crooked', null, false)).toBe(plain);
    }
    expect(keys.length).toBe(new Set(keys).size);
    expect(keys.length).toBeGreaterThan(8);
    expect(keys.length).toBeLessThan(20);
    delete a.active.fury;
    a.rev++;
    expect(buildKey(c, 'crooked', null, false)).not.toBe(plain);
  });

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
    const build: Build = { points: { health: 0, armor: 1, power: 1, speed: 0, wisdom: 0, luck: 0 } };
    const tried = buildKey(c, 'crooked', build);
    expect(tried).not.toBe(buildKey(c, 'crooked'));
    // Put the points together in another order than they are listed in.
    c.points = { speed: 0, power: 1, armor: 1, health: 0, wisdom: 0, luck: 0 };
    expect(buildKey(c, 'crooked')).toBe(tried);
  });

  it('changes when the gear is raised a rank or a tier', () => {
    const g = atGate();
    const c = hero(g);
    const keys = new Set([buildKey(c, 'crooked')]);
    c.ranks[GEAR_LINES[c.classId][0].id] = 1;
    keys.add(buildKey(c, 'crooked'));
    c.ranks[GEAR_LINES[c.classId][1].id] = 1;
    keys.add(buildKey(c, 'crooked'));
    c.tiers.armor = 1;
    keys.add(buildKey(c, 'crooked'));
    c.tiers.weapon = 1;
    keys.add(buildKey(c, 'crooked'));
    expect(keys.size).toBe(5);
  });

  it('changes with a bind, a graft and a recut on the Pentagram, and not with a stone dropped into the pouch', () => {
    const g = newGame(7);
    chooseClass(g, 'knight');
    for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
    noteReached(g, SUMMIT.id, SUMMIT.floors.length, true);
    const c = hero(g);
    c.penta = fullPenta(3);
    const p = c.penta;
    p.dust = 1e6;
    p.soul = 1e6;
    // Every line lit, so a demon answers and a pact can work.
    for (const id of p.board) p.stones.find((s) => s.id === id)!.shards = [0, 0, 0, 0];
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p).find((s) => !STONES[s.kind].big)!.id);
    const keys = new Set([buildKey(c, 'crooked')]);
    // A stone found changes no climb.
    p.stones.push({ id: p.next++, kind: 'heart', tier: 3, shards: [1, 2, 3, 4] });
    p.rev++;
    expect(buildKey(c, 'crooked')).toBe([...keys][0]);
    expect(bind(p, 'dread')).toBe(true);
    keys.add(buildKey(c, 'crooked'));
    expect(bind(p, 'dirge')).toBe(true);
    keys.add(buildKey(c, 'crooked'));
    const old = p.stones.find((s) => s.id === p.board[5])!;
    p.stones.push({ id: p.next++, kind: old.kind, tier: old.tier + 1, shards: [1, 1, 1, 1] });
    expect(graft(p, 5, p.next - 1)).toBe(true);
    keys.add(buildKey(c, 'crooked'));
    // A recut that darkens lines puts the pact to sleep and burns the stones lower.
    expect(recut(p, p.board[0]!, 0)).toBe(true);
    while (p.stones.find((s) => s.id === p.board[0])!.shards[0] === 0) recut(p, p.board[0]!, 0);
    keys.add(buildKey(c, 'crooked'));
    expect(keys.size).toBe(5);
  });
});
