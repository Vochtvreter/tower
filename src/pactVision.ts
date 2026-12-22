/**
 * The vision of the pacts: the moon weighs every pact the demons offer, and every reroll waiting on offer, by playing
 * the climber's climbs in the place it stands with each bound in turn and with none, on the same dice, in forecast
 * workers, and keeps which took it deepest (`keepPactVision`, paid when it lands, as the board's vision is).
 */

import ForecastWorker from './forecast.worker?worker';
import type { ForecastJob, ForecastReply } from './forecast.worker';
import { FORECAST_BATCH, merge } from './game/forecast';
import type { Tally } from './game/forecast';
import { gainOver } from './game/optimize';
import { isSummit } from './game/data';
import { charOf, hero, imaginePact, keepPactVision, pactChoices, pactVisionProblem } from './game/sim';
import type { PactChoice, PactWeighed, Penta, Save } from './game/types';
import { game, notifySoon, saveNow, toast, waitsForCount } from './store';

/** Climbs each pact (and no pact) is played on: enough to tell a room apart in most towers, quick enough to watch. */
export const PACT_VISION_CLIMBS = 30;

interface Weighing {
  p: Penta;
  tower: string;
  choices: PactChoice[];
  tallies: (Tally | null)[];
  done: number;
  count: number;
  workers: Worker[];
}

let weighing: Weighing | null = null;

/** How far the vision of the pacts has come, 0 to 1, or null when none is being weighed for this board. */
export function pactVisionShare(p: Penta | undefined): number | null {
  if (!weighing || weighing.p !== p) return null;
  return weighing.done / weighing.count;
}

function stop() {
  for (const w of weighing?.workers ?? []) w.terminate();
  weighing = null;
}

/** The save to play for one choice (null: no pact bound), copied so nothing of the game moves. */
function saveWith(choice: PactChoice | null): Save {
  const save = JSON.parse(JSON.stringify({ ...game.save, climbs: [] })) as Save;
  const p = charOf(save)!.penta!;
  delete p.vision;
  delete p.pactVision;
  imaginePact(p, choice);
  return save;
}

/** Start the vision of the pacts; nothing when it cannot be paid or this board's is already being weighed. Another climber's still running is let go, unpaid. */
export function seekPactVision() {
  if (!game.save.classId) return;
  const c = hero(game);
  const p = c.penta;
  if (!p || weighing?.p === p || pactVisionProblem(p) || waitsForCount()) return;
  stop();
  const tower = game.run?.towerId ?? c.towerId;
  const choices = pactChoices(p);
  // Slot 0 is no pact at all: every choice is set beside it, climb by climb.
  const saves = [saveWith(null), ...choices.map(saveWith)];
  const jobs: ForecastJob[] = [];
  saves.forEach((save, i) => {
    for (let from = 0; from < PACT_VISION_CLIMBS; from += FORECAST_BATCH)
      jobs.push({ key: `${i}`, save, towerId: tower, build: null, from, climbs: Math.min(FORECAST_BATCH, PACT_VISION_CLIMBS - from) });
  });
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 2;
  const w: Weighing = { p, tower, choices, tallies: saves.map(() => null), done: 0, count: jobs.length, workers: [] };
  weighing = w;
  const fail = () => {
    if (weighing !== w) return;
    stop();
    toast('This browser cannot run the vision.');
    notifySoon();
  };
  try {
    for (let i = 0; i < Math.max(1, Math.min(4, cores - 1)); i++) {
      const worker = new ForecastWorker();
      worker.onerror = fail;
      worker.onmessage = (e: MessageEvent<ForecastReply>) => {
        if (weighing !== w) return;
        const slot = Number(e.data.key);
        const had = w.tallies[slot];
        w.tallies[slot] = had ? merge(had, e.data.tally) : e.data.tally;
        w.done++;
        notifySoon();
        const next = jobs.shift();
        if (next) worker.postMessage(next);
        else if (w.done === w.count) land(w);
      };
      w.workers.push(worker);
    }
  } catch {
    fail();
    return;
  }
  for (const worker of w.workers) {
    const next = jobs.shift();
    if (next) worker.postMessage(next);
  }
  notifySoon();
}

/**
 * Every climb is in: pay and keep what was found. A worker's message comes between the game's frames, so the page is
 * only told to redraw in the next one (`notifySoon`), never drawn here.
 */
function land(w: Weighing) {
  stop();
  const base = w.tallies[0]!;
  const rows: PactWeighed[] = w.choices.map((choice, i) => {
    const { gain, error } = gainOver(w.tallies[i + 1]!, base, 'depth');
    return { ...choice, gain, error };
  });
  const p = game.save.classId ? hero(game).penta : undefined;
  if (p === w.p && keepPactVision(p, { tower: w.tower, climbs: PACT_VISION_CLIMBS, rows })) saveNow();
  notifySoon();
}

/** How a weighed gain reads: rooms deeper a climb, or at a summit the share of the boss's health. */
export function gainText(gain: number, tower: string): string {
  const sign = gain >= 0 ? '+' : '−';
  if (isSummit(tower)) return `${sign}${Math.abs(gain * 100).toFixed(Math.abs(gain) < 0.1 ? 1 : 0)}% of its health`;
  const r = Math.abs(gain);
  return `${sign}${r.toFixed(r < 10 ? 1 : 0)} ${r.toFixed(1) === '1.0' ? 'room' : 'rooms'}`;
}
