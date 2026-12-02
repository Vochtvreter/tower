import type { BonusStat, ClassId, EffectId, Outcome, Rarity, RoomType, Slot, StatId } from './types';

/* ------------------------------------------------------------------ */
/* Classes                                                             */
/* ------------------------------------------------------------------ */

export interface ClassDef {
  id: ClassId;
  name: string;
  heroName: string;
  tagline: string;
  accent: string;
  /** Stats before any points or items. Levels add nothing on their own: they bring points to spend. */
  base: Record<StatId, number>;
  /** 1..5 pips shown on the class select screen. */
  pips: Record<StatId, number>;
  /** The item type this class uses in each slot. Climbers start with nothing equipped. */
  gear: Partial<Record<Slot, string>>;
  attackVerb: string;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  knight: {
    id: 'knight',
    name: 'Knight',
    heroName: 'Garrick',
    tagline: 'Sword and shield. Soaks up hits behind heavy armor and wears enemies down.',
    accent: '#ffb84a',
    base: { health: 200, armor: 12, power: 15, speed: 1.0 },
    pips: { health: 4, armor: 5, power: 3, speed: 2 },
    gear: { weapon: 'sword', offhand: 'shield', armor: 'mail' },
    attackVerb: 'slashes',
  },
  spellwright: {
    id: 'spellwright',
    name: 'Spellwright',
    heroName: 'Isolde',
    tagline: 'Casts from books. Fragile, but ends fights fast with written spells.',
    accent: '#3fe0c5',
    base: { health: 150, armor: 3, power: 18, speed: 1.15 },
    pips: { health: 2, armor: 1, power: 5, speed: 4 },
    gear: { weapon: 'grimoire', offhand: 'codex', armor: 'robe' },
    attackVerb: 'blasts',
  },
};

/** What one spent stat point buys. */
export const POINT_VALUE: Record<StatId, number> = {
  health: 22,
  armor: 3.9,
  power: 2.3,
  speed: 0.03,
};

/** Every level gives this many points; it is all a level gives, so how they are spent is the build. */
export const POINTS_PER_LEVEL = 4;

/**
 * Enemies grow fiercer the longer a fight lasts: after a few seconds' grace,
 * each second adds this share to an enemy's damage. Ending fights fast is a
 * defense of its own, which is the job health cannot do.
 */
export const ENEMY_FURY = 0.03;
export const FURY_GRACE = 5;
/** Fury stops growing here: an enemy never hits more than this many times as hard. */
export const FURY_MAX = 2;

/** How much harder an enemy hits after fighting for `age` seconds. */
export function furyOf(age: number): number {
  return Math.min(FURY_MAX, 1 + ENEMY_FURY * Math.max(0, age - FURY_GRACE));
}

export const STAT_INFO: Record<BonusStat, { name: string; hint: string; color: string }> = {
  health: { name: 'Health', hint: 'You fall when it reaches 0. Every heal and ward is a share of it, and it carries you through the big hits armor cannot stop.', color: '#e5484d' },
  armor: { name: 'Armor', hint: 'Blocks a share of each hit you take: most of small, quick bites, little of big slams.', color: '#6c9bf0' },
  power: { name: 'Power', hint: 'Damage each of your hits deals. Big hits punch through enemy armor; small ones glance off it. Enemies hit harder the longer a fight lasts, so a quick kill is a defense too.', color: '#ffb84a' },
  speed: { name: 'Speed', hint: 'How often you act: hits per second, and, half as strongly, how fast your skills come back.', color: '#8be05c' },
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
  // Small power and armor values keep a decimal, so +5.5 and +6.5 do not both read as 6.
  if ((stat === 'power' || stat === 'armor') && value < 10 && value % 1 !== 0) return value.toFixed(1);
  return String(Math.round(value));
}

export function xpToNext(level: number): number {
  return Math.round(30 * Math.pow(level, 1.62));
}

/**
 * How big a hit counts as for armor when it is the usual size for its depth.
 * Enemy hits are measured against this; a climber's hits count as the damage
 * they deal.
 */
export const HIT_SIZE = 100;
/**
 * The usual enemy hit at a depth, as a share of that depth's base enemy power:
 * the enemies that roam deep floors (Bone Guards, Serpents, Gargoyles) hit a
 * bit above the base. Bats and spiders come in under it, wraiths and bosses over.
 */
export const USUAL_HIT = 1.2;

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
  /** What the skill does with no tree upgrades. The UI shows `skillText` from sim.ts, which counts them. */
  desc: string;
  /** Level at which a class skill unlocks. Tree skills have none: a skill point unlocks them. */
  unlock: number;
  kind: 'nth' | 'cooldown' | 'passive';
  cooldown?: number;
  nth?: number;
  /** Unlocked with a skill point in the skill tree rather than by level. */
  tree?: boolean;
}

export const SKILLS: Record<string, SkillDef> = {
  cleave: { id: 'cleave', classId: 'knight', name: 'Cleave', desc: 'Every 4th hit swings wide for 220% power.', unlock: 1, kind: 'nth', nth: 4 },
  bash: { id: 'bash', classId: 'knight', name: 'Shield Bash', desc: "Every 8s: hit for 100% power, stun the enemy for 1.5s and knock the fury out of it: the fight's clock starts over.", unlock: 3, kind: 'cooldown', cooldown: 8 },
  ironwill: { id: 'ironwill', classId: 'knight', name: 'Iron Will', desc: 'Your armor holds against big hits: none counts as more than 25% over a usual one. Poison hurts you half as much. While below half health, your armor counts 40% higher.', unlock: 5, kind: 'passive' },
  secondwind: { id: 'secondwind', classId: 'knight', name: 'Second Wind', desc: 'When below 35% health, heal 30% of your health. Comes back after 120s, or sooner as you are hurt: hits that take 67% of your health in all bring it back at once.', unlock: 8, kind: 'cooldown', cooldown: 120 },
  bulwark: { id: 'bulwark', classId: 'knight', name: 'Bulwark', desc: 'Every 10s, raise your shield to block the next hit completely.', unlock: 10, kind: 'cooldown', cooldown: 10 },

  ember: { id: 'ember', classId: 'spellwright', name: 'Ember Glyph', desc: 'Every 6s: burn the enemy for 180% power.', unlock: 1, kind: 'cooldown', cooldown: 6 },
  ward: { id: 'ward', classId: 'spellwright', name: 'Ward Page', desc: 'Every 14s: a ward absorbs damage equal to 10% of your health.', unlock: 3, kind: 'cooldown', cooldown: 14 },
  frost: { id: 'frost', classId: 'spellwright', name: 'Frost Script', desc: 'Every 9s: hit for 120% power and slow the enemy by 40% for 4s.', unlock: 5, kind: 'cooldown', cooldown: 9 },
  siphon: { id: 'siphon', classId: 'spellwright', name: 'Siphon Verse', desc: 'Heal for 7% of all damage you deal.', unlock: 8, kind: 'passive' },
  storm: { id: 'storm', classId: 'spellwright', name: 'Storm Canto', desc: 'Every 5th hit echoes for another 120% power.', unlock: 10, kind: 'nth', nth: 5 },

  /* Tree skills: unlocked with skill points (see TREE). */
  rend: { id: 'rend', classId: 'knight', name: 'Rend', desc: 'Every 6s: cut for 120% power and leave the wound open: the enemy takes 30% more damage for 4s.', unlock: 0, kind: 'cooldown', cooldown: 6, tree: true },
  executioner: { id: 'executioner', classId: 'knight', name: 'Executioner', desc: 'Your hits deal 60% more damage to enemies below 40% health.', unlock: 0, kind: 'passive', tree: true },
  warcry: { id: 'warcry', classId: 'knight', name: 'War Cry', desc: 'Every 12s: a roar that makes the enemy deal 35% less damage for 6s.', unlock: 0, kind: 'cooldown', cooldown: 12, tree: true },
  riposte: { id: 'riposte', classId: 'knight', name: 'Riposte', desc: '20% of enemy hits are parried: you take 50% less from them and strike back for 150% power.', unlock: 0, kind: 'passive', tree: true },
  laststand: { id: 'laststand', classId: 'knight', name: 'Last Stand', desc: 'Once per climb, a blow that would fell you leaves you standing with 25% of your health.', unlock: 0, kind: 'passive', tree: true },
  unbroken: { id: 'unbroken', classId: 'knight', name: 'Unbroken', desc: 'While below half health, regain 1.5% of your health every second.', unlock: 0, kind: 'passive', tree: true },

  meteor: { id: 'meteor', classId: 'spellwright', name: 'Meteor Verse', desc: 'Every 12s: call down a falling star for 400% power.', unlock: 0, kind: 'cooldown', cooldown: 12, tree: true },
  wildfire: { id: 'wildfire', classId: 'spellwright', name: 'Wildfire', desc: '+10% crit chance, and crits set the enemy burning for another 50% of their damage over 3s. Burning ignores armor.', unlock: 0, kind: 'passive', tree: true },
  tomb: { id: 'tomb', classId: 'spellwright', name: 'Glacial Tomb', desc: 'Every 16s: freeze the enemy solid for 2.5s and hit for 150% power.', unlock: 0, kind: 'cooldown', cooldown: 16, tree: true },
  mirror: { id: 'mirror', classId: 'spellwright', name: 'Mirror Page', desc: 'When one of your wards breaks, it bursts against the attacker for 300% power.', unlock: 0, kind: 'passive', tree: true },
  quicken: { id: 'quicken', classId: 'spellwright', name: 'Quickened Ink', desc: 'All your skill cooldowns are 20% shorter.', unlock: 0, kind: 'passive', tree: true },
  lifebind: { id: 'lifebind', classId: 'spellwright', name: 'Lifebind', desc: 'Healing you receive is 25% stronger, and healing past full health becomes a ward of up to 20% of your health.', unlock: 0, kind: 'passive', tree: true },
};

/** The skills a class unlocks by level, in unlock order. Tree skills are not listed. */
export function classSkills(classId: ClassId): SkillDef[] {
  return Object.values(SKILLS)
    .filter((s) => s.classId === classId && !s.tree)
    .sort((a, b) => a.unlock - b.unlock);
}

/** Levels at which skill slots 1..5 open. */
export const SLOT_UNLOCKS = [1, 3, 6, 10, 20];

export function skillSlots(level: number): number {
  return SLOT_UNLOCKS.filter((l) => level >= l).length;
}

/* ------------------------------------------------------------------ */
/* Skill tree                                                          */
/* ------------------------------------------------------------------ */

/** A skill point is earned every this many levels. */
export const SKILL_POINT_EVERY = 10;

export function skillPointsAt(level: number): number {
  return Math.floor(level / SKILL_POINT_EVERY);
}

/**
 * XP for each rank of a minor upgrade. Tier 1 minors sit near the trunk and
 * fill up during the first tower; tier 2 minors are the second tower's sink.
 */
export const MINOR_COSTS: Record<1 | 2, number[]> = {
  1: [400, 1000, 2200, 4500, 8000],
  2: [12000, 25000, 50000, 90000, 150000],
};
/** Ranks a minor upgrade needs before the nodes growing out of it open. */
export const TREE_GATE = 3;

/**
 * A node in a class's skill tree. A minor upgrade has ranks bought with XP and
 * makes one skill a little better per rank; a skill node is unlocked once,
 * with a skill point, and adds a new skill to choose for a slot.
 *
 * Each class has one tree: a trunk node that forks into branches, which fork
 * again. A node opens once its parent has TREE_GATE ranks (a minor) or is
 * unlocked (a skill), and a minor also needs the skill it improves to be known.
 */
export interface TreeNode {
  id: string;
  classId: ClassId;
  kind: 'minor' | 'skill';
  /** The node this one grows out of; null for the trunk. */
  parent: string | null;
  /** The skill this node is about: the one a minor improves, or the one a skill node unlocks. */
  skill: string;
  name: string;
  /** What one rank of a minor does, in words. Skill nodes use the skill's own description. */
  desc: string;
  /** How much one rank adds; what it adds to is noted with each node. */
  per: number;
  /** Which row of MINOR_COSTS a minor's ranks cost. */
  tier: 1 | 2;
}

const minor = (classId: ClassId, parent: string | null, tier: 1 | 2, id: string, skill: string, name: string, desc: string, per: number): TreeNode => ({ id, classId, kind: 'minor', parent, skill, name, desc, per, tier });
const skillNode = (classId: ClassId, parent: string, id: string): TreeNode => ({ id, classId, kind: 'skill', parent, skill: id, name: SKILLS[id].name, desc: SKILLS[id].desc, per: 0, tier: 1 });

/*
 * Listed depth first, so each node's children follow it in the order they are
 * drawn, left to right. The left half of each tree is offense, the right half
 * holding on.
 */
export const TREE: Record<string, TreeNode> = Object.fromEntries(
  [
    /* Knight */
    minor('knight', null, 1, 'honed', 'cleave', 'Honed Edge', 'Cleave hits for 12% more of your power.', 0.12),
    skillNode('knight', 'honed', 'rend'),
    minor('knight', 'rend', 2, 'deepcuts', 'rend', 'Deep Cuts', "Rend's open wound makes the enemy take a further 5% more damage.", 0.05),
    skillNode('knight', 'deepcuts', 'executioner'),
    minor('knight', 'rend', 1, 'heavyrim', 'bash', 'Heavy Rim', 'Shield Bash hits for 15% more of your power and stuns 0.1s longer.', 0.15),
    skillNode('knight', 'heavyrim', 'warcry'),
    minor('knight', 'honed', 1, 'ironhide', 'ironwill', 'Iron Hide', 'Iron Will raises your armor by a further 10%.', 0.1),
    skillNode('knight', 'ironhide', 'laststand'),
    minor('knight', 'laststand', 2, 'deepbreath', 'secondwind', 'Deep Breath', 'Second Wind heals 3% more of your health.', 0.03),
    skillNode('knight', 'deepbreath', 'unbroken'),
    minor('knight', 'ironhide', 2, 'shieldwall', 'bulwark', 'Shield Wall', 'Bulwark comes back 0.6s sooner.', 0.6),
    skillNode('knight', 'shieldwall', 'riposte'),

    /* Spellwright */
    minor('spellwright', null, 1, 'kindling', 'ember', 'Kindling', 'Ember Glyph burns for 12% more of your power.', 0.12),
    skillNode('spellwright', 'kindling', 'meteor'),
    minor('spellwright', 'meteor', 2, 'pyre', 'meteor', 'Pyre', 'Meteor Verse hits for 25% more of your power.', 0.25),
    skillNode('spellwright', 'pyre', 'wildfire'),
    minor('spellwright', 'meteor', 1, 'thunder', 'storm', 'Thunderclap', 'Storm Canto echoes for 15% more of your power.', 0.15),
    skillNode('spellwright', 'thunder', 'quicken'),
    minor('spellwright', 'kindling', 1, 'rime', 'frost', 'Bitter Rime', 'Frost Script slows the enemy by a further 5%.', 0.05),
    skillNode('spellwright', 'rime', 'tomb'),
    minor('spellwright', 'tomb', 2, 'vellum', 'ward', 'Thick Vellum', 'Ward Page absorbs 2% more of your health.', 0.02),
    skillNode('spellwright', 'vellum', 'mirror'),
    minor('spellwright', 'rime', 2, 'hunger', 'siphon', 'Hungry Script', 'Siphon Verse heals for 0.8% more of the damage you deal.', 0.008),
    skillNode('spellwright', 'hunger', 'lifebind'),
  ].map((n) => [n.id, n]),
);

/** Ranks a node can take: five for a minor upgrade, one for a skill. */
export function maxRank(node: TreeNode): number {
  return node.kind === 'minor' ? MINOR_COSTS[node.tier].length : 1;
}

/** XP the next rank of a minor costs, given the rank it has now. */
export function rankCost(node: TreeNode, rank: number): number {
  return MINOR_COSTS[node.tier][rank] ?? Infinity;
}

/** Ranks a node needs before its children open: a minor's gate, or a skill unlocked. */
export function rankToOpen(node: TreeNode): number {
  return node.kind === 'minor' ? TREE_GATE : 1;
}

/** A class's tree, trunk first and depth first, in the order it is drawn. */
export function classTree(classId: ClassId): TreeNode[] {
  return Object.values(TREE).filter((n) => n.classId === classId);
}

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

/**
 * A kind of item. Every kind is a trade-off: stats and often one thing stats
 * cannot do, against a cost to one of your stats. The cost is a share of the
 * stat's total and stays the same in every tier and rarity, so a bigger item
 * of a kind is always better than a smaller one; which kind to wear is the
 * player's call.
 */
export interface ItemKind {
  id: string;
  slot: Slot;
  classId: ClassId | null;
  name: string;
  /** Stats of a common, tier I item of this kind. */
  stats: Partial<Record<BonusStat, number>>;
  /** The one thing this kind does that stats do not. It does not grow with tier. */
  effect?: { id: EffectId; value: number; text: string };
  /** What wearing it costs: this share of the stat's total, after everything else is added up. */
  cost: { stat: StatId; share: number };
}

export const ITEM_KINDS: Record<string, ItemKind> = {
  /* Knight: weapons */
  sword: { id: 'sword', slot: 'weapon', classId: 'knight', name: "Duelist's Blade", stats: { power: 9.9, speed: 0.11, crit: 5 }, effect: { id: 'critDamage', value: 0.5, text: 'Crits deal 2.5x damage instead of 2x' }, cost: { stat: 'health', share: 0.08 } },
  axe: { id: 'axe', slot: 'weapon', classId: 'knight', name: 'Greataxe', stats: { power: 14 }, effect: { id: 'cleaveFaster', value: 1, text: 'Cleave swings every 3rd hit instead of every 4th' }, cost: { stat: 'armor', share: 0.12 } },
  mace: { id: 'mace', slot: 'weapon', classId: 'knight', name: "Warden's Mace", stats: { power: 11 }, effect: { id: 'armorDamage', value: 0.15, text: 'Adds 15% of your armor to your power' }, cost: { stat: 'speed', share: 0.06 } },
  /* Knight: off hand */
  shield: { id: 'shield', slot: 'offhand', classId: 'knight', name: 'Tower Shield', stats: { armor: 24 }, effect: { id: 'reflect', value: 0.4, text: 'Deals 40% of the damage your armor blocks back to the attacker' }, cost: { stat: 'speed', share: 0.1 } },
  buckler: { id: 'buckler', slot: 'offhand', classId: 'knight', name: 'Buckler', stats: { armor: 6.5, speed: 0.09 }, effect: { id: 'avoid', value: 0.12, text: '12% chance to block a hit completely' }, cost: { stat: 'health', share: 0.06 } },
  horn: { id: 'horn', slot: 'offhand', classId: 'knight', name: 'War Horn', stats: { health: 25, power: 3.6 }, effect: { id: 'haste', value: 0.15, text: 'Skill cooldowns are 15% shorter' }, cost: { stat: 'armor', share: 0.1 } },
  /* Knight: armor */
  mail: { id: 'mail', slot: 'armor', classId: 'knight', name: 'Plate Harness', stats: { armor: 18, health: 60 }, cost: { stat: 'speed', share: 0.06 } },
  harness: { id: 'harness', slot: 'armor', classId: 'knight', name: "Berserker's Harness", stats: { health: 29, power: 3.2 }, effect: { id: 'fury', value: 0.35, text: 'Up to 35% more power as your health runs out' }, cost: { stat: 'armor', share: 0.12 } },
  pilgrim: { id: 'pilgrim', slot: 'armor', classId: 'knight', name: "Pilgrim's Mail", stats: { health: 38, armor: 6.5, regen: 1.4 }, effect: { id: 'leech', value: 0.02, text: 'Heals you for 2% of the damage you deal' }, cost: { stat: 'power', share: 0.08 } },

  /* Spellwright: weapons */
  grimoire: { id: 'grimoire', slot: 'weapon', classId: 'spellwright', name: 'Ember Grimoire', stats: { power: 15 }, effect: { id: 'spellPower', value: 0.75, text: 'Spells that fire on a timer deal 75% more damage' }, cost: { stat: 'armor', share: 0.12 } },
  folio: { id: 'folio', slot: 'weapon', classId: 'spellwright', name: 'Storm Folio', stats: { power: 12, speed: 0.14, crit: 6 }, effect: { id: 'critDamage', value: 0.5, text: 'Crits deal 2.5x damage instead of 2x' }, cost: { stat: 'armor', share: 0.15 } },
  psalter: { id: 'psalter', slot: 'weapon', classId: 'spellwright', name: 'Blood Psalter', stats: { power: 12 }, effect: { id: 'leech', value: 0.04, text: 'Heals you for 4% of the damage you deal' }, cost: { stat: 'health', share: 0.07 } },
  /* Spellwright: off hand */
  codex: { id: 'codex', slot: 'offhand', classId: 'spellwright', name: 'Ward Codex', stats: { health: 34, armor: 6.8 }, effect: { id: 'roomWard', value: 0.12, text: 'Enter every fight behind a ward worth 12% of your health' }, cost: { stat: 'power', share: 0.04 } },
  orb: { id: 'orb', slot: 'offhand', classId: 'spellwright', name: 'Focus Orb', stats: { power: 4.7, crit: 8 }, effect: { id: 'haste', value: 0.12, text: 'Skill cooldowns are 12% shorter' }, cost: { stat: 'health', share: 0.08 } },
  aegis: { id: 'aegis', slot: 'offhand', classId: 'spellwright', name: 'Runed Aegis', stats: { armor: 20 }, effect: { id: 'armorDamage', value: 0.15, text: 'Adds 15% of your armor to your power' }, cost: { stat: 'speed', share: 0.08 } },
  /* Spellwright: armor */
  robe: { id: 'robe', slot: 'armor', classId: 'spellwright', name: "Scribe's Robe", stats: { health: 64, armor: 12 }, cost: { stat: 'speed', share: 0.06 } },
  mantle: { id: 'mantle', slot: 'armor', classId: 'spellwright', name: 'Windcloak', stats: { health: 28, speed: 0.1 }, effect: { id: 'avoid', value: 0.08, text: '8% chance to dodge a hit completely' }, cost: { stat: 'armor', share: 0.2 } },
  moss: { id: 'moss', slot: 'armor', classId: 'spellwright', name: 'Mossweave Robe', stats: { health: 56, regen: 2.3 }, cost: { stat: 'power', share: 0.06 } },

  /* Trinkets: either class */
  band: { id: 'band', slot: 'trinket', classId: null, name: 'Quick Band', stats: { speed: 0.18 }, cost: { stat: 'health', share: 0.05 } },
  charm: { id: 'charm', slot: 'trinket', classId: null, name: 'Heart Charm', stats: { health: 40, power: 3.2 }, cost: { stat: 'armor', share: 0.06 } },
  purse: { id: 'purse', slot: 'trinket', classId: null, name: "Miser's Purse", stats: { health: 14 }, effect: { id: 'goldFind', value: 0.25, text: '25% more gold from enemies, chests and the climb reward' }, cost: { stat: 'power', share: 0.05 } },
  vial: { id: 'vial', slot: 'trinket', classId: null, name: 'Antivenom Vial', stats: { regen: 1.2 }, effect: { id: 'antivenom', value: 0.6, text: 'Poison hurts you 60% less' }, cost: { stat: 'power', share: 0.04 } },
};

/** Roman numerals for item tiers and towers. */
export const TIER_NAME = ['I', 'II', 'III', 'IV'];
/**
 * How big an item's stats are in each tier (index 0 is tier I). Speed and crit
 * multiply everything else, so they grow on the gentler scale. Every step is
 * the same 1.85x, which with RARITY_MULT keeps a tower's uniques ahead of the
 * next tower's items up to rare and behind its epics (a test checks this).
 */
export const TIER_SCALE = [1, 1.85, 3.42, 6.33];
export const TIER_SCALE_SOFT = [1, 1.25, 1.55, 1.9];
/** How much more gold a tier's items cost to buy. */
export const TIER_GOLD = [1, 7, 45, 280];

/**
 * Multiplier on an item's stats by rarity. Each step is bigger than the best
 * quality can add, so a rarer item always beats a commoner one of the same
 * kind and tier.
 */
export const RARITY_MULT: Record<Rarity, number> = { common: 1, uncommon: 1.2, rare: 1.42, epic: 1.68, legendary: 2.2, unique: 2.85 };
export const RARITY_VALUE: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3.6, epic: 6.5, legendary: 12, unique: 22 };
export const RARITY_COLOR: Record<Rarity, string> = { common: '#8f89b3', uncommon: '#8be05c', rare: '#6c9bf0', epic: '#c08bff', legendary: '#ff9a3c', unique: '#ff5f7e' };
export const RARITY_NAME: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', unique: 'Unique' };
/** Rarities that roll a quality, and how big a quality can be (a share of one stat). */
export const QUALITY_RARITIES: Rarity[] = ['rare', 'epic', 'legendary', 'unique'];
export const QUALITY_MIN = 0.03;
/** The most the worn items can take off one stat, however many cost it. */
export const MAX_COST = 0.5;
export const QUALITY_MAX = 0.15;

/**
 * Chances of each rarity, as weights, for each way an item can turn up. The
 * first number is at the bottom of a tower and the second at the top; floors
 * in between mix the two, so higher floors find rarer items. A boss is a
 * little better than the top floor's elites, and is the only source of
 * uniques. Rare comes within a few climbs; epic takes many, legendary most of
 * a tower, and unique is something to farm bosses for.
 */
export type DropSource = 'normal' | 'good' | 'best' | 'shop';
export const RARITY_WEIGHTS: Record<DropSource, Record<Rarity, [number, number]>> = {
  /* Ordinary enemies */
  normal: { common: [72, 40], uncommon: [23, 35], rare: [4.6, 19], epic: [0.25, 3.2], legendary: [0.01, 0.45], unique: [0, 0] },
  /* Elites and chests */
  good: { common: [40, 12], uncommon: [40, 34], rare: [18, 38], epic: [2.2, 11], legendary: [0.12, 2.0], unique: [0, 0] },
  /* Bosses: the only source of uniques */
  best: { common: [7, 7], uncommon: [29, 29], rare: [42, 42], epic: [16, 16], legendary: [3.2, 3.2], unique: [1.6, 1.6] },
  /* The gate shop, by the best floor reached: rare at most, so anything rarer has to be found */
  shop: { common: [58, 30], uncommon: [34, 46], rare: [8, 24], epic: [0, 0], legendary: [0, 0], unique: [0, 0] },
};

/** What a common tier I item costs in the shop. */
export const ITEM_PRICE = 45;

export const SLOT_NAME: Record<Slot, string> = { weapon: 'Weapon', offhand: 'Off hand', armor: 'Armor', trinket: 'Trinket' };
/** Chance that an ordinary enemy drops an item. */
export const DROP_CHANCE = 0.08;
/** After this many kills without a drop, the next kill is guaranteed to drop one. */
export function dropPityLimit(floor: number): number {
  return 2 + 2 * floor;
}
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
  /** [flat, per depth] */
  armor: [number, number];
  xp: number;
  boss?: boolean;
  /** Hits leave a poison that keeps hurting for a few seconds. */
  venom?: boolean;
}

export const ENEMIES: Record<string, EnemyDef> = {
  slime: { id: 'slime', name: 'Gloom Slime', hp: 1.0, power: 1.0, interval: 1.7, armor: [0, 0], xp: 1 },
  bat: { id: 'bat', name: 'Belfry Bat', hp: 0.6, power: 0.7, interval: 1.0, armor: [0, 0], xp: 0.8 },
  bones: { id: 'bones', name: 'Bone Guard', hp: 1.25, power: 1.25, interval: 1.9, armor: [12, 3], xp: 1.4 },
  wraith: { id: 'wraith', name: 'Lantern Wraith', hp: 0.85, power: 1.5, interval: 1.6, armor: [0, 0], xp: 1.5 },
  warden: { id: 'warden', name: 'The Bell Warden', hp: 4.5, power: 1.5, interval: 2.2, armor: [60, 0], xp: 14, boss: true },

  spider: { id: 'spider', name: 'Fang Spider', hp: 0.8, power: 0.8, interval: 1.2, armor: [0, 0], xp: 1.1, venom: true },
  serpent: { id: 'serpent', name: 'Spire Serpent', hp: 1.0, power: 1.15, interval: 1.6, armor: [0, 0], xp: 1.4, venom: true },
  gargoyle: { id: 'gargoyle', name: 'Stone Gargoyle', hp: 1.5, power: 1.1, interval: 2.1, armor: [36, 2.4], xp: 1.6 },
  matriarch: { id: 'matriarch', name: 'The Fang Matriarch', hp: 3.4, power: 1.15, interval: 2.0, armor: [60, 0], xp: 14, boss: true, venom: true },
};

/** Poison: share of the hit's power dealt per second, and how long it lasts. */
export const VENOM_SHARE = 0.05;
export const VENOM_TIME = 4;

export const FLOOR_HP_BASE = 120;
export const FLOOR_HP_GROWTH = 1.34;
export const FLOOR_POWER_BASE = 24;
export const FLOOR_POWER_GROWTH = 1.255;
export const FLOOR_XP_BASE = 6;
export const FLOOR_XP_GROWTH = 1.36;
export const FLOOR_GOLD_BASE = 3;
export const FLOOR_GOLD_GROWTH = 1.3;

/**
 * Enemy strength grows by a fixed factor per level of depth up to the knee,
 * then more gently, so the top of a tower is a slope rather than a wall.
 */
export const DEPTH_KNEE = 7;
export const DEPTH_SOFTEN = 0.86;
/**
 * Past a second knee it eases further. Levels give a fixed number of points,
 * so each one is a smaller share of a deep climber's strength, and the same
 * growth per floor would take ever more levels to match (the top of the Twin
 * Fangs used to take twice as long per floor as the floors below it).
 */
export const DEPTH_KNEE_2 = 18;
export const DEPTH_SOFTEN_2 = 0.5;

/** How many growth steps a depth is worth for enemy health and power. */
export function depthSteps(depth: number): number {
  const d = depth - 1;
  const knee = DEPTH_KNEE - 1;
  const knee2 = DEPTH_KNEE_2 - 1;
  if (d <= knee) return d;
  if (d <= knee2) return knee + (d - knee) * DEPTH_SOFTEN;
  return knee + (knee2 - knee) * DEPTH_SOFTEN + (d - knee2) * DEPTH_SOFTEN_2;
}

/**
 * An elite's health as a multiple of an ordinary enemy's of its type. For the
 * same reason as the second knee, a fixed multiple would cost a deep climber
 * many more levels than a shallow one, so past depth `ELITE_HP_FADE_FROM`
 * elites get a little lighter with every level of depth (Fang Root, depth 19: 1.78).
 */
export const ELITE_HP = 2.2;
export const ELITE_HP_FADE_FROM = 12;
export const ELITE_HP_FADE = 0.06;
export const ELITE_HP_MIN = 1.5;
export const ELITE_POWER = 1.25;

export function eliteHp(depth: number): number {
  return Math.max(ELITE_HP_MIN, ELITE_HP - ELITE_HP_FADE * Math.max(0, depth - ELITE_HP_FADE_FROM));
}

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

export interface TowerDef {
  id: string;
  numeral: string;
  name: string;
  /** One line shown at the gate. */
  blurb: string;
  theme: 'spire' | 'fangs';
  columns: number;
  /** Depth added to every floor: floor 1 of this tower is as hard as depth `baseDepth + 1`. */
  baseDepth: number;
  boss: string;
  /** Enemy types by floor: the last entry whose `from` is not above the floor applies. */
  pools: { from: number; types: string[] }[];
  /** The tower that must be cleared before this one opens. */
  requires?: string;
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

export const TOWERS: Record<string, TowerDef> = { crooked: CROOKED_SPIRE, fangs: TWIN_FANGS };
export const TOWER_ORDER = ['crooked', 'fangs'];

/** Towers shown on the select screen that are not built yet. */
export const LOCKED_TOWERS = [
  { id: 'beacon', numeral: 'III', name: 'The Drowned Beacon', needs: 'the Twin Fangs' },
  { id: 'ziggurat', numeral: 'IV', name: 'The Hanging Ziggurat', needs: 'the Drowned Beacon' },
];

/** The tier of gear a tower drops and its shop sells: 1 for the first tower, 2 for the second. */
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
export const T_GATE = 12;
export const T_INTRO = 1.4;
export const T_WALK = 1.2;
export const T_CLIMB = 1.5;
export const T_LOOT = 1.4;
export const T_NEXT_ENEMY = 0.7;
export const T_DEAD = 1.8;
export const T_VICTORY = 3.2;
export const ROOM_HEAL = 0.1;

/**
 * Bonus gold paid when a climb ends. It grows with the depth reached and is
 * nothing for a tower's first floor, so retreating at once earns nothing.
 */
export function climbReward(tower: TowerDef, floor: number, outcome: Outcome): number {
  const worth = (depth: number) => 10 * (depth - 1) * depth;
  const base = worth(floorDepth(tower, floor)) - worth(floorDepth(tower, 1));
  return Math.round(outcome === 'cleared' ? base * 1.5 + 300 : base);
}
