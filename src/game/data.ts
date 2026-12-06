/**
 * The game's content and tuning numbers: classes, stats, skills and the tree's rows,
 * gear forms, lines and materials, drops, enemies, depth scaling, tower rules, the five
 * towers and the climb's timings.
 */

import type { BonusStat, ClassId, EffectId, Outcome, Piece, RoomType, StatId } from './types';

/* ------------------------------------------------------------------ */
/* Classes                                                             */
/* ------------------------------------------------------------------ */

export interface ClassDef {
  id: ClassId;
  name: string;
  heroName: string;
  tagline: string;
  accent: string;
  /** Stats before any points or gear. Levels add nothing on their own: they bring points to spend. */
  base: Record<StatId, number>;
  /** What a level adds to each stat at first; later levels add more (`growthAt`). */
  growth: Record<StatId, number>;
  /** 1..5 pips shown on the class select screen. */
  pips: Record<StatId, number>;
  /** The form each of its pieces starts in. */
  gear: Record<Piece, string>;
  /** What the forms of each piece are, for the class select card. */
  gearText: Record<Piece, string>;
  attackVerb: string;
  /** What its skills are called: "skill" or "spell". */
  skillWord: string;
  /** What its plain attack is called on the room's timer ("Next swing"). */
  attackWord: string;
  /** How it plays, in a few words, so the choice is about feel rather than numbers. */
  playStyle: string;
  /** The moves its climber shows off on the class select pedestal, in order (see `classMoves`). */
  showcase: string[];
}

export const CLASSES: Record<ClassId, ClassDef> = {
  knight: {
    id: 'knight',
    name: 'Knight',
    heroName: 'Garrick',
    tagline: 'Sword and shield. Soaks up hits behind heavy armor and wears enemies down.',
    accent: '#ffb84a',
    base: { health: 200, armor: 12, power: 15, speed: 1.0 },
    growth: { health: 100, armor: 17, power: 10, speed: 0.085 },
    pips: { health: 4, armor: 5, power: 3, speed: 2 },
    gear: { weapon: 'sword', offhand: 'shield', armor: 'mail' },
    gearText: { weapon: 'Blades, greataxes and maces', offhand: 'Tower shields or bucklers', armor: "Plate or a berserker's harness" },
    attackVerb: 'slashes',
    skillWord: 'skill',
    attackWord: 'swing',
    playStyle: 'Steady and tough',
    showcase: ['attack', 'attack-b', 'cleave', 'attack', 'bash'],
  },
  spellwright: {
    id: 'spellwright',
    name: 'Spellwright',
    heroName: 'Isolde',
    tagline: 'Casts from books. Fragile, but ends fights fast with written spells.',
    accent: '#3fe0c5',
    base: { health: 150, armor: 3, power: 18, speed: 1.15 },
    growth: { health: 106, armor: 7.5, power: 14.5, speed: 0.094 },
    pips: { health: 2, armor: 1, power: 5, speed: 4 },
    gear: { weapon: 'grimoire', offhand: 'codex', armor: 'robe' },
    gearText: { weapon: 'Grimoires, folios and psalters', offhand: 'Ward codices or focus orbs', armor: 'Robes or windcloaks' },
    attackVerb: 'blasts',
    skillWord: 'spell',
    attackWord: 'cast',
    playStyle: 'Fast and fragile',
    showcase: ['attack', 'attack-b', 'frost', 'attack', 'storm', 'ward'],
  },
};

/** Every class, in the order they are shown. */
export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];

/**
 * A level is bought with experience (`levelUp` in `sim.ts`); nothing levels a
 * climber for them. It gives the class's growth in every stat, a little more
 * each level, and one stat point. With about thirty levels in the five
 * towers, each one is an event.
 */
export let POINTS_PER_LEVEL = 1;
/** A spent stat point adds this share to its stat's whole total, growth and gear included. */
export let POINT_SHARE = 0.02;
/** How much more each level's growth is than the last: level n has given (n - 1) x (1 + this x (n - 1)) times the class's `growth`. */
export let GROWTH_CURVE = 0.05;
/** No climber passes this level in these towers; experience past it is kept for other uses. */
export let LEVEL_CAP = 35;

/** What a class's levels have added to each stat by `level`. */
export function growthAt(classId: ClassId, level: number): Record<StatId, number> {
  const n = Math.max(0, level - 1);
  const f = n * (1 + GROWTH_CURVE * n);
  const per = CLASSES[classId].growth;
  return { health: per.health * f, armor: per.armor * f, power: per.power * f, speed: per.speed * f };
}

/** What buying the next level adds to each stat. */
export function growthNext(classId: ClassId, level: number): Record<StatId, number> {
  const now = growthAt(classId, level);
  const next = growthAt(classId, level + 1);
  return { health: next.health - now.health, armor: next.armor - now.armor, power: next.power - now.power, speed: next.speed - now.speed };
}

/**
 * Enemies grow fiercer the longer a fight lasts: after a few seconds' grace,
 * each second adds this share to an enemy's damage. Ending fights fast is a
 * defense of its own, which is the job health cannot do.
 */
export let ENEMY_FURY = 0.03;
export let FURY_GRACE = 5;
/** Fury stops growing here: an enemy never hits more than this many times as hard. */
export let FURY_MAX = 2;

/**
 * The hard enrage: an enemy still standing after this many seconds hits twice
 * as hard with every swing (the first twice, the next four times, ...), so no
 * fight lasts forever, even against mending the climber cannot outpace. Bot
 * climbs through every tower have no fight past about a minute, so it only
 * ends fights that have stalled.
 */
export let ENRAGE_AFTER = 60;

/** How much harder an enemy hits after fighting for `age` seconds. */
export function furyOf(age: number): number {
  return Math.min(FURY_MAX, 1 + ENEMY_FURY * Math.max(0, age - FURY_GRACE));
}

export const STAT_INFO: Record<BonusStat, { name: string; hint: string; color: string }> = {
  health: { name: 'Health', hint: 'You fall when it reaches 0. Every heal and ward is a share of it, and it carries you through the big hits armor cannot stop.', color: '#e5484d' },
  armor: { name: 'Armor', hint: 'Blocks a share of each hit you take: most of small, quick bites, little of big slams.', color: '#6c9bf0' },
  power: { name: 'Power', hint: 'Damage each of your hits deals. Big hits punch through enemy armor; small ones glance off it. Enemies hit harder the longer a fight lasts, so a quick kill is a defense too.', color: '#ffb84a' },
  speed: { name: 'Speed', hint: 'How often you act: hits per second, and, half as strongly, how fast your skills come back.', color: '#8be05c' },
  crit: { name: 'Crit', hint: 'Chance for a hit to deal double damage. Comes from gear.', color: '#ffd166' },
  regen: { name: 'Regen', hint: 'Health restored every second while climbing. Comes from gear.', color: '#3fe0c5' },
};

/*
 * Luck. A spread of 0.2 means a value lands anywhere from 80% to 120% of its
 * usual size. Hits are rolled every time; enemies roll their health and power
 * once, when they appear, so a single tough boss can decide a climb.
 */
export let HIT_SPREAD = 0.3;
export let ENEMY_HP_SPREAD = 0.3;
export let ENEMY_POWER_SPREAD = 0.3;
/** Chance in percent that an enemy lands a heavy blow, and how much harder it hits. */
export let ENEMY_HEAVY_CHANCE = 10;
export let ENEMY_HEAVY_MULT = 1.75;

/** Every climber starts with a small chance to crit. */
export let BASE_CRIT = 5;
export let MAX_CRIT = 75;

/** "1 stat point", "3 stat points". */
export function pointsText(n: number): string {
  return `${n} stat ${n === 1 ? 'point' : 'points'}`;
}

/** Format a stat value the way the UI shows it. */
export function statText(stat: BonusStat, value: number): string {
  if (stat === 'speed') return value.toFixed(2);
  if (stat === 'regen') return value.toFixed(1);
  if (stat === 'crit') return `${Math.round(value)}%`;
  // Small power and armor values keep a decimal, so +5.5 and +6.5 do not both read as 6.
  if ((stat === 'power' || stat === 'armor') && value < 10 && value % 1 !== 0) return value.toFixed(1);
  return String(Math.round(value));
}

/**
 * What the next level costs in experience. Experience from kills grows fast
 * with depth, so the price does too: a climber is about level 6 at the first
 * tower's top, 11 at the second's and near 30 at the fifth's, and levels come
 * slower the further they go.
 */
export function xpToNext(level: number): number {
  if (level === 1) return FIRST_LEVEL_XP;
  return Math.round(XP_CURVE_BASE * Math.pow(level, XP_CURVE_POWER));
}
/** The level curve past the first level: `XP_CURVE_BASE` times the level to the power `XP_CURVE_POWER`. */
export let XP_CURVE_BASE = 110;
export let XP_CURVE_POWER = 3.36;

/**
 * The first level comes cheap, around the fourth climb (third to seventh),
 * so a new climber has a level to buy early.
 */
export let FIRST_LEVEL_XP = 100;

/**
 * How big a hit counts as for armor when it is the usual size for its depth.
 * Enemy hits are measured against this; a climber's hits count as the damage
 * they deal.
 */
export let HIT_SIZE = 100;
/**
 * The usual enemy hit at a depth, as a share of that depth's base enemy power:
 * the enemies that roam deep floors (Bone Guards, Serpents, Gargoyles) hit a
 * bit above the base. Bats and spiders come in under it, wraiths and bosses over.
 */
export let USUAL_HIT = 1.2;

/**
 * Share of a hit that armor blocks, 0..1. The bigger the hit, the less of it
 * armor stops: armor shrugs off swarms of small bites and barely dents a
 * boss's slam, while a big hit (power, a crit, a heavy skill) punches through
 * an armored enemy where quick small ones glance off.
 */
export function blockShare(armor: number, hit = HIT_SIZE): number {
  return armor <= 0 ? 0 : armor / (armor + Math.max(1, hit));
}

/* ------------------------------------------------------------------ */
/* Skills                                                              */
/* ------------------------------------------------------------------ */

export interface SkillDef {
  id: string;
  classId: ClassId;
  name: string;
  kind: 'nth' | 'cooldown' | 'passive';
  /** Seconds between uses at rank 1, before speed and gear. */
  cooldown?: number;
  /** Seconds each rank past the first takes off the cooldown. */
  cooldownRank?: number;
  nth?: number;
  /** An alteration: the skill of the class it changes. A skill without this is one of the class's five, in use from level 1. */
  alters?: string;
  /** Skill points an alteration costs to learn. */
  cost?: number;
  /** An alteration that changes how its skill's move looks: once learned, the move is reported under the alteration's id. */
  move?: true;
}

/*
 * A class has five skills, all in use from the first climb, and each can be
 * ranked up with skill points (`SKILL_MAX_RANK`). The other skills are
 * alterations: each changes how one of the five works, and is learned once,
 * for a few skill points. Nothing is ever chosen between or reset.
 */
const SKILL_DEFS = {
  cleave: { id: 'cleave', classId: 'knight', name: 'Cleave', kind: 'nth', nth: 4 },
  rend: { id: 'rend', classId: 'knight', name: 'Rend', kind: 'passive', alters: 'cleave', cost: 2, move: true },
  executioner: { id: 'executioner', classId: 'knight', name: 'Executioner', kind: 'passive', alters: 'cleave', cost: 3 },
  bash: { id: 'bash', classId: 'knight', name: 'Shield Bash', kind: 'cooldown', cooldown: 8.5, cooldownRank: 0.6 },
  warcry: { id: 'warcry', classId: 'knight', name: 'War Cry', kind: 'passive', alters: 'bash', cost: 2, move: true },
  ironwill: { id: 'ironwill', classId: 'knight', name: 'Iron Will', kind: 'passive' },
  riposte: { id: 'riposte', classId: 'knight', name: 'Riposte', kind: 'passive', alters: 'ironwill', cost: 2 },
  secondwind: { id: 'secondwind', classId: 'knight', name: 'Second Wind', kind: 'cooldown', cooldown: 120, cooldownRank: 10 },
  unbroken: { id: 'unbroken', classId: 'knight', name: 'Unbroken', kind: 'passive', alters: 'secondwind', cost: 2 },
  bulwark: { id: 'bulwark', classId: 'knight', name: 'Bulwark', kind: 'cooldown', cooldown: 10.5, cooldownRank: 0.7 },
  laststand: { id: 'laststand', classId: 'knight', name: 'Last Stand', kind: 'passive', alters: 'bulwark', cost: 3 },

  ember: { id: 'ember', classId: 'spellwright', name: 'Ember Glyph', kind: 'cooldown', cooldown: 6.3, cooldownRank: 0.3 },
  wildfire: { id: 'wildfire', classId: 'spellwright', name: 'Wildfire', kind: 'passive', alters: 'ember', cost: 2 },
  ward: { id: 'ward', classId: 'spellwright', name: 'Ward Page', kind: 'cooldown', cooldown: 14.5, cooldownRank: 0.5 },
  mirror: { id: 'mirror', classId: 'spellwright', name: 'Mirror Page', kind: 'passive', alters: 'ward', cost: 3 },
  lifebind: { id: 'lifebind', classId: 'spellwright', name: 'Lifebind', kind: 'passive', alters: 'ward', cost: 2 },
  frost: { id: 'frost', classId: 'spellwright', name: 'Frost Script', kind: 'cooldown', cooldown: 9.4, cooldownRank: 0.4 },
  tomb: { id: 'tomb', classId: 'spellwright', name: 'Glacial Tomb', kind: 'passive', alters: 'frost', cost: 3, move: true },
  storm: { id: 'storm', classId: 'spellwright', name: 'Storm Canto', kind: 'nth', nth: 5 },
  siphon: { id: 'siphon', classId: 'spellwright', name: 'Siphon Verse', kind: 'passive', alters: 'storm', cost: 2 },
  meteor: { id: 'meteor', classId: 'spellwright', name: 'Meteor Verse', kind: 'cooldown', cooldown: 12.5, cooldownRank: 0.5 },
  quicken: { id: 'quicken', classId: 'spellwright', name: 'Quickened Ink', kind: 'passive', alters: 'meteor', cost: 3 },
} satisfies Record<string, SkillDef>;

/** Every skill's id. Tables that need an entry for every skill are keyed by it, so a new skill missing from one does not compile. */
export type SkillId = keyof typeof SKILL_DEFS;
type SkillOfKind<K extends SkillDef['kind']> = { [Id in SkillId]: (typeof SKILL_DEFS)[Id]['kind'] extends K ? Id : never }[SkillId];
/** Skills that fire on a cooldown (each needs a case in `fireSkills`). */
export type CooldownSkillId = SkillOfKind<'cooldown'>;
/** Skills that fire every so many hits. */
export type NthSkillId = SkillOfKind<'nth'>;
/** Alterations whose skill's move is shown under their own id once they are learned. */
export type AlteredMoveId = { [Id in SkillId]: (typeof SKILL_DEFS)[Id] extends { move: true } ? Id : never }[SkillId];

/** Skills by id. Looked up with any string (a save may hold anything), so it is typed loosely. */
export const SKILLS: Record<string, SkillDef> = SKILL_DEFS;

/** A class's five skills, in the order they are shown. */
export const CLASS_SKILLS: Record<ClassId, SkillId[]> = {
  knight: ['cleave', 'bash', 'ironwill', 'secondwind', 'bulwark'],
  spellwright: ['ember', 'ward', 'frost', 'storm', 'meteor'],
};

/** The alterations of one of a class's five skills, in the order they are written above. */
export function alterationsOf(skillId: string): SkillDef[] {
  return Object.values(SKILLS).filter((s) => s.alters === skillId);
}

/** Every skill a class has: each of its five followed by that skill's alterations. */
export function classSkills(classId: ClassId): SkillDef[] {
  return CLASS_SKILLS[classId].flatMap((id) => [SKILLS[id], ...alterationsOf(id)]);
}

/**
 * The moves a class's climber can make, as `ActKind`s and rig clips: the
 * plain attack (and its second form, `attack-b`), every skill that fires,
 * the alterations that change a skill's move, and the block a raised Bulwark
 * makes. Each needs a pose; each but the second attack form and the raising
 * of the shield needs an effect.
 */
export function classMoves(classId: ClassId): string[] {
  const moves = ['attack', 'attack-b'];
  for (const skill of classSkills(classId)) {
    if (skill.kind === 'passive' && !skill.move) continue;
    moves.push(skill.id);
    if (skill.id === 'bulwark') moves.push('block');
  }
  return moves;
}

/** The highest rank a skill takes. Every skill starts at rank 1. */
export let SKILL_MAX_RANK = 6;

/**
 * Skill points are bought by training, with experience and gold: the same
 * experience a level costs, so each is a choice. The price grows with every
 * training done, about as fast as a level's, so a climber trains some
 * fifteen times in the five towers against some forty points of ranks and
 * alterations to spend them on.
 */
export let TRAIN_XP_BASE = 360;
export let TRAIN_XP_POWER = 3.36;
/** The gold a training costs, as a share of its experience. */
export let TRAIN_GOLD_SHARE = 0.15;

/** What the next training costs after `done` of them. */
export function trainCost(done: number): { xp: number; gold: number } {
  const xp = Math.round(TRAIN_XP_BASE * Math.pow(Math.max(0, done) + 1, TRAIN_XP_POWER));
  return { xp, gold: Math.max(10, Math.round((xp * TRAIN_GOLD_SHARE) / 10) * 10) };
}

/* ------------------------------------------------------------------ */
/* Gear                                                                */
/* ------------------------------------------------------------------ */

/*
 * A climber owns three pieces of gear (weapon, off hand, armor) for good.
 * Nothing is found: monsters drop materials, and materials and gold raise
 * the pieces' lines, rank by rank. `gear.ts` holds the rules; the numbers
 * and tables are here. docs/material-rework.md has the reasons.
 */

/**
 * A form a piece can take. Every form is a trade-off: one thing stats cannot
 * do, against a cost to one of your stats. Forms are chosen freely at the
 * gate and cost nothing to change; a piece's stats come from its lines, the
 * same in every form.
 */
export interface FormDef {
  id: string;
  piece: Piece;
  classId: ClassId;
  name: string;
  /** What this form does with every signature step bought. It starts at `FORM_START` of this. */
  effect?: { id: EffectId; value: number };
  /** What taking it costs: this share of the stat's total, after everything else is added up. A plain form has no effect and no cost. */
  cost?: { stat: StatId; share: number };
}

export const FORMS: Record<string, FormDef> = {
  /* Knight: weapons */
  sword: { id: 'sword', piece: 'weapon', classId: 'knight', name: "Duelist's Blade", effect: { id: 'critDamage', value: 0.5 }, cost: { stat: 'health', share: 0.08 } },
  axe: { id: 'axe', piece: 'weapon', classId: 'knight', name: 'Greataxe', effect: { id: 'cleaveFaster', value: 1 }, cost: { stat: 'armor', share: 0.12 } },
  mace: { id: 'mace', piece: 'weapon', classId: 'knight', name: "Warden's Mace", effect: { id: 'armorDamage', value: 0.15 }, cost: { stat: 'speed', share: 0.06 } },
  /* Knight: off hand */
  shield: { id: 'shield', piece: 'offhand', classId: 'knight', name: 'Tower Shield', effect: { id: 'reflect', value: 0.4 }, cost: { stat: 'speed', share: 0.1 } },
  buckler: { id: 'buckler', piece: 'offhand', classId: 'knight', name: 'Buckler', effect: { id: 'avoid', value: 0.12 }, cost: { stat: 'health', share: 0.06 } },
  horn: { id: 'horn', piece: 'offhand', classId: 'knight', name: 'War Horn', effect: { id: 'haste', value: 0.15 }, cost: { stat: 'armor', share: 0.1 } },
  /* Knight: armor */
  mail: { id: 'mail', piece: 'armor', classId: 'knight', name: 'Plate Harness' },
  harness: { id: 'harness', piece: 'armor', classId: 'knight', name: "Berserker's Harness", effect: { id: 'fury', value: 0.35 }, cost: { stat: 'armor', share: 0.12 } },
  pilgrim: { id: 'pilgrim', piece: 'armor', classId: 'knight', name: "Pilgrim's Mail", effect: { id: 'leech', value: 0.02 }, cost: { stat: 'power', share: 0.08 } },

  /* Spellwright: weapons */
  grimoire: { id: 'grimoire', piece: 'weapon', classId: 'spellwright', name: 'Ember Grimoire', effect: { id: 'spellPower', value: 0.75 }, cost: { stat: 'armor', share: 0.12 } },
  folio: { id: 'folio', piece: 'weapon', classId: 'spellwright', name: 'Storm Folio', effect: { id: 'critDamage', value: 0.5 }, cost: { stat: 'armor', share: 0.15 } },
  psalter: { id: 'psalter', piece: 'weapon', classId: 'spellwright', name: 'Blood Psalter', effect: { id: 'leech', value: 0.04 }, cost: { stat: 'health', share: 0.07 } },
  /* Spellwright: off hand */
  codex: { id: 'codex', piece: 'offhand', classId: 'spellwright', name: 'Ward Codex', effect: { id: 'roomWard', value: 0.12 }, cost: { stat: 'power', share: 0.04 } },
  orb: { id: 'orb', piece: 'offhand', classId: 'spellwright', name: 'Focus Orb', effect: { id: 'haste', value: 0.12 }, cost: { stat: 'health', share: 0.08 } },
  aegis: { id: 'aegis', piece: 'offhand', classId: 'spellwright', name: 'Runed Aegis', effect: { id: 'armorDamage', value: 0.15 }, cost: { stat: 'speed', share: 0.08 } },
  /* Spellwright: armor */
  robe: { id: 'robe', piece: 'armor', classId: 'spellwright', name: "Scribe's Robe" },
  mantle: { id: 'mantle', piece: 'armor', classId: 'spellwright', name: 'Windcloak', effect: { id: 'avoid', value: 0.08 }, cost: { stat: 'armor', share: 0.2 } },
  moss: { id: 'moss', piece: 'armor', classId: 'spellwright', name: 'Mossweave Robe', effect: { id: 'mend', value: 0.005 }, cost: { stat: 'power', share: 0.06 } },
};

/** The forms each class's pieces can take, in table order. A new piece starts in the first. */
export function formsOf(classId: ClassId, piece: Piece): FormDef[] {
  return Object.values(FORMS).filter((f) => f.classId === classId && f.piece === piece);
}

export const PIECE_NAME: Record<Piece, string> = { weapon: 'Weapon', offhand: 'Off hand', armor: 'Armor' };

/** Roman numerals for towers and their bands of ranks. */
export const TIER_NAME = ['I', 'II', 'III', 'IV', 'V'];
/**
 * How big gear is at the top of each tower's band (index 0 is the first
 * tower's), before the class's `BAND_SIZE`. Speed, crit and the lines that
 * strengthen skills multiply everything else, so they grow on the gentler
 * scale.
 */
export const TIER_SCALE = [1, 1.85, 3.42, 6.33, 11.7];
export const TIER_SCALE_SOFT = [1, 1.25, 1.55, 1.9, 2.3];

/** What a material is for. Every tower has one material for each. */
export type MatRole = 'offense' | 'defense' | 'swift' | 'arcane';
/** A material's place in its tower: a common for one or two roles, the rare, or the boss's. */
export type MatKind = MatRole | 'rare' | 'boss';
export const ROLE_NAME: Record<MatRole, string> = { offense: 'Offense', defense: 'Defense', swift: 'Speed', arcane: 'Skills' };

/**
 * Each tower's materials by what they buy. Commons raise the lines of their
 * role, the rare buys signature steps and the boss's a reforge. The first
 * tower has a material for speed and another for skills (it has four
 * monsters, and it is where the roles are learned); later towers have one
 * for both.
 */
export const TOWER_MATS: Record<string, Record<MatKind, string>> = {
  crooked: { offense: 'iron', defense: 'hide', swift: 'gel', arcane: 'wick', rare: 'lantern', boss: 'glyph' },
  fangs: { offense: 'fang', defense: 'granite', swift: 'sinew', arcane: 'sinew', rare: 'heartstone', boss: 'broodsilk' },
  beacon: { offense: 'pearl', defense: 'shell', swift: 'stormgel', arcane: 'stormgel', rare: 'locket', boss: 'lens' },
  ziggurat: { offense: 'scarab', defense: 'linen', swift: 'sunstone', arcane: 'sunstone', rare: 'sundisc', boss: 'crown' },
  needle: { offense: 'glass', defense: 'stariron', swift: 'voidsilk', arcane: 'voidsilk', rare: 'fallenstar', boss: 'ember' },
};

export const MAT_NAME: Record<string, string> = {
  iron: 'Iron', hide: 'Hide', gel: 'Gloom Gel', wick: 'Ghost Wick', lantern: 'Wraith Lantern', glyph: 'Bell Glyph',
  fang: 'Fang', granite: 'Granite Chip', sinew: 'Sinew', heartstone: 'Heartstone', broodsilk: 'Brood Silk',
  pearl: 'Pearl', shell: 'Shell', stormgel: 'Storm Gel', locket: 'Drowned Locket', lens: 'Beacon Lens',
  scarab: 'Scarab Gold', linen: 'Grave Linen', sunstone: 'Sunstone', sundisc: 'Sun Disc', crown: 'Crown Shard',
  glass: 'Black Glass', stariron: 'Star Iron', voidsilk: 'Void Silk', fallenstar: 'Fallen Star', ember: 'Corona Ember',
};

/** What every monster drops: its common, and its rare if it has one. A boss always drops its own. */
export const DROPS: Record<EnemyType, [common: string, rare?: string]> = {
  slime: ['gel'], bat: ['hide'], bones: ['iron'], wraith: ['wick', 'lantern'], warden: ['glyph'],
  spider: ['fang'], serpent: ['sinew'], gargoyle: ['granite', 'heartstone'], matriarch: ['broodsilk'],
  jelly: ['stormgel'], crab: ['shell'], drowned: ['pearl', 'locket'], keeper: ['lens'],
  scarab: ['scarab'], mummy: ['linen'], priest: ['sunstone', 'sundisc'], king: ['crown'],
  glass: ['glass'], eye: ['voidsilk'], herald: ['stariron', 'fallenstar'], eclipse: ['ember'],
};

/** A line of a piece: one stat (or one thing skills do) that ranks raise. */
export interface LineDef {
  id: string;
  name: string;
  piece: Piece;
  role: MatRole;
  /** What the line gives at the size of a first-tower band's top (times `scaleAt`). */
  stats?: Partial<Record<BonusStat, number>>;
  fx?: { id: EffectId; value: number };
}

/** Speed and the skill lines are worth this much more than their plain size, so the materials for them buy something that counts. */
const SWIFT_WORTH = 1.75;
/** Each class's seven lines over its three pieces. */
export const GEAR_LINES: Record<ClassId, LineDef[]> = {
  knight: [
    { id: 'edge', name: 'Edge', piece: 'weapon', role: 'offense', stats: { power: 9.9 } },
    { id: 'balance', name: 'Balance', piece: 'weapon', role: 'swift', stats: { speed: 0.11 * SWIFT_WORTH } },
    { id: 'point', name: 'Point', piece: 'weapon', role: 'offense', stats: { crit: 5 } },
    { id: 'facing', name: 'Facing', piece: 'offhand', role: 'defense', stats: { armor: 24 } },
    { id: 'sigil', name: 'Sigil', piece: 'offhand', role: 'arcane', fx: { id: 'haste', value: 0.025 * SWIFT_WORTH } },
    { id: 'padding', name: 'Padding', piece: 'armor', role: 'defense', stats: { health: 80 } },
    { id: 'mending', name: 'Mending', piece: 'armor', role: 'defense', stats: { regen: 1.4 } },
  ],
  spellwright: [
    { id: 'ink', name: 'Ink', piece: 'weapon', role: 'offense', stats: { power: 15 } },
    { id: 'binding', name: 'Binding', piece: 'weapon', role: 'swift', stats: { speed: 0.14 * SWIFT_WORTH } },
    { id: 'margins', name: 'Margins', piece: 'weapon', role: 'offense', stats: { crit: 6 } },
    { id: 'wards', name: 'Wards', piece: 'offhand', role: 'arcane', fx: { id: 'roomWard', value: 0.03 * SWIFT_WORTH } },
    { id: 'seals', name: 'Seals', piece: 'offhand', role: 'arcane', fx: { id: 'spellPower', value: 0.06 * SWIFT_WORTH } },
    { id: 'lining', name: 'Lining', piece: 'armor', role: 'defense', stats: { health: 64 } },
    { id: 'weave', name: 'Weave', piece: 'armor', role: 'defense', stats: { armor: 14 } },
  ],
};

/** Ranks in a tower's band. Five bigger ranks rather than ten small ones keep upgrades about as frequent as finds were. */
export let BAND_RANKS = 5;
/** Each rank of a band costs this much more than the one before. */
export let RANK_GROWTH = 1.16;
/** A band's ranks cost this share of what the class gathers of the material on the way up its tower (`MAT_YIELD`). */
export let BAND_SHARE = 0.9;
/** Gear before the first rank's band is done starts from this share of the first band's top. */
export let BAND_START = 0.6;
/** The top of every band for speed, crit and the skill lines, as a multiple of `TIER_SCALE_SOFT`: one rising curve for both classes. */
export let BAND_SIZE_SOFT = 1.4;
/**
 * The top of each tower's band for the big stats, per class, as a multiple of
 * `TIER_SCALE`. Set so the two classes keep pace tower by tower
 * (docs/material-rework.md): they kill at very different rates.
 */
export const BAND_SIZE: Record<ClassId, number[]> = {
  knight: [1.95, 1.58, 1.28, 0.9, 0.85],
  spellwright: [1.88, 1.64, 1.33, 1.7, 1.1],
};
/** Gold all the ranks of a tower's band cost together. */
export const BAND_GOLD = [25e3, 130e3, 260e3, 575e3, 3.6e6];
/**
 * What each class gathers of every common on the way up through its tower
 * (measured with the bot). Rank prices are sized from these, per class.
 */
export const MAT_YIELD: Record<ClassId, Record<string, number>> = {
  knight: {
    iron: 118, hide: 120, gel: 59, wick: 57, fang: 117, sinew: 110, granite: 85, pearl: 42,
    shell: 72, stormgel: 44, scarab: 35, linen: 43, sunstone: 30, glass: 100, voidsilk: 75, stariron: 46,
  },
  spellwright: {
    iron: 166, hide: 163, gel: 85, wick: 88, fang: 149, sinew: 153, granite: 109, pearl: 55,
    shell: 110, stormgel: 69, scarab: 327, linen: 287, sunstone: 163, glass: 218, voidsilk: 149, stariron: 110,
  },
};
/** Ranks past the last band, each this much bigger than the one before, paid in the last tower's materials. */
export let ASCEND_RANKS = 15;
export let ASCEND_STEP = 0.04;
/** An earlier tower's material pays for a later band's rank at this many to one (a later tower's pays earlier bands one for one). */
export let UP_PAY = 3;
/** Signature steps a piece can take per tower, each for one of that tower's rares. */
export let SIG_STEPS = 2;
/** A form's effect with no signature steps, as a share of its full effect (reached with every step bought). */
export let FORM_START = 0.3;
/** Each reforge (one per tower per piece, for that boss's drop) makes the piece's lines this much bigger. */
export let REFORGE = 0.15;
/** A monster drops its common on 1 kill in this many, and its rare on 1 in `DROP_RARE` (always by the `DROP_RARE`th without one). */
export let DROP_COMMON = 4;
export let DROP_RARE = 90;
/** An elite drops this many commons, and its rare this many times as often. */
export let ELITE_COMMONS = 3;
export let ELITE_RARE = 5;
/** Drops grow with the floor: this many times as likely on a tower's first floor, rising evenly to `DROP_TOP` at its top. */
export let DROP_BOTTOM = 0.4;
export let DROP_TOP = 1.6;
/** The most the forms can take off one stat, however many cost it. */
export let MAX_COST = 0.5;

/* ------------------------------------------------------------------ */
/* Enemies                                                             */
/* ------------------------------------------------------------------ */

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  power: number;
  interval: number;
  /** [flat, per depth] */
  armor: [number, number];
  xp: number;
  boss?: boolean;
  /** Hits leave a poison that keeps hurting for a few seconds. */
  venom?: boolean;
}

const ENEMY_DEFS = {
  slime: { id: 'slime', name: 'Gloom Slime', hp: 1.0, power: 1.0, interval: 1.7, armor: [0, 0], xp: 1 },
  bat: { id: 'bat', name: 'Belfry Bat', hp: 0.6, power: 0.7, interval: 1.0, armor: [0, 0], xp: 0.8 },
  bones: { id: 'bones', name: 'Bone Guard', hp: 1.25, power: 1.25, interval: 1.9, armor: [12, 3], xp: 1.4 },
  wraith: { id: 'wraith', name: 'Lantern Wraith', hp: 0.85, power: 1.5, interval: 1.6, armor: [0, 0], xp: 1.5 },
  warden: { id: 'warden', name: 'The Bell Warden', hp: 4.5, power: 1.5, interval: 2.2, armor: [60, 0], xp: 14, boss: true },

  spider: { id: 'spider', name: 'Fang Spider', hp: 0.8, power: 0.8, interval: 1.2, armor: [0, 0], xp: 1.1, venom: true },
  serpent: { id: 'serpent', name: 'Spire Serpent', hp: 1.0, power: 1.15, interval: 1.6, armor: [0, 0], xp: 1.4, venom: true },
  gargoyle: { id: 'gargoyle', name: 'Stone Gargoyle', hp: 1.5, power: 1.1, interval: 2.1, armor: [36, 2.4], xp: 1.6 },
  matriarch: { id: 'matriarch', name: 'The Fang Matriarch', hp: 3.4, power: 1.15, interval: 2.0, armor: [60, 0], xp: 14, boss: true, venom: true },

  crab: { id: 'crab', name: 'Brine Crab', hp: 1.3, power: 0.9, interval: 1.9, armor: [60, 10], xp: 1.4 },
  jelly: { id: 'jelly', name: 'Storm Jelly', hp: 0.7, power: 0.6, interval: 0.9, armor: [0, 0], xp: 1.1, venom: true },
  drowned: { id: 'drowned', name: 'Drowned Sailor', hp: 1.5, power: 1.2, interval: 2.3, armor: [0, 0], xp: 1.6 },
  keeper: { id: 'keeper', name: 'The Lamp Keeper', hp: 4.2, power: 1.4, interval: 2.2, armor: [60, 0], xp: 14, boss: true },

  scarab: { id: 'scarab', name: 'Gilded Scarab', hp: 0.9, power: 0.75, interval: 1.1, armor: [40, 10], xp: 1.3 },
  mummy: { id: 'mummy', name: 'Chained Mummy', hp: 1.8, power: 1.2, interval: 2.2, armor: [10, 3], xp: 1.7 },
  priest: { id: 'priest', name: 'Sun Priest', hp: 0.75, power: 1.45, interval: 1.8, armor: [0, 0], xp: 1.6 },
  king: { id: 'king', name: 'The Hanged King', hp: 4.2, power: 1.45, interval: 2.1, armor: [60, 0], xp: 14, boss: true },

  glass: { id: 'glass', name: 'Glass Shard', hp: 1.45, power: 1.0, interval: 1.6, armor: [80, 14], xp: 1.6 },
  eye: { id: 'eye', name: 'Void Eye', hp: 0.8, power: 1.6, interval: 2.0, armor: [0, 0], xp: 1.7 },
  herald: { id: 'herald', name: 'Star Herald', hp: 1.5, power: 1.15, interval: 1.3, armor: [20, 3], xp: 1.7 },
  eclipse: { id: 'eclipse', name: 'The Eclipse', hp: 4.5, power: 1.4, interval: 2.1, armor: [60, 0], xp: 14, boss: true },
} satisfies Record<string, EnemyDef>;

/** Every enemy's type. Tables that need an entry for every enemy are keyed by it. */
export type EnemyType = keyof typeof ENEMY_DEFS;
/** The enemies that are bosses. */
export type BossType = { [T in EnemyType]: (typeof ENEMY_DEFS)[T] extends { boss: true } ? T : never }[EnemyType];

/** Enemies by type, looked up with any string. */
export const ENEMIES: Record<string, EnemyDef> = ENEMY_DEFS;

/** Poison: share of the hit's power dealt per second, and how long it lasts. */
export let VENOM_SHARE = 0.05;
export let VENOM_TIME = 4;

export let FLOOR_HP_BASE = 120;
export let FLOOR_HP_GROWTH = 1.34;
export let FLOOR_POWER_BASE = 24;
export let FLOOR_POWER_GROWTH = 1.255;
export let FLOOR_XP_BASE = 6;
export let FLOOR_XP_GROWTH = 1.36;
export let FLOOR_GOLD_BASE = 3;
export let FLOOR_GOLD_GROWTH = 1.3;

/**
 * Enemy strength grows by a fixed factor per level of depth up to the knee,
 * then more gently, so the top of a tower is a slope rather than a wall.
 */
export let DEPTH_KNEE = 7;
export let DEPTH_SOFTEN = 0.86;
/**
 * The last floors of every tower ease further: the last `TOP_EASE_FLOORS`
 * floors each grow by `TOP_EASE` of what the depth curve would give them.
 * Gear stops improving near a tower's top and only levels are left, which buy
 * a smaller share of a climber's strength the higher they get, so the same
 * growth per floor took ever more levels (the Twin Fangs' last two floors took
 * 41% of its climb). It is counted within each tower and does not carry into
 * the next one: easing by depth instead halved enemy growth for every deeper
 * tower and let towers III to V go by in under an hour each.
 */
export let TOP_EASE_FLOORS = 2;
export let TOP_EASE = 0.58;

/**
 * Past the top of the second tower enemies grow more gently again, and so do
 * the rewards: gear tiers and levels cannot keep up with the early rate, and
 * levels would run into the hundreds.
 */
export let LATE_KNEE = 20;
/**
 * Past the second tower the usual hit also counts for more against armor, by
 * this much per depth, as gear tiers and points keep piling armor on: without
 * it armor would stop nearly every hit by the last tower, and Iron Will, which
 * caps hits at the usual size, would make the knight all but untouchable.
 * Armor keeps the same grip in every tower instead.
 */
export let HIT_GROWTH = 1.07;

/** How big the usual enemy hit at a depth counts against armor. */
export function hitSize(depth: number): number {
  return HIT_SIZE * Math.pow(HIT_GROWTH, Math.max(0, depth - LATE_KNEE));
}
export let LATE_SOFTEN = 0.33;
export let REWARD_SOFTEN = 0.22;

/** How many growth steps a depth is worth for enemy health and power. */
export function depthSteps(depth: number): number {
  const d = depth - 1;
  const knee = DEPTH_KNEE - 1;
  const late = LATE_KNEE - 1;
  if (d <= knee) return d;
  if (d <= late) return knee + (d - knee) * DEPTH_SOFTEN;
  return knee + (late - knee) * DEPTH_SOFTEN + (d - late) * LATE_SOFTEN;
}

/** Growth steps for enemies on a floor (1-based) of a tower: its depth's, eased over the tower's last floors. */
export function enemySteps(tower: TowerDef, floor: number): number {
  let steps = depthSteps(floorDepth(tower, floor));
  // Each of the last floors grows by TOP_EASE of what it otherwise would. Past LATE_KNEE the late knee
  // eases everything instead, and the later towers were tuned without this.
  for (let f = Math.max(2, tower.floors.length - TOP_EASE_FLOORS + 1); f <= floor && floorDepth(tower, f) <= LATE_KNEE; f++) {
    steps -= (1 - TOP_EASE) * (depthSteps(floorDepth(tower, f)) - depthSteps(floorDepth(tower, f - 1)));
  }
  return steps;
}

/**
 * An elite's health as a multiple of an ordinary enemy's of its type. For the
 * same reason as the second knee, a fixed multiple would cost a deep climber
 * many more levels than a shallow one, so from depth `ELITE_HP_FADE_FROM` to
 * `LATE_KNEE` elites get a little lighter with every level of depth (Fang
 * Root, depth 19: 1.78). Past it the late knee eases everything instead, and
 * elites are back to full weight: the later towers were tuned with them.
 */
export let ELITE_HP = 2.2;
export let ELITE_HP_FADE_FROM = 12;
export let ELITE_HP_FADE = 0.06;
export let ELITE_HP_MIN = 1.5;
export let ELITE_POWER = 1.25;

export function eliteHp(depth: number): number {
  // Past LATE_KNEE the late knee eases everything instead, and the later towers were tuned with full elites.
  if (depth > LATE_KNEE) return ELITE_HP;
  return Math.max(ELITE_HP_MIN, ELITE_HP - ELITE_HP_FADE * Math.max(0, depth - ELITE_HP_FADE_FROM));
}
/** How many growth steps a depth is worth for the experience and gold enemies give. */
export function rewardSteps(depth: number): number {
  const d = depth - 1;
  const late = LATE_KNEE - 1;
  return d <= late ? d : late + (d - late) * REWARD_SOFTEN;
}

/* ------------------------------------------------------------------ */
/* Tower rules                                                         */
/* ------------------------------------------------------------------ */

/**
 * Every tower after the first bends how a climber is best built, each a
 * different way (docs/tower-mechanics.md): the Fangs leans on health, the
 * Beacon on power, the Ziggurat on how points are split and the Needle on
 * skills. Rules live in the simulation, so forecasts and the planner count
 * them like anything else.
 */
export type TowerRule = 'stacking' | 'mending' | 'weighing' | 'echoes';

export const TOWER_RULES: Record<TowerRule, { name: string; text: string }> = {
  stacking: { name: 'Stacking venom', text: 'Poison stacks: up to 3 bites at once, each running its own course. A parried bite leaves no poison, nor does one that is dodged, blocked or warded.' },
  mending: { name: 'The sea mends', text: 'Enemies regain 5% of their health every second, unless they are seared by Ember Glyph, burning or wounded by Rend.' },
  weighing: { name: 'The Weighing', text: 'The scales weigh your stat points: the stat with the most points counts 25% more, and every stat with the fewest counts 25% less. A tie for most tips nothing, and an even split is left as it is.' },
  echoes: { name: 'Echoes', text: 'Every skill on a timer echoes a moment later at half strength: half the damage, stun, slow, ward or heal. Skills that come with hits (Cleave, Storm Canto) and skills that never fire do not.' },
};

/** Stacking venom: most poisons running at once. */
export let VENOM_STACKS = 3;
/** The sea mends: share of an enemy's health regained per second; a boss mends half as fast. */
export let MEND_RATE = 0.05;
/** Seconds an Ember Glyph sears an enemy, holding off its mending. */
export let SEAR_TIME = 2;
/** The Weighing: how much more the heaviest stat counts, and less the lightest. */
export let WEIGH = 0.25;
/**
 * Seconds an enemy steadies after a stun wears off, when a new stun does not
 * take. Speed shortens Shield Bash's cooldown below its stun late on, which
 * held every enemy still: a Knight with all his points in speed out-climbed
 * every spread build in the Needle.
 */
export let STUN_GUARD = 0.5;

/** Echoes: strength of an echo, and how long after the skill it comes. */
export let ECHO_SHARE = 0.5;
export let ECHO_DELAY = 0.6;

/* ------------------------------------------------------------------ */
/* Towers                                                              */
/* ------------------------------------------------------------------ */

export interface RoomDef {
  name: string;
  type: RoomType;
  /** First and last grid column the room spans, inclusive (1-based). */
  cols: [number, number];
}

/** Solid masonry that is part of the tower's shape but cannot be entered. */
export interface SceneryDef {
  cols: [number, number];
  /** Finish this block with a pointed roof. */
  roof?: boolean;
}

export interface FloorDef {
  /** Rooms in the order the climber walks through them. */
  rooms: RoomDef[];
  /** Column of the ladder up to the next floor. */
  ladder?: number;
  scenery?: SceneryDef[];
}

/** How a tower looks: its map roof, room styles, banner and tune are all keyed by this. */
export type TowerTheme = 'spire' | 'fangs' | 'beacon' | 'ziggurat' | 'needle';

export interface TowerDef {
  id: string;
  numeral: string;
  name: string;
  /** One line shown at the gate. */
  blurb: string;
  theme: TowerTheme;
  columns: number;
  /** Depth added to every floor: floor 1 of this tower is as hard as depth `baseDepth + 1`. */
  baseDepth: number;
  boss: string;
  /** Enemy types by floor: the last entry whose `from` is not above the floor applies. */
  pools: { from: number; types: string[] }[];
  /** The tower that must be cleared before this one opens. */
  requires?: string;
  /** The tower's own rule (TOWER_RULES), if it has one. The first tower has none. */
  rule?: TowerRule;
  /** Floors from the ground up. */
  floors: FloorDef[];
}

export const CROOKED_SPIRE: TowerDef = {
  id: 'crooked',
  numeral: 'I',
  name: 'The Crooked Spire',
  blurb: 'A teetering stack of halls under a red roof, with a bell at the top.',
  theme: 'spire',
  columns: 9,
  baseDepth: 0,
  boss: 'warden',
  pools: [
    { from: 1, types: ['slime'] },
    { from: 2, types: ['slime', 'bat'] },
    { from: 3, types: ['slime', 'bat', 'bones'] },
    { from: 5, types: ['bat', 'bones'] },
    { from: 7, types: ['bones', 'wraith', 'bat'] },
    { from: 9, types: ['bones', 'wraith'] },
  ],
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

/**
 * Two thin spires joined by bridges. The climb goes up the east fang, crosses
 * to the west one, crosses back higher up and ends at the east fang's point.
 */
export const TWIN_FANGS: TowerDef = {
  id: 'fangs',
  rule: 'stacking',
  numeral: 'II',
  name: 'The Twin Fangs',
  blurb: 'Two thin spires joined by rope bridges. Its dwellers bite, and the bites are poisoned.',
  theme: 'fangs',
  columns: 9,
  baseDepth: 8,
  boss: 'matriarch',
  requires: 'crooked',
  pools: [
    { from: 1, types: ['spider', 'bat'] },
    { from: 3, types: ['spider', 'serpent'] },
    { from: 5, types: ['spider', 'serpent', 'gargoyle'] },
    { from: 8, types: ['serpent', 'gargoyle', 'wraith'] },
    { from: 10, types: ['serpent', 'gargoyle'] },
  ],
  floors: [
    { ladder: 8, rooms: [{ name: 'The Gate', type: 'gate', cols: [1, 2] }, { name: 'Root Hall', type: 'combat', cols: [3, 5] }, { name: 'East Cellar', type: 'combat', cols: [6, 9] }] },
    { ladder: 6, scenery: [{ cols: [1, 4] }], rooms: [{ name: 'Fang Stair', type: 'combat', cols: [8, 9] }, { name: 'Rookery', type: 'combat', cols: [6, 7] }] },
    { ladder: 8, scenery: [{ cols: [1, 4] }], rooms: [{ name: 'Web Loft', type: 'combat', cols: [6, 7] }, { name: 'Silk Hoard', type: 'treasure', cols: [8, 9] }] },
    { ladder: 2, rooms: [{ name: 'East Landing', type: 'combat', cols: [6, 9] }, { name: 'Low Bridge', type: 'bridge', cols: [5, 5] }, { name: 'West Landing', type: 'combat', cols: [1, 4] }] },
    { ladder: 4, scenery: [{ cols: [6, 9] }], rooms: [{ name: 'Hatchery', type: 'combat', cols: [1, 2] }, { name: 'Shed Skins', type: 'combat', cols: [3, 4] }] },
    { ladder: 2, scenery: [{ cols: [6, 9] }], rooms: [{ name: 'Statue Row', type: 'combat', cols: [3, 4] }, { name: 'Sculptor Cell', type: 'combat', cols: [1, 2] }] },
    { ladder: 3, scenery: [{ cols: [7, 8] }], rooms: [{ name: 'The Pinch', type: 'elite', cols: [2, 3] }] },
    { ladder: 2, scenery: [{ cols: [6, 9] }], rooms: [{ name: 'Venom Still', type: 'combat', cols: [3, 4] }, { name: 'Antidote Store', type: 'treasure', cols: [1, 2] }] },
    { ladder: 8, rooms: [{ name: 'West Landing', type: 'combat', cols: [1, 4] }, { name: 'High Bridge', type: 'bridge', cols: [5, 5] }, { name: 'East Landing', type: 'combat', cols: [6, 9] }] },
    { ladder: 7, scenery: [{ cols: [2, 3], roof: true }], rooms: [{ name: 'Perch', type: 'combat', cols: [8, 9] }, { name: 'Brood Hall', type: 'combat', cols: [6, 7] }] },
    { ladder: 7, rooms: [{ name: 'Fang Root', type: 'elite', cols: [7, 8] }] },
    { rooms: [{ name: 'The Point', type: 'boss', cols: [7, 8] }] },
  ],
};

/**
 * A lighthouse half sunk in the sea: a wide, flooded base on the rocks, a
 * narrow shaft, the gallery that runs round the outside, and the lamp.
 */
export const DROWNED_BEACON: TowerDef = {
  id: 'beacon',
  rule: 'mending',
  numeral: 'III',
  name: 'The Drowned Beacon',
  blurb: 'A lighthouse half sunk in a stormy sea. Its lamp still burns, and something still keeps it.',
  theme: 'beacon',
  columns: 9,
  baseDepth: 18,
  boss: 'keeper',
  requires: 'fangs',
  pools: [
    { from: 1, types: ['jelly', 'crab'] },
    { from: 3, types: ['jelly', 'crab', 'serpent'] },
    { from: 5, types: ['crab', 'drowned', 'jelly'] },
    { from: 8, types: ['drowned', 'crab', 'wraith'] },
    { from: 10, types: ['drowned', 'crab'] },
  ],
  floors: [
    { ladder: 8, rooms: [{ name: 'The Gate', type: 'gate', cols: [1, 2] }, { name: 'Jetty', type: 'bridge', cols: [3, 3] }, { name: 'Boathouse', type: 'combat', cols: [4, 6] }, { name: 'Net Loft', type: 'combat', cols: [7, 9] }] },
    { ladder: 2, rooms: [{ name: 'Tide Pools', type: 'combat', cols: [7, 9] }, { name: 'Flooded Hall', type: 'combat', cols: [4, 6] }, { name: 'Cistern', type: 'combat', cols: [1, 3] }] },
    { ladder: 6, scenery: [{ cols: [7, 9] }], rooms: [{ name: 'Salt Store', type: 'combat', cols: [1, 3] }, { name: 'Bilge Stair', type: 'combat', cols: [4, 6] }] },
    { ladder: 4, rooms: [{ name: 'Oil Room', type: 'combat', cols: [5, 7] }, { name: 'Wick Store', type: 'treasure', cols: [3, 4] }] },
    { ladder: 6, rooms: [{ name: 'Spiral Stair', type: 'corridor', cols: [3, 4] }, { name: 'Barnacle Hall', type: 'combat', cols: [5, 7] }] },
    { ladder: 3, rooms: [{ name: 'Drowned Chapel', type: 'combat', cols: [5, 7] }, { name: 'Bell Buoy', type: 'combat', cols: [3, 4] }] },
    { ladder: 6, rooms: [{ name: 'Chart Room', type: 'combat', cols: [3, 4] }, { name: 'Logbook Hall', type: 'combat', cols: [5, 7] }] },
    { ladder: 4, rooms: [{ name: 'The Undertow', type: 'elite', cols: [4, 7] }] },
    { ladder: 6, rooms: [{ name: 'Lens Store', type: 'treasure', cols: [3, 4] }, { name: 'Weather Room', type: 'combat', cols: [5, 7] }] },
    { ladder: 3, rooms: [{ name: 'East Gallery', type: 'combat', cols: [6, 8] }, { name: 'Storm Walk', type: 'bridge', cols: [5, 5] }, { name: 'West Gallery', type: 'combat', cols: [2, 4] }] },
    { ladder: 5, rooms: [{ name: 'Watch Room', type: 'elite', cols: [3, 6] }] },
    { rooms: [{ name: 'The Lamp', type: 'boss', cols: [4, 6] }] },
  ],
};

/**
 * An upside-down stepped pyramid hung from chains over the desert: it is
 * entered at its point, and every few floors it grows a step wider, up to
 * the throne that spans the whole top.
 */
export const HANGING_ZIGGURAT: TowerDef = {
  id: 'ziggurat',
  rule: 'weighing',
  numeral: 'IV',
  name: 'The Hanging Ziggurat',
  blurb: 'An upside-down pyramid hung from chains over the desert. You enter at its point; its king waits at the wide top.',
  theme: 'ziggurat',
  columns: 9,
  baseDepth: 27,
  boss: 'king',
  requires: 'beacon',
  pools: [
    { from: 1, types: ['scarab', 'bat'] },
    { from: 3, types: ['scarab', 'mummy'] },
    { from: 5, types: ['scarab', 'mummy', 'priest'] },
    { from: 8, types: ['mummy', 'priest', 'gargoyle'] },
    { from: 10, types: ['mummy', 'priest', 'scarab'] },
  ],
  floors: [
    { ladder: 6, rooms: [{ name: 'The Gate', type: 'gate', cols: [4, 5] }, { name: 'Tip Shrine', type: 'corridor', cols: [6, 6] }] },
    { ladder: 4, rooms: [{ name: 'Scarab Pit', type: 'combat', cols: [5, 6] }, { name: 'Dust Stair', type: 'corridor', cols: [4, 4] }] },
    { ladder: 7, rooms: [{ name: 'Low Vault', type: 'combat', cols: [3, 4] }, { name: 'Weighing Hall', type: 'combat', cols: [5, 7] }] },
    { ladder: 3, rooms: [{ name: 'Embalmers', type: 'combat', cols: [6, 7] }, { name: 'Canopic Store', type: 'treasure', cols: [3, 5] }] },
    { ladder: 7, rooms: [{ name: 'Hall of Chains', type: 'combat', cols: [3, 5] }, { name: 'Jade Steps', type: 'combat', cols: [6, 7] }] },
    { ladder: 2, rooms: [{ name: 'Sun Court', type: 'combat', cols: [6, 8] }, { name: 'Glyph Hall', type: 'combat', cols: [4, 5] }, { name: 'Priest Cells', type: 'combat', cols: [2, 3] }] },
    { ladder: 7, rooms: [{ name: 'Mirror Hall', type: 'combat', cols: [2, 4] }, { name: 'Incense Walk', type: 'corridor', cols: [5, 6] }, { name: 'Gold Store', type: 'treasure', cols: [7, 8] }] },
    { ladder: 4, scenery: [{ cols: [2, 3] }], rooms: [{ name: 'The Weighing', type: 'elite', cols: [4, 8] }] },
    { ladder: 8, scenery: [{ cols: [1, 2] }], rooms: [{ name: 'Star Chart', type: 'combat', cols: [3, 5] }, { name: 'Lamp Hall', type: 'combat', cols: [6, 9] }] },
    { ladder: 2, rooms: [{ name: 'Sky Court', type: 'combat', cols: [7, 9] }, { name: 'Chain Bridge', type: 'bridge', cols: [6, 6] }, { name: 'Throne Walk', type: 'combat', cols: [3, 5] }, { name: 'Hanging Garden', type: 'treasure', cols: [1, 2] }] },
    { ladder: 4, scenery: [{ cols: [6, 9] }], rooms: [{ name: 'Antechamber', type: 'elite', cols: [1, 5] }] },
    { rooms: [{ name: 'The Sun Throne', type: 'boss', cols: [1, 9] }] },
  ],
};

/**
 * A needle of black glass, three columns wide, with islands of glass that
 * float beside it and are reached on bridges of starlight.
 */
export const STARLESS_NEEDLE: TowerDef = {
  id: 'needle',
  rule: 'echoes',
  numeral: 'V',
  name: 'The Starless Needle',
  blurb: 'A needle of black glass that drank the stars. The last one is caged at its tip.',
  theme: 'needle',
  columns: 9,
  baseDepth: 37,
  boss: 'eclipse',
  requires: 'ziggurat',
  pools: [
    { from: 1, types: ['glass', 'wraith'] },
    { from: 3, types: ['glass', 'eye'] },
    { from: 5, types: ['glass', 'eye', 'herald'] },
    { from: 8, types: ['herald', 'eye', 'glass'] },
    { from: 10, types: ['herald', 'glass'] },
  ],
  floors: [
    { ladder: 5, rooms: [{ name: 'The Gate', type: 'gate', cols: [1, 2] }, { name: 'Starwalk', type: 'bridge', cols: [3, 3] }, { name: 'Needle Foot', type: 'combat', cols: [4, 6] }] },
    { ladder: 4, rooms: [{ name: 'Glass Stair', type: 'combat', cols: [5, 6] }, { name: 'Echo Cell', type: 'corridor', cols: [4, 4] }] },
    { ladder: 9, rooms: [{ name: 'Prism Hall', type: 'combat', cols: [4, 6] }, { name: 'East Span', type: 'bridge', cols: [7, 7] }, { name: 'Shard Isle', type: 'treasure', cols: [8, 9] }] },
    { ladder: 4, rooms: [{ name: 'Isle Crown', type: 'combat', cols: [8, 9] }, { name: 'High Span', type: 'bridge', cols: [7, 7] }, { name: 'Hollow Hall', type: 'combat', cols: [4, 6] }] },
    { ladder: 6, scenery: [{ cols: [1, 2], roof: true }], rooms: [{ name: 'Black Choir', type: 'combat', cols: [4, 5] }, { name: 'Lens Cell', type: 'corridor', cols: [6, 6] }] },
    { ladder: 2, rooms: [{ name: 'Orrery', type: 'combat', cols: [4, 6] }, { name: 'West Span', type: 'bridge', cols: [3, 3] }, { name: 'Comet Isle', type: 'combat', cols: [1, 2] }] },
    { ladder: 5, rooms: [{ name: 'Moon Isle', type: 'treasure', cols: [1, 2] }, { name: 'Low Span', type: 'bridge', cols: [3, 3] }, { name: 'Hall of Echoes', type: 'combat', cols: [4, 6] }] },
    { ladder: 5, scenery: [{ cols: [8, 9], roof: true }], rooms: [{ name: 'The Gaze', type: 'elite', cols: [4, 6] }] },
    { ladder: 8, rooms: [{ name: 'Star Vault', type: 'combat', cols: [4, 6] }, { name: 'Far Span', type: 'bridge', cols: [7, 7] }, { name: 'Nova Isle', type: 'combat', cols: [8, 9] }] },
    { ladder: 5, rooms: [{ name: 'Nova Rise', type: 'combat', cols: [8, 9] }, { name: 'Thin Span', type: 'bridge', cols: [7, 7] }, { name: 'Needle Eye', type: 'combat', cols: [4, 6] }] },
    { ladder: 5, scenery: [{ cols: [1, 2], roof: true }], rooms: [{ name: 'The Last Hall', type: 'elite', cols: [4, 6] }] },
    { rooms: [{ name: 'The Cage', type: 'boss', cols: [4, 6] }] },
  ],
};

/** Every tower, in the order they are climbed. A new tower goes in here once; `TOWERS` and `TOWER_ORDER` follow. */
const TOWER_LIST: TowerDef[] = [CROOKED_SPIRE, TWIN_FANGS, DROWNED_BEACON, HANGING_ZIGGURAT, STARLESS_NEEDLE];
export const TOWERS: Record<string, TowerDef> = Object.fromEntries(TOWER_LIST.map((t) => [t.id, t]));
export const TOWER_ORDER: string[] = TOWER_LIST.map((t) => t.id);

/** A tower's place in the order, from 1: its band of ranks. */
export function towerTier(tower: TowerDef): number {
  return Math.max(1, TOWER_ORDER.indexOf(tower.id) + 1);
}

/** How hard a floor is, counted across towers. Floor is 1-based. */
export function floorDepth(tower: TowerDef, floor: number): number {
  return tower.baseDepth + floor;
}

/** Which enemy types roam a floor (1-based) of a tower. */
export function floorEnemyPool(tower: TowerDef, floor: number): string[] {
  let types = tower.pools[0].types;
  for (const pool of tower.pools) if (pool.from <= floor) types = pool.types;
  return types;
}

/** Leftmost and rightmost column a floor's rooms occupy. */
export function floorExtent(floor: FloorDef): [number, number] {
  let a = Infinity;
  let b = -Infinity;
  for (const r of floor.rooms) {
    a = Math.min(a, r.cols[0]);
    b = Math.max(b, r.cols[1]);
  }
  return [a, b];
}

/*
 * Floor shapes are worked out once per floor: the tower map and the minimap
 * ask for them on every frame, and towers never change shape.
 */
const columnsOf = new WeakMap<FloorDef, ReadonlySet<number>>();
const runsOf = new WeakMap<FloorDef, readonly (readonly [number, number])[]>();
const NO_COLUMNS: ReadonlySet<number> = new Set();

/** Columns of a floor that hold masonry: rooms and scenery, but not open-air bridges. */
export function floorColumns(floor: FloorDef | undefined): ReadonlySet<number> {
  if (!floor) return NO_COLUMNS;
  let cols = columnsOf.get(floor);
  if (!cols) {
    const out = new Set<number>();
    for (const r of floor.rooms) {
      if (r.type === 'bridge') continue;
      for (let c = r.cols[0]; c <= r.cols[1]; c++) out.add(c);
    }
    for (const s of floor.scenery ?? []) for (let c = s.cols[0]; c <= s.cols[1]; c++) out.add(c);
    columnsOf.set(floor, (cols = out));
  }
  return cols;
}

/** Every stretch of a floor that shows on a map (rooms, bridges and scenery), merged into runs. */
export function floorRuns(floor: FloorDef): readonly (readonly [number, number])[] {
  let runs = runsOf.get(floor);
  if (!runs) {
    const cols = new Set(floorColumns(floor));
    for (const r of floor.rooms) for (let c = r.cols[0]; c <= r.cols[1]; c++) cols.add(c);
    const sorted = [...cols].sort((a, b) => a - b);
    const out: [number, number][] = [];
    for (const c of sorted) {
      const last = out[out.length - 1];
      if (last && last[1] === c - 1) last[1] = c;
      else out.push([c, c]);
    }
    runsOf.set(floor, (runs = out));
  }
  return runs;
}

/* Phase durations in seconds. */
export let T_GATE = 12;
export let T_INTRO = 1.4;
export let T_WALK = 1.2;
export let T_CLIMB = 1.5;
export let T_LOOT = 1.4;
export let T_NEXT_ENEMY = 0.7;
export let T_DEAD = 1.8;
export let T_VICTORY = 3.2;
export let ROOM_HEAL = 0.1;

/**
 * Bonus gold paid when a climb ends. It grows with the depth reached and is
 * nothing for a tower's first floor, so retreating at once earns nothing.
 */
export function climbReward(tower: TowerDef, floor: number, outcome: Outcome): number {
  const worth = (depth: number) => 10 * (depth - 1) * depth;
  const base = worth(floorDepth(tower, floor)) - worth(floorDepth(tower, 1));
  return Math.round(outcome === 'cleared' ? base * 1.5 + 300 : base);
}

/* ------------------------------------------------------------------ */
/* Tuning dials                                                        */
/* ------------------------------------------------------------------ */

/** XP an elite gives, as a multiple of an ordinary enemy's. */
export let ELITE_XP = 3;
/** Gold an elite and a boss give, as multiples of an ordinary enemy's. */
export let ELITE_GOLD = 4;
export let BOSS_GOLD = 15;
/** Each kill's gold is rolled between `GOLD_ROLL_MIN` and `GOLD_ROLL_MIN + GOLD_ROLL_SPAN` times its base. */
export let GOLD_ROLL_MIN = 0.8;
export let GOLD_ROLL_SPAN = 0.4;
/** A crit's damage, as a multiple of a plain hit (gear's `critDamage` adds to it). */
export let CRIT_MULT = 2;
/**
 * Skills feel speed to this power (0.25: the fourth root). At 0.5 a speed
 * Knight kept Bulwark up nearly nonstop and cleared the Ziggurat in a fifth of
 * the time; stat points now strengthen skills instead (`bashArmor` and the
 * rest in `SKILL_NUMBERS`).
 */
export let TEMPO_POWER = 0.25;
/** Chance that a combat room holds three enemies instead of two. */
export let ROOM_THREE_CHANCE = 0.45;
/** Caps on the chance to avoid a hit and on cooldown haste. */
export let AVOID_CAP = 0.6;
export let HASTE_CAP = 0.6;
/**
 * How much of what is worn the Weighing weighs: 1 weighs points and gear
 * alike (the game), 0 weighs only the stat points; in between, that share
 * of the rest.
 */
export let WEIGH_GEAR = 1;

/**
 * Diminishing returns on a stat's total, off by default (knee 0). Above
 * `knee` times the class's base, the stat grows at the power `falloff` of the
 * excess (slope 1 at the knee, so the first points past it feel the same).
 */
export const STAT_CURVE: Record<StatId, { knee: number; falloff: number }> = {
  health: { knee: 0, falloff: 1 },
  armor: { knee: 0, falloff: 1 },
  power: { knee: 0, falloff: 1 },
  speed: { knee: 0, falloff: 1 },
};

/**
 * Multipliers on every enemy of a tower: health, power, and the XP and gold
 * they give. 1 unless named here. The Needle's enemies hit 15% softer: its
 * echoes double every skill on a cooldown, so it felt the slower cooldowns
 * of `TEMPO_POWER` 0.25 twice over (the Knight went from about 5 hours to
 * failing to clear in 12).
 */
const TOWER_TUNE_SET: Record<string, Partial<{ hp: number; power: number; xp: number; gold: number }>> = { needle: { power: 0.85 } };
export const TOWER_TUNE: Record<string, { hp: number; power: number; xp: number; gold: number }> = Object.fromEntries(
  TOWER_LIST.map((t) => [t.id, { hp: 1, power: 1, xp: 1, gold: 1, ...TOWER_TUNE_SET[t.id] }]),
);

/**
 * Every single-number tuning constant above, by its name, with the family it
 * belongs to, for the tuning suite (`tuning.ts`). Only this module can assign
 * its own bindings, so the setters live here; modules that import them see a
 * changed value at once.
 */
export const SCALAR_DIALS: Record<string, { family: string; get: () => number; set: (v: number) => void }> = {
  POINTS_PER_LEVEL: { family: 'levels', get: () => POINTS_PER_LEVEL, set: (v) => (POINTS_PER_LEVEL = v) },
  SKILL_MAX_RANK: { family: 'skills', get: () => SKILL_MAX_RANK, set: (v) => (SKILL_MAX_RANK = v) },
  TRAIN_XP_BASE: { family: 'skills', get: () => TRAIN_XP_BASE, set: (v) => (TRAIN_XP_BASE = v) },
  TRAIN_XP_POWER: { family: 'skills', get: () => TRAIN_XP_POWER, set: (v) => (TRAIN_XP_POWER = v) },
  TRAIN_GOLD_SHARE: { family: 'skills', get: () => TRAIN_GOLD_SHARE, set: (v) => (TRAIN_GOLD_SHARE = v) },
  POINT_SHARE: { family: 'levels', get: () => POINT_SHARE, set: (v) => (POINT_SHARE = v) },
  GROWTH_CURVE: { family: 'levels', get: () => GROWTH_CURVE, set: (v) => (GROWTH_CURVE = v) },
  LEVEL_CAP: { family: 'levels', get: () => LEVEL_CAP, set: (v) => (LEVEL_CAP = v) },
  FIRST_LEVEL_XP: { family: 'levels', get: () => FIRST_LEVEL_XP, set: (v) => (FIRST_LEVEL_XP = v) },
  XP_CURVE_BASE: { family: 'levels', get: () => XP_CURVE_BASE, set: (v) => (XP_CURVE_BASE = v) },
  XP_CURVE_POWER: { family: 'levels', get: () => XP_CURVE_POWER, set: (v) => (XP_CURVE_POWER = v) },
  FLOOR_XP_BASE: { family: 'levels', get: () => FLOOR_XP_BASE, set: (v) => (FLOOR_XP_BASE = v) },
  FLOOR_XP_GROWTH: { family: 'levels', get: () => FLOOR_XP_GROWTH, set: (v) => (FLOOR_XP_GROWTH = v) },
  REWARD_SOFTEN: { family: 'levels', get: () => REWARD_SOFTEN, set: (v) => (REWARD_SOFTEN = v) },
  ELITE_XP: { family: 'levels', get: () => ELITE_XP, set: (v) => (ELITE_XP = v) },

  BASE_CRIT: { family: 'stats', get: () => BASE_CRIT, set: (v) => (BASE_CRIT = v) },
  MAX_CRIT: { family: 'stats', get: () => MAX_CRIT, set: (v) => (MAX_CRIT = v) },
  CRIT_MULT: { family: 'stats', get: () => CRIT_MULT, set: (v) => (CRIT_MULT = v) },
  TEMPO_POWER: { family: 'stats', get: () => TEMPO_POWER, set: (v) => (TEMPO_POWER = v) },
  HIT_SIZE: { family: 'stats', get: () => HIT_SIZE, set: (v) => (HIT_SIZE = v) },
  USUAL_HIT: { family: 'stats', get: () => USUAL_HIT, set: (v) => (USUAL_HIT = v) },
  HIT_GROWTH: { family: 'stats', get: () => HIT_GROWTH, set: (v) => (HIT_GROWTH = v) },
  ROOM_HEAL: { family: 'stats', get: () => ROOM_HEAL, set: (v) => (ROOM_HEAL = v) },
  AVOID_CAP: { family: 'stats', get: () => AVOID_CAP, set: (v) => (AVOID_CAP = v) },
  HASTE_CAP: { family: 'stats', get: () => HASTE_CAP, set: (v) => (HASTE_CAP = v) },
  HIT_SPREAD: { family: 'stats', get: () => HIT_SPREAD, set: (v) => (HIT_SPREAD = v) },

  FLOOR_HP_BASE: { family: 'enemy', get: () => FLOOR_HP_BASE, set: (v) => (FLOOR_HP_BASE = v) },
  FLOOR_HP_GROWTH: { family: 'enemy', get: () => FLOOR_HP_GROWTH, set: (v) => (FLOOR_HP_GROWTH = v) },
  FLOOR_POWER_BASE: { family: 'enemy', get: () => FLOOR_POWER_BASE, set: (v) => (FLOOR_POWER_BASE = v) },
  FLOOR_POWER_GROWTH: { family: 'enemy', get: () => FLOOR_POWER_GROWTH, set: (v) => (FLOOR_POWER_GROWTH = v) },
  DEPTH_KNEE: { family: 'enemy', get: () => DEPTH_KNEE, set: (v) => (DEPTH_KNEE = v) },
  DEPTH_SOFTEN: { family: 'enemy', get: () => DEPTH_SOFTEN, set: (v) => (DEPTH_SOFTEN = v) },
  TOP_EASE_FLOORS: { family: 'enemy', get: () => TOP_EASE_FLOORS, set: (v) => (TOP_EASE_FLOORS = v) },
  TOP_EASE: { family: 'enemy', get: () => TOP_EASE, set: (v) => (TOP_EASE = v) },
  LATE_KNEE: { family: 'enemy', get: () => LATE_KNEE, set: (v) => (LATE_KNEE = v) },
  LATE_SOFTEN: { family: 'enemy', get: () => LATE_SOFTEN, set: (v) => (LATE_SOFTEN = v) },
  ELITE_HP: { family: 'enemy', get: () => ELITE_HP, set: (v) => (ELITE_HP = v) },
  ELITE_HP_FADE_FROM: { family: 'enemy', get: () => ELITE_HP_FADE_FROM, set: (v) => (ELITE_HP_FADE_FROM = v) },
  ELITE_HP_FADE: { family: 'enemy', get: () => ELITE_HP_FADE, set: (v) => (ELITE_HP_FADE = v) },
  ELITE_HP_MIN: { family: 'enemy', get: () => ELITE_HP_MIN, set: (v) => (ELITE_HP_MIN = v) },
  ELITE_POWER: { family: 'enemy', get: () => ELITE_POWER, set: (v) => (ELITE_POWER = v) },
  ENEMY_HP_SPREAD: { family: 'enemy', get: () => ENEMY_HP_SPREAD, set: (v) => (ENEMY_HP_SPREAD = v) },
  ENEMY_POWER_SPREAD: { family: 'enemy', get: () => ENEMY_POWER_SPREAD, set: (v) => (ENEMY_POWER_SPREAD = v) },
  ENEMY_HEAVY_CHANCE: { family: 'enemy', get: () => ENEMY_HEAVY_CHANCE, set: (v) => (ENEMY_HEAVY_CHANCE = v) },
  ENEMY_HEAVY_MULT: { family: 'enemy', get: () => ENEMY_HEAVY_MULT, set: (v) => (ENEMY_HEAVY_MULT = v) },
  ENEMY_FURY: { family: 'enemy', get: () => ENEMY_FURY, set: (v) => (ENEMY_FURY = v) },
  FURY_GRACE: { family: 'enemy', get: () => FURY_GRACE, set: (v) => (FURY_GRACE = v) },
  FURY_MAX: { family: 'enemy', get: () => FURY_MAX, set: (v) => (FURY_MAX = v) },
  ENRAGE_AFTER: { family: 'enemy', get: () => ENRAGE_AFTER, set: (v) => (ENRAGE_AFTER = v) },
  VENOM_SHARE: { family: 'enemy', get: () => VENOM_SHARE, set: (v) => (VENOM_SHARE = v) },
  VENOM_TIME: { family: 'enemy', get: () => VENOM_TIME, set: (v) => (VENOM_TIME = v) },
  ROOM_THREE_CHANCE: { family: 'enemy', get: () => ROOM_THREE_CHANCE, set: (v) => (ROOM_THREE_CHANCE = v) },

  VENOM_STACKS: { family: 'rule', get: () => VENOM_STACKS, set: (v) => (VENOM_STACKS = v) },
  MEND_RATE: { family: 'rule', get: () => MEND_RATE, set: (v) => (MEND_RATE = v) },
  SEAR_TIME: { family: 'rule', get: () => SEAR_TIME, set: (v) => (SEAR_TIME = v) },
  WEIGH: { family: 'rule', get: () => WEIGH, set: (v) => (WEIGH = v) },
  WEIGH_GEAR: { family: 'rule', get: () => WEIGH_GEAR, set: (v) => (WEIGH_GEAR = v) },
  STUN_GUARD: { family: 'rule', get: () => STUN_GUARD, set: (v) => (STUN_GUARD = v) },
  ECHO_SHARE: { family: 'rule', get: () => ECHO_SHARE, set: (v) => (ECHO_SHARE = v) },
  ECHO_DELAY: { family: 'rule', get: () => ECHO_DELAY, set: (v) => (ECHO_DELAY = v) },

  FLOOR_GOLD_BASE: { family: 'gold', get: () => FLOOR_GOLD_BASE, set: (v) => (FLOOR_GOLD_BASE = v) },
  FLOOR_GOLD_GROWTH: { family: 'gold', get: () => FLOOR_GOLD_GROWTH, set: (v) => (FLOOR_GOLD_GROWTH = v) },
  ELITE_GOLD: { family: 'gold', get: () => ELITE_GOLD, set: (v) => (ELITE_GOLD = v) },
  BOSS_GOLD: { family: 'gold', get: () => BOSS_GOLD, set: (v) => (BOSS_GOLD = v) },
  GOLD_ROLL_MIN: { family: 'gold', get: () => GOLD_ROLL_MIN, set: (v) => (GOLD_ROLL_MIN = v) },
  GOLD_ROLL_SPAN: { family: 'gold', get: () => GOLD_ROLL_SPAN, set: (v) => (GOLD_ROLL_SPAN = v) },

  BAND_RANKS: { family: 'gear', get: () => BAND_RANKS, set: (v) => (BAND_RANKS = v) },
  RANK_GROWTH: { family: 'gear', get: () => RANK_GROWTH, set: (v) => (RANK_GROWTH = v) },
  BAND_SHARE: { family: 'gear', get: () => BAND_SHARE, set: (v) => (BAND_SHARE = v) },
  BAND_START: { family: 'gear', get: () => BAND_START, set: (v) => (BAND_START = v) },
  BAND_SIZE_SOFT: { family: 'gear', get: () => BAND_SIZE_SOFT, set: (v) => (BAND_SIZE_SOFT = v) },
  ASCEND_RANKS: { family: 'gear', get: () => ASCEND_RANKS, set: (v) => (ASCEND_RANKS = v) },
  ASCEND_STEP: { family: 'gear', get: () => ASCEND_STEP, set: (v) => (ASCEND_STEP = v) },
  UP_PAY: { family: 'gear', get: () => UP_PAY, set: (v) => (UP_PAY = v) },
  SIG_STEPS: { family: 'gear', get: () => SIG_STEPS, set: (v) => (SIG_STEPS = v) },
  FORM_START: { family: 'gear', get: () => FORM_START, set: (v) => (FORM_START = v) },
  REFORGE: { family: 'gear', get: () => REFORGE, set: (v) => (REFORGE = v) },
  DROP_COMMON: { family: 'gear', get: () => DROP_COMMON, set: (v) => (DROP_COMMON = v) },
  DROP_RARE: { family: 'gear', get: () => DROP_RARE, set: (v) => (DROP_RARE = v) },
  ELITE_COMMONS: { family: 'gear', get: () => ELITE_COMMONS, set: (v) => (ELITE_COMMONS = v) },
  ELITE_RARE: { family: 'gear', get: () => ELITE_RARE, set: (v) => (ELITE_RARE = v) },
  DROP_BOTTOM: { family: 'gear', get: () => DROP_BOTTOM, set: (v) => (DROP_BOTTOM = v) },
  DROP_TOP: { family: 'gear', get: () => DROP_TOP, set: (v) => (DROP_TOP = v) },
  MAX_COST: { family: 'gear', get: () => MAX_COST, set: (v) => (MAX_COST = v) },

  T_GATE: { family: 'pace', get: () => T_GATE, set: (v) => (T_GATE = v) },
  T_INTRO: { family: 'pace', get: () => T_INTRO, set: (v) => (T_INTRO = v) },
  T_WALK: { family: 'pace', get: () => T_WALK, set: (v) => (T_WALK = v) },
  T_CLIMB: { family: 'pace', get: () => T_CLIMB, set: (v) => (T_CLIMB = v) },
  T_LOOT: { family: 'pace', get: () => T_LOOT, set: (v) => (T_LOOT = v) },
  T_NEXT_ENEMY: { family: 'pace', get: () => T_NEXT_ENEMY, set: (v) => (T_NEXT_ENEMY = v) },
  T_DEAD: { family: 'pace', get: () => T_DEAD, set: (v) => (T_DEAD = v) },
  T_VICTORY: { family: 'pace', get: () => T_VICTORY, set: (v) => (T_VICTORY = v) },
};
