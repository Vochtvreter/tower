import { afterEach, describe, expect, it, vi } from 'vitest';
import { baked, bakedRegion, clearBitmapCache } from './bitmaps';

const context = {} as CanvasRenderingContext2D;
function canvasDocument() {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
}

afterEach(() => {
  clearBitmapCache();
  vi.unstubAllGlobals();
});

describe('cropped pose bitmaps', () => {
  it('measures and paints once, then reuses the image and its registration', () => {
    canvasDocument();
    const box = { x: 23, y: 17, w: 81, h: 109 };
    const measure = vi.fn(() => box);
    const paint = vi.fn();
    const first = bakedRegion('pose:cache', measure, paint);
    expect([first.img.width, first.img.height, first.x, first.y]).toEqual([81, 109, 23, 17]);
    expect(bakedRegion('pose:cache', measure, paint)).toBe(first);
    expect(measure).toHaveBeenCalledTimes(1);
    expect(paint).toHaveBeenCalledExactlyOnceWith(context, box);
  });

  it('releases the old canvas and recomputes the crop after graphics change', () => {
    canvasDocument();
    const old = bakedRegion('pose:graphics', () => ({ x: 5, y: 7, w: 13, h: 19 }), () => {});
    clearBitmapCache();
    expect([old.img.width, old.img.height]).toEqual([0, 0]);
    const next = bakedRegion('pose:graphics', () => ({ x: 11, y: 3, w: 21, h: 29 }), () => {});
    expect(next.img).not.toBe(old.img);
    expect([next.img.width, next.img.height, next.x, next.y]).toEqual([21, 29, 11, 3]);
  });

  it('rebuilds image and crop together after ordinary cache eviction', () => {
    canvasDocument();
    const old = bakedRegion('pose:eviction', () => ({ x: 1, y: 2, w: 3, h: 4 }), () => {});
    for (let i = 0; i < 601; i++) baked(`filler:${i}`, 1, 1, () => {});
    expect([old.img.width, old.img.height]).toEqual([0, 0]);
    const next = bakedRegion('pose:eviction', () => ({ x: 8, y: 9, w: 10, h: 11 }), () => {});
    expect([next.img.width, next.img.height, next.x, next.y]).toEqual([10, 11, 8, 9]);
  });
});
