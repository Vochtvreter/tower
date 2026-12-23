/**
 * The scene after a climber's first win over the final boss (docs/specs/final-boss.md, F22): its power pours
 * into the moon, the moon turns red and the climber is thrown off the summit; then the words that the Blood Moon
 * has begun. A tap skips to the last frame, and a second goes back to the gate.
 */

import { useEffect, useRef } from 'preact/hooks';
import { CLASSES, FINAL_BOSS, FINAL_WEARS, PACK_FROM } from '../game/data';
import { hero, wornOf, newClassWaiting } from '../game/sim';
import { loadBloodTowers } from '../graphics';
import { game, passBloodMoon, ui } from '../store';
import { FACE_H, FACE_W, MOON_END, paintMoonrise } from '../render/faceoff';
import { addPainter, reducedMotion } from '../render/loop';
import { focusOnce } from './common';
import { css } from './css';
import { sceneBox } from './FaceOff';
import { climberLook } from './lantern';

export function BloodMoon() {
  const m = ui.bloodMoon;
  const canvas = useRef<HTMLCanvasElement>(null);
  const c = hero(game);
  const climber = climberLook(c.classId, { weapon: wornOf(c, 'weapon'), offhand: wornOf(c, 'offhand'), armor: wornOf(c, 'armor') });
  const done = !!m && (m.done ||= reducedMotion());
  const at = m?.at ?? 0;
  // Its Continue leads to the blood towers: their pictures are fetched while the scene plays.
  useEffect(loadBloodTowers, []);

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
  const joined = newClassWaiting(game.save);
  const { width, height, portrait, side } = ui.layout;
  // Held upright the whole summit is framed across the screen, as the face-off's walk-in is: covering it showed only the empty middle.
  const box = sceneBox(width, height, false, !!portrait && !side);
  return (
    <div class="faceoff moonrise" role="dialog" aria-label="The Blood Moon has begun" onClick={done ? undefined : passBloodMoon} data-track="bloodmoon-skip">
      <canvas ref={canvas} class="face-scene" width={FACE_W} height={FACE_H} aria-hidden="true" style={css({ width: box.w * box.s, height: box.h * box.s, left: Math.round(box.x), top: Math.round(box.y) })} />
      {done ? (
        <div class="face-name">
          <span class="eyebrow">{FINAL_BOSS.name.toUpperCase()} HAS FALLEN</span>
          <h1>The Blood Moon</h1>
          <p>Its power has soaked into the moon and stained it red. Under its light the monsters wake again, stronger and crueler, and they no longer climb alone. Everything you have earned is still yours.</p>
          {/* What the moon changes, as the design page's card lists it (without its reset, which the owner dropped). */}
          <ul class="moon-list">
            <li>Five blood towers stand open past the Needle</li>
            <li>Their monsters have more health and hit harder</li>
            <li>Every monster has learned a new move</li>
            <li>From floor {PACK_FROM} they come in packs of two or three</li>
            <li>You keep the Pentagram, and monsters there drop stones of power to set in it</li>
          </ul>
          {/* Only one the moon has brought: a class that joined some other way has no part in this scene. */}
          {joined && CLASSES[joined].joins === 'moon' && <p>A new climber has come: the {CLASSES[joined].name} (Settings › Change class).</p>}
          <button type="button" class="btn primary" data-track="bloodmoon-continue" onClick={passBloodMoon} ref={focusOnce}>
            Continue
          </button>
        </div>
      ) : (
        <span class="face-skip dim fs15">Tap to skip</span>
      )}
    </div>
  );
}
