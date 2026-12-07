import { describe, expect, it, vi } from 'vitest';

const order: string[] = [];
vi.mock('./beat', () => ({ keepTime: (now: number) => order.push(`keepTime ${now}`) }));

describe('a frame drawn', () => {
  it("runs the last frame's effects, the frame, Preact's render, what waits for the end, then the animations' time", async () => {
    const { options } = await import('preact');
    const { atFrameEnd, drawnFrame, holdPreactWork } = await import('./drawnFrame');
    holdPreactWork();
    // As Preact would: effects wait for a frame, a render pass for a microtask.
    options.requestAnimationFrame!(() => order.push('effects'));
    drawnFrame(16, () => {
      order.push('draw');
      options.debounceRendering!(() => order.push('render'));
      atFrameEnd(() => order.push('end'));
    });
    expect(order).toEqual(['effects', 'draw', 'render', 'end', 'keepTime 16']);
    // Nothing left over for the microtask, and nothing waits for the next frame.
    await Promise.resolve();
    order.length = 0;
    drawnFrame(33, () => order.push('draw'));
    expect(order).toEqual(['draw', 'keepTime 33']);
  });
});
