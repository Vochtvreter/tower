/** Authoring profiles for the existing large climber, equipment and meditation sheets; their cells, masks and frames stay native. */
import type { ActorMaterial, ActorMaterials, ActorFinish } from './actorMaterials';
import { finishGrid } from './actorMaterials';
import type { Grid } from './pixel';
import type { ClassId } from '../game/types';
import { climberOrnaments } from './climberOrnaments';
import type { ActorMark } from './actorOrnaments';
import { climberPartSource } from './lantern';

export type SheetPiece = 'weapon' | 'offhand' | 'armor' | 'head' | 'whole' | 'cloth' | 'book' | 'ghost' | 'icon';
export interface SheetMaterialProfile {
  classId: ClassId;
  piece: SheetPiece;
  look?: number;
  scale?: number;
  seed?: number;
  /** Existing authored atlas cell identity, used only while baking its construction details. */
  surface?: 'figure' | 'piece' | 'meditation' | 'icon';
  layer?: string;
  frame?: number;
}

/** Use the native painted color families within each named equipment layer; never infer or change gameplay tiers. */
export function sheetMaterial(color: string | null, { classId, piece, look = 2 }: SheetMaterialProfile): ActorMaterial | null {
  if (!color) return null;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  const high = Math.max(r, g, b), low = Math.min(r, g, b);
  if (piece === 'ghost') return 'spectral';
  if (high < 42) return 'ink';
  const red = r > g * 1.24 && r > b * 1.15;
  const amber = r > b * 1.4 && g > b * 1.12 && g > r * 0.48;
  const cyan = g > r * 1.22 && b > r * 1.14;
  const pale = low > 170 && high - low < 58;
  const purple = b > r * 1.12 && b > g * 1.22;
  if (piece === 'cloth') return amber ? 'gold' : 'cloth';
  if (classId === 'knight') {
    if (piece === 'weapon') {
      if (amber) return high > 125 ? 'gold' : 'leather';
      return look === 4 && cyan ? 'glass' : 'metal';
    }
    if (piece === 'offhand') {
      if (look < 2 && amber) return 'wood';
      if (amber) return 'gold';
      if (pale) return 'bone';
      if (look === 4 && high - low < 30) return 'stone';
      return red ? 'cloth' : 'metal';
    }
    if (red) return 'cloth';
    if (amber) return high > 120 ? 'gold' : 'leather';
    return 'metal';
  }
  if (classId === 'spellwright') {
    if (cyan && high > 165) return 'emissive';
    if (piece === 'weapon' || piece === 'offhand' || piece === 'book') {
      if (pale || (r > 140 && g > 125 && b < g)) return 'bone';
      if (amber && high > 145) return 'gold';
      if (purple && high > 200 && look >= 3) return 'emissive';
      return look >= 3 && !red ? 'glass' : 'leather';
    }
    if (piece === 'head' && pale) return 'cloth';
    if (amber) return high > 170 ? 'gold' : 'skin';
    return 'cloth';
  }
  if (piece === 'offhand') {
    if (pale && high > 215) return 'emissive';
    return look === 0 ? 'wood' : 'gold';
  }
  if (piece === 'weapon') {
    if (red && high > 200 && look === 4) return 'emissive';
    if (amber && look < 3) return 'wood';
    return pale ? 'bone' : 'metal';
  }
  if (red) return 'cloth';
  if (pale || (amber && high > 180)) return 'gold';
  return 'leather';
}

/** Baked sheet material work uses the same finish as the native sprite, at the sheet's existing detail pitch. */
export function finishSheetGrid(grid: Grid, profile: SheetMaterialProfile, finish: ActorFinish): Grid {
  const roles: ActorMaterials = grid.map(row => row.map(color => sheetMaterial(color, profile)));
  const base = finishGrid(grid, roles, finish, { seed: profile.seed ?? 23, scale: profile.scale ?? 2 });
  return paintSheetMarks(base, roles, sheetMarks(roles, profile, finish));
}

/** Atlas details are baked into the original opaque pixels, never into transparent margins or emitted light. */
function paintSheetMarks(base: Grid, roles: ActorMaterials, marks: ActorMark[]): Grid {
  const result = base.map(row => [...row]);
  for (const mark of marks) {
    const color = /^#([0-9a-f]{6})$/i.exec(mark.color);
    if (!color) continue;
    const amount = mark.amount ?? .65;
    const x0 = Math.max(0, Math.round(mark.x)), y0 = Math.max(0, Math.round(mark.y));
    const x1 = Math.min(base[0]?.length ?? 0, Math.round(mark.x + (mark.w ?? 1)));
    const y1 = Math.min(base.length, Math.round(mark.y + (mark.h ?? 1)));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const old = base[y][x], role = roles[y][x];
      if (!old || role === 'ink' || role === 'emissive' || (mark.materials && !mark.materials.includes(role!))) continue;
      const from = /^#([0-9a-f]{6})(ff)?$/i.exec(old);
      if (!from) continue;
      result[y][x] = '#' + [0, 2, 4].map(i => {
        const a = parseInt(from[1].slice(i, i + 2), 16), b = parseInt(color[1].slice(i, i + 2), 16);
        return Math.max(0, Math.min(255, Math.round((a * (1 - amount) + b * amount) / 3) * 3)).toString(16).padStart(2, '0');
      }).join('') + (old.length > 7 ? old.slice(7) : '');
    }
  }
  return result;
}

/** The Hunter's large art was authored from these exact native parts; share their construction marks and transform. */
function hunterSheetMarks(profile: SheetMaterialProfile, finish: ActorFinish): ActorMark[] | undefined {
  const { surface, layer, piece, look = 2, frame = 0 } = profile;
  const native: Record<string, string> = { coat: 'hunterBody', cross: 'hunterCross', sleeve: 'hunterArm', crossbow: 'hunterBow' };
  let parts: string[], scale: number, x0: number, y0: number;
  if (surface === 'figure' && layer && native[layer]) {
    parts = [native[layer]]; scale = 3; x0 = 4;
    const bob = layer === 'cross' ? [0, 0, 0, 1, 1, 2, 1, 1] : [0, 0, 1, 1, 1, 1, 0, 0];
    y0 = 26 + bob[frame];
  } else if (surface === 'piece' && ['weapon', 'offhand', 'armor'].includes(piece)) {
    parts = piece === 'weapon' ? ['hunterBow'] : piece === 'offhand' ? ['hunterCross'] : ['hunterBody', 'hunterArm'];
    scale = piece === 'weapon' ? 5 : piece === 'offhand' ? 6 : 3;
    let left = 32, top = 32;
    // Same union-of-looks crop as scripts/upgrades-art/hunter.py, including its exclusion of the Cross hand.
    for (const part of parts) for (let tier = 0; tier < 5; tier++) {
      const source = climberPartSource(part, tier)!;
      source.rows.forEach((row, y) => [...row].forEach((key, x) => {
        if (key !== '.' && !(part === 'hunterCross' && y === 13 && x >= 7)) { left = Math.min(left, x); top = Math.min(top, y); }
      }));
    }
    x0 = -left * scale; y0 = -top * scale;
  } else return undefined;
  return parts.flatMap(part => climberOrnaments(part, look, finish).map(mark => ({ ...mark,
    x: x0 + mark.x * scale, y: y0 + mark.y * scale, w: (mark.w ?? .5) * scale, h: (mark.h ?? .5) * scale,
  })));
}

/** Purposeful plate seams, book clasps and embroidered robe panels follow each source layer, not a repeating texture. */
function sheetMarks(roles: ActorMaterials, profile: SheetMaterialProfile, finish: ActorFinish): ActorMark[] {
  const { classId, piece, look = 2, layer, surface } = profile;
  if (piece === 'ghost' || piece === 'icon' || piece === 'cloth') return [];
  if (classId === 'hunter') {
    const marks = hunterSheetMarks(profile, finish);
    if (marks) return marks;
  }
  const marks: ActorMark[] = [], relic = finish === 'relic';
  const steel = relic ? '#b1c2c7' : '#e1ecff', dark = relic ? '#211525' : '#121a30';
  const brass = relic ? '#c29c68' : '#e9c78e', thread = relic ? '#bcb1cf' : '#a9c7eb';
  const hard: ActorMaterial[] = ['metal', 'gold', 'glass', 'stone'], cloth: ActorMaterial[] = ['cloth'];
  const bounds = (allowed?: ActorMaterial[]) => {
    let x = Infinity, y = Infinity, right = -1, bottom = -1;
    roles.forEach((row, yy) => row.forEach((role, xx) => {
      if (role && role !== 'ink' && role !== 'emissive' && (!allowed || allowed.includes(role))) {
        x = Math.min(x, xx); y = Math.min(y, yy); right = Math.max(right, xx); bottom = Math.max(bottom, yy);
      }
    }));
    return right < 0 ? undefined : { x, y, w: right - x + 1, h: bottom - y + 1 };
  };
  const box = bounds();
  if (!box) return marks;
  const add = (x: number, y: number, w: number, h: number, color: string, amount = .65, materials?: ActorMaterial[]) => marks.push({ x, y, w, h, color, amount, materials });
  const line = (x0: number, y0: number, x1: number, y1: number, color: string, amount = .65, materials?: ActorMaterial[], width = 1) => {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) add(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, width, width, color, amount, materials);
  };
  const rivet = (x: number, y: number, color = brass, materials = hard) => {
    add(x + 1, y + 1, 2, 2, dark, .7, materials); add(x, y, 2, 1, color, .8, materials);
  };
  const rune = (x: number, y: number, color = thread, materials = cloth) => {
    add(x, y, 1, 6, color, .68, materials); add(x + 1, y + 1, 3, 1, color, .7, materials);
    add(x + 3, y + 2, 1, 1, color, .7, materials); add(x + 1, y + 4, 2, 1, color, .65, materials);
  };
  if (classId === 'knight') {
    if (piece === 'weapon') {
      const b = bounds(['metal', 'glass']) ?? box;
      line(b.x + 1, b.y + 2, b.x + 1, b.y + b.h - 3, steel, .78, hard);
      line(b.x + b.w - 2, b.y + 7, b.x + b.w - 2, b.y + b.h - 5, dark, .62, hard);
      add(b.x + 2, b.y + b.h * .24, 1, 4, '#ffffff', .75, hard);
      const grip = bounds(['gold', 'leather']);
      if (grip) { line(grip.x + 2, grip.y + grip.h * .7, grip.x + grip.w - 3, grip.y + grip.h * .7, brass, .55, ['gold', 'leather']); }
    } else if (piece === 'offhand') {
      const b = box, surface: ActorMaterial[] = [...hard, 'wood'];
      const edge = look < 2 ? steel : brass;
      line(b.x + 2, b.y + 3, b.x + b.w - 3, b.y + 3, edge, .72, surface);
      line(b.x + 2, b.y + 4, b.x + 3, b.y + b.h * .6, edge, .62, surface);
      line(b.x + 4, b.y + b.h * .63, b.x + b.w * .48, b.y + b.h - 4, edge, .62, surface);
      line(b.x + b.w - 3, b.y + 7, b.x + b.w - 4, b.y + b.h * .62, dark, .7, surface);
      for (const [x, y] of [[.14, .11], [.82, .11], [.2, .62], [.72, .62]]) rivet(b.x + b.w * x, b.y + b.h * y, edge, surface);
    } else if (layer === 'plateB') {
      line(box.x + 1, box.y + 1, box.x + box.w - 2, box.y + 1, steel, .7, hard);
    } else if (layer === 'plateC' || (surface === 'meditation' && layer === 'upper')) {
      const b = bounds(hard) ?? box;
      line(b.x + b.w * .43, b.y + 1, b.x + b.w * .43, b.y + b.h * .43, steel, .72, hard);
      line(b.x + b.w * .27, b.y + b.h * .43, b.x + b.w * .66, b.y + b.h * .43, steel, .68, hard);
      line(b.x + b.w * .7, b.y + b.h * .28, b.x + b.w * .7, b.y + b.h * .62, dark, .6, hard);
      for (const x of [.1, .84]) {
        line(b.x + b.w * (x - .08), b.y + b.h * .82, b.x + b.w * (x + .09), b.y + b.h * .82, steel, .64, hard);
        if (look >= 1) rivet(b.x + b.w * x, b.y + b.h * .92, look >= 2 ? brass : steel);
      }
    } else {
      const b = box;
      const x = (n: number) => b.x + b.w * n, y = (n: number) => b.y + b.h * n;
      line(x(.09), y(.12), x(.09), y(.48), steel, .68, hard);
      line(x(.65), y(.1), x(.91), y(.32), steel, .62, hard);
      line(x(.65), y(.15), x(.85), y(.34), dark, .62, hard);
      for (const xx of [.22, .45]) {
        line(x(xx), y(.71), x(xx), y(.94), steel, .65, hard);
        line(x(xx - .07), y(.79), x(xx + .08), y(.79), dark, .64, hard);
        if (look >= 2) rivet(x(xx - .03), y(.69));
      }
      line(x(.24), y(.08), x(.24), y(.42), brass, look >= 2 ? .64 : .34, cloth);
      line(x(.51), y(.08), x(.51), y(.42), dark, .63, cloth);
      line(x(.1), y(.51), x(.58), y(.51), steel, .6, hard);
    }
  } else if (classId === 'spellwright') {
    if (piece === 'weapon' || piece === 'offhand' || piece === 'book') {
      const b = bounds(['leather', 'glass', 'gold']) ?? box;
      const covers: ActorMaterial[] = ['leather', 'glass', 'gold'];
      line(b.x + 1, b.y + 1, b.x + 1, b.y + b.h - 2, brass, .72, covers);
      line(b.x + 2, b.y + b.h - 2, b.x + b.w - 2, b.y + b.h - 2, brass, .7, covers);
      line(b.x + b.w - 2, b.y + 2, b.x + b.w - 2, b.y + b.h - 3, dark, .7, covers);
      add(b.x + b.w * .65, b.y + b.h * .45, Math.max(2, b.w * .18), 1, steel, .72, covers);
      if (look >= 2 && b.w >= 14 && b.h >= 10) rune(b.x + b.w * .35, b.y + b.h * .22, relic ? brass : '#82b9d1', covers);
    } else if (piece === 'head' || (surface === 'meditation' && layer === 'upper')) {
      const b = bounds(cloth) ?? box;
      line(b.x + b.w * .39, b.y + b.h * .09, b.x + b.w * .27, b.y + b.h * .53, thread, .58, cloth);
      line(b.x + b.w * .17, b.y + b.h * .66, b.x + b.w * .85, b.y + b.h * .66, thread, .45, cloth);
    } else {
      const b = bounds(cloth) ?? box;
      const x = (n: number) => b.x + b.w * n, y = (n: number) => b.y + b.h * n;
      line(x(.18), y(.1), x(.34), y(.31), look >= 2 ? brass : thread, .64, cloth);
      line(x(.64), y(.1), x(.52), y(.31), look >= 2 ? brass : thread, .64, cloth);
      line(x(.3), y(.45), x(.17), y(.91), thread, .57, cloth);
      line(x(.61), y(.45), x(.76), y(.91), dark, .64, cloth);
      line(x(.15), y(.93), x(.79), y(.93), brass, look >= 2 ? .61 : .32, cloth);
      if (look >= 1) rune(x(.21), y(.62), thread);
      if (look >= 2) rune(x(.65), y(.68), relic ? brass : '#82b9d1');
      if (look >= 3) rune(x(.16), y(.31), thread);
    }
  } else {
    const b = bounds(['leather']) ?? box, leather: ActorMaterial[] = ['leather'];
    line(b.x + b.w * .3, b.y + b.h * .2, b.x + b.w * .6, b.y + b.h * .58, brass, .57, leather);
    for (const x of [.24, .73]) line(b.x + b.w * x, b.y + b.h * .55, b.x + b.w * x, b.y + b.h * .87, x < .5 ? thread : dark, .58, leather);
    for (const [x, y] of [[.3, .32], [.56, .54], [.22, .74], [.73, .74]]) rivet(b.x + b.w * x, b.y + b.h * y, steel, leather);
  }
  return marks;
}
