/** The class select screen: each class on a pedestal, showing off its moves, with what its climber has earned so far. */

import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { BLOOD_FINAL_BOSS, BLOOD_SUMMIT, CLASSES, CLASS_SKILLS, FINAL_BOSS, SKILLS, STAT_INFO, SUMMIT, TOWERS, TOWER_ORDER } from '../game/data';
import type { Character, ClassId } from '../game/types';
import { PIECES, STAT_IDS } from '../game/types';
import { game, go, pickClass, tipProps, ui } from '../store';
import { classProblem, classesShown, skillText } from '../game/sim';
import { Confetti } from './Confetti';
import { HeroFigure } from './HeroFigure';
import { Sprite } from './Sprite';
import { fmt } from './common';
import { css } from './css';

/**
 * Step through a class's moves on a timer (not at all if the player asked for less motion). One that is `welcome` starts
 * as soon as its card has landed.
 */
function useShowcase(classId: ClassId, welcome: boolean): { act: string | null; actId: number } {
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
      welcome ? 1000 : 700 + 800 * classesShown(game.save).indexOf(classId),
    );
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [classId, welcome]);
  const moves = CLASSES[classId].showcase;
  return { act: n ? moves[(n - 1) % moves.length] : null, actId: n };
}

/** Where the cards stand one under the other and scroll (a phone), a card that is welcome is brought into view for its entrance. (Named, so a redraw does not run it again.) */
function intoView(card: HTMLElement | null) {
  const row = card?.parentElement;
  const screen = card?.closest('.class-select');
  // (clear of the Settings button, which stays at the top)
  if (row && screen) screen.scrollTop = row.offsetTop + card.offsetTop - 64;
}

/** A small count as a word, for a sentence. */
function countWord(n: number): string {
  return ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][n] ?? String(n);
}

/** How far a climber has come, in a line: its furthest tower, its gold, and the final boss once it has fallen to them. Null before the first climb. */
export function ownProgress(c: Character): string | null {
  const id = [...TOWER_ORDER].reverse().find((t) => c.towers[t].best > 0 || c.towers[t].cleared);
  if (!id) return null;
  const at = c.towers[id];
  const where = at.cleared ? `${TOWERS[id].name} cleared` : `${TOWERS[id].name}, floor ${at.best}`;
  return [where, `${fmt(c.gold)} gold`, ...(c.towers[BLOOD_SUMMIT.id]?.cleared ? [`${BLOOD_FINAL_BOSS.name} beaten`] : c.towers[SUMMIT.id].cleared ? [`${FINAL_BOSS.name} beaten`] : [])].join(' · ');
}

function ClassCard({ classId }: { classId: ClassId }) {
  const cls = CLASSES[classId];
  const char = game.save.chars[classId];
  const five = CLASS_SKILLS[classId];
  const started = char.level > 1;
  const own = ownProgress(char);
  // A class just found makes an entrance, the first time this screen shows it.
  const welcome = ui.welcome === classId;
  const show = useShowcase(classId, welcome);
  const locked = classProblem(game.save, classId);
  // Mid-climb, another class asks first: the climb would end (the first press armed it).
  const asking = ui.confirmClass === classId;
  return (
    <section class={`class-card${locked ? ' locked' : ''}${welcome ? ' welcome' : ''}`} ref={welcome ? intoView : undefined} style={css({ boxShadow: `0 0 0 4px ${cls.accent}, 0 0 0 8px #0b0a14` })}>
      {welcome && <Confetti />}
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
        {own && <div class="class-own">{own}</div>}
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
          {/* One tip a skill, with this climber's own numbers (QA systems 2.14). */}
          <div class="gear-line">
            {five.map((id) => (
              <span key={id} class="cs-skill" tabIndex={0} {...tipProps(SKILLS[id].name, skillText(char, id))}>
                <Sprite name={id} size={24} />
              </span>
            ))}
          </div>
        </div>
      </div>
      {locked ? (
        <button type="button" class="btn big locked-btn" aria-disabled="true" data-track={`locked ${classId}`} {...tipProps(`${cls.name}`, locked)}>
          Joins under the Blood Moon
        </button>
      ) : (
        // The card names the class, so the button need not: "Continue as Demon Hunter · level 8" was cut at both ends (Blood Moon round 1, Dana).
        <button type="button" class={`btn big${asking ? ' asking' : ''}`} aria-label={started && !asking ? `Continue as ${cls.name} · level ${char.level}` : undefined} style={css({ background: cls.accent, color: '#12101f', boxShadow: 'inset 0 4px 0 rgba(255,255,255,.45), inset 0 -4px 0 rgba(0,0,0,.25)' })} onClick={() => pickClass(classId)} {...(asking ? tipProps('Leave this climb?', `The climb underway ends here, as walking back does, and ${cls.name} takes over at the gate. Press again to switch.`) : {})}>
          {asking ? 'Leave this climb? It ends here.' : started ? `Continue · level ${char.level}` : `Climb as ${cls.name}`}
        </button>
      )}
    </section>
  );
}

export function ClassSelect() {
  const shown = classesShown(game.save);
  const back = !!game.save.classId && !!game.run;
  // Escape goes back, as on the Towers screen, where there is a climb to go back to; Settings over this screen closes first.
  useLayoutEffect(() => {
    if (!back) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !ui.settingsOpen && !ui.notice && go('main');
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [back]);
  return (
    <div class="screen class-select wall">
      <div class="hall-floor" />
      <div class="title-block">
        <h1 tabIndex={0} {...tipProps('Your climber', `${countWord(shown.length)} ways up the tower. Each brings three pieces of gear, raised with what the monsters drop. You can switch climber at any time. Each keeps their own level, gear, materials, gold and towers: nothing is shared.`)}>
          Choose your climber
        </h1>
      </div>
      <div class={`class-row${shown.length > 3 ? ' four' : ''}`}>
        {shown.map((id) => (
          <ClassCard classId={id} key={id} />
        ))}
      </div>
      {back && (
        <button type="button" class="btn back" onClick={() => go('main')}>
          Back to the tower
        </button>
      )}
    </div>
  );
}
