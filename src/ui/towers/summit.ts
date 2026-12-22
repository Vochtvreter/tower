/**
 * The Unsealed, the final boss, as a Lantern-lit figure: the Eclipse's dead
 * sun gone the colour of the Blood Moon, with one pale eye and the five
 * broken seals of the towers turning about it. And the Unsealed Reborn, the
 * Blood Moon's final boss (docs/specs/blood-final.md): a figure of its own on
 * a bigger grid, painted here by rule, which keeps the old one's cold eye,
 * its hands of shadow (now four), its dead disk (its rim broken to teeth) and the five
 * seals (now worn as a crown).
 */

import type { Rim } from '../pixel';
import type { Figure } from '../lanternKit';
import { NEEDLE_FIGURES } from './needle';

/** A red light catches its edges: the moon it is about to stain. */
const BLOODLIGHT: Rim = { side: '#ff9a8a', top: '#a03a48' };

/** The Eclipse's glass and starlight, turned to cinder and blood; then the eye's own cold light and the five seals. */
const UNSEALED_PALETTE: Record<string, string> = {
  '1': '#140a10',
  '2': '#24121c',
  '3': '#3a1c2a',
  '4': '#5a2c3c',
  v: '#5a1020',
  V: '#d8343f',
  x: '#ff7a3c',
  M: '#ff5d4a',
  i: '#ffd0b0',
  w: '#fff0e0',
  E: '#3fe0c5',
  F: '#b8fff0',
  // One seal for each tower's point: the Spire, the Fangs, the Beacon, the Ziggurat, the Needle.
  a: '#ffb84a',
  g: '#9af08a',
  f: '#6c9bf0',
  H: '#ffe9a8',
  I: '#c08bff',
};

/** The eye keeps a cold light of its own in all that red. */
const EYE_KEYS: Record<string, string> = { i: 'F', w: 'W', x: 'E' };

/** The five seals, each a small shard, set evenly on a ring about the disk's middle (24, 20.5 on the 48 grid). */
function seals(): string[] {
  const grid = Array.from({ length: 48 }, () => Array<string>(48).fill('.'));
  ['a', 'g', 'f', 'H', 'I'].forEach((key, i) => {
    const turn = (-90 + i * 72) * (Math.PI / 180);
    const x = Math.round(24 + 19 * Math.cos(turn));
    const y = Math.round(20.5 + 18 * Math.sin(turn));
    for (const [dx, dy] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]) if (grid[y + dy]?.[x + dx]) grid[y + dy][x + dx] = key;
    grid[y][x] = 'W';
  });
  return grid.map((row) => row.join(''));
}

const eclipse = NEEDLE_FIGURES.eclipse;

/* ------------------------------------------------------------------ */
/* The Unsealed Reborn                                                  */
/* ------------------------------------------------------------------ */

/** Its grid: a third bigger than a boss's 48, and drawn at the same five design pixels to an art pixel (`FINAL_LOOKS`). */
const REBORN = 64;
/** The middle of its body and eye on that grid: right of the box's middle, so its bulk stands clear of the climber. */
const CX = 35;
const CY = 30;
/** Where the Eclipse's 48 grid sits on it, so its hands of shadow reach the same floor: the left and top margins. */
export const REBORN_HANDS: [number, number] = [11, REBORN - 48];
/** How far out and up its second pair of hands is held. */
export const REBORN_CLAWS: [number, number] = [9, -24];

type Grid = string[][];
const blank = (): Grid => Array.from({ length: REBORN }, () => Array<string>(REBORN).fill('.'));
const rowsOf = (g: Grid) => g.map((row) => row.join(''));
const put = (g: Grid, x: number, y: number, key: string) => {
  const px = Math.round(x);
  const py = Math.round(y);
  if (py >= 0 && py < REBORN && px >= 0 && px < REBORN) g[py][px] = key;
};
/** Every cell of the grid, with its distance and angle (degrees, 0 to the right, 90 down) from the body's middle. */
function each(paint: (x: number, y: number, r: number, deg: number) => string | null): Grid {
  const g = blank();
  for (let y = 0; y < REBORN; y++)
    for (let x = 0; x < REBORN; x++) {
      const dx = x - CX;
      const dy = y - CY;
      const key = paint(x, y, Math.hypot(dx, dy), ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
      if (key) g[y][x] = key;
    }
  return g;
}

/** The blaze behind it: a ragged crown of red fire, taller above than below. */
function rebornCorona(): string[] {
  return rowsOf(
    each((_x, _y, r, deg) => {
      const a = (deg * Math.PI) / 180;
      const up = Math.max(0, -Math.sin(a));
      const reach = 22.5 + 5 * Math.abs(Math.sin(4.5 * a + 0.6)) + 2.5 * Math.sin(11 * a + 1) + 4 * up * up * up;
      const t = r / reach;
      if (t >= 1 || r < 10) return null;
      return t > 0.92 ? 'v' : t > 0.8 ? 'V' : t > 0.66 ? 'M' : t > 0.56 ? 'x' : 'i';
    }),
  );
}

/** Two horns swept up and out from its brow. */
function rebornHorns(): string[] {
  const g = blank();
  for (const side of [-1, 1]) {
    const from: [number, number] = [CX + side * 9, CY - 11];
    const bend: [number, number] = [CX + side * 28, CY - 13];
    const tip: [number, number] = [CX + side * 20, CY - 29];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const x = (1 - t) * (1 - t) * from[0] + 2 * t * (1 - t) * bend[0] + t * t * tip[0];
      const y = (1 - t) * (1 - t) * from[1] + 2 * t * (1 - t) * bend[1] + t * t * tip[1];
      const w = 4 * (1 - t) + 0.6;
      for (let dy = -5; dy <= 5; dy++)
        for (let dx = -5; dx <= 5; dx++) {
          if (Math.hypot(dx, dy) > w) continue;
          // The inner curve catches the blaze, the outer is in shadow, and the horn is ridged along its length.
          const inner = dx * -side + dy * -0.4;
          put(g, x + dx, y + dy, i % 14 < 2 && w > 1.4 ? '1' : inner > w * 0.45 ? '4' : inner < -w * 0.45 ? '1' : '3');
        }
    }
  }
  return rowsOf(g);
}

/** Its body: a black disk split by burning cracks, with a socket for the eye and a grin of light under it. */
function rebornCore(): string[] {
  const cracks = [28, 152, 200, 255, 340];
  const g = each((x, y, r, deg) => {
    // The dead disk it used to be, its rim broken to teeth.
    const rim = 14.2 + (Math.floor(deg / 15) % 2 ? 1.3 : -0.4);
    if (r > rim) return null;
    const dx = x - CX;
    const dy = y - CY;
    // The socket: a rim of ember round the eye.
    if (Math.abs(dy) <= 9.5 && Math.abs(dx) <= 5.6 * Math.sqrt(Math.max(0, 1 - (dy / 9.6) ** 2))) return 'v';
    for (const c of cracks) {
      const off = ((deg - c + 540) % 360) - 180;
      if (r > 7 && Math.abs(off * (r / 57.3) - 0.8 * Math.sin(r * 0.9 + c)) < 0.55) return r > 12 ? 'M' : 'x';
    }
    const lit = -dx * 0.6 - dy;
    return r > rim - 1 ? (lit > 2 ? '4' : '1') : lit > 8 ? '3' : lit < -7 ? '1' : '2';
  });
  // The grin: a curve of light turned up at its ends, with teeth above and below.
  for (let dx = -8; dx <= 8; dx++) {
    const y = CY + 11.5 - (dx * dx) / 18;
    if (Math.hypot(dx, y - CY) > 13.2) continue;
    put(g, CX + dx, y, 'x');
    put(g, CX + dx, y + (dx % 2 === 0 ? -1 : 1), dx % 2 === 0 ? 'i' : 'M');
  }
  return rowsOf(g);
}

/** The eye it kept: the same cold light, grown tall and slit like a cat's. */
function rebornEye(): string[] {
  return rowsOf(
    each((x, y) => {
      const dx = x - CX;
      const dy = y - CY;
      if (Math.abs(dy) > 8.4) return null;
      const w = 4.6 * Math.sqrt(1 - (dy / 8.5) ** 2);
      if (Math.abs(dx) > w) return null;
      if (dx === -2 && dy === -4) return 'W';
      if (Math.abs(dx) <= (Math.abs(dy) < 5 ? 1 : 0) && Math.abs(dy) < 7) return '1';
      return Math.abs(dx) > w - 1.1 ? 'E' : 'F';
    }),
  );
}

/** The five seals, no longer loose about it: set in its brow as a crown, the Needle's in the middle. */
function rebornSeals(): string[] {
  const g = blank();
  ['a', 'g', 'I', 'f', 'H'].forEach((key, i) => {
    const turn = (-150 + i * 30) * (Math.PI / 180);
    const x = Math.round(CX + 17.5 * Math.cos(turn));
    const y = Math.round(CY + 17.5 * Math.sin(turn));
    const tall = i === 2 ? 3 : 2;
    for (let d = -tall; d <= tall; d++) put(g, x, y + d, key);
    for (const d of [-1, 1]) put(g, x + d, y, key);
    put(g, x, y, 'W');
  });
  return rowsOf(g);
}

/** One of the Eclipse's hands of shadow on the Reborn's grid: where they were, or as a second pair. */
function rebornHand(name: string, raised: boolean): string[] {
  const rows = eclipse.parts.find(([part]) => part === name)![1];
  const g = blank();
  const [left, top] = REBORN_HANDS;
  // The second pair is the first again, held higher and wider: the back one to the right, the front one to the left.
  const [out, up] = raised ? REBORN_CLAWS : [0, 0];
  const side = name === 'HandBack' ? 1 : -1;
  rows.forEach((row, y) =>
    [...row].forEach((key, x) => {
      if (key !== '.') put(g, left + x + side * out, top + y + up, key);
    }),
  );
  return rowsOf(g);
}

/** A part painted by rule the first time it is drawn, not at every start: this figure waits at the end of the second act. */
function painted(name: string, paint: () => string[]): [name: string, rows: string[]] {
  let rows: string[] | undefined;
  return Object.defineProperty([name, []] as [string, string[]], 1, { get: () => (rows ??= paint()) });
}

/** The Unsealed and the Unsealed Reborn. They are no tower's monsters: only a summit's fight wears one (`finalOf`). */
export const SUMMIT_FIGURES: Record<string, Figure> = {
  reborn: {
    size: REBORN,
    iconTop: 10,
    rim: BLOODLIGHT,
    palette: { ...eclipse.palette, ...UNSEALED_PALETTE },
    glowKeys: `${eclipse.glowKeys ?? ''}EFagfHI`,
    glow: ['Corona', 'Eye', 'Seals'],
    parts: [
      painted('Corona', rebornCorona),
      painted('ClawBack', () => rebornHand('HandBack', true)),
      painted('HandBack', () => rebornHand('HandBack', false)),
      painted('Horns', rebornHorns),
      painted('Core', rebornCore),
      painted('Eye', rebornEye),
      painted('ClawFront', () => rebornHand('HandFront', true)),
      painted('HandFront', () => rebornHand('HandFront', false)),
      painted('Seals', rebornSeals),
    ],
  },
  unsealed: {
    ...eclipse,
    rim: BLOODLIGHT,
    palette: { ...eclipse.palette, ...UNSEALED_PALETTE },
    glowKeys: `${eclipse.glowKeys ?? ''}EFagfHI`,
    glow: [...(eclipse.glow ?? []), 'Seals'],
    parts: [
      ...eclipse.parts.map(([name, rows]): [string, string[]] => (name === 'Eye' ? [name, rows.map((row) => row.replace(/[iwx]/g, (k) => EYE_KEYS[k]))] : [name, rows])),
      ['Seals', seals()],
    ],
  },
};
