/**
 * The room's bell answers when the Bell Warden tolls. Draws nothing: it
 * restarts the bell's CSS animation from the room's wrapper (`.tolls`), and
 * is redrawn as a boss strikes, since a toll can come in any frame.
 */

import type { RefObject } from 'preact';
import { useContext, useRef } from 'preact/hooks';
import { game, useFrame } from '../../store';
import { SceneContext } from '../SceneLayer';
import { useReplay } from '../replay';

export function RoomBell({ tolls }: { tolls: RefObject<HTMLDivElement | null> }) {
  useFrame(tolls, () => (game.run?.enemy?.boss ? game.run.enemyAttackSeq : 0));
  const run = game.run!;
  const e = run.enemy;
  const attacks = run.enemyAttackSeq;
  // A toll rung while the room was out of sight is history.
  const scene = useContext(SceneContext);
  const unseen = useRef(-1);
  if (scene?.wasAway(performance.now())) unseen.current = attacks;
  else if (attacks !== unseen.current) unseen.current = -1;
  // The warden lands, then slams and tolls in turn.
  const tolled = !!e && e.boss && attacks > 0 && attacks % 2 === 0 && attacks !== unseen.current;
  useReplay(tolls, 'data-toll', tolled ? 'toll' : null, attacks);
  return null;
}
