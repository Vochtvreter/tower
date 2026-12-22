import { describe, expect, it } from 'vitest';
import { T_GATE } from '../game/data';
import { perMinute, brokenPath, rollingAverages } from './averages';

describe('the chart rolling average', () => {
  it('uses the same cycle length for live and offline rewards', () => {
    const live = perMinute(90, { time: 60 - T_GATE });
    expect(live).toBe(90);
    expect(perMinute(90, { time: 60, ended: 'away' })).toBe(live);
    expect(perMinute(0, { time: 0, ended: 'away' })).toBe(0);
  });

  it('has no average, not NaN, while every climb so far was closed', () => {
    const avg = rollingAverages([3, 4, 5, 6], [false, false, true, true], 4, 10);
    expect(avg).toEqual([null, null, 5, 5.5]);
    const d = brokenPath(avg.map((a, i) => [i * 10, a] as const));
    expect(d).not.toContain('NaN');
    expect(d).toBe('M20,5L30,5.5');
  });
  it('carries the last average over a closed climb, and reads climbs before the shown ones', () => {
    expect(rollingAverages([2, 4, 9, 6], [true, true, false, true], 2, 2)).toEqual([3, 5]);
  });
  it('draws nothing when no climb counts', () => {
    expect(brokenPath(rollingAverages([1, 2], [false, false], 2, 5).map((a, i) => [i, a] as const))).toBe('');
  });
});
