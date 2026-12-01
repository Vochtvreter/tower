import {
  AFFIX,
  BACKPACK_SIZE,
  BASE_CRIT,
  DROP_CHANCE,
  CLASSES,
  ENEMIES,
  ENEMY_HEAVY_CHANCE,
  ENEMY_HEAVY_MULT,
  ENEMY_HP_SPREAD,
  ENEMY_POWER_SPREAD,
  FLOOR_GOLD_BASE,
  FLOOR_GOLD_GROWTH,
  FLOOR_HP_BASE,
  FLOOR_HP_GROWTH,
  FLOOR_POWER_BASE,
  FLOOR_POWER_GROWTH,
  FLOOR_XP_BASE,
  FLOOR_XP_GROWTH,
  HIT_SPREAD,
  ITEM_KINDS,
  ITEM_PRICE,
  MAX_CRIT,
  POINTS_PER_LEVEL,
  POINT_VALUE,
  MAX_PLUS,
  PLUS_STEP,
  RARITY_AFFIXES,
  RARITY_MULT,
  RARITY_VALUE,
  ROOM_HEAL,
  SHOP_SIZE,
  SKILLS,
  TIER_GOLD,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  UPGRADE_GROWTH,
  UPGRADE_PRICE,
  TOWERS,
  TOWER_ORDER,
  T_CLIMB,
  T_DEAD,
  T_GATE,
  T_INTRO,
  T_LOOT,
  T_NEXT_ENEMY,
  T_VICTORY,
  T_WALK,
  VENOM_SHARE,
  VENOM_TIME,
  blockShare,
  classSkills,
  climbReward,
  depthSteps,
  dropPityLimit,
  floorDepth,
  floorEnemyPool,
  towerTier,
  skillSlots,
  xpToNext,
} from './data';
import type { TowerDef } from './data';
import type {
  ActKind,
  Affix,
  BonusStat,
  Build,
  Character,
  ClassId,
  Effects,
  Enemy,
  FxKind,
  Game,
  HeroStats,
  Item,
  ItemStats,
  LogLine,
  Order,
  Outcome,
  Rarity,
  Run,
  RunResult,
  Save,
  Slot,
  StatId,
} from './types';
import { BONUS_STATS, SLOTS, STAT_IDS } from './types';

/* ------------------------------------------------------------------ */
/* Random numbers (deterministic from save.seed)                       */
/* ------------------------------------------------------------------ */

function rand(g: Game): number {
  g.save.seed = (g.save.seed + 0x6d2b79f5) >>> 0;
  let t = g.save.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A random factor around 1: `spread(g, 0.2)` is anywhere from 0.8 to 1.2. */
function spread(g: Game, by: number): number {
  return 1 - by + rand(g) * 2 * by;
}

function pick<T>(g: Game, list: T[]): T {
  return list[Math.floor(rand(g) * list.length)];
}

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

/** Everything an item grants in stats: its kind's own lines plus its rolled bonus stats. */
export function itemStats(item: Item): ItemStats {
  const kind = ITEM_KINDS[item.base];
  const t = tierIndex(item);
  const grown = 1 + PLUS_STEP * item.plus;
  const size = (stat: BonusStat) => (stat === 'speed' || stat === 'crit' ? TIER_SCALE_SOFT[t] : TIER_SCALE[t]) * grown;
  const raw: ItemStats = {};
  for (const stat of BONUS_STATS) {
    const own = kind.stats[stat];
    if (own !== undefined) raw[stat] = own * size(stat) * RARITY_MULT[item.rarity];
  }
  for (const affix of item.affixes) {
    raw[affix.stat] = (raw[affix.stat] ?? 0) + AFFIX[affix.stat] * size(affix.stat) * affix.roll;
  }
  const out: ItemStats = {};
  for (const stat of BONUS_STATS) {
    if (raw[stat] !== undefined) out[stat] = roundStat(stat, raw[stat]!);
  }
  return out;
}

/** What the item's kind does beyond stats, if anything. */
export function itemEffect(item: Item) {
  return ITEM_KINDS[item.base].effect;
}

export function noEffects(): Effects {
  return { cleaveFaster: 0, critDamage: 0, armorDamage: 0, reflect: 0, avoid: 0, fury: 0, spellPower: 0, haste: 0, leech: 0, roomWard: 0, goldFind: 0, antivenom: 0 };
}

export function itemName(item: Item): string {
  return `${ITEM_KINDS[item.base].name}${item.plus > 0 ? ` +${item.plus}` : ''}`;
}

export function itemSlot(item: Item): Slot {
  return ITEM_KINDS[item.base].slot;
}

export function canUse(item: Item, classId: ClassId): boolean {
  const c = ITEM_KINDS[item.base].classId;
  return c === null || c === classId;
}

/** How big an item's own stat lines are next to a common, unupgraded tier I item of its kind. */
function itemSize(item: Item): number {
  return TIER_SCALE[tierIndex(item)] * RARITY_MULT[item.rarity] * (1 + PLUS_STEP * item.plus);
}

/**
 * True when `item` is the same kind as `than` and plainly bigger as it stands,
 * counting tier, rarity and upgrades. A fresh item of the next tier does not
 * outrank a fully upgraded one of the last until it has upgrades of its own.
 * Different kinds never outrank one another; which of those to wear is the
 * player's call.
 */
export function outranks(item: Item, than: Item): boolean {
  return item.base === than.base && itemSize(item) > itemSize(than) + 1e-9;
}

/** What the gate shop charges for an item. */
export function buyPrice(item: Item): number {
  return Math.round(ITEM_PRICE * TIER_GOLD[tierIndex(item)] * RARITY_VALUE[item.rarity]);
}

export function sellValue(item: Item): number {
  return Math.max(1, Math.round(buyPrice(item) * 0.25));
}

const UPGRADE_RARITY: Record<Rarity, number> = { common: 0.8, uncommon: 1, rare: 1.25, epic: 1.6 };

export function canUpgrade(item: Item): boolean {
  return item.plus < MAX_PLUS;
}

export function upgradeCost(item: Item): number {
  return Math.round(UPGRADE_PRICE * Math.pow(UPGRADE_GROWTH, item.plus) * TIER_GOLD[tierIndex(item)] * UPGRADE_RARITY[item.rarity]);
}

function rollAffixes(g: Game, rarity: Rarity): Affix[] {
  const pool = [...BONUS_STATS];
  const out: Affix[] = [];
  for (let i = 0; i < RARITY_AFFIXES[rarity]; i++) {
    const at = Math.floor(rand(g) * pool.length);
    const stat = pool.splice(at, 1)[0];
    out.push({ stat, roll: Math.round((0.7 + rand(g) * 0.3) * 100) / 100 });
  }
  return out;
}

function makeItem(g: Game, base: string, rarity: Rarity, tier: number): Item {
  return { id: g.save.nextItemId++, base, rarity, tier, plus: 0, affixes: rollAffixes(g, rarity) };
}

type Quality = 'normal' | 'good' | 'best' | 'shop';

/**
 * Roll a rarity. `progress` is how far up the tower the item comes from, 0 at
 * the gate to 1 at the top: gear does not grow floor by floor inside a tower,
 * so the higher floors pay off in rarer finds instead.
 */
function rollRarity(g: Game, quality: Quality, progress: number): Rarity {
  const r = rand(g) * (1 - 0.6 * Math.min(1, Math.max(0, progress)));
  switch (quality) {
    case 'best':
      return r < 0.5 ? 'epic' : 'rare';
    case 'good':
      return r < 0.08 ? 'epic' : r < 0.35 ? 'rare' : r < 0.8 ? 'uncommon' : 'common';
    case 'shop':
      return r < 0.04 ? 'epic' : r < 0.18 ? 'rare' : r < 0.5 ? 'uncommon' : 'common';
    default:
      return r < 0.01 ? 'epic' : r < 0.07 ? 'rare' : r < 0.32 ? 'uncommon' : 'common';
  }
}

/** How far up its tower a floor (1-based) is, 0..1. */
function towerProgress(tower: TowerDef, floor: number): number {
  return tower.floors.length > 1 ? (floor - 1) / (tower.floors.length - 1) : 1;
}

/** Roll a drop for a floor (1-based) of a tower: any kind, mostly ones the class can use. */
function rollItem(g: Game, tower: TowerDef, floor: number, quality: Quality): Item {
  const classId = g.save.classId ?? 'knight';
  const own = Object.values(ITEM_KINDS).filter((k) => k.classId === classId || k.classId === null);
  const other = Object.values(ITEM_KINDS).filter((k) => k.classId !== null && k.classId !== classId);
  const kind = rand(g) < 0.85 ? pick(g, own) : pick(g, other);
  return makeItem(g, kind.id, rollRarity(g, quality, towerProgress(tower, floor)), towerTier(tower));
}

/* ------------------------------------------------------------------ */
/* Characters and saves                                                */
/* ------------------------------------------------------------------ */

export function heroStats(c: Character): HeroStats {
  const cls = CLASSES[c.classId];
  const lv = c.level - 1;
  let health = cls.base.health + cls.perLevel.health * lv + c.points.health * POINT_VALUE.health;
  let armor = cls.base.armor + c.points.armor * POINT_VALUE.armor;
  let power = cls.base.power + cls.perLevel.power * lv + c.points.power * POINT_VALUE.power;
  let speed = cls.base.speed + c.points.speed * POINT_VALUE.speed;
  let crit = BASE_CRIT;
  let regen = 0;
  const fx = noEffects();
  for (const slot of SLOTS) {
    const item = c.equipment[slot];
    if (!item) continue;
    const s = itemStats(item);
    health += s.health ?? 0;
    armor += s.armor ?? 0;
    power += s.power ?? 0;
    speed += s.speed ?? 0;
    crit += s.crit ?? 0;
    regen += s.regen ?? 0;
    const effect = itemEffect(item);
    if (effect) fx[effect.id] += effect.value;
  }
  fx.avoid = Math.min(0.6, fx.avoid);
  fx.haste = Math.min(0.6, fx.haste);
  fx.antivenom = Math.min(1, fx.antivenom);
  power += Math.round(armor) * fx.armorDamage;
  return {
    maxHp: Math.round(health),
    armor: Math.round(armor),
    power: Math.round(power * 10) / 10,
    speed: Math.round(speed * 100) / 100,
    crit: Math.min(MAX_CRIT, Math.round(crit)),
    regen: Math.round(regen * 10) / 10,
    fx,
  };
}

/** How many hits apart Cleave swings, with what is worn. */
export function cleaveEvery(stats: HeroStats): number {
  return Math.max(2, SKILLS.cleave.nth! - stats.fx.cleaveFaster);
}

/** A timed skill's cooldown in seconds, with what is worn. */
export function skillCooldown(stats: HeroStats, skillId: string): number {
  return (SKILLS[skillId].cooldown ?? 0) * (1 - stats.fx.haste);
}

export function unspentPoints(c: Character): number {
  const spent = STAT_IDS.reduce((n, s) => n + c.points[s], 0);
  return (c.level - 1) * POINTS_PER_LEVEL - spent;
}

/** A new climber: level 1, nothing equipped. Gear has to be found or bought. */
function newCharacter(classId: ClassId): Character {
  const cls = CLASSES[classId];
  return {
    classId,
    name: cls.heroName,
    level: 1,
    xp: 0,
    points: { health: 0, armor: 0, power: 0, speed: 0 },
    skills: [classSkills(classId)[0].id],
    equipment: {},
  };
}

export function newSave(seed = 12345): Save {
  const save: Save = {
    version: 3,
    classId: null,
    chars: {} as Record<ClassId, Character>,
    gold: 0,
    backpack: [],
    nextItemId: 1,
    runCount: 0,
    towerId: TOWER_ORDER[0],
    towers: {},
    speed: 1,
    seed: seed >>> 0,
    autoClimb: true,
    shop: [],
    orders: [],
    pity: 0,
  };
  for (const id of TOWER_ORDER) save.towers[id] = { best: 0, cleared: false, lastDeath: null };
  save.chars.knight = newCharacter('knight');
  save.chars.spellwright = newCharacter('spellwright');
  return save;
}

/** Bring an older save up to the current shape. Returns null if it cannot be used. */
export function migrateSave(raw: unknown): Save | null {
  const save = raw as Omit<Save, 'version'> & { version: number };
  if (!save || typeof save !== 'object') return null;
  if (![1, 2, 3].includes(save.version)) return null;
  if (!save.chars?.knight || !save.chars?.spellwright || !save.towers?.crooked) return null;
  const fix = (item: Item | undefined) => {
    if (!item) return;
    if (!Array.isArray(item.affixes)) item.affixes = [];
    // Before version 3 items had a level instead of a tier and upgrades. A high
    // level becomes tier II, and the levels above a tier's start become upgrades.
    const old = item as Item & { level?: number };
    if (typeof old.tier !== 'number') {
      const level = typeof old.level === 'number' ? old.level : 1;
      old.tier = level >= 14 ? 2 : 1;
      old.plus = Math.min(MAX_PLUS, Math.max(0, Math.floor((level - (old.tier === 2 ? 14 : 1)) / 3)));
    }
    if (typeof old.plus !== 'number') old.plus = 0;
    delete old.level;
  };
  const known = (item: Item | undefined) => !!item && !!ITEM_KINDS[item.base];
  for (const c of Object.values(save.chars)) {
    for (const slot of SLOTS) {
      if (!known(c.equipment[slot])) delete c.equipment[slot];
      fix(c.equipment[slot]);
    }
  }
  save.backpack = (Array.isArray(save.backpack) ? save.backpack : []).filter(known);
  save.backpack.forEach(fix);
  save.shop = (Array.isArray(save.shop) ? save.shop : []).filter(known);
  save.shop.forEach(fix);
  save.orders = Array.isArray(save.orders) ? save.orders.filter((o) => typeof o?.itemId === 'number').map((o) => ({ itemId: o.itemId, equip: !!o.equip })) : [];
  if (typeof save.autoClimb !== 'boolean') save.autoClimb = true;
  if (typeof save.pity !== 'number') save.pity = 0;
  for (const id of TOWER_ORDER) save.towers[id] ??= { best: 0, cleared: false, lastDeath: null };
  if (!TOWERS[save.towerId]) save.towerId = TOWER_ORDER[0];
  if (![1, 2, 4].includes(save.speed)) save.speed = 1;
  save.version = 3;
  return save as Save;
}

export function newGame(seed?: number): Game {
  return { save: newSave(seed), run: null };
}

export function hero(g: Game): Character {
  return g.save.chars[g.save.classId ?? 'knight'];
}

/* ------------------------------------------------------------------ */
/* Run helpers                                                         */
/* ------------------------------------------------------------------ */

function pushLog(run: Run, text: string, tone: LogLine['tone'] = 'plain', minor = false) {
  run.log.push(minor ? { id: run.seq++, text, tone, minor } : { id: run.seq++, text, tone });
  if (run.log.length > 40) run.log.splice(0, run.log.length - 40);
}

function pushFx(run: Run, target: 'hero' | 'enemy', kind: FxKind, text: string) {
  run.fx.push({ id: run.seq++, target, kind, text, at: run.time });
  if (run.fx.length > 14) run.fx.splice(0, run.fx.length - 14);
}

/** How long a move stays in `run.acts`, in run seconds. */
const ACT_LIFE = 1.2;

function pushAct(run: Run, kind: ActKind) {
  run.acts.push({ id: ++run.actSeq, kind, at: run.time });
  if (run.acts.length > 12) run.acts.splice(0, run.acts.length - 12);
}

export function currentRoom(run: Run) {
  return TOWERS[run.towerId].floors[run.floor].rooms[run.room];
}

/** True while the climber is out in the tower (not waiting at the gate). */
export function climbing(run: Run | null): boolean {
  return !!run && run.phase !== 'gate';
}

/** The shop only trades while the climber is at the gate. */
export function shopOpen(g: Game): boolean {
  return !!g.run && g.run.phase === 'gate';
}

/** The tower the climber is at. */
export function currentTower(g: Game): TowerDef {
  return TOWERS[g.run?.towerId ?? g.save.towerId] ?? TOWERS[TOWER_ORDER[0]];
}

/** A tower opens once the tower before it has been cleared. */
export function towerOpen(g: Game, towerId: string): boolean {
  const tower = TOWERS[towerId];
  if (!tower) return false;
  return !tower.requires || !!g.save.towers[tower.requires]?.cleared;
}

/** Build an enemy for a depth (difficulty counted across towers). */
function spawnEnemy(g: Game, depth: number, type: string, elite: boolean): Enemy {
  const def = ENEMIES[type];
  const boss = !!def.boss;
  const steps = depthSteps(depth);
  const hpBase = FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, steps);
  const powBase = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, steps);
  // Each enemy rolls its own health and power, so no two climbs meet the same tower.
  const maxHp = Math.max(1, Math.round(hpBase * def.hp * (elite ? 2.2 : 1) * spread(g, ENEMY_HP_SPREAD)));
  // Rewards keep growing at the full rate, so deeper floors pay off more than they cost.
  const xp = FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, depth - 1) * def.xp * (elite ? 3 : 1);
  const gold = FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, depth - 1) * (0.8 + rand(g) * 0.4) * (elite ? 4 : boss ? 15 : 1);
  return {
    type,
    name: elite ? `Elite ${def.name}` : def.name,
    elite,
    boss,
    hp: maxHp,
    maxHp,
    power: powBase * def.power * (elite ? 1.25 : 1) * spread(g, ENEMY_POWER_SPREAD),
    armor: Math.round(def.armor[0] + def.armor[1] * steps),
    interval: def.interval,
    timer: def.interval * (0.6 + rand(g) * 0.4),
    stun: 0,
    slow: 0,
    venom: !!def.venom,
    xp: Math.max(1, Math.round(xp)),
    gold: Math.max(1, Math.round(gold)),
  };
}

function spawnRoom(g: Game, run: Run): Enemy[] {
  const tower = TOWERS[run.towerId];
  const room = currentRoom(run);
  const depth = floorDepth(tower, run.floor + 1);
  const pool = floorEnemyPool(tower, run.floor + 1);
  const normal = () => spawnEnemy(g, depth, pick(g, pool), false);
  switch (room.type) {
    case 'gate':
    case 'bridge':
      return [];
    case 'corridor':
      return [normal()];
    case 'combat':
      return rand(g) < 0.45 ? [normal(), normal(), normal()] : [normal(), normal()];
    case 'treasure':
      return [normal(), normal()];
    case 'elite':
      return [normal(), spawnEnemy(g, depth, pick(g, pool), true)];
    case 'boss':
      return [spawnEnemy(g, depth, tower.boss, false)];
  }
}

function freshRun(g: Game, towerId: string, result: RunResult | null): Run {
  const stats = heroStats(hero(g));
  return {
    towerId,
    beatenBefore: floorsBeaten(g, towerId),
    floor: 0,
    room: 0,
    phase: 'gate',
    timer: T_GATE,
    phaseDuration: T_GATE,
    hp: stats.maxHp,
    ward: 0,
    poison: null,
    swing: 0,
    hits: 0,
    cds: {},
    bulwark: false,
    enemy: null,
    dying: null,
    queue: [],
    roomTotal: 0,
    roomIndex: 0,
    time: 0,
    kills: 0,
    gold: 0,
    xp: 0,
    loot: [],
    log: [],
    fx: [],
    acts: [],
    actSeq: 0,
    seq: 1,
    lastHit: null,
    result,
    heroHurtSeq: 0,
    enemyAttackSeq: 0,
    enemyHurtSeq: 0,
    leveledAt: -10,
  };
}

/* ------------------------------------------------------------------ */
/* The gate: shop and starting a climb                                 */
/* ------------------------------------------------------------------ */

/** How deep the climber has been in the current tower, counted across towers. */
function shopDepth(g: Game): number {
  const tower = currentTower(g);
  return floorDepth(tower, Math.max(1, g.save.towers[tower.id].best));
}

/**
 * Fill the shop with fresh offers the current class can use: the tower's own
 * tier, one kind for every slot and then whatever else turns up.
 */
export function restockShop(g: Game) {
  const classId = g.save.classId ?? 'knight';
  const tower = currentTower(g);
  const progress = towerProgress(tower, Math.max(1, g.save.towers[tower.id].best));
  const left = Object.values(ITEM_KINDS).filter((k) => k.classId === classId || k.classId === null);
  const take = (from: typeof left) => left.splice(left.indexOf(pick(g, from)), 1)[0];
  const stock: Item[] = [];
  for (const slot of SLOTS) {
    if (stock.length < SHOP_SIZE) stock.push(makeItem(g, take(left.filter((k) => k.slot === slot)).id, rollRarity(g, 'shop', progress), towerTier(tower)));
  }
  while (stock.length < SHOP_SIZE && left.length > 0) stock.push(makeItem(g, take(left).id, rollRarity(g, 'shop', progress), towerTier(tower)));
  g.save.shop = stock;
  // Orders were for the old stock.
  g.save.orders = [];
}

export function rerollCost(g: Game): number {
  return 20 + 15 * shopDepth(g);
}

export function rerollShop(g: Game): boolean {
  const cost = rerollCost(g);
  if (!shopOpen(g) || g.save.gold < cost) return false;
  g.save.gold -= cost;
  restockShop(g);
  return true;
}

export function buyItem(g: Game, itemId: number): boolean {
  return shopOpen(g) && purchase(g, itemId);
}

/** Move a shop item into the backpack if the gold and room are there. Whether the shop is open is up to the caller. */
function purchase(g: Game, itemId: number): boolean {
  const at = g.save.shop.findIndex((i) => i.id === itemId);
  if (at < 0) return false;
  const item = g.save.shop[at];
  const price = buyPrice(item);
  if (g.save.gold < price || g.save.backpack.length >= BACKPACK_SIZE) return false;
  g.save.gold -= price;
  g.save.shop.splice(at, 1);
  g.save.backpack.push(item);
  g.save.orders = g.save.orders.filter((o) => o.itemId !== itemId);
  return true;
}

/** The order standing for a shop item, if there is one. */
export function orderFor(g: Game, itemId: number): Order | undefined {
  return g.save.orders.find((o) => o.itemId === itemId);
}

/**
 * Put a shop item aside while the shop is closed, to be bought (and worn, with
 * `equip`) as soon as the climber is back at the gate. Gold is not taken now:
 * what the climb earns counts. Ordering it again only updates `equip`.
 */
export function orderItem(g: Game, itemId: number, equip = false): boolean {
  if (shopOpen(g)) return false;
  const item = g.save.shop.find((i) => i.id === itemId);
  if (!item || (equip && !canUse(item, hero(g).classId))) return false;
  const order = orderFor(g, itemId);
  if (order) order.equip = equip;
  else g.save.orders.push({ itemId, equip });
  return true;
}

export function cancelOrder(g: Game, itemId: number): boolean {
  const before = g.save.orders.length;
  g.save.orders = g.save.orders.filter((o) => o.itemId !== itemId);
  return g.save.orders.length < before;
}

/** Gold the standing orders will cost. */
export function ordersCost(g: Game): number {
  return g.save.orders.reduce((n, o) => {
    const item = g.save.shop.find((i) => i.id === o.itemId);
    return n + (item ? buyPrice(item) : 0);
  }, 0);
}

/** Buy what was ordered, in the order it was ordered, putting on what was meant to be worn. Clears the orders. */
function fillOrders(g: Game): { bought: Item[]; missed: Item[] } {
  const bought: Item[] = [];
  const missed: Item[] = [];
  for (const order of [...g.save.orders]) {
    const item = g.save.shop.find((i) => i.id === order.itemId);
    if (!item) continue;
    if (!purchase(g, item.id)) {
      missed.push(item);
      continue;
    }
    bought.push(item);
    if (order.equip) equipItem(g, item.id);
  }
  g.save.orders = [];
  return { bought, missed };
}

/** How many floors of a tower have been beaten: climbed past, or the top one cleared. */
export function floorsBeaten(g: Game, towerId: string): number {
  const progress = g.save.towers[towerId];
  return progress.cleared ? TOWERS[towerId].floors.length : Math.max(0, progress.best - 1);
}

/**
 * Stand at the gate of a tower, ready to climb. Defaults to the tower the
 * climber was last at. A climb in progress ends as a retreat first.
 */
export function enterTower(g: Game, towerId = g.save.towerId): boolean {
  if (!g.save.classId || !towerOpen(g, towerId)) return false;
  retreat(g);
  // Orders left over from a climb that never came back (the page was closed mid-climb) are filled now.
  if (g.save.orders.length > 0) fillOrders(g);
  const moved = g.save.towerId !== towerId;
  g.save.towerId = towerId;
  g.run = freshRun(g, towerId, null);
  if (moved || g.save.shop.length === 0) restockShop(g);
  return true;
}

/** Leave the gate and start climbing. */
export function beginClimb(g: Game) {
  const run = g.run;
  if (!run || run.phase !== 'gate') return;
  g.save.runCount++;
  const progress = g.save.towers[run.towerId];
  progress.best = Math.max(progress.best, 1);
  run.hp = heroStats(hero(g)).maxHp;
  run.result = null;
  run.beatenBefore = floorsBeaten(g, run.towerId);
  setPhase(run, 'intro', T_INTRO);
  pushLog(run, `${hero(g).name} steps through the gate.`);
}

/** Give the player more time at the gate (called when they are busy shopping or building). */
export function touchGate(g: Game) {
  if (g.run && g.run.phase === 'gate') g.run.timer = T_GATE;
}

/** End the climb, pay the floor reward and return to the gate. */
function finishRun(g: Game, outcome: Outcome) {
  const run = g.run;
  if (!run) return;
  const floor = run.floor + 1;
  const reward = Math.round(climbReward(TOWERS[run.towerId], floor, outcome) * (1 + heroStats(hero(g)).fx.goldFind));
  g.save.gold += reward;
  const progress = g.save.towers[run.towerId];
  progress.best = Math.max(progress.best, floor);
  const result: RunResult = {
    outcome,
    runNumber: g.save.runCount,
    floor,
    roomName: currentRoom(run).name,
    lastHit: outcome === 'fell' ? run.lastHit : null,
    time: run.time,
    kills: run.kills,
    xp: run.xp,
    gold: run.gold,
    reward,
    loot: run.loot,
    ...fillOrders(g),
    newBest: floorsBeaten(g, run.towerId) > run.beatenBefore,
  };
  restockShop(g);
  g.run = freshRun(g, run.towerId, result);
}

/** Walk back to the gate by choice. The floor reward is still paid. */
export function retreat(g: Game): boolean {
  const run = g.run;
  if (!run || run.phase === 'gate' || run.phase === 'dead' || run.phase === 'victory') return false;
  finishRun(g, 'retreated');
  return true;
}

function setPhase(run: Run, phase: Run['phase'], duration: number) {
  run.phase = phase;
  run.timer = duration;
  run.phaseDuration = duration;
}

function enterRoom(g: Game, run: Run) {
  const room = currentRoom(run);
  const enemies = spawnRoom(g, run);
  run.swing = 0;
  run.dying = null;
  if (enemies.length === 0) {
    run.queue = [];
    run.roomTotal = 0;
    run.roomIndex = 0;
    roomCleared(g, run, false);
    return;
  }
  run.queue = enemies;
  run.roomTotal = enemies.length;
  run.roomIndex = 0;
  run.enemy = run.queue.shift() ?? null;
  run.enemyAttackSeq = 0;
  run.enemyHurtSeq = 0;
  run.phase = 'fight';
  run.timer = 0;
  const stats = heroStats(hero(g));
  if (stats.fx.roomWard > 0) run.ward = Math.max(run.ward, Math.round(stats.maxHp * stats.fx.roomWard));
  pushLog(run, `Floor ${run.floor + 1} · ${room.name}.`);
}

function roomCleared(g: Game, run: Run, heal: boolean) {
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  if (heal) {
    const stats = heroStats(hero(g));
    const amount = Math.round(stats.maxHp * ROOM_HEAL);
    run.hp = Math.min(stats.maxHp, run.hp + amount);
  }
  run.enemy = null;
  if (run.room < floor.rooms.length - 1) setPhase(run, 'walk', T_WALK);
  else if (run.floor < tower.floors.length - 1) setPhase(run, 'climb', T_CLIMB);
  else {
    g.save.towers[run.towerId].cleared = true;
    g.save.towers[run.towerId].best = tower.floors.length;
    setPhase(run, 'victory', T_VICTORY);
    pushLog(run, `${tower.name} is cleared!`, 'gold');
  }
}

function addLoot(g: Game, run: Run, item: Item) {
  run.loot.push(item);
  if (g.save.backpack.length < BACKPACK_SIZE) {
    g.save.backpack.push(item);
    pushLog(run, `Found ${itemName(item)}.`, 'good');
  } else {
    const value = sellValue(item);
    g.save.gold += value;
    run.gold += value;
    pushLog(run, `Backpack full. Sold ${itemName(item)} for ${value} gold.`, 'gold');
  }
}

function gainXp(g: Game, run: Run, amount: number) {
  const c = hero(g);
  c.xp += amount;
  run.xp += amount;
  while (c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level);
    const before = heroStats(c).maxHp;
    c.level++;
    run.hp += heroStats(c).maxHp - before;
    run.leveledAt = run.time;
    pushLog(run, `Level ${c.level}! ${POINTS_PER_LEVEL} stat points to spend.`, 'good');
    for (const skill of classSkills(c.classId)) {
      if (skill.unlock === c.level) pushLog(run, `New skill: ${skill.name}.`, 'good');
      if (skill.unlock <= c.level && !c.skills.includes(skill.id) && c.skills.length < skillSlots(c.level)) {
        c.skills.push(skill.id);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Combat                                                              */
/* ------------------------------------------------------------------ */

function heroDeals(g: Game, run: Run, stats: HeroStats, mult: number, label: string | null) {
  const e = run.enemy;
  if (!e) return;
  const c = hero(g);
  const crit = rand(g) * 100 < stats.crit;
  // Fury: the less health is left, the harder the hit.
  const fury = 1 + stats.fx.fury * (1 - Math.min(1, Math.max(0, run.hp / stats.maxHp)));
  const raw = stats.power * fury * mult * (crit ? 2 + stats.fx.critDamage : 1) * spread(g, HIT_SPREAD);
  const dmg = Math.max(1, Math.round(raw * (1 - blockShare(e.armor))));
  e.hp -= dmg;
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', crit ? 'crit' : label ? 'big' : 'dmg', crit ? `${dmg}!` : `${dmg}`);
  if (label) pushLog(run, `${label} hits ${e.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
  const leech = (c.skills.includes('siphon') ? 0.07 : 0) + stats.fx.leech;
  if (leech > 0) run.hp = Math.min(stats.maxHp, run.hp + Math.max(1, Math.round(dmg * leech)));
  if (e.hp <= 0) enemyDies(g, run);
}

function enemyDies(g: Game, run: Run) {
  const e = run.enemy;
  if (!e) return;
  const room = currentRoom(run);
  const floor = run.floor + 1;
  const tower = TOWERS[run.towerId];
  const gold = Math.round(e.gold * (1 + heroStats(hero(g)).fx.goldFind));
  run.kills++;
  g.save.gold += gold;
  run.gold += gold;
  run.dying = { id: run.seq++, type: e.type, elite: e.elite, boss: e.boss, at: run.time };
  pushFx(run, 'enemy', 'gold', `+${gold}`);
  pushLog(run, `${e.name} falls. +${e.xp} XP, +${gold} gold.`, 'gold', !e.elite && !e.boss);
  gainXp(g, run, e.xp);
  if (e.boss) addLoot(g, run, rollItem(g, tower, floor, 'best'));
  else if (e.elite) addLoot(g, run, rollItem(g, tower, floor, 'good'));
  else {
    // Ordinary drops are random, with a guarantee after a dry spell so gear keeps coming.
    g.save.pity++;
    if (rand(g) < DROP_CHANCE || g.save.pity >= dropPityLimit(floor)) {
      g.save.pity = 0;
      addLoot(g, run, rollItem(g, tower, floor, 'normal'));
    }
  }

  run.enemy = null;
  if (run.queue.length > 0) {
    run.timer = T_NEXT_ENEMY;
  } else if (room.type === 'treasure') {
    setPhase(run, 'loot', T_LOOT);
  } else {
    roomCleared(g, run, true);
  }
}

function enemyHits(g: Game, run: Run, stats: HeroStats) {
  const e = run.enemy;
  if (!e) return;
  const c = hero(g);
  run.enemyAttackSeq++;
  if (run.bulwark) {
    run.bulwark = false;
    run.cds.bulwark = skillCooldown(stats, 'bulwark');
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Bulwark');
    pushLog(run, `Bulwark turns aside ${e.name}'s blow.`);
    return;
  }
  if (stats.fx.avoid > 0 && rand(g) < stats.fx.avoid) {
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Avoided');
    return;
  }
  let armor = stats.armor;
  if (c.skills.includes('ironwill') && run.hp < stats.maxHp * 0.5) armor *= 1.4;
  const heavy = rand(g) * 100 < ENEMY_HEAVY_CHANCE;
  const raw = Math.round(e.power * spread(g, HIT_SPREAD) * (heavy ? ENEMY_HEAVY_MULT : 1));
  let taken = Math.max(1, Math.round(raw * (1 - blockShare(armor))));
  const blocked = Math.max(0, raw - taken);
  if (run.ward > 0) {
    const absorbed = Math.min(run.ward, taken);
    run.ward -= absorbed;
    taken -= absorbed;
    if (taken === 0) {
      pushFx(run, 'hero', 'ward', 'Warded');
      return;
    }
  }
  run.hp -= taken;
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked };
  pushFx(run, 'hero', 'hurt', heavy ? `${taken}!` : `${taken}`);
  if (heavy) pushLog(run, `${e.name} lands a heavy blow for ${taken}.`, 'bad');
  if (blocked > 0) pushFx(run, 'hero', 'block', `Blocked ${blocked}`);
  if (e.venom) {
    // Poison ignores armor and is refreshed, not stacked, by each bite.
    const dps = Math.max(1, Math.round(e.power * VENOM_SHARE));
    if (!run.poison) pushFx(run, 'hero', 'poison', 'Poisoned');
    run.poison = { dps: Math.max(dps, run.poison?.dps ?? 0), time: VENOM_TIME, from: e.name, fromType: e.type };
  }
  if (run.hp <= 0) {
    heroFalls(g, run, e.name);
    return;
  }
  if (stats.fx.reflect > 0 && blocked > 0) {
    // Thrown straight back: the attacker's own armor does not help against it.
    const back = Math.max(1, Math.round(blocked * stats.fx.reflect));
    e.hp -= back;
    run.enemyHurtSeq++;
    pushFx(run, 'enemy', 'dmg', `${back}`);
    if (e.hp <= 0) enemyDies(g, run);
  }
}

function heroFalls(g: Game, run: Run, killer: string) {
  run.hp = 0;
  run.poison = null;
  const progress = g.save.towers[run.towerId];
  progress.lastDeath = { floor: run.floor, room: run.room };
  setPhase(run, 'dead', T_DEAD);
  pushLog(run, `${hero(g).name} falls to ${killer}.`, 'bad');
}

/** Poison keeps hurting between hits, and can finish a climber after the fight is won. */
function tickPoison(g: Game, run: Run, stats: HeroStats, dt: number) {
  const p = run.poison;
  if (!p) return;
  run.hp -= p.dps * (1 - stats.fx.antivenom) * dt;
  p.time -= dt;
  if (run.hp <= 0) {
    run.lastHit = { enemy: `${p.from}'s venom`, enemyType: p.fromType, damage: Math.round(p.dps), blocked: 0 };
    heroFalls(g, run, `${p.from}'s venom`);
  } else if (p.time <= 0) run.poison = null;
}

function fireSkills(g: Game, run: Run, stats: HeroStats, dt: number) {
  const c = hero(g);
  for (const id of c.skills) {
    const skill = SKILLS[id];
    if (skill.kind !== 'cooldown') continue;
    const full = skillCooldown(stats, id);
    const cd = Math.max(0, (run.cds[id] ?? full * 0.5) - dt);
    run.cds[id] = cd;
    if (cd > 0 || !run.enemy) continue;
    const spell = 1 + stats.fx.spellPower;
    switch (id) {
      case 'bash':
        run.cds[id] = full;
        run.enemy.stun = 1.5;
        pushAct(run, 'bash');
        heroDeals(g, run, stats, 1 * spell, 'Shield Bash');
        break;
      case 'ember':
        run.cds[id] = full;
        pushAct(run, 'ember');
        heroDeals(g, run, stats, 1.8 * spell, 'Ember Glyph');
        break;
      case 'frost':
        run.cds[id] = full;
        run.enemy.slow = 4;
        pushAct(run, 'frost');
        heroDeals(g, run, stats, 1.2 * spell, 'Frost Script');
        break;
      case 'ward':
        if (run.ward <= 0) {
          run.cds[id] = full;
          run.ward = Math.round(stats.maxHp * 0.1);
          pushAct(run, 'ward');
          pushFx(run, 'hero', 'ward', 'Ward');
        }
        break;
      case 'secondwind':
        if (run.hp < stats.maxHp * 0.35) {
          run.cds[id] = full;
          const heal = Math.round(stats.maxHp * 0.3);
          run.hp = Math.min(stats.maxHp, run.hp + heal);
          pushAct(run, 'secondwind');
          pushFx(run, 'hero', 'heal', `+${heal}`);
          pushLog(run, `Second Wind restores ${heal} health.`, 'good');
        }
        break;
      case 'bulwark':
        if (!run.bulwark) {
          run.bulwark = true;
          pushAct(run, 'bulwark');
        }
        break;
    }
  }
}

function stepFight(g: Game, run: Run, dt: number) {
  if (!run.enemy) {
    run.timer -= dt;
    if (run.timer <= 0) {
      run.enemy = run.queue.shift() ?? null;
      run.enemyAttackSeq = 0;
      run.enemyHurtSeq = 0;
      run.roomIndex++;
      run.swing = 0;
      if (!run.enemy) roomCleared(g, run, true);
    }
    return;
  }
  const c = hero(g);
  const stats = heroStats(c);

  fireSkills(g, run, stats, dt);
  if (run.phase !== 'fight' || !run.enemy) return;

  run.swing += dt * stats.speed;
  while (run.swing >= 1 && run.enemy && run.phase === 'fight') {
    run.swing -= 1;
    run.hits++;
    let mult = 1;
    let label: string | null = null;
    if (c.skills.includes('cleave') && run.hits % cleaveEvery(stats) === 0) {
      mult = 2.2;
      label = 'Cleave';
    }
    pushAct(run, label ? 'cleave' : 'attack');
    heroDeals(g, run, stats, mult, label);
    if (run.enemy && c.skills.includes('storm') && run.hits % SKILLS.storm.nth! === 0) {
      pushAct(run, 'storm');
      heroDeals(g, run, stats, 1.2, 'Storm Canto');
    }
  }
  if (run.phase !== 'fight' || !run.enemy) return;

  const e: Enemy = run.enemy;
  if (e.slow > 0) e.slow -= dt;
  if (e.stun > 0) {
    e.stun -= dt;
    return;
  }
  e.timer -= dt * (e.slow > 0 ? 0.6 : 1);
  if (e.timer <= 0) {
    e.timer += e.interval;
    enemyHits(g, run, stats);
  }
}

/** Advance the simulation by dt seconds (use small fixed steps). */
export function step(g: Game, dt: number) {
  const run = g.run;
  if (!run) return;

  if (run.phase === 'gate') {
    // Only count down once there is a finished climb to show, and auto-climb is on.
    if (run.result && g.save.autoClimb) {
      run.timer -= dt;
      if (run.timer <= 0) beginClimb(g);
    }
    return;
  }

  if (run.phase !== 'dead' && run.phase !== 'victory') {
    run.time += dt;
    const stats = heroStats(hero(g));
    if (stats.regen > 0 && run.hp > 0) run.hp = Math.min(stats.maxHp, run.hp + stats.regen * dt);
    tickPoison(g, run, stats, dt);
    if (run.hp <= 0) return;
  }
  if (run.fx.length && run.time - run.fx[0].at > 1.4) run.fx = run.fx.filter((f) => run.time - f.at <= 1.4);
  if (run.acts.length && run.time - run.acts[0].at > ACT_LIFE) run.acts = run.acts.filter((a) => run.time - a.at <= ACT_LIFE);
  if (run.dying && run.time - run.dying.at > 0.7) run.dying = null;

  switch (run.phase) {
    case 'intro':
      run.timer -= dt;
      if (run.timer <= 0) setPhase(run, 'walk', T_WALK);
      break;
    case 'walk':
      run.timer -= dt;
      if (run.timer <= 0) {
        run.room++;
        enterRoom(g, run);
      }
      break;
    case 'climb':
      run.timer -= dt;
      if (run.timer <= 0) {
        run.floor++;
        run.room = 0;
        const progress = g.save.towers[run.towerId];
        progress.best = Math.max(progress.best, run.floor + 1);
        if (run.floor === run.beatenBefore + 1) pushLog(run, `New personal best: floor ${run.floor} beaten.`, 'gold');
        enterRoom(g, run);
      }
      break;
    case 'fight':
      stepFight(g, run, dt);
      break;
    case 'loot':
      run.timer -= dt;
      if (run.timer <= 0) {
        const tower = TOWERS[run.towerId];
        const depth = floorDepth(tower, run.floor + 1);
        const bonus = Math.round(FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, depth - 1) * 6 * (1 + heroStats(hero(g)).fx.goldFind));
        g.save.gold += bonus;
        run.gold += bonus;
        pushLog(run, `The chest holds ${bonus} gold.`, 'gold');
        addLoot(g, run, rollItem(g, tower, run.floor + 1, 'good'));
        roomCleared(g, run, true);
      }
      break;
    case 'dead':
      run.timer -= dt;
      if (run.timer <= 0) finishRun(g, 'fell');
      break;
    case 'victory':
      run.timer -= dt;
      if (run.timer <= 0) finishRun(g, 'cleared');
      break;
  }
}

/* ------------------------------------------------------------------ */
/* Player actions                                                      */
/* ------------------------------------------------------------------ */

function clampHp(g: Game) {
  if (!g.run) return;
  const max = heroStats(hero(g)).maxHp;
  g.run.hp = g.run.phase === 'gate' ? max : Math.min(g.run.hp, max);
}

export function chooseClass(g: Game, classId: ClassId) {
  g.save.classId = classId;
  g.save.shop = [];
  g.save.orders = [];
  g.run = null;
}

export function allocate(g: Game, stat: StatId, delta: 1 | -1): boolean {
  const c = hero(g);
  if (delta > 0 && unspentPoints(c) <= 0) return false;
  if (delta < 0 && c.points[stat] <= 0) return false;
  c.points[stat] += delta;
  clampHp(g);
  return true;
}

export function equipItem(g: Game, itemId: number): boolean {
  const c = hero(g);
  const index = g.save.backpack.findIndex((i) => i.id === itemId);
  if (index < 0) return false;
  const item = g.save.backpack[index];
  if (!canUse(item, c.classId)) return false;
  const slot = itemSlot(item);
  const old = c.equipment[slot];
  if (old) g.save.backpack[index] = old;
  else g.save.backpack.splice(index, 1);
  c.equipment[slot] = item;
  clampHp(g);
  return true;
}

export function unequipSlot(g: Game, slot: Slot): boolean {
  const c = hero(g);
  const item = c.equipment[slot];
  if (!item || g.save.backpack.length >= BACKPACK_SIZE) return false;
  delete c.equipment[slot];
  g.save.backpack.push(item);
  clampHp(g);
  return true;
}

export function sellItem(g: Game, itemId: number): boolean {
  const index = g.save.backpack.findIndex((i) => i.id === itemId);
  if (index < 0) return false;
  g.save.gold += sellValue(g.save.backpack[index]);
  g.save.backpack.splice(index, 1);
  return true;
}

/**
 * Backpack items there is no reason to keep: ones for the other class, ones
 * the worn item of the same kind outranks, and smaller ones from a tier below
 * what is worn in their slot. Items of another kind in the same tier are never
 * listed: they are a choice, not clutter.
 */
export function outclassedItems(g: Game): Item[] {
  const c = hero(g);
  return g.save.backpack.filter((item) => {
    if (!canUse(item, c.classId)) return true;
    const worn = c.equipment[itemSlot(item)];
    if (!worn) return false;
    return outranks(worn, item) || (item.tier < worn.tier && itemSize(item) < itemSize(worn));
  });
}

/** Sell everything `outclassedItems` lists. Returns the gold earned. */
export function sellOutclassed(g: Game): number {
  let total = 0;
  for (const item of outclassedItems(g)) {
    total += sellValue(item);
    sellItem(g, item.id);
  }
  return total;
}

export function findItem(g: Game, itemId: number): { item: Item; where: 'worn' | 'pack' | 'shop' } | null {
  const c = hero(g);
  for (const slot of SLOTS) {
    const item = c.equipment[slot];
    if (item && item.id === itemId) return { item, where: 'worn' };
  }
  const packed = g.save.backpack.find((i) => i.id === itemId);
  if (packed) return { item: packed, where: 'pack' };
  const offered = g.save.shop.find((i) => i.id === itemId);
  return offered ? { item: offered, where: 'shop' } : null;
}

export function upgradeItem(g: Game, itemId: number): boolean {
  const found = findItem(g, itemId);
  if (!found || found.where === 'shop') return false;
  if (!canUpgrade(found.item)) return false;
  const cost = upgradeCost(found.item);
  if (g.save.gold < cost) return false;
  g.save.gold -= cost;
  found.item.plus++;
  clampHp(g);
  return true;
}

/** Why a build cannot be put on right now, in words for the player, or null if it can. */
export function buildProblem(g: Game, build: Build): string | null {
  const c = hero(g);
  const spent = STAT_IDS.reduce((n, s) => n + build.points[s], 0);
  if (STAT_IDS.some((s) => !Number.isInteger(build.points[s]) || build.points[s] < 0)) return 'Stat points must be whole numbers.';
  if (spent > (c.level - 1) * POINTS_PER_LEVEL) return 'That spends more stat points than you have.';
  if (new Set(build.skills).size !== build.skills.length || build.skills.length > skillSlots(c.level)) return 'That uses more skill slots than you have.';
  for (const id of build.skills) {
    const skill = SKILLS[id];
    if (!skill || skill.classId !== c.classId || skill.unlock > c.level) return 'One of those skills is not unlocked.';
  }
  let cost = 0;
  let packed = g.save.backpack.length;
  const bought: Slot[] = [];
  for (const slot of SLOTS) {
    const wanted = build.equipment[slot];
    if (!wanted || c.equipment[slot]?.id === wanted.id) continue;
    const found = findItem(g, wanted.id);
    if (!found || found.where === 'worn') return `${itemName(wanted)} is no longer yours to wear.`;
    if (itemSlot(found.item) !== slot || !canUse(found.item, c.classId)) return `${itemName(found.item)} cannot be worn there.`;
    if (found.where === 'shop') {
      cost += buyPrice(found.item);
      bought.push(slot);
    } else if (!c.equipment[slot]) packed--;
  }
  // While the shop is closed they are ordered instead, and gold and room are counted when they are bought.
  if (bought.length > 0 && shopOpen(g)) {
    if (cost > g.save.gold) return `The shop items in this plan cost ${cost} gold. You have ${g.save.gold}.`;
    // A bought item passes through the backpack, and the item it replaces stays there.
    for (const slot of bought) {
      if (packed >= BACKPACK_SIZE) return 'Your backpack is too full to buy the shop items in this plan.';
      if (c.equipment[slot]) packed++;
    }
  }
  return null;
}

/** Gold the shop items in a build would cost. */
export function buildCost(g: Game, build: Build): number {
  let cost = 0;
  for (const slot of SLOTS) {
    const wanted = build.equipment[slot];
    if (wanted && g.save.shop.some((i) => i.id === wanted.id)) cost += buyPrice(wanted);
  }
  return cost;
}

/**
 * Put a whole build on at once: stat points, skills and items, buying any that
 * are still in the shop. While the shop is closed those are ordered instead,
 * to be bought and worn when the climber is back at the gate.
 */
export function applyBuild(g: Game, build: Build): boolean {
  if (buildProblem(g, build)) return false;
  const c = hero(g);
  c.points = { ...build.points };
  c.skills = [...build.skills];
  if (!c.skills.includes('bulwark') && g.run) g.run.bulwark = false;
  // Backpack items first: they can only free up room for the ones that have to be bought.
  const wanted = SLOTS.map((slot) => build.equipment[slot]).filter((i): i is Item => !!i);
  for (const item of wanted) {
    if (g.save.backpack.some((i) => i.id === item.id)) equipItem(g, item.id);
  }
  const open = shopOpen(g);
  for (const item of wanted) {
    if (!g.save.shop.some((i) => i.id === item.id)) continue;
    if (!open) orderItem(g, item.id, true);
    else if (buyItem(g, item.id)) equipItem(g, item.id);
  }
  // A slot that goes back to what is worn no longer waits for an item on order.
  for (const order of g.save.orders) {
    const item = g.save.shop.find((i) => i.id === order.itemId);
    if (order.equip && item && build.equipment[itemSlot(item)]?.id !== item.id) order.equip = false;
  }
  clampHp(g);
  return true;
}

/** The climber's build once the items on order to be worn are bought and put on. */
export function orderedBuild(g: Game): Build {
  const c = hero(g);
  const equipment = { ...c.equipment };
  for (const order of g.save.orders) {
    const item = g.save.shop.find((i) => i.id === order.itemId);
    if (order.equip && item && canUse(item, c.classId)) equipment[itemSlot(item)] = item;
  }
  return { points: { ...c.points }, skills: [...c.skills], equipment };
}

export function toggleSkill(g: Game, skillId: string): boolean {
  const c = hero(g);
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId) return false;
  const at = c.skills.indexOf(skillId);
  if (at >= 0) {
    c.skills.splice(at, 1);
    if (skillId === 'bulwark' && g.run) g.run.bulwark = false;
    return true;
  }
  if (skill.unlock > c.level || c.skills.length >= skillSlots(c.level)) return false;
  c.skills.push(skillId);
  return true;
}
