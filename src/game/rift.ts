/**
 * The rift (docs/specs/time-magic.md): it craves what the climber's gear has
 * no more use for (materials, and gold beyond what ranks and training take), each craving fed fills its gauge and then rests a while,
 * and a full gauge readies a warp, game time at 4x (or longer at 2x) that the
 * player starts when they choose. 1x is free. The climb itself never reads
 * any of this: speed changes no outcome, only how soon it comes.
 */

import { BAND_GOLD, CRAVINGS, MAT_NAME, TROPHIES, TOWER_MATS, TOWER_ORDER, SET_ONE_ORDER, SUMMIT, WARP_BAND_FILL, WARP_FILL, WARP_FILL_TOP, WARP_GAIN, WARP_GOLD, WARP_LEAN, WARP_MAX, WARP_REST, WARP_WORTH } from './data';
import type { Character, Craving, Rift, Save } from './types';
import type { EnemyType } from './data';
import { randOf } from './random';
import { moonRisen } from './character';
import { bandCost, gearNeeds, goldNeeds, matInfo } from './gear';
import { huntOpen, perkGoldLeft, perkTrophiesLeft } from './perks';

/** What the whole tree takes of each trophy, from none held: a trophy's measure in the gauge. */
const TREE_TROPHIES = () => perkTrophiesLeft({ perks: {} });

/** The craving of spare gold: its id among the materials' (R2-B6). */
export const GOLD = 'gold';
/** A craving of spare trophies of the Hunt is this and the monster kind (round 3, B6): `trophy:bones`. */
export const TROPHY = 'trophy:';

/** The monster kind a trophy craving's id names, or null for a material or gold. */
export function trophyOf(id: string): EnemyType | null {
  return id.startsWith(TROPHY) && id.slice(TROPHY.length) in TROPHIES ? (id.slice(TROPHY.length) as EnemyType) : null;
}

/** A craving's thing in words: a material's name, "gold", or a trophy's name. */
export function cravingName(id: string): string {
  const t = trophyOf(id);
  return id === GOLD ? 'gold' : t ? TROPHIES[t] : (MAT_NAME[id] ?? id);
}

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
 * What the climber still has a use for, of every material (`gearNeeds`) and
 * of gold (under `GOLD`): what the gear and training take now (`goldNeeds`:
 * the ranks the materials held pay for, one more, the next training) and,
 * once the Hunt has shown itself or the last tower is cleared, the gold of
 * every perk rank not yet held (`perkGoldLeft`). It once kept all gold after
 * the last tower and reserved every open rank before, and never craved gold
 * (round 3, B3).
 */
export function riftNeeds(c: Character): Record<string, number> {
  const trophies = Object.fromEntries(Object.entries(perkTrophiesLeft(c)).map(([t, n]) => [TROPHY + t, n]));
  return { ...gearNeeds(c), ...trophies, [GOLD]: WARP_GOLD > 0 ? goldNeeds(c) + huntGold(c) : Infinity };
}

/** The gold the Hunt keeps from the rift: every perk rank's not yet held (`perkGoldLeft`), once the Hunt has shown itself or the last tower is cleared; else none. */
export function huntGold(c: Character): number {
  const last = SUMMIT.requires!;
  return huntOpen(c) || c.towers[last]?.cleared ? perkGoldLeft(c) : 0;
}

/** How much the climber holds of a craving's material, or of gold. */
export function heldOf(c: Character, id: string): number {
  const t = trophyOf(id);
  return Math.floor(id === GOLD ? c.gold : t ? (c.trophies?.[t] ?? 0) : (c.mats[id] ?? 0));
}

/**
 * How much of a material (or of gold) the climber can spare: what is held
 * beyond what the gear still takes of it (`riftNeeds`). The rift craves
 * nothing else. Pass `needs` when asking about several at once.
 */
export function spareOf(c: Character, mat: string, needs: Record<string, number> = riftNeeds(c)): number {
  return Math.max(0, heldOf(c, mat) - (needs[mat] ?? 0));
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
  // Gold is measured against the newest tower's band of gold, so it is never worth more than what that tower pays.
  if (mat === GOLD) return WARP_GOLD > 0 ? (BAND_GOLD[c.classId][newestTower(c)] * 100) / (WARP_BAND_FILL * WARP_GOLD) : Infinity;
  // A trophy is measured against what the whole tree takes of it, as a material against its band (round 3, B6).
  const t = trophyOf(mat);
  if (t) {
    const tree = TREE_TROPHIES()[t] ?? 0;
    return tree > 0 ? (tree * 100) / WARP_BAND_FILL : Infinity;
  }
  const info = matInfo(mat);
  if (!info) return Infinity;
  const back = Math.max(0, newestTower(c) - TOWER_ORDER.indexOf(info.towerId));
  return (bandCost(c.classId, mat) * 100 * WARP_WORTH ** back) / WARP_BAND_FILL;
}

/* ------------------------------------------------------------------ */
/* Cravings                                                            */
/* ------------------------------------------------------------------ */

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
 * when nothing spare is worth a percent.
 */
export function newCraving(c: Character, needs: Record<string, number> = riftNeeds(c)): Craving | null {
  const r = c.rift;
  const taken = new Set(r.cravings.map((k) => k.id));
  // The percent of the gauge each material's spare stock is worth.
  const worth = (m: string) => Math.floor((spareOf(c, m, needs) * 100) / gaugeWorth(c, m));
  const trophies = Object.keys(c.trophies ?? {}).map((t) => TROPHY + t);
  const pool = [...riftMats(), GOLD, ...trophies].filter((m) => !taken.has(m) && worth(m) >= 1);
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
  const needs = riftNeeds(c);
  const before = r.cravings.length;
  r.cravings = r.cravings.filter((k) => spareOf(c, k.id, needs) >= k.want);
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
  const spare = spareOf(c, k.id);
  if (spare < k.want) return `${trophyOf(k.id) ? 'The Hunt' : 'Your gear'} wants the ${cravingName(k.id)} now: only ${spare.toLocaleString('en-US')} is spare.`;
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
  const t = trophyOf(k.id);
  if (k.id === GOLD) c.gold -= k.want;
  else if (t) {
    const trophies = { ...c.trophies, [t]: (c.trophies[t] ?? 0) - k.want };
    if (trophies[t]! <= 0) delete trophies[t];
    c.trophies = trophies;
  } else {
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

/**
 * Whether the running warp goes back in time (the owner's call, docs/specs/alchemy.md): under the Blood Moon, a warp
 * spent in a tower of the first set multiplies its commons (`REWIND_DROPS`), so the potions' reagents are gathered
 * in the past. The game loop sets `g.rewind` from this; the climb reads only that.
 */
export function rewinding(save: Save, c: Character, towerId: string): boolean {
  return c.rift.running !== null && save.speed > 1 && moonRisen(c) && SET_ONE_ORDER.includes(towerId);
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
