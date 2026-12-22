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
  blowAt,
  lifeAt,
  REAL_FIGHTS,
  REAL_DAMAGE,
  ENEMIES,
  ENEMY_HP_SPREAD,
  ENEMY_POWER_SPREAD,
  FLOOR_GOLD_BASE,
  FLOOR_GOLD_GROWTH,
  FLOOR_REWARD_STEP,
  FLOOR_HP_BASE,
  FLOOR_HP_GROWTH,
  FLOOR_POWER_BASE,
  FLOOR_POWER_GROWTH,
  FLOOR_XP_BASE,
  FLOOR_XP_GROWTH,
  ROOM_HEAL,
  TOWERS,
  TOWER_ORDER,
  canResumeRoom,
  BEHIND_GOLD_STEP,
  BEHIND_PAY,
  BEHIND_XP_STEP,
  T_CLIMB,
  T_GATE,
  AWAY_GRACE_MINUTES,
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
  depthSteps,
  BLOOD_SUMMIT,
  finalOf,
  isSummit,
  SUMMITS,
  FINAL_PHASES,
  SUMMIT,
  TAINT_DEPTH,
  PACK_ATTENDANT,
  PACK_FROM,
  PACK_HP_PAIR,
  PACK_HP_TRIO,
  PACK_PAIR,
  PACK_PAIR_LATE,
  PACK_PAY,
  PACK_TRIO_FROM,
  PACK_TRIO_LATE,
  MOON_MOVES,
  swingHead,
  GORE_DROPLET,
  monsterName,
} from './data';
import { MOON_FROM, weightOf } from './data';
import type { EnemyDef, TowerDef, TowerRule } from './data';
import type { ActKind, Character, Enemy, FxKind, Game, HeroStats, LogLine, Outcome, Run, RunResult, Underway } from './types';
import { pick, rand, spread } from './random';
import { ranked, skillNumbers, uses, wardGrowth } from './skills';
import { boonOf, deedsOf, hero, moonRisen } from './character';
import { potionPowers } from './alchemy';
import { earn } from './away';
import { huntDone, perkVs, rollTaint, taintChance } from './perks';
import { heroStats, moonMeasureOf } from './stats';
import { givePenta, tideAfter } from './pentagram';
import { noteCleared } from './save';

/** How many lines a climb's log keeps. */
const LOG_KEPT = 40;

/**
 * Write a line in the climb's log. Past `LOG_KEPT` the oldest routine line goes first (a blow, an ordinary kill): the
 * moments worth a glance are what the feed shows, and a late climber's blows, twenty a second at 4x, pushed each one
 * out within two seconds.
 */
export function pushLog(run: Run, text: string, tone: LogLine['tone'] = 'plain', minor = false, unit?: LogLine['unit']) {
  const line: LogLine = { id: run.seq++, text, tone, at: run.time };
  if (minor) line.minor = true;
  if (unit) line.unit = unit;
  if (run.enemy?.uid !== undefined) line.foe = run.enemy.uid;
  run.log.push(line);
  if (run.log.length > LOG_KEPT) run.log.splice(Math.max(0, run.log.findIndex((l) => l.tone === 'plain' || l.minor)), 1);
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
  return TOWERS[g.run?.towerId ?? hero(g).towerId] ?? TOWERS[TOWER_ORDER[0]];
}

/** The rule that holds where the climber is: the tower's, or the one the final boss's phase turns on them. */
export function ruleHere(g: Game): TowerRule | undefined {
  return g.run ? ruleOf(g.run) : currentTower(g).rule;
}

/** The last tipped stats worked out, kept while the same two answers of `heroStats` and the same share stand. */
let tipKept: { plain: HeroStats; weighed: HeroStats; tip: number; stats: HeroStats } | null = null;

/** Stats tipped by only `tip` of the Weighing: each number that far from the plain one to the weighed one. */
function tipped(plain: HeroStats, weighed: HeroStats, tip: number): HeroStats {
  if (tipKept && tipKept.plain === plain && tipKept.weighed === weighed && tipKept.tip === tip) return tipKept.stats;
  const mix = (a: number, b: number) => a + (b - a) * tip;
  const stats: HeroStats = { ...plain, maxHp: Math.round(mix(plain.maxHp, weighed.maxHp)), armor: mix(plain.armor, weighed.armor), armorWeight: mix(weightOf(plain), weightOf(weighed)), power: mix(plain.power, weighed.power), speed: mix(plain.speed, weighed.speed), tempo: mix(plain.tempo, weighed.tempo) };
  tipKept = { plain, weighed, tip, stats };
  return stats;
}

/** The climber's stats where they are: what combat uses, with the tower's rule (or the final boss's phase) counted in. */
export function statsAt(g: Game): HeroStats {
  const c = hero(g);
  const rule = ruleHere(g);
  const e = g.run?.enemy;
  // The final boss's Weighing is its own tipping, so the Hunt's perks blunt it (a tower's Weighing is the tower's).
  if (rule === 'weighing' && e?.final) {
    const tip = perkVs(c, e).tip;
    if (tip < 1) return tip <= 0 ? heroStats(c) : tipped(heroStats(c), heroStats(c, rule), tip);
  }
  return heroStats(c, rule);
}

/** The rule a run is under now: its tower's, or against the final boss the rule its phase turns on the climber. */
export function ruleOf(run: Run): TowerRule | undefined {
  const e = run.enemy;
  if (e?.final) return FINAL_PHASES[(e.phase ?? 1) - 1]?.rule;
  return TOWERS[run.towerId]?.rule;
}

/** Whether a run is an attempt on the final boss. */
export function isAttempt(run: Run | null): boolean {
  return !!run && isSummit(run.towerId);
}

/**
 * The fight with a tower's boss on the way to its first clear (not the final boss): what the game calls the
 * player back for (round 4 ux T6: the tab's title, a sting, the room's plate, the Upgrades window's strip).
 */
export function firstBossFight(run: Run | null): boolean {
  return !!run && !isAttempt(run) && !!run.enemy?.boss && run.beatenBefore < TOWERS[run.towerId].floors.length;
}

/** Whether the final boss shows itself: this climber has cleared the Needle. */
export function finalOpen(g: Game): boolean {
  return towerOpen(g, SUMMIT.id);
}

/**
 * The summit a climber faces now: the last one open to them (the Blood Moon's once the Blood Needle is cleared,
 * the first once the Needle is), or null before any shows itself.
 */
export function summitNow(g: Game): string | null {
  return [...SUMMITS].reverse().find((s) => towerOpen(g, s.id))?.id ?? null;
}

/**
 * Whether the Blood Moon has begun: the final boss has fallen (docs/specs/final-boss.md, F21 and F22). The one
 * place that says so: what the Blood Moon brings (its towers, the Pentagram) opens on this.
 */
export function bloodMoon(g: Game): boolean {
  return moonRisen(hero(g));
}

/** How big the usual hit counts against armor where the climber is now (at the gate: the tower's first floor). */
export function hitHere(g: Game): number {
  const final = finalOf(g.run?.towerId);
  if (final) return hitSize(final.depth);
  return hitSize(floorDepth(currentTower(g), (g.run?.floor ?? 0) + 1));
}

/** A tower opens once the tower before it has been cleared. */
export function towerOpen(g: Game, towerId: string): boolean {
  const tower = TOWERS[towerId];
  if (!tower) return false;
  return !tower.requires || !!hero(g).towers[tower.requires]?.cleared;
}

/** How many floors of a tower have been beaten: climbed past, or the top one cleared. */
export function floorsBeaten(g: Game, towerId: string): number {
  const progress = hero(g).towers[towerId];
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
  const beaten = run.roomIndex + (run.backKills ?? 0) + (e ? 1 - Math.max(0, e.hp) / e.maxHp : 0);
  // Stay just short of the next room: the climber did not get there.
  const roomDone = run.roomTotal > 0 ? Math.min(0.99, Math.max(0, beaten / run.roomTotal)) : 0;
  return roomsBefore(run.towerId, run.floor, run.room) + roomDone;
}

/** A tower with no tuning entry: nothing scaled. */
const NO_TUNE = { hp: 1, power: 1, xp: 1, gold: 1, elite: 1, rise: 0, open: 0, blow: 1, blowTop: 1, taintBlow: 1, life: 1, lifeTop: 1, taintLife: 1 };

/**
 * What kills in a tower pay this climber, as multiples of what its enemies give: the tower's own `xp` and
 * `gold` (`TOWER_TUNE`), or, once the climber has cleared it and a tower stands after it, the lowest of it,
 * the next tower and every later tower entered, times `BEHIND_PAY`, so staying behind is never a pay rise
 * (balance B8). It starts at the clear, not when the next tower is entered: the farm that mattered came
 * between the two, where a night in the tower just cleared paid levels and gold enough to skip the next one
 * (round 3, B1). `front` is how deep the climber stands past it: the depth of the best floor of the later
 * towers entered (the next tower's first floor until then), which `payAt` weighs a kill against. The one rule;
 * the UI states it from here.
 */
export function towerPay(c: Pick<Character, 'towers'>, towerId: string): { xp: number; gold: number; behind: boolean; front: number } {
  const own = TOWER_TUNE[towerId] ?? NO_TUNE;
  const at = TOWER_ORDER.indexOf(towerId);
  if (at < 0) return { xp: own.xp, gold: own.gold, behind: false, front: 0 };
  const later = TOWER_ORDER.slice(at + 1).filter((t, i) => (c.towers[t]?.best ?? 0) > 0 || (i === 0 && TOWERS[t].requires === towerId && !!c.towers[towerId]?.cleared));
  if (!later.length) return { xp: own.xp, gold: own.gold, behind: false, front: 0 };
  const low = (k: 'xp' | 'gold') => Math.min(own[k], ...later.map((t) => (TOWER_TUNE[t] ?? NO_TUNE)[k])) * BEHIND_PAY;
  const front = Math.max(...later.map((t) => floorDepth(TOWERS[t], Math.max(1, c.towers[t]?.best ?? 0))));
  return { xp: low('xp'), gold: low('gold'), behind: true, front };
}

/**
 * What a kill or a floor at `depth` pays under a tower's pay (`towerPay`). Rewards grow gently with depth since
 * the retune (`FLOOR_XP_GROWTH`, `FLOOR_GOLD_GROWTH`: the square root of what they were), which by itself would
 * make a tower left behind pay several times more against the climber's frontier than it did, and farming back
 * a pay rise again. So a kill left behind pays `BEHIND_XP_STEP` and `BEHIND_GOLD_STEP` times less for every
 * step of reward its depth lies under the frontier (`front`): against a kill at the frontier it pays exactly
 * what it did before the retune. A tower not left behind pays by its own depth alone.
 */
export function payAt(pay: { xp: number; gold: number; behind: boolean; front: number }, depth: number): { xp: number; gold: number } {
  if (!pay.behind) return { xp: pay.xp, gold: pay.gold };
  const under = Math.max(0, rewardSteps(pay.front) - rewardSteps(depth));
  return { xp: pay.xp * Math.pow(BEHIND_XP_STEP, -under), gold: pay.gold * Math.pow(BEHIND_GOLD_STEP, -under) };
}

/**
 * Build an enemy for a depth (difficulty counted across towers). A tainted
 * one is built `TAINT_DEPTH` deeper by its caller; `as` is the final boss's
 * own numbers, worn over the type whose figure it borrows.
 */
function spawnEnemy(g: Game, depth: number, steps: number, type: string, elite: boolean, tainted = false, as: EnemyDef | null = null): Enemy {
  const def = as ?? ENEMIES[type];
  const boss = !!def.boss;
  const hpBase = FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, steps);
  const powPlain = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, steps);
  // Each enemy rolls its own health and power, so no two climbs meet the same tower.
  const tune = TOWER_TUNE[g.run?.towerId ?? ''] ?? NO_TUNE;
  // On the fights' health scale (`blowAt`): the floor's share, a tainted monster's or the summit's.
  const towerNow = TOWERS[g.run?.towerId ?? ''];
  const summit = as ? finalOf(towerNow?.id) : undefined;
  const powBase = powPlain * (summit ? (REAL_FIGHTS ? summit.blow : 1) : towerNow ? blowAt(tune, (g.run?.floor ?? 0) + 1, towerNow.floors.length, tainted) : 1);
  const pay = payAt(towerPay(hero(g), g.run?.towerId ?? ''), depth);
  // Its health on the fights' damage scale (`lifeAt`): the floor's share, a tainted monster's or the summit's.
  const life = summit ? (REAL_DAMAGE ? summit.life : 1) : towerNow ? lifeAt(tune, (g.run?.floor ?? 0) + 1, towerNow.floors.length, tainted) : 1;
  const maxHp = Math.max(1, Math.round(hpBase * def.hp * (elite ? eliteHp(depth) : 1) * spread(g, ENEMY_HP_SPREAD) * tune.hp * life));
  // Rewards keep growing at the full rate, so deeper floors pay off more than they cost.
  const xp = FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, rewardSteps(depth)) * def.xp * (elite ? ELITE_XP : 1) * pay.xp;
  const gold = FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, rewardSteps(depth)) * (GOLD_ROLL_MIN + rand(g) * GOLD_ROLL_SPAN) * (elite ? ELITE_GOLD : boss ? BOSS_GOLD : 1) * pay.gold;
  // The final boss pays nothing (F5): the grind is in the towers' tainted.
  const pays = as ? 0 : 1;
  const moon = !!TOWERS[g.run?.towerId ?? '']?.moon;
  // Under the Blood Moon a monster goes by its moon name (the design page's bestiary); the final boss keeps its own.
  const own = as ? def.name : monsterName(type, def.name, moon);
  const named = elite ? `Elite ${own.replace(/^The /, '')}` : own;
  return {
    ...(tainted ? { tainted } : {}),
    ...(moon ? { moon: true } : {}),
    ...(as ? { final: true, phase: 1 } : {}),
    type,
    name: tainted && !as ? `Tainted ${named.replace(/^The /, '')}` : named,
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
    xp: Math.max(pays, Math.round(xp * pays)),
    gold: Math.max(pays, Math.round(gold * pays)),
  };
}

function spawnRoom(g: Game, run: Run): Enemy[] {
  const tower = TOWERS[run.towerId];
  const room = currentRoom(run);
  const depth = floorDepth(tower, run.floor + 1);
  const pool = floorEnemyPool(tower, run.floor + 1);
  const steps = enemySteps(tower, run.floor + 1);
  // A summit holds its final boss alone, at its own depth.
  const final = finalOf(tower.id);
  if (final) return room.type === 'boss' ? [spawnEnemy(g, final.depth, depthSteps(final.depth), final.wears, false, true, final.boss)] : [];
  // On a hunt in a tower already cleared, a monster may come up tainted (perks.md, P6): one that fights
  // and pays as one `TAINT_DEPTH` deeper. Any other climb draws no luck for it and plays as it always did.
  const spawn = (type: string, elite: boolean) => {
    const tainted = !!run.hunt && rollTaint(hero(g), type, taintChance(run.floor, elite, !!ENEMIES[type].boss), rand(g));
    if (!tainted) return spawnEnemy(g, depth, steps, type, elite);
    const deeper = depth + TAINT_DEPTH;
    return spawnEnemy(g, deeper, steps + depthSteps(deeper) - depthSteps(depth), type, elite, true);
  };
  const lone = () => spawn(pick(g, pool), false);
  // Under the Blood Moon a hall's monster may come with others from `PACK_FROM` up (blood-moon.md, B9). Only a
  // blood tower draws luck for it, so every other tower meets its rooms as it always did.
  const packs = !!tower.moon && run.floor + 1 >= PACK_FROM;
  const normal = packs ? () => pack(run, lone, packSize(g, run.floor + 1)) : lone;
  switch (room.type) {
    case 'gate':
    case 'bridge':
      return [];
    case 'corridor':
      return [lone()];
    case 'combat':
      return rand(g) < ROOM_THREE_CHANCE ? [normal(), normal(), normal()] : [normal(), normal()];
    case 'treasure':
      return [normal(), normal()];
    case 'elite': {
      const first = normal();
      const elite = spawn(pick(g, pool), true);
      return [first, packs ? lead(run, elite, [member(run, lone(), PACK_ATTENDANT)]) : elite];
    }
    case 'boss': {
      const boss = spawn(tower.boss, false);
      // The Eclipse under the moon is the act's last fight (blood-moon.md, B21), with more health than a boss's.
      if (tower.moon && tower.boss === 'eclipse') boss.hp = boss.maxHp = Math.max(1, Math.round(boss.maxHp * MOON_MOVES.eclipse.n.hp));
      // Crown of Chains: under the moon the Hanged King arrives with two attendants (blood-moon.md, B8).
      if (!tower.moon || tower.boss !== 'king') return [boss];
      const share = MOON_MOVES.king.n.share;
      return [lead(run, boss, [summoned(run, lone(), share), summoned(run, lone(), share)])];
    }
  }
}

/** One of a monster's own summons: `share` of its health, and it pays and drops nothing. */
function summoned(run: Run, e: Enemy, share: number): Enemy {
  member(run, e, share);
  e.xp = 0;
  e.gold = 0;
  e.part = 0;
  e.summoned = true;
  return e;
}

/**
 * A monster called into the fight under way (Split, Toll for the Pack, Brood, Call): one of `type` from the floor,
 * with `share` of its health and no pay, standing behind the rest of the pack. Its own moon move that comes once has
 * come (a droplet does not split again).
 */
export function summon(g: Game, run: Run, type: string, share: number): Enemy | null {
  if (!run.enemy || !ENEMIES[type]) return null;
  const tower = TOWERS[run.towerId];
  const e = summoned(run, spawnEnemy(g, floorDepth(tower, run.floor + 1), enemySteps(tower, run.floor + 1), type, false), share);
  e.moved = 1;
  if (e.moon && type === 'slime') e.name = GORE_DROPLET;
  (run.pack ??= []).push(e);
  run.roomTotal++;
  return e;
}

/** How many monsters a blood tower's hall slot holds on a floor (1-based): one, a pair or, higher up, a trio. */
function packSize(g: Game, floor: number): number {
  const roll = rand(g);
  if (floor >= PACK_TRIO_FROM) return roll < PACK_TRIO_LATE ? 3 : roll < PACK_TRIO_LATE + PACK_PAIR_LATE ? 2 : 1;
  return roll < PACK_PAIR ? 2 : 1;
}

/**
 * A pack member: its health cut to `share` of the monster it is, its pay and its chance of a drop a little more than
 * that (`PACK_PAY`), so a pack's many kills bring about what its health is worth and no flood of materials.
 */
function member(run: Run, e: Enemy, share: number): Enemy {
  e.maxHp = Math.max(1, Math.round(e.maxHp * share));
  e.hp = e.maxHp;
  e.part = share * PACK_PAY;
  e.xp = Math.max(1, Math.round(e.xp * e.part));
  e.gold = Math.max(1, Math.round(e.gold * e.part));
  e.uid = run.seq++;
  return e;
}

/** The monster in front of a pack, with the others that come in with it. */
function lead(run: Run, e: Enemy, others: Enemy[]): Enemy {
  e.uid ??= run.seq++;
  e.with = others;
  return e;
}

/** A hall's slot under the Blood Moon: `size` monsters that fight at once, or one alone. */
function pack(run: Run, make: () => Enemy, size: number): Enemy {
  if (size <= 1) return make();
  const share = size >= 3 ? PACK_HP_TRIO : PACK_HP_PAIR;
  const all = Array.from({ length: size }, () => member(run, make(), share));
  // Shell Wall: a crab steps in front of the rest (blood-moon.md, B8).
  all.sort((a, b) => +(b.type === 'crab') - +(a.type === 'crab'));
  return lead(run, all[0], all.slice(1));
}

/** How many monsters stand in the room's queue, counting the packs that come in with them. */
function counted(queue: Enemy[]): number {
  return queue.reduce((n, e) => n + 1 + (e.with?.length ?? 0), 0);
}

/** The next monster in the room's queue steps up to the climber, and the pack that came with it stands behind it. */
export function stepUp(run: Run): Enemy | null {
  const e = run.queue.shift() ?? null;
  if (e?.with) {
    run.pack = e.with;
    delete e.with;
  }
  return e;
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
    trophies: {},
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
export function enterTower(g: Game, towerId = hero(g).towerId): boolean {
  if (!g.save.classId || !towerOpen(g, towerId)) return false;
  endClimb(g);
  // A summit is not a tower to stand at: an attempt starts from it and ends back at the climber's tower (F3).
  if (isSummit(towerId)) {
    g.run = freshRun(g, towerId, null);
    g.run.backTo = TOWERS[hero(g).towerId] && !isSummit(hero(g).towerId) ? hero(g).towerId : TOWER_ORDER[0];
    return true;
  }
  hero(g).towerId = towerId;
  g.run = freshRun(g, towerId, null);
  return true;
}

/** Why a tower cannot be hunted in, or null when it can: the thing beneath only leaks up through a tower already cleared. */
export function huntProblem(g: Game, towerId: string): string | null {
  const tower = TOWERS[towerId];
  if (!tower || !TOWER_ORDER.includes(towerId)) return 'There is nothing to hunt here.';
  // Under the Blood Moon every monster is moon-touched already (blood-moon.md, Q4).
  if (tower.moon) return "Every monster here is moon-touched already: the Hunt's perks count against them all.";
  // A whole tree ends the hunting: a trophy would buy nothing (the Hunt is folded away, `huntShown`).
  if (huntDone(hero(g))) return 'The Hunt is complete: every perk is learned, and the tainted have nothing left to teach.';
  return hero(g).towers[towerId]?.cleared ? null : `Clear ${tower.name} first: the tainted only come up through a tower whose boss has fallen.`;
}

/** Whether the next climb of a tower is a hunt: the player chose it, and the tower is cleared. */
export function hunting(g: Game, towerId: string): boolean {
  return !!hero(g).hunt?.[towerId] && !huntProblem(g, towerId);
}

/** Choose to hunt in a cleared tower, or stop. It counts from the next climb there. */
export function setHunt(g: Game, towerId: string, on: boolean): boolean {
  if (on && huntProblem(g, towerId)) return false;
  const hunt = { ...hero(g).hunt };
  if (on) hunt[towerId] = true;
  else delete hunt[towerId];
  hero(g).hunt = hunt;
  return true;
}

/**
 * Start an attempt on a final boss from the gate: one fight on its summit (the one the climber faces now unless
 * named), free, as often as the player likes. Returns whether it began.
 */
export function attemptFinal(g: Game, summit = summitNow(g)): boolean {
  if (!summit || !isSummit(summit) || !enterTower(g, summit)) return false;
  beginClimb(g);
  return true;
}

/**
 * The one writer of how far a climber has got in a tower: `floor` reached
 * (1-based) raises the best floor, and `cleared` marks the tower cleared,
 * with its top floor and the account record (`noteCleared`). A live climb
 * writes through it as it climbs, and so does time the game did not play
 * (`payAbsence`). Says what was new: a first clear, a new best floor, or null.
 */
export function noteReached(g: Game, towerId: string, floor: number, cleared = false): 'cleared' | 'best' | null {
  const tower = TOWERS[towerId];
  const progress = hero(g).towers[towerId];
  if (!tower || !progress) return null;
  const best = progress.best;
  progress.best = Math.max(best, Math.min(tower.floors.length, floor));
  if (cleared) {
    const first = !progress.cleared;
    // The win over the final boss: the Blood Moon's slowing starts from what the climber has now, if that is more than its class's.
    if (first && towerId === SUMMIT.id) {
      const measure = moonMeasureOf(hero(g));
      if (measure > MOON_FROM[hero(g).classId]) hero(g).moonFrom = measure;
    }
    progress.cleared = true;
    progress.best = tower.floors.length;
    // The account record: this class's climber has cleared the stage.
    noteCleared(g.save, towerId, hero(g).classId);
    // When it fell, for the end screen's road: the time climbed by then and the level.
    if (first) deedsOf(hero(g)).at[towerId] = [hero(g).climbed ?? 0, hero(g).level];
    // The win raises the Blood Moon, and it brings the Pentagram. The clear of the tower under the summit, if the
    // gate still holds it, is over: its card said the summit waits (playtest Blood Moon round 1).
    givePenta(hero(g), g.save.seed);
    if (isSummit(towerId) && hero(g).newClear === tower.requires) delete hero(g).newClear;
    if (first) return 'cleared';
  }
  return progress.best > best ? 'best' : null;
}

/** Leave the gate and start climbing. */
export function beginClimb(g: Game) {
  const run = g.run;
  if (!run || run.phase !== 'gate') return;
  const progress = hero(g).towers[run.towerId];
  // An attempt on the final boss is not a climb: it is counted on its own.
  if (isAttempt(run)) progress.attempts = (progress.attempts ?? 0) + 1;
  else g.save.runCount++;
  noteReached(g, run.towerId, 1);
  run.hunt = hunting(g, run.towerId) || undefined;
  run.hp = statsAt(g).maxHp;
  run.result = null;
  run.beatenBefore = floorsBeaten(g, run.towerId);
  run.luck = g.save.seed;
  setPhase(run, 'intro', T_INTRO);
  pushLog(run, isAttempt(run) ? `${hero(g).name} climbs out onto the summit.` : `${hero(g).name} steps through the gate.`);
}

/** The player has seen the first clear the gate shows (`Character.newClear`). */
export function seeClear(g: Game) {
  if (g.save.classId) delete hero(g).newClear;
}

/** Start the gate's rest over (a climber rising from meditation, a first clear's card being read), as long as it was: an attempt's result stays longer. */
export function touchGate(g: Game) {
  if (g.run && g.run.phase === 'gate') g.run.timer = g.run.phaseDuration;
}

/** Farm the tower the climber stands at, or move on by itself when the next one is open (`onwardTower`). */
export function setOnward(g: Game, on: boolean) {
  if (!g.save.classId) return;
  if (on) hero(g).onward = true;
  else delete hero(g).onward;
}

/**
 * The tower a climber who moves on (`Character.onward`) sets off in from this gate, or null to climb here again:
 * the tower that this one's clear opened, once it is open. The one rule for moving on; `step` asks it as the gate's
 * rest runs out. Never from an attempt's gate, and never for a climber left alone longer than the away grace (the
 * owner's rule: time away skips no part of the game, and the game closed pays the tower it stood at), so a player
 * who comes back finds the climber where they left it and it moves on at the next gate.
 */
export function onwardTower(g: Game): string | null {
  const run = g.run;
  if (!run || run.phase !== 'gate' || isAttempt(run) || !g.save.classId) return null;
  const c = hero(g);
  if (!c.onward || !c.towers[run.towerId]?.cleared || (g.away ?? 0) >= AWAY_GRACE_MINUTES * 60) return null;
  const next = TOWER_ORDER.find((id) => TOWERS[id].requires === run.towerId);
  return next && towerOpen(g, next) ? next : null;
}

/** Whether this climber has set out before, in any tower. */
export function climbedBefore(c: Character): boolean {
  return Object.values(c.towers).some((p) => p.best > 0);
}

/**
 * True while a step changes nothing: waiting at the gate with no countdown
 * running. Climbs loop by themselves (the owner's call: there is no switch
 * for it): the gate rests `T_GATE` and the next climb sets off, after a climb
 * and also when the game opens again or the climber arrives at another tower;
 * but never before a climber's very first climb, nor before an attempt on the
 * final boss. A first clear holds nothing up: the gate shows it until the
 * player has seen it (`Character.newClear`), and the climbs go on farming.
 */
export function idleAtGate(g: Game): boolean {
  const run = g.run;
  if (!run || run.phase !== 'gate') return false;
  return isAttempt(run) || !(run.result || climbedBefore(hero(g)));
}

/** Walk back to the gate by choice. The floor reward is still paid. */
export function retreat(g: Game): boolean {
  const run = g.run;
  if (!run || run.phase === 'gate' || run.phase === 'dead' || run.phase === 'victory') return false;
  finishRun(g, 'retreated');
  return true;
}

/**
 * End the climb underway where it stands, with its result at the gate: a
 * fall or a clear still being shown ends as one, anything else as a retreat.
 * False when there was none.
 */
export function endClimb(g: Game): boolean {
  const run = g.run;
  if (!climbing(run)) return false;
  finishRun(g, run!.phase === 'dead' ? 'fell' : run!.phase === 'victory' ? 'cleared' : 'retreated');
  return true;
}

/**
 * The climb underway as it stands, for the page to keep beside the save
 * (`Underway`), or undefined at the gate and on an attempt on the final boss
 * (not a climb). `level` is the climber's level when it set off.
 */
export function underwayOf(g: Game, level: number): Underway | undefined {
  const run = g.run;
  if (!run || !climbing(run) || isAttempt(run) || !g.save.classId) return undefined;
  const outcome: Outcome = run.phase === 'dead' ? 'fell' : run.phase === 'victory' ? 'cleared' : 'retreated';
  return {
    towerId: run.towerId,
    n: g.save.runCount,
    outcome,
    floor: run.floor,
    room: run.room,
    depth: outcome === 'cleared' ? totalRooms(run.towerId) : runDepth(g),
    beatenBefore: run.beatenBefore,
    level,
    time: run.time,
    kills: run.kills,
    xp: run.xp,
    gold: run.gold,
    mats: { ...run.mats },
    trophies: { ...run.trophies },
    lastHit: outcome === 'fell' ? run.lastHit : null,
  };
}

/**
 * The game opens again on a climb that was underway when it closed (`note`):
 * it ends where it stood, as `finishRun` ends any climb (the floor reward,
 * the best floor), with its result at the gate. False when the note does not
 * fit the gate the climber stands at.
 */
export function resumeClimb(g: Game, note: Underway): boolean {
  const run = g.run;
  if (!run || run.phase !== 'gate' || run.towerId !== note.towerId || isAttempt(run)) return false;
  if (!canResumeRoom(note.towerId, note.floor, note.room)) return false;
  Object.assign(run, {
    floor: note.floor,
    room: note.room,
    beatenBefore: note.beatenBefore,
    time: note.time,
    kills: note.kills,
    xp: note.xp,
    gold: note.gold,
    mats: { ...note.mats },
    trophies: { ...note.trophies },
    lastHit: note.lastHit,
  });
  setPhase(run, note.outcome === 'fell' ? 'dead' : note.outcome === 'cleared' ? 'victory' : 'walk', 0);
  finishRun(g, note.outcome);
  const result = g.run!.result!;
  result.runNumber = note.n;
  result.depth = note.depth;
  result.left = true;
  return true;
}

/** Seconds an attempt's result is shown at the gate before the climbs go on. */
const ATTEMPT_REST = 60;

/** The bonus gold a climb ending on a floor (1-based) pays, before the rates: `climbReward` in the gold of today (`FLOOR_REWARD_STEP`). */
export function floorReward(towerId: string, floor: number, outcome: Outcome): number {
  const tower = TOWERS[towerId];
  return climbReward(tower, floor, outcome) * Math.pow(FLOOR_REWARD_STEP, -rewardSteps(floorDepth(tower, floor)));
}

/** End the climb, pay the floor reward and return to the gate. */
export function finishRun(g: Game, outcome: Outcome) {
  const run = g.run;
  if (!run) return;
  const floor = run.floor + 1;
  const attempt = isAttempt(run);
  // An attempt pays nothing (F5).
  // A tower left behind pays its floor reward at the same rate as its kills (`towerPay`); the climb that
  // clears it for the first time was paid as it climbed, before the clear, and so is its floor reward.
  const first = run.beatenBefore < TOWERS[run.towerId].floors.length;
  const behind = first ? null : towerPay(hero(g), run.towerId);
  const rate = behind?.behind ? payAt(behind, floorDepth(TOWERS[run.towerId], floor)).gold / (TOWER_TUNE[run.towerId] ?? NO_TUNE).gold : 1;
  const reward = attempt ? 0 : earn(g, Math.round(floorReward(run.towerId, floor, outcome) * rate * (1 + boonOf(hero(g), 'luck') + potionPowers(hero(g)).gold)));
  hero(g).gold += reward;
  hero(g).climbed = (hero(g).climbed ?? 0) + run.time;
  // The climber's deeds (the end screen): a tower's clear is its boss felled, and so is a final boss's fall.
  const deeds = deedsOf(hero(g));
  deeds.climbs++;
  deeds.kills += run.kills;
  deeds.gold += run.gold + reward;
  if (outcome === 'cleared') deeds.bosses++;
  if (outcome === 'fell') {
    deeds.falls++;
    if (run.lastHit) deeds.fellTo[run.lastHit.enemy] = (deeds.fellTo[run.lastHit.enemy] ?? 0) + 1;
  }
  noteReached(g, run.towerId, floor);
  const progress = hero(g).towers[run.towerId];
  const final = attempt ? { share: outcome === 'cleared' ? 1 : (run.finalShare ?? 0), phase: run.finalPhase ?? 1 } : undefined;
  if (final) {
    progress.share = Math.max(progress.share ?? 0, final.share);
    progress.phase = Math.max(progress.phase ?? 0, final.phase);
  }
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
    trophies: run.trophies,
    towerId: run.towerId,
    ...(final ? { final } : {}),
    newBest: floorsBeaten(g, run.towerId) > run.beatenBefore,
    ...(outcome === 'cleared' && !attempt ? { hpLeft: Math.max(0, Math.min(1, run.hp / statsAt(g).maxHp)) } : {}),
  };
  // An attempt ends back at the tower the climber came from, with the attempt's result to show.
  const next = run.backTo ?? run.towerId;
  if (next !== run.towerId) g.run = null;
  g.run = freshRun(g, next, result);
  // A tower's first clear is a moment the player should not miss: the gate shows it until they have seen it
  // (room-bugs T4). It does not hold the gate: an open tab left alone farms on (playtest round 1, the owner's call).
  if (outcome === 'cleared' && !attempt && run.beatenBefore < TOWERS[run.towerId].floors.length) hero(g).newClear = run.towerId;
  // The attempt's result is what the player came for: the gate waits longer on it before the climbs go on
  // (they went on after the usual rest, and the result was gone before it was read: docs/ui-audit.md, A1).
  if (final) setPhase(g.run, 'gate', ATTEMPT_REST);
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
  run.vigil = false;
  if (enemies.length === 0) {
    run.queue = [];
    run.roomTotal = 0;
    run.roomIndex = 0;
    roomCleared(g, run, false);
    return;
  }
  run.queue = enemies;
  run.roomTotal = counted(enemies);
  run.roomIndex = 0;
  if (run.pack || run.backKills) {
    delete run.pack;
    delete run.backKills;
  }
  run.enemy = stepUp(run);
  run.enemyAttackSeq = 0;
  run.enemyHurtSeq = 0;
  run.phase = 'fight';
  run.timer = 0;
  const stats = statsAt(g);
  run.swing = swingHead(stats.speed);
  // Mirror Page puts up a ward as the room begins.
  const roomWard = doorWard(hero(g), stats);
  if (roomWard > 0) run.ward = Math.max(run.ward, Math.round(stats.maxHp * roomWard));
  pushLog(run, isAttempt(run) ? `${run.enemy?.name} rises through the glass.` : `Floor ${run.floor + 1} · ${room.name}.`, isAttempt(run) ? 'bad' : 'plain');
}

export function roomCleared(g: Game, run: Run, heal: boolean) {
  // The Bloodstone's debt is forgiven once the room is won; Tidebound counts a room won above half health.
  run.bleed = undefined;
  tideAfter(run, statsAt(g).maxHp, hero(g));
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  if (heal) {
    const stats = statsAt(g);
    healHero(g, run, stats, Math.round(stats.maxHp * ROOM_HEAL));
  }
  run.enemy = null;
  if (run.pack) delete run.pack;
  // What the moon's monsters left on the climber ends with the room.
  if (run.hex || run.web || run.coil || run.beam) {
    delete run.hex;
    delete run.web;
    delete run.coil;
    delete run.beam;
  }
  run.echoes = [];
  run.glassGuard = false;
  // The whoopee cushion stays behind on the floor (the canvas leaves it there until he is out of the room).
  if (run.cushion) delete run.cushion;
  if (run.room < floor.rooms.length - 1) setPhase(run, 'walk', T_WALK);
  else if (run.floor < tower.floors.length - 1) setPhase(run, 'climb', T_CLIMB);
  else {
    noteReached(g, run.towerId, tower.floors.length, true);
    setPhase(run, 'victory', T_VICTORY);
    pushLog(run, tower.id === BLOOD_SUMMIT.id ? `${finalOf(tower.id)!.boss.name} falls, and this time nothing of it rises.` : isAttempt(run) ? `${finalOf(tower.id)!.boss.name} falls. Its power pours up into the moon.` : `${tower.name} is cleared!`, 'gold');
  }
}

/**
 * What every ward of the climber's grows by, as a share of their health: Ward Page's ranks (`wardGrowth`) and the
 * Spellwright's Wards gear line (`wardBoost`). The line once put up a ward of its own at the door, which only stood
 * in for Ward Page's cast (the page casts with no ward up) and was worth next to nothing (playtest round 2).
 */
export function wardMore(stats: HeroStats): number {
  return wardGrowth(stats.ranks) + stats.fx.wardBoost;
}

/** Ward Page's ward, as a share of the climber's health. */
export function pageWard(stats: HeroStats): number {
  return ranked(stats.ranks, 'ward') + stats.fx.wardBoost;
}

/** The ward a climber enters a room behind, as a share of their health: Mirror Page's. */
function doorWard(c: Character, stats: HeroStats): number {
  return uses(c, 'mirror') ? skillNumbers().mirrorWard + wardMore(stats) : 0;
}

/** The most ward Lifebind's healing past full health builds, as a share of the climber's health. */
function bindWard(c: Character, stats: HeroStats): number {
  return uses(c, 'lifebind') ? skillNumbers().lifebind + wardMore(stats) : 0;
}

/**
 * The biggest ward this climber can stand behind, in health: the largest of the
 * door's ward, Ward Page's and Lifebind's (they never add up: each only tops up
 * to its own size). The room's ward bar is drawn against it. 0 with no ward at all.
 */
export function wardTop(c: Character, stats: HeroStats): number {
  const page = uses(c, 'ward') ? pageWard(stats) : 0;
  return stats.maxHp * Math.max(doorWard(c, stats), page, bindWard(c, stats));
}

/** Experience is banked; the player spends it (`levelUp`). Wisdom and a potion of insight add to it. Returns what was gained. */
export function gainXp(g: Game, run: Run, amount: number): number {
  const c = hero(g);
  const gained = earn(g, Math.round(amount * (1 + boonOf(c, 'wisdom') + potionPowers(c).xp)));
  c.xp += gained;
  run.xp += gained;
  return gained;
}

/** Heal the climber. With Lifebind, what would go past full health becomes a ward instead. */
export function healHero(g: Game, run: Run, stats: HeroStats, amount: number) {
  // The final boss's Venom, laid on without Clean Blood, sours the blood: nothing heals while it runs.
  if (run.poison?.sours) return;
  const c = hero(g);
  const bind = uses(c, 'lifebind');
  if (bind) amount *= 1 + skillNumbers().lifebindHeal;
  const over = run.hp + amount - stats.maxHp;
  run.hp = Math.min(stats.maxHp, run.hp + amount);
  if (over > 0 && bind) {
    const cap = stats.maxHp * bindWard(c, stats);
    if (run.ward < cap) run.ward = Math.min(cap, run.ward + over);
  }
}
