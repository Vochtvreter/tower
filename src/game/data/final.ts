/**
 * The final boss (docs/specs/final-boss.md): the thing beneath the towers,
 * fought on the Needle's summit in five phases, each turning one tower's
 * power on the climber. Its numbers; the fight is in `combat.ts`. Every one
 * is a first guess, to be sized once the bot plays the endgame (F16).
 */

import type { ScalarDial } from './dials';
import type { EnemyDef } from './enemies';
import type { PerkId } from './perks';
import type { TowerRule } from './rules';
import { BLOOD_SUMMIT, SUMMIT } from './towers';

/**
 * The boss itself: the thing beneath the towers, named the Unsealed (the owner left the name to pick, 2026-12-10). Its health makes the fight a race against
 * `FINAL_ENRAGE` that a fully geared climber without perks loses at about half its health, and its blows are
 * quick and light, since a slow heavy one is what Bulwark and a ward stop whole (`scripts/final.cjs`).
 * It is kept out of `ENEMIES`: it has no trophy and no drops.
 */
export const FINAL_BOSS: EnemyDef = { id: 'beneath', name: 'The Unsealed', hp: 24, power: 0.6, interval: 1.2, armor: [80, 0], xp: 0, boss: true };
/** The figure, rig and attack effects it wears (`src/ui/towers/summit.ts`, `src/render/towers/summit.ts`): the Eclipse's shapes in its own colours with the five seals, until it has a figure drawn from nothing (F24). */
export const FINAL_WEARS = 'unsealed';

/**
 * The final boss of the Blood Moon (docs/specs/blood-final.md): the Unsealed come back down out of the red moon,
 * whole, and fought on the Blood Needle's summit. The same fight (the five phases, the keystones a climber already
 * holds, the clock), at its own depth and with its own health and blows. Nothing locks it: it is sized so that the
 * power of a burning Pentagram and its pact is what carries a climber through (the owner's call, 2026-12-13: a soft
 * requirement, not a lock like the Hunt's keystones).
 */
export const BLOOD_FINAL_BOSS: EnemyDef = { id: 'reborn', name: 'The Unsealed Reborn', hp: 180, power: 0.6, interval: 1.2, armor: [80, 0], xp: 0, boss: true };
/** The figure, rig and attack effects it wears: its own (`src/ui/towers/summit.ts`, `src/render/towers/summit.ts`). */
export const BLOOD_FINAL_WEARS = 'reborn';
/** The depth the Unsealed Reborn fights at (the Blood Needle's top is 105). */
export let BLOOD_FINAL_DEPTH = 108;

/** A summit's final boss: its numbers, the depth it fights at and the figure it wears, or nothing for a place that is no summit. */
export function finalOf(towerId: string | undefined): { boss: EnemyDef; depth: number; wears: string; blow: number; life: number } | undefined {
  if (towerId === SUMMIT.id) return { boss: FINAL_BOSS, depth: FINAL_DEPTH, wears: FINAL_WEARS, blow: FINAL_BLOW, life: FINAL_LIFE };
  if (towerId === BLOOD_SUMMIT.id) return { boss: BLOOD_FINAL_BOSS, depth: BLOOD_FINAL_DEPTH, wears: BLOOD_FINAL_WEARS, blow: BLOOD_FINAL_BLOW, life: BLOOD_FINAL_LIFE };
  return undefined;
}

/**
 * What each final boss's blows are times on the fights' health scale (`REAL_FIGHTS` in classes.ts): about its last
 * tower's top, where its climbers come from.
 */
export let FINAL_BLOW = 0.066;
export let BLOOD_FINAL_BLOW = 0.0128;
/** What each final boss's health is times on the fights' damage scale (`REAL_DAMAGE` in classes.ts). */
export let FINAL_LIFE = 0.0189;
export let BLOOD_FINAL_LIFE = 0.000281;
/** The depth it fights at, counted like a tower floor's (the Needle's top is 49). GUESS. */
export let FINAL_DEPTH = 52;
/** Its own enrage clock, in seconds, in place of the towers' `ENRAGE_AFTER`: the fight is a race. */
export let FINAL_ENRAGE = 180;
/**
 * A safety net under the enrage: an attempt still going after this many seconds ends as a loss (the seal closes),
 * so that no build and no later mechanic can hold an attempt, or a forecast of one, open for good. The enrage
 * ends every fight seen long before it (`scripts/final.cjs`).
 */
export let FINAL_TIMEOUT = 600;
/** Fury builds this much slower than in a tower's fight, since this one is meant to last minutes. GUESS. */
export let FINAL_FURY = 0.2;

/**
 * Each phase has a pressure of its own that only its keystone takes away, sized in shares of the climber's health or
 * of the boss's, so that it presses every build alike. Each grows with every blow the boss strikes in the phase
 * (`press`): the numbers below are the first blow's, the second's is twice that, and so on, so that no amount of
 * healing waits a phase out. They are small on purpose (the owner's call, 2026-12-16): a climber without the
 * keystone gets further into the phase with every hour of the Hunt, and stops dead nowhere (at four times these,
 * the Tide mended all a climber dealt and the Weighing blunted every blow to nothing after twelve). Fitted with
 * the phases' `tough` on a save from every two hours of the bot's Hunt; rerun `scripts/final.cjs --ladder` and
 * the Hunt's pins after changing one.
 */

/**
 * How fast Venom's and the Echo's pressure grows without the keystone: each blow's is this share of the first
 * blow's more than the one before (the other three have no pressure at all with their keystone, so their own
 * numbers say how fast they grow). With the keystone both stay at the first blow's, cut by the perk.
 */
export let FINAL_PRESS = 0.1;
/** Phase 1, the Toll: its blows come this much slower and hit this much harder; without Unshaken each toll also stuns for this long and shakes this share of the climber's health loose, blocked or not. */
export let TOLL_SLOW = 1.5;
export let TOLL_POWER = 1.6;
export let TOLL_STUN = 0.8;
export let TOLL_SHOCK = 0.0045;
/** Phase 2, Venom: every blow, blocked or not, adds a stack of poison (the Fangs' rule), each this share of the climber's health a second, up to `FINAL_STACKS`. Clean Blood cuts it. */
export let FINAL_VENOM = 0.004;
export let FINAL_STACKS = 6;
/** Phase 3, the Tide: share of its health it mends a second (the Beacon's rule) unless it is seared, which is what Rending Light does. */
export let FINAL_MEND = 0.00003;
/** Phase 4, the Weighing: the climber's stats are tipped as in the Ziggurat and their blows count this much less. Unweighed lifts both. */
export let FINAL_WEIGH = 0.02;
/** Phase 5, the Echo: each blow sounds again a moment later for this share of the climber's health, blocked or not. Stillness quiets it. */
export let FINAL_ECHO = 0.02;

/**
 * Share of the climber's damage that bites in a later phase without its keystone: half (the owner's call,
 * 2026-12-16: a keystone helps, it does not unlock; at a tenth each phase was a wall, and the one after it fell
 * by itself). A row of the phases' table may have its own (`final.phase.<id>.guard`).
 * The Echo's is a fifth: at a half the bot won a keystone short, two to three hours sooner, and came to the Blood
 * Moon with fewer trainings, which broke set two's pins (Spellwright Blood Spire +42%). A climber without Stillness
 * still gets into the Echo, and further with every hour; the win waits for Stillness or a good deal more power.
 */
const FINAL_GUARD = 0.5;

/** One phase: its name, the tower whose power it turns, and the keystone that answers it. */
export interface FinalPhase {
  id: 'toll' | 'venom' | 'tide' | 'weighing' | 'echo';
  name: string;
  tower: string;
  /** What it does to a climber without its keystone, in a sentence, for the boss's card. */
  text: string;
  keystone: PerkId;
  /** Share of the climber's damage that bites in this phase without its keystone (1 for all of it). */
  guard: number;
  /**
   * How much tougher and harder-hitting the Unsealed is in this phase than its plain numbers: its health in the
   * phase counts `tough` times (the climber's blows bite that much less) and its blows land `blow` times as hard,
   * keystone or no keystone. They rise phase by phase (the owner's call, 2026-12-16: each phase harder than the
   * one before, so that no early phase is a wall and none falls by itself once the one before is won). The
   * Unsealed Reborn does not read them: it is sized by its own health and blows (`BLOOD_FINAL_*`).
   */
  tough: number;
  blow: number;
  /** The tower rule that holds while the phase lasts, where the phase is that rule turned on the climber (`combat.ts` and `stats.ts` own the rules). */
  rule?: TowerRule;
}

/** The five phases, first to last. Each lasts an even share of the boss's health. */
export const FINAL_PHASES: FinalPhase[] = [
  { id: 'toll', name: 'The Toll', tower: 'crooked', text: 'Slow, heavy blows. Each toll stuns you and shakes you harder than the last, shield or no shield.', keystone: 'unshaken', guard: 1, tough: 1.3, blow: 1 },
  { id: 'venom', name: 'Venom', tower: 'fangs', text: 'Every blow lays on poison, each stack stronger than the last, nothing heals or wards it off, and your blows bite half as deep.', keystone: 'clean', guard: FINAL_GUARD, tough: 2.4, blow: 1.1, rule: 'stacking' },
  { id: 'tide', name: 'The Tide', tower: 'beacon', text: 'It mends faster with every blow it strikes unless it is seared, and your blows bite half as deep.', keystone: 'rending', guard: FINAL_GUARD, tough: 3.5, blow: 1.2, rule: 'mending' },
  { id: 'weighing', name: 'The Weighing', tower: 'ziggurat', text: 'Your stats are tipped as in the Ziggurat, your blows bite half as deep, and each of its blows blunts them more.', keystone: 'unweighed', guard: FINAL_GUARD, tough: 4.6, blow: 1.3, rule: 'weighing' },
  { id: 'echo', name: 'The Echo', tower: 'needle', text: 'Every blow sounds again, louder each time, and your blows bite a fifth as deep.', keystone: 'stillness', guard: 0.2, tough: 5.7, blow: 1.4 },
];

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const FINAL_DIALS: Record<string, ScalarDial> = {
  FINAL_BLOW: { family: 'final', get: () => FINAL_BLOW, set: (v) => (FINAL_BLOW = v) },
  FINAL_LIFE: { family: 'final', get: () => FINAL_LIFE, set: (v) => (FINAL_LIFE = v) },
  BLOOD_FINAL_LIFE: { family: 'final', get: () => BLOOD_FINAL_LIFE, set: (v) => (BLOOD_FINAL_LIFE = v) },
  BLOOD_FINAL_BLOW: { family: 'final', get: () => BLOOD_FINAL_BLOW, set: (v) => (BLOOD_FINAL_BLOW = v) },
  FINAL_DEPTH: { family: 'final', get: () => FINAL_DEPTH, set: (v) => (FINAL_DEPTH = v) },
  BLOOD_FINAL_DEPTH: { family: 'final', get: () => BLOOD_FINAL_DEPTH, set: (v) => (BLOOD_FINAL_DEPTH = v) },
  FINAL_ENRAGE: { family: 'final', get: () => FINAL_ENRAGE, set: (v) => (FINAL_ENRAGE = v) },
  FINAL_TIMEOUT: { family: 'final', get: () => FINAL_TIMEOUT, set: (v) => (FINAL_TIMEOUT = v) },
  FINAL_FURY: { family: 'final', get: () => FINAL_FURY, set: (v) => (FINAL_FURY = v) },
  TOLL_SLOW: { family: 'final', get: () => TOLL_SLOW, set: (v) => (TOLL_SLOW = v) },
  TOLL_POWER: { family: 'final', get: () => TOLL_POWER, set: (v) => (TOLL_POWER = v) },
  TOLL_STUN: { family: 'final', get: () => TOLL_STUN, set: (v) => (TOLL_STUN = v) },
  FINAL_VENOM: { family: 'final', get: () => FINAL_VENOM, set: (v) => (FINAL_VENOM = v) },
  FINAL_STACKS: { family: 'final', get: () => FINAL_STACKS, set: (v) => (FINAL_STACKS = v) },
  TOLL_SHOCK: { family: 'final', get: () => TOLL_SHOCK, set: (v) => (TOLL_SHOCK = v) },
  FINAL_WEIGH: { family: 'final', get: () => FINAL_WEIGH, set: (v) => (FINAL_WEIGH = v) },
  FINAL_MEND: { family: 'final', get: () => FINAL_MEND, set: (v) => (FINAL_MEND = v) },
  FINAL_ECHO: { family: 'final', get: () => FINAL_ECHO, set: (v) => (FINAL_ECHO = v) },
  FINAL_PRESS: { family: 'final', get: () => FINAL_PRESS, set: (v) => (FINAL_PRESS = v) },
};
