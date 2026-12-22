import { describe, expect, it } from 'vitest';
import { DRAIN_MS, MOTION_FPS, frameGate } from './frameRate';

/** How many frames a second a gate at `fps` draws on a screen of this refresh rate, with a little jitter. */
function drawnPerSecond(fps: number, hz: number, seconds = 5, jitter = 0.3): number {
  const gate = frameGate(fps);
  let drawn = 0;
  let wobble = 1;
  for (let i = 0; i < hz * seconds; i++) {
    // A fixed wobble pattern rather than Math.random, so the test always plays the same.
    wobble = (wobble * 7 + 3) % 11;
    const now = (i * 1000) / hz + ((wobble - 5) / 5) * jitter;
    if (gate.drawsAt(now)) drawn++;
  }
  return drawn / seconds;
}

describe('frame gate', () => {
  it('draws every frame of a screen at or under the rate', () => {
    for (const hz of [30, 50, 60]) expect(drawnPerSecond(60, hz)).toBe(hz);
    expect(drawnPerSecond(30, 30)).toBe(30);
  });

  it('draws about the rate on faster screens', () => {
    for (const fps of Object.values(MOTION_FPS))
      for (const hz of [60, 75, 90, 120, 144, 165, 240]) {
        if (hz <= fps) continue;
        const drawn = drawnPerSecond(fps, hz);
        expect(drawn).toBeGreaterThanOrEqual(fps - 3);
        expect(drawn).toBeLessThanOrEqual(fps + 1);
      }
  });

  it('draws every other frame of a 60 Hz screen at 30', () => {
    const gate = frameGate(30);
    const drawn = Array.from({ length: 8 }, (_, i) => gate.drawsAt(i * (1000 / 60)));
    expect(drawn).toEqual([true, false, true, false, true, false, true, false]);
  });

  it('answers the same for the same frame', () => {
    const gate = frameGate(60);
    expect(gate.drawsAt(100)).toBe(true);
    expect(gate.drawsAt(100)).toBe(true);
    expect(gate.drawsAt(104)).toBe(false);
    expect(gate.drawsAt(104)).toBe(false);
  });

  it('counts from now after a long frame instead of drawing a burst', () => {
    const gate = frameGate(60);
    gate.drawsAt(0);
    expect(gate.drawsAt(500)).toBe(true);
    expect(gate.drawsAt(507)).toBe(false);
    expect(gate.drawsAt(514)).toBe(true);
  });

  it('takes a new rate at once', () => {
    const gate = frameGate(30);
    gate.drawsAt(0);
    expect(gate.drawsAt(1000 / 60)).toBe(false);
    gate.setRate(60);
    expect(gate.drawsAt(2000 / 60)).toBe(true);
    expect(gate.drawsAt(3000 / 60)).toBe(true);
  });

  it('draws the next frame when asked to, and counts on from it', () => {
    const gate = frameGate(30);
    const tick = 1000 / 60;
    gate.drawsAt(0);
    gate.drawNext();
    expect(gate.drawsAt(tick)).toBe(true);
    expect(gate.drawsAt(tick)).toBe(true);
    expect([2, 3, 4, 5].map((i) => gate.drawsAt(i * tick))).toEqual([false, true, false, true]);
  });

  it('leaves out a frame once a second on a faster screen, and never draws two frames a screen frame apart', () => {
    const gate = frameGate(60);
    const tick = 1000 / 120;
    const drawn: number[] = [];
    for (let i = 0; i < 120 * 5; i++) if (gate.drawsAt(i * tick)) drawn.push(i);
    const gaps = drawn.slice(1).map((d, i) => d - drawn[i]);
    // Every other screen frame, but once a second three: the slower screen gets a frame's rest.
    expect(new Set(gaps)).toEqual(new Set([2, 3]));
    const rests = gaps.filter((g) => g === 3).length;
    expect(rests).toBeGreaterThanOrEqual(4);
    expect(rests).toBeLessThanOrEqual((5 * 1000) / DRAIN_MS);
  });

  it('leaves out nothing where the screen is no faster, or at light motion', () => {
    for (const [fps, hz] of [[60, 60], [30, 60], [30, 120], [60, 50]]) {
      const gate = frameGate(fps);
      const plain = frameGate(fps, 0);
      for (let i = 0; i < hz * 5; i++) expect(gate.drawsAt((i * 1000) / hz)).toBe(plain.drawsAt((i * 1000) / hz));
    }
  });

  it('can be told not to leave out frames', () => {
    const gate = frameGate(60, 0);
    const drawn: number[] = [];
    for (let i = 0; i < 600; i++) if (gate.drawsAt((i * 1000) / 120)) drawn.push(i);
    expect(new Set(drawn.slice(1).map((d, i) => d - drawn[i]))).toEqual(new Set([2]));
  });
});
