import { describe, expect, it } from 'vitest';
import { HUD_H, MAX_H, MIN_H, MIN_W, PORTRAIT_MAX_SCALE, PORTRAIT_MAX_W, SIDE_H, SIDE_MAX_W, PORTRAIT_ROOM_ZOOM, PORTRAIT_STAGE_H,
  PORTRAIT_FULL_H, PORTRAIT_W, ROOM_CHROME, ROOM_H, ROOM_W, TOWER_H, TOWER_GAP, TOWER_SIDE, TOWER_W, DOCK_H, DOCK_SIDE_W, DOCK_W, computeLayout, isPortrait, isSideways } from './stage';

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
    const l = computeLayout(MIN_W * 0.75, MIN_H * 0.75);
    expect(l.scale).toBe(0.75);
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
    expect(l.portrait).toBe(false);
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

/** Phones held upright (CSS pixels of the page, browser bars taken off), and one with its keyboard up. */
const PHONES: [number, number][] = [
  [390, 664],
  [390, 844],
  [360, 780],
  [360, 640],
  [375, 553],
  [430, 932],
  [412, 915],
  [390, 420],
];

describe('the portrait layout', () => {
  it('is for a narrow window held upright only', () => {
    expect(isPortrait(390, 844)).toBe(true);
    // a tablet upright is held upright too; a phone on its side and a nearly square window are not
    expect(isPortrait(768, 1024)).toBe(true);
    expect(isPortrait(844, 390)).toBe(false);
    expect(isPortrait(700, 650)).toBe(false);
    expect(isPortrait(PORTRAIT_MAX_W, 1400)).toBe(false);
  });

  it.each(PHONES.filter(([w, h]) => isPortrait(w, h)))('fills a %i x %i phone across its width', (w, h) => {
    const l = computeLayout(w, h);
    expect(l.portrait).toBe(true);
    expect(l.width).toBe(PORTRAIT_W);
    expect(l.scale).toBeCloseTo(w / PORTRAIT_W, 6);
    expect(l.width * l.scale).toBeCloseTo(w, 6);
    expect(l.height * l.scale).toBeLessThanOrEqual(h + 0.01);
    expect(l.height * l.scale).toBeGreaterThan(h - l.scale);
    // One column: the panel and the stage are as wide as the game.
    expect(l.panel).toBe(l.width);
    expect(l.stageW).toBe(l.width);
    expect(l.stageH).toBe(PORTRAIT_STAGE_H);
    // The room's scene fits across with a margin; its readouts get what is left of the stage.
    expect(l.roomZoom).toBe(PORTRAIT_ROOM_ZOOM);
    expect(ROOM_W * l.roomZoom).toBeLessThanOrEqual(l.width - 16);
    expect(l.stageH - ROOM_H * l.roomZoom).toBeGreaterThanOrEqual(280);
    // The tower map fits the stage, centred, under its floor plate.
    expect(l.towerLeft).toBeGreaterThanOrEqual(12);
    expect(Math.abs(l.towerLeft * 2 + TOWER_W * l.towerZoom - l.width)).toBeLessThanOrEqual(1);
    expect(TOWER_H * l.towerZoom + 96).toBeLessThanOrEqual(l.stageH);
  });

  it('draws text big enough to read on a phone', () => {
    // A 12 design pixel caption is at least 9.8 CSS pixels on the narrowest phone, the body text (20) over 16.
    const l = computeLayout(360, 780);
    expect(12 * l.scale).toBeGreaterThan(9.8);
    expect(20 * l.scale).toBeGreaterThan(16);
    // A 54 design pixel button is 44 CSS pixels there: the size a thumb needs.
    expect(54 * l.scale).toBeGreaterThanOrEqual(44);
  });

  it('leaves room under the stage for the panel on a short phone', () => {
    const l = computeLayout(375, 553);
    expect(l.height - HUD_H - l.stageH).toBeGreaterThan(60);
  });
});

/** Tablets held upright: Safari's page, bars taken off. */
const TABLETS: [number, number][] = [
  [768, 954],
  [810, 1010],
  [820, 1106],
  [834, 1112],
  [1024, 1292],
];

describe('a tablet held upright', () => {
  it.each(TABLETS)('gets a wider column at %i x %i, not bigger type', (w, h) => {
    const l = computeLayout(w, h);
    expect(l.portrait).toBe(true);
    expect(l.side).toBe(false);
    expect(l.scale).toBeLessThanOrEqual(PORTRAIT_MAX_SCALE);
    expect(l.width).toBeGreaterThanOrEqual(PORTRAIT_W);
    expect(l.width * l.scale).toBeLessThanOrEqual(w + 0.01);
    expect(l.width * l.scale).toBeGreaterThan(w - l.scale);
    expect(l.panel).toBe(l.width);
    expect(l.stageW).toBe(l.width);
    // The room grows with the column and still fits across; the stage grows by what the scene did.
    expect(l.roomZoom).toBeGreaterThanOrEqual(PORTRAIT_ROOM_ZOOM);
    expect(ROOM_W * l.roomZoom).toBeLessThanOrEqual(l.width - 16);
    expect(l.stageH - ROOM_H * l.roomZoom).toBeGreaterThanOrEqual(280);
    expect(TOWER_H * l.towerZoom + 96).toBeLessThanOrEqual(l.stageH);
  });

  it('gives a wide phone a taller page, not bigger type (the owner\'s folding phone, 669 x 951)', () => {
    const l = computeLayout(669, 951);
    expect(l.portrait).toBe(true);
    // Scaled by its width alone it was 634 design pixels tall at 1.5: the menus took half the screen.
    expect(l.height).toBeGreaterThanOrEqual(PORTRAIT_FULL_H - 1);
    expect(l.scale).toBeGreaterThanOrEqual(1);
    expect(l.scale).toBeLessThan(1.2);
    expect(l.height - HUD_H - l.stageH).toBeGreaterThan(150);
  });
});

/** Phones on their side (Safari with its bars, and full screen). */
const SIDEWAYS: [number, number][] = [
  [844, 390],
  [750, 342],
  [780, 360],
  [640, 360],
  [932, 430],
  [568, 320],
];

describe('a phone on its side', () => {
  it.each(SIDEWAYS)('puts the stage beside the panel at %i x %i', (w, h) => {
    expect(isSideways(w, h)).toBe(true);
    const l = computeLayout(w, h);
    expect(l.portrait).toBe(true);
    expect(l.side).toBe(true);
    expect(l.height).toBe(SIDE_H);
    expect(l.height * l.scale).toBeCloseTo(h, 6);
    expect(l.width * l.scale).toBeLessThanOrEqual(w + 0.01);
    // The stage is the portrait column's, whole under the top bar; the panel takes the rest.
    expect(l.stageW).toBe(PORTRAIT_W);
    expect(l.stageH).toBe(PORTRAIT_STAGE_H);
    expect(50 + l.stageH).toBeLessThanOrEqual(l.height);
    expect(l.panel).toBe(l.width - PORTRAIT_W);
    expect(l.panel).toBeGreaterThanOrEqual(400);
    // Its body text is bigger than the wide layout drew it there.
    expect(20 * l.scale).toBeGreaterThan(20 * Math.min(w / MIN_W, h / MIN_H) * 1.25);
  });

  it('letterboxes a strip far wider than a phone and does not stretch across it', () => {
    const l = computeLayout(1920, 400);
    expect(l.side).toBe(true);
    expect(l.width).toBe(SIDE_MAX_W);
    expect(l.width * l.scale).toBeLessThan(1920);
  });

  it('leaves windows of a laptop or a tablet on its side to the wide layout', () => {
    expect(isSideways(1280, 650)).toBe(false);
    expect(isSideways(1180, 820)).toBe(false);
    expect(computeLayout(1024, 600).side).toBe(false);
  });
});

describe('the dock', () => {
  const PHONES: [number, number][] = [[360, 780], [390, 664], [669, 951], [810, 1080], [844, 390], [750, 342]];
  it('never passes the window with the game beside it, and leaves the game its smallest layout', () => {
    for (const [w, h] of [...WINDOWS, ...PHONES]) {
      const l = computeLayout(w, h, true);
      expect((l.width + l.dockW) * l.scale, `${w}x${h} wide`).toBeLessThanOrEqual(w + 0.5);
      expect((l.height + l.dockH) * l.scale, `${w}x${h} tall`).toBeLessThanOrEqual(h + 0.5);
      if (!l.portrait) expect(l.width).toBeGreaterThanOrEqual(MIN_W);
    }
  });
  it('is a rail beside the wide layout and a phone on its side, and a bar under one held upright', () => {
    expect(computeLayout(1420, 800, true)).toMatchObject({ portrait: false, dockW: DOCK_W, dockH: 0 });
    expect(computeLayout(390, 664, true)).toMatchObject({ portrait: true, side: false, dockW: 0, dockH: DOCK_H });
    expect(computeLayout(844, 390, true)).toMatchObject({ side: true, dockW: DOCK_SIDE_W, dockH: 0 });
  });
  it('keeps the kind of layout the whole window gets', () => {
    for (const [w, h] of [...WINDOWS, ...PHONES]) {
      const plain = computeLayout(w, h);
      const docked = computeLayout(w, h, true);
      expect([docked.portrait, docked.side], `${w}x${h}`).toEqual([plain.portrait, plain.side]);
      expect(plain).toMatchObject({ dockW: 0, dockH: 0 });
    }
  });
});
