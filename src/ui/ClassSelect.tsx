/** The class select screen: each class on a pedestal, showing off its moves. */

import { useEffect, useState } from 'preact/hooks';
import { CLASSES, CLASS_IDS, CLASS_SKILLS, SKILLS, STAT_INFO } from '../game/data';
import type { ClassId } from '../game/types';
import { PIECES, STAT_IDS } from '../game/types';
import { game, go, pickClass, tipProps } from '../store';
import { HeroFigure } from './HeroFigure';
import { Sprite } from './sprites';
import { css } from './css';

/** Step through a class's moves on a timer (not at all if the player asked for less motion). */
function useShowcase(classId: ClassId): { act: string | null; actId: number } {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    // The cards start out of step so they do not move in unison.
    const start = setTimeout(
      () => {
        setN(1);
        timer = setInterval(() => setN((v) => v + 1), 1700);
      },
      700 + 800 * CLASS_IDS.indexOf(classId),
    );
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [classId]);
  const moves = CLASSES[classId].showcase;
  return { act: n ? moves[(n - 1) % moves.length] : null, actId: n };
}

/** A small count as a word, for a sentence. */
function countWord(n: number): string {
  return ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][n] ?? String(n);
}

function ClassCard({ classId }: { classId: ClassId }) {
  const cls = CLASSES[classId];
  const char = game.save.chars[classId];
  const five = CLASS_SKILLS[classId];
  const started = char.level > 1;
  const show = useShowcase(classId);
  return (
    <section class="class-card" style={css({ boxShadow: `0 0 0 4px ${cls.accent}, 0 0 0 8px #0b0a14` })}>
      <div class="pedestal-stage">
        <div class="spot" style={css({ background: `radial-gradient(ellipse at 50% 50%, ${cls.accent}55 0, transparent 68%)` })} />
        <HeroFigure classId={classId} size={160} label={cls.name} act={show.act} actId={show.actId} />
        <div class="slab a" />
        <div class="slab b" />
      </div>
      <div class="stack6">
        <div class="row-between baseline">
          <h2 class="class-name" style={css({ color: cls.accent })}>{cls.name}</h2>
          <span class="style-tag">{cls.playStyle}</span>
        </div>
        <div class="class-tag">{cls.tagline}</div>
      </div>
      <div class="class-cols">
        <div class="stack8">
          {STAT_IDS.map((stat) => (
            <div class="row-between" key={stat}>
              <span>{STAT_INFO[stat].name}</span>
              <span class="pips5" role="img" aria-label={`${cls.pips[stat]} of 5`}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <i key={i} style={css({ background: i <= cls.pips[stat] ? STAT_INFO[stat].color : '#3c3470' })} />
                ))}
              </span>
            </div>
          ))}
        </div>
        <div class="stack6">
          {PIECES.map((slot) => {
            const piece = cls.pieces[slot];
            return (
              <div class="gear-line" key={slot}>
                <Sprite name={piece.icon} size={24} />
                {piece.name}
              </div>
            );
          })}
          <div class="gear-line" {...tipProps(`Five ${cls.skillWord}s`, `${five.map((id) => SKILLS[id].name).join(', ')}: all in use from the first climb.`)}>
            {five.map((id) => (
              <Sprite key={id} name={id} size={24} />
            ))}
          </div>
        </div>
      </div>
      <button type="button" class="btn big" style={css({ background: cls.accent, color: '#12101f', boxShadow: 'inset 0 4px 0 rgba(255,255,255,.45), inset 0 -4px 0 rgba(0,0,0,.25)' })} onClick={() => pickClass(classId)}>
        {started ? `Continue as ${cls.name} · level ${char.level}` : `Climb as ${cls.name}`}
      </button>
    </section>
  );
}

export function ClassSelect() {
  return (
    <div class="screen class-select wall">
      <div class="hall-floor" />
      <div class="title-block">
        <h1>Choose your climber</h1>
        <div>{countWord(CLASS_IDS.length)} ways up the tower. Each brings three pieces of gear, raised with what the monsters drop.</div>
      </div>
      <div class="class-row">
        {CLASS_IDS.map((id) => (
          <ClassCard classId={id} key={id} />
        ))}
      </div>
      <div class="class-note">You can switch climber at any time. Each keeps their own level, gear and materials; gold is shared.</div>
      {game.save.classId && game.run && (
        <button type="button" class="btn back" onClick={() => go('main')}>
          Back to the tower
        </button>
      )}
    </div>
  );
}
