import { describe, expect, it } from 'vitest';
import { game, ui } from '../store';
import { awayNews, clearOpened, resultLine } from './gate';
import { chooseClass, enterTower, hero, newGame } from '../game/sim';
import { BLOOD_FINAL_BOSS, BLOOD_SUMMIT, SET_ONE_ORDER, SET_TWO_ORDER, SUMMIT, TOWERS } from '../game/data';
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

describe('the gate under the Blood Moon (playtest Blood Moon round 1)', () => {
  it('never says the first summit waits once it has fallen, and closes the act when the Blood Moon\'s final boss falls', () => {
    const g = newGame(1);
    chooseClass(g, 'knight');
    enterTower(g);
    Object.assign(game, g);
    for (const id of SET_ONE_ORDER) hero(game).towers[id].cleared = true;
    expect(clearOpened(SUMMIT.requires!)).toMatch(/waits at the summit/);
    hero(game).towers[SUMMIT.id].cleared = true;
    expect(clearOpened(SUMMIT.requires!)).toBe(`The Blood Moon has risen: ${TOWERS[SET_TWO_ORDER[0]].name} is open.`);
    // The Blood Needle's clear points at the Blood Moon's own final boss, and never at the one already beaten.
    expect(clearOpened(SET_TWO_ORDER.at(-1)!)).toBe(`${BLOOD_FINAL_BOSS.name} waits at the summit.`);
    hero(game).towers[BLOOD_SUMMIT.id].cleared = true;
    expect(clearOpened(SET_TWO_ORDER.at(-1)!)).not.toMatch(/summit/);
    expect(clearOpened(SET_TWO_ORDER.at(-1)!)).toMatch(/The Blood Moon wanes/);
  });

  it('tells of the moon rising on the first win only', () => {
    const win = { outcome: 'cleared', towerId: SUMMIT.id, final: { share: 1, phase: 5 } } as RunResult;
    expect(resultLine({ ...win, newBest: true })).toMatch(/The Blood Moon has begun/);
    expect(resultLine({ ...win, newBest: false })).not.toMatch(/Blood Moon/);
  });
});
