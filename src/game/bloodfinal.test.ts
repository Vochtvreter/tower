// The Blood Moon's final boss (docs/specs/blood-final.md): the Unsealed Reborn on the Blood Needle's summit. The
// same fight as the first, on its own summit with its own record, and locked by nothing.
import { describe, expect, it } from 'vitest';
import { BLOOD_FINAL_BOSS, BLOOD_FINAL_WEARS, BLOOD_SUMMIT, FINAL_BOSS, SET_ONE_ORDER, SET_TWO_ORDER, STAGES, SUMMIT, SUMMITS, TOWERS, isSummit, setOf } from './data';
import { simulate } from './forecast';
import { attemptFinal, bloodMoon, chooseClass, clearedBy, enterTower, hero, idleAtGate, isAttempt, migrateSave, newGame, step, summitNow, towerOpen } from './sim';
import type { Game } from './types';

/** A knight with both sets cleared and the first final boss beaten, at the Blood Needle's gate. */
function after(needle = true): Game {
  const g = newGame(5);
  chooseClass(g, 'knight');
  const c = hero(g);
  for (const id of [...SET_ONE_ORDER, ...SET_TWO_ORDER]) c.towers[id].cleared = true;
  c.towers[SUMMIT.id].cleared = true;
  if (!needle) c.towers[BLOOD_SUMMIT.requires!].cleared = false;
  c.level = 80;
  c.points = { health: 30, armor: 15, power: 19, speed: 15, wisdom: 0, luck: 0 };
  enterTower(g, needle ? BLOOD_SUMMIT.requires! : SET_TWO_ORDER[0]);
  return g;
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

const inFight = (g: Game) => g.run!.phase === 'fight' && g.run!.enemy !== null;

describe("the Blood Moon's final boss", () => {
  it('is a summit of its own, closing the second set', () => {
    expect(SUMMITS.map((s) => s.id)).toEqual([SUMMIT.id, BLOOD_SUMMIT.id]);
    expect(isSummit(BLOOD_SUMMIT.id)).toBe(true);
    expect(isSummit(BLOOD_SUMMIT.requires)).toBe(false);
    expect(BLOOD_SUMMIT.requires).toBe(SET_TWO_ORDER.at(-1));
    expect(setOf(BLOOD_SUMMIT.id)).toBe(1);
    expect(STAGES).toContain(BLOOD_SUMMIT.id);
    expect(TOWERS[BLOOD_SUMMIT.id].moon).toBeDefined();
  });

  it('is hidden until the Blood Needle is cleared, and is then the summit a climber faces', () => {
    const g = after(false);
    expect(towerOpen(g, BLOOD_SUMMIT.id)).toBe(false);
    expect(summitNow(g)).toBe(SUMMIT.id);
    expect(attemptFinal(g, BLOOD_SUMMIT.id)).toBe(false);
    hero(g).towers[BLOOD_SUMMIT.requires!].cleared = true;
    expect(summitNow(g)).toBe(BLOOD_SUMMIT.id);
  });

  it('is one fight with the Unsealed Reborn, moon-touched, counted on its own record', () => {
    const g = after();
    const climbs = g.save.runCount;
    expect(attemptFinal(g)).toBe(true);
    expect(isAttempt(g.run)).toBe(true);
    expect(g.run!.towerId).toBe(BLOOD_SUMMIT.id);
    expect(hero(g).towerId).toBe(BLOOD_SUMMIT.requires);
    expect(g.save.runCount).toBe(climbs);
    expect(hero(g).towers[BLOOD_SUMMIT.id].attempts).toBe(1);
    expect(hero(g).towers[SUMMIT.id].attempts ?? 0).toBe(0);
    runUntil(g, inFight);
    const e = g.run!.enemy!;
    expect(e.name).toBe(BLOOD_FINAL_BOSS.name);
    expect(e.name).not.toBe(FINAL_BOSS.name);
    // It wears a figure of its own.
    expect(e.type).toBe(BLOOD_FINAL_WEARS);
    expect(e.final && e.moon && e.boss).toBe(true);
    expect(e.xp + e.gold).toBe(0);
    // The first final boss can still be faced by name.
    runUntil(g, (x) => x.run!.phase === 'gate', 1200);
    expect(attemptFinal(g, SUMMIT.id)).toBe(true);
    runUntil(g, inFight);
    expect(g.run!.enemy!.name).toBe(FINAL_BOSS.name);
  });

  it('is stronger than the first: more health and harder blows', () => {
    const g = after();
    attemptFinal(g, SUMMIT.id);
    runUntil(g, inFight);
    const first = { ...g.run!.enemy! };
    runUntil(g, (x) => x.run!.phase === 'gate', 1200);
    attemptFinal(g, BLOOD_SUMMIT.id);
    runUntil(g, inFight);
    const reborn = g.run!.enemy!;
    expect(reborn.maxHp).toBeGreaterThan(first.maxHp * 10);
    expect(reborn.power).toBeGreaterThan(first.power * 2);
  });

  it('is locked by nothing: a climber with no Pentagram and no pact can win it, and the win is recorded', () => {
    const g = after();
    delete hero(g).penta;
    attemptFinal(g);
    runUntil(g, inFight);
    const e = g.run!.enemy!;
    const before = e.hp;
    g.run!.hp = 1e15;
    runUntil(g, () => e.hp < before, 30);
    // Blows bite in full with every keystone's phase aside: nothing here asks for a pact.
    expect(e.hp).toBeLessThan(before);
    e.hp = 1;
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(hero(g).towers[BLOOD_SUMMIT.id].cleared).toBe(true);
    expect(g.run!.result?.outcome).toBe('cleared');
    expect(g.run!.result?.final?.share).toBe(1);
    expect(clearedBy(g.save, BLOOD_SUMMIT.id)).toContain('knight');
    expect(bloodMoon(g)).toBe(true);
    // Back at the Blood Needle, and it can be fought again.
    expect(g.run!.towerId).toBe(BLOOD_SUMMIT.requires);
    expect(attemptFinal(g)).toBe(true);
    expect(hero(g).towers[BLOOD_SUMMIT.id].attempts).toBe(2);
  });

  it('auto-climb never starts an attempt on it', () => {
    const g = after();
    enterTower(g, BLOOD_SUMMIT.id);
    g.run!.result = null;
    expect(idleAtGate(g)).toBe(true);
  });

  it('keeps its record through a save, and a save from before it gets an empty one', () => {
    const g = after();
    attemptFinal(g);
    runUntil(g, inFight);
    g.run!.enemy!.power = 1e15;
    runUntil(g, (x) => x.run!.phase === 'gate');
    const kept = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    const record = kept.chars.knight!.towers[BLOOD_SUMMIT.id];
    expect(record.attempts).toBe(1);
    expect(record.share).toBe(hero(g).towers[BLOOD_SUMMIT.id].share);
    const old = JSON.parse(JSON.stringify(g.save));
    delete old.chars.knight.towers[BLOOD_SUMMIT.id];
    expect(migrateSave(old)!.chars.knight!.towers[BLOOD_SUMMIT.id]).toEqual({ best: 0, cleared: false, lastDeath: null });
  });

  it('can be forecast like the first: an attempt is its one room and the share of its health taken', () => {
    const g = after();
    const t = simulate(g.save, { towerId: BLOOD_SUMMIT.id, climbs: 2 });
    expect(t.climbs).toBe(2);
    expect(t.depth[0] / t.climbs).toBeGreaterThanOrEqual(1);
    expect(t.gold[0] + t.xp[0]).toBe(0);
  });
});
