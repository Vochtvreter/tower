export type ClassId = 'knight' | 'spellwright';
export type StatId = 'health' | 'armor' | 'power' | 'speed';
export type Slot = 'weapon' | 'offhand' | 'armor' | 'trinket';
export type Rarity = 'common' | 'uncommon' | 'rare';
export type RoomType = 'gate' | 'combat' | 'corridor' | 'treasure' | 'elite' | 'boss';
export type Phase = 'intro' | 'walk' | 'fight' | 'loot' | 'climb' | 'dead' | 'victory';

export const STAT_IDS: StatId[] = ['health', 'armor', 'power', 'speed'];
export const SLOTS: Slot[] = ['weapon', 'offhand', 'armor', 'trinket'];

/** An item instance. Its numbers are derived from base + rarity + level. */
export interface Item {
  id: number;
  base: string;
  rarity: Rarity;
  level: number;
}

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

export interface TowerProgress {
  /** Highest floor reached (1-based), 0 if never entered. */
  best: number;
  cleared: boolean;
  lastDeath: { floor: number; room: number } | null;
}

export interface Save {
  version: 1;
  classId: ClassId | null;
  chars: Record<ClassId, Character>;
  gold: number;
  backpack: Item[];
  nextItemId: number;
  runCount: number;
  towers: Record<string, TowerProgress>;
  speed: number;
  seed: number;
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
  xp: number;
  gold: number;
}

export type FxKind = 'dmg' | 'big' | 'hurt' | 'block' | 'heal' | 'ward' | 'info';

/** A short-lived floating number / word in the room view. */
export interface Fx {
  id: number;
  target: 'hero' | 'enemy';
  kind: FxKind;
  text: string;
  /** Run time (seconds) at which it appeared. */
  at: number;
}

export interface LogLine {
  id: number;
  text: string;
  tone: 'plain' | 'good' | 'bad' | 'gold';
}

export interface LastHit {
  enemy: string;
  enemyType: string;
  damage: number;
  blocked: number;
}

export interface Run {
  towerId: string;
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
  /** Progress to the next basic hit, 0..1. */
  swing: number;
  hits: number;
  cds: Record<string, number>;
  bulwark: boolean;
  enemy: Enemy | null;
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
  seq: number;
  lastHit: LastHit | null;
  /** Counters the UI watches to replay attack / hurt animations. */
  heroAttackSeq: number;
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
}
