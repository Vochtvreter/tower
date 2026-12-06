/** Items: what a kind grants and costs, how finds are rolled, and the collection. */

import {
  CLASSES,
  CLASS_IDS,
  ITEM_KINDS,
  ITEM_PRICE,
  QUALITY_MAX,
  QUALITY_MIN,
  QUALITY_RARITIES,
  RARITY_MULT,
  RARITY_WEIGHTS,
  RARITY_VALUE,
  TIER_GOLD,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  towerTier,
} from './data';
import type { DropSource, TowerDef } from './data';
import type { BonusStat, ClassId, Effects, Game, Item, ItemStats, Quality, Rarity, Slot } from './types';
import { BONUS_STATS, RARITIES } from './types';
import { pick, rand } from './random';
import { hero } from './character';

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

function roundStat(stat: BonusStat, value: number): number {
  if (stat === 'speed') return Math.round(value * 100) / 100;
  // Power and armor start small enough on gear that a whole number would hide an upgrade.
  if (stat === 'regen' || stat === 'power' || stat === 'armor') return Math.round(value * 10) / 10;
  return Math.round(value);
}

/** Position of an item's tier in the tier tables. */
function tierIndex(item: Item): number {
  return Math.min(TIER_SCALE.length - 1, Math.max(0, item.tier - 1));
}

/** Everything an item grants in stats: its kind's own lines grown by tier, rarity and quality. */
export function itemStats(item: Item): ItemStats {
  const kind = ITEM_KINDS[item.base];
  const t = tierIndex(item);
  const out: ItemStats = {};
  for (const stat of BONUS_STATS) {
    const own = kind.stats[stat];
    if (own === undefined) continue;
    const size = stat === 'speed' || stat === 'crit' ? TIER_SCALE_SOFT[t] : TIER_SCALE[t];
    const quality = item.quality?.stat === stat ? 1 + item.quality.bonus : 1;
    out[stat] = roundStat(stat, own * size * RARITY_MULT[item.rarity] * quality);
  }
  return out;
}

/** What the item's kind does beyond stats, if anything. */
export function itemEffect(item: Item) {
  return ITEM_KINDS[item.base].effect;
}

/** What wearing the item costs: a share of one stat's total. The same in every tier and rarity. */
export function itemCost(item: Item) {
  return ITEM_KINDS[item.base].cost;
}

export function noEffects(): Effects {
  return { cleaveFaster: 0, critDamage: 0, armorDamage: 0, reflect: 0, avoid: 0, fury: 0, spellPower: 0, haste: 0, leech: 0, roomWard: 0, goldFind: 0, antivenom: 0 };
}

export function itemName(item: Item): string {
  return ITEM_KINDS[item.base].name;
}

export function itemSlot(item: Item): Slot {
  return ITEM_KINDS[item.base].slot;
}

export function canUse(item: Item, classId: ClassId): boolean {
  const c = ITEM_KINDS[item.base].classId;
  return c === null || c === classId;
}

/**
 * How big an item is next to a common tier I item of its kind: tier, then
 * rarity, then quality. A rarity step is bigger than any quality, and a tower's
 * best items stay ahead of the next tower's commonest ones.
 */
export function itemRank(item: Item): number {
  return TIER_SCALE[tierIndex(item)] * RARITY_MULT[item.rarity] * (1 + (item.quality?.bonus ?? 0) / 4);
}

/**
 * True when `item` is the same kind as `than` and bigger. Different kinds
 * never outrank one another; which of those to wear is the player's call.
 */
export function outranks(item: Item, than: Item): boolean {
  return item.base === than.base && itemRank(item) > itemRank(than) + 1e-9;
}

/** What an item is worth in gold: what selling is measured in. */
export function itemValue(item: Item): number {
  return Math.round(ITEM_PRICE * TIER_GOLD[tierIndex(item)] * RARITY_VALUE[item.rarity]);
}

/** Gold paid for a find the collection already has as good or better. */
export function sellValue(item: Item): number {
  return Math.max(1, Math.round(itemValue(item) * 0.25));
}

/** A rare or better item's quality: one of its kind's stats, a little bigger. */
function rollQuality(g: Game, base: string, rarity: Rarity): Quality | undefined {
  if (!QUALITY_RARITIES.includes(rarity)) return undefined;
  const stats = BONUS_STATS.filter((s) => ITEM_KINDS[base].stats[s] !== undefined);
  const stat = pick(g, stats);
  return { stat, bonus: Math.round((QUALITY_MIN + rand(g) * (QUALITY_MAX - QUALITY_MIN)) * 100) / 100 };
}

function makeItem(g: Game, base: string, rarity: Rarity, tier: number): Item {
  const item: Item = { id: g.save.nextItemId++, base, rarity, tier };
  const quality = rollQuality(g, base, rarity);
  if (quality) item.quality = quality;
  return item;
}

/**
 * Roll a rarity from the weights for where the item comes from. `progress` is
 * how far up the tower, 0 at the gate to 1 at the top: gear does not grow
 * floor by floor inside a tower, so the higher floors pay off in rarer finds.
 */
function rollRarity(g: Game, source: DropSource, progress: number): Rarity {
  const p = Math.min(1, Math.max(0, progress));
  const weights = RARITIES.map((r) => {
    const [low, high] = RARITY_WEIGHTS[source][r];
    return low + (high - low) * p;
  });
  let roll = rand(g) * weights.reduce((n, w) => n + w, 0);
  for (let i = 0; i < RARITIES.length; i++) {
    roll -= weights[i];
    if (roll < 0) return RARITIES[i];
  }
  return RARITIES[0];
}

/** How far up its tower a floor (1-based) is, 0..1. */
function towerProgress(tower: TowerDef, floor: number): number {
  return tower.floors.length > 1 ? (floor - 1) / (tower.floors.length - 1) : 1;
}

/** Roll a drop for a floor (1-based) of a tower: any kind, mostly ones the class can use. */
export function rollItem(g: Game, tower: TowerDef, floor: number, source: DropSource): Item {
  const classId = g.save.classId ?? CLASS_IDS[0];
  const own = Object.values(ITEM_KINDS).filter((k) => k.classId === classId || k.classId === null);
  // A secret class's gear only drops for it, so the other classes' climbs do not change when it is found.
  const other = Object.values(ITEM_KINDS).filter((k) => k.classId !== null && k.classId !== classId && !CLASSES[k.classId].hidden);
  const kind = rand(g) < 0.85 ? pick(g, own) : pick(g, other);
  return makeItem(g, kind.id, rollRarity(g, source, towerProgress(tower, floor)), towerTier(tower));
}

/* ------------------------------------------------------------------ */
/* The collection                                                      */
/* ------------------------------------------------------------------ */

/** The item the collection holds of a kind, if any. */
export function owned(g: Game, base: string): Item | undefined {
  return g.save.collection.find((i) => i.base === base);
}

/** True when the collection would take the item: a kind not held yet, or a bigger one of a held kind. */
export function wouldKeep(g: Game, item: Item): boolean {
  const have = owned(g, item.base);
  return !have || outranks(item, have);
}

/**
 * Put an item in the collection. A kind not held yet is added; a bigger one
 * takes the place and the id of the one held, and every climber wearing that
 * kind wears the new one. Anything else is not kept. Returns the item as
 * stored, or null if it was not kept.
 */
export function storeItem(g: Game, item: Item): Item | null {
  const have = owned(g, item.base);
  if (have && !outranks(item, have)) return null;
  const stored: Item = have ? { ...item, id: have.id } : { ...item };
  if (have) g.save.collection[g.save.collection.indexOf(have)] = stored;
  else g.save.collection.push(stored);
  const slot = itemSlot(stored);
  for (const c of Object.values(g.save.chars)) {
    if (c.equipment[slot]?.base === stored.base) c.equipment[slot] = stored;
  }
  // A first item for an empty slot goes straight on.
  const c = hero(g);
  if (!have && !c.equipment[slot] && canUse(stored, c.classId)) c.equipment[slot] = stored;
  return stored;
}
