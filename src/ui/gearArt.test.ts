/**
 * The Upgrades window's sheets: a style keeps its size and place when the Enhanced sheets swap the address in, and the
 * sizes and cells written in gearArt.ts are the ones the painted sheets have.
 */
import { describe, expect, it } from 'vitest';
import { CLASS_IDS } from '../game/data';
import { PIECES } from '../game/types';
import { CELLS, FIGURES, FIGURE_H, FIGURE_W, LAST_LOOK, NAV, PIECE_SHEETS, figureLayers, navIconStyle, pieceStyle } from './gearArt';
import { CLIMBER_ART_PARTS, lookPart } from './lantern';
// @ts-expect-error -- Vitest runs in Node; production TS intentionally omits Node typings.
import { readFileSync } from 'node:fs';

/** A sheet's bytes, one character each, from its address in the page. */
const read = (src: string): string => readFileSync(new URL(`../..${src}`, import.meta.url), 'latin1');
/** A PNG's width and height, from its header. */
const sizeOf = (src: string) => {
  const png = read(src);
  const at = (i: number) => [0, 1, 2, 3].reduce((n, k) => n * 256 + png.charCodeAt(i + k), 0);
  return { w: at(16), h: at(20) };
};

describe('sheet styles', () => {
  it('set the image apart from its size, so a swapped sheet keeps its cell', () => {
    for (const id of CLASS_IDS) {
      for (const style of [navIconStyle(id, 'char', 36), navIconStyle(id, 'gear', 36), pieceStyle(id, 'weapon', 0, 2), ...figureLayers(id, { weapon: 0, offhand: 0, armor: 0 }, 2)]) {
        expect(style).not.toHaveProperty('background');
        expect(style).toHaveProperty('backgroundImage');
        expect(style).toHaveProperty('backgroundSize');
      }
    }
  });
});

describe('the sheets are as gearArt.ts says', () => {
  for (const id of CLASS_IDS) {
    it(`${id}: a row of eight frames for every layer and look of the big climber`, () => {
      expect(sizeOf(FIGURES[id].sheet)).toEqual({ w: FIGURE_W * 8, h: FIGURE_H * FIGURES[id].rows.length });
      for (const [name, piece] of FIGURES[id].layers) for (let look = 0; look <= (piece ? LAST_LOOK : 0); look++) expect(FIGURES[id].rows).toContain(`${name}:${look}`);
    });

    it(`${id}: five looks of every piece, inside the sheet and clear of the next piece's`, () => {
      const { src, w, h } = PIECE_SHEETS[id];
      expect(sizeOf(src)).toEqual({ w, h });
      let foot = 0;
      for (const cell of PIECES.map((p) => CELLS[id][p]).sort((a, b) => a.y - b.y)) {
        expect(cell.w * (LAST_LOOK + 1)).toBeLessThanOrEqual(w);
        expect(cell.y).toBeGreaterThanOrEqual(foot);
        foot = cell.y + cell.h;
      }
      expect(foot).toBeLessThanOrEqual(h);
    });

    it(`${id}: its nav icons`, () => {
      const { sheet, char, skills } = NAV[id];
      expect(sizeOf(sheet.src)).toEqual({ w: sheet.icons * 20, h: 20 });
      expect(char).not.toBe(skills);
      expect(Math.max(char, skills)).toBeLessThan(sheet.icons);
    });
  }

  it("clown: his face wears no moon tier's cast, whatever the rest of him is in", () => {
    const { rows } = FIGURES.clown;
    for (let tier = 1; tier <= 5; tier++) {
      const n = LAST_LOOK + tier;
      const boxes = figureLayers('clown', { weapon: n, offhand: n, armor: n }, 1);
      const showing = (layer: string) => boxes.filter((b) => String(b.backgroundPositionY).split(',').includes(`${-rows.indexOf(`${layer}:${LAST_LOOK}`) * FIGURE_H}px`));
      expect(showing('head')).toHaveLength(1);
      expect(showing('head')[0]).not.toHaveProperty('filter');
      for (const layer of ['suit', 'hat', 'horn', 'sleeve', 'mallet']) expect(showing(layer)[0]).toHaveProperty('filter');
      // (and in the room and the portraits: it is the one part of him with no looks)
      expect(CLIMBER_ART_PARTS.clown.filter((part) => lookPart(part, { weapon: n, offhand: n, armor: n }) === part)).toEqual(['clownHead']);
    }
  });

  // scripts/upgrades-art/clown.py writes the cells into the sheet as it paints it, so a repaint cannot leave them behind.
  it("clown: his pieces' cells are the ones painted (a repaint prints the lines to change)", () => {
    const written = /tEXtcells\0(\{.*?\}\})/.exec(read(PIECE_SHEETS.clown.src));
    expect(written).not.toBeNull();
    expect(CELLS.clown).toEqual(JSON.parse(written![1]));
  });
});
