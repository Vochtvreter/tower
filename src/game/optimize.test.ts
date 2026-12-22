import { describe, expect, it } from 'vitest';
import type { Tally } from './forecast';
import { everySplit, gainOver, meditateNow, meditationProblem, meditationTowers, pathDone, playNow, quarterSplits, searchIds, searchPoints, searchTree, searchUpgrades, stepsOf } from './optimize';
import type { SearchStep, TreeResult, Want } from './optimize';
import type { Upgrade } from './sim';
import { boonAt, buyRank, costOf, holdings, imagine, levelUp, pieceCap, purchase, tierUp, upgradeKey, waitFor } from './sim';
import type { Points } from './optimize';
import { chooseClass, enterTower, hero, newGame } from './sim';
import type { Character, Game, Save } from './types';
import { POINT_IDS, STAT_IDS } from './types';
import { GEAR_LINES, TOWER_MATS, SET_ONE_ORDER, xpToNext } from './data';

const sum = (p: Points) => POINT_IDS.reduce((n, s) => n + p[s], 0);

/** Climbs that all end at exactly `depth`, as many as were asked for. */
function tallyAt(depth: number, climbs: number): Tally {
  return { towerId: 'crooked', climbs, clears: 0, depth: [depth * climbs, depth * depth * climbs], seconds: [climbs, climbs], gold: [0, 0], xp: [0, 0], elapsed: climbs, ends: [climbs], mats: {} };
}

/** Run the search against a made-up tower where a split's depth is `score(points)`, with no luck at all. */
function searchOn(budget: number, start: Points, score: (p: Points) => number) {
  const search = searchPoints(budget, start);
  let played = 0;
  let step = search.next([]);
  while (!step.done) {
    played += step.value.wants.reduce((n, w) => n + w.climbs, 0);
    step = search.next(step.value.wants.map((w) => tallyAt(score(w.points), w.climbs)));
  }
  return { ...step.value, played };
}

function atGate(level: number): Game {
  const g = newGame(7);
  chooseClass(g, 'knight');
  enterTower(g);
  hero(g).level = level;
  return g;
}

describe('point search', () => {
  it('with the experience goal, looks for the most experience a minute, not the deepest climb', () => {
    // A wall: piling into armor goes deeper, and power kills faster, which earns more a minute.
    const tally = (p: Points, climbs: number): Tally => {
      const t = tallyAt(3 + p.armor / 10, climbs);
      return { ...t, xp: [(100 + 10 * p.power) * climbs, 0], elapsed: 60 * climbs };
    };
    const run = (goal?: 'xp') => {
      const search = searchPoints(40, { health: 10, armor: 10, power: 10, speed: 10, wisdom: 0, luck: 0 }, goal ? { goal } : {});
      let step = search.next([]);
      while (!step.done) step = search.next(step.value.wants.map((w) => tally(w.points, w.climbs)));
      return step.value;
    };
    expect(run().points.armor).toBe(40);
    const xp = run('xp');
    expect(xp.points.power).toBe(40);
    expect(xp.better).toBe(true);
    expect(xp.best.xpPerMinute).toBeCloseTo(500);
  });

  it('with the experience goal, weighs wisdom and stops well short of every point in it', () => {
    // Power earns 10 a minute a point; wisdom multiplies it, less for each point (the game's own curve).
    const tally = (p: Points, climbs: number): Tally => ({ ...tallyAt(3, climbs), xp: [(100 + 10 * p.power) * (1 + boonAt('wisdom', p.wisdom, 40)) * climbs, 0], elapsed: 60 * climbs });
    const search = searchPoints(40, { health: 10, armor: 10, power: 10, speed: 10, wisdom: 0, luck: 0 }, { goal: 'xp' });
    let step = search.next([]);
    while (!step.done) {
      // Luck does nothing for experience, so the search never tries it.
      expect(step.value.wants.every((w) => w.points.luck === 0)).toBe(true);
      step = search.next(step.value.wants.map((w) => tally(w.points, w.climbs)));
    }
    expect(step.value.points.wisdom).toBeGreaterThan(0);
    expect(step.value.points.wisdom).toBeLessThan(14);
    expect(step.value.points.power + step.value.points.wisdom).toBe(40);
  });

  it('moves the goal’s own boon only: wisdom for experience, luck for gold, neither for depth', () => {
    expect(searchIds('depth')).toEqual(STAT_IDS);
    expect(searchIds('xp')).toContain('wisdom');
    expect(searchIds('xp')).not.toContain('luck');
    expect(searchIds('gold')).toContain('luck');
    expect(quarterSplits(40, searchIds('gold'))).toHaveLength(70);
    expect(quarterSplits(41, searchIds('gold')).every((p) => sum(p) === 41 && p.wisdom === 0)).toBe(true);
  });

  it('lists every split, and the splits in quarters, of a budget', () => {
    expect(everySplit(3)).toHaveLength(20);
    expect(everySplit(3).every((p) => sum(p) === 3)).toBe(true);
    expect(quarterSplits(40)).toHaveLength(35);
    expect(quarterSplits(41).every((p) => sum(p) === 41)).toBe(true);
    // A small budget rounds some quarters together.
    expect(quarterSplits(2).length).toBeLessThan(35);
  });

  it('walks to the best split far from any quarter', () => {
    // A smooth hill whose top (7 / 23 / 31 / 19) sits between the quarters of 80 points.
    const peak: Points = { health: 7, armor: 23, power: 31, speed: 19, wisdom: 0, luck: 0 };
    const score = (p: Points) => 30 - STAT_IDS.reduce((n, s) => n + ((p[s] - peak[s]) / 10) ** 2, 0);
    const even: Points = { health: 20, armor: 20, power: 20, speed: 20, wisdom: 0, luck: 0 };
    const r = searchOn(80, even, score);
    expect(r.points).toEqual(peak);
    expect(r.better).toBe(true);
    expect(r.best.depth).toBeCloseTo(30);
    expect(r.start.depth).toBeLessThan(r.best.depth);
    // Thousands of climbs, not the hundred thousand it would take to try all 91,881 splits.
    expect(r.played).toBeLessThan(6000);
    expect(r.tried).toBeLessThan(400);
  });

  it('tries every split when there are only a few', () => {
    const score = (p: Points) => p.power * 2 + p.health;
    const r = searchOn(3, { health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 }, score);
    expect(r.tried).toBe(20);
    expect(r.points).toEqual({ health: 0, armor: 0, power: 3, speed: 0, wisdom: 0, luck: 0 });
  });

  it('leaves a split be when nothing beats it', () => {
    const flat = () => 12;
    const start: Points = { health: 5, armor: 5, power: 10, speed: 0, wisdom: 0, luck: 0 };
    const r = searchOn(20, start, flat);
    expect(r.points).toEqual(start);
    expect(r.better).toBe(false);
  });

  it('spends every point of a real climber and gets further than none spent', () => {
    const g = atGate(3);
    const c = hero(g);
    const r = meditateNow(g.save, 'crooked', { points: { ...c.points } });
    expect(sum(r.points)).toBe(2);
    expect(r.best.depth).toBeGreaterThan(r.start.depth);
    // The same save always gets the same answer: all the luck is in the fixed climbs.
    expect(meditateNow(g.save, 'crooked', { points: { ...c.points } })).toEqual(r);
  }, 90_000);

  it('is free, and only at the gate with something to weigh', () => {
    const g = atGate(1);
    hero(g).gold = 0;
    const pointsOnly = { weigh: { points: true, level: false, gear: false, skills: false, tier: false } };
    expect(meditationProblem(g, pointsOnly)).toMatch(/Nothing to weigh/);
    // At level 1 there is still the next level, gear and skills to weigh.
    expect(meditationProblem(g)).toBeNull();
    hero(g).level = 10;
    expect(meditationProblem(g, pointsOnly)).toBeNull();
    expect(meditationProblem(g)).toBeNull();
    g.run!.phase = 'fight';
    expect(meditationProblem(g)).toMatch(/at the gate/);
  });

  it('looks for experience and gold in every tower unlocked, and deeper in the newest', () => {
    const g = atGate(1);
    expect(meditationTowers(g, 'depth')).toEqual([SET_ONE_ORDER[0]]);
    expect(meditationTowers(g, 'gold')).toEqual([SET_ONE_ORDER[0]]);
    hero(g).towers[SET_ONE_ORDER[0]].cleared = true;
    expect(meditationTowers(g, 'depth')).toEqual([SET_ONE_ORDER[1]]);
    expect(meditationTowers(g, 'xp')).toEqual(SET_ONE_ORDER.slice(0, 2));
  });

  it('says why each build is played', () => {
    const search = searchPoints(40, { health: 10, armor: 10, power: 10, speed: 10, wisdom: 0, luck: 0 });
    const kinds = new Set<string>();
    let step = search.next([]);
    while (!step.done) {
      for (const w of step.value.wants) kinds.add(w.why.kind);
      step = search.next(step.value.wants.map((w) => tallyAt(w.points.power, w.climbs)));
    }
    expect([...kinds].sort()).toEqual(['close', 'final', 'move', 'scan', 'start']);
  });
});

describe('upgrade search', () => {
  const start: Points = { health: 2, armor: 0, power: 2, speed: 0, wisdom: 0, luck: 0 };
  /** A made-up tower: the climber as they are reaches room 5; each upgrade adds what `gains` says, and a point in power a tenth of a room. */
  const gains: Record<string, number> = { level: 1, 'rank:edge': 2, 'skill:cleave': 0.5, 'tier:weapon': -0.2 };
  const key = (up?: Upgrade | null) => (!up ? '' : up.kind === 'level' ? 'level' : up.kind === 'rank' ? `rank:${up.line}` : up.kind === 'tier' || up.kind === 'ranks' ? `${up.kind}:${up.piece}` : up.kind === 'perk' ? `perk:${up.perk}` : up.kind === 'skill' || up.kind === 'alter' ? `${up.kind}:${up.skill}` : '');
  const run = (candidates: Upgrade[], waits: Record<string, number | null>, points = false) => {
    const search = searchUpgrades(4, start, candidates, { points, waitOf: (up) => (key(up) in waits ? waits[key(up)] : 0), needOf: () => 'Needs a Lens' });
    const seen: { up: string; fresh: boolean; from: number }[] = [];
    let step = search.next([]);
    while (!step.done) {
      for (const w of step.value.wants) seen.push({ up: key(w.upgrade), fresh: w.fresh, from: w.from });
      step = search.next(step.value.wants.map((w) => tallyAt(5 + (gains[key(w.upgrade)] ?? 0) + (w.points.power - start.power) / 10, w.climbs)));
    }
    return { r: step.value, seen };
  };
  const ups: Upgrade[] = [{ kind: 'level' }, { kind: 'rank', line: 'edge' }, { kind: 'skill', skill: 'cleave' }, { kind: 'tier', piece: 'weapon' }];

  it('plays the climber as they are first, then every upgrade imagined, and the finalists on fresh dice', () => {
    const { seen } = run(ups, {});
    expect(seen[0]).toEqual({ up: '', fresh: false, from: 0 });
    for (const u of ups) expect(seen.some((s) => s.up === key(u) && !s.fresh)).toBe(true);
    expect(seen.filter((s) => s.fresh).every((s) => s.from >= 1_000_000)).toBe(true);
    expect(seen.some((s) => s.fresh && s.up === '')).toBe(true);
  });

  it('ranks by worth, those beyond luck first: the gain for every minute it takes to have it', () => {
    // Edge gains most, but only in an hour; the level and Cleave are there now.
    const { r } = run(ups, { 'rank:edge': 60 });
    expect(r.rows.map((x) => key(x.up))).toEqual(['level', 'skill:cleave', 'rank:edge', 'tier:weapon']);
    // The level is weighed with its point in each stat and shown with the best: power, a tenth of a room more.
    expect(r.rows[0].figure).toBeCloseTo(r.start.depth + 1.1);
    expect(r.rows[0].up).toEqual({ kind: 'level', point: 'power' });
    expect(r.rows.filter((x) => x.up.kind === 'level')).toHaveLength(1);
    expect(r.rows[0].alike).toBeUndefined();
    expect(r.rows.find((x) => key(x.up) === 'rank:edge')!.wait).toBe(60);
    expect(r.rows.find((x) => key(x.up) === 'tier:weapon')!.better).toBe(false);
    // Paid for now, Edge leads.
    expect(key(run(ups, {}).r.rows[0].up)).toBe('rank:edge');
  });

  it('leaves out what a climb here never pays for, and says what it needs', () => {
    const { r, seen } = run(ups, { 'tier:weapon': null });
    expect(r.out).toEqual([{ up: { kind: 'tier', piece: 'weapon' }, need: 'Needs a Lens' }]);
    expect(seen.some((s) => s.up === 'tier:weapon')).toBe(false);
  });

  it('searches the points on the climber as they are, when asked', () => {
    const { r } = run(ups.slice(0, 1), {}, true);
    expect(r.points!.points.power).toBe(4);
    expect(r.points!.better).toBe(true);
    expect(run(ups.slice(0, 1), {}).r.points).toBeNull();
  });

  /** Climbs `from` on, each on its own dice: the dice move every build alike (`shared`), and a build's own part is `own`. */
  const onDice = (from: number, climbs: number, depth: (n: number) => number): Tally => {
    const t = tallyAt(0, climbs);
    t.each = Array.from({ length: climbs }, (_, i) => [from + i, depth(from + i), 0, 0, 60]);
    t.depth = [t.each.reduce((x, c) => x + c[1], 0), t.each.reduce((x, c) => x + c[1] ** 2, 0)];
    return t;
  };
  const shared = (n: number) => ((n * 7919) % 13) - 6;

  it('sets an upgrade beside the climber climb by climb, on the same dice', () => {
    const base = onDice(0, 40, (n) => 10 + shared(n));
    const mine = onDice(0, 40, (n) => 11 + shared(n));
    const g = gainOver(mine, base, 'depth');
    expect(g.gain).toBeCloseTo(1);
    expect(g.error).toBeCloseTo(0);
    // Apart, the dice's own swing would hide it.
    const apart = gainOver({ ...mine, each: undefined }, base, 'depth');
    expect(apart.error).toBeGreaterThan(0.5);
    // Only the climbs both played count.
    expect(gainOver(onDice(20, 40, (n) => 11 + shared(n)), base, 'depth').climbs).toBe(20);
  });

  it('plays each upgrade until luck has decided it, and says when it could not', () => {
    // The level changes nothing and the tier loses a little: both surely small at once. Edge surely gains.
    // Cleave gains a sliver under a swing of its own that no number of climbs here can rule out.
    const own: Record<string, (n: number) => number> = { level: () => 0, 'rank:edge': () => 2, 'skill:cleave': (n) => 0.15 + (n % 2 ? 1.5 : -1.5), 'tier:weapon': () => -0.2 };
    const search = searchUpgrades(4, start, ups, { points: false });
    const played = new Map<string, number>();
    let step = search.next([]);
    while (!step.done) {
      for (const w of step.value.wants) if (!w.fresh) played.set(key(w.upgrade), Math.max(played.get(key(w.upgrade)) ?? 0, w.from + w.climbs));
      step = search.next(step.value.wants.map((w) => onDice(w.from, w.climbs, (n) => 5 + shared(n) + (own[key(w.upgrade)]?.(n) ?? 0))));
    }
    const rows = Object.fromEntries(step.value.rows.map((r) => [key(r.up), r]));
    expect(played.get('level')).toBe(20);
    expect(played.get('tier:weapon')).toBe(20);
    expect(played.get('skill:cleave')).toBe(110);
    expect(rows['rank:edge'].better).toBe(true);
    expect(rows['rank:edge'].figure).toBeCloseTo(step.value.start.depth + 2);
    expect(rows.level.better || rows.level.unsure).toBe(false);
    expect(rows['skill:cleave'].unsure).toBe(true);
    expect(rows['tier:weapon'].unsure).toBe(false);
  });

  it('names every place for a level’s point that luck cannot tell apart', () => {
    // The level gains a room wherever its point goes, give or take a swing of each place's own.
    const search = searchUpgrades(4, start, [{ kind: 'level' }], { points: false });
    let step = search.next([]);
    while (!step.done) step = search.next(step.value.wants.map((w) => onDice(w.from, w.climbs, (n) => 5 + shared(n) + (w.upgrade ? 1 + ((n + w.points.power + 2 * w.points.health) % 3) * 0.4 : 0))));
    const [row] = step.value.rows;
    expect(row.better).toBe(true);
    expect([(row.up as { point: string }).point, ...row.alike!].sort()).toEqual([...STAT_IDS].sort());
  });

  it('imagines each upgrade in a real climb', () => {
    const g = atGate(6);
    const r = playNow(g.save, 'crooked', searchUpgrades(5, hero(g).points, [{ kind: 'rank', line: 'edge' }, { kind: 'level' }], { scale: 0.5, points: false }));
    expect(r.rows).toHaveLength(2);
    for (const row of r.rows) expect(row.figure).toBeGreaterThan(r.start.depth - 0.5);
    // The level is played once for each stat its point could go to, so this plays a few thousand climbs.
  }, 60_000);
});


describe('the path and the tree', () => {
  /** A knight at the gate who can pay for anything now, so every wait is none. */
  function richAt(level: number): Game {
    const g = atGate(level);
    const c = hero(g);
    hero(g).gold = 1e9;
    c.xp = 1e9;
    for (const t of Object.values(TOWER_MATS)) for (const m of Object.values(t)) c.mats[m] = 1e4;
    return g;
  }
  const shared = (n: number) => ((n * 7919) % 13) - 6;
  /** Climbs on their own dice, each a minute long, ending at `depth(n)`, earning `xp` a minute. */
  const onDice = (from: number, climbs: number, depth: (n: number) => number, xp = 0): Tally => {
    const t: Tally = { towerId: 'crooked', climbs, clears: 0, depth: [0, 0], seconds: [60 * climbs, 3600 * climbs], gold: [0, 0], xp: [xp * climbs, 0], elapsed: 60 * climbs, ends: [climbs], mats: {} };
    t.each = Array.from({ length: climbs }, (_, i) => [from + i, depth(from + i), xp, 0, 60]);
    t.depth = [t.each.reduce((x, c) => x + c[1], 0), t.each.reduce((x, c) => x + c[1] ** 2, 0)];
    return t;
  };
  const key = (u?: Upgrade | null) => (u ? (u.kind === 'level' ? 'level' : upgradeKey(u)) : '');

  /**
   * A made-up tower where each upgrade is worth less each time it is bought: Edge 3
   * rooms, then 1.5, then 1; a level 2.1, then 1.05; Cleave 1.2, then 0.6. Anything
   * else is worth nothing. What a save has bought is counted against `g`'s climber.
   */
  function world(g: Game) {
    const c0 = JSON.parse(JSON.stringify(hero(g))) as Character;
    const base: Record<string, number> = { 'rank:edge': 3, level: 2.1, 'skill:cleave': 1.2 };
    const count = (c: Character, k: string) => (k === 'level' ? c.level - c0.level : k === 'rank:edge' ? (c.ranks.edge ?? 0) - (c0.ranks.edge ?? 0) : (c.skillRanks.cleave ?? 0) - (c0.skillRanks.cleave ?? 0));
    const worth = (c: Character) => Object.entries(base).reduce((x, [k, b]) => x + Array.from({ length: count(c, k) }, (_, i) => b / (i + 1)).reduce((a, v) => a + v, 0), 0);
    return (w: Want, save: Save, xp = 0) => {
      const c = save.chars.knight;
      const k = key(w.upgrade);
      const own = base[k] ? base[k] / (count(c, k) + 1) : 0;
      return onDice(w.from, w.climbs, (n) => 5 + shared(n) + worth(c) + own, xp);
    };
  }
  /** Play a search against the world, each want on the save its step names. */
  function play<T>(g: Game, search: Generator<SearchStep, T, Tally[]>, tally = world(g)) {
    let step = search.next([]);
    let climbs = 0;
    while (!step.done) {
      const on = step.value.save ?? g.save;
      climbs += step.value.wants.reduce((n, w) => n + w.climbs, 0);
      step = search.next(step.value.wants.map((w) => tally(w, on)));
    }
    return { result: step.value, climbs };
  }
  const listOf = (g: Game, ups: Upgrade[]) => {
    const c = hero(g);
    const have = holdings(g.save);
    return play(g, searchUpgrades(0, c.points, ups, { points: false, waitOf: (u, i) => waitFor(costOf(u, c), have, i), needOf: () => null })).result;
  };
  const ups: Upgrade[] = [{ kind: 'level' }, { kind: 'rank', line: 'edge' }, { kind: 'skill', skill: 'cleave' }];
  const keys = (t: TreeResult, b: number) => t.branches[b].nodes.map((i) => key(t.nodes[i].up));

  it('takes the best step by value, then weighs again with it bought, five steps', () => {
    const g = richAt(6);
    const list = listOf(g, ups);
    const { result: path } = play(g, searchTree(g.save, hero(g).points, list, { width: 1 }));
    expect(path.branches).toHaveLength(1);
    expect(keys(path, 0)).toEqual(['rank:edge', 'level', 'rank:edge', 'skill:cleave', 'level']);
    expect(path.branches[0].end).toBe('steps');
    // Each step adds what it is worth on the climber a step on, and the totals add up.
    const adds = path.branches[0].nodes.map((i) => path.nodes[i].adds);
    [3, 2.1, 1.5, 1.2, 1.05].forEach((v, i) => expect(adds[i]).toBeCloseTo(v));
    expect(path.nodes[path.branches[0].nodes[4]].total).toBeCloseTo(8.85);
    // Paid for now, every step is now; the names count the steps before ("Edge 2" after Edge 1).
    expect(path.branches[0].nodes.every((i) => path.nodes[i].when === 0)).toBe(true);
    expect(path.nodes[path.branches[0].nodes[2]].name).toBe(`Edge ${(hero(g).ranks.edge ?? 0) + 2}`);
    expect(path.trunk).toBeNull();
    expect(path.searches).toBe(4);
  }, 30_000);

  it('grows the best first steps side by side, and joins a branch to one that bought the same', () => {
    const g = richAt(6);
    const list = listOf(g, ups);
    const { result: tree } = play(g, searchTree(g.save, hero(g).points, list, { width: 3 }));
    expect(tree.branches.map((b) => key(tree.nodes[b.nodes[0]].up))).toEqual(['rank:edge', 'level', 'skill:cleave']);
    expect(keys(tree, 0)).toEqual(['rank:edge', 'level', 'rank:edge', 'skill:cleave', 'level']);
    // A level then Edge is Edge then a level: the same climber, joined, not weighed again.
    expect(keys(tree, 1)).toEqual(['level', 'rank:edge']);
    expect(tree.branches[1].end).toBe('join');
    expect(tree.nodes[tree.branches[1].nodes[1]].joins).toBe(tree.branches[0].nodes[1]);
    // Cleave first catches up with the same four buys and joins too.
    expect(keys(tree, 2)).toEqual(['skill:cleave', 'rank:edge', 'level', 'rank:edge']);
    expect(tree.branches[2].end).toBe('join');
    expect(tree.searches).toBe(4 + 1 + 3);
    // A joined branch goes on as the one it joins, and the best over time is the one that gains first.
    expect(tree.branches[1].curve.at(-1)![1]).toBeCloseTo(8.85);
    // Everything is paid for now, so every branch holds its whole gain from the start: a tie, and the first wins.
    expect(tree.branches[2].area).toBeCloseTo(tree.branches[0].area);
    expect(tree.best).toBe(0);
  }, 30_000);

  it('reuses the searches a path ran for the same climber', () => {
    const g = richAt(6);
    const list = listOf(g, ups);
    const cache = new Map();
    const path = play(g, searchTree(g.save, hero(g).points, list, { width: 1, cache }));
    const tree = play(g, searchTree(g.save, hero(g).points, list, { width: 3, cache }));
    const fresh = play(g, searchTree(g.save, hero(g).points, list, { width: 3 }));
    expect(tree.climbs).toBeLessThan(fresh.climbs);
    expect(tree.climbs + path.climbs).toBe(fresh.climbs);
    expect(JSON.stringify(tree.result)).toBe(JSON.stringify(fresh.result));
  }, 30_000);

  it('waits for each step with what the steps before spent, earning at the pace of the climber before it', () => {
    // Only levels can be had (nothing else is paid for here), and a climb earns 1000 experience a minute.
    const g = atGate(6);
    const c = hero(g);
    c.xp = 0;
    hero(g).gold = 0;
    c.mats = {};
    const tally = world(g);
    const xp = (w: Want, save: Save) => tally(w, save, 1000);
    const have = holdings(g.save);
    const list = play(g, searchUpgrades(0, c.points, [{ kind: 'level' }], { points: false, waitOf: (u, i) => waitFor(costOf(u, c), have, i), needOf: () => null }), xp).result;
    const { result: path } = play(g, searchTree(g.save, c.points, list, { width: 1, steps: 3 }), xp);
    const whens = path.branches[0].nodes.map((i) => path.nodes[i].when);
    const need = [xpToNext(6), xpToNext(7), xpToNext(8)].map((x) => x / 1000);
    expect(whens[0]).toBeCloseTo(need[0]);
    expect(whens[1]).toBeCloseTo(need[0] + need[1]);
    expect(whens[2]).toBeCloseTo(need[0] + need[1] + need[2]);
  }, 30_000);

  it('starts every branch with the point move the list found, and stops where nothing more is surely better', () => {
    const g = richAt(6);
    const list = listOf(g, [{ kind: 'rank', line: 'edge' }]);
    const moved = { ...hero(g).points, power: hero(g).points.power + 1, health: hero(g).points.health - 1 };
    const withPoints = { ...list, points: { points: moved, best: { ...list.start, depth: list.start.depth + 0.5 }, start: list.start, better: true, tried: 1 } };
    // A world where only Edge is worth anything, and only twice.
    const edge0 = hero(g).ranks.edge ?? 0;
    const twice = (w: Want, save: Save) => {
      const edges = (save.chars.knight.ranks.edge ?? 0) - edge0 + (w.upgrade && key(w.upgrade) === 'rank:edge' ? 1 : 0);
      return onDice(w.from, w.climbs, (n) => 5 + shared(n) + [0, 3, 4.5][Math.min(edges, 2)]);
    };
    const { result: path } = play(g, searchTree(g.save, hero(g).points, withPoints, { width: 1 }), twice);
    expect(path.trunk).not.toBeNull();
    expect(path.nodes[path.trunk!].points).toEqual(moved);
    expect(path.nodes[path.trunk!].adds).toBeCloseTo(0.5);
    expect(keys(path, 0)).toEqual(['rank:edge', 'rank:edge']);
    expect(path.branches[0].end).toBe('luck');
    expect(path.nodes[path.branches[0].nodes[1]].total).toBeCloseTo(0.5 + 4.5);
  }, 30_000);

  it('follows a joined branch on along the one it joined', () => {
    const g = richAt(6);
    const list = listOf(g, ups);
    const { result: tree } = play(g, searchTree(g.save, hero(g).points, list, { width: 3 }));
    expect(stepsOf(tree, 1).map((i) => key(tree.nodes[i].up))).toEqual(['level', 'rank:edge', 'rank:edge', 'skill:cleave', 'level']);
  }, 30_000);

  it('counts the steps done as they are bought, and says when something off the path was', () => {
    const g = richAt(6);
    const save = JSON.parse(JSON.stringify(g.save)) as Save;
    const list = listOf(g, ups);
    const { result: path } = play(g, searchTree(g.save, hero(g).points, list, { width: 1 }));
    const steps = stepsOf(path, 0);
    expect(pathDone(path, steps, save, hero(g))).toMatchObject({ done: 0, off: false });
    // The second step first: nothing done in order yet, and not off the path.
    levelUp(g);
    expect(pathDone(path, steps, save, hero(g))).toMatchObject({ done: 0, off: false });
    buyRank(g, 'edge');
    expect(pathDone(path, steps, save, hero(g))).toMatchObject({ done: 2, off: false });
    // Something the path never buys.
    buyRank(g, GEAR_LINES.knight.find((l) => l.id !== 'edge')!.id);
    expect(pathDone(path, steps, save, hero(g))).toMatchObject({ done: 2, off: true });
  }, 30_000);

  it('says what is left of each step when part of the path was bought by hand or out of order, and buying that ends at the path’s end', () => {
    const lines = GEAR_LINES.knight.filter((l) => l.piece === 'weapon');
    const [edge, other] = lines.map((l) => l.id);
    // At the top of the weapon's first tier: the path raises it with two ranks a line, then a bundle on top of those.
    const g = richAt(6);
    const c = hero(g);
    c.towers.crooked.cleared = true;
    c.gold = 1e9;
    for (const t of SET_ONE_ORDER) for (const m of Object.values(TOWER_MATS[t])) c.mats[m] = 1e6;
    for (const l of lines) c.ranks[l.id] = pieceCap(c, 'weapon');
    const top = c.ranks[edge];
    const ups: Upgrade[] = [{ kind: 'tier', piece: 'weapon', ranks: 2 }, { kind: 'level' }, { kind: 'ranks', piece: 'weapon', lines: { [edge]: 2, [other]: 1 } }, { kind: 'level' }];
    const path = { nodes: ups.map((up) => ({ up })) } as unknown as TreeResult;
    const steps = ups.map((_, i) => i);
    const save = JSON.parse(JSON.stringify(g.save)) as Save;
    const at = () => pathDone(path, steps, save, hero(g));
    const end = JSON.parse(JSON.stringify(g.save)) as Save;
    for (const up of ups) imagine(end, up);

    // Untouched, every step is still to buy as it is.
    expect(at()).toEqual({ done: 0, off: false, had: [false, false, false, false], left: ups });
    expect(at().left[2]).toBe(ups[2]);

    // The tier raised by hand: only its ranks are left of the step, never the tier after it.
    expect(tierUp(g, 'weapon')).toBe(true);
    const two = Object.fromEntries(lines.map((l) => [l.id, 2]));
    expect(at().left[0]).toEqual({ kind: 'ranks', piece: 'weapon', lines: two });
    // One rank of a line by hand is not bought again.
    buyRank(g, edge);
    expect(at().left[0]).toEqual({ kind: 'ranks', piece: 'weapon', lines: { ...two, [edge]: 1 } });
    // A level out of order is had already, and the next one is not.
    levelUp(g);
    expect(at()).toMatchObject({ done: 0, off: false, had: [false, true, false, false] });
    expect(at().left[1]).toBeNull();
    // Past the first step's ranks, a line counts towards the bundle after it.
    buyRank(g, edge);
    buyRank(g, edge);
    expect(hero(g).ranks[edge]).toBe(top + 3);
    expect(at().left[2]).toEqual({ kind: 'ranks', piece: 'weapon', lines: { [edge]: 1, [other]: 1 } });

    // Buying what is left, in the path's order, brings the climber to the path's end and never past it.
    for (const up of at().left) if (up) expect(purchase(g, up)).toBeNull();
    expect(at()).toEqual({ done: 4, off: false, had: [true, true, true, true], left: [null, null, null, null] });
    expect(hero(g).ranks).toEqual(end.chars.knight.ranks);
    expect(hero(g).tiers).toEqual(end.chars.knight.tiers);
    expect(hero(g).level).toBe(end.chars.knight.level);
  });
});
