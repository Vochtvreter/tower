import type { BonusStat, ClassId, Outcome, Rarity, RoomType, Slot, StatId } from './types';

/* ------------------------------------------------------------------ */
/* Classes                                                             */
/* ------------------------------------------------------------------ */

export interface ClassDef {
  id: ClassId;
  name: string;
  heroName: string;
  tagline: string;
  accent: string;
  base: Record<StatId, number>;
  /** Automatic growth per level gained. */
  perLevel: { health: number; power: number };
  /** 1..5 pips shown on the class select screen. */
  pips: Record<StatId, number>;
  starter: Partial<Record<Slot, string>>;
  attackVerb: string;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  knight: {
    id: 'knight',
    name: 'Knight',
    heroName: 'Garrick',
    tagline: 'Sword and shield. Soaks up hits behind heavy armor and wears enemies down.',
    accent: '#ffb84a',
    base: { health: 120, armor: 12, power: 9, speed: 1.0 },
    perLevel: { health: 9, power: 1.0 },
    pips: { health: 4, armor: 5, power: 3, speed: 2 },
    starter: { weapon: 'sword', offhand: 'shield', armor: 'mail' },
    attackVerb: 'slashes',
  },
  spellwright: {
    id: 'spellwright',
    name: 'Spellwright',
    heroName: 'Isolde',
    tagline: 'Casts from books. Fragile, but ends fights fast with written spells.',
    accent: '#3fe0c5',
    base: { health: 72, armor: 3, power: 11, speed: 1.15 },
    perLevel: { health: 5, power: 0.9 },
    pips: { health: 2, armor: 1, power: 5, speed: 4 },
    starter: { weapon: 'grimoire', offhand: 'codex', armor: 'robe' },
    attackVerb: 'blasts',
  },
};

/** What one spent stat point buys. */
export const POINT_VALUE: Record<StatId, number> = {
  health: 14,
  armor: 2.5,
  power: 1.5,
  speed: 0.03,
};

export const POINTS_PER_LEVEL = 3;

export const STAT_INFO: Record<BonusStat, { name: string; hint: string; color: string }> = {
  health: { name: 'Health', hint: 'You fall when it reaches 0.', color: '#e5484d' },
  armor: { name: 'Armor', hint: 'Blocks a share of every hit you take.', color: '#6c9bf0' },
  power: { name: 'Power', hint: 'Damage each of your hits deals.', color: '#ffb84a' },
  speed: { name: 'Speed', hint: 'How many times you hit per second.', color: '#8be05c' },
  crit: { name: 'Crit', hint: 'Chance for a hit to deal double damage. Comes from items.', color: '#ffd166' },
  regen: { name: 'Regen', hint: 'Health restored every second while climbing. Comes from items.', color: '#3fe0c5' },
};

/*
 * Luck. A spread of 0.2 means a value lands anywhere from 80% to 120% of its
 * usual size. Hits are rolled every time; enemies roll their health and power
 * once, when they appear, so a single tough boss can decide a climb.
 */
export const HIT_SPREAD = 0.3;
export const ENEMY_HP_SPREAD = 0.3;
export const ENEMY_POWER_SPREAD = 0.3;
/** Chance in percent that an enemy lands a heavy blow, and how much harder it hits. */
export const ENEMY_HEAVY_CHANCE = 10;
export const ENEMY_HEAVY_MULT = 1.75;

/** Every climber starts with a small chance to crit. */
export const BASE_CRIT = 5;
export const MAX_CRIT = 75;

/** Format a stat value the way the UI shows it. */
export function statText(stat: BonusStat, value: number): string {
  if (stat === 'speed') return value.toFixed(2);
  if (stat === 'regen') return value.toFixed(1);
  if (stat === 'crit') return `${Math.round(value)}%`;
  return String(Math.round(value));
}

export function xpToNext(level: number): number {
  return Math.round(30 * Math.pow(level, 1.7));
}

/** Share of a hit that armor blocks, 0..1. */
export function blockShare(armor: number): number {
  return armor / (armor + 100);
}

/* ------------------------------------------------------------------ */
/* Skills                                                              */
/* ------------------------------------------------------------------ */

export interface SkillDef {
  id: string;
  classId: ClassId;
  name: string;
  desc: string;
  unlock: number;
  kind: 'nth' | 'cooldown' | 'passive';
  cooldown?: number;
  nth?: number;
}

export const SKILLS: Record<string, SkillDef> = {
  cleave: { id: 'cleave', classId: 'knight', name: 'Cleave', desc: 'Every 4th hit swings wide for 220% power.', unlock: 1, kind: 'nth', nth: 4 },
  bash: { id: 'bash', classId: 'knight', name: 'Shield Bash', desc: 'Every 8s: hit for 100% power and stun the enemy for 1.5s.', unlock: 3, kind: 'cooldown', cooldown: 8 },
  ironwill: { id: 'ironwill', classId: 'knight', name: 'Iron Will', desc: 'While below half health, your armor counts 40% higher.', unlock: 5, kind: 'passive' },
  secondwind: { id: 'secondwind', classId: 'knight', name: 'Second Wind', desc: 'When below 35% health, heal 30% of your health. 20s cooldown.', unlock: 8, kind: 'cooldown', cooldown: 20 },
  bulwark: { id: 'bulwark', classId: 'knight', name: 'Bulwark', desc: 'Every 10s, raise your shield to block the next hit completely.', unlock: 10, kind: 'cooldown', cooldown: 10 },

  ember: { id: 'ember', classId: 'spellwright', name: 'Ember Glyph', desc: 'Every 6s: burn the enemy for 180% power.', unlock: 1, kind: 'cooldown', cooldown: 6 },
  ward: { id: 'ward', classId: 'spellwright', name: 'Ward Page', desc: 'Every 14s: a ward absorbs damage equal to 10% of your health.', unlock: 3, kind: 'cooldown', cooldown: 14 },
  frost: { id: 'frost', classId: 'spellwright', name: 'Frost Script', desc: 'Every 9s: hit for 120% power and slow the enemy by 40% for 4s.', unlock: 5, kind: 'cooldown', cooldown: 9 },
  siphon: { id: 'siphon', classId: 'spellwright', name: 'Siphon Verse', desc: 'Heal for 7% of all damage you deal.', unlock: 8, kind: 'passive' },
  storm: { id: 'storm', classId: 'spellwright', name: 'Storm Canto', desc: 'Every 5th hit echoes for another 120% power.', unlock: 10, kind: 'nth', nth: 5 },
};

export function classSkills(classId: ClassId): SkillDef[] {
  return Object.values(SKILLS)
    .filter((s) => s.classId === classId)
    .sort((a, b) => a.unlock - b.unlock);
}

/** Levels at which skill slots 1..4 open. */
export const SLOT_UNLOCKS = [1, 3, 6, 10];

export function skillSlots(level: number): number {
  return SLOT_UNLOCKS.filter((l) => level >= l).length;
}

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

export interface ItemBase {
  id: string;
  slot: Slot;
  classId: ClassId | null;
  names: Record<Rarity, string>;
  /** [value at level 0, added per level] for each stat it grants. */
  stats: Partial<Record<StatId, [number, number]>>;
}

export const ITEM_BASES: Record<string, ItemBase> = {
  sword: { id: 'sword', slot: 'weapon', classId: 'knight', names: { common: 'Iron Sword', uncommon: 'Keen Sword', rare: 'Runed Blade', epic: 'Dawnbreaker' }, stats: { power: [4, 1.9] } },
  shield: { id: 'shield', slot: 'offhand', classId: 'knight', names: { common: 'Kite Shield', uncommon: 'Tower Shield', rare: "Warden's Aegis", epic: 'Spirewall' }, stats: { armor: [5, 2.2] } },
  mail: { id: 'mail', slot: 'armor', classId: 'knight', names: { common: 'Chainmail', uncommon: 'Scale Mail', rare: 'Plate Harness', epic: 'Wardenplate' }, stats: { armor: [4, 1.6], health: [8, 6] } },
  grimoire: { id: 'grimoire', slot: 'weapon', classId: 'spellwright', names: { common: 'Ember Grimoire', uncommon: 'Storm Grimoire', rare: 'Starfall Grimoire', epic: 'Sunfire Grimoire' }, stats: { power: [5, 1.9] } },
  codex: { id: 'codex', slot: 'offhand', classId: 'spellwright', names: { common: 'Ward Codex', uncommon: 'Aegis Codex', rare: 'Sealed Codex', epic: 'Eternal Codex' }, stats: { health: [10, 5], armor: [2, 1] } },
  robe: { id: 'robe', slot: 'armor', classId: 'spellwright', names: { common: "Scribe's Robe", uncommon: 'Inked Robe', rare: "Archivist's Mantle", epic: 'Starwoven Robe' }, stats: { health: [12, 5], armor: [2, 1.1] } },
  band: { id: 'band', slot: 'trinket', classId: null, names: { common: 'Quick Band', uncommon: 'Swift Band', rare: 'Stormwind Band', epic: 'Tempest Band' }, stats: { speed: [0.04, 0.012] } },
  charm: { id: 'charm', slot: 'trinket', classId: null, names: { common: 'Heart Charm', uncommon: 'Lion Charm', rare: 'Titan Charm', epic: 'Dragonheart Charm' }, stats: { health: [10, 6], power: [1, 0.5] } },
};

/** Multiplier on an item's main stats. */
export const RARITY_MULT: Record<Rarity, number> = { common: 1, uncommon: 1.15, rare: 1.3, epic: 1.5 };
/** How many bonus stats an item of this rarity rolls. */
export const RARITY_AFFIXES: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, epic: 3 };
export const RARITY_VALUE: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3.6, epic: 6.5 };
export const RARITY_COLOR: Record<Rarity, string> = { common: '#8f89b3', uncommon: '#8be05c', rare: '#6c9bf0', epic: '#c08bff' };
export const RARITY_NAME: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic' };

/** Bonus stat sizes: [value at level 0, added per level], before the quality roll. */
export const AFFIX: Record<BonusStat, [number, number]> = {
  health: [6, 3],
  armor: [2, 0.8],
  power: [1, 0.55],
  speed: [0.02, 0.005],
  crit: [2, 0.3],
  regen: [0.3, 0.14],
};

/** How much each stat counts toward an item's single "item power" number. */
export const POWER_WEIGHT: Record<BonusStat, number> = { health: 0.4, armor: 2, power: 4, speed: 220, crit: 3, regen: 10 };
export const SLOT_NAME: Record<Slot, string> = { weapon: 'Weapon', offhand: 'Off hand', armor: 'Armor', trinket: 'Trinket' };
export const BACKPACK_SIZE = 18;
export const SHOP_SIZE = 6;

/* ------------------------------------------------------------------ */
/* Enemies                                                             */
/* ------------------------------------------------------------------ */

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  power: number;
  interval: number;
  /** [flat, per floor] */
  armor: [number, number];
  xp: number;
}

export const ENEMIES: Record<string, EnemyDef> = {
  slime: { id: 'slime', name: 'Gloom Slime', hp: 1.0, power: 1.0, interval: 1.7, armor: [0, 0], xp: 1 },
  bat: { id: 'bat', name: 'Belfry Bat', hp: 0.6, power: 0.7, interval: 1.0, armor: [0, 0], xp: 0.8 },
  bones: { id: 'bones', name: 'Bone Guard', hp: 1.25, power: 1.25, interval: 1.9, armor: [6, 1.5], xp: 1.4 },
  wraith: { id: 'wraith', name: 'Lantern Wraith', hp: 0.85, power: 1.5, interval: 1.6, armor: [0, 0], xp: 1.5 },
  warden: { id: 'warden', name: 'The Bell Warden', hp: 9, power: 2.1, interval: 2.2, armor: [30, 0], xp: 14 },
};

/** Which enemy types roam a floor (1-based). */
export function floorEnemyPool(floor: number): string[] {
  if (floor <= 1) return ['slime'];
  if (floor === 2) return ['slime', 'bat'];
  if (floor <= 4) return ['slime', 'bat', 'bones'];
  if (floor <= 6) return ['bat', 'bones'];
  if (floor <= 8) return ['bones', 'wraith', 'bat'];
  return ['bones', 'wraith'];
}

export const FLOOR_HP_BASE = 24;
export const FLOOR_HP_GROWTH = 1.37;
export const FLOOR_POWER_BASE = 5;
export const FLOOR_POWER_GROWTH = 1.29;
export const FLOOR_XP_BASE = 6;
export const FLOOR_XP_GROWTH = 1.24;
export const FLOOR_GOLD_BASE = 3;
export const FLOOR_GOLD_GROWTH = 1.2;

/* ------------------------------------------------------------------ */
/* Towers                                                              */
/* ------------------------------------------------------------------ */

export interface RoomDef {
  name: string;
  type: RoomType;
  /** First and last grid column the room spans, inclusive (1-based). */
  cols: [number, number];
}

export interface FloorDef {
  /** Rooms in the order the climber walks through them. */
  rooms: RoomDef[];
  /** Column of the ladder up to the next floor. */
  ladder?: number;
}

export interface TowerDef {
  id: string;
  numeral: string;
  name: string;
  columns: number;
  /** Floors from the ground up. */
  floors: FloorDef[];
}

export const CROOKED_SPIRE: TowerDef = {
  id: 'crooked',
  numeral: 'I',
  name: 'The Crooked Spire',
  columns: 9,
  floors: [
    { ladder: 8, rooms: [{ name: 'The Gate', type: 'gate', cols: [1, 3] }, { name: 'Entry Passage', type: 'corridor', cols: [4, 6] }, { name: 'Guard Room', type: 'combat', cols: [7, 9] }] },
    { ladder: 3, rooms: [{ name: 'Barracks', type: 'combat', cols: [7, 9] }, { name: 'Low Passage', type: 'corridor', cols: [5, 6] }, { name: 'Armory', type: 'combat', cols: [3, 4] }] },
    { ladder: 6, rooms: [{ name: 'Mess Hall', type: 'combat', cols: [2, 4] }, { name: 'Larder', type: 'combat', cols: [5, 6] }] },
    { ladder: 3, rooms: [{ name: 'Chapel', type: 'combat', cols: [5, 7] }, { name: 'Vestry', type: 'combat', cols: [3, 4] }] },
    { ladder: 5, rooms: [{ name: 'Vault', type: 'treasure', cols: [1, 2] }, { name: 'Great Hall', type: 'combat', cols: [3, 5] }] },
    { ladder: 7, rooms: [{ name: 'Library', type: 'combat', cols: [4, 5] }, { name: 'Reading Room', type: 'combat', cols: [6, 7] }] },
    { ladder: 5, rooms: [{ name: 'Bone Gallery', type: 'combat', cols: [7, 8] }, { name: 'Ossuary', type: 'combat', cols: [5, 6] }] },
    { ladder: 7, rooms: [{ name: 'The Narrows', type: 'elite', cols: [5, 7] }] },
    { ladder: 5, rooms: [{ name: 'Overlook', type: 'treasure', cols: [7, 9] }, { name: 'Wind Hall', type: 'combat', cols: [4, 6] }] },
    { ladder: 6, rooms: [{ name: 'Clockworks', type: 'combat', cols: [4, 5] }, { name: 'Gear Loft', type: 'combat', cols: [6, 7] }] },
    { ladder: 6, rooms: [{ name: 'Antechamber', type: 'elite', cols: [5, 6] }] },
    { rooms: [{ name: 'The Belfry', type: 'boss', cols: [4, 7] }] },
  ],
};

export const TOWERS: Record<string, TowerDef> = { crooked: CROOKED_SPIRE };

/** Towers shown on the select screen that are not playable in the MVP. */
export const LOCKED_TOWERS = [
  { id: 'fangs', numeral: 'II', name: 'The Twin Fangs', needs: 'the Crooked Spire' },
  { id: 'beacon', numeral: 'III', name: 'The Drowned Beacon', needs: 'the Twin Fangs' },
  { id: 'ziggurat', numeral: 'IV', name: 'The Hanging Ziggurat', needs: 'the Drowned Beacon' },
];

/** Leftmost and rightmost column a floor occupies. */
export function floorExtent(floor: FloorDef): [number, number] {
  let a = Infinity;
  let b = -Infinity;
  for (const r of floor.rooms) {
    a = Math.min(a, r.cols[0]);
    b = Math.max(b, r.cols[1]);
  }
  return [a, b];
}

/* Phase durations in seconds. */
export const T_GATE = 12;
export const T_INTRO = 1.4;
export const T_WALK = 1.2;
export const T_CLIMB = 1.5;
export const T_LOOT = 1.4;
export const T_NEXT_ENEMY = 0.7;
export const T_DEAD = 1.8;
export const T_VICTORY = 3.2;
export const ROOM_HEAL = 0.1;

/** Bonus gold paid when a climb ends, for the floor reached (1-based). */
export function climbReward(floor: number, outcome: Outcome): number {
  const base = 10 * (floor - 1) * floor;
  return Math.round(outcome === 'cleared' ? base * 1.5 + 300 : base);
}
