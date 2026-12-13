/**
 * Opening, closing and paging the Upgrades window (`ui.upgrades`). It
 * remembers the page it was left on, and what the climber was like when it
 * opened, for "what this visit has changed".
 */

import { CLASS_SKILLS } from '../game/data';
import { buildKey } from '../game/forecast';
import { PERKS } from '../game/data';
import type { PerkId } from '../game/data';
import { PACTS, STONES } from '../game/data';
import type { PactId } from '../game/data';
import { bestPlaceFor, bind, dropRoll, keepRoll, reroll, seePacts, graft, graftStepUps, grindJunk, junkSpare, recut, setJunk, setStone, stoneById, takeOut, transmute, undoGrind } from '../game/sim';
import { brew, condense, condensable, drink, research, setKeep } from '../game/sim';
import { POTIONS } from '../game/data';
import type { PotionId } from '../game/data';
import { boonOf, buyPerk, feedCraving, hero, levelProblem, levelUp, train, pieceUpgradesReady, topUpCravings } from '../game/sim';
import { play } from '../sound';
import type { BoonId, HeroStats, StatId } from '../game/types';
import { BOON_IDS, PIECES, STAT_IDS } from '../game/types';
import { act } from './saving';
import { game, heroStatsNow, menuStyle, ui } from './state';
import { toast } from './tips';
import { noteAlchemy, notePenta, noteRift } from './usage';
import type { GearTab, PageGroup, UpgradesPage, UpgradesView } from './state';

/** A stat as the Upgrades window shows it: health is the climber's most. */
export function shownStat(stats: HeroStats, stat: StatId): number {
  return stat === 'health' ? stats.maxHp : stats[stat];
}

/** The page and tab the window last showed, so it opens where the player left it. */
let lastPage: { page: UpgradesPage; gear: GearTab; skill: string | null; perk: string; pentaTab: 'stones' | 'pacts' } = { page: 'char', gear: 'weapon', skill: null, perk: 'eye', pentaTab: 'stones' };

/** The page the Upgrades window was last left on, which it opens on unless asked for another. */
export function lastUpgradesPage(): UpgradesPage {
  return lastPage.page;
}

/** The pages of each half of the Upgrades window, as the menus split it (docs/specs/menu.md), in the order they are shown. */
export const GROUP_PAGES: Record<PageGroup, UpgradesPage[]> = { climber: ['char', 'skills', 'gear'], camp: ['alchemy', 'rift', 'hunt', 'pentagram'] };

/** The half a page belongs to. */
export function groupOf(page: UpgradesPage): PageGroup {
  return GROUP_PAGES.camp.includes(page) ? 'camp' : 'climber';
}

/** The page each half was last left on. */
const lastIn: Record<PageGroup, UpgradesPage> = { climber: 'char', camp: 'rift' };

/** The page a half opens on: where it was left. */
export function lastPageIn(group: PageGroup): UpgradesPage {
  return lastIn[group];
}

/** The gear tab to open on: the one last shown if something there can be bought, else the first piece where something can (ux T6). */
function gearTab(): GearTab {
  if (lastPage.gear !== 'bag' && pieceUpgradesReady(game, lastPage.gear) > 0) return lastPage.gear;
  return PIECES.find((p) => pieceUpgradesReady(game, p) > 0) ?? lastPage.gear;
}

/** Open the Upgrades window (on `page`, or where it was last left). The climb keeps going behind it. */
export function openUpgrades(page?: UpgradesPage) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    const stats = heroStatsNow();
    const five = CLASS_SKILLS[c.classId] as string[];
    // Going from one half to the other (the tab bar): the half left keeps its page.
    if (ui.upgrades) lastIn[groupOf(ui.upgrades.page)] = ui.upgrades.page;
    const want = page ?? lastPage.page;
    // The Pentagram is each climber's own: another climber may not have one.
    const shown: UpgradesPage = want === 'pentagram' && !c.penta ? 'char' : want;
    ui.menu = false;
    ui.codex = null;
    ui.upgrades = {
      page: shown,
      // Only the tab bar splits the window: its halves are a press apart. The hub and the drawer keep every page in the row (menu test round 1).
      group: menuStyle() === 'dock' ? groupOf(shown) : null,
      gear: gearTab(),
      skill: lastPage.skill && five.includes(lastPage.skill) ? lastPage.skill : five[0],
      perk: lastPage.perk,
      place: 0,
      stone: null,
      pentaTab: lastPage.pentaTab,
      peek: {},
      bag: { q: '', tower: 'all', kind: 'all', used: false, held: false, sort: 'tower', page: 0 },
      before: Object.fromEntries(STAT_IDS.map((s) => [s, shownStat(stats, s)])) as Record<StatId, number>,
      boonsBefore: Object.fromEntries(BOON_IDS.map((b) => [b, boonOf(c, b)])) as Record<BoonId, number>,
      startKey: buildKey(c, game.run?.towerId ?? hero(game).towerId),
      startForecast: null,
      lastBuy: null,
      riftSlots: [],
      riftFed: [],
      leveled: null,
      arm: null,
    };
    topUpCravings(c);
    ui.upgrades.riftSlots = c.rift.cravings.map((k) => k.id);
    ui.tip = null;
  });
}

export function closeUpgrades() {
  act(() => {
    const u = ui.upgrades;
    if (u) lastPage = { page: u.page, gear: u.gear, skill: u.skill, perk: u.perk, pentaTab: u.pentaTab };
    if (u) lastIn[groupOf(u.page)] = u.page;
    ui.upgrades = null;
    ui.tip = null;
    // what the window said goes with it, rather than hang over the room (Blood Moon round 2, Carl)
    if (ui.toast?.upg) ui.toast = null;
  });
}

/**
 * Escape in the Upgrades window steps back before it closes (QA systems 2.12): an armed button is disarmed first,
 * then a stone picked in the pouch is put down, and only then does the window close.
 */
export function upgradesBack() {
  const u = ui.upgrades;
  if (!u) return;
  if (u.arm) viewUpgrades((v) => (v.arm = null));
  else if (u.page === 'pentagram' && u.stone != null) viewUpgrades((v) => (v.stone = null));
  else closeUpgrades();
}

/**
 * A button that asks before it acts (as an alteration's Learn does): with `ask`, the first press arms it under
 * `key` and the second runs it; anything else picked meanwhile disarms it. Without `ask` it runs at once.
 */
export function pressTwice(key: string, ask: boolean, run: () => void) {
  const u = ui.upgrades;
  if (!u) return;
  if (ask && u.arm?.id !== key) {
    viewUpgrades((v) => (v.arm = { id: key, at: Date.now() }));
    return;
  }
  viewUpgrades((v) => (v.arm = null));
  run();
}

/** Show the Timewarp page: the rift names its cravings from what the climber can spare now (the gear may have been bought since). */
export function showRift() {
  act(() => {
    if (!ui.upgrades || !game.save.classId) return;
    ui.upgrades.page = 'rift';
    topUpCravings(hero(game));
    ui.upgrades.riftSlots = hero(game).rift.cravings.map((k) => k.id);
    ui.upgrades.riftFed = [];
  });
}

/**
 * Buy levels on the Character page, one or as many as the experience pays for: the figure marks it with a pop and
 * the level-up sound plays (R2 ux T13: the biggest purchase in the window was silent, and the room's own "Level up!"
 * is under the window).
 */
export function buyLevels(all: boolean) {
  act(() => {
    const from = hero(game).level;
    while (!levelProblem(hero(game)) && !levelUp(game)) if (!all) break;
    const to = hero(game).level;
    if (to === from || !ui.upgrades) return;
    ui.upgrades.leveled = { n: (ui.upgrades.leveled?.n ?? 0) + 1, to, count: to - from };
    play('levelup');
  });
}

/** Train once, or (`all`) as many times as the experience and gold pay for, one after another. */
export function buyTrainings(all: boolean) {
  act(() => {
    if (!game.save.classId) return;
    while (!train(game)) if (!all) break;
  });
}

/** Condense `n` knowledge (or as many as the experience, gold and shelf allow). */
export function alchemyCondense(n: number | 'all') {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    const k = n === 'all' ? condensable(c) : n;
    if (k > 0 && condense(c, k)) noteAlchemy('condense', { n: k });
  });
}

/** Put a batch of each of `mats` into research for the recipe book. */
export function alchemyResearch(mats: string[]) {
  act(() => {
    if (!game.save.classId) return;
    if (research(hero(game), mats)) noteAlchemy('research', { batches: mats.length });
  });
}

/** Brew `n` potions of a recipe (fewer if the knowledge, reagent or shelf runs out). */
export function alchemyBrew(id: PotionId, n: number) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    let made = 0;
    while (made < n && brew(c, id)) made++;
    if (made > 0) {
      noteAlchemy('brew', { id, n: made });
      play('levelup');
      toast(made > 1 ? `${POTIONS[id].name} ×${made} set brewing` : `${POTIONS[id].name} set brewing`);
    }
  });
}

/** Drink a potion of a recipe now. */
export function alchemyDrink(id: PotionId) {
  act(() => {
    if (!game.save.classId) return;
    if (drink(hero(game), id)) {
      noteAlchemy('drink', { id });
      toast(`${POTIONS[id].name}: working`);
    }
  });
}

/** Keep a recipe up (the next is drunk when one runs out), or let it go. */
export function alchemyKeep(id: PotionId, on: boolean) {
  act(() => {
    if (!game.save.classId) return;
    setKeep(hero(game), id, on);
    noteAlchemy(on ? 'keep' : 'unkeep', { id });
  });
}

/** Feed the rift's craving at `index`. */
export function feedRift(index: number) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    const craving = c.rift.cravings?.[index];
    if (feedCraving(c, index) > 0 && craving) {
      noteRift('fed', { id: craving.id, want: craving.want, fill: craving.fill });
      ui.upgrades?.riftFed.push(craving.id);
    }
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

/* ------------------------------------------------------------------ */
/* The Pentagram                                                       */
/* ------------------------------------------------------------------ */

/** Do something to the climber's Pentagram (each says itself why it cannot), and note it when it was done. */
function onPenta(what: string, run: (p: NonNullable<ReturnType<typeof hero>['penta']>) => boolean | number, data: Record<string, string | number> = {}, said?: string | ((done: number | true) => string)) {
  act(() => {
    const p = game.save.classId ? hero(game).penta : undefined;
    if (!p) return;
    const done = run(p);
    if (!done) return;
    if (said) toast(typeof said === 'string' ? said : said(done));
    notePenta(what, data);
  });
}

/** Set a stone in a place (what sat there goes to the pouch). */
export function pentaSet(place: number, id: number) {
  onPenta('set', (p) => setStone(p, place, id), { place, id });
  viewUpgrades((u) => {
    u.place = place;
    u.stone = null;
  });
}

/** Show the Pentagram page's stones or its pacts; the pacts shown, every demon that answered has been seen (the tab's dot). */
export function pentaTab(tab: 'stones' | 'pacts') {
  act(() => {
    const u = ui.upgrades;
    if (!u) return;
    u.pentaTab = tab;
    u.arm = null;
    const p = game.save.classId ? hero(game).penta : undefined;
    if (tab === 'pacts' && p) seePacts(p);
  });
}

/** Open the Pentagram page, on the tab it was left at (the pacts there count as seen). */
export function showPentagram() {
  act(() => {
    const u = ui.upgrades;
    if (!u) return;
    u.page = 'pentagram';
    const p = game.save.classId ? hero(game).penta : undefined;
    if (u.pentaTab === 'pacts' && p) seePacts(p);
  });
}

/** Pick a stone in the pouch (or put it down): its target is where it is best put (`bestPlaceFor`), until a place is tapped. */
export function pentaPick(id: number) {
  act(() => {
    const u = ui.upgrades;
    const p = game.save.classId ? hero(game).penta : undefined;
    if (!u || !p) return;
    u.arm = null;
    u.line = null;
    if (u.stone === id) u.stone = null;
    else {
      u.stone = id;
      u.place = bestPlaceFor(p, id);
    }
  });
}

/** Tap a place on the board: with a stone picked that fits it, it becomes the stone's target (a tap never sets); else the place is shown. */
export function pentaTap(place: number, aim: boolean) {
  viewUpgrades((u) => {
    u.arm = null;
    u.line = null;
    // The board is the pouch's filter: a place tapped shows only what fits it, and the place tapped again shows the whole pouch.
    const again = !aim && u.stone == null && u.place === place && !!u.find;
    if (u.place !== place) u.cols = [];
    u.find = !again;
    u.place = place;
    if (!aim) u.stone = null;
  });
}

/** Show the whole pouch again (`on` false), or narrow it by a shard colour the stones must have (a colour pressed again is let go). */
export function pentaFind(on: boolean, colour?: number) {
  viewUpgrades((u) => {
    u.find = on;
    if (!on) u.cols = [];
    else if (colour !== undefined) u.cols = (u.cols ?? []).includes(colour) ? (u.cols ?? []).filter((c) => c !== colour) : [...(u.cols ?? []), colour];
  });
}

/** Send every stone in the pouch that is no step up anywhere it fits to the junk box. */
export function pentaJunkSpare() {
  onPenta('junk-spare', (p) => junkSpare(p), {}, (n) => `${n} to the junk box`);
}

export function pentaTakeOut(place: number) {
  onPenta('out', (p) => takeOut(p, place), { place });
}

/** Graft a stone from the pouch onto a place: it takes the place and the colours of the stone there, which is used up. */
export function pentaGraft(place: number, id: number) {
  const p = game.save.classId ? hero(game).penta : undefined;
  const s = p && stoneById(p, id);
  onPenta('graft', (q) => graft(q, place, id), { place, id }, s ? `${STONES[s.kind].name} grafted` : undefined);
  viewUpgrades((u) => {
    u.place = place;
    u.stone = null;
  });
}

/** Graft every surely better stone onto the place of its own kind it betters (`stepUps`), while the dust lasts. */
export function pentaGraftAll() {
  onPenta('graft-all', (p) => graftStepUps(p), {}, (n) => (n === 1 ? '1 stone grafted' : `${n} stones grafted`));
  viewUpgrades((u) => (u.stone = null));
}

export function pentaRecut(id: number, shard: number) {
  onPenta('recut', (p) => recut(p, id, shard), { id, shard });
}

export function pentaTransmute(id: number) {
  onPenta('transmute', (p) => transmute(p, id), { id });
}

export function pentaJunk(id: number, on: boolean) {
  act(() => {
    const p = game.save.classId ? hero(game).penta : undefined;
    if (p) setJunk(p, id, on);
    if (on && ui.upgrades?.stone === id) ui.upgrades.stone = null;
  });
}

export function pentaGrind() {
  onPenta('grind', (p) => grindJunk(p), {}, (dust) => `Ground to ${dust} dust`);
}

export function pentaUndo() {
  onPenta('undo', (p) => undoGrind(p), {}, 'Stones back in the pouch');
}

/** Bind a demon's pact (it takes the place of the one bound). */
export function pentaBind(id: PactId) {
  onPenta('bind', (p) => bind(p, id), { id }, `${PACTS[id].name} bound`);
}

/** Roll a pact's figures anew with soul power: the new roll waits to be kept or dropped. */
export function pentaReroll(id: PactId) {
  onPenta('reroll', (p) => reroll(p, id), { id });
}

/** Keep the figures a reroll offered. */
export function pentaKeepRoll(id: PactId) {
  onPenta('keep-roll', (p) => keepRoll(p, id), { id }, `New ${PACTS[id].name} kept`);
}

/** Go back to the pact's figures from before the reroll. */
export function pentaDropRoll(id: PactId) {
  onPenta('drop-roll', (p) => dropRoll(p, id), { id }, `${PACTS[id].name} kept as it was`);
}
