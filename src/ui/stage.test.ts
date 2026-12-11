import { describe, expect, it } from 'vitest';
import { HUD_H, MAX_H, MIN_H, MIN_W, ROOM_CHROME, ROOM_H, ROOM_W, TOWER_H, TOWER_GAP, TOWER_SIDE, TOWER_W, computeLayout } from './stage';

const WINDOWS: [number, number][] = [
  [900, 600],
  [1280, 650],
  [1366, 768],
  [1420, 800],
  [1440, 790],
  [1536, 750],
  [1920, 970],
  [1920, 1080],
  [2560, 1300],
  [2560, 1440],
  [3440, 1440],
  [3840, 2160],
  [1200, 1900],
];

describe('computeLayout', () => {
  it('is the minimum layout at its natural size', () => {
    const l = computeLayout(MIN_W, MIN_H);
    expect(l).toMatchObject({ scale: 1, width: MIN_W, height: MIN_H, panel: 520, extra: 0, stageW: 900, stageH: MIN_H - HUD_H, roomZoom: 1, towerZoom: 1, towerLeft: 64 });
  });

  it('shrinks the minimum layout to fit a small window', () => {
    const l = computeLayout(MIN_W / 2, MIN_H / 2);
    expect(l.scale).toBe(0.5);
    expect(l.width).toBe(MIN_W);
    expect(l.height).toBe(MIN_H);
  });

  it('gives a large window more layout, not just more magnification', () => {
    const l = computeLayout(1920, 1080);
    expect(l.scale).toBeGreaterThan(1);
    expect(l.scale).toBeLessThan(1.25);
    expect(l.width).toBeGreaterThan(MIN_W + 200);
    expect(l.stageW).toBeGreaterThan(1000);
  });

  it('magnifies instead of adding more layout on very large screens', () => {
    const l = computeLayout(3840, 2160);
    expect(l.scale).toBe(2);
    expect(l.height).toBe(MAX_H);
    // A 4K screen shows the same layout as a 1920x1080 window would at that height.
    expect(l.width).toBe(1920);
  });

  it.each(WINDOWS)('fits a %i x %i window and everything fits the stage', (w, h) => {
    const l = computeLayout(w, h);
    // The game never overflows the window (allowing for rounding) ...
    expect(l.width * l.scale).toBeLessThanOrEqual(w + 2);
    expect(l.height * l.scale).toBeLessThanOrEqual(h + 2);
    // ... and never drops below the layout it was designed for.
    expect(l.width).toBeGreaterThanOrEqual(MIN_W);
    expect(l.height).toBeGreaterThanOrEqual(MIN_H);
    expect(l.extra).toBe(l.height - MIN_H);
    expect(l.panel + l.stageW).toBe(l.width);
    // The room scene and its readouts fit the stage.
    expect(ROOM_W * l.roomZoom).toBeLessThanOrEqual(l.stageW - 40);
    expect(ROOM_H * l.roomZoom + ROOM_CHROME).toBeLessThanOrEqual(l.stageH);
    // The tower fits between the left edge and the cards on the right.
    expect(l.towerLeft).toBeGreaterThanOrEqual(24);
    // and leaves its roofs a gap before the cards
    expect(l.towerLeft + TOWER_W * l.towerZoom).toBeLessThanOrEqual(l.stageW - TOWER_SIDE - TOWER_GAP);
    expect(TOWER_GAP).toBeGreaterThanOrEqual(24);
    expect(TOWER_H * l.towerZoom + 80).toBeLessThanOrEqual(l.stageH);
    // Zoom moves in quarter steps so borders stay whole pixels.
    expect((l.roomZoom * 4) % 1).toBe(0);
    expect((l.towerZoom * 4) % 1).toBe(0);
  });
});
