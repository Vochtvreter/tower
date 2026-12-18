/**
 * Source-rendered room stills, using the game's pixel painters and figure rigs.
 * This is a Node CPU compositor, NOT a browser screenshot or a browser test.
 * CSS geometry and gradients are mounted explicitly at the native 840x440 size.
 * Run after the five hybrid wall assets exist: node scripts/export-room-stills.mjs
 * A quick sample: node scripts/export-room-stills.mjs --only crooked-f05-r02
 */
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const require = createRequire(import.meta.url);
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'docs/room-review-stills');
const args = process.argv.slice(2);
const onlyAt = args.indexOf('--only');
const only = onlyAt < 0 ? null : args[onlyAt + 1];
const W = 840, H = 440, FLOOR = 380, TIME = 12000;
const TINT = { o: 1, b: 1, glow: 0, gray: 0 };
const INK = '#0b0a14';

// The native renderer asks only for offscreen canvases. No DOM/browser emulation.
globalThis.document = {
  createElement(kind) {
    if (kind !== 'canvas') throw new Error(`Unexpected DOM request: ${kind}`);
    return createCanvas(1, 1);
  },
};
GlobalFonts.registerFromPath(path.join(root, 'node_modules/@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff'), 'Silkscreen');
const game = (await runnerImport(path.join(root, 'scripts/room-still-runtime.ts'))).module;
game.setSpriteRefinement(true);

const canvasFromPic = (p) => {
  const c = createCanvas(p.w, p.h);
  const g = c.getContext('2d');
  const img = g.createImageData(p.w, p.h);
  p.px.forEach((v, i) => {
    if (!v) return;
    const n = parseInt(v.slice(1, 7), 16);
    img.data[i * 4] = n >> 16 & 255;
    img.data[i * 4 + 1] = n >> 8 & 255;
    img.data[i * 4 + 2] = n & 255;
    img.data[i * 4 + 3] = v.length > 7 ? parseInt(v.slice(7, 9), 16) : 255;
  });
  g.putImageData(img, 0, 0);
  return c;
};
const pictureSets = new Map();
function pictures(entry) {
  const key = `${entry.tower.theme}|${entry.moon}|${entry.rebuilt}`;
  if (pictureSets.has(key)) return pictureSets.get(key);
  game.setStoneRefinement(entry.baselineHasPaintedWall);
  const raw = game.sceneryPics(game.SCENERY[entry.tower.theme]);
  const source = entry.rebuilt ? { ...raw, ...game.moonPics(entry.tower.theme) }
    : entry.moon ? Object.fromEntries(Object.entries(raw).map(([name, pic]) => [name, game.moonPic(pic)])) : raw;
  const out = Object.fromEntries(Object.entries(source).map(([name, pic]) => [name, canvasFromPic(pic)]));
  pictureSets.set(key, out);
  return out;
}
const walls = new Map();
const assetInfo = [];
for (const theme of Object.keys(game.SCENERY)) {
  const file = path.join(root, `src/assets/refinement/${theme}-wall-hybrid.webp`);
  if (!existsSync(file)) continue;
  const bytes = await readFile(file);
  const img = await loadImage(bytes);
  walls.set(theme, img);
  assetInfo.push({ theme, file: path.relative(root, file), width: img.width, height: img.height, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
}
const selected = only ? game.ROOM_REVIEWS.filter((entry) => entry.id === only) : game.ROOM_REVIEWS;
if (!selected.length) throw new Error(`Unknown review room: ${only}`);
for (const entry of selected) if (!walls.has(entry.tower.theme)) throw new Error(`Missing ${entry.tower.theme} hybrid wall asset; generate it before exporting.`);

function rect(g, fill, x, y, w, h) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
}
function image(g, p, x, y, w, h, smooth = false) {
  if (!p) throw new Error(`Missing picture at ${x},${y}`);
  g.imageSmoothingEnabled = smooth;
  g.drawImage(p, x, y, w, h);
  g.imageSmoothingEnabled = false;
}
function tiled(g, p, x, y, w, h, tw, th, ox = x, oy = y) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const startX = ox + Math.floor((x - ox) / tw) * tw;
  const startY = oy + Math.floor((y - oy) / th) * th;
  for (let yy = startY; yy < y + h; yy += th) for (let xx = startX; xx < x + w; xx += tw) image(g, p, xx, yy, tw, th);
  g.restore();
}
function linear(g, box, stops, horizontal = false) {
  const [x, y, w, h] = box;
  const grad = g.createLinearGradient(x, y, x + (horizontal ? w : 0), y + (horizontal ? 0 : h));
  for (const [at, color] of stops) grad.addColorStop(at, color);
  rect(g, grad, x, y, w, h);
}
function radial(g, cx, cy, rx, ry, stops, box = [0, 0, W, H]) {
  g.save();
  g.beginPath(); g.rect(...box); g.clip();
  g.translate(cx, cy); g.scale(rx, ry);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  rect(g, grad, (box[0] - cx) / rx, (box[1] - cy) / ry, box[2] / rx, box[3] / ry);
  g.restore();
}
function sprite(g, name, x, y, size, filter = null) {
  g.save();
  if (filter) g.filter = filter;
  g.translate(x, y);
  game.drawPart(g, name, size, 1, TINT, 'plain', null);
  g.restore();
}
function prop(g, pics, p, sign) {
  g.save();
  g.translate(p.flip ? p.x + p.w : p.x, p.y);
  if (p.flip) g.scale(-1, 1);
  if (p.tile) tiled(g, pics[p.pic], 0, 0, p.w, p.h, ...p.tile);
  else image(g, pics[p.pic], 0, 0, p.w, p.h);
  if (p.sign !== undefined) sprite(g, sign, (p.w - 32) / 2, p.sign, 32);
  g.restore();
}

const roomBands = [
  [0, 24, .5], [24, 39, .34], [39, 57, .2], [57, 81, .08],
  [318, 342, .12], [342, 363, .26], [363, 440, .4],
];
const spireBands = [
  [0, 24, .57], [24, 39, .36], [39, 57, .2], [57, 81, .07],
  [303, 342, .08], [342, 363, .23], [363, 440, .36],
];
function wall(g, entry, expanded, pics) {
  const painted = expanded || entry.baselineHasPaintedWall;
  rect(g, game.SCENERY[entry.tower.theme].wall.stone[2], 0, 0, W, H);
  if (painted) image(g, walls.get(entry.tower.theme), 0, 0, W, H, true);
  else tiled(g, pics.wall, 0, 0, W, H, 360, 120, 0, -21);
  const bands = entry.baselineHasPaintedWall ? spireBands : roomBands;
  for (const [y0, y1, alpha] of bands) rect(g, `rgba(7,6,13,${alpha})`, 0, y0, W, y1 - y0);
  if (entry.baselineHasPaintedWall) rect(g, 'rgba(114,128,165,.035)', 0, 81, W, 222);
  if (entry.room.type === 'boss') rect(g, 'rgba(120,28,52,.2)', 0, 0, W, H);
  if (entry.room.type === 'treasure') rect(g, 'rgba(255,190,110,.05)', 0, 0, W, H);
}
function sceneBefore(g, theme) {
  if (theme === 'fangs') for (const [y0, y1, a] of [[344, 356, .04], [356, 368, .07], [368, 380, .1]]) rect(g, `rgba(127,216,196,${a})`, 0, y0, W, y1 - y0);
  if (theme === 'needle') for (const [y0, y1, a] of [[320, 344, .04], [344, 365, .08], [365, 380, .13]]) rect(g, `rgba(166,91,255,${a})`, 0, y0, W, y1 - y0);
  if (theme === 'beacon') for (const [x0, x1, a] of [[0, 30, .5], [30, 63, .36], [63, 99, .22], [99, 144, .1], [696, 741, .1], [741, 777, .22], [777, 810, .36], [810, 840, .5]]) rect(g, `rgba(3,9,10,${a})`, x0, 0, x1 - x0, H);
  if (theme === 'ziggurat') radial(g, 420, 176, 588, 264, [[0, 'rgba(255,140,70,.1)'], [.7, 'rgba(255,140,70,0)'], [1, 'rgba(255,140,70,0)']]);
}
function ceiling(g, entry, pics) {
  const theme = entry.tower.theme;
  const normalHeight = { spire: 21, fangs: 60, beacon: 27, ziggurat: 30, needle: 48 }[theme];
  const corridor = entry.room.type === 'corridor';
  const height = corridor ? ['fangs', 'needle'].includes(theme) ? 150 : 132 : normalHeight;
  if (corridor) {
    tiled(g, pics['wall-dark'], 0, 0, W, height, 360, 120, 0, -3);
    linear(g, [0, 0, W, 90], [[0, 'rgba(7,6,13,.45)'], [1, 'rgba(7,6,13,0)']]);
  } else if (!['fangs', 'needle'].includes(theme)) rect(g, INK, 0, 0, W, height);
  tiled(g, pics.ceiling, 0, height - normalHeight, W, normalHeight, 240, normalHeight);
}
function glow(g, entry, cx, cy, expanded) {
  let stops;
  if (entry.baselineHasPaintedWall) stops = entry.room.type === 'boss'
    ? [[0, 'rgba(255,199,144,.27)'], [.17, 'rgba(255,119,106,.22)'], [.39, 'rgba(225,70,78,.1)'], [.60, 'rgba(167,42,64,.025)'], [.73, 'rgba(167,42,64,0)'], [1, 'rgba(167,42,64,0)']]
    : [[0, 'rgba(255,232,173,.3)'], [.14, 'rgba(255,194,104,.25)'], [.37, 'rgba(247,148,58,.13)'], [.58, 'rgba(208,99,38,.035)'], [.73, 'rgba(208,99,38,0)'], [1, 'rgba(208,99,38,0)']];
  else if (expanded && entry.tower.theme !== 'spire') {
    const cores = {
      fangs: ['rgba(174,241,218,.28)', 'rgba(80,207,176,.21)', 'rgba(42,154,127,.09)'],
      beacon: ['rgba(255,239,191,.31)', 'rgba(255,209,102,.23)', 'rgba(201,140,62,.08)'],
      ziggurat: ['rgba(255,235,180,.31)', 'rgba(255,184,74,.24)', 'rgba(204,112,38,.09)'],
      needle: ['rgba(222,205,255,.28)', 'rgba(166,112,255,.22)', 'rgba(103,63,180,.09)'],
    };
    const [core, body, edge] = cores[entry.tower.theme];
    stops = [[0, core], [.14, body], [.4, edge], [.73, 'transparent'], [1, 'transparent']];
  } else {
    const colors = { spire: ['255,170,70', .34, .12], fangs: ['63,224,197', .26, .09], beacon: ['255,209,102', .28, .09], ziggurat: ['255,184,74', .3, .1], needle: ['166,91,255', .28, .09] };
    const [rgb, core, edge] = entry.tower.theme === 'spire' && entry.room.type === 'boss' ? ['255,93,108', .3, .1] : colors[entry.tower.theme];
    stops = [[0, `rgba(${rgb},${core})`], [.4, `rgba(${rgb},${edge})`], [.7, `rgba(${rgb},0)`], [1, `rgba(${rgb},0)`]];
  }
  // CSS radial-gradient(circle) uses farthest-corner in its 240px square.
  radial(g, cx, cy, Math.SQRT2 * 120, Math.SQRT2 * 120, stops, [cx - 120, cy - 120, 240, 240]);
}
function lights(g, entry, pics, dress, set, expanded) {
  for (const at of dress.lights) {
    const { pic, w, h } = game.LIGHT_PICS[set.light];
    const cy = set.light === 'torch' ? at.y + 12 : set.light === 'brazier' ? at.y - 8 : at.y + h * .55;
    glow(g, entry, at.x + w / 2, cy, expanded);
    if (set.light === 'lantern') {
      const from = at.from ?? 24;
      tiled(g, pics.chain, at.x + 9, from, 9, at.y - from, 9, 12, at.x + 9, at.y);
    }
    if (set.light === 'torch') {
      sprite(g, 'flame', at.x - 4, at.y + 12, 32, entry.tower.theme === 'fangs' ? 'hue-rotate(125deg) saturate(.9)' : null);
      image(g, pics.sconce, at.x, at.y + 42, 24, 27);
    } else {
      image(g, pics[pic], at.x, at.y, w, h);
      if (set.light === 'brazier') sprite(g, 'flame', at.x + 2, at.y - 28, 32);
    }
  }
}
function bell(g) {
  for (let y = 0; y < 34; y += 3) rect(g, ['#e8b070', '#c98a4a', '#8a5226'][Math.floor(y / 3) % 3], 417, 20 + y, 6, Math.min(3, 34 - y));
  rect(g, 'rgba(58,34,16,.45)', 420, 20, 3, 34);
  sprite(g, 'bell', 372, 54, 96);
}
function moonShaft(g, w) {
  if (w.x1 <= w.x0) return;
  const { f0, f1 } = game.shaftFloor(w);
  g.save(); g.beginPath(); g.moveTo(w.x0, w.y); g.lineTo(w.x1, w.y); g.lineTo(f1, FLOOR); g.lineTo(f0, FLOOR); g.closePath(); g.clip();
  linear(g, [0, 0, W, H], [[0, 'rgba(255,40,56,.2)'], [.86, 'rgba(255,40,56,.07)'], [1, 'rgba(255,40,56,.07)']]); g.restore();
  const x = f0 - 24, width = f1 - f0 + 48;
  radial(g, x + width / 2, 402, width / Math.SQRT2, 56 / Math.SQRT2, [[0, 'rgba(255,52,70,.2)'], [.55, 'rgba(255,52,70,.08)'], [.72, 'rgba(255,52,70,0)'], [1, 'rgba(255,52,70,0)']], [x, 374, width, 56]);
}
function architecture(g, entry, pics, expanded) {
  const theme = entry.tower.theme;
  const top = entry.room.type === 'corridor' ? 132 : { spire: 21, fangs: 21, beacon: 27, ziggurat: 30, needle: 9 }[theme];
  for (const [x, side] of [[0, 'l'], [810, 'r']]) {
    if (expanded || entry.baselineHasPaintedWall) {
      rect(g, 'rgba(7,6,13,.12)', x === 0 ? 30 : 804, top, 6, FLOOR - top);
      rect(g, 'rgba(7,6,13,.32)', x === 0 ? 30 : 807, top, 3, FLOOR - top);
    }
    tiled(g, pics[`pillar-${side}`], x, top, 30, FLOOR - top, 30, 48);
    image(g, pics[`base-${side}`], x, FLOOR - 18, 30, 18);
    image(g, pics[`cap-${side}`], x, top, 30, 18);
  }
  const gate = entry.room.type === 'gate';
  image(g, pics[gate ? 'gate' : 'door'], 42, FLOOR - (gate ? 162 : 126), gate ? 96 : 72, gate ? 162 : 126);
  if (entry.hasLadder) {
    // Theme Beacon overrides the corridor hatch height with its beam height.
    const hatchHeight = theme === 'beacon' ? 27 : entry.room.type === 'corridor' ? 132 : 21;
    rect(g, INK, 750, 0, 54, hatchHeight);
    image(g, pics.hatch, 750, hatchHeight - 21, 54, 21);
    tiled(g, pics.ladder, 762, 0, 30, FLOOR, 30, 18, 762, FLOOR);
    const text = `To floor ${entry.floorNumber + 1}`;
    g.font = '11px Silkscreen';
    const width = Math.ceil(g.measureText(text).width) + 16, height = 24, x = 740 - width;
    rect(g, 'rgba(7,6,13,.45)', x + 1, 93, width + 4, height + 4);
    rect(g, INK, x - 2, 90, width + 4, height + 4);
    rect(g, '#7a4a22', x, 92, width, height);
    tiled(g, pics.plank, x, 92, width, height, 48, 18);
    g.textBaseline = 'top';
    g.fillStyle = '#3a2210'; g.fillText(text, x + 8, 98);
    g.fillStyle = '#ffe9a8'; g.fillText(text, x + 8, 97);
  } else if (entry.room.type !== 'boss') image(g, pics.door, 726, FLOOR - 126, 72, 126);
  if (entry.room.type === 'treasure') sprite(g, 'bigChest', 628, H - 57 - 96, 96);
}

const oldSky = {
  fangs: [[0, '#0c121c'], [.2, '#0c121c'], [.2, '#0f1a26'], [.4, '#0f1a26'], [.4, '#122431'], [.6, '#122431'], [.6, '#162f3c'], [.8, '#162f3c'], [.8, '#1b3c48'], [1, '#1b3c48']],
  beacon: [[0, '#0b1016'], [.2, '#0b1016'], [.2, '#0e1720'], [.4, '#0e1720'], [.4, '#111f29'], [.56, '#111f29'], [.56, '#1d4c55'], [.6, '#1d4c55'], [.6, '#123038'], [1, '#123038']],
  ziggurat: [[0, '#1a1030'], [.2, '#1a1030'], [.2, '#2b1638'], [.4, '#2b1638'], [.4, '#452040'], [.6, '#452040'], [.6, '#6a2c42'], [.8, '#6a2c42'], [.8, '#96413f'], [1, '#96413f']],
  needle: [[0, '#05040a'], [.2, '#05040a'], [.2, '#08060f'], [.4, '#08060f'], [.4, '#0c0916'], [.6, '#0c0916'], [.6, '#110c20'], [.8, '#110c20'], [.8, '#160f2a'], [1, '#160f2a']],
};
function bridge(g, entry, expanded, pics) {
  const theme = entry.tower.theme;
  // Candidate bridge treatment is synchronised with graphics-rooms.css below.
  linear(g, [0, 0, W, H], oldSky[theme]);
  if (expanded) candidateBridgeSky(g, entry);
  const stars = [[0, 0], [150, 50], [250, 130], [340, 40], [430, 170], [520, 80], [610, 140], [700, 50], [300, 220], [580, 240]];
  g.save(); if (theme === 'needle') g.globalAlpha = .3;
  stars.forEach(([x, y], i) => rect(g, i % 2 ? '#f4efe1' : '#c2bedb', x, y, 2, 2)); g.restore();
  for (const x of [0, 752]) {
    if (expanded) candidateBridgeFace(g, entry, x);
    else tiled(g, pics['wall-dark'], x, 0, 88, H, 360, 120, x + (x ? 30 : 0), 0);
    const color = game.SCENERY[theme].map.frame[1];
    rect(g, entry.moon ? game.moonStain(color) : color, x ? 746 : 88, 0, 6, H);
  }
  g.save(); if (theme === 'needle') g.globalAlpha = .85;
  tiled(g, pics.rail, 88, 323, 664, 57, 45, 57); g.restore();
  rect(g, theme === 'needle' ? 'rgba(4,3,8,.6)' : 'rgba(11,10,20,.45)', 88, 398, 664, 6);
  if (theme === 'needle') radial(g, 420, 390, 350, 24, [[0, 'rgba(166,91,255,.25)'], [1, 'rgba(166,91,255,0)']]);
  tiled(g, pics.deck, 88, 380, 664, 18, 48, 18);
  if (entry.moon) {
    radial(g, 420, 132, 672, 308, [[0, 'rgba(194,42,58,.12)'], [.85, 'rgba(42,10,20,.22)'], [1, 'rgba(42,10,20,.22)']]);
    g.save(); g.beginPath(); g.moveTo(243.6, 0); g.lineTo(358, 0); g.lineTo(670, 378.4); g.lineTo(306, 378.4); g.closePath(); g.clip();
    linear(g, [150, 0, 520, H], [[0, 'rgba(255,92,110,.2)'], [.7, 'rgba(255,70,90,.11)'], [.86, 'rgba(255,70,90,0)'], [1, 'rgba(255,70,90,0)']]); g.restore();
    radial(g, 450, 378, 520 / Math.SQRT2, 64 / Math.SQRT2, [[0, 'rgba(255,96,112,.3)'], [.55, 'rgba(255,70,90,.14)'], [.72, 'rgba(255,70,90,0)'], [1, 'rgba(255,70,90,0)']], [190, 346, 520, 64]);
  }
}
// Matches src/room-materials.css; gradients are static, on existing elements.
function candidateBridgeSky(g, entry) {
  const normal = {
    fangs: [[0, '#080f19'], [.32, '#10202d'], [.65, '#18333f'], [.84, '#294750'], [1, '#1b3c48']],
    beacon: [[0, '#080f17'], [.42, '#142a37'], [.56, '#27464f'], [.57, '#35636a'], [.58, '#173c46'], [1, '#0c202a']],
    ziggurat: [[0, '#151023'], [.33, '#342039'], [.64, '#663348'], [.84, '#a3564b'], [1, '#a66750']],
    needle: [[0, '#030309'], [.35, '#090612'], [.74, '#160e29'], [1, '#24183c']],
  };
  const blood = {
    fangs: [[0, '#100913'], [.37, '#291420'], [.72, '#49212e'], [1, '#65303b']],
    beacon: [[0, '#130a14'], [.43, '#321b28'], [.56, '#653141'], [.57, '#884353'], [.58, '#451c2d'], [1, '#1b0c1a']],
    ziggurat: [[0, '#1a0b1c'], [.34, '#402033'], [.65, '#793542'], [.84, '#ae554b'], [1, '#8d4340']],
    needle: [[0, '#07030c'], [.36, '#1b0a1a'], [.75, '#381229'], [1, '#551c36']],
  };
  const stops = (entry.moon ? blood : normal)[entry.tower.theme];
  linear(g, [0, 0, W, H], stops);
}
function candidateBridgeFace(g, entry, x) {
  g.save(); g.beginPath(); g.rect(x, 0, 88, H); g.clip();
  image(g, walls.get(entry.tower.theme), x ? x - 752 : 0, 0, W, H, true);
  const colors = entry.moon ? ['rgba(91,13,30,.35)', 'rgba(26,3,10,.78)'] : ['rgba(5,6,13,.18)', 'rgba(5,6,13,.72)'];
  if (x) colors.reverse();
  linear(g, [x, 0, 88, H], [[0, colors[0]], [1, colors[1]]], true);
  g.restore();
}
function shadow(g, cx, y, width, enhanced) {
  if (!enhanced) return rect(g, 'rgba(11,10,20,.45)', cx - width / 2, y, width, 6);
  rect(g, 'rgba(7,6,13,.25)', cx - width * .38, y, width * .76, 1.5);
  rect(g, 'rgba(7,6,13,.69)', cx - width * .5, y + 1.5, width, 3);
  rect(g, 'rgba(7,6,13,.29)', cx - width * .38, y + 4.5, width * .76, 1.5);
}
function figures(g, entry) {
  const hero = game.newHeroLook(game.HERO_RIGS.knight, 0);
  hero.moonlit = entry.moon;
  const final = game.finalOf(entry.towerId);
  const pool = game.floorEnemyPool(entry.tower, entry.floorNumber);
  const type = entry.room.type === 'boss' ? final?.wears ?? entry.tower.boss : pool[entry.roomIndex % pool.length] ?? 'bones';
  const style = game.foeLook(type);
  const size = style.size ?? (entry.room.type === 'boss' ? 240 : entry.room.type === 'elite' ? 160 : 128);
  const foe = game.newLook(game.FOE_RIGS[type] ?? game.FOE_RIGS.bones, size, 0, type);
  foe.moon = entry.moon && !final;
  foe.elite = entry.room.type === 'elite';
  shadow(g, 298, 382, 112 * 2 / 3, entry.baselineHasPaintedWall);
  if (entry.room.type !== 'gate') {
    shadow(g, 511, 382, size * .8, entry.baselineHasPaintedWall);
    g.save(); g.translate(511 - size / 2, FLOOR - size - (style.lift ?? 0));
    game.drawFoe(g, foe, TIME, 1, true); g.restore();
  }
  g.save();
  g.setTransform(2 / 3, 0, 0, 2 / 3, 250 - 200 * 2 / 3, FLOOR - 594 * 2 / 3);
  game.drawHero(g, hero, TIME, 2 / 3, true); g.restore();
}
function render(entry, expanded) {
  const c = createCanvas(W, H), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const pics = pictures(entry);
  if (entry.room.type === 'bridge') bridge(g, entry, expanded, pics);
  else {
    wall(g, entry, expanded, pics);
    sceneBefore(g, entry.tower.theme);
    ceiling(g, entry, pics);
    tiled(g, pics.floor, 0, FLOOR, W, 60, 288, 60);
    if (entry.tower.theme === 'beacon') {
      rect(g, 'rgba(63,168,176,.3)', 0, 416, W, 3);
      rect(g, 'rgba(63,168,176,.22)', 0, 419, W, 21);
    }
    const dress = game.dressFor(entry.tower.theme, entry.room.type, entry.name, entry.moon);
    const set = entry.moon && game.MOON_SETS[entry.tower.theme] || game.ROOM_SETS[entry.tower.theme];
    for (const p of dress.moon?.ground ?? []) prop(g, pics, p, set.sign);
    for (const p of dress.props) if (!(entry.hasLadder && p.pic === 'web' && p.x + p.w > 640)) prop(g, pics, p, set.sign);
    lights(g, entry, pics, dress, set, expanded);
    if (dress.bell) bell(g);
    if (dress.moon) moonShaft(g, dress.moon.window);
    architecture(g, entry, pics, expanded);
    game.drawFx(g, game.motes(true), TIME / 1000, 1, 1, TINT, 'plain');
    if (dress.moon) game.drawFx(g, game.moonRoomFx(dress.moon, true, entry.hasLadder), TIME / 1000, 1, 1, TINT, 'plain');
  }
  figures(g, entry);
  // CSS farthest-corner ellipse at 50% 55%; no selective baseline grading.
  radial(g, 420, 242, 420 * Math.SQRT2, 242 * Math.SQRT2, [[0, 'rgba(7,6,13,0)'], [.55, 'rgba(7,6,13,0)'], [1, 'rgba(7,6,13,.5)']]);
  return c;
}

await mkdir(output, { recursive: true });
const entries = [];
for (const [i, entry] of selected.entries()) {
  const before = render(entry, false), after = render(entry, true);
  const beforePixels = before.getContext('2d').getImageData(0, 0, W, H).data;
  const afterPixels = after.getContext('2d').getImageData(0, 0, W, H).data;
  let changedPixels = 0;
  for (let p = 0; p < beforePixels.length; p += 4) if (beforePixels[p] !== afterPixels[p] || beforePixels[p + 1] !== afterPixels[p + 1] || beforePixels[p + 2] !== afterPixels[p + 2]) changedPixels++;
  const files = {};
  for (const [variant, canvas] of [['before', before], ['after', after]]) {
    const name = `${entry.id}-${variant}.webp`;
    const bytes = await canvas.encode('webp', 94);
    await writeFile(path.join(output, name), bytes);
    files[variant] = { file: name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  }
  entries.push({ id: entry.id, towerId: entry.towerId, place: entry.tower.name, name: entry.name, floor: entry.floorNumber, room: entry.roomNumber, type: entry.room.type, baselineHasPaintedWall: entry.baselineHasPaintedWall, changedPixels, ...files });
  if ((i + 1) % 25 === 0 || i === selected.length - 1) console.log(`Rendered ${i + 1}/${selected.length} room pairs`);
}
const manifest = {
  renderer: 'Native source-rendered stills / Node CPU canvas',
  description: 'Procedural scenery, native actors and frozen Moon effects from source. CSS mounting, gradients and shadows are reproduced by this exporter. These are not live browser screenshots; the native HTML gallery is the authoritative in-app comparison.',
  baselineCommit: game.ROOM_REVIEW_BASELINE,
  candidate: 'uncommitted graphics/all-rooms-review worktree',
  dimensions: [W, H], fixedTimeMs: TIME, roomCount: entries.length,
  assets: assetInfo, entries,
};
await writeFile(path.join(output, only ? `manifest-${only}.json` : 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ output, rooms: entries.length, images: entries.length * 2, bytes: entries.reduce((n, r) => n + r.before.bytes + r.after.bytes, 0), unchangedPairs: entries.filter((r) => r.changedPixels === 0).length }));
