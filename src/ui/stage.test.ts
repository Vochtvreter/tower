import { describe, expect, it } from 'vitest';
import { STAGE_H, STAGE_W, stageScale } from './stage';

describe('stageScale', () => {
  it('shrinks the stage to fit a small window', () => {
    expect(stageScale(STAGE_W / 2, STAGE_H)).toBe(0.5);
    expect(stageScale(STAGE_W, STAGE_H / 4)).toBe(0.25);
  });

  it('stays at natural size in a window that is only somewhat larger', () => {
    expect(stageScale(STAGE_W, STAGE_H)).toBe(1);
    expect(stageScale(1920, 1080)).toBe(1);
  });

  it('grows in half steps on large screens and keeps a margin', () => {
    expect(stageScale(2560, 1440)).toBe(1.5);
    expect(stageScale(3840, 2160)).toBe(2.5);
    for (const [w, h] of [[2560, 1440], [3840, 2160], [3440, 1440]]) {
      const s = stageScale(w, h);
      expect(STAGE_W * s).toBeLessThan(w);
      expect(STAGE_H * s).toBeLessThan(h);
    }
  });
});
