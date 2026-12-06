/**
 * The climb: the gate, the rooms, combat and the player's changes to the
 * build. Items, stats, skills, the climber and saves have their own
 * modules; this one passes all of them on, so code imports from `./sim`.
 */

import {
  DROP_CHANCE,
  ENEMIES,
  ENEMY_HEAVY_CHANCE,
  ENEMY_HEAVY_MULT,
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
  HIT_SPREAD,
  POINTS_PER_LEVEL,
  pointsText,
  RARITY_NAME,
  ROOM_HEAL,
  SKILLS,
  SKILL_ROWS,
  TOWERS,
  TOWER_ORDER,
  T_CLIMB,
  T_DEAD,
  T_GATE,
  T_INTRO,
  T_LOOT,
  T_NEXT_ENEMY,
  T_VICTORY,
  T_WALK,
  VENOM_SHARE,
  VENOM_TIME,
  HIT_SIZE,
  USUAL_HIT,
  blockShare,
  furyOf,
  climbReward,
  enemySteps,
  eliteHp,
  ELITE_POWER,
  hitSize,
  rewardSteps,
  dropPityLimit,
  floorDepth,
  floorEnemyPool,
  rowOf,
  xpToNext,
  ECHO_DELAY,
  ECHO_SHARE,
  STUN_GUARD,
  MEND_RATE,
  SEAR_TIME,
  VENOM_STACKS,
} from './data';
import type { CooldownSkillId, TowerDef, TowerRule } from './data';
import type {
  ActKind,
  Build,
  ClassId,
  Dot,
  Enemy,
  FxKind,
  Game,
  HeroStats,
  Item,
  LogLine,
  Outcome,
  Run,
  RunResult,
  Slot,
  StatId,
} from './types';
import { SLOTS, STAT_IDS } from './types';
import { pick, rand, spread } from './random';
import { chooseProblem, chosenIn, resetCost, skillKnown, skillNumbers, tidySkills, unhandled, uses } from './skills';
import { hero, unspentPoints } from './character';
import { canUse, itemName, itemSlot, owned, rollItem, sellValue, storeItem } from './items';
import { cleaveEvery, heroStats, skillCooldown } from './stats';

export * from './items';
export * from './stats';
export * from './skills';
export * from './character';
export * from './save';

/* ------------------------------------------------------------------ */
/* Run helpers                                                         */
/* ------------------------------------------------------------------ */

function pushLog(run: Run, text: string, tone: LogLine['tone'] = 'plain', minor = false) {
  run.log.push(minor ? { id: run.seq++, text, tone, minor } : { id: run.seq++, text, tone });
  if (run.log.length > 40) run.log.splice(0, run.log.length - 40);
}

function pushFx(run: Run, target: 'hero' | 'enemy', kind: FxKind, text: string) {
  run.fx.push({ id: run.seq++, target, kind, text, at: run.time });
  if (run.fx.length > 14) run.fx.splice(0, run.fx.length - 14);
}

/** How long a move stays in `run.acts`, in run seconds. */
const ACT_LIFE = 1.2;

function pushAct(run: Run, kind: ActKind, echo = false) {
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

function ruleOf(run: Run): TowerRule | undefined {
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

/** Build an enemy for a depth (difficulty counted across towers). */
function spawnEnemy(g: Game, depth: number, steps: number, type: string, elite: boolean): Enemy {
  const def = ENEMIES[type];
  const boss = !!def.boss;
  const hpBase = FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, steps);
  const powBase = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, steps);
  // Each enemy rolls its own health and power, so no two climbs meet the same tower.
  const maxHp = Math.max(1, Math.round(hpBase * def.hp * (elite ? eliteHp(depth) : 1) * spread(g, ENEMY_HP_SPREAD)));
  // Rewards keep growing at the full rate, so deeper floors pay off more than they cost.
  const xp = FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, rewardSteps(depth)) * def.xp * (elite ? 3 : 1);
  const gold = FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, rewardSteps(depth)) * (0.8 + rand(g) * 0.4) * (elite ? 4 : boss ? 15 : 1);
  return {
    type,
    name: elite ? `Elite ${def.name}` : def.name,
    elite,
    boss,
    hp: maxHp,
    maxHp,
    power: powBase * def.power * (elite ? ELITE_POWER : 1) * spread(g, ENEMY_POWER_SPREAD),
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
      return rand(g) < 0.45 ? [normal(), normal(), normal()] : [normal(), normal()];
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
    loot: [],
    sold: [],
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

/* ------------------------------------------------------------------ */
/* The gate: starting a climb                                         */
/* ------------------------------------------------------------------ */

/** How many floors of a tower have been beaten: climbed past, or the top one cleared. */
export function floorsBeaten(g: Game, towerId: string): number {
  const progress = g.save.towers[towerId];
  return progress.cleared ? TOWERS[towerId].floors.length : Math.max(0, progress.best - 1);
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
  setPhase(run, 'intro', T_INTRO);
  pushLog(run, `${hero(g).name} steps through the gate.`);
}

/** Give the player more time at the gate (called when they are busy building). */
export function touchGate(g: Game) {
  if (g.run && g.run.phase === 'gate') g.run.timer = T_GATE;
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

/** End the climb, pay the floor reward and return to the gate. */
function finishRun(g: Game, outcome: Outcome) {
  const run = g.run;
  if (!run) return;
  const floor = run.floor + 1;
  const reward = Math.round(climbReward(TOWERS[run.towerId], floor, outcome) * (1 + statsAt(g).fx.goldFind));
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
    loot: run.loot,
    sold: run.sold,
    newBest: floorsBeaten(g, run.towerId) > run.beatenBefore,
  };
  g.run = freshRun(g, run.towerId, result);
}

/** Walk back to the gate by choice. The floor reward is still paid. */
export function retreat(g: Game): boolean {
  const run = g.run;
  if (!run || run.phase === 'gate' || run.phase === 'dead' || run.phase === 'victory') return false;
  finishRun(g, 'retreated');
  return true;
}

function setPhase(run: Run, phase: Run['phase'], duration: number) {
  run.phase = phase;
  run.timer = duration;
  run.phaseDuration = duration;
}

function enterRoom(g: Game, run: Run) {
  const room = currentRoom(run);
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

function roomCleared(g: Game, run: Run, heal: boolean) {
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
    const first = !progress.cleared;
    progress.cleared = true;
    progress.best = tower.floors.length;
    setPhase(run, 'victory', T_VICTORY);
    pushLog(run, `${tower.name} is cleared!`, 'gold');
    // A first clear takes one doubling off the price of a tree reset.
    const c = hero(g);
    if (first && c.treeResets > 0) {
      c.treeResets--;
      pushLog(run, `Tree resets are cheaper again: the next costs ${resetCost(c).toLocaleString('en-US')} gold.`, 'gold');
    }
  }
}

/** A find goes into the collection if it is new or bigger; otherwise it is sold on the spot. */
function addLoot(g: Game, run: Run, item: Item) {
  run.loot.push(item);
  const name = `${RARITY_NAME[item.rarity]} ${itemName(item)}`;
  const had = owned(g, item.base);
  if (storeItem(g, item)) {
    pushLog(run, had ? `Found a better ${itemName(item)}: ${name}.` : `Found ${name}. New in your collection.`, 'good');
    return;
  }
  const value = sellValue(item);
  g.save.gold += value;
  run.gold += value;
  run.sold.push(item.id);
  pushLog(run, `Found ${name}; yours is as good or better. Sold for ${value} gold.`, 'gold', true);
}

function gainXp(g: Game, run: Run, amount: number) {
  const c = hero(g);
  c.xp += amount;
  run.xp += amount;
  while (c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level);
    const before = statsAt(g).maxHp;
    c.level++;
    run.hp += statsAt(g).maxHp - before;
    run.leveledAt = run.time;
    pushLog(run, `Level ${c.level}! ${pointsText(POINTS_PER_LEVEL)} to spend.`, 'good');
    const row = SKILL_ROWS[c.classId].find((r) => r.level === c.level);
    if (row) pushLog(run, `A new row in the skill tree: choose ${row.skills.map((id) => SKILLS[id].name).join(' or ')}.`, 'good');
  }
}

/* ------------------------------------------------------------------ */
/* Combat                                                              */
/* ------------------------------------------------------------------ */

/** Heal the climber. With Lifebind, what would go past full health becomes a ward instead. */
function healHero(g: Game, run: Run, stats: HeroStats, amount: number) {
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

function heroDeals(g: Game, run: Run, stats: HeroStats, mult: number, label: string | null) {
  const e = run.enemy;
  if (!e) return;
  const c = hero(g);
  const n = skillNumbers();
  // After a pratfall the next hit is a sure crit (ta-da!); the dice are thrown all the same.
  const crit = rand(g) * 100 < stats.crit || !!run.tada;
  run.tada = false;
  // Fury: the less health is left, the harder the hit.
  const fury = 1 + stats.fx.fury * (1 - Math.min(1, Math.max(0, run.hp / stats.maxHp)));
  const execute = uses(c, 'executioner') && e.hp < e.maxHp * n.executeBelow ? 1 + n.execute : 1;
  const open = e.open > 0 ? 1 + n.rendOpen : 1;
  // Banana Peel: an enemy on the floor takes more from everything.
  const down = e.stun > 0 && uses(c, 'peel') ? 1 + n.peelDown : 1;
  const raw = stats.power * fury * execute * open * down * mult * (crit ? 2 + stats.fx.critDamage : 1) * spread(g, HIT_SPREAD);
  const dmg = Math.max(1, Math.round(raw * (1 - blockShare(e.armor, raw))));
  e.hp -= dmg;
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', crit ? 'crit' : label ? 'big' : 'dmg', crit ? `${dmg}!` : `${dmg}`);
  if (label) pushLog(run, `${label} hits ${e.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
  const leech = (uses(c, 'siphon') ? n.siphon : 0) + stats.fx.leech;
  if (leech > 0) healHero(g, run, stats, Math.max(1, Math.round(dmg * leech)));
  if (crit && e.hp > 0 && uses(c, 'wildfire')) addBurn(run, e, dmg * n.wildfire, 3);
  if (e.hp <= 0) enemyDies(g, run);
}

/**
 * Set the enemy burning: damage that lands once a second and ignores armor.
 * A new burn adds what the old one had left and starts the count again.
 */
function addBurn(run: Run, e: Enemy, total: number, ticks: number) {
  const now = e.burn;
  if (!now) pushFx(run, 'enemy', 'status', 'Burning');
  const left = now ? now.dmg * now.ticks : 0;
  e.burn = { dmg: Math.max(1, Math.round((left + total) / ticks)), ticks, next: now?.next ?? 1 };
}

/**
 * The Beacon's rule: the sea mends an enemy, unless it is seared, burning or
 * wounded. What it regains shows as one number a second.
 */
function mend(run: Run, e: Enemy, dt: number) {
  if (e.hp >= e.maxHp || e.burn || e.open > 0 || (e.sear ?? 0) > 0) return;
  const gain = Math.min(e.maxHp - e.hp, e.maxHp * MEND_RATE * (e.boss ? 0.5 : 1) * dt);
  e.hp += gain;
  e.mended = (e.mended ?? 0) + gain;
  if (Math.floor(run.time) !== Math.floor(run.time - dt) && e.mended >= 1) {
    pushFx(run, 'enemy', 'heal', `+${Math.round(e.mended)}`);
    e.mended = 0;
  }
}

/** The enemy in front burns, and its wounds close. Returns true if the burning finished it. */
function tickEnemy(g: Game, run: Run, dt: number): boolean {
  const e = run.enemy;
  if (!e) return false;
  if (e.open > 0) e.open -= dt;
  if ((e.sear ?? 0) > 0) e.sear! -= dt;
  if (ruleOf(run) === 'mending') mend(run, e, dt);
  const burn: Dot | null = e.burn;
  if (!burn) return false;
  burn.next -= dt;
  while (burn.next <= 0 && burn.ticks > 0) {
    burn.next += 1;
    burn.ticks--;
    e.hp -= burn.dmg;
    pushFx(run, 'enemy', 'burn', `${burn.dmg}`);
    if (e.hp <= 0) {
      enemyDies(g, run);
      return true;
    }
  }
  if (burn.ticks <= 0) e.burn = null;
  return false;
}

/**
 * Last Stand: once per climb, a blow that would fell the climber leaves them
 * standing instead. Returns true if it did.
 */
function lastStand(g: Game, run: Run, stats: HeroStats): boolean {
  if (run.lastStand) return false;
  const c = hero(g);
  const n = skillNumbers();
  if (uses(c, 'clowncar')) {
    // Clown Car: it screeches in, honking, and the clown piles out again; the enemy stares.
    run.lastStand = true;
    run.hp = Math.round(stats.maxHp * n.clowncar);
    run.poison = null;
    if (run.enemy) stunFor(run.enemy, n.clowncarStun);
    pushAct(run, 'clowncar');
    pushFx(run, 'hero', 'heal', 'Honk honk!');
    pushLog(run, `A tiny car screeches in and ${c.name} piles back out of it. Clown Car!`, 'good');
    return true;
  }
  if (!uses(c, 'laststand')) return false;
  run.lastStand = true;
  run.hp = Math.round(stats.maxHp * n.laststand);
  pushFx(run, 'hero', 'heal', 'Last Stand');
  pushLog(run, `${c.name} refuses to fall. Last Stand!`, 'good');
  return true;
}



function enemyDies(g: Game, run: Run) {
  const e = run.enemy;
  if (!e) return;
  const room = currentRoom(run);
  const floor = run.floor + 1;
  const tower = TOWERS[run.towerId];
  const gold = Math.round(e.gold * (1 + statsAt(g).fx.goldFind));
  run.kills++;
  g.save.gold += gold;
  run.gold += gold;
  run.dying = { id: run.seq++, type: e.type, elite: e.elite, boss: e.boss, at: run.time };
  pushFx(run, 'enemy', 'gold', `+${gold}`);
  pushLog(run, `${e.name} falls. +${e.xp} XP, +${gold} gold.`, 'gold', !e.elite && !e.boss);
  if (uses(hero(g), 'applause')) {
    // Applause: the crowd loves a fall that is not the clown's.
    const stats = statsAt(g);
    const n = skillNumbers();
    const heal = Math.round(stats.maxHp * (e.elite || e.boss ? n.applauseBig : n.applause));
    healHero(g, run, stats, heal);
    pushFx(run, 'hero', 'heal', `+${heal}`);
  }
  gainXp(g, run, e.xp);
  if (e.boss) addLoot(g, run, rollItem(g, tower, floor, 'best'));
  else if (e.elite) addLoot(g, run, rollItem(g, tower, floor, 'good'));
  else {
    // Ordinary drops are random, with a guarantee after a dry spell so gear keeps coming.
    g.save.pity++;
    if (rand(g) < DROP_CHANCE || g.save.pity >= dropPityLimit(floor)) {
      g.save.pity = 0;
      addLoot(g, run, rollItem(g, tower, floor, 'normal'));
    }
  }

  run.enemy = null;
  if (run.queue.length > 0) {
    run.timer = T_NEXT_ENEMY;
  } else if (room.type === 'treasure') {
    setPhase(run, 'loot', T_LOOT);
  } else {
    roomCleared(g, run, true);
  }
}

function enemyHits(g: Game, run: Run, stats: HeroStats) {
  const e = run.enemy;
  if (!e) return;
  const c = hero(g);
  run.enemyAttackSeq++;
  const n = skillNumbers();
  if (run.bulwark) {
    run.bulwark = false;
    run.cds.bulwark = skillCooldown(stats, 'bulwark');
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Bulwark');
    pushLog(run, `Bulwark turns aside ${e.name}'s blow.`);
    echoLater(run, 'bulwark');
    return;
  }
  if (e.blind) {
    // Custard Pie: it swings at where the clown was.
    const miss = e.blind >= 1 || rand(g) < e.blind;
    e.blind = 0;
    if (miss) {
      pushFx(run, 'hero', 'block', 'Missed!');
      return;
    }
  }
  if (stats.fx.avoid > 0 && rand(g) < stats.fx.avoid) {
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Avoided');
    return;
  }
  if (uses(c, 'pratfall') && rand(g) < n.pratfall) {
    // Pratfall: the clown trips over their own shoes, the blow sails over, and the next hit is a sure crit.
    run.tada = true;
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Whoops!');
    return;
  }
  // Riposte: some blows are parried, softening them and opening the attacker to a counter.
  const parried = uses(c, 'riposte') && rand(g) < n.riposteChance;
  let armor = stats.armor;
  if (uses(c, 'ironwill') && run.hp < stats.maxHp * n.ironwillBelow) armor *= 1 + n.ironwill;
  const heavy = rand(g) * 100 < ENEMY_HEAVY_CHANCE;
  // Fury: the longer the fight has lasted, the harder the enemy hits.
  const fury = furyOf(e.age ?? 0);
  // Rubber Bones: heavy blows bounce off like ordinary ones, and every blow a little.
  const rubber = uses(c, 'rubber');
  const raw = Math.round(
    e.power * fury * spread(g, HIT_SPREAD) * (heavy && !rubber ? ENEMY_HEAVY_MULT : 1) * (e.weak > 0 ? 1 - n.warcry : 1) * (parried ? 1 - n.riposteSoften : 1) * (rubber ? 1 - n.rubber : 1),
  );
  // Armor weighs each hit against the usual one at this depth: small bites are mostly stopped, big slams mostly not.
  // Fury is left out, so armor keeps its grip as a fight drags on.
  const heft = e.heft ?? HIT_SIZE;
  let size = (heft * raw) / fury / (e.scale ?? e.power);
  // Iron Will: the knight's armor holds against big hits.
  if (uses(c, 'ironwill')) size = Math.min(size, heft * n.ironwillMaxHit);
  let taken = Math.max(1, Math.round(raw * (1 - blockShare(armor, size))));
  if (run.glassGuard) {
    run.glassGuard = false;
    taken = Math.max(1, Math.round(taken / 2));
    pushFx(run, 'hero', 'block', 'Glass');
  }
  const blocked = Math.max(0, raw - taken);
  if (run.cushion) {
    // Whoopee Cushion: the blow lands on it, it lets rip, and the enemy jumps back startled.
    run.cushion = false;
    run.cds.cushion = skillCooldown(stats, 'cushion');
    taken = Math.max(1, Math.round(taken * n.cushion));
    stunFor(e, n.cushionStun);
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Pfffft!');
    echoLater(run, 'cushion');
  }
  let broke = false;
  if (run.ward > 0) {
    // Poison wears a ward down by fractions; a blow takes whole points, so what gets through stays whole.
    const absorbed = Math.min(Math.ceil(run.ward), taken);
    run.ward = Math.max(0, run.ward - absorbed);
    taken -= absorbed;
    broke = absorbed > 0 && run.ward <= 0;
    if (taken === 0) {
      pushFx(run, 'hero', 'ward', 'Warded');
      if (broke) mirrorBurst(g, run, stats);
      return;
    }
  }
  run.hp -= taken;
  // Second Wind comes back faster the harder the climber is pressed.
  if (c.skills.includes('secondwind') && run.cds.secondwind) {
    run.cds.secondwind = Math.max(0, run.cds.secondwind - n.secondwindRecharge * skillCooldown(stats, 'secondwind') * (taken / stats.maxHp));
  }
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked };
  pushFx(run, 'hero', 'hurt', heavy ? `${taken}!` : `${taken}`);
  if (heavy) pushLog(run, `${e.name} lands a heavy blow for ${taken}.`, 'bad');
  if (parried) pushFx(run, 'hero', 'block', 'Parried');
  else if (blocked > 0) pushFx(run, 'hero', 'block', `Blocked ${blocked}`);
  const stacking = ruleOf(run) === 'stacking';
  // In the Fangs a parried bite leaves no poison (dodged, blocked and warded ones never do).
  if (e.venom && !(stacking && parried)) {
    // Poison ignores armor. Each bite refreshes it, or in the Fangs adds a stack of its own.
    const dps = Math.max(1, Math.round(e.power * VENOM_SHARE));
    if (!run.poison) pushFx(run, 'hero', 'poison', 'Poisoned');
    if (stacking) {
      const stacks = run.poison ? [...(run.poison.stacks ?? [{ dps: run.poison.dps, time: run.poison.time }])] : [];
      if (stacks.length >= VENOM_STACKS) {
        stacks.sort((a, b) => a.time - b.time);
        stacks.shift();
      } else if (stacks.length > 0) pushFx(run, 'hero', 'poison', `Poison x${stacks.length + 1}`);
      stacks.push({ dps, time: VENOM_TIME });
      run.poison = { dps: stacks.reduce((t, x) => t + x.dps, 0), time: Math.max(...stacks.map((x) => x.time)), from: e.name, fromType: e.type, stacks };
    } else run.poison = { dps: Math.max(dps, run.poison?.dps ?? 0), time: VENOM_TIME, from: e.name, fromType: e.type };
  }
  if (run.hp <= 0 && !lastStand(g, run, stats)) {
    heroFalls(g, run, e.name);
    return;
  }
  if (stats.fx.reflect > 0 && blocked > 0) {
    // Thrown straight back: the attacker's own armor does not help against it.
    const back = Math.max(1, Math.round(blocked * stats.fx.reflect));
    e.hp -= back;
    run.enemyHurtSeq++;
    pushFx(run, 'enemy', 'dmg', `${back}`);
    if (e.hp <= 0) {
      enemyDies(g, run);
      return;
    }
  }
  if (broke) mirrorBurst(g, run, stats);
  if (parried && run.enemy === e) {
    pushAct(run, 'attack');
    heroDeals(g, run, stats, n.riposte, 'Riposte');
  }
}

/** Mirror Page: a ward that breaks bursts against the enemy that broke it. */
function mirrorBurst(g: Game, run: Run, stats: HeroStats) {
  if (!run.enemy || run.phase !== 'fight' || !uses(hero(g), 'mirror')) return;
  heroDeals(g, run, stats, skillNumbers().mirror, 'Mirror Page');
}

function heroFalls(g: Game, run: Run, killer: string) {
  run.hp = 0;
  run.poison = null;
  const progress = g.save.towers[run.towerId];
  progress.lastDeath = { floor: run.floor, room: run.room };
  setPhase(run, 'dead', T_DEAD);
  pushLog(run, `${hero(g).name} falls to ${killer}.`, 'bad');
}

/** Poison keeps hurting between hits, and can finish a climber after the fight is won. */
function tickPoison(g: Game, run: Run, stats: HeroStats, dt: number) {
  const p = run.poison;
  if (!p) return;
  const c = hero(g);
  const n = skillNumbers();
  const will = uses(c, 'ironwill') ? 1 - n.ironwillVenom : 1;
  const warded = uses(c, 'ward') ? 1 - n.wardVenom : 1;
  let hurt = p.dps * (1 - stats.fx.antivenom) * will * warded * dt;
  // Ward Page: what poison is left is soaked up by a ward while one holds.
  if (run.ward > 0 && uses(c, 'ward')) {
    const soaked = Math.min(run.ward, hurt);
    run.ward -= soaked;
    hurt -= soaked;
    if (run.ward <= 0) {
      run.ward = 0;
      mirrorBurst(g, run, stats);
    }
  }
  run.hp -= hurt;
  // Rubber Bones: poison runs through a clown faster.
  const wear = uses(c, 'rubber') ? dt * (1 + n.rubberVenom) : dt;
  p.time -= wear;
  if (p.stacks) {
    // Each stacked poison runs its own course.
    for (const x of p.stacks) x.time -= wear;
    p.stacks = p.stacks.filter((x) => x.time > 0);
    p.dps = p.stacks.reduce((t, x) => t + x.dps, 0);
    p.time = p.stacks.length ? Math.max(...p.stacks.map((x) => x.time)) : 0;
  }
  if (run.hp <= 0 && !lastStand(g, run, stats)) {
    run.lastHit = { enemy: `${p.from}'s venom`, enemyType: p.fromType, damage: Math.round(p.dps), blocked: 0 };
    heroFalls(g, run, `${p.from}'s venom`);
  } else if (p.time <= 0) run.poison = null;
}

function fireSkills(g: Game, run: Run, stats: HeroStats, dt: number) {
  const c = hero(g);
  for (const id of c.skills) {
    const skill = SKILLS[id];
    if (skill.kind !== 'cooldown') continue;
    const full = skillCooldown(stats, id);
    const cd = Math.max(0, (run.cds[id] ?? full * 0.5) - dt);
    run.cds[id] = cd;
    if (cd > 0 || !run.enemy) continue;
    const spell = 1 + stats.fx.spellPower;
    const n = skillNumbers();
    const seq = run.actSeq;
    const fired = id as CooldownSkillId;
    switch (fired) {
      case 'bash':
        run.cds[id] = full;
        stunFor(run.enemy, n.bashStun);
        // Knocked back: the enemy's fury starts over.
        run.enemy.age = 0;
        pushAct(run, 'bash');
        heroDeals(g, run, stats, n.bash * spell, 'Shield Bash');
        break;
      case 'rend': {
        run.cds[id] = full;
        const e = run.enemy;
        pushAct(run, 'rend');
        heroDeals(g, run, stats, n.rendCut * spell, 'Rend');
        if (run.enemy === e && e.hp > 0) {
          if (e.open <= 0) pushFx(run, 'enemy', 'status', 'Wounded');
          e.open = n.rendTime;
        }
        break;
      }
      case 'warcry':
        run.cds[id] = full;
        run.enemy.weak = n.warcryTime;
        pushAct(run, 'warcry');
        pushFx(run, 'enemy', 'status', 'Cowed');
        break;
      case 'ember':
        run.cds[id] = full;
        // Seared: the Beacon's mending holds off for a while.
        run.enemy.sear = SEAR_TIME;
        pushAct(run, 'ember');
        heroDeals(g, run, stats, n.ember * spell, 'Ember Glyph');
        break;
      case 'meteor':
        run.cds[id] = full;
        pushAct(run, 'meteor');
        heroDeals(g, run, stats, n.meteor * spell, 'Meteor Verse');
        break;
      case 'frost':
        run.cds[id] = full;
        run.enemy.slow = n.frostTime;
        pushAct(run, 'frost');
        heroDeals(g, run, stats, n.frost * spell, 'Frost Script');
        break;
      case 'tomb':
        run.cds[id] = full;
        if (stunFor(run.enemy, n.tombStun)) run.enemy.frozen = n.tombStun;
        pushAct(run, 'tomb');
        heroDeals(g, run, stats, n.tomb * spell, 'Glacial Tomb');
        break;
      case 'ward':
        if (run.ward <= 0) {
          run.cds[id] = full;
          run.ward = Math.round(stats.maxHp * n.ward);
          pushAct(run, 'ward');
          pushFx(run, 'hero', 'ward', 'Ward');
        }
        break;
      case 'secondwind':
        if (run.hp < stats.maxHp * n.secondwindBelow) {
          run.cds[id] = full;
          const heal = Math.round(stats.maxHp * n.secondwind);
          healHero(g, run, stats, heal);
          pushAct(run, 'secondwind');
          pushFx(run, 'hero', 'heal', `+${heal}`);
          pushLog(run, `Second Wind restores ${heal} health.`, 'good');
        }
        break;
      case 'bulwark':
        // Raising the shield does not echo; the block it makes does (in enemyHits).
        if (!run.bulwark) {
          run.bulwark = true;
          pushAct(run, 'bulwark');
        }
        break;
      case 'custard': {
        run.cds[id] = full;
        const e = run.enemy;
        pushAct(run, 'custard');
        heroDeals(g, run, stats, n.custard * spell, 'Custard Pie');
        if (run.enemy === e && e.hp > 0) {
          e.blind = 1;
          // Creamed: like a sear, it holds off the Beacon's mending.
          e.sear = Math.max(e.sear ?? 0, n.cream);
          pushFx(run, 'enemy', 'status', 'Splat!');
        }
        if (uses(c, 'encore')) run.encore = run.time + n.encoreDelay;
        break;
      }
      case 'peel':
        run.cds[id] = full;
        stunFor(run.enemy, n.peelStun);
        pushAct(run, 'peel');
        pushFx(run, 'enemy', 'status', 'Slipped');
        heroDeals(g, run, stats, n.peel * spell, 'Banana Peel');
        break;
      case 'seltzer':
        run.cds[id] = full;
        run.enemy.slow = n.seltzerTime;
        pushAct(run, 'seltzer');
        pushFx(run, 'enemy', 'status', 'Soaked');
        heroDeals(g, run, stats, n.seltzer * spell, 'Seltzer Spray');
        break;
      case 'bow':
        if (run.hp < stats.maxHp * n.bowBelow) {
          run.cds[id] = full;
          const heal = Math.round(stats.maxHp * n.bow);
          healHero(g, run, stats, heal);
          // The enemy stops to clap: its fury starts over.
          run.enemy.age = 0;
          pushAct(run, 'bow');
          pushFx(run, 'hero', 'heal', `+${heal}`);
          pushLog(run, `${c.name} takes a bow and ${run.enemy.name} applauds. +${heal} health.`, 'good');
        }
        break;
      case 'cushion':
        // Laying the cushion does not echo; the blow that lands on it does (in enemyHits).
        if (!run.cushion) {
          run.cushion = true;
          pushAct(run, 'cushion');
        }
        break;
      case 'cannon':
        run.cds[id] = full;
        pushAct(run, 'cannon');
        heroDeals(g, run, stats, n.cannon * spell, 'Human Cannonball');
        break;
      default:
        // Every cooldown skill needs a case above, or it would count down and never fire.
        unhandled(fired, undefined);
    }
    // Anything that fired echoes in the Needle.
    if (run.actSeq !== seq && id !== 'bulwark' && id !== 'cushion') echoLater(run, id);
  }
}

/** Encore: Custard Pie's second pie, thrown a moment after the first. Lost if the enemy it was meant for is gone. */
function encorePie(g: Game, run: Run, stats: HeroStats) {
  if (run.encore === undefined || run.time < run.encore) return;
  run.encore = undefined;
  const e = run.enemy;
  if (!e || run.phase !== 'fight') return;
  const n = skillNumbers();
  pushAct(run, 'custard');
  heroDeals(g, run, stats, n.custard * n.encore * (1 + stats.fx.spellPower), 'Encore');
  if (run.enemy === e && e.hp > 0) {
    e.blind = 1;
    e.sear = Math.max(e.sear ?? 0, n.cream);
  }
}

/** The Needle's rule: a skill that fired echoes a moment later. */
function echoLater(run: Run, skill: string) {
  if (ruleOf(run) !== 'echoes') return;
  (run.echoes ??= []).push({ skill, at: run.time + ECHO_DELAY });
}

/** Echoes that are due land at half strength: half the damage, stun, slow, ward or heal. */
function landEchoes(g: Game, run: Run, stats: HeroStats) {
  if (!run.echoes?.length) return;
  const due = run.echoes.filter((x) => x.at <= run.time);
  if (!due.length) return;
  run.echoes = run.echoes.filter((x) => x.at > run.time);
  const n = skillNumbers();
  const half = ECHO_SHARE;
  const spell = 1 + stats.fx.spellPower;
  for (const x of due) {
    if (run.phase !== 'fight') return;
    const e = run.enemy;
    const name = `${SKILLS[x.skill].name}'s echo`;
    const strike = (mult: number) => {
      pushAct(run, x.skill as ActKind, true);
      heroDeals(g, run, stats, mult * half, name);
    };
    const echoed = x.skill as CooldownSkillId;
    switch (echoed) {
      case 'bash':
        if (e) {
          stunFor(e, n.bashStun * half);
          strike(n.bash * spell);
        }
        break;
      case 'rend':
        if (e) {
          strike(n.rendCut * spell);
          if (run.enemy === e && e.hp > 0) e.open = Math.max(e.open, n.rendTime * half);
        }
        break;
      case 'warcry':
        if (e) {
          e.weak = Math.max(e.weak, n.warcryTime * half);
          pushAct(run, 'warcry', true);
        }
        break;
      case 'ember':
        if (e) {
          e.sear = SEAR_TIME;
          strike(n.ember * spell);
        }
        break;
      case 'meteor':
        if (e) strike(n.meteor * spell);
        break;
      case 'frost':
        if (e) {
          e.slow = Math.max(e.slow, n.frostTime * half);
          strike(n.frost * spell);
        }
        break;
      case 'tomb':
        if (e) {
          if (stunFor(e, n.tombStun * half)) e.frozen = Math.max(e.frozen, n.tombStun * half);
          strike(n.tomb * spell);
        }
        break;
      case 'ward': {
        const full = Math.round(stats.maxHp * n.ward);
        run.ward = Math.min(full, run.ward + Math.round(full * half));
        pushAct(run, 'ward', true);
        pushFx(run, 'hero', 'ward', 'Echo');
        break;
      }
      case 'secondwind': {
        const heal = Math.round(stats.maxHp * n.secondwind * half);
        healHero(g, run, stats, heal);
        pushAct(run, 'secondwind', true);
        pushFx(run, 'hero', 'heal', `+${heal}`);
        break;
      }
      case 'bulwark':
        // A shield of glass behind the real one: the next hit lands at half.
        run.glassGuard = true;
        pushAct(run, 'bulwark', true);
        break;
      case 'cushion':
        // A cushion of glass: the next hit lands at half.
        run.glassGuard = true;
        pushAct(run, 'cushion', true);
        break;
      case 'custard':
        if (e) {
          strike(n.custard * spell);
          if (run.enemy === e && e.hp > 0) {
            e.blind = Math.max(e.blind ?? 0, half);
            e.sear = Math.max(e.sear ?? 0, n.cream * half);
          }
        }
        break;
      case 'peel':
        if (e) {
          stunFor(e, n.peelStun * half);
          strike(n.peel * spell);
        }
        break;
      case 'seltzer':
        if (e) {
          e.slow = Math.max(e.slow, n.seltzerTime * half);
          strike(n.seltzer * spell);
        }
        break;
      case 'cannon':
        if (e) strike(n.cannon * spell);
        break;
      case 'bow': {
        const heal = Math.round(stats.maxHp * n.bow * half);
        healHero(g, run, stats, heal);
        pushAct(run, 'bow', true);
        pushFx(run, 'hero', 'heal', `+${heal}`);
        break;
      }
      default:
        // Every cooldown skill echoes: a new one needs a case above.
        unhandled(echoed, undefined);
    }
  }
}

function stepFight(g: Game, run: Run, dt: number) {
  // Heals and wards echo between enemies too; strikes with nobody to hit are lost.
  if (!run.enemy && run.echoes?.length) landEchoes(g, run, statsAt(g));
  if (!run.enemy) {
    run.timer -= dt;
    if (run.timer <= 0) {
      run.enemy = run.queue.shift() ?? null;
      run.enemyAttackSeq = 0;
      run.enemyHurtSeq = 0;
      run.roomIndex++;
      run.swing = 0;
      if (!run.enemy) roomCleared(g, run, true);
    }
    return;
  }
  const c = hero(g);
  const stats = statsAt(g);

  fireSkills(g, run, stats, dt);
  encorePie(g, run, stats);
  landEchoes(g, run, stats);
  if (run.phase !== 'fight' || !run.enemy) return;
  if (tickEnemy(g, run, dt) || run.phase !== 'fight' || !run.enemy) return;

  const n = skillNumbers();
  run.swing += dt * stats.speed;
  while (run.swing >= 1 && run.enemy && run.phase === 'fight') {
    run.swing -= 1;
    run.hits++;
    let mult = 1;
    let label: string | null = null;
    if (uses(c, 'cleave') && run.hits % cleaveEvery(stats) === 0) {
      mult = n.cleave;
      label = 'Cleave';
    }
    pushAct(run, label ? 'cleave' : 'attack');
    heroDeals(g, run, stats, mult, label);
    if (run.enemy && uses(c, 'storm') && run.hits % SKILLS.storm.nth! === 0) {
      pushAct(run, 'storm');
      heroDeals(g, run, stats, n.storm, 'Storm Canto');
    }
  }
  if (run.phase !== 'fight' || !run.enemy) return;

  const e: Enemy = run.enemy;
  e.age = (e.age ?? 0) + dt;
  if (e.slow > 0) e.slow -= dt;
  if (e.weak > 0) e.weak -= dt;
  if (e.frozen > 0) e.frozen -= dt;
  if ((e.steady ?? 0) > 0) e.steady! -= dt;
  if (e.stun > 0) {
    e.stun -= dt;
    if (e.stun <= 0) e.steady = STUN_GUARD;
    return;
  }
  e.timer -= dt * (e.slow > 0 ? 1 - n.frostSlow : 1);
  if (e.timer <= 0) {
    e.timer += e.interval;
    enemyHits(g, run, stats);
  }
}

/**
 * Stun an enemy for `seconds`. A stun does not land on an enemy already
 * stunned, nor while it steadies after one (`STUN_GUARD`), so no amount of
 * speed holds an enemy still for good. Returns whether the stun took.
 */
function stunFor(e: Enemy, seconds: number): boolean {
  if (e.stun > 0 || (e.steady ?? 0) > 0) return false;
  e.stun = seconds;
  return true;
}

/** Advance the simulation by dt seconds (use small fixed steps). */
/**
 * True while a step changes nothing: waiting at the gate with no countdown
 * running. The gate only counts down once there is a finished climb to show
 * and auto-climb is on.
 */
export function idleAtGate(g: Game): boolean {
  const run = g.run;
  return !!run && run.phase === 'gate' && !(run.result && g.save.autoClimb);
}

export function step(g: Game, dt: number) {
  const run = g.run;
  if (!run) return;

  if (run.phase === 'gate') {
    if (!idleAtGate(g)) {
      run.timer -= dt;
      if (run.timer <= 0) beginClimb(g);
    }
    return;
  }

  if (run.phase !== 'dead' && run.phase !== 'victory') {
    run.time += dt;
    const stats = statsAt(g);
    let regen = stats.regen;
    // Unbroken: a knight below half health pulls himself back together.
    if (uses(hero(g), 'unbroken') && run.hp < stats.maxHp * skillNumbers().unbrokenBelow) regen += stats.maxHp * skillNumbers().unbroken;
    if (regen > 0 && run.hp > 0) healHero(g, run, stats, regen * dt);
    tickPoison(g, run, stats, dt);
    if (run.hp <= 0) return;
  }
  if (run.fx.length && run.time - run.fx[0].at > 1.4) run.fx = run.fx.filter((f) => run.time - f.at <= 1.4);
  if (run.acts.length && run.time - run.acts[0].at > ACT_LIFE) run.acts = run.acts.filter((a) => run.time - a.at <= ACT_LIFE);
  if (run.dying && run.time - run.dying.at > 0.7) run.dying = null;

  switch (run.phase) {
    case 'intro':
      run.timer -= dt;
      if (run.timer <= 0) setPhase(run, 'walk', T_WALK);
      break;
    case 'walk':
      run.timer -= dt;
      if (run.timer <= 0) {
        run.room++;
        enterRoom(g, run);
      }
      break;
    case 'climb':
      run.timer -= dt;
      if (run.timer <= 0) {
        run.floor++;
        run.room = 0;
        // Last Stand is ready again on every floor.
        run.lastStand = false;
        const progress = g.save.towers[run.towerId];
        progress.best = Math.max(progress.best, run.floor + 1);
        if (run.floor === run.beatenBefore + 1) pushLog(run, `New personal best: floor ${run.floor} beaten.`, 'gold');
        enterRoom(g, run);
      }
      break;
    case 'fight':
      stepFight(g, run, dt);
      break;
    case 'loot':
      run.timer -= dt;
      if (run.timer <= 0) {
        const tower = TOWERS[run.towerId];
        const depth = floorDepth(tower, run.floor + 1);
        const bonus = Math.round(FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, rewardSteps(depth)) * 6 * (1 + statsAt(g).fx.goldFind));
        g.save.gold += bonus;
        run.gold += bonus;
        pushLog(run, `The chest holds ${bonus} gold.`, 'gold');
        addLoot(g, run, rollItem(g, tower, run.floor + 1, 'good'));
        roomCleared(g, run, true);
      }
      break;
    case 'dead':
      run.timer -= dt;
      if (run.timer <= 0) finishRun(g, 'fell');
      break;
    case 'victory':
      run.timer -= dt;
      if (run.timer <= 0) finishRun(g, 'cleared');
      break;
  }
}

/* ------------------------------------------------------------------ */
/* Player actions                                                      */
/* ------------------------------------------------------------------ */

function clampHp(g: Game) {
  if (!g.run) return;
  const max = statsAt(g).maxHp;
  g.run.hp = g.run.phase === 'gate' ? max : Math.min(g.run.hp, max);
}

export function chooseClass(g: Game, classId: ClassId) {
  g.save.classId = classId;
  g.run = null;
}

export function allocate(g: Game, stat: StatId, delta: 1 | -1): boolean {
  const c = hero(g);
  if (delta > 0 && unspentPoints(c) <= 0) return false;
  if (delta < 0 && c.points[stat] <= 0) return false;
  c.points[stat] += delta;
  clampHp(g);
  return true;
}

/** Wear an item from the collection in its slot. Whatever was worn there stays in the collection. */
export function equipItem(g: Game, itemId: number): boolean {
  const c = hero(g);
  const item = g.save.collection.find((i) => i.id === itemId);
  if (!item || !canUse(item, c.classId)) return false;
  c.equipment[itemSlot(item)] = item;
  clampHp(g);
  return true;
}

export function unequipSlot(g: Game, slot: Slot): boolean {
  const c = hero(g);
  if (!c.equipment[slot]) return false;
  delete c.equipment[slot];
  clampHp(g);
  return true;
}

export function findItem(g: Game, itemId: number): { item: Item; where: 'worn' | 'owned' } | null {
  const c = hero(g);
  for (const slot of SLOTS) {
    const item = c.equipment[slot];
    if (item && item.id === itemId) return { item, where: 'worn' };
  }
  const have = g.save.collection.find((i) => i.id === itemId);
  return have ? { item: have, where: 'owned' } : null;
}

/** Use a skill in a row that has nothing chosen yet. It stays until the tree is reset. */
export function chooseSkill(g: Game, skillId: string): boolean {
  const c = hero(g);
  if (chooseProblem(c, skillId)) return false;
  c.skills = tidySkills(c.classId, c.level, [...c.skills, skillId]);
  clampHp(g);
  return true;
}

/** Why the tree cannot be reset right now, in words for the player, or null if it can. */
export function resetProblem(g: Game): string | null {
  const c = hero(g);
  if (c.skills.length <= 1) return 'Nothing is chosen in the tree yet.';
  const cost = resetCost(c);
  if (g.save.gold < cost) return `A reset costs ${cost.toLocaleString('en-US')} gold. You have ${g.save.gold.toLocaleString('en-US')}.`;
  return null;
}

/**
 * Empty every row of the tree for gold, to choose again. The class's own
 * skill stays. Each reset doubles the price of the next.
 */
export function resetTree(g: Game): boolean {
  if (resetProblem(g)) return false;
  const c = hero(g);
  g.save.gold -= resetCost(c);
  c.treeResets++;
  c.skills = tidySkills(c.classId, c.level, []);
  if (g.run) g.run.bulwark = false;
  clampHp(g);
  return true;
}


/** Why a build cannot be put on right now, in words for the player, or null if it can. */
/** Whether a build swaps a skill chosen in the tree, which only a tree reset allows (the class's own skill is always in, so its row is left out). */
export function needsReset(g: Game, build: Build): boolean {
  const c = hero(g);
  for (let row = 1; row < SKILL_ROWS[c.classId].length; row++) {
    const chosen = chosenIn(c, row);
    if (chosen && chosenIn({ classId: c.classId, skills: build.skills }, row) !== chosen) return true;
  }
  return false;
}

/**
 * Why a build cannot be put on, in words for the player, or null if it can.
 * With `reset`, a build that swaps a chosen skill is allowed if the tree reset
 * it takes can be paid for.
 */
export function buildProblem(g: Game, build: Build, reset = false): string | null {
  const c = hero(g);
  const spent = STAT_IDS.reduce((n, s) => n + build.points[s], 0);
  if (STAT_IDS.some((s) => !Number.isInteger(build.points[s]) || build.points[s] < 0)) return 'Stat points must be whole numbers.';
  if (spent > (c.level - 1) * POINTS_PER_LEVEL) return 'That spends more stat points than you have.';
  for (const id of build.skills) if (!skillKnown(c, id)) return 'One of those skills is not open yet.';
  if (new Set(build.skills.map(rowOf)).size !== build.skills.length) return 'That uses two skills from the same row of the tree.';
  // A row that has a choice in it keeps it, unless the tree is reset.
  const resetting = needsReset(g, build);
  if (resetting && !reset) {
    const row = SKILL_ROWS[c.classId].findIndex((_, i) => i > 0 && chosenIn(c, i) && chosenIn({ classId: c.classId, skills: build.skills }, i) !== chosenIn(c, i));
    return `That changes a skill chosen in the tree (${SKILLS[chosenIn(c, row)!].name}). Reset the tree first.`;
  }
  const resetGold = resetting ? resetCost(c) : 0;
  if (resetting && g.save.gold < resetGold) return `Changing a chosen skill takes a tree reset for ${resetGold.toLocaleString('en-US')} gold. You have ${g.save.gold.toLocaleString('en-US')}.`;
  for (const slot of SLOTS) {
    const wanted = build.equipment[slot];
    if (!wanted || c.equipment[slot]?.id === wanted.id) continue;
    const found = findItem(g, wanted.id);
    if (!found || found.where === 'worn') return `${itemName(wanted)} is no longer yours to wear.`;
    if (itemSlot(found.item) !== slot || !canUse(found.item, c.classId)) return `${itemName(found.item)} cannot be worn there.`;
  }
  return null;
}

/**
 * Put a whole build on at once: stat points, skills and items from the
 * collection. With `reset`, a build that swaps a chosen skill resets the tree
 * first (`resetTree`), for gold.
 */
export function applyBuild(g: Game, build: Build, reset = false): boolean {
  if (buildProblem(g, build, reset)) return false;
  if (reset && needsReset(g, build)) resetTree(g);
  const c = hero(g);
  c.points = { ...build.points };
  c.skills = tidySkills(c.classId, c.level, build.skills);
  if (!uses(c, 'bulwark') && g.run) g.run.bulwark = false;
  if (!uses(c, 'cushion') && g.run) g.run.cushion = false;
  const wanted = SLOTS.map((slot) => build.equipment[slot]).filter((i): i is Item => !!i);
  for (const item of wanted) {
    if (g.save.collection.some((i) => i.id === item.id)) equipItem(g, item.id);
  }
  clampHp(g);
  return true;
}
