/** Material art for every monster, composed from the original rig parts without moving a pixel or a joint. */
import { LANTERN, MONSTER_PARTS, monsterFigure } from './lantern';
import { GLOW, PALETTE } from './lanternKit';
import { plainLayers } from './pixel';
import { finishGrid, materialDetailLayers } from './actorMaterials';
import { monsterOrnaments } from './monsterOrnaments';
import type { LanternArt } from './lantern';
import type { Grid } from './pixel';
import type { Figure } from './lanternKit';
import type { ActorFinish, ActorMaterial, ActorMaterials } from './actorMaterials';

interface MonsterMaterialProfile {
  body: ActorMaterial;
  parts?: Record<string, ActorMaterial>;
  keys?: Record<string, ActorMaterial>;
}

/** Materials follow the authored creature and part, rather than treating every gray or purple pixel as metal. */
export const MONSTER_MATERIALS: Record<string, MonsterMaterialProfile> = {
  slime: { body: 'slime', parts: { Face: 'emissive' } },
  bat: { body: 'leather', parts: { WingL: 'skin', WingR: 'skin' } },
  bones: { body: 'bone', parts: { Weapon: 'metal' } },
  wraith: { body: 'spectral', parts: { Lantern: 'metal' } },
  warden: { body: 'stone', parts: { Runes: 'emissive', Bell: 'gold' } },
  spider: { body: 'chitin' },
  serpent: { body: 'skin', parts: { Coil: 'chitin' } },
  gargoyle: { body: 'stone' },
  matriarch: { body: 'chitin', parts: { Crown: 'bone' } },
  crab: { body: 'chitin', keys: { x: 'stone' } },
  jelly: { body: 'slime', parts: { Tentacles: 'spectral', Sparks: 'emissive' } },
  drowned: { body: 'cloth', parts: { Anchor: 'metal', Drip: 'slime' }, keys: { i: 'skin', x: 'bone' } },
  keeper: { body: 'cloth', parts: { ArmBack: 'skin', ArmFront: 'skin', Head: 'skin', Lamp: 'gold' }, keys: { x: 'bone', i: 'skin' } },
  scarab: { body: 'chitin', parts: { Wing: 'glass', Feelers: 'gold' }, keys: { x: 'gold', g: 'gold' } },
  mummy: { body: 'cloth', parts: { Head: 'bone', Chain: 'gold' }, keys: { x: 'gold', g: 'gold' } },
  priest: { body: 'cloth', parts: { Disk: 'glass', Staff: 'gold' }, keys: { x: 'gold', g: 'gold' } },
  king: { body: 'cloth', parts: { Halo: 'emissive', Chains: 'gold', ArmL: 'bone', ArmR: 'bone' }, keys: { x: 'gold', g: 'gold' } },
  glass: { body: 'glass', parts: { Core: 'spectral' } },
  eye: { body: 'glass', parts: { Tendrils: 'spectral', Iris: 'emissive' } },
  herald: { body: 'cloth', parts: { Head: 'bone', Blade: 'metal', Stars: 'emissive' } },
  eclipse: { body: 'glass', parts: { Corona: 'emissive', Eye: 'emissive', HandBack: 'spectral', HandFront: 'spectral' } },
  reborn: { body: 'glass', parts: { Corona: 'emissive', Eye: 'emissive', Seals: 'emissive', Horns: 'bone', ClawBack: 'metal', ClawFront: 'metal', HandBack: 'spectral', HandFront: 'spectral' } },
  unsealed: { body: 'glass', parts: { Corona: 'emissive', Eye: 'emissive', Seals: 'emissive', HandBack: 'spectral', HandFront: 'spectral' } },
};

type Identity = { type: string; part?: string; icon?: boolean; moon?: boolean };
const identities = new Map<string, Identity>();
for (const [type, parts] of Object.entries(MONSTER_PARTS)) {
  identities.set(type, { type });
  if (monsterFigure(type)!.size > 32) identities.set(`${type}Icon`, { type, icon: true });
  for (const part of parts) {
    identities.set(`${type}${part}`, { type, part });
    identities.set(`${type}${part}~moon`, { type, part, moon: true });
  }
}

const RECT = /M(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)h(\d+(?:\.\d+)?)v(\d+(?:\.\d+)?)h-\d+(?:\.\d+)?z/g;
function raster(art: LanternArt): Grid {
  const grid: Grid = Array.from({ length: art.size }, () => Array<string | null>(art.size).fill(null));
  for (const [fill, path] of art.layers) for (const m of path.matchAll(RECT)) {
    for (let y = Math.max(0, +m[2]); y < Math.min(art.size, +m[2] + +m[4]); y++) {
      for (let x = Math.max(0, +m[1]); x < Math.min(art.size, +m[1] + +m[3]); x++) grid[y][x] = fill;
    }
  }
  return grid;
}

function materialsOf(type: string, part: string, grid: Grid, fig: Figure): ActorMaterials {
  const profile = MONSTER_MATERIALS[type];
  const rows = fig.parts.find(([name]) => name === part)![1];
  const palette = { ...PALETTE, ...fig.palette };
  // Keep the native torch rim and light colors exact: Moon tone can still recognize every original emissive color.
  const emissive = new Set([...GLOW, ...[...(fig.glowKeys ?? '')].map(k => palette[k]), fig.rim.side, fig.rim.top, '#ff3446']);
  const ink = new Set(['#0d0b18', '#1b1832', '#2a0a14']);
  return grid.map((row, y) => row.map((cell, x) => {
    if (!cell) return null;
    if (ink.has(cell)) return 'ink';
    if (emissive.has(cell) || fig.glow?.includes(part)) return 'emissive';
    const key = rows[y]?.[x];
    return profile.keys?.[key ?? ''] ?? profile.parts?.[part] ?? profile.body;
  }));
}

const cache = new Map<string, LanternArt>();
const seedOf = (type: string) => [...type].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % 97;

/** Preserve the finer material paths when the Codex takes a boss's native head-and-shoulders crop. */
function cropLayers(art: LanternArt, left: number, top: number): LanternArt['layers'] {
  return art.layers.flatMap(([fill, source]) => {
    const paths: string[] = [];
    for (const m of source.matchAll(RECT)) {
      const x0 = Math.max(left, +m[1]), y0 = Math.max(top, +m[2]);
      const x1 = Math.min(left + 32, +m[1] + +m[3]), y1 = Math.min(top + 32, +m[2] + +m[4]);
      if (x1 > x0 && y1 > y0) paths.push(`M${x0 - left} ${y0 - top}h${x1 - x0}v${y1 - y0}h-${x1 - x0}z`);
    }
    return paths.length ? [[fill, paths.join('')] as [string, string]] : [];
  });
}

/** Both optional looks use the same size, alpha mask, part ordering and bounding boxes as native art. */
export function monsterRefinement(name: string, finish: ActorFinish): LanternArt | undefined {
  const identity = identities.get(name);
  if (!identity) return undefined;
  const key = `${finish}:${name}`, known = cache.get(key);
  if (known) return known;
  const { type, part, moon, icon } = identity, fig = monsterFigure(type)!;
  let art: LanternArt;
  if (part) {
    const source = LANTERN[`${type}${part}${moon ? '~moon' : ''}`];
    const grid = raster(source);
    const roles = materialsOf(type, part, grid, fig), options = { seed: seedOf(type) };
    const finished = finishGrid(grid, roles, finish, options);
    art = { size: source.size, layers: [...plainLayers(finished), ...materialDetailLayers(finished, roles, finish, options), ...monsterOrnaments(type, part, finished, roles, finish, !!moon)] };
  } else {
    const parts = MONSTER_PARTS[type].map(p => monsterRefinement(`${type}${p}`, finish)!);
    if (icon) {
      const left = (fig.size - 32) / 2, top = fig.iconTop ?? 0;
      art = { size: 32, layers: parts.flatMap(p => cropLayers(p, left, top)) };
    } else art = { size: fig.size, layers: parts.flatMap(p => p.layers) };
  }
  cache.set(key, art);
  return art;
}
