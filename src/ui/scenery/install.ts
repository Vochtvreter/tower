/**
 * Paints the scenery and hands it to the stylesheet as `--sc-<name>` image variables per theme: the first
 * tower's at startup, each other tower's the first time the climber stands in it.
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
  setStoneRefinement,
  shingleTile,
} from './pieces';
import { MOON_TOWERS, moonTowerPic } from './moonTowers';
import type { SceneryTheme } from './pieces';
import { SCENERY } from './themes';
import { bloodNeedlePics } from './towers/bloodneedle';
import { bloodSpirePics } from './towers/bloodspire';
import { bloodBeaconPics } from './towers/bloodbeacon';
import { bloodFangsPics } from './towers/bloodfangs';
import { bloodZigguratPics } from './towers/bloodziggurat';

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
    // The same moon once the final boss has fallen: stained red, the Ziggurat's sun too, a blood sun (Blood Moon
    // round 1, O4: a gold sun on the Blood Ziggurat's map read as a missed layer).
    'moon-blood': moonPiece({ ...t, moon: { ...t.moon, ramp: BLOOD_MOON } }),
    ...t.pics(t),
  };
}

/** Plain colours the stylesheet takes from a tower's materials. */
function sceneryColors(t: SceneryTheme): Record<string, string> {
  return { 'wall-hi': t.map.frame[3], 'wall-lo': t.map.frame[1] };
}

/**
 * One short-lived canvas for a whole stylesheet. Shared tiles are encoded only
 * once, and repeated palette colours are decoded once instead of per pixel.
 * Nothing is retained after the style has its URLs.
 */
function paintSceneryCss(build: (toUrl: (p: Pic) => string) => string): string {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const urls = new Map<string, string>();
  const colors = new Map<string, number>();
  const littleEndian = new Uint8Array(new Uint32Array([0x01020304]).buffer)[0] === 4;
  const toUrl = (p: Pic): string => {
    // Include dimensions and every cell: two different pictures can never
    // collide, including clear pixels and colours carrying their own alpha.
    const key = `${p.w}x${p.h}:${p.px.join(',')}`;
    const seen = urls.get(key);
    if (seen) return seen;
    canvas.width = p.w;
    canvas.height = p.h;
    const img = ctx.createImageData(p.w, p.h);
    const pixels = new Uint32Array(img.data.buffer, img.data.byteOffset, p.w * p.h);
    for (let i = 0; i < p.px.length; i++) {
      const c = p.px[i];
      if (!c) continue;
      let rgba = colors.get(c);
      if (rgba === undefined) {
        const v = parseInt(c.slice(1, 7), 16);
        const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
        const a = c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255;
        rgba = littleEndian ? r | (g << 8) | (b << 16) | (a << 24) : (r << 24) | (g << 16) | (b << 8) | a;
        colors.set(c, rgba);
      }
      pixels[i] = rgba;
    }
    ctx.putImageData(img, 0, 0);
    const url = canvas.toDataURL('image/png');
    urls.set(key, url);
    return url;
  };
  try {
    return build(toUrl);
  } finally {
    // iOS counts every canvas against one memory budget; this one is done with.
    canvas.width = canvas.height = 0;
  }
}

type Theme = keyof typeof SCENERY;
const THEMES = Object.keys(SCENERY) as Theme[];

/** The stylesheet rules that hand the towers' pictures to the page (every tower's, or only those asked for), one block of variables per theme. */
export function sceneryCss(toUrl: (p: Pic) => string, themes: Theme[] = THEMES): string {
  const blocks: string[] = [];
  const done = new Map<SceneryTheme, string>();
  for (const theme of themes) {
    const t = SCENERY[theme];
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

/**
 * A colour as the Blood Moon stains it (docs/specs/blood-moon.md, B13): its brightness kept, its hue drawn most of
 * the way to the moon's red, so every stone, plank and banner of a tower reads as the same tower in red light.
 */
export function moonStain(c: string, keepCool = true): string {
  const v = parseInt(c.slice(1, 7), 16);
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  const lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
  // The red the stain lays at that brightness: near black, then crimson, then a pale rose in the light.
  const red = [Math.min(255, 40 + 420 * lum), Math.max(0, 255 * (lum * 1.25 - 0.32)), Math.max(0, 255 * (lum * 1.1 - 0.3))];
  // A blue or green colour (a teal trim, green vines) is stained less, so each room keeps a dim cool accent that a
  // red-rimmed monster and a red health bar stand out against (Blood Moon round 1, Ada).
  const cool = keepCool ? Math.max(0, (g + b) / 2 - r) / 255 : 0;
  const stain = MOON_STAIN * Math.max(0, 1 - COOL_KEEP * cool);
  const mix = (a: number, b: number) => Math.round(a * (1 - stain) + b * stain);
  const out = [mix(r, red[0]), mix(g, red[1]), mix(b, red[2])].map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('');
  return `#${out}${c.slice(7)}`;
}

/** How far the stain draws a colour to its red: 1 is all red. */
const MOON_STAIN = 0.62;
/** How much of the stain a fully cool colour is spared (`moonStain`): a teal at about half coolness keeps about half its hue. */
const COOL_KEEP = 1.1;

/** A picture under the Blood Moon: each colour stained (`moonStain`), each once. */
export function moonPic(p: Pic): Pic {
  const seen = new Map<string, string>();
  return { w: p.w, h: p.h, px: p.px.map((c) => (c ? (seen.get(c) ?? seen.set(c, moonStain(c)).get(c)!) : null)) };
}

/** The painters of each rebuilt blood tower's own pieces (`MOON_SETS` in sets.ts says where they stand). */
const MOON_PICS: Partial<Record<keyof typeof SCENERY, (t: SceneryTheme) => Record<string, Pic>>> = { spire: bloodSpirePics, fangs: bloodFangsPics, beacon: bloodBeaconPics, ziggurat: bloodZigguratPics, needle: bloodNeedlePics };

/** A rebuilt blood tower's own pieces, by name; none for a tower still only stained. */
export function moonPics(theme: keyof typeof SCENERY): Record<string, Pic> {
  return MOON_PICS[theme]?.(SCENERY[theme]) ?? {};
}

/**
 * The stylesheet rules for the Blood Moon's towers: every tower's pictures stained red, on `.theme-<theme>.moonlit`
 * (each blood tower wears its pale tower's theme and the `moonlit` class). Only painted once the moon has risen.
 */
export function moonSceneryCss(toUrl: (p: Pic) => string, themes: Theme[] = THEMES): string {
  const blocks: string[] = [];
  for (const theme of themes) {
    const t = SCENERY[theme];
    const pics = sceneryPics(t);
    const vars = Object.entries(pics).map(([name, p]) => `--sc-${name}: url(${toUrl(moonPic(p))});`);
    vars.push(...Object.entries(sceneryColors(t)).map(([name, c]) => `--${name}: ${moonStain(c)};`));
    blocks.push(`.theme-${theme}.moonlit { ${vars.join(' ')} }`);
    if (!MOON_PICS[theme]) continue;
    // A rebuilt blood tower's rooms keep their own stone and lights (`MOON_SETS`), and have pieces of their own
    // (`rebuilt` on the room; a bridge is out under the red sky and stays stained). The stained map and rebuilt
    // rooms share these base pictures: moonPic creates a new pixel array, so the originals are safe to reuse.
    const own = Object.entries({ ...pics, ...moonPics(theme) }).map(([name, p]) => `--sc-${name}: url(${toUrl(p)});`);
    own.push(...Object.entries(sceneryColors(t)).map(([name, c]) => `--${name}: ${c};`));
    blocks.push(`.room-view.theme-${theme}.moonlit.rebuilt { ${own.join(' ')} }`);
  }
  return blocks.join('\n');
}

/** What the moon did to each tower's silhouette on the Towers screen (`moonTowers.ts`), and the bricks they share, stained. */
export function moonShapesCss(toUrl: (p: Pic) => string): string {
  const blocks = (Object.keys(MOON_TOWERS) as Theme[]).map((theme) => `.t-blood.theme-${theme} { background-image: url(${toUrl(moonTowerPic(theme))}); }`);
  return [`.t-shape.moonlit { --sc-bricks: url(${toUrl(moonPic(brickOverlay()))}); }`, ...blocks].join('\n');
}

/** Paint a stylesheet of pictures and add it to the page, the first time it is asked for. */
function paintOnce(id: string, build: (toUrl: (p: Pic) => string) => string) {
  if (typeof document === 'undefined' || document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  // This partial pass is for ordinary Spire rooms. Keep every other tower's and every moon variant's
  // original material generation even when the ordinary room pass is active.
  setStoneRefinement(false);
  try {
    style.textContent = paintSceneryCss(build);
  } finally {
    setStoneRefinement(document.documentElement.dataset.graphics !== 'original');
  }
  document.head.appendChild(style);
}

/**
 * Paint a tower's scenery, the first time the climber stands in it: only the climber's own tower is ever on the page
 * as a room or a map, and painting all ten held up the start, and the moment the moon rose. (The Spire's is there
 * from the start, `installScenery`.)
 */
export function installTower(theme: Theme, moon: boolean) {
  if (moon) paintOnce(`scenery-moon-${theme}`, (toUrl) => moonSceneryCss(toUrl, [theme]));
  else if (theme !== 'spire') paintOnce(`scenery-${theme}`, (toUrl) => sceneryCss(toUrl, [theme]));
}

/** Paint what the Towers screen shows of the blood towers, the first time it shows them. */
export function installMoonShapes() {
  paintOnce('scenery-moon', moonShapesCss);
}

/** Paint the first tower's scenery, which is also everyone's default, before the first render; the others wait for `installTower`. */
export function installScenery() {
  if (typeof document === 'undefined' || document.getElementById('scenery')) return;
  const style = document.createElement('style');
  style.id = 'scenery';
  // Paint both variants once. The live comparison changes CSS variables only;
  // it never repaints whole rooms or changes the game state on each frame.
  try {
    style.textContent = paintSceneryCss((toUrl) => {
      setStoneRefinement(false);
      const original = sceneryCss(toUrl, ['spire']);
      setStoneRefinement(true);
      const t = SCENERY.spire;
      // Only these nine pieces differ. Do not regenerate the Spire's props,
      // map, sky and furniture just to discard them for the comparison rule.
      const spire: Record<string, Pic> = {
        wall: roomWall(t),
        'wall-dark': roomWallDark(t),
        floor: roomFloor(t),
        'pillar-l': pillarShaft(t, true),
        'pillar-r': pillarShaft(t, false),
        'cap-l': pillarEnd(t, true, true),
        'cap-r': pillarEnd(t, false, true),
        'base-l': pillarEnd(t, true, false),
        'base-r': pillarEnd(t, false, false),
      };
      const refined = Object.entries(spire).map(([name, p]) => `--sc-${name}: url(${toUrl(p)});`).join(' ');
      return `${original}\nhtml[data-graphics='refined'] .room-view.theme-spire:not(.moonlit):not(.type-bridge) { ${refined} }`;
    });
  } finally {
    setStoneRefinement(document.documentElement.dataset.graphics !== 'original');
  }
  document.head.appendChild(style);
}
