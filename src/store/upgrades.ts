/**
 * Opening, closing and paging the Upgrades window (`ui.upgrades`). It
 * remembers the page it was left on, and what the climber was like when it
 * opened, for "what this visit has changed".
 */

import { CLASS_SKILLS } from '../game/data';
import { buildKey } from '../game/forecast';
import { feedCraving, hero, topUpCravings } from '../game/sim';
import type { HeroStats, StatId } from '../game/types';
import { STAT_IDS } from '../game/types';
import { act } from './saving';
import { game, heroStatsNow, ui } from './state';
import type { GearTab, UpgradesPage, UpgradesView } from './state';

/** A stat as the Upgrades window shows it: health is the climber's most. */
export function shownStat(stats: HeroStats, stat: StatId): number {
  return stat === 'health' ? stats.maxHp : stats[stat];
}

/** The page and tab the window last showed, so it opens where the player left it. */
let lastPage: { page: UpgradesPage; gear: GearTab; skill: string | null } = { page: 'char', gear: 'weapon', skill: null };

/** Open the Upgrades window (on `page`, or where it was last left). The climb keeps going behind it. */
export function openUpgrades(page?: UpgradesPage) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    const stats = heroStatsNow();
    const five = CLASS_SKILLS[c.classId] as string[];
    ui.upgrades = {
      page: page ?? lastPage.page,
      gear: lastPage.gear,
      skill: lastPage.skill && five.includes(lastPage.skill) ? lastPage.skill : five[0],
      peek: {},
      bag: { q: '', tower: 'all', kind: 'all', used: false, held: false, sort: 'tower', page: 0 },
      before: Object.fromEntries(STAT_IDS.map((s) => [s, shownStat(stats, s)])) as Record<StatId, number>,
      startKey: buildKey(c, game.run?.towerId ?? game.save.towerId),
      startForecast: null,
      lastBuy: null,
    };
    topUpCravings(game.save, c);
    ui.tip = null;
  });
}

export function closeUpgrades() {
  act(() => {
    const u = ui.upgrades;
    if (u) lastPage = { page: u.page, gear: u.gear, skill: u.skill };
    ui.upgrades = null;
    ui.tip = null;
  });
}

/** Show the Timewarp page: the rift names its cravings from what the climber can spare now (the gear may have been bought since). */
export function showRift() {
  act(() => {
    if (!ui.upgrades || !game.save.classId) return;
    ui.upgrades.page = 'rift';
    topUpCravings(game.save, hero(game));
  });
}

/** Feed the rift's craving at `index`. */
export function feedRift(index: number) {
  act(() => {
    if (game.save.classId) feedCraving(hero(game), index);
  });
}

/** Change what the Upgrades window shows (no game state changes). */
export function viewUpgrades(change: (u: UpgradesView) => void) {
  act(() => {
    if (ui.upgrades) change(ui.upgrades);
  });
}
