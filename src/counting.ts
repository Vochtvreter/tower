/**
 * Counts what a long absence brought while the page goes on drawing (docs/specs/idle.md, A11): the pay
 * (`payingAbsence`) asks for climbs, seconds of work, which forecast workers play one climb a job. It is worked out
 * on a copy of the game, so until the count lands (`land`) the game itself stands as it was, and a count let go (the
 * page closed, another tab took over) has changed nothing. Where workers cannot run, or stop answering, the climbs
 * left are played on the page, a few milliseconds' worth a turn.
 */

import { openPool } from './climbPool';
import type { ClimbPool } from './climbPool';
import { payAbsence, payingAbsence, playSample } from './game/absence';
import type { AbsencePay, Round, Sample } from './game/absence';
import type { Tally } from './game/forecast';
import type { Game } from './game/types';

/** The climbs of an absence being counted. */
export interface Count {
  /** How far it has come, 0 to 1. */
  share(): number;
  /** A turn of the game loop, `seconds` after the last: takes the climbs that are in and asks for more. True once it can land. */
  turn(seconds: number): boolean;
  /** Pay the game it was made for, from the climbs played. */
  land(g: Game): AbsencePay | null;
  /** Let it go: nothing was paid. */
  stop(): void;
}

/** Workers that give no climb for this long, by the page's own turns, are given up on (the longest climb takes a slow phone about two seconds). */
const SILENT_SECONDS = 15;
/** A turn counts as this many seconds at most: a page in the background gets one a minute, and its workers as little time. */
const TURN_SECONDS = 1;
/** Milliseconds a turn spends playing climbs on the page when there are no workers (one climb at least). */
const PAGE_MS = 8;

/** One climb of the round being played. */
interface Climb {
  sample: Sample;
  from: number;
  tally: Tally | null;
}

/** Which climbs a round asks for, to tell that the pay asks for the same ones as it lands. */
function named(round: Round): string {
  return round.samples.map((s) => `${s.towerId}/${s.from}/${s.climbs}`).join(' ');
}

/** Start counting what the stretch from `from` to `to` seconds away brings, for the game as it stands. */
export function countAbsence(g: Game, from: number, to: number): Count {
  const paying = payingAbsence({ ...g, save: structuredClone({ ...g.save, climbs: [] }), run: structuredClone(g.run) }, from, to);
  /** The rounds played so far, which the landing is answered from. */
  const played: { asked: string; climbs: Tally[][] }[] = [];
  let next = paying.next();
  let climbs: Climb[] = [];
  /** Where the count stood as the round began, and where it stands once the round is in. */
  let span = [0, 0];
  /** Undefined until climbs are first asked for; null once there are no workers to play them. */
  let pool: ClimbPool | null | undefined;
  let silent = 0;

  /** Set the workers on the round the pay waits for. */
  const ask = () => {
    if (next.done) return void pool?.stop();
    const { samples, share } = next.value;
    span = [span[1], share];
    climbs = samples.flatMap((sample) => Array.from({ length: sample.climbs }, (_, i): Climb => ({ sample, from: sample.from + i, tally: null })));
    if (pool === undefined) pool = openPool(() => (pool = null));
    silent = 0;
    pool?.run(
      climbs.map(({ sample, from: dice }, i) => ({ key: `${i}`, save: sample.save, towerId: sample.towerId, build: null, from: dice, climbs: 1 })),
      (key, tally) => {
        climbs[Number(key)].tally = tally;
        silent = 0;
      },
      () => {},
    );
  };
  ask();

  return {
    share: () => (next.done ? 1 : span[0] + ((span[1] - span[0]) * climbs.filter((c) => c.tally).length) / climbs.length),
    turn(seconds) {
      if (next.done) return true;
      const open = climbs.filter((c) => !c.tally);
      if (pool && open.length && (silent += Math.min(seconds, TURN_SECONDS)) > SILENT_SECONDS) {
        pool.stop();
        pool = null;
      }
      if (!pool && open.length) {
        const until = performance.now() + PAGE_MS;
        do {
          const c = open.shift()!;
          [c.tally] = playSample({ ...c.sample, from: c.from, climbs: 1 });
        } while (open.length && performance.now() < until);
      }
      if (open.length) return false;
      // The round is in: each sample's climbs in order.
      let at = 0;
      const tallies = next.value.samples.map((s) => climbs.slice(at, (at += s.climbs)).map((c) => c.tally!));
      played.push({ asked: named(next.value), climbs: tallies });
      next = paying.next(tallies);
      ask();
      return !!next.done;
    },
    land(game) {
      const rounds = [...played];
      // The game waited, so the pay asks for the climbs it asked for on the copy; any other is played here and now.
      return payAbsence(game, from, to, (round) => {
        const had = rounds.shift();
        return had?.asked === named(round) ? had.climbs : round.samples.map(playSample);
      });
    },
    stop() {
      pool?.stop();
    },
  };
}
