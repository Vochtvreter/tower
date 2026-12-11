/**
 * Items (docs/specs/items.md): what a kill drops, rolled for the rarest
 * rarity first and down to nothing, from the monster's own drop table; how
 * many a climber can wear, wearing and taking off, and what the worn ones
 * add. Drops come from the items' own seed, so they never move the climb's
 * dice.
 */

import { ITEMS, ITEM_BOSS, ITEM_DROPS, ITEM_ELITE, ITEM_FIND_GROWTH, ITEM_SLOTS_FIRST, ITEM_SLOTS_MAX, ITEM_SLOT_EVERY, RARITIES, RARITY, STAT_INFO, TAINT_DEPTH, TOWERS, TOWER_ORDER, floorDepth } from './data';
import type { EnemyType, ItemEffect, ItemId, Rarity } from './data';
import type { Character, Enemy, Game, Run } from './types';
import { randOf } from './random';
import { boonOf, hero } from './character';
import { earnRate } from './away';

/* ------------------------------------------------------------------ */
/* Names                                                               */
/* ------------------------------------------------------------------ */

/** The key an item is held and worn by: `<item id>.<rarity>`. */
export function itemKey(id: ItemId, rarity: Rarity): string {
  return `${id}.${rarity}`;
}

/** The item and rarity a key names, or null when it names nothing this game knows. */
export function parseItem(key: string): { id: ItemId; rarity: Rarity } | null {
  const [id, rarity] = key.split('.');
  if (!(id in ITEMS) || !RARITIES.includes(rarity as Rarity)) return null;
  return { id: id as ItemId, rarity: rarity as Rarity };
}

/** "Rare Whetstone". */
export function itemName(key: string): string {
  const it = parseItem(key);
  return it ? `${RARITY[it.rarity].name} ${ITEMS[it.id].name}` : key;
}

/** What an item gives, as a share (0.08 is 8% more): its step, times its rarity's size. */
export function itemSize(key: string): number {
  const it = parseItem(key);
  return it ? ITEMS[it.id].step * RARITY[it.rarity].size : 0;
}

/** What each effect is called in words, after "+8% ". */
const EFFECT_WORDS: Record<ItemEffect, string> = {
  health: STAT_INFO.health.name.toLowerCase(),
  armor: STAT_INFO.armor.name.toLowerCase(),
  power: STAT_INFO.power.name.toLowerCase(),
  speed: STAT_INFO.speed.name.toLowerCase(),
  xp: 'experience',
  gold: 'gold',
  mats: 'chance of materials',
  find: 'chance of items',
  taint: 'chance a monster on a hunt is tainted',
};

/** "+8% power": what an item does, in words. */
export function itemText(key: string): string {
  const it = parseItem(key);
  if (!it) return '';
  return `+${Math.round(itemSize(key) * 1000) / 10}% ${EFFECT_WORDS[ITEMS[it.id].effect]}`;
}

/* ------------------------------------------------------------------ */
/* Wearing                                                             */
/* ------------------------------------------------------------------ */

/** How many towers the climber has cleared. */
function towersCleared(c: Pick<Character, 'towers'>): number {
  return TOWER_ORDER.filter((t) => c.towers[t]?.cleared).length;
}

/** How many items the climber can wear: one, and another for every `ITEM_SLOT_EVERY` towers cleared, up to `ITEM_SLOTS_MAX`. */
export function itemSlots(c: Pick<Character, 'towers'>): number {
  const every = Math.max(1, ITEM_SLOT_EVERY);
  return Math.max(0, Math.min(ITEM_SLOTS_MAX, ITEM_SLOTS_FIRST + Math.floor(towersCleared(c) / every)));
}

/** How many towers cleared bring the next slot, or null when every slot is open. */
export function nextSlotAt(c: Pick<Character, 'towers'>): number | null {
  const slots = itemSlots(c);
  if (slots >= ITEM_SLOTS_MAX) return null;
  return (slots + 1 - ITEM_SLOTS_FIRST) * Math.max(1, ITEM_SLOT_EVERY);
}

/** The worn key of an item, at whatever rarity, or null. */
export function wornOf(c: Pick<Character, 'items'>, id: ItemId): string | null {
  return c.items.worn.find((k) => parseItem(k)?.id === id) ?? null;
}

/** Why the climber cannot wear this item now, or null when it can. One of an item at a time: a rarer one takes the place of the one worn. */
export function wearProblem(c: Character, key: string): string | null {
  const it = parseItem(key);
  if (!it || !(c.items.held[key] > 0)) return 'You do not have that item.';
  if (c.items.worn.includes(key)) return 'You are wearing it.';
  if (wornOf(c, it.id)) return null;
  const slots = itemSlots(c);
  if (c.items.worn.length >= slots) return slots === 0 ? 'You have no place for an item.' : `Every place is taken (${slots} of ${slots}): take one off first.`;
  return null;
}

/** Wear an item: in place of the same item at another rarity, or in a free place. Returns whether it was put on. */
export function wear(c: Character, key: string): boolean {
  if (wearProblem(c, key)) return false;
  const same = wornOf(c, parseItem(key)!.id);
  c.items.worn = same ? c.items.worn.map((k) => (k === same ? key : k)) : [...c.items.worn, key];
  return true;
}

/** Take an item off; it stays in the bag. Returns whether it was worn. */
export function takeOff(c: Character, key: string): boolean {
  if (!c.items.worn.includes(key)) return false;
  c.items.worn = c.items.worn.filter((k) => k !== key);
  return true;
}

/**
 * How many changes to what is worn are plainly for the better: an empty place
 * with an item to put in it, and a worn item with a rarer one of it in the
 * bag. Never a judgment between two different items: that is the player's.
 */
export function itemsReady(c: Character): number {
  const notWorn = new Set(Object.keys(c.items.held).map((k) => parseItem(k)?.id).filter((id): id is ItemId => !!id && !wornOf(c, id)));
  const empty = Math.max(0, itemSlots(c) - c.items.worn.length);
  let n = Math.min(empty, notWorn.size);
  for (const key of c.items.worn) {
    const it = parseItem(key);
    if (it && Object.keys(c.items.held).some((k) => parseItem(k)?.id === it.id && RARITIES.indexOf(parseItem(k)!.rarity) > RARITIES.indexOf(it.rarity))) n++;
  }
  return n;
}

/** Whether the climber has ever found an item: the Items page shows itself with the first, never as an empty page. */
export function itemsOpen(c: Pick<Character, 'items'>): boolean {
  return Object.keys(c.items.held).length > 0;
}

/** What the worn items add to one effect, as a share (0.1 is 10% more). */
export function itemBonus(c: Pick<Character, 'items'>, effect: ItemEffect): number {
  let sum = 0;
  for (const key of c.items.worn) {
    const it = parseItem(key);
    if (it && ITEMS[it.id].effect === effect) sum += itemSize(key);
  }
  return sum;
}

/** How many of each item the climber can spare: everything held but the ones worn. */
export function spareItems(c: Pick<Character, 'items'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, n] of Object.entries(c.items.held)) {
    const spare = n - (c.items.worn.includes(key) ? 1 : 0);
    if (spare > 0) out[key] = spare;
  }
  return out;
}

/** Add `n` of an item to the bag. */
export function giveItem(c: Pick<Character, 'items'>, key: string, n = 1) {
  if (n > 0) c.items.held[key] = (c.items.held[key] ?? 0) + n;
}

/** Take `n` of an item from the bag (never a worn one's last). Returns how many were taken. */
export function takeItem(c: Pick<Character, 'items'>, key: string, n = 1): number {
  const spare = spareItems(c)[key] ?? 0;
  const taken = Math.min(spare, n);
  if (taken <= 0) return 0;
  c.items.held[key] -= taken;
  if (c.items.held[key] <= 0) delete c.items.held[key];
  return taken;
}

/* ------------------------------------------------------------------ */
/* Drops                                                               */
/* ------------------------------------------------------------------ */

/** A monster's level: the depth it fights at in this climb (a tainted one fights `TAINT_DEPTH` deeper). */
export function monsterLevel(run: Pick<Run, 'towerId' | 'floor'>, e: Pick<Enemy, 'tainted'>): number {
  return floorDepth(TOWERS[run.towerId], run.floor + 1) + (e.tainted ? TAINT_DEPTH : 0);
}

/** How many times likelier than a level-1 monster's an item drop is: more with the level, for an elite or a boss, with luck and with a Magpie's Eye. */
export function findFactor(c: Character, level: number, elite: boolean, boss: boolean): number {
  const kind = boss ? ITEM_BOSS : elite ? ITEM_ELITE : 1;
  return (1 + ITEM_FIND_GROWTH * Math.max(0, level - 1)) * kind * (1 + boonOf(c, 'luck')) * (1 + itemBonus(c, 'find'));
}

/** The chance a kill of this level drops an item of each rarity, rarest first; 0 for a rarity the level is too low for. */
export function rarityChances(c: Character, level: number, elite: boolean, boss: boolean, rate = 1): [Rarity, number][] {
  const f = findFactor(c, level, elite, boss) * rate;
  return [...RARITIES].reverse().map((r) => [r, level >= RARITY[r].from ? Math.min(1, f / RARITY[r].every) : 0]);
}

/**
 * Roll a kill for an item: the rarest rarity its level allows first, then
 * each less rare one, down to nothing (most kills). A rarity that comes up
 * drops one item of the monster's table (`ITEM_DROPS`), each as likely. The
 * dice are the items' own (`c.items.seed`). Away past the full window the
 * chances fall with the earnings (`earnRate`). Returns the item's key, or null.
 */
export function rollItem(g: Game, run: Run, e: Enemy): string | null {
  const table = (ITEM_DROPS as Partial<Record<string, ItemId[]>>)[e.type];
  if (!table?.length || e.final) return null;
  const c = hero(g);
  const chances = rarityChances(c, monsterLevel(run, e), e.elite, e.boss, earnRate(g));
  // What this kill could have dropped, for the time the game did not play through (`payAbsence`).
  if (g.odds) {
    let left = 1;
    for (const [r, p] of chances) {
      for (const id of table) g.odds[itemKey(id, r)] = (g.odds[itemKey(id, r)] ?? 0) + (left * p) / table.length;
      left *= 1 - p;
    }
  }
  for (const [rarity, p] of chances) {
    if (p <= 0 || randOf(c.items) >= p) continue;
    const key = itemKey(table[Math.floor(randOf(c.items) * table.length)] ?? table[0], rarity);
    giveItem(c, key);
    (run.items ??= []).push(key);
    return key;
  }
  return null;
}

/** The monsters whose drop tables hold an item, by type, each once, in the towers' order. */
export function droppedBy(id: ItemId): EnemyType[] {
  const out: EnemyType[] = [];
  for (const t of TOWER_ORDER) {
    for (const pool of TOWERS[t].pools) for (const type of pool.types) if (!out.includes(type as EnemyType) && dropTable(type).includes(id)) out.push(type as EnemyType);
    const boss = TOWERS[t].boss;
    if (boss && !out.includes(boss as EnemyType) && dropTable(boss).includes(id)) out.push(boss as EnemyType);
  }
  return out;
}

/** The items a monster can drop, by type: its drop table. */
export function dropTable(type: string): ItemId[] {
  return (ITEM_DROPS as Partial<Record<string, ItemId[]>>)[type as EnemyType] ?? [];
}
