export type ClassId = 'knight' | 'spellwright';
/** Stats the player can put points into. */
export type StatId = 'health' | 'armor' | 'power' | 'speed';
/** Every stat an item can grant: the four core stats plus two item-only ones. */
export type BonusStat = StatId | 'crit' | 'regen';
export type Slot = 'weapon' | 'offhand' | 'armor' | 'trinket';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic';
export type RoomType = 'gate' | 'combat' | 'corridor' | 'bridge' | 'treasure' | 'elite' | 'boss';
export type Phase = 'gate' | 'intro' | 'walk' | 'fight' | 'loot' | 'climb' | 'dead' | 'victory';
export type Outcome = 'fell' | 'retreated' | 'cleared';

export const STAT_IDS: StatId[] = ['health', 'armor', 'power', 'speed'];
export const BONUS_STATS: BonusStat[] = ['health', 'armor', 'power', 'speed', 'crit', 'regen'];
export const SLOTS: Slot[] = ['weapon', 'offhand', 'armor', 'trinket'];
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic'];

/** A bonus stat rolled onto an item. `roll` is its quality, 0.7 to 1. */
export interface Affix {
  stat: BonusStat;
  roll: number;
}

/** An item instance. Its numbers are derived from base + rarity + level + affixes. */
export interface Item {
  id: number;
  base: string;
  rarity: Rarity;
  level: number;
  affixes: Affix[];
}

export type ItemStats = Partial<Record<BonusStat, number>>;

export interface Character {
  classId: ClassId;
  name: string;
  level: number;
  xp: number;
  /** Stat points the player has spent. */
  points: Record<StatId, number>;
  /** Equipped skill ids, in slot order. */
  skills: string[];
  equipment: Partial<Record<Slot, Item>>;
}

/** The parts of a climber the player chooses: stat points, skills and worn items. */
export type Build = Pick<Character, 'points' | 'skills' | 'equipment'>;

/**
 * A shop item put aside during a climb. It is bought the moment the climber is
 * back at the gate, before the shop restocks, if the gold and backpack room are there.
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

export interface Save {
  version: 2;
  classId: ClassId | null;
  chars: Record<ClassId, Character>;
  gold: number;
  backpack: Item[];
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
}

export interface Enemy {
  type: string;
  name: string;
  elite: boolean;
  boss: boolean;
  hp: number;
  maxHp: number;
  power: number;
  armor: number;
  interval: number;
  timer: number;
  stun: number;
  slow: number;
  venom: boolean;
  xp: number;
  gold: number;
}

export type FxKind = 'dmg' | 'big' | 'crit' | 'hurt' | 'block' | 'heal' | 'ward' | 'gold' | 'poison';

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
 * A move the climber just made. The room view plays the matching class
 * animation for it; the simulation itself never reads these back.
 */
export type ActKind = 'attack' | 'cleave' | 'bash' | 'bulwark' | 'block' | 'secondwind' | 'ember' | 'ward' | 'frost' | 'storm';

export interface Act {
  id: number;
  kind: ActKind;
  /** Run time (seconds) at which it happened. */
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
  lastHit: LastHit | null;
  time: number;
  kills: number;
  xp: number;
  /** Gold picked up during the climb. */
  gold: number;
  /** Bonus gold paid for the floor reached. */
  reward: number;
  loot: Item[];
  /** Ordered shop items bought on the way back in. */
  bought: Item[];
  /** Ordered shop items that could not be bought (short of gold or backpack room), now gone with the old stock. */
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
  poison: { dps: number; time: number; from: string; fromType: string } | null;
  /** Progress to the next basic hit, 0..1. */
  swing: number;
  hits: number;
  cds: Record<string, number>;
  bulwark: boolean;
  enemy: Enemy | null;
  dying: Dying | null;
  queue: Enemy[];
  roomTotal: number;
  roomIndex: number;
  time: number;
  kills: number;
  gold: number;
  xp: number;
  loot: Item[];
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
  /** Chance in percent that a hit deals double damage. */
  crit: number;
  /** Health restored per second while climbing. */
  regen: number;
}
