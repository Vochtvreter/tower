import type { BossType, EnemyType } from './game/data';
import type { ActKind, ClassId, Game, Run } from './game/types';

/** Every sound effect in the game. Each one has a recipe in sound.ts. */
export type Sfx =
  // the climber's moves
  | 'swing'
  | 'cast'
  | 'cleave'
  | 'bash'
  | 'bulwark'
  | 'block'
  | 'secondwind'
  | 'ember'
  | 'ward'
  | 'frost'
  | 'storm'
  | 'rend'
  | 'warcry'
  | 'meteor'
  | 'tomb'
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
  // blows landing
  | 'hit'
  | 'crit'
  | 'hurt'
  | 'kill'
  | 'bosskill'
  // the climb
  | 'start'
  | 'boss'
  | 'chest'
  | 'loot'
  | 'ladder'
  | 'levelup'
  | 'defeat'
  | 'victory'
  | 'best'
  // the interface
  | 'click'
  | 'good'
  | 'bad';

/** The sound of each class's plain attack. */
const ATTACK: Record<ClassId, Sfx> = { knight: 'swing', spellwright: 'cast' };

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

/** The sound of each of the climber's moves besides the plain attack. */
const MOVE: Record<Exclude<ActKind, 'attack'>, Sfx> = {
  cleave: 'cleave',
  bash: 'bash',
  bulwark: 'bulwark',
  block: 'block',
  secondwind: 'secondwind',
  ember: 'ember',
  ward: 'ward',
  frost: 'frost',
  storm: 'storm',
  rend: 'rend',
  warcry: 'warcry',
  meteor: 'meteor',
  tomb: 'tomb',
};

/** What the sound side remembers of the run between two looks at it. */
export interface SoundSnap {
  run: Run | null;
  phase: string;
  actSeq: number;
  fxSeq: number;
  foe: string;
  foeAttacks: number;
  foeHurts: number;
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
  if (!run) return { run: null, phase: '', actSeq: 0, fxSeq: 0, foe: '', foeAttacks: 0, foeHurts: 0, heroHurts: 0, kills: 0, loot: 0, leveledAt: 0, lastStand: false };
  return {
    run,
    phase: run.phase,
    actSeq: run.actSeq,
    fxSeq: run.fx.length ? run.fx[run.fx.length - 1].id : 0,
    foe: foeKey(run),
    foeAttacks: run.enemyAttackSeq,
    foeHurts: run.enemyHurtSeq,
    heroHurts: run.heroHurtSeq,
    kills: run.kills,
    loot: run.loot.length,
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
    else out.push(MOVE[act.kind]);
  }

  const foe = foeKey(run);
  const sameFoe = foe !== '' && foe === prev.foe;
  if (run.enemy && foe !== prev.foe && run.enemy.boss) out.push('boss');
  if (run.enemy && run.enemyAttackSeq > (sameFoe ? prev.foeAttacks : 0)) {
    // An enemy type from outside this code (an old save, say) thumps.
    const alt = (BOSS_ATTACK as Partial<Record<string, [Sfx, Sfx]>>)[run.enemy.type];
    if (alt) out.push(alt[run.enemyAttackSeq % 2 ? 0 : 1]);
    else out.push((FOE_ATTACK as Partial<Record<string, Sfx>>)[run.enemy.type] ?? 'thump');
  }

  if (run.kills > prev.kills) out.push(run.dying?.boss ? 'bosskill' : 'kill');
  else if (sameFoe && run.enemyHurtSeq > prev.foeHurts) out.push(run.fx.some((f) => f.id > prev.fxSeq && f.kind === 'crit') ? 'crit' : 'hit');
  if (run.heroHurtSeq > prev.heroHurts && run.phase !== 'dead') out.push('hurt');

  if (run.loot.length > prev.loot) out.push('loot');
  if (run.leveledAt !== prev.leveledAt) out.push('levelup');
  if (run.lastStand && !prev.lastStand) out.push('laststand');
  return out;
}
