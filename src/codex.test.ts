import { describe, expect, it } from 'vitest';
import { ENEMIES, MOON_NAMES, TOWERS, TOWER_MATS, TOWER_ORDER } from './game/data';
import { beginClimb, chooseClass, enterTower, hero, newGame as freshGame, step } from './game/sim';
import type { Game } from './game/types';
import { codexTowers, dropLines, dwellers, everyText, figuresAt, floorFor, kindIn, met, metCount, nameIn, traitsOf } from './codex';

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

  it('calls a monster what the room calls it: a blood tower\'s have names of their own', () => {
    for (const id of TOWER_ORDER) {
      for (const d of dwellers(id)) expect(nameIn(id, d.type), `${id} ${d.type}`).toBe(TOWERS[id].moon ? MOON_NAMES[d.type as keyof typeof MOON_NAMES] : ENEMIES[d.type].name);
    }
  });

  it('says what kind of drop a material is, what only the chests hold apart from the commons', () => {
    for (const id of TOWER_ORDER) {
      const { rare, boss, chest, offense } = TOWER_MATS[id];
      expect([rare, boss, chest, offense].map((m) => kindIn(id, m))).toEqual(['rare', 'boss', 'chest', 'common']);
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

  it('shows a monster\'s health and blow as the fights count them', () => {
    // Every ordinary monster a climb meets stands within its luck (30% each way) of the figures its entry shows.
    for (const id of [TOWER_ORDER[0], TOWER_ORDER[4], TOWER_ORDER[9]]) {
      const g = newGame();
      const c = hero(g);
      // The towers before it cleared, so its door is open; the monsters are the same for any climber.
      for (const t of TOWER_ORDER.slice(0, TOWER_ORDER.indexOf(id))) c.towers[t] = { ...c.towers[t], best: TOWERS[t].floors.length, cleared: true };
      enterTower(g, id);
      expect(g.run?.towerId).toBe(id);
      beginClimb(g);
      let seen = 0;
      let last: unknown = null;
      for (let i = 0; i < 4000 && seen < 3; i++) {
        step(g, 0.05);
        const e = g.run?.enemy;
        if (!e || e === last || e.elite || ENEMIES[e.type].boss) continue;
        last = e;
        seen++;
        const f = figuresAt(c, id, g.run!.floor + 1, e.type);
        expect(e.maxHp / f.hp, `${id} ${e.type} health`).toBeGreaterThan(0.65);
        expect(e.maxHp / f.hp, `${id} ${e.type} health`).toBeLessThan(1.35);
        expect(e.power / f.hit, `${id} ${e.type} blow`).toBeGreaterThan(0.65);
        expect(e.power / f.hit, `${id} ${e.type} blow`).toBeLessThan(1.35);
      }
      expect(seen, id).toBeGreaterThan(0);
    }
  });
});
