/**
 * The classes and what a climber is made of: each class's base stats and
 * growth, buying levels (`xpToNext`, `growthAt`), stat points, the four stats'
 * jobs (fury, armor against hit size, crits, tempo) and the luck in a hit.
 */

import type { BonusStat, BoonId, ClassId, Piece, StatId } from '../types';
import type { PieceDef } from './gear';
import type { ScalarDial } from './dials';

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
  /** A stat whose point adds a share of its total other than `POINT_SHARE` (`pointShareOf`). */
  pointShare?: Partial<Record<StatId, number>>;
  /** 1..5 pips shown on the class select screen. */
  pips: Record<StatId, number>;
  /** Its three pieces of gear: one of each for good, raised rank by rank. */
  pieces: Record<Piece, PieceDef>;
  attackVerb: string;
  /** What its skills are called: "skill" or "spell". */
  skillWord: string;
  /** What its plain attack is called on the room's timer ("Next swing"). */
  attackWord: string;
  /** How it plays, in a few words, so the choice is about feel rather than numbers. */
  playStyle: string;
  /** The moves its climber shows off on the class select pedestal, in order (see `classMoves`). */
  showcase: string[];
  /**
   * When it joins (`classProblem`): 'moon' once any climber has beaten the final boss and the Blood Moon has risen;
   * 'found' once the player has found it, and until then it is a secret nothing shows or names (`classesShown`).
   * Always, when unset.
   */
  joins?: 'moon' | 'found';
}

export const CLASSES: Record<ClassId, ClassDef> = {
  knight: {
    id: 'knight',
    name: 'Knight',
    heroName: 'Garrick',
    tagline: 'Sword and shield. Soaks up hits behind heavy armor and wears enemies down.',
    accent: '#ffb84a',
    base: { health: 180, armor: 12, power: 15, speed: 1.0 },
    // Power grows a quarter faster than it did with forms: the axe, the mace and crit forms gave him his damage.
    // Health and armor grow less than they did (100 and 17): ordinary monsters could not hurt him then, only the
    // enrage on an elite or a boss could stop him, and a tower was two or three floors he stood at.
    growth: { health: 90, armor: 11, power: 12.5, speed: 0.085 },
    pips: { health: 4, armor: 5, power: 3, speed: 2 },
    pieces: {
      weapon: { name: "Knight's Sword", short: 'sword', looks: ['Tempered', 'Engraved', 'Jeweled', 'Drowned'], icon: 'sword' },
      offhand: { name: 'Tower Shield', short: 'shield', looks: ['Banded', 'Blazoned', 'Gilded', 'Barnacled'], icon: 'shield' },
      armor: { name: 'Plate', short: 'plate', looks: ['Riveted', 'Fluted', 'Gilded', 'Brine-forged'], icon: 'mail' },
    },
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
    // Her armor total is small, so at `POINT_SHARE` a point in it barely moved her blocks and Armor was in none
    // of her best splits from the Beacon on (playtest round 3, B8).
    pointShare: { armor: 0.075 },
    pips: { health: 2, armor: 1, power: 5, speed: 4 },
    pieces: {
      weapon: { name: 'Grimoire', short: 'grimoire', looks: ['Inked', 'Gilded', 'Runed', 'Starbound'], icon: 'grimoire' },
      offhand: { name: 'Ward Codex', short: 'codex', looks: ['Clasped', 'Warded', 'Sigiled', 'Astral'], icon: 'codex' },
      armor: { name: 'Robe', short: 'robe', looks: ['Hemmed', 'Embroidered', 'Runed', 'Starwoven'], icon: 'robe' },
    },
    attackVerb: 'blasts',
    skillWord: 'spell',
    attackWord: 'cast',
    playStyle: 'Fast and fragile',
    showcase: ['attack', 'attack-b', 'frost', 'attack', 'storm', 'ward'],
  },
  // The Demon Hunter (docs/specs/demon-hunter.md): joins when the Blood Moon rises (`classProblem`). The fastest
  // climber, with health between the other two and little armor: he lives by ending fights, and his Holy Cross
  // holds the moon's monsters back.
  hunter: {
    id: 'hunter',
    joins: 'moon',
    name: 'Demon Hunter',
    heroName: 'Corvin',
    tagline: 'Crossbow and Holy Cross. Quick and light; his blessed bolts bite deeper into elites, bosses and the moon-touched.',
    accent: '#e8283c',
    base: { health: 175, armor: 6, power: 18, speed: 1.25 },
    growth: { health: 104, armor: 9, power: 15, speed: 0.1 },
    // A point of his speed is a little under `POINT_SHARE`: every point in speed beat an even split at 40% of
    // the checkpoints (the rule's line is half) and at 10 of the rule's 15 after the gold retune moved his
    // journeys (docs/specs/retune.md); at 4.7% it is 12 of 28 on four journeys and his pins hold.
    pointShare: { speed: 0.047 },
    pips: { health: 3, armor: 2, power: 4, speed: 5 },
    pieces: {
      weapon: { name: 'Hand Crossbow', short: 'crossbow', looks: ['Oiled', 'Silvered', 'Blessed', 'Moonforged'], icon: 'crossbow' },
      offhand: { name: 'Holy Cross', short: 'cross', looks: ['Gilt', 'Haloed', 'Reliquary', 'Sunlit'], icon: 'cross' },
      armor: { name: "Hunter's Coat", short: 'coat', looks: ['Waxed', 'Studded', 'Consecrated', 'Bloodsworn'], icon: 'coat' },
    },
    attackVerb: 'shoots',
    skillWord: 'skill',
    attackWord: 'shot',
    playStyle: 'Quick and holy',
    showcase: ['attack', 'attack-b', 'hallowed', 'attack', 'volley', 'ground'],
  },
  // The Clown (docs/specs/clown.md): the secret climber, unknown until found (`classesShown`). Health and armor near the
  // Demon Hunter's, damage between his and the Knight's: he lives by the blows that miss him, not by standing them.
  clown: {
    id: 'clown',
    joins: 'found',
    name: 'Clown',
    heroName: 'Pippo',
    tagline: 'Pies, peels and pratfalls. Nobody takes a clown seriously, right up until the floor is clear.',
    accent: '#ff6fb5',
    base: { health: 169, armor: 8, power: 15, speed: 1.1 },
    growth: { health: 103, armor: 10, power: 15, speed: 0.12 },
    // A point of his speed is under `POINT_SHARE`, as the Hunter's: it brings his gags round sooner as well as his
    // swings, and at the full share every point in speed beat an even split at 8 of 14 checkpoints. So is a point of
    // his health, which counts again in every bow (it heals a share of it): at the full share every point in health
    // did the same. What an even climber loses by that is in his health table (`REAL_HEALTH`).
    pointShare: { health: 0.03, speed: 0.042 },
    pips: { health: 3, armor: 2, power: 3, speed: 4 },
    pieces: {
      weapon: { name: 'Squeaky Mallet', short: 'mallet', looks: ['Painted', 'Star-spangled', 'Gilded', 'Thunderclap'], icon: 'mallet' },
      offhand: { name: 'Bicycle Horn', short: 'horn', looks: ['Brass', 'Double', 'Golden', 'Deafening'], icon: 'honker' },
      armor: { name: 'Baggy Suit', short: 'suit', looks: ['Starched', 'Polka-dot', 'Sequined', 'Harlequin'], icon: 'suit' },
    },
    attackVerb: 'bonks',
    skillWord: 'gag',
    attackWord: 'bonk',
    playStyle: 'Silly and slippery',
    showcase: ['attack', 'attack-b', 'custard', 'pratfall', 'attack', 'bow'],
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
export let POINT_SHARE = 0.05;
/** The share of its stat's whole total a point adds for a class: `POINT_SHARE`, or the class's own (`pointShare`). */
export function pointShareOf(classId: ClassId, stat: StatId): number {
  return CLASSES[classId].pointShare?.[stat] ?? POINT_SHARE;
}
/** How much more each level's growth is than the last: level n has given (n - 1) x (1 + this x (n - 1)) times the class's `growth`. */
export let GROWTH_CURVE = 0.006;
/** No climber passes this level in the first five towers; experience past it is kept for other uses. */
export let LEVEL_CAP = 35;
/** The cap once the Blood Moon has risen (docs/specs/blood-moon.md, B19): the blood towers have levels in them again. */
export let MOON_LEVEL_CAP = 60;

/*
 * Wisdom and luck (docs/wisdom-luck.md): points that do not fight. Wisdom
 * adds to the experience gained, luck to gold and to the chance of a common
 * or rare dropping. A point is worth less the more of the climber's points
 * the stat already holds, and nothing past `*_KNEE` of them, so putting every
 * point in one never pays: bonus = MAX x (1 - (1 - share)^2), share = points
 * / (KNEE x points the climber has), at most 1.
 */
/** Wisdom's most: experience gained is worth this much more at the knee. */
export let WISDOM_MAX = 0.25;
/** The share of the climber's points past which wisdom adds nothing. */
export let WISDOM_KNEE = 1 / 3;
/** Luck's most: gold and drop chances are worth this much more at the knee. */
export let LUCK_MAX = 0.25;
/** The share of the climber's points past which luck adds nothing. */
export let LUCK_KNEE = 1 / 3;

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
export let ENEMY_FURY = 0.06;
export let FURY_GRACE = 5;
/** Fury stops growing here: an enemy never hits more than this many times as hard. */
export let FURY_MAX = 2;

/**
 * The hard enrage: an enemy still standing after this many seconds hits twice
 * as hard with every swing (the first twice, the next four times, ...), so no
 * fight lasts forever, even against mending the climber cannot outpace. At
 * 60 seconds (and half the fury) the Knight's best build was all health or
 * all armor: his heals and Iron Will let him outlast anything, so killing
 * faster bought nothing. At 40 a slow kill costs, and power has a job again.
 */
export let ENRAGE_AFTER = 40;

/**
 * How many enraged swings a tower's enemy takes before its blows pass Bulwark
 * and Last Vigil (the final boss's pass from its first). From the first, the
 * Knight's Needle took 1.5 hours longer: a shield that held a long fight's
 * first doubled blows was the way he won them. By the fourth (eight times as
 * hard) a fight that has not turned is a stand-off, and that is what this ends.
 */
export let RAGE_BREAKS = 4;

/** How much harder an enemy hits after fighting for `age` seconds. */
export function furyOf(age: number): number {
  return Math.min(FURY_MAX, 1 + ENEMY_FURY * Math.max(0, age - FURY_GRACE));
}

export const STAT_INFO: Record<BonusStat | BoonId, { name: string; hint: string; color: string }> = {
  health: { name: 'Health', hint: 'You fall when it reaches 0. Every heal and ward is a share of it, and it carries you through the big hits armor cannot stop.', color: '#e5484d' },
  armor: { name: 'Armor', hint: 'Blocks a share of each hit you take: most of small, quick bites, little of big slams.', color: '#6c9bf0' },
  power: { name: 'Power', hint: 'Damage each of your hits deals. Big hits punch through enemy armor; small ones glance off it. Enemies hit harder the longer a fight lasts, so a quick kill is a defense too.', color: '#ffb84a' },
  speed: { name: 'Speed', hint: 'How much your hits do each second: more hits at first, then heavier ones. Skills come back a little faster too.', color: '#8be05c' },
  crit: { name: 'Crit', hint: 'Chance for a hit to deal double damage. Comes from gear.', color: '#ffd166' },
  regen: { name: 'Regen', hint: 'Health restored every second while climbing, and a burst of it on every kill. Comes from gear.', color: '#3fe0c5' },
  wisdom: { name: 'Wisdom', hint: 'More experience from every kill. It does not fight.', color: '#b08cff' },
  luck: { name: 'Luck', hint: 'More gold, and materials drop more often (not a boss’s). It does not fight.', color: '#ff9ad5' },
};

/** What wisdom and luck add to, in a word or two. */
export const BOON_GIVES: Record<BoonId, string> = { wisdom: 'XP', luck: 'gold and drops' };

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
  // Crit from gear comes in tenths: a whole number would show a rank that gives 0.4% as nothing.
  if (stat === 'crit') return `${Math.round(value * 10) % 10 === 0 ? Math.round(value) : value.toFixed(1)}%`;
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
  return Math.round(XP_CURVE_BASE * Math.pow(level, XP_CURVE_POWER) * Math.min(1, level / XP_EASE_LEVELS) * (level >= LEVEL_CAP ? MOON_XP_STEP : 1) * xpWorth(level));
}
/**
 * What a point of experience is worth at each level, against one at level 1 (the owner's retune, 2026-12-14:
 * numbers were far too high). A kill's experience used to grow 1.36 times a step of depth and now grows by the
 * square root of that (`FLOOR_XP_GROWTH`), so a kill at the last tower's top pays hundreds, not hundreds of
 * thousands; everything priced in experience is multiplied by this so that it takes as long to earn as it did
 * (`docs/specs/retune.md`, which says how). It is measured, not a formula: the balance bot's journeys through
 * both sets, every kill's experience counted as it was and as it is now, by the level the climber had, smoothed
 * over five levels and then fitted to the pacing pins (`npm run pacing`). A climber deeper than most at its
 * level earns a little slower than it did, one shallower a little faster. Change it only against the pins, and
 * keep every level dearer than the one before (a test checks).
 */
const XP_WORTH = [
  1, 0.805, 0.712, 0.534, 0.393, 0.288, 0.203, 0.162, 0.141, 0.121,
  0.0958, 0.0783, 0.071, 0.0597, 0.0516, 0.0468, 0.0424, 0.0386, 0.0364, 0.0342,
  0.0335, 0.0323, 0.0305, 0.0281, 0.02481, 0.02201, 0.0203, 0.0197, 0.0194, 0.0193,
  0.0192, 0.019, 0.0189, 0.018, 0.0177, 0.0163, 0.015, 0.01384, 0.0128, 0.0119,
  0.0111, 0.01032, 0.00978, 0.00917, 0.00861, 0.00806, 0.007555, 0.007092, 0.00667, 0.00628,
  0.00592, 0.005585, 0.00528, 0.004993, 0.00473, 0.00452, 0.00434, 0.00413, 0.00399, 0.00384,
];
/** What experience is worth at a level (`XP_WORTH`), the last entry for any level past the table. */
export function xpWorth(level: number): number {
  return XP_WORTH[Math.min(XP_WORTH.length, Math.max(1, Math.round(level))) - 1];
}
/**
 * The step between the sets (the owner's unification pass, Blood Moon options paper, question 1, option C): every
 * level past the first set's cap costs this many times the curve. Set two pays about four times what its levels
 * cost on the plain curve, so levels ran out in its fourth tower and half its hours were spent at the cap; a pile
 * carried over from set one, or farmed at a door, buys a few levels and never a set's worth.
 */
export let MOON_XP_STEP = 3;
/** The level curve past the first level: `XP_CURVE_BASE` times the level to the power `XP_CURVE_POWER`. */
export let XP_CURVE_BASE = 110;
export let XP_CURVE_POWER = 3.1;
/**
 * The first levels come cheaper than the curve: a level under this one costs
 * its share of it (level 2 of 5 costs two fifths), so a new climber's first
 * minutes have levels in them. 1 for none.
 */
export let XP_EASE_LEVELS = 5;

/**
 * The first level comes cheap, in the second minute, so a new climber has a
 * level to buy early.
 */
export let FIRST_LEVEL_XP = 60;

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

/** A crit's damage, as a multiple of a plain hit. */
export let CRIT_MULT = 2;
/**
 * What each point of crit past `MAX_CRIT` adds to a crit's damage, as a share
 * of a plain hit (owner's call, Blood Moon options paper, question 2, option
 * A): the chance stops at the cap and the rest makes crits harder, so a crit
 * rank or a Keen stone is never wasted. Added to the Hunt's Killing Blow too.
 */
export let CRIT_OVER = 0.005;
/**
 * Skills feel speed to this power (0.25: the fourth root). At 0.5 a speed
 * Knight kept Bulwark up nearly nonstop and cleared the Ziggurat in a fifth of
 * the time; stat points now strengthen skills instead (`bashArmor` and the
 * rest in `SKILL_NUMBERS`).
 */
export let TEMPO_POWER = 0.25;
/**
 * How speed becomes swings (the owner's call, 2026-12-13: late climbers swung
 * 30 to 50 times a second, 200 on a warp, and nothing could be seen). Up to
 * `SWING_KNEE` swings a second, speed is the swing rate as it always was.
 * Past it the rate rises only with the logarithm of speed, `SWING_CURVE` of
 * the knee for each e-fold, and every swing is as heavy as the swings it
 * stands for (`swingOf`), so damage a second is what speed alone made it.
 */
export let SWING_KNEE = 1.2;
export let SWING_CURVE = 0.35;
/**
 * How much of the longer wait for a first swing on a new enemy is skipped (0
 * none, 1 all: the first lands when it did at one swing a `speed`th of a
 * second). All of it: a climber far above a tower still fells its monsters as
 * fast as before, and on 24 seeds each tower's hours stayed where they were
 * (at a half, the first three towers ran about 4% long).
 */
export let SWING_HEAD = 1;
/**
 * The climber's swings for a speed: `rate` a second, each `heft` plain swings
 * heavy (`rate x heft` is the speed). The one rule for it: the fight reads it
 * here (`stepFight`) and so do the words about speed.
 */
export function swingOf(speed: number): { rate: number; heft: number } {
  if (speed <= SWING_KNEE || SWING_KNEE <= 0) return { rate: speed, heft: 1 };
  const rate = SWING_KNEE * (1 + SWING_CURVE * Math.log(speed / SWING_KNEE));
  return { rate, heft: speed / rate };
}
/** Where a fresh enemy finds the climber's swing, 0..1 (`SWING_HEAD`): nothing under the knee, where swings are as they were. */
export function swingHead(speed: number): number {
  const { rate } = swingOf(speed);
  return speed > 0 ? SWING_HEAD * (1 - rate / speed) : 0;
}
/**
 * The fights' own health scale (docs/specs/retune.md, T5; the owner's call, 2026-12-15: the fights are shrunk for
 * real, and every class and tower refitted). A climber's own health (its class's, its levels' and its gear's) is read off its
 * class's table (`realHealth`): half of the plain total for a new climber, and growing by a little under the square
 * root of what the plain total grows. A monster's blows are put on the same scale floor by floor (`blow` and
 * `blowTop` on a tower's tune, `blowAt` in data/towers.ts). Both are measured from the bot's journeys, so that with
 * the health a climber had when a floor was its frontier, a blow there takes the share it took before: the
 * frontier's fights are the fights they were, floors under the frontier are tougher than they were, and health
 * beyond the journey's is worth less. What is laid over a climber's health in shares (the Weighing, stones, potions,
 * a pact) keeps its share. At 0 the plain numbers play.
 */
export let REAL_FIGHTS = 1;
/**
 * A class's health on the fights' scale: [plain total, health] knots, read between them on a straight line of the
 * logarithms, and `scale` times that. Fitted with the towers' `blow`: change them together, against `npm run pacing`.
 */
export const REAL_HEALTH: Record<ClassId, { scale: number; knots: [number, number][] }> = {
  knight: { scale: 1, knots: [[180, 90], [220, 99.63], [269, 110.3], [328, 122.1], [401, 133.7], [489, 140.6], [598, 147.8], [730, 155.4], [892, 165.7], [1089, 180.4], [1330, 196.4], [1625, 213.9], [1984, 234.6], [2423, 259.2], [2960, 296.6], [3615, 327], [4416, 363.9], [5394, 398.6], [6588, 442.5], [8046, 476.5], [9828, 516.2], [12004, 559.2], [14661, 605.8], [17907, 659.5], [21872, 729.5], [26714, 806.9], [32629, 892.5], [39853, 990.4], [48677, 1104], [59454, 1230], [72617, 1370], [88695, 1513], [108332, 1663], [132317, 1828], [161613, 2010], [166455, 2038]] },
  spellwright: { scale: 1, knots: [[150, 75], [319, 123.3], [680, 150.2], [1448, 203.1], [3083, 303.4], [6564, 442.1], [13975, 583.7], [29755, 820.3], [63353, 1169], [134889, 1652]] },
  hunter: { scale: 1, knots: [[175, 80.5], [219, 100], [261, 111.2], [319, 125.3], [389, 140.4], [476, 150.8], [581, 158.5], [710, 166.7], [867, 179.8], [1059, 190.8], [1293, 214.3], [1579, 234.1], [1929, 257.5], [2356, 275.1], [2878, 304.2], [3515, 358.2], [4293, 391.3], [5244, 405.6], [6405, 436.3], [7823, 469.6], [9555, 502.4], [11670, 537.5], [14254, 575.7], [17410, 631.3], [21264, 692.3], [25972, 759.2], [31723, 830.5], [38746, 905], [47325, 986.2], [57802, 1075], [70600, 1185], [86231, 1312], [105323, 1452], [126862, 1596]] },
  clown: { scale: 1, knots: [[170, 76.6], [207.64, 93.4], [253.61, 106.6], [309.76, 119.2], [378.34, 131.8], [462.11, 141.4], [564.42, 147], [689.38, 154.9], [842.02, 173.6], [1028.4, 188], [1256.1, 200.3], [1534.3, 226.7], [1873.9, 267.7], [2288.8, 326.6], [2795.6, 398.5], [3414.5, 457.7], [4170.5, 493.1], [5093.9, 517.1], [6221.7, 577.7], [7599.2, 612], [9281.7, 638.5], [11337, 682], [13847, 735.6], [16912, 803.4], [20657, 885.5], [25230, 977.7], [30816, 1078], [37639, 1191], [45972, 1318], [56151, 1462], [68583, 1624], [83767, 1801], [102310, 1996], [124970, 2211], [152630, 2448], [186430, 2708], [203690, 2792]] },
};
const KNOT_LOGS = new Map<[number, number][], [number, number][]>();
/** A table of [plain, scaled] knots read at a plain total: a straight line of the logarithms between knots. */
function readKnots({ scale, knots }: { scale: number; knots: [number, number][] }, plain: number): number {
  let logs = KNOT_LOGS.get(knots);
  if (!logs) KNOT_LOGS.set(knots, (logs = knots.map(([x, y]) => [Math.log(x), Math.log(y)])));
  const lx = Math.log(plain);
  // Under the first knot a total keeps its share of it; past the last it grows as the last stretch does.
  if (lx <= logs[0][0]) return (scale * plain * knots[0][1]) / knots[0][0];
  let i = 1;
  while (i < logs.length - 1 && lx > logs[i][0]) i++;
  const [x0, y0] = logs[i - 1];
  const [x1, y1] = logs[i];
  return scale * Math.exp(y0 + ((y1 - y0) * (lx - x0)) / (x1 - x0));
}
/** A climber's own health on the fights' scale, from its plain total. */
export function realHealth(plain: number, cls: ClassId): number {
  if (!REAL_FIGHTS || plain <= 0) return plain;
  return readKnots(REAL_HEALTH[cls], plain);
}
/**
 * The fights' own damage scale (docs/specs/retune.md, T5d): what a climber's hit does is its plain damage times one
 * factor read off its class's table (`dmgScaleOf`, as `realHealth` reads health). Monsters' health is put on the same
 * scale floor by floor (`life`, `lifeTop` on a tower's tune, `lifeAt` in data/towers.ts). Armor still weighs the plain
 * hit, and what multiplies a hit (stat points, skills, crits, perks, stones, pacts) multiplies it as before, so every
 * stat keeps its worth: a first build weighed a heavy swing for less than the plain swings it stands for, and health
 * then beat an even split of the Knight's points. At 0 the plain numbers play.
 */
export let REAL_DAMAGE = 1;
/**
 * A class's damage on the fights' scale: [plain measure, on the scale] knots, read as `REAL_HEALTH` is, where the plain
 * measure is power times speed's growth (`dmgScaleOf`). Fitted with the towers' `life`.
 */
export const REAL_POWER: Record<ClassId, { scale: number; knots: [number, number][] }> = {
  knight: { scale: 1, knots: [[15, 7.5], [27.332, 24.34], [33.383, 26.46], [40.774, 28.76], [49.802, 31.26], [60.828, 33.97], [74.295, 36.89], [90.745, 39.51], [110.84, 42.32], [135.38, 45.33], [165.35, 46.71], [201.96, 48.13], [246.67, 49.6], [301.28, 51.11], [367.99, 56.48], [449.46, 65.27], [548.97, 73.42], [670.52, 76.28], [818.97, 79.13], [1000.3, 81.54], [1221.8, 84.02], [1492.3, 90.57], [1822.7, 103.7], [2226.2, 119.6], [2719.1, 132.3], [3321.1, 137.1], [4056.4, 142.6], [4954.5, 150.5], [6051.4, 160.1], [7391.2, 172.4], [8171, 179], [9027.7, 201.6], [11026, 251.5], [13594, 317.1], [16449, 329.5], [20091, 342.2], [24540, 353.1], [29973, 370.9], [36609, 392.3], [44714, 421.6], [54614, 470.4], [66706, 526.4], [81475, 589.2], [99514, 653.1], [121550, 709.6], [148460, 765], [181330, 821.8], [221470, 887.1], [270510, 914.1], [330400, 941.9], [403550, 970.6], [492890, 1000], [602020, 1031], [735310, 1062], [898110, 1094], [1009300, 1114]] },
  spellwright: { scale: 1, knots: [[18, 9], [32.798, 29.83], [40.06, 32.65], [48.929, 35.73], [59.762, 39.1], [72.994, 42.8], [89.155, 46.28], [108.89, 49.37], [133, 52.66], [162.45, 56.18], [198.42, 57.89], [242.35, 59.65], [296, 61.47], [361.54, 63.34], [441.59, 65.27], [539.35, 67.26], [658.77, 69.3], [804.62, 71.41], [982.77, 75.41], [1200.4, 82.91], [1466.1, 90.78], [1790.7, 99.25], [2187.2, 108.3], [2671.4, 117.9], [3262.9, 127.2], [3985.3, 137.2], [4867.7, 147.9], [5945.4, 152.4], [7388.2, 157.5], [8869.5, 190.5], [10833, 238.9], [12047, 269.4], [13232, 273.2], [16161, 281.6], [19739, 290.1], [24110, 299], [29448, 315.7], [35968, 362.5], [43931, 414], [53657, 456.7], [65537, 483.1], [80047, 510.5], [97770, 538.8], [119420, 555.2], [145860, 572.1], [178150, 589.6], [217590, 607.5], [265770, 626], [324610, 672.9], [396480, 737.2], [484260, 806.3], [591470, 871.1], [686040, 922.5]] },
  hunter: { scale: 1, knots: [[18, 9], [32.798, 29.68], [40.06, 32.43], [48.929, 35.43], [59.762, 38.71], [72.994, 42.29], [89.155, 45.22], [108.89, 47.54], [133, 49.99], [162.45, 52.56], [198.42, 55.28], [242.35, 57.81], [296, 60.46], [361.54, 63.41], [441.59, 67.67], [539.35, 72.23], [658.77, 76.29], [804.62, 80.57], [982.77, 85.41], [1200.4, 90.55], [1466.1, 98.1], [1790.7, 105.1], [2187.2, 111.9], [2671.4, 119.1], [3262.9, 127.7], [3985.3, 139.3], [4867.7, 151.9], [5945.4, 168.5], [7425.5, 188.2], [8869.5, 219.9], [10833, 261.9], [11346, 272.8], [13232, 279.1], [16161, 287.6], [19739, 296.4], [24110, 305.4], [29448, 341.6], [35968, 450.8], [43931, 487.6], [53657, 502.5], [65537, 517.8], [80047, 533.6], [97770, 549.8], [119420, 574.4], [145860, 675.7], [178150, 708.5], [217590, 730.1], [265770, 752.4], [324610, 775.3], [396480, 798.9], [484260, 823.2], [594330, 848.9]] },
  clown: { scale: 1, knots: [[15, 7.5], [27.332, 23.44], [33.383, 27.3], [40.774, 29.87], [49.802, 32.66], [60.828, 35.22], [74.295, 37.75], [90.745, 39.82], [110.84, 41.62], [135.38, 43.59], [165.35, 46.42], [201.96, 51.77], [246.67, 60.38], [301.28, 63.41], [367.99, 65.36], [449.46, 67.37], [548.97, 69.44], [670.52, 71.58], [818.97, 73.78], [1000.3, 81.14], [1221.8, 100.5], [1492.3, 119], [1822.7, 139.4], [2226.2, 158.1], [2719.1, 164.2], [3321.1, 169.2], [4056.4, 174.4], [4954.5, 179.8], [6051.4, 185.3], [7391.2, 204.4], [9027.7, 238.3], [11026, 274.7], [13468, 311.3], [16449, 325.5], [20091, 338], [24540, 350.6], [29973, 375.9], [36609, 427.8], [44714, 484.5], [54614, 526.7], [66706, 566.1], [81475, 606.7], [99514, 646], [121550, 684.8], [148460, 746], [181330, 815.7], [221470, 856.4], [270510, 883.9], [330400, 911], [403550, 938.8], [492890, 967.7], [602020, 997.3], [735310, 1028], [898110, 1059], [1097000, 1092], [1337800, 1125]] },
};
/** A class's damage on the fights' scale, from its plain measure (`dmgScaleOf`): the table's reading. */
export function realPower(plain: number, cls: ClassId): number {
  if (!REAL_DAMAGE || plain <= 0) return plain;
  return readKnots(REAL_POWER[cls], plain);
}
/**
 * What a climber's plain hit is times on the fights' scale. The table is read at the power of the class, its levels
 * and its gear times how far their speed has grown from the class's own (damage a second is power times speed, and
 * late speed is thirty times the first: with power alone on the scale a late hit still read in the tens of
 * thousands). One factor for every hit of the climber's, so a swing, a skill and a burn keep their shares.
 */
export function dmgScaleOf(corePower: number, coreSpeed: number, cls: ClassId): number {
  if (!REAL_DAMAGE || corePower <= 0) return 1;
  const plain = corePower * Math.max(1, coreSpeed / CLASSES[cls].base.speed);
  return realPower(plain, cls) / plain;
}
/**
 * The Blood Moon's slower growth (the owner's call, 2026-12-16: numbers always rise, only not as rampantly; act two's
 * hits and monsters' health were growing about 35 times and are fitted to grow about 9): once a climber's Blood Moon
 * has risen, what its hits do grows by the power `1 - MOON_SLOW` of what its whole offense on the sheet grows past
 * where the slowing starts (`moonMeasure`: what a swing does on average, crits counted, as the sheet's Power says). One
 * factor for every hit (it is part of `dmgScale`), so a swing, a skill and a burn keep their shares, and power, speed
 * and crit, from gear, levels, points, stones or potions, keep their worth beside each other; what the sheet does not
 * hold (skill ranks, the large stones, a pact) counts for more beside them. More of anything is always more damage:
 * the hits never fall. The blood towers' `life` and the Reborn's are fitted to it, against the pacing pins. 0 plays act
 * two as it grew before.
 */
export let MOON_SLOW = 0.63;
/** Each class's own share of the slowing (fitted to its pins: the classes' offense grows through act two at different paces). */
export const MOON_SLOW_OF: Record<ClassId, number> = { knight: 1.04, spellwright: 0.985, hunter: 0.972, clown: 1 };
/**
 * Each class's measure where the slowing starts: the most the bot's climbers have at the win (the pins' hunts: 428,
 * 450 and 588), and later for the Knight, whose Blood Spire and Blood Beacon were slow and whose Blood Needle quick
 * with it starting at the win. A climber that wins with more starts from its own (`moonFrom` on the climber), so no
 * hit falls as the moon rises.
 */
export const MOON_FROM: Record<ClassId, number> = { knight: 500, spellwright: 450, hunter: 588, clown: 490 };
/** What crits add to a climber's damage on average: 1 with none, 2.6 at the cap with a crit of 3.1 times. */
export function critWorth(crit: number, critOver = 0): number {
  return 1 + (Math.min(MAX_CRIT, Math.max(0, crit)) / 100) * (CRIT_MULT + critOver - 1);
}
/**
 * A climber's offense on the sheet, as the Blood Moon's slowing reads it (`dmgScale` before the slowing): what a swing
 * does on average, which is the Power shown (`shownPower`). So the Power shown rises whenever this does. With swings a
 * second in it too, a rank of speed bought under the moon made the Power shown fall: the slowing took more from the
 * swing than the rank's heft gave it.
 */
export function moonMeasure(power: number, speed: number, crit: number, critOver: number, dmgScale: number): number {
  return power * dmgScale * swingOf(speed).heft * critWorth(crit, critOver);
}
/** What the Blood Moon's slowing makes of a climber's hits, from its measure: 1 up to where it starts (`from`), less past it. */
export function moonSlowOf(measure: number, cls: ClassId, from = MOON_FROM[cls]): number {
  if (!MOON_SLOW || measure <= from) return 1;
  return Math.pow(measure / from, -MOON_SLOW * MOON_SLOW_OF[cls]);
}
/**
 * Armor is small for real too (the last stage of the fights' scales, `docs/specs/retune.md`, T5e): the armor a
 * climber has is its plain total on a curve, half of it for a new climber and growing from there by the power
 * `ARMOR_CURVE` of what the plain total grows (at 0.45 a late climber has a hundred or two where the plain total was
 * tens of thousands). A hit is weighed against the armor's weight (`armorWeight` on the stats: the plain total, which
 * `blockShare` takes), so no fight changed with it: only the number a climber has did. 0 keeps the plain armor.
 */
export let REAL_ARMOR = 1;
export let ARMOR_CURVE = 0.45;
export let ARMOR_DIV = 2;
/** Where the curve meets the plain armor over `ARMOR_DIV`: about a new climber's. */
const ARMOR_AT = 10;
/** What a climber's armor weighs against a hit: `armorWeight` where the stats carry it, the armor itself otherwise. */
export const weightOf = (s: { armor: number; armorWeight?: number }): number => s.armorWeight ?? s.armor;
/** The armor a climber has for a plain total (its weight against a hit). */
export function realArmor(weight: number): number {
  if (!REAL_ARMOR || weight <= 0) return Math.max(0, weight);
  return (ARMOR_AT / ARMOR_DIV) * Math.pow(weight / ARMOR_AT, ARMOR_CURVE);
}
/** The cap on cooldown haste. */
export let HASTE_CAP = 0.6;
/**
 * What haste past `HASTE_CAP` turns into: skill damage (`spellPower`), this
 * much of it for each share of haste over the cap (crit's rule, done for haste).
 */
export let HASTE_OVER = 0.5;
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

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const CLASS_DIALS: Record<string, ScalarDial> = {
  POINTS_PER_LEVEL: { family: 'levels', get: () => POINTS_PER_LEVEL, set: (v) => (POINTS_PER_LEVEL = v) },
  POINT_SHARE: { family: 'levels', get: () => POINT_SHARE, set: (v) => (POINT_SHARE = v) },
  GROWTH_CURVE: { family: 'levels', get: () => GROWTH_CURVE, set: (v) => (GROWTH_CURVE = v) },
  LEVEL_CAP: { family: 'levels', get: () => LEVEL_CAP, set: (v) => (LEVEL_CAP = v) },
  MOON_LEVEL_CAP: { family: 'levels', get: () => MOON_LEVEL_CAP, set: (v) => (MOON_LEVEL_CAP = v) },
  MOON_XP_STEP: { family: 'levels', get: () => MOON_XP_STEP, set: (v) => (MOON_XP_STEP = v) },
  WISDOM_MAX: { family: 'levels', get: () => WISDOM_MAX, set: (v) => (WISDOM_MAX = v) },
  WISDOM_KNEE: { family: 'levels', get: () => WISDOM_KNEE, set: (v) => (WISDOM_KNEE = v) },
  LUCK_MAX: { family: 'levels', get: () => LUCK_MAX, set: (v) => (LUCK_MAX = v) },
  LUCK_KNEE: { family: 'levels', get: () => LUCK_KNEE, set: (v) => (LUCK_KNEE = v) },
  FIRST_LEVEL_XP: { family: 'levels', get: () => FIRST_LEVEL_XP, set: (v) => (FIRST_LEVEL_XP = v) },
  XP_EASE_LEVELS: { family: 'levels', get: () => XP_EASE_LEVELS, set: (v) => (XP_EASE_LEVELS = v) },
  XP_CURVE_BASE: { family: 'levels', get: () => XP_CURVE_BASE, set: (v) => (XP_CURVE_BASE = v) },
  XP_CURVE_POWER: { family: 'levels', get: () => XP_CURVE_POWER, set: (v) => (XP_CURVE_POWER = v) },

  BASE_CRIT: { family: 'stats', get: () => BASE_CRIT, set: (v) => (BASE_CRIT = v) },
  MAX_CRIT: { family: 'stats', get: () => MAX_CRIT, set: (v) => (MAX_CRIT = v) },
  CRIT_MULT: { family: 'stats', get: () => CRIT_MULT, set: (v) => (CRIT_MULT = v) },
  CRIT_OVER: { family: 'stats', get: () => CRIT_OVER, set: (v) => (CRIT_OVER = v) },
  TEMPO_POWER: { family: 'stats', get: () => TEMPO_POWER, set: (v) => (TEMPO_POWER = v) },
  HIT_SIZE: { family: 'stats', get: () => HIT_SIZE, set: (v) => (HIT_SIZE = v) },
  USUAL_HIT: { family: 'stats', get: () => USUAL_HIT, set: (v) => (USUAL_HIT = v) },
  HASTE_CAP: { family: 'stats', get: () => HASTE_CAP, set: (v) => (HASTE_CAP = v) },
  REAL_FIGHTS: { family: 'stats', get: () => REAL_FIGHTS, set: (v) => (REAL_FIGHTS = v) },
  REAL_DAMAGE: { family: 'stats', get: () => REAL_DAMAGE, set: (v) => (REAL_DAMAGE = v) },
  MOON_SLOW: { family: 'stats', get: () => MOON_SLOW, set: (v) => (MOON_SLOW = v) },
  'MOON_SLOW_OF.knight': { family: 'stats', get: () => MOON_SLOW_OF.knight, set: (v) => (MOON_SLOW_OF.knight = v) },
  'MOON_SLOW_OF.spellwright': { family: 'stats', get: () => MOON_SLOW_OF.spellwright, set: (v) => (MOON_SLOW_OF.spellwright = v) },
  'MOON_SLOW_OF.hunter': { family: 'stats', get: () => MOON_SLOW_OF.hunter, set: (v) => (MOON_SLOW_OF.hunter = v) },
  'MOON_SLOW_OF.clown': { family: 'stats', get: () => MOON_SLOW_OF.clown, set: (v) => (MOON_SLOW_OF.clown = v) },
  'MOON_FROM.knight': { family: 'stats', get: () => MOON_FROM.knight, set: (v) => (MOON_FROM.knight = v) },
  'MOON_FROM.spellwright': { family: 'stats', get: () => MOON_FROM.spellwright, set: (v) => (MOON_FROM.spellwright = v) },
  'MOON_FROM.hunter': { family: 'stats', get: () => MOON_FROM.hunter, set: (v) => (MOON_FROM.hunter = v) },
  'MOON_FROM.clown': { family: 'stats', get: () => MOON_FROM.clown, set: (v) => (MOON_FROM.clown = v) },
  REAL_ARMOR: { family: 'stats', get: () => REAL_ARMOR, set: (v) => (REAL_ARMOR = v) },
  ARMOR_CURVE: { family: 'stats', get: () => ARMOR_CURVE, set: (v) => (ARMOR_CURVE = v) },
  ARMOR_DIV: { family: 'stats', get: () => ARMOR_DIV, set: (v) => (ARMOR_DIV = v) },
  SWING_KNEE: { family: 'stats', get: () => SWING_KNEE, set: (v) => (SWING_KNEE = v) },
  SWING_CURVE: { family: 'stats', get: () => SWING_CURVE, set: (v) => (SWING_CURVE = v) },
  SWING_HEAD: { family: 'stats', get: () => SWING_HEAD, set: (v) => (SWING_HEAD = v) },
  HASTE_OVER: { family: 'stats', get: () => HASTE_OVER, set: (v) => (HASTE_OVER = v) },
  HIT_SPREAD: { family: 'stats', get: () => HIT_SPREAD, set: (v) => (HIT_SPREAD = v) },

  ENEMY_HP_SPREAD: { family: 'enemy', get: () => ENEMY_HP_SPREAD, set: (v) => (ENEMY_HP_SPREAD = v) },
  ENEMY_POWER_SPREAD: { family: 'enemy', get: () => ENEMY_POWER_SPREAD, set: (v) => (ENEMY_POWER_SPREAD = v) },
  ENEMY_HEAVY_CHANCE: { family: 'enemy', get: () => ENEMY_HEAVY_CHANCE, set: (v) => (ENEMY_HEAVY_CHANCE = v) },
  ENEMY_HEAVY_MULT: { family: 'enemy', get: () => ENEMY_HEAVY_MULT, set: (v) => (ENEMY_HEAVY_MULT = v) },
  ENEMY_FURY: { family: 'enemy', get: () => ENEMY_FURY, set: (v) => (ENEMY_FURY = v) },
  FURY_GRACE: { family: 'enemy', get: () => FURY_GRACE, set: (v) => (FURY_GRACE = v) },
  FURY_MAX: { family: 'enemy', get: () => FURY_MAX, set: (v) => (FURY_MAX = v) },
  ENRAGE_AFTER: { family: 'enemy', get: () => ENRAGE_AFTER, set: (v) => (ENRAGE_AFTER = v) },
  RAGE_BREAKS: { family: 'enemy', get: () => RAGE_BREAKS, set: (v) => (RAGE_BREAKS = v) },
};
