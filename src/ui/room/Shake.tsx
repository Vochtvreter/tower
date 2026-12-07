/**
 * The room's jolts: heavy moves shake it, and a boss quakes it when it lands, slams and
 * tolls. Draws nothing: it restarts the CSS animations on the room's two wrappers
 * (`.shaker`, `.quaker`), which stand still in the room's markup. Redrawn every frame
 * the climb moves, since a blow can land in any.
 */

import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { MOVE_LOOKS, shakingMove } from '../../render/looks';
import { game, useFrame } from '../../store';
import { useReplay } from '../replay';

export function RoomShake({ shaker, quaker }: { shaker: RefObject<HTMLDivElement | null>; quaker: RefObject<HTMLDivElement | null> }) {
  useFrame(shaker);
  const run = game.run!;
  // Heavy moves jolt the room (the canvas moves the enemies with it, see FxLayer).
  const heavy = shakingMove(run);
  const delay = heavy ? `${MOVE_LOOKS[heavy.kind].shake}s` : '';
  // Set before the replay below, which restarts the shake with this delay.
  useLayoutEffect(() => {
    const el = shaker.current;
    if (!el) return;
    if (delay) el.style.setProperty('--shake-delay', delay);
    else el.style.removeProperty('--shake-delay');
  }, [delay]);
  useReplay(shaker, 'data-shake', heavy ? heavy.kind : null, heavy ? heavy.id : 0);
  // The Bell Warden shakes the room: when it lands, slams and tolls.
  const e = run.enemy;
  const attacks = run.enemyAttackSeq;
  const quake = e && e.boss ? (attacks === 0 ? 'land' : attacks % 2 ? 'slam' : 'toll') : null;
  useReplay(quaker, 'data-quake', quake, attacks + 1);
  return null;
}
