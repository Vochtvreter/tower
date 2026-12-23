/**
 * The climber's place in the room as the climb goes: how it moves in and out (the
 * box the plate and shadow follow), its name plate with health, ward and poison, and
 * "Level up!". The figure itself is on the canvas (FxLayer). Redrawn every frame the
 * climb moves.
 */

import { useContext, useRef } from 'preact/hooks';
import { CLASSES } from '../../game/data';
import { hero, wardTop } from '../../game/sim';
import { game, heroStatsNow, toClimber, useFrame } from '../../store';
import { fightBegun, heroMoonWords, heroView } from '../climbView';
import { Bar } from '../common';
import { hpText } from '../lens';
import { css } from '../css';
import { SceneContext } from '../SceneLayer';

export function HeroSpot() {
  const box = useRef<HTMLDivElement>(null);
  const scene = useContext(SceneContext);
  const came = useRef({ move: '', unseen: false });
  useFrame(box);
  const run = game.run!;
  const c = hero(game);
  const stats = heroStatsNow();
  const view = heroView(run, c, stats);
  // An arrival that went by out of sight is over: the plate and shadow stand there, and the figure with them (FxLayer).
  const away = !!scene?.wasAway(performance.now());
  if (view.move !== came.current.move) {
    came.current = { move: view.move, unseen: away && view.move.startsWith('arrive') && fightBegun(run) };
    if (scene) scene.heroStood = came.current.unseen;
  }
  const move = came.current.unseen ? '' : view.move === 'walk-out' && view.alt ? 'walk-out alt' : view.move;
  const stacks = run.poison ? (run.poison.stacks?.length ?? 1) : 0;
  const moon = heroMoonWords(run);
  return (
    <div ref={box} class={`hero-wrap ${c.classId} ${move} ${run.poison ? 'poisoned' : ''}`} style={view.timed ? { animationDuration: `${run.phaseDuration / game.save.speed}s` } : undefined}>
      <div class="plate" style={css({ width: 124 })}>
        <div class="row-between plate-text shadowed">
          <span>{c.name}</span>
          {/* from six figures on, to three, or its plate grows past the words beside it (Blood Moon round 1, Nico) */}
          <span>{hpText(run.hp)}</span>
        </div>
        <Bar value={run.hp} max={stats.maxHp} color="#e5484d" class="hp" ghost back={away} />
        {run.ward > 0 && <Bar value={run.ward} max={Math.max(wardTop(c, stats), run.ward)} color="#3fe0c5" class="ward" />}
        {run.poison && <div class="plate-text shadowed poison-tag">Poisoned{stacks > 1 ? ` x${stacks}` : ''}</div>}
        {moon.length > 0 && <div class="plate-text shadowed poison-tag moon-tag">{moon.join(' · ')}</div>}
      </div>
      <div class="shadow" style={css({ width: 112 })} />
      {/* drawn on the canvas (FxLayer); this box only names it */}
      <button type="button" class="hero-box" aria-label={`${c.name} the ${CLASSES[c.classId].name}: open Character`} data-track="room-climber" onClick={toClimber} />
      {view.leveled && <div class="level-up">Level up!</div>}
    </div>
  );
}
