/**
 * The web worker that plays forecast climbs (`simulate` in game/forecast.ts) off the
 * main thread, for forecasting.ts and meditating.ts.
 */

import { simulate } from './game/forecast';
import type { Tally } from './game/forecast';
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
}

export interface ForecastReply {
  key: string;
  from: number;
  tally: Tally;
}

self.onmessage = (e: MessageEvent<ForecastJob>) => {
  const { key, save, towerId, build, from, climbs } = e.data;
  const reply: ForecastReply = { key, from, tally: simulate(save, { towerId, build, from, climbs }) };
  self.postMessage(reply);
};
