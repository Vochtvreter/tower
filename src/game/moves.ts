/**
 * The timed skills in a fight: what each does when its cooldown runs out and
 * its echo in the Needle (`SKILL_MOVES`, one entry a skill), the moves that
 * come a moment after another (`LATE_MOVES`), and the loops that fire and
 * echo them every tick.
 */

import { SKILLS, ECHO_SHARE, SEAR_TIME } from './data';
import type { CooldownSkillId, SkillId } from './data';
import type { ActKind, Character, Echo, Enemy, Game, HeroStats, Run } from './types';
import { ranked, skillNumbers, uses } from './skills';
import { hero } from './character';
import { perkQuick } from './perks';
import { skillCooldown } from './stats';
import { healHero, pageWard, pushAct, pushFx, pushLog } from './run';
import { addBurn, chill, echoLater, heroDeals, stunFor, sweep } from './combat';

/** What a skill going off works with: the climb, the climber and their stats this tick. */
interface Cast {
  g: Game;
  run: Run;
  c: Character;
  stats: HeroStats;
  n: ReturnType<typeof skillNumbers>;
  /** Timed skills hit harder with the gear's spell power. */
  spell: number;
}

/**
 * What each timed skill does when its cooldown runs out (`fire`, on the enemy
 * in front), and its echo in the Needle (`echo`, at `ECHO_SHARE`, after the
 * enemy may have gone). Keyed by `CooldownSkillId`, so a new timed skill does
 * not compile without both. An echo is the move again at part strength, with
 * these differences: it does not restart a cooldown, an echoed Shield Bash
 * does not calm the enemy, an echoed War Cry keeps the longer weakening, an
 * echoed Ward tops the ward up, an echoed Second Wind (or bow) needs no wound,
 * an echoed Bulwark is a shield of glass that halves the next hit, an echoed
 * Custard Pie does not blind and an echoed Take a Bow does not calm the enemy.
 */
const SKILL_MOVES: Record<CooldownSkillId, {
  /** Whether it goes off now its cooldown is out: some wait until they are needed. */
  ready: (k: Cast) => boolean;
  /** Bulwark's cooldown starts when its shield comes down (`enemyHits`), not when it is raised. */
  coolsLater?: boolean;
  fire: (k: Cast, e: Enemy) => void;
  echo: (k: Cast, e: Enemy | null, share: number) => void;
}> = {
  bash: {
    ready: () => true,
    fire: ({ g, run, c, stats, n, spell }, e) => {
      stunFor(e, ranked(stats.ranks, 'bashStun'));
      // Knocked back: the enemy's fury starts over. The enrage does not: it counts the whole fight.
      e.calmed = e.age ?? 0;
      // War Cry: the bash is also a roar, and the enemy hits softer for a while.
      if (uses(c, 'warcry')) {
        e.weak = n.warcryTime;
        pushFx(run, 'enemy', 'status', 'Cowed');
      }
      pushAct(run, uses(c, 'warcry') ? 'warcry' : 'bash');
      heroDeals(g, run, stats, n.bash * spell, 'Shield Bash');
    },
    echo: (k, e, share) => {
      if (!e) return;
      stunFor(e, ranked(k.stats.ranks, 'bashStun') * share);
      if (uses(k.c, 'warcry')) e.weak = Math.max(e.weak, k.n.warcryTime * share);
      echoStrike(k, k.n.bash * k.spell, share, uses(k.c, 'warcry') ? 'warcry' : 'bash', 'Shield Bash');
    },
  },
  ember: {
    ready: () => true,
    fire: (k, e) => {
      // Seared: the Beacon's mending holds off for a while. The final boss's Tide is the one sear it does not reach: only
      // Rending Light holds that off, or the glyph alone answered phase 3 for the Spellwright (round 5).
      if (!e.final) e.sear = SEAR_TIME;
      pushAct(k.run, 'ember');
      // Its ring burns the pack standing behind too (blood-moon.md, B9).
      sweep(k.g, k.run, k.stats, ranked(k.stats.ranks, 'ember') * k.spell * k.n.emberReach);
      catchFire(k, e, heroDeals(k.g, k.run, k.stats, ranked(k.stats.ranks, 'ember') * k.spell, 'Ember Glyph'));
    },
    echo: (k, e, share) => {
      if (!e) return;
      if (!e.final) e.sear = SEAR_TIME;
      catchFire(k, e, echoStrike(k, ranked(k.stats.ranks, 'ember') * k.spell, share, 'ember', 'Ember Glyph'));
    },
  },
  meteor: {
    ready: () => true,
    fire: ({ g, run, c, stats, n, spell }) => {
      pushAct(run, 'meteor');
      // The star splashes onto the pack behind.
      sweep(g, run, stats, ranked(stats.ranks, 'meteor') * spell * n.meteorReach);
      heroDeals(g, run, stats, ranked(stats.ranks, 'meteor') * spell, 'Meteor Verse');
      if (uses(c, 'quicken')) run.quick = n.quickenTime;
    },
    echo: (k, e, share) => {
      if (e) echoStrike(k, ranked(k.stats.ranks, 'meteor') * k.spell, share, 'meteor', 'Meteor Verse');
    },
  },
  frost: {
    ready: () => true,
    fire: ({ g, run, c, stats, spell }, e) => {
      chill(c, e, 1);
      pushAct(run, uses(c, 'tomb') ? 'tomb' : 'frost');
      heroDeals(g, run, stats, ranked(stats.ranks, 'frost') * spell, uses(c, 'tomb') ? 'Glacial Tomb' : 'Frost Script');
    },
    echo: (k, e, share) => {
      if (!e) return;
      chill(k.c, e, share);
      echoStrike(k, ranked(k.stats.ranks, 'frost') * k.spell, share, uses(k.c, 'tomb') ? 'tomb' : 'frost', uses(k.c, 'tomb') ? 'Glacial Tomb' : 'Frost Script');
    },
  },
  ward: {
    ready: ({ run }) => run.ward <= 0,
    fire: ({ run, stats }) => {
      run.ward = Math.round(stats.maxHp * pageWard(stats));
      pushAct(run, 'ward');
      pushFx(run, 'hero', 'ward', 'Ward');
    },
    echo: ({ run, stats }, _e, share) => {
      const full = Math.round(stats.maxHp * pageWard(stats));
      run.ward = Math.min(full, run.ward + Math.round(full * share));
      pushAct(run, 'ward', true);
      pushFx(run, 'hero', 'ward', 'Echo');
    },
  },
  secondwind: {
    ready: ({ run, stats, n }) => run.hp < stats.maxHp * n.secondwindBelow,
    fire: ({ g, run, stats }) => {
      const heal = Math.round(stats.maxHp * ranked(stats.ranks, 'secondwind'));
      healHero(g, run, stats, heal);
      pushAct(run, 'secondwind');
      pushFx(run, 'hero', 'heal', `+${heal}`);
      pushLog(run, `Second Wind restores ${heal} health.`, 'good', false, 'hp');
    },
    echo: ({ g, run, stats }, _e, share) => {
      const heal = Math.round(stats.maxHp * ranked(stats.ranks, 'secondwind') * share);
      healHero(g, run, stats, heal);
      pushAct(run, 'secondwind', true);
      pushFx(run, 'hero', 'heal', `+${heal}`);
    },
  },
  bulwark: {
    ready: ({ run }) => !run.bulwark,
    coolsLater: true,
    fire: ({ run, n }) => {
      run.bulwark = true;
      // A shield can hold more than one blow; the fraction of one carries over to the next raise.
      const blows = n.bulwarkBlows + (run.bulwarkCarry ?? 0);
      run.bulwarkHolds = Math.max(0, Math.floor(blows) - 1);
      run.bulwarkCarry = blows - Math.floor(blows);
      pushAct(run, 'bulwark');
    },
    echo: ({ run }) => {
      // A shield of glass behind the real one: the next hit lands at half.
      run.glassGuard = true;
      pushAct(run, 'bulwark', true);
    },
  },
  pin: {
    ready: () => true,
    fire: (k, e) => {
      const flash = uses(k.c, 'flash');
      pinDown(k, e, 1);
      pushAct(k.run, flash ? 'flash' : 'pin');
      heroDeals(k.g, k.run, k.stats, k.n.pin * k.spell, flash ? 'Flash of the Cross' : 'Pinning Bolt');
    },
    echo: (k, e, share) => {
      if (!e) return;
      pinDown(k, e, share);
      const flash = uses(k.c, 'flash');
      echoStrike(k, k.n.pin * k.spell, share, flash ? 'flash' : 'pin', flash ? 'Flash of the Cross' : 'Pinning Bolt');
    },
  },
  ground: {
    ready: ({ run }) => !((run.hallowed ?? 0) > 0),
    fire: ({ run, n }) => {
      run.hallowed = n.groundTime;
      pushAct(run, 'ground');
      pushFx(run, 'hero', 'ward', 'Hallowed');
    },
    echo: ({ run, n }, _e, share) => {
      run.hallowed = Math.max(run.hallowed ?? 0, n.groundTime * share);
      pushAct(run, 'ground', true);
      pushFx(run, 'hero', 'ward', 'Echo');
    },
  },
  volley: {
    ready: () => true,
    fire: (k, e) => {
      if (uses(k.c, 'heartseeker')) {
        pushAct(k.run, 'heartseeker');
        heroDeals(k.g, k.run, k.stats, heartseeker(k), 'Heartseeker', e.elite || e.boss);
        return;
      }
      pushAct(k.run, 'volley');
      const each = ranked(k.stats.ranks, 'volley') * k.spell;
      for (let i = 0; i < k.n.volleyBolts && k.run.enemy === e && e.hp > 0; i++) heroDeals(k.g, k.run, k.stats, each, i === 0 ? 'Volley' : null);
    },
    echo: (k, e, share) => {
      if (!e) return;
      if (uses(k.c, 'heartseeker')) echoStrike(k, heartseeker(k), share, 'heartseeker', 'Heartseeker');
      else echoStrike(k, ranked(k.stats.ranks, 'volley') * k.n.volleyBolts * k.spell, share, 'volley', 'Volley');
    },
  },
  beads: {
    ready: ({ run, stats, n }) => run.hp < stats.maxHp * n.beadsBelow,
    fire: ({ g, run, stats }) => {
      const heal = Math.round(stats.maxHp * ranked(stats.ranks, 'beads'));
      healHero(g, run, stats, heal);
      pushAct(run, 'beads');
      pushFx(run, 'hero', 'heal', `+${heal}`);
      pushLog(run, `Prayer Beads restore ${heal} health.`, 'good', false, 'hp');
    },
    echo: ({ g, run, stats }, _e, share) => {
      const heal = Math.round(stats.maxHp * ranked(stats.ranks, 'beads') * share);
      healHero(g, run, stats, heal);
      pushAct(run, 'beads', true);
      pushFx(run, 'hero', 'heal', `+${heal}`);
    },
  },
  custard: {
    ready: () => true,
    fire: (k, e) => {
      cream(e);
      pushAct(k.run, 'custard');
      // Encore: the second pie is already in the other hand (`LATE_MOVES`). Before this one lands: one that wins the
      // room drops it with everything else that was still to come.
      if (uses(k.c, 'encore')) (k.run.echoes ??= []).push({ skill: 'encore', at: k.run.time + k.n.encoreDelay });
      gag(k, ranked(k.stats.ranks, 'custard'), 'Custard Pie');
    },
    // A pie of glass: it hits as hard, and leaves nothing in the enemy's eyes.
    echo: (k, e, share) => {
      if (e) echoStrike(k, ranked(k.stats.ranks, 'custard') * k.spell, share, 'custard', 'Custard Pie');
    },
  },
  peel: {
    ready: () => true,
    fire: (k, e) => {
      const seltzer = uses(k.c, 'seltzer');
      pushAct(k.run, seltzer ? 'seltzer' : 'peel');
      // The hit is what puts it down: only what comes after it finds the enemy lying there.
      gag(k, k.n.peel, seltzer ? 'Seltzer Spray' : 'Banana Peel');
      slip(k, e, 1);
    },
    echo: (k, e, share) => {
      if (!e) return;
      const seltzer = uses(k.c, 'seltzer');
      echoStrike(k, k.n.peel * k.spell, share, seltzer ? 'seltzer' : 'peel', seltzer ? 'Seltzer Spray' : 'Banana Peel');
      slip(k, e, share);
    },
  },
  bow: {
    ready: ({ run, stats, n }) => run.hp < stats.maxHp * n.bowBelow,
    fire: ({ g, run, c, stats }, e) => {
      const heal = Math.round(stats.maxHp * ranked(stats.ranks, 'bow'));
      healHero(g, run, stats, heal);
      // Even the enemy claps: its fury starts over (the enrage does not, as after a Shield Bash).
      e.calmed = e.age ?? 0;
      pushAct(run, 'bow');
      pushFx(run, 'hero', 'heal', `+${heal}`);
      pushLog(run, `${c.name} takes a bow and gets ${heal} health back.`, 'good', false, 'hp');
    },
    echo: ({ g, run, stats }, _e, share) => {
      const heal = Math.round(stats.maxHp * ranked(stats.ranks, 'bow') * share);
      healHero(g, run, stats, heal);
      pushAct(run, 'bow', true);
      pushFx(run, 'hero', 'heal', `+${heal}`);
    },
  },
  cannon: {
    ready: () => true,
    fire: (k) => {
      const { g, run, c, stats, n, spell } = k;
      pushAct(run, 'cannon');
      // He bowls over the pack behind too.
      sweep(g, run, stats, ranked(stats.ranks, 'cannon') * spell * n.cannonReach);
      gag(k, ranked(stats.ranks, 'cannon'), 'Human Cannonball');
      // It lies there for whoever strikes next, one still to step up included; a room won leaves it behind (`roomCleared`).
      if (uses(c, 'cushion') && run.phase === 'fight') run.cushion = true;
    },
    echo: (k, e, share) => {
      if (!e) return;
      echoStrike(k, ranked(k.stats.ranks, 'cannon') * k.spell, share, 'cannon', 'Human Cannonball');
      if (uses(k.c, 'cushion') && k.run.phase === 'fight') k.run.cushion = true;
    },
  },
};

/**
 * Moves that come a moment after the one that began them, whatever the tower: they wait among the echoes
 * (`run.echoes`, by the skill's id), and one with nobody left to land on is lost. They are the climber's own doing, so
 * one that comes due while he is stunned waits until he is not (an echo does not).
 */
const LATE_MOVES: Partial<Record<SkillId, (k: Cast, e: Enemy) => void>> = {
  encore: (k, e) => {
    cream(e);
    pushAct(k.run, 'custard');
    gag(k, ranked(k.stats.ranks, 'custard') * k.n.encore, 'Encore');
  },
};

/** Custard on an enemy: a blow of its misses, the next one unless its last did (`enemyHits`), and it is seared as by an Ember Glyph, never the final boss (its Tide is Rending Light's alone). */
function cream(e: Enemy) {
  e.blind = true;
  if (!e.final) e.sear = Math.max(e.sear ?? 0, SEAR_TIME);
}

/** Banana Peel's slip: a stun, with the enemy down for as long as it holds; and with Seltzer Spray a slow that starts as it gets up (or at once, when the stun does not take). Not one that the peel's own hit has felled, or sent behind its shards (the Eclipse). `share` is 1, or an echo's part. */
function slip(k: Cast, e: Enemy, share: number) {
  if (k.run.enemy !== e) return;
  const stun = ranked(k.stats.ranks, 'peelStun') * share;
  const down = stunFor(e, stun);
  if (down) e.down = stun;
  if (uses(k.c, 'seltzer')) e.slow = Math.max(e.slow, k.n.seltzerTime * share + (down ? stun : 0));
}

/** One of the clown's gags lands: a sure crit while the crowd is with him (a Pratfall's `tada`), which it uses up. Returns the damage. */
function gag(k: Cast, mult: number, label: string): number {
  const sure = !!k.run.tada;
  k.run.tada = false;
  return heroDeals(k.g, k.run, k.stats, mult * k.spell, label, sure);
}

/** Pinning Bolt's hold: a slow, or with Flash of the Cross a stun (and the slow when the stun cannot land). `share` is 1, or an echo's part. */
function pinDown(k: Cast, e: Enemy, share: number) {
  if (uses(k.c, 'flash') && stunFor(e, k.n.flashStun * share)) return;
  e.slow = Math.max(e.slow, ranked(k.stats.ranks, 'pinTime') * share);
}

/** Heartseeker's one bolt: the whole volley's power, and more. */
function heartseeker(k: Cast): number {
  return ranked(k.stats.ranks, 'volley') * k.n.volleyBolts * k.n.heartseeker * k.spell;
}

/** An echo's blow: the move again at `share` of `mult`, named as the echo. Returns the damage. */
function echoStrike(k: Cast, mult: number, share: number, act: ActKind, name: string): number {
  pushAct(k.run, act, true);
  return heroDeals(k.g, k.run, k.stats, mult * share, `${name}'s echo`);
}

/** Wildfire: an Ember Glyph that landed sets the enemy burning with part of its damage. */
function catchFire(k: Cast, e: Enemy, dmg: number) {
  if (uses(k.c, 'wildfire') && k.run.enemy === e && e.hp > 0) addBurn(k.run, e, dmg * k.n.wildfire, 3);
}

function castOf(g: Game, run: Run, stats: HeroStats): Cast {
  return { g, run, c: hero(g), stats, n: skillNumbers(), spell: 1 + stats.fx.spellPower };
}

/** The climber's timed skills with their cooldowns, kept while the stats and the skills they come from stand (a step of a fight asks every time). */
let timedKept: { stats: HeroStats; skills: string[]; timed: { id: string; full: number }[] } | null = null;
function timedSkills(c: Character, stats: HeroStats): { id: string; full: number }[] {
  if (timedKept?.stats !== stats || timedKept.skills !== c.skills) {
    const timed = c.skills.filter((id) => SKILLS[id].kind === 'cooldown').map((id) => ({ id, full: skillCooldown(stats, id) }));
    timedKept = { stats, skills: c.skills, timed };
  }
  return timedKept.timed;
}

export function fireSkills(g: Game, run: Run, stats: HeroStats, dt: number) {
  const c = hero(g);
  const n = skillNumbers();
  let k: Cast | null = null;
  // Quickened Ink: for a while after a star falls, the other spells come back sooner.
  const quick = (run.quick ?? 0) > 0;
  if ((run.hallowed ?? 0) > 0) run.hallowed = Math.max(0, run.hallowed! - dt);
  if (quick) run.quick = Math.max(0, run.quick! - dt);
  // Hexbreaker (the Hunt): against the tainted, skills come back sooner.
  const edge = perkQuick(c, run.enemy);
  for (const { id, full } of timedSkills(c, stats)) {
    const cd = Math.max(0, (run.cds[id] ?? full * 0.5) - dt * (quick && id !== 'meteor' ? 1 + n.quicken : 1) * edge);
    run.cds[id] = cd;
    if (cd > 0 || !run.enemy) continue;
    // A save can name a timed skill this code does not know: it counts down and never fires.
    const move = SKILL_MOVES[id as CooldownSkillId] as (typeof SKILL_MOVES)[CooldownSkillId] | undefined;
    if (!move || !move.ready((k ??= castOf(g, run, stats)))) continue;
    const seq = run.actSeq;
    if (!move.coolsLater) run.cds[id] = full;
    move.fire(k, run.enemy);
    // Anything that fired echoes in the Needle; raising the shield does not (the block it makes does, in enemyHits).
    if (run.actSeq !== seq && id !== 'bulwark') echoLater(run, id);
  }
}

/**
 * Echoes that are due land at `ECHO_SHARE` of the skill's strength (all of it in the game): its damage, stun, slow, ward
 * or heal. The late moves land with them, as themselves, but not while the climber is `held` (stunned): they wait.
 */
export function landEchoes(g: Game, run: Run, stats: HeroStats, held = false) {
  if (!run.echoes?.length) return;
  const waits = (x: Echo) => x.at > run.time || (held && !!LATE_MOVES[x.skill as SkillId]);
  const due = run.echoes.filter((x) => !waits(x));
  if (!due.length) return;
  run.echoes = run.echoes.filter(waits);
  const k = castOf(g, run, stats);
  for (const x of due) {
    if (run.phase !== 'fight') return;
    const late = LATE_MOVES[x.skill as SkillId];
    if (late) {
      if (run.enemy) late(k, run.enemy);
      continue;
    }
    (SKILL_MOVES[x.skill as CooldownSkillId] as (typeof SKILL_MOVES)[CooldownSkillId] | undefined)?.echo(k, run.enemy, ECHO_SHARE);
  }
}
