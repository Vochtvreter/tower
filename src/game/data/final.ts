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

/**
 * The boss itself: the thing beneath the towers, named the Unsealed (the owner left the name to pick, 2026-12-10). Its health makes the fight a race against
 * `FINAL_ENRAGE` that a fully geared climber without perks loses at about half its health, and its blows are
 * quick and light, since a slow heavy one is what Bulwark and a ward stop whole (`scripts/final.cjs`).
 * It is kept out of `ENEMIES`: it has no trophy, no drops and, for now, no art of its own.
 */
export const FINAL_BOSS: EnemyDef = { id: 'beneath', name: 'The Unsealed', hp: 68, power: 1.1, interval: 1.2, armor: [80, 0], xp: 0, boss: true };
/** GUESS: until its own art is drawn (F24) it wears this boss's figure, rig, effects and sounds, tainted. */
export const FINAL_WEARS = 'eclipse';

/** The depth it fights at, counted like a tower floor's (the Needle's top is 49). GUESS. */
export let FINAL_DEPTH = 52;
/** Its own enrage clock, in seconds, in place of the towers' `ENRAGE_AFTER`: the fight is a race. */
export let FINAL_ENRAGE = 180;
/** Fury builds this much slower than in a tower's fight, since this one is meant to last minutes. GUESS. */
export let FINAL_FURY = 0.2;

/** Phase 1, the Toll: its blows come this much slower, hit this much harder, and stun the climber for this long. */
export let TOLL_SLOW = 1.5;
export let TOLL_POWER = 1.6;
export let TOLL_STUN = 1.2;
/** Phase 2, Venom: every blow adds a stack of poison (the Fangs' rule), each this share of a tower venom's. */
export let FINAL_VENOM = 2.5;
/** Phase 3, the Tide: share of its health it mends a second unless pressed (the Beacon's rule). */
export let FINAL_MEND = 0.025;
/** Phase 5, the Echo: each blow lands again a moment later at this share of its strength. */
export let FINAL_ECHO = 1;

/** One phase: its name, the tower whose power it turns, and the keystone that answers it. */
export interface FinalPhase {
  id: 'toll' | 'venom' | 'tide' | 'weighing' | 'echo';
  name: string;
  tower: string;
  /** What it does, in a sentence, for the boss's card. */
  text: string;
  keystone: PerkId;
  /** The tower rule that holds while the phase lasts, where the phase is that rule turned on the climber (`combat.ts` and `stats.ts` own the rules). */
  rule?: TowerRule;
}

/** The five phases, first to last. Each lasts an even share of the boss's health. */
export const FINAL_PHASES: FinalPhase[] = [
  { id: 'toll', name: 'The Toll', tower: 'crooked', text: 'Slow, very heavy blows that stun.', keystone: 'unshaken' },
  { id: 'venom', name: 'Venom', tower: 'fangs', text: 'Every blow adds a stack of poison.', keystone: 'clean', rule: 'stacking' },
  { id: 'tide', name: 'The Tide', tower: 'beacon', text: 'It mends unless it is pressed: seared, burning or wounded.', keystone: 'rending', rule: 'mending' },
  { id: 'weighing', name: 'The Weighing', tower: 'ziggurat', text: 'Your stats are tipped, as in the Ziggurat.', keystone: 'unweighed', rule: 'weighing' },
  { id: 'echo', name: 'The Echo', tower: 'needle', text: 'Its blows land twice.', keystone: 'stillness' },
];

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const FINAL_DIALS: Record<string, ScalarDial> = {
  FINAL_DEPTH: { family: 'final', get: () => FINAL_DEPTH, set: (v) => (FINAL_DEPTH = v) },
  FINAL_ENRAGE: { family: 'final', get: () => FINAL_ENRAGE, set: (v) => (FINAL_ENRAGE = v) },
  FINAL_FURY: { family: 'final', get: () => FINAL_FURY, set: (v) => (FINAL_FURY = v) },
  TOLL_SLOW: { family: 'final', get: () => TOLL_SLOW, set: (v) => (TOLL_SLOW = v) },
  TOLL_POWER: { family: 'final', get: () => TOLL_POWER, set: (v) => (TOLL_POWER = v) },
  TOLL_STUN: { family: 'final', get: () => TOLL_STUN, set: (v) => (TOLL_STUN = v) },
  FINAL_VENOM: { family: 'final', get: () => FINAL_VENOM, set: (v) => (FINAL_VENOM = v) },
  FINAL_MEND: { family: 'final', get: () => FINAL_MEND, set: (v) => (FINAL_MEND = v) },
  FINAL_ECHO: { family: 'final', get: () => FINAL_ECHO, set: (v) => (FINAL_ECHO = v) },
};
