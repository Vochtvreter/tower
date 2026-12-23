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
import { fits, grindStones, put, putBetter, putWay, surelyBetter, lightsAt, pouchOf, setAuto, settle, arranging, dropVision, keepVision, takeVision, visionProblem, bestPlaceFor, buyUpgrade, upgradeLevel, carve, autoReroll, bind, dropRoll, keepRoll, reroll, seePacts, recut, setStone, stoneById, takeOut, undoGrind } from '../game/sim';
import { alchemyOpen, brew, condense, condensable, drink, research, steep, setAddition, setKeep, setRepeat } from '../game/sim';
import { offerSides, sendAway, trade } from '../game/sim';
import { FINDS, MAT_NAME, POTIONS } from '../game/data';
import type { PotionId } from '../game/data';
import { heroStats, ruleHere, shownPower } from '../game/sim';
import { boonOf, buyPerk, huntDone, huntShown, feedCraving, hero, levelProblem, levelUp, train, pieceUpgradesReady, topUpCravings } from '../game/sim';
import { play } from '../sound';
import type { BoonId, HeroStats, Penta, StatId, Stone } from '../game/types';
import { BOON_IDS, PIECES, STAT_IDS } from '../game/types';
import { act, look, waitsForCount } from './saving';
import { game, heroStatsNow, ui } from './state';
import { toast } from './tips';
import { noteAlchemy, noteMerchant, notePenta, notePlan, noteRift } from './usage';
import { addStep, moveStep, removeStep, setPlanOn, setStepCount, unlockStep } from '../game/sim';
import { PLAN_GOLD, PLAN_XP, rarityOf } from '../game/data';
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

/** Each stat as the window shows it. */
const figuresOf = (stats: HeroStats) => Object.fromEntries(STAT_IDS.map((s) => [s, shownStat(stats, s)])) as Record<StatId, number>;

/** Open the Upgrades window (on `page`, or where it was last left). The climb keeps going behind it. */
export function openUpgrades(page?: UpgradesPage) {
  look(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    const five = CLASS_SKILLS[c.classId] as string[];
    const want = page ?? lastPage.page;
    // The Pentagram is each climber's own: another climber may not have one.
    // And the Hunt's page is gone once its tree is whole (`huntShown`).
    const shown: UpgradesPage = (want === 'pentagram' && !c.penta) || (want === 'hunt' && !huntShown(c)) || ((want === 'merchant' || want === 'alchemy') && !alchemyOpen(c)) ? 'char' : want;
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
      before: { plain: figuresOf(heroStats(c)), weighing: figuresOf(heroStats(c, 'weighing')) },
      boonsBefore: Object.fromEntries(BOON_IDS.map((b) => [b, boonOf(c, b)])) as Record<BoonId, number>,
      startKey: buildKey(c, game.run?.towerId ?? hero(game).towerId, null, false),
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
  look(() => {
    const u = ui.upgrades;
    if (u) lastPage = { page: u.page, gear: u.gear, skill: u.skill, perk: u.perk, pentaTab: u.pentaTab };
    ui.upgrades = null;
    ui.tip = null;
    // a question asked in it (Go to that tower?) is not still standing there next time
    ui.confirmTravel = null;
    ui.confirmFrom = null;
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
  else if (u.page === 'pentagram' && (u.stone != null || u.fix != null || u.find || u.bulk || u.pentaTab !== 'stones')) pentaClose();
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
  if (waitsForCount()) return;
  viewUpgrades((v) => (v.arm = null));
  run();
}

/** Show the Timewarp page: the rift names its cravings from what the climber can spare now (the gear may have been bought since). */
export function showRift() {
  look(() => {
    if (!ui.upgrades || !game.save.classId) return;
    ui.upgrades.page = 'rift';
    ui.upgrades.lastBuy = null;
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

/** Research the same materials again each time a research ends. */
export function alchemyRepeat(on: boolean) {
  act(() => {
    if (!game.save.classId) return;
    setRepeat(hero(game), on);
    noteAlchemy(on ? 'repeat' : 'unrepeat');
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

/** Trade one lot of a merchant's offer. */
export function merchantTrade(id: number) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    const o = c.merchant?.offers.find((x) => x.id === id);
    if (!o) return;
    const { give, get } = offerSides(c, o);
    if (!trade(c, id)) return;
    // What kind of trade and the gold it moved, never which materials (usage-tracking.md).
    const gold = (sides: typeof give) => sides.reduce((n, s) => n + (s.mat === 'gold' ? s.n : 0), 0);
    noteMerchant('trade', { kind: o.kind, gold: gold(get) - gold(give) });
    play('levelup');
  });
}

/** Send the merchant away: he comes back with new offers. */
export function merchantNewOffers() {
  act(() => {
    if (!game.save.classId) return;
    if (sendAway(hero(game))) noteMerchant('away');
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

/** Steep up to `n` pale bottles of a recipe into its moon form `id` (fewer if the bottles, twins, shelf or still run out). */
export function alchemySteep(id: PotionId, n: number) {
  act(() => {
    if (!game.save.classId) return;
    const c = hero(game);
    let made = 0;
    while (made < n && steep(c, id)) made++;
    if (made > 0) {
      noteAlchemy('steep', { id, n: made });
      play('levelup');
      toast(made > 1 ? `${POTIONS[id].name} ×${made} set steeping` : `${POTIONS[id].name} set steeping`);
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

/** Set, or with null take off, the chest find every next brew of a recipe gets. */
export function alchemyAddition(id: PotionId, mat: string | null) {
  act(() => {
    if (!game.save.classId) return;
    if (setAddition(hero(game), id, mat)) noteAlchemy(mat ? 'addition' : 'unaddition', { id, ...(mat ? { mat } : {}) });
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
  look(() => {
    const u = ui.upgrades;
    if (!u) return;
    const { page, gear } = u;
    change(u);
    // What was bought last flashed on the page it was bought on, and does not again as the player comes back to it.
    if (u.page !== page || u.gear !== gear) u.lastBuy = null;
  });
}

/* ------------------------------------------------------------------ */
/* The Pentagram                                                       */
/* ------------------------------------------------------------------ */

/** Do something to the climber's Pentagram (each says itself why it cannot), and note it when it was done. Says what `act` does: whether it was tried. */
function onPenta(what: string, run: (p: NonNullable<ReturnType<typeof hero>['penta']>) => boolean | number, data: Record<string, string | number> = {}, said?: string | ((done: number | true) => string)): boolean {
  return act(() => {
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
  if (!onPenta('set', (p) => setStone(p, place, id), { place, id })) return;
  viewUpgrades((u) => {
    u.place = place;
    u.stone = null;
    u.see = null;
  });
  fixDone();
}

/**
 * Put a stone from the pouch into a place: the page's one Set button. The game picks the way (`putWay`: a Set, or a
 * graft where that leaves the board worth more), and the panel goes back to what there is to do.
 */
export function pentaPut(place: number, id: number) {
  const p = game.save.classId ? hero(game).penta : undefined;
  const way = p && putWay(p, place, id);
  if (!onPenta(way?.graft ? 'graft' : 'set', (q) => put(q, place, id), { place, id })) return;
  pentaClose();
}

/** Show every better stone put in at once on the board (`on`), to be done (`pentaPutAll`) or left. */
export function pentaBulk(on: boolean) {
  pentaClose();
  if (on) viewUpgrades((u) => (u.bulk = true));
}

/** Put in every better stone (`putBetter`): the empty places, the sure steps up, then the Sets that light more lines. */
export function pentaPutAll() {
  if (!onPenta('put-all', (p) => putBetter(p, pentaLights(p)), {}, (n) => (n === 1 ? '1 stone set' : `${n} stones set`))) return;
  pentaClose();
}

/** Grind these stones of the pouch to dust at once; the pouch's Undo brings them back while the dust is unspent. */
export function pentaGrindThese(ids: number[]) {
  if (!onPenta('grind', (p) => grindStones(p, ids), { n: ids.length }, (dust) => `Ground to ${dust} dust`)) return;
  viewUpgrades((u) => {
    if (u.stone != null && ids.includes(u.stone)) u.stone = null;
  });
}

/** Show a Set of a dark line's list on the board while the pointer is over it (null: no longer). */
export function pentaSee(see: { place: number; id: number } | null) {
  const now = ui.upgrades?.see ?? null;
  if (now?.place === see?.place && now?.id === see?.id) return;
  viewUpgrades((u) => (u.see = see));
}

/** Put a demon on the Pacts page's altar (its place in `DEMONS`): the altar shows it rather than the vision. */
export function pentaDemon(i: number) {
  look(() => {
    const u = ui.upgrades;
    if (!u) return;
    u.demon = i;
    u.gaze = false;
    u.arm = null;
  });
}

/** The altar shows the moon's vision of the pacts: while it weighs them and after, until a demon is picked. */
export function pentaGaze() {
  look(() => {
    if (ui.upgrades) ui.upgrades.gaze = true;
  });
}

/** Give the Pentagram page's panel to the stones, the pacts or the vision; the pacts shown, every demon that answered has been seen (the eye's mark). */
export function pentaTab(tab: PentaTab) {
  look(() => {
    const u = ui.upgrades;
    if (!u) return;
    u.pentaTab = tab;
    u.arm = null;
    u.fix = null;
    u.line = null;
    u.stone = null;
    u.find = false;
    u.bulk = false;
    u.see = null;
    const p = game.save.classId ? hero(game).penta : undefined;
    if (tab === 'pacts' && p) seePacts(p);
  });
}

/** Open the Pentagram page, on the tab it was left at (the pacts there count as seen). */
export function showPentagram() {
  look(() => {
    const u = ui.upgrades;
    if (!u) return;
    u.page = 'pentagram';
    u.lastBuy = null;
    const p = game.save.classId ? hero(game).penta : undefined;
    if (u.pentaTab === 'pacts' && p) seePacts(p);
  });
}

/** Pick a stone in the pouch (or put it down): its target is `place` (where the page found it better), else where it is best put (`bestPlaceFor`), until a place is tapped. */
export function pentaPick(id: number, place?: number) {
  look(() => {
    const u = ui.upgrades;
    const p = game.save.classId ? hero(game).penta : undefined;
    if (!u || !p) return;
    u.arm = null;
    u.line = null;
    u.fix = null;
    u.see = null;
    u.bulk = false;
    u.pentaTab = 'stones';
    if (u.stone === id) u.stone = null;
    else {
      const s = stoneById(p, id);
      u.stone = id;
      u.place = place !== undefined && s && fits(place, s.kind) ? place : bestPlaceFor(p, id);
      // The place picked is now the stone's aim: once the stone is put down or set, the panel is free again.
      u.find = false;
    }
  });
}

/** Tap a place on the board: with a stone picked that fits it, it becomes the stone's target (a tap never sets); else the place is shown. */
export function pentaTap(place: number, aim: boolean) {
  viewUpgrades((u) => {
    u.arm = null;
    u.line = null;
    u.fix = null;
    u.see = null;
    u.bulk = false;
    u.pentaTab = 'stones';
    // A place tapped is shown on the panel, and the place tapped again lets it go.
    const again = u.stone == null && u.place === place && !!u.find;
    u.place = place;
    if (aim) return;
    u.find = !again;
    u.stone = null;
  });
}

/** Pick a dark line on the board: the card lists every way to light it (`lineFixes`). The same line again lets it go. */
export function pentaFix(line: number | null) {
  viewUpgrades((u) => {
    u.arm = null;
    u.stone = null;
    delete u.carve;
    u.see = null;
    u.bulk = false;
    u.find = false;
    u.fix = line === null || u.fix === line ? null : line;
    u.line = u.fix;
    if (u.fix != null) u.pentaTab = 'stones';
  });
}

/** A fix was done: the line's card stays while it is still dark (a recut that missed), and goes once it is lit. */
function fixDone() {
  const u = ui.upgrades;
  const p = game.save.classId ? hero(game).penta : undefined;
  if (!u || !p || u.fix == null || !settle(p).lit[u.fix]) return;
  viewUpgrades((v) => {
    v.fix = null;
    v.line = null;
    v.see = null;
  });
}

/** Grind spare stones as they drop, or stop (the pouch's switch). */
export function pentaAuto(on: boolean) {
  onPenta('auto', (p) => setAuto(p, on), { on: on ? 1 : 0 }, on ? 'Spare stones are ground as they drop' : 'Every stone found is kept');
}

/** Where each stone in the pouch would light more lines by a Set, as far as worked out for the board as it stands, and the stones it was worked out for (`cutOf`). */
let marks: { p: Penta; rev: number; board: string; cuts: Map<number, string>; lights: Map<number, number>; todo: number[] } | null = null;
/** All of a stone that decides which lines it lights. */
const cutOf = (s: Stone | undefined) => (s ? `${s.kind} ${s.tier} ${s.shards}` : '-');
/** The milliseconds of a drawn frame the pouch's marks may take. */
const MARKS_SLICE_MS = 3;

/**
 * The place where each pouch stone would light more lines (`lightsAt`; -1 for none), for the pouch's marks. Weighing
 * a stone is a search, so it is done a few a frame (`stepMarks`) and a stone not weighed yet is missing from the map.
 */
export function pentaLights(p: Penta): ReadonlyMap<number, number> {
  if (!marks || marks.p !== p || marks.rev !== p.rev) {
    const sure = surelyBetter(p);
    const pouch = pouchOf(p).filter((s) => !s.junk && !sure.has(s.id)).sort((a, b) => b.tier - a.tier || a.id - b.id);
    const board = p.board.map((id) => cutOf(stoneById(p, id))).join('|');
    const cuts = new Map(pouch.map((s) => [s.id, cutOf(s)]));
    // A stone found, ground or offered leaves the ten set as they were: what was weighed against them still holds.
    const had = marks?.p === p && marks.board === board ? marks : null;
    const lights = new Map([...(had?.lights ?? [])].filter(([id]) => cuts.has(id) && had!.cuts.get(id) === cuts.get(id)));
    marks = { p, rev: p.rev, board, cuts, lights, todo: pouch.filter((s) => !lights.has(s.id)).map((s) => s.id) };
  }
  return marks.lights;
}

/** A frame's share of weighing the pouch's stones, while the Pentagram's stones are shown. Called by the game loop. */
export function stepMarks() {
  const u = ui.upgrades;
  if (!marks?.todo.length || !u || u.page !== 'pentagram') return;
  const p = game.save.classId ? hero(game).penta : undefined;
  if (p !== marks.p || p.rev !== marks.rev) return;
  const until = performance.now() + MARKS_SLICE_MS;
  do marks.lights.set(marks.todo[0], lightsAt(p, marks.todo.shift()!));
  while (marks.todo.length && performance.now() < until);
  notifySoon();
}

/** The Pentagram's newest stone the player has been told of, for the climber played (`watchStones`). */
let toldStones: { p: Penta; next: number } | null = null;

/**
 * Say so when a climb finds a stone (nothing did: a stone dropped unseen, the idle audit, 2026-12-16), and whether
 * it is a step up. Called by the game loop; stones from time away are the away notice's to tell.
 */
export function watchStones(quiet: boolean) {
  const p = game.save.classId ? hero(game).penta : undefined;
  if (!p) return void (toldStones = null);
  if (toldStones?.p !== p || quiet) return void (toldStones = { p, next: p.next });
  if (p.next === toldStones.next) return;
  const found = p.stones.filter((s) => s.id >= toldStones!.next && !p.board.includes(s.id));
  toldStones.next = p.next;
  const s = found.sort((a, b) => b.tier - a.tier)[0];
  if (!s) return;
  const up = surelyBetter(p).has(s.id);
  toast(`${found.length > 1 ? `${found.length} stones found: ` : 'Stone found: '}${STONES[s.kind].name} ${['', 'I', 'II', 'III', 'IV', 'V'][s.tier]}${up ? ', better than what is set' : ''}`, 'good', up ? 4200 : 2600);
}

/** How many finds the alchemist had made when the player was last told, for the climber played (`watchFinds`). */
let toldFinds: { c: object; n: number } | null = null;

/** Say so when a climb brings one of the alchemist's finds. Called by the game loop; time away's are the away notice's to tell. */
export function watchFinds(quiet: boolean) {
  const c = game.save.classId ? hero(game) : undefined;
  const f = c?.alchemy?.finds;
  if (!c || !f) return void (toldFinds = null);
  if (toldFinds?.c !== c || quiet || f.n <= toldFinds.n) return void (toldFinds = { c, n: f.n });
  toldFinds.n = f.n;
  const m = f.last;
  if (!m || !FINDS[m]) return;
  const rarity = FINDS[m].rarity;
  toast(`${rarity === 'rare' ? 'A rare find' : rarity === 'epic' ? 'An epic find' : 'A legendary find'} for the alchemist: ${MAT_NAME[m]}`, 'good', rarity === 'rare' ? 3200 : 6000);
  notifySoon();
}

export function pentaTakeOut(place: number) {
  if (!onPenta('out', (p) => takeOut(p, place), { place })) return;
  pentaClose();
}

/** Put down whatever is picked on the Pentagram page (a stone, a place, a line, the pacts, a preview): the panel says what there is to do again, and a phone's sheet closes. */
export function pentaClose() {
  viewUpgrades((u) => {
    u.arm = null;
    u.stone = null;
    u.fix = null;
    u.line = null;
    u.find = false;
    u.bulk = false;
    u.see = null;
    u.pentaTab = 'stones';
    delete u.carve;
  });
}

/** Carve a shard to a colour with a Moon Chisel (a chest's bonus). */
export function pentaCarve(id: number, shard: number, colour: number) {
  if (!onPenta('carve', (p) => carve(p, id, shard, colour), { id, shard, colour }, 'Shard carved')) return;
  viewUpgrades((u) => delete u.carve);
  fixDone();
}

export function pentaRecut(id: number, shard: number) {
  if (!onPenta('recut', (p) => recut(p, id, shard), { id, shard })) return;
  fixDone();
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
    u.stone = null;
    u.fix = null;
    u.line = null;
    u.find = false;
    u.bulk = false;
    u.pentaTab = 'vision';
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
  if (!onPenta('vision-take', (p) => takeVision(p), {}, 'The board is laid as the vision showed')) return;
  pentaClose();
}

/** Let the vision go. */
export function pentaDropVision() {
  if (!onPenta('vision-drop', (p) => dropVision(p))) return;
  pentaClose();
}

/** Bind a demon's pact (it takes the place of the one bound). */
export function pentaBind(id: PactId) {
  onPenta('bind', (p) => bind(p, id), { id }, `${PACTS[id].name} bound`);
}

/** Roll a pact's figures anew with soul power: the new roll waits to be kept or dropped. */
export function pentaReroll(id: PactId) {
  onPenta('reroll', (p) => reroll(p, id), { id });
}

const count = (n: number) => Math.round(n).toLocaleString('en-US');

/** Reroll a pact until a roll is better in every figure (or soul or the roll limit runs out): the find waits to be kept. */
export function pentaAutoReroll(id: PactId) {
  act(() => {
    const p = game.save.classId ? hero(game).penta : undefined;
    if (!p) return;
    const r = autoReroll(p, id);
    if (!r.rolls) return;
    const name = PACTS[id].name;
    toast(r.found ? `A better ${name} after ${count(r.rolls)} ${r.rolls === 1 ? 'roll' : 'rolls'} (${count(r.soul)} soul): keep it?` : `No better ${name} in ${count(r.rolls)} ${r.rolls === 1 ? 'roll' : 'rolls'} (${count(r.soul)} soul)`);
    notePenta('auto-reroll', { id, rolls: r.rolls, found: r.found ? 1 : 0 });
  });
}

/** Keep the figures a reroll offered. */
export function pentaKeepRoll(id: PactId) {
  onPenta('keep-roll', (p) => keepRoll(p, id), { id }, `New ${PACTS[id].name} kept`);
}

/** Go back to the pact's figures from before the reroll. */
export function pentaDropRoll(id: PactId) {
  onPenta('drop-roll', (p) => dropRoll(p, id), { id }, `${PACTS[id].name} kept as it was`);
}

/* ------------------------------------------------------------------ */
/* The farming plan                                                    */
/* ------------------------------------------------------------------ */

/** What a plan step farms, as the usage events name it: gold, experience, or a material's rarity (never the save's figures). */
const planKind = (what: string) => (what === PLAN_GOLD || what === PLAN_XP ? what : rarityOf(what));

/** Add a step at the end of the plan: `n` of `what` in `tower`. */
export function planAdd(what: string, tower: string, n: number) {
  act(() => {
    if (!game.save.classId || !addStep(game, what, tower, n)) return;
    // Upright the page shows the picker or the plan, never both: said, as the new step stands out of view.
    if (ui.layout.portrait) toast(`Step ${hero(game).plan!.steps.length}: ${count(n)} ${what === PLAN_GOLD ? 'gold' : what === PLAN_XP ? 'experience' : MAT_NAME[what]}`);
    notePlan('add', { kind: planKind(what), tower, n });
  });
}

export function planRemove(id: number) {
  act(() => {
    if (game.save.classId && removeStep(game, id)) notePlan('remove');
  });
}

export function planMove(id: number, by: -1 | 1) {
  act(() => {
    if (game.save.classId && moveStep(game, id, by)) notePlan('move', { by });
  });
}

export function planCount(id: number, n: number) {
  act(() => {
    if (game.save.classId && setStepCount(game, id, n)) notePlan('count', { n });
  });
}

export function planFollow(on: boolean) {
  act(() => {
    if (!game.save.classId) return;
    setPlanOn(game, on);
    notePlan(on ? 'on' : 'off');
  });
}

/** Pay experience for one more step. */
export function planUnlock() {
  act(() => {
    if (game.save.classId && unlockStep(game)) notePlan('unlock');
  });
}
