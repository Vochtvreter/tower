// The Blood Moon's towers measured, for scripts/blood.cjs: the balance bot clears the first five towers, hunts
// until the final boss falls (`autohunt`), and then climbs the five blood towers (`autoplay`), and this reports
// each blood tower's game hours, level, gold and how far it got, against the targets in docs/specs/blood-moon.md
// (B4: each set about 1.5x as long as the one before). The save at the win can be kept (`--save`) and reused
// (`--from`), since getting there takes most of the run.
import { applyTuning, type Tuning } from '../src/game/tuning';
import { SET_ONE_ORDER, SET_TWO_ORDER, SUMMIT, TOWERS } from '../src/game/data';
import { bandOwned, bloodMoon, chooseClass, hero, migrateSave, newGame, tierOf } from '../src/game/sim';
import { PIECES } from '../src/game/types';
import { autohunt, autoplay } from '../src/game/bot';
import type { ClassId, Game, Save } from '../src/game/types';

const SEED_STEP = 7919;
const GIVE_UP = 60 * 3600;
const hours = (s: number) => (s / 3600).toFixed(1);

/** The game as the final boss falls for a class and seed, or null when the bot does not get there. */
export function atTheWin(set: Tuning, classId: ClassId, seed: number): Save | null {
  applyTuning(set);
  const g = newGame(seed * SEED_STEP);
  chooseClass(g, classId);
  for (const id of SET_ONE_ORDER) autoplay(g, GIVE_UP, id);
  if (!hero(g).towers[SUMMIT.requires!].cleared) return null;
  const r = autohunt(g, 80 * 3600);
  if (!r.won) return null;
  return JSON.parse(JSON.stringify(g.save));
}

/** One line per blood tower, climbed from `save` (the game at the win). */
export function bloodReport(set: Tuning, save: Save, budgetHours: number): string {
  applyTuning(set);
  const g: Game = { save: migrateSave(JSON.parse(JSON.stringify(save)))!, run: null };
  const c = hero(g);
  if (!bloodMoon(g)) return `${c.classId}: the save is not past the final boss`;
  const lines = [`### ${c.classId}, level ${c.level} at the win`, '', '| Tower | Cleared | Hours | Top h | Farm h | Best | Floors | Level after | Gold after | Band owned | Next band | Tiers | Ranks |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let total = 0;
  for (const id of SET_TWO_ORDER) {
    const r = autoplay(g, budgetHours * 3600, id);
    total += r.seconds;
    const k = SET_ONE_ORDER.length + SET_TWO_ORDER.indexOf(id) + 1;
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    // When the top floor (its boss) was first reached: the hours after it are the boss's.
    const top = r.reached[TOWERS[id].floors.length];
    lines.push(`| ${TOWERS[id].numeral} ${TOWERS[id].name} | ${r.cleared ? 'yes' : 'no'} | ${hours(r.seconds)} | ${top ? hours(top.minutes * 60) : '-'} | ${hours(r.farmSeconds)} | ${r.best} | ${TOWERS[id].floors.length} | ${hero(g).level} | ${Math.round(hero(g).gold).toLocaleString('en-US')} | ${pct(bandOwned(hero(g), k))} | ${pct(bandOwned(hero(g), k + 1))} | ${PIECES.map((p) => tierOf(hero(g), p)).join('/')} | ${Object.values(hero(g).ranks).join(' ')} |`);
    if (!r.cleared) break;
  }
  lines.push('', `All five: ${hours(total)} game hours.`);
  return lines.join('\n');
}
