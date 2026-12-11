import { describe, expect, it } from 'vitest';
import { game, ui } from '../store';
import { awayNews } from './gate';
import { chooseClass, enterTower, newGame } from '../game/sim';
import type { RunResult } from '../game/types';

describe('the gate after time away', () => {
  it('steps aside for an attempt on the final boss, which keeps the climb count', () => {
    const g = newGame(1);
    chooseClass(g, 'knight');
    enterTower(g);
    Object.assign(game, g);
    ui.away = { id: 1, seconds: 3600, full: 0, cap: 0, xp: 10, gold: 10, mats: [], trophies: [], climbs: 5, best: null, cleared: [], openedAt: 0, runAt: game.save.runCount };
    const climb = { runNumber: game.save.runCount, towerId: game.run!.towerId } as RunResult;
    expect(awayNews(climb)).not.toBeNull();
    expect(awayNews({ ...climb, final: { share: 0.3, phase: 2 } } as RunResult)).toBeNull();
    expect(awayNews({ ...climb, runNumber: climb.runNumber + 1 })).toBeNull();
  });

  it('names a clear made while away', () => {
    ui.away = { ...ui.away!, cleared: [game.run!.towerId] };
    expect(awayNews(null)?.title).toBe('Cleared the tower');
    ui.away = null;
  });
});
