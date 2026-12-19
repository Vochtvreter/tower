/** Optional CPU authoring utilities shared by selected-asset bakers and production checks; no game or browser loop is started. */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const require = createRequire(import.meta.url);
export const { createCanvas, loadImage } = require('@napi-rs/canvas');
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, 'review/actor-build');
export const APPROVAL = path.join(ROOT, 'docs/actor-graphics-approval.json');
export const TIME = 12000;
export const TINT = { o: 1, b: 1, glow: 0, gray: 0 };
export const OPTIONS = [{ id: 'original', name: 'Classic' }, { id: 'forged', name: 'Enhanced / Forged II' }];
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export async function nativeRuntime(canvasFactory = () => createCanvas(1, 1)) {
  globalThis.document = { createElement(kind) {
    if (kind !== 'canvas') throw new Error(`Unexpected DOM request: ${kind}`);
    return canvasFactory();
  } };
  return (await runnerImport(path.join(ROOT, 'scripts/actor-art-runtime.ts'))).module;
}
export function setOption(game, option) {
  if (!OPTIONS.some(value => value.id === option)) throw new Error(`Unselected actor direction: ${option}`);
  game.sprites.setSpriteRefinement(false);
  game.sprites.setActorRefinement(option === 'forged');
  game.bitmaps.clearBitmapCache();
}
export function canvas(width, height, background = '#11101d') {
  const image = createCanvas(width, height), context = image.getContext('2d');
  context.imageSmoothingEnabled = false;
  if (background) { context.fillStyle = background; context.fillRect(0, 0, width, height); }
  return image;
}
export function artPixels(art) {
  const scale = 4, side = art.size * scale, mask = Buffer.alloc(side * side);
  for (const [, paths] of art.layers) {
    const re = /M(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)h(\d+(?:\.\d+)?)v(\d+(?:\.\d+)?)h-\d+(?:\.\d+)?z/g;
    let match, consumed = '';
    while ((match = re.exec(paths))) {
      consumed += match[0];
      const [x, y, width, height] = match.slice(1).map(value => Number(value) * scale);
      if (![x, y, width, height].every(Number.isInteger)) throw new Error('Unsupported actor detail smaller than a quarter cell');
      for (let yy = Math.max(0, y); yy < Math.min(side, y + height); yy++) for (let xx = Math.max(0, x); xx < Math.min(side, x + width); xx++) mask[yy * side + xx] = 1;
    }
    if (consumed !== paths) throw new Error('Actor art must use the native rectangle path grammar');
  }
  const xs = [], ys = [];
  mask.forEach((value, index) => { if (value) { xs.push(index % side); ys.push(Math.floor(index / side)); } });
  return { mask, bounds: xs.length ? [Math.min(...xs) / scale, Math.min(...ys) / scale, (Math.max(...xs) + 1) / scale, (Math.max(...ys) + 1) / scale] : [0, 0, 0, 0] };
}
export function foePose(game, item, pose = 'idle', elapsed = .2) {
  const look = game.newLook(game.FOE_RIGS[item.type], item.size, 0, item.type);
  look.moon = item.moon;
  look.reach = (game.HERO_FRONT - (game.ENEMY_MID - item.size / 2)) / item.size;
  if (pose === 'attack' || pose === 'attack-b') { look.actAt = TIME - elapsed * 1000; look.actB = pose === 'attack-b'; }
  if (pose === 'elite') look.elite = true;
  if (pose === 'tainted') look.tainted = true;
  if (pose === 'frozen') { look.chilled = true; look.status.frozen = true; look.frozenAt = TIME - elapsed * 1000; }
  if (pose === 'held') look.behind = true;
  return look;
}
export function heroPose(game, classId, worn = 0) {
  const look = game.newHeroLook(game.HERO_RIGS[classId], 0);
  look.looks = { weapon: worn, offhand: worn, armor: worn };
  look.moonlit = worn > 4;
  if (look.moonlit) look.moonRim = game.gearArt.moonRim(worn - 4);
  return look;
}
