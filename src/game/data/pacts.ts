/**
 * The demons' pacts (docs/specs/blood-moon.md, B20; the owner's design page "The Blood Moon"): the five demons
 * that answer a burning Pentagram, one for each tier of stone, the three pacts each offers with the ranges their
 * figures are rolled in, and what soul power is and buys. The rules that use them are in `pentagram.ts`.
 */

import type { ScalarDial } from './dials';

export type PactId =
  | 'dirge' | 'dread' | 'requiem'
  | 'bloodthorn' | 'snare' | 'tithe'
  | 'undertow' | 'pressure' | 'tidebound'
  | 'balance' | 'judgement' | 'noon'
  | 'stillness' | 'covenant' | 'hunger';

export interface PactDef {
  name: string;
  /** What it does, for the player: `{0}`, `{1}` are its rolled figures, worded by `kinds`. */
  text: string;
  /** Each figure's range, from the worst roll to the best (a period may run downwards: shorter is better). */
  rolls: [number, number][];
  /** How each figure is shown: a share (`%`), seconds (`s`) or a plain count. */
  kinds: ('%' | 's' | 'n')[];
}

export interface DemonDef {
  name: string;
  /** Its title, as the design page names it (restored 2026-12-13, the owner's call). */
  title: string;
  /** Which piece of the Unsealed it is (the owner's word is that the five are pieces of it), for its tip. */
  piece: string;
  /** The tier every set stone must reach (with all twenty lines lit) for it to answer. */
  tier: number;
  pacts: [PactId, PactId, PactId];
  color: string;
}

export const DEMONS: DemonDef[] = [
  { name: 'Vesh', title: 'the Hollow Choir', piece: "the Unsealed's voice", tier: 1, pacts: ['dirge', 'dread', 'requiem'], color: '#c8b0d8' },
  { name: 'Merrow', title: 'the Thorn Bride', piece: "the Unsealed's blood", tier: 2, pacts: ['bloodthorn', 'snare', 'tithe'], color: '#7fbf5a' },
  { name: 'Ossuar', title: 'the Drowned Bell', piece: "the Unsealed's weight", tier: 3, pacts: ['undertow', 'pressure', 'tidebound'], color: '#5ab0c8' },
  { name: 'Sahn-Ka', title: 'the Weighing Sun', piece: "the Unsealed's eye", tier: 4, pacts: ['balance', 'judgement', 'noon'], color: '#ffc84a' },
  { name: 'Corvane', title: 'the Black Sun', piece: "the Unsealed's hunger", tier: 5, pacts: ['stillness', 'covenant', 'hunger'], color: '#ff5a5a' },
];

export const PACTS: Record<PactId, PactDef> = {
  dirge: { name: 'Dirge', text: 'Every {0}, every enemy in the room is stunned for {1}', rolls: [[20, 14], [1, 2]], kinds: ['s', 's'] },
  dread: { name: 'Dread', text: 'Enemies deal {0} less', rolls: [[0.06, 0.12]], kinds: ['%'] },
  requiem: { name: 'Requiem', text: 'A kill gives {0} speed for {1}', rolls: [[0.15, 0.3], [4, 6]], kinds: ['%', 's'] },
  bloodthorn: { name: 'Bloodthorn', text: 'Your blows bleed the enemy for {0} more over 3 seconds', rolls: [[0.1, 0.2]], kinds: ['%'] },
  snare: { name: 'Snare', text: 'Enemies attack {0} slower', rolls: [[0.08, 0.15]], kinds: ['%'] },
  tithe: { name: 'Tithe', text: '{0} more soul power from every kill', rolls: [[0.25, 0.5]], kinds: ['%'] },
  undertow: { name: 'Undertow', text: 'Every {0}, a wave hits every enemy in the room for {1} of your power', rolls: [[30, 20], [1.5, 2.5]], kinds: ['s', '%'] },
  pressure: { name: 'Pressure', text: '{0} more damage to enemies under half health', rolls: [[0.15, 0.3]], kinds: ['%'] },
  tidebound: { name: 'Tidebound', text: 'Each room cleared above half health gives {0} power for the climb, up to 20 times', rolls: [[0.01, 0.02]], kinds: ['%'] },
  balance: { name: 'Balance', text: '{0} more of the stat you gave the fewest points', rolls: [[0.15, 0.3]], kinds: ['%'] },
  judgement: { name: 'Judgement', text: 'Every {0}, the enemy in front loses {1} of its health (a boss half that)', rolls: [[25, 15], [0.06, 0.12]], kinds: ['s', '%'] },
  noon: { name: 'Noon', text: '{0} more damage to elites and bosses', rolls: [[0.2, 0.4]], kinds: ['%'] },
  stillness: { name: 'Stillness', text: 'Every {0}, time stops for {1}: every enemy in the room freezes, you do not', rolls: [[45, 30], [2, 4]], kinds: ['s', 's'] },
  covenant: { name: 'Covenant', text: 'Your large stones give {0} more (never past their caps)', rolls: [[0.25, 0.5]], kinds: ['%'] },
  hunger: { name: 'Hunger', text: 'A kill restores {0} of your health', rolls: [[0.03, 0.06]], kinds: ['%'] },
};

/** Soul power a kill gives in the blood towers, for each tower along (1 in the Blood Spire to 5 in the Blood Needle); a boss twice that. */
export let SOUL_PER_TIER = 1;
export let SOUL_BOSS = 2;
/** Rerolling a pact's figures costs this much soul power for each tier of its demon. */
export let PACT_REROLL = 50;
/** Auto-reroll (the owner's ask, 2026-12-18) rolls at most this many times before it gives up on finding a better roll. */
export let AUTO_REROLLS = 100;
/**
 * Binding a pact is free, the first and every one after (the design page: "Binding another pact, from any demon that
 * has answered, is free. Every pact keeps its own rolls, so switching never loses one."). It cost 25 a tier until the
 * audit of 2026-12-13; the dial stays for a tuning set that wants a price.
 */
export let PACT_BIND = 0;
/**
 * A vision of the board (the Pentagram's own meditation, the owner's call, 2026-12-13: it costs souls to run) takes
 * this much soul power for each tier of the highest stone held.
 */
export let VISION_SOUL = 150;
/** Tidebound counts at most this many rooms. */
export let TIDE_MAX = 20;

export const PACT_DIALS: Record<string, ScalarDial> = {
  SOUL_PER_TIER: { family: 'moon', get: () => SOUL_PER_TIER, set: (v) => (SOUL_PER_TIER = v) },
  SOUL_BOSS: { family: 'moon', get: () => SOUL_BOSS, set: (v) => (SOUL_BOSS = v) },
  PACT_REROLL: { family: 'moon', get: () => PACT_REROLL, set: (v) => (PACT_REROLL = v) },
  AUTO_REROLLS: { family: 'moon', get: () => AUTO_REROLLS, set: (v) => (AUTO_REROLLS = v) },
  VISION_SOUL: { family: 'moon', get: () => VISION_SOUL, set: (v) => (VISION_SOUL = v) },
  PACT_BIND: { family: 'moon', get: () => PACT_BIND, set: (v) => (PACT_BIND = v) },
  TIDE_MAX: { family: 'moon', get: () => TIDE_MAX, set: (v) => (TIDE_MAX = v) },
};
