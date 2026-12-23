/**
 * Turns low-resolution pixel art into smoother, double-resolution art:
 * rasterise the layers, upscale with the Scale2x rule, add rim shading and a
 * dark outline, then emit compact SVG path data per colour.
 */

export type Layers = [string, string][];
export type Cell = string | null;
export type Grid = Cell[][];

const OUTLINE = '#0b0a14';

function rasterize(size: number, layers: Layers): Grid {
  const grid: Grid = Array.from({ length: size }, () => Array<Cell>(size).fill(null));
  const seg = /M(\d+) (\d+)h(\d+)v(\d+)h-\d+z/g;
  for (const [fill, d] of layers) {
    for (const m of d.matchAll(seg)) {
      const x = +m[1];
      const y = +m[2];
      for (let yy = y; yy < y + +m[4] && yy < size; yy++) {
        for (let xx = x; xx < x + +m[3] && xx < size; xx++) grid[yy][xx] = fill;
      }
    }
  }
  return grid;
}

/** Scale2x / EPX: doubles the grid and rounds off stair-stepped diagonals. */
function scale2x(src: Grid): Grid {
  const n = src.length;
  const at = (x: number, y: number): Cell => (x < 0 || y < 0 || x >= n || y >= n ? null : src[y][x]);
  const out: Grid = Array.from({ length: n * 2 }, () => Array<Cell>(n * 2).fill(null));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = src[y][x];
      const a = at(x, y - 1);
      const b = at(x + 1, y);
      const c = at(x - 1, y);
      const d = at(x, y + 1);
      out[y * 2][x * 2] = c === a && c !== d && a !== b ? a : p;
      out[y * 2][x * 2 + 1] = a === b && a !== c && b !== d ? b : p;
      out[y * 2 + 1][x * 2] = d === c && d !== b && c !== a ? c : p;
      out[y * 2 + 1][x * 2 + 1] = b === d && b !== a && d !== c ? d : p;
    }
  }
  return out;
}

function mix(hex: string, toward: number, amount: number): string {
  const v = parseInt(hex.slice(1), 16);
  const ch = (shift: number) => {
    const c = (v >> shift) & 255;
    return Math.round(c + (toward - c) * amount);
  };
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

/** Light from the top-left: brighten top/left silhouette edges, darken bottom/right ones. */
function shade(grid: Grid): Grid {
  const n = grid.length;
  const empty = (x: number, y: number) => x < 0 || y < 0 || x >= n || y >= n || grid[y][x] === null;
  return grid.map((row, y) =>
    row.map((cell, x) => {
      if (cell === null) return null;
      if (empty(x, y + 1) || empty(x + 1, y)) return mix(cell, 0, 0.24);
      if (empty(x, y - 1) || empty(x - 1, y)) return mix(cell, 255, 0.16);
      return cell;
    }),
  );
}

/** Pad by one cell and trace the silhouette in a dark outline colour. */
function outline(grid: Grid): Grid {
  const n = grid.length;
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && grid[y][x] !== null;
  const out: Grid = Array.from({ length: n + 2 }, () => Array<Cell>(n + 2).fill(null));
  for (let y = -1; y <= n; y++) {
    for (let x = -1; x <= n; x++) {
      if (filled(x, y)) out[y + 1][x + 1] = grid[y][x];
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) out[y + 1][x + 1] = OUTLINE;
    }
  }
  return out;
}

/** Merge equal-colour cells into rectangles and write them as path data, offset by (ox, oy). */
function toPaths(grid: Grid, ox: number, oy: number): Layers {
  type Rect = { x: number; y: number; w: number; h: number };
  const byColor = new Map<string, Rect[]>();
  const open = new Map<string, Rect>();
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    const seen = new Set<string>();
    for (let x = 0; x < row.length; ) {
      const color = row[x];
      if (color === null) {
        x++;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] === color) end++;
      const key = `${color}|${x}|${end - x}`;
      const above = open.get(key);
      if (above && above.y + above.h === y) above.h++;
      else {
        const rect = { x, y, w: end - x, h: 1 };
        open.set(key, rect);
        if (!byColor.has(color)) byColor.set(color, []);
        byColor.get(color)!.push(rect);
      }
      seen.add(key);
      x = end;
    }
    for (const key of [...open.keys()]) if (!seen.has(key)) open.delete(key);
  }
  const out: Layers = [];
  // Outline first so every other colour paints over its edge.
  const colors = [...byColor.keys()].sort((a, b) => (a === OUTLINE ? -1 : b === OUTLINE ? 1 : 0));
  for (const color of colors) {
    const d = byColor
      .get(color)!
      .map((r) => `M${r.x + ox} ${r.y + oy}h${r.w}v${r.h}h-${r.w}z`)
      .join('');
    out.push([color, d]);
  }
  return out;
}

export interface Refined {
  /** Grid size of the refined art (twice the source). The outline spills one cell outside it. */
  size: number;
  layers: Layers;
}

/** Build the double-resolution version of a sprite. `flat` skips shading and the outline. */
export function refine(size: number, layers: Layers, flat = false): Refined {
  const doubled = scale2x(rasterize(size, layers));
  if (flat) return { size: size * 2, layers: toPaths(doubled, 0, 0) };
  return { size: size * 2, layers: toPaths(outline(shade(doubled)), -1, -1) };
}

/* ------------------------------------------------------------------ */
/* Art that is drawn at its final resolution (the Lantern-lit figures)  */
/* ------------------------------------------------------------------ */

/**
 * Read art written as rows of palette keys, one character per pixel and '.'
 * for empty. Short rows are padded on the right, missing rows at the bottom.
 */
export function fromRows(size: number, rows: string[], palette: Record<string, string>): Grid {
  const grid: Grid = Array.from({ length: size }, () => Array<Cell>(size).fill(null));
  rows.slice(0, size).forEach((row, y) => {
    for (let x = 0; x < row.length && x < size; x++) {
      const key = row[x];
      if (key !== '.' && key !== ' ') grid[y][x] = palette[key] ?? null;
    }
  });
  return grid;
}

/** The colours a light paints on the edge it catches. */
export interface Rim {
  side: string;
  top: string;
}

/**
 * Rim light from the upper left. Only the outer silhouette catches it: the
 * first filled cell of each row takes the `side` colour, the first of each
 * column the dimmer `top` colour. Cells in a `keep` colour are left alone.
 * The silhouette is `whole`'s, when the grid is only a part of something.
 */
export function rimLight(grid: Grid, rim: Rim, keep: Set<string>, whole: Grid = grid): Grid {
  const firstX = whole.map((row) => row.findIndex((c) => c !== null));
  const firstY = whole[0].map((_, x) => whole.findIndex((row) => row[x] !== null));
  return grid.map((row, y) =>
    row.map((cell, x) => {
      if (cell === null || keep.has(cell)) return cell;
      if (firstX[y] === x) return rim.side;
      if (firstY[x] === y) return rim.top;
      return cell;
    }),
  );
}

/** Path data for a grid exactly as drawn: no upscaling, shading or outline. */
export function plainLayers(grid: Grid): Layers {
  return toPaths(grid, 0, 0);
}
