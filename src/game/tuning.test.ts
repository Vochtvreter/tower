import { describe, expect, it } from 'vitest';
import { CLASSES, ENEMIES, FLOOR_HP_GROWTH, SCALAR_DIALS } from './data';
import { simulate } from './forecast';
import { chooseClass, enterTower, newGame } from './sim';
import { skillNumbers } from './skills';
import { DIALS, applyTuning, matchDials, resetTuning } from './tuning';

describe('tuning dials', () => {
  it('has a dial for every tuning number the data modules let change', () => {
    const dataSource = Object.values(import.meta.glob<string>('./data/*.ts', { eager: true, query: '?raw', import: 'default' })).join('\n');
    const lets = [...dataSource.matchAll(/^export let ([A-Z_]+) = /gm)].map((m) => m[1]);
    expect(lets.length).toBeGreaterThan(50);
    for (const name of lets) expect(SCALAR_DIALS[name], name).toBeDefined();
  });

  it('gives every dial a unique id and a number for a default', () => {
    const ids = DIALS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of DIALS) expect(Number.isFinite(d.def), d.id).toBe(true);
  });

  it('sets single dials and patterns, and puts everything back', () => {
    const before = DIALS.map((d) => d.get());
    const growth = CLASSES.knight.growth.speed;
    const set = applyTuning({ FLOOR_HP_GROWTH: 1.5, 'enemy.*.hp': { x: 2 }, 'class.knight.growth.speed': { add: 0.1 }, 'skillnum.cleave': 3 });
    expect(FLOOR_HP_GROWTH).toBe(1.5);
    expect(ENEMIES.slime.hp).toBe(2);
    expect(CLASSES.knight.growth.speed).toBeCloseTo(growth + 0.1);
    expect(skillNumbers().cleave).toBe(3);
    expect(set.length).toBe(3 + matchDials('enemy.*.hp').length);
    resetTuning();
    expect(DIALS.map((d) => d.get())).toEqual(before);
  });

  it('refuses an id that matches no dial', () => {
    expect(() => applyTuning({ 'enemy.nobody.hp': 2 })).toThrow(/No dial/);
    resetTuning();
  });

  it('changes the climb, and the game is the same again after a reset', () => {
    const save = () => {
      const g = newGame(7919);
      chooseClass(g, 'knight');
      enterTower(g);
      return g.save;
    };
    const plain = simulate(save(), { climbs: 4 });
    applyTuning({ 'tower.crooked.hp': 3 });
    const tough = simulate(save(), { climbs: 4 });
    resetTuning();
    const again = simulate(save(), { climbs: 4 });
    expect(tough.depth[0]).toBeLessThan(plain.depth[0]);
    expect(again).toEqual(plain);
  });
});
