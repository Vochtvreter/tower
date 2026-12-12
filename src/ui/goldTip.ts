/**
 * The tip on the gold counters (the top bar's and the Upgrades window's): where the gold is earned and spent,
 * and, worked out when the tip opens, how much of it the open gear ranks and the Hunt will take and how much is
 * spare for the rift (`goldNeeds`, `openRanksGold`, `huntGold`), so gold that waits on materials does not
 * read as gold with no use (playtest round 3, B3).
 */

import { GOLD, gaugeWorth, hero, huntGold, openRanksGold, spareOf } from '../game/sim';
import { game, showTip, tipHandlers } from '../store';
import { fmt } from './common';

/** What the climber's gold is waiting for, in a sentence or two. */
export function goldWaits(): string {
  const c = hero(game);
  const open = openRanksGold(c);
  const spare = spareOf(c, GOLD);
  const perks = huntGold(c);
  const out: string[] = [];
  if (open > 0) out.push(`The gear ranks open to you take ${fmt(open)} in all, as their materials come.`);
  if (perks > 0) out.push(`The Hunt's perks still take ${fmt(perks)}.`);
  if (spare > 0) {
    // What the spare is worth to the rift, so a pile reads as fuel with a size (playtest round 4: "546,667 gold for +2%").
    const pct = Math.floor((spare * 100) / gaugeWorth(c, GOLD));
    const worth = pct >= 1 ? `, about ${pct}% of a warp's gauge` : '';
    out.push(`${fmt(spare)} is more than the ranks your materials pay for and the next training need: the rift takes it${worth}.`);
  }
  return out.join(' ');
}

/** Tip props for a gold counter: `intro`, then `goldWaits` as the tip opens. */
export function goldTipProps(intro: string) {
  return { ...tipHandlers((el) => showTip(el, { kind: 'text', title: 'Gold', body: `${intro} ${goldWaits()}`.trim() })), 'data-tip': 'Gold' };
}
