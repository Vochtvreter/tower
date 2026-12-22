/** A part's outline: as wide as the figure's whatever its pose does, and never an image without end. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearBitmapCache } from './bitmaps';
import { drawEdge } from './figure';

interface Drawn {
  /** The outline's image, in its own pixels, and how far it reaches past the part's art on each side as drawn. */
  img: { width: number; height: number };
  w: number;
}

/** A canvas context whose part is drawn at `sx` across; `drawn` takes what is painted onto it. */
function contextAt(sx: number, drawn: Drawn[]): CanvasRenderingContext2D {
  return {
    globalAlpha: 1,
    getTransform: () => ({ a: sx, b: 0, c: 0, d: 1 }),
    drawImage: (img: Drawn['img'], _x: number, _y: number, w: number) => drawn.push({ img: { width: img.width, height: img.height }, w: w * sx }),
  } as unknown as CanvasRenderingContext2D;
}

/** The outline of the Spellwright's spark, its pose drawing it at `sx` across, in a figure of 128 pixels (four to an art pixel, so an outline of 3 is exact). */
function outlineAt(sx: number): Drawn {
  const drawn: Drawn[] = [];
  drawEdge(contextAt(sx, drawn), 'spellwrightSpark', 128, 1, 1, '#d63046', 1, [1, 1]);
  expect(drawn).toHaveLength(1);
  return drawn[0];
}

beforeEach(() => {
  const context = { drawImage: () => {}, fillRect: () => {} };
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
});

afterEach(() => {
  clearBitmapCache();
  vi.unstubAllGlobals();
});

describe("a part's outline", () => {
  it('shows as wide as the figure asks for while a pose draws the part smaller', () => {
    const full = outlineAt(1);
    const half = outlineAt(0.5);
    // the art shrinks by half, the outline round it does not
    const art = full.w - 2 * 3;
    expect(half.w).toBeCloseTo(art / 2 + 2 * 3, 5);
  });

  it('stays a small image while a pose takes the part through nothing', () => {
    const full = outlineAt(1).img;
    for (const sx of [0.2, 0.01, 1e-3, 1e-6, 1e-27, 0]) {
      const { img } = outlineAt(sx);
      for (const side of ['width', 'height'] as const) {
        expect(img[side], `${side} at ${sx}`).toBeGreaterThan(0);
        // painted at most four times as wide: nine pixels more on either side
        expect(img[side], `${side} at ${sx}`).toBeLessThanOrEqual(full[side] + 2 * 9);
      }
    }
  });
});
