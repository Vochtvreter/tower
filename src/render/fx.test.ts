/** Text on the room's canvas: painted once a character, and afresh once the page's fonts are in. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawFx, forgetText } from './fx';
import type { FxNode } from './fx';

afterEach(() => {
  forgetText();
  vi.unstubAllGlobals();
});

describe('text on the canvas', () => {
  it('is painted and measured once, and again when the fonts have come in', () => {
    // the width of a character in the font the browser has: its own first, the game's later
    let wide = 6;
    let painted = 0;
    const context = {
      measureText: (text: string) => ({ width: wide * text.length }),
      fillText: () => {},
      scale: () => {},
      translate: () => {},
    };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => (painted++, context) }) });
    const at: number[] = [];
    let x = 0;
    const g = {
      save: () => {},
      restore: () => {},
      translate: (dx: number) => (x = dx),
      fillRect: () => {},
      drawImage: (_img: unknown, dx: number) => at.push(x + dx),
    } as unknown as CanvasRenderingContext2D;
    const node: FxNode = { box: [100, 0, 0, 0], paint: { text: '199', font: '700 16px Silkscreen', color: '#fff', align: 1 } };
    const draw = () => {
      at.length = 0;
      drawFx(g, node, 0, 1, 1, { o: 1, b: 1, glow: 0, gray: 0 }, 'plain');
      return [...at];
    };
    const before = draw();
    expect(before[1] - before[0]).toBe(6);
    const first = painted;
    wide = 10;
    expect(draw()).toEqual(before);
    expect(painted).toBe(first);
    forgetText();
    const after = draw();
    expect(after[1] - after[0]).toBe(10);
    // set right at its anchor by its new width: three characters of ten, not of six
    expect(after[0]).toBe(before[0] - 3 * 4);
    expect(painted).toBeGreaterThan(first);
  });
});
