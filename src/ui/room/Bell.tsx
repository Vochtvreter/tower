/**
 * The room's bell answers when the Bell Warden tolls. Draws nothing: it
 * restarts the bell's CSS animation from the room's wrapper (`.tolls`), and
 * is redrawn as a boss strikes, since a toll can come in any frame.
 */

import type { RefObject } from 'preact';
import { game, useFrame } from '../../store';
import { useReplay } from '../replay';

export function RoomBell({ tolls }: { tolls: RefObject<HTMLDivElement | null> }) {
  useFrame(tolls, () => (game.run?.enemy?.boss ? game.run.enemyAttackSeq : 0));
  const run = game.run!;
  const e = run.enemy;
  const attacks = run.enemyAttackSeq;
  // The warden lands, then slams and tolls in turn.
  const tolled = !!e && e.boss && attacks > 0 && attacks % 2 === 0;
  useReplay(tolls, 'data-toll', tolled ? 'toll' : null, attacks);
  return null;
}
