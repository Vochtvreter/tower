import { describe, expect, it } from 'vitest';
import { TOWER_ORDER } from '../game/data';
import type { Forecast } from '../game/forecast';
import { reachDiff, reachText, roomShare } from './ForecastView';

const tower = TOWER_ORDER[0];
function fc(clears: number, depth: number): Forecast {
  return { towerId: tower, climbs: 50, clears, depth, totalRooms: 23, seconds: 600, goldPerMinute: 1, xpPerMinute: 1, ends: [], depthError: 0.1, secondsError: 1, goldError: 0, xpError: 0, matsPerMinute: {} } as unknown as Forecast;
}

describe('the forecast headline', () => {
  it('keeps a sure clear short, the health it keeps in a bar', () => {
    const f = fc(50, 23.72);
    expect(reachText(f)).toBe('Clears every climb');
    expect(roomShare(f)).toBeCloseTo(0.72);
  });

  it('stays a place under one clear in ten, and compares in rooms there', () => {
    const one = fc(1, 21.4);
    expect(reachText(one)).toMatch(/^F\d+ · /);
    expect(roomShare(one)).toBeDefined();
    expect(reachText(fc(5, 22))).toBe('Clears 10% of climbs');
    expect(reachDiff(fc(2, 22.4), fc(1, 21.4)).diff).toMatch(/room/);
  });

  it('counts a change in the share of clears in percentage points (playtest Blood Moon round 1)', () => {
    expect(reachDiff(fc(30, 22.8), fc(10, 22.2)).diff).toBe('+40 pts');
    // A sure clear set beside another compares the health they keep.
    expect(reachDiff(fc(50, 23.8), fc(50, 23.4)).diff).toBe('+40%');
  });
});
