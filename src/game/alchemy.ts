/**
 * The alchemist (docs/specs/alchemy.md): experience and gold condensed into knowledge, knowledge and a first-set
 * tower's material brewed into potions kept on a shelf, and a potion drunk strengthening the climber for a while of
 * climbing. Brewing a recipe masters it, a step at a time. The one owner of these rules.
 */

import {
  FLOOR_GOLD_BASE, FLOOR_GOLD_GROWTH, FLOOR_XP_BASE, FLOOR_XP_GROWTH, GOLD_ROLL_MIN, GOLD_ROLL_SPAN, KNOW_GOLD_KILLS, KNOW_KILLS,
  KNOW_SHELF, MASTERY_FIRST, MASTERY_MAX, MASTERY_STEP, POTIONS, POTION_IDS, POTION_SECONDS, POTION_SHELF, REAGENT_MULT, SUMMIT,
  TOWERS, TOWER_ORDER, TOWER_TUNE, floorDepth, rewardSteps, tuningChanges,
} from './data';
import type { PotionGives, PotionId } from './data';
import type { Alchemy, Character } from './types';

/** A climber's alchemy, made the first time it is needed. */
export function alchemyOf(c: Character): Alchemy {
  return (c.alchemy ??= newAlchemy());
}

export function newAlchemy(): Alchemy {
  return { know: 0, shelf: {}, active: {}, keep: {}, brewed: {}, rev: 0 };
}

/** The alchemist sets up at the gate once the climber has cleared its first tower. */
export function alchemyOpen(c: Pick<Character, 'towers'>): boolean {
  return !!c.towers[TOWER_ORDER[0]]?.cleared;
}

/** A recipe is known once the climber has reached the tower whose material it takes. */
export function recipeOpen(c: Pick<Character, 'towers'>, id: PotionId): boolean {
  return alchemyOpen(c) && (c.towers[POTIONS[id].tower]?.best ?? 0) > 0;
}

/**
 * The climber's frontier: the deepest floor of the last tower in `TOWER_ORDER` it has entered (the summit aside).
 * Knowledge is priced from an ordinary kill there, so its price follows what the climber earns where it climbs
 * now, and farming an old tower does not make it cheaper.
 */
export function frontierKill(c: Pick<Character, 'towers'>): { xp: number; gold: number } {
  let tower = TOWERS[TOWER_ORDER[0]];
  for (const id of TOWER_ORDER) if (id !== SUMMIT.id && (c.towers[id]?.best ?? 0) > 0) tower = TOWERS[id];
  const depth = floorDepth(tower, Math.max(1, c.towers[tower.id]?.best ?? 1));
  const tune = TOWER_TUNE[tower.id];
  const steps = rewardSteps(depth);
  return {
    xp: FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, steps) * (tune?.xp ?? 1),
    gold: FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, steps) * (GOLD_ROLL_MIN + GOLD_ROLL_SPAN / 2) * (tune?.gold ?? 1),
  };
}

/** What condensing one knowledge costs now. */
export function knowPrice(c: Pick<Character, 'towers'>): { xp: number; gold: number } {
  const kill = frontierKill(c);
  return { xp: Math.max(1, Math.round(kill.xp * KNOW_KILLS)), gold: Math.max(1, Math.round(kill.gold * KNOW_GOLD_KILLS)) };
}

/** How many knowledge the climber could condense now: what its experience, gold and the shelf allow. */
export function condensable(c: Character): number {
  if (!alchemyOpen(c)) return 0;
  const p = knowPrice(c);
  const room = KNOW_SHELF - (c.alchemy?.know ?? 0);
  return Math.max(0, Math.min(room, Math.floor(c.xp / p.xp), Math.floor(c.gold / p.gold)));
}

export function condenseProblem(c: Character, n = 1): string | null {
  if (!alchemyOpen(c)) return 'The alchemist comes once the first tower is cleared.';
  if ((c.alchemy?.know ?? 0) + n > KNOW_SHELF) return `Knowledge keeps ${KNOW_SHELF} at most.`;
  const p = knowPrice(c);
  if (c.xp < p.xp * n) return `Condensing takes ${fmtN(p.xp * n)} experience.`;
  if (c.gold < p.gold * n) return `Condensing takes ${fmtN(p.gold * n)} gold.`;
  return null;
}

/** Condense experience and gold into `n` knowledge. */
export function condense(c: Character, n = 1): boolean {
  if (n < 1 || condenseProblem(c, n)) return false;
  const p = knowPrice(c);
  c.xp -= p.xp * n;
  c.gold -= p.gold * n;
  alchemyOf(c).know += n;
  return true;
}

/** What a brew of a recipe takes. */
export function brewCost(id: PotionId): { know: number; mat: string; n: number } {
  const def = POTIONS[id];
  return { know: 1, mat: def.mat, n: Math.max(1, Math.round(def.n * REAGENT_MULT)) };
}

export function brewProblem(c: Character, id: PotionId): string | null {
  if (!recipeOpen(c, id)) return alchemyOpen(c) ? `Known once you reach ${TOWERS[POTIONS[id].tower].name}.` : 'The alchemist comes once the first tower is cleared.';
  const a = c.alchemy;
  if ((a?.shelf[id] ?? 0) >= POTION_SHELF) return `The shelf keeps ${POTION_SHELF} of each.`;
  const cost = brewCost(id);
  if ((a?.know ?? 0) < cost.know) return 'Brewing takes a knowledge: condense some first.';
  if ((c.mats[cost.mat] ?? 0) < cost.n) return `Brewing takes ${cost.n} ${cost.mat}.`;
  return null;
}

/** Brew one potion onto the shelf. A brew counts toward the recipe's mastery. */
export function brew(c: Character, id: PotionId): boolean {
  if (brewProblem(c, id)) return false;
  const a = alchemyOf(c);
  const cost = brewCost(id);
  const before = masteryOf(c, id);
  a.know -= cost.know;
  c.mats[cost.mat] -= cost.n;
  a.shelf[id] = (a.shelf[id] ?? 0) + 1;
  a.brewed[id] = (a.brewed[id] ?? 0) + 1;
  if (masteryOf(c, id) !== before) a.rev++;
  return true;
}

/** How many brews a recipe's mastery `level` takes in all: 4, 12, 28, 60... (each level twice the last's brews). */
export function masteryBrews(level: number): number {
  return MASTERY_FIRST * (Math.pow(2, level) - 1);
}

/** A recipe's mastery: how many of its levels the climber's brews have reached. */
export function masteryOf(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  const n = c.alchemy?.brewed[id] ?? 0;
  let level = 0;
  while (level < MASTERY_MAX && n >= masteryBrews(level + 1)) level++;
  return level;
}

/** What a potion of a recipe adds at the climber's mastery: a share of what it gives. */
export function potionShare(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  return POTIONS[id].share * (1 + MASTERY_STEP * masteryOf(c, id));
}

export function drinkProblem(c: Character, id: PotionId): string | null {
  if ((c.alchemy?.shelf[id] ?? 0) < 1) return 'None on the shelf: brew one first.';
  return null;
}

/** Drink a potion: it works for `POTION_SECONDS` of climbing more (drunk while one works, the time adds up). */
export function drink(c: Character, id: PotionId): boolean {
  if (drinkProblem(c, id)) return false;
  const a = alchemyOf(c);
  a.shelf[id]--;
  if (!(a.active[id] > 0)) a.rev++;
  a.active[id] = (a.active[id] ?? 0) + POTION_SECONDS;
  return true;
}

/** Whether a recipe is kept up: when its potion runs out the climber drinks the next from the shelf, live and away. */
export function setKeep(c: Character, id: PotionId, on: boolean) {
  const a = alchemyOf(c);
  if (on) a.keep[id] = true;
  else delete a.keep[id];
  // Kept up with none working: one is drunk now.
  if (on && !(a.active[id] > 0)) drink(c, id);
}

/** Game seconds of climbing a recipe's potions will still work: what runs now, and the shelf when it is kept up. */
export function potionCover(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  const a = c.alchemy;
  if (!a) return 0;
  return (a.active[id] ?? 0) + (a.keep[id] ? (a.shelf[id] ?? 0) * POTION_SECONDS : 0);
}

/** The potions working now run on for `dt` seconds of climbing; one that runs out is followed by the next if kept up. */
export function tickPotions(c: Character, dt: number) {
  const a = c.alchemy;
  if (!a) return;
  for (const id in a.active) {
    let left = a.active[id] - dt;
    // A long stretch (time away paid at once) may drink several in turn.
    while (left <= 0 && a.keep[id] && (a.shelf[id] ?? 0) > 0) {
      a.shelf[id]--;
      left += POTION_SECONDS;
    }
    if (left > 0) a.active[id] = left;
    else {
      delete a.active[id];
      a.rev++;
    }
  }
}

/** What the potions working now give: a share of each stat, and of skill damage. All 0 with none. */
export type PotionPowers = Record<PotionGives, number>;
export const NO_POTIONS: PotionPowers = { health: 0, armor: 0, power: 0, speed: 0, skills: 0 };
const KEPT = new WeakMap<Alchemy, { rev: number; tuning: number; powers: PotionPowers }>();

/** The working potions' powers, kept until a potion starts or ends, a mastery is reached or a dial changes. */
export function potionPowers(c: Pick<Character, 'alchemy'>): PotionPowers {
  const a = c.alchemy;
  if (!a) return NO_POTIONS;
  const kept = KEPT.get(a);
  if (kept && kept.rev === a.rev && kept.tuning === tuningChanges()) return kept.powers;
  const powers = { ...NO_POTIONS };
  for (const id of POTION_IDS) if ((a.active[id] ?? 0) > 0) powers[POTIONS[id].gives] += potionShare(c, id);
  KEPT.set(a, { rev: a.rev, tuning: tuningChanges(), powers });
  return powers;
}

/** Put right a stored alchemy: whole numbers, known recipes only, nothing below zero. */
export function repairAlchemy(c: Character) {
  const a = c.alchemy as unknown;
  if (a === undefined) return;
  if (!a || typeof a !== 'object') {
    delete c.alchemy;
    return;
  }
  const raw = a as Partial<Alchemy>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  const table = (t: unknown, whole: boolean) => {
    const out: Record<string, number> = {};
    if (t && typeof t === 'object') for (const id of POTION_IDS) {
      const v = num((t as Record<string, unknown>)[id]);
      if (v > 0) out[id] = whole ? Math.floor(v) : v;
    }
    return out;
  };
  const keep: Record<string, boolean> = {};
  if (raw.keep && typeof raw.keep === 'object') for (const id of POTION_IDS) if ((raw.keep as Record<string, unknown>)[id] === true) keep[id] = true;
  c.alchemy = { know: Math.min(KNOW_SHELF, Math.floor(num(raw.know))), shelf: table(raw.shelf, true), active: table(raw.active, false), keep, brewed: table(raw.brewed, true), rev: Math.floor(num(raw.rev)) };
}

function fmtN(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}
