// The Pentagram (docs/specs/blood-moon.md, B16): the board the win gives, how shards light lines, what the stones
// give in stats and in a fight, stones found in the blood towers, dust and what it buys, and mending a saved board.
import { describe, expect, it } from 'vitest';
import { LINES, PLACES, POUCH_CAP, PRISM, PRISM_CHANCE, SET_ONE_ORDER, SET_TWO_ORDER, SOUL_BOSS, SOUL_PER_TIER, STONES, SUMMIT, STONE_BASE, STONE_BOSS, STONE_LINE, VISION_SOUL } from './data';
import {
  burnAt,
  chooseClass,
  dropStone,
  rollStoneTier,
  arrange,
  boardWorth,
  seekVision,
  takeVision,
  dropVision,
  visionCost,
  visionOf,
  visionProblem,
  stoneTierOdds,
  enterTower,
  beginClimb,
  fits,
  givePenta,
  graft,
  grindJunk,
  grindOf,
  hero,
  heroStats,
  litCount,
  stoneById,
  newGame,
  newPenta,
  fullPenta,
  noteReached,
  pouchOf,
  recut,
  recutCost,
  repairPenta,
  setJunk,
  setProblem,
  setStone,
  settle,
  stonePowers,
  stoneValue,
  takeOut,
  transmute,
  undoGrind,
  answered,
  bind,
  bindCost,
  bindProblem,
  calling,
  gainSoul,
  pactFigure,
  pactOf,
  pactPowers,
  pactText,
  reroll,
  autoReroll,
  autoRerollProblem,
  isUpgradeRoll,
  upgradeChance,
  rerollCost,
  statsAt,
  step,
} from './sim';
import { EMPTY_BOARD_SINCE, migrateSave } from './save';
import { roomCleared } from './run';
import { enemyHits, heroDeals, tickBleed, tickPact } from './combat';
import { carve, put, putWay, putBetter, grindStones, emptyFills, isSpare, isStepUp, lightsAt, lineFixes, setAuto, setFills, bestPlaceFor, dropRoll, keepRoll, findStone, pactNews, pactRange, seePacts, recutOdds, shardLines, graftCost, graftProblem, graftStepUps, stepUpCost, stepUps, surelyBetter, junkSpare, litAfterSet, afterSet, PLACE_LINES, spareStones, stonesAway } from './pentagram';
import type { Game, PactChoice, Penta, Stone } from './types';
import { imaginePact, keepPactVision, pactChoices, pactVisionOf, pactVisionProblem } from './pentagram';
import { simulate } from './forecast';

/** A climber before or after the win; after it, with a stone in every place unless `empty` (the board as the win gives it). */
function climber(won: boolean, empty = false): Game {
  const g = newGame(7);
  chooseClass(g, 'knight');
  for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
  if (won) noteReached(g, SUMMIT.id, SUMMIT.floors.length, true);
  if (won && !empty) hero(g).penta = fullPenta(hero(g).penta!.seed);
  return g;
}

/** A board whose every shard is one colour: every line lights. */
function allLit(p: Penta) {
  for (const id of p.board) p.stones.find((s) => s.id === id)!.shards = [0, 0, 0, 0];
  p.rev++;
}

describe('the Pentagram', () => {
  it('comes with the win, empty, the same luck for the same save, and not before', () => {
    expect(hero(climber(false)).penta).toBeUndefined();
    const a = hero(climber(true, true)).penta!;
    const b = hero(climber(true, true)).penta!;
    expect(a).toBeDefined();
    expect(a).toEqual(b);
    expect(a.stones).toEqual([]);
    expect(a.board.every((id) => id === null)).toBe(true);
    expect(litCount(a)).toBe(0);
    // A full board is a tier I stone that fits in every place.
    const full = fullPenta(3);
    full.board.forEach((id, place) => {
      const s = full.stones.find((x) => x.id === id)!;
      expect(s.tier).toBe(1);
      expect(fits(place, s.kind)).toBe(true);
    });
    // A save from after the win that has none is given one when read.
    const g = climber(true);
    delete hero(g).penta;
    givePenta(hero(g), g.save.seed);
    expect(hero(g).penta).toEqual(a);
  });

  it('takes back a board from before boards started empty when the save is read', () => {
    const g = climber(true);
    hero(g).penta!.dust = 500;
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = EMPTY_BOARD_SINCE - 1;
    const read = migrateSave(old)!;
    expect(read.chars.knight.penta).toEqual(newPenta(read.chars.knight.penta!.seed));
    expect(read.chars.knight.penta!.board.every((id) => id === null)).toBe(true);
    // A save of this version keeps its board.
    const kept = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    expect(kept.chars.knight.penta!.stones.length).toBe(10);
    expect(kept.chars.knight.penta!.dust).toBe(500);
  });

  it('has twenty lines, four at every place', () => {
    expect(LINES.length).toBe(20);
    const count = PLACES.map((_, p) => LINES.filter(([a, b]) => a === p || b === p).length);
    expect(count.every((n) => n === 4)).toBe(true);
    expect(new Set(LINES.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`)).size).toBe(20);
  });

  it('lights a line where the shards that meet on it match, and a prismatic shard matches any', () => {
    const p = fullPenta(3);
    allLit(p);
    expect(litCount(p)).toBe(20);
    expect(burnAt(p, 0)).toBeCloseTo(STONE_BASE + 4 * STONE_LINE);
    // Every colour different at one place: its four lines go dark (its neighbours cannot match all of them).
    const hour = p.stones.find((s) => s.id === p.board[0])!;
    hour.shards = [1, 2, 3, 4];
    p.rev++;
    expect(litCount(p)).toBe(16);
    hour.shards = [PRISM, PRISM, PRISM, PRISM];
    p.rev++;
    expect(litCount(p)).toBe(20);
  });

  it('turns shards to light the most it can', () => {
    const p = fullPenta(3);
    allLit(p);
    // One shard of a crossing goes to another colour: it turns it to face a dark line, and only one line goes out.
    const s = p.stones.find((x) => x.id === p.board[5])!;
    s.shards = [3, 0, 0, 0];
    p.rev++;
    expect(litCount(p)).toBe(19);
    expect(settle(p).lit.filter((x) => !x).length).toBe(1);
  });

  it('says which line each shard faces, and a shard on a dark line can never darken one', () => {
    const p = fullPenta(3);
    allLit(p);
    expect(shardLines(p, 5).every((x) => x.lit)).toBe(true);
    expect(shardLines(p, 5).map((x) => x.line).sort()).toEqual([...PLACE_LINES[5]].sort());
    // A shard on a lit line: a recut darkens it unless it comes out the same colour or prismatic.
    const lit = recutOdds(p, p.board[5]!, 0);
    expect(lit.more).toBe(0);
    expect(lit.fewer).toBeCloseTo(((1 - PRISM_CHANCE) / 5) * 4);
    const s = p.stones.find((x) => x.id === p.board[5])!;
    s.shards = [3, 0, 0, 0];
    p.rev++;
    const faces = shardLines(p, 5);
    expect(faces[0].lit).toBe(false);
    expect(faces.filter((x) => x.lit).length).toBe(3);
    expect(settle(p).lit[faces[0].line]).toBe(false);
    const dark = recutOdds(p, s.id, 0);
    expect(dark.fewer).toBe(0);
    expect(dark.more).toBeGreaterThan(0);
    expect(shardLines(p, 5)).toEqual(faces); // asking changes nothing
  });

  it('lights as many lines as any turn of the shards could', () => {
    // Every turn of every stone, tried: four stones set, the other six places empty.
    for (let seed = 1; seed <= 3; seed++) {
      const p = fullPenta(seed * 7919);
      const keep = [0, 5, 6, 1].map((i) => p.board[i]);
      p.board = p.board.map((id) => (keep.includes(id) ? id : null));
      p.rev++;
      const shards = p.board.map((id) => p.stones.find((s) => s.id === id)?.shards ?? null);
      expect(litCount(p)).toBe(bruteForce(shards));
    }
  });

  it('lights no fewer lines than a search from many random starts', () => {
    let more = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const p = fullPenta(seed * 104729);
      const shards = p.board.map((id) => p.stones.find((s) => s.id === id)!.shards);
      const local = restarts(shards, seed);
      expect(litCount(p)).toBeGreaterThanOrEqual(local);
      if (litCount(p) > local) more++;
    }
    expect(more).toBeGreaterThan(0);
  });

  it('lights the same lines whatever was done before (no path to it), and a copy does not search again', () => {
    const p = fullPenta(11);
    const before = litCount(p);
    const lit = settle(p).lit.slice();
    const spare = { id: p.next++, kind: 'heart' as const, tier: 1, shards: [0, 1, 2, 3] };
    p.stones.push(spare);
    setStone(p, 5, spare.id);
    const was = p.stones.find((s) => s.id !== spare.id && pouchOf(p).includes(s))!;
    setStone(p, 5, was.id);
    expect(litCount(p)).toBe(before);
    expect(settle(p).lit).toEqual(lit);
    const copy = JSON.parse(JSON.stringify(p)) as Penta;
    expect(copy.turns).toEqual(p.turns);
    expect(settle(copy).lit).toEqual(lit);
  });

  it('gives its small stones as shares of the stats, and its large stones their powers', () => {
    const g = climber(true);
    const c = hero(g);
    const p = c.penta!;
    allLit(p);
    const plain = { ...c, penta: undefined };
    const powers = stonePowers(c);
    expect(powers.hour).toBeCloseTo(stoneValue('hour', 1, 1));
    expect(powers.grave).toBeGreaterThan(0);
    const smalls = p.board.slice(5).map((id) => p.stones.find((s) => s.id === id)!);
    const healthShare = smalls.filter((s) => s.kind === 'heart').reduce((t, s) => t + stoneValue(s.kind, s.tier, 1), 0);
    expect(powers.health).toBeCloseTo(healthShare);
    const crit = smalls.filter((s) => s.kind === 'keen').reduce((t, s) => t + stoneValue(s.kind, s.tier, 1), 0);
    expect(heroStats(c).crit).toBeCloseTo(Math.min(heroStats(plain).crit + crit, 100), 0);
    if (healthShare > 0) expect(heroStats(c).maxHp).toBeGreaterThan(heroStats(plain).maxHp);
    // Taking a stone out changes the stats at once (the kept answer follows the board).
    const before = heroStats(c);
    for (let place = 5; place < 10; place++) takeOut(p, place);
    expect(heroStats(c)).not.toBe(before);
    expect(stonePowers(c).health).toBe(0);
  });

  it('only sets a stone where it fits: a point takes its own large stone, a crossing any small one', () => {
    const p = fullPenta(5);
    const hour = p.stones.find((s) => s.kind === 'hour')!;
    const small = p.stones.find((s) => !STONES[s.kind].big)!;
    expect(setProblem(p, 1, hour.id)).toMatch(/Pyrestone/);
    expect(setProblem(p, 5, hour.id)).toMatch(/crossing/);
    expect(setProblem(p, 0, small.id)).toMatch(/Hourstone/);
    takeOut(p, 0);
    expect(pouchOf(p)).toContain(hour);
    expect(setStone(p, 0, hour.id)).toBe(true);
    expect(pouchOf(p)).not.toContain(hour);
  });

  it('drops stones in the blood towers only, a boss at its own chance', () => {
    const g = climber(true);
    const c = hero(g);
    enterTower(g, SET_ONE_ORDER[0]);
    beginClimb(g);
    expect(dropStone(g, g.run!, false, true)).toBeNull();
    for (const id of SET_TWO_ORDER.slice(0, 2)) c.towers[id].cleared = true;
    expect(enterTower(g, SET_TWO_ORDER[2])).toBe(true);
    beginClimb(g);
    let s = dropStone(g, g.run!, false, true);
    let tries = 1;
    for (; !s && tries < 200; tries++) s = dropStone(g, g.run!, false, true);
    expect(s).not.toBeNull();
    if (!s) return;
    // A boss's stone is not certain (`STONE_BOSS`).
    let none = 0;
    for (let i = 0; i < 40; i++) if (!dropStone(g, g.run!, false, true)) none++;
    expect(none).toBeGreaterThan(0);
    expect(STONE_BOSS).toBeLessThan(1);
    expect(s.tier).toBeGreaterThanOrEqual(1);
    expect(s.tier).toBeLessThanOrEqual(5);
    expect(pouchOf(c.penta!)).toContain(s);
    // A full pouch grinds what is found when it is no step up anywhere (every set stone is of a higher tier).
    while (pouchOf(c.penta!).length < POUCH_CAP) c.penta!.stones.push({ ...s, id: c.penta!.next++ });
    for (const id of c.penta!.board) c.penta!.stones.find((x) => x.id === id)!.tier = 5;
    const dust = c.penta!.dust;
    for (let i = 0; i < 200 && c.penta!.dust === dust; i++) expect(dropStone(g, g.run!, false, true)).toBeNull();
    expect([1, 2, 3, 4, 5].map(grindOf)).toContain(c.penta!.dust - dust);
  });

  it('rolls a stone tier round the tower tier: lower often, higher seldom, the same rule in every blood tower', () => {
    expect(stoneTierOdds(SET_ONE_ORDER[0])).toEqual([]);
    const all = SET_TWO_ORDER.map((id) => stoneTierOdds(id));
    all.forEach((odds, t) => {
      expect(odds.length).toBe(5);
      expect(odds.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      // The tower's own tier is the likeliest, and each tier further off is less likely.
      expect(odds.indexOf(Math.max(...odds))).toBe(t);
      for (let i = t; i < 4; i++) expect(odds[i + 1]).toBeLessThan(odds[i]);
      for (let i = t; i > 0; i--) expect(odds[i - 1]).toBeLessThan(odds[i]);
      // A tier above is rarer than a tier below.
      if (t > 0 && t < 4) expect(odds[t + 1]).toBeLessThan(odds[t - 1]);
    });
    // Every tower can drop every tier, and a higher tower is likelier to drop a high one.
    for (let t = 0; t < 4; t++) {
      expect(all[t][4]).toBeGreaterThan(0);
      expect(all[t + 1][4]).toBeGreaterThan(all[t][4]);
      expect(all[t + 1][0]).toBeLessThan(all[t][0]);
    }
    // The rolls follow the odds, on the board's own luck.
    const p = fullPenta(11);
    const n = 4000;
    const seen = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) seen[rollStoneTier(p, SET_TWO_ORDER[2]) - 1]++;
    seen.forEach((k, i) => expect(Math.abs(k / n - all[2][i])).toBeLessThan(0.03));
    expect(rollStoneTier(p, SET_ONE_ORDER[0])).toBe(0);
  });

  it('with the pouch full, grinds a junk stone, then a spare one for a step up, and keeps the better stone', () => {
    const g = climber(true);
    const p = hero(g).penta!;
    // The board is all tier I: a pouch full of tier I stones is all spare.
    while (pouchOf(p).length < POUCH_CAP) p.stones.push({ id: p.next++, kind: 'heart', tier: 1, shards: [0, 1, 2, 3] });
    expect(spareStones(p).length).toBe(POUCH_CAP);
    const oldest = spareStones(p).reduce((a, b) => (b.id < a.id ? b : a));
    let dust = p.dust;
    const found = findStone(p, 2);
    expect(found.ground).toBe(true);
    expect(found.stone?.tier).toBe(2);
    expect(pouchOf(p)).toContain(found.stone);
    expect(pouchOf(p).length).toBe(POUCH_CAP);
    expect(p.stones).not.toContain(oldest);
    expect(p.dust).toBe(dust + grindOf(1));
    // A junk stone goes before any spare, even a higher one.
    const junk = pouchOf(p).find((x) => x.tier === 2)!;
    junk.junk = true;
    dust = p.dust;
    const next = findStone(p, 2);
    expect(next.stone).not.toBeNull();
    expect(p.stones).not.toContain(junk);
    expect(p.dust).toBe(dust + grindOf(2));
    // A stone no better than the board's, with no junk, is ground itself.
    dust = p.dust;
    expect(findStone(p, 1)).toEqual({ stone: null, ground: true });
    expect(p.dust).toBe(dust + grindOf(1));
    // An away in the next tower keeps its stones: every one found is ground or kept, and the stones over tier I stay.
    const away = stonesAway(hero(g), SET_TWO_ORDER[1], 100, 0, 0);
    expect(away.found).toBe(100);
    expect(pouchOf(p).filter((x) => x.tier >= 2).length).toBeGreaterThan(50);
  });

  it('grinds the junk box to dust and can undo it, and dust recuts, grafts and transmutes', () => {
    const p = fullPenta(9);
    const loose: Stone[] = [2, 2, 3].map((tier) => ({ id: p.next++, kind: 'heart', tier, shards: [0, 1, 2, 3] }));
    p.stones.push(...loose);
    setJunk(p, loose[0].id, true);
    setJunk(p, loose[1].id, true);
    expect(grindJunk(p)).toBe(2 * grindOf(2));
    expect(p.dust).toBe(2 * grindOf(2));
    expect(undoGrind(p)).toBe(true);
    expect(p.dust).toBe(0);
    expect(pouchOf(p).length).toBe(3);
    grindJunk(p); // nothing marked now
    p.dust = 100;
    const s = loose[2];
    expect(recut(p, s.id, 0)).toBe(true);
    expect(p.dust).toBe(100 - recutCost(s));
    const was = s.kind;
    transmute(p, s.id);
    expect(s.kind).not.toBe(was);
    expect(STONES[s.kind].big).toBe(false);
    // A graft puts a better stone in a place and keeps the colours that sat there.
    const place = 5;
    const old = p.stones.find((x) => x.id === p.board[place])!;
    const colours = [...old.shards];
    s.kind = old.kind;
    expect(graft(p, place, s.id)).toBe(true);
    expect(p.board[place]).toBe(s.id);
    expect(s.shards).toEqual(colours);
    expect(p.stones).not.toContain(old);
  });

  it('grafts every stone of its own kind that betters its place, keeping the lines, while the dust lasts', () => {
    const p = fullPenta(9);
    allLit(p);
    const lit = litCount(p);
    const kindAt = (place: number) => p.stones.find((x) => x.id === p.board[place])!.kind;
    const add = (kind: Stone['kind'], tier: number, junk = false) => {
      const s: Stone = { id: p.next++, kind, tier, shards: [1, 2, 3, 4] };
      if (junk) s.junk = true;
      p.stones.push(s);
      return s.id;
    };
    const a = add(kindAt(5), 3);
    const b = add(kindAt(5), 2);
    add(kindAt(0), 2, true); // in the junk box: left alone
    add('wrath', 1); // no step up
    const big = add(kindAt(1), 2);
    const ups = stepUps(p);
    expect(ups.map((x) => x.id).sort()).toEqual([a, big, ...(PLACES.some((_, i) => i > 5 && kindAt(i) === kindAt(5)) ? [b] : [])].sort());
    expect(ups.find((x) => x.id === a)?.place).toBe(5);
    p.dust = graftCost(p.stones.find((x) => x.id === ups[0].id)!);
    expect(stepUpCost(p).payable).toBe(1);
    expect(graftStepUps(p)).toBe(1);
    p.dust = 1e6;
    expect(graftStepUps(p)).toBe(ups.length - 1);
    expect(stepUps(p)).toEqual([]);
    expect(litCount(p)).toBe(lit);
    expect(p.board[5]).toBe(a);
  });

  it('grinds a spare stone as it drops when asked to, on the same luck, and keeps every step up', () => {
    const [a, b] = [fullPenta(9), fullPenta(9)];
    allLit(a);
    allLit(b);
    expect(setAuto(a, true)).toBe(true);
    expect(setAuto(a, true)).toBe(false);
    // Tier I stones are spare on a board of tier I: with the switch on they never reach the pouch.
    for (let i = 0; i < 20; i++) {
      expect(findStone(a, 1)).toEqual({ stone: null, ground: true });
      findStone(b, 1);
    }
    expect(pouchOf(a).length).toBe(0);
    expect(a.dust).toBe(20 * grindOf(1));
    expect(pouchOf(b).length).toBe(20);
    expect(a.seed).toBe(b.seed);
    // A step up is kept.
    const up = findStone(a, 2).stone!;
    expect(isSpare(a, up)).toBe(false);
    expect(pouchOf(a)).toContain(up);
    setAuto(a, false);
    expect(findStone(a, 1).stone).not.toBeNull();
    // A saved board keeps the switch only as a plain true.
    const c = { penta: { ...structuredClone(a), auto: 'yes' as unknown as boolean } } as Parameters<typeof repairPenta>[0];
    repairPenta(c);
    expect(c.penta!.auto).toBeUndefined();
  });

  it('puts a stone in the better way: a graft where its own shards would darken the board, a Set where they would not', () => {
    const p = fullPenta(9);
    allLit(p);
    const old = stoneById(p, p.board[0])!;
    // A higher tier with shards that match nothing: set, it would darken its four lines; grafted, all stay lit.
    const clash: Stone = { id: p.next++, kind: old.kind, tier: old.tier + 1, shards: [1, 2, 3, 4] };
    p.stones.push(clash);
    p.dust = 0;
    // No dust: a Set is the only way.
    expect(putWay(p, 0, clash.id)).toMatchObject({ graft: false, cost: 0 });
    p.dust = 100;
    const way = putWay(p, 0, clash.id)!;
    expect(way).toMatchObject({ graft: true, cost: graftCost(clash) });
    expect(litCount(way.after)).toBe(LINES.length);
    // The copy is a copy: nothing moved on the board yet.
    expect(p.board[0]).toBe(old.id);
    expect(put(p, 0, clash.id)).toBe(true);
    expect(p.board[0]).toBe(clash.id);
    expect(litCount(p)).toBe(LINES.length);
    expect(p.dust).toBe(100 - graftCost(clash));
    // The same colours at a higher tier: the free Set is as good, so it is the way, and the old stone is kept.
    const same: Stone = { id: p.next++, kind: old.kind, tier: clash.tier + 1, shards: [0, 0, 0, 0] };
    p.stones.push(same);
    expect(putWay(p, 0, same.id)).toMatchObject({ graft: false, cost: 0 });
    expect(put(p, 0, same.id)).toBe(true);
    expect(pouchOf(p)).toContain(clash);
    // A stone on the board, or one that does not fit, has no way.
    expect(putWay(p, 1, same.id)).toBeNull();
  });

  it('puts every better stone in at one press, and grinds a handful with one undo', () => {
    const p = newPenta(3);
    const add = (kind: Stone['kind'], tier: number, shards = [0, 0, 0, 0]) => {
      const s: Stone = { id: p.next++, kind, tier, shards };
      p.stones.push(s);
      return s;
    };
    add('hour', 1);
    add('heart', 1);
    expect(putBetter(p)).toBe(2);
    const up = add('hour', 2, [1, 2, 3, 4]);
    p.dust = 100;
    expect(putBetter(p)).toBe(1);
    expect(p.board[0]).toBe(up.id);
    expect(putBetter(p)).toBe(0);
    const spare = [add('hour', 1), add('hour', 1)];
    const dust = p.dust;
    expect(grindStones(p, spare.map((x) => x.id))).toBe(2 * grindOf(1));
    expect(pouchOf(p)).not.toContain(spare[0]);
    expect(undoGrind(p)).toBe(true);
    expect(p.dust).toBe(dust);
    expect(pouchOf(p).length).toBe(2);
    expect(pouchOf(p).some((x) => x.junk)).toBe(false);
    expect(grindStones(p, [])).toBe(0);
  });

  it('sets the better stones the same way whatever order the page weighed them in', () => {
    // the page weighs a few a frame, and a stone just found comes last: taken in that order, this board ended a line darker
    const p = newPenta(35 * 7919);
    for (let i = 0; i < 22; i++) findStone(p, 1 + ((35 + i) % 3));
    putBetter(p);
    for (const tier of [2, 3]) findStone(p, tier);
    const lights = pouchOf(p)
      .filter((s) => !isStepUp(p, s))
      .map((s): [number, number] => [s.id, lightsAt(p, s.id)]);
    const set = (order: [number, number][]) => {
      const q = structuredClone(p);
      putBetter(q, order);
      return [litCount(q), ...q.board];
    };
    const last = (n: number) => [...lights.slice(n), ...lights.slice(0, n)];
    for (let n = 1; n < lights.length; n++) expect(set(last(n))).toEqual(set(lights));
    expect(set([...lights].reverse())).toEqual(set(lights));
  });

  it('fills every empty place with the best stone that fits it', () => {
    const p = newPenta(3);
    const add = (kind: Stone['kind'], tier: number) => p.stones.push({ id: p.next++, kind, tier, shards: [0, 1, 2, 3] });
    add('hour', 1);
    add('hour', 3);
    add('heart', 2);
    add('heart', 2);
    add('iron', 2);
    add('wrath', 1);
    p.rev++;
    const fills = emptyFills(p);
    expect(fills.find((f) => f.place === 0)?.id).toBe(2);
    // A crossing takes the highest tier, and a kind the board does not hold before a second of one it does.
    const kinds = fills.filter((f) => f.place >= 5).map((f) => stoneById(p, f.id)!.kind);
    expect(kinds).toEqual(['heart', 'iron', 'heart', 'wrath']);
    expect(setFills(p)).toBe(fills.length);
    expect(emptyFills(p)).toEqual([]);
    expect(p.board.filter((id) => id != null).length).toBe(5);
  });

  it('calls surely better exactly the stones that fill an empty place or are a sure step up', () => {
    const p = newPenta(3);
    const add = (kind: Stone['kind'], tier: number) => (p.stones.push({ id: p.next++, kind, tier, shards: [0, 1, 2, 3] }), p.next - 1);
    const [low, high] = [add('hour', 1), add('hour', 3)];
    // One place, two stones for it: the dock and the finds' toast name the one that would go in, not both.
    expect([...surelyBetter(p)]).toEqual([high]);
    expect(setFills(p)).toBe(1);
    expect(surelyBetter(p).has(low)).toBe(false);
    const full = fullPenta(9);
    const more: Stone = { id: full.next++, kind: 'hour', tier: 9, shards: [1, 2, 3, 4] };
    full.stones.push(more);
    full.rev++;
    expect(surelyBetter(full)).toEqual(new Set(stepUps(full).map((u) => u.id)));
  });

  it('lists the ways to light a dark line, and each one that is sure lights it', () => {
    const p = fullPenta(9);
    allLit(p);
    expect(lineFixes(p, 0)).toBeNull();
    // The top point shows every line another colour: its four lines go dark.
    const top = stoneById(p, p.board[0])!;
    top.shards = [1, 1, 1, 1];
    p.rev++;
    const line = PLACE_LINES[0][0];
    expect(settle(p).lit[line]).toBe(false);
    const now = litCount(p);
    // In the pouch: its own kind in the board's colour, which lights all four; and one that lights nothing.
    p.stones.push({ id: p.next++, kind: top.kind, tier: 1, shards: [0, 0, 0, 0] }, { id: p.next++, kind: top.kind, tier: 1, shards: [2, 2, 2, 2] });
    p.chisels = 1;
    p.dust = 100;
    p.rev++;
    const fx = lineFixes(p, line)!;
    expect(fx.empty).toBe(-1);
    expect(fx.faces.sort()).toEqual([0, 1]);
    expect(fx.sets).toEqual([{ place: 0, id: p.next - 2, lit: 20 }]);
    expect(lightsAt(p, p.next - 2)).toBe(0);
    expect(lightsAt(p, p.next - 1)).toBe(-1);
    // A recut of a shard on a dark line can only light more.
    expect(fx.recuts.map((r) => r.place).sort()).toEqual([...LINES[line]].sort());
    for (const r of fx.recuts) expect(r.fewer).toBe(0);
    expect(fx.recuts.find((r) => r.place === 0)!.more).toBeGreaterThan(0);
    // The carving it names lights the line.
    const c = structuredClone(p);
    expect(carve(c, fx.carve!.id, fx.carve!.shard, fx.carve!.colour)).toBe(true);
    expect(litCount(c)).toBeGreaterThan(now);
    expect(settle(c).lit[line]).toBe(true);
    // A line that ends at an empty place waits for a stone: the best in the pouch that fits.
    takeOut(p, 0);
    const waits = lineFixes(p, line)!;
    expect(waits.empty).toBe(0);
    expect(waits.sets.map((f) => f.place)).toEqual([0, 0, 0]);
    expect(waits.recuts).toEqual([]);
  });

  it('keeps a stone with a prismatic shard out of the spare while a line is dark', () => {
    const p = fullPenta(9);
    allLit(p);
    const plain: Stone = { id: p.next++, kind: 'heart', tier: 1, shards: [0, 1, 2, 3] };
    const prism: Stone = { id: p.next++, kind: 'heart', tier: 1, shards: [0, PRISM, 2, 3] };
    p.stones.push(plain, prism);
    p.rev++;
    expect(spareStones(p)).toEqual(expect.arrayContaining([plain, prism]));
    p.stones.find((x) => x.id === p.board[0])!.shards = [1, 2, 3, 4];
    p.rev++;
    expect(litCount(p)).toBeLessThan(20);
    expect(spareStones(p)).toContain(plain);
    expect(spareStones(p)).not.toContain(prism);
  });

  it('aims a small stone at its own kind, never sideways while its kind is set', () => {
    const p = fullPenta(9);
    const kinds = ['keen', 'iron', 'heart', 'keen', 'quick'] as const;
    kinds.forEach((kind, i) => Object.assign(p.stones.find((x) => x.id === p.board[5 + i])!, { kind, tier: 3 }));
    p.rev++;
    const add = (kind: Stone['kind'], tier: number) => {
      const s = { id: p.next++, kind, tier, shards: [0, 1, 2, 3] };
      p.stones.push(s);
      return s.id;
    };
    // Same tier: its own place (and the card says "No gain"), not the first Keen.
    expect(bestPlaceFor(p, add('heart', 3))).toBe(7);
    expect(bestPlaceFor(p, add('iron', 3))).toBe(6);
    expect(bestPlaceFor(p, add('quick', 3))).toBe(9);
    expect(graftProblem(p, 7, add('heart', 3))).toMatch(/^No gain/);
    // A step up goes to its own kind's lowest.
    p.stones.find((x) => x.id === p.board[8])!.tier = 2;
    p.rev++;
    expect(bestPlaceFor(p, add('keen', 4))).toBe(8);
    // An empty crossing before a set one of its kind at the same tier.
    takeOut(p, 9);
    expect(bestPlaceFor(p, add('heart', 3))).toBe(9);
    // Only a kind set nowhere goes to the lowest crossing.
    expect(bestPlaceFor(p, add('wrath', 3))).toBe(9);
    setStone(p, 9, add('quick', 3));
    expect(bestPlaceFor(p, add('wrath', 3))).toBe(8);
    // Every crossing IV, Heart V stones: each Heart V goes to the Heart's place, the second there finds no gain.
    for (const id of p.board.slice(5)) p.stones.find((x) => x.id === id)!.tier = 4;
    p.rev++;
    const first = add('heart', 5);
    expect(bestPlaceFor(p, first)).toBe(7);
    p.dust = 1e6;
    expect(graft(p, 7, first)).toBe(true);
    const second = add('heart', 5);
    expect(bestPlaceFor(p, second)).toBe(7);
    expect(graftProblem(p, 7, second)).toMatch(/^No gain/);
  });

  it('refuses a graft that gains nothing, aims a stone where it is best put, and junks only the spare', () => {
    const p = fullPenta(9);
    p.dust = 1000;
    const place = 5;
    const old = p.stones.find((x) => x.id === p.board[place])!;
    const same = { id: p.next++, kind: old.kind, tier: old.tier, shards: [0, 1, 2, 3] };
    const other = { id: p.next++, kind: (old.kind === 'heart' ? 'iron' : 'heart') as Stone['kind'], tier: old.tier, shards: [0, 1, 2, 3] };
    p.stones.push(same, other);
    expect(graftProblem(p, place, same.id)).toMatch(/^No gain/);
    expect(graftProblem(p, place, other.id)).toBeNull(); // another kind changes the stat
    // A small stone goes to a crossing with its own kind at a lower tier, the lowest first.
    const up = { id: p.next++, kind: old.kind, tier: 3, shards: [0, 1, 2, 3] };
    p.stones.push(up);
    expect(bestPlaceFor(p, up.id)).toBe(PLACES.findIndex((_, i) => i >= 5 && p.stones.find((x) => x.id === p.board[i])?.kind === old.kind));
    // ...or to an empty crossing before any set one; a large stone to its own point.
    const out = p.board[7]!;
    takeOut(p, 7);
    const lone = { id: p.next++, kind: 'keen' as const, tier: 1, shards: [0, 1, 2, 3] };
    p.stones.push(lone);
    if (!p.board.some((id) => p.stones.find((x) => x.id === id)?.kind === 'keen')) expect(bestPlaceFor(p, lone.id)).toBe(7);
    const big = { id: p.next++, kind: 'grave' as const, tier: 2, shards: [0, 1, 2, 3] };
    p.stones.push(big);
    expect(bestPlaceFor(p, big.id)).toBe(4);
    // Spare: no step up anywhere it fits. The tier 1 stones are spare once every crossing is filled again.
    setStone(p, 7, out);
    const spare = spareStones(p).map((x) => x.id);
    expect(spare).toContain(same.id);
    expect(spare).not.toContain(up.id);
    expect(spare).not.toContain(big.id);
    expect(junkSpare(p)).toBe(spare.length);
    expect(spareStones(p)).toEqual([]);
    expect(pouchOf(p).filter((x) => x.junk).map((x) => x.id)).toEqual(spare);
  });

  it('says what a Set would do to the lines without doing it', () => {
    const p = fullPenta(3);
    allLit(p);
    const loose = { id: p.next++, kind: 'heart' as const, tier: 2, shards: [1, 2, 3, 4] };
    p.stones.push(loose);
    const before = JSON.stringify(p.board);
    expect(litAfterSet(p, 5, loose.id)).toBeLessThan(20);
    const after = afterSet(p, 5, loose.id);
    expect(after.board).toBe(litAfterSet(p, 5, loose.id));
    expect(after.here).toBeLessThanOrEqual(4);
    expect(JSON.stringify(p.board)).toBe(before);
    expect(litCount(p)).toBe(20);
  });

  it('bleeds out what the Bloodstone owes, forgives it when the room is won, and reaps the nearly dead', () => {
    const g = climber(true);
    const c = hero(g);
    c.towers[SET_TWO_ORDER[0]].cleared = false;
    enterTower(g, SET_TWO_ORDER[0]);
    beginClimb(g);
    let run = g.run!;
    // Step until a fight starts.
    for (let i = 0; i < 4000 && !run.enemy; i++) step(g, 0.05);
    run = g.run!;
    const e = run.enemy!;
    expect(e).toBeTruthy();
    // The Bloodstone at its cap: most of a blow is owed, not taken at once.
    const blood = c.penta!.stones.find((s) => s.kind === 'blood')!;
    blood.tier = 5;
    allLit(c.penta!);
    run.hp = 1e6;
    const hp = run.hp;
    enemyHits(g, run, statsAt(g));
    const owed = (run.bleed ?? []).reduce((t, b) => t + b.dps * b.time, 0);
    expect(owed).toBeGreaterThan(0);
    expect(owed / (owed + hp - run.hp)).toBeCloseTo(stonePowers(c).blood, 1);
    tickBleed(g, run, statsAt(g), 1);
    expect(run.bleed!.reduce((t, b) => t + b.dps * b.time, 0)).toBeCloseTo(owed * 0.75, 0);
    roomCleared(g, run, false);
    expect(run.bleed).toBeUndefined();
    // The Gravestone cuts down an enemy left under its line.
    const grave = stonePowers(c).grave;
    e.boss = false;
    e.final = false;
    e.armor = 0;
    e.hp = e.maxHp * grave + 0.5;
    run.enemy = e;
    heroDeals(g, run, statsAt(g), 1e-9, null);
    expect(run.enemy === null || e.hp <= 0).toBe(true);
  });

  it('Last Vigil forgives what the Bloodstone owes, and no bleed fells the climber while its moment holds', () => {
    const g = climber(true);
    const c = hero(g);
    c.towers[SET_TWO_ORDER[0]].cleared = false;
    c.perks = { ...c.perks, vigil: 1 };
    enterTower(g, SET_TWO_ORDER[0]);
    beginClimb(g);
    let run = g.run!;
    for (let i = 0; i < 4000 && !run.enemy; i++) step(g, 0.05);
    run = g.run!;
    expect(run.enemy).toBeTruthy();
    c.penta!.stones.find((s) => s.kind === 'blood')!.tier = 5;
    allLit(c.penta!);
    run.lastStand = true;
    // A blow builds a debt, then one that would fell the climber calls the vigil.
    run.hp = 1e6;
    enemyHits(g, run, statsAt(g));
    expect(run.bleed?.length).toBeGreaterThan(0);
    run.hp = 1;
    run.enemy!.power *= 1e6;
    enemyHits(g, run, statsAt(g));
    expect(run.vigil).toBe(true);
    expect(run.phase).not.toBe('dead');
    expect(run.hp).toBe(1);
    expect(run.bleed).toBeUndefined();
    // A debt owed after it (or venom) does not take the last health while the moment holds.
    run.bleed = [{ dps: 1e6, time: 4 }];
    tickBleed(g, run, statsAt(g), 0.05);
    expect(run.phase).not.toBe('dead');
    expect(run.hp).toBe(1);
    // Once it has passed, the debt fells the climber, and the stone is named.
    run.safe = 0;
    tickBleed(g, run, statsAt(g), 0.05);
    expect(run.phase).toBe('dead');
    expect(run.lastHit?.enemy).toMatch(/Bloodstone/);
  });

  it('calls a demon when every line is lit and every stone is at its tier, and only then', () => {
    const p = fullPenta(4);
    const lit = litCount(p) === 20;
    expect(answered(p)).toBe(lit ? 1 : 0);
    allLit(p);
    // Lighting it by hand does not answer until the board changes through a rule: set a stone again.
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p).find((s) => !STONES[s.kind].big)!.id);
    expect(calling(p)).toBe(1);
    expect(answered(p)).toBe(1);
    expect(p.pacts!.map((x) => x.id)).toEqual(['dirge', 'dread', 'requiem']);
    for (const s of p.stones) s.tier = 3;
    takeOut(p, 6);
    setStone(p, 6, pouchOf(p).find((s) => !STONES[s.kind].big)!.id);
    expect(answered(p)).toBe(3);
    expect(p.pacts!.length).toBe(9);
  });

  it('auto-rerolls until a roll is better in every figure, and only offers it', () => {
    const g = climber(true);
    const p = hero(g).penta!;
    allLit(p);
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p)[0].id);
    expect(isUpgradeRoll([0.5, 0.5], [0.6, 0.5])).toBe(true);
    expect(isUpgradeRoll([0.5, 0.5], [0.9, 0.4])).toBe(false);
    expect(isUpgradeRoll([0.5], [0.5])).toBe(false);
    const pact = pactOf(p, 'dirge')!;
    pact.q = [0.5, 0.5];
    expect(upgradeChance(pact)).toBeCloseTo(0.25);
    p.soul = 0;
    expect(autoRerollProblem(p, 'dirge')).toMatch(/soul power/);
    expect(autoReroll(p, 'dirge').rolls).toBe(0);
    p.soul = 100000;
    const r = autoReroll(p, 'dirge');
    expect(r.found).toBe(true);
    expect(r.soul).toBe(r.rolls * rerollCost('dirge'));
    expect(p.soul).toBe(100000 - r.soul);
    expect(pact.q).toEqual([0.5, 0.5]);
    expect(isUpgradeRoll([0.5, 0.5], pact.offer!)).toBe(true);
    // At its best, nothing can beat it.
    pact.q = [1, 1];
    expect(autoRerollProblem(p, 'dirge')).toMatch(/best/);
    // Soul for two rolls of a nearly perfect pact: it gives up and leaves no roll on offer.
    pact.q = [0.999, 0.999];
    p.soul = rerollCost('dirge') * 2;
    const none = autoReroll(p, 'dirge');
    expect(none).toEqual({ rolls: 2, found: false, soul: rerollCost('dirge') * 2 });
    expect(pact.offer).toBeUndefined();
    expect(p.soul).toBe(0);
  });

  it('weighs every pact and roll on offer in its vision, and keeps only the rows whose figures still stand', () => {
    const g = climber(true);
    const p = hero(g).penta!;
    expect(pactVisionProblem(p)).toMatch(/answered/);
    allLit(p);
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p)[0].id);
    pactOf(p, 'dread')!.offer = [0.9];
    const choices = pactChoices(p);
    expect(choices.map((c) => `${c.id}${c.offer ? '+' : ''}`)).toEqual(['dirge', 'dread', 'dread+', 'requiem']);
    // On a copy, a choice is bound with its figures, and null binds nothing.
    const q = structuredClone(p);
    imaginePact(q, choices[2]);
    expect(q.bound).toBe('dread');
    expect(pactOf(q, 'dread')!.q).toEqual([0.9]);
    expect(pactOf(q, 'dread')!.offer).toBeUndefined();
    imaginePact(q, null);
    expect(q.bound).toBeUndefined();
    expect(p.bound).toBeUndefined();
    p.soul = 0;
    const rows = choices.map((c, i) => ({ ...c, gain: [0.1, 0.5, 0.9, 0][i], error: 0.1 }));
    expect(keepPactVision(p, { tower: SET_TWO_ORDER[0], climbs: 30, rows })).toBe(false);
    p.soul = visionCost(p) + 5;
    expect(keepPactVision(p, { tower: SET_TWO_ORDER[0], climbs: 30, rows })).toBe(true);
    expect(p.soul).toBe(5);
    let v = pactVisionOf(p)!;
    expect(v.best).toMatchObject({ id: 'dread', offer: true });
    expect(v.rows.map((r) => r.gain)).toEqual([0.9, 0.5, 0.1, 0]);
    // Keeping the roll: the old figures' row goes and the offer's row is the pact's own now.
    keepRoll(p, 'dread');
    v = pactVisionOf(p)!;
    expect(v.rows.map((r) => `${r.id}${r.offer ? '+' : ''}`)).toEqual(['dread', 'dirge', 'requiem']);
    expect(v.best).toMatchObject({ id: 'dread', offer: false, gain: 0.9 });
    expect(v.unweighed).toBe(0);
    // A new roll on offer is one the vision has not seen.
    pactOf(p, 'dirge')!.offer = [0.2, 0.2];
    expect(pactVisionOf(p)!.unweighed).toBe(1);
    // Rerolled away: the figures it weighed are gone.
    pactOf(p, 'dread')!.q = [0.1];
    expect(pactVisionOf(p)!.rows.map((r) => r.id)).toEqual(['dirge', 'requiem']);
    expect(pactVisionOf(p)!.best).toBeNull();
  });

  it("plays a bound pact in a forecast, and the vision's copy leaves the board alone", () => {
    const g = climber(true);
    const p = hero(g).penta!;
    allLit(p);
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p)[0].id);
    const play = (choice: PactChoice | null) => {
      const save = structuredClone(g.save);
      imaginePact(hero({ ...g, save } as Game).penta!, choice);
      return simulate(save, { towerId: SET_TWO_ORDER[0], climbs: 3 });
    };
    // A climber that lives through a few blows of the Blood Spire.
    hero(g).level = 200;
    const none = play(null);
    const dread = play({ id: 'dread', q: [1], offer: false });
    // On the same dice, the most Dread rolls takes the climber deeper than no pact.
    expect(dread.depth[0]).toBeGreaterThan(none.depth[0]);
    expect(p.bound).toBeUndefined();
  }, 60000);

  it('binds one pact at a time (the first free), rerolls for soul power, and works only with every line lit', () => {
    const g = climber(true);
    const c = hero(g);
    const p = c.penta!;
    allLit(p);
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p)[0].id);
    expect(answered(p)).toBe(1);
    expect(bindCost(p, 'dread')).toBe(0);
    expect(bind(p, 'dread')).toBe(true);
    expect(pactPowers(c).dread).toBeCloseTo(pactFigure(pactOf(p, 'dread')!, 0));
    // Binding another is free too (the design page): switching never costs.
    expect(bindCost(p, 'dirge')).toBe(0);
    expect(bindProblem(p, 'dirge')).toBeNull();
    p.soul = 1000;
    expect(bind(p, 'dirge')).toBe(true);
    expect(p.soul).toBe(1000);
    expect(pactPowers(c).dread).toBe(0);
    expect(pactPowers(c).dirge[0]).toBeGreaterThanOrEqual(14);
    const before = [...pactOf(p, 'dirge')!.q];
    const powers = pactPowers(c).dirge;
    expect(reroll(p, 'dirge')).toBe(true);
    // A reroll only offers its figures: the pact keeps its own until they are kept.
    expect(pactOf(p, 'dirge')!.q).toEqual(before);
    expect(pactPowers(c).dirge).toEqual(powers);
    const offered = [...pactOf(p, 'dirge')!.offer!];
    expect(offered).not.toEqual(before);
    expect(dropRoll(p, 'dirge')).toBe(true);
    expect(pactOf(p, 'dirge')!.q).toEqual(before);
    expect(pactOf(p, 'dirge')!.offer).toBeUndefined();
    expect(reroll(p, 'dirge')).toBe(true);
    const kept = [...pactOf(p, 'dirge')!.offer!];
    expect(keepRoll(p, 'dirge')).toBe(true);
    expect(pactOf(p, 'dirge')!.q).toEqual(kept);
    expect(keepRoll(p, 'dirge')).toBe(false);
    expect(pactText(pactOf(p, 'dirge')!)).toMatch(/^Every \d+(\.\d)? seconds, every enemy in the room is stunned for/);
    // A dark line puts the pact to sleep.
    p.stones.find((s) => s.id === p.board[0])!.shards = [1, 2, 3, 4];
    p.rev++;
    expect(pactPowers(c).dirge[0]).toBe(0);
  });

  it('says the range of each pact figure, and has news until the Pacts tab is seen', () => {
    const p = fullPenta(4);
    allLit(p);
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p).find((s) => !STONES[s.kind].big)!.id);
    expect(answered(p)).toBe(1);
    expect(pactRange({ id: 'dread', q: [0.5] })).toBe('Rolls between 6% and 12% (now 9%)');
    expect(pactRange({ id: 'dirge', q: [0, 1] })).toBe('The first figure rolls between 14 seconds and 20 seconds (now 20 seconds); the second between 1 second and 2 seconds (now 2 seconds)');
    expect(pactNews(p)).toBe(true);
    expect(seePacts(p)).toBe(true);
    expect(pactNews(p)).toBe(false);
    p.seen = -3;
    const c = { penta: p } as unknown as Parameters<typeof repairPenta>[0];
    repairPenta(c);
    expect(p.seen).toBeUndefined();
  });

  it('makes the large stones stronger with Covenant, and Dread softens the blows taken', () => {
    const g = climber(true);
    const c = hero(g);
    const p = c.penta!;
    for (const s of p.stones) s.tier = 5;
    allLit(p);
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p)[0].id);
    expect(answered(p)).toBe(5);
    const soul = stonePowers(c).soul;
    p.soul = 1e6;
    bind(p, 'covenant');
    expect(stonePowers(c).soul).toBeCloseTo(soul * (1 + pactPowers(c).covenant));
    expect(stonePowers(c).hour).toBeLessThanOrEqual(STONES.hour.cap);
  });

  it('Dirge and Stillness hold every enemy in the room, the pack behind the one in front too', () => {
    for (const id of ['dirge', 'stillness'] as const) {
      const g = climber(true);
      const c = hero(g);
      const p = c.penta!;
      for (const s of p.stones) s.tier = 5;
      allLit(p);
      takeOut(p, 5);
      setStone(p, 5, pouchOf(p)[0].id);
      bind(p, id);
      expect(enterTower(g, SET_TWO_ORDER[0])).toBe(true);
      beginClimb(g);
      const run = g.run!;
      while (!run.enemy) step(g, 0.1);
      const front = run.enemy!;
      front.hp = front.maxHp = 1e12;
      const behind = { ...front, uid: 9001, stun: 0, frozen: 0 };
      run.pack = [behind];
      front.stun = 0;
      run.pactClock = 0;
      tickPact(g, run, statsAt(g), pactPowers(c)[id][0] + 0.01);
      expect(front.stun, id).toBeGreaterThan(0);
      expect(behind.stun, id).toBeGreaterThan(0);
      if (id === 'stillness') expect(behind.frozen).toBeGreaterThan(0);
    }
  });

  it('gains soul power from kills in the blood towers, twice from a boss', () => {
    const g = climber(true);
    const c = hero(g);
    expect(enterTower(g, SET_TWO_ORDER[0])).toBe(true);
    beginClimb(g);
    gainSoul(g, g.run!, false);
    expect(c.penta!.soul).toBe(SOUL_PER_TIER);
    gainSoul(g, g.run!, true);
    expect(c.penta!.soul).toBe(SOUL_PER_TIER * (1 + SOUL_BOSS));
  });

  it('mends a saved board: unknown stones go and the board keeps only stones that fit', () => {
    const g = climber(true);
    const c = hero(g);
    const p = c.penta!;
    p.stones.push({ id: 999, kind: 'nonsense' as never, tier: 1, shards: [0, 0, 0, 0] });
    p.board[0] = p.board[5]; // a small stone on a point, and twice on the board
    p.dust = -4;
    repairPenta(c);
    expect(p.stones.some((s) => s.id === 999)).toBe(false);
    expect(p.board[0]).toBeNull();
    expect(p.dust).toBe(0);
    expect(p.next).toBeGreaterThan(Math.max(...p.stones.map((s) => s.id)));
    p.pacts = [{ id: 'dread', q: [2] }, { id: 'dirge', q: [0.5, 0.5] }, { id: 'requiem', q: [0, 1] }, { id: 'snare', q: [0] }];
    p.bound = 'snare';
    repairPenta(c);
    expect(p.pacts.map((x) => x.id)).toEqual(['dirge', 'dread', 'requiem']);
    expect(p.pacts[1].q).toEqual([1]);
    expect(p.bound).toBeUndefined();
    c.penta = 'broken' as never;
    repairPenta(c);
    expect(c.penta).toBeUndefined();
  });

  it('keeps what a reroll offered when the save is read again: its soul power is spent', () => {
    const p = climber(true).save.chars.knight.penta!;
    allLit(p);
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p)[0].id);
    expect(answered(p)).toBe(1);
    p.soul = 1e6;
    const id = p.pacts![0].id;
    expect(reroll(p, id)).toBe(true);
    const offer = pactOf(p, id)!.offer!;
    p.pactVision = { tower: SET_TWO_ORDER[0], climbs: 40, rows: [{ id, q: [...offer], offer: true, gain: 3, error: 1 }] };
    const c = { penta: structuredClone(p) } as unknown as Parameters<typeof repairPenta>[0];
    repairPenta(c);
    expect(pactOf(c.penta!, id)!.offer).toEqual(offer);
    expect(c.penta!.pacts!.filter((x) => x.offer)).toHaveLength(1);
    // The vision's row for it still stands: it is matched by its figures.
    expect(pactVisionOf(c.penta!)?.rows).toHaveLength(1);
    // Figures that make no sense are no offer.
    pactOf(c.penta!, id)!.offer = 'x' as never;
    repairPenta(c);
    expect(pactOf(c.penta!, id)!.offer).toBeUndefined();
  });

  it('mends the last vision of the pacts and the stones of the last grind, which can come back', () => {
    for (const bad of [{}, 'x', { tower: 'nowhere', climbs: 5, rows: [{ id: 'dread', q: [1], offer: false, gain: 1, error: 1 }] }, { tower: SET_TWO_ORDER[0], climbs: 5, rows: [null, { id: 'nonsense', q: [1] }, { id: 'dread' }] }]) {
      const c = hero(climber(true));
      c.penta!.pactVision = bad as never;
      repairPenta(c);
      expect(c.penta!.pactVision, JSON.stringify(bad)).toBeUndefined();
      expect(pactVisionOf(c.penta!)).toBeNull();
    }
    const c = hero(climber(true));
    const p = c.penta!;
    const good = { id: p.next + 4, kind: 'heart' as const, tier: 2, shards: [0, 1, 2, 3] };
    p.dust = 1000;
    p.ground = [null as never, { id: 3 } as never, good];
    repairPenta(c);
    expect(p.ground).toEqual([good]);
    expect(p.next).toBeGreaterThan(good.id);
    expect(undoGrind(p)).toBe(true);
    expect(stoneById(p, good.id)).toBeTruthy();
    p.ground = [null as never];
    repairPenta(c);
    expect(undoGrind(p)).toBe(false);
  });

  it('a vision costs soul power, finds an arrangement worth no less than the board, and is laid only when taken', () => {
    const p = newPenta(5);
    expect(visionProblem(p)).toMatch(/no stones/);
    for (let i = 0; i < 30; i++) findStone(p, 1 + (i % 3));
    expect(visionCost(p)).toBe(VISION_SOUL * 3);
    expect(visionProblem(p)).toMatch(/soul power/);
    expect(seekVision(p)).toBe(false);
    p.soul = VISION_SOUL * 3 + 7;
    const board = [...p.board];
    expect(seekVision(p)).toBe(true);
    expect(p.soul).toBe(7);
    // The board is untouched until the vision is taken.
    expect(p.board).toEqual(board);
    const v = visionOf(p)!;
    expect(v.moves.length).toBeGreaterThan(0);
    expect(v.then.worth).toBeGreaterThan(v.now.worth);
    // Every stone fits its place and is used once; every place is filled when the stones allow it.
    const ids = v.board.filter((id) => id != null);
    expect(new Set(ids).size).toBe(ids.length);
    v.board.forEach((id, place) => id != null && expect(fits(place, stoneById(p, id)!.kind)).toBe(true));
    expect(takeVision(p)).toBe(true);
    expect(p.board).toEqual(v.board);
    expect(p.vision).toBeUndefined();
    expect(litCount(p)).toBe(v.then.lit);
    // A second look from the board it laid finds nothing better (the search ends where no single change helps).
    const again = arrange(p);
    expect(boardWorth(p, again).worth).toBeCloseTo(boardWorth(p).worth, 9);
    // The same stones give the same vision; a crossing keeps the kinds it held.
    const q = fullPenta(9);
    for (let i = 0; i < 15; i++) findStone(q, 1);
    const kinds = (b: (number | null)[]) => b.slice(5).map((id) => stoneById(q, id)!.kind).sort();
    expect(arrange(q)).toEqual(arrange(structuredClone(q)));
    expect(kinds(arrange(q))).toEqual(kinds(q.board));
    expect(boardWorth(q, arrange(q)).lit).toBeGreaterThanOrEqual(litCount(q));
  }, 60000);

  it('a vision ends when a stone of it is ground, and can be let go', () => {
    const p = newPenta(6);
    for (let i = 0; i < 20; i++) findStone(p, 2);
    p.soul = 10000;
    expect(seekVision(p)).toBe(true);
    const id = visionOf(p)!.board.find((x) => x != null)!;
    stoneById(p, id)!.junk = true;
    expect(visionOf(p)).toBeNull();
    expect(takeVision(p)).toBe(false);
    expect(dropVision(p)).toBe(true);
    expect(dropVision(p)).toBe(false);
  }, 60000);
});

/* Searches to hold the board's own against. */

const TURNS: number[][] = [];
const walkTurns = (left: number[], had: number[]): void => {
  if (!left.length) TURNS.push(had);
  else left.forEach((x, i) => walkTurns([...left.slice(0, i), ...left.slice(i + 1)], [...had, x]));
};
walkTurns([0, 1, 2, 3], []);

function litWith(shards: (number[] | null)[], turn: number[]): number {
  const at = (q: number, line: number) => {
    const s = shards[q];
    return s ? s[TURNS[turn[q]][PLACE_LINES[q].indexOf(line)]] : null;
  };
  return LINES.filter(([a, b], line) => {
    const x = at(a, line);
    const y = at(b, line);
    return x !== null && y !== null && (x === y || x === PRISM || y === PRISM);
  }).length;
}

/** Every turn of every set stone. */
function bruteForce(shards: (number[] | null)[]): number {
  const set = shards.flatMap((s, q) => (s ? [q] : []));
  const turn = shards.map(() => 0);
  let best = 0;
  const go = (i: number) => {
    if (i === set.length) return void (best = Math.max(best, litWith(shards, turn)));
    for (let k = 0; k < 24; k++) {
      turn[set[i]] = k;
      go(i + 1);
    }
  };
  go(0);
  return best;
}

/** Turning one stone at a time to light more, from four random starts. */
function restarts(shards: number[][], seed: number): number {
  let r = seed * 2654435761;
  const rand = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 2 ** 32);
  let best = 0;
  for (let start = 0; start < 4; start++) {
    const turn = shards.map(() => Math.floor(rand() * 24));
    let now = litWith(shards, turn);
    for (let moved = true; moved; ) {
      moved = false;
      for (let q = 0; q < shards.length; q++)
        for (let k = 0; k < 24; k++) {
          const was = turn[q];
          turn[q] = k;
          const n = litWith(shards, turn);
          if (n > now) [now, moved] = [n, true];
          else turn[q] = was;
        }
    }
    best = Math.max(best, now);
  }
  return best;
}
