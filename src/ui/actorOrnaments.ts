/** Deliberate actor construction marks, clipped to native opaque material cells; no new silhouette, light color or runtime motion. */
import type { ActorMaterial, ActorMaterials } from './actorMaterials';
import type { Grid, Layers } from './pixel';

export interface ActorMark {
  x: number;
  y: number;
  w?: number;
  h?: number;
  color: string;
  /** Share of the mark color; the cell's material shade remains underneath. Defaults to .65. */
  amount?: number;
  materials?: readonly ActorMaterial[];
}

const snap = (n: number) => Math.round(n * 2) / 2;

/** Half-cell rectangles inherit the native mask and skip ink, emitted light and translucent fringe cells. */
export function ornamentLayers(grid: Grid, roles: ActorMaterials, marks: readonly ActorMark[]): Layers {
  if (!marks.length || !grid.length) return [];
  const width = Math.max(...grid.map(row => row.length));
  const detail: (string | null)[][] = Array.from({ length: grid.length * 2 }, () => Array(width * 2).fill(null));
  for (const mark of marks) {
    const color = /^#([0-9a-f]{6})$/i.exec(mark.color);
    if (!color) continue;
    // Each cell colour is mixed with the mark's once.
    const mixed = new Map<string, string | null>();
    const x0 = Math.max(0, snap(mark.x)), y0 = Math.max(0, snap(mark.y));
    const x1 = Math.min(width, snap(mark.x + (mark.w ?? .5))), y1 = Math.min(grid.length, snap(mark.y + (mark.h ?? .5)));
    const amount = Math.max(0, Math.min(1, mark.amount ?? .65));
    for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) {
      const cell = grid[y]?.[x], role = roles[y]?.[x];
      if (!cell || role === 'ink' || role === 'emissive' || (mark.materials && !mark.materials.includes(role!))) continue;
      let fill = mixed.get(cell);
      if (fill === undefined) {
        const from = /^#([0-9a-f]{6})(ff)?$/i.exec(cell);
        fill = from && '#' + [0, 2, 4].map(i => {
          const a = parseInt(from[1].slice(i, i + 2), 16), b = parseInt(color[1].slice(i, i + 2), 16);
          return Math.max(0, Math.min(255, Math.round((a * (1 - amount) + b * amount) / 3) * 3)).toString(16).padStart(2, '0');
        }).join('');
        mixed.set(cell, fill);
      }
      if (!fill) continue;
      const xx = Math.max(x, x0), yy = Math.max(y, y0), w = Math.min(x + 1, x1) - xx, h = Math.min(y + 1, y1) - yy;
      if (w <= 0 || h <= 0) continue;
      // Last authored mark wins. Each half-cell is emitted once, so an undercut plus its bright edge adds no overdraw.
      for (let dy = yy * 2; dy < (yy + h) * 2; dy++) for (let dx = xx * 2; dx < (xx + w) * 2; dx++) detail[dy][dx] = fill;
    }
  }
  const layers = new Map<string, string[]>();
  for (let y = 0; y < detail.length; y++) {
    const row = detail[y];
    for (let x = 0; x < row.length;) {
      const color = row[x];
      if (!color) { x++; continue; }
      let end = x + 1;
      while (end < row.length && row[end] === color) end++;
      const paths = layers.get(color) ?? [], w = (end - x) / 2;
      paths.push(`M${x / 2} ${y / 2}h${w}v0.5h-${w}z`);
      layers.set(color, paths); x = end;
    }
  }
  return [...layers].map(([color, paths]) => [color, paths.join('')]);
}
