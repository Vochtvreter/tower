import { describe, expect, it } from 'vitest';
import { clip, ease, play, playAll, poseAt, progress } from './anim';
import { FOE_RIGS } from './foes';
import { attackLeftmost, attackShift, lying, newLook, SLIP_LANDS, wholePose } from './figure';
import { foeFace, foeLook } from './looks';
import { Scene } from './scene';
import { ART, FOE_PARTS, spriteArt } from '../ui/sprites';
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

describe('what the clown does to an enemy', () => {
  /** Every square of a part's art: left, top, right and bottom, as shares of the figure's box. */
  const squares = (art: string) => {
    const { size, layers } = spriteArt(art);
    return layers.flatMap(([, path]) => [...path.matchAll(/M(-?[\d.]+) (-?[\d.]+)h([\d.]+)v([\d.]+)/g)].map((m) => [+m[1] / size, +m[2] / size, (+m[1] + +m[3]) / size, (+m[2] + +m[4]) / size]));
  };

  it('finds every face for his custard, on the part that moves with it, with the figure under it', () => {
    for (const [type, rig] of Object.entries(FOE_RIGS)) {
      const { part, at } = foeFace(type);
      const art = `${type}${part}`;
      expect(rig.parts.map((p) => p.art), type).toContain(art);
      const on = squares(art);
      expect(at[0], type).toBeGreaterThan(Math.min(...on.map((q) => q[0])));
      expect(at[0], type).toBeLessThan(Math.max(...on.map((q) => q[2])));
      expect(at[1], type).toBeGreaterThan(Math.min(...on.map((q) => q[1])));
      expect(at[1], type).toBeLessThan(Math.max(...on.map((q) => q[3])));
      // (a face may have gaps: a slime's is two eyes and a mouth on its body, a crab's two eyes on stalks)
      const near = 2 / spriteArt(art).size;
      const whole = rig.parts.flatMap((p) => squares(p.art));
      expect(whole.some(([l, t, r, b]) => at[0] >= l - near && at[0] <= r + near && at[1] >= t - near && at[1] <= b + near), type).toBe(true);
    }
  });

  it('lays every enemy that slips flat on the floor, in its own space and with its face out', () => {
    for (const [type, rig] of Object.entries(FOE_RIGS)) {
      const look = foeLook(type);
      for (const size of look.size ? [look.size] : [128, 160, 240]) {
        const name = `${type} ${size}`;
        const { rot, x, y, top, face } = lying(rig, type, size);
        expect(rot, name).toBeGreaterThanOrEqual(90);
        // every corner of its art, turned about the middle of its box and moved, as the canvas draws the pose
        const [cos, sin] = [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)];
        const corners = rig.parts
          .flatMap((p) => squares(p.art))
          .flatMap(([l, t, r, b]) => [[l, t], [r, t], [l, b], [r, b]])
          .map(([u, v]) => [0.5 + x + (u - 0.5) * cos - (v - 0.5) * sin, 0.5 + y + (u - 0.5) * sin + (v - 0.5) * cos]);
        const floor = 1 + (look.lift ?? 0) / size;
        expect(Math.max(...corners.map((c) => c[1])), name).toBeCloseTo(floor, 5);
        // it lies clear of the climber's front and of the room's wall, as its lunge is kept (above)
        expect(Math.min(...corners.map((c) => c[0])) * size, name).toBeGreaterThan(340 - (511 - size / 2));
        expect(Math.max(...corners.map((c) => c[0])) * size, name).toBeLessThan(840 - (511 - size / 2));
        // no further into its name plate, which stays where it was, than it reaches standing
        const plate = 1 - (look.plate?.[0] ?? 1) - (look.plate?.[1] ?? 10) / size;
        const stands = Math.min(...rig.parts.flatMap((p) => squares(p.art)).map((q) => q[1]));
        expect(top, name).toBeCloseTo(Math.min(...corners.map((c) => c[1])), 5);
        expect(top, name).toBeGreaterThan(Math.min(plate, stands));
        expect(face[0], name).toBeGreaterThan(0);
        expect(face[0], name).toBeLessThan(1);
        expect(face[1], name).toBeGreaterThan(top);
        expect(face[1], name).toBeLessThan(floor);
      }
    }
  });

  it('lets one felled lying on its back end there, and never on its feet', () => {
    for (const [type, rig] of Object.entries(FOE_RIGS)) {
      const size = foeLook(type).size ?? 128;
      const l = newLook(rig, size, 0, type);
      // long in the room, on its feet: its own death
      const at = 60_000;
      expect(wholePose({ ...l, dyingAt: at }, at).flat, type).toBe(false);
      // slipped, and lying there: it keeps lying, and goes out on the floor under it
      const lies = { ...l, slipAt: at - 5000, dyingAt: at };
      const { rot, x, y } = lying(rig, type, size);
      const first = wholePose(lies, at);
      expect(first.flat, type).toBe(true);
      for (const [is, was] of [[first.slip!.rot, rot], [first.slip!.x, x], [first.slip!.y, y]]) expect(is, type).toBeCloseTo(was, 9);
      expect(first.enterPivot, type).toEqual([0.5, 1 + (foeLook(type).lift ?? 0) / size]);
      expect(first.enter!.o, type).toBe(1);
      const last = wholePose(lies, at + 10_000);
      expect(last.slip!.rot, type).toBe(rot);
      expect(last.enter!.o, type).toBe(0);
      // up again before it fell: its own death
      expect(wholePose({ ...lies, upAt: at - 3000 }, at).flat, type).toBe(false);
    }
  });

  it('takes one down that slips on its way in as it would one that stood, at any speed', () => {
    for (const [type, rig] of Object.entries(FOE_RIGS)) {
      const size = foeLook(type).size ?? 128;
      const { rot, x, y } = lying(rig, type, size);
      const enters = (rig.enter!.dur + rig.enter!.delay) * 1000;
      for (const speed of [1, 2, 4]) {
        const name = `${type} at ${speed}x`;
        // the peel is thrown the moment it comes in
        const l = { ...newLook(rig, size, 0, type), speed, slipAt: 0, stunned: true };
        const lands = (SLIP_LANDS * 1000) / speed;
        // it comes in as ever until its feet go from under it
        const early = lands / 4;
        expect(wholePose(l, early).enter, name).toEqual(wholePose({ ...l, slipAt: null }, early).enter);
        // from its landing on, the way in has nothing left of it: it lies as one that slipped where it stood
        for (const t of [lands + 0.01, Math.max(enters - 1, lands + 0.01), enters + 1]) expect(wholePose(l, t).enter, name).toBeNull();
        const { slip } = wholePose(l, lands + 400 / speed);
        for (const [is, was] of [[slip!.rot, rot], [slip!.x, x], [slip!.y, y]]) expect(is, name).toBeCloseTo(was, 9);
        // nor does it come back when it gets up before it would have been in
        expect(wholePose({ ...l, upAt: lands + 1 }, lands + 2).enter, name).toBeNull();
        // and nothing jumps on the way down: no step of a hundredth of the fall turns or moves the whole of it far
        let was: { rot: number; x: number; y: number } | null = null;
        for (let i = 0; i <= 200; i++) {
          const { enter, slip: s } = wholePose(l, early + ((lands * 1.6 - early) * i) / 200);
          const is = { rot: (enter?.rot ?? 0) + s!.rot, x: (enter?.x ?? 0) + s!.x, y: (enter?.y ?? 0) + s!.y };
          if (was) for (const k of ['rot', 'x', 'y'] as const) expect(Math.abs(is[k] - was[k]), `${name} ${k} ${i}`).toBeLessThan(k === 'rot' ? 12 : 0.12);
          was = is;
        }
      }
    }
  });

  it('hands how an enemy stood on to the figure that falls in its place, wherever in the pack it was', () => {
    const scene = new Scene();
    const stand = (type: string, depth: number) => ({ look: newLook(FOE_RIGS[type], 128, 0, type), x: 0, y: 0, depth });
    const front = stand('bones', 1);
    const behind = stand('bones', 0.9);
    const off = scene.add(front);
    const offBehind = scene.add(behind);
    expect(scene.stoodAt('bones', 1)).toBe(front.look);
    // the page may have taken it off before the falling one asks
    off();
    expect(scene.stoodAt('bones', 1)).toBe(front.look);
    expect(scene.stoodAt('bones', 0.9)).toBe(behind.look);
    expect(scene.stoodAt('slime', 1)).toBeNull();
    // one falling already is nobody's stand
    behind.look.dyingAt = 5;
    expect(scene.stoodAt('bones', 0.9)).toBeNull();
    // nor is one that left before the last frame was drawn: the next of its kind may be felled before a frame shows it
    offBehind();
    scene.paint(null as unknown as CanvasRenderingContext2D, 0, 1, false);
    expect(scene.stoodAt('bones', 1)).toBeNull();
  });
});
