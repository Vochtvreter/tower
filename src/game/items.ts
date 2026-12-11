/**
 * Items (docs/specs/items.md): what a kill drops, rolled for the rarest
 * rarity first and down to nothing, from the monster's own drop table; using
 * an item for a buff that lasts a stretch of climbing time, how many buffs
 * can run at once, and what the running ones add. Drops come from the items'
 * own seed, so they never move the climb's dice.
 */

import { ITEMS, ITEM_BOSS, ITEM_DROPS, ITEM_ELITE, ITEM_FIND_GROWTH, ITEM_LASTS, ITEM_SLOTS_FIRST, ITEM_SLOTS_MAX, ITEM_SLOT_EVERY, RARITIES, RARITY, STAT_INFO, TAINT_DEPTH, TOWERS, TOWER_ORDER, floorDepth } from './data';
import type { EnemyType, ItemEffect, ItemId, Rarity } from './data';
import type { Character, Enemy, Game, Run } from './types';
import { randOf } from './random';
import { boonOf, hero } from './character';
import { earnRate } from './away';

/* ------------------------------------------------------------------ */
/* Names                                                               */
/* ------------------------------------------------------------------ */

/** The key an item is held and its buff kept by: `<item id>.<rarity>`. */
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
/* Buffs                                                               */
/* ------------------------------------------------------------------ */

/** How many towers the climber has cleared. */
function towersCleared(c: Pick<Character, 'towers'>): number {
  return TOWER_ORDER.filter((t) => c.towers[t]?.cleared).length;
}

/** How many items' buffs can run at once: one, and another for every `ITEM_SLOT_EVERY` towers cleared, up to `ITEM_SLOTS_MAX`. */
export function itemSlots(c: Pick<Character, 'towers'>): number {
  const every = Math.max(1, ITEM_SLOT_EVERY);
  return Math.max(0, Math.min(ITEM_SLOTS_MAX, ITEM_SLOTS_FIRST + Math.floor(towersCleared(c) / every)));
}

/** How many towers cleared bring the next place for a buff, or null when every place is open. */
export function nextSlotAt(c: Pick<Character, 'towers'>): number | null {
  const slots = itemSlots(c);
  if (slots >= ITEM_SLOTS_MAX) return null;
  return (slots + 1 - ITEM_SLOTS_FIRST) * Math.max(1, ITEM_SLOT_EVERY);
}

/** Seconds of climbing one item's buff lasts. Using several adds their time. */
export function itemLasts(): number {
  return Math.max(1, ITEM_LASTS);
}

/** The items whose buffs have time left, each once. */
export function buffedIds(c: Pick<Character, 'items'>): ItemId[] {
  const ids: ItemId[] = [];
  for (const key of Object.keys(c.items.buffs)) {
    const id = parseItem(key)?.id;
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/**
 * The buff of an item that runs now: of the rarities with time left, the
 * rarest. The others wait, their time kept, until it runs out.
 */
export function runningOf(c: Pick<Character, 'items'>, id: ItemId): string | null {
  for (let i = RARITIES.length - 1; i >= 0; i--) {
    const key = itemKey(id, RARITIES[i]);
    if ((c.items.buffs[key] ?? 0) > 0) return key;
  }
  return null;
}

/** Every buff that runs now, one an item. */
export function runningBuffs(c: Pick<Character, 'items'>): string[] {
  return buffedIds(c).map((id) => runningOf(c, id)!).filter(Boolean);
}

/** Seconds of buff an item has left, all its rarities together. */
export function buffLeft(c: Pick<Character, 'items'>, id: ItemId): number {
  return RARITIES.reduce((sum, r) => sum + (c.items.buffs[itemKey(id, r)] ?? 0), 0);
}

/** Why the climber cannot use this item now, or null when it can. An item already buffing always can: its time adds up. */
export function consumeProblem(c: Character, key: string, n = 1): string | null {
  const it = parseItem(key);
  if (!it || !((c.items.held[key] ?? 0) >= Math.max(1, n))) return 'You do not have that item.';
  if (buffedIds(c).includes(it.id)) return null;
  const slots = itemSlots(c);
  if (buffedIds(c).length >= slots) return slots === 0 ? 'You have no place for a buff.' : `Every place is taken (${slots} of ${slots}): wait for a buff to run out.`;
  return null;
}

/** Use `n` of an item: they leave the bag and their buff gets `itemLasts()` each. Returns how many were used. */
export function consumeItem(c: Character, key: string, n = 1): number {
  const count = Math.max(1, Math.floor(n));
  if (consumeProblem(c, key, count)) return 0;
  c.items.held[key] -= count;
  if (c.items.held[key] <= 0) delete c.items.held[key];
  c.items.buffs[key] = (c.items.buffs[key] ?? 0) + count * itemLasts();
  return count;
}

/** Turn keeping an item's buff going from the bag on or off (`tickBuffs` uses the next one as it runs out). */
export function setAutoUse(c: Pick<Character, 'items'>, id: ItemId, on: boolean) {
  c.items.auto = on ? [...new Set([...c.items.auto, id])] : c.items.auto.filter((x) => x !== id);
}

/** The rarest of an item in the bag, or null. */
function rarestHeld(c: Pick<Character, 'items'>, id: ItemId): string | null {
  for (let i = RARITIES.length - 1; i >= 0; i--) {
    const key = itemKey(id, RARITIES[i]);
    if ((c.items.held[key] ?? 0) > 0) return key;
  }
  return null;
}

/**
 * Run the buffs for `seconds` of climbing: each item's running buff loses the
 * time, and when it runs out the next rarity of it with time left runs on
 * with what is over. An item set to auto-use takes the next from the bag as
 * it runs out. Returns whether the running buffs changed.
 */
export function tickBuffs(c: Character, seconds: number): boolean {
  if (!(seconds > 0)) return false;
  let changed = false;
  for (const id of new Set<ItemId>([...buffedIds(c), ...(c.items.auto as ItemId[])])) {
    let left = seconds;
    for (let guard = 0; left > 0 && guard < 1000; guard++) {
      let key = runningOf(c, id);
      if (!key) {
        const next = c.items.auto.includes(id) ? rarestHeld(c, id) : null;
        if (!next || !consumeItem(c, next)) break;
        key = next;
        changed = true;
      }
      const have = c.items.buffs[key];
      if (have > left) {
        c.items.buffs[key] = have - left;
        left = 0;
      } else {
        delete c.items.buffs[key];
        left -= have;
        changed = true;
      }
    }
  }
  return changed;
}

/**
 * How many places for a buff stand empty while the bag holds an item that
 * could fill them: plainly worth a look, never a judgment between items.
 */
export function itemsReady(c: Character): number {
  const running = buffedIds(c);
  const could = new Set(Object.keys(c.items.held).map((k) => parseItem(k)?.id).filter((id): id is ItemId => !!id && !running.includes(id)));
  return Math.min(Math.max(0, itemSlots(c) - running.length), could.size);
}

/** Whether the climber has ever found an item: the Items page shows itself with the first, never as an empty page. */
export function itemsOpen(c: Pick<Character, 'items'>): boolean {
  return Object.keys(c.items.held).length > 0 || Object.keys(c.items.buffs).length > 0;
}

/** What the running buffs add to one effect, as a share (0.1 is 10% more). */
export function itemBonus(c: Pick<Character, 'items'>, effect: ItemEffect): number {
  let sum = 0;
  for (const key of runningBuffs(c)) {
    const it = parseItem(key);
    if (it && ITEMS[it.id].effect === effect) sum += itemSize(key);
  }
  return sum;
}

/** How many of each item the climber can spare: everything in the bag (a buff's item is already used). */
export function spareItems(c: Pick<Character, 'items'>): Record<string, number> {
  return Object.fromEntries(Object.entries(c.items.held).filter(([, n]) => n > 0));
}

/** Add `n` of an item to the bag. */
export function giveItem(c: Pick<Character, 'items'>, key: string, n = 1) {
  if (n > 0) c.items.held[key] = (c.items.held[key] ?? 0) + n;
}

/** Take `n` of an item from the bag. Returns how many were taken. */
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
