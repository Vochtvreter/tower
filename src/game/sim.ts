import {
  BASE_CRIT,
  DROP_CHANCE,
  CLASSES,
  CLASS_IDS,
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
  TEMPER_COST,
  TEMPER_MAX,
  QUALITY_STEP,
  QUALITY_STEP_COST,
  RARITY_MULT,
  RARITY_NAME,
  RARITY_WEIGHTS,
  RARITY_VALUE,
  ROOM_HEAL,
  SHOP_SIZE,
  SKILLS,
  SKILL_ROWS,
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
  climbReward,
  enemySteps,
  eliteHp,
  ELITE_POWER,
  hitSize,
  rewardSteps,
  dropPityLimit,
  floorDepth,
  floorEnemyPool,
  towerTier,
  rowOf,
  rowsOpen,
  skillLevel,
  treeResetCost,
  xpToNext,
  ECHO_DELAY,
  ECHO_SHARE,
  MEND_RATE,
  SEAR_TIME,
  VENOM_STACKS,
  WEIGH,
} from './data';
import type { CooldownSkillId, DropSource, SkillId, TowerDef, TowerRule } from './data';
import type {
  ActKind,
  BonusStat,
  Build,
  Character,
  ClassId,
  ClimbRecord,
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
  TowerProgress,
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
  const classId = g.save.classId ?? CLASS_IDS[0];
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

/**
 * The Weighing (the Ziggurat's rule): the stat with the most points, if one
 * has more than every other, and every stat that shares the fewest. An even
 * split tips nothing; leaning on one stat means giving another up, since
 * spreading the rest evenly only weighs them all down.
 */
export function weighedStats(points: Record<StatId, number>): { heavy: StatId | null; light: StatId[] } {
  const most = Math.max(...STAT_IDS.map((s) => points[s]));
  const least = Math.min(...STAT_IDS.map((s) => points[s]));
  if (most === least) return { heavy: null, light: [] };
  const top = STAT_IDS.filter((s) => points[s] === most);
  return { heavy: top.length === 1 ? top[0] : null, light: STAT_IDS.filter((s) => points[s] === least) };
}

/** The climber's stats, with what is worn; `rule` is the tower's, for rules that change stats (the Weighing). */
export function heroStats(c: Character, rule?: TowerRule): HeroStats {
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
  // The Weighing: the heaviest stat counts more and the lightest less, items and all.
  const weigh = (stat: StatId) => {
    if (rule !== 'weighing') return 1;
    const w = weighedStats(c.points);
    return w.heavy === stat ? 1 + WEIGH : w.light.includes(stat) ? 1 - WEIGH : 1;
  };
  health *= keep('health') * weigh('health');
  armor *= keep('armor') * weigh('armor');
  power *= keep('power') * weigh('power');
  speed *= keep('speed') * weigh('speed');
  // Quickened Ink works like the orb's haste, and shares its cap.
  if (uses(c, 'quicken')) fx.haste += skillNumbers().quicken;
  // Wildfire's crit chance is counted with the rest.
  if (uses(c, 'wildfire')) crit += skillNumbers().wildfireCrit;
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
  };
}

/** How many hits apart Cleave swings, with what is worn. */
export function cleaveEvery(stats: HeroStats): number {
  return Math.max(2, SKILLS.cleave.nth! - stats.fx.cleaveFaster);
}

/** How many hits apart a skill that fires every so many hits fires, with what is worn. */
export function skillEvery(stats: HeroStats, skillId: string): number {
  return skillId === 'cleave' ? cleaveEvery(stats) : (SKILLS[skillId].nth ?? 0);
}

/** A timed skill's cooldown in seconds, with speed, what is worn and the tree. */
export function skillCooldown(stats: HeroStats, skillId: string): number {
  const base = SKILLS[skillId].cooldown ?? 0;
  return (base * (1 - stats.fx.haste)) / Math.max(0.1, stats.tempo);
}

/* ------------------------------------------------------------------ */
/* Skills and the skill tree                                           */
/* ------------------------------------------------------------------ */

/**
 * The numbers each skill works with. Everything that fights, describes or
 * rates a skill reads them from here, so retuning a skill is one line.
 */
export function skillNumbers() {
  return {
    cleave: 2.6,
    bash: 1.4,
    bashStun: 1.5,
    ironwill: 0.6,
    /** Iron Will's armor bonus holds below this share of health. */
    ironwillBelow: 0.5,
    /** Against an Iron Will knight's armor, no hit counts as bigger than this many usual hits. */
    ironwillMaxHit: 1.25,
    /** Share of poison an Iron Will knight shrugs off. */
    ironwillVenom: 0.5,
    secondwind: 0.35,
    /** Second Wind fires below this share of health. */
    secondwindBelow: 0.35,
    /**
     * Share of Second Wind's cooldown that each full health's worth of hits takes off it.
     * Its slow clock alone suits long fights against slow hitters; this lets it keep pace
     * with fast, hard ones (Spire Serpents) too.
     */
    secondwindRecharge: 1.5,
    rendCut: 1.5,
    rendOpen: 0.35,
    rendTime: 4,
    warcry: 0.4,
    warcryTime: 8,
    executeBelow: 0.5,
    execute: 0.7,
    riposteChance: 0.25,
    riposteSoften: 0.5,
    riposte: 1.8,
    laststand: 0.35,
    unbroken: 0.02,
    /** Unbroken mends below this share of health. */
    unbrokenBelow: 0.5,
    ember: 2.2,
    ward: 0.16,
    /** Share of poison Ward Page turns aside. */
    wardVenom: 0.5,
    frost: 1.6,
    frostSlow: 0.5,
    /** Seconds Frost Script's slow lasts. */
    frostTime: 4,
    siphon: 0.05,
    storm: 1.9,
    meteor: 6,
    wildfireCrit: 12,
    wildfire: 0.6,
    tomb: 2.2,
    tombStun: 2.75,
    mirror: 4,
    mirrorWard: 0.2,
    lifebind: 0.3,
    lifebindHeal: 0.25,
    quicken: 0.25,
  };
}

const ordinal = (n: number) => `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** A share of health as words: "half" for one half, a percentage otherwise. */
const share = (x: number) => (x === 0.5 ? 'half' : pct(x));
const sec = (x: number) => `${Math.round(x * 10) / 10}s`;

/** A skill's description with speed and worn items counted in. */
export function skillText(c: Character, skillId: string, stats: HeroStats = heroStats(c), heft = HIT_SIZE): string {
  const n = skillNumbers();
  const cd = sec(skillCooldown(stats, skillId));
  const id = skillId as SkillId;
  switch (id) {
    case 'cleave':
      return `Every ${ordinal(cleaveEvery(stats))} hit swings wide for ${pct(n.cleave)} power.`;
    case 'bash':
      return `Every ${cd}: hit for ${pct(n.bash)} power, stun the enemy for ${sec(n.bashStun)} and knock the fury out of it: the fight's clock starts over.`;
    case 'ironwill':
      return `Your armor holds against big hits: it blocks at least ${pct(blockShare(stats.armor, heft * n.ironwillMaxHit))} of every hit, however big. Poison hurts you ${pct(n.ironwillVenom)} less. While below ${share(n.ironwillBelow)} health, your armor counts ${pct(n.ironwill)} higher.`;
    case 'secondwind':
      return `When below ${pct(n.secondwindBelow)} health, heal ${pct(n.secondwind)} of your health. Comes back after ${cd}, or sooner as you are hurt: hits that take ${pct(1 / n.secondwindRecharge)} of your health in all bring it back at once.`;
    case 'bulwark':
      return `Every ${cd}, raise your shield to block the next hit completely.`;
    case 'rend':
      return `Every ${cd}: cut for ${pct(n.rendCut)} power and leave the wound open: the enemy takes ${pct(n.rendOpen)} more damage for ${sec(n.rendTime)}.`;
    case 'executioner':
      return `Your hits deal ${pct(n.execute)} more damage to enemies below ${pct(n.executeBelow)} health.`;
    case 'riposte':
      return `${pct(n.riposteChance)} of enemy hits are parried: you take ${pct(n.riposteSoften)} less from them and strike back for ${pct(n.riposte)} power.`;
    case 'laststand':
      return `Once per floor, a blow that would fell you leaves you standing with ${pct(n.laststand)} of your health.`;
    case 'unbroken':
      return `While below ${share(n.unbrokenBelow)} health, regain ${Math.round(n.unbroken * 1000) / 10}% of your health every second.`;
    case 'wildfire':
      return `+${n.wildfireCrit}% crit chance, and crits set the enemy burning for another ${pct(n.wildfire)} of their damage over 3s. Burning ignores armor.`;
    case 'mirror':
      return `Enter every room behind a ward worth ${pct(n.mirrorWard)} of your health. Whenever one of your wards breaks, it bursts against the attacker for ${pct(n.mirror)} power.`;
    case 'quicken':
      return `All your skill cooldowns are ${pct(n.quicken)} shorter.`;
    case 'lifebind':
      return `Healing you receive is ${pct(n.lifebindHeal)} stronger, and healing past full health becomes a ward of up to ${pct(n.lifebind)} of your health.`;
    case 'warcry':
      return `Every ${cd}: a roar that makes the enemy deal ${pct(n.warcry)} less damage for ${sec(n.warcryTime)}.`;
    case 'ember':
      return `Every ${cd}: burn the enemy for ${pct(n.ember)} power.`;
    case 'ward':
      return `Every ${cd}: a ward absorbs damage equal to ${pct(n.ward)} of your health. Poison hurts you ${pct(n.wardVenom)} less, and a ward soaks up the rest while it holds.`;
    case 'frost':
      return `Every ${cd}: hit for ${pct(n.frost)} power and slow the enemy by ${pct(n.frostSlow)} for ${sec(n.frostTime)}.`;
    case 'siphon':
      return `Heal for ${Math.round(n.siphon * 1000) / 10}% of all damage you deal.`;
    case 'storm':
      return `Every ${ordinal(SKILLS.storm.nth!)} hit echoes for another ${pct(n.storm)} power.`;
    case 'meteor':
      return `Every ${cd}: call down a falling star for ${pct(n.meteor)} power.`;
    case 'tomb':
      return `Every ${cd}: freeze the enemy solid for ${sec(n.tombStun)} and hit for ${pct(n.tomb)} power.`;
    default:
      // Every skill needs a case above: a new one left out does not compile.
      return unhandled(id, '');
  }
}

/** Whether a climber uses a skill. Takes a `SkillId`, so a misspelt skill does not compile. */
export function uses(c: Pick<Character, 'skills'>, id: SkillId): boolean {
  return c.skills.includes(id);
}

/**
 * The default of a switch that must name every case. A case left out makes
 * the value reaching here something other than `never`, which does not
 * compile; at run time (a save naming a skill this code does not know) the
 * fallback is used.
 */
function unhandled<T>(_value: never, fallback: T): T {
  return fallback;
}

/** Whether a character can use a skill: its row of the tree is open at their level. */
export function skillKnown(c: Character, skillId: string): boolean {
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId) return false;
  return c.level >= skillLevel(skillId);
}

/**
 * A list of skills made fit to use: only skills of the class whose row is
 * open, at most one per row (the first listed wins), the class's own skill
 * always in, in tree order.
 */
export function tidySkills(classId: ClassId, level: number, skills: readonly string[]): string[] {
  const rows = SKILL_ROWS[classId];
  const picked: (string | undefined)[] = rows.map((r) => (r.skills.length === 1 ? r.skills[0] : undefined));
  for (const id of skills) {
    const row = SKILLS[id]?.classId === classId ? rowOf(id) : -1;
    if (row >= 0 && level >= rows[row].level && !picked[row]) picked[row] = id;
  }
  return picked.filter((id): id is string => !!id);
}

/** The skill chosen in a row, if any. */
export function chosenIn(c: { classId: ClassId; skills: readonly string[] }, row: number): string | undefined {
  return SKILL_ROWS[c.classId][row].skills.find((id) => c.skills.includes(id));
}

/** Rows that are open but have nothing chosen in them yet. */
export function unchosenRows(c: Character): number[] {
  const rows: number[] = [];
  for (let i = 0; i < rowsOpen(c.classId, c.level); i++) if (!chosenIn(c, i)) rows.push(i);
  return rows;
}

/** Why a skill cannot be chosen, in words for the player, or null if it can (or already is). */
export function chooseProblem(c: Character, skillId: string): string | null {
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId) return 'That is not in your tree.';
  if (!skillKnown(c, skillId)) return `Opens at level ${skillLevel(skillId)}.`;
  const chosen = chosenIn(c, rowOf(skillId));
  if (chosen && chosen !== skillId) return `You chose ${SKILLS[chosen].name} in this row. Reset the tree to choose again.`;
  return null;
}

/** Use a skill in a row that has nothing chosen yet. It stays until the tree is reset. */
export function chooseSkill(g: Game, skillId: string): boolean {
  const c = hero(g);
  if (chooseProblem(c, skillId)) return false;
  c.skills = tidySkills(c.classId, c.level, [...c.skills, skillId]);
  clampHp(g);
  return true;
}

/** Gold the next tree reset costs. */
export function resetCost(c: Character): number {
  return treeResetCost(c.level, c.treeResets);
}

/** Why the tree cannot be reset right now, in words for the player, or null if it can. */
export function resetProblem(g: Game): string | null {
  const c = hero(g);
  if (c.skills.length <= 1) return 'Nothing is chosen in the tree yet.';
  const cost = resetCost(c);
  if (g.save.gold < cost) return `A reset costs ${cost.toLocaleString('en-US')} gold. You have ${g.save.gold.toLocaleString('en-US')}.`;
  return null;
}

/**
 * Empty every row of the tree for gold, to choose again. The class's own
 * skill stays. Each reset doubles the price of the next.
 */
export function resetTree(g: Game): boolean {
  if (resetProblem(g)) return false;
  const c = hero(g);
  g.save.gold -= resetCost(c);
  c.treeResets++;
  c.skills = tidySkills(c.classId, c.level, []);
  if (g.run) g.run.bulwark = false;
  clampHp(g);
  return true;
}

/** All the XP it took to reach a level and progress. */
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
    skills: tidySkills(classId, 1, []),
    equipment: {},
    treeResets: 0,
  };
}

/** The save format this code writes. Raise it (and `Save['version']`) with every migration. */
export const SAVE_VERSION = 7;

export function newSave(seed = 12345): Save {
  const save: Save = {
    version: SAVE_VERSION,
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
    climbs: [],
  };
  for (const id of TOWER_ORDER) save.towers[id] = { best: 0, cleared: false, lastDeath: null };
  for (const id of CLASS_IDS) save.chars[id] = newCharacter(id);
  return save;
}

/** XP from one level to the next before version 5, when levels came about 2.5 times as often. */
function oldXpToNext(level: number): number {
  return Math.round(30 * Math.pow(level, 1.62));
}

/**
 * Version 5 made levels slower and their points fewer and bigger. A climber
 * keeps every XP they earned and is levelled again on the new curve; their
 * points shrink to the new budget (`shrinkPoints`). Skills whose row the new
 * level has not opened are put down when the skills are tidied.
 */
function slowLevels(c: Character) {
  let xp = c.xp;
  for (let l = 1; l < c.level; l++) xp += oldXpToNext(l);
  const oldBudget = (c.level - 1) * 4;
  c.level = 1;
  while (xp >= xpToNext(c.level)) xp -= xpToNext(c.level++);
  c.xp = xp;
  shrinkPoints(c, oldBudget);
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

/** A plain object (not null, not an array), keeping what the caller already knew of its type. */
function isObject<T>(x: T): x is Exclude<T, null | undefined> & object {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** A whole number of at least `min`, or `min` for anything else. */
function count(x: unknown, min: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.floor(x)) : min;
}

/** Put right the numbers of a saved climber that a broken save could hold, before the migration steps read them. */
function repairCharacter(c: Partial<Character>, classId: ClassId): Character {
  c.classId = classId;
  if (typeof c.name !== 'string') c.name = CLASSES[classId].heroName;
  c.level = count(c.level, 1);
  c.xp = count(c.xp, 0);
  const points = (isObject(c.points) ? c.points : {}) as Partial<Record<StatId, unknown>>;
  c.points = { health: count(points.health, 0), armor: count(points.armor, 0), power: count(points.power, 0), speed: count(points.speed, 0) };
  if (!isObject(c.equipment)) c.equipment = {};
  return c as Character;
}

/** Bring an older save up to the current shape. Returns null if it cannot be used. */
export function migrateSave(raw: unknown): Save | null {
  const save = raw as Omit<Save, 'version'> & { version: number; backpack?: unknown };
  if (!save || typeof save !== 'object') return null;
  if (typeof save.version !== 'number' || save.version < 1 || save.version > SAVE_VERSION || !Number.isInteger(save.version)) return null;
  if (!isObject(save.chars) || !isObject(save.towers)) return null;
  // Keep the climbers of the classes this code knows, each under its own class.
  const chars: Partial<Record<ClassId, Character>> = {};
  for (const id of CLASS_IDS) {
    const c = (save.chars as Record<string, unknown>)[id];
    if (isObject(c)) chars[id] = repairCharacter(c as Partial<Character>, id);
  }
  save.chars = chars as Record<ClassId, Character>;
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
    // Versions 5 and 6 made levels slower and points fewer and bigger.
    if (save.version < 5) slowLevels(c);
    else if (save.version < 6) shrinkPoints(c, (c.level - 1) * 3);
    // More points than the level gives (a broken save) shrink to fit, keeping the build's shape.
    if (unspentPoints(c) < 0) shrinkPoints(c, STAT_IDS.reduce((n, stat) => n + c.points[stat], 0));
    // The skill tree used to be minor upgrades bought with XP and skills unlocked with skill
    // points, on top of skill slots. Now it is rows of skills: keep what was in use where it fits.
    const old = c as Partial<Character> & { tree?: unknown; treeXp?: unknown };
    delete old.tree;
    delete old.treeXp;
    c.skills = tidySkills(c.classId, c.level, Array.isArray(c.skills) ? c.skills : []);
    if (typeof c.treeResets !== 'number') c.treeResets = 0;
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
  if (!Number.isFinite(save.gold) || save.gold < 0) save.gold = 0;
  // A class added since the save was made starts with a new climber.
  for (const id of CLASS_IDS) save.chars[id] ??= newCharacter(id);
  if (typeof save.nextItemId !== 'number') save.nextItemId = 1;
  save.nextItemId = Math.max(save.nextItemId, ...collection.map((i) => i.id + 1), ...save.shop.map((i) => i.id + 1));
  for (const id of TOWER_ORDER) {
    const t = save.towers[id] as Partial<TowerProgress> | undefined;
    save.towers[id] = isObject(t) ? { best: count(t.best, 0), cleared: t.cleared === true, lastDeath: isObject(t.lastDeath) ? t.lastDeath : null } : { best: 0, cleared: false, lastDeath: null };
  }
  if (!TOWERS[save.towerId]) save.towerId = TOWER_ORDER[0];
  if (save.classId !== null && !CLASSES[save.classId]) save.classId = null;
  if (![1, 2, 4].includes(save.speed)) save.speed = 1;
  // Version 7 started keeping the last climbs for the progress chart; earlier climbs were never written down.
  save.climbs = Array.isArray(save.climbs) ? save.climbs.filter(isClimbRecord) : [];
  save.version = SAVE_VERSION;
  return save as Save;
}

export function newGame(seed?: number): Game {
  return { save: newSave(seed), run: null };
}

export function hero(g: Game): Character {
  return g.save.chars[g.save.classId ?? CLASS_IDS[0]];
}

/* ------------------------------------------------------------------ */
/* Climb history (the progress chart)                                  */
/* ------------------------------------------------------------------ */

/** How many climbs `save.climbs` keeps for each class in each tower. */
export const CLIMBS_KEPT = 200;

function isClimbRecord(r: unknown): r is ClimbRecord {
  if (!isObject(r)) return false;
  const c = r as Partial<ClimbRecord>;
  return (
    typeof c.n === 'number' &&
    typeof c.towerId === 'string' &&
    !!TOWERS[c.towerId] &&
    CLASS_IDS.includes(c.classId as ClassId) &&
    typeof c.level === 'number' &&
    typeof c.depth === 'number' &&
    Number.isFinite(c.depth) &&
    typeof c.floor === 'number' &&
    typeof c.time === 'number' &&
    typeof c.gold === 'number' &&
    typeof c.xp === 'number'
  );
}

/** Note a climb that just ended, dropping the oldest of its class and tower past `CLIMBS_KEPT`. */
export function recordClimb(save: Save, record: ClimbRecord) {
  save.climbs.push(record);
  const same = save.climbs.filter((r) => r.classId === record.classId && r.towerId === record.towerId);
  if (same.length > CLIMBS_KEPT) {
    const drop = new Set(same.slice(0, same.length - CLIMBS_KEPT));
    save.climbs = save.climbs.filter((r) => !drop.has(r));
  }
}

/** The climbs a class made in a tower, oldest first. */
export function climbsOf(save: Save, classId: ClassId, towerId: string): ClimbRecord[] {
  return save.climbs.filter((r) => r.classId === classId && r.towerId === towerId);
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

function pushAct(run: Run, kind: ActKind, echo = false) {
  run.acts.push(echo ? { id: ++run.actSeq, kind, at: run.time, echo } : { id: ++run.actSeq, kind, at: run.time });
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

/** The rule of the tower the climber is at, if it has one. */
export function ruleHere(g: Game): TowerRule | undefined {
  return currentTower(g).rule;
}

/** The climber's stats in the tower they are at: what combat uses, with the tower's rule counted in. */
export function statsAt(g: Game): HeroStats {
  return heroStats(hero(g), ruleHere(g));
}

function ruleOf(run: Run): TowerRule | undefined {
  return TOWERS[run.towerId]?.rule;
}

/** How big the usual hit counts against armor where the climber is now (at the gate: the tower's first floor). */
export function hitHere(g: Game): number {
  return hitSize(floorDepth(currentTower(g), (g.run?.floor ?? 0) + 1));
}

/** A tower opens once the tower before it has been cleared. */
export function towerOpen(g: Game, towerId: string): boolean {
  const tower = TOWERS[towerId];
  if (!tower) return false;
  return !tower.requires || !!g.save.towers[tower.requires]?.cleared;
}

/** Build an enemy for a depth (difficulty counted across towers). */
function spawnEnemy(g: Game, depth: number, steps: number, type: string, elite: boolean): Enemy {
  const def = ENEMIES[type];
  const boss = !!def.boss;
  const hpBase = FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, steps);
  const powBase = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, steps);
  // Each enemy rolls its own health and power, so no two climbs meet the same tower.
  const maxHp = Math.max(1, Math.round(hpBase * def.hp * (elite ? eliteHp(depth) : 1) * spread(g, ENEMY_HP_SPREAD)));
  // Rewards keep growing at the full rate, so deeper floors pay off more than they cost.
  const xp = FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, rewardSteps(depth)) * def.xp * (elite ? 3 : 1);
  const gold = FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, rewardSteps(depth)) * (0.8 + rand(g) * 0.4) * (elite ? 4 : boss ? 15 : 1);
  return {
    type,
    name: elite ? `Elite ${def.name}` : def.name,
    elite,
    boss,
    hp: maxHp,
    maxHp,
    power: powBase * def.power * (elite ? ELITE_POWER : 1) * spread(g, ENEMY_POWER_SPREAD),
    scale: powBase * USUAL_HIT,
    heft: hitSize(depth),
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
  const steps = enemySteps(tower, run.floor + 1);
  const normal = () => spawnEnemy(g, depth, steps, pick(g, pool), false);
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
      return [normal(), spawnEnemy(g, depth, steps, pick(g, pool), true)];
    case 'boss':
      return [spawnEnemy(g, depth, steps, tower.boss, false)];
  }
}

function freshRun(g: Game, towerId: string, result: RunResult | null): Run {
  const stats = statsAt(g);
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
  const classId = g.save.classId ?? CLASS_IDS[0];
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

/** One step of tempering: a better quality, or the next rarity up. */
export type TemperStep = { kind: 'quality'; bonus: number } | { kind: 'rarity'; rarity: Rarity };

/** What tempering an item would do next, or null if gold cannot take it further. */
export function temperStep(item: Item): TemperStep | null {
  if (QUALITY_RARITIES.includes(item.rarity)) {
    const bonus = item.quality?.bonus ?? 0;
    if (bonus < QUALITY_MAX - 1e-9) return { kind: 'quality', bonus: Math.min(QUALITY_MAX, Math.round((bonus + QUALITY_STEP) * 100) / 100) };
  }
  const at = RARITIES.indexOf(item.rarity);
  return at < RARITIES.indexOf(TEMPER_MAX) ? { kind: 'rarity', rarity: RARITIES[at + 1] } : null;
}

/** What the next step of tempering an item costs, or null if it cannot be tempered. */
export function temperPrice(item: Item): number | null {
  const step = temperStep(item);
  if (!step) return null;
  const cost = step.kind === 'quality' ? QUALITY_STEP_COST[item.rarity] : TEMPER_COST[step.rarity];
  return Math.round(ITEM_PRICE * TIER_GOLD[tierIndex(item)] * (cost ?? 0));
}

/**
 * The item one step on. A quality it has stays through a rarity step; an
 * item reaching a rarity with quality gets the least of it, on its first
 * stat, so tempering never rolls dice.
 */
export function tempered(item: Item): Item {
  const step = temperStep(item);
  if (!step) return { ...item };
  if (step.kind === 'quality') {
    const stat = item.quality?.stat ?? BONUS_STATS.find((s) => ITEM_KINDS[item.base].stats[s] !== undefined)!;
    return { ...item, quality: { stat, bonus: step.bonus } };
  }
  const out: Item = { ...item, rarity: step.rarity };
  if (!out.quality && QUALITY_RARITIES.includes(step.rarity)) {
    const stat = BONUS_STATS.find((s) => ITEM_KINDS[item.base].stats[s] !== undefined)!;
    out.quality = { stat, bonus: QUALITY_MIN };
  }
  return out;
}

/** Why an item in the collection cannot be tempered now, in words for the player, or null if it can. */
export function temperProblem(g: Game, itemId: number): string | null {
  const item = g.save.collection.find((i) => i.id === itemId);
  if (!item) return 'Only items in your collection can be tempered.';
  const price = temperPrice(item);
  if (price === null) return `Gold takes an item up to ${TEMPER_MAX} at the best quality. Rarer has to be found.`;
  if (!shopOpen(g)) return 'Tempering is done at the gate, while the shop is open.';
  if (g.save.gold < price) return `It costs ${price.toLocaleString('en')} gold; you have ${Math.floor(g.save.gold).toLocaleString('en')}.`;
  return null;
}

/** Temper an item in the collection one step on for gold. Worn copies follow it. Returns the item as stored. */
export function temperItem(g: Game, itemId: number): Item | null {
  if (temperProblem(g, itemId)) return null;
  const item = g.save.collection.find((i) => i.id === itemId)!;
  g.save.gold -= temperPrice(item)!;
  return storeItem(g, tempered(item));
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
  run.hp = statsAt(g).maxHp;
  run.result = null;
  run.beatenBefore = floorsBeaten(g, run.towerId);
  setPhase(run, 'intro', T_INTRO);
  pushLog(run, `${hero(g).name} steps through the gate.`);
}

/** Give the player more time at the gate (called when they are busy shopping or building). */
export function touchGate(g: Game) {
  if (g.run && g.run.phase === 'gate') g.run.timer = T_GATE;
}

/** Rooms in a tower, bottom to top. */
export function totalRooms(towerId: string): number {
  return TOWERS[towerId].floors.reduce((n, f) => n + f.rooms.length, 0);
}

function roomsBefore(towerId: string, floor: number, room: number): number {
  const floors = TOWERS[towerId].floors;
  let n = room;
  for (let f = 0; f < floor; f++) n += floors[f].rooms.length;
  return n;
}

/** How deep the run stands right now, in rooms: those behind it, and the share of this one beaten. */
export function runDepth(g: Game): number {
  const run = g.run!;
  const e = run.enemy;
  const beaten = run.roomIndex + (e ? 1 - Math.max(0, e.hp) / e.maxHp : 0);
  // Stay just short of the next room: the climber did not get there.
  const roomDone = run.roomTotal > 0 ? Math.min(0.99, Math.max(0, beaten / run.roomTotal)) : 0;
  return roomsBefore(run.towerId, run.floor, run.room) + roomDone;
}

/** End the climb, pay the floor reward and return to the gate. */
function finishRun(g: Game, outcome: Outcome) {
  const run = g.run;
  if (!run) return;
  const floor = run.floor + 1;
  const reward = Math.round(climbReward(TOWERS[run.towerId], floor, outcome) * (1 + statsAt(g).fx.goldFind));
  g.save.gold += reward;
  const progress = g.save.towers[run.towerId];
  progress.best = Math.max(progress.best, floor);
  const result: RunResult = {
    outcome,
    runNumber: g.save.runCount,
    floor,
    roomName: currentRoom(run).name,
    depth: outcome === 'cleared' ? totalRooms(run.towerId) : runDepth(g),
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
  const stats = statsAt(g);
  // The Ward Codex and Mirror Page put up a ward as the room begins.
  const roomWard = stats.fx.roomWard + (uses(hero(g), 'mirror') ? skillNumbers().mirrorWard : 0);
  if (roomWard > 0) run.ward = Math.max(run.ward, Math.round(stats.maxHp * roomWard));
  pushLog(run, `Floor ${run.floor + 1} · ${room.name}.`);
}

function roomCleared(g: Game, run: Run, heal: boolean) {
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  if (heal) {
    const stats = statsAt(g);
    healHero(g, run, stats, Math.round(stats.maxHp * ROOM_HEAL));
  }
  run.enemy = null;
  run.echoes = [];
  run.glassGuard = false;
  if (run.room < floor.rooms.length - 1) setPhase(run, 'walk', T_WALK);
  else if (run.floor < tower.floors.length - 1) setPhase(run, 'climb', T_CLIMB);
  else {
    const progress = g.save.towers[run.towerId];
    const first = !progress.cleared;
    progress.cleared = true;
    progress.best = tower.floors.length;
    setPhase(run, 'victory', T_VICTORY);
    pushLog(run, `${tower.name} is cleared!`, 'gold');
    // A first clear takes one doubling off the price of a tree reset.
    const c = hero(g);
    if (first && c.treeResets > 0) {
      c.treeResets--;
      pushLog(run, `Tree resets are cheaper again: the next costs ${resetCost(c).toLocaleString('en-US')} gold.`, 'gold');
    }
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
  run.xp += amount;
  while (c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level);
    const before = statsAt(g).maxHp;
    c.level++;
    run.hp += statsAt(g).maxHp - before;
    run.leveledAt = run.time;
    pushLog(run, `Level ${c.level}! ${pointsText(POINTS_PER_LEVEL)} to spend.`, 'good');
    const row = SKILL_ROWS[c.classId].find((r) => r.level === c.level);
    if (row) pushLog(run, `A new row in the skill tree: choose ${row.skills.map((id) => SKILLS[id].name).join(' or ')}.`, 'good');
  }
}

/* ------------------------------------------------------------------ */
/* Combat                                                              */
/* ------------------------------------------------------------------ */

/** Heal the climber. With Lifebind, what would go past full health becomes a ward instead. */
function healHero(g: Game, run: Run, stats: HeroStats, amount: number) {
  const bind = uses(hero(g), 'lifebind');
  const n = skillNumbers();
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
  const n = skillNumbers();
  const crit = rand(g) * 100 < stats.crit;
  // Fury: the less health is left, the harder the hit.
  const fury = 1 + stats.fx.fury * (1 - Math.min(1, Math.max(0, run.hp / stats.maxHp)));
  const execute = uses(c, 'executioner') && e.hp < e.maxHp * n.executeBelow ? 1 + n.execute : 1;
  const open = e.open > 0 ? 1 + n.rendOpen : 1;
  const raw = stats.power * fury * execute * open * mult * (crit ? 2 + stats.fx.critDamage : 1) * spread(g, HIT_SPREAD);
  const dmg = Math.max(1, Math.round(raw * (1 - blockShare(e.armor, raw))));
  e.hp -= dmg;
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', crit ? 'crit' : label ? 'big' : 'dmg', crit ? `${dmg}!` : `${dmg}`);
  if (label) pushLog(run, `${label} hits ${e.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
  const leech = (uses(c, 'siphon') ? n.siphon : 0) + stats.fx.leech;
  if (leech > 0) healHero(g, run, stats, Math.max(1, Math.round(dmg * leech)));
  if (crit && e.hp > 0 && uses(c, 'wildfire')) addBurn(run, e, dmg * n.wildfire, 3);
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

/**
 * The Beacon's rule: the sea mends an enemy, unless it is seared, burning or
 * wounded. What it regains shows as one number a second.
 */
function mend(run: Run, e: Enemy, dt: number) {
  if (e.hp >= e.maxHp || e.burn || e.open > 0 || (e.sear ?? 0) > 0) return;
  const gain = Math.min(e.maxHp - e.hp, e.maxHp * MEND_RATE * (e.boss ? 0.5 : 1) * dt);
  e.hp += gain;
  e.mended = (e.mended ?? 0) + gain;
  if (Math.floor(run.time) !== Math.floor(run.time - dt) && e.mended >= 1) {
    pushFx(run, 'enemy', 'heal', `+${Math.round(e.mended)}`);
    e.mended = 0;
  }
}

/** The enemy in front burns, and its wounds close. Returns true if the burning finished it. */
function tickEnemy(g: Game, run: Run, dt: number): boolean {
  const e = run.enemy;
  if (!e) return false;
  if (e.open > 0) e.open -= dt;
  if ((e.sear ?? 0) > 0) e.sear! -= dt;
  if (ruleOf(run) === 'mending') mend(run, e, dt);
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
  if (run.lastStand || !uses(hero(g), 'laststand')) return false;
  run.lastStand = true;
  run.hp = Math.round(stats.maxHp * skillNumbers().laststand);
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
  const gold = Math.round(e.gold * (1 + statsAt(g).fx.goldFind));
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
  const n = skillNumbers();
  if (run.bulwark) {
    run.bulwark = false;
    run.cds.bulwark = skillCooldown(stats, 'bulwark');
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Bulwark');
    pushLog(run, `Bulwark turns aside ${e.name}'s blow.`);
    echoLater(run, 'bulwark');
    return;
  }
  if (stats.fx.avoid > 0 && rand(g) < stats.fx.avoid) {
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Avoided');
    return;
  }
  // Riposte: some blows are parried, softening them and opening the attacker to a counter.
  const parried = uses(c, 'riposte') && rand(g) < n.riposteChance;
  let armor = stats.armor;
  if (uses(c, 'ironwill') && run.hp < stats.maxHp * n.ironwillBelow) armor *= 1 + n.ironwill;
  const heavy = rand(g) * 100 < ENEMY_HEAVY_CHANCE;
  // Fury: the longer the fight has lasted, the harder the enemy hits.
  const fury = furyOf(e.age ?? 0);
  const raw = Math.round(e.power * fury * spread(g, HIT_SPREAD) * (heavy ? ENEMY_HEAVY_MULT : 1) * (e.weak > 0 ? 1 - n.warcry : 1) * (parried ? 1 - n.riposteSoften : 1));
  // Armor weighs each hit against the usual one at this depth: small bites are mostly stopped, big slams mostly not.
  // Fury is left out, so armor keeps its grip as a fight drags on.
  const heft = e.heft ?? HIT_SIZE;
  let size = (heft * raw) / fury / (e.scale ?? e.power);
  // Iron Will: the knight's armor holds against big hits.
  if (uses(c, 'ironwill')) size = Math.min(size, heft * n.ironwillMaxHit);
  let taken = Math.max(1, Math.round(raw * (1 - blockShare(armor, size))));
  if (run.glassGuard) {
    run.glassGuard = false;
    taken = Math.max(1, Math.round(taken / 2));
    pushFx(run, 'hero', 'block', 'Glass');
  }
  const blocked = Math.max(0, raw - taken);
  let broke = false;
  if (run.ward > 0) {
    // Poison wears a ward down by fractions; a blow takes whole points, so what gets through stays whole.
    const absorbed = Math.min(Math.ceil(run.ward), taken);
    run.ward = Math.max(0, run.ward - absorbed);
    taken -= absorbed;
    broke = absorbed > 0 && run.ward <= 0;
    if (taken === 0) {
      pushFx(run, 'hero', 'ward', 'Warded');
      if (broke) mirrorBurst(g, run, stats);
      return;
    }
  }
  run.hp -= taken;
  // Second Wind comes back faster the harder the climber is pressed.
  if (c.skills.includes('secondwind') && run.cds.secondwind) {
    run.cds.secondwind = Math.max(0, run.cds.secondwind - n.secondwindRecharge * skillCooldown(stats, 'secondwind') * (taken / stats.maxHp));
  }
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked };
  pushFx(run, 'hero', 'hurt', heavy ? `${taken}!` : `${taken}`);
  if (heavy) pushLog(run, `${e.name} lands a heavy blow for ${taken}.`, 'bad');
  if (parried) pushFx(run, 'hero', 'block', 'Parried');
  else if (blocked > 0) pushFx(run, 'hero', 'block', `Blocked ${blocked}`);
  const stacking = ruleOf(run) === 'stacking';
  // In the Fangs a parried bite leaves no poison (dodged, blocked and warded ones never do).
  if (e.venom && !(stacking && parried)) {
    // Poison ignores armor. Each bite refreshes it, or in the Fangs adds a stack of its own.
    const dps = Math.max(1, Math.round(e.power * VENOM_SHARE));
    if (!run.poison) pushFx(run, 'hero', 'poison', 'Poisoned');
    if (stacking) {
      const stacks = run.poison ? [...(run.poison.stacks ?? [{ dps: run.poison.dps, time: run.poison.time }])] : [];
      if (stacks.length >= VENOM_STACKS) {
        stacks.sort((a, b) => a.time - b.time);
        stacks.shift();
      } else if (stacks.length > 0) pushFx(run, 'hero', 'poison', `Poison x${stacks.length + 1}`);
      stacks.push({ dps, time: VENOM_TIME });
      run.poison = { dps: stacks.reduce((t, x) => t + x.dps, 0), time: Math.max(...stacks.map((x) => x.time)), from: e.name, fromType: e.type, stacks };
    } else run.poison = { dps: Math.max(dps, run.poison?.dps ?? 0), time: VENOM_TIME, from: e.name, fromType: e.type };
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
  if (!run.enemy || run.phase !== 'fight' || !uses(hero(g), 'mirror')) return;
  heroDeals(g, run, stats, skillNumbers().mirror, 'Mirror Page');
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
  const c = hero(g);
  const n = skillNumbers();
  const will = uses(c, 'ironwill') ? 1 - n.ironwillVenom : 1;
  const warded = uses(c, 'ward') ? 1 - n.wardVenom : 1;
  let hurt = p.dps * (1 - stats.fx.antivenom) * will * warded * dt;
  // Ward Page: what poison is left is soaked up by a ward while one holds.
  if (run.ward > 0 && uses(c, 'ward')) {
    const soaked = Math.min(run.ward, hurt);
    run.ward -= soaked;
    hurt -= soaked;
    if (run.ward <= 0) {
      run.ward = 0;
      mirrorBurst(g, run, stats);
    }
  }
  run.hp -= hurt;
  p.time -= dt;
  if (p.stacks) {
    // Each stacked poison runs its own course.
    for (const x of p.stacks) x.time -= dt;
    p.stacks = p.stacks.filter((x) => x.time > 0);
    p.dps = p.stacks.reduce((t, x) => t + x.dps, 0);
    p.time = p.stacks.length ? Math.max(...p.stacks.map((x) => x.time)) : 0;
  }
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
    const n = skillNumbers();
    const seq = run.actSeq;
    const fired = id as CooldownSkillId;
    switch (fired) {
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
        // Seared: the Beacon's mending holds off for a while.
        run.enemy.sear = SEAR_TIME;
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
        run.enemy.slow = n.frostTime;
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
        if (run.hp < stats.maxHp * n.secondwindBelow) {
          run.cds[id] = full;
          const heal = Math.round(stats.maxHp * n.secondwind);
          healHero(g, run, stats, heal);
          pushAct(run, 'secondwind');
          pushFx(run, 'hero', 'heal', `+${heal}`);
          pushLog(run, `Second Wind restores ${heal} health.`, 'good');
        }
        break;
      case 'bulwark':
        // Raising the shield does not echo; the block it makes does (in enemyHits).
        if (!run.bulwark) {
          run.bulwark = true;
          pushAct(run, 'bulwark');
        }
        break;
      default:
        // Every cooldown skill needs a case above, or it would count down and never fire.
        unhandled(fired, undefined);
    }
    // Anything that fired echoes in the Needle.
    if (run.actSeq !== seq && id !== 'bulwark') echoLater(run, id);
  }
}

/** The Needle's rule: a skill that fired echoes a moment later. */
function echoLater(run: Run, skill: string) {
  if (ruleOf(run) !== 'echoes') return;
  (run.echoes ??= []).push({ skill, at: run.time + ECHO_DELAY });
}

/** Echoes that are due land at half strength: half the damage, stun, slow, ward or heal. */
function landEchoes(g: Game, run: Run, stats: HeroStats) {
  if (!run.echoes?.length) return;
  const due = run.echoes.filter((x) => x.at <= run.time);
  if (!due.length) return;
  run.echoes = run.echoes.filter((x) => x.at > run.time);
  const n = skillNumbers();
  const half = ECHO_SHARE;
  const spell = 1 + stats.fx.spellPower;
  for (const x of due) {
    if (run.phase !== 'fight') return;
    const e = run.enemy;
    const name = `${SKILLS[x.skill].name}'s echo`;
    const strike = (mult: number) => {
      pushAct(run, x.skill as ActKind, true);
      heroDeals(g, run, stats, mult * half, name);
    };
    const echoed = x.skill as CooldownSkillId;
    switch (echoed) {
      case 'bash':
        if (e) {
          e.stun = Math.max(e.stun, n.bashStun * half);
          strike(n.bash * spell);
        }
        break;
      case 'rend':
        if (e) {
          strike(n.rendCut * spell);
          if (run.enemy === e && e.hp > 0) e.open = Math.max(e.open, n.rendTime * half);
        }
        break;
      case 'warcry':
        if (e) {
          e.weak = Math.max(e.weak, n.warcryTime * half);
          pushAct(run, 'warcry', true);
        }
        break;
      case 'ember':
        if (e) {
          e.sear = SEAR_TIME;
          strike(n.ember * spell);
        }
        break;
      case 'meteor':
        if (e) strike(n.meteor * spell);
        break;
      case 'frost':
        if (e) {
          e.slow = Math.max(e.slow, n.frostTime * half);
          strike(n.frost * spell);
        }
        break;
      case 'tomb':
        if (e) {
          e.stun = Math.max(e.stun, n.tombStun * half);
          e.frozen = Math.max(e.frozen, n.tombStun * half);
          strike(n.tomb * spell);
        }
        break;
      case 'ward': {
        const full = Math.round(stats.maxHp * n.ward);
        run.ward = Math.min(full, run.ward + Math.round(full * half));
        pushAct(run, 'ward', true);
        pushFx(run, 'hero', 'ward', 'Echo');
        break;
      }
      case 'secondwind': {
        const heal = Math.round(stats.maxHp * n.secondwind * half);
        healHero(g, run, stats, heal);
        pushAct(run, 'secondwind', true);
        pushFx(run, 'hero', 'heal', `+${heal}`);
        break;
      }
      case 'bulwark':
        // A shield of glass behind the real one: the next hit lands at half.
        run.glassGuard = true;
        pushAct(run, 'bulwark', true);
        break;
      default:
        // Every cooldown skill echoes: a new one needs a case above.
        unhandled(echoed, undefined);
    }
  }
}

function stepFight(g: Game, run: Run, dt: number) {
  // Heals and wards echo between enemies too; strikes with nobody to hit are lost.
  if (!run.enemy && run.echoes?.length) landEchoes(g, run, statsAt(g));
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
  const stats = statsAt(g);

  fireSkills(g, run, stats, dt);
  landEchoes(g, run, stats);
  if (run.phase !== 'fight' || !run.enemy) return;
  if (tickEnemy(g, run, dt) || run.phase !== 'fight' || !run.enemy) return;

  const n = skillNumbers();
  run.swing += dt * stats.speed;
  while (run.swing >= 1 && run.enemy && run.phase === 'fight') {
    run.swing -= 1;
    run.hits++;
    let mult = 1;
    let label: string | null = null;
    if (uses(c, 'cleave') && run.hits % cleaveEvery(stats) === 0) {
      mult = n.cleave;
      label = 'Cleave';
    }
    pushAct(run, label ? 'cleave' : 'attack');
    heroDeals(g, run, stats, mult, label);
    if (run.enemy && uses(c, 'storm') && run.hits % SKILLS.storm.nth! === 0) {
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
/**
 * True while a step changes nothing: waiting at the gate with no countdown
 * running. The gate only counts down once there is a finished climb to show
 * and auto-climb is on.
 */
export function idleAtGate(g: Game): boolean {
  const run = g.run;
  return !!run && run.phase === 'gate' && !(run.result && g.save.autoClimb);
}

export function step(g: Game, dt: number) {
  const run = g.run;
  if (!run) return;

  if (run.phase === 'gate') {
    if (!idleAtGate(g)) {
      run.timer -= dt;
      if (run.timer <= 0) beginClimb(g);
    }
    return;
  }

  if (run.phase !== 'dead' && run.phase !== 'victory') {
    run.time += dt;
    const stats = statsAt(g);
    let regen = stats.regen;
    // Unbroken: a knight below half health pulls himself back together.
    if (uses(hero(g), 'unbroken') && run.hp < stats.maxHp * skillNumbers().unbrokenBelow) regen += stats.maxHp * skillNumbers().unbroken;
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
        // Last Stand is ready again on every floor.
        run.lastStand = false;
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
        const bonus = Math.round(FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, rewardSteps(depth)) * 6 * (1 + statsAt(g).fx.goldFind));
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
  const max = statsAt(g).maxHp;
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
/** Whether a build swaps a skill chosen in the tree, which only a tree reset allows (the class's own skill is always in, so its row is left out). */
export function needsReset(g: Game, build: Build): boolean {
  const c = hero(g);
  for (let row = 1; row < SKILL_ROWS[c.classId].length; row++) {
    const chosen = chosenIn(c, row);
    if (chosen && chosenIn({ classId: c.classId, skills: build.skills }, row) !== chosen) return true;
  }
  return false;
}

/**
 * Why a build cannot be put on, in words for the player, or null if it can.
 * With `reset`, a build that swaps a chosen skill is allowed if the tree reset
 * it takes can be paid for.
 */
export function buildProblem(g: Game, build: Build, reset = false): string | null {
  const c = hero(g);
  const spent = STAT_IDS.reduce((n, s) => n + build.points[s], 0);
  if (STAT_IDS.some((s) => !Number.isInteger(build.points[s]) || build.points[s] < 0)) return 'Stat points must be whole numbers.';
  if (spent > (c.level - 1) * POINTS_PER_LEVEL) return 'That spends more stat points than you have.';
  for (const id of build.skills) if (!skillKnown(c, id)) return 'One of those skills is not open yet.';
  if (new Set(build.skills.map(rowOf)).size !== build.skills.length) return 'That uses two skills from the same row of the tree.';
  // A row that has a choice in it keeps it, unless the tree is reset.
  const resetting = needsReset(g, build);
  if (resetting && !reset) {
    const row = SKILL_ROWS[c.classId].findIndex((_, i) => i > 0 && chosenIn(c, i) && chosenIn({ classId: c.classId, skills: build.skills }, i) !== chosenIn(c, i));
    return `That changes a skill chosen in the tree (${SKILLS[chosenIn(c, row)!].name}). Reset the tree first.`;
  }
  const resetGold = resetting ? resetCost(c) : 0;
  if (resetting && g.save.gold < resetGold) return `Changing a chosen skill takes a tree reset for ${resetGold.toLocaleString('en-US')} gold. You have ${g.save.gold.toLocaleString('en-US')}.`;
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
  if (bought.length > 0 && shopOpen(g) && cost + resetGold > g.save.gold)
    return resetting
      ? `This plan costs ${(cost + resetGold).toLocaleString('en-US')} gold: ${resetGold.toLocaleString('en-US')} for the tree reset and ${cost.toLocaleString('en-US')} for the shop. You have ${g.save.gold.toLocaleString('en-US')}.`
      : `The shop items in this plan cost ${cost} gold. You have ${g.save.gold}.`;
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
 * to be bought and worn when the climber is back at the gate. With `reset`, a
 * build that swaps a chosen skill resets the tree first (`resetTree`), for gold.
 */
export function applyBuild(g: Game, build: Build, reset = false): boolean {
  if (buildProblem(g, build, reset)) return false;
  if (reset && needsReset(g, build)) resetTree(g);
  const c = hero(g);
  c.points = { ...build.points };
  c.skills = tidySkills(c.classId, c.level, build.skills);
  if (!uses(c, 'bulwark') && g.run) g.run.bulwark = false;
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
