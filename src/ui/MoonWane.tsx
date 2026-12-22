/**
 * The act's ending (docs/specs/blood-moon.md, B22): after a climber's first clear of the Blood Needle the red drains
 * from the moon over the Needle's broken tip, then the end screen (`EndScreen.tsx`): what the climber's whole climb came to. Played once
 * by itself for each climber, and again from the Towers screen. A tap skips to the end screen.
 */

import { useEffect, useRef } from 'preact/hooks';
import { hero, wornOf } from '../game/sim';
import { game, passEnding, ui } from '../store';
import { FACE_H, FACE_W, WANE_END, paintMoonwane } from '../render/faceoff';
import { addPainter, reducedMotion } from '../render/loop';
import { css } from './css';
import { EndScreen } from './EndScreen';
import { climberLook } from './lantern';

export function MoonWane() {
  const e = ui.ending;
  const canvas = useRef<HTMLCanvasElement>(null);
  const c = hero(game);
  const climber = climberLook(c.classId, { weapon: wornOf(c, 'weapon'), offhand: wornOf(c, 'offhand'), armor: wornOf(c, 'armor') });
  const done = !!e && (e.done || reducedMotion());
  const at = e?.at ?? 0;

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const drawn = { shown: '' };
    return addPainter((now) => {
      const seconds = (now - at) / 1000;
      paintMoonwane(ctx, { climber }, seconds, done, drawn, reducedMotion());
      // The words come by themselves when the scene has played.
      if (!done && seconds >= WANE_END) passEnding();
    });
  }, [at, done, climber]);

  if (!e) return null;
  const { width, height } = ui.layout;
  const s = Math.max(Math.ceil(width / FACE_W), Math.ceil(height / FACE_H));
  return (
    <div class="faceoff moonrise ending" role="dialog" aria-label="The Blood Moon wanes" onClick={done ? undefined : passEnding} data-track="ending-skip">
      <canvas ref={canvas} class="face-scene" width={FACE_W} height={FACE_H} aria-hidden="true" style={css({ width: FACE_W * s, height: FACE_H * s, left: Math.round((width - FACE_W * s) / 2), top: Math.round((height - FACE_H * s) / 2) })} />
      {done ? (
        <EndScreen />
      ) : (
        <span class="face-skip dim fs15">Tap to skip</span>
      )}
    </div>
  );
}
