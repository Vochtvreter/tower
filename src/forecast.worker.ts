/**
 * The web worker that plays forecast climbs (`simulate` in game/forecast.ts) off the
 * main thread, for forecasting.ts, pactVision.ts and the pools of climbPool.ts.
 */

import { simulate } from './game/forecast';
import type { Tally } from './game/forecast';
import type { Upgrade } from './game/sim';
import type { Build, Save } from './game/types';

/** Plays forecast climbs off the main thread so the live climb keeps its frame rate. */

export interface ForecastJob {
  key: string;
  save: Save;
  towerId: string;
  /** The build to try on the climber, or null for the climber as they are. */
  build: Build | null;
  /** Index of the first climb in this batch. */
  from: number;
  climbs: number;
  /** An upgrade to imagine bought first (meditation), if any. */
  upgrade?: Upgrade | null;
}

export interface ForecastReply {
  key: string;
  from: number;
  tally: Tally;
}

self.onmessage = (e: MessageEvent<ForecastJob>) => {
  const { key, save, towerId, build, from, climbs, upgrade } = e.data;
  const reply: ForecastReply = { key, from, tally: simulate(save, { towerId, build, from, climbs, upgrade }) };
  self.postMessage(reply);
};
