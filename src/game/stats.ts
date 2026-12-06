/**
 * The climber's stats, with what is worn and the tower's rule, and what they
 * make of each skill (timings and the descriptions the UI shows).
 */

import { BASE_CRIT, CLASSES, MAX_CRIT, POINT_VALUE, MAX_COST, SKILLS, HIT_SIZE, blockShare, WEIGH } from './data';
import type { SkillId, TowerRule } from './data';
import type { Character, HeroStats, StatId } from './types';
import { SLOTS, STAT_IDS } from './types';
import { skillNumbers, unhandled, uses } from './skills';
import { itemCost, itemEffect, itemStats, noEffects } from './items';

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
      return `Every ${cd}: hit for ${pct(n.bash)} power, stun the enemy for ${sec(n.bashStun)} and knock the fury out of it: the fight's clock starts over. The stun does not land on an enemy still stunned or just out of a stun.`;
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
      return `Every ${cd}: freeze the enemy solid for ${sec(n.tombStun)} and hit for ${pct(n.tomb)} power. The freeze does not land on an enemy still stunned or just out of a stun.`;
    case 'custard':
      return `Every ${cd}: a pie in the face for ${pct(n.custard)} power. With custard in its eyes, the enemy's next attack misses, and for ${sec(n.cream)} the Drowned Beacon's sea cannot mend it.`;
    case 'peel':
      return `Every ${cd}: the enemy slips on a banana peel, takes ${pct(n.peel)} power and lies stunned for ${sec(n.peelStun)}. While it is down it takes ${pct(n.peelDown)} more from everything. The slip does not land on an enemy still stunned or just out of a stun.`;
    case 'seltzer':
      return `Every ${cd}: a squirt of seltzer for ${pct(n.seltzer)} power, and the soaked enemy is slowed by ${pct(n.frostSlow)} for ${sec(n.seltzerTime)}.`;
    case 'rubber':
      return `Heavy blows bounce off you: they land no harder than ordinary ones. Every blow lands ${pct(n.rubber)} softer, and poison wears off ${n.rubberVenom + 1} times as fast.`;
    case 'pratfall':
      return `${pct(n.pratfall)} of enemy blows sail over you as you trip over your own shoes. The next hit you deal after a pratfall is a sure crit.`;
    case 'bow':
      return `When below ${pct(n.bowBelow)} health, take a bow: heal ${pct(n.bow)} of your health while the enemy stops to clap, and its fury starts over. Comes back after ${cd}.`;
    case 'applause':
      return `Every enemy that falls heals you for ${pct(n.applause)} of your health, an elite or a boss for ${pct(n.applauseBig)}.`;
    case 'clowncar':
      return `Once per floor, a blow that would fell you is the clown car's cue: you pile back out with ${pct(n.clowncar)} of your health, poison shaken off, and the enemy is stunned for ${sec(n.clowncarStun)}.`;
    case 'cushion':
      return `Every ${cd}, lay a whoopee cushion: the next blow lands on it at ${pct(n.cushion)} and the startled enemy is stunned for ${sec(n.cushionStun)}.`;
    case 'cannon':
      return `Every ${cd}: fire yourself from a cannon for ${pct(n.cannon)} power.`;
    case 'encore':
      return `Custard Pie is thrown twice: a second pie follows ${sec(n.encoreDelay)} later for ${pct(n.encore)} of the first, and blinds again.`;
    default:
      // Every skill needs a case above: a new one left out does not compile.
      return unhandled(id, '');
  }
}
