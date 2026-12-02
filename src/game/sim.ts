import {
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
  pointsText,
  POINT_VALUE,
  MAX_COST,
  QUALITY_MAX,
  QUALITY_MIN,
  QUALITY_RARITIES,
  RARITY_MULT,
  RARITY_NAME,
  RARITY_WEIGHTS,
  RARITY_VALUE,
  ROOM_HEAL,
  SHOP_SIZE,
  SKILLS,
  TREE,
  TIER_GOLD,
  TIER_SCALE,
  TIER_SCALE_SOFT,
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
  HIT_SIZE,
  USUAL_HIT,
  blockShare,
  furyOf,
  classSkills,
  climbReward,
  depthSteps,
  dropPityLimit,
  floorDepth,
  floorEnemyPool,
  towerTier,
  skillPointsAt,
  skillSlots,
  maxRank,
  rankCost,
  rankToOpen,
  classTree,
  SKILL_POINT_EVERY,
  xpToNext,
} from './data';
import type { DropSource, TowerDef, TreeNode } from './data';
import type {
  ActKind,
  BonusStat,
  Build,
  Character,
  ClassId,
  Dot,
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
  Quality,
  Rarity,
  Run,
  RunResult,
  Save,
  Slot,
  StatId,
} from './types';
import { BONUS_STATS, RARITIES, SLOTS, STAT_IDS } from './types';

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

/** What the gate shop charges for an item. */
export function buyPrice(item: Item): number {
  return Math.round(ITEM_PRICE * TIER_GOLD[tierIndex(item)] * RARITY_VALUE[item.rarity]);
}

/** Gold paid for a find the collection already has as good or better. */
export function sellValue(item: Item): number {
  return Math.max(1, Math.round(buyPrice(item) * 0.25));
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
function rollItem(g: Game, tower: TowerDef, floor: number, source: DropSource): Item {
  const classId = g.save.classId ?? 'knight';
  const own = Object.values(ITEM_KINDS).filter((k) => k.classId === classId || k.classId === null);
  const other = Object.values(ITEM_KINDS).filter((k) => k.classId !== null && k.classId !== classId);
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

/* ------------------------------------------------------------------ */
/* Characters and saves                                                */
/* ------------------------------------------------------------------ */

export function heroStats(c: Character): HeroStats {
  const cls = CLASSES[c.classId];
  let health = cls.base.health + c.points.health * POINT_VALUE.health;
  let armor = cls.base.armor + c.points.armor * POINT_VALUE.armor;
  let power = cls.base.power + c.points.power * POINT_VALUE.power;
  let speed = cls.base.speed + c.points.speed * POINT_VALUE.speed;
  let crit = BASE_CRIT;
  let regen = 0;
  const fx = noEffects();
  const cost: Record<StatId, number> = { health: 0, armor: 0, power: 0, speed: 0 };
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
    const paid = itemCost(item);
    cost[paid.stat] += paid.share;
  }
  // What the worn kinds cost comes off the totals, items included.
  const keep = (stat: StatId) => 1 - Math.min(MAX_COST, cost[stat]);
  health *= keep('health');
  armor *= keep('armor');
  power *= keep('power');
  speed *= keep('speed');
  // Quickened Ink works like the orb's haste, and shares its cap.
  if (c.skills.includes('quicken')) fx.haste += 0.2;
  // Wildfire's crit chance is counted with the rest.
  if (c.skills.includes('wildfire')) crit += 10;
  fx.avoid = Math.min(0.6, fx.avoid);
  fx.haste = Math.min(0.6, fx.haste);
  fx.antivenom = Math.min(1, fx.antivenom);
  power += Math.round(armor) * fx.armorDamage;
  speed = Math.round(speed * 100) / 100;
  return {
    maxHp: Math.round(health),
    armor: Math.round(armor),
    power: Math.round(power * 10) / 10,
    speed,
    // Skills feel speed half as much as hits do (the square root), so a speed build cannot keep Bulwark up nonstop.
    tempo: Math.sqrt(speed / cls.base.speed),
    crit: Math.min(MAX_CRIT, Math.round(crit)),
    regen: Math.round(regen * 10) / 10,
    fx,
    ranks: c.tree,
  };
}

/** How many hits apart Cleave swings, with what is worn. */
export function cleaveEvery(stats: HeroStats): number {
  return Math.max(2, SKILLS.cleave.nth! - stats.fx.cleaveFaster);
}

/** A timed skill's cooldown in seconds, with speed, what is worn and the tree. */
export function skillCooldown(stats: HeroStats, skillId: string): number {
  const base = (SKILLS[skillId].cooldown ?? 0) - (skillId === 'bulwark' ? treeBonus(stats, 'shieldwall') : 0);
  return (base * (1 - stats.fx.haste)) / Math.max(0.1, stats.tempo);
}

/* ------------------------------------------------------------------ */
/* Skill tree                                                          */
/* ------------------------------------------------------------------ */

/** What the ranks bought in a minor upgrade add up to (0 if none are bought). */
export function treeBonus(stats: HeroStats, nodeId: string): number {
  return (stats.ranks[nodeId] ?? 0) * TREE[nodeId].per;
}

/**
 * The numbers each skill works with once the tree is counted. Everything that
 * fights, describes or rates a skill reads them from here.
 */
export function skillNumbers(stats: HeroStats) {
  const b = (id: string) => treeBonus(stats, id);
  return {
    cleave: 2.2 + b('honed'),
    bash: 1 + b('heavyrim'),
    bashStun: 1.5 + 0.1 * (stats.ranks.heavyrim ?? 0),
    ironwill: 0.4 + b('ironhide'),
    /** Against an Iron Will knight's armor, no hit counts as bigger than this many usual hits. */
    ironwillMaxHit: 1.25,
    /** Share of poison an Iron Will knight shrugs off. */
    ironwillVenom: 0.5,
    secondwind: 0.3 + b('deepbreath'),
    rendCut: 1.2,
    rendOpen: 0.3 + b('deepcuts'),
    rendTime: 4,
    warcry: 0.35,
    warcryTime: 6,
    executeBelow: 0.4,
    execute: 0.6,
    riposteChance: 0.2,
    riposteSoften: 0.5,
    riposte: 1.5,
    laststand: 0.25,
    unbroken: 0.015,
    ember: 1.8 + b('kindling'),
    ward: 0.1 + b('vellum'),
    frost: 1.2,
    frostSlow: 0.4 + b('rime'),
    siphon: 0.07 + b('hunger'),
    storm: 1.2 + b('thunder'),
    meteor: 4 + b('pyre'),
    wildfireCrit: 10,
    wildfire: 0.5,
    tomb: 1.5,
    tombStun: 2.5,
    mirror: 3,
    lifebind: 0.2,
    lifebindHeal: 0.25,
  };
}

const ordinal = (n: number) => `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const sec = (x: number) => `${Math.round(x * 10) / 10}s`;

/** A skill's description with the tree's upgrades and worn items counted in. */
export function skillText(c: Character, skillId: string, stats: HeroStats = heroStats(c)): string {
  const n = skillNumbers(stats);
  const cd = sec(skillCooldown(stats, skillId));
  switch (skillId) {
    case 'cleave':
      return `Every ${ordinal(cleaveEvery(stats))} hit swings wide for ${pct(n.cleave)} power.`;
    case 'bash':
      return `Every ${cd}: hit for ${pct(n.bash)} power, stun the enemy for ${sec(n.bashStun)} and knock the fury out of it: the fight's clock starts over.`;
    case 'ironwill':
      return `Your armor holds against big hits: it blocks at least ${pct(blockShare(stats.armor, HIT_SIZE * n.ironwillMaxHit))} of every hit, however big. Poison hurts you ${pct(n.ironwillVenom)} less. While below half health, your armor counts ${pct(n.ironwill)} higher.`;
    case 'secondwind':
      return `When below 35% health, heal ${pct(n.secondwind)} of your health. ${cd} cooldown.`;
    case 'bulwark':
      return `Every ${cd}, raise your shield to block the next hit completely.`;
    case 'rend':
      return `Every ${cd}: cut for ${pct(n.rendCut)} power and leave the wound open: the enemy takes ${pct(n.rendOpen)} more damage for ${sec(n.rendTime)}.`;
    case 'executioner':
      return `Your hits deal ${pct(n.execute)} more damage to enemies below ${pct(n.executeBelow)} health.`;
    case 'riposte':
      return `${pct(n.riposteChance)} of enemy hits are parried: you take ${pct(n.riposteSoften)} less from them and strike back for ${pct(n.riposte)} power.`;
    case 'laststand':
      return `Once per climb, a blow that would fell you leaves you standing with ${pct(n.laststand)} of your health.`;
    case 'unbroken':
      return `While below half health, regain ${Math.round(n.unbroken * 1000) / 10}% of your health every second.`;
    case 'wildfire':
      return `+${n.wildfireCrit}% crit chance, and crits set the enemy burning for another ${pct(n.wildfire)} of their damage over 3s. Burning ignores armor.`;
    case 'mirror':
      return `When one of your wards breaks, it bursts against the attacker for ${pct(n.mirror)} power.`;
    case 'quicken':
      return 'All your skill cooldowns are 20% shorter.';
    case 'lifebind':
      return `Healing you receive is ${pct(n.lifebindHeal)} stronger, and healing past full health becomes a ward of up to ${pct(n.lifebind)} of your health.`;
    case 'warcry':
      return `Every ${cd}: a roar that makes the enemy deal ${pct(n.warcry)} less damage for ${sec(n.warcryTime)}.`;
    case 'ember':
      return `Every ${cd}: burn the enemy for ${pct(n.ember)} power.`;
    case 'ward':
      return `Every ${cd}: a ward absorbs damage equal to ${pct(n.ward)} of your health.`;
    case 'frost':
      return `Every ${cd}: hit for ${pct(n.frost)} power and slow the enemy by ${pct(n.frostSlow)} for 4s.`;
    case 'siphon':
      return `Heal for ${Math.round(n.siphon * 1000) / 10}% of all damage you deal.`;
    case 'storm':
      return `Every 5th hit echoes for another ${pct(n.storm)} power.`;
    case 'meteor':
      return `Every ${cd}: call down a falling star for ${pct(n.meteor)} power.`;
    case 'tomb':
      return `Every ${cd}: freeze the enemy solid for ${sec(n.tombStun)} and hit for ${pct(n.tomb)} power.`;
    default:
      return SKILLS[skillId].desc;
  }
}

/** Whether a character can put a skill in a slot: unlocked by level, or with a skill point in the tree. */
export function skillKnown(c: Character, skillId: string): boolean {
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId) return false;
  return skill.tree ? (c.tree[skillId] ?? 0) > 0 : skill.unlock <= c.level;
}

/** The class's level skills (known or not) followed by the tree skills it has unlocked. */
export function skillChoices(c: Character): string[] {
  const own = classSkills(c.classId).map((s) => s.id);
  return [...own, ...classTree(c.classId).filter((n) => n.kind === 'skill' && skillKnown(c, n.id)).map((n) => n.id)];
}

/** Skill points earned so far, one every SKILL_POINT_EVERY levels. */
export function skillPointsEarned(c: Character): number {
  return skillPointsAt(c.level);
}

export function unspentSkillPoints(c: Character): number {
  const spent = classTree(c.classId).filter((n) => n.kind === 'skill' && (c.tree[n.id] ?? 0) > 0).length;
  return skillPointsEarned(c) - spent;
}

/** Whether a node's parent has grown far enough for it to open. */
export function parentReady(c: Character, node: TreeNode): boolean {
  if (!node.parent) return true;
  return (c.tree[node.parent] ?? 0) >= rankToOpen(TREE[node.parent]);
}

/** Whether what comes before a node is in place: its parent, and for a minor the skill it improves. */
export function nodeOpen(c: Character, node: TreeNode): boolean {
  return parentReady(c, node) && (node.kind === 'skill' || skillKnown(c, node.skill));
}

/** Why the next rank of a node cannot be bought, in words for the player, or null if it can. */
export function rankProblem(c: Character, nodeId: string): string | null {
  const node = TREE[nodeId];
  if (!node || node.classId !== c.classId) return 'That is not in your tree.';
  const rank = c.tree[nodeId] ?? 0;
  if (rank >= maxRank(node)) return node.kind === 'skill' ? 'Already unlocked.' : 'Fully upgraded.';
  if (!parentReady(c, node)) {
    const before = TREE[node.parent!];
    return before.kind === 'skill' ? `Unlock ${before.name} first.` : `Needs ${before.name} at rank ${rankToOpen(before)}.`;
  }
  if (!nodeOpen(c, node)) return `Needs ${SKILLS[node.skill].name}, which unlocks at level ${SKILLS[node.skill].unlock}.`;
  if (node.kind === 'skill') {
    if (unspentSkillPoints(c) <= 0) {
      const next = (Math.floor(c.level / SKILL_POINT_EVERY) + 1) * SKILL_POINT_EVERY;
      return `Needs a skill point. The next one comes at level ${next}.`;
    }
    return null;
  }
  const cost = rankCost(node, rank);
  if (c.treeXp < cost) return `Needs ${cost.toLocaleString('en-US')} XP to spend. You have ${Math.floor(c.treeXp).toLocaleString('en-US')}.`;
  return null;
}

/**
 * Buy the next rank of a tree node: XP for a minor upgrade, a skill point for
 * a skill. A newly unlocked skill goes straight into a free slot if there is one.
 */
export function buyRank(g: Game, nodeId: string): boolean {
  const c = hero(g);
  if (rankProblem(c, nodeId)) return false;
  const node = TREE[nodeId];
  const rank = c.tree[nodeId] ?? 0;
  if (node.kind === 'minor') c.treeXp -= rankCost(node, rank);
  c.tree[nodeId] = rank + 1;
  if (node.kind === 'skill' && c.skills.length < skillSlots(c.level)) c.skills.push(node.skill);
  clampHp(g);
  return true;
}

/** XP a node's bought ranks cost. */
function spentOn(node: TreeNode, rank: number): number {
  let total = 0;
  if (node.kind === 'minor') for (let r = 0; r < rank; r++) total += rankCost(node, r);
  return total;
}

/** XP the whole tree has had spent on it. */
export function treeSpent(c: Character): number {
  return classTree(c.classId).reduce((n, node) => n + spentOn(node, c.tree[node.id] ?? 0), 0);
}

/** Take back everything bought in the tree: all XP and skill points are returned, and tree skills leave their slots. */
export function resetTree(g: Game): boolean {
  const c = hero(g);
  if (Object.keys(c.tree).length === 0) return false;
  c.treeXp += treeSpent(c);
  c.tree = {};
  c.skills = c.skills.filter((id) => !SKILLS[id].tree);
  if (g.run && !c.skills.includes('bulwark')) g.run.bulwark = false;
  clampHp(g);
  return true;
}

/** All the XP it took to reach a level and progress, for giving older saves their tree XP. */
export function xpEarned(level: number, xp: number): number {
  let total = xp;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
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
    tree: {},
    treeXp: 0,
  };
}

export function newSave(seed = 12345): Save {
  const save: Save = {
    version: 6,
    classId: null,
    chars: {} as Record<ClassId, Character>,
    gold: 0,
    collection: [],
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

/** XP from one level to the next before version 5, when levels came about 2.5 times as often. */
function oldXpToNext(level: number): number {
  return Math.round(30 * Math.pow(level, 1.62));
}

/**
 * Version 5 made levels slower and their points fewer and bigger. A climber
 * keeps every XP they earned and is levelled again on the new curve; their
 * points shrink to the new budget (`shrinkPoints`). Skills the new level does
 * not reach yet, and tree skills bought with skill points the new level has
 * not earned, are handed back.
 */
function slowLevels(c: Character) {
  let xp = c.xp;
  for (let l = 1; l < c.level; l++) xp += oldXpToNext(l);
  if (typeof c.treeXp !== 'number') c.treeXp = xp;
  const oldBudget = (c.level - 1) * 4;
  c.level = 1;
  while (xp >= xpToNext(c.level)) xp -= xpToNext(c.level++);
  c.xp = xp;
  shrinkPoints(c, oldBudget);
  const treeSkills = classTree(c.classId).filter((n) => n.kind === 'skill' && (c.tree[n.id] ?? 0) > 0);
  if (treeSkills.length > skillPointsAt(c.level)) {
    c.treeXp += treeSpent(c);
    c.tree = {};
  }
  c.skills = c.skills.filter((id) => skillKnown(c, id)).slice(0, skillSlots(c.level));
}

/**
 * Fit a climber's points into this level's budget when points have grown
 * fewer and bigger (versions 5 and 6), in the same proportions so the build
 * keeps its shape.
 */
function shrinkPoints(c: Character, oldBudget: number) {
  const budget = (c.level - 1) * POINTS_PER_LEVEL;
  const spent = STAT_IDS.reduce((n, s) => n + (c.points[s] ?? 0), 0);
  const share = oldBudget > 0 ? budget / oldBudget : 0;
  const keep = Math.min(budget, Math.round(spent * share));
  const exact = STAT_IDS.map((s) => (c.points[s] ?? 0) * share);
  const points = exact.map(Math.floor);
  // Largest remainders first, so rounding does not quietly drop a stat.
  const order = STAT_IDS.map((_, i) => i).sort((a, b) => exact[b] - points[b] - (exact[a] - points[a]));
  for (let i = 0, left = keep - points.reduce((a, b) => a + b, 0); left > 0; i++, left--) points[order[i % order.length]]++;
  STAT_IDS.forEach((s, i) => (c.points[s] = points[i]));
}

/** Bring an older save up to the current shape. Returns null if it cannot be used. */
export function migrateSave(raw: unknown): Save | null {
  const save = raw as Omit<Save, 'version'> & { version: number; backpack?: unknown };
  if (!save || typeof save !== 'object') return null;
  if (![1, 2, 3, 4, 5, 6].includes(save.version)) return null;
  if (!save.chars?.knight || !save.chars?.spellwright || !save.towers?.crooked) return null;
  /**
   * Items lost their upgrades and rolled bonus stats in version 4. An item
   * from before keeps its kind, rarity and tier; before version 3 it had a
   * level instead of a tier, and a high level becomes tier II.
   */
  const fix = (raw: unknown): Item | null => {
    const old = raw as Partial<Item> & { level?: number; quality?: Partial<Quality> };
    if (!old || typeof old !== 'object' || typeof old.id !== 'number' || !old.base || !ITEM_KINDS[old.base]) return null;
    const tier = typeof old.tier === 'number' ? old.tier : (old.level ?? 1) >= 14 ? 2 : 1;
    const item: Item = { id: old.id, base: old.base, rarity: RARITIES.includes(old.rarity as Rarity) ? (old.rarity as Rarity) : 'common', tier };
    const q = old.quality;
    if (q && typeof q.bonus === 'number' && q.stat && ITEM_KINDS[old.base].stats[q.stat] !== undefined) item.quality = { stat: q.stat, bonus: Math.min(QUALITY_MAX, Math.max(0, q.bonus)) };
    return item;
  };
  // Everything owned goes into the collection, keeping the biggest of each kind.
  const all: Item[] = [];
  const add = (raw: unknown) => {
    const item = fix(raw);
    if (item) all.push(item);
  };
  const carried = save.version < 4 ? save.backpack : save.collection;
  if (Array.isArray(carried)) carried.forEach(add);
  for (const c of Object.values(save.chars)) for (const slot of SLOTS) add(c.equipment?.[slot]);
  const collection: Item[] = [];
  for (const item of all) {
    const at = collection.findIndex((i) => i.base === item.base);
    if (at < 0) collection.push(item);
    else if (outranks(item, collection[at])) collection[at] = item;
  }
  save.collection = collection;
  delete save.backpack;
  for (const c of Object.values(save.chars)) {
    // The skill tree came later: an older climber gets every XP they ever earned to spend in it.
    if (!c.tree || typeof c.tree !== 'object') c.tree = {};
    if (save.version < 5) slowLevels(c);
    // Version 6 gives one point a level instead of three, each three times the size.
    else if (save.version < 6) shrinkPoints(c, (c.level - 1) * 3);
    if (typeof c.treeXp !== 'number') c.treeXp = xpEarned(c.level, c.xp);
    c.skills = c.skills.filter((id) => SKILLS[id] && SKILLS[id].classId === c.classId && (!SKILLS[id].tree || (c.tree[id] ?? 0) > 0));
    // A worn item is a copy of the collection's item of its kind.
    const equipment: Character['equipment'] = {};
    for (const slot of SLOTS) {
      const worn = c.equipment?.[slot] as Item | undefined;
      const item = worn && ITEM_KINDS[worn.base] ? collection.find((i) => i.base === worn.base) : undefined;
      if (item && itemSlot(item) === slot) equipment[slot] = item;
    }
    c.equipment = equipment;
  }
  save.shop = (Array.isArray(save.shop) ? save.shop : []).map(fix).filter((i): i is Item => !!i);
  save.orders = Array.isArray(save.orders) ? save.orders.filter((o) => typeof o?.itemId === 'number').map((o) => ({ itemId: o.itemId, equip: !!o.equip })) : [];
  if (typeof save.autoClimb !== 'boolean') save.autoClimb = true;
  if (typeof save.pity !== 'number') save.pity = 0;
  if (typeof save.nextItemId !== 'number') save.nextItemId = 1;
  save.nextItemId = Math.max(save.nextItemId, ...collection.map((i) => i.id + 1), ...save.shop.map((i) => i.id + 1));
  for (const id of TOWER_ORDER) save.towers[id] ??= { best: 0, cleared: false, lastDeath: null };
  if (!TOWERS[save.towerId]) save.towerId = TOWER_ORDER[0];
  if (![1, 2, 4].includes(save.speed)) save.speed = 1;
  save.version = 6;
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
    scale: powBase * USUAL_HIT,
    age: 0,
    armor: Math.round(def.armor[0] + def.armor[1] * steps),
    interval: def.interval,
    timer: def.interval * (0.6 + rand(g) * 0.4),
    stun: 0,
    slow: 0,
    venom: !!def.venom,
    weak: 0,
    open: 0,
    frozen: 0,
    burn: null,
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
    lastStand: false,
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
    sold: [],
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
 * Fill the shop with fresh offers the current class can use, in the tower's
 * own tier: one for every slot and then whatever else turns up. The shop only
 * stocks what the collection would keep, a kind not found yet or a bigger one
 * of a kind already held, so everything on offer is worth a look.
 */
export function restockShop(g: Game) {
  const classId = g.save.classId ?? 'knight';
  const tower = currentTower(g);
  const progress = towerProgress(tower, Math.max(1, g.save.towers[tower.id].best));
  const kinds = Object.values(ITEM_KINDS).filter((k) => k.classId === classId || k.classId === null);
  const stock: Item[] = [];
  /** An offer for one of `from`, if a few rolls turn one up that the collection would keep. */
  const offer = (from: typeof kinds) => {
    for (let tries = 0; tries < 6; tries++) {
      const left = from.filter((k) => !stock.some((i) => i.base === k.id));
      if (!left.length) return;
      const item = makeItem(g, pick(g, left).id, rollRarity(g, 'shop', progress), towerTier(tower));
      if (wouldKeep(g, item)) {
        stock.push(item);
        return;
      }
    }
  };
  for (const slot of SLOTS) if (stock.length < SHOP_SIZE) offer(kinds.filter((k) => k.slot === slot));
  for (let n = 0; n < SHOP_SIZE && stock.length < SHOP_SIZE; n++) offer(kinds);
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

/** Buy a shop item into the collection. Returns the item as stored there, or null. */
export function buyItem(g: Game, itemId: number): Item | null {
  return shopOpen(g) ? purchase(g, itemId) : null;
}

/**
 * Move a shop item into the collection if the gold is there and the
 * collection would keep it. Whether the shop is open is up to the caller.
 * Returns the item as stored, which keeps the id of the one it replaced.
 */
function purchase(g: Game, itemId: number): Item | null {
  const at = g.save.shop.findIndex((i) => i.id === itemId);
  if (at < 0) return null;
  const item = g.save.shop[at];
  const price = buyPrice(item);
  if (g.save.gold < price || !wouldKeep(g, item)) return null;
  g.save.gold -= price;
  g.save.shop.splice(at, 1);
  g.save.orders = g.save.orders.filter((o) => o.itemId !== itemId);
  return storeItem(g, item);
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
    const stored = purchase(g, item.id);
    if (!stored) {
      missed.push(item);
      continue;
    }
    bought.push(item);
    if (order.equip) equipItem(g, stored.id);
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
    sold: run.sold,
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
    healHero(g, run, stats, Math.round(stats.maxHp * ROOM_HEAL));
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

/** A find goes into the collection if it is new or bigger; otherwise it is sold on the spot. */
function addLoot(g: Game, run: Run, item: Item) {
  run.loot.push(item);
  const name = `${RARITY_NAME[item.rarity]} ${itemName(item)}`;
  const had = owned(g, item.base);
  if (storeItem(g, item)) {
    pushLog(run, had ? `Found a better ${itemName(item)}: ${name}.` : `Found ${name}. New in your collection.`, 'good');
    return;
  }
  const value = sellValue(item);
  g.save.gold += value;
  run.gold += value;
  run.sold.push(item.id);
  pushLog(run, `Found ${name}; yours is as good or better. Sold for ${value} gold.`, 'gold', true);
}

function gainXp(g: Game, run: Run, amount: number) {
  const c = hero(g);
  c.xp += amount;
  c.treeXp += amount;
  run.xp += amount;
  while (c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level);
    const before = heroStats(c).maxHp;
    c.level++;
    run.hp += heroStats(c).maxHp - before;
    run.leveledAt = run.time;
    pushLog(run, `Level ${c.level}! ${pointsText(POINTS_PER_LEVEL)} to spend.`, 'good');
    if (c.level % SKILL_POINT_EVERY === 0) pushLog(run, 'A skill point to spend in the skill tree.', 'good');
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

/** Heal the climber. With Lifebind, what would go past full health becomes a ward instead. */
function healHero(g: Game, run: Run, stats: HeroStats, amount: number) {
  const bind = hero(g).skills.includes('lifebind');
  const n = skillNumbers(stats);
  if (bind) amount *= 1 + n.lifebindHeal;
  const over = run.hp + amount - stats.maxHp;
  run.hp = Math.min(stats.maxHp, run.hp + amount);
  if (over > 0 && bind) {
    const cap = stats.maxHp * n.lifebind;
    if (run.ward < cap) run.ward = Math.min(cap, run.ward + over);
  }
}

function heroDeals(g: Game, run: Run, stats: HeroStats, mult: number, label: string | null) {
  const e = run.enemy;
  if (!e) return;
  const c = hero(g);
  const n = skillNumbers(stats);
  const crit = rand(g) * 100 < stats.crit;
  // Fury: the less health is left, the harder the hit.
  const fury = 1 + stats.fx.fury * (1 - Math.min(1, Math.max(0, run.hp / stats.maxHp)));
  const execute = c.skills.includes('executioner') && e.hp < e.maxHp * n.executeBelow ? 1 + n.execute : 1;
  const open = e.open > 0 ? 1 + n.rendOpen : 1;
  const raw = stats.power * fury * execute * open * mult * (crit ? 2 + stats.fx.critDamage : 1) * spread(g, HIT_SPREAD);
  const dmg = Math.max(1, Math.round(raw * (1 - blockShare(e.armor, raw))));
  e.hp -= dmg;
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', crit ? 'crit' : label ? 'big' : 'dmg', crit ? `${dmg}!` : `${dmg}`);
  if (label) pushLog(run, `${label} hits ${e.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
  const leech = (c.skills.includes('siphon') ? n.siphon : 0) + stats.fx.leech;
  if (leech > 0) healHero(g, run, stats, Math.max(1, Math.round(dmg * leech)));
  if (crit && e.hp > 0 && c.skills.includes('wildfire')) addBurn(run, e, dmg * n.wildfire, 3);
  if (e.hp <= 0) enemyDies(g, run);
}

/**
 * Set the enemy burning: damage that lands once a second and ignores armor.
 * A new burn adds what the old one had left and starts the count again.
 */
function addBurn(run: Run, e: Enemy, total: number, ticks: number) {
  const now = e.burn;
  if (!now) pushFx(run, 'enemy', 'status', 'Burning');
  const left = now ? now.dmg * now.ticks : 0;
  e.burn = { dmg: Math.max(1, Math.round((left + total) / ticks)), ticks, next: now?.next ?? 1 };
}

/** The enemy in front burns, and its wounds close. Returns true if the burning finished it. */
function tickEnemy(g: Game, run: Run, dt: number): boolean {
  const e = run.enemy;
  if (!e) return false;
  if (e.open > 0) e.open -= dt;
  const burn: Dot | null = e.burn;
  if (!burn) return false;
  burn.next -= dt;
  while (burn.next <= 0 && burn.ticks > 0) {
    burn.next += 1;
    burn.ticks--;
    e.hp -= burn.dmg;
    pushFx(run, 'enemy', 'burn', `${burn.dmg}`);
    if (e.hp <= 0) {
      enemyDies(g, run);
      return true;
    }
  }
  if (burn.ticks <= 0) e.burn = null;
  return false;
}

/**
 * Last Stand: once per climb, a blow that would fell the climber leaves them
 * standing instead. Returns true if it did.
 */
function lastStand(g: Game, run: Run, stats: HeroStats): boolean {
  if (run.lastStand || !hero(g).skills.includes('laststand')) return false;
  run.lastStand = true;
  run.hp = Math.round(stats.maxHp * skillNumbers(stats).laststand);
  pushFx(run, 'hero', 'heal', 'Last Stand');
  pushLog(run, `${hero(g).name} refuses to fall. Last Stand!`, 'good');
  return true;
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
  const n = skillNumbers(stats);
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
  // Riposte: some blows are parried, softening them and opening the attacker to a counter.
  const parried = c.skills.includes('riposte') && rand(g) < n.riposteChance;
  let armor = stats.armor;
  if (c.skills.includes('ironwill') && run.hp < stats.maxHp * 0.5) armor *= 1 + n.ironwill;
  const heavy = rand(g) * 100 < ENEMY_HEAVY_CHANCE;
  // Fury: the longer the fight has lasted, the harder the enemy hits.
  const fury = furyOf(e.age ?? 0);
  const raw = Math.round(e.power * fury * spread(g, HIT_SPREAD) * (heavy ? ENEMY_HEAVY_MULT : 1) * (e.weak > 0 ? 1 - n.warcry : 1) * (parried ? 1 - n.riposteSoften : 1));
  // Armor weighs each hit against the usual one at this depth: small bites are mostly stopped, big slams mostly not.
  // Fury is left out, so armor keeps its grip as a fight drags on.
  let size = (HIT_SIZE * raw) / fury / (e.scale ?? e.power);
  // Iron Will: the knight's armor holds against big hits.
  if (c.skills.includes('ironwill')) size = Math.min(size, HIT_SIZE * n.ironwillMaxHit);
  let taken = Math.max(1, Math.round(raw * (1 - blockShare(armor, size))));
  const blocked = Math.max(0, raw - taken);
  let broke = false;
  if (run.ward > 0) {
    const absorbed = Math.min(run.ward, taken);
    run.ward -= absorbed;
    taken -= absorbed;
    broke = absorbed > 0 && run.ward <= 0;
    if (taken === 0) {
      pushFx(run, 'hero', 'ward', 'Warded');
      if (broke) mirrorBurst(g, run, stats);
      return;
    }
  }
  run.hp -= taken;
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked };
  pushFx(run, 'hero', 'hurt', heavy ? `${taken}!` : `${taken}`);
  if (heavy) pushLog(run, `${e.name} lands a heavy blow for ${taken}.`, 'bad');
  if (parried) pushFx(run, 'hero', 'block', 'Parried');
  else if (blocked > 0) pushFx(run, 'hero', 'block', `Blocked ${blocked}`);
  if (e.venom) {
    // Poison ignores armor and is refreshed, not stacked, by each bite.
    const dps = Math.max(1, Math.round(e.power * VENOM_SHARE));
    if (!run.poison) pushFx(run, 'hero', 'poison', 'Poisoned');
    run.poison = { dps: Math.max(dps, run.poison?.dps ?? 0), time: VENOM_TIME, from: e.name, fromType: e.type };
  }
  if (run.hp <= 0 && !lastStand(g, run, stats)) {
    heroFalls(g, run, e.name);
    return;
  }
  if (stats.fx.reflect > 0 && blocked > 0) {
    // Thrown straight back: the attacker's own armor does not help against it.
    const back = Math.max(1, Math.round(blocked * stats.fx.reflect));
    e.hp -= back;
    run.enemyHurtSeq++;
    pushFx(run, 'enemy', 'dmg', `${back}`);
    if (e.hp <= 0) {
      enemyDies(g, run);
      return;
    }
  }
  if (broke) mirrorBurst(g, run, stats);
  if (parried && run.enemy === e) {
    pushAct(run, 'attack');
    heroDeals(g, run, stats, n.riposte, 'Riposte');
  }
}

/** Mirror Page: a ward that breaks bursts against the enemy that broke it. */
function mirrorBurst(g: Game, run: Run, stats: HeroStats) {
  if (!run.enemy || run.phase !== 'fight' || !hero(g).skills.includes('mirror')) return;
  heroDeals(g, run, stats, skillNumbers(stats).mirror, 'Mirror Page');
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
  const will = hero(g).skills.includes('ironwill') ? 1 - skillNumbers(stats).ironwillVenom : 1;
  run.hp -= p.dps * (1 - stats.fx.antivenom) * will * dt;
  p.time -= dt;
  if (run.hp <= 0 && !lastStand(g, run, stats)) {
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
    const n = skillNumbers(stats);
    switch (id) {
      case 'bash':
        run.cds[id] = full;
        run.enemy.stun = n.bashStun;
        // Knocked back: the enemy's fury starts over.
        run.enemy.age = 0;
        pushAct(run, 'bash');
        heroDeals(g, run, stats, n.bash * spell, 'Shield Bash');
        break;
      case 'rend': {
        run.cds[id] = full;
        const e = run.enemy;
        pushAct(run, 'rend');
        heroDeals(g, run, stats, n.rendCut * spell, 'Rend');
        if (run.enemy === e && e.hp > 0) {
          if (e.open <= 0) pushFx(run, 'enemy', 'status', 'Wounded');
          e.open = n.rendTime;
        }
        break;
      }
      case 'warcry':
        run.cds[id] = full;
        run.enemy.weak = n.warcryTime;
        pushAct(run, 'warcry');
        pushFx(run, 'enemy', 'status', 'Cowed');
        break;
      case 'ember':
        run.cds[id] = full;
        pushAct(run, 'ember');
        heroDeals(g, run, stats, n.ember * spell, 'Ember Glyph');
        break;
      case 'meteor':
        run.cds[id] = full;
        pushAct(run, 'meteor');
        heroDeals(g, run, stats, n.meteor * spell, 'Meteor Verse');
        break;
      case 'frost':
        run.cds[id] = full;
        run.enemy.slow = 4;
        pushAct(run, 'frost');
        heroDeals(g, run, stats, n.frost * spell, 'Frost Script');
        break;
      case 'tomb':
        run.cds[id] = full;
        run.enemy.stun = Math.max(run.enemy.stun, n.tombStun);
        run.enemy.frozen = n.tombStun;
        pushAct(run, 'tomb');
        heroDeals(g, run, stats, n.tomb * spell, 'Glacial Tomb');
        break;
      case 'ward':
        if (run.ward <= 0) {
          run.cds[id] = full;
          run.ward = Math.round(stats.maxHp * n.ward);
          pushAct(run, 'ward');
          pushFx(run, 'hero', 'ward', 'Ward');
        }
        break;
      case 'secondwind':
        if (run.hp < stats.maxHp * 0.35) {
          run.cds[id] = full;
          const heal = Math.round(stats.maxHp * n.secondwind);
          healHero(g, run, stats, heal);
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
  if (tickEnemy(g, run, dt) || run.phase !== 'fight' || !run.enemy) return;

  const n = skillNumbers(stats);
  run.swing += dt * stats.speed;
  while (run.swing >= 1 && run.enemy && run.phase === 'fight') {
    run.swing -= 1;
    run.hits++;
    let mult = 1;
    let label: string | null = null;
    if (c.skills.includes('cleave') && run.hits % cleaveEvery(stats) === 0) {
      mult = n.cleave;
      label = 'Cleave';
    }
    pushAct(run, label ? 'cleave' : 'attack');
    heroDeals(g, run, stats, mult, label);
    if (run.enemy && c.skills.includes('storm') && run.hits % SKILLS.storm.nth! === 0) {
      pushAct(run, 'storm');
      heroDeals(g, run, stats, n.storm, 'Storm Canto');
    }
  }
  if (run.phase !== 'fight' || !run.enemy) return;

  const e: Enemy = run.enemy;
  e.age = (e.age ?? 0) + dt;
  if (e.slow > 0) e.slow -= dt;
  if (e.weak > 0) e.weak -= dt;
  if (e.frozen > 0) e.frozen -= dt;
  if (e.stun > 0) {
    e.stun -= dt;
    return;
  }
  e.timer -= dt * (e.slow > 0 ? 1 - n.frostSlow : 1);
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
    let regen = stats.regen;
    // Unbroken: a knight below half health pulls himself back together.
    if (hero(g).skills.includes('unbroken') && run.hp < stats.maxHp * 0.5) regen += stats.maxHp * skillNumbers(stats).unbroken;
    if (regen > 0 && run.hp > 0) healHero(g, run, stats, regen * dt);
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

/** Wear an item from the collection in its slot. Whatever was worn there stays in the collection. */
export function equipItem(g: Game, itemId: number): boolean {
  const c = hero(g);
  const item = g.save.collection.find((i) => i.id === itemId);
  if (!item || !canUse(item, c.classId)) return false;
  c.equipment[itemSlot(item)] = item;
  clampHp(g);
  return true;
}

export function unequipSlot(g: Game, slot: Slot): boolean {
  const c = hero(g);
  if (!c.equipment[slot]) return false;
  delete c.equipment[slot];
  clampHp(g);
  return true;
}

export function findItem(g: Game, itemId: number): { item: Item; where: 'worn' | 'owned' | 'shop' } | null {
  const c = hero(g);
  for (const slot of SLOTS) {
    const item = c.equipment[slot];
    if (item && item.id === itemId) return { item, where: 'worn' };
  }
  const have = g.save.collection.find((i) => i.id === itemId);
  if (have) return { item: have, where: 'owned' };
  const offered = g.save.shop.find((i) => i.id === itemId);
  return offered ? { item: offered, where: 'shop' } : null;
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
    if (!skill || !skillKnown(c, id)) return 'One of those skills is not unlocked.';
  }
  let cost = 0;
  const bought: Slot[] = [];
  for (const slot of SLOTS) {
    const wanted = build.equipment[slot];
    if (!wanted || c.equipment[slot]?.id === wanted.id) continue;
    const found = findItem(g, wanted.id);
    if (!found || found.where === 'worn') return `${itemName(wanted)} is no longer yours to wear.`;
    if (itemSlot(found.item) !== slot || !canUse(found.item, c.classId)) return `${itemName(found.item)} cannot be worn there.`;
    if (found.where === 'shop') {
      if (!wouldKeep(g, found.item)) return `You already have a ${itemName(found.item)} as good as the shop's.`;
      cost += buyPrice(found.item);
      bought.push(slot);
    }
  }
  // While the shop is closed they are ordered instead, and gold is counted when they are bought.
  if (bought.length > 0 && shopOpen(g) && cost > g.save.gold) return `The shop items in this plan cost ${cost} gold. You have ${g.save.gold}.`;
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
  const wanted = SLOTS.map((slot) => build.equipment[slot]).filter((i): i is Item => !!i);
  for (const item of wanted) {
    if (g.save.collection.some((i) => i.id === item.id)) equipItem(g, item.id);
  }
  const open = shopOpen(g);
  for (const item of wanted) {
    if (!g.save.shop.some((i) => i.id === item.id)) continue;
    if (!open) orderItem(g, item.id, true);
    else {
      const stored = buyItem(g, item.id);
      if (stored) equipItem(g, stored.id);
    }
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
  if (!skillKnown(c, skillId) || c.skills.length >= skillSlots(c.level)) return false;
  c.skills.push(skillId);
  clampHp(g);
  return true;
}
