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
import type { AlchemyUpgrade } from '../game/sim';
import { arranging, dropVision, keepVision, takeVision, visionProblem, bestPlaceFor, buyUpgrade, upgradeLevel, carve, bind, dropRoll, keepRoll, reroll, seePacts, graft, graftStepUps, grindJunk, junkSpare, recut, setJunk, setStone, stoneById, takeOut, transmute, undoGrind } from '../game/sim';
import { brew, condense, condensable, drink, research, setKeep } from '../game/sim';
import { POTIONS } from '../game/data';
import type { PotionId } from '../game/data';
import { heroStats, ruleHere, shownPower } from '../game/sim';
import { boonOf, buyPerk, huntDone, huntShown, feedCraving, hero, levelProblem, levelUp, train, pieceUpgradesReady, topUpCravings } from '../game/sim';
import { play } from '../sound';
import type { BoonId, HeroStats, Penta, StatId } from '../game/types';
import { BOON_IDS, PIECES, STAT_IDS } from '../game/types';
import { act } from './saving';
import { game, heroStatsNow, ui } from './state';
import { toast } from './tips';
import { noteAlchemy, notePenta, noteRift } from './usage';
import type { GearTab, PentaTab, UpgradesPage, UpgradesView } from './state';
import { notifySoon } from './redraw';

/** A stat as the Upgrades window shows it: health is the climber's most, and health, power and armor are on the shown scale (`shown.ts`). */
export function shownStat(stats: HeroStats, stat: StatId): number {
  return stat === 'health' ? stats.maxHp : stat === 'power' ? shownPower(stats) : stats[stat];
}

/**
 * What the next level gives each stat as shown, with its point unplaced: the climber a level on beside the climber
 * now, each on its own scales. A level's plain growth times today's scale promised gains the level never gave (the
 * idle audit, 2026-12-16: level 2 promised +45 health and gave +21).
 */
export function levelGains(): Record<StatId, number> {
  const c = hero(game);
  const now = heroStatsNow();
  const next = heroStats({ ...c, level: c.level + 1 }, ruleHere(game));
  return Object.fromEntries(STAT_IDS.map((s) => [s, shownStat(next, s) - shownStat(now, s)])) as Record<StatId, number>;
}

/** The page and tab the window last showed, so it opens where the player left it. */
let lastPage: { page: UpgradesPage; gear: GearTab; skill: string | null; perk: string; pentaTab: PentaTab } = { page: 'char', gear: 'weapon', skill: null, perk: 'eye', pentaTab: 'stones' };

/** The page the Upgrades window was last left on, which it opens on unless asked for another. */
export function lastUpgradesPage(): UpgradesPage {
  return lastPage.page;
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
    const want = page ?? lastPage.page;
    // The Pentagram is each climber's own: another climber may not have one.
    // And the Hunt's page is gone once its tree is whole (`huntShown`).
    const shown: UpgradesPage = (want === 'pentagram' && !c.penta) || (want === 'hunt' && !huntShown(c)) ? 'char' : want;
    ui.codex = null;
    ui.upgrades = {
      page: shown,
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

/** Buy the next level of one of the alchemist's upgrades (bellows, a still) with what chests hold and gold. */
export function alchemyUpgrade(what: AlchemyUpgrade) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    if (!buyUpgrade(c, what)) return;
    noteAlchemy('upgrade', { id: what, n: upgradeLevel(c, what) });
    play('levelup');
    toast(what === 'bellows' ? 'Bellows: the still brews faster' : 'Another still set up');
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
    // The last rank of the tree folds the Hunt away: its page goes, and the Character page says what it gives.
    if (huntDone(hero(game))) {
      if (ui.upgrades?.page === 'hunt') ui.upgrades.page = 'char';
      toast('The Hunt is complete. Its perks are yours for good; the Character page keeps them.');
    }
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
export function pentaTab(tab: PentaTab) {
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

/** Carve a shard to a colour with a Moon Chisel (a chest's bonus). */
export function pentaCarve(id: number, shard: number, colour: number) {
  onPenta('carve', (p) => carve(p, id, shard, colour), { id, shard, colour }, 'Shard carved');
  viewUpgrades((u) => delete u.carve);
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

/** The vision being searched for now: the board it is for, and the search on a copy of it. Not saved: nothing is paid until it lands. */
let seeking: { p: Penta; search: ReturnType<typeof arranging>; from: number; found?: (number | null)[] } | null = null;
/** The milliseconds of a drawn frame a vision's search may take, and the least time it shows itself searching. */
const VISION_SLICE_MS = 4;
const VISION_SHOW_MS = 1200;

/** Start a vision (the Pentagram's own meditation): the search runs a little each frame (`stepVision`) and is paid when it lands. */
export function pentaVision() {
  act(() => {
    const u = ui.upgrades;
    const p = game.save.classId ? hero(game).penta : undefined;
    if (!u || !p || seeking || visionProblem(p)) return;
    dropVision(p);
    seeking = { p, search: arranging(structuredClone(p)), from: performance.now() };
    u.seeking = 0;
  });
}

/** A frame's share of the vision's search; when it ends, the vision is paid and kept (`keepVision`). Called by the game loop. */
export function stepVision() {
  if (!seeking) return;
  const job = seeking;
  const u = ui.upgrades;
  const p = game.save.classId ? hero(game).penta : undefined;
  if (!u || p !== job.p) {
    seeking = null;
    if (u) delete u.seeking;
    return;
  }
  const until = performance.now() + VISION_SLICE_MS;
  let share = u.seeking ?? 0;
  while (!job.found && performance.now() < until) {
    const step = job.search.next();
    if (step.done) job.found = step.value;
    else share = Math.max(share, step.value);
  }
  // The search is quick for a few stones: the bar still fills at a pace the eye can follow.
  const shown = Math.min(1, (performance.now() - job.from) / VISION_SHOW_MS);
  const found = job.found;
  if (!found || shown < 1) {
    u.seeking = found ? shown : Math.min(share, shown);
    notifySoon();
    return;
  }
  seeking = null;
  const board = found;
  act(() => {
    delete u.seeking;
    if (!keepVision(job.p, board)) return;
    notePenta('vision', {});
  });
}

/** Lay the vision's arrangement on the board. */
export function pentaTakeVision() {
  onPenta('vision-take', (p) => takeVision(p), {}, 'The board is laid as the vision showed');
  viewUpgrades((u) => {
    u.stone = null;
  });
}

/** Let the vision go. */
export function pentaDropVision() {
  onPenta('vision-drop', (p) => dropVision(p));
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
