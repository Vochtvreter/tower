/**
 * The scene after a climber's first win over the final boss (docs/specs/final-boss.md, F22): its power pours
 * into the moon, the moon turns red and the climber is thrown off the summit; then the words that the Blood Moon
 * has begun. A tap skips to the last frame, and a second goes back to the gate.
 */

import { useEffect, useRef } from 'preact/hooks';
import { CLASSES, FINAL_BOSS, FINAL_WEARS } from '../game/data';
import { hero, wornOf, newClassWaiting } from '../game/sim';
import { game, passBloodMoon, ui } from '../store';
import { FACE_H, FACE_W, MOON_END, paintMoonrise } from '../render/faceoff';
import { addPainter, reducedMotion } from '../render/loop';
import { css } from './css';
import { climberLook } from './lantern';

export function BloodMoon() {
  const m = ui.bloodMoon;
  const canvas = useRef<HTMLCanvasElement>(null);
  const c = hero(game);
  const climber = climberLook(c.classId, { weapon: wornOf(c, 'weapon'), offhand: wornOf(c, 'offhand'), armor: wornOf(c, 'armor') });
  const done = !!m && (m.done || reducedMotion());
  const at = m?.at ?? 0;

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const drawn = { shown: '' };
    return addPainter((now) => {
      const seconds = (now - at) / 1000;
      paintMoonrise(ctx, { climber, boss: FINAL_WEARS }, seconds, done, drawn);
      // The words come by themselves when the scene has played.
      if (!done && seconds >= MOON_END) passBloodMoon();
    });
  }, [at, done, climber]);

  if (!m) return null;
  const { width, height } = ui.layout;
  const s = Math.max(Math.ceil(width / FACE_W), Math.ceil(height / FACE_H));
  return (
    <div class="faceoff moonrise" role="dialog" aria-label="The Blood Moon has begun" onClick={done ? undefined : passBloodMoon} data-track="bloodmoon-skip">
      <canvas ref={canvas} class="face-scene" width={FACE_W} height={FACE_H} aria-hidden="true" style={css({ width: FACE_W * s, height: FACE_H * s, left: Math.round((width - FACE_W * s) / 2), top: Math.round((height - FACE_H * s) / 2) })} />
      {done ? (
        <div class="face-name">
          <span class="eyebrow">{FINAL_BOSS.name.toUpperCase()} HAS FALLEN</span>
          <h1>The Blood Moon</h1>
          <p>Its power has soaked into the moon and stained it red. Everything you have earned is still yours.</p>
          {newClassWaiting(game.save) && <p>A new climber has come: the {CLASSES[newClassWaiting(game.save)!].name} (Settings › Change class).</p>}
          <button type="button" class="btn primary" data-track="bloodmoon-continue" onClick={passBloodMoon} ref={(el) => el?.focus()}>
            Continue
          </button>
        </div>
      ) : (
        <span class="face-skip dim fs15">Tap to skip</span>
      )}
    </div>
  );
}
