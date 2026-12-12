// Packs under the Blood Moon (docs/specs/blood-moon.md, B9): where they form, how big they are, and how a pack
// fights (the members behind strike on their own timers, Cleave sweeps them, the next steps up when one falls).
import { describe, expect, it } from 'vitest';
import { PACK_FROM, PACK_HP_PAIR, PACK_HP_TRIO, SET_ONE_ORDER, SET_TWO_ORDER, SUMMIT, TOWERS } from './data';
import { beginClimb, chooseClass, enterTower, hero, newGame, runDepth, step } from './sim';
import { enterRoom } from './run';
import type { Enemy, Game } from './types';

/** A knight who has beaten the final boss, standing in a tower's room (0-based floor and room), its fight begun. */
function inRoom(towerId: string, floor: number, room: number, seed = 7): Game {
  const g = newGame(seed);
  chooseClass(g, 'knight');
  for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
  hero(g).towers[SUMMIT.id].cleared = true;
  enterTower(g, towerId);
  beginClimb(g);
  const run = g.run!;
  run.floor = floor;
  run.room = room;
  enterRoom(g, run);
  return g;
}

/** Every hall of a tower from floor `from` (1-based), as [floor, room], 0-based. */
function halls(towerId: string, from: number): [number, number][] {
  return TOWERS[towerId].floors.flatMap((f, fi) => (fi + 1 < from ? [] : f.rooms.flatMap((r, ri) => (r.type === 'combat' || r.type === 'treasure' ? [[fi, ri] as [number, number]] : []))));
}

/** The first room of a tower (from floor `from`) that holds a pack of `size` on some seed, fight begun; null if none. */
function packOf(towerId: string, size: number, from = PACK_FROM): Game | null {
  for (let seed = 1; seed < 60; seed++)
    for (const [f, r] of halls(towerId, from)) {
      const g = inRoom(towerId, f, r, seed);
      if ((g.run!.pack?.length ?? 0) + 1 === size) return g;
    }
  return null;
}

describe('packs', () => {
  it('form in the blood towers’ halls from PACK_FROM up, in pairs and higher up in trios, never lower or in a pale tower', () => {
    const tower = SET_TWO_ORDER[0];
    for (let seed = 1; seed < 20; seed++)
      for (const [f, r] of halls(tower, 1).filter(([f]) => f + 1 < PACK_FROM)) expect(inRoom(tower, f, r, seed).run!.pack, `${f}-${r}`).toBeUndefined();
    for (let seed = 1; seed < 10; seed++) for (const [f, r] of halls(SET_ONE_ORDER[0], 1)) expect(inRoom(SET_ONE_ORDER[0], f, r, seed).run!.pack).toBeUndefined();
    const pair = packOf(tower, 2);
    expect(pair).not.toBeNull();
    const trio = packOf(tower, 3);
    expect(trio).not.toBeNull();
    expect(trio!.run!.floor + 1).toBeGreaterThanOrEqual(7);
  });

  it('splits the health of the monster each member is and counts every member in the room', () => {
    const g = packOf(SET_TWO_ORDER[0], 3)!;
    const run = g.run!;
    const all: Enemy[] = [run.enemy!, ...run.pack!];
    for (const e of all) {
      expect(e.uid).toBeTypeOf('number');
      expect(e.moon).toBe(true);
    }
    expect(new Set(all.map((e) => e.uid)).size).toBe(3);
    const waiting = run.queue.reduce((n, q) => n + 1 + (q.with?.length ?? 0), 0);
    expect(run.roomTotal).toBe(all.length + waiting);
    // A lone monster on the same floor, for scale: a trio member has about PACK_HP_TRIO of its health (each rolls its own).
    const share = run.enemy!.maxHp / all.reduce((t, e) => t + e.maxHp, 0);
    expect(share).toBeGreaterThan(0.15);
    expect(PACK_HP_TRIO).toBeLessThan(PACK_HP_PAIR);
  });

  it('fights at once: the members behind strike, Cleave sweeps them, and the next steps up when one falls', () => {
    const g = packOf(SET_TWO_ORDER[0], 2)!;
    const run = g.run!;
    // A level 1 knight against monsters this deep: make the fight one he can watch play out.
    for (const e of [run.enemy!, ...run.queue]) e.hp = e.maxHp = 150;
    for (const e of run.pack!) e.hp = e.maxHp = 600;
    const behind = run.pack![0];
    const hp = behind.hp;
    const front = run.enemy!;
    let swept = false;
    let promoted = false;
    let lastDepth = 0;
    for (let i = 0; i < 4000 && run.phase === 'fight'; i++) {
      run.hp = 1e9;
      step(g, 0.05);
      if (g.run !== run) break;
      if (behind.hp < hp) swept = true;
      if (run.enemy === behind && front.hp <= 0) promoted = true;
      if (run.phase !== 'fight') break;
      // The depth stays within the room (a moon move can set it back a little: a summon, a Reknit).
      const depth = runDepth(g);
      expect(Math.floor(depth)).toBe(Math.floor(lastDepth || depth));
      lastDepth = depth;
    }
    expect((behind.swings ?? 0) + (run.packSeq ?? 0)).toBeGreaterThan(0);
    expect(swept).toBe(true);
    if (front.hp <= 0 && behind.hp > 0) expect(promoted).toBe(true);
    // Leaving the room leaves no pack behind.
    if ((run.phase === 'walk' || run.phase === 'climb') && g.run === run) expect(run.pack, run.phase).toBeUndefined();
  });
});
