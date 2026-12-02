import { describe, expect, it } from 'vitest';
import { clip, ease, play, poseAt, progress } from './anim';
import { FOE_RIGS } from './foes';
import { ART, FOE_PARTS } from '../ui/sprites';

describe('easing', () => {
  it('matches the CSS curves at their ends and middle', () => {
    for (const e of ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out'] as const) {
      expect(ease(e, 0)).toBe(0);
      expect(ease(e, 1)).toBe(1);
    }
    expect(ease('linear', 0.3)).toBeCloseTo(0.3, 5);
    expect(ease('ease-in-out', 0.5)).toBeCloseTo(0.5, 3);
    // ease-out is ahead of linear, ease-in behind it
    expect(ease('ease-out', 0.3)).toBeGreaterThan(0.3);
    expect(ease('ease-in', 0.3)).toBeLessThan(0.3);
    // a known point of CSS `ease`: cubic-bezier(.25,.1,.25,1) at x = .5 is about .8024
    expect(ease('ease', 0.5)).toBeCloseTo(0.8024, 2);
  });
});

describe('clips', () => {
  const c = clip(1, 'linear', [
    [0, { x: 0, b: 3 }],
    [0.5, { x: 1 }],
    [1, { x: 0, o: 0 }],
  ]);

  it('interpolates the transform between the keys that set it', () => {
    expect(poseAt(c, 0.25).x).toBeCloseTo(0.5);
    expect(poseAt(c, 0.75).x).toBeCloseTo(0.5);
  });

  it('interpolates other groups only between their own keys, resting where unset (as CSS)', () => {
    // brightness is set only at 0: it eases back to 1 over the whole clip
    expect(poseAt(c, 0.5).b).toBeCloseTo(2);
    // opacity is set only at 1: it starts from 1
    expect(poseAt(c, 0.5).o).toBeCloseTo(0.5);
  });

  it('applies a key easing from that key to the next', () => {
    const k = clip(1, 'linear', [
      [0, { y: 0, ease: 'ease-in' }],
      [0.5, { y: 1 }],
      [1, { y: 0 }],
    ]);
    expect(poseAt(k, 0.25).y).toBeLessThan(0.5);
    expect(poseAt(k, 0.75).y).toBeCloseTo(0.5);
  });

  it('ends, holds, loops and follows the game speed', () => {
    const once = clip(0.4, 'linear', [[1, { x: 1 }]]);
    expect(play(once, 0.5, 1)).toBeNull();
    expect(play(once, 0.2, 1)!.x).toBeCloseTo(0.5);
    // at 4x speed, 0.1 s is a quarter of the way through
    expect(play(once, 0.05, 4)!.x).toBeCloseTo(0.5);
    const held = clip(0.4, 'linear', [[1, { x: 1 }]], { hold: true });
    expect(play(held, 9, 1)!.x).toBe(1);
    const loop = clip(1, 'linear', [[1, { x: 1 }]], { loop: true, scaled: false });
    expect(progress(loop, 2.25, 4)).toBeCloseTo(0.25);
  });
});

describe('canvas rigs', () => {
  it('draw only parts that exist, in the same order as the CSS version', () => {
    for (const [type, rig] of Object.entries(FOE_RIGS)) {
      for (const part of rig!.parts) expect(ART[part.art], part.art).toBeDefined();
      expect(rig!.parts.map((p) => p.art)).toEqual(FOE_PARTS[type].map((p) => `${type}${p}`));
    }
  });
});
