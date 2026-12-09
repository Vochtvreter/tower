/**
 * A climb's state and its rooms: standing at a tower's gate and setting off,
 * the enemies each room holds, walking and climbing from room to room, and
 * how a climb ends. Also the run's log, effects and moves, which the room
 * view reads. Fights are in `combat.ts`; `step` in `sim.ts` drives it all.
 */

import {
  BOSS_GOLD,
  ELITE_GOLD,
  ELITE_XP,
  GOLD_ROLL_MIN,
  GOLD_ROLL_SPAN,
  ROOM_THREE_CHANCE,
  TOWER_TUNE,
  ENEMIES,
  ENEMY_HP_SPREAD,
  ENEMY_POWER_SPREAD,
  FLOOR_GOLD_BASE,
  FLOOR_GOLD_GROWTH,
  FLOOR_HP_BASE,
  FLOOR_HP_GROWTH,
  FLOOR_POWER_BASE,
  FLOOR_POWER_GROWTH,
  FLOOR_XP_BASE,
  FLOOR_XP_GROWTH,
  ROOM_HEAL,
  TOWERS,
  TOWER_ORDER,
  T_CLIMB,
  T_GATE,
  T_INTRO,
  T_VICTORY,
  T_WALK,
  USUAL_HIT,
  climbReward,
  enemySteps,
  eliteHp,
  ELITE_POWER,
  hitSize,
  rewardSteps,
  floorDepth,
  floorEnemyPool,
} from './data';
import type { TowerDef, TowerRule } from './data';
import type { ActKind, Enemy, FxKind, Game, HeroStats, LogLine, Outcome, Run, RunResult } from './types';
import { pick, rand, spread } from './random';
import { skillNumbers, uses } from './skills';
import { boonOf, hero } from './character';
import { earn } from './away';
import { heroStats } from './stats';

export function pushLog(run: Run, text: string, tone: LogLine['tone'] = 'plain', minor = false) {
  run.log.push(minor ? { id: run.seq++, text, tone, minor } : { id: run.seq++, text, tone });
  if (run.log.length > 40) run.log.splice(0, run.log.length - 40);
}

export function pushFx(run: Run, target: 'hero' | 'enemy', kind: FxKind, text: string) {
  run.fx.push({ id: run.seq++, target, kind, text, at: run.time });
  if (run.fx.length > 14) run.fx.splice(0, run.fx.length - 14);
}

/** How long a move stays in `run.acts`, in run seconds. */
export const ACT_LIFE = 1.2;

export function pushAct(run: Run, kind: ActKind, echo = false) {
  run.acts.push(echo ? { id: ++run.actSeq, kind, at: run.time, echo } : { id: ++run.actSeq, kind, at: run.time });
  if (run.acts.length > 12) run.acts.splice(0, run.acts.length - 12);
}

export function currentRoom(run: Run) {
  return TOWERS[run.towerId].floors[run.floor].rooms[run.room];
}

/** True while the climber is out in the tower (not waiting at the gate). */
export function climbing(run: Run | null): boolean {
  return !!run && run.phase !== 'gate';
}

/** True while the climber waits at the gate. */
export function atGate(g: Game): boolean {
  return !!g.run && g.run.phase === 'gate';
}

/** The tower the climber is at. */
export function currentTower(g: Game): TowerDef {
  return TOWERS[g.run?.towerId ?? g.save.towerId] ?? TOWERS[TOWER_ORDER[0]];
}

/** The rule of the tower the climber is at, if it has one. */
export function ruleHere(g: Game): TowerRule | undefined {
  return currentTower(g).rule;
}

/** The climber's stats in the tower they are at: what combat uses, with the tower's rule counted in. */
export function statsAt(g: Game): HeroStats {
  return heroStats(hero(g), ruleHere(g));
}

export function ruleOf(run: Run): TowerRule | undefined {
  return TOWERS[run.towerId]?.rule;
}

/** How big the usual hit counts against armor where the climber is now (at the gate: the tower's first floor). */
export function hitHere(g: Game): number {
  return hitSize(floorDepth(currentTower(g), (g.run?.floor ?? 0) + 1));
}

/** A tower opens once the tower before it has been cleared. */
export function towerOpen(g: Game, towerId: string): boolean {
  const tower = TOWERS[towerId];
  if (!tower) return false;
  return !tower.requires || !!g.save.towers[tower.requires]?.cleared;
}

/** How many floors of a tower have been beaten: climbed past, or the top one cleared. */
export function floorsBeaten(g: Game, towerId: string): number {
  const progress = g.save.towers[towerId];
  return progress.cleared ? TOWERS[towerId].floors.length : Math.max(0, progress.best - 1);
}

/** Rooms in a tower, bottom to top. */
export function totalRooms(towerId: string): number {
  return TOWERS[towerId].floors.reduce((n, f) => n + f.rooms.length, 0);
}

function roomsBefore(towerId: string, floor: number, room: number): number {
  const floors = TOWERS[towerId].floors;
  let n = room;
  for (let f = 0; f < floor; f++) n += floors[f].rooms.length;
  return n;
}

/** How deep the run stands right now, in rooms: those behind it, and the share of this one beaten. */
export function runDepth(g: Game): number {
  const run = g.run!;
  const e = run.enemy;
  const beaten = run.roomIndex + (e ? 1 - Math.max(0, e.hp) / e.maxHp : 0);
  // Stay just short of the next room: the climber did not get there.
  const roomDone = run.roomTotal > 0 ? Math.min(0.99, Math.max(0, beaten / run.roomTotal)) : 0;
  return roomsBefore(run.towerId, run.floor, run.room) + roomDone;
}

/** A tower with no tuning entry: nothing scaled. */
const NO_TUNE = { hp: 1, power: 1, xp: 1, gold: 1, elite: 1, rise: 0, open: 0 };

/** Build an enemy for a depth (difficulty counted across towers). */
function spawnEnemy(g: Game, depth: number, steps: number, type: string, elite: boolean): Enemy {
  const def = ENEMIES[type];
  const boss = !!def.boss;
  const hpBase = FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, steps);
  const powBase = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, steps);
  // Each enemy rolls its own health and power, so no two climbs meet the same tower.
  const tune = TOWER_TUNE[g.run?.towerId ?? ''] ?? NO_TUNE;
  const maxHp = Math.max(1, Math.round(hpBase * def.hp * (elite ? eliteHp(depth) : 1) * spread(g, ENEMY_HP_SPREAD) * tune.hp));
  // Rewards keep growing at the full rate, so deeper floors pay off more than they cost.
  const xp = FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, rewardSteps(depth)) * def.xp * (elite ? ELITE_XP : 1) * tune.xp;
  const gold = FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, rewardSteps(depth)) * (GOLD_ROLL_MIN + rand(g) * GOLD_ROLL_SPAN) * (elite ? ELITE_GOLD : boss ? BOSS_GOLD : 1) * tune.gold;
  return {
    type,
    name: elite ? `Elite ${def.name}` : def.name,
    elite,
    boss,
    hp: maxHp,
    maxHp,
    power: powBase * def.power * (elite ? ELITE_POWER * tune.elite : 1) * spread(g, ENEMY_POWER_SPREAD) * tune.power,
    scale: powBase * USUAL_HIT,
    heft: hitSize(depth),
    age: 0,
    armor: Math.round(def.armor[0] + def.armor[1] * steps),
    interval: def.interval,
    timer: def.interval * (0.6 + rand(g) * 0.4),
    stun: 0,
    slow: 0,
    venom: !!def.venom,
    weak: 0,
    open: 0,
    frozen: 0,
    burn: null,
    xp: Math.max(1, Math.round(xp)),
    gold: Math.max(1, Math.round(gold)),
  };
}

function spawnRoom(g: Game, run: Run): Enemy[] {
  const tower = TOWERS[run.towerId];
  const room = currentRoom(run);
  const depth = floorDepth(tower, run.floor + 1);
  const pool = floorEnemyPool(tower, run.floor + 1);
  const steps = enemySteps(tower, run.floor + 1);
  const normal = () => spawnEnemy(g, depth, steps, pick(g, pool), false);
  switch (room.type) {
    case 'gate':
    case 'bridge':
      return [];
    case 'corridor':
      return [normal()];
    case 'combat':
      return rand(g) < ROOM_THREE_CHANCE ? [normal(), normal(), normal()] : [normal(), normal()];
    case 'treasure':
      return [normal(), normal()];
    case 'elite':
      return [normal(), spawnEnemy(g, depth, steps, pick(g, pool), true)];
    case 'boss':
      return [spawnEnemy(g, depth, steps, tower.boss, false)];
  }
}

function freshRun(g: Game, towerId: string, result: RunResult | null): Run {
  const stats = statsAt(g);
  return {
    towerId,
    beatenBefore: floorsBeaten(g, towerId),
    floor: 0,
    room: 0,
    phase: 'gate',
    timer: T_GATE,
    phaseDuration: T_GATE,
    hp: stats.maxHp,
    ward: 0,
    poison: null,
    swing: 0,
    hits: 0,
    cds: {},
    bulwark: false,
    lastStand: false,
    enemy: null,
    dying: null,
    queue: [],
    roomTotal: 0,
    roomIndex: 0,
    time: 0,
    kills: 0,
    gold: 0,
    xp: 0,
    mats: {},
    log: [],
    fx: [],
    acts: [],
    actSeq: 0,
    seq: 1,
    lastHit: null,
    result,
    heroHurtSeq: 0,
    enemyAttackSeq: 0,
    enemyHurtSeq: 0,
    leveledAt: -10,
  };
}

/**
 * Stand at the gate of a tower, ready to climb. Defaults to the tower the
 * climber was last at. A climb in progress ends as a retreat first.
 */
export function enterTower(g: Game, towerId = g.save.towerId): boolean {
  if (!g.save.classId || !towerOpen(g, towerId)) return false;
  retreat(g);
  g.save.towerId = towerId;
  g.run = freshRun(g, towerId, null);
  return true;
}

/** Leave the gate and start climbing. */
export function beginClimb(g: Game) {
  const run = g.run;
  if (!run || run.phase !== 'gate') return;
  g.save.runCount++;
  const progress = g.save.towers[run.towerId];
  progress.best = Math.max(progress.best, 1);
  run.hp = statsAt(g).maxHp;
  run.result = null;
  run.beatenBefore = floorsBeaten(g, run.towerId);
  run.luck = g.save.seed;
  setPhase(run, 'intro', T_INTRO);
  pushLog(run, `${hero(g).name} steps through the gate.`);
}

/** Give the player more time at the gate (called when they are busy building). */
export function touchGate(g: Game) {
  if (g.run && g.run.phase === 'gate') g.run.timer = T_GATE;
}

/**
 * True while a step changes nothing: waiting at the gate with no countdown
 * running. The gate only counts down once there is a finished climb to show
 * and auto-climb is on.
 */
export function idleAtGate(g: Game): boolean {
  const run = g.run;
  return !!run && run.phase === 'gate' && !(run.result && g.save.autoClimb);
}

/** Walk back to the gate by choice. The floor reward is still paid. */
export function retreat(g: Game): boolean {
  const run = g.run;
  if (!run || run.phase === 'gate' || run.phase === 'dead' || run.phase === 'victory') return false;
  finishRun(g, 'retreated');
  return true;
}

/** End the climb, pay the floor reward and return to the gate. */
export function finishRun(g: Game, outcome: Outcome) {
  const run = g.run;
  if (!run) return;
  const floor = run.floor + 1;
  const reward = earn(g, Math.round(climbReward(TOWERS[run.towerId], floor, outcome) * (1 + boonOf(hero(g), 'luck'))));
  g.save.gold += reward;
  const progress = g.save.towers[run.towerId];
  progress.best = Math.max(progress.best, floor);
  const result: RunResult = {
    outcome,
    runNumber: g.save.runCount,
    floor,
    roomName: currentRoom(run).name,
    depth: outcome === 'cleared' ? totalRooms(run.towerId) : runDepth(g),
    lastHit: outcome === 'fell' ? run.lastHit : null,
    time: run.time,
    kills: run.kills,
    xp: run.xp,
    gold: run.gold,
    reward,
    mats: run.mats,
    newBest: floorsBeaten(g, run.towerId) > run.beatenBefore,
  };
  g.run = freshRun(g, run.towerId, result);
}

export function setPhase(run: Run, phase: Run['phase'], duration: number) {
  run.phase = phase;
  run.timer = duration;
  run.phaseDuration = duration;
}

/** Where a room's luck starts, from the climb's seed and the room's place. */
function roomSeed(luck: number, floor: number, room: number): number {
  return (luck ^ Math.imul(floor * 64 + room + 1, 0x9e3779b9)) >>> 0;
}

export function enterRoom(g: Game, run: Run) {
  const room = currentRoom(run);
  // Each room's luck starts afresh from the climb's own seed, so two climbs on the same
  // seed meet the same rooms even when an earlier fight went differently: an imagined
  // upgrade is then set beside the climber on truly the same dice (meditation).
  if (run.luck !== undefined) g.save.seed = roomSeed(run.luck, run.floor, run.room);
  const enemies = spawnRoom(g, run);
  run.swing = 0;
  run.dying = null;
  if (enemies.length === 0) {
    run.queue = [];
    run.roomTotal = 0;
    run.roomIndex = 0;
    roomCleared(g, run, false);
    return;
  }
  run.queue = enemies;
  run.roomTotal = enemies.length;
  run.roomIndex = 0;
  run.enemy = run.queue.shift() ?? null;
  run.enemyAttackSeq = 0;
  run.enemyHurtSeq = 0;
  run.phase = 'fight';
  run.timer = 0;
  const stats = statsAt(g);
  // The Ward Codex and Mirror Page put up a ward as the room begins.
  const roomWard = stats.fx.roomWard + (uses(hero(g), 'mirror') ? skillNumbers().mirrorWard : 0);
  if (roomWard > 0) run.ward = Math.max(run.ward, Math.round(stats.maxHp * roomWard));
  pushLog(run, `Floor ${run.floor + 1} · ${room.name}.`);
}

export function roomCleared(g: Game, run: Run, heal: boolean) {
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  if (heal) {
    const stats = statsAt(g);
    healHero(g, run, stats, Math.round(stats.maxHp * ROOM_HEAL));
  }
  run.enemy = null;
  run.echoes = [];
  run.glassGuard = false;
  if (run.room < floor.rooms.length - 1) setPhase(run, 'walk', T_WALK);
  else if (run.floor < tower.floors.length - 1) setPhase(run, 'climb', T_CLIMB);
  else {
    const progress = g.save.towers[run.towerId];
    progress.cleared = true;
    progress.best = tower.floors.length;
    setPhase(run, 'victory', T_VICTORY);
    pushLog(run, `${tower.name} is cleared!`, 'gold');
  }
}

/** Experience is banked; the player spends it (`levelUp`). Wisdom adds to it. Returns what was gained. */
export function gainXp(g: Game, run: Run, amount: number): number {
  const c = hero(g);
  const gained = earn(g, Math.round(amount * (1 + boonOf(c, 'wisdom'))));
  c.xp += gained;
  run.xp += gained;
  return gained;
}

/** Heal the climber. With Lifebind, what would go past full health becomes a ward instead. */
export function healHero(g: Game, run: Run, stats: HeroStats, amount: number) {
  const bind = uses(hero(g), 'lifebind');
  const n = skillNumbers();
  if (bind) amount *= 1 + n.lifebindHeal;
  const over = run.hp + amount - stats.maxHp;
  run.hp = Math.min(stats.maxHp, run.hp + amount);
  if (over > 0 && bind) {
    const cap = stats.maxHp * n.lifebind;
    if (run.ward < cap) run.ward = Math.min(cap, run.ward + over);
  }
}
