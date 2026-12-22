// The Pentagram's stone farm measured, for scripts/stones.cjs: the balance bot climbs the five blood towers from a
// save at the win, then farms each of them for a few game hours, counting the stones found (kills, elites, bosses
// and chests, as the game drops them). From each tower's stones an hour and its odds of each tier (`stoneTierOdds`)
// it works out the tier V stones an hour, and plays boards stone by stone with the bot's rule (`botPenta`: no
// transmuting, so a player gets there sooner) for the stones and hours to a board with every place at a tier.
import { applyTuning, type Tuning } from '../src/game/tuning';
import { SET_TWO_ORDER, STONE_TIERS, TOWERS } from '../src/game/data';
import { beginClimb, bloodMoon, botPenta, enterTower, findStone, hero, migrateSave, newPenta, rollStoneTier, step, stoneById, stoneTierOdds } from '../src/game/sim';
import { autoplay, manage } from '../src/game/bot';
import type { Game, Save } from '../src/game/types';

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Stones a game hour the bot finds farming `towerId` for `farmHours`, on a copy of the game. */
function stonesAnHour(from: Game, towerId: string, farmHours: number): { stones: number; climbs: number } {
  const g: Game = { save: JSON.parse(JSON.stringify(from.save)), run: null };
  enterTower(g, towerId);
  const p = hero(g).penta!;
  const first = p.next;
  const runs = g.save.runCount;
  const dt = 0.05;
  for (let t = 0; t < farmHours * 3600; t += dt) {
    if (g.run!.phase === 'gate') {
      manage(g);
      beginClimb(g);
    }
    step(g, dt);
  }
  return { stones: (hero(g).penta!.next - first) / farmHours, climbs: (g.save.runCount - runs) / farmHours };
}

/** The stones it takes, found in `towerId`, until every place holds a stone of `tier` or higher: the median of `boards` boards. */
export function stonesToBoard(towerId: string, tier: number, boards: number, giveUp = 400000): number {
  const counts: number[] = [];
  for (let b = 0; b < boards; b++) {
    const p = newPenta(1000 + b * 7919);
    let n = 0;
    const full = () => p.board.every((id) => (stoneById(p, id)?.tier ?? 0) >= tier);
    while (n < giveUp) {
      n++;
      const found = findStone(p, rollStoneTier(p, towerId)).stone;
      // The bot's rule changes the board only for a stone that could be set higher somewhere.
      if (found && found.tier >= tier) {
        botPenta(p);
        if (full()) break;
      } else if (n % 30 === 0) botPenta(p);
    }
    counts.push(n);
  }
  return median(counts);
}

/** The farm report for one save at the win: a line per blood tower. */
export function stoneReport(set: Tuning, save: Save, farmHours: number, boards: number): string {
  applyTuning(set);
  const g: Game = { save: migrateSave(JSON.parse(JSON.stringify(save)))!, run: null };
  const c = hero(g);
  if (!bloodMoon(g)) return `${c.classId}: the save is not past the final boss`;
  for (const id of SET_TWO_ORDER) if (!autoplay(g, 80 * 3600, id).cleared) return `${c.classId}: the bot did not clear ${TOWERS[id].name}`;
  const top = STONE_TIERS;
  const lines = [`### ${c.classId}, level ${hero(g).level}, every blood tower cleared`, '', `| Tower | Climbs/h | Stones/h | ${Array.from({ length: top }, (_, i) => `T${i + 1}`).join(' | ')} | T${top} stones/h | Stones to a T${top} board | Hours to a T${top} board |`, `|---|---|---|${'---|'.repeat(top)}---|---|---|`];
  for (const id of SET_TWO_ORDER) {
    const r = stonesAnHour(g, id, farmHours);
    const odds = stoneTierOdds(id);
    const need = stonesToBoard(id, top, boards);
    lines.push(`| ${TOWERS[id].numeral} ${TOWERS[id].name} | ${r.climbs.toFixed(1)} | ${r.stones.toFixed(1)} | ${odds.map((x) => `${(x * 100).toFixed(1)}%`).join(' | ')} | ${(r.stones * odds[top - 1]).toFixed(2)} | ${need} | ${(need / r.stones).toFixed(0)} |`);
  }
  return lines.join('\n');
}

/** How soon a new board fills for one save at the win: the bot climbs the blood towers until every place holds a stone. */
export function fillReport(set: Tuning, save: Save, giveUpHours = 40): string {
  applyTuning(set);
  const g: Game = { save: migrateSave(JSON.parse(JSON.stringify(save)))!, run: null };
  const c = hero(g);
  if (!bloodMoon(g)) return `${c.classId}: the save is not past the final boss`;
  let before = 0;
  let now = 0;
  let first = -1;
  let half = -1;
  let full = -1;
  let where = '';
  const dt = 0.05;
  for (const id of SET_TWO_ORDER) {
    now = 0;
    const r = autoplay(g, (giveUpHours * 3600 - before) | 0, id, undefined, undefined, () => {
      now += dt;
      if (full >= 0) return;
      const p = hero(g).penta!;
      const set = p.board.filter((x) => x != null).length;
      if (first < 0 && p.next > 1) first = before + now;
      if (half < 0 && set >= 5) half = before + now;
      if (set >= p.board.length) {
        full = before + now;
        where = TOWERS[id].name;
      }
    });
    before += r.seconds;
    if (full >= 0 || !r.cleared) break;
  }
  const h = (s: number) => (s < 0 ? 'never' : `${(s / 60).toFixed(0)} min`);
  return `${c.classId}: first stone after ${h(first)}, five places set after ${h(half)}, every place set after ${h(full)}${where ? ` (in ${where})` : ''}`;
}
