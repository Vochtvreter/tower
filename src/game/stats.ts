/**
 * The climber's stats, with the gear and the tower's rule, and what they
 * make of each skill (timings and the descriptions the UI shows).
 */

import { AVOID_CAP, BASE_CRIT, CLASSES, HASTE_CAP, MAX_CRIT, POINT_SHARE, MAX_COST, growthAt, SKILLS, HIT_SIZE, STAT_CURVE, TEMPO_POWER, blockShare, WEIGH, WEIGH_GEAR } from './data';
import type { SkillId, TowerRule } from './data';
import type { Character, HeroStats, StatId } from './types';
import { STAT_IDS } from './types';
import { skillNumbers, unhandled, uses } from './skills';
import { gearTotals } from './gear';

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

/**
 * Diminishing returns on a stat's total (`STAT_CURVE`, off in the game): above
 * `knee` times the class's base the excess grows at the power `falloff`, with
 * slope 1 at the knee.
 */
function curved(stat: StatId, total: number, base: number): number {
  const { knee, falloff } = STAT_CURVE[stat];
  if (knee <= 0 || falloff === 1 || base <= 0) return total;
  const r = total / base;
  if (r <= knee) return total;
  return base * (knee + (knee * (Math.pow(1 + (r - knee) / knee, falloff) - 1)) / falloff);
}

/**
 * How much stronger a skill is than its base number: 1 + `per` x `LEAN`. This
 * used to follow the share of the climber's points in the skill's stat. With
 * a point worth a small share of a stat, leaning every point one way cost
 * next to nothing and tripled a skill, so every build now has what an even
 * one had. (Skill ranks are to carry a skill's strength.)
 */
const LEAN = 0.25;
export function skillLean(_c: Pick<Character, 'points'>, _stat: StatId, per: number): number {
  return per ? 1 + per * LEAN : 1;
}

/** The climber's stats, gear included; `rule` is the tower's, for rules that change stats (the Weighing). */
export function heroStats(c: Character, rule?: TowerRule): HeroStats {
  const cls = CLASSES[c.classId];
  // What the class starts with, what its levels have grown and what the gear gives; each point then adds a share of the lot.
  const grown = growthAt(c.classId, c.level);
  const gear = gearTotals(c);
  const pointed = (stat: StatId) => 1 + POINT_SHARE * c.points[stat];
  let health = (cls.base.health + grown.health + gear.stats.health) * pointed('health');
  let armor = (cls.base.armor + grown.armor + gear.stats.armor) * pointed('armor');
  let power = (cls.base.power + grown.power + gear.stats.power) * pointed('power');
  let speed = (cls.base.speed + grown.speed + gear.stats.speed) * pointed('speed');
  const crit = BASE_CRIT + gear.stats.crit + (uses(c, 'wildfire') ? skillNumbers().wildfireCrit : 0);
  const regen = gear.stats.regen;
  const { fx, cost } = gear;
  // What the forms cost comes off the totals, gear included.
  const keep = (stat: StatId) => 1 - Math.min(MAX_COST, cost[stat]);
  // The Weighing: the heaviest stat counts more and the lightest less, gear and all.
  const weigh = (stat: StatId) => {
    if (rule !== 'weighing') return 1;
    const w = weighedStats(c.points);
    return w.heavy === stat ? 1 + WEIGH : w.light.includes(stat) ? 1 - WEIGH : 1;
  };
  if (WEIGH_GEAR === 1) {
    health *= keep('health') * weigh('health');
    armor *= keep('armor') * weigh('armor');
    power *= keep('power') * weigh('power');
    speed *= keep('speed') * weigh('speed');
  } else {
    // Weigh the points in full and only `WEIGH_GEAR` of the rest (a tuning dial; the game weighs all of it).
    const part = (stat: StatId, total: number) => {
      const pts = total - total / pointed(stat);
      return total * keep(stat) * (1 + (weigh(stat) - 1) * (total > 0 ? (pts + WEIGH_GEAR * (total - pts)) / total : 0));
    };
    health = part('health', health);
    armor = part('armor', armor);
    power = part('power', power);
    speed = part('speed', speed);
  }
  health = curved('health', health, cls.base.health);
  armor = curved('armor', armor, cls.base.armor);
  power = curved('power', power, cls.base.power);
  speed = curved('speed', speed, cls.base.speed);
  // Quickened Ink works like the orb's haste, and shares its cap.
  if (uses(c, 'quicken')) fx.haste += skillNumbers().quicken;
  fx.avoid = Math.min(AVOID_CAP, fx.avoid);
  fx.haste = Math.min(HASTE_CAP, fx.haste);
  power += Math.round(armor) * fx.armorDamage;
  speed = Math.round(speed * 100) / 100;
  return {
    maxHp: Math.round(health),
    armor: Math.round(armor),
    power: Math.round(power * 10) / 10,
    speed,
    // Skills feel speed much less than hits do (a root of how much faster the hits come), so a speed build cannot keep Bulwark up nonstop.
    tempo: TEMPO_POWER === 0.5 ? Math.sqrt(speed / cls.base.speed) : Math.pow(speed / cls.base.speed, TEMPO_POWER),
    crit: Math.min(MAX_CRIT, Math.round(crit)),
    // The Mossweave Robe mends a share of health on top of what the lines restore.
    regen: Math.round((regen + health * fx.mend) * 10) / 10,
    fx,
  };
}

/** How many hits apart Cleave swings, with the gear counted in (not always a whole number). */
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

const ordinal = (n: number) => `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** A share of health as words: "half" for one half, a percentage otherwise. */
const share = (x: number) => (x === 0.5 ? 'half' : pct(x));
const sec = (x: number) => `${Math.round(x * 10) / 10}s`;
/** Bulwark's blows a raise as words: "the next hit", "the next 2 hits", or "the next 2 or 3 hits (2.5 on average)". */
function blows(x: number): string {
  const whole = Math.floor(x + 0.05);
  if (Math.abs(x - whole) < 0.05) return whole === 1 ? 'the next hit' : `the next ${whole} hits`;
  return `the next ${whole} or ${whole + 1} hits (${Math.round(x * 10) / 10} on average)`;
}

/** A skill's description with speed and gear counted in. */
export function skillText(c: Character, skillId: string, stats: HeroStats = heroStats(c), heft = HIT_SIZE): string {
  const n = skillNumbers();
  const cd = sec(skillCooldown(stats, skillId));
  const id = skillId as SkillId;
  // Skills no longer grow with the points' lean (`skillLean`), so there is nothing to add to their words.
  const leans = (_stat: StatId, _per: number, _what: string) => '';
  switch (id) {
    case 'cleave':
      {
        const every = Math.round(cleaveEvery(stats) * 10) / 10;
        // Gear can bring Cleave round a part of a hit sooner: then it comes round that often on average.
        return `${Number.isInteger(every) ? `Every ${ordinal(every)} hit swings` : `One hit in ${every} swings`} wide for ${pct(n.cleave)} power.`;
      }
    case 'bash':
      return `Every ${cd}: hit for ${pct(n.bash)} power, stun the enemy for ${sec(n.bashStun * skillLean(c, 'armor', n.bashArmor))} and knock the fury out of it: the fight's clock starts over. The stun does not land on an enemy still stunned or just out of a stun.${leans('armor', n.bashArmor, 'The stun')}`;
    case 'ironwill':
      return `Your armor holds against big hits: it blocks at least ${pct(blockShare(stats.armor, heft * n.ironwillMaxHit))} of every hit, however big. Poison hurts you ${pct(n.ironwillVenom)} less. While below ${share(n.ironwillBelow)} health, your armor counts ${pct(n.ironwill)} higher.`;
    case 'secondwind':
      return `When below ${pct(n.secondwindBelow)} health, heal ${pct(n.secondwind)} of your health. Comes back after ${cd}, or sooner as you are hurt: hits that take ${pct(1 / n.secondwindRecharge)} of your health in all bring it back at once.`;
    case 'bulwark':
      return `Every ${cd}, raise your shield to block ${blows(skillLean(c, 'armor', n.bulwarkArmor))} completely.${leans('armor', n.bulwarkArmor, 'How many hits it holds')}`;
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
      return `Every ${cd}: a ward absorbs damage equal to ${pct(n.ward * skillLean(c, 'health', n.wardHealth))} of your health. Poison hurts you ${pct(n.wardVenom)} less, and a ward soaks up the rest while it holds.${leans('health', n.wardHealth, 'The ward')}`;
    case 'frost':
      return `Every ${cd}: hit for ${pct(n.frost)} power and slow the enemy by ${pct(n.frostSlow)} for ${sec(n.frostTime * skillLean(c, 'power', n.frostPower))}.${leans('power', n.frostPower, 'The slow')}`;
    case 'siphon':
      return `Heal for ${Math.round(n.siphon * 1000) / 10}% of all damage you deal.`;
    case 'storm':
      return `Every ${ordinal(SKILLS.storm.nth!)} hit echoes for another ${pct(n.storm)} power.`;
    case 'meteor':
      return `Every ${cd}: call down a falling star for ${pct(n.meteor)} power.`;
    case 'tomb':
      return `Every ${cd}: freeze the enemy solid for ${sec(n.tombStun * skillLean(c, 'power', n.tombPower))} and hit for ${pct(n.tomb)} power. The freeze does not land on an enemy still stunned or just out of a stun.${leans('power', n.tombPower, 'The freeze')}`;
    default:
      // Every skill needs a case above: a new one left out does not compile.
      return unhandled(id, '');
  }
}
