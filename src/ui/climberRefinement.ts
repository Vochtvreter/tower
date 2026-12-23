/** Native climber materials from the existing gear keys and masks; Enhanced graphics selects the approved Forged finish. */
import { CLIMBER_ART_PARTS, LOOKS, climberPartSource, lookPart, partLight } from './lantern';
import type { LanternArt } from './lantern';
import { castColour } from './moonCast';
import { fromRows, plainLayers } from './pixel';
import type { Grid } from './pixel';
import { finishGrid, materialDetailLayers } from './actorMaterials';
import { ornamentLayers } from './actorOrnaments';
import { climberOrnaments } from './climberOrnaments';
import type { ActorFinish, ActorMaterial, ActorMaterials } from './actorMaterials';
import type { ClassId, Piece } from '../game/types';

const INK = new Set(['K', 'k']);
const cache = new Map<string, LanternArt>();
const hash = (name: string) => [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Material follows the authored key and equipment, so a plain wooden shield never turns into gilded steel. */
export function climberMaterial(part: string, key: string, look?: number, x = 0, y = 0): ActorMaterial | null {
  if (key === '.') return null;
  if (INK.has(key)) return 'ink';
  if (part === 'spellwrightSpark') return 'emissive';
  if (part === 'knightBody' || part === 'knightArm') {
    if ('rRfF'.includes(key)) return 'cloth';
    if (key === 'z' || (key === 'y' && y < 10)) return 'emissive';
    return 'oyUu'.includes(key) ? 'gold' : 'metal';
  }
  if (part === 'knightSword') {
    if (key === 'z') return 'emissive';
    if (y <= 14) return look === 4 ? 'glass' : 'metal';
    if ('oyUu'.includes(key)) return look === 0 || look === 1 ? 'metal' : 'gold';
    return y >= 16 && y <= 18 ? 'leather' : 'metal';
  }
  if (part === 'knightShield') {
    if ('678'.includes(key)) return 'wood';
    if ('oUyzu'.includes(key)) return key === 'z' ? 'emissive' : 'gold';
    if ('nN'.includes(key) && look === 4) return 'stone';
    return 'metal';
  }
  if (part === 'spellwrightBody') {
    if ('tT'.includes(key)) return 'emissive';
    if ('oyUu'.includes(key)) return 'gold';
    if ('nN'.includes(key)) return 'cloth';
    return 'cloth';
  }
  if (part === 'spellwrightBook') {
    if ('tTbp'.includes(key) && y >= 16 && y <= 18) return 'emissive';
    if ('cC'.includes(key)) return 'bone';
    if ('oyU'.includes(key) && y <= 16) return 'gold';
    if ('tTp'.includes(key) && y >= 21) return 'cloth';
    return 'leather';
  }
  if (part === 'spellwrightTome') {
    if ('zTgWj'.includes(key) && x === 9) return 'emissive';
    if ('oy'.includes(key) || (key === 'U' && (look ?? 2) >= 2)) return 'gold';
    return (look ?? 2) >= 3 ? 'glass' : 'leather';
  }
  if (part === 'hunterBody' || part === 'hunterArm') {
    if ('rR'.includes(key)) return 'cloth';
    if (key === 'y' && y < 10) return 'emissive';
    if ('oL'.includes(key)) return 'metal';
    if ('Uu'.includes(key)) return 'leather';
    return 'leather';
  }
  if (part === 'hunterCross') {
    if (y === 13 && x >= 7) return 'leather';
    if (key === 'z' || key === 'W') return 'emissive';
    return look === 0 ? 'wood' : 'gold';
  }
  if (part === 'hunterBow') {
    if (key === 'c') return 'bone';
    if (key === 'z') return 'emissive';
    if (y === 13 && x <= 29) return (look ?? 1) >= 3 ? 'metal' : 'wood';
    return look === 0 ? 'wood' : 'metal';
  }
  if (part === 'clownHead') {
    // A rubber nose under greasepaint; his eyes, his grin and his curls stay as they are painted.
    if (y >= 7 && y <= 11 && x >= 14 && x <= 18 && 'zrRW'.includes(key)) return 'slime';
    return 'fFcD'.includes(key) ? 'skin' : 'plain';
  }
  if (part === 'clownBody') {
    if (y < 16 && 'fF'.includes(key)) return 'skin';
    return y >= 27 && !'WnNGoU'.includes(key) ? 'leather' : 'cloth';
  }
  if (part === 'clownArm') return 'cloth';
  if (part === 'clownHat') return 'LN'.includes(key) ? 'metal' : 'WYez'.includes(key) && x >= 20 ? 'plain' : 'cloth';
  if (part === 'clownHorn') {
    if (y >= 13 && y <= 15 && 'WnN'.includes(key)) return 'cloth';
    if (y >= 16) return 'slime';
    return look === 0 ? 'metal' : look === 4 ? 'glass' : 'gold';
  }
  if (part === 'clownMallet') {
    if ('nN'.includes(key) && y >= 21 && y <= 22) return 'cloth';
    if (y > 6) return look === 4 ? 'metal' : 'wood';
    if (look === 0) return 'wood';
    if (look === 3) return 'zrR'.includes(key) ? 'glass' : 'gold';
    if (look === 4) return key === 'y' ? 'emissive' : 'glass';
    return 'yYJ'.includes(key) ? 'gold' : 'slime';
  }
  return 'plain';
}

function mix(a: string, b: string, k: number): string {
  const c = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0');
  return `#${c(1)}${c(3)}${c(5)}${a.slice(7)}`;
}

/** Small deliberate construction marks: steel seams, real fasteners, book edges and coat stitching. */
function details(grid: Grid, roles: ActorMaterials, part: string, look: number | undefined, finish: ActorFinish) {
  const relic = finish === 'relic';
  const touch = (x: number, y: number, c: string, amount: number, allowed?: ActorMaterial[]) => {
    const old = grid[y]?.[x], role = roles[y]?.[x];
    if (!old || role === 'ink' || role === 'emissive' || (allowed && !allowed.includes(role!))) return;
    grid[y][x] = mix(old, c, amount);
  };
  const hi = relic ? '#c8b897' : '#f0e9dd', lo = '#151627';
  if (part === 'knightBody') {
    for (const [x, y] of [[13, 5], [14, 4], [11, 12], [19, 12], [11, 22], [17, 26]]) touch(x, y, hi, 0.3, ['metal', 'gold']);
    for (const [x, y] of [[14, 9], [17, 11], [12, 16], [18, 19], [12, 27], [18, 29]]) touch(x, y, lo, 0.3, ['metal']);
    if ((look ?? 2) >= 2) for (const [x, y] of [[10, 12], [20, 12], [11, 25], [17, 25]]) touch(x, y, relic ? '#b17752' : '#f3cd81', 0.32);
  } else if (part === 'knightSword') {
    for (const y of [5, 8, 11, 13]) touch(26, y, lo, relic ? 0.32 : 0.22, ['metal', 'glass']);
    for (const y of [2, 3]) touch(25, y, '#f3f5ff', 0.32, ['metal', 'glass']);
    touch(24, 15, hi, 0.35); touch(28, 15, lo, 0.25);
  } else if (part === 'knightShield') {
    for (const [x, y] of [[3, 13], [11, 13], [4, 20], [9, 21]]) touch(x, y, (look ?? 2) >= 2 ? '#f0c77e' : '#b2bdcc', relic ? 0.24 : 0.38);
    for (const [x, y] of [[4, 16], [4, 17], [9, 19], [8, 22]]) touch(x, y, lo, 0.18, ['wood', 'metal']);
  } else if (part === 'spellwrightBody') {
    for (const [x, y] of [[9, 17], [8, 23], [7, 27], [17, 18], [18, 25]]) touch(x, y, relic ? '#a392c8' : '#c9b9ec', 0.22, ['cloth']);
    for (const [x, y] of [[11, 20], [15, 23], [13, 27], [16, 29]]) touch(x, y, '#201337', 0.24, ['cloth']);
  } else if (part === 'spellwrightBook') {
    for (const [x, y] of [[23, 15], [25, 17], [27, 15], [29, 17]]) touch(x, y, '#ffefce', 0.18, ['bone']);
    touch(26, 19, '#352840', 0.35); touch(24, 20, hi, 0.18, ['leather']);
  } else if (part === 'hunterBody') {
    for (const y of [12, 15, 18, 21]) { touch(11, y, relic ? '#b49471' : '#bb9271', 0.23, ['leather']); touch(19, y, lo, 0.2, ['leather']); }
    touch(14, 3, hi, 0.2, ['leather']); touch(16, 16, '#ead0a1', 0.28);
  } else if (part === 'hunterBow') {
    touch(24, 13, '#d7bc91', 0.25); touch(29, 11, hi, 0.3); touch(29, 15, lo, 0.3);
  } else if (part === 'hunterCross') {
    for (const y of [7, 10, 12]) touch(6, y, hi, 0.25); touch(4, 9, lo, 0.2); touch(8, 9, hi, 0.2);
  }
}

/** Candidate pixels for one named native part; all equipment changes are applied before its canonical Moon cast. */
function partFinish(name: string, finish: ActorFinish): { grid: Grid; roles: ActorMaterials; moon: number; seed: number; part: string; look: number | undefined } | undefined {
  const match = /^(\w+?)(?:@(\d)(?:m(\d))?)?$/.exec(name);
  if (!match) return undefined;
  const part = match[1], look = match[2] === undefined ? undefined : +match[2], moon = +(match[3] ?? 0);
  if (moon > 5) return undefined;
  const source = climberPartSource(part, look);
  if (!source) return undefined;
  const base = partLight(part, fromRows(source.size, source.rows, source.palette));
  const roles = source.rows.map((row, y) => [...row].map((key, x) => climberMaterial(part, key, look, x, y)));
  const seed = hash(part) % 97;
  const result = finishGrid(base, roles, finish, { seed });
  details(result, roles, part, look, finish);
  return { grid: result, roles, moon, seed, part, look };
}

/** Native sprite lookup for Enhanced graphics; whole portraits compose the same upgraded loose parts. */
export function climberRefinement(name: string, finish: ActorFinish): LanternArt | undefined {
  const key = `${finish}:${name}`, old = cache.get(key);
  if (old) return old;
  const p = partFinish(name, finish);
  let art: LanternArt | undefined;
  if (p) {
    const layers = [...plainLayers(p.grid), ...materialDetailLayers(p.grid, p.roles, finish, { seed: p.seed }), ...ornamentLayers(p.grid, p.roles, climberOrnaments(p.part, p.look, finish))];
    art = { size: p.grid.length, layers: p.moon ? layers.map(([c, path]) => [castColour(c, p.moon), path]) : layers };
  }
  else {
    const match = /^(\w+?)(?:@(\d)(\d)(\d))?$/.exec(name);
    if (!match || !(match[1] in CLIMBER_ART_PARTS)) return undefined;
    const classId = match[1] as ClassId;
    const worn: Record<Piece, number> | null = match[2] ? { weapon: +match[2], offhand: +match[3], armor: +match[4] } : null;
    const parts = CLIMBER_ART_PARTS[classId].map(part => climberRefinement(lookPart(part, worn), finish)!);
    art = { size: 32, layers: parts.flatMap(part => part.layers) };
  }
  cache.set(key, art);
  return art;
}

/** All independent climber pieces for reproducible preview/atlas coverage; Ascended shares look 4 as in the game. */
export const CLIMBER_STUDY_PARTS = Object.values(CLIMBER_ART_PARTS).flatMap(parts => parts.flatMap(part => [part,
  // (one that shows no gear, the clown's head, has no looks)
  ...climberPartSource(part)!.piece ? [
    ...Array.from({ length: LOOKS }, (_, look) => `${part}@${look}`),
    ...Array.from({ length: 5 }, (_, moon) => `${part}@${LOOKS - 1}m${moon + 1}`),
  ] : [],
]));
