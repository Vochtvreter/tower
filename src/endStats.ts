/**
 * The end screen's figures (src/ui/EndScreen.tsx), worked out from a climber and the game's tables: the road it took
 * (the time between each stage's first clear, in the order the sets are climbed) and what it did on the way. Plain
 * functions of the data and a climber, so a new set of towers and its summit join the road with no upkeep.
 */

import { GEAR_LINES, SUMMITS, TOWERS, TOWER_ORDER, TOWER_SETS, finalOf } from './game/data';
import { answered, heroStats, shownPower } from './game/sim';
import type { Character } from './game/types';

/** One stretch of the road: a stage, the game seconds from the clear before it to its own, and the level it fell at. */
export interface Leg {
  /** The stage's id, or 'before' for the time from before the record was kept and 'since' for the time after the last clear. */
  id: string;
  name: string;
  seconds: number;
  /** The climber's level at the clear; missing on 'before' and 'since'. */
  level?: number;
  /** A summit only: the attempts made on its boss. */
  tries?: number;
}

/** Every stage in the order a climber meets them: each set's towers, then the summit that closes it. */
export function roadOrder(): string[] {
  return TOWER_SETS.flatMap((set) => {
    const last = set.towers[set.towers.length - 1];
    return [...set.towers, ...SUMMITS.filter((s) => s.requires === last).map((s) => s.id)];
  });
}

/** A stage's name on the road: a tower's own, a summit's boss. */
export function stageName(id: string): string {
  return finalOf(id)?.boss.name ?? TOWERS[id]?.name ?? SUMMITS.find((s) => s.id === id)?.name ?? id;
}

/** A stretch shorter than this share of the time climbed since the last clear is not worth a leg of its own. */
const SINCE_SHARE = 0.03;

/**
 * The road a climber took: a leg for each stage whose first clear was noted (`Deeds.at`), as long as the time
 * climbed between the clear before it and its own. A clear from before the record was kept has no time of its own:
 * it is part of one leg, 'before', up to the first clear that was noted. What was climbed after the last clear is 'since'.
 */
export function roadOf(c: Character): Leg[] {
  const at = c.deeds?.at ?? {};
  const legs: Leg[] = [];
  let from = 0;
  let unknown = false;
  for (const id of roadOrder()) {
    const mark = at[id];
    if (!mark) {
      if (c.towers[id]?.cleared) unknown = true;
      continue;
    }
    const [when, level] = mark;
    // A clear noted out of order (a save put right) takes no time back.
    const to = Math.max(from, when);
    if (unknown && legs.length === 0 && from === 0) {
      // Everything up to the first noted clear's own start is unknown: the leg before it takes it all, and the clear none.
      legs.push({ id: 'before', name: 'Before the record', seconds: to });
      legs.push({ id, name: stageName(id), seconds: 0, level, ...tries(c, id) });
    } else legs.push({ id, name: stageName(id), seconds: to - from, level, ...tries(c, id) });
    unknown = false;
    from = to;
  }
  const total = c.climbed ?? 0;
  const rest = Math.max(0, total - from);
  if (legs.length === 0) return [];
  if (rest > total * SINCE_SHARE) legs.push({ id: 'since', name: 'Since', seconds: rest });
  return legs;
}

function tries(c: Character, id: string): { tries?: number } {
  const n = c.towers[id]?.attempts;
  return n ? { tries: n } : {};
}

/** A stretch of game time in words: hours from one hour on, minutes under it. */
export function span(seconds: number): string {
  if (seconds >= 3600 * 10) return `${Math.round(seconds / 3600)} h`;
  if (seconds >= 3600) return `${(seconds / 3600).toFixed(1).replace(/\.0$/, '')} h`;
  return `${Math.max(0, Math.round(seconds / 60))} min`;
}

/** What felled the climber most often, and how many times; null when nothing has. */
export function nemesis(c: Character): [name: string, falls: number] | null {
  const all = Object.entries(c.deeds?.fellTo ?? {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return all.length ? all[0] : null;
}

/** The climber's counters, as label and number (or words), in the order shown. A counter that says nothing yet is left out. */
export function counters(c: Character): [label: string, value: number | string][] {
  const d = c.deeds;
  const rows: [string, number | string][] = [];
  if (d) {
    rows.push(['Climbs', d.climbs], ['Falls', d.falls], ['Kills', d.kills], ['Bosses felled', d.bosses], ['Gold earned', d.gold], ['Chests opened', d.chests]);
    if (d.hit > 0) rows.push(['Hardest hit', d.hit]);
    const worst = nemesis(c);
    if (worst) rows.push(['Nemesis', worst[0]]);
  }
  // A climber whose clears were never noted has no road: its towers and its tries at each final boss are said here.
  if (!Object.keys(d?.at ?? {}).length) {
    rows.push(['Towers cleared', TOWER_ORDER.filter((id) => c.towers[id]?.cleared).length]);
    for (const s of SUMMITS) if (c.towers[s.id]?.attempts) rows.push([`Tries at ${stageName(s.id).replace(/^The /, 'the ')}`, c.towers[s.id].attempts!]);
  }
  const lines = new Set(GEAR_LINES[c.classId].map((l) => l.id));
  rows.push(['Gear ranks', Object.entries(c.ranks).reduce((sum, [id, n]) => sum + (lines.has(id) ? n : 0), 0)]);
  rows.push(['Trainings', c.trained]);
  if (c.penta) rows.push(['Stones set', c.penta.board.filter((s) => s != null).length], ['Demons', answered(c.penta)]);
  return rows;
}

/** The climber's Power as the Character page shows it, with no tower's rule laid over it. */
export function powerOf(c: Character): number {
  return shownPower(heroStats(c));
}
