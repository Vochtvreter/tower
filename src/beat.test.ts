import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/** Stand-ins for the browser's animation classes: the tests run without a DOM. */
type Target = ReturnType<typeof el>;
class FakeEffect {
  pseudoElement: string | null = null;
  constructor(
    public target: Target,
    private timing: { iterations: number; endTime: number },
    /** The properties its keyframes change. */
    private props: string[] = ['transform'],
  ) {}
  getComputedTiming() {
    return { endTime: this.timing.iterations === Infinity ? Infinity : this.timing.endTime };
  }
  getKeyframes() {
    return [0, 1].map((offset) => ({ offset, easing: 'linear', ...Object.fromEntries(this.props.map((p) => [p, ''])) }));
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
  return { matches: has, closest: (selector: string) => (has(selector) ? {} : null), style: { willChange: '' } };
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

  it('gives what moves by transform or opacity a layer, for as long as its element lasts', async () => {
    const { keepTime } = await import('./beat');
    const torch = el('torch');
    const flame = new FakeCssAnimation(new FakeEffect(torch, { iterations: Infinity, endTime: Infinity }, ['transform', 'opacity']), 0);
    const pop = el('gold-pop');
    const once = new FakeCssAnimation(new FakeEffect(pop, { iterations: 1, endTime: 300 }, ['opacity']), 1000);
    const painted = el('banner');
    const sway = new FakeCssAnimation(new FakeEffect(painted, { iterations: Infinity, endTime: Infinity }, ['backgroundPosition']), 0);
    page.push(flame, once, sway);
    keepTime(1100);
    expect(torch.style.willChange).toBe('transform, opacity');
    expect(pop.style.willChange).toBe('opacity');
    expect(painted.style.willChange).toBe('');
    // Ended, or its class taken away: the layer stays, so the next animation there needs no new one.
    keepTime(1400);
    expect(once.finished).toBe(true);
    page.splice(page.indexOf(flame), 1);
    keepTime(1433);
    expect(pop.style.willChange).toBe('opacity');
    expect(torch.style.willChange).toBe('transform, opacity');
  });

  it('adds to what the element had, and gives each property once', async () => {
    const { keepTime } = await import('./beat');
    const box = el('hero-wrap');
    box.style.willChange = 'contents';
    const walk = new FakeCssAnimation(new FakeEffect(box, { iterations: 1, endTime: 200 }), 0);
    const bob = new FakeCssAnimation(new FakeEffect(box, { iterations: Infinity, endTime: Infinity }), 0);
    page.push(walk, bob);
    keepTime(100);
    expect(box.style.willChange).toBe('contents, transform');
    const fade = new FakeCssAnimation(new FakeEffect(box, { iterations: 1, endTime: 900 }, ['opacity', 'transform']), 300);
    page.push(fade);
    keepTime(350);
    expect(box.style.willChange).toBe('contents, transform, opacity');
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
