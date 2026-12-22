/**
 * Names the sounds to play (`Sfx`) by comparing the run with how it looked a frame
 * ago.
 */

import { ECLIPSE } from './game/data';
import type { BossType, EnemyType } from './game/data';
import { firstBossFight, prizes } from './game/sim';
import type { ActKind, ClassId, Game, Run } from './game/types';

/** Every sound effect in the game. Each one has a recipe in sound.ts. */
export type Sfx =
  // the climber's moves: each class's plain attack, then every other move by its own name
  | 'swing'
  | 'cast'
  | 'shoot'
  | 'bonk'
  | Exclude<ActKind, 'attack'>
  | 'laststand'
  // enemy attacks
  | 'squelch'
  | 'screech'
  | 'clack'
  | 'wisp'
  | 'slam'
  | 'toll'
  | 'bite'
  | 'hiss'
  | 'thump'
  | 'snip'
  | 'zap'
  | 'splash'
  | 'chain'
  | 'beam'
  | 'shatter'
  /** A moon-touched monster's moon move (blood-moon.md, B8), when its monster has no sound of its own for it. */
  | 'moon'
  // moon moves, by what the move is (`MOON_SFX`): a summons, a mending, a curse, a snare, stone, bones knitting, a burst, a beam, a charged blow landing
  | 'moonCall'
  | 'moonMend'
  | 'moonHex'
  | 'moonSnare'
  | 'moonStone'
  | 'moonKnit'
  | 'moonBurst'
  | 'moonBeam'
  | 'moonHeavy'
  /** The red moon falling on the climber at the Blood Needle's top (blood-moon.md, B21). */
  | 'moonfall'
  // blows landing
  | 'hit'
  | 'crit'
  | 'hurt'
  | 'kill'
  | 'bosskill'
  // the climb
  | 'start'
  | 'boss'
  /** A tower's boss met on the way to its first clear: a sting before its drone, to call the player back (round 4 ux T6). */
  | 'bossRoom'
  | 'chest'
  | 'loot'
  | 'ladder'
  | 'levelup'
  | 'defeat'
  | 'victory'
  | 'best'
  /** A bicycle horn, squeezed twice: the clown says hello. */
  | 'honk'
  // the interface
  | 'click'
  | 'good'
  | 'bad';

/** The sound of each class's plain attack. */
const ATTACK: Record<ClassId, Sfx> = { knight: 'swing', spellwright: 'cast', hunter: 'shoot', clown: 'bonk' };

/** What each monster's moon move sounds like (blood-moon.md, B8): keyed by its type, so a new monster needs one. */
export const MOON_SFX: Record<EnemyType, Sfx> = {
  slime: 'moonBurst',
  bat: 'moonMend',
  bones: 'moonKnit',
  wraith: 'moonHex',
  warden: 'moonCall',
  spider: 'moonSnare',
  serpent: 'moonSnare',
  gargoyle: 'moonStone',
  matriarch: 'moonCall',
  crab: 'moonStone',
  jelly: 'moonBurst',
  drowned: 'moonHex',
  keeper: 'moonBeam',
  scarab: 'moonSnare',
  mummy: 'moonSnare',
  priest: 'moonMend',
  king: 'moonCall',
  glass: 'moonBeam',
  eye: 'moonHex',
  herald: 'moonCall',
  eclipse: 'moonHex',
};

/** The sound of a moon move just made: the Eclipse's moon falls with a boom of its own and its shards break out with the glass's shatter (B21); a charged blow lands heavy; the rest by their monster. */
function moonSfx(by: NonNullable<Run['moonBy']>): Sfx {
  if (by.type === 'eclipse' && by.move === ECLIPSE.shards) return 'shatter';
  if (by.landed) return by.type === 'eclipse' ? 'moonfall' : 'moonHeavy';
  return (MOON_SFX as Partial<Record<string, Sfx>>)[by.type] ?? 'moon';
}

/** The sound of each enemy's attack. Every enemy but the bosses needs one here (a new one missing does not compile). */
const FOE_ATTACK: Record<Exclude<EnemyType, BossType>, Sfx> = {
  slime: 'squelch',
  bat: 'screech',
  bones: 'clack',
  wraith: 'wisp',
  spider: 'bite',
  serpent: 'hiss',
  gargoyle: 'slam',
  crab: 'snip',
  jelly: 'zap',
  drowned: 'splash',
  scarab: 'bite',
  mummy: 'chain',
  priest: 'beam',
  glass: 'shatter',
  eye: 'beam',
  herald: 'swing',
};

/** Bosses alternate two attacks: the sound of the first (odd) and the second (even). */
const BOSS_ATTACK: Record<BossType, [Sfx, Sfx]> = {
  warden: ['slam', 'toll'],
  // Her bite and her stab sound alike.
  matriarch: ['bite', 'bite'],
  keeper: ['beam', 'splash'],
  king: ['chain', 'beam'],
  eclipse: ['beam', 'slam'],
};

const FINAL_ATTACK: [Sfx, Sfx] = ['toll', 'beam'];

/** What the sound side remembers of the run between two looks at it. */
export interface SoundSnap {
  run: Run | null;
  phase: string;
  actSeq: number;
  fxSeq: number;
  foe: string;
  foeAttacks: number;
  foeHurts: number;
  /** Blows struck by a pack behind the one in front (`Run.packSeq`). */
  packBlows: number;
  /** Moon moves made (`Run.moonSeq`). */
  moonMoves: number;
  heroHurts: number;
  kills: number;
  loot: number;
  leveledAt: number;
  lastStand: boolean;
}

function foeKey(run: Run): string {
  return run.enemy ? `${run.floor}-${run.room}-${run.roomIndex}` : '';
}

export function soundSnap(g: Game): SoundSnap {
  const run = g.run;
  if (!run) return { run: null, phase: '', actSeq: 0, fxSeq: 0, foe: '', foeAttacks: 0, foeHurts: 0, packBlows: 0, moonMoves: 0, heroHurts: 0, kills: 0, loot: 0, leveledAt: 0, lastStand: false };
  return {
    run,
    phase: run.phase,
    actSeq: run.actSeq,
    fxSeq: run.fx.length ? run.fx[run.fx.length - 1].id : 0,
    foe: foeKey(run),
    foeAttacks: run.enemyAttackSeq,
    foeHurts: run.enemyHurtSeq,
    packBlows: run.packSeq ?? 0,
    moonMoves: run.moonSeq ?? 0,
    heroHurts: run.heroHurtSeq,
    kills: run.kills,
    loot: prizes(run.mats),
    leveledAt: run.leveledAt,
    lastStand: run.lastStand,
  };
}

/**
 * The sounds for everything that happened in the run since `prev` was taken.
 * Works from what the simulation already exposes, like the animations do, so
 * the simulation knows nothing about sound.
 */
export function soundsSince(prev: SoundSnap, g: Game): Sfx[] {
  const run = g.run;
  if (!run) return [];
  // A new run object means the last climb just ended and the climber is back at the gate.
  if (run !== prev.run) return prev.run && run.result?.newBest ? ['best'] : [];

  const out: Sfx[] = [];
  if (run.phase !== prev.phase) {
    if (prev.phase === 'gate' && run.phase === 'intro') out.push('start');
    else if (run.phase === 'climb') out.push('ladder');
    else if (run.phase === 'loot') out.push('chest');
    else if (run.phase === 'dead') out.push('defeat');
    else if (run.phase === 'victory') out.push('victory');
  }

  for (const act of run.acts) {
    if (act.id <= prev.actSeq) continue;
    if (act.kind === 'attack') out.push(g.save.classId ? ATTACK[g.save.classId] : 'swing');
    else out.push(act.kind);
  }

  const foe = foeKey(run);
  const sameFoe = foe !== '' && foe === prev.foe;
  if (run.enemy && foe !== prev.foe && run.enemy.boss) out.push(...(firstBossFight(run) ? (['bossRoom', 'boss'] as Sfx[]) : (['boss'] as Sfx[])));
  if (run.enemy && run.enemyAttackSeq > (sameFoe ? prev.foeAttacks : 0)) {
    // An enemy type from outside this code (an old save, say) thumps.
    // The final boss tolls, then lances; it is no tower's boss, so it has no line in the table.
    const alt = run.enemy.final ? FINAL_ATTACK : (BOSS_ATTACK as Partial<Record<string, [Sfx, Sfx]>>)[run.enemy.type];
    if (alt) out.push(alt[run.enemyAttackSeq % 2 ? 0 : 1]);
    else out.push((FOE_ATTACK as Partial<Record<string, Sfx>>)[run.enemy.type] ?? 'thump');
  }

  // A pack behind the one in front: one sound for its blows this frame, the nearest one's.
  if ((run.packSeq ?? 0) > prev.packBlows && run.pack?.length) out.push((FOE_ATTACK as Partial<Record<string, Sfx>>)[run.pack[0].type] ?? 'thump');

  if ((run.moonSeq ?? 0) > prev.moonMoves) out.push(run.moonBy ? moonSfx(run.moonBy) : 'moon');

  if (run.kills > prev.kills) out.push(run.dying?.boss ? 'bosskill' : 'kill');
  else if (sameFoe && run.enemyHurtSeq > prev.foeHurts) out.push(run.fx.some((f) => f.id > prev.fxSeq && f.kind === 'crit') ? 'crit' : 'hit');
  if (run.heroHurtSeq > prev.heroHurts && run.phase !== 'dead') out.push('hurt');

  if (prizes(run.mats) > prev.loot) out.push('loot');
  if (run.leveledAt !== prev.leveledAt) out.push('levelup');
  // The knight's rally; the clown car has a horn of its own.
  if (run.lastStand && !prev.lastStand && !out.includes('clowncar')) out.push('laststand');
  return out;
}
