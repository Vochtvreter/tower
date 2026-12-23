/**
 * The simulation's tick (`step`) and its public face. The climb is split by
 * job (`run.ts`, `combat.ts`, `moves.ts`, `actions.ts`, `upgrades.ts`, and the gear, stats,
 * skills, climber and save modules before them); this module passes on what
 * code outside `src/game/` may use, so everything there imports from `./sim`.
 */

import { FINAL_PHASES, SKILLS, TOLL_SLOW, T_WALK, SEAR_TIME, swingHead, swingOf } from './data';
import type { Enemy, Game, HeroStats, Run } from './types';
import { ranked, skillNumbers, uses } from './skills';
import { hero } from './character';
import { cleaveEvery } from './stats';
import { pactPowers } from './pentagram';
import { chestWords, openChest } from './chest';
import { earnRate } from './away';
import { alchemyBusy, keepUp, tickAlchemy, tickFinds, tickPotions } from './alchemy';
import { tickMerchant } from './merchant';
import { countPlan, heldOf, planStep, planTower } from './plan';
import { ACT_LIFE, stepUp, beginClimb, enterRoom, enterTower, onwardTower, seeClear, finishRun, healHero, idleAtGate, noteReached, pushAct, pushLog, roomCleared, setPhase, statsAt } from './run';
import { echoBlow, enemyHits, heroDeals, lastRites, moonOnClimber, openWound, paceOf, sealCloses, sweep, stepPack, tickBleed, tickEnemy, tickPact, tickPoison, unholy, wearOff } from './combat';
import { fireSkills, landEchoes } from './moves';

export * from './gear';
export * from './alchemy';
export * from './rift';
export * from './pentagram';
export * from './chest';
export * from './merchant';
export * from './perks';
export * from './stats';
export * from './shown';
export * from './skills';
export * from './character';
export { awayWindow, earningSeconds, rateAfter, earnRate } from './away';
export { rand } from './random';
export * from './save';
export { currentRoom, climbing, atGate, currentTower, ruleHere, statsAt, hitHere, towerOpen, floorsBeaten, totalRooms, runDepth, enterTower, beginClimb, touchGate, idleAtGate, seeClear, retreat, endClimb, underwayOf, resumeClimb, noteReached, towerPay, payAt, floorReward, ruleOf, attemptFinal, finalOpen, summitNow, bloodMoon, isAttempt, firstBossFight, huntProblem, hunting, setHunt, setOnward, onwardTower, wardTop } from './run';
export { seaMends } from './combat';
export { addStep, addStepProblem, countPlan, heldOf, moveStep, planOf, planSlots, planStep, planTargets, planTower, removeStep, setPlanOn, setStepCount, slotPrice, unlockProblem, unlockStep } from './plan';
export { levelUp, chooseClass, classProblem, classesShown, findClass, newClassWaiting, seeClasses, allocate, train, rankUp, learn, buildProblem, applyBuild } from './actions';
export * from './upgrades';

/** One tick of a fight: skills fire and echo, the enemy burns or mends, the climber swings, then the enemy does. */
function stepFight(g: Game, run: Run, stats: HeroStats, dt: number) {
  // Heals and wards echo between enemies too; strikes with nobody to hit are lost.
  if (!run.enemy && run.echoes?.length) landEchoes(g, run, statsAt(g));
  if (!run.enemy) {
    run.timer -= dt;
    if (run.timer <= 0) {
      run.enemy = stepUp(run);
      run.enemyAttackSeq = 0;
      run.enemyHurtSeq = 0;
      run.roomIndex++;
      run.swing = swingHead(statsAt(g).speed);
      if (!run.enemy) roomCleared(g, run, true);
    }
    return;
  }
  const c = hero(g);
  if ((run.safe ?? 0) > 0) run.safe = Math.max(0, run.safe! - dt);
  // Stunned (the final boss's Toll): no skills and no swings until it wears off.
  const held = (run.stunned ?? 0) > 0;
  if (held) run.stunned = Math.max(0, run.stunned! - dt);

  if (!held) fireSkills(g, run, stats, dt);
  landEchoes(g, run, stats, held);
  if (run.phase !== 'fight' || !run.enemy) return;
  tickPact(g, run, stats, dt);
  if (run.phase !== 'fight' || !run.enemy) return;
  if (tickEnemy(g, run, dt) || run.phase !== 'fight' || !run.enemy) return;

  const n = skillNumbers();
  // Under the moon: Web slows the climber's swings and Coil holds them, and the Red Beam burns.
  const pace = moonOnClimber(g, run, stats, dt);
  if (run.phase !== 'fight') return;
  // Requiem quickens the climber for a while after a kill. Speed past the knee makes each swing heavier, not sooner (`swingOf`).
  const { rate, heft } = swingOf(stats.speed * ((run.requiem ?? 0) > 0 ? 1 + pactPowers(c).requiem[0] : 1));
  if (!held) run.swing += dt * rate * pace;
  while (run.swing >= 1 && run.enemy && run.phase === 'fight') {
    run.swing -= 1;
    run.hits++;
    // A swing stands for `heft` plain hits, and what comes every so many hits comes as often as it did: `count(nth)`
    // is how many of the hits this swing stands for were the nth (0 or 1 for a plain swing, as before).
    const before = run.plain ?? run.hits - 1;
    run.plain = before + heft;
    const count = (nth: number) => Math.floor(run.plain! / nth + 1e-9) - Math.floor(before / nth + 1e-9);
    let mult = 1;
    let label: string | null = null;
    let special = 0;
    // Cleave comes every so many hits.
    if (uses(c, 'cleave')) {
      run.cleave = (run.cleave ?? 0) + heft;
      special = Math.min(heft, Math.floor(run.cleave / cleaveEvery() + 1e-9));
      if (special > 0) {
        run.cleave -= special * cleaveEvery();
        mult = ranked(stats.ranks, 'cleave');
        label = 'Cleave';
      }
    }
    // Hallowed Bolt: every so many shots is blessed, and bites deeper on the moon-touched and the tainted.
    if (!label && uses(c, 'hallowed') && (special = Math.min(heft, count(SKILLS.hallowed.nth!))) > 0) {
      const e = run.enemy;
      // Last Rites: a blessed bolt finishes an enemy near its end (a boss takes it harder instead).
      if (uses(c, 'lastrites') && !e.boss && !e.final && e.hp < e.maxHp * n.ritesBelow) {
        pushAct(run, 'hallowed');
        lastRites(g, run);
        continue;
      }
      mult = ranked(stats.ranks, 'hallowed') * (unholy(c, e) ? 1 + n.hallowedHoly : 1) * (uses(c, 'lastrites') && (e.boss || e.final) && e.hp < e.maxHp * n.ritesBelow ? n.ritesBoss : 1);
      label = 'Hallowed Bolt';
      // Holy fire sears: the Beacon's mending holds off a while, as after an Ember Glyph (not the final boss's Tide).
      if (!e.final) e.sear = Math.max(e.sear ?? 0, SEAR_TIME);
    }
    // Rend: the wide swing is a cut that leaves the wound open.
    const rends = !!label && uses(c, 'rend');
    const struck: Enemy | null = run.enemy;
    const blessed = label === 'Hallowed Bolt';
    pushAct(run, rends ? 'rend' : blessed ? 'hallowed' : label ? 'cleave' : 'attack');
    // Cleave sweeps the pack behind the one it lands on (Rend's wound stays on the one in front); a Hallowed Bolt pierces
    // it: as many of them as the swing stands for.
    if (label) sweep(g, run, stats, mult * (blessed ? n.hallowedReach : n.cleaveReach), Infinity, special);
    // The plain hits the swing stands for land as plain hits and the wide or blessed ones as theirs, each weighed by
    // armor at its own size (one blended blow got through armor worse than the hits it stood for).
    if (label && heft - special > 1e-9) heroDeals(g, run, stats, 1, null, false, heft - special);
    if (run.enemy === struck && run.phase === 'fight') heroDeals(g, run, stats, mult, label, false, label ? special : heft);
    if (rends) openWound(run, struck, n.rendTime);
    const storms = uses(c, 'storm') ? count(SKILLS.storm.nth!) : 0;
    if (run.enemy && storms > 0) {
      pushAct(run, 'storm');
      // Storm Canto chains once, to the nearest of the pack behind.
      sweep(g, run, stats, ranked(stats.ranks, 'storm') * n.stormReach, 1, storms);
      heroDeals(g, run, stats, ranked(stats.ranks, 'storm'), 'Storm Canto', false, storms);
    }
  }
  if (run.phase !== 'fight' || !run.enemy) return;
  // The pack behind the one in front strikes on its own timers.
  if (run.pack?.length && stepPack(g, run, stats, dt)) return;

  const e: Enemy = run.enemy;
  e.age = (e.age ?? 0) + dt;
  if (sealCloses(g, run)) return;
  if (wearOff(e, dt)) return;
  // The final boss's Echo: its last blow lands again, at part strength (less with Stillness).
  if (e.echoAt !== undefined && run.time >= e.echoAt) {
    e.echoAt = undefined;
    echoBlow(g, run, stats);
    if (run.phase !== 'fight' || run.enemy !== e) return;
  }
  e.timer -= dt * paceOf(run, e) * (1 - pactPowers(c).snare);
  if (e.timer <= 0) {
    // The Toll's blows come slowly.
    e.timer += e.interval * (e.final && FINAL_PHASES[(e.phase ?? 1) - 1]?.id === 'toll' ? TOLL_SLOW : 1);
    enemyHits(g, run, stats);
  }
}

/** Advance the simulation by dt seconds (use small fixed steps). */
export function step(g: Game, dt: number) {
  // The farming plan counts what its first step gains in the step (`countPlan`): the climb only ever adds to it.
  const planned = g.away !== undefined && g.save.classId ? planStep(hero(g)) : null;
  const before = planned ? heldOf(hero(g), planned.what) : 0;
  stepClimb(g, dt);
  if (planned) countPlan(hero(g), planned.what, before);
}

function stepClimb(g: Game, dt: number) {
  const run = g.run;
  if (!run) return;

  // The alchemist condenses and brews on whatever the climber does, at the gate too.
  if (alchemyBusy(hero(g))) tickAlchemy(hero(g), dt);
  // The merchant's time runs in the game itself only (`g.away` is set there alone): forecasts and the bot never meet him.
  if (g.away !== undefined) tickMerchant(hero(g), dt);

  if (run.phase === 'gate') {
    if (!idleAtGate(g)) {
      run.timer -= dt;
      if (run.timer <= 0) {
        // The plan sends the climb where its first step farms (and holds a climber who would move on); without one, a
        // climber who moves on sets off in the tower this one's clear opened. Either answers the clear's card.
        const planned = planTower(g);
        const next = planned === undefined ? onwardTower(g) : planned === run.towerId ? null : planned;
        if (next) {
          seeClear(g);
          enterTower(g, next);
        }
        beginClimb(g);
      }
    }
    return;
  }

  let stats: HeroStats | null = null;
  if (run.phase !== 'dead' && run.phase !== 'victory') {
    run.time += dt;
    // The potions working run on while the climber climbs (never at the gate).
    if (hero(g).alchemy) tickPotions(hero(g), dt);
    if (g.away !== undefined) keepUp(hero(g));
    // The alchemist's finds come with the time climbed in their tower, at what the time earns (away, less): in the
    // game itself only (`g.away` is set there alone), so a forecast, the bot and a time away's sample never find one.
    if (g.away !== undefined) tickFinds(hero(g), run.towerId, dt * earnRate(g));
    stats = statsAt(g);
    let regen = stats.regen;
    // Unbroken: a knight below half health pulls himself back together.
    if (uses(hero(g), 'unbroken') && run.hp < stats.maxHp * skillNumbers().unbrokenBelow) regen += stats.maxHp * skillNumbers().unbroken;
    if (regen > 0 && run.hp > 0) healHero(g, run, stats, regen * dt);
    tickPoison(g, run, stats, dt);
    if (run.hp <= 0) return;
    tickBleed(g, run, stats, dt);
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
        noteReached(g, run.towerId, run.floor + 1);
        if (run.floor === run.beatenBefore + 1) pushLog(run, `New best: floor ${run.floor + 1}.`, 'gold');
        enterRoom(g, run);
      }
      break;
    case 'fight':
      stepFight(g, run, stats ?? statsAt(g), dt);
      break;
    case 'loot':
      run.timer -= dt;
      if (run.timer <= 0) {
        const loot = openChest(g, run);
        pushLog(run, `The chest holds ${chestWords(loot)}.`, 'gold');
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
