// The Blood Moon's towers (docs/specs/blood-moon.md): when they open, what their monsters are, what they drop,
// the level cap under the moon and the step from the Ascended ranks into the first blood band.
import { describe, expect, it } from 'vitest';
import { DROPS, GEAR_LINES, LEVEL_CAP, MOON_LEVEL_CAP, SET_ONE_ORDER, SET_TWO_ORDER, SUMMIT, TOWERS, TWINS } from './data';
import type { EnemyType } from './data';
import {
  bandStart,
  bandTop,
  bandsOpen,
  beginClimb,
  bloodMoon,
  chooseClass,
  dropsOf,
  enterTower,
  hero,
  levelCap,
  levelProblem,
  migrateSave,
  newGame,
  noteReached,
  nextRank,
  pastBand,
  perkVs,
  rankAfter,
  scaleAt,
  step,
  towerOpen,
} from './sim';
import type { Game } from './types';
import { unholy } from './combat';

/** A knight who has cleared the first five towers, and with `won` the final boss too. */
function climber(won: boolean): Game {
  const g = newGame(7);
  chooseClass(g, 'knight');
  for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
  if (won) hero(g).towers[SUMMIT.id].cleared = true;
  return g;
}

describe('the Blood Moon', () => {
  it('puts away the stale clear under the summit at the win, and a save past the win has seen the moon rise', () => {
    // Playtest Blood Moon round 1: the Needle's clear card ("The Unsealed waits at the summit") outlived the win,
    // and saves past the win without the first replayed the moon's rising.
    const g = climber(false);
    hero(g).newClear = SUMMIT.requires;
    noteReached(g, SUMMIT.id, SUMMIT.floors.length, true);
    expect(hero(g).newClear).toBeUndefined();
    const old = climber(true);
    hero(old).newClear = SUMMIT.requires;
    delete hero(old).firsts;
    const read = migrateSave(JSON.parse(JSON.stringify(old.save)))!;
    const c = read.chars[read.classId!]!;
    expect(c.firsts).toContain('final');
    expect(c.newClear).toBeUndefined();
    // Before the win neither is touched.
    const before = climber(false);
    hero(before).newClear = SUMMIT.requires;
    const kept = migrateSave(JSON.parse(JSON.stringify(before.save)))!;
    expect(kept.chars[kept.classId!]!.firsts ?? []).not.toContain('final');
    expect(kept.chars[kept.classId!]!.newClear).toBe(SUMMIT.requires);
  });

  it('opens the blood towers one after another once the final boss has fallen, and not before', () => {
    const before = climber(false);
    expect(bloodMoon(before)).toBe(false);
    for (const id of SET_TWO_ORDER) expect(towerOpen(before, id), id).toBe(false);
    const after = climber(true);
    expect(bloodMoon(after)).toBe(true);
    expect(towerOpen(after, SET_TWO_ORDER[0])).toBe(true);
    expect(towerOpen(after, SET_TWO_ORDER[1])).toBe(false);
    hero(after).towers[SET_TWO_ORDER[0]].cleared = true;
    expect(towerOpen(after, SET_TWO_ORDER[1])).toBe(true);
  });

  it('makes every blood tower a deeper copy of its pale tower', () => {
    let last = TOWERS[SUMMIT.requires!].baseDepth;
    for (const id of SET_TWO_ORDER) {
      const t = TOWERS[id];
      const pale = TOWERS[t.moon!.pale];
      expect(t.floors).toBe(pale.floors);
      expect(t.rule).toBe(pale.rule);
      expect(t.boss).toBe(pale.boss);
      expect(t.theme).toBe(pale.theme);
      expect(t.baseDepth).toBeGreaterThan(last);
      last = t.baseDepth;
    }
  });

  it('fills a blood tower with moon-touched monsters, which the Hunt’s perks count against', () => {
    const g = climber(true);
    enterTower(g, SET_TWO_ORDER[0]);
    beginClimb(g);
    for (let i = 0; i < 400 && !g.run!.enemy; i++) step(g, 0.05);
    expect(g.run!.enemy?.moon).toBe(true);
    expect(g.run!.enemy?.tainted).toBeFalsy();
    const c = hero(g);
    c.perks = { eye: 3 };
    expect(perkVs(c, g.run!.enemy!).dmg).toBeGreaterThan(1);
    expect(perkVs(c, { tainted: false }).dmg).toBe(1);
    // A pale tower's monsters are not.
    const pale = climber(true);
    enterTower(pale, SET_ONE_ORDER[0]);
    beginClimb(pale);
    for (let i = 0; i < 400 && !pale.run!.enemy; i++) step(pale, 0.05);
    expect(pale.run!.enemy?.moon).toBeFalsy();
  });

  it('drops the twins of the pale tower’s materials in a blood tower', () => {
    for (const id of SET_TWO_ORDER) {
      const pale = TOWERS[id].moon!.pale;
      for (const type of Object.keys(DROPS) as EnemyType[]) {
        const [common, rare] = dropsOf(pale, type);
        const [twin, twinRare] = dropsOf(id, type);
        if (common) expect(twin, `${id} ${type}`).toBe(TWINS[common]);
        if (rare) expect(twinRare, `${id} ${type}`).toBe(TWINS[rare]);
      }
    }
  });

  it('raises the level cap under the moon', () => {
    const g = climber(false);
    const c = hero(g);
    c.level = LEVEL_CAP;
    c.xp = 1e15;
    expect(levelCap(c)).toBe(LEVEL_CAP);
    expect(levelProblem(c)).toMatch(/highest/);
    c.towers[SUMMIT.id].cleared = true;
    expect(levelCap(c)).toBe(MOON_LEVEL_CAP);
    expect(levelProblem(c)).toBeNull();
  });

  it('lays bands VI to X after the Ascended ranks, each growing, and keeps the ranks below as they were', () => {
    const k = SET_ONE_ORDER.length;
    expect(bandStart(k + 1)).toBeGreaterThan(bandTop(k));
    expect(pastBand(bandTop(k) + 1)).toBe(true);
    expect(pastBand(bandStart(k + 1) + 1)).toBe(false);
    for (const soft of [false, true]) {
      let before = 0;
      for (let r = 1; r <= bandTop(k + SET_TWO_ORDER.length); r++) {
        const now = scaleAt('knight', r, soft);
        expect(now, `rank ${r}`).toBeGreaterThan(before);
        before = now;
      }
    }
  });

  it('steps a line from the Ascended ranks straight into the first blood band once it is open', () => {
    const g = climber(false);
    const c = hero(g);
    const k = SET_ONE_ORDER.length;
    const line = GEAR_LINES.knight[0];
    c.ranks[line.id] = bandTop(k) + 3;
    expect(bandsOpen(c)).toBe(k);
    expect(rankAfter(c, c.ranks[line.id])).toBe(bandTop(k) + 4);
    c.towers[SUMMIT.id].cleared = true;
    expect(bandsOpen(c)).toBe(k + 1);
    expect(rankAfter(c, c.ranks[line.id])).toBe(bandStart(k + 1) + 1);
    expect(nextRank(c, line.id)!.band).toBe(k + 1);
  });
});

describe("the Demon Hunter's holy bonus", () => {
  it('counts the tainted and the moon-touched always, and elites and bosses until his own Blood Moon has risen', () => {
    const g = newGame(7);
    chooseClass(g, 'hunter');
    const c = hero(g);
    const foe = (x: object) => ({ elite: false, boss: false, ...x }) as Parameters<typeof unholy>[1];
    expect(unholy(c, foe({}))).toBe(false);
    expect(unholy(c, foe({ elite: true }))).toBe(true);
    expect(unholy(c, foe({ boss: true }))).toBe(true);
    expect(unholy(c, foe({ boss: true, final: true }))).toBe(false);
    expect(unholy(c, foe({ tainted: true }))).toBe(true);
    c.towers[SUMMIT.id] = { ...(c.towers[SUMMIT.id] ?? { best: 0 }), cleared: true } as (typeof c.towers)[string];
    expect(unholy(c, foe({ elite: true }))).toBe(false);
    expect(unholy(c, foe({ boss: true }))).toBe(false);
    expect(unholy(c, foe({ moon: true }))).toBe(true);
    expect(unholy(c, foe({ tainted: true }))).toBe(true);
  });
});
