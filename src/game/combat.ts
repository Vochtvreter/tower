/**
 * Combat: the climber's hits and the enemies', what a kill brings, poison,
 * burns, stuns and chills, Last Stand, and the tower rules that change a
 * fight (stacking venom, the sea's mending, echoes).
 */

import {
  DROPS,
  MAT_NAME,
  CRIT_MULT,
  ENEMY_HEAVY_CHANCE,
  ENEMY_HEAVY_MULT,
  HIT_SPREAD,
  T_DEAD,
  T_LOOT,
  T_NEXT_ENEMY,
  VENOM_SHARE,
  VENOM_TIME,
  HIT_SIZE,
  blockShare,
  furyOf,
  ENRAGE_AFTER,
  ECHO_DELAY,
  MEND_RATE,
  VENOM_STACKS,
} from './data';
import type { EnemyType, TowerRule } from './data';
import type { Character, Dot, Enemy, Game, HeroStats, Run } from './types';
import { rand, spread } from './random';
import { ranked, skillNumbers, uses } from './skills';
import { boonOf, hero } from './character';
import { earn } from './away';
import { dropMaterials } from './gear';
import { skillCooldown } from './stats';
import { currentRoom, gainXp, healHero, pushAct, pushFx, pushLog, roomCleared, ruleOf, setPhase } from './run';

/** One hit of the climber's on the enemy in front. Returns the damage it did (0 with no enemy). */
export function heroDeals(g: Game, run: Run, stats: HeroStats, mult: number, label: string | null): number {
  const e = run.enemy;
  if (!e) return 0;
  const c = hero(g);
  const n = skillNumbers();
  const crit = rand(g) * 100 < stats.crit;
  const execute = uses(c, 'executioner') && e.hp < e.maxHp * n.executeBelow ? 1 + n.execute : 1;
  const open = e.open > 0 ? 1 + n.rendOpen : 1;
  const raw = stats.power * execute * open * mult * (crit ? CRIT_MULT : 1) * spread(g, HIT_SPREAD);
  const dmg = Math.max(1, Math.round(raw * (1 - blockShare(e.armor, raw))));
  e.hp -= dmg;
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', crit ? 'crit' : label ? 'big' : 'dmg', crit ? `${dmg}!` : `${dmg}`);
  if (label) pushLog(run, `${label} hits ${e.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
  if (uses(c, 'siphon') && n.siphon > 0) healHero(g, run, stats, Math.max(1, Math.round(dmg * n.siphon)));
  if (e.hp <= 0) enemyDies(g, run);
  return dmg;
}

/**
 * Set the enemy burning: damage that lands once a second and ignores armor.
 * A new burn adds what the old one had left and starts the count again.
 */
export function addBurn(run: Run, e: Enemy, total: number, ticks: number) {
  const now = e.burn;
  if (!now) pushFx(run, 'enemy', 'status', 'Burning');
  const left = now ? now.dmg * now.ticks : 0;
  e.burn = { dmg: Math.max(1, Math.round((left + total) / ticks)), ticks, next: now?.next ?? 1 };
}

/**
 * The Beacon's rule: whether the sea is mending an enemy now. It mends one
 * that is hurt, unless it is seared, burning or wounded. The room shows it
 * from this too.
 */
export function seaMends(rule: TowerRule | undefined, e: Enemy): boolean {
  return rule === 'mending' && e.hp < e.maxHp && !e.burn && e.open <= 0 && (e.sear ?? 0) <= 0;
}

/** The sea mends an enemy (`seaMends`). What it regains shows as one number a second. */
function mend(run: Run, e: Enemy, dt: number) {
  const gain = Math.min(e.maxHp - e.hp, e.maxHp * MEND_RATE * (e.boss ? 0.5 : 1) * dt);
  e.hp += gain;
  e.mended = (e.mended ?? 0) + gain;
  if (Math.floor(run.time) !== Math.floor(run.time - dt) && e.mended >= 1) {
    pushFx(run, 'enemy', 'heal', `+${Math.round(e.mended)}`);
    e.mended = 0;
  }
}

/** The enemy in front burns, and its wounds close. Returns true if the burning finished it. */
export function tickEnemy(g: Game, run: Run, dt: number): boolean {
  const e = run.enemy;
  if (!e) return false;
  if (e.open > 0) e.open -= dt;
  if ((e.sear ?? 0) > 0) e.sear! -= dt;
  if (seaMends(ruleOf(run), e)) mend(run, e, dt);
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
 * Stun an enemy for `seconds`. A stun does not land on an enemy already
 * stunned, nor while it steadies after one (`STUN_GUARD`), so no amount of
 * speed holds an enemy still for good. Returns whether the stun took.
 */
export function stunFor(e: Enemy, seconds: number): boolean {
  if (e.stun > 0 || (e.steady ?? 0) > 0) return false;
  e.stun = seconds;
  return true;
}

/** Rend: a Cleave that lands leaves the wound open for `seconds`. */
export function openWound(run: Run, e: Enemy, seconds: number) {
  if (run.enemy !== e || e.hp <= 0) return;
  if (e.open <= 0) pushFx(run, 'enemy', 'status', 'Wounded');
  e.open = Math.max(e.open, seconds);
}

/** Frost Script's chill: a slow, or with Glacial Tomb a freeze (and the slow when the freeze cannot land). `share` is 1, or an echo's part. */
export function chill(c: Character, e: Enemy, share: number) {
  const n = skillNumbers();
  if (uses(c, 'tomb') && stunFor(e, n.tombStun * share)) e.frozen = Math.max(e.frozen, n.tombStun * share);
  else e.slow = Math.max(e.slow, n.frostTime * share);
}

/**
 * Last Stand: once per climb, a blow that would fell the climber leaves them
 * standing instead. Returns true if it did.
 */
export function lastStand(g: Game, run: Run, stats: HeroStats): boolean {
  if (run.lastStand || !uses(hero(g), 'laststand')) return false;
  run.lastStand = true;
  run.hp = Math.round(stats.maxHp * skillNumbers().laststand);
  pushFx(run, 'hero', 'heal', 'Last Stand');
  pushLog(run, `${hero(g).name} refuses to fall. Last Stand!`, 'good');
  return true;
}

function heroFalls(g: Game, run: Run, killer: string) {
  run.hp = 0;
  run.poison = null;
  const progress = g.save.towers[run.towerId];
  progress.lastDeath = { floor: run.floor, room: run.room };
  setPhase(run, 'dead', T_DEAD);
  pushLog(run, `${hero(g).name} falls to ${killer}.`, 'bad');
}

function enemyDies(g: Game, run: Run) {
  const e = run.enemy;
  if (!e) return;
  const room = currentRoom(run);
  const gold = earn(g, Math.round(e.gold * (1 + boonOf(hero(g), 'luck'))));
  run.kills++;
  g.save.gold += gold;
  run.gold += gold;
  run.dying = { id: run.seq++, type: e.type, elite: e.elite, boss: e.boss, at: run.time };
  pushFx(run, 'enemy', 'gold', `+${gold}`);
  const xp = gainXp(g, run, e.xp);
  pushLog(run, `${e.name} falls. +${xp} XP, +${gold} gold.`, 'gold', !e.elite && !e.boss);
  const dropped = Object.entries(dropMaterials(g, run, e.type, e.elite, e.boss));
  if (dropped.length) {
    const text = dropped.map(([m, n]) => (n > 1 ? `${n} ${MAT_NAME[m]}` : MAT_NAME[m])).join(' and ');
    // A common from an ordinary kill is routine; a rare, an elite's or a boss's is news.
    const news = e.elite || e.boss || dropped.some(([m]) => m === DROPS[e.type as EnemyType]?.[1]);
    pushLog(run, `${e.name} drops ${text}.`, news ? 'good' : 'plain', !news);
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

export function enemyHits(g: Game, run: Run, stats: HeroStats) {
  const e = run.enemy;
  if (!e) return;
  const c = hero(g);
  run.enemyAttackSeq++;
  // The hard enrage: past ENRAGE_AFTER every swing hits twice as hard as the last, blocked and dodged ones counted.
  if ((e.age ?? 0) >= ENRAGE_AFTER) {
    e.rage = (e.rage ?? 0) + 1;
    if (e.rage === 1) {
      pushFx(run, 'enemy', 'status', 'Enraged');
      pushLog(run, `${e.name} flies into a rage: every blow hits twice as hard as the last.`, 'bad');
    }
  }
  const n = skillNumbers();
  if (run.bulwark) {
    // A shield that holds more blows stays up, and its cooldown starts once it comes down.
    if ((run.bulwarkHolds ?? 0) > 0) run.bulwarkHolds = (run.bulwarkHolds ?? 0) - 1;
    else {
      run.bulwark = false;
      run.cds.bulwark = skillCooldown(stats, 'bulwark');
    }
    pushAct(run, 'block');
    pushFx(run, 'hero', 'block', 'Bulwark');
    pushLog(run, `Bulwark turns aside ${e.name}'s blow.`);
    echoLater(run, 'bulwark');
    return;
  }
  // Riposte: some blows are parried, softening them and opening the attacker to a counter.
  const parried = uses(c, 'riposte') && rand(g) < n.riposteChance;
  let armor = stats.armor;
  if (uses(c, 'ironwill') && run.hp < stats.maxHp * n.ironwillBelow) armor *= 1 + ranked(stats.ranks, 'ironwill');
  const heavy = rand(g) * 100 < ENEMY_HEAVY_CHANCE;
  // Fury: the longer the fight has lasted, the harder the enemy hits.
  const fury = furyOf((e.age ?? 0) - (e.calmed ?? 0));
  const raw = Math.round(e.power * fury * 2 ** (e.rage ?? 0) * spread(g, HIT_SPREAD) * (heavy ? ENEMY_HEAVY_MULT : 1) * (e.weak > 0 ? 1 - n.warcry : 1) * (parried ? 1 - n.riposteSoften : 1));
  // Armor weighs each hit against the usual one at this depth: small bites are mostly stopped, big slams mostly not.
  // Fury is left out, so armor keeps its grip as a fight drags on.
  const heft = e.heft ?? HIT_SIZE;
  let size = (heft * raw) / fury / (e.scale ?? e.power);
  // Iron Will: the knight's armor holds against big hits.
  if (uses(c, 'ironwill')) size = Math.min(size, heft * ranked(stats.ranks, 'ironwillMaxHit'));
  let taken = Math.max(1, Math.round(raw * (1 - blockShare(armor, size))));
  if (run.glassGuard) {
    run.glassGuard = false;
    taken = Math.max(1, Math.round(taken / 2));
    pushFx(run, 'hero', 'block', 'Glass');
  }
  const blocked = Math.max(0, raw - taken);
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

/** Poison keeps hurting between hits, and can finish a climber after the fight is won. */
export function tickPoison(g: Game, run: Run, stats: HeroStats, dt: number) {
  const p = run.poison;
  if (!p) return;
  const c = hero(g);
  const n = skillNumbers();
  const will = uses(c, 'ironwill') ? 1 - n.ironwillVenom : 1;
  const warded = uses(c, 'ward') ? 1 - n.wardVenom : 1;
  let hurt = p.dps * will * warded * dt;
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
  p.time -= dt;
  if (p.stacks) {
    // Each stacked poison runs its own course.
    for (const x of p.stacks) x.time -= dt;
    p.stacks = p.stacks.filter((x) => x.time > 0);
    p.dps = p.stacks.reduce((t, x) => t + x.dps, 0);
    p.time = p.stacks.length ? Math.max(...p.stacks.map((x) => x.time)) : 0;
  }
  if (run.hp <= 0 && !lastStand(g, run, stats)) {
    run.lastHit = { enemy: `${p.from}'s venom`, enemyType: p.fromType, damage: Math.round(p.dps), blocked: 0 };
    heroFalls(g, run, `${p.from}'s venom`);
  } else if (p.time <= 0) run.poison = null;
}

/** The Needle's rule: a skill that fired echoes a moment later. */
export function echoLater(run: Run, skill: string) {
  if (ruleOf(run) !== 'echoes') return;
  (run.echoes ??= []).push({ skill, at: run.time + ECHO_DELAY });
}
