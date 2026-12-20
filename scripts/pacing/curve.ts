// The pacing function (docs/specs/pacing-function.md): what the game's pace should be for the mostly idle player, as
// targets for each stage (hours, the level it is left at, the wait between new things) and how far each may stray.
// scripts/pacing.cjs holds the bot's journeys against it.
//
// The shape follows the idle-game research in docs/drop-economy.md and docs/specs/pacing.md: costs that grow
// exponentially against income that grows more slowly make each stretch take longer than the one before by a steady
// factor, and a reset (here a new tower, and a new set) lets the player further through the curve before it slows
// again (Pecorella, "The Math of Idle Games"). Players feel progress on a log scale, so stages whose length grows by
// one ratio feel evenly spaced, a level count that grows by the same amount each stage is levels growing with the
// logarithm of time, and the wait for the next new thing grows with the stage rather than with the clock.

/** A part of the game: its stages in order, the first stage's game hours and the ratio each stage takes over the one before. */
export interface Part {
  id: 'one' | 'hunt' | 'moon';
  name: string;
  stages: string[];
  /** Game hours of the part's first stage. */
  first: number;
  /** Each stage takes this many times the hours of the one before. */
  growth: number;
  /** The level the part starts from, and the levels each stage adds. */
  levelFrom: number;
  levelStep: number;
  /** How far a stage's hours may stray from the target, as a share of it. */
  band: number;
}

/**
 * Set one: about 1.75, 2.9, 4.8, 7.9 and 13 game hours, 30 in all (the draft pacing spec's L1 asked for about 2, 3, 5,
 * 10 and 15, a ratio of about 1.65 too). Fitted on the three classes as they were on 2026-12-20 (24 seeds each): every
 * class's median lies within 17% of it at every tower.
 */
const ONE: Part = { id: 'one', name: 'Set one', stages: ['crooked', 'fangs', 'beacon', 'ziggurat', 'needle'], first: 1.75, growth: 1.65, levelFrom: 0, levelStep: 6, band: 0.2 };

/**
 * The hunt, from the Needle's clear to the final boss's fall: about 25 game hours (the pacing spec's L4 and perks.md:
 * about as long as the set's last two towers together, about 25 earning hours). Its level is the cap. Only four hunts
 * are played, so its band is wider.
 */
const HUNT: Part = { id: 'hunt', name: 'The hunt', stages: ['hunt'], first: 25, growth: 1, levelFrom: 30, levelStep: 5, band: 0.25 };

/**
 * Set two, the blood towers: a new set opens at about half the last tower's hours, the reset that makes its first
 * tower quick again, and grows more gently, by 1.45: 7, 10, 15, 21 and 30 game hours, 84 in all, fitted on the three
 * classes' medians together (2026-12-20). The classes are far apart there (the Knight's set is 102 hours, the Hunter's
 * 70) and the towers uneven, which is what this part's misses say. Five more levels each, to the moon's cap of 60 at
 * the Blood Needle.
 */
const MOON: Part = { id: 'moon', name: 'Set two', stages: ['bloodspire', 'bloodfangs', 'bloodbeacon', 'bloodziggurat', 'bloodneedle'], first: 7, growth: 1.45, levelFrom: 35, levelStep: 5, band: 0.25 };

export const PARTS: Part[] = [ONE, HUNT, MOON];

/** How far a set's total hours may stray from the sum of its targets. */
export const TOTAL_BAND = 0.15;

/** Levels a stage's level may stray from its target. */
export const LEVEL_BAND = 2;

/**
 * The jump from one stage to the next within a part (a stage's hours over the one before's, seed by seed) should lie
 * between the part's growth to the power `JUMP_LOW` and `JUMP_HIGH`: under it a stage is flat beside the one before
 * (or shorter), over it a sudden wall.
 */
export const JUMP_LOW = 0.5;
export const JUMP_HIGH = 1.5;

/**
 * The typical wait between new things (a level, a skill point or rank, a gear rank or tier, a perk, a stone set, a
 * new floor): grows with the stage, from about 1.5 game minutes in the first tower (the pacing spec's R1: something
 * every 90 seconds at the start) to about 21 in the hunt (perks.md P20: something about every 20 minutes). It is the
 * stage's target hours times this many minutes an hour, and the median wait may be up to `GAP_BAND` times it.
 */
export const GAP_PER_HOUR = 0.86;
export const GAP_BAND = 1.5;

/** The longest stretch with nothing new, in game minutes, on a typical seed: something new every earning hour (R2). */
export const LONGEST_GAP = 60;

/** The target for one stage, and the part it belongs to. */
export interface Target {
  part: Part;
  index: number;
  hours: number;
  level: number;
  /** Median game minutes between new things. */
  gap: number;
}

/** The target of a stage by its id (a tower's id, or "hunt"). */
export function targetOf(stage: string): Target {
  for (const part of PARTS) {
    const index = part.stages.indexOf(stage);
    if (index < 0) continue;
    const hours = part.first * part.growth ** index;
    return { part, index, hours, level: part.levelFrom + part.levelStep * (index + 1), gap: hours * GAP_PER_HOUR };
  }
  throw new Error(`No pacing target for ${stage}.`);
}

/** Every stage's target, in the order the game plays them. */
export const TARGETS: Target[] = PARTS.flatMap((p) => p.stages.map(targetOf));
