/**
 * The tower rules, one per tower after the first (`TOWER_RULES`), and their
 * numbers: venom stacks, the sea's mending, the Weighing and the echoes.
 * What they do is in `combat.ts` and `stats.ts` (`docs/tower-mechanics.md`).
 */

import type { ScalarDial } from './dials';
import type { ClassId } from '../types';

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
  mending: { name: 'The sea mends', text: 'Enemies regain 5% of their health every second, unless they are seared by Ember Glyph or a Hallowed Bolt, burning or wounded by Rend.' },
  weighing: { name: 'The Weighing', text: 'The scales weigh your stat points: the stat with the most points counts 25% more, and every stat with the fewest counts 25% less. In a tie for most neither counts more, and an even split is left as it is.' },
  echoes: { name: 'Echoes', text: 'Every skill on a timer echoes a moment later at full strength: the same damage, stun, slow, ward or heal again. Skills that come with hits (Cleave, Storm Canto) and skills that never fire do not.' },
};

/** What holds the sea's mending off, in each class's own skills. */
const MENDING_STOPS: Record<ClassId, string> = { knight: 'wounded by Rend', spellwright: 'seared by Ember Glyph or burning', hunter: 'seared by a Hallowed Bolt', clown: 'creamed by a Custard Pie' };
/** Each class's skill that comes with hits, which the Needle does not echo; null for a class with none. */
const WITH_HITS: Record<ClassId, string | null> = { knight: 'Cleave', spellwright: 'Storm Canto', hunter: 'Hallowed Bolt', clown: null };

/**
 * A rule's words for a class: the mending and the echoes name the climber's own skills, never the other class's
 * (R2 ux T10: the Needle named Storm Canto to a Knight). With no class, the words for every class.
 */
export function ruleText(rule: TowerRule, classId?: ClassId): string {
  if (rule === 'mending' && classId)
    return `Enemies regain 5% of their health every second, unless ${MENDING_STOPS[classId]}.`;
  if (rule === 'echoes' && classId) {
    const hits = WITH_HITS[classId];
    return `Every skill on a timer echoes a moment later at full strength: the same damage, stun, slow, ward or heal again. ${hits ? `Skills that come with hits (${hits}) and skills that never fire do not.` : 'Skills that never fire do not.'}`;
  }
  return TOWER_RULES[rule].text;
}

/** A rule's first sentence, for where it is shown in place (the rest goes in a tip: R2 ux T12). */
export function ruleLead(rule: TowerRule, classId?: ClassId): string {
  const text = ruleText(rule, classId);
  const end = text.search(/\.(\s|$)/);
  return end < 0 ? text : `${text.slice(0, end)}.`;
}

/** Stacking venom: most poisons running at once. */
export let VENOM_STACKS = 3;
/** The sea mends: share of an enemy's health regained per second; a boss mends half as fast. */
export let MEND_RATE = 0.05;
/** Seconds an Ember Glyph sears an enemy, holding off its mending. */
export let SEAR_TIME = 4.5;
/** The Weighing: how much more the heaviest stat counts, and less the lightest. */
export let WEIGH = 0.25;
/**
 * Seconds an enemy steadies after a stun wears off, when a new stun does not
 * take. Speed shortens Shield Bash's cooldown below its stun late on, which
 * held every enemy still: a Knight with all his points in speed out-climbed
 * every spread build in the Needle.
 */
export let STUN_GUARD = 0.5;

/**
 * Echoes: strength of an echo, and how long after the skill it comes. At half
 * strength the rule was too slight to build around; at full a timed skill is
 * worth two, and the Needle's enemies are sized for that.
 */
export let ECHO_SHARE = 1;
export let ECHO_DELAY = 0.6;

/**
 * How much of what is worn the Weighing weighs: 1 weighs points and gear
 * alike (the game), 0 weighs only the stat points; in between, that share
 * of the rest.
 */
export let WEIGH_GEAR = 1;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const RULE_DIALS: Record<string, ScalarDial> = {
  VENOM_STACKS: { family: 'rule', get: () => VENOM_STACKS, set: (v) => (VENOM_STACKS = v) },
  MEND_RATE: { family: 'rule', get: () => MEND_RATE, set: (v) => (MEND_RATE = v) },
  SEAR_TIME: { family: 'rule', get: () => SEAR_TIME, set: (v) => (SEAR_TIME = v) },
  WEIGH: { family: 'rule', get: () => WEIGH, set: (v) => (WEIGH = v) },
  WEIGH_GEAR: { family: 'rule', get: () => WEIGH_GEAR, set: (v) => (WEIGH_GEAR = v) },
  STUN_GUARD: { family: 'rule', get: () => STUN_GUARD, set: (v) => (STUN_GUARD = v) },
  ECHO_SHARE: { family: 'rule', get: () => ECHO_SHARE, set: (v) => (ECHO_SHARE = v) },
  ECHO_DELAY: { family: 'rule', get: () => ECHO_DELAY, set: (v) => (ECHO_DELAY = v) },
};
