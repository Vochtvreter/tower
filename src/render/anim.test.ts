import { describe, expect, it } from 'vitest';
import { clip, ease, play, playAll, poseAt, progress } from './anim';
import { FOE_RIGS } from './foes';
import { attackLeftmost, attackShift } from './figure';
import { ART, FOE_PARTS } from '../ui/sprites';
import { BLOOD_FINAL_WEARS, ENEMIES, FINAL_WEARS } from '../game/data';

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

describe('CSS timing features', () => {
  it('steps(1) holds each key until the next', () => {
    const c = clip(1, 'steps', [[0, { o: 0.2 }], [0.5, { o: 0.8 }], [1, { o: 1 }]]);
    expect(poseAt(c, 0.49).o).toBeCloseTo(0.2);
    expect(poseAt(c, 0.5).o).toBeCloseTo(0.8);
  });

  it('alternate loops run every other round backwards', () => {
    const c = clip(1, 'linear', [[0, { x: 0 }], [1, { x: 1 }]], { loop: true, alternate: true, scaled: false });
    expect(play(c, 0.25, 1)!.x).toBeCloseTo(0.25);
    expect(play(c, 1.25, 1)!.x).toBeCloseTo(0.75);
  });

  it('a delayed clip shows nothing until it starts, and the last showing clip of a layer wins', () => {
    const land = clip(1, 'linear', [[0, { y: -1 }], [1, { y: 0 }]], { scaled: false });
    const after = clip(1, 'linear', [[0, { y: 0.5 }], [1, { y: 0.5 }]], { loop: true, scaled: false, delay: 1 });
    expect(play(after, 0.5, 1)).toBeNull();
    expect(playAll([land, after], 0.5, 1)!.y).toBeCloseTo(-0.5);
    expect(playAll([land, after], 1.5, 1)!.y).toBeCloseTo(0.5);
  });

  it('a key that sets one filter clears the others, as a CSS filter list does', () => {
    const c = clip(1, 'linear', [[0, { b: 2, glow: 10 }], [1, { b: 1 }]]);
    expect(poseAt(c, 0.5).glow).toBeCloseTo(5);
    expect(poseAt(c, 0.5).b).toBeCloseTo(1.5);
  });
});

describe('canvas rigs', () => {
  it('cover every enemy', () => {
    expect(Object.keys(FOE_RIGS).sort()).toEqual(Object.keys(FOE_PARTS).sort());
    for (const type of [...Object.keys(ENEMIES), FINAL_WEARS, BLOOD_FINAL_WEARS]) expect(FOE_RIGS[type], type).toBeDefined();
    for (const wears of [FINAL_WEARS, BLOOD_FINAL_WEARS]) {
      expect(FOE_RIGS[wears].parts.map((p) => p.art)).toEqual(FOE_PARTS[wears].map((p) => `${wears}${p}`));
      for (const part of FOE_RIGS[wears].parts) expect(ART[part.art], part.art).toBeDefined();
    }
  });

  it('draw only parts that exist, back to front as FOE_PARTS lists them', () => {
    for (const [type, rig] of Object.entries(FOE_RIGS)) {
      for (const part of rig.parts) expect(ART[part.art], part.art).toBeDefined();
      expect(rig.parts.map((p) => p.art)).toEqual(FOE_PARTS[type].map((p) => `${type}${p}`));
    }
  });
});

describe('lunges', () => {
  it('stop every part of every enemy at the climber’s front, a swinging claw or leg included', () => {
    // as FoeFigure works it out: the climber's front (340) from an enemy box centred on 511
    const crossed: string[] = [];
    for (const [type, rig] of Object.entries(FOE_RIGS))
      for (const size of [128, 160, 240]) {
        const reach = (340 - (511 - size / 2)) / size;
        for (const b of [false, true])
          for (let t = 0; t < 2; t += 1 / 250) {
            const pick = (x: { attack?: never; attackB?: never } & Record<string, unknown>) => (b && x.attackB ? x.attackB : x.attack);
            const all = rig.attack || rig.attackB ? play((pick(rig as never) ?? rig.attack)!, t, 1) : null;
            const x = attackShift(rig, b, t, all?.x ?? 0, reach);
            const left = x + attackLeftmost(rig, b, t);
            // a pixel of the 128px box at most
            if (left < reach - 1 / 128) crossed.push(`${type} ${size} ${b ? 'b' : 'a'} ${t.toFixed(3)}: ${((reach - left) * size).toFixed(1)}px`);
          }
      }
    expect(crossed.slice(0, 10)).toEqual([]);
  });
});
