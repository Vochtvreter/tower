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
  FINAL_PRESS,
  FINAL_STACKS,
  FINAL_TIMEOUT,
  FINAL_VENOM,
  FINAL_WEIGH,
  TOLL_SHOCK,
  TOLL_POWER,
  TOLL_STUN,
  TROPHIES,
  STUN_GUARD,
  ECLIPSE,
  MOON_MOVES,
  MEND_KILL,
} from './data';
import { weightOf } from './data';
import type { MoonMove } from './data';
import type { TowerRule } from './data';
import type { Character, Dot, Enemy, Game, HeroStats, Run } from './types';
import { rand, spread } from './random';
import { ranked, skillNumbers, uses } from './skills';
import { boonOf, deedsOf, hero, moonRisen } from './character';
import { potionPowers } from './alchemy';
import { earn, keep } from './away';
import { dropMaterials, dropsOf } from './gear';
import { bleedSeconds, dropStone, gainSoul, pactPowers, stonePowers } from './pentagram';
import { hasKeystone, perkVs } from './perks';
import type { PerkEdge } from './perks';
import { skillCooldown } from './stats';
import { currentRoom, gainXp, healHero, pushAct, pushFx, pushLog, roomCleared, ruleOf, setPhase, statsAt, summon } from './run';

/** Share of the climber's damage that bites: all of it, but against the final boss in a phase whose keystone they lack (`guard` in `FINAL_PHASES`). */
function guardOf(c: Character, e: Enemy): number {
  if (!e.final) return 1;
  const phase = e.phase ?? 1;
  return hasKeystone(c, phase) ? 1 : (FINAL_PHASES[phase - 1]?.guard ?? 1);
}

/** How many times the first blow's a keyless Venom's or Echo's pressure stands at: it grows `FINAL_PRESS` of the first with every blow of the phase. */
function pressOf(e: Enemy): number {
  return 1 + FINAL_PRESS * Math.max(0, (e.press ?? 1) - 1);
}

/** How much tougher and harder-hitting the Unsealed is in the phase it stands in (`tough`, `blow` in `FINAL_PHASES`); 1 for anything else, the Unsealed Reborn too. */
function phaseStep(e: Enemy, what: 'tough' | 'blow'): number {
  return e.final && !e.moon ? (FINAL_PHASES[(e.phase ?? 1) - 1]?.[what] ?? 1) : 1;
}

/**
 * Whether the Demon Hunter's holy work bites deeper on an enemy: the moon-touched and the tainted, and, until his own
 * Blood Moon has risen, the pale towers' elites and bosses too (the owner's call, Blood Moon round 2: before the moon
 * the bonus hardly ever counted). Never the final boss for that alone: its numbers are its own (F16).
 */
export function unholy(c: Pick<Character, 'towers'>, e: Enemy): boolean {
  return !!(e.moon || e.tainted) || (!e.final && (e.elite || e.boss) && !moonRisen(c));
}

/** The plain damage a heal is counted from (Siphon Verse, Blood Tithe): the hit's on the plain scale, by as much of it as landed. */
function healFrom(dmg: number, struck: number, plain: number): number {
  return struck > 0 ? plain * (dmg / struck) : plain;
}

/** One hit of the climber's on the enemy in front. Returns the damage it did (0 with no enemy). `sure` makes it a crit (Heartseeker on an elite or a boss). */
export function heroDeals(g: Game, run: Run, stats: HeroStats, mult: number, label: string | null, sure = false, heft = 1): number {
  const e = run.enemy;
  if (!e || run.phase === 'dead') return 0;
  const c = hero(g);
  const n = skillNumbers();
  const { dmg: struck, crit, plain } = strike(g, stats, e, mult, sure, heft);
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
  // Mirror: a crit on a moon-touched shard throws a shard back.
  if (crit && !e.mirrored && !e.veil && moveOf(e)?.name === MOON_MOVES.glass.name) mirror(g, run, stats, e);
  pushFx(run, 'enemy', crit ? 'crit' : label ? 'big' : 'dmg', crit ? `${dmg}!` : `${dmg}`);
  // The figure before the name, so a line cut short in the feed keeps it (R2 ux T4).
  if (label) pushLog(run, `${label} ${dmg}${crit ? ' crit' : ''} · ${e.name}`, 'plain', false, 'dmg');
  // A killing crit and its reflection can both land. Pay the kill, but never heal a fallen climber.
  if (run.hp <= 0) {
    if (e.hp <= 0) enemyDies(g, run, e);
    return dmg;
  }
  if (uses(c, 'siphon') && n.siphon > 0) healHero(g, run, stats, Math.max(1, Math.round(healFrom(dmg, struck, plain) * n.siphon * (stats.hpScale ?? 1))));
  // Blood Tithe: the hunter's hits heal, more on the moon-touched and the tainted.
  if (uses(c, 'tithe')) healHero(g, run, stats, Math.max(1, Math.round(healFrom(dmg, struck, plain) * (unholy(c, e) ? n.titheHoly : n.tithe) * (stats.hpScale ?? 1))));
  if (e.hp <= 0) enemyDies(g, run, e, !label && !crit);
  else moonHurt(g, run, e);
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
  pushLog(run, `Last Rites ${left} · ${e.name}`, 'plain', false, 'dmg');
  enemyDies(g, run);
  return left;
}

/**
 * What one hit of the climber's does to an enemy: its damage, and whether it was a crit (always with `sure`). Sears it
 * if the Hunt's perks do. A swing that stands for `heft` plain swings (`swingOf`) does `heft` times the damage, and
 * armor weighs it as the plain swings it stands for, so a slower, heavier swing is not a way through armor.
 */
function strike(g: Game, stats: HeroStats, e: Enemy, mult: number, sure = false, heft = 1): { dmg: number; crit: boolean; plain: number } {
  const c = hero(g);
  const n = skillNumbers();
  const crit = rand(g) * 100 < stats.crit || sure;
  const execute = uses(c, 'executioner') && e.hp < e.maxHp * n.executeBelow ? 1 + n.execute : 1;
  const open = (e.open > 0 ? 1 + n.rendOpen : 1) * ((e.down ?? 0) > 0 ? 1 + n.peelDown : 1);
  // The Hunt's perks count against the tainted, and only them (`NO_EDGE` changes nothing).
  const edge = perkVs(c, e);
  // The final boss's Weighing finds the climber's blows wanting, more with each blow it strikes, by as much of it as still counts (`tip`; none with Unweighed).
  const wanting = e.final && FINAL_PHASES[(e.phase ?? 1) - 1]?.id === 'weighing' ? Math.max(0, 1 - FINAL_WEIGH * (e.press ?? 0) * edge.tip) : 1;
  const raw = stats.power * execute * open * mult * (crit ? (edge.crit || CRIT_MULT) + stats.critOver : 1) * spread(g, HIT_SPREAD) * edge.dmg * wanting * soulOf(g.run, stonePowers(c)) * pactEdge(g.run, c, e);
  // The hit on the plain scale, as armor weighs it, and then on the fights' own (`dmgScale`).
  const plain = raw * heft * (1 - blockShare(armorOf(e) * (1 - edge.sunder), raw)) * (guardOf(c, e) / phaseStep(e, 'tough')) * shellOf(e);
  const dmg = Math.max(1, Math.round(plain * (stats.dmgScale ?? 1)));
  if (edge.sear > 0) e.sear = Math.max(e.sear ?? 0, edge.sear);
  // The hardest hit, for the end screen.
  const deeds = deedsOf(c);
  if (dmg > deeds.hit) deeds.hit = dmg;
  return { dmg, crit, plain };
}

/**
 * A move that reaches past the enemy in front (blood-moon.md, B9): a hit at `mult` on each of the first `count` of
 * the pack behind it (all of them by default), nearest first. Cleave sweeps, Ember Glyph's ring burns, Meteor Verse
 * splashes and Storm Canto chains once. Nothing floats over them (their health bars show it) and nothing heals the
 * climber. Returns the damage done.
 */
export function sweep(g: Game, run: Run, stats: HeroStats, mult: number, count = Infinity, heft = 1): number {
  if (!run.pack?.length || mult <= 0) return 0;
  let total = 0;
  for (const e of run.pack.slice(0, count)) {
    const { dmg } = strike(g, stats, e, mult, false, heft);
    e.hp -= dmg;
    e.hurts = (e.hurts ?? 0) + 1;
    total += dmg;
    if (e.hp <= 0) enemyDies(g, run, e);
    else moonHurt(g, run, e);
  }
  return total;
}

/**
 * The pack behind the enemy in front, for one tick: each burns and mends, its stun, slow and wounds wear off, and it
 * strikes on its own timer (`enemyHits`), as the one in front does in `step`. Returns true if the climb's fight ended.
 */
export function stepPack(g: Game, run: Run, stats: HeroStats, dt: number): boolean {
  for (const e of [...(run.pack ?? [])]) {
    if (run.phase !== 'fight') return true;
    if (!run.pack?.includes(e)) continue;
    if (tickEnemy(g, run, dt, e)) continue;
    // The Eclipse behind its shards mends, and its clock and its blows wait for it to step up again (B21).
    if (withdrawn(run, e)) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * moveOf(e)!.n.mend * dt);
      continue;
    }
    e.age = (e.age ?? 0) + dt;
    if (wearOff(e, dt)) continue;
    e.timer -= dt * paceOf(run, e) * (1 - pactPowers(hero(g)).snare);
    if (e.timer <= 0) {
      e.timer += e.interval;
      enemyHits(g, run, stats, e);
    }
  }
  return run.phase !== 'fight' || !run.enemy;
}

/**
 * What holds an enemy wears off by `dt`: chill, weakness, frost, a slip, the stun guard and stone. Says whether it is
 * stunned, and so does nothing else this tick; a stun that ends leaves its guard (`STUN_GUARD`).
 */
export function wearOff(e: Enemy, dt: number): boolean {
  if (e.slow > 0) e.slow -= dt;
  if (e.weak > 0) e.weak -= dt;
  if (e.frozen > 0) e.frozen -= dt;
  if ((e.down ?? 0) > 0) e.down! -= dt;
  if ((e.steady ?? 0) > 0) e.steady! -= dt;
  if ((e.stone ?? 0) > 0) e.stone! -= dt;
  if (e.stun <= 0) return false;
  e.stun -= dt;
  if (e.stun <= 0) e.steady = STUN_GUARD;
  return true;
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
    moonHurt(g, run, e);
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
  // A stun breaks a charged blow (Anchor Throw, Stare): the blow that comes after is an ordinary one.
  if (e.charging) e.charging = false;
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
 * Last Stand: once per floor, a blow that would fell the climber leaves them
 * standing instead; and so does the Clown Car, in its own way. Returns true
 * if one did.
 */
export function lastStand(g: Game, run: Run, stats: HeroStats): boolean {
  if (run.lastStand) return false;
  if (uses(hero(g), 'clowncar')) return clownCar(g, run, stats);
  if (!uses(hero(g), 'laststand')) return false;
  run.lastStand = true;
  run.hp = Math.round(stats.maxHp * skillNumbers().laststand);
  pushFx(run, 'hero', 'heal', 'Last Stand');
  pushLog(run, `${hero(g).name} refuses to fall. Last Stand!`, 'good');
  return true;
}

/**
 * Clown Car: the blow that would fell the clown is its cue. The tiny car pulls up, he piles back out of it with his
 * poison shaken off (not the final boss's, which only Clean Blood answers), and the enemy can only stare: whoever
 * struck, a pack to the last of it, and whatever held it a moment ago (once a floor, it holds nobody still for good,
 * so it asks no `STUN_GUARD`).
 */
function clownCar(g: Game, run: Run, stats: HeroStats): boolean {
  const n = skillNumbers();
  run.lastStand = true;
  run.hp = Math.round(stats.maxHp * n.clowncar);
  if (run.poison && !run.poison.final) run.poison = null;
  for (const e of [run.enemy, ...(run.pack ?? [])]) {
    if (!e) continue;
    e.stun = Math.max(e.stun, n.clowncarStun);
    if (e.charging) e.charging = false;
  }
  pushAct(run, 'clowncar');
  pushFx(run, 'hero', 'heal', 'Honk honk!');
  pushLog(run, `${hero(g).name} piles back out of the clown car!`, 'good');
  return true;
}

/**
 * Last Vigil (the Hunt): once a room, a blow from the tainted that would fell
 * the climber leaves them at 1 health, and no blow lands for a moment. What the
 * Bloodstone still owes is forgiven (it is what is left of blows), and while the
 * moment holds no bleed or venom takes the last health (`holdVigil`).
 */
function lastVigil(g: Game, run: Run, e: Enemy): boolean {
  const seconds = perkVs(hero(g), e).vigil;
  if (run.vigil || seconds <= 0) return false;
  run.vigil = true;
  run.hp = 1;
  run.safe = seconds;
  run.bleed = undefined;
  pushFx(run, 'hero', 'ward', 'Last Vigil');
  pushLog(run, `${hero(g).name} holds on. Last Vigil!`, 'good');
  return true;
}

/** Last Vigil's moment holds: while it runs, a bleed or venom leaves the climber at 1 health. */
function holdVigil(run: Run): boolean {
  if ((run.safe ?? 0) <= 0 || run.hp > 0) return false;
  run.hp = 1;
  return true;
}

/** What a climber felled by the Bloodstone's debt fell to: the stone, by name. */
const BLEED_DEATH = "the Bloodstone's bleeding";

function heroFalls(g: Game, run: Run, killer: string) {
  run.hp = 0;
  run.poison = null;
  const progress = hero(g).towers[run.towerId];
  progress.lastDeath = { floor: run.floor, room: run.room };
  setPhase(run, 'dead', T_DEAD);
  pushLog(run, `${hero(g).name} falls to ${killer}.`, 'bad');
}

function enemyDies(g: Game, run: Run, e: Enemy | null = run.enemy, plain = false) {
  if (!e) return;
  // Reknit: the first plain blow that fells a moon-touched Bone Guard leaves it standing.
  const move = moveOf(e);
  if (plain && move?.name === MOON_MOVES.bones.name && !e.moved) {
    e.moved = 1;
    e.hp = Math.max(1, Math.round(e.maxHp * move.n.share));
    moonNote(run, e, move);
    return;
  }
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
  const gold = earn(g, Math.round(e.gold * (1 + boonOf(hero(g), 'luck') + potionPowers(hero(g)).gold)));
  run.kills++;
  hero(g).gold += gold;
  run.gold += gold;
  const slot = front ? 0 : 1 + (run.pack?.indexOf(e) ?? 0);
  run.dying = { id: run.seq++, type: e.type, elite: e.elite, boss: e.boss, at: run.time, ...(slot ? { slot } : {}) };
  // a summons (a split droplet, the Brood) pays nothing: no coin floats (Blood Moon round 1: "REAPED +0")
  if (front && gold > 0) pushFx(run, 'enemy', 'gold', `+${gold}`);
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
  if (run.hp > 0 && pact.hunger > 0) healHero(g, run, statsAt(g), Math.round(statsAt(g).maxHp * pact.hunger));
  if (pact.requiem[0] > 0) run.requiem = pact.requiem[1];
  // Applause: the crowd loves a winner. One of a pack counts for its part of a monster, and a monster's own summons for nothing.
  if (run.hp > 0 && uses(hero(g), 'applause') && !e.summoned) {
    const n = skillNumbers();
    healHero(g, run, statsAt(g), Math.round(statsAt(g).maxHp * (e.elite || e.boss ? n.applauseBig : n.applause) * Math.min(1, e.part ?? 1)));
  }
  // Mending: a kill mends seconds' worth of regen at once.
  if (MEND_KILL > 0 && statsAt(g).regen > 0 && run.hp > 0) healHero(g, run, statsAt(g), statsAt(g).regen * MEND_KILL);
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

  if (run.phase === 'dead') return;
  // Burst: a moon-touched jelly stings as it dies (once the kill is paid, so a climber it fells keeps it).
  const bursts = move?.name === MOON_MOVES.jelly.name;
  // A pack member falling behind the one in front leaves the fight going on.
  if (!front) {
    run.pack = run.pack?.filter((x) => x !== e);
    if (!run.pack?.length) delete run.pack;
    run.backKills = (run.backKills ?? 0) + 1;
    if (bursts) burst(g, run, e, move!);
    return;
  }
  run.enemy = null;
  if (run.pack?.length) {
    // The next of the pack steps up at once: it was already in the fight. Wildfire's flames spread to it. The Eclipse
    // waits behind its shards until the last has fallen (B21).
    const at = Math.max(0, run.pack.findIndex((x) => !(withdrawn(run, x) && run.pack!.some((y) => y.veil))));
    const next = run.pack.splice(at, 1)[0];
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
  if (bursts) burst(g, run, e, move!);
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
  shock(g, run, stats, e, FINAL_ECHO * (hasKeystone(c, 5) ? perkVs(c, e).echo : pressOf(e)), 'The echo');
}

/**
 * An enemy's poison on the climber. Poison ignores armor. Each bite refreshes it, or under stacking venom (the Fangs,
 * the final boss's second phase) adds a stack of its own, up to `VENOM_STACKS` (`FINAL_STACKS` for the final boss).
 */
function envenom(c: Character, run: Run, e: Enemy, edge: PerkEdge, maxHp: number) {
  // The final boss's poison is a share of the climber's own health a second, so it presses every build alike.
  // Without Clean Blood each stack is stronger than the last (`press`); with it they stay as weak as the first, cut.
  const dps = Math.max(1, Math.round((e.final ? maxHp * FINAL_VENOM * (hasKeystone(c, 2) ? 1 : pressOf(e)) : e.power * VENOM_SHARE) * edge.venom));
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
  if (e.swung) e.swung = undefined;
  // A moon-touched monster's move (blood-moon.md, B8): it takes this blow's place, or goes with it.
  const moon = moonBlow(g, run, e);
  if (moon === 'instead' || run.phase !== 'fight') return;
  const big = moon === 'charged' ? moveOf(e)!.n.hit : 1;
  // The hard enrage: past ENRAGE_AFTER every swing hits twice as hard as the last, blocked and dodged ones counted.
  // The final boss keeps its own, longer clock; Patience holds the tainted off a little longer.
  if ((e.age ?? 0) >= enrageOf(e) * edge.patience) {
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
  // A charged blow (Anchor Throw, Stare) is not turned aside either: only a stun or a kill in time stops it.
  const unstoppable = (e.rage ?? 0) >= (e.final ? 1 : RAGE_BREAKS) || big > 1;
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
  // Custard Pie: with custard in its eyes it swings at where the clown was, and wipes them clear. Never twice running,
  // so however fast the pies come round, half its blows still have to be met: right after a miss it finds him through
  // the custard, which keeps for the blow after. (An unstoppable blow lands and wipes it off all the same.)
  const misled = !!e.blind && !e.wary && !unstoppable;
  if (misled || (e.blind && unstoppable)) e.blind = false;
  if (misled || e.wary) e.wary = misled;
  if (misled) {
    e.swung = 'wide';
    pushFx(run, 'hero', 'block', 'Missed');
    return;
  }
  // Pratfall: every so many blows sails over the clown as he falls over his own shoes, and the crowd is with his next
  // gag. Counted, not rolled: by luck, a streak of falls carried one climb in a few far past where he stood.
  if (uses(c, 'pratfall') && !unstoppable) {
    run.trip = (run.trip ?? 0) + ranked(stats.ranks, 'pratfall');
    if (run.trip >= 1) {
      run.trip -= 1;
      run.tada = true;
      pushAct(run, 'pratfall');
      pushFx(run, 'hero', 'block', 'Whoops!');
      return;
    }
  }
  // Riposte: some blows are parried, softening them and opening the attacker to a counter.
  const parried = uses(c, 'riposte') && big === 1 && rand(g) < n.riposteChance;
  let armor = weightOf(stats);
  if (uses(c, 'ironwill') && run.hp < stats.maxHp * n.ironwillBelow) armor *= 1 + ranked(stats.ranks, 'ironwill');
  // Rubber Bones: a heavy blow bounces off as an ordinary one.
  const heavy = rand(g) * 100 < ENEMY_HEAVY_CHANCE && !uses(c, 'rubber');
  // Fury: the longer the fight has lasted, the harder the enemy hits.
  const stones = stonePowers(c);
  // The Hourstone slows the fury's count.
  const fury = furyOf(((e.age ?? 0) - (e.calmed ?? 0)) * edge.fury * (e.final ? FINAL_FURY : 1) * (1 - stones.hour));
  // What only the tainted bring: Warding softens them, and the Toll's blows are heavy.
  const taint = edge.soften * (phase?.id === 'toll' ? TOLL_POWER : 1) * phaseStep(e, 'blow');
  const raw = Math.round(e.power * fury * 2 ** (e.rage ?? 0) * spread(g, HIT_SPREAD) * (heavy ? ENEMY_HEAVY_MULT : 1) * (e.weak > 0 ? 1 - n.warcry : 1) * (parried ? 1 - n.riposteSoften : 1) * taint * (1 - pactPowers(c).dread) * big * moonMore(run, e, moon === 'marked') * ((run.hallowed ?? 0) > 0 ? 1 - ranked(stats.ranks, 'ground') : 1));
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
  // Whoopee Cushion: the blow lands on it, softened, and the noise startles the enemy.
  if (run.cushion) {
    run.cushion = false;
    taken = Math.max(1, Math.round(taken * n.cushion));
    stunFor(e, n.cushionStun);
    e.swung = 'cushion';
    pushAct(run, 'cushion');
    pushFx(run, 'hero', 'block', 'Pfffft!');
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
  // Drink: a moon-touched bat's bite heals it by the share of the climber's health it took.
  const drink = moveOf(e)?.name === MOON_MOVES.bat.name ? MOON_MOVES.bat.n.drink : 0;
  if (drink > 0 && e.hp > 0) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * drink * (taken / stats.maxHp));
  // Second Wind comes back faster the harder the climber is pressed.
  if (c.skills.includes('secondwind') && run.cds.secondwind) {
    run.cds.secondwind = Math.max(0, run.cds.secondwind - n.secondwindRecharge * skillCooldown(stats, 'secondwind') * (taken / stats.maxHp));
  }
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked };
  pushFx(run, 'hero', 'hurt', heavy ? `${taken}!` : `${taken}`);
  if (heavy) pushLog(run, `Heavy blow −${taken} · ${e.name}`, 'bad', false, 'hp');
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
    // Every enemy in the room (the design page), the pack behind the one in front too.
    let any = false;
    for (const x of [e, ...(run.pack ?? [])]) any = stunFor(x, pact.dirge[1]) || any;
    if (any) pushFx(run, 'enemy', 'big', 'Dirge');
  } else if (pact.stillness[0]) {
    let any = false;
    for (const x of [e, ...(run.pack ?? [])]) {
      if (!stunFor(x, pact.stillness[1])) continue;
      x.frozen = Math.max(x.frozen, pact.stillness[1]);
      any = true;
    }
    if (any) pushFx(run, 'enemy', 'big', 'Stillness');
  } else if (pact.judgement[0]) {
    const share = pact.judgement[1] * (e.boss || e.final ? 0.5 : 1);
    const dmg = Math.max(1, Math.floor(e.hp * share));
    e.hp -= dmg;
    run.enemyHurtSeq++;
    pushFx(run, 'enemy', 'big', `${dmg}`);
    pushLog(run, `Judgement ${dmg} · ${e.name}`, 'plain', false, 'dmg');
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
  if (run.hp <= 0 && !holdVigil(run) && !lastStand(g, run, stats)) {
    run.lastHit = { enemy: BLEED_DEATH, enemyType: run.enemy?.type ?? '', damage: Math.round(hurt), blocked: 0 };
    heroFalls(g, run, BLEED_DEATH);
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
  // Rubber Bones: poison wears off faster.
  const wear = uses(c, 'rubber') && !phaseHarm ? 1 + n.rubberVenom : 1;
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
  p.time -= dt * wear;
  if (p.stacks) {
    // Each stacked poison runs its own course.
    for (const x of p.stacks) x.time -= dt * wear;
    p.stacks = p.stacks.filter((x) => x.time > 0);
    p.dps = p.stacks.reduce((t, x) => t + x.dps, 0);
    p.time = p.stacks.length ? Math.max(...p.stacks.map((x) => x.time)) : 0;
  }
  if (run.hp <= 0 && !holdVigil(run) && !lastStand(g, run, stats)) {
    run.lastHit = { enemy: `${p.from}'s venom`, enemyType: p.fromType, damage: Math.round(p.dps), blocked: 0 };
    heroFalls(g, run, `${p.from}'s venom`);
  } else if (p.time <= 0) run.poison = null;
}

/** The Needle's rule: a skill that fired echoes a moment later. */
export function echoLater(run: Run, skill: string) {
  if (ruleOf(run) !== 'echoes') return;
  (run.echoes ??= []).push({ skill, at: run.time + ECHO_DELAY });
}

/* ------------------------------------------------------------------ */
/* Moon moves (docs/specs/blood-moon.md, B8)                           */
/* ------------------------------------------------------------------ */

/** A monster's moon move, if it is moon-touched (`Enemy.moon`) and has one. */
export function moveOf(e: Enemy): MoonMove | undefined {
  return e.moon && !e.final ? (MOON_MOVES as Partial<Record<string, MoonMove>>)[e.type] : undefined;
}

/** When an enemy flies into its rage, in seconds of its fight: the final boss and the Eclipse under the moon (B21) keep clocks of their own. */
function enrageOf(e: Enemy): number {
  if (e.final) return FINAL_ENRAGE;
  return e.type === 'eclipse' && moveOf(e) ? MOON_MOVES.eclipse.n.enrage : ENRAGE_AFTER;
}

/**
 * A moon move is made: named over the monster in front and in the feed, and counted for the room's sound. `name` is
 * the move's part when a monster has more than one (the Eclipse's phases, `ECLIPSE`); the room draws it by that name.
 */
function moonNote(run: Run, e: Enemy, move: MoonMove, text = `${e.name}: ${move.name}.`, landed = false, name = move.name) {
  run.moonSeq = (run.moonSeq ?? 0) + 1;
  run.moonBy = { type: e.type, uid: e.uid, ...(landed ? { landed } : {}), ...(name !== move.name ? { move: name } : {}) };
  if (e === run.enemy) pushFx(run, 'enemy', 'status', name);
  pushLog(run, text, 'bad');
}

/** The Eclipse under the moon has withdrawn behind its shards (B21): it stands in the pack, mends, and neither strikes nor ages. */
export function withdrawn(run: Run, e: Enemy): boolean {
  return e.type === 'eclipse' && !!moveOf(e) && e !== run.enemy && !!run.pack?.includes(e);
}

/** The red moon falls on the climber: a share of their health that only a ward softens (no armor, shield, parry or Iron Will). */
function moonfall(g: Game, run: Run, e: Enemy, share: number, what: string) {
  const stats = statsAt(g);
  let taken = Math.max(1, Math.round(stats.maxHp * share));
  const absorbed = Math.min(Math.ceil(run.ward), taken);
  run.ward = Math.max(0, run.ward - absorbed);
  taken -= absorbed;
  if (taken > 0) wound(g, run, stats, e, taken, what);
}

/**
 * The Eclipse withdraws behind its shards (B21): `n.shards` Glass Shards, each with `n.share` of one's health, step in
 * front of it (in its armor), and it stands behind them until they fall. It counts once more in the room, since it steps up again.
 */
function withdraw(g: Game, run: Run, e: Enemy, move: MoonMove) {
  const shards: Enemy[] = [];
  for (let i = 0; i < move.n.shards; i++) {
    const shard = summon(g, run, 'glass', move.n.share);
    if (!shard) continue;
    // Its own glass, not the Needle's: it wears the Eclipse's armor (a hall's Glass Shard's is a wall to many small hits).
    shard.armor = e.armor;
    // Nor does it throw a crit back: the phase is a wall to break, not a crit build's punishment (a Mirror on the
    // first crit at full power took nearly all of a Demon Hunter's health, `strikeHero` softens nothing).
    shard.veil = true;
    shards.push(shard);
  }
  if (!shards.length || run.enemy !== e) return;
  e.charging = false;
  // It gets up off a peel and wipes its face first: what holds it there is its shards.
  if (e.down) e.down = 0;
  if (e.blind) e.blind = false;
  e.uid ??= run.seq++;
  // It stands right behind the shard in front, where the room has space for its size; the shards behind it step up first.
  run.pack = [e, ...(run.pack ?? []).filter((x) => !shards.includes(x)), ...shards.slice(1)];
  run.enemy = shards[0];
  run.roomTotal++;
  run.enemyAttackSeq = 0;
  run.enemyHurtSeq = 0;
  moonNote(run, e, move, `${e.name} withdraws behind ${shards.length} shards of the Needle, and mends.`, false, ECLIPSE.shards);
}

/** An enemy's armor now: Petrify's stone counts it `n.armor` times. */
function armorOf(e: Enemy): number {
  return (e.stone ?? 0) > 0 ? e.armor * MOON_MOVES.gargoyle.n.armor : e.armor;
}

/** Shell Wall: a moon-touched crab's shell holds a share of every hit. */
function shellOf(e: Enemy): number {
  return moveOf(e)?.name === MOON_MOVES.crab.name ? 1 - MOON_MOVES.crab.n.guard : 1;
}

/** How fast an enemy's next blow comes: slower when chilled, faster beside a moon-touched Hanged King (Crown of Chains). */
export function paceOf(run: Run, e: Enemy): number {
  const slow = e.slow > 0 ? 1 - skillNumbers().frostSlow : 1;
  const crowned = e.moon && e.type !== 'king' && [run.enemy, ...(run.pack ?? [])].some((x) => x?.type === 'king' && x.moon && x.hp > 0);
  return slow * (crowned ? 1 + MOON_MOVES.king.n.haste : 1);
}

/** What makes a blow land harder under the moon: Hex Flame's mark on the climber (used up by the next blow), and Swarm. */
function moonMore(run: Run, e: Enemy, marking: boolean): number {
  let more = 1;
  if (run.hex && !marking) {
    run.hex = false;
    more *= 1 + MOON_MOVES.wraith.n.hex;
  }
  if (moveOf(e)?.name === MOON_MOVES.scarab.name) {
    const others = [run.enemy, ...(run.pack ?? [])].filter((x) => x && x !== e && x.type === 'scarab' && x.hp > 0).length;
    more *= 1 + MOON_MOVES.scarab.n.each * others;
  }
  return more;
}

/**
 * A moon-touched monster's move as it strikes: counts the blow, and on its turn makes the move. Says whether it took
 * the blow's place (`instead`: a rite, a charge begun), made it a charged blow (`charged`), marked the climber for the
 * next blow (`marked`), or went with it.
 */
function moonBlow(g: Game, run: Run, e: Enemy): 'instead' | 'charged' | 'marked' | 'with' | null {
  const move = moveOf(e);
  if (!move) return null;
  if (e.charging) {
    e.charging = false;
    moonNote(run, e, move, `${e.name}'s ${move.name} lands.`, true);
    // The Eclipse's call brings the red moon down, which only a ward softens (B21).
    if (e.type === 'eclipse') {
      moonfall(g, run, e, move.n.fall, move.name);
      return 'instead';
    }
    return 'charged';
  }
  // Call: a herald alone calls a shard to its side, once.
  if (move.name === MOON_MOVES.herald.name && !run.pack?.length && !e.moved) {
    e.moved = 1;
    if (summon(g, run, 'glass', move.n.share)) moonNote(run, e, move, `${e.name} calls a shard to its side.`);
    return 'with';
  }
  e.mirrored = undefined;
  if (move.when !== 'blow' && move.when !== 'charge') return null;
  e.blows = (e.blows ?? 0) + 1;
  const n = move.n;
  // In its last phase the Eclipse calls the moon down more often.
  if (e.blows % (e.type === 'eclipse' && (e.moved ?? 0) >= 2 ? n.lastEvery : n.every) !== 0) return null;
  switch (e.type) {
    case 'eclipse':
      e.charging = true;
      e.timer = n.charge;
      moonNote(run, e, move, `${e.name} calls the red moon down. Stun it, or ward against it.`);
      return 'instead';
    case 'drowned':
    case 'eye':
      e.charging = true;
      e.timer = n.charge;
      moonNote(run, e, move, `${e.name} winds up: ${move.name}. Stun it or kill it first.`);
      return 'instead';
    case 'priest': {
      const ally = [run.enemy, ...(run.pack ?? [])].filter((x): x is Enemy => !!x && x.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? e;
      ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * n.heal);
      if (ally === run.enemy) pushFx(run, 'enemy', 'heal', `+${Math.round(ally.maxHp * n.heal)}`);
      moonNote(run, e, move, `${e.name}: ${move.name} mends ${ally === e ? 'itself' : ally.name}.`);
      return 'instead';
    }
    case 'wraith':
      if (run.ward > 0) moonNote(run, e, move, `${e.name}: ${move.name}. The ward eats the mark.`);
      else {
        run.hex = true;
        moonNote(run, e, move, `${e.name}: ${move.name}. The next blow lands harder.`);
      }
      return 'marked';
    case 'spider':
      run.web = Math.max(run.web ?? 0, n.time);
      break;
    case 'serpent':
      run.coil = Math.max(run.coil ?? 0, n.time);
      break;
    case 'gargoyle':
      e.stone = n.time;
      break;
    case 'mummy':
      for (const id of Object.keys(run.cds)) if (run.cds[id] > 0) run.cds[id] += n.time;
      break;
    case 'keeper':
      run.beam = { share: n.burn, time: n.time, from: e.name, fromType: e.type };
      break;
  }
  moonNote(run, e, move);
  return 'with';
}

/** The moon moves that come at marks of a monster's health: Split, Toll for the Pack, Brood and the Eclipse's phases. */
function moonHurt(g: Game, run: Run, e: Enemy) {
  const move = moveOf(e);
  if (!move || (move.when !== 'hurt' && e.type !== 'eclipse') || run.phase !== 'fight') return;
  const done = e.moved ?? 0;
  // Brood comes twice (at two thirds and at one third), the Eclipse's phases at two marks, the rest once.
  const marks = e.type === 'matriarch' ? [move.n.below, move.n.below / 2] : e.type === 'eclipse' ? [move.n.below, move.n.last] : [move.n.below];
  if (done >= marks.length || e.hp > e.maxHp * marks[done]) return;
  e.moved = done + 1;
  switch (e.type) {
    case 'slime':
      if (summon(g, run, 'slime', move.n.share)) moonNote(run, e, move, `${e.name} splits: a droplet joins the fight.`);
      return;
    case 'warden':
      if (summon(g, run, 'bat', move.n.share)) moonNote(run, e, move, `${e.name} tolls, and a bat flies in.`);
      return;
    case 'matriarch':
      for (let i = 0; i < move.n.count; i++) summon(g, run, 'spider', move.n.share);
      moonNote(run, e, move, `${e.name} lays ${move.n.count > 1 ? 'spiderlings' : 'a spiderling'}.`);
      return;
    case 'eclipse':
      if (done === 0) return withdraw(g, run, e, move);
      // Totality: the red moon drops at once, and from now on it is called down more often.
      e.charging = false;
      moonNote(run, e, move, `Totality: the red moon drops through the room.`, true, ECLIPSE.totality);
      moonfall(g, run, e, move.n.drop, ECLIPSE.totality);
      return;
  }
}

/** A blow that is not a swing (a shard, a burst) lands on the climber: through armor and ward, not a shield. */
function strikeHero(g: Game, run: Run, stats: HeroStats, e: Enemy, mult: number, what: string) {
  if (run.phase === 'dead' || (run.safe ?? 0) > 0) return;
  const raw = Math.max(1, Math.round(e.power * mult * spread(g, HIT_SPREAD)));
  const heft = e.heft ?? HIT_SIZE;
  let taken = Math.max(1, Math.round(raw * (1 - blockShare(weightOf(stats), (heft * raw) / (e.scale ?? e.power)))));
  const absorbed = Math.min(Math.ceil(run.ward), taken);
  run.ward = Math.max(0, run.ward - absorbed);
  taken -= absorbed;
  if (taken > 0) wound(g, run, stats, e, taken, what);
}

/** Health taken from the climber by a moon move, and the fall if it was too much. */
function wound(g: Game, run: Run, stats: HeroStats, e: Enemy, taken: number, what: string) {
  run.hp -= taken;
  run.heroHurtSeq++;
  run.lastHit = { enemy: e.name, enemyType: e.type, damage: taken, blocked: 0 };
  pushFx(run, 'hero', 'hurt', `${taken}`);
  if (run.hp <= 0 && !lastStand(g, run, stats)) heroFalls(g, run, `${e.name}'s ${what}`);
}

/** Mirror: a crit on a moon-touched shard throws a shard back at the climber. */
function mirror(g: Game, run: Run, stats: HeroStats, e: Enemy) {
  const move = MOON_MOVES.glass;
  // Once between its own blows: against a climber who crits often it was a wall (the Blood Needle's fourth floor).
  e.mirrored = true;
  moonNote(run, e, move, `${e.name}: ${move.name} throws a shard back.`);
  strikeHero(g, run, stats, e, move.n.shard, move.name);
}

/** Burst: a moon-touched jelly stings as it dies, and leaves its poison. */
function burst(g: Game, run: Run, e: Enemy, move: MoonMove) {
  if (run.phase === 'dead' || run.phase === 'victory') return;
  const stats = statsAt(g);
  moonNote(run, e, move, `${e.name} bursts.`);
  strikeHero(g, run, stats, e, move.n.sting, move.name);
  if (run.hp > 0) envenom(hero(g), run, e, perkVs(hero(g), e), stats.maxHp);
}

/**
 * The moon moves on the climber, for one tick: Web and Coil wear off, and the Red Beam burns (a ward soaks it while
 * one holds). Returns how fast the climber swings this tick (0 while coiled).
 */
export function moonOnClimber(g: Game, run: Run, stats: HeroStats, dt: number): number {
  let swing = 1;
  if ((run.coil ?? 0) > 0) {
    run.coil = Math.max(0, run.coil! - dt);
    swing = 0;
  }
  if ((run.web ?? 0) > 0) {
    run.web = Math.max(0, run.web! - dt);
    swing *= 1 - MOON_MOVES.spider.n.slow;
  }
  const beam = run.beam;
  if (beam) {
    let hurt = stats.maxHp * beam.share * dt;
    const soaked = Math.min(run.ward, hurt);
    run.ward -= soaked;
    hurt -= soaked;
    run.hp -= hurt;
    beam.time -= dt;
    if (run.hp <= 0 && !lastStand(g, run, stats)) {
      run.lastHit = { enemy: `${beam.from}'s beam`, enemyType: beam.fromType, damage: Math.round(stats.maxHp * beam.share), blocked: 0 };
      heroFalls(g, run, `${beam.from}'s beam`);
    } else if (beam.time <= 0) delete run.beam;
  }
  return swing;
}
