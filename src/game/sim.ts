import {
  AFFIX,
  BACKPACK_SIZE,
  BASE_CRIT,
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
  ITEM_BASES,
  MAX_CRIT,
  POINTS_PER_LEVEL,
  POINT_VALUE,
  POWER_WEIGHT,
  RARITY_AFFIXES,
  RARITY_MULT,
  RARITY_VALUE,
  ROOM_HEAL,
  SHOP_SIZE,
  SKILLS,
  TOWERS,
  T_CLIMB,
  T_DEAD,
  T_GATE,
  T_INTRO,
  T_LOOT,
  T_NEXT_ENEMY,
  T_VICTORY,
  T_WALK,
  blockShare,
  classSkills,
  climbReward,
  floorEnemyPool,
  skillSlots,
  xpToNext,
} from './data';
import type {
  Affix,
  BonusStat,
  Build,
  Character,
  ClassId,
  Enemy,
  FxKind,
  Game,
  HeroStats,
  Item,
  ItemStats,
  LogLine,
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
  if (stat === 'regen') return Math.round(value * 10) / 10;
  return Math.round(value);
}

/** Everything an item grants: its main stats plus its rolled bonus stats. */
export function itemStats(item: Item): ItemStats {
  const base = ITEM_BASES[item.base];
  const mult = RARITY_MULT[item.rarity];
  const raw: ItemStats = {};
  for (const stat of STAT_IDS) {
    const s = base.stats[stat];
    if (s) raw[stat] = (s[0] + s[1] * item.level) * mult;
  }
  for (const affix of item.affixes) {
    const [flat, perLevel] = AFFIX[affix.stat];
    raw[affix.stat] = (raw[affix.stat] ?? 0) + (flat + perLevel * item.level) * affix.roll;
  }
  const out: ItemStats = {};
  for (const stat of BONUS_STATS) {
    if (raw[stat] !== undefined) out[stat] = roundStat(stat, raw[stat]!);
  }
  return out;
}

/** One number that sums up how strong an item is, for quick comparison. */
export function itemPower(item: Item): number {
  const stats = itemStats(item);
  let total = 0;
  for (const stat of BONUS_STATS) total += (stats[stat] ?? 0) * POWER_WEIGHT[stat];
  return Math.round(total);
}

export function itemName(item: Item): string {
  return ITEM_BASES[item.base].names[item.rarity];
}

export function itemSlot(item: Item): Slot {
  return ITEM_BASES[item.base].slot;
}

export function canUse(item: Item, classId: ClassId): boolean {
  const c = ITEM_BASES[item.base].classId;
  return c === null || c === classId;
}

/** What the gate shop charges for an item. */
export function buyPrice(item: Item): number {
  return Math.round((12 + 5 * Math.pow(item.level, 1.6)) * RARITY_VALUE[item.rarity]);
}

export function sellValue(item: Item): number {
  return Math.max(1, Math.round(buyPrice(item) * 0.25));
}

const UPGRADE_RARITY: Record<Rarity, number> = { common: 0.8, uncommon: 1, rare: 1.25, epic: 1.6 };

export function upgradeCost(item: Item): number {
  return Math.round(22 * Math.pow(item.level + 1, 1.8) * UPGRADE_RARITY[item.rarity]);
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

function makeItem(g: Game, base: string, rarity: Rarity, level: number): Item {
  return { id: g.save.nextItemId++, base, rarity, level: Math.max(1, level), affixes: rollAffixes(g, rarity) };
}

type Quality = 'normal' | 'good' | 'best' | 'shop';

function rollRarity(g: Game, quality: Quality): Rarity {
  const r = rand(g);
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

function rollItem(g: Game, floor: number, quality: Quality): Item {
  const classId = g.save.classId ?? 'knight';
  const own = Object.values(ITEM_BASES).filter((b) => b.classId === classId || b.classId === null);
  const other = Object.values(ITEM_BASES).filter((b) => b.classId !== null && b.classId !== classId);
  const base = rand(g) < 0.85 ? pick(g, own) : pick(g, other);
  const drift = rand(g) < 0.3 ? 1 : rand(g) < 0.3 ? -1 : 0;
  return makeItem(g, base.id, rollRarity(g, quality), floor + drift);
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
  }
  return {
    maxHp: Math.round(health),
    armor: Math.round(armor),
    power: Math.round(power * 10) / 10,
    speed: Math.round(speed * 100) / 100,
    crit: Math.min(MAX_CRIT, Math.round(crit)),
    regen: Math.round(regen * 10) / 10,
  };
}

export function unspentPoints(c: Character): number {
  const spent = STAT_IDS.reduce((n, s) => n + c.points[s], 0);
  return (c.level - 1) * POINTS_PER_LEVEL - spent;
}

function newCharacter(classId: ClassId, save: Save): Character {
  const cls = CLASSES[classId];
  const equipment: Partial<Record<Slot, Item>> = {};
  for (const slot of SLOTS) {
    const base = cls.starter[slot];
    if (base) equipment[slot] = { id: save.nextItemId++, base, rarity: 'common', level: 1, affixes: [] };
  }
  return {
    classId,
    name: cls.heroName,
    level: 1,
    xp: 0,
    points: { health: 0, armor: 0, power: 0, speed: 0 },
    skills: [classSkills(classId)[0].id],
    equipment,
  };
}

export function newSave(seed = 12345): Save {
  const save: Save = {
    version: 2,
    classId: null,
    chars: {} as Record<ClassId, Character>,
    gold: 0,
    backpack: [],
    nextItemId: 1,
    runCount: 0,
    towers: { crooked: { best: 0, cleared: false, lastDeath: null } },
    speed: 1,
    seed: seed >>> 0,
    autoClimb: true,
    shop: [],
  };
  save.chars.knight = newCharacter('knight', save);
  save.chars.spellwright = newCharacter('spellwright', save);
  return save;
}

/** Bring an older save up to the current shape. Returns null if it cannot be used. */
export function migrateSave(raw: unknown): Save | null {
  const save = raw as Omit<Save, 'version'> & { version: number };
  if (!save || typeof save !== 'object') return null;
  if (save.version !== 1 && save.version !== 2) return null;
  if (!save.chars?.knight || !save.chars?.spellwright || !save.towers?.crooked) return null;
  const fix = (item: Item | undefined) => {
    if (item && !Array.isArray(item.affixes)) item.affixes = [];
  };
  for (const c of Object.values(save.chars)) for (const slot of SLOTS) fix(c.equipment[slot]);
  save.backpack = Array.isArray(save.backpack) ? save.backpack : [];
  save.backpack.forEach(fix);
  save.shop = Array.isArray(save.shop) ? save.shop : [];
  save.shop.forEach(fix);
  if (typeof save.autoClimb !== 'boolean') save.autoClimb = true;
  if (![1, 2, 4].includes(save.speed)) save.speed = 1;
  save.version = 2;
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

function pushLog(run: Run, text: string, tone: LogLine['tone'] = 'plain') {
  run.log.push({ id: run.seq++, text, tone });
  if (run.log.length > 40) run.log.splice(0, run.log.length - 40);
}

function pushFx(run: Run, target: 'hero' | 'enemy', kind: FxKind, text: string) {
  run.fx.push({ id: run.seq++, target, kind, text, at: run.time });
  if (run.fx.length > 14) run.fx.splice(0, run.fx.length - 14);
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

function spawnEnemy(g: Game, floor: number, type: string, elite: boolean): Enemy {
  const def = ENEMIES[type];
  const boss = type === 'warden';
  const hpBase = FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, floor - 1);
  const powBase = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, floor - 1);
  const maxHp = Math.max(1, Math.round(hpBase * def.hp * (elite ? 2.6 : 1) * spread(g, ENEMY_HP_SPREAD)));
  const xp = FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, floor - 1) * def.xp * (elite ? 3 : 1);
  const gold = FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, floor - 1) * (0.8 + rand(g) * 0.4) * (elite ? 4 : boss ? 15 : 1);
  return {
    type,
    name: elite ? `Elite ${def.name}` : def.name,
    elite,
    boss,
    hp: maxHp,
    maxHp,
    power: powBase * def.power * (elite ? 1.35 : 1) * spread(g, ENEMY_POWER_SPREAD),
    armor: Math.round(def.armor[0] + def.armor[1] * floor),
    interval: def.interval,
    timer: def.interval * (0.6 + rand(g) * 0.4),
    stun: 0,
    slow: 0,
    xp: Math.max(1, Math.round(xp)),
    gold: Math.max(1, Math.round(gold)),
  };
}

function spawnRoom(g: Game, run: Run): Enemy[] {
  const floor = run.floor + 1;
  const room = currentRoom(run);
  const pool = floorEnemyPool(floor);
  const normal = () => spawnEnemy(g, floor, pick(g, pool), false);
  switch (room.type) {
    case 'gate':
      return [];
    case 'corridor':
      return [normal()];
    case 'combat':
      return rand(g) < 0.45 ? [normal(), normal(), normal()] : [normal(), normal()];
    case 'treasure':
      return [normal(), normal()];
    case 'elite':
      return [normal(), spawnEnemy(g, floor, pick(g, pool), true)];
    case 'boss':
      return [spawnEnemy(g, floor, 'warden', false)];
  }
}

function freshRun(g: Game, towerId: string, result: RunResult | null): Run {
  const stats = heroStats(hero(g));
  return {
    towerId,
    floor: 0,
    room: 0,
    phase: 'gate',
    timer: T_GATE,
    phaseDuration: T_GATE,
    hp: stats.maxHp,
    ward: 0,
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
    seq: 1,
    lastHit: null,
    result,
    heroAttackSeq: 0,
    heroHurtSeq: 0,
    enemyAttackSeq: 0,
    enemyHurtSeq: 0,
    leveledAt: -10,
  };
}

/* ------------------------------------------------------------------ */
/* The gate: shop and starting a climb                                 */
/* ------------------------------------------------------------------ */

/** Fill the shop with fresh offers the current class can use. */
export function restockShop(g: Game) {
  const classId = g.save.classId ?? 'knight';
  const best = Math.max(1, g.save.towers.crooked.best);
  const own = Object.values(ITEM_BASES).filter((b) => b.classId === classId);
  const trinkets = Object.values(ITEM_BASES).filter((b) => b.classId === null);
  const bases = [...own, ...trinkets];
  const stock: Item[] = [];
  for (let i = 0; i < SHOP_SIZE; i++) {
    // One of each class item and each trinket first, then a wildcard.
    const base = i < bases.length ? bases[i] : pick(g, bases);
    const r = rand(g);
    const drift = r < 0.25 ? -1 : r < 0.75 ? 0 : 1;
    stock.push(makeItem(g, base.id, rollRarity(g, 'shop'), Math.max(1, best + drift)));
  }
  g.save.shop = stock;
}

export function rerollCost(g: Game): number {
  return 20 + 15 * Math.max(1, g.save.towers.crooked.best);
}

export function rerollShop(g: Game): boolean {
  const cost = rerollCost(g);
  if (!shopOpen(g) || g.save.gold < cost) return false;
  g.save.gold -= cost;
  restockShop(g);
  return true;
}

export function buyItem(g: Game, itemId: number): boolean {
  const at = g.save.shop.findIndex((i) => i.id === itemId);
  if (at < 0 || !shopOpen(g)) return false;
  const item = g.save.shop[at];
  const price = buyPrice(item);
  if (g.save.gold < price || g.save.backpack.length >= BACKPACK_SIZE) return false;
  g.save.gold -= price;
  g.save.shop.splice(at, 1);
  g.save.backpack.push(item);
  return true;
}

/** Stand at the gate of a tower, ready to climb. */
export function enterTower(g: Game, towerId = 'crooked') {
  if (!g.save.classId) return;
  if (g.save.shop.length === 0) restockShop(g);
  g.run = freshRun(g, towerId, null);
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
  const reward = climbReward(floor, outcome);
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
  const raw = stats.power * mult * (crit ? 2 : 1) * spread(g, HIT_SPREAD);
  const dmg = Math.max(1, Math.round(raw * (1 - blockShare(e.armor))));
  e.hp -= dmg;
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', crit ? 'crit' : label ? 'big' : 'dmg', crit ? `${dmg}!` : `${dmg}`);
  if (label) pushLog(run, `${label} hits ${e.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
  if (c.skills.includes('siphon')) {
    const heal = Math.max(1, Math.round(dmg * 0.07));
    run.hp = Math.min(stats.maxHp, run.hp + heal);
  }
  if (e.hp <= 0) enemyDies(g, run);
}

function enemyDies(g: Game, run: Run) {
  const e = run.enemy;
  if (!e) return;
  const room = currentRoom(run);
  const floor = run.floor + 1;
  run.kills++;
  g.save.gold += e.gold;
  run.gold += e.gold;
  run.dying = { id: run.seq++, type: e.type, elite: e.elite, boss: e.boss, at: run.time };
  pushFx(run, 'enemy', 'gold', `+${e.gold}`);
  pushLog(run, `${e.name} falls. +${e.xp} XP, +${e.gold} gold.`, 'gold');
  gainXp(g, run, e.xp);
  if (e.boss) addLoot(g, run, rollItem(g, floor, 'best'));
  else if (e.elite) addLoot(g, run, rollItem(g, floor, 'good'));
  else if (rand(g) < 0.07) addLoot(g, run, rollItem(g, floor, 'normal'));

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
    run.cds.bulwark = SKILLS.bulwark.cooldown ?? 10;
    pushFx(run, 'hero', 'block', 'Bulwark');
    pushLog(run, `Bulwark turns aside ${e.name}'s blow.`);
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
  if (run.hp <= 0) {
    run.hp = 0;
    const progress = g.save.towers[run.towerId];
    progress.lastDeath = { floor: run.floor, room: run.room };
    setPhase(run, 'dead', T_DEAD);
    pushLog(run, `${c.name} falls to ${e.name}.`, 'bad');
  }
}

function fireSkills(g: Game, run: Run, stats: HeroStats, dt: number) {
  const c = hero(g);
  for (const id of c.skills) {
    const skill = SKILLS[id];
    if (skill.kind !== 'cooldown') continue;
    const cd = Math.max(0, (run.cds[id] ?? skill.cooldown! * 0.5) - dt);
    run.cds[id] = cd;
    if (cd > 0 || !run.enemy) continue;
    switch (id) {
      case 'bash':
        run.cds[id] = skill.cooldown!;
        run.enemy.stun = 1.5;
        run.heroAttackSeq++;
        heroDeals(g, run, stats, 1, 'Shield Bash');
        break;
      case 'ember':
        run.cds[id] = skill.cooldown!;
        run.heroAttackSeq++;
        heroDeals(g, run, stats, 1.8, 'Ember Glyph');
        break;
      case 'frost':
        run.cds[id] = skill.cooldown!;
        run.enemy.slow = 4;
        run.heroAttackSeq++;
        heroDeals(g, run, stats, 1.2, 'Frost Script');
        break;
      case 'ward':
        if (run.ward <= 0) {
          run.cds[id] = skill.cooldown!;
          run.ward = Math.round(stats.maxHp * 0.1);
          pushFx(run, 'hero', 'ward', 'Ward');
        }
        break;
      case 'secondwind':
        if (run.hp < stats.maxHp * 0.35) {
          run.cds[id] = skill.cooldown!;
          const heal = Math.round(stats.maxHp * 0.3);
          run.hp = Math.min(stats.maxHp, run.hp + heal);
          pushFx(run, 'hero', 'heal', `+${heal}`);
          pushLog(run, `Second Wind restores ${heal} health.`, 'good');
        }
        break;
      case 'bulwark':
        run.bulwark = true;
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
    run.heroAttackSeq++;
    let mult = 1;
    let label: string | null = null;
    if (c.skills.includes('cleave') && run.hits % SKILLS.cleave.nth! === 0) {
      mult = 2.2;
      label = 'Cleave';
    }
    heroDeals(g, run, stats, mult, label);
    if (run.enemy && c.skills.includes('storm') && run.hits % SKILLS.storm.nth! === 0) {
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
  }
  if (run.fx.length && run.time - run.fx[0].at > 1.4) run.fx = run.fx.filter((f) => run.time - f.at <= 1.4);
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
        enterRoom(g, run);
      }
      break;
    case 'fight':
      stepFight(g, run, dt);
      break;
    case 'loot':
      run.timer -= dt;
      if (run.timer <= 0) {
        const bonus = Math.round(FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, run.floor) * 6);
        g.save.gold += bonus;
        run.gold += bonus;
        pushLog(run, `The chest holds ${bonus} gold.`, 'gold');
        addLoot(g, run, rollItem(g, run.floor + 1, 'good'));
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

/** Backpack items that are no use to this climber: wrong class, or no stronger than what is worn. */
export function weakerItems(g: Game): Item[] {
  const c = hero(g);
  return g.save.backpack.filter((item) => {
    if (!canUse(item, c.classId)) return true;
    const worn = c.equipment[itemSlot(item)];
    return !!worn && itemPower(item) <= itemPower(worn);
  });
}

/** Sell everything `weakerItems` lists. Returns the gold earned. */
export function sellWeaker(g: Game): number {
  let total = 0;
  for (const item of weakerItems(g)) {
    total += sellValue(item);
    sellItem(g, item.id);
  }
  return total;
}

/** Put on the strongest usable item for every slot. Returns how many slots changed. */
export function equipBest(g: Game): number {
  const c = hero(g);
  let changed = 0;
  for (const slot of SLOTS) {
    const worn = c.equipment[slot];
    let best: Item | null = null;
    for (const item of g.save.backpack) {
      if (itemSlot(item) !== slot || !canUse(item, c.classId)) continue;
      if (!best || itemPower(item) > itemPower(best)) best = item;
    }
    if (best && (!worn || itemPower(best) > itemPower(worn)) && equipItem(g, best.id)) changed++;
  }
  return changed;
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
  const cost = upgradeCost(found.item);
  if (g.save.gold < cost) return false;
  g.save.gold -= cost;
  found.item.level++;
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
  if (bought.length > 0) {
    if (!shopOpen(g)) return 'The shop is closed while you climb, so the shop items in this plan cannot be bought yet.';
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

/** Put a whole build on at once: stat points, skills and items, buying any that are still in the shop. */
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
  for (const item of wanted) {
    if (g.save.shop.some((i) => i.id === item.id) && buyItem(g, item.id)) equipItem(g, item.id);
  }
  clampHp(g);
  return true;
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
