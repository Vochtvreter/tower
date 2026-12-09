/**
 * The towers on a real calendar (docs/specs/pacing.md), loaded by
 * scripts/calendar.cjs. The balance bot plays a climber through every tower
 * for a kind of player: at the game (it buys at every gate), away with the
 * tab open (the climber climbs alone on the away rule and buys nothing) or
 * with the game closed (nothing happens).
 */

import { activateWarp, beginClimb, chooseClass, enterTower, hero, newGame, restRift, spendWarp, step, tierOf } from '../src/game/sim';
import { FARM_SECONDS, feedRift, manage, newRiftTally } from '../src/game/bot';
import { AWAY_CAP_HOURS, AWAY_FULL_HOURS, TOWER_ORDER, T_GATE } from '../src/game/data';
import { applyTuning } from '../src/game/tuning';
import type { Tuning } from '../src/game/tuning';
import { PIECES } from '../src/game/types';
import type { ClassId } from '../src/game/types';

/** One stretch of a day, in hours of the day: at the game, away with the tab open, or with the game closed. */
interface Span {
  from: number;
  to: number;
  mode: 'active' | 'open' | 'closed';
}

export interface Player {
  name: string;
  /** A day as spans from hour 0 to 24, in order. */
  day: Span[];
}

/** A day from its sessions (start hour, minutes at the game). Between them the tab is `day` from 7 to 23 and `night` otherwise. */
function dayOf(sessions: [number, number][], day: 'open' | 'closed', night: 'open' | 'closed'): Span[] {
  const out: Span[] = [];
  let at = 0;
  const gap = (to: number) => {
    for (const [a, b, mode] of [[0, 7, night], [7, 23, day], [23, 24, night]] as [number, number, 'open' | 'closed'][]) {
      const from = Math.max(at, a);
      const end = Math.min(to, b);
      if (end > from) out.push({ from, to: end, mode });
    }
  };
  for (const [start, minutes] of sessions) {
    gap(start);
    out.push({ from: start, to: start + minutes / 60, mode: 'active' });
    at = start + minutes / 60;
  }
  gap(24);
  return out;
}

/** The kinds of player the pacing is sized for. */
export const PLAYERS: Record<string, Player> = {
  marathon: { name: 'At the game 16 hours a day', day: dayOf([[7, 16 * 60]], 'closed', 'closed') },
  engaged: { name: 'Five check-ins, 2 hours a day at the game, the tab always open', day: dayOf([[7.5, 15], [12.5, 15], [17.5, 15], [20, 60], [22.75, 15]], 'open', 'open') },
  casual: { name: '10 minutes in the morning, 20 in the evening, the tab always open', day: dayOf([[8, 10], [20, 20]], 'open', 'open') },
  evening: {
    name: '30 minutes in the evening, the tab open 3 hours after, then closed',
    day: [{ from: 0, to: 19, mode: 'closed' }, { from: 19, to: 19.5, mode: 'active' }, { from: 19.5, to: 22.5, mode: 'open' }, { from: 22.5, to: 24, mode: 'closed' }],
  },
  sitdown: { name: '45 minutes a day, the game closed otherwise', day: dayOf([[20, 45]], 'closed', 'closed') },
  // The sit-down player if time with the game closed counted as time away: what offline earnings would give.
  offline: { name: '45 minutes a day, the rest counted as time away', day: dayOf([[20, 45]], 'open', 'open') },
};

/** One tower of a journey, as the climber left it. */
export interface TowerLeg {
  /** Game hours in the tower, the boss farm included, and up to the clear. */
  gameHours: number;
  clearHours: number;
  climbs: number;
  level: number;
  trained: number;
  /** Gear ranks and tiers held, over every line and piece. */
  ranks: number;
  tiers: number;
  /** The longest wait between first reaching one floor and the next (or the clear), in game hours, and the floor waited on. */
  dryHours: number;
  dryFloor: number;
}

export interface CalendarResult {
  player: string;
  classId: ClassId;
  seed: number;
  rift: boolean;
  /** Real days from the first session's start to each tower's clear (and its tiers, as the bot buys them before moving on). */
  cleared: number[];
  towers: TowerLeg[];
  /** Hours at the game, game hours climbed, and warps started, by the end. */
  activeHours: number;
  gameHours: number;
  warps: number;
}

export interface CalendarOptions {
  /** A tuning set laid over the game's dials for this journey. */
  tuning?: Tuning;
  /** Hours added to the away window, full and cap alike, for each tower cleared. */
  windowPerTower?: number;
  /** Give up after this many days. */
  maxDays?: number;
}

/** Play one climber through every tower as `playerId` plays, feeding the rift and running its warps if `rift`. */
export function playCalendar(playerId: string, classId: ClassId, seed: number, rift: boolean, opt: CalendarOptions = {}): CalendarResult {
  const tuning = opt.tuning ?? {};
  applyTuning(tuning);
  const baseFull = AWAY_FULL_HOURS;
  const baseCap = AWAY_CAP_HOURS;
  const player = PLAYERS[playerId];
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  const dt = 0.05;
  const tally = newRiftTally();
  const cleared: number[] = [];
  const towers: TowerLeg[] = [];
  const start = player.day.find((s) => s.mode === 'active')!.from / 24;
  let index = 0;
  // Game seconds in this tower, and at its clear; game seconds when each floor was first reached.
  let towerSeconds = 0;
  let clearedAt = Infinity;
  let floorAt: Record<number, number> = {};
  let climbs = 0;
  // Real seconds since the first day's midnight, and when the player was last at the game.
  let now = 0;
  let lastSeen = 0;
  let active = 0;
  let game = 0;
  let done = false;

  const progress = () => g.save.towers[TOWER_ORDER[index]];
  const tiered = () => PIECES.every((p) => tierOf(hero(g), p) > index);

  const leg = (): TowerLeg => {
    const floors = Object.keys(floorAt).map(Number).sort((a, b) => a - b);
    const times = [...floors.map((f) => floorAt[f]), clearedAt];
    let dry = 0;
    let dryFloor = floors[0] ?? 1;
    for (let i = 1; i < times.length; i++) {
      if (times[i] - times[i - 1] > dry) {
        dry = times[i] - times[i - 1];
        dryFloor = floors[i - 1];
      }
    }
    const c = hero(g);
    return {
      gameHours: towerSeconds / 3600,
      clearHours: clearedAt / 3600,
      climbs,
      level: c.level,
      trained: c.trained,
      ranks: Object.values(c.ranks).reduce((a, b) => a + b, 0),
      tiers: PIECES.reduce((a, p) => a + tierOf(c, p), 0),
      dryHours: dry / 3600,
      dryFloor,
    };
  };

  /** What the player does at a gate while at the game. False when the last tower is done. */
  const atGate = (): boolean => {
    manage(g);
    if (rift) {
      feedRift(g, tally);
      if (activateWarp(g.save, hero(g))) tally.warps++;
    }
    const last = index === TOWER_ORDER.length - 1;
    if (progress().cleared && (last || tiered() || towerSeconds - clearedAt >= FARM_SECONDS)) {
      cleared.push(now / 86400 - start);
      towers.push(leg());
      if (last) return false;
      index++;
      towerSeconds = 0;
      clearedAt = Infinity;
      floorAt = {};
      climbs = 0;
      if (opt.windowPerTower) {
        const more = opt.windowPerTower * index;
        applyTuning({ ...tuning, AWAY_FULL_HOURS: baseFull + more, AWAY_CAP_HOURS: baseCap + more });
      }
      enterTower(g, TOWER_ORDER[index]);
      manage(g);
    }
    return true;
  };

  for (let day = 0; day < (opt.maxDays ?? 60) && !done; day++) {
    for (const span of player.day) {
      const end = day * 86400 + span.to * 3600;
      now = Math.max(now, day * 86400 + span.from * 3600);
      if (span.mode === 'closed') {
        // Nothing happens, and a page just loaded has just been seen.
        now = end;
        lastSeen = now;
        continue;
      }
      const present = span.mode === 'active';
      while (now < end) {
        if (g.run!.phase === 'gate') {
          if (present && !atGate()) {
            done = true;
            break;
          }
          // The gate's countdown before the next climb.
          now += T_GATE / g.save.speed;
          if (present) active += T_GATE / g.save.speed;
          beginClimb(g);
          climbs++;
        }
        if (present) lastSeen = now;
        g.away = present ? undefined : Math.max(1, now - lastSeen);
        step(g, dt);
        const real = dt / g.save.speed;
        now += real;
        game += dt;
        towerSeconds += dt;
        if (present) active += real;
        spendWarp(g.save, hero(g), dt);
        restRift(g.save, hero(g), dt);
        const best = progress().best;
        if (floorAt[best] === undefined) floorAt[best] = towerSeconds;
        if (progress().cleared && clearedAt === Infinity) clearedAt = towerSeconds;
      }
      if (done) break;
      if (present) lastSeen = now;
    }
  }
  applyTuning({});
  return { player: playerId, classId, seed, rift, cleared, towers, activeHours: active / 3600, gameHours: game / 3600, warps: tally.warps };
}
