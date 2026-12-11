/**
 * Screen layout. The game is laid out in "design pixels": the smallest layout
 * it is drawn for is MIN_W x MIN_H. A larger window is not simply magnified.
 * It gets a gently larger scale (so text and buttons do not balloon) and the
 * rest of the space goes to the layout itself: a wider panel, a bigger stage,
 * and the room and tower drawn at a larger zoom step.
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

export interface Layout {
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
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/** Largest quarter step between 1 and 2 that does not exceed the given zoom. */
function zoomStep(value: number): number {
  return clamp(Math.floor(value * 4 + 1e-6) / 4, 1, 2);
}

export function computeLayout(windowW: number, windowH: number): Layout {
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
  return { scale, width, height, panel, extra: height - MIN_H, stageW, stageH, roomZoom, towerZoom, towerLeft };
}
