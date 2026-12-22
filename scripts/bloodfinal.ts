// The Blood Moon's final boss measured, for scripts/bloodfinal.cjs (docs/specs/blood-final.md): from a save past
// the Blood Needle's clear, what an attempt on the Unsealed Reborn takes of its health with the climber as it is,
// without its pact and with an empty Pentagram, and how many hours of the bot's grind (`autofinal`) the win takes
// with the whole Pentagram, with no pact bound, with no stone over tier III, and with an empty board.
import { applyTuning, type Tuning } from '../src/game/tuning';
import { BLOOD_SUMMIT, SET_TWO_ORDER } from '../src/game/data';
import { enterTower, hero, migrateSave } from '../src/game/sim';
import { autofinal, autoplay, manage } from '../src/game/bot';
import { simulate } from '../src/game/forecast';
import { atTheWin } from './blood';
import { hours } from './kit';
import type { Character, ClassId, Game, Save } from '../src/game/types';

/** How much of the Pentagram a measurement leaves the climber: all of it, no pact, the board as it stood (never improved), or nothing. */
export type Mode = 'full' | 'nopact' | 'tier3' | 'empty';
export const MODES: Mode[] = ['full', 'nopact', 'tier3', 'empty'];

/** The game as the Blood Needle is first cleared for a class and seed, or null when the bot does not get there. */
export function atTheDoor(set: Tuning, classId: ClassId, seed: number, giveUp = 80 * 3600): Save | null {
  const win = atTheWin(set, classId, seed);
  if (!win) return null;
  const g: Game = { save: migrateSave(win)!, run: null };
  for (const id of SET_TWO_ORDER) if (!autoplay(g, giveUp, id).cleared) return null;
  return JSON.parse(JSON.stringify(g.save));
}

/** Take from a climber's Pentagram what `mode` leaves out. */
function strip(c: Character, mode: Mode) {
  const p = c.penta;
  if (!p || mode === 'full') return;
  if (mode === 'tier3') {
    let changed = false;
    for (const id of p.board) {
      const s = p.stones.find((x) => x.id === id);
      if (s && s.tier > 3) {
        s.tier = 3;
        changed = true;
      }
    }
    if (changed) p.rev += 1;
    return;
  }
  if (p.bound !== undefined) {
    delete p.bound;
    p.rev += 1;
  }
  if (mode === 'empty' && p.board.some((x) => x != null)) {
    p.board = p.board.map(() => null);
    delete p.turns;
    p.rev += 1;
  }
}

const open = (save: Save): Game => ({ save: migrateSave(JSON.parse(JSON.stringify(save)))!, run: null });

/** What attempts take of the boss's health from `save` as it stands, in each mode: the average share and the share won. */
export function attemptsFrom(set: Tuning, save: Save, climbs: number): Record<Mode, { share: number; wins: number; pact: string }> {
  applyTuning(set);
  const out = {} as Record<Mode, { share: number; wins: number; pact: string }>;
  for (const mode of MODES) {
    const g = open(save);
    // At the summit's gate, so the bot binds the pact it would for this fight.
    enterTower(g, BLOOD_SUMMIT.id);
    strip(hero(g), mode);
    manage(g);
    strip(hero(g), mode);
    const t = simulate(g.save, { towerId: BLOOD_SUMMIT.id, climbs });
    const shares = (t.each ?? []).map((x) => Math.min(1, Math.max(0, x[1] - 1)));
    out[mode] = { share: shares.reduce((a, b) => a + b, 0) / Math.max(1, shares.length), wins: t.clears / t.climbs, pact: hero(g).penta?.bound ?? '-' };
  }
  return out;
}

/** The bot's grind from `save` to the boss's fall in a mode: the hours it took (null when the budget ran out) and each attempt's share. */
export function grindFrom(set: Tuning, save: Save, mode: Mode, budgetHours: number, every = 1800) {
  applyTuning(set);
  const g = open(save);
  const r = autofinal(g, budgetHours * 3600, every, (gg) => strip(hero(gg), mode));
  return { classId: hero(g).classId, mode, won: r.won, hours: r.won ? +hours(r.seconds) : null, level: hero(g).level, attempts: r.attempts, first: r.tries[0]?.share ?? 0, tries: r.tries.map((x) => `${hours(x.t)}h ${Math.round(x.share * 100)}%`) };
}
