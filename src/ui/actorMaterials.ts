/** Pure, deterministic actor materials; every authored cell and alpha mask stays in place. */
import type { Grid, Layers } from './pixel';

export type ActorFinish = 'forged' | 'relic';
export type ActorMaterial = 'metal' | 'gold' | 'wood' | 'leather' | 'cloth' | 'skin' | 'bone' | 'stone' | 'glass' | 'slime' | 'chitin' | 'spectral' | 'emissive' | 'ink' | 'plain';
export type ActorMaterials = (ActorMaterial | null)[][];

type RGB = [number, number, number];
interface Bounds { x0: number; y0: number; x1: number; y1: number }
const mod = (x: number, n: number) => ((x % n) + n) % n;
const blend = (a: RGB, b: RGB, k: number): RGB => a.map((v, i) => v + (b[i] - v) * k) as RGB;
const WHITE: RGB = [240, 240, 245], COOL: RGB = [20, 23, 39], WARM: RGB = [239, 191, 133];
const hex = (rgb: RGB, alpha: string) => `#${rgb.map(v => Math.max(0, Math.min(255, Math.round(v / 3) * 3)).toString(16).padStart(2, '0')).join('')}${alpha}`;

/** Broad material planes and sharp edge light are baked once; ornamental lines are separate deliberate marks. */
export function finishGrid(grid: Grid, materials: ActorMaterials, finish: ActorFinish, { seed = 0, scale = 1 }: { seed?: number; scale?: number } = {}): Grid {
  const pitch = Math.max(1, scale), edgeStep = Math.max(1, Math.round(pitch));
  const bounds = new Map<ActorMaterial, Bounds>();
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) {
    if (!grid[y][x]) continue;
    const material = materials[y]?.[x] ?? 'plain';
    const b = bounds.get(material);
    if (b) { b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y); }
    else bounds.set(material, { x0: x, y0: y, x1: x, y1: y });
  }
  const occupied = (x: number, y: number) => !!grid[y]?.[x];
  const same = (x: number, y: number, m: ActorMaterial) => occupied(x, y) && (materials[y]?.[x] ?? 'plain') === m;
  // A figure has a few dozen colours and light comes in twelfths: each pair is mixed once, not for every cell.
  const lit = new Map<string, string>();
  return grid.map((row, y) => row.map((cell, x) => {
    if (!cell) return cell;
    const m = materials[y]?.[x] ?? 'plain';
    if (m === 'emissive' || m === 'ink') return cell;
    const b = bounds.get(m)!;
    const nx = (x - b.x0) / Math.max(1, b.x1 - b.x0), ny = (y - b.y0) / Math.max(1, b.y1 - b.y0);
    // Anchor texture to its material's own box, so translated atlas idle frames keep the same marks.
    const xx = (x - b.x0) / pitch, yy = (y - b.y0) / pitch;
    const left = !same(x - edgeStep, y, m), right = !same(x + edgeStep, y, m);
    const top = !same(x, y - edgeStep, m), bottom = !same(x, y + edgeStep, m);
    const exposed = !occupied(x - edgeStep, y) || !occupied(x, y - edgeStep);
    const relic = finish === 'relic';
    let light = 0, tint: RGB = WHITE, wash = 0;
    switch (m) {
      case 'metal': {
        light = nx < .3 ? .16 : nx < .55 ? .04 : -.25;
        if (top || left) light += relic ? .2 : .3;
        if (right || bottom) light -= .18;
        // A broad reflected plane, rather than specks on every plate.
        const reflection = mod(xx - yy * .28 + seed * .17, relic ? 18 : 15);
        if (reflection < (relic ? .8 : 1.45) && !bottom && ny < .9) light += relic ? .22 : .36;
        if (relic && nx > .42 && ny > .45) light -= .07;
        wash = relic ? .1 : .065;
        tint = relic ? [128, 163, 165] : [166, 198, 237];
        break;
      }
      case 'gold':
        light = (left || top ? .34 : right || bottom ? -.3 : nx < .4 ? .09 : -.08) + (mod(xx + yy * .2 + seed, 12) < 1 ? .2 : 0);
        tint = relic ? [184, 114, 55] : WARM; wash = relic ? .18 : .08;
        break;
      case 'wood': {
        const grain = mod(Math.floor(xx + Math.sin(yy * .3) * .5) + seed, relic ? 7 : 6);
        light = grain === 0 ? -.24 : grain === 1 ? .12 : nx < .45 ? .035 : -.08;
        light += left || top ? .18 : right || bottom ? -.23 : 0;
        tint = [177, 108, 52]; wash = relic ? .16 : .055;
        break;
      }
      case 'leather':
        light = (left || top ? .16 : right || bottom ? -.25 : 0) + (nx < .4 ? .07 : -.075);
        if (relic && ny > .55) light -= .035;
        tint = relic ? [152, 100, 68] : [180, 135, 90]; wash = relic ? .15 : .07;
        break;
      case 'cloth': {
        const fold = mod(xx + yy * .1 + seed * .23, relic ? 9 : 8);
        light = fold < 1.5 ? .16 : fold > 6 ? -.24 : nx > .6 ? -.085 : 0;
        light += top || left ? .12 : bottom || right ? -.17 : 0;
        if (relic && ny > .58) light -= .05;
        break;
      }
      case 'skin':
        light = (left || top ? .14 : right || bottom ? -.2 : 0) + (ny < .35 ? .06 : nx > .6 ? -.08 : 0);
        tint = WARM; wash = 0.025;
        break;
      case 'bone':
        light = left || top ? .23 : right || bottom ? -.3 : nx < .42 ? .075 : -.09;
        tint = relic ? [205, 177, 139] : [234, 224, 206]; wash = relic ? .12 : .04;
        break;
      case 'stone':
        light = (nx + ny * .22 < .54 ? .12 : nx + ny * .22 < .88 ? -.06 : -.26);
        light += left || top ? .23 : right || bottom ? -.19 : 0;
        if (relic && ny > .55) light -= .055;
        break;
      case 'glass': {
        const reflection = mod(xx - yy * .4 + seed * .3, relic ? 17 : 14);
        light = reflection < 1 ? .42 : reflection < 2 ? .18 : nx > .58 ? -.3 : -.06;
        light += top || left ? .24 : right || bottom ? -.14 : 0;
        tint = relic ? [173, 142, 213] : [167, 220, 239]; wash = .085;
        break;
      }
      case 'slime':
        light = Math.max(0, 1 - ((nx - .3) / .42) ** 2 - ((ny - .25) / .45) ** 2) * .36;
        light -= (bottom || right ? .22 : 0) + (ny > .65 ? .1 : 0);
        if (relic && ny > .5) light -= .05;
        break;
      case 'chitin':
        light = (left || top ? .3 : right || bottom ? -.29 : nx < .4 ? .13 : -.12);
        if (mod(yy + seed * .4, relic ? 8 : 10) < 1 && !exposed) light -= .15;
        break;
      case 'spectral':
        light = left || top ? .23 : right || bottom ? -.2 : ny < .4 ? .08 : -.06;
        tint = relic ? [153, 161, 225] : [166, 219, 234]; wash = .1;
        break;
      default:
        light = left || top ? 0.075 : right || bottom ? -0.09 : 0;
    }
    // Discrete light steps keep palette/path counts bounded instead of creating a unique color per cell.
    light = Math.round(Math.max(-.52, Math.min(.62, light)) * 12) / 12;
    const key = `${m}${cell}|${light}`, known = lit.get(key);
    if (known) return known;
    const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(cell);
    if (!match) return cell;
    const color: RGB = [0, 2, 4].map(i => parseInt(match[1].slice(i, i + 2), 16)) as RGB;
    let out = blend(color, tint, wash);
    if (light >= 0) out = blend(out, m === 'gold' ? WARM : WHITE, light);
    else out = blend(out, COOL, -light);
    const done = hex(out, match[2] ?? '');
    lit.set(key, done);
    return done;
  }));
}

/** Half-cell craft details over the opaque native cells: more material definition without a larger bitmap or silhouette. */
export function materialDetailLayers(grid: Grid, materials: ActorMaterials, finish: ActorFinish, { seed = 0, scale = 1 }: { seed?: number; scale?: number } = {}): Layers {
  const pitch = Math.max(1, scale), relic = finish === 'relic';
  const shapes = new Map<string, string[]>();
  const bounds = new Map<ActorMaterial, Bounds>();
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) {
    if (!grid[y][x]) continue;
    const m = materials[y]?.[x] ?? 'plain', b = bounds.get(m);
    if (b) { b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y); }
    else bounds.set(m, { x0: x, y0: y, x1: x, y1: y });
  }
  const same = (x: number, y: number, m: ActorMaterial) => !!grid[y]?.[x] && materials[y]?.[x] === m;
  const draw = (x: number, y: number, w: number, h: number, color: string) => {
    const rows = shapes.get(color) ?? [];
    rows.push(`M${x} ${y}h${w}v${h}h-${w}z`);
    shapes.set(color, rows);
  };
  // Each colour's three tones are mixed once, not for every cell.
  const tones = new Map<string, [string, string, string] | null>();
  const tonesOf = (cell: string, m: ActorMaterial) => {
    const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(cell);
    if (!match) return null;
    const rgb = [0, 2, 4].map(i => parseInt(match[1].slice(i, i + 2), 16)) as RGB, alpha = match[2] ?? '';
    return [
      hex(blend(rgb, m === 'gold' || m === 'wood' ? WARM : WHITE, relic ? .36 : .5), alpha),
      hex(blend(rgb, COOL, relic ? .42 : .34), alpha),
      hex(blend(rgb, relic ? [191, 131, 77] : [232, 198, 139], 0.45), alpha),
    ] as [string, string, string];
  };
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) {
    const cell = grid[y][x], m = materials[y]?.[x] ?? 'plain';
    if (!cell || m === 'emissive' || m === 'ink') continue;
    let tone = tones.get(m + cell);
    if (tone === undefined) tones.set(m + cell, (tone = tonesOf(cell, m)));
    if (!tone) continue;
    const [shine, shade, brass] = tone;
    const b = bounds.get(m)!, xx = Math.floor((x - b.x0) / pitch), yy = Math.floor((y - b.y0) / pitch);
    const top = !same(x, y - 1, m), left = !same(x - 1, y, m), right = !same(x + 1, y, m), bottom = !same(x, y + 1, m);
    switch (m) {
      case 'metal':
        if (top) draw(x, y, 1, 0.5, shine);
        else if (left && mod(yy + seed, 4) < 2) draw(x, y, 0.5, 1, shine);
        if ((right || bottom) && mod(xx + yy + seed, 3) === 0) draw(x + 0.5, y + 0.5, 0.5, 0.5, shade);
        if (!top && !bottom && !left && !right && mod(xx - yy + seed, relic ? 23 : 19) === 0) {
          draw(x, y + 0.5, 0.5, 0.5, relic ? brass : shine);
          draw(x + 0.5, y, 0.5, 0.5, relic ? shade : shine);
        }
        break;
      case 'gold':
        if ((top || left) && mod(xx + yy, 2) === 0) draw(x, y, 0.5, 0.5, shine);
        if (bottom || right) draw(x + 0.5, y + 0.5, 0.5, 0.5, shade);
        break;
      case 'wood':
        if (mod(xx + Math.floor(yy / 7) + seed, 5) === 0) draw(x + 0.5, y, 0.5, 1, shade);
        if ((left || top) && mod(yy + seed, 4) === 1) draw(x, y, 0.5, 0.5, shine);
        if (relic && mod(xx * 3 + yy + seed, 19) === 0) draw(x, y + 0.5, 0.5, 0.5, brass);
        break;
      case 'leather':
        if ((left || right) && mod(yy + seed, relic ? 3 : 4) === 1) {
          draw(x, y, 0.5, 0.5, brass); draw(x + 0.5, y + 0.5, 0.5, 0.5, shade);
        }
        break;
      case 'cloth':
        if (bottom && mod(xx + seed, 4) === 0) draw(x, y + 0.5, .5, .5, relic ? brass : shine);
        break;
      case 'glass':
        if (mod(xx - yy + seed, relic ? 11 : 9) === 0) { draw(x + 0.5, y, 0.5, 0.5, shine); draw(x, y + 0.5, 0.5, 0.5, shine); }
        else if (right || bottom) draw(x + 0.5, y + 0.5, 0.5, 0.5, shade);
        break;
      case 'chitin':
      case 'stone':
        if ((top || left) && mod(xx + yy + seed, 3) === 0) draw(x, y, 1, 0.5, shine);
        break;
      case 'bone':
        if (top || left) draw(x, y, 0.5, 0.5, shine);
        if (right && mod(yy + seed, 3) === 0) draw(x + 0.5, y + 0.5, 0.5, 0.5, shade);
        break;
      case 'slime':
      case 'spectral':
        if (top && mod(xx + seed, 3) === 0) draw(x, y, 0.5, 0.5, shine);
        break;
      default:
        break;
    }
  }
  return [...shapes].map(([color, paths]) => [color, paths.join('')]);
}
