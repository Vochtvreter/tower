import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/** Stand-ins for the browser's animation classes: the tests run without a DOM. */
class FakeEffect {
  constructor(
    public target: { matches(s: string): boolean; closest(s: string): unknown },
    private timing: { iterations: number; endTime: number },
  ) {}
  getComputedTiming() {
    return { endTime: this.timing.iterations === Infinity ? Infinity : this.timing.endTime };
  }
}

class FakeAnimation {
  paused = false;
  finished = false;
  currentTime: number | null;
  constructor(
    public effect: FakeEffect,
    public startTime: number | null,
  ) {
    this.currentTime = 0;
  }
  pause() {
    this.paused = true;
    this.startTime = null;
  }
  finish() {
    this.finished = true;
  }
}
class FakeCssAnimation extends FakeAnimation {}
class FakeCssTransition extends FakeAnimation {}

/** An element with these classes, which `closest` also finds it by. */
function el(...classes: string[]) {
  const has = (selector: string) => classes.some((c) => selector.split(', ').includes(`.${c}`));
  return { matches: has, closest: (selector: string) => (has(selector) ? {} : null) };
}

let page: FakeAnimation[] = [];
const globals = globalThis as Record<string, unknown>;

beforeEach(() => {
  page = [];
  globals.CSSAnimation = FakeCssAnimation;
  globals.CSSTransition = FakeCssTransition;
  globals.KeyframeEffect = FakeEffect;
  globals.document = { getAnimations: () => page };
});

afterEach(() => {
  for (const k of ['CSSAnimation', 'CSSTransition', 'KeyframeEffect', 'document']) delete globals[k];
});

describe('keeping CSS animations in drawn frames', () => {
  it('pauses a loop and moves it only on the beat, from where it started', async () => {
    const { keepTime, BEAT_HZ } = await import('./beat');
    const loop = new FakeCssAnimation(new FakeEffect(el('torch'), { iterations: Infinity, endTime: Infinity }), 1000);
    page.push(loop);
    const step = 1000 / BEAT_HZ;
    keepTime(5000 + step * 0.4);
    expect(loop.paused).toBe(true);
    expect(loop.currentTime).toBe(4000);
    keepTime(5000 + step * 0.9);
    expect(loop.currentTime).toBe(4000);
    keepTime(5000 + step * 1.2);
    expect(loop.currentTime).toBe(4000 + step);
  });

  it('moves a one-off animation in every frame drawn and finishes it at its end', async () => {
    const { keepTime } = await import('./beat');
    const once = new FakeCssTransition(new FakeEffect(el('bar'), { iterations: 1, endTime: 300 }), 2000);
    page.push(once);
    keepTime(2100);
    expect(once.paused).toBe(true);
    expect(once.currentTime).toBe(100);
    keepTime(2133);
    expect(once.currentTime).toBe(133);
    keepTime(2310);
    expect(once.finished).toBe(true);
  });

  it('starts one not yet under way from now', async () => {
    const { keepTime } = await import('./beat');
    const fresh = new FakeCssAnimation(new FakeEffect(el('plate'), { iterations: 1, endTime: 500 }), null);
    page.push(fresh);
    keepTime(7000);
    expect(fresh.currentTime).toBe(0);
    keepTime(7050);
    expect(fresh.currentTime).toBe(50);
  });

  it("leaves the camera's zoom, the meditation screen and script animations alone", async () => {
    const { keepTime } = await import('./beat');
    const zoom = new FakeCssTransition(new FakeEffect(el('layer'), { iterations: 1, endTime: 900 }), 0);
    const meditating = new FakeCssAnimation(new FakeEffect(el('meditation'), { iterations: Infinity, endTime: Infinity }), 0);
    const scripted = new FakeAnimation(new FakeEffect(el('torch'), { iterations: Infinity, endTime: Infinity }), 0);
    page.push(zoom, meditating, scripted);
    keepTime(100);
    keepTime(200);
    for (const a of page) expect(a.paused).toBe(false);
  });
});
