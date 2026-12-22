// Reading a damaged save: whatever any one of its fields holds, the save is refused or the game plays on with it, and
// what the merchant's stall holds is kept as long as it makes sense.
import { describe, expect, it } from 'vitest';
import door from '../../scripts/golden/hunter-s1-door10-bloodneedle.json?raw';
import { MERCHANT_AWAY_MINUTES } from './data';
import { migrateSave } from './save';
import { chooseClass, enterTower, hero, heroStats, newGame, step } from './sim';
import type { Character, Game, Save } from './types';

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** The game as the page starts it from a save: the climber at its tower's gate, a player there. */
function open(raw: unknown): Game | null {
  const save = migrateSave(copy(raw));
  if (!save) return null;
  const g: Game = { save, run: null, away: 0 };
  enterTower(g, hero(g).towerId);
  return g;
}

/** A late climber's save with everything a climber can hold on it: the merchant, a plan and the deeds too. */
function late(): Save {
  const g = open(JSON.parse(door))!;
  for (let i = 0; i < 400; i++) step(g, 0.25);
  const save = copy(g.save);
  const c = save.chars[save.classId!];
  c.plan = { on: true, slots: 3, steps: [{ id: 1, tower: 'crooked', what: 'gold', n: 1000, got: 3 }], next: 2 };
  c.deeds = { climbs: 900, falls: 800, kills: 40000, bosses: 40, gold: 5e6, chests: 700, hit: 90000, fellTo: { 'Gore Slime': 40 }, at: { crooked: [4000, 9] }, since: 7200 };
  c.moonFrom = 500;
  save.classesSeen = ['hunter'];
  save.found = ['clown'];
  return save;
}

type Path = (string | number)[];

/** Every field of a value, by its path; of a list the first and the last entry stand for all. */
function pathsOf(value: unknown, at: Path = []): Path[] {
  if (typeof value !== 'object' || value === null) return [];
  const keys: Path = Array.isArray(value) ? [...new Set([0, value.length - 1])].filter((i) => i >= 0 && i < value.length) : Object.keys(value);
  return keys.flatMap((k) => [[...at, k], ...pathsOf((value as Record<string, unknown>)[k], [...at, k])]);
}

/** Whether every number in a value is one (a hit of `NaN` never kills, and a purse of it buys nothing). */
function finite(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value !== 'object' || value === null || Object.values(value).every(finite);
}

describe('a damaged save', () => {
  it('is refused, or plays on, whatever any one of its fields holds', () => {
    const save = late();
    const text = JSON.stringify(save);
    const paths = pathsOf(save);
    expect(paths.length).toBeGreaterThan(400);
    for (const key of ['merchant', 'plan', 'deeds', 'alchemy', 'penta', 'rift']) expect(paths.some((p) => p[2] === key), key).toBe(true);
    for (const key of ['found', 'classesSeen']) expect(paths.some((p) => p[0] === key), key).toBe(true);
    const failed: string[] = [];
    for (const path of paths) {
      for (const bad of [undefined, null, 'x', -7, {}]) {
        const broken = JSON.parse(text);
        let at = broken;
        for (const k of path.slice(0, -1)) at = at[k];
        at[path[path.length - 1]] = bad;
        try {
          const g = open(broken);
          if (!g) continue;
          for (let i = 0; i < 20; i++) step(g, 0.25);
          if (!finite(heroStats(hero(g))) || !finite(g.save)) failed.push(`${path.join('.')} = ${JSON.stringify(bad)}: a number that is none`);
        } catch (e) {
          failed.push(`${path.join('.')} = ${JSON.stringify(bad)}: ${(e as Error).message}`);
        }
      }
    }
    expect(failed).toEqual([]);
  }, 60_000);

  it('keeps a merchant that makes sense as he is, and what of him does', () => {
    const g = newGame(5);
    chooseClass(g, 'knight');
    const c = hero(g);
    c.towers.crooked = { best: 10, cleared: true, lastDeath: null };
    c.towers.fangs = { best: 3, cleared: false, lastDeath: null };
    c.mats = { iron: 60, hide: 40 };
    g.away = 0;
    enterTower(g, 'fangs');
    step(g, 0.1);
    expect(c.merchant!.offers.length).toBeGreaterThan(3);
    c.merchant!.glut = { iron: 0.9 };
    const read = (m: unknown) => {
      const save = copy(g.save);
      save.chars.knight.merchant = m as Character['merchant'];
      return migrateSave(save)!.chars.knight.merchant;
    };
    const m = c.merchant!;
    expect(read(copy(m))).toEqual(m);
    // An offer that cannot be read goes, the rest stay; he is never away longer than he goes for.
    expect(read({ ...copy(m), offers: [null, { id: 1 }, { ...m.offers[0], mat: 'nothing' }, { ...m.offers[0], give: 'x' }, m.offers[1]], glut: { iron: 'x', hide: 1.2, nothing: 2 }, away: 1e300 })).toEqual({
      ...m,
      offers: [m.offers[1]],
      glut: { hide: 1.2 },
      away: MERCHANT_AWAY_MINUTES * 60,
    });
    // One whose stall cannot be read at all comes anew.
    for (const bad of [null, 5, 'x', [], {}, { ...m, glut: undefined }, { ...m, offers: {} }, { ...m, seed: 'x' }]) expect(read(bad), JSON.stringify(bad)).toBeUndefined();
  });
});
