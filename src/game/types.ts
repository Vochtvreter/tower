import type { CooldownSkillId, NthSkillId } from './data';

export type ClassId = 'knight' | 'spellwright';
/** Stats the player can put points into. */
export type StatId = 'health' | 'armor' | 'power' | 'speed';
/** Every stat an item can grant: the four core stats plus two item-only ones. */
export type BonusStat = StatId | 'crit' | 'regen';
export type Slot = 'weapon' | 'offhand' | 'armor' | 'trinket';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'unique';
export type RoomType = 'gate' | 'combat' | 'corridor' | 'bridge' | 'treasure' | 'elite' | 'boss';
export type Phase = 'gate' | 'intro' | 'walk' | 'fight' | 'loot' | 'climb' | 'dead' | 'victory';
export type Outcome = 'fell' | 'retreated' | 'cleared';

export const STAT_IDS: StatId[] = ['health', 'armor', 'power', 'speed'];
export const BONUS_STATS: BonusStat[] = ['health', 'armor', 'power', 'speed', 'crit', 'regen'];
export const SLOTS: Slot[] = ['weapon', 'offhand', 'armor', 'trinket'];
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'unique'];

/**
 * The quality of a rare or better item: one of its kind's stats is this much
 * bigger (0.15 is 15%). Never enough to reach the next rarity.
 */
export interface Quality {
  stat: BonusStat;
  bonus: number;
}

/**
 * An item. Its numbers follow from its kind, tower tier, rarity and quality
 * alone: there is no other randomness and nothing to upgrade. `base` names the
 * kind (an id in ITEM_KINDS). The collection holds at most one item per kind,
 * and a better find takes the place (and the id) of the one before it.
 */
export interface Item {
  id: number;
  base: string;
  rarity: Rarity;
  /** Which tower's gear this is: 1 for the first tower, 2 for the second, and so on. */
  tier: number;
  quality?: Quality;
}

/**
 * Things an item kind does beyond raw stats. Each is a plain number that adds
 * up across worn items; what the number means is noted on each.
 */
export interface Effects {
  /** Cleave comes this many hits sooner. */
  cleaveFaster: number;
  /** Added to the damage multiplier of a crit (0.5 makes crits deal 2.5x). */
  critDamage: number;
  /** Share of armor added to power. */
  armorDamage: number;
  /** Share of the damage armor blocked that is dealt back to the attacker. */
  reflect: number;
  /** Chance, 0..1, that an enemy hit does nothing at all. */
  avoid: number;
  /** Extra power, as a share, at zero health; scales with the health missing. */
  fury: number;
  /** Extra damage, as a share, for skills that fire on a cooldown. */
  spellPower: number;
  /** Share by which skill cooldowns are shortened. */
  haste: number;
  /** Share of damage dealt that comes back as health. */
  leech: number;
  /** Ward gained on entering a room with enemies, as a share of health. */
  roomWard: number;
  /** Extra gold, as a share, from enemies and chests. */
  goldFind: number;
  /** Share of poison damage ignored. */
  antivenom: number;
}

export type EffectId = keyof Effects;

export type ItemStats = Partial<Record<BonusStat, number>>;

export interface Character {
  classId: ClassId;
  name: string;
  level: number;
  xp: number;
  /** Stat points the player has spent. */
  points: Record<StatId, number>;
  /** The skills in use: the one chosen in each open row of the skill tree, in tree order. */
  skills: string[];
  equipment: Partial<Record<Slot, Item>>;
  /** Tree resets that still count towards the price of the next: one per reset, less one for each tower cleared for the first time. */
  treeResets: number;
}

/** The parts of a climber the player chooses: stat points, skills and worn items. */
export type Build = Pick<Character, 'points' | 'skills' | 'equipment'>;

/**
 * A shop item put aside during a climb. It is bought the moment the climber is
 * back at the gate, before the shop restocks, if the gold is there and it is
 * still better than what the collection holds of its kind.
 */
export interface Order {
  itemId: number;
  /** Put it on as soon as it is bought. */
  equip: boolean;
}

export interface TowerProgress {
  /** Highest floor reached (1-based), 0 if never entered. */
  best: number;
  cleared: boolean;
  lastDeath: { floor: number; room: number } | null;
}

/**
 * One climb as the progress chart remembers it, kept in `save.climbs`. Written
 * by the UI when a climb ends (`recordClimb`), never read by the simulation.
 */
export interface ClimbRecord {
  /** The climb's number (`save.runCount` when it set off). */
  n: number;
  classId: ClassId;
  towerId: string;
  /** The climber's level when the climb set off. */
  level: number;
  outcome: Outcome;
  /** How deep the climb got, in rooms, counted as forecasts count it: a cleared tower is all its rooms. */
  depth: number;
  /** Floor reached, 1-based, and the room it ended in. */
  floor: number;
  roomName: string;
  /** The enemy that felled the climber, if one did. */
  foe: string | null;
  /** Seconds of game time the climb lasted. */
  time: number;
  /** Gold picked up plus the floor reward. */
  gold: number;
  xp: number;
  kills: number;
  newBest: boolean;
  /** A short fingerprint of the build it ended with, to mark where the build changed. */
  build: string;
}

export interface Save {
  version: 7;
  classId: ClassId | null;
  chars: Record<ClassId, Character>;
  gold: number;
  /** Every item owned: at most one per kind, the best one found. Worn items are copies of these. */
  collection: Item[];
  nextItemId: number;
  runCount: number;
  /** The tower the climber is currently at. */
  towerId: string;
  towers: Record<string, TowerProgress>;
  speed: number;
  seed: number;
  /** Start the next climb automatically after a short wait at the gate. */
  autoClimb: boolean;
  /** Items the gate shop currently offers. */
  shop: Item[];
  /** Shop items ordered while the shop was closed, bought when the climber is next back at the gate. */
  orders: Order[];
  /** Kills since the last ordinary item drop, for the bad-luck guarantee. */
  pity: number;
  /** One-time milestones already celebrated at the gate (see src/milestones.ts). */
  firsts?: string[];
  /** The last climbs, oldest first, at most `CLIMBS_KEPT` for each class in each tower. */
  climbs: ClimbRecord[];
}

export interface Enemy {
  type: string;
  name: string;
  elite: boolean;
  boss: boolean;
  hp: number;
  maxHp: number;
  power: number;
  /** The usual enemy hit at this depth (base power × USUAL_HIT): a hit this big counts as HIT_SIZE against armor. */
  scale: number;
  /** How big that usual hit counts against armor at this depth (`hitSize`); missing in older saves, where it was HIT_SIZE. */
  heft?: number;
  /** Seconds this enemy has been fighting. */
  age: number;
  armor: number;
  interval: number;
  timer: number;
  stun: number;
  slow: number;
  venom: boolean;
  /** Seconds left of War Cry: the enemy deals less damage meanwhile. */
  weak: number;
  /** Seconds left of Rend's open wound: the enemy takes more damage meanwhile. */
  open: number;
  /** Seconds left frozen by Glacial Tomb. The stun does the holding; this only says how it looks. */
  frozen: number;
  /** Seconds left seared by Ember Glyph, which holds off the Beacon's mending. */
  sear?: number;
  /** Health mended and not yet shown, so the floating number comes once a second. */
  mended?: number;
  /** Burning (Wildfire): damage per tick, ticks left, seconds to the next tick. Ignores armor. */
  burn: Dot | null;
  xp: number;
  gold: number;
}

/** Damage that keeps landing once a second for a few seconds. */
export interface Dot {
  dmg: number;
  ticks: number;
  next: number;
}

export type FxKind = 'dmg' | 'big' | 'crit' | 'hurt' | 'block' | 'heal' | 'ward' | 'gold' | 'poison' | 'burn' | 'status';

/** A short-lived floating number / word in the room view. */
export interface Fx {
  id: number;
  target: 'hero' | 'enemy';
  kind: FxKind;
  text: string;
  /** Run time (seconds) at which it appeared. */
  at: number;
}

/**
 * A move the climber just made: the plain attack, every skill that fires (on
 * a cooldown or every so many hits, read from the skills' kinds in data.ts),
 * and the block a raised Bulwark makes. The room view plays the matching
 * class animation for it; the simulation itself never reads these back.
 */
export type ActKind = 'attack' | 'block' | CooldownSkillId | NthSkillId;

export interface Act {
  id: number;
  kind: ActKind;
  /** Run time (seconds) at which it happened. */
  at: number;
  /** An echo of the move (the Needle's rule): drawn again in glass, without the climber moving. */
  echo?: boolean;
}

/** A skill's echo, waiting to land (the Needle's rule). */
export interface Echo {
  skill: string;
  /** Run time at which it lands. */
  at: number;
}

export interface LogLine {
  id: number;
  text: string;
  tone: 'plain' | 'good' | 'bad' | 'gold';
  /** A routine line (an ordinary kill) that only repeats what the scene and the tallies already show. */
  minor?: boolean;
}

export interface LastHit {
  enemy: string;
  enemyType: string;
  damage: number;
  blocked: number;
}

/** Summary of the climb that just ended, shown at the gate. */
export interface RunResult {
  outcome: Outcome;
  runNumber: number;
  /** Floor reached, 1-based. */
  floor: number;
  roomName: string;
  /** How deep the climb got, in rooms, as forecasts count it (a cleared tower is all its rooms). */
  depth: number;
  lastHit: LastHit | null;
  time: number;
  kills: number;
  xp: number;
  /** Gold picked up during the climb. */
  gold: number;
  /** Bonus gold paid for the floor reached. */
  reward: number;
  loot: Item[];
  /** Ids of the finds in `loot` that were sold because the collection already held as good or better. */
  sold: number[];
  /** Ordered shop items bought on the way back in. */
  bought: Item[];
  /** Ordered shop items that could not be bought (short of gold, or something better was found), now gone with the old stock. */
  missed: Item[];
  /** This climb beat a floor no earlier climb had beaten. */
  newBest: boolean;
}

/** An enemy that just died, kept briefly so the room can play its death. */
export interface Dying {
  id: number;
  type: string;
  elite: boolean;
  boss: boolean;
  at: number;
}

export interface Run {
  towerId: string;
  /** Floors beaten by earlier climbs when this one started: the personal best this climb is measured against. */
  beatenBefore: number;
  /** 0-based floor index. */
  floor: number;
  /** Index into the floor's room path. */
  room: number;
  phase: Phase;
  /** Seconds left in the current timed phase. */
  timer: number;
  phaseDuration: number;
  hp: number;
  ward: number;
  /** Poison currently eating at the climber: damage per second and seconds left. */
  poison: { dps: number; time: number; from: string; fromType: string; stacks?: { dps: number; time: number }[] } | null;
  /** Skill echoes still to land (the Needle's rule). */
  echoes?: Echo[];
  /** The Needle's glass shield: Bulwark's echo, halving the next hit. */
  glassGuard?: boolean;
  /** Progress to the next basic hit, 0..1. */
  swing: number;
  hits: number;
  cds: Record<string, number>;
  bulwark: boolean;
  /** Last Stand has saved the climber already on this climb. */
  lastStand: boolean;
  enemy: Enemy | null;
  dying: Dying | null;
  queue: Enemy[];
  roomTotal: number;
  roomIndex: number;
  time: number;
  kills: number;
  gold: number;
  xp: number;
  /** Items found on this climb, as found. */
  loot: Item[];
  /** Ids of the finds that were sold because the collection already held as good or better. */
  sold: number[];
  log: LogLine[];
  fx: Fx[];
  /** Recent moves by the climber, oldest first. */
  acts: Act[];
  /** Numbers the moves, so two in a row can alternate their animation. */
  actSeq: number;
  seq: number;
  lastHit: LastHit | null;
  /** The previous climb's summary while waiting at the gate. */
  result: RunResult | null;
  /** Counters the UI watches to replay attack / hurt animations. */
  heroHurtSeq: number;
  enemyAttackSeq: number;
  enemyHurtSeq: number;
  leveledAt: number;
}

export interface Game {
  save: Save;
  run: Run | null;
}

export interface HeroStats {
  maxHp: number;
  armor: number;
  power: number;
  speed: number;
  /** How many times faster skills recharge thanks to speed: the square root of speed over the class's base speed. */
  tempo: number;
  /** Chance in percent that a hit deals double damage. */
  crit: number;
  /** Health restored per second while climbing. */
  regen: number;
  /** What the worn items do beyond stats. */
  fx: Effects;
}
