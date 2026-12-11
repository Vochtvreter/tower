/**
 * The rift (docs/specs/time-magic.md): it craves what the climber's gear has
 * no more use for (and now and then an item the climber does not wear), each craving fed fills its gauge and then rests a while,
 * and a full gauge readies a warp, game time at 4x (or longer at 2x) that the
 * player starts when they choose. 1x is free. The climb itself never reads
 * any of this: speed changes no outcome, only how soon it comes.
 */

import { CRAVINGS, ITEM_CRAVE, MAT_NAME, RARITY, TOWER_MATS, TOWER_ORDER, WARP_BAND_FILL, WARP_FILL, WARP_FILL_TOP, WARP_GAIN, WARP_LEAN, WARP_MAX, WARP_REST, WARP_WORTH } from './data';
import type { Character, Craving, Rift, Save } from './types';
import { randOf } from './random';
import { bandCost, gearNeeds, matInfo } from './gear';
import { itemName, parseItem, spareItems, takeItem } from './items';

/** The speeds the game runs at: 1x always, 2x and 4x while a warp runs. */
export const SPEEDS = [1, 2, 4] as const;
/** The speed a warp starts at. */
export const WARP_SPEED = 4;

/* ------------------------------------------------------------------ */
/* What the rift weighs                                                */
/* ------------------------------------------------------------------ */

/** Every material, each once, in the towers' order. */
export function riftMats(): string[] {
  const out: string[] = [];
  for (const t of TOWER_ORDER) for (const m of Object.values(TOWER_MATS[t])) if (!out.includes(m)) out.push(m);
  return out;
}

/**
 * How much of a material the climber can spare: what is held beyond what
 * the gear still takes of it in its own band (`gearNeeds`). The rift craves
 * nothing else. Pass `needs` when asking about several materials at once.
 */
export function spareOf(c: Character, mat: string, needs: Record<string, number> = gearNeeds(c)): number {
  return Math.max(0, Math.floor(c.mats[mat] ?? 0) - (needs[mat] ?? 0));
}

/** The place of the newest tower the climber has entered: what the rift measures every material against. */
function newestTower(c: Character): number {
  let at = 0;
  TOWER_ORDER.forEach((t, i) => {
    if ((c.towers[t]?.best ?? 0) > 0) at = i;
  });
  return at;
}

/**
 * How much of a material fills the whole gauge: its band's cost fills
 * `WARP_BAND_FILL` percent, and a material of a tower behind the newest
 * entered counts `WARP_WORTH` times less for each tower back.
 */
export function gaugeWorth(c: Character, mat: string): number {
  const info = matInfo(mat);
  if (!info) return Infinity;
  const back = Math.max(0, newestTower(c) - TOWER_ORDER.indexOf(info.towerId));
  return (bandCost(c.classId, mat) * 100 * WARP_WORTH ** back) / WARP_BAND_FILL;
}

/* ------------------------------------------------------------------ */
/* Cravings                                                            */
/* ------------------------------------------------------------------ */

/** What a craving for an item is named by: `item:` and the item's key. */
const ITEM_PREFIX = 'item:';

/** The item a craving asks for (its key), or null when it asks for a material. */
export function cravedItem(id: string): string | null {
  return id.startsWith(ITEM_PREFIX) && parseItem(id.slice(ITEM_PREFIX.length)) ? id.slice(ITEM_PREFIX.length) : null;
}

/** What a craving asks for, in words: a material's name, or an item's. */
export function cravingName(id: string): string {
  const item = cravedItem(id);
  return item ? itemName(item) : (MAT_NAME[id] ?? id);
}

/** How many of what a craving asks for the climber can spare: a material beyond what the gear needs, an item that is not worn. */
function spareFor(c: Character, id: string, needs: Record<string, number>): number {
  const item = cravedItem(id);
  return item ? (spareItems(c)[item] ?? 0) : spareOf(c, id, needs);
}

/**
 * Now and then (`ITEM_CRAVE`), when the climber has an item to spare, the
 * rift craves one of them in place of a material: one item, filling the gauge
 * by its rarity (`RARITY[r].fill`). Draws from the rift's luck only when an
 * item is spare, so a climber without one meets the cravings it always did.
 */
function itemCraving(c: Character, taken: Set<string>): Craving | null {
  const spare = Object.keys(spareItems(c)).filter((key) => !taken.has(ITEM_PREFIX + key)).sort();
  if (!spare.length || randOf(c.rift) >= ITEM_CRAVE) return null;
  const key = spare[Math.floor(randOf(c.rift) * spare.length)] ?? spare[0];
  return { id: ITEM_PREFIX + key, want: 1, fill: Math.max(1, Math.min(100, Math.round(RARITY[parseItem(key)!.rarity].fill))) };
}

/** One of `list`, each as likely as its weight (none when every weight is 0). */
function pickWeighted(r: Rift, list: string[], weight: (id: string) => number): string | null {
  const ws = list.map(weight);
  const total = ws.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return null;
  let x = randOf(r) * total;
  for (let i = 0; i < list.length; i++) {
    x -= ws[i];
    if (x <= 0 && ws[i] > 0) return list[i];
  }
  return list[list.length - 1];
}

/**
 * A new craving, from the rift's own luck: a share of something the climber
 * can spare (`spareOf`), the biggest piles most often, sized by how far it
 * fills the gauge (`gaugeWorth`). Never something already craved. Null
 * when nothing spare is worth a percent. Now and then it craves a spare item
 * instead (`itemCraving`).
 */
export function newCraving(c: Character, needs: Record<string, number> = gearNeeds(c)): Craving | null {
  const r = c.rift;
  const taken = new Set(r.cravings.map((k) => k.id));
  const item = itemCraving(c, taken);
  if (item) return item;
  // The percent of the gauge each material's spare stock is worth.
  const worth = (m: string) => Math.floor((spareOf(c, m, needs) * 100) / gaugeWorth(c, m));
  const pool = riftMats().filter((m) => !taken.has(m) && worth(m) >= 1);
  const m = pickWeighted(r, pool, (x) => worth(x) ** WARP_LEAN);
  if (!m) return null;
  const fill = Math.max(1, Math.min(worth(m), Math.round(WARP_FILL + (WARP_FILL_TOP - WARP_FILL) * randOf(r))));
  return { id: m, want: Math.max(1, Math.ceil((fill * gaugeWorth(c, m)) / 100)), fill };
}

/** How many places the rift has for a craving now: `CRAVINGS`, less those resting. */
function placesOpen(r: Rift): number {
  return Math.max(0, CRAVINGS - r.resting.length);
}

/**
 * Bring the rift's cravings up to date: one the climber can no longer spare
 * is dropped, and a new one is named for every open place while something is
 * spare. Returns whether anything changed. Called after anything that
 * changes what the climber carries or what the gear needs, and whenever the
 * Timewarp page opens.
 */
export function topUpCravings(c: Character): boolean {
  const r = c.rift;
  const needs = gearNeeds(c);
  const before = r.cravings.length;
  r.cravings = r.cravings.filter((k) => spareFor(c, k.id, needs) >= k.want);
  let changed = r.cravings.length !== before;
  while (r.cravings.length < placesOpen(r)) {
    const next = newCraving(c, needs);
    if (!next) break;
    r.cravings.push(next);
    changed = true;
  }
  return changed;
}

/** Whether every warp slot is full: the gauge waits at 100% and nothing can be fed. */
export function riftSated(c: Character): boolean {
  return c.rift.warps >= WARP_MAX && c.rift.gauge >= 100;
}

/** Why the craving at `index` cannot be fed now, or null when it can. */
export function cravingProblem(c: Character, index: number): string | null {
  const k = c.rift.cravings[index];
  if (!k) return 'The rift craves nothing there.';
  if (riftSated(c)) return `Every warp is ready (${WARP_MAX} of ${WARP_MAX}): start one, and the rift can be fed again.`;
  if (cravedItem(k.id)) return spareFor(c, k.id, {}) >= k.want ? null : `You are wearing your only ${cravingName(k.id)}.`;
  const spare = spareOf(c, k.id);
  if (spare < k.want) return `Your gear wants the ${MAT_NAME[k.id]} now: only ${spare.toLocaleString('en-US')} is spare.`;
  return null;
}

/**
 * Feed the craving at `index` what it asks: it fills the gauge by its share
 * (readying warps) and its place rests (`restRift`) before the rift craves
 * again. Returns how much was given.
 */
export function feedCraving(c: Character, index: number): number {
  if (cravingProblem(c, index)) return 0;
  const r = c.rift;
  const k = r.cravings[index];
  const item = cravedItem(k.id);
  if (item) takeItem(c, item, k.want);
  else {
    c.mats[k.id] -= k.want;
    if (c.mats[k.id] <= 0) delete c.mats[k.id];
  }
  fillGauge(r, k.fill);
  r.cravings.splice(index, 1);
  r.resting.push(k.fill * WARP_REST);
  return k.want;
}

/** Add to the gauge: each full gauge readies a warp and starts again from what overflowed, up to `WARP_MAX` warps, where it stops at full (R8). */
export function fillGauge(r: Rift, percent: number) {
  r.gauge += percent;
  while (r.gauge >= 100 && r.warps < WARP_MAX) {
    r.gauge -= 100;
    r.warps++;
  }
  r.gauge = Math.min(r.gauge, 100);
}

/**
 * Let `gameSeconds` of climbing pass for the places that rest. One whose
 * rest is over craves again at once, if anything is spare. Returns whether
 * a place woke. The game loop calls it as the climb moves.
 */
export function restRift(c: Character, gameSeconds: number): boolean {
  const r = c.rift;
  if (!r.resting.length) return false;
  const before = r.resting.length;
  for (let i = 0; i < r.resting.length; i++) r.resting[i] -= gameSeconds;
  if (!r.resting.some((s) => s <= 0)) return false;
  r.resting = r.resting.filter((s) => s > 0);
  topUpCravings(c);
  return r.resting.length !== before;
}

/* ------------------------------------------------------------------ */
/* Warps                                                               */
/* ------------------------------------------------------------------ */

export function warpProblem(c: Character): string | null {
  if (c.rift.running !== null) return 'A warp is running already.';
  if (c.rift.warps <= 0) return 'No warp is ready: feed the rift to fill its gauge.';
  return null;
}

/** Start a ready warp, at 4x (R10). */
export function activateWarp(save: Save, c: Character): boolean {
  if (warpProblem(c)) return false;
  c.rift.warps--;
  c.rift.running = WARP_GAIN;
  save.speed = WARP_SPEED;
  return true;
}

/** Why the game cannot run at `speed` now: 1x is always free, 2x and 4x only while a warp runs (R11). */
export function speedProblem(c: Character, speed: number): string | null {
  if (!(SPEEDS as readonly number[]).includes(speed)) return 'The game runs at 1x, 2x or 4x.';
  if (speed > 1 && c.rift.running === null) return c.rift.warps > 0 ? 'Start a warp to run faster.' : 'Faster takes a warp: feed the rift to ready one.';
  return null;
}

/** The share of game time stepped at `speed` that a warp pays for: everything beyond 1x. */
export function warpShare(speed: number): number {
  return speed > 1 ? (speed - 1) / speed : 0;
}

/**
 * Spend the running warp on `gameSeconds` of climbing at the save's speed
 * (R9): what is gained beyond 1x is taken from it. When it is spent, the
 * speed drops to 1x. Returns true when this spent the last of it. The game
 * loop calls it only while the climb moves.
 */
export function spendWarp(save: Save, c: Character, gameSeconds: number): boolean {
  const r = c.rift;
  if (r.running === null || save.speed <= 1) return false;
  r.running -= gameSeconds * warpShare(save.speed);
  if (r.running > 1e-9) return false;
  r.running = null;
  save.speed = 1;
  return true;
}

/** Real seconds the running warp lasts at `speed`, or at the speed it runs at. */
export function warpRealSeconds(c: Character, speed: number): number {
  const left = c.rift.running ?? 0;
  return speed > 1 ? left / (speed - 1) : Infinity;
}

/** The speed the save may run at for this climber: a speed past 1x with no warp running falls back to 1x (a class changed, a save edited). */
export function settleSpeed(save: Save, c: Character): boolean {
  if (speedProblem(c, save.speed) === null) return false;
  save.speed = 1;
  return true;
}
