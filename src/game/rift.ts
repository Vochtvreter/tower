/**
 * The rift (docs/specs/time-magic.md): it craves a share of what the climber
 * carries, each craving fed fills its gauge, and a full gauge readies a warp,
 * game time at 4x (or longer at 2x) that the player starts when they choose.
 * 1x is free. The climb itself never reads any of this: speed changes no
 * outcome, only how soon it comes.
 */

import {
  CRAVINGS,
  TOWER_MATS,
  TOWER_ORDER,
  WARP_BOSS,
  WARP_EASY_ASK,
  WARP_EASY_ASK_TOP,
  WARP_EASY_FILL,
  WARP_EASY_FILL_TOP,
  WARP_EASY_LEAN,
  WARP_EASY_STACK,
  WARP_GAIN,
  WARP_GOLD_ASK,
  WARP_GOLD_ASK_TOP,
  WARP_GOLD_CHANCE,
  WARP_GOLD_FILL,
  WARP_GOLD_FILL_TOP,
  WARP_GOLD_MIN,
  WARP_HUNGER_ASK,
  WARP_HUNGER_ASK_TOP,
  WARP_HUNGER_CHANCE,
  WARP_HUNGER_FILL,
  WARP_HUNGER_FILL_TOP,
  WARP_HUNGER_MORE,
  WARP_HUNGER_MORE_TOP,
  WARP_MAX,
  WARP_RARE,
  WARP_SOOTHE,
  WARP_SOOTHE_MIN,
  WARP_WORTH,
  MAT_NAME,
} from './data';
import type { Character, Craving, Rift, Save } from './types';
import { randOf } from './random';
import { matInfo } from './gear';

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

/** A material's worth to the rift: `WARP_WORTH` to the power of its tower's place, times `WARP_RARE` for a rare or `WARP_BOSS` for a boss drop. */
export function materialWorth(mat: string): number {
  const info = matInfo(mat);
  if (!info) return 0;
  const kind = info.kind === 'rare' ? WARP_RARE : info.kind === 'boss' ? WARP_BOSS : 1;
  return WARP_WORTH ** TOWER_ORDER.indexOf(info.towerId) * kind;
}

/** The towers whose materials the rift may crave: those the climber's save has entered. */
function enteredTowers(save: Save): Set<string> {
  return new Set(TOWER_ORDER.filter((t, i) => i === 0 || (save.towers[t]?.best ?? 0) > 0));
}

/** How much of a craving's thing the climber carries. */
export function heldFor(save: Save, c: Character, id: string): number {
  return id === 'gold' ? Math.floor(save.gold) : (c.mats[id] ?? 0);
}

export function isLocked(c: Character, mat: string): boolean {
  return c.matLocks.includes(mat);
}

/** A round figure for a gold ask: two significant digits. */
function roundGold(n: number): number {
  if (n < 100) return Math.max(1, Math.round(n));
  const unit = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / unit) * unit;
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
 * A new craving, from the rift's own luck (R4): gold now and then, a hunger
 * for something scarce and precious sometimes, and mostly an easy dump of a
 * big stack. Never something already craved or locked, and only materials of
 * towers the save has entered. Null when there is nothing it could ask for.
 */
export function newCraving(save: Save, c: Character): Craving | null {
  const r = c.rift;
  const taken = new Set(r.cravings.map((k) => k.id));
  const towers = enteredTowers(save);
  const free = riftMats().filter((m) => !taken.has(m) && !isLocked(c, m) && towers.has(matInfo(m)!.towerId));
  const held = (m: string) => c.mats[m] ?? 0;
  const roll = randOf(r);
  const between = (lo: number, hi: number) => lo + (hi - lo) * randOf(r);
  const goldOk = !taken.has('gold') && save.gold >= WARP_GOLD_MIN;
  const gold = (): Craving => ({ id: 'gold', kind: 'gold', want: roundGold(save.gold * between(WARP_GOLD_ASK, WARP_GOLD_ASK_TOP)), fed: 0, fill: Math.round(between(WARP_GOLD_FILL, WARP_GOLD_FILL_TOP)) });
  const hunger = (): Craving => {
    const m = pickWeighted(r, free, (x) => materialWorth(x) / (1 + held(x)))!;
    const h = held(m);
    const want = Math.max(Math.ceil(h * between(WARP_HUNGER_ASK, WARP_HUNGER_ASK_TOP)), h + Math.ceil(between(WARP_HUNGER_MORE, WARP_HUNGER_MORE_TOP)));
    return { id: m, kind: 'hunger', want, fed: 0, fill: Math.round(between(WARP_HUNGER_FILL, WARP_HUNGER_FILL_TOP)) };
  };
  // Easy dumps come from the big stacks, or from whatever is held while nothing is piled up yet.
  const stacks = free.filter((m) => held(m) >= WARP_EASY_STACK);
  const pool = stacks.length ? stacks : free.filter((m) => held(m) > 0);
  if (goldOk && roll < WARP_GOLD_CHANCE) return gold();
  if (free.length && (roll < WARP_GOLD_CHANCE + WARP_HUNGER_CHANCE || !pool.length)) return hunger();
  if (pool.length) {
    const m = pickWeighted(r, pool, (x) => (held(x) * materialWorth(x)) ** WARP_EASY_LEAN)!;
    const want = Math.max(1, Math.round(held(m) * between(WARP_EASY_ASK, WARP_EASY_ASK_TOP)));
    return { id: m, kind: 'easy', want, fed: 0, fill: Math.round(between(WARP_EASY_FILL, WARP_EASY_FILL_TOP)) };
  }
  return goldOk ? gold() : null;
}

/**
 * Bring the rift up to `CRAVINGS` cravings, a new one in the place of each
 * gone (the order the player sees stays put). Returns whether anything
 * changed. Called after anything that changes what the climber carries, and
 * whenever the Timewarp page opens: a climber who carried nothing to crave
 * has cravings as soon as they carry something.
 */
export function topUpCravings(save: Save, c: Character): boolean {
  const r = c.rift;
  let changed = false;
  // A craving for something locked since is replaced where it stands.
  for (let i = 0; i < r.cravings.length; i++) {
    if (r.cravings[i].id !== 'gold' && isLocked(c, r.cravings[i].id)) {
      r.cravings.splice(i, 1);
      const next = newCraving(save, c);
      if (next) r.cravings.splice(i, 0, next);
      else i--;
      changed = true;
    }
  }
  while (r.cravings.length < CRAVINGS) {
    const next = newCraving(save, c);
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

/** Why the craving at `index` cannot be fed now, or null when it can (fed in part, if the climber carries less than it wants). */
export function cravingProblem(save: Save, c: Character, index: number): string | null {
  const k = c.rift.cravings[index];
  if (!k) return 'The rift craves nothing there.';
  if (riftSated(c)) return `Every warp is ready (${WARP_MAX} of ${WARP_MAX}): start one, and the rift can be fed again.`;
  if (k.id !== 'gold' && isLocked(c, k.id)) return `${MAT_NAME[k.id]} is locked.`;
  if (heldFor(save, c, k.id) <= 0) return k.id === 'gold' ? 'You carry no gold.' : `You carry no ${MAT_NAME[k.id]}. It drops in its tower.`;
  return null;
}

/**
 * Feed the craving at `index` all the climber carries of it, up to what it
 * still wants. Fed in full, it fills the gauge by its share (readying warps)
 * and a new craving takes its place. Returns how much was given.
 */
export function feedCraving(save: Save, c: Character, index: number): number {
  if (cravingProblem(save, c, index)) return 0;
  const k = c.rift.cravings[index];
  const give = Math.min(heldFor(save, c, k.id), k.want - k.fed);
  if (give <= 0) return 0;
  if (k.id === 'gold') save.gold -= give;
  else {
    c.mats[k.id] -= give;
    if (c.mats[k.id] <= 0) delete c.mats[k.id];
  }
  k.fed += give;
  if (k.fed >= k.want) {
    fillGauge(c.rift, k.fill);
    c.rift.cravings.splice(index, 1);
    const next = newCraving(save, c);
    if (next) c.rift.cravings.splice(index, 0, next);
  }
  return give;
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

/** What soothing the rift costs: a share of the gold held, never less than a floor. */
export function sootheCost(save: Save): number {
  return Math.max(WARP_SOOTHE_MIN, roundGold(save.gold * WARP_SOOTHE));
}

export function sootheProblem(save: Save, c: Character): string | null {
  if (!c.rift.cravings.length) return 'The rift craves nothing yet.';
  if (riftSated(c)) return 'Every warp is ready: start one first.';
  const cost = sootheCost(save);
  if (save.gold < cost) return `Soothing costs ${cost.toLocaleString('en-US')} gold.`;
  return null;
}

/** Soothe the rift: the top craving is replaced by a new one, for `sootheCost` (R6). Whatever was fed to it is gone. */
export function soothe(save: Save, c: Character): boolean {
  if (sootheProblem(save, c)) return false;
  save.gold -= sootheCost(save);
  const old = c.rift.cravings.shift()!;
  // Asked again at once, the same thing could come straight back: it is set aside for this pick.
  c.rift.cravings.push(old);
  const next = newCraving(save, c);
  c.rift.cravings.pop();
  if (next) c.rift.cravings.unshift(next);
  return true;
}

/** Lock a material (no sink takes it, the rift never craves it) or unlock it. A craving for it is replaced. */
export function toggleLock(save: Save, c: Character, mat: string) {
  if (!MAT_NAME[mat]) return;
  c.matLocks = isLocked(c, mat) ? c.matLocks.filter((m) => m !== mat) : [...c.matLocks, mat];
  topUpCravings(save, c);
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
