import {
  BACKPACK_SIZE,
  CLASSES,
  ENEMIES,
  FLOOR_GOLD_BASE,
  FLOOR_GOLD_GROWTH,
  FLOOR_HP_BASE,
  FLOOR_HP_GROWTH,
  FLOOR_POWER_BASE,
  FLOOR_POWER_GROWTH,
  FLOOR_XP_BASE,
  FLOOR_XP_GROWTH,
  ITEM_BASES,
  POINTS_PER_LEVEL,
  POINT_VALUE,
  RARITY_MULT,
  ROOM_HEAL,
  SKILLS,
  TOWERS,
  T_CLIMB,
  T_DEAD,
  T_INTRO,
  T_LOOT,
  T_NEXT_ENEMY,
  T_VICTORY,
  T_WALK,
  blockShare,
  classSkills,
  floorEnemyPool,
  skillSlots,
  xpToNext,
} from './data';
import type {
  Character,
  ClassId,
  Enemy,
  FxKind,
  Game,
  HeroStats,
  Item,
  LogLine,
  Rarity,
  Run,
  Save,
  Slot,
  StatId,
} from './types';
import { SLOTS, STAT_IDS } from './types';

/* ------------------------------------------------------------------ */
/* Random numbers (deterministic from save.seed)                       */
/* ------------------------------------------------------------------ */

function rand(g: Game): number {
  g.save.seed = (g.save.seed + 0x6d2b79f5) >>> 0;
  let t = g.save.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pick<T>(g: Game, list: T[]): T {
  return list[Math.floor(rand(g) * list.length)];
}

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

export function itemStats(item: Item): Partial<Record<StatId, number>> {
  const base = ITEM_BASES[item.base];
  const mult = RARITY_MULT[item.rarity];
  const out: Partial<Record<StatId, number>> = {};
  for (const stat of STAT_IDS) {
    const s = base.stats[stat];
    if (!s) continue;
    const v = (s[0] + s[1] * item.level) * mult;
    out[stat] = stat === 'speed' ? Math.round(v * 100) / 100 : Math.round(v);
  }
  return out;
}

export function itemName(item: Item): string {
  return ITEM_BASES[item.base].names[item.rarity];
}

export function itemSlot(item: Item): Slot {
  return ITEM_BASES[item.base].slot;
}

export function canUse(item: Item, classId: ClassId): boolean {
  const c = ITEM_BASES[item.base].classId;
  return c === null || c === classId;
}

export function sellValue(item: Item): number {
  return Math.round((4 + 3 * item.level) * RARITY_MULT[item.rarity]);
}

export function upgradeCost(item: Item): number {
  return Math.round(18 * Math.pow(item.level + 1, 1.7));
}

function makeItem(g: Game, base: string, rarity: Rarity, level: number): Item {
  return { id: g.save.nextItemId++, base, rarity, level: Math.max(1, level) };
}

function rollItem(g: Game, floor: number, quality: 'normal' | 'good' | 'best'): Item {
  const classId = g.save.classId ?? 'knight';
  const own = Object.values(ITEM_BASES).filter((b) => b.classId === classId || b.classId === null);
  const other = Object.values(ITEM_BASES).filter((b) => b.classId !== null && b.classId !== classId);
  const base = rand(g) < 0.85 ? pick(g, own) : pick(g, other);
  const r = rand(g);
  let rarity: Rarity = 'common';
  if (quality === 'best') rarity = 'rare';
  else if (quality === 'good') rarity = r < 0.25 ? 'rare' : r < 0.75 ? 'uncommon' : 'common';
  else rarity = r < 0.07 ? 'rare' : r < 0.32 ? 'uncommon' : 'common';
  const drift = rand(g) < 0.3 ? 1 : rand(g) < 0.3 ? -1 : 0;
  return makeItem(g, base.id, rarity, floor + drift);
}

/* ------------------------------------------------------------------ */
/* Characters and saves                                                */
/* ------------------------------------------------------------------ */

export function heroStats(c: Character): HeroStats {
  const cls = CLASSES[c.classId];
  const lv = c.level - 1;
  let health = cls.base.health + cls.perLevel.health * lv + c.points.health * POINT_VALUE.health;
  let armor = cls.base.armor + c.points.armor * POINT_VALUE.armor;
  let power = cls.base.power + cls.perLevel.power * lv + c.points.power * POINT_VALUE.power;
  let speed = cls.base.speed + c.points.speed * POINT_VALUE.speed;
  for (const slot of SLOTS) {
    const item = c.equipment[slot];
    if (!item) continue;
    const s = itemStats(item);
    health += s.health ?? 0;
    armor += s.armor ?? 0;
    power += s.power ?? 0;
    speed += s.speed ?? 0;
  }
  return {
    maxHp: Math.round(health),
    armor: Math.round(armor),
    power: Math.round(power * 10) / 10,
    speed: Math.round(speed * 100) / 100,
  };
}

export function unspentPoints(c: Character): number {
  const spent = STAT_IDS.reduce((n, s) => n + c.points[s], 0);
  return (c.level - 1) * POINTS_PER_LEVEL - spent;
}

function newCharacter(classId: ClassId, save: Save): Character {
  const cls = CLASSES[classId];
  const equipment: Partial<Record<Slot, Item>> = {};
  for (const slot of SLOTS) {
    const base = cls.starter[slot];
    if (base) equipment[slot] = { id: save.nextItemId++, base, rarity: 'common', level: 1 };
  }
  return {
    classId,
    name: cls.heroName,
    level: 1,
    xp: 0,
    points: { health: 0, armor: 0, power: 0, speed: 0 },
    skills: [classSkills(classId)[0].id],
    equipment,
  };
}

export function newSave(seed = 12345): Save {
  const save: Save = {
    version: 1,
    classId: null,
    chars: {} as Record<ClassId, Character>,
    gold: 0,
    backpack: [],
    nextItemId: 1,
    runCount: 0,
    towers: { crooked: { best: 0, cleared: false, lastDeath: null } },
    speed: 1,
    seed: seed >>> 0,
  };
  save.chars.knight = newCharacter('knight', save);
  save.chars.spellwright = newCharacter('spellwright', save);
  return save;
}

export function newGame(seed?: number): Game {
  return { save: newSave(seed), run: null };
}

export function hero(g: Game): Character {
  return g.save.chars[g.save.classId ?? 'knight'];
}

/* ------------------------------------------------------------------ */
/* Run helpers                                                         */
/* ------------------------------------------------------------------ */

function pushLog(run: Run, text: string, tone: LogLine['tone'] = 'plain') {
  run.log.push({ id: run.seq++, text, tone });
  if (run.log.length > 40) run.log.splice(0, run.log.length - 40);
}

function pushFx(run: Run, target: 'hero' | 'enemy', kind: FxKind, text: string) {
  run.fx.push({ id: run.seq++, target, kind, text, at: run.time });
  if (run.fx.length > 12) run.fx.splice(0, run.fx.length - 12);
}

export function currentRoom(run: Run) {
  return TOWERS[run.towerId].floors[run.floor].rooms[run.room];
}

function spawnEnemy(g: Game, floor: number, type: string, elite: boolean): Enemy {
  const def = ENEMIES[type];
  const boss = type === 'warden';
  const hpBase = FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, floor - 1);
  const powBase = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, floor - 1);
  const maxHp = Math.round(hpBase * def.hp * (elite ? 2.6 : 1));
  const xp = FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, floor - 1) * def.xp * (elite ? 3 : 1);
  const gold = FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, floor - 1) * (0.8 + rand(g) * 0.4) * (elite ? 4 : boss ? 15 : 1);
  return {
    type,
    name: elite ? `Elite ${def.name}` : def.name,
    elite,
    boss,
    hp: maxHp,
    maxHp,
    power: powBase * def.power * (elite ? 1.35 : 1),
    armor: Math.round(def.armor[0] + def.armor[1] * floor),
    interval: def.interval,
    timer: def.interval * (0.6 + rand(g) * 0.4),
    stun: 0,
    slow: 0,
    xp: Math.max(1, Math.round(xp)),
    gold: Math.max(1, Math.round(gold)),
  };
}

function spawnRoom(g: Game, run: Run): Enemy[] {
  const floor = run.floor + 1;
  const room = currentRoom(run);
  const pool = floorEnemyPool(floor);
  const normal = () => spawnEnemy(g, floor, pick(g, pool), false);
  switch (room.type) {
    case 'gate':
      return [];
    case 'corridor':
      return [normal()];
    case 'combat':
      return rand(g) < 0.45 ? [normal(), normal(), normal()] : [normal(), normal()];
    case 'treasure':
      return [normal(), normal()];
    case 'elite':
      return [normal(), spawnEnemy(g, floor, pick(g, pool), true)];
    case 'boss':
      return [spawnEnemy(g, floor, 'warden', false)];
  }
}

function freshRun(g: Game, towerId: string): Run {
  const stats = heroStats(hero(g));
  return {
    towerId,
    floor: 0,
    room: 0,
    phase: 'intro',
    timer: T_INTRO,
    phaseDuration: T_INTRO,
    hp: stats.maxHp,
    ward: 0,
    swing: 0,
    hits: 0,
    cds: {},
    bulwark: false,
    enemy: null,
    queue: [],
    roomTotal: 0,
    roomIndex: 0,
    time: 0,
    kills: 0,
    gold: 0,
    xp: 0,
    loot: [],
    log: [],
    fx: [],
    seq: 1,
    lastHit: null,
    heroAttackSeq: 0,
    heroHurtSeq: 0,
    enemyAttackSeq: 0,
    enemyHurtSeq: 0,
    leveledAt: -10,
  };
}

/** Start a new climb from the gate. */
export function startRun(g: Game, towerId = 'crooked') {
  if (!g.save.classId) return;
  g.save.runCount++;
  const progress = g.save.towers[towerId];
  progress.best = Math.max(progress.best, 1);
  g.run = freshRun(g, towerId);
  pushLog(g.run, `${hero(g).name} steps through the gate.`);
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
  if (enemies.length === 0) {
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
  pushLog(run, `Floor ${run.floor + 1} · ${room.name}.`);
}

function roomCleared(g: Game, run: Run, heal: boolean) {
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  if (heal) {
    const stats = heroStats(hero(g));
    const amount = Math.round(stats.maxHp * ROOM_HEAL);
    run.hp = Math.min(stats.maxHp, run.hp + amount);
  }
  run.enemy = null;
  if (run.room < floor.rooms.length - 1) setPhase(run, 'walk', T_WALK);
  else if (run.floor < tower.floors.length - 1) setPhase(run, 'climb', T_CLIMB);
  else {
    g.save.towers[run.towerId].cleared = true;
    g.save.towers[run.towerId].best = tower.floors.length;
    setPhase(run, 'victory', T_VICTORY);
    pushLog(run, `${tower.name} is cleared!`, 'gold');
  }
}

function addLoot(g: Game, run: Run, item: Item) {
  run.loot.push(item);
  if (g.save.backpack.length < BACKPACK_SIZE) {
    g.save.backpack.push(item);
    pushLog(run, `Found ${itemName(item)}.`, 'good');
  } else {
    const value = sellValue(item);
    g.save.gold += value;
    run.gold += value;
    pushLog(run, `Backpack full. Sold ${itemName(item)} for ${value} gold.`, 'gold');
  }
}

function gainXp(g: Game, run: Run, amount: number) {
  const c = hero(g);
  c.xp += amount;
  run.xp += amount;
  while (c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level);
    const before = heroStats(c).maxHp;
    c.level++;
    run.hp += heroStats(c).maxHp - before;
    run.leveledAt = run.time;
    pushLog(run, `Level ${c.level}! ${POINTS_PER_LEVEL} stat points to spend.`, 'good');
    pushFx(run, 'hero', 'heal', 'Level up');
    for (const skill of classSkills(c.classId)) {
      if (skill.unlock === c.level) pushLog(run, `New skill: ${skill.name}.`, 'good');
      if (skill.unlock <= c.level && !c.skills.includes(skill.id) && c.skills.length < skillSlots(c.level)) {
        c.skills.push(skill.id);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Combat                                                              */
/* ------------------------------------------------------------------ */

function heroDeals(g: Game, run: Run, stats: HeroStats, mult: number, label: string | null) {
  const e = run.enemy;
  if (!e) return;
  const c = hero(g);
  const raw = stats.power * mult * (0.9 + rand(g) * 0.2);
  const dmg = Math.max(1, Math.round(raw * (1 - blockShare(e.armor))));
  e.hp -= dmg;
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', label ? 'big' : 'dmg', `-${dmg}`);
  if (label) pushLog(run, `${label} hits ${e.name} for ${dmg}.`);
  if (c.skills.includes('siphon')) {
    const heal = Math.max(1, Math.round(dmg * 0.07));
    run.hp = Math.min(stats.maxHp, run.hp + heal);
  }
  if (e.hp <= 0) enemyDies(g, run);
}

function enemyDies(g: Game, run: Run) {
  const e = run.enemy;
  if (!e) return;
  const room = currentRoom(run);
  const floor = run.floor + 1;
  run.kills++;
  g.save.gold += e.gold;
  run.gold += e.gold;
  pushLog(run, `${e.name} falls. +${e.xp} XP, +${e.gold} gold.`, 'gold');
  gainXp(g, run, e.xp);
  if (e.boss) addLoot(g, run, rollItem(g, floor, 'best'));
  else if (e.elite) addLoot(g, run, rollItem(g, floor, 'good'));
  else if (rand(g) < 0.07) addLoot(g, run, rollItem(g, floor, 'normal'));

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
  if (run.bulwark) {
    run.bulwark = false;
    run.cds.bulwark = SKILLS.bulwark.cooldown ?? 10;
    pushFx(run, 'hero', 'block', 'Bulwark');
    pushLog(run, `Bulwark turns aside ${e.name}'s blow.`);
    return;
  }
  let armor = stats.armor;
  if (c.skills.includes('ironwill') && run.hp < stats.maxHp * 0.5) armor *= 1.4;
  const raw = Math.round(e.power * (0.9 + rand(g) * 0.2));
  let taken = Math.max(1, Math.round(raw * (1 - blockShare(armor))));
  const blocked = Math.max(0, raw - taken);
  if (run.ward > 0) {
    const absorbed = Math.min(run.ward, taken);
    run.ward -= absorbed;
    taken -= absorbed;
    if (taken === 0) {
      pushFx(run, 'hero', 'ward', 'Warded');
      return;
    }
  }
  run.hp -= taken;
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked };
  pushFx(run, 'hero', 'hurt', `-${taken}`);
  if (blocked > 0) pushFx(run, 'hero', 'block', `Blocked ${blocked}`);
  if (run.hp <= 0) {
    run.hp = 0;
    const progress = g.save.towers[run.towerId];
    progress.lastDeath = { floor: run.floor, room: run.room };
    progress.best = Math.max(progress.best, run.floor + 1);
    setPhase(run, 'dead', T_DEAD);
    pushLog(run, `${c.name} falls to ${e.name}.`, 'bad');
  }
}

function fireSkills(g: Game, run: Run, stats: HeroStats, dt: number) {
  const c = hero(g);
  for (const id of c.skills) {
    const skill = SKILLS[id];
    if (skill.kind !== 'cooldown') continue;
    const cd = Math.max(0, (run.cds[id] ?? skill.cooldown! * 0.5) - dt);
    run.cds[id] = cd;
    if (cd > 0 || !run.enemy) continue;
    switch (id) {
      case 'bash':
        run.cds[id] = skill.cooldown!;
        run.enemy.stun = 1.5;
        run.heroAttackSeq++;
        heroDeals(g, run, stats, 1, 'Shield Bash');
        break;
      case 'ember':
        run.cds[id] = skill.cooldown!;
        run.heroAttackSeq++;
        heroDeals(g, run, stats, 1.8, 'Ember Glyph');
        break;
      case 'frost':
        run.cds[id] = skill.cooldown!;
        run.enemy.slow = 4;
        run.heroAttackSeq++;
        heroDeals(g, run, stats, 1.2, 'Frost Script');
        break;
      case 'ward':
        if (run.ward <= 0) {
          run.cds[id] = skill.cooldown!;
          run.ward = Math.round(stats.maxHp * 0.1);
          pushFx(run, 'hero', 'ward', 'Ward');
        }
        break;
      case 'secondwind':
        if (run.hp < stats.maxHp * 0.35) {
          run.cds[id] = skill.cooldown!;
          const heal = Math.round(stats.maxHp * 0.3);
          run.hp = Math.min(stats.maxHp, run.hp + heal);
          pushFx(run, 'hero', 'heal', `+${heal}`);
          pushLog(run, `Second Wind restores ${heal} health.`, 'good');
        }
        break;
      case 'bulwark':
        run.bulwark = true;
        break;
    }
  }
}

function stepFight(g: Game, run: Run, dt: number) {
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
  const stats = heroStats(c);

  fireSkills(g, run, stats, dt);
  if (run.phase !== 'fight' || !run.enemy) return;

  run.swing += dt * stats.speed;
  while (run.swing >= 1 && run.enemy && run.phase === 'fight') {
    run.swing -= 1;
    run.hits++;
    run.heroAttackSeq++;
    let mult = 1;
    let label: string | null = null;
    if (c.skills.includes('cleave') && run.hits % SKILLS.cleave.nth! === 0) {
      mult = 2.2;
      label = 'Cleave';
    }
    heroDeals(g, run, stats, mult, label);
    if (run.enemy && c.skills.includes('storm') && run.hits % SKILLS.storm.nth! === 0) {
      heroDeals(g, run, stats, 1.2, 'Storm Canto');
    }
  }
  if (run.phase !== 'fight' || !run.enemy) return;

  const e: Enemy = run.enemy;
  if (e.slow > 0) e.slow -= dt;
  if (e.stun > 0) {
    e.stun -= dt;
    return;
  }
  e.timer -= dt * (e.slow > 0 ? 0.6 : 1);
  if (e.timer <= 0) {
    e.timer += e.interval;
    enemyHits(g, run, stats);
  }
}

/** Advance the simulation by dt seconds (use small fixed steps). */
export function step(g: Game, dt: number) {
  const run = g.run;
  if (!run) return;
  if (run.phase !== 'dead' && run.phase !== 'victory') run.time += dt;
  if (run.fx.length && run.time - run.fx[0].at > 1.3) run.fx = run.fx.filter((f) => run.time - f.at <= 1.3);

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
        const progress = g.save.towers[run.towerId];
        progress.best = Math.max(progress.best, run.floor + 1);
        enterRoom(g, run);
      }
      break;
    case 'fight':
      stepFight(g, run, dt);
      break;
    case 'loot':
      run.timer -= dt;
      if (run.timer <= 0) {
        const bonus = Math.round(FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, run.floor) * 6);
        g.save.gold += bonus;
        run.gold += bonus;
        pushLog(run, `The chest holds ${bonus} gold.`, 'gold');
        addLoot(g, run, rollItem(g, run.floor + 1, 'good'));
        roomCleared(g, run, true);
      }
      break;
    case 'dead':
    case 'victory':
      run.timer -= dt;
      if (run.timer <= 0) startRun(g, run.towerId);
      break;
  }
}

/* ------------------------------------------------------------------ */
/* Player actions                                                      */
/* ------------------------------------------------------------------ */

function clampHp(g: Game) {
  if (!g.run) return;
  const max = heroStats(hero(g)).maxHp;
  g.run.hp = Math.min(g.run.hp, max);
  if (g.run.phase === 'intro') g.run.hp = max;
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

export function equipItem(g: Game, itemId: number): boolean {
  const c = hero(g);
  const index = g.save.backpack.findIndex((i) => i.id === itemId);
  if (index < 0) return false;
  const item = g.save.backpack[index];
  if (!canUse(item, c.classId)) return false;
  const slot = itemSlot(item);
  const old = c.equipment[slot];
  if (old) g.save.backpack[index] = old;
  else g.save.backpack.splice(index, 1);
  c.equipment[slot] = item;
  clampHp(g);
  return true;
}

export function unequipSlot(g: Game, slot: Slot): boolean {
  const c = hero(g);
  const item = c.equipment[slot];
  if (!item || g.save.backpack.length >= BACKPACK_SIZE) return false;
  delete c.equipment[slot];
  g.save.backpack.push(item);
  clampHp(g);
  return true;
}

export function sellItem(g: Game, itemId: number): boolean {
  const index = g.save.backpack.findIndex((i) => i.id === itemId);
  if (index < 0) return false;
  g.save.gold += sellValue(g.save.backpack[index]);
  g.save.backpack.splice(index, 1);
  return true;
}

export function findItem(g: Game, itemId: number): { item: Item; equipped: boolean } | null {
  const c = hero(g);
  for (const slot of SLOTS) {
    const item = c.equipment[slot];
    if (item && item.id === itemId) return { item, equipped: true };
  }
  const item = g.save.backpack.find((i) => i.id === itemId);
  return item ? { item, equipped: false } : null;
}

export function upgradeItem(g: Game, itemId: number): boolean {
  const found = findItem(g, itemId);
  if (!found) return false;
  const cost = upgradeCost(found.item);
  if (g.save.gold < cost) return false;
  g.save.gold -= cost;
  found.item.level++;
  return true;
}

export function toggleSkill(g: Game, skillId: string): boolean {
  const c = hero(g);
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId) return false;
  const at = c.skills.indexOf(skillId);
  if (at >= 0) {
    c.skills.splice(at, 1);
    if (skillId === 'bulwark' && g.run) g.run.bulwark = false;
    return true;
  }
  if (skill.unlock > c.level || c.skills.length >= skillSlots(c.level)) return false;
  c.skills.push(skillId);
  return true;
}
