/**
 * Opening, closing and paging the Upgrades window (`ui.upgrades`). It
 * remembers the page it was left on, and what the climber was like when it
 * opened, for "what this visit has changed".
 */

import { CLASS_SKILLS } from '../game/data';
import { buildKey } from '../game/forecast';
import { PERKS } from '../game/data';
import type { ItemId, PerkId } from '../game/data';
import { buyPerk, feedCraving, hero, setAutoUse, topUpCravings, consumeItem } from '../game/sim';
import type { HeroStats, StatId } from '../game/types';
import { STAT_IDS } from '../game/types';
import { act } from './saving';
import { game, heroStatsNow, ui } from './state';
import { toast } from './tips';
import { noteRift } from './usage';
import type { GearTab, UpgradesPage, UpgradesView } from './state';

/** A stat as the Upgrades window shows it: health is the climber's most. */
export function shownStat(stats: HeroStats, stat: StatId): number {
  return stat === 'health' ? stats.maxHp : stats[stat];
}

/** The page and tab the window last showed, so it opens where the player left it. */
let lastPage: { page: UpgradesPage; gear: GearTab; skill: string | null; perk: string } = { page: 'char', gear: 'weapon', skill: null, perk: 'eye' };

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
      perk: lastPage.perk,
      item: null,
      peek: {},
      bag: { q: '', tower: 'all', kind: 'all', used: false, held: false, sort: 'tower', page: 0 },
      before: Object.fromEntries(STAT_IDS.map((s) => [s, shownStat(stats, s)])) as Record<StatId, number>,
      startKey: buildKey(c, game.run?.towerId ?? hero(game).towerId),
      startForecast: null,
      lastBuy: null,
    };
    topUpCravings(c);
    ui.tip = null;
  });
}

export function closeUpgrades() {
  act(() => {
    const u = ui.upgrades;
    if (u) lastPage = { page: u.page, gear: u.gear, skill: u.skill, perk: u.perk };
    ui.upgrades = null;
    ui.tip = null;
  });
}

/** Show the Timewarp page: the rift names its cravings from what the climber can spare now (the gear may have been bought since). */
export function showRift() {
  act(() => {
    if (!ui.upgrades || !game.save.classId) return;
    ui.upgrades.page = 'rift';
    topUpCravings(hero(game));
  });
}

/** Feed the rift's craving at `index`. */
export function feedRift(index: number) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    const craving = c.rift.cravings?.[index];
    if (feedCraving(c, index) > 0 && craving) noteRift('fed', { id: craving.id, want: craving.want, fill: craving.fill });
  });
}

/** Use `n` of an item from the bag: its buff gets their time (docs/specs/items.md). */
export function consumeItemNow(key: string, n = 1) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    if (consumeItem(c, key, n)) topUpCravings(c);
  });
}

/** Keep an item's buff going from the bag as it runs out, or stop. */
export function setItemAuto(id: ItemId, on: boolean) {
  act(() => {
    if (!game.save.classId) return;
    setAutoUse(hero(game), id, on);
  });
}

/** Buy the next rank of a perk of the Hunt with trophies and gold. */
export function buyPerkRank(id: PerkId) {
  act(() => {
    if (!game.save.classId || !buyPerk(game, id)) return;
    const rank = hero(game).perks[id];
    toast(PERKS[id].max > 1 ? `${PERKS[id].name}, rank ${rank}` : `${PERKS[id].name} learned`);
  });
}

/** Change what the Upgrades window shows (no game state changes). */
export function viewUpgrades(change: (u: UpgradesView) => void) {
  act(() => {
    if (ui.upgrades) change(ui.upgrades);
  });
}
