/**
 * What the climber shows and where things stand in the room, worked out from the run
 * for the canvas and the DOM alike.
 */

import type { Character, Enemy, HeroStats, Run } from '../game/types';
import type { Move } from '../render/hero';
import { lying } from '../render/figure';
import { FOE_RIGS } from '../render/foes';
import { foeFace, foeLook } from '../render/looks';
import { isSummit, TOWERS } from '../game/data';
import { ruleOf, seaMends, skillNumbers, uses } from '../game/sim';

/**
 * How the climb looks at this moment, worked out from the run alone: where
 * the climber and the enemy stand, which move and stance the climber shows.
 * The room view uses it for the climber's plate and shadow, and the canvas
 * (FxLayer) for the climber itself every frame, so both always agree.
 *
 * Room coordinates are design pixels of the 840x440 scene. The climber and
 * the effects are authored at 1.5x (AUTHORED) and drawn in `.authored`.
 */
export const HERO_X = 250;
/** The climber's front in the room (the right edge of its figure, which stands in the authored space): an enemy's lunge stops here. */
export const HERO_FRONT = HERO_X + 90;
/** Left edge of an ordinary enemy's box; every enemy is centred on ENEMY_MID whatever its size. */
export const ENEMY_X = 447;
export const ENEMY_MID = 511;
export const AUTHORED = 1.5;
/** Run seconds a skill's pose is held before a basic attack may replace it. */
export const SKILL_POSE = 0.45;
/** Run seconds before an attack that an enemy starts winding up (less for fast attackers). */
export const WINDUP = 0.45;

/**
 * An enemy's size in the room, design pixels: a little bigger than the climber
 * (96), an elite bigger still and a boss well over twice its height. Whole
 * multiples of the art's grid (32, a boss's 48), so pixels stay square.
 */
export function enemySizeOf(e: { boss?: boolean; elite?: boolean; type?: string }): number {
  return foeLook(e.type ?? '').size ?? (e.boss ? 240 : e.elite ? 160 : 128);
}

/**
 * How far apart a pack stands (docs/specs/blood-moon.md, B9): the one in front at `ENEMY_MID`, the others behind it
 * to the right, a box's width apart, so their plates sit side by side.
 */
export const PACK_GAP = 128;
/**
 * The furthest right the middle of a pack's last member stands: its plate (about 120 wide) inside the room's 840. A
 * pack too long for `PACK_GAP` stands closer (playtest round 3, Nico: the Eclipse's third shard's plate cut at the
 * room's edge); the raised plates of every other member keep neighbours' plates apart.
 */
export const PACK_RIGHT = 840 - 66;

/** How far apart the members of a pack of `count` (the one in front counted) stand. */
export function packGap(count: number): number {
  return count > 2 ? Math.min(PACK_GAP, Math.floor((PACK_RIGHT - ENEMY_MID) / (count - 1))) : PACK_GAP;
}

/**
 * Left edge of an enemy's box in the room (`.enemy-wrap` in styles.css says the same); `slot` is its place in a pack,
 * 0 in front, of `count` standing.
 */
export function enemyLeftOf(e: { boss?: boolean; elite?: boolean }, slot = 0, count = slot + 1): number {
  return ENEMY_MID + slot * packGap(count) - enemySizeOf(e) / 2;
}

/**
 * The room as one scene, which slides in when this changes. A tower's gate is one room, whatever the climb, so it
 * stands as it was when a climb sets off from it, or an attempt on a final boss: a summit is reached from the gate of
 * the tower under it.
 */
export function sceneKeyOf(runCount: number, run: Pick<Run, 'towerId' | 'floor' | 'room'>): string {
  if (run.floor > 0 || run.room > 0) return `${runCount}-${run.floor}-${run.room}`;
  return `gate-${isSummit(run.towerId) ? TOWERS[run.towerId].requires : run.towerId}`;
}

/** The enemies standing in the room, front first: the one being fought and the pack behind it. */
export function foesOf(run: Run): Enemy[] {
  return run.enemy ? [run.enemy, ...(run.pack ?? [])] : [];
}

/** Every enemy of the room still standing or still to come, in the order they will be met, packs counted whole. */
export function lineupOf(run: Run): Enemy[] {
  return [...foesOf(run), ...run.queue.flatMap((q) => [q, ...(q.with ?? [])])];
}

/** How many of the room's enemies are down. */
export function enemiesDown(run: Run): number {
  return run.roomTotal - lineupOf(run).length;
}

/** Whether the room's fight has begun (a blow has landed or a monster is down), or is over: the climber has long come in, and a pack with it. */
export function fightBegun(run: Run): boolean {
  return run.phase !== 'fight' || run.enemyHurtSeq > 0 || run.enemyAttackSeq > 0 || enemiesDown(run) > 0;
}

export interface HeroView {
  /** The class on `.hero-wrap`: walking off, climbing, arriving or fallen. */
  move: Move;
  /** Which way the walk went (alternates by room). */
  alt: boolean;
  /** The walk and climb last the phase's duration. */
  timed: boolean;
  /** The move to show (`data-act`), and the id of the act it came from. */
  pose: string | null;
  actId: number;
  moving: boolean;
  cheer: boolean;
  bulwark: boolean;
  ironwill: boolean;
  leveled: boolean;
}

export function heroView(run: Run, c: Character, stats: HeroStats): HeroView {
  let move: Move = '';
  if (run.phase === 'walk' || run.phase === 'intro' || run.phase === 'gate') move = run.phase === 'walk' ? 'walk-out' : '';
  else if (run.phase === 'climb') move = 'climb-up';
  else if (run.phase === 'dead') move = 'fallen';
  else move = (run.floor + run.room) % 2 ? 'arrive-a' : 'arrive-b';
  const timed = run.phase === 'walk' || run.phase === 'climb';
  const fighting = run.phase === 'fight';
  // A skill holds its pose for a moment, so the next basic hit does not cut it short.
  // Echoes (the Needle's rule) replay a move's effect, not the climber's pose.
  const moves = run.acts.filter((a) => !a.echo);
  const skillAct = fighting ? [...moves].reverse().find((a) => a.kind !== 'attack' && run.time - a.at < SKILL_POSE) : undefined;
  const lastAct = skillAct ?? (fighting ? moves[moves.length - 1] : undefined);
  const pose = lastAct ? (lastAct.kind === 'attack' && lastAct.id % 2 ? 'attack-b' : lastAct.kind) : null;
  const leveled = run.time - run.leveledAt < 2.2;
  return {
    move,
    alt: (run.floor + run.room) % 2 === 1,
    timed,
    pose,
    actId: lastAct ? lastAct.id : 0,
    moving: timed,
    cheer: leveled || run.phase === 'victory',
    bulwark: run.bulwark,
    ironwill: fighting && uses(c, 'ironwill') && run.hp > 0 && run.hp < stats.maxHp * skillNumbers().ironwillBelow,
    leveled,
  };
}

/** Where the enemy's attack effects come from, in the authored space: its left edge and the height of its feet. */
export function foePlace(e: Enemy | null, slot = 0, count = slot + 1): { left: number; feet: number } {
  const left = 200 + ((e ? enemyLeftOf(e, slot, count) : ENEMY_X) - HERO_X) * AUTHORED;
  const feet = 150 + (e ? foeLook(e.type).lift ?? 0 : 0) * AUTHORED;
  return { left, feet };
}

/** Height of the middle of an enemy above the bottom of the authored space, where effects aim. */
export function aimAt(e: { type: string; boss?: boolean; elite?: boolean }): number {
  return 150 + (enemySizeOf(e) * AUTHORED) / 2 + (foeLook(e.type).lift ?? 0) * AUTHORED;
}

/** Whether an enemy lies on its back, off a slip. (Once it is up, `down` rests a little under zero, as every clock of a fight does.) */
export const isDown = (e: { down?: number }): boolean => (e.down ?? 0) > 0;

/** Where an enemy's face is now, from the middle of its box in the authored space, standing or lying where it slipped: what is thrown at it goes there. */
export function faceOf(e: { type: string; boss?: boolean; elite?: boolean; down?: number }): [number, number] {
  const size = enemySizeOf(e);
  const rig = isDown(e) ? FOE_RIGS[e.type] : undefined;
  const [x, y] = rig ? lying(rig, e.type, size).face : foeFace(e.type).at;
  return [(x - 0.5) * size * AUTHORED, (y - 0.5) * size * AUTHORED];
}

/**
 * The words on an enemy's plate under its health: what is being done to it.
 * A word the plate can show is never floated over the enemy as well
 * (`PLATE_WORDS`, read by floats.ts). Keep them short: on a phone two of them
 * share a row (`statusRowsOnPhone`), which holds about fifteen characters.
 */
export function foeStatusWords(run: Run, e: Enemy): string[] {
  return [e.charging ? 'Charging' : '', (e.stone ?? 0) > 0 ? 'Stone' : '', e.frozen > 0 ? 'Frozen' : e.stun > 0 ? (isDown(e) ? 'Down' : 'Stunned') : '', e.blind ? 'Pied' : '', e.slow > 0 ? 'Slowed' : '', e.open > 0 ? 'Wounded' : '', e.weak > 0 ? 'Cowed' : '', e.burn ? 'Burning' : '', seaMends(ruleOf(run), e) ? 'Mending' : ''].filter(Boolean);
}
export const PLATE_WORDS: ReadonlySet<string> = new Set(['Charging', 'Stone', 'Frozen', 'Stunned', 'Down', 'Pied', 'Slowed', 'Wounded', 'Cowed', 'Burning', 'Mending']);
/** What the Blood Moon's monsters have left on the climber (blood-moon.md, B8), for its plate: Hex Flame's mark, Web, Coil and the Red Beam. */
export function heroMoonWords(run: Run): string[] {
  return [run.hex ? 'Marked' : '', (run.web ?? 0) > 0 ? 'Webbed' : '', (run.coil ?? 0) > 0 ? 'Coiled' : '', run.beam ? 'Scorched' : ''].filter(Boolean);
}

/** The words the climber's plate shows (HeroSpot's tag), never floated over it as well (playtest round 3: "Poisoned" twice). */
export const HERO_PLATE_WORDS: ReadonlySet<string> = new Set(['Poisoned', 'Marked', 'Webbed', 'Coiled', 'Scorched']);
