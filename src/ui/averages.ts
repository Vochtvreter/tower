/**
 * The progress chart's rolling average (Progress.tsx), kept apart from the chart so a test can feed it climbs: a
 * tower whose first kept climbs the game closed under has no average yet, and must say so rather than draw NaN.
 */

import { T_GATE } from '../game/data';
import type { ClimbRecord } from '../game/types';

/** Offline records already include the gate wait in the simulated cycle time. */
export function perMinute(amount: number, record: Pick<ClimbRecord, 'time' | 'ended'>): number {
  const seconds = record.ended === 'away' ? record.time : record.time + T_GATE;
  return seconds > 0 ? (amount * 60) / seconds : 0;
}

/**
 * The average of the last `of` values that count, at each of the `count` last places: null where none counts yet,
 * and the last average carried on over a stretch where none counts (playtest round 3: `mean([])` drew NaN).
 */
export function rollingAverages(values: number[], counts: boolean[], count: number, of: number): (number | null)[] {
  const start = values.length - count;
  const kept: number[] = [];
  const out: (number | null)[] = [];
  for (let i = 0; i < values.length; i++) {
    if (counts[i] && Number.isFinite(values[i])) kept.push(values[i]);
    if (i < start) continue;
    const last = kept.slice(-of);
    out.push(last.length ? last.reduce((a, b) => a + b, 0) / last.length : null);
  }
  return out;
}

/** An SVG path through the points that have a value, broken where one has none. */
export function brokenPath(points: (readonly [number, number | null])[]): string {
  let d = '';
  let pen = false;
  for (const [x, y] of points) {
    if (y === null || !Number.isFinite(y)) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${x},${y}`;
    pen = true;
  }
  return d;
}
