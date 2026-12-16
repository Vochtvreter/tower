/**
 * The alchemist (docs/specs/alchemy.md): experience and gold condensed into knowledge, knowledge and a first-set
 * tower's materials brewed into potions from the recipes research has found (each condensing and each brew takes time) kept on a shelf, and a potion drunk strengthening the climber for a while of
 * climbing. A brew takes time at the still, one at a time in order. Brewing a recipe masters it, a step at a
 * time. The one owner of these rules.
 */

import {
  BAND_GOLD, BELLOWS_CHEST, BELLOWS_GOLD, BELLOWS_STEP, STILLS, BREW_QUEUE, BREW_SECONDS, BREW_SPEED, BREW_STILLS, CONDENSE_SECONDS, FLOOR_GOLD_BASE, FLOOR_GOLD_GROWTH, FLOOR_XP_BASE, FLOOR_XP_GROWTH, GOLD_ROLL_MIN, GOLD_ROLL_SPAN, KNOW_GOLD_KILLS, KNOW_KILLS,
  KNOW_SHELF, MAT_NAME, RESEARCH_BATCH, RESEARCH_SECONDS, RESEARCH_SLOTS, SET_ONE_ORDER, TOWER_MATS, MASTERY_FIRST, MASTERY_MAX, MASTERY_STEP, POTIONS, POTION_IDS, POTION_SECONDS, POTION_SHELF, REAGENT_MULT, SUMMIT,
  TOWERS, TOWER_ORDER, TOWER_TUNE, floorDepth, rewardSteps, tuningChanges,
} from './data';
import type { PotionDef, PotionGives, PotionId } from './data';
import type { Alchemy, Character } from './types';

/** A climber's alchemy, made the first time it is needed. */
export function alchemyOf(c: Character): Alchemy {
  const a = (c.alchemy ??= newAlchemy());
  a.still ??= [];
  a.known ??= [];
  return a;
}

export function newAlchemy(): Alchemy {
  return { know: 0, shelf: {}, active: {}, keep: {}, brewed: {}, still: [], known: [], rev: 0 };
}

/** The alchemist sets up at the gate once the climber has cleared its first tower. */
export function alchemyOpen(c: Pick<Character, 'towers'>): boolean {
  return !!c.towers[TOWER_ORDER[0]]?.cleared;
}

/** A recipe can be brewed once research has put it in the climber's book. */
export function recipeOpen(c: Pick<Character, 'towers' | 'alchemy'>, id: PotionId): boolean {
  return alchemyOpen(c) && !!c.alchemy?.known?.includes(id);
}

/** The recipes in the climber's book, in the book's order. */
export function knownRecipes(c: Pick<Character, 'alchemy'>): PotionId[] {
  return POTION_IDS.filter((id) => c.alchemy?.known?.includes(id));
}

let REAGENTS: string[] | null = null;
/** What research takes: every common of the first set's towers and what their chests alone hold, in tower order (a recipe is made of these only). */
export function researchMats(): string[] {
  if (!REAGENTS) {
    const out: string[] = [];
    for (const t of SET_ONE_ORDER) for (const kind of ['offense', 'defense', 'swift', 'arcane', 'chest'] as const) {
      const m = TOWER_MATS[t]?.[kind];
      if (m && !out.includes(m)) out.push(m);
    }
    REAGENTS = out;
  }
  return REAGENTS;
}

/** The recipes not in `known` that are made only of `mats`: what researching them together discovers. */
export function discoveries(known: readonly string[], mats: readonly string[]): PotionId[] {
  return POTION_IDS.filter((id) => !known.includes(id) && Object.keys(POTIONS[id].mats).every((m) => mats.includes(m)));
}

/** Game seconds a research of `batches` batches takes. */
export function researchSeconds(batches: number): number {
  return Math.max(1, RESEARCH_SECONDS) * Math.max(1, batches);
}

export function researchProblem(c: Character, mats: readonly string[]): string | null {
  if (!alchemyOpen(c)) return 'The alchemist comes once the first tower is cleared.';
  if (c.alchemy?.research) return 'The alchemist is researching already.';
  const set = [...new Set(mats)];
  if (!set.length) return 'Choose the materials to research first.';
  if (set.length > RESEARCH_SLOTS) return `Research takes ${RESEARCH_SLOTS} batches at most.`;
  for (const m of set) {
    if (!researchMats().includes(m)) return `${MAT_NAME[m] ?? m} is no reagent: research takes the first towers' common materials.`;
    if ((c.mats[m] ?? 0) < RESEARCH_BATCH) return `A batch is ${RESEARCH_BATCH} ${MAT_NAME[m] ?? m}.`;
  }
  return null;
}

/** Put a batch of each of `mats` into research: paid now, the book learns what they make when it is done (`tickResearch`). */
export function research(c: Character, mats: readonly string[]): boolean {
  if (researchProblem(c, mats)) return false;
  const set = [...new Set(mats)];
  const a = alchemyOf(c);
  for (const m of set) c.mats[m] -= RESEARCH_BATCH;
  a.research = { mats: set, left: researchSeconds(set.length) };
  delete a.found;
  return true;
}

/** Research goes on for `dt` game seconds; once done, every recipe made only of what it studied is in the book. */
export function tickResearch(c: Character, dt: number) {
  const a = c.alchemy;
  if (!a?.research) return;
  a.research.left -= dt;
  if (a.research.left > 0) return;
  const known = (a.known ??= []);
  const found = discoveries(known, a.research.mats);
  known.push(...found);
  a.found = found;
  delete a.research;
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

/** Game seconds condensing one knowledge takes. */
export function condenseSeconds(): number {
  return Math.max(1, CONDENSE_SECONDS);
}

/** Knowledge paid for and still condensing. */
export function condensing(c: Pick<Character, 'alchemy'>): number {
  return c.alchemy?.condensing ?? 0;
}

/** Game seconds until everything condensing is done. */
export function condenseLeft(c: Pick<Character, 'alchemy'>): number {
  const n = condensing(c);
  return n > 0 ? (c.alchemy?.condenseLeft ?? condenseSeconds()) + (n - 1) * condenseSeconds() : 0;
}

/** How many knowledge the climber could condense now: what its experience, gold and the shelf allow. */
export function condensable(c: Character): number {
  if (!alchemyOpen(c)) return 0;
  const p = knowPrice(c);
  const room = KNOW_SHELF - (c.alchemy?.know ?? 0) - condensing(c);
  return Math.max(0, Math.min(room, Math.floor(c.xp / p.xp), Math.floor(c.gold / p.gold)));
}

export function condenseProblem(c: Character, n = 1): string | null {
  if (!alchemyOpen(c)) return 'The alchemist comes once the first tower is cleared.';
  if ((c.alchemy?.know ?? 0) + condensing(c) + n > KNOW_SHELF) return `Knowledge keeps ${KNOW_SHELF} at most, what is condensing counted.`;
  const p = knowPrice(c);
  if (c.xp < p.xp * n) return `Condensing takes ${fmtN(p.xp * n)} experience.`;
  if (c.gold < p.gold * n) return `Condensing takes ${fmtN(p.gold * n)} gold.`;
  return null;
}

/** Set `n` knowledge condensing from experience and gold: paid now, held once condensed (`tickCondense`). */
export function condense(c: Character, n = 1): boolean {
  if (n < 1 || condenseProblem(c, n)) return false;
  const p = knowPrice(c);
  c.xp -= p.xp * n;
  c.gold -= p.gold * n;
  const a = alchemyOf(c);
  if (!(a.condensing! > 0)) a.condenseLeft = condenseSeconds();
  a.condensing = (a.condensing ?? 0) + n;
  return true;
}

/** Condensing goes on for `dt` game seconds, one knowledge at a time; a long stretch finishes several. */
export function tickCondense(c: Character, dt: number) {
  const a = c.alchemy;
  if (!a || !(a.condensing! > 0)) return;
  let left = (a.condenseLeft ?? condenseSeconds()) - dt;
  while (left <= 0 && a.condensing! > 0) {
    a.condensing!--;
    a.know++;
    left += condenseSeconds();
  }
  if (a.condensing! > 0) a.condenseLeft = left;
  else {
    delete a.condensing;
    delete a.condenseLeft;
  }
}

/** The alchemist works on for `dt` game seconds: condensing and the still. */
export function tickAlchemy(c: Character, dt: number) {
  tickResearch(c, dt);
  tickCondense(c, dt);
  tickBrews(c, dt);
}

/** A count that rises whenever the alchemist finishes something (a knowledge condensed, a brew done), for the UI. */
export function alchemyMade(c: Pick<Character, 'alchemy'>): number {
  const a = c.alchemy;
  if (!a) return 0;
  let n = a.know + (a.known?.length ?? 0) * 1e6 + (a.research ? 0.5 : 0);
  for (const id in a.brewed) n += a.brewed[id];
  return n;
}

/** Whether the alchemist has anything under way. */
export function alchemyBusy(c: Pick<Character, 'alchemy'>): boolean {
  return condensing(c) > 0 || !!c.alchemy?.still?.length || !!c.alchemy?.research;
}

/** What a brew of a recipe takes: a knowledge and its reagents. */
export function brewCost(id: PotionId): { know: number; mats: Record<string, number> } {
  const mats: Record<string, number> = {};
  for (const [m, n] of Object.entries(POTIONS[id].mats)) mats[m] = Math.max(1, Math.round(n * REAGENT_MULT));
  return { know: 1, mats };
}

/** Game seconds one brew takes: the still's own time, shorter with each level of the climber's bellows (`BELLOWS_STEP`). */
export function brewSeconds(c?: Pick<Character, 'alchemy'>): number {
  return BREW_SECONDS / Math.max(0.01, BREW_SPEED * (1 + BELLOWS_STEP * (c?.alchemy?.bellows ?? 0)));
}

/** Brews of a recipe waiting at the still (the one brewing included). */
export function brewing(c: Pick<Character, 'alchemy'>, id?: PotionId): number {
  const still = c.alchemy?.still ?? [];
  return id ? still.filter((b) => b.id === id).length : still.length;
}

/** How many brews are made at the same time (the first that many waiting). */
export function stills(c?: Pick<Character, 'alchemy'>): number {
  return Math.max(1, Math.floor(BREW_STILLS)) + (c?.alchemy?.stills ?? 0);
}

/* ------------------------------------------------------------------ */
/* The alchemist's upgrades (chests.md, C7)                             */
/* ------------------------------------------------------------------ */

/** The alchemist's two upgrades: bellows (a faster still, a level a pale tower) and more stills. */
export type AlchemyUpgrade = 'bellows' | 'stills';

/** How many levels each upgrade has. */
export function upgradeMax(what: AlchemyUpgrade): number {
  return what === 'bellows' ? SET_ONE_ORDER.length : STILLS.length;
}

/** The levels of an upgrade the climber has. */
export function upgradeLevel(c: Pick<Character, 'alchemy'>, what: AlchemyUpgrade): number {
  return c.alchemy?.[what] ?? 0;
}

/**
 * What the next level of an upgrade costs, or null at its top: a pale tower's chest material (the kth bellows the
 * kth tower's) and gold as a share of that tower's band of gear for the climber's class.
 */
export function upgradeCost(c: Pick<Character, 'alchemy' | 'classId'>, what: AlchemyUpgrade): { mat: string; n: number; gold: number } | null {
  const level = upgradeLevel(c, what);
  if (level >= upgradeMax(what)) return null;
  const tower = what === 'bellows' ? SET_ONE_ORDER[level] : STILLS[level].tower;
  const band = BAND_GOLD[c.classId][TOWER_ORDER.indexOf(tower)] ?? 0;
  const n = what === 'bellows' ? Math.max(1, Math.round(BELLOWS_CHEST)) : STILLS[level].n;
  return { mat: TOWER_MATS[tower].chest, n, gold: Math.round(band * (what === 'bellows' ? BELLOWS_GOLD : STILLS[level].gold)) };
}

export function upgradeProblem(c: Character, what: AlchemyUpgrade): string | null {
  if (!alchemyOpen(c)) return 'The alchemist comes once the first tower is cleared.';
  const cost = upgradeCost(c, what);
  if (!cost) return what === 'bellows' ? 'The bellows are as good as they get.' : 'There is no room for another still.';
  if ((c.mats[cost.mat] ?? 0) < cost.n) return `Takes ${cost.n} ${MAT_NAME[cost.mat] ?? cost.mat}, found in the chests of ${TOWERS[matTower(cost.mat)].name}.`;
  if (c.gold < cost.gold) return `Takes ${cost.gold.toLocaleString('en-US')} gold.`;
  return null;
}

const matTower = (mat: string) => SET_ONE_ORDER.find((t) => TOWER_MATS[t].chest === mat) ?? SET_ONE_ORDER[0];

/** Buy the next level of an upgrade. The brews under way keep the time they had. */
export function buyUpgrade(c: Character, what: AlchemyUpgrade): boolean {
  if (upgradeProblem(c, what)) return false;
  const cost = upgradeCost(c, what)!;
  const a = alchemyOf(c);
  c.mats[cost.mat] -= cost.n;
  c.gold -= cost.gold;
  a[what] = upgradeLevel(c, what) + 1;
  return true;
}

/** Put a finished potion on the shelf (a chest's bonus), if the shelf has room for it. No brew is counted. */
export function stock(c: Character, id: PotionId): boolean {
  const a = alchemyOf(c);
  if ((a.shelf[id] ?? 0) + brewing(c, id) >= POTION_SHELF) return false;
  a.shelf[id] = (a.shelf[id] ?? 0) + 1;
  return true;
}

/** Game seconds until the still is done with everything waiting at it. */
export function stillLeft(c: Pick<Character, 'alchemy'>): number {
  const still = c.alchemy?.still ?? [];
  // Each slot takes the next brew as it frees: play it out on the slots' times.
  const slots = still.slice(0, stills(c)).map((b) => b.left);
  for (let k = stills(c); k < still.length; k++) {
    const i = slots.indexOf(Math.min(...slots));
    slots[i] += brewSeconds(c);
  }
  return slots.length ? Math.max(...slots) : 0;
}

export function brewProblem(c: Character, id: PotionId): string | null {
  if (!recipeOpen(c, id)) return alchemyOpen(c) ? 'Not in your book: research its materials to discover it.' : 'The alchemist comes once the first tower is cleared.';
  const a = c.alchemy;
  if ((a?.shelf[id] ?? 0) + brewing(c, id) >= POTION_SHELF) return `The shelf keeps ${POTION_SHELF} of each, those brewing counted.`;
  if (brewing(c) >= BREW_QUEUE) return `The still takes ${BREW_QUEUE} brews at a time.`;
  const cost = brewCost(id);
  if ((a?.know ?? 0) < cost.know) return 'Brewing takes a knowledge: condense some first.';
  for (const [m, n] of Object.entries(cost.mats)) if ((c.mats[m] ?? 0) < n) return `Brewing takes ${n} ${MAT_NAME[m] ?? m}.`;
  return null;
}

/** Set a brew at the still: paid now, on the shelf once it has brewed (`tickBrews`). */
export function brew(c: Character, id: PotionId): boolean {
  if (brewProblem(c, id)) return false;
  const a = alchemyOf(c);
  const cost = brewCost(id);
  a.know -= cost.know;
  for (const [m, n] of Object.entries(cost.mats)) c.mats[m] -= n;
  a.still.push({ id, left: brewSeconds(c) });
  return true;
}

/** A brew done: onto the shelf, counted toward its recipe's mastery. */
function brewed(c: Character, id: PotionId) {
  const a = alchemyOf(c);
  const before = masteryOf(c, id);
  a.shelf[id] = (a.shelf[id] ?? 0) + 1;
  a.brewed[id] = (a.brewed[id] ?? 0) + 1;
  if (masteryOf(c, id) !== before) a.rev++;
}

/**
 * The still works on for `dt` game seconds: live in every step (at the gate too) and for the whole of a time away,
 * which is no earning (what it brews was paid for). A long stretch finishes several in turn.
 */
export function tickBrews(c: Character, dt: number) {
  const still = c.alchemy?.still;
  if (!still?.length) return;
  let time = dt;
  while (still.length && time > 0) {
    // The brews under way are the first `stills()`; the soonest done decides the step.
    const working = still.slice(0, stills(c));
    const soonest = Math.min(...working.map((b) => b.left));
    const passed = Math.min(time, soonest);
    for (const b of working) b.left -= passed;
    time -= passed;
    if (passed < soonest) return;
    for (let i = 0; i < Math.min(stills(c), still.length); ) {
      if (still[i].left <= 0) brewed(c, still.splice(i, 1)[0].id as PotionId);
      else i++;
    }
  }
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

/** What the potions working now give: a share of each stat, of skill damage, and of drops, gold and experience. All 0 with none. */
export type PotionPowers = Record<PotionGives, number>;
export const NO_POTIONS: PotionPowers = { health: 0, armor: 0, power: 0, speed: 0, skills: 0, drops: 0, gold: 0, xp: 0, stones: 0 };
const KEPT = new WeakMap<Alchemy, { rev: number; tuning: number; powers: PotionPowers }>();

/** The working potions' powers, kept until a potion starts or ends, a mastery is reached or a dial changes. */
export function potionPowers(c: Pick<Character, 'alchemy'>): PotionPowers {
  const a = c.alchemy;
  if (!a) return NO_POTIONS;
  const kept = KEPT.get(a);
  if (kept && kept.rev === a.rev && kept.tuning === tuningChanges()) return kept.powers;
  const powers = { ...NO_POTIONS };
  for (const id of POTION_IDS) {
    if (!((a.active[id] ?? 0) > 0)) continue;
    const def: PotionDef = POTIONS[id];
    powers[def.gives] += potionShare(c, id);
    if (def.also) powers[def.also] += potionShare(c, id);
  }
  KEPT.set(a, { rev: a.rev, tuning: tuningChanges(), powers });
  return powers;
}

const GIVES_WORDS: Record<PotionGives, string> = { health: 'health', armor: 'armor', power: 'power', speed: 'speed', skills: 'skill damage', drops: 'material drops', gold: 'gold', xp: 'experience', stones: 'stones from kills' };

/**
 * What a potion strengthens, in words for this climber, after its share ("+50% ..."). A drink for drops and stones
 * says nothing of stones until the climber has a Pentagram to set them in (the owner's call: what does not exist
 * yet is not mentioned).
 */
export function potionWords(c: Pick<Character, 'penta'>, id: PotionId): string {
  const def: PotionDef = POTIONS[id];
  if (def.gives === 'stones' && def.also) return c.penta ? `${GIVES_WORDS[def.also]}, stones from kills too` : GIVES_WORDS[def.also];
  return def.also ? `${GIVES_WORDS[def.gives]} and ${GIVES_WORDS[def.also]}` : GIVES_WORDS[def.gives];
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
  const still: Alchemy['still'] = [];
  if (Array.isArray(raw.still))
    for (const b of raw.still as unknown[]) {
      const id = (b as { id?: unknown })?.id;
      if (typeof id === 'string' && (POTION_IDS as readonly string[]).includes(id)) still.push({ id, left: Math.min(brewSeconds(), num((b as { left?: unknown }).left) || brewSeconds()) });
    }
  // The book: a save from before it (no `known`) keeps every recipe it could brew then, the first five whose tower
  // it had reached; the recipes added with the book are researched like any (alchemy.md, A19).
  const known = Array.isArray(raw.known)
    ? POTION_IDS.filter((id) => (raw.known as unknown[]).includes(id))
    : OLD_BOOK.filter((id) => (c.towers[POTIONS[id].tower]?.best ?? 0) > 0);
  let researching: Alchemy['research'];
  const r = raw.research as { mats?: unknown; left?: unknown } | undefined;
  if (r && Array.isArray(r.mats)) {
    const mats = (r.mats as unknown[]).filter((m): m is string => typeof m === 'string' && researchMats().includes(m)).slice(0, RESEARCH_SLOTS);
    if (mats.length) researching = { mats, left: Math.min(researchSeconds(mats.length), num(r.left) || researchSeconds(mats.length)) };
  }
  const found = Array.isArray(raw.found) ? POTION_IDS.filter((id) => (raw.found as unknown[]).includes(id)) : undefined;
  const cond = Math.floor(num(raw.condensing));
  const condenseLeft = Math.min(condenseSeconds(), num(raw.condenseLeft) || condenseSeconds());
  const level = (v: unknown, max: number) => Math.min(max, Math.floor(num(v)));
  const bellows = level(raw.bellows, upgradeMax('bellows'));
  const more = level(raw.stills, upgradeMax('stills'));
  c.alchemy = { ...(bellows > 0 ? { bellows } : {}), ...(more > 0 ? { stills: more } : {}), ...(cond > 0 ? { condensing: cond, condenseLeft } : {}), ...(researching ? { research: researching } : {}), ...(found ? { found } : {}), known, know: Math.min(KNOW_SHELF, Math.floor(num(raw.know))), shelf: table(raw.shelf, true), active: table(raw.active, false), keep, brewed: table(raw.brewed, true), still: still.slice(0, Math.max(BREW_QUEUE, 1)), rev: Math.floor(num(raw.rev)) };
}

/** The recipes there were before the book: a save from then knows those whose tower it had reached. */
const OLD_BOOK: PotionId[] = ['vigor', 'fury', 'shell', 'sun', 'void'];

function fmtN(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}
