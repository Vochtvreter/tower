/**
 * What the Blood Moon does to its monsters beyond their numbers
 * (docs/specs/blood-moon.md): from a floor up, a hall's monster may come in a
 * pack of two or three that fight at once, and every monster has learned a
 * moon move (`MOON_MOVES`). Where packs form is in `spawnRoom` (`run.ts`);
 * how a pack fights and what each move does is in `combat.ts`.
 */

import type { ScalarDial } from './dials';
import type { EnemyType } from './enemies';

/**
 * How a moon move comes: `blow` on every `every`th blow the monster strikes (in place of the blow, or with it),
 * `charge` the same blow held back for `n.charge` seconds and then struck big, `hurt` once its health falls under
 * a share, `death` as it falls, `always` all the time, `arrive` as it comes into the room.
 */
export type MoonWhen = 'blow' | 'charge' | 'hurt' | 'death' | 'always' | 'arrive';

export interface MoonMove {
  name: string;
  /** What it does, in a sentence, for the Towers screen and tips. */
  text: string;
  when: MoonWhen;
  /** Its numbers, each a dial (`moon.<type>.<name>`). */
  n: Record<string, number>;
}

/**
 * Every monster's moon move (the design page's bestiary), keyed by its type so a monster without one does not
 * compile. A boss's is its third attack. Only a moon-touched monster (`Enemy.moon`) uses it.
 */
export const MOON_MOVES: Record<EnemyType, MoonMove> = {
  slime: { name: 'Split', when: 'hurt', text: 'At half health it bursts: a Gore Droplet with 40% of its health joins the fight, and so does what is left of it.', n: { below: 0.5, share: 0.4 } },
  bat: { name: 'Drink', when: 'always', text: 'Its bite heals it by as much of its health as it took of yours. Armor starves it.', n: { drink: 1 } },
  bones: { name: 'Reknit', when: 'death', text: 'The first time it falls it pulls itself together at 30% health, unless a crit or a skill landed the blow.', n: { share: 0.3 } },
  wraith: { name: 'Hex Flame', when: 'blow', text: 'Every third blow marks you: the next hit from anyone in the room lands 50% harder. A ward eats the mark.', n: { every: 3, hex: 0.5 } },
  warden: { name: 'Toll for the Pack', when: 'hurt', text: 'At half health it tolls, and a Belfry Bat flies in to join the fight.', n: { below: 0.5, share: 0.5 } },

  spider: { name: 'Web', when: 'blow', text: 'Every third bite webs you: you swing 20% slower for 2 seconds. Its venom still stacks.', n: { every: 3, slow: 0.2, time: 2 } },
  serpent: { name: 'Coil', when: 'blow', text: 'Every third strike wraps you for a moment: no swings, though skills still fire.', n: { every: 3, time: 0.6 } },
  gargoyle: { name: 'Petrify', when: 'blow', text: 'Every third blow it turns to stone: double armor for 2 seconds. Big hits are the answer.', n: { every: 3, armor: 2, time: 2 } },
  matriarch: { name: 'Brood', when: 'hurt', text: 'At two thirds and one third of her health she lays a spiderling: small, quick and venomous.', n: { below: 0.67, share: 0.25, count: 1 } },

  crab: { name: 'Shell Wall', when: 'arrive', text: 'While anything else in the room stands, the crab steps in front and takes your hits, and its shell holds 25% of them.', n: { guard: 0.25 } },
  jelly: { name: 'Burst', when: 'death', text: 'Bursts as it dies, stinging you for half its power and leaving poison.', n: { sting: 0.5 } },
  drowned: { name: 'Anchor Throw', when: 'charge', text: 'Every third blow it winds up for 2 seconds, then throws its anchor for 175%: no shield, ward of the moment or parry turns it. A stun or a kill in time cancels it.', n: { every: 3, charge: 2, hit: 1.75 } },
  keeper: { name: 'Red Beam', when: 'blow', text: 'Every third attack a red beam burns 6% of your health a second for 3 seconds.', n: { every: 3, burn: 0.06, time: 3 } },

  scarab: { name: 'Swarm', when: 'always', text: 'Hits 15% harder for every other scarab in the room.', n: { each: 0.15 } },
  mummy: { name: 'Bind', when: 'blow', text: 'Every third blow binds you: every skill on its cooldown waits 2 seconds longer.', n: { every: 3, time: 2 } },
  priest: { name: 'Red Rite', when: 'blow', text: 'Every third turn, in place of a blow, it heals the most wounded of its pack for 12% of that one’s health; alone, itself.', n: { every: 3, heal: 0.12 } },
  king: { name: 'Crown of Chains', when: 'arrive', text: 'He arrives with two attendants, and they act 15% faster while he lives.', n: { haste: 0.15, share: 0.25 } },

  glass: { name: 'Mirror', when: 'always', text: 'A crit on it throws a shard back at you for a third of its blow, once between its own blows.', n: { shard: 0.33 } },
  eye: { name: 'Stare', when: 'charge', text: 'Every third turn it charges a gaze for 3 seconds, which lands for three times its power unless it is stunned or killed first.', n: { every: 3, charge: 3, hit: 3 } },
  herald: { name: 'Call', when: 'always', text: 'Alone, it calls a Glass Shard to its side, once a room.', n: { share: 0.5 } },
  eclipse: { name: 'Moonfall', when: 'hurt', text: 'At a third of its health the red moon drops through the room: a blow for 40% of your health that only a ward softens.', n: { below: 0.34, fall: 0.4 } },
};

/** The first floor (1-based) of a blood tower whose halls may hold packs; lower floors and every corridor meet monsters alone. */
export let PACK_FROM = 3;
/** The first floor on which a pack may be three strong. */
export let PACK_TRIO_FROM = 7;
/** The chance a hall's monster comes as a pair, from `PACK_FROM` up to `PACK_TRIO_FROM`. */
export let PACK_PAIR = 0.3;
/** From `PACK_TRIO_FROM` up: the chance of a pair, and of a trio. */
export let PACK_PAIR_LATE = 0.35;
export let PACK_TRIO_LATE = 0.15;
/**
 * Each member's health, as a share of the monster it is: members split the
 * health a lone monster would have (a little more of it in all), but keep
 * their full power and their own timers, so a pack lands more blows a second.
 */
export let PACK_HP_PAIR = 0.6;
export let PACK_HP_TRIO = 0.45;
/** An elite room's elite comes with an attendant from `PACK_FROM` up, with this share of its health. */
export let PACK_ATTENDANT = 0.45;
/** A member's experience and gold, over its share of health: a pack pays a little more than the health it brings. */
export let PACK_PAY = 1.1;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const MOON_DIALS: Record<string, ScalarDial> = {
  PACK_FROM: { family: 'enemy', get: () => PACK_FROM, set: (v) => (PACK_FROM = v) },
  PACK_TRIO_FROM: { family: 'enemy', get: () => PACK_TRIO_FROM, set: (v) => (PACK_TRIO_FROM = v) },
  PACK_PAIR: { family: 'enemy', get: () => PACK_PAIR, set: (v) => (PACK_PAIR = v) },
  PACK_PAIR_LATE: { family: 'enemy', get: () => PACK_PAIR_LATE, set: (v) => (PACK_PAIR_LATE = v) },
  PACK_TRIO_LATE: { family: 'enemy', get: () => PACK_TRIO_LATE, set: (v) => (PACK_TRIO_LATE = v) },
  PACK_HP_PAIR: { family: 'enemy', get: () => PACK_HP_PAIR, set: (v) => (PACK_HP_PAIR = v) },
  PACK_HP_TRIO: { family: 'enemy', get: () => PACK_HP_TRIO, set: (v) => (PACK_HP_TRIO = v) },
  PACK_ATTENDANT: { family: 'enemy', get: () => PACK_ATTENDANT, set: (v) => (PACK_ATTENDANT = v) },
  PACK_PAY: { family: 'enemy', get: () => PACK_PAY, set: (v) => (PACK_PAY = v) },
};
