/**
 * Paints the scenery once at startup and hands it to the stylesheet as `--sc-<name>`
 * image variables per theme.
 */

import type { Pic } from './paint';
import {
  brickOverlay,
  corbelTile,
  doorPiece,
  groundTile,
  hatchPiece,
  ladderTile,
  mapLadderTile,
  mapSolid,
  mapWall,
  merlonTile,
  moonPiece,
  pillarEnd,
  pillarShaft,
  plankTile,
  railTile,
  roomCeiling,
  roomFloor,
  roomWall,
  roomWallDark,
  shingleTile,
} from './pieces';
import type { SceneryTheme } from './pieces';
import { SCENERY } from './themes';

/** The moon's five steps, darkest first, under the Blood Moon. */
const BLOOD_MOON: [string, string, string, string, string] = ['#2a0a14', '#5a1020', '#8a2432', '#c22a3a', '#ff7a6a'];

/**
 * The scenery's pictures, by the name the stylesheet knows them by
 * (`var(--sc-<name>)`), for one tower: the pieces every tower has, then the
 * tower's own (which may replace some of the common ones). The stylesheet sets each one's size:
 * three design pixels to a pixel in the room, two on the map.
 */
export function sceneryPics(t: SceneryTheme): Record<string, Pic> {
  return {
    wall: roomWall(t),
    'wall-dark': roomWallDark(t),
    floor: roomFloor(t),
    ceiling: roomCeiling(t),
    'pillar-l': pillarShaft(t, true),
    'pillar-r': pillarShaft(t, false),
    'cap-l': pillarEnd(t, true, true),
    'cap-r': pillarEnd(t, false, true),
    'base-l': pillarEnd(t, true, false),
    'base-r': pillarEnd(t, false, false),
    door: doorPiece(t, false),
    gate: doorPiece(t, true),
    ladder: ladderTile(t),
    hatch: hatchPiece(t),
    plank: plankTile(t),
    deck: plankTile(t, t.deck ?? t.wood),
    rail: railTile(t),
    'm-lit': mapWall(t, t.map.lit, 101),
    'm-dim': mapWall(t, t.map.dim, 101),
    'm-beaten': mapWall(t, t.map.beaten, 101),
    'm-here': mapWall(t, t.map.here, 101),
    'm-solid': mapSolid(t),
    merlon: merlonTile(t),
    corbel: corbelTile(t),
    'm-ladder': mapLadderTile(t),
    shingle: shingleTile(),
    bricks: brickOverlay(),
    ground: groundTile(t),
    moon: moonPiece(t),
    // The same moon once the final boss has fallen: stained red (a sun stays a sun).
    'moon-blood': moonPiece(t.moon.kind === 'sun' ? t : { ...t, moon: { ...t.moon, ramp: BLOOD_MOON } }),
    ...t.pics(t),
  };
}

/** Plain colours the stylesheet takes from a tower's materials. */
function sceneryColors(t: SceneryTheme): Record<string, string> {
  return { 'wall-hi': t.map.frame[3], 'wall-lo': t.map.frame[1] };
}

/** A picture as a PNG data URL, through a canvas. */
function canvasUrl(p: Pic): string {
  const canvas = document.createElement('canvas');
  canvas.width = p.w;
  canvas.height = p.h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(p.w, p.h);
  p.px.forEach((c, i) => {
    if (!c) return;
    const v = parseInt(c.slice(1, 7), 16);
    img.data[i * 4] = (v >> 16) & 255;
    img.data[i * 4 + 1] = (v >> 8) & 255;
    img.data[i * 4 + 2] = v & 255;
    img.data[i * 4 + 3] = c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255;
  });
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  // iOS counts every canvas against one memory budget; this one is done with.
  canvas.width = canvas.height = 0;
  return url;
}

/** The stylesheet rules that hand every tower's pictures to the page, one block of variables per theme. */
export function sceneryCss(toUrl: (p: Pic) => string): string {
  const blocks: string[] = [];
  const done = new Map<SceneryTheme, string>();
  for (const [theme, t] of Object.entries(SCENERY)) {
    let body = done.get(t);
    if (!body) {
      const vars = Object.entries(sceneryPics(t)).map(([name, p]) => `--sc-${name}: url(${toUrl(p)});`);
      vars.push(...Object.entries(sceneryColors(t)).map(([name, c]) => `--${name}: ${c};`));
      body = vars.join(' ');
      done.set(t, body);
    }
    // The first tower's look is also everyone's default.
    blocks.push(`${theme === 'spire' ? ':root, ' : ''}.theme-${theme} { ${body} }`);
  }
  return blocks.join('\n');
}

/** Paint the scenery once and add it to the page, before the first render. */
export function installScenery() {
  if (typeof document === 'undefined' || document.getElementById('scenery')) return;
  const style = document.createElement('style');
  style.id = 'scenery';
  style.textContent = sceneryCss(canvasUrl);
  document.head.appendChild(style);
}
