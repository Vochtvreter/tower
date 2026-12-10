// Where a class's climbs end in a tower, for scripts/deaths.cjs: the balance
// bot plays up to the tower and through it, and every climb that fell is
// counted by its room and by what struck last.
import { applyTuning, type Tuning } from '../src/game/tuning';
import { TOWER_ORDER, TOWERS } from '../src/game/data';
import { chooseClass, newGame } from '../src/game/sim';
import { autoplay } from '../src/game/bot';
import type { ClassId } from '../src/game/types';

/** The balance report's seeds: seed `n` of a class is `n * SEED_STEP`. */
const SEED_STEP = 7919;
/** Game seconds a tower may take before the bot gives up on it. */
const GIVE_UP = 40 * 3600;

/** One room's falls: how many climbs ended there, and to what. */
interface Falls {
  count: number;
  by: Record<string, number>;
}

/** A table of where `classId`'s climbs ended in `tower` up to its first clear, over `seeds` journeys. */
export function deaths(set: Tuning, classId: ClassId, seeds: number, tower: string): string {
  applyTuning(set);
  const ends: Record<string, Falls> = {};
  let climbs = 0;
  for (let s = 1; s <= seeds; s++) {
    const g = newGame(s * SEED_STEP);
    chooseClass(g, classId);
    for (const id of TOWER_ORDER.slice(0, TOWER_ORDER.indexOf(tower))) autoplay(g, GIVE_UP, id);
    let cleared = false;
    autoplay(g, GIVE_UP, tower, undefined, (at, _seconds, moment) => {
      const result = at.run?.result;
      if (moment !== 'arrive' || cleared || !result) return;
      climbs++;
      if (result.outcome === 'cleared') {
        cleared = true;
        return;
      }
      const falls = (ends[`F${result.floor} ${result.roomName}`] ??= { count: 0, by: {} });
      const by = result.lastHit?.enemy ?? '?';
      falls.count++;
      falls.by[by] = (falls.by[by] ?? 0) + 1;
    });
  }
  const rooms = TOWERS[tower].floors.flatMap((f, i) => f.rooms.map((r) => `F${i + 1} ${r.name}`));
  const lines = [`${classId}, ${TOWERS[tower].name}: ${climbs} climbs on ${seeds} seeds, up to the first clear`];
  for (const room of rooms) {
    const falls = ends[room];
    if (!falls) continue;
    const by = Object.entries(falls.by).sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name} ${n}`).join(', ');
    lines.push(`${room.padEnd(22)} ${String(falls.count).padStart(4)} ${((100 * falls.count) / climbs).toFixed(0).padStart(3)}%  ${by}`);
  }
  return lines.join('\n');
}
