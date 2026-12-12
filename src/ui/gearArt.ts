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
import piecesSheet from './upgrades/pieces.png';
import navSheet from './upgrades/nav.png';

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
};

/** Where each class's pieces sit in the pieces sheet: one row a piece, five looks across, `w` wide each. */
const SHEET_W = 490;
const SHEET_H = 745;
const CELLS: Record<ClassId, Record<Piece, { w: number; h: number; y: number }>> = {
  knight: { weapon: { w: 31, h: 106, y: 0 }, offhand: { w: 67, h: 85, y: 108 }, armor: { w: 79, h: 90, y: 195 } },
  spellwright: { weapon: { w: 66, h: 80, y: 287 }, offhand: { w: 80, h: 74, y: 369 }, armor: { w: 67, h: 92, y: 445 } },
  hunter: { weapon: { w: 45, h: 45, y: 541 }, offhand: { w: 42, h: 60, y: 588 }, armor: { w: 54, h: 93, y: 650 } },
};

/** The climber at `looks`, `k` screen pixels to an art pixel; `only` draws one piece's layers alone (the flash when it is upgraded). */
export function figureStyle(classId: ClassId, looks: Record<Piece, number>, k: number, only?: Piece): CSSProperties {
  const art = FIGURES[classId];
  const fw = FIGURE_W * k;
  const fh = FIGURE_H * k;
  // CSS draws the first background on top, so the layers go front to back.
  const rows = [...art.layers]
    .reverse()
    .filter(([, piece]) => !only || piece === only)
    .map(([name, piece]) => art.rows.indexOf(`${name}:${piece ? looks[piece] : 0}`));
  const each = (v: string) => rows.map(() => v).join(',');
  return {
    display: 'block',
    flex: 'none',
    width: `${fw}px`,
    height: `${fh}px`,
    imageRendering: 'pixelated',
    backgroundImage: each(`url(${art.sheet})`),
    backgroundRepeat: 'no-repeat',
    backgroundSize: each(`${fw * FRAMES}px ${fh * art.rows.length}px`),
    backgroundPositionX: each('0px'),
    backgroundPositionY: rows.map((r) => `${-r * fh}px`).join(','),
  };
}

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

/** A piece at a look, `k` screen pixels to an art pixel. */
export function pieceStyle(classId: ClassId, piece: Piece, look: number, k: number): CSSProperties {
  const cell = CELLS[classId][piece];
  return {
    display: 'block',
    flex: 'none',
    width: `${Math.round(cell.w * k)}px`,
    height: `${Math.round(cell.h * k)}px`,
    background: `url(${piecesSheet}) no-repeat`,
    backgroundSize: `${Math.round(SHEET_W * k)}px ${Math.round(SHEET_H * k)}px`,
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
  const t = MOON_TIERS[Math.min(n, MOON_TIERS.length) - 1];
  if (!t) return '';
  return `${t.cast} drop-shadow(0 0 1px ${MOON_RED}) drop-shadow(0 0 ${t.glow}px ${t.rim})`;
}
/** The moon's red, as the moon monsters' outline wears it. */
const MOON_RED = '#d6304a';
/** Each moon tier's cast (a filter on the piece's own colours), its rim's colour (`moonRim`, the room's too) and the rim's spread. */
const MOON_TIERS: { cast: string; rim: string; glow: number }[] = [
  { cast: 'saturate(.55) hue-rotate(-12deg) brightness(1.08)', rim: '#8fa8ff', glow: 2 },
  { cast: 'sepia(.45) hue-rotate(-38deg) saturate(1.9) brightness(.85)', rim: '#8a0f24', glow: 3 },
  { cast: 'sepia(.3) hue-rotate(140deg) saturate(1.2)', rim: '#3fd1c0', glow: 3 },
  { cast: 'sepia(.65) saturate(1.8) hue-rotate(-8deg) brightness(1.08)', rim: '#ffb84a', glow: 3 },
  { cast: 'brightness(1.2) contrast(1.15) saturate(.8)', rim: '#fff0f2', glow: 4 },
];
/** The rim a climber wears in the room at a moon tier (0: only the moon's light, red). */
export function moonRim(n: number): string {
  return MOON_TIERS[Math.min(n, MOON_TIERS.length) - 1]?.rim ?? MOON_RED;
}
/** A moon tier's mark (I to V), set on its thumbnail and the stage so the tiers tell apart at a glance. */
export function moonMark(n: number): string {
  return n > 0 ? ['I', 'II', 'III', 'IV', 'V'][Math.min(n, 5) - 1] : '';
}

/** The nav's icons: the class's Character and Skills icons, and Gear. */
const NAV_CELL: Record<ClassId, { char: number; skills: number }> = { knight: { char: 0, skills: 2 }, spellwright: { char: 1, skills: 3 }, hunter: { char: 5, skills: 6 } };
/** Icons in the nav sheet. */
const NAV_ICONS = 7;

export function navIconStyle(classId: ClassId, which: 'char' | 'skills' | 'gear', size = 40): CSSProperties {
  const i = which === 'gear' ? 4 : NAV_CELL[classId][which];
  return {
    display: 'block',
    width: `${size}px`,
    height: `${size}px`,
    background: `url(${navSheet}) no-repeat`,
    backgroundSize: `${size * NAV_ICONS}px ${size}px`,
    backgroundPosition: `-${i * size}px 0`,
    imageRendering: 'pixelated',
  };
}
