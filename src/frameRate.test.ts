import { describe, expect, it } from 'vitest';
import { MAX_FPS, frameGate } from './frameRate';

/** How many frames a second the gate draws on a screen of this refresh rate, with a little jitter. */
function drawnPerSecond(hz: number, seconds = 5, jitter = 0.3): number {
  const gate = frameGate();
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
  it('draws every frame of a screen at or under the cap', () => {
    for (const hz of [30, 50, 60]) expect(drawnPerSecond(hz)).toBe(hz);
  });

  it('draws about the cap on faster screens', () => {
    for (const hz of [75, 90, 120, 144, 165, 240]) {
      const fps = drawnPerSecond(hz);
      expect(fps).toBeGreaterThanOrEqual(MAX_FPS - 3);
      expect(fps).toBeLessThanOrEqual(MAX_FPS + 1);
    }
  });

  it('answers the same for the same frame', () => {
    const gate = frameGate();
    expect(gate.drawsAt(100)).toBe(true);
    expect(gate.drawsAt(100)).toBe(true);
    expect(gate.drawsAt(104)).toBe(false);
    expect(gate.drawsAt(104)).toBe(false);
  });

  it('counts from now after a long frame instead of drawing a burst', () => {
    const gate = frameGate();
    gate.drawsAt(0);
    expect(gate.drawsAt(500)).toBe(true);
    expect(gate.drawsAt(507)).toBe(false);
    expect(gate.drawsAt(514)).toBe(true);
  });
});
