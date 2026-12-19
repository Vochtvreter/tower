/** The player's graphics setting selects approved actors and cancels stale asynchronous sheet loads. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./ui/scenery/install', () => ({ installScenery: vi.fn() }));

let release: () => void;
let fail: (error: Error) => void;
beforeEach(() => {
  vi.resetModules();
  const ready = new Promise<void>((resolve, reject) => { release = resolve; fail = reject; });
  vi.doMock('./ui/actorSheetAssets', async () => {
    await ready;
    return { actorSheetOverrides: () => ({ 'original.png': 'forged.webp' }) };
  });
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
});

afterEach(() => {
  release();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.doUnmock('./ui/actorSheetAssets');
});

describe('approved actor graphics selection', () => {
  it('uses Forged for Enhanced and restores the original art and sheets for Classic', async () => {
    const { applyGraphicsMode, graphicsModeOf, onGraphicsChange } = await import('./graphics');
    const { actorRefinementEnabled, spriteArt } = await import('./ui/sprites');
    const { actorSheetUrl } = await import('./ui/actorSheetRegistry');
    const original = JSON.stringify(spriteArt('bat'));
    const changed = vi.fn();
    const stop = onGraphicsChange(changed);
    expect(graphicsModeOf('enhanced')).toBe('refined');
    expect(graphicsModeOf('classic')).toBe('original');
    applyGraphicsMode('refined');
    expect(actorRefinementEnabled()).toBe(true);
    expect(JSON.stringify(spriteArt('bat'))).not.toBe(original);
    expect(actorSheetUrl('original.png')).toBe('original.png');
    release();
    await vi.dynamicImportSettled();
    expect(actorSheetUrl('original.png')).toBe('forged.webp');
    expect(document.documentElement.dataset.actorFinish).toBe('forged');
    expect(changed).toHaveBeenCalledTimes(2);
    applyGraphicsMode('original');
    expect(actorRefinementEnabled()).toBe(false);
    expect(JSON.stringify(spriteArt('bat'))).toBe(original);
    expect(actorSheetUrl('original.png')).toBe('original.png');
    expect(document.documentElement.dataset.actorFinish).toBeUndefined();
    stop();
  });

  it('keeps Classic when an older Enhanced sheet request finishes later', async () => {
    const { applyGraphicsMode } = await import('./graphics');
    const { actorSheetUrl } = await import('./ui/actorSheetRegistry');
    const { actorRefinementEnabled } = await import('./ui/sprites');
    applyGraphicsMode('refined');
    applyGraphicsMode('original');
    release();
    await vi.dynamicImportSettled();
    expect(actorRefinementEnabled()).toBe(false);
    expect(actorSheetUrl('original.png')).toBe('original.png');
  });

  it('retains the original sheets if the lazy asset module fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { applyGraphicsMode } = await import('./graphics');
    const { actorSheetUrl } = await import('./ui/actorSheetRegistry');
    applyGraphicsMode('refined');
    const error = new Error('module unavailable');
    fail(error);
    await vi.dynamicImportSettled();
    expect(actorSheetUrl('original.png')).toBe('original.png');
    expect(warn).toHaveBeenCalledWith('Enhanced actor sheets could not load; original sheets remain available.', expect.any(Error));
  });
});
