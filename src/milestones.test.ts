import { describe, expect, it } from 'vitest';
import { TOWERS } from './game/data';
import { newSave } from './game/sim';
import type { RunResult } from './game/types';
import { claimMilestones, newMilestones } from './milestones';

const tower = TOWERS.crooked;

function result(over: Partial<RunResult>): RunResult {
  return { outcome: 'fell', runNumber: 1, floor: 1, roomName: tower.floors[0].rooms[0].name, lastHit: null, time: 10, kills: 0, xp: 0, gold: 0, reward: 0, loot: [], ...over } as RunResult;
}

/** The first room of a given type, as the floor (1-based) and the name of the room after it. */
function justPast(type: string): { floor: number; roomName: string } {
  for (let f = 0; f < tower.floors.length; f++) {
    const rooms = tower.floors[f].rooms;
    const i = rooms.findIndex((r) => r.type === type);
    if (i < 0) continue;
    // Falling in the next room, or on the next floor when it was the last room of its floor.
    return i + 1 < rooms.length ? { floor: f + 1, roomName: rooms[i + 1].name } : { floor: f + 2, roomName: tower.floors[f + 1].rooms[0].name };
  }
  throw new Error(`no ${type} room`);
}

const ids = (list: { id: string }[]) => list.map((m) => m.id);

describe('milestones', () => {
  it('finds nothing in a first fall on floor 1', () => {
    expect(newMilestones(result({}), 'crooked', 0, [])).toEqual([]);
  });

  it('celebrates the first climb reward, level and item', () => {
    const r = result({ floor: 2, roomName: tower.floors[1].rooms[0].name, reward: 20 });
    expect(ids(newMilestones(r, 'crooked', 0, []))).toEqual(['reward']);
    expect(ids(newMilestones(result({}), 'crooked', 1, []))).toEqual(['level']);
    expect(ids(newMilestones(result({ loot: [{ id: 1 } as never] }), 'crooked', 0, []))).toEqual(['loot']);
  });

  it('counts a special room only once the climb is past it', () => {
    const elite = tower.floors.findIndex((f) => f.rooms.some((r) => r.type === 'elite'));
    const inside = result({ floor: elite + 1, roomName: tower.floors[elite].rooms.find((r) => r.type === 'elite')!.name, reward: 1 });
    expect(ids(newMilestones(inside, 'crooked', 0, ['reward', 'treasure']))).toEqual([]);
    const past = result({ ...justPast('elite'), reward: 1 });
    expect(ids(newMilestones(past, 'crooked', 0, ['reward', 'treasure']))).toEqual(['elite']);
    expect(ids(newMilestones(result({ ...justPast('treasure'), reward: 1 }), 'crooked', 0, ['reward']))).toContain('treasure');
  });

  it('shows one per climb, the most notable first, and keeps the rest for later', () => {
    const save = newSave(1);
    const r = result({ outcome: 'cleared', floor: tower.floors.length, reward: 500, loot: [{ id: 1 } as never] });
    const order = ['cleared', 'elite', 'treasure', 'reward', 'level', 'loot'];
    // The same climb again earns the next one, and each is only ever shown once.
    for (const id of order) expect(ids(claimMilestones(save, r, 'crooked', 3))).toEqual([id]);
    expect(save.firsts).toEqual(order);
    expect(claimMilestones(save, r, 'crooked', 3)).toEqual([]);
  });
});
