/**
 * The face-off before an attempt on the final boss (docs/specs/final-boss.md,
 * F6 to F10): the scene on its canvas (render/faceoff.ts) with its few words
 * over it, a tap to skip to the split frame, then Begin or Turn back.
 */

import { useEffect, useRef } from 'preact/hooks';
import { BLOOD_SUMMIT, CLASSES, FINAL_BOSS, FINAL_PHASES, FINAL_WEARS, SUMMIT, finalOf } from '../game/data';
import { hero, wornOf } from '../game/sim';
import { beginAttempt, game, leaveFaceoff, notifySoon, skipFaceoff, ui } from '../store';
import { FACE_BEATS, FACE_H, FACE_W, beatAt, paintFaceoff } from '../render/faceoff';
import type { FaceBeat } from '../render/faceoff';
import { addPainter, reducedMotion } from '../render/loop';
import { css } from './css';
import { climberLook } from './lantern';

/** What is written over the scene at each beat: the story's line, the climber's card, the boss's name. */
const WORDS: Record<FaceBeat, 'line' | 'card' | 'name' | null> = { line: 'line', walk: null, card: 'card', rise: 'card', name: 'name', vs: null };

export function FaceOff() {
  const f = ui.faceoff;
  const canvas = useRef<HTMLCanvasElement>(null);
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const climber = climberLook(c.classId, { weapon: wornOf(c, 'weapon'), offhand: wornOf(c, 'offhand'), armor: wornOf(c, 'armor') });
  const vs = !!f && (f.vs || reducedMotion());
  const at = f?.at ?? 0;
  const beat: FaceBeat = vs ? 'vs' : beatAt((performance.now() - at) / 1000);
  const wears = finalOf(f?.summit)?.wears ?? FINAL_WEARS;
  const shown = useRef(beat);
  shown.current = beat;

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const drawn = { shown: '' };
    return addPainter((now) => {
      const seconds = (now - at) / 1000;
      paintFaceoff(ctx, { climber, boss: wears }, seconds, vs, drawn);
      if (vs) return;
      // The words follow the scene: the page is redrawn when the beat moves on, and the split frame comes by itself at the end.
      if (seconds >= FACE_BEATS.vs) skipFaceoff();
      else if (beatAt(seconds) !== shown.current) notifySoon();
    });
  }, [at, vs, climber, wears]);

  if (!f) return null;
  const { width, height } = ui.layout;
  const s = Math.max(Math.ceil(width / FACE_W), Math.ceil(height / FACE_H));
  const summit = f.summit ?? SUMMIT.id;
  const blood = summit === BLOOD_SUMMIT.id;
  const boss = finalOf(summit)?.boss ?? FINAL_BOSS;
  const record = hero(game).towers[summit];
  const best = record?.attempts ? `Best so far: ${Math.floor((record.share ?? 0) * 100)}% of its health, phase ${record.phase ?? 1} of ${FINAL_PHASES.length}.` : 'No one has faced it yet.';
  const words = WORDS[beat];
  return (
    <div class={`faceoff ${vs ? 'vs' : 'play'}`} role="dialog" aria-label={`Facing ${boss.name}`} onClick={vs ? undefined : skipFaceoff} data-track="faceoff-skip">
      <canvas ref={canvas} class="face-scene" width={FACE_W} height={FACE_H} aria-hidden="true" style={css({ width: FACE_W * s, height: FACE_H * s, left: Math.round((width - FACE_W * s) / 2), top: Math.round((height - FACE_H * s) / 2) })} />
      {words === 'line' && <p class="face-line">{blood ? "The red moon is coming down. On the Blood Needle's summit, inside the ring of shards, what fell takes its shape again." : "The last seal is broken. On the Needle's summit, under a pale moon, the glass begins to crack."}</p>}
      {words === 'card' && (
        <div class="face-card">
          <b class="pix18">{cls.name}</b>
          <span>Level {c.level}</span>
        </div>
      )}
      {words === 'name' && (
        <div class="face-name">
          <span class="eyebrow">{blood ? 'THE THING BENEATH THE TOWERS, WHOLE AGAIN' : 'THE THING BENEATH THE TOWERS'}</span>
          <h1>{boss.name}</h1>
        </div>
      )}
      {vs && (
        <>
          <div class="face-side left">
            <b class="pix18">{cls.name}</b>
            <span>Level {c.level}</span>
          </div>
          <div class="face-side right">
            <b class="pix18">{boss.name}</b>
            <span>{FINAL_PHASES.length} phases</span>
          </div>
          <b class="face-vs" aria-hidden="true">
            VS
          </b>
          <div class="face-foot">
            <span class="soft fs16">{best} An attempt costs nothing and pays nothing.</span>
            <div class="face-btns">
              <button type="button" class="btn" data-track="faceoff-back" onClick={leaveFaceoff}>
                Turn back
              </button>
              <button type="button" class="btn primary" data-track="faceoff-begin" onClick={beginAttempt} ref={(el) => el?.focus()}>
                Begin
              </button>
            </div>
          </div>
        </>
      )}
      {!vs && <span class="face-skip dim fs15">Tap to skip</span>}
    </div>
  );
}
