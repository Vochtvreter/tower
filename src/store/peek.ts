/**
 * The peek (docs/specs/clown.md, C2): on very rare occasions the secret climber puts his head up over the foot of the
 * main screen, looks round for a few seconds and ducks. Clicked, he is found for good and takes a bow, and there is no
 * other way to find him. The loop steps this once a frame. The luck is the page's own, never the simulation's, and
 * nothing here draws: `src/ui/ClownPeek.tsx` shows `ui.peek`.
 */

import type { ActKind, ClassId } from '../game/types';
import { findClass, hero, isAttempt, isFound } from '../game/sim';
import { reducedMotion } from '../render/loop';
import { play } from '../sound';
import { playerThere } from './away';
import { notifySoon } from './redraw';
import { look } from './saving';
import { game, live, ui } from './state';

/** Who peeks. */
const SECRET: ClassId = 'clown';

/** How often the dice are rolled, in seconds the player was there to see him, and the chance each time: about once in eight hours of them. */
export const PEEK_ROLL_SECONDS = 60;
export const PEEK_CHANCE = 1 / 480;
/** How long he stays up: the rise, a look round and the duck (`peek` in styles.css). */
export const PEEK_SECONDS = 7;
/** How long he stays out once caught: the leap, his bow and the way down (`peek-out` in styles.css). */
export const BOW_SECONDS = 5;
/**
 * What he does while he is out, each at its second: a bow as soon as he has landed, and at the end his feet go from
 * under him. (A player who asked for less motion sees him stand there.)
 */
export const PEEK_ACTS: { at: number; act: Exclude<ActKind, 'attack'> }[] = [
  { at: 0.6, act: 'bow' },
  { at: 4.1, act: 'pratfall' },
];

/** Seconds counted towards the next roll. */
let counted = 0;

/** Whether the main screen is in view with nothing over it: the one place he can be seen, and caught. */
function inView(): boolean {
  if (!live() || document.hidden || ui.screen !== 'main' || !game.save.classId || !game.run) return false;
  return !ui.upgrades && !ui.codex && !ui.settingsOpen && !ui.meditation && !ui.faceoff && !ui.bloodMoon && !ui.ending && !ui.counting;
}

/**
 * Whether he may come up now: he is not found yet, the main screen is in view, the player is there to see it, the
 * camera stands still, nothing is going on that he would spoil (an attempt on a final boss, a first clear shown at its
 * gate), and the game can save: a find that is not kept would be a joke at the player's expense.
 */
export function canPeek(): boolean {
  if (ui.peek || isFound(game.save, SECRET) || !inView()) return false;
  const clearCard = game.run?.phase === 'gate' && hero(game).newClear === game.run.towerId;
  return playerThere() && !ui.cameraNext && !ui.waking && !ui.saveWarning && !isAttempt(game.run) && !clearCard;
}

/**
 * Once a frame, from the loop: count the time he may come up in and roll for it, or, with him up, take him through his
 * act and send him away once his time is over or something covers the main screen. While he is away it is a few
 * comparisons.
 */
export function stepPeek(elapsed: number) {
  const now = performance.now();
  const p = ui.peek;
  if (p) {
    const seconds = (now - p.at) / 1000;
    if (!inView() || seconds >= (p.caught ? BOW_SECONDS : PEEK_SECONDS)) {
      ui.peek = null;
      notifySoon();
    } else if (p.caught && !reducedMotion() && seconds >= (PEEK_ACTS[p.acts]?.at ?? Infinity)) {
      play(PEEK_ACTS[p.acts++].act);
      notifySoon();
    }
    return;
  }
  if (!canPeek()) return;
  // A gap between two turns is not time the player sat watching, however long the climb makes up for.
  counted += Math.min(elapsed, 1);
  if (counted < PEEK_ROLL_SECONDS) return;
  counted = 0;
  if (Math.random() >= PEEK_CHANCE) return;
  ui.peek = { at: now, x: Math.random(), caught: false, acts: 0 };
  notifySoon();
}

/**
 * The player clicked him: he is theirs for good. (`look`, not `act`: nothing the climber holds changes, so a click on
 * him never has to wait for a count of time away.)
 */
export function catchPeek() {
  const p = ui.peek;
  if (!p || p.caught) return;
  look(() => {
    findClass(game.save, SECRET);
    ui.peek = { ...p, caught: true, at: performance.now() };
  });
  play('honk');
}
