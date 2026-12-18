/** Tests for upgrades as data (meditation's planner): what may be weighed, prices, waits, names, and imagining a purchase as the real one plays. */
import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_SKILLS, GEAR_LINES, TIER_BOSS, TIER_CHEST, LEVEL_CAP, SKILLS, TOWER_MATS, SET_ONE_ORDER, STONES, SUMMIT, TROPHIES, TOWERS, TOWER_ORDER, alterationsOf, trainCost, xpToNext } from './data';
import { forecast } from './forecast';
import {
  WEIGH_ALL,
  WEIGH_HUNT,
  bind,
  bindCost,
  graft,
  noteReached,
  pouchOf,
  setStone,
  takeOut,
  buyPerk,
  outOfReachAcross,
  perkPrice,
  waitAcross,
  changedSince,
  boughtSince,
  buyImagined,
  purchase,
  purchaseProblem,
  buyRank,
  chooseClass,
  costOf,
  earn,
  enterTower,
  hero,
  holdings,
  imagine,
  learn,
  levelUp,
  newGame,
  nextRank,
  outOfReach,
  pieceCap,
  pointsAfter,
  rankUp,
  tierUp,
  train,
  upgradeKey,
  upgradeName,
  upgradesOf,
  waitFor,
} from './sim';
import type { Income, Upgrade } from './sim';
import { bandStart, bandTop, fullPenta, heroStats, pastCap, maxRank, rankCost, tiersOf, upgradeHome, upgradesReady } from './sim';
import { CLASS_IDS, PERK_IDS } from './data';
import { PIECES } from './types';
import type { Game, Save } from './types';

function atGate(level = 6): Game {
  const g = newGame(42);
  chooseClass(g, 'knight');
  enterTower(g);
  hero(g).level = level;
  return g;
}

/** Plenty of everything, so any upgrade can be bought for real. */
function rich(g: Game) {
  const c = hero(g);
  hero(g).gold = 1e9;
  c.xp = 1e9;
  for (const t of Object.values(TOWER_MATS)) for (const m of [t.offense, t.defense, t.swift, t.arcane, t.rare, t.boss, t.chest]) c.mats[m] = 1000;
}

const copy = (s: Save): Save => JSON.parse(JSON.stringify(s));
const none: Income = { xpPerMinute: 0, goldPerMinute: 0, matsPerMinute: {} };

describe('upgrades as data', () => {
  it('lists a level, every line, the open tiers, and every skill rank and alteration', () => {
    const g = atGate();
    const ups = upgradesOf(g.save).map(upgradeKey);
    expect(ups).toContain('level');
    for (const l of GEAR_LINES.knight) expect(ups).toContain(`rank:${l.id}`);
    // The first tier is the first tower's, open from the start; the second waits for its tower.
    expect(ups).toContain('tier:weapon');
    hero(g).tiers.weapon = 1;
    expect(upgradesOf(g.save).map(upgradeKey)).not.toContain('tier:weapon');
    for (const id of CLASS_SKILLS.knight) {
      expect(ups).toContain(`skill:${id}`);
      for (const a of alterationsOf(id)) expect(ups).toContain(`alter:${a.id}`);
    }
  });

  it('leaves out what the choices leave out, and what is at its top', () => {
    const g = atGate();
    const only = upgradesOf(g.save, { weigh: { points: true, level: false, gear: true, skills: false, tier: false }, lines: ['edge'] });
    expect(only.map(upgradeKey)).toEqual(['rank:edge']);
    // A line at the top of its piece's tier waits for the tier, which is weighed instead.
    hero(g).ranks.edge = pieceCap(hero(g), 'weapon');
    expect(upgradesOf(g.save).map(upgradeKey)).not.toContain('rank:edge');
    expect(upgradesOf(g.save).map(upgradeKey)).toContain('tier:weapon');
    hero(g).level = LEVEL_CAP;
    hero(g).skillRanks = { cleave: 6 };
    const top = upgradesOf(g.save).map(upgradeKey);
    expect(top).not.toContain('level');
    expect(top).not.toContain('skill:cleave');
  });

  it('prices each kind as buying it would', () => {
    const g = atGate();
    const c = hero(g);
    expect(costOf({ kind: 'level' }, c).xp).toBe(xpToNext(c.level));
    const next = nextRank(c, 'edge')!;
    const rank = costOf({ kind: 'rank', line: 'edge' }, c);
    expect(rank.gold).toBe(next.gold);
    expect(rank.mats[0]).toMatchObject({ mat: next.mat, n: next.n });
    expect(costOf({ kind: 'tier', piece: 'armor' }, c).mats).toEqual([{ kind: 'boss', band: 1, mat: TOWER_MATS.crooked.boss, n: TIER_BOSS }, { kind: 'chest', band: 1, mat: TOWER_MATS.crooked.chest, n: TIER_CHEST }]);
    // A skill rank with no points in hand includes its training; an alteration all of its points'.
    const skill = costOf({ kind: 'skill', skill: 'cleave' }, c);
    expect(skill.trains).toBe(1);
    expect(skill).toMatchObject(trainCost(0, c.level));
    const alt = alterationsOf('cleave')[0];
    const learnCost = costOf({ kind: 'alter', skill: alt.id }, c);
    expect(learnCost.trains).toBe(alt.cost);
    expect(learnCost.xp).toBe(Array.from({ length: alt.cost! }, (_, i) => trainCost(i, c.level).xp).reduce((a, b) => a + b, 0));
    // Points in hand are used first.
    c.trained = 1;
    expect(costOf({ kind: 'skill', skill: 'cleave' }, c)).toMatchObject({ xp: 0, gold: 0, trains: 0 });
  });

  it('waits for what is short at what a climb brings, and says when a climb here never brings it', () => {
    const g = atGate();
    const c = hero(g);
    const cost = costOf({ kind: 'rank', line: 'edge' }, c);
    const mat = cost.mats[0];
    hero(g).gold = 0;
    c.mats = {};
    const income: Income = { xpPerMinute: 100, goldPerMinute: cost.gold / 10, matsPerMinute: { [mat.mat]: mat.n / 4 } };
    expect(waitFor(cost, holdings(g.save), income)).toBeCloseTo(10);
    hero(g).gold = cost.gold;
    expect(waitFor(cost, holdings(g.save), income)).toBeCloseTo(4);
    c.mats[mat.mat] = mat.n;
    expect(waitFor(cost, holdings(g.save), none)).toBe(0);
    c.mats = {};
    expect(waitFor(cost, holdings(g.save), none)).toBeNull();
    expect(outOfReach(cost, holdings(g.save), none)).toContain('Needs');
    // Gold kept back does not count.
    c.mats[mat.mat] = mat.n;
    expect(waitFor(cost, holdings(g.save, { ...WEIGH_ALL, keepGold: 1 }), income)).toBeGreaterThan(0);
  });

  it('imagines each kind just as buying it does', () => {
    const cases: [Upgrade, (g: Game) => void][] = [
      [{ kind: 'level' }, (g) => void levelUp(g)],
      [{ kind: 'rank', line: 'edge' }, (g) => void buyRank(g, 'edge')],
      [{ kind: 'tier', piece: 'weapon' }, (g) => void tierUp(g, 'weapon')],
      [{ kind: 'skill', skill: 'cleave' }, (g) => (train(g), rankUp(g, 'cleave'))],
      [
        { kind: 'alter', skill: alterationsOf('cleave')[0].id },
        (g) => {
          for (let i = 0; i < alterationsOf('cleave')[0].cost!; i++) train(g);
          learn(g, alterationsOf('cleave')[0].id);
        },
      ],
    ];
    for (const [up, buy] of cases) {
      const g = atGate();
      rich(g);
      const bought = copy(g.save);
      buy({ save: bought, run: null });
      const imagined = copy(g.save);
      imagine(imagined, up);
      const fight = (s: Save) => {
        const c = s.chars.knight;
        return JSON.stringify([c.level, c.ranks, c.tiers, c.skillRanks, c.skills, c.trained]);
      };
      expect(fight(imagined), upgradeKey(up)).toBe(fight(bought));
      expect(boughtSince(up, g.save.chars.knight, bought.chars.knight), upgradeKey(up)).toBe(true);
      expect(boughtSince(up, g.save.chars.knight, g.save.chars.knight)).toBe(false);
    }
  });

  it('pays for an imagined upgrade just as buying it does', () => {
    const cases: [Upgrade, (g: Game) => void][] = [
      [{ kind: 'level' }, (g) => void levelUp(g)],
      [{ kind: 'rank', line: 'edge' }, (g) => void buyRank(g, 'edge')],
      [{ kind: 'tier', piece: 'weapon' }, (g) => void tierUp(g, 'weapon')],
      [{ kind: 'skill', skill: 'cleave' }, (g) => (train(g), rankUp(g, 'cleave'))],
      [
        { kind: 'alter', skill: alterationsOf('cleave')[0].id },
        (g) => {
          for (let i = 0; i < alterationsOf('cleave')[0].cost!; i++) train(g);
          learn(g, alterationsOf('cleave')[0].id);
        },
      ],
    ];
    for (const [up, buy] of cases) {
      const g = atGate();
      rich(g);
      // A later tower's material stands in for the first band's, as when buying.
      const c = hero(g);
      c.mats[TOWER_MATS.crooked.offense] = 1;
      const bought = copy(g.save);
      buy({ save: bought, run: null });
      const paid = copy(g.save);
      buyImagined(paid, up);
      const state = (s: Save) => {
        const k = s.chars.knight;
        return JSON.stringify([k.level, k.ranks, k.tiers, k.skillRanks, k.skills, k.trained, k.xp, k.gold, k.mats]);
      };
      expect(state(paid), upgradeKey(up)).toBe(state(bought));
    }
  });

  it('buys an upgrade for real just as it was imagined bought and paid, and all of it or nothing', () => {
    const g = atGate();
    rich(g);
    // Everything meditation would weigh for this climber, each bought alone: the climber after is the one imagined paid.
    const ups = upgradesOf(g.save, WEIGH_ALL);
    expect(ups.map((u) => u.kind)).toEqual(expect.arrayContaining(['level', 'rank', 'ranks', 'skill', 'alter']));
    for (const up of [...ups, { kind: 'level', point: 'speed' } as Upgrade]) {
      const paid = copy(g.save);
      buyImagined(paid, up);
      const real: Game = { save: copy(g.save), run: null };
      expect(purchaseProblem(real, up), upgradeKey(up)).toBeNull();
      expect(purchase(real, up), upgradeKey(up)).toBeNull();
      const state = (sv: Save) => {
        const k = sv.chars.knight;
        return JSON.stringify([k.level, k.ranks, k.tiers, k.skillRanks, k.skills, k.trained, Math.round(k.xp), Math.round(k.gold), k.mats]);
      };
      expect(state(real.save), upgradeKey(up)).toBe(state(paid));
      expect(boughtSince(up, g.save.chars.knight, real.save.chars.knight), upgradeKey(up)).toBe(true);
    }
    // A level's point lands where the row says.
    const lv: Game = { save: copy(g.save), run: null };
    const had = hero(lv).points.speed;
    purchase(lv, { kind: 'level', point: 'speed' });
    expect(hero(lv).points.speed).toBe(had + 1);

    // Short of the price: refused in words and nothing changes, not even the trainings an alteration would take first.
    const poor: Game = { save: copy(g.save), run: null };
    const alter = ups.find((u) => u.kind === 'alter')!;
    hero(poor).gold = 1;
    const was = JSON.stringify(poor.save);
    expect(purchaseProblem(poor, alter)).toBe('Needs more gold.');
    expect(purchase(poor, alter)).toBe('Needs more gold.');
    expect(JSON.stringify(poor.save)).toBe(was);
  });

  it('weighs the Pentagram\'s pacts and grafts, and imagines and pays for them as binding and grafting do', () => {
    const g = atGate();
    const c = hero(g);
    for (const id of SET_ONE_ORDER) c.towers[id].cleared = true;
    noteReached(g, SUMMIT.id, SUMMIT.floors.length, true);
    c.penta = fullPenta(3);
    const p = c.penta;
    // Every line lit, so the first demon answers; a better stone of a set one's kind waits in the pouch.
    for (const id of p.board) p.stones.find((s) => s.id === id)!.shards = [0, 0, 0, 0];
    takeOut(p, 5);
    setStone(p, 5, pouchOf(p).find((s) => !STONES[s.kind].big)!.id);
    const old = p.stones.find((s) => s.id === p.board[6])!;
    p.stones.push({ id: p.next++, kind: old.kind, tier: old.tier + 1, shards: [1, 2, 3, 4] });
    p.dust = 1000;
    p.soul = 1000;
    bind(p, 'dirge');
    const ups = upgradesOf(g.save, WEIGH_ALL);
    const pacts = ups.filter((u) => u.kind === 'pact');
    expect(pacts.map((u) => (u.kind === 'pact' ? u.pact : '')).sort()).toEqual(['dread', 'requiem']);
    const graftUp = ups.find((u) => u.kind === 'graft')!;
    expect(graftUp).toMatchObject({ kind: 'graft', place: 6, id: p.next - 1 });
    expect(upgradesOf(g.save, { weigh: { level: true } }).some((u) => u.kind === 'pact' || u.kind === 'graft')).toBe(false);
    const cases: [Upgrade, (s: Save) => void][] = [
      [{ kind: 'pact', pact: 'dread' }, (s) => void bind(s.chars.knight.penta!, 'dread')],
      [graftUp, (s) => void graft(s.chars.knight.penta!, 6, p.next - 1)],
    ];
    for (const [up, buy] of cases) {
      const bought = copy(g.save);
      buy(bought);
      const imagined = copy(g.save);
      imagine(imagined, up);
      const paid = copy(g.save);
      buyImagined(paid, up);
      const board = (s: Save, pay: boolean) => {
        const q = s.chars.knight.penta!;
        return JSON.stringify([q.board, q.bound, q.stones.filter((x) => q.board.includes(x.id)), ...(pay ? [q.dust, q.soul] : [])]);
      };
      expect(board(imagined, false), upgradeKey(up)).toBe(board(bought, false));
      expect(board(paid, true), upgradeKey(up)).toBe(board(bought, true));
      // Imagining does not touch the board it was given.
      expect(imagined.chars.knight.penta).not.toBe(g.save.chars.knight.penta);
      expect(boughtSince(up, g.save.chars.knight, bought.chars.knight), upgradeKey(up)).toBe(true);
      expect(boughtSince(up, g.save.chars.knight, g.save.chars.knight)).toBe(false);
      expect(costOf(up, c)).toMatchObject(up.kind === 'pact' ? { soul: bindCost(p, 'dread') } : { dust: expect.any(Number) });
      expect(upgradeHome(up, 'knight').page).toBe('pentagram');
    }
    // What a climb does not bring (dust, soul power) is out of reach when short.
    const short = { ...holdings(g.save), dust: 0 };
    const none: Income = { xpPerMinute: 1, goldPerMinute: 1, matsPerMinute: {} };
    expect(waitFor(costOf(graftUp, c), short, none)).toBeNull();
    expect(outOfReach(costOf(graftUp, c), short, none)).toMatch(/dust/);
    expect(waitFor(costOf(graftUp, c), holdings(g.save), none)).toBe(0);
  });

  it('weighs a tier with the ranks it opens once every line stands at the top, and imagines and pays for it as buying them does', () => {
    const g = atGate();
    rich(g);
    const c = hero(g);
    const lines = GEAR_LINES.knight.filter((l) => l.piece === 'weapon');
    // Below the top a tier is weighed alone.
    expect(upgradesOf(g.save).find((u) => u.kind === 'tier' && u.piece === 'weapon')).toEqual({ kind: 'tier', piece: 'weapon' });
    for (const l of lines) c.ranks[l.id] = pieceCap(c, 'weapon');
    c.towers.crooked.cleared = true;
    const up = upgradesOf(g.save).find((u) => u.kind === 'tier' && u.piece === 'weapon')!;
    expect(up.kind === 'tier' && up.ranks).toBeGreaterThan(0);
    const k = up.kind === 'tier' ? up.ranks! : 0;
    expect(upgradeName(up, c).name).toMatch(/rank/);
    const bought = copy(g.save);
    const b: Game = { save: bought, run: null };
    expect(tierUp(b, 'weapon')).toBe(true);
    for (let i = 0; i < k; i++) for (const l of lines) expect(buyRank(b, l.id)).toBe(true);
    const imagined = copy(g.save);
    imagine(imagined, up);
    const paid = copy(g.save);
    buyImagined(paid, up);
    const state = (sv: Save, purse: boolean) => {
      const x = sv.chars.knight;
      return JSON.stringify([x.ranks, x.tiers, ...(purse ? [x.gold, x.mats] : [])]);
    };
    expect(state(imagined, false)).toBe(state(bought, false));
    expect(state(paid, true)).toBe(state(bought, true));
  });

  it('weighs a piece\'s ranks the climber can pay now as one, and imagines and pays for them as buying them does', () => {
    const g = atGate();
    const c = hero(g);
    const lines = GEAR_LINES.knight.filter((l) => l.piece === 'weapon');
    c.mats = { [TOWER_MATS.crooked.offense]: 1e4, [TOWER_MATS.crooked.swift]: 1e4 };
    hero(g).gold = lines.reduce((n, l) => n + rankCost('knight', l, 1).gold + rankCost('knight', l, 2).gold, 0);
    const up = upgradesOf(g.save).find((u) => u.kind === 'ranks' && u.piece === 'weapon')!;
    expect(up).toBeTruthy();
    const want = up.kind === 'ranks' ? up.lines : {};
    expect(Object.values(want).reduce((a, b) => a + b, 0)).toBeGreaterThan(1);
    expect(upgradeName(up, c).name).toMatch(/Edge/);
    // Bought a rank of each line in turn, as far as the purse goes.
    const bought = copy(g.save);
    const b: Game = { save: bought, run: null };
    const got: Record<string, number> = {};
    for (let more = true; more; ) {
      more = false;
      for (const l of lines)
        if ((got[l.id] ?? 0) < (want[l.id] ?? 0) && buyRank(b, l.id)) {
          got[l.id] = (got[l.id] ?? 0) + 1;
          more = true;
        }
    }
    expect(got).toEqual(want);
    const imagined = copy(g.save);
    imagine(imagined, up);
    const paid = copy(g.save);
    buyImagined(paid, up);
    const state = (sv: Save, purse: boolean) => {
      const x = sv.chars.knight;
      return JSON.stringify([x.ranks, x.tiers, ...(purse ? [x.gold, x.mats] : [])]);
    };
    expect(state(imagined, false)).toBe(state(bought, false));
    expect(state(paid, true)).toBe(state(bought, true));
    expect(boughtSince(up, c, bought.chars.knight)).toBe(true);
  });

  it('earns what a climb brings in the minutes waited', () => {
    const g = atGate();
    const c = hero(g);
    c.xp = 10;
    hero(g).gold = 5;
    c.mats = { iron: 1 };
    earn(g.save, { xpPerMinute: 100, goldPerMinute: 20, matsPerMinute: { iron: 0.5, hide: 2 } }, 3);
    expect(c.xp).toBe(310);
    expect(hero(g).gold).toBe(65);
    expect(hero(g).mats).toEqual({ iron: 2.5, hide: 6 });
    earn(g.save, { xpPerMinute: 100, goldPerMinute: 20, matsPerMinute: {} }, 0);
    expect(hero(g).xp).toBe(310);
  });

  it('forecasts an imagined upgrade the same as the save with it bought', () => {
    const g = atGate(8);
    rich(g);
    const build = { points: pointsAfter({ kind: 'level' }, { health: 3, armor: 1, power: 3, speed: 0, wisdom: 0, luck: 0 }) };
    for (const [up, buy] of [
      [{ kind: 'rank', line: 'edge' }, (x: Game) => void buyRank(x, 'edge')],
      [{ kind: 'level' }, (x: Game) => void levelUp(x)],
    ] as [Upgrade, (x: Game) => void][]) {
      const bought = copy(g.save);
      buy({ save: bought, run: null });
      const a = forecast(g.save, { upgrade: up, build, climbs: 4 });
      const b = forecast(bought, { build, climbs: 4 });
      expect(a.depth).toBe(b.depth);
      expect(a.xpPerMinute).toBe(b.xpPerMinute);
      expect(a.goldPerMinute).toBe(b.goldPerMinute);
    }
    // And it changes the forecast.
    expect(forecast(g.save, { upgrade: { kind: 'rank', line: 'edge' }, climbs: 4 }).depth).not.toBe(forecast(g.save, { climbs: 4 }).depth);
  });

  it('gives a level its point, in the stat most held', () => {
    const p = { health: 1, armor: 0, power: 4, speed: 2, wisdom: 0, luck: 0 };
    expect(pointsAfter({ kind: 'level' }, p)).toEqual({ ...p, power: 5 });
    expect(pointsAfter({ kind: 'rank', line: 'edge' }, p)).toBe(p);
  });

  it('names each upgrade as it will be once bought, with the trainings it takes', () => {
    const g = atGate(6);
    const c = hero(g);
    c.ranks.edge = 6;
    expect(upgradeName({ kind: 'level' }, c)).toEqual({ name: 'Level 7', trains: 0 });
    expect(upgradeName({ kind: 'rank', line: 'edge' }, c).name).toBe('Edge 7');
    expect(upgradeName({ kind: 'skill', skill: 'cleave' }, c)).toEqual({ name: `${SKILLS.cleave.name} 2`, trains: 1 });
    expect(upgradeName({ kind: 'tier', piece: 'weapon' }, c).name).toBe(`${CLASSES.knight.pieces.weapon.looks[0]} sword`);
  });
});

describe('where an upgrade is bought', () => {
  it('opens every kind on its own page, and an alteration on the skill it changes (ux T9, room-bugs T6)', () => {
    for (const classId of CLASS_IDS) {
      const five = CLASS_SKILLS[classId] as string[];
      expect(upgradeHome({ kind: 'level' }, classId)).toEqual({ page: 'char' });
      for (const skill of five) {
        expect(upgradeHome({ kind: 'skill', skill }, classId)).toEqual({ page: 'skills', skill });
        for (const a of alterationsOf(skill)) {
          const home = upgradeHome({ kind: 'alter', skill: a.id }, classId);
          expect(home).toEqual({ page: 'skills', skill });
          expect(five).toContain(home.skill);
        }
      }
      for (const line of GEAR_LINES[classId]) expect(upgradeHome({ kind: 'rank', line: line.id }, classId)).toEqual({ page: 'gear', piece: line.piece });
      for (const piece of PIECES) expect(upgradeHome({ kind: 'tier', piece }, classId)).toEqual({ page: 'gear', piece });
    }
    for (const perk of PERK_IDS) expect(upgradeHome({ kind: 'perk', perk }, 'knight')).toEqual({ page: 'hunt', perk });
  });

  it("names an alteration with the skill it changes", () => {
    const g = newGame(42);
    chooseClass(g, 'knight');
    const skill = (CLASS_SKILLS.knight as string[]).find((k) => alterationsOf(k).length > 0)!;
    const a = alterationsOf(skill)[0];
    expect(upgradeName({ kind: 'alter', skill: a.id }, hero(g)).name).toBe(`${a.name} (${SKILLS[skill].name})`);
  });
});

describe('since an answer', () => {
  it('names what was bought since, as it stands now, and whether the points moved', () => {
    const g = atGate(6);
    rich(g);
    const then = JSON.parse(JSON.stringify(hero(g)));
    expect(changedSince(then, hero(g))).toEqual({ bought: [], points: false });
    levelUp(g);
    buyRank(g, 'edge');
    buyRank(g, 'edge');
    train(g);
    rankUp(g, 'cleave');
    const since = changedSince(then, hero(g));
    expect(since.bought).toEqual(['Level 7', `Edge ${hero(g).ranks.edge}`, `${SKILLS.cleave.name} 2`]);
    expect(since.points).toBe(false);
    hero(g).points.power++;
    expect(changedSince(then, hero(g)).points).toBe(true);
  });
});

describe('perks of the Hunt as upgrades', () => {
  /** A climber with every tower cleared, who holds the root perk. */
  function hunter(): Game {
    const g = atGate(40);
    for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
    hero(g).perks = { eye: 1 };
    return g;
  }

  it('are weighed only when asked for, and only those whose foot is held and that are not at their top', () => {
    const g = hunter();
    expect(upgradesOf(g.save).some((u) => u.kind === 'perk')).toBe(false);
    const keys = upgradesOf(g.save, WEIGH_HUNT).map(upgradeKey);
    // The root is at its top; the three perks standing on it are open; what stands on those is not.
    expect(keys).not.toContain('perk:eye');
    for (const id of ['bane', 'warding', 'patience']) expect(keys).toContain(`perk:${id}`);
    expect(keys).not.toContain('perk:sundering');
    expect(keys).not.toContain('perk:killing');
  });

  it('cost what the Hunt page asks, and imagining or paying one is buying it', () => {
    const g = hunter();
    const up: Upgrade = { kind: 'perk', perk: 'bane' };
    const price = perkPrice('bane', 1);
    const cost = costOf(up, hero(g));
    expect(cost.gold).toBe(price.gold);
    expect(cost.trophies).toEqual(price.trophies);
    expect(upgradeName(up, hero(g)).name).toBe('Bane 1');

    hero(g).gold = price.gold + 7;
    for (const [type, n] of price.trophies) hero(g).trophies[type] = n + 2;
    const imagined = copy(g.save);
    imagine(imagined, up);
    const paid = copy(g.save);
    buyImagined(paid, up);
    const then = copy(g.save).chars.knight;
    expect(buyPerk(g, 'bane')).toBe(true);
    expect(imagined.chars.knight.perks).toEqual(hero(g).perks);
    expect(paid.chars.knight.perks).toEqual(hero(g).perks);
    expect(paid.chars.knight.trophies).toEqual(hero(g).trophies);
    expect(paid.chars.knight.gold).toBe(hero(g).gold);
    expect(boughtSince(up, then, hero(g))).toBe(true);
    expect(changedSince(then, hero(g)).bought).toContain('Bane 1');
  });

  it('wait for trophies at what a hunt brings, and say which one no climb here brings', () => {
    const g = hunter();
    const up: Upgrade = { kind: 'perk', perk: 'bane' };
    const cost = costOf(up, hero(g));
    const [[a, na], [b, nb]] = cost.trophies!;
    hero(g).gold = cost.gold;
    const have = holdings(g.save);
    expect(waitFor(cost, have, none)).toBeNull();
    expect(outOfReach(cost, have, none)).toBe(`Needs ${na} ${TROPHIES[a]}`);
    const spire: Income = { ...none, trophiesPerMinute: { [a]: na / 10 } };
    const fangs: Income = { ...none, trophiesPerMinute: { [b]: nb / 4, [a]: na / 100 } };
    // One hunt brings only one of the two: out of reach there, and it names the other.
    expect(waitFor(cost, have, spire)).toBeNull();
    expect(outOfReach(cost, have, spire)).toBe(`Needs ${nb} ${TROPHIES[b]}`);
    // Across both, each trophy is gathered where it comes fastest, one hunt after the other.
    expect(waitAcross(cost, have, [spire, fangs])).toBeCloseTo(14);
    expect(outOfReachAcross(cost, have, [spire, fangs])).toBeNull();
    expect(outOfReachAcross(cost, have, [spire])).toBe(`Needs ${nb} ${TROPHIES[b]}`);
    expect(waitAcross(cost, have, [])).toBeNull();
    // Held already: no wait at all, whatever the climbs bring.
    hero(g).trophies = { [a]: na, [b]: nb };
    expect(waitAcross(cost, holdings(g.save), [none])).toBe(0);
  });

  it('earns trophies in the minutes waited', () => {
    const g = hunter();
    earn(g.save, { ...none, trophiesPerMinute: { bat: 0.5 } }, 4);
    expect(hero(g).trophies.bat).toBe(2);
  });
});

describe("gear at a cap and past the moon's jump (playtest Blood Moon round 3)", () => {
  /** A knight with every tower open, every piece at its last tier and plenty of everything. */
  function late(): Game {
    const g = atGate(40);
    rich(g);
    const c = hero(g);
    for (const id of TOWER_ORDER) c.towers[id] = { ...c.towers[id], best: TOWERS[id].floors.length, cleared: true };
    for (const p of PIECES) c.tiers[p] = tiersOf();
    return g;
  }

  it('safely revisits an answer after buying the last rank of a line', () => {
    const g = late();
    const c = hero(g);
    noteReached(g, SUMMIT.id, 1, true);
    c.ranks.edge = maxRank() - 1;
    const up = { kind: 'rank', line: 'edge' } as const;
    const before = structuredClone(c);
    expect(purchase(g, up)).toBeNull();
    expect(boughtSince(up, before, c)).toBe(true);
    expect(nextRank(c, 'edge')).toBeNull();
    expect(costOf(up, c)).toMatchObject({ gold: 0, mats: [] });
    expect(purchase(g, up)).toBe('Bought already.');
    expect(c.ranks.edge).toBe(maxRank());
  });

  it('still counts and weighs a rank of a line whose stat stands past its cap: it adds crit damage now', () => {
    const g = late();
    const c = hero(g);
    const point = GEAR_LINES.knight.find((l) => l.id === 'point')!;
    // Every other line at the top: what is left to buy is the crit line alone.
    for (const l of GEAR_LINES.knight) c.ranks[l.id] = l.id === 'point' ? 0 : maxRank();
    while (!pastCap(c, point)) c.ranks.point++;
    c.ranks.point++;
    expect(upgradesReady(g)).toBe(1);
    expect(upgradesOf(g.save).map(upgradeKey)).toContain('rank:point');
    const before = heroStats(c).critOver;
    const at = copy(g.save);
    imagine(at, { kind: 'rank', line: 'point' });
    expect(heroStats(at.chars.knight).critOver).toBeGreaterThan(before);
  });

  it('names and imagines ranks that pass the Ascended stretch under the moon as buying them does', () => {
    const g = late();
    const c = hero(g);
    const k = SET_ONE_ORDER.length;
    const lines = GEAR_LINES.knight.filter((l) => l.piece === 'armor');
    for (const l of GEAR_LINES.knight) c.ranks[l.id] = l.piece === 'armor' ? bandTop(k) + 3 : maxRank();
    const up = upgradesOf(g.save).find((u) => u.kind === 'ranks' && u.piece === 'armor')!;
    expect(up?.kind).toBe('ranks');
    const want = up.kind === 'ranks' ? up.lines : {};
    const first = lines.find((l) => want[l.id])!;
    expect(upgradeName(up, c).name).toContain(`${first.name} ${bandTop(k) + 3} → `);
    expect(upgradeName({ kind: 'rank', line: first.id }, c).name).toBe(`${first.name} ${bandTop(k) + 3} → ${bandStart(k + 1) + 1}`);
    const bought = copy(g.save);
    const b: Game = { save: bought, run: null };
    for (const l of lines) for (let i = 0; i < (want[l.id] ?? 0); i++) expect(buyRank(b, l.id)).toBe(true);
    const imagined = copy(g.save);
    imagine(imagined, up);
    const paid = copy(g.save);
    buyImagined(paid, up);
    const state = (sv: Save, purse: boolean) => {
      const x = sv.chars.knight;
      return JSON.stringify([x.ranks, x.tiers, ...(purse ? [x.gold, x.mats] : [])]);
    };
    expect(state(imagined, false)).toBe(state(bought, false));
    expect(state(paid, true)).toBe(state(bought, true));
    expect(boughtSince(up, c, bought.chars.knight)).toBe(true);
  });
});
