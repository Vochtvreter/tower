/** What an enemy's figure shows of a slip, of custard and of its fall: played as they happen, and over when the room comes back into view. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { wholePose } from '../render/figure';
import type { FoeLook } from '../render/figure';
import { Scene } from '../render/scene';
import { FoeFigure } from './FoeFigure';

/** The hooks of a component drawn by hand: what its refs hold from one drawing to the next, the scene it stands in, and its effects run at once. */
const hooks = vi.hoisted(() => ({ refs: [] as { current: unknown }[], next: 0, scene: null as unknown }));
vi.mock('preact/hooks', async (original) => ({
  ...(await original<typeof import('preact/hooks')>()),
  useContext: () => hooks.scene,
  useRef: (first: unknown) => (hooks.refs[hooks.next++] ??= { current: first }),
  useLayoutEffect: (run: () => void) => void run(),
}));

/** A slime in a room, drawn with these state words at these times (ms), the room last seen a frame before unless it was `unseen` or the frame came `late` (ms). */
function slime(scene: Scene) {
  const refs: { current: unknown }[] = [];
  return (now: number, state: string, more: { unseen?: boolean; late?: number; actId?: number; hurtId?: number; stands?: boolean; fellAt?: number } = {}): FoeLook => {
    scene.drawnAt = more.unseen ? -Infinity : now - (more.late ?? 16);
    Object.assign(hooks, { refs, next: 0, scene });
    vi.spyOn(performance, 'now').mockReturnValue(now);
    FoeFigure({ type: 'slime', size: 128, state, act: more.actId ? 'attack' : null, actId: more.actId ?? 0, hurtId: more.hurtId, stands: more.stands, fellAt: more.fellAt });
    return [...scene.figures].at(-1)!.look;
  };
}
/** How far over it is, in degrees: 0 on its feet, and as far as it goes once it lies there. */
const over = (look: FoeLook, now: number) => Math.round(wholePose(look, now).slip?.rot ?? 0);

describe('an enemy laid on its back with custard on its face', () => {
  afterEach(() => void vi.restoreAllMocks());

  it('is seen to go down, to be hit by the pie and to get up again, while the room is in view', () => {
    const draw = slime(new Scene());
    draw(9_000, '');
    const look = draw(10_000, 'stunned slipped creamed');
    expect(over(look, 10_000)).toBe(0);
    expect(look.status).toMatchObject({ slipped: false, creamed: false, stunned: false });
    draw(11_000, 'stunned slipped creamed');
    const lies = over(look, 11_000);
    expect(lies).toBeGreaterThan(80);
    expect(look.status).toMatchObject({ slipped: true, creamed: true, stunned: true });
    draw(12_000, 'creamed');
    expect(over(look, 12_010)).toBeGreaterThan(45);
    expect(over(look, 12_500)).toBe(0);
  });

  it('lies there from the first frame when the room comes back into view, or is up again', () => {
    const draw = slime(new Scene());
    draw(9_000, '');
    const look = draw(40_000, 'stunned slipped creamed', { unseen: true });
    const lies = over(look, 41_000);
    expect(lies).toBeGreaterThan(80);
    expect(over(look, 40_000)).toBe(lies);
    expect(look.status).toMatchObject({ slipped: true, creamed: true, stunned: true });
    draw(90_000, '', { unseen: true });
    expect(over(look, 90_000)).toBe(0);
    expect(look.status).toMatchObject({ slipped: false, creamed: false, stunned: false });
  });

  it('has its stars at once if it came down on the cushion out of view, and in view only once its lunge is over', () => {
    for (const unseen of [false, true]) {
      const draw = slime(new Scene());
      draw(9_000, '');
      expect(draw(10_000, 'stunned startled', { actId: 1, unseen }).status.stunned).toBe(unseen);
      expect(draw(12_000, 'stunned startled', { actId: 1 }).status.stunned).toBe(true);
    }
  });

  it('stands there if it came in and fought out of view: no entrance, no old blow and no old flinch', () => {
    for (const stands of [false, true]) {
      const look = slime(new Scene())(10_000, '', { stands, actId: 3, hurtId: 5, unseen: stands });
      expect([look.enterAt === 10_000, look.actAt, look.hurtAt]).toEqual(stands ? [false, null, null] : [true, 10_000, 10_000]);
    }
    // (and one already there: what it did while the room was covered is not played as it comes back)
    const draw = slime(new Scene());
    draw(9_000, '');
    const look = draw(40_000, '', { actId: 4, hurtId: 6, unseen: true });
    expect([look.actAt, look.hurtAt]).toEqual([null, null]);
    draw(41_000, '', { actId: 5, hurtId: 7 });
    expect([look.actAt, look.hurtAt]).toEqual([41_000, 41_000]);
  });

  it('goes out as it stood when last seen, and on its feet when it fell out of view: the one last seen may be another', () => {
    // (a frame that only came late looks like a return, but shows what stood there a moment ago)
    for (const [unseen, late, lies] of [[false, 16, true], [false, 700, true], [false, 4_000, false], [true, 0, false]] as const) {
      const scene = new Scene();
      const live = slime(scene);
      live(9_000, '');
      const lay = live(10_000, 'stunned slipped creamed');
      live(11_000, 'stunned slipped creamed');
      const look = slime(scene)(12_000, 'dying', { unseen, late });
      expect(look).not.toBe(lay);
      expect(look.status.creamed).toBe(lies);
      expect(wholePose(look, 12_000).flat).toBe(lies);
    }
  });
});
