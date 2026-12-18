/**
 * Screen layout. The game is laid out in "design pixels": the smallest layout
 * it is drawn for is MIN_W x MIN_H. A larger window is not simply magnified.
 * It gets a gently larger scale (so text and buttons do not balloon) and the
 * rest of the space goes to the layout itself: a wider panel, a bigger stage,
 * and the room and tower drawn at a larger zoom step.
 *
 * A phone or tablet held upright gets its own layout (`portrait`): at least
 * PORTRAIT_W design pixels wide, scaled to the window's width (a tablet's or a
 * folding phone's column is wider and at least PORTRAIT_FULL_H tall, not
 * magnified past PORTRAIT_MAX_SCALE), with the room on top at
 * PORTRAIT_ROOM_ZOOM or more and the panel stacked under it (styles.css, "A phone
 * held upright"). A phone on its side gets the same parts side by side
 * (`side`). Everything else, a tablet on its side included, is the wide layout.
 */
export const MIN_W = 1420;
export const MIN_H = 800;
/** The layout never gets taller than this; beyond it the scale grows instead. */
export const MAX_H = 1080;
export const HUD_H = 56;

/** Natural size of the framed room scene. */
export const ROOM_W = 840;
export const ROOM_H = 440;
/** Height the room view needs around the scene: title, readouts, gaps and margins. */
export const ROOM_CHROME = 272;

/** Natural size of the tower map: floor ruler plus grid, and grid plus spire. */
export const TOWER_W = 506;
export const TOWER_H = 664;
/** Width kept free on the right of the tower for the gate card and legend. */
export const TOWER_SIDE = 302;
/** Design pixels kept clear between the tower's grid and the cards on its right. */
export const TOWER_GAP = 28;

/** Design width of the portrait layout: the room's 840 at half size, and a margin. */
export const PORTRAIT_W = 440;
/** A window narrower than this and taller than wide gets the portrait layout (a phone or a tablet held upright). */
export const PORTRAIT_MAX_W = 1100;
/** The room's zoom in portrait at PORTRAIT_W: the 840x440 scene drawn 420x220. A wider column draws it larger, up to PORTRAIT_ROOM_ZOOM_MAX. */
export const PORTRAIT_ROOM_ZOOM = 0.5;
export const PORTRAIT_ROOM_ZOOM_MAX = 0.75;
/** Height of the portrait stage at PORTRAIT_ROOM_ZOOM: the room's plate, its scene and its readouts (two rows) under it. */
export const PORTRAIT_STAGE_H = 530;
/**
 * Design height a wide upright window is given before its design pixels grow past one CSS pixel: a small tablet or
 * a folding phone (669x951) scaled by its width alone was 634 design pixels tall, and the Upgrades window's menus
 * took half of it (the owner's report). It gets a wider column and a larger room instead of bigger type.
 */
export const PORTRAIT_FULL_H = 860;
/** A window shorter than this and wider than tall is a phone on its side: the portrait column's stage and panel side by side (`side`). */
export const SIDE_MAX_H = 500;
/** Design height of a phone on its side: the portrait top bar and stage, so the room shows whole. */
export const SIDE_H = 580;
/** Widest the side layout gets, in design pixels: a wider window (a strip across a desktop) is letterboxed, as the wide layout is, not stretched. */
export const SIDE_MAX_W = 1400;

/** The dock (docs/specs/dock.md): a rail DOCK_W design pixels wide left of the wide layout, a bar DOCK_H tall under the upright one, a narrow rail beside a phone on its side. */
export const DOCK_W = 76;
export const DOCK_H = 60;
export const DOCK_SIDE_W = 64;

export interface Layout {
  /** The phone layout: one column, the stage on top and the panel under it. */
  portrait: boolean;
  /** A phone on its side: the portrait layout's stage and panel side by side, the panel scrolling (`.portrait.side`). */
  side: boolean;
  /** Screen pixels per design pixel. */
  scale: number;
  /** Size of the whole game in design pixels. */
  width: number;
  height: number;
  /** Width of the management panel. */
  panel: number;
  /** Height above the minimum layout, which the panel spends on showing more. */
  extra: number;
  /** Size of the stage: the area left of the panel, below the top bar. */
  stageW: number;
  stageH: number;
  /** Zoom of the room scene and of the tower map, in quarter steps. */
  roomZoom: number;
  towerZoom: number;
  /** Left edge of the tower map on the stage. */
  towerLeft: number;
  /** The dock's room beside the game (a rail on the left) and under it (a bar), in design pixels: outside `width` and `height`. */
  dockW: number;
  dockH: number;
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/** Largest quarter step between 1 and 2 that does not exceed the given zoom. */
function zoomStep(value: number): number {
  return clamp(Math.floor(value * 4 + 1e-6) / 4, 1, 2);
}

/** Whether a window gets the portrait layout. */
export function isPortrait(windowW: number, windowH: number): boolean {
  return windowW < PORTRAIT_MAX_W && windowH > windowW * 1.15;
}

/** Widest a portrait design pixel gets, in CSS pixels: a tablet held upright gets a wider column, not bigger type. */
export const PORTRAIT_MAX_SCALE = 1.5;

/** Whether a window is a phone on its side: too short for the wide layout's text to be read. */
export function isSideways(windowW: number, windowH: number): boolean {
  return windowH < SIDE_MAX_H && windowW > windowH * 1.15;
}

/**
 * The layout for a window. With `dock`, room is kept for the dock outside the game's own area: the game is laid out
 * in the window less the dock (at the scale the whole window would get, then once more at the scale that came out,
 * so the two together never pass the window's edge).
 */
export function computeLayout(windowW: number, windowH: number, dock = false): Layout {
  if (!dock) return gameLayout(windowW, windowH, 'auto');
  const mode = isPortrait(windowW, windowH) ? 'portrait' : isSideways(windowW, windowH) ? 'side' : 'wide';
  const dockW = mode === 'wide' ? DOCK_W : mode === 'side' ? DOCK_SIDE_W : 0;
  const dockH = mode === 'portrait' ? DOCK_H : 0;
  let scale = gameLayout(windowW, windowH, mode).scale;
  let layout = gameLayout(windowW - dockW * scale, windowH - dockH * scale, mode);
  if (layout.scale < scale) {
    scale = layout.scale;
    layout = gameLayout(windowW - dockW * scale, windowH - dockH * scale, mode);
  }
  return { ...layout, dockW, dockH };
}

function gameLayout(windowW: number, windowH: number, mode: 'auto' | 'wide' | 'portrait' | 'side'): Layout {
  if (mode === 'portrait' || (mode === 'auto' && isPortrait(windowW, windowH))) return portraitLayout(windowW, windowH);
  if (mode === 'side' || (mode === 'auto' && isSideways(windowW, windowH))) return sideLayout(windowW, windowH);
  const fit = Math.min(windowW / MIN_W, windowH / MIN_H);
  // Small windows shrink the minimum layout to fit. Larger ones grow the scale
  // only by the square root of the extra room, and hand the rest to the layout.
  let scale = fit <= 1 ? fit : Math.round(Math.sqrt(fit) * 20) / 20;
  // Very large screens: stop adding layout and magnify instead.
  if (windowH / scale > MAX_H && windowW / scale > MAX_H * (MIN_W / MIN_H)) scale = Math.min(windowH / MAX_H, windowW / (MAX_H * (MIN_W / MIN_H)));
  let width = windowW / scale;
  let height = windowH / scale;
  // Extremely wide or tall windows are letterboxed rather than stretched.
  width = Math.min(width, height * 2.1);
  height = Math.min(height, width * 0.75);
  width = Math.max(MIN_W, Math.floor(width));
  height = Math.max(MIN_H, Math.floor(height));

  const panel = Math.round(clamp(width * 0.34, 520, 600));
  const stageW = width - panel;
  const stageH = height - HUD_H;
  const roomZoom = zoomStep(Math.min((stageW - 40) / ROOM_W, (stageH - ROOM_CHROME) / ROOM_H));
  const towerZoom = zoomStep(Math.min((stageW - TOWER_SIDE - 132) / TOWER_W, (stageH - 80) / TOWER_H));
  // The tower stands a little right of centre in the space left of the cards.
  const free = stageW - TOWER_SIDE;
  // The roofs and ledges draw a little past the grid: keep TOWER_GAP clear before the cards (playtest round 3: the
  // Ziggurat's roof touched the gate card while 80 px stood empty on its left).
  const towerLeft = Math.round(clamp(free * 0.585 - (TOWER_W * towerZoom) / 2, 24, free - TOWER_GAP - TOWER_W * towerZoom));
  return { portrait: false, side: false, scale, width, height, panel, extra: height - MIN_H, stageW, stageH, roomZoom, towerZoom, towerLeft, dockW: 0, dockH: 0 };
}

/**
 * The phone held upright: one column PORTRAIT_W wide, scaled to the window's
 * width. The stage (the room, or the tower map) is PORTRAIT_STAGE_H tall under
 * the top bar; the panel takes the rest and scrolls.
 */
function portraitLayout(windowW: number, windowH: number): Layout {
  const scale = Math.min(PORTRAIT_MAX_SCALE, windowW / PORTRAIT_W, Math.max(1, windowH / PORTRAIT_FULL_H));
  const width = Math.floor(windowW / scale);
  const height = Math.floor(windowH / scale);
  // A wider column draws the room larger, in steps of a twentieth, and the stage grows by what the scene did.
  const roomZoom = clamp(Math.floor(((width - 20) / ROOM_W) * 20 + 1e-6) / 20, PORTRAIT_ROOM_ZOOM, PORTRAIT_ROOM_ZOOM_MAX);
  const stageH = Math.round(PORTRAIT_STAGE_H + (roomZoom - PORTRAIT_ROOM_ZOOM) * ROOM_H);
  const towerZoom = Math.floor(Math.min((width - 24) / TOWER_W, (stageH - 96) / TOWER_H) * 20) / 20;
  const towerLeft = Math.round((width - TOWER_W * towerZoom) / 2);
  return { portrait: true, side: false, scale, width, height, panel: width, extra: 0, stageW: width, stageH, roomZoom, towerZoom, towerLeft, dockW: 0, dockH: 0 };
}

/**
 * A phone on its side: the portrait layout's parts, the stage (PORTRAIT_W wide)
 * on the left and the panel scrolling on its right, scaled so the top bar and
 * the stage fill the window's height. The wide layout there drew its text at
 * under 9 CSS pixels.
 */
function sideLayout(windowW: number, windowH: number): Layout {
  const scale = windowH / SIDE_H;
  const width = Math.min(SIDE_MAX_W, Math.floor(windowW / scale));
  const height = SIDE_H;
  const portrait = portraitLayout(PORTRAIT_W, PORTRAIT_W * 2);
  const stageH = portrait.stageH;
  return { ...portrait, side: true, scale, width, height, panel: width - PORTRAIT_W, stageW: PORTRAIT_W, stageH };
}
