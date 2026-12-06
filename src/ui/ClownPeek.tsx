import { useEffect, useState } from 'preact/hooks';
import { CLASSES, classOpen } from '../game/data';
import type { ClassId } from '../game/types';
import { game, ui, unlockClass } from '../store';
import { Confetti } from './Confetti';
import { HeroFigure } from './HeroFigure';
import { css } from './css';

/** The secret climber, and the only way to find them: catch them peeking. */
const SECRET: ClassId = 'clown';
/** How often the dice are rolled while the game is in view, and the chance each time: about once in eight hours of play. */
const ROLL_MS = 60_000;
const CHANCE = 1 / 480;
/** How long the head stays up (the rise, a look round, the duck back down: `clown-peek` in styles.css). */
const PEEK_MS = 7000;
/** How long the clown stays out to take a bow once caught. */
const BOW_MS = 5000;

/** Whether the main screen is in view with nothing over it, so a peek can be seen and caught. */
function inView(): boolean {
  return ui.screen === 'main' && !!game.run && !ui.meditation && !ui.planner && !ui.settingsOpen && !ui.notice && !document.hidden;
}

/**
 * The easter egg: on very rare occasions the clown pops its head up from the
 * bottom of the main screen for a few seconds. Clicking it finds the clown
 * for good (`save.unlocked`); it is the only way to. Luck here is the page's
 * own (`Math.random`), not the climb's: the simulation never knows about it.
 */
export function ClownPeek() {
  const [peek, setPeek] = useState<{ id: number; x: number; caught: boolean } | null>(null);
  const found = classOpen(game.save, SECRET);

  useEffect(() => {
    if (found) return;
    const timer = setInterval(() => {
      if (inView() && Math.random() < CHANCE) setPeek({ id: Date.now(), x: 0.06 + Math.random() * 0.82, caught: false });
    }, ROLL_MS);
    return () => clearInterval(timer);
  }, [found]);

  useEffect(() => {
    if (!peek) return;
    const timer = setTimeout(() => setPeek(null), peek.caught ? BOW_MS : PEEK_MS);
    return () => clearTimeout(timer);
  }, [peek?.id, peek?.caught]);

  if (!peek || (!peek.caught && (found || !inView()))) return null;
  const cls = CLASSES[SECRET];
  const catchIt = () => {
    setPeek({ ...peek, caught: true });
    unlockClass(SECRET);
  };
  return (
    <div class={`clown-peek ${peek.caught ? 'caught' : ''}`} style={css({ left: `calc(${(peek.x * 100).toFixed(1)}% - 72px)` })}>
      {peek.caught && (
        <div class="peek-bubble" role="status">
          Honk! You found {cls.heroName} the {cls.name}. Climb as the clown from Settings, Change class.
        </div>
      )}
      <div class="peek-window">
        <div class="peek-body">
          {peek.caught ? (
            <HeroFigure classId={SECRET} size={96} act="bow" actId={1} />
          ) : (
            <button type="button" class="peek-hit" aria-label="A clown peeking up" onClick={catchIt}>
              <HeroFigure classId={SECRET} size={96} />
            </button>
          )}
          {peek.caught && <Confetti />}
        </div>
      </div>
    </div>
  );
}
