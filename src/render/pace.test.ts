/** The room canvas's sharpness against its pace: down while that brings frames, never for a browser that caps them. */
import { describe, expect, it } from 'vitest';
import { PACE_FLOOR, PACE_FRAMES, newPace, paceShare } from './pace';
import type { Pace } from './pace';

const GAP = 1000 / 60;
const CAP = 1000 / 30;

/** Draw `windows` counted windows of frames in a tower, frame `i` of each taking what `cost` says at the share it is drawn at. Returns the share after each window. */
function draw(p: Pace, windows: number, cost: (share: number, i: number, window: number) => number, tower = 'spire', gap = GAP): number[] {
  const out: number[] = [];
  let now = p.last || 1000;
  let share = paceShare(p, now, tower, gap);
  for (let w = 0; w < windows; w++) {
    for (let i = 0; i < PACE_FRAMES; i++) share = paceShare(p, (now += cost(share, i, w)), tower, gap);
    out.push(share);
  }
  return out;
}

describe("the room canvas's pace", () => {
  it('stays sharp while the frames come in time, and at 30 a second when that is what is asked for', () => {
    expect(draw(newPace(), 5, () => GAP)).toEqual([1, 1, 1, 1, 1]);
    expect(draw(newPace(), 5, () => CAP, 'spire', CAP)).toEqual([1, 1, 1, 1, 1]);
  });

  it('goes down a quarter at a time, to half, while fewer pixels bring more frames, and is sharp again in the next tower', () => {
    const p = newPace();
    // a slow graphics chip: the time goes with the pixels
    const slow = (share: number) => 24 + 16 * share * share;
    expect(draw(p, 6, slow)).toEqual([0.75, PACE_FLOOR, PACE_FLOOR, PACE_FLOOR, PACE_FLOOR, PACE_FLOOR]);
    expect(paceShare(p, p.last + GAP, 'fangs', GAP)).toBe(1);
    // and it stops as soon as the frames are in time
    expect(draw(newPace(), 5, (share) => (share < 1 ? GAP : 25))).toEqual([0.75, 0.75, 0.75, 0.75, 0.75]);
    // a 60 Hz screen, where most frames still miss one refresh but some no longer do: that is help
    expect(draw(newPace(), 5, (share, i) => (share > PACE_FLOOR || i % 3 ? 2 * GAP : GAP))).toEqual([0.75, PACE_FLOOR, PACE_FLOOR, PACE_FLOOR, PACE_FLOOR]);
  });

  it('is given back where even half the pixels bring no more frames, once, and then left alone', () => {
    const p = newPace();
    // a browser that hands out 30 a second, with a hiccup now and then, most in the first seconds, and an early frame after it
    const capped = (_: number, i: number, w: number) => (i % (w ? 20 : 6) === 0 ? CAP + 22 : i % (w ? 20 : 6) === 1 ? CAP - 22 : CAP);
    expect(draw(p, 8, capped)).toEqual([0.75, PACE_FLOOR, 1, 1, 1, 1, 1, 1]);
    // no second blur in the next tower
    expect(draw(p, 4, capped, 'fangs')).toEqual([1, 1, 1, 1]);
    // a room that is slower than that is tried again, and kept down where that helps
    expect(draw(p, 4, (share) => 20 + 40 * share, 'beacon')).toEqual([0.75, PACE_FLOOR, PACE_FLOOR, PACE_FLOOR]);
  });

  it('counts no frame that came after the tab was hidden or the game held', () => {
    const p = newPace();
    let now = 1000;
    for (let i = 0; i < 400; i++) paceShare(p, (now += i % 2 ? 5000 : GAP), 'spire', GAP);
    expect(p.share).toBe(1);
  });
});
