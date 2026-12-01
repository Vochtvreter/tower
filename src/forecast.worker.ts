import { simulate } from './game/forecast';
import type { Tally } from './game/forecast';
import type { Item, Save } from './game/types';

/** Plays forecast climbs off the main thread so the live climb keeps its frame rate. */

export interface ForecastJob {
  key: string;
  save: Save;
  towerId: string;
  wear: Item | null;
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
  const { key, save, towerId, wear, from, climbs } = e.data;
  const reply: ForecastReply = { key, from, tally: simulate(save, { towerId, wear, from, climbs }) };
  self.postMessage(reply);
};
