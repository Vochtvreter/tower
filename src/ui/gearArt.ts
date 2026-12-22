/**
 * The Upgrades window's pixel art as CSS backgrounds: the big climber wearing each
 * piece at its look (one layer per piece, all stepping through the same eight idle
 * frames), each piece alone at each look, and the window's nav icons.
 */

import type { ClassId, Piece } from '../game/types';
import { PIECES } from '../game/types';
import type { CSSProperties } from 'preact';
import knightSheet from './upgrades/hero-knight.png';
import spellwrightSheet from './upgrades/hero-spellwright.png';
import hunterSheet from './upgrades/hero-hunter.png';
import clownSheet from './upgrades/hero-clown.png';
import piecesSheet from './upgrades/pieces.png';
import clownPieces from './upgrades/pieces-clown.png';
import navSheet from './upgrades/nav.png';
import clownNav from './upgrades/nav-clown.png';
import { castCss } from './moonCast';
import { actorSheetUrl } from './actorSheetRegistry';

/** One frame of the big climber, in art pixels, and how many idle frames a row has. */
export const FIGURE_W = 104;
export const FIGURE_H = 124;
const FRAMES = 8;

interface FigureArt {
  sheet: string;
  /** Layers back to front: the row name, and the piece whose look picks the row (null for a part that never changes). */
  layers: [name: string, piece: Piece | null][];
  /** The sheet's rows, as `<layer>:<look>`. */
  rows: string[];
  /** The layer that shows no gear and so wears no moon tier's cast: the Clown's face (it has its rows for what each look's hat hides). */
  face?: string;
}

const rowsOf = (names: string[], looks = 5) => names.flatMap((n) => Array.from({ length: looks }, (_, i) => `${n}:${i}`));

/** Each class's big climber, as the sheets in ./upgrades lay it out. */
export const FIGURES: Record<ClassId, FigureArt> = {
  knight: {
    sheet: knightSheet,
    layers: [['plateA', 'armor'], ['sword', 'weapon'], ['plateB', 'armor'], ['shield', 'offhand'], ['plateC', 'armor']],
    rows: rowsOf(['plateA', 'sword', 'plateB', 'shield', 'plateC']),
  },
  spellwright: {
    sheet: spellwrightSheet,
    layers: [['robe', 'armor'], ['grimoire', 'weapon'], ['codex', 'offhand'], ['head', null]],
    rows: [...rowsOf(['robe', 'grimoire', 'codex']), 'head:0'],
  },
  // Painted by scripts/upgrades-art/ from his parts in lantern.ts.
  hunter: {
    sheet: hunterSheet,
    layers: [['coat', 'armor'], ['cross', 'offhand'], ['sleeve', 'armor'], ['crossbow', 'weapon']],
    rows: rowsOf(['coat', 'cross', 'sleeve', 'crossbow']),
  },
  // Painted by scripts/upgrades-art/clown.py, which prints the numbers it needs here.
  clown: {
    sheet: clownSheet,
    layers: [['suit', 'armor'], ['head', 'armor'], ['hat', 'armor'], ['horn', 'offhand'], ['sleeve', 'armor'], ['mallet', 'weapon']],
    rows: rowsOf(['suit', 'head', 'hat', 'horn', 'sleeve', 'mallet']),
    face: 'head',
  },
};

/** The sheet each class's pieces are on, and its size. The Clown's are on his own, so the others' stays as it was approved. */
const PIECE_SHEET = { src: piecesSheet, w: 490, h: 745 };
export const PIECE_SHEETS: Record<ClassId, { src: string; w: number; h: number }> = {
  knight: PIECE_SHEET,
  spellwright: PIECE_SHEET,
  hunter: PIECE_SHEET,
  clown: { src: clownPieces, w: 875, h: 462 },
};
/** Where each class's pieces sit in it: one row a piece, five looks across, `w` wide each. */
export const CELLS: Record<ClassId, Record<Piece, { w: number; h: number; y: number }>> = {
  knight: { weapon: { w: 31, h: 106, y: 0 }, offhand: { w: 67, h: 85, y: 108 }, armor: { w: 79, h: 90, y: 195 } },
  spellwright: { weapon: { w: 66, h: 80, y: 287 }, offhand: { w: 80, h: 74, y: 369 }, armor: { w: 67, h: 92, y: 445 } },
  hunter: { weapon: { w: 45, h: 45, y: 541 }, offhand: { w: 42, h: 60, y: 588 }, armor: { w: 54, h: 93, y: 650 } },
  clown: { weapon: { w: 93, h: 159, y: 0 }, offhand: { w: 70, h: 146, y: 161 }, armor: { w: 175, h: 151, y: 309 } },
};

/**
 * The climber in what each piece is worn at (`wornOf`), `k` screen pixels to an art pixel, as the backgrounds of
 * one or more stacked boxes: pieces in the same moon tier share a box, and each box wears its tier's cast
 * (`castCss`), so a piece looks here as it does in the room. `only` draws one piece's layers alone (the flash when it
 * is upgraded).
 */
export function figureLayers(classId: ClassId, worn: Record<Piece, number>, k: number, only?: Piece): CSSProperties[] {
  const art = FIGURES[classId];
  const fw = FIGURE_W * k;
  const fh = FIGURE_H * k;
  const look = (p: Piece) => Math.min(LAST_LOOK, worn[p]);
  const moon = (p: Piece) => worn[p] - look(p);
  // runs of layers, back to front, that share a moon tier (a part that never changes, the Spellwright's hat, goes
  // with the armor, as the room draws it)
  const runs: { moon: number; rows: number[] }[] = [];
  for (const [name, piece] of art.layers) {
    if (only && piece !== only) continue;
    const row = art.rows.indexOf(`${name}:${piece ? look(piece) : 0}`);
    const m = name === art.face ? 0 : moon(piece ?? 'armor');
    if (runs.at(-1)?.moon === m) runs.at(-1)!.rows.push(row);
    else runs.push({ moon: m, rows: [row] });
  }
  return runs.map(({ moon: m, rows }) => {
    // CSS draws the first background on top, so the layers go front to back.
    const front = [...rows].reverse();
    const each = (v: string) => front.map(() => v).join(',');
    return {
      display: 'block',
      flex: 'none',
      width: `${fw}px`,
      height: `${fh}px`,
      imageRendering: 'pixelated',
      backgroundImage: each(`url(${actorSheetUrl(art.sheet)})`),
      backgroundRepeat: 'no-repeat',
      backgroundSize: each(`${fw * FRAMES}px ${fh * art.rows.length}px`),
      backgroundPositionX: each('0px'),
      backgroundPositionY: front.map((r) => `${-r * fh}px`).join(','),
      ...(m > 0 ? { filter: castCss(m) } : {}),
    };
  });
}

/** The last look a sheet has (Ascended's); past it, the moon's tiers are a cast of it. */
export const LAST_LOOK = 4;

/** The look each piece is at. */
export type Looks = Record<Piece, number>;

export function looksOf(get: (piece: Piece) => number): Looks {
  return Object.fromEntries(PIECES.map((p) => [p, get(p)])) as Looks;
}

/** How big a piece can be drawn to fit a box, in screen pixels to an art pixel. */
export function fitScale(classId: ClassId, piece: Piece, w: number, h: number): number {
  const cell = CELLS[classId][piece];
  return Math.min(w / cell.w, h / cell.h);
}

/**
 * A piece at a look, `k` screen pixels to an art pixel. Sheets are set with `backgroundImage`, never the
 * `background` shorthand: Enhanced swaps the sheet's address after the first render, and a shorthand set again on
 * its own put the size and place back to `auto`, so the box showed the whole sheet (two classes' icons at once).
 */
export function pieceStyle(classId: ClassId, piece: Piece, look: number, k: number): CSSProperties {
  const cell = CELLS[classId][piece];
  const sheet = PIECE_SHEETS[classId];
  return {
    display: 'block',
    flex: 'none',
    width: `${Math.round(cell.w * k)}px`,
    height: `${Math.round(cell.h * k)}px`,
    backgroundImage: `url(${actorSheetUrl(sheet.src)})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${Math.round(sheet.w * k)}px ${Math.round(sheet.h * k)}px`,
    backgroundPosition: `-${Math.round(look * cell.w * k)}px -${Math.round(cell.y * k)}px`,
    imageRendering: 'pixelated',
  };
}

/**
 * The Blood Moon's tiers (`moonTierOf`: 1 for Moonlit to 5 for Moonsworn) as a CSS filter on a piece or a climber
 * drawn in its last look: each tier its own cast of the piece's colours and its own rim, outside a thin red one
 * (Blood Moon round 2, R4: a stain that grew 8% a tier and a red rim a pixel wider read as one look to five players).
 * Moonlit is cold silver, Thorned deep crimson, Tidewrought sea-teal, Sun-eaten gold and Moonsworn white-hot. No art
 * of their own yet (an owner's call, O3); static, and never on anything the camera zooms.
 */
export function moonTouch(n: number): string {
  return n > 0 ? `${castCss(n)} ${moonRimFilter(n)}` : '';
}
/** A moon tier's rim alone, for art that already wears its cast (the panel's portrait: `lookPart`). */
export function moonRimFilter(n: number): string {
  const t = MOON_TIERS[Math.min(n, MOON_TIERS.length) - 1];
  return t ? `drop-shadow(0 0 1px ${MOON_RED}) drop-shadow(0 0 ${t.glow}px ${t.rim})` : '';
}
/** The moon's red, as the moon monsters' outline wears it. */
const MOON_RED = '#d6304a';
/** Each moon tier's rim colour (`moonRim`, the room's too) and the rim's spread; its cast is `MOON_CASTS`. */
const MOON_TIERS: { rim: string; glow: number }[] = [
  { rim: '#8fa8ff', glow: 2 },
  { rim: '#8a0f24', glow: 3 },
  { rim: '#3fd1c0', glow: 3 },
  { rim: '#ffb84a', glow: 3 },
  { rim: '#fff0f2', glow: 4 },
];
/** The rim a climber wears in the room at a moon tier (0: only the moon's light, red). */
export function moonRim(n: number): string {
  return MOON_TIERS[Math.min(n, MOON_TIERS.length) - 1]?.rim ?? MOON_RED;
}
/** A moon tier's mark (I to V), set on its thumbnail and the stage so the tiers tell apart at a glance. */
export function moonMark(n: number): string {
  return n > 0 ? ['I', 'II', 'III', 'IV', 'V'][Math.min(n, 5) - 1] : '';
}

/** The nav's icons are square, in a row: a sheet's address and how many it holds. The Clown's two are on his own. */
interface NavSheet {
  src: string;
  icons: number;
}
const NAV_SHEET: NavSheet = { src: navSheet, icons: 7 };
/** Each class's Character and Skills icons, by their place in its sheet. */
export const NAV: Record<ClassId, { sheet: NavSheet; char: number; skills: number }> = {
  knight: { sheet: NAV_SHEET, char: 0, skills: 2 },
  spellwright: { sheet: NAV_SHEET, char: 1, skills: 3 },
  hunter: { sheet: NAV_SHEET, char: 5, skills: 6 },
  clown: { sheet: { src: clownNav, icons: 2 }, char: 0, skills: 1 },
};
/** Gear's icon, the same for every class. */
const NAV_GEAR = 4;

export function navIconStyle(classId: ClassId, which: 'char' | 'skills' | 'gear', size = 40): CSSProperties {
  const nav = NAV[classId];
  const sheet = which === 'gear' ? NAV_SHEET : nav.sheet;
  const i = which === 'gear' ? NAV_GEAR : nav[which];
  return {
    display: 'block',
    width: `${size}px`,
    height: `${size}px`,
    backgroundImage: `url(${actorSheetUrl(sheet.src)})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${size * sheet.icons}px ${size}px`,
    backgroundPosition: `-${i * size}px 0`,
    imageRendering: 'pixelated',
  };
}
