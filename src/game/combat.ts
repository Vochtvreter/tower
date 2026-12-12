/**
 * Combat: the climber's hits and the enemies', what a kill brings, poison,
 * burns, stuns and chills, Last Stand, and the tower rules that change a
 * fight (stacking venom, the sea's mending, echoes).
 */

import {
  MAT_NAME,
  STONES,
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
  RAGE_BREAKS,
  ECHO_DELAY,
  MEND_RATE,
  VENOM_STACKS,
  FINAL_ECHO,
  FINAL_ENRAGE,
  FINAL_FURY,
  FINAL_MEND,
  FINAL_PHASES,
  FINAL_STACKS,
  FINAL_TIMEOUT,
  FINAL_VENOM,
  FINAL_WEIGH,
  TOLL_SHOCK,
  TOLL_POWER,
  TOLL_STUN,
  TROPHIES,
  STUN_GUARD,
} from './data';
import type { TowerRule } from './data';
import type { Character, Dot, Enemy, Game, HeroStats, Run } from './types';
import { rand, spread } from './random';
import { ranked, skillNumbers, uses } from './skills';
import { boonOf, hero } from './character';
import { earn, keep } from './away';
import { dropMaterials, dropsOf } from './gear';
import { bleedSeconds, dropStone, gainSoul, pactPowers, stonePowers } from './pentagram';
import { hasKeystone, perkVs } from './perks';
import type { PerkEdge } from './perks';
import { skillCooldown } from './stats';
import { currentRoom, gainXp, healHero, pushAct, pushFx, pushLog, roomCleared, ruleOf, setPhase, statsAt } from './run';

/** Share of the climber's damage that bites: all of it, but against the final boss in a phase whose keystone they lack (`guard` in `FINAL_PHASES`). */
function guardOf(c: Character, e: Enemy): number {
  if (!e.final) return 1;
  const phase = e.phase ?? 1;
  return hasKeystone(c, phase) ? 1 : (FINAL_PHASES[phase - 1]?.guard ?? 1);
}

/** Whether the Demon Hunter's holy work bites deeper on an enemy: the moon-touched and the tainted. */
export function unholy(e: Enemy): boolean {
  return !!(e.moon || e.tainted);
}

/** One hit of the climber's on the enemy in front. Returns the damage it did (0 with no enemy). `sure` makes it a crit (Heartseeker on an elite or a boss). */
export function heroDeals(g: Game, run: Run, stats: HeroStats, mult: number, label: string | null, sure = false): number {
  const e = run.enemy;
  if (!e) return 0;
  const c = hero(g);
  const n = skillNumbers();
  const { dmg: struck, crit } = strike(g, stats, e, mult, sure);
  let dmg = struck;
  // The Gravestone: what is left under its line after the blow is cut down (a boss's line is half as high; never the final boss).
  const grave = e.final ? 0 : stonePowers(c).grave * (e.boss ? 0.5 : 1);
  if (grave > 0 && e.hp - dmg > 0 && e.hp - dmg < e.maxHp * grave) {
    dmg = Math.ceil(e.hp);
    pushFx(run, 'enemy', 'big', 'Reaped');
  }
  e.hp -= dmg;
  // Bloodthorn: the blow bleeds on.
  const thorn = pactPowers(c).bloodthorn;
  if (thorn > 0 && e.hp > 0) addBurn(run, e, dmg * thorn, 3);
  if (e.final) notePhase(g, run, e);
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', crit ? 'crit' : label ? 'big' : 'dmg', crit ? `${dmg}!` : `${dmg}`);
  // The figure before the name, so a line cut short in the feed keeps it (R2 ux T4).
  if (label) pushLog(run, `${label} ${dmg}${crit ? ' crit' : ''} · ${e.name}`);
  if (uses(c, 'siphon') && n.siphon > 0) healHero(g, run, stats, Math.max(1, Math.round(dmg * n.siphon)));
  // Blood Tithe: the hunter's hits heal, more on the moon-touched and the tainted.
  if (uses(c, 'tithe')) healHero(g, run, stats, Math.max(1, Math.round(dmg * (unholy(e) ? n.titheHoly : n.tithe))));
  if (e.hp <= 0) enemyDies(g, run);
  return dmg;
}

/** Last Rites: the enemy in front falls at once, to a blessed bolt. Returns what it had left. */
export function lastRites(g: Game, run: Run): number {
  const e = run.enemy;
  if (!e) return 0;
  const left = Math.max(1, Math.ceil(e.hp));
  e.hp = 0;
  run.enemyHurtSeq++;
  pushFx(run, 'enemy', 'big', `${left}`);
  pushFx(run, 'enemy', 'status', 'Last Rites');
  pushLog(run, `Last Rites ${left} · ${e.name}`);
  enemyDies(g, run);
  return left;
}

/** What one hit of the climber's does to an enemy: its damage, and whether it was a crit (always with `sure`). Sears it if the Hunt's perks do. */
function strike(g: Game, stats: HeroStats, e: Enemy, mult: number, sure = false): { dmg: number; crit: boolean } {
  const c = hero(g);
  const n = skillNumbers();
  const crit = rand(g) * 100 < stats.crit || sure;
  const execute = uses(c, 'executioner') && e.hp < e.maxHp * n.executeBelow ? 1 + n.execute : 1;
  const open = e.open > 0 ? 1 + n.rendOpen : 1;
  // The Hunt's perks count against the tainted, and only them (`NO_EDGE` changes nothing).
  const edge = perkVs(c, e);
  // The final boss's Weighing finds the climber's blows wanting, more with each blow it strikes, by as much of it as still counts (`tip`; none with Unweighed).
  const wanting = e.final && FINAL_PHASES[(e.phase ?? 1) - 1]?.id === 'weighing' ? Math.max(0, 1 - FINAL_WEIGH * (e.press ?? 0) * edge.tip) : 1;
  const raw = stats.power * execute * open * mult * (crit ? edge.crit || CRIT_MULT : 1) * spread(g, HIT_SPREAD) * edge.dmg * wanting * soulOf(g.run, stonePowers(c)) * pactEdge(g.run, c, e);
  const dmg = Math.max(1, Math.round(raw * (1 - blockShare(e.armor * (1 - edge.sunder), raw)) * guardOf(c, e)));
  if (edge.sear > 0) e.sear = Math.max(e.sear ?? 0, edge.sear);
  return { dmg, crit };
}

/**
 * A move that reaches past the enemy in front (blood-moon.md, B9): a hit at `mult` on each of the first `count` of
 * the pack behind it (all of them by default), nearest first. Cleave sweeps, Ember Glyph's ring burns, Meteor Verse
 * splashes and Storm Canto chains once. Nothing floats over them (their health bars show it) and nothing heals the
 * climber. Returns the damage done.
 */
export function sweep(g: Game, run: Run, stats: HeroStats, mult: number, count = Infinity): number {
  if (!run.pack?.length || mult <= 0) return 0;
  let total = 0;
  for (const e of run.pack.slice(0, count)) {
    const { dmg } = strike(g, stats, e, mult);
    e.hp -= dmg;
    e.hurts = (e.hurts ?? 0) + 1;
    total += dmg;
    if (e.hp <= 0) enemyDies(g, run, e);
  }
  return total;
}

/**
 * The pack behind the enemy in front, for one tick: each burns and mends, its stun, slow and wounds wear off, and it
 * strikes on its own timer (`enemyHits`), as the one in front does in `step`. Returns true if the climb's fight ended.
 */
export function stepPack(g: Game, run: Run, stats: HeroStats, dt: number): boolean {
  const slowed = 1 - skillNumbers().frostSlow;
  for (const e of [...(run.pack ?? [])]) {
    if (run.phase !== 'fight') return true;
    if (!run.pack?.includes(e)) continue;
    if (tickEnemy(g, run, dt, e)) continue;
    e.age = (e.age ?? 0) + dt;
    if (e.slow > 0) e.slow -= dt;
    if (e.weak > 0) e.weak -= dt;
    if (e.frozen > 0) e.frozen -= dt;
    if ((e.steady ?? 0) > 0) e.steady! -= dt;
    if (e.stun > 0) {
      e.stun -= dt;
      if (e.stun <= 0) e.steady = STUN_GUARD;
      continue;
    }
    e.timer -= dt * (e.slow > 0 ? slowed : 1) * (1 - pactPowers(hero(g)).snare);
    if (e.timer <= 0) {
      e.timer += e.interval;
      enemyHits(g, run, stats, e);
    }
  }
  return run.phase !== 'fight' || !run.enemy;
}

/**
 * Set the enemy burning: damage that lands once a second and ignores armor.
 * A new burn adds what the old one had left and starts the count again.
 */
export function addBurn(run: Run, e: Enemy, total: number, ticks: number) {
  const now = e.burn;
  if (!now && e === run.enemy) pushFx(run, 'enemy', 'status', 'Burning');
  const left = now ? now.dmg * now.ticks : 0;
  e.burn = { dmg: Math.max(1, Math.round((left + total) / ticks)), ticks, next: now?.next ?? 1 };
}

/**
 * The Beacon's rule: whether the sea is mending an enemy now. It mends one
 * that is hurt, unless it is seared, burning or wounded. The room shows it
 * from this too.
 */
export function seaMends(rule: TowerRule | undefined, e: Enemy): boolean {
  if (rule !== 'mending' || e.hp >= e.maxHp || (e.sear ?? 0) > 0) return false;
  // The final boss's Tide is not held off by a burn or a wound: only a sear stops it, and only Rending Light's (Ember Glyph does not sear it: `moves.ts`).
  return e.final ? true : !e.burn && e.open <= 0;
}

/**
 * The final boss's phases (docs/specs/final-boss.md, F11): each lasts an even
 * share of its health, and a phase once reached is not left again (its
 * mending cannot turn the fight back). Notes the furthest the attempt got.
 */
function notePhase(g: Game, run: Run, e: Enemy) {
  const share = 1 - Math.max(0, e.hp) / e.maxHp;
  run.finalShare = Math.max(run.finalShare ?? 0, share);
  const count = FINAL_PHASES.length;
  const phase = Math.min(count, Math.floor(share * count) + 1);
  if (phase <= (e.phase ?? 1)) {
    run.finalPhase = e.phase ?? 1;
    return;
  }
  e.phase = phase;
  e.press = 0;
  run.finalPhase = phase;
  const now = FINAL_PHASES[phase - 1];
  // Venom is the Fangs' rule turned on the climber: its blows are venomous while the phase lasts.
  e.venom = now.rule === 'stacking';
  pushFx(run, 'enemy', 'status', now.name);
  pushLog(run, `Phase ${phase}: ${now.name}.`, 'bad');
  // The Weighing tips health too: what is over the new most is lost.
  run.hp = Math.min(run.hp, statsAt(g).maxHp);
}

/** The sea mends an enemy (`seaMends`). What it regains shows as one number a second. */
function mend(run: Run, e: Enemy, dt: number) {
  const front = e === run.enemy;
  // The final boss's Tide rises with every blow it strikes, and never carries it back out of the phase.
  const top = e.final ? e.maxHp * (1 - ((e.phase ?? 1) - 1) / FINAL_PHASES.length) : e.maxHp;
  const gain = Math.max(0, Math.min(top - e.hp, e.maxHp * (e.final ? FINAL_MEND * (e.press ?? 0) : MEND_RATE * (e.boss ? 0.5 : 1)) * dt));
  e.hp += gain;
  e.mended = (e.mended ?? 0) + gain;
  if (Math.floor(run.time) !== Math.floor(run.time - dt) && e.mended >= 1) {
    if (front) pushFx(run, 'enemy', 'heal', `+${Math.round(e.mended)}`);
    e.mended = 0;
  }
}

/** An enemy (the one in front unless named) burns, and its wounds close. Returns true if the burning finished it. */
export function tickEnemy(g: Game, run: Run, dt: number, e: Enemy | null = run.enemy): boolean {
  if (!e) return false;
  const front = e === run.enemy;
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
    if (front) pushFx(run, 'enemy', 'burn', `${burn.dmg}`);
    if (e.final) notePhase(g, run, e);
    if (e.hp <= 0) {
      enemyDies(g, run, e);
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

/**
 * Last Vigil (the Hunt): once a room, a blow from the tainted that would fell
 * the climber leaves them at 1 health, and no blow lands for a moment.
 */
function lastVigil(g: Game, run: Run, e: Enemy): boolean {
  const seconds = perkVs(hero(g), e).vigil;
  if (run.vigil || seconds <= 0) return false;
  run.vigil = true;
  run.hp = 1;
  run.safe = seconds;
  pushFx(run, 'hero', 'ward', 'Last Vigil');
  pushLog(run, `${hero(g).name} holds on. Last Vigil!`, 'good');
  return true;
}

function heroFalls(g: Game, run: Run, killer: string) {
  run.hp = 0;
  run.poison = null;
  const progress = hero(g).towers[run.towerId];
  progress.lastDeath = { floor: run.floor, room: run.room };
  setPhase(run, 'dead', T_DEAD);
  pushLog(run, `${hero(g).name} falls to ${killer}.`, 'bad');
}

function enemyDies(g: Game, run: Run, e: Enemy | null = run.enemy) {
  if (!e) return;
  const front = e === run.enemy;
  const room = currentRoom(run);
  if (e.final) {
    // The final boss pays and drops nothing (F5): the win is the reward.
    run.kills++;
    run.finalShare = 1;
    run.dying = { id: run.seq++, type: e.type, elite: e.elite, boss: e.boss, at: run.time };
    run.enemy = null;
    roomCleared(g, run, true);
    return;
  }
  const gold = earn(g, Math.round(e.gold * (1 + boonOf(hero(g), 'luck'))));
  run.kills++;
  hero(g).gold += gold;
  run.gold += gold;
  const slot = front ? 0 : 1 + (run.pack?.indexOf(e) ?? 0);
  run.dying = { id: run.seq++, type: e.type, elite: e.elite, boss: e.boss, at: run.time, ...(slot ? { slot } : {}) };
  if (front) pushFx(run, 'enemy', 'gold', `+${gold}`);
  const xp = gainXp(g, run, e.xp);
  pushLog(run, `+${xp} XP, +${gold} gold · ${e.name} falls`, 'gold', !e.elite && !e.boss);
  const dropped = Object.entries(dropMaterials(g, run, e.type, e.elite, e.boss, e.part));
  if (dropped.length) {
    const text = dropped.map(([m, n]) => (n > 1 ? `${n} ${MAT_NAME[m]}` : MAT_NAME[m])).join(' and ');
    // A common from an ordinary kill is routine; a rare, an elite's or a boss's is news.
    const news = e.elite || e.boss || dropped.some(([m]) => m === dropsOf(run.towerId, e.type)[1]);
    pushLog(run, `Drops ${text} · ${e.name}`, news ? 'good' : 'plain', !news);
  }
  const stone = dropStone(g, run, e.elite, e.boss);
  if (stone) pushLog(run, `Stone · ${STONES[stone.kind].name}, tier ${stone.tier} (${e.name})`, 'good');
  gainSoul(g, run, e.boss);
  const pact = pactPowers(hero(g));
  // Hunger heals on a kill; Requiem quickens.
  if (pact.hunger > 0) healHero(g, run, statsAt(g), Math.round(statsAt(g).maxHp * pact.hunger));
  if (pact.requiem[0] > 0) run.requiem = pact.requiem[1];
  const stones = stonePowers(hero(g));
  // The Soulstone grows with every elite and boss slain this climb.
  if ((e.elite || e.boss) && stones.soul > 0) run.souls = (run.souls ?? 0) + 1;
  // The Pyrestone: the fallen burn the others in the room, its pack and those still to come (it never kills).
  if (stones.pyre > 0)
    for (const other of [run.enemy, ...(run.pack ?? []), ...run.queue]) if (other && other !== e) other.hp = Math.max(1, Math.round(other.hp - e.maxHp * stones.pyre));
  // A tainted kill always leaves its kind's trophy (an elite two), kept at the away rate like any drop.
  const trophy = e.tainted ? (TROPHIES as Partial<Record<string, string>>)[e.type] : undefined;
  if (trophy) {
    const c = hero(g);
    const n = keep(g, e.elite ? 2 : 1);
    if (n) {
      c.trophies[e.type] = (c.trophies[e.type] ?? 0) + n;
      run.trophies[e.type] = (run.trophies[e.type] ?? 0) + n;
      // The trophy first: the feed shows one line and cuts what does not fit.
      pushLog(run, `Trophy · ${n > 1 ? `${n} ` : ''}${trophy} (${e.name})`, 'good');
    }
  }

  // A pack member falling behind the one in front leaves the fight going on.
  if (!front) {
    run.pack = run.pack?.filter((x) => x !== e);
    if (!run.pack?.length) delete run.pack;
    run.backKills = (run.backKills ?? 0) + 1;
    return;
  }
  run.enemy = null;
  if (run.pack?.length) {
    // The next of the pack steps up at once: it was already in the fight. Wildfire's flames spread to it.
    const next = run.pack.shift()!;
    if (!run.pack.length) delete run.pack;
    if (e.burn && e.burn.ticks > 0 && uses(hero(g), 'wildfire')) addBurn(run, next, e.burn.dmg * e.burn.ticks, 3);
    run.enemy = next;
    run.roomIndex++;
    run.enemyAttackSeq = 0;
    run.enemyHurtSeq = 0;
  } else if (run.queue.length > 0) {
    run.timer = T_NEXT_ENEMY;
  } else if (room.type === 'treasure') {
    setPhase(run, 'loot', T_LOOT);
  } else {
    roomCleared(g, run, true);
  }
}

/**
 * A phase's own harm to the climber, as a share of their health: no armor, shield or ward meets it (Last Vigil's
 * moment does), so every build feels it alike and only the phase's keystone answers it. Returns whether the climber fell.
 */
function shock(g: Game, run: Run, stats: HeroStats, e: Enemy, share: number, what: string): boolean {
  if (share <= 0 || (run.safe ?? 0) > 0) return false;
  const taken = Math.max(1, Math.round(stats.maxHp * share));
  run.hp -= taken;
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked: 0 };
  pushFx(run, 'hero', 'hurt', `${taken}`);
  if (run.hp > 0 || lastStand(g, run, stats) || lastVigil(g, run, e)) return false;
  pushLog(run, `${what} is more than ${hero(g).name} can bear.`, 'bad');
  heroFalls(g, run, e.name);
  return true;
}

/**
 * The safety net under the final boss's enrage: an attempt still going after `FINAL_TIMEOUT` seconds ends as a loss,
 * through the usual fall, so the result names the phase it stood in. Returns whether it ended.
 */
export function sealCloses(g: Game, run: Run): boolean {
  const e = run.enemy;
  if (!e?.final || (e.age ?? 0) < FINAL_TIMEOUT) return false;
  pushLog(run, `The seal closes over ${hero(g).name}.`, 'bad');
  heroFalls(g, run, e.name);
  return true;
}

/** The final boss's Echo: its last blow sounds again, for a share of the climber's health (less with Stillness). */
export function echoBlow(g: Game, run: Run, stats: HeroStats) {
  const e = run.enemy;
  if (!e) return;
  const c = hero(g);
  // Each echo is louder than the last, unless Stillness holds it to a murmur.
  shock(g, run, stats, e, FINAL_ECHO * (hasKeystone(c, 5) ? perkVs(c, e).echo : (e.press ?? 1)), 'The echo');
}

/**
 * An enemy's poison on the climber. Poison ignores armor. Each bite refreshes it, or under stacking venom (the Fangs,
 * the final boss's second phase) adds a stack of its own, up to `VENOM_STACKS` (`FINAL_STACKS` for the final boss).
 */
function envenom(c: Character, run: Run, e: Enemy, edge: PerkEdge, maxHp: number) {
  // The final boss's poison is a share of the climber's own health a second, so it presses every build alike.
  // Without Clean Blood each stack is stronger than the last (`press`); with it they stay as weak as the first, cut.
  const dps = Math.max(1, Math.round((e.final ? maxHp * FINAL_VENOM * (hasKeystone(c, 2) ? 1 : (e.press ?? 1)) : e.power * VENOM_SHARE) * edge.venom));
  if (!run.poison) pushFx(run, 'hero', 'poison', 'Poisoned');
  if (ruleOf(run) === 'stacking') {
    const stacks = run.poison ? [...(run.poison.stacks ?? [{ dps: run.poison.dps, time: run.poison.time }])] : [];
    if (stacks.length >= (e.final ? FINAL_STACKS : VENOM_STACKS)) {
      stacks.sort((a, b) => a.time - b.time);
      stacks.shift();
    } else if (stacks.length > 0) pushFx(run, 'hero', 'poison', `Poison x${stacks.length + 1}`);
    stacks.push({ dps, time: VENOM_TIME });
    run.poison = { dps: stacks.reduce((t, x) => t + x.dps, 0), time: Math.max(...stacks.map((x) => x.time)), from: e.name, fromType: e.type, stacks, ...(e.final ? { final: true, ...(hasKeystone(c, 2) ? {} : { sours: true }) } : {}) };
  } else run.poison = { dps: Math.max(dps, run.poison?.dps ?? 0), time: VENOM_TIME, from: e.name, fromType: e.type };
}

/** An enemy's blow: the one in front, or one of the pack behind it. */
export function enemyHits(g: Game, run: Run, stats: HeroStats, e: Enemy | null = run.enemy) {
  if (!e) return;
  const c = hero(g);
  const edge = perkVs(c, e);
  const phase = e.final ? FINAL_PHASES[(e.phase ?? 1) - 1] : undefined;
  if (e === run.enemy) run.enemyAttackSeq++;
  else {
    e.swings = (e.swings ?? 0) + 1;
    run.packSeq = (run.packSeq ?? 0) + 1;
  }
  // The hard enrage: past ENRAGE_AFTER every swing hits twice as hard as the last, blocked and dodged ones counted.
  // The final boss keeps its own, longer clock; Patience holds the tainted off a little longer.
  if ((e.age ?? 0) >= (e.final ? FINAL_ENRAGE : ENRAGE_AFTER) * edge.patience) {
    e.rage = (e.rage ?? 0) + 1;
    if (e.rage === 1) {
      if (e === run.enemy) pushFx(run, 'enemy', 'status', 'Enraged');
      pushLog(run, `${e.name} flies into a rage: every blow hits twice as hard as the last.`, 'bad');
    }
  }
  const n = skillNumbers();
  if (e.final) e.press = (e.press ?? 0) + 1;
  // What a phase does whether or not the blow is turned aside (a shield stops the blow, not the bell or the spit),
  // so that the keystone is the answer and not a block: the Toll stuns unless Unshaken, Venom lays on a stack, the Echo
  // sounds again.
  if (phase?.id === 'toll' && !edge.unshaken) {
    if (!((run.stunned ?? 0) > 0)) pushFx(run, 'hero', 'status', 'Stunned');
    run.stunned = Math.max(run.stunned ?? 0, TOLL_STUN);
    if (shock(g, run, stats, e, TOLL_SHOCK * (e.press ?? 1), 'The toll')) return;
  }
  if (e.final && e.venom) envenom(c, run, e, edge, stats.maxHp);
  // The Echo: the final boss's blow sounds again a moment later, blocked or not (Stillness quiets it, not a shield).
  if (phase?.id === 'echo') e.echoAt = run.time + ECHO_DELAY;
  // Past the enrage nothing turns a blow aside whole for long: Bulwark and Last Vigil's moment give way (the final
  // boss's from its first enraged swing, a tower's enemy's from its `RAGE_BREAKS`th), and armor, wards and Iron Will
  // only soften it. The enrage is the fight's last check, so no climber who cannot be hurt and cannot push (a mending
  // enemy, the final boss's Tide or Weighing) stands there for good.
  const unstoppable = (e.rage ?? 0) >= (e.final ? 1 : RAGE_BREAKS);
  if (run.bulwark && !unstoppable) {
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
  // Last Vigil's ward: for a moment nothing lands.
  if ((run.safe ?? 0) > 0 && !unstoppable) {
    pushFx(run, 'hero', 'ward', 'Warded');
    return;
  }
  // Tumble: on hallowed ground the hunter rolls clear of some blows.
  if ((run.hallowed ?? 0) > 0 && uses(c, 'tumble') && !unstoppable && rand(g) < n.tumble) {
    pushFx(run, 'hero', 'block', 'Dodged');
    return;
  }
  // Riposte: some blows are parried, softening them and opening the attacker to a counter.
  const parried = uses(c, 'riposte') && rand(g) < n.riposteChance;
  let armor = stats.armor;
  if (uses(c, 'ironwill') && run.hp < stats.maxHp * n.ironwillBelow) armor *= 1 + ranked(stats.ranks, 'ironwill');
  const heavy = rand(g) * 100 < ENEMY_HEAVY_CHANCE;
  // Fury: the longer the fight has lasted, the harder the enemy hits.
  const stones = stonePowers(c);
  // The Hourstone slows the fury's count.
  const fury = furyOf(((e.age ?? 0) - (e.calmed ?? 0)) * edge.fury * (e.final ? FINAL_FURY : 1) * (1 - stones.hour));
  // What only the tainted bring: Warding softens them, and the Toll's blows are heavy.
  const taint = edge.soften * (phase?.id === 'toll' ? TOLL_POWER : 1);
  const raw = Math.round(e.power * fury * 2 ** (e.rage ?? 0) * spread(g, HIT_SPREAD) * (heavy ? ENEMY_HEAVY_MULT : 1) * (e.weak > 0 ? 1 - n.warcry : 1) * (parried ? 1 - n.riposteSoften : 1) * taint * (1 - pactPowers(c).dread) * ((run.hallowed ?? 0) > 0 ? 1 - ranked(stats.ranks, 'ground') : 1));
  // Armor weighs each hit against the usual one at this depth: small bites are mostly stopped, big slams mostly not.
  // Fury is left out, so armor keeps its grip as a fight drags on.
  const heft = e.heft ?? HIT_SIZE;
  let size = (heft * raw) / fury / (e.scale ?? e.power);
  // Iron Will: the knight's armor holds against big hits.
  if (uses(c, 'ironwill')) size = Math.min(size, heft * ranked(stats.ranks, 'ironwillMaxHit'));
  let taken = Math.max(1, Math.round((raw * (1 - blockShare(armor, size))) / soulOf(run, stones)));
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
  // The Bloodstone: a share of the blow is owed instead, bleeding out over a few seconds, and forgiven if the room is cleared first.
  const owed = Math.floor(taken * stones.blood);
  if (owed > 0) (run.bleed ??= []).push({ dps: owed / bleedSeconds(), time: bleedSeconds() });
  run.hp -= taken - owed;
  // Second Wind comes back faster the harder the climber is pressed.
  if (c.skills.includes('secondwind') && run.cds.secondwind) {
    run.cds.secondwind = Math.max(0, run.cds.secondwind - n.secondwindRecharge * skillCooldown(stats, 'secondwind') * (taken / stats.maxHp));
  }
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked };
  pushFx(run, 'hero', 'hurt', heavy ? `${taken}!` : `${taken}`);
  if (heavy) pushLog(run, `Heavy blow −${taken} · ${e.name}`, 'bad');
  if (parried) pushFx(run, 'hero', 'block', 'Parried');
  else if (blocked > 0) pushFx(run, 'hero', 'block', `Blocked ${blocked}`);
  // In the Fangs a parried bite leaves no poison (dodged, blocked and warded ones never do).
  // The final boss's venom was already laid on, turned aside or not.
  if (e.venom && !e.final && !(ruleOf(run) === 'stacking' && parried)) envenom(c, run, e, edge, stats.maxHp);
  if (run.hp <= 0 && !lastStand(g, run, stats) && !lastVigil(g, run, e)) {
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

/** The Soulstone: what the elites and bosses slain this climb add to the climber's blows, and take off the blows it is dealt. */
function soulOf(run: Run | null, stones: { soul: number }): number {
  return 1 + stones.soul * (run?.souls ?? 0);
}

/** Pressure, Noon and Tidebound: what the bound pact adds to a blow on `e`. */
function pactEdge(run: Run | null, c: Character, e: Enemy): number {
  const pact = pactPowers(c);
  let m = 1;
  if (pact.pressure > 0 && e.hp < e.maxHp / 2) m *= 1 + pact.pressure;
  if (pact.noon > 0 && (e.elite || e.boss)) m *= 1 + pact.noon;
  if (pact.tidebound > 0) m *= 1 + pact.tidebound * (run?.tide ?? 0);
  return m;
}

/**
 * The bound pact's clock in a fight: Dirge stuns, Undertow hits the whole room, Judgement takes a share of the
 * enemy's health, Stillness freezes, each every so many seconds; and Requiem's quickening runs down.
 */
export function tickPact(g: Game, run: Run, stats: HeroStats, dt: number) {
  if ((run.requiem ?? 0) > 0) run.requiem = Math.max(0, run.requiem! - dt);
  const pact = pactPowers(hero(g));
  const every = pact.dirge[0] || pact.undertow[0] || pact.judgement[0] || pact.stillness[0];
  const e = run.enemy;
  if (!every || !e) return;
  run.pactClock = (run.pactClock ?? 0) + dt;
  if (run.pactClock < every) return;
  run.pactClock -= every;
  if (pact.dirge[0]) {
    if (stunFor(e, pact.dirge[1])) pushFx(run, 'enemy', 'big', 'Dirge');
  } else if (pact.stillness[0]) {
    if (stunFor(e, pact.stillness[1])) {
      e.frozen = Math.max(e.frozen, pact.stillness[1]);
      pushFx(run, 'enemy', 'big', 'Stillness');
    }
  } else if (pact.judgement[0]) {
    const share = pact.judgement[1] * (e.boss || e.final ? 0.5 : 1);
    const dmg = Math.max(1, Math.floor(e.hp * share));
    e.hp -= dmg;
    run.enemyHurtSeq++;
    pushFx(run, 'enemy', 'big', `${dmg}`);
    pushLog(run, `Judgement ${dmg} · ${e.name}`);
    if (e.final) notePhase(g, run, e);
    if (e.hp <= 0) enemyDies(g, run);
  } else if (pact.undertow[0]) {
    sweep(g, run, stats, pact.undertow[1]);
    heroDeals(g, run, stats, pact.undertow[1], 'Undertow');
  }
}

/** The Bloodstone's debt bleeds out a second at a time; it can finish a climber like poison. */
export function tickBleed(g: Game, run: Run, stats: HeroStats, dt: number) {
  const bleed = run.bleed;
  if (!bleed?.length) return;
  let hurt = 0;
  for (const b of bleed) {
    const t = Math.min(dt, b.time);
    hurt += b.dps * t;
    b.time -= t;
  }
  run.bleed = bleed.filter((b) => b.time > 1e-9);
  run.hp -= hurt;
  if (run.hp <= 0 && !lastStand(g, run, stats)) {
    run.lastHit = { enemy: 'bleeding', enemyType: run.enemy?.type ?? '', damage: Math.round(hurt), blocked: 0 };
    heroFalls(g, run, 'bleeding');
  }
}

/** Poison keeps hurting between hits, and can finish a climber after the fight is won. */
export function tickPoison(g: Game, run: Run, stats: HeroStats, dt: number) {
  const p = run.poison;
  if (!p) return;
  const c = hero(g);
  const n = skillNumbers();
  // The final boss's Venom is a phase's own harm: like the Toll's shock and the Echo, no ward or Iron Will meets it,
  // only Clean Blood (in `envenom`). Wards soaking it let the Spellwright skip that keystone (round 5).
  const phaseHarm = p.final === true;
  const will = uses(c, 'ironwill') && !phaseHarm ? 1 - n.ironwillVenom : 1;
  const warded = uses(c, 'ward') && !phaseHarm ? 1 - n.wardVenom : 1;
  let hurt = p.dps * will * warded * dt;
  // Ward Page: what poison is left is soaked up by a ward while one holds.
  if (run.ward > 0 && uses(c, 'ward') && !phaseHarm) {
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
