import { describe, expect, it } from 'vitest';
import { ENEMIES, TOWERS, TOWER_ORDER } from './game/data';
import { chooseClass, hero, newGame as freshGame } from './game/sim';
import type { Game } from './game/types';
import { codexTowers, dropLines, dwellers, everyText, figuresAt, floorFor, met, metCount, traitsOf } from './codex';

function newGame(): Game {
  const g: Game = freshGame(42);
  chooseClass(g, 'knight');
  return g;
}

describe('the Codex\'s facts', () => {
  it('lists every tower\'s monsters once each, in the order they are met, the boss last', () => {
    for (const id of TOWER_ORDER) {
      const all = dwellers(id);
      expect(new Set(all.map((d) => d.type)).size).toBe(all.length);
      expect(all.at(-1)).toEqual({ type: TOWERS[id].boss, from: TOWERS[id].floors.length, boss: true });
      expect(all.map((d) => d.from)).toEqual([...all.map((d) => d.from)].sort((a, b) => a - b));
      for (const d of all) expect(ENEMIES[d.type]).toBeTruthy();
    }
  });

  it('shows a new climber the first set only, and nothing as met until it has climbed there', () => {
    const c = hero(newGame());
    expect(codexTowers(c)).toEqual(TOWER_ORDER.filter((t) => !TOWERS[t].moon));
    expect(metCount(c, TOWER_ORDER[0])).toBe(0);
    c.towers[TOWER_ORDER[0]].best = 3;
    const all = dwellers(TOWER_ORDER[0]);
    expect(all.filter((d) => met(c, TOWER_ORDER[0], d)).map((d) => d.from).every((f) => f <= 3)).toBe(true);
    expect(metCount(c, TOWER_ORDER[0])).toBeGreaterThan(0);
    expect(met(c, TOWER_ORDER[0], all.at(-1)!)).toBe(false);
    c.towers[TOWER_ORDER[0]].cleared = true;
    expect(metCount(c, TOWER_ORDER[0])).toBe(all.length);
  });

  it('works out numbers that grow with the floor, and a floor within the ones a monster roams', () => {
    const c = hero(newGame());
    for (const id of TOWER_ORDER) {
      for (const d of dwellers(id)) {
        const floor = floorFor(c, id, d.type);
        expect(floor).toBeGreaterThanOrEqual(d.from);
        expect(floor).toBeLessThanOrEqual(TOWERS[id].floors.length);
        const f = figuresAt(c, id, floor, d.type);
        expect(f.hp).toBeGreaterThan(0);
        expect(f.hit).toBeGreaterThan(0);
        expect(f.blocked).toBeGreaterThanOrEqual(0);
        expect(f.blocked).toBeLessThan(1);
        expect(traitsOf(d.type).length).toBeGreaterThan(0);
      }
    }
    const first = TOWER_ORDER[0];
    expect(figuresAt(c, first, 6, 'bat').hp).toBeGreaterThan(figuresAt(c, first, 2, 'bat').hp);
  });

  it('gives every monster its drops: a boss\'s on every kill, a rare with its guarantee', () => {
    const c = hero(newGame());
    for (const id of TOWER_ORDER) {
      for (const d of dwellers(id)) {
        const lines = dropLines(c, id, floorFor(c, id, d.type), d.type);
        expect(lines.length).toBeGreaterThan(0);
        if (d.boss) expect(lines).toEqual([{ mat: lines[0].mat, kind: 'boss', every: 1, held: 0 }]);
        for (const l of lines.filter((x) => x.kind === 'rare')) expect(l.pity).toBeGreaterThan(0);
      }
    }
    expect(everyText(1)).toBe('every kill');
    expect(everyText(4)).toBe('about 1 kill in 4');
    expect(everyText(45.4)).toBe('about 1 kill in 45');
  });
});
