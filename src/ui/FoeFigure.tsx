import { useContext, useLayoutEffect, useRef } from 'preact/hooks';
import { game } from '../store';
import { newLook } from '../render/figure';
import type { FoeLook, FoeRig } from '../render/figure';
import type { SceneFigure } from '../render/scene';
import { SceneContext } from './SceneLayer';
import { css } from './css';

interface FoeFigureProps {
  rig: FoeRig;
  type: string;
  size: number;
  label?: string;
  /** State words, as for FoeSprite: `windup`, `alt`, `elite`, `dying`, `stunned`, `slowed`, `frozen`, `burning`, `wounded`. */
  state: string;
  act: string | null;
  actId: number;
  hurtId: number;
}

/**
 * An enemy drawn on the room's canvas (FxLayer, through SceneLayer) from its rig
 * (render/foes.ts) instead of from CSS parts. It takes the same props as
 * FoeSprite and leaves an empty box of the same size where the enemy stands,
 * so the plate, shadow and status effects around it in the room stay where
 * they were.
 *
 * Preact only places the box. The canvas loop paints the figure every frame
 * from what this component noted on its last render: when each move started.
 * A move starts when its counter changes, just as useReplay restarts a CSS
 * animation.
 */
export function FoeFigure({ rig, type, size, label, state, act, actId, hurtId }: FoeFigureProps) {
  const scene = useContext(SceneContext);
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef<{ fig: SceneFigure; actId: number; hurtId: number } | null>(null);
  const now = performance.now();
  const words = state.split(' ');

  if (!seen.current) {
    // On arrival, a move already under way plays from the start, as a CSS replay does.
    const look = newLook(rig, size, now, type);
    if (act) look.actAt = now;
    if (hurtId > 0) look.hurtAt = now;
    seen.current = { fig: { look, x: 0, y: 0, depth: 1 }, actId, hurtId };
  }
  const s = seen.current;
  const look: FoeLook = s.fig.look;
  look.rig = rig;
  look.size = size;
  look.speed = game.save.speed;
  if (actId !== s.actId) {
    s.actId = actId;
    look.actAt = act ? now : null;
  }
  look.actB = act === 'attack-b';
  look.alt = words.includes('alt');
  if (hurtId !== s.hurtId) {
    s.hurtId = hurtId;
    look.hurtAt = hurtId > 0 ? now : null;
  }
  const windup = words.includes('windup');
  if (windup && look.windupAt === null) look.windupAt = now;
  if (!windup) look.windupAt = null;
  const dying = words.includes('dying');
  if (dying && look.dyingAt === null) look.dyingAt = now;
  s.fig.depth = dying ? 0 : 1;
  const stunned = words.includes('stunned');
  if (stunned && !look.stunned) look.pausedSince = now;
  if (!stunned && look.stunned && look.pausedSince !== null) {
    look.pausedFor += now - look.pausedSince;
    look.pausedSince = null;
  }
  look.stunned = stunned;
  look.elite = words.includes('elite');
  look.chilled = words.includes('slowed');
  const frozen = words.includes('frozen');
  if (frozen && !look.status.frozen) look.frozenAt = now;
  look.status = { stunned: stunned, frozen, slowed: look.chilled, burning: words.includes('burning'), wounded: words.includes('wounded') };

  // Where the box sits in the scene. It does not move once placed (all motion is drawn),
  // so it is measured when it arrives or changes size, not every frame.
  useLayoutEffect(() => {
    let el: HTMLElement | null = box.current;
    const root = el?.closest('.scene');
    let x = 0;
    let y = 0;
    while (el && el !== root) {
      x += el.offsetLeft;
      y += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }
    s.fig.x = x;
    s.fig.y = y;
  }, [size]);

  useLayoutEffect(() => scene?.add(s.fig), [scene]);

  return <div ref={box} class={`foe on-canvas ${type} ${state}`} style={css({ width: size, height: size })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} />;
}
