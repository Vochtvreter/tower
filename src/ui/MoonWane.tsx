/**
 * The act's ending (docs/specs/blood-moon.md, B22): after a climber's first clear of the Blood Needle the red drains
 * from the moon over the Needle's broken tip, then a few closing words and what the climber's run came to. Played once
 * by itself for each climber, and again from the Towers screen. A tap skips to the last frame, and a second goes back.
 */

import { useEffect, useRef } from 'preact/hooks';
import { BLOOD_FINAL_BOSS, BLOOD_SUMMIT, DEMONS, SUMMIT, TOWER_ORDER } from '../game/data';
import { answered, hero, wornOf } from '../game/sim';
import { game, passEnding, ui } from '../store';
import { FACE_H, FACE_W, WANE_END, paintMoonwane } from '../render/faceoff';
import { addPainter, reducedMotion } from '../render/loop';
import { css } from './css';
import { climberLook } from './lantern';

/** What the climber's run came to, as label and figure. */
function summary(): [string, string][] {
  const c = hero(game);
  const cleared = TOWER_ORDER.filter((id) => c.towers[id]?.cleared).length;
  const rows: [string, string][] = [
    ['Towers cleared', `${cleared} of ${TOWER_ORDER.length}`],
    ['The Unsealed', c.towers[SUMMIT.id]?.cleared ? 'Beaten' : 'Standing'],
    [BLOOD_FINAL_BOSS.name.replace(/^The Unsealed /, 'And '), c.towers[BLOOD_SUMMIT.id]?.cleared ? 'Beaten' : 'Standing'],
    ['Level', `${c.level}`],
    ['Demons answered', `${c.penta ? answered(c.penta) : 0} of ${DEMONS.length}`],
  ];
  // Counted since it was first kept, so a climber from before then shows none.
  if ((c.climbed ?? 0) >= 3600) rows.push(['Hours climbed', `${Math.round(c.climbed! / 3600)}`]);
  return rows;
}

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
        <div class="face-name">
          <span class="eyebrow">THE UNSEALED REBORN HAS FALLEN</span>
          <h1>The Blood Moon wanes</h1>
          <p>The red drains from the moon, and the Needle's shards go dark. The towers are quiet, for now.</p>
          <dl class="ending-run">
            {summary().map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <button type="button" class="btn primary" data-track="ending-continue" onClick={passEnding} ref={(el) => el?.focus()}>
            Continue
          </button>
        </div>
      ) : (
        <span class="face-skip dim fs15">Tap to skip</span>
      )}
    </div>
  );
}
