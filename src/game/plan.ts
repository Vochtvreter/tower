/**
 * The farming plan (docs/specs/plan.md; the owner's ask, 2026-12-20): a short list of steps, "farm this many of
 * that, then this many of the other", that the climber works through by itself. Every rule of it is here: what a
 * step may ask for, the slots and their price in experience, where the plan sends the climbs (`planTower`, asked at
 * the gate before moving on) and how a step is counted and finished (`countPlan`). It plays only in the game itself
 * (`g.away` set) and in time away (`payAbsence`): a forecast, the bot and the tests' climbs never follow it.
 */

import { PLAN_FREE_STEPS, PLAN_GOLD, PLAN_MAX_STEPS, PLAN_XP, PLAN_STEP_GROWTH, PLAN_STEP_PRICE, TOWERS, isSummit, xpToNext } from './data';
import type { Character, Game, Plan, PlanStep } from './types';
import { hero } from './character';
import { towerGives } from './gear';
import { isAttempt, towerOpen } from './run';

/** The climber's plan as it stands, or an empty one (not stored until something is set). */
export function planOf(c: Character): Plan {
  return c.plan ?? { steps: [], slots: PLAN_FREE_STEPS, on: true, next: 1 };
}

function ensure(c: Character): Plan {
  c.plan ??= planOf(c);
  return c.plan;
}

/** How many steps the plan can hold. */
export function planSlots(c: Character): number {
  return Math.min(PLAN_MAX_STEPS, Math.max(PLAN_FREE_STEPS, planOf(c).slots));
}

/** What the slot after the last costs in experience, or null when the plan is as long as it can be. */
export function slotPrice(c: Character, slot = planSlots(c) + 1): number | null {
  if (slot > PLAN_MAX_STEPS) return null;
  return Math.round(xpToNext(c.level) * PLAN_STEP_PRICE * PLAN_STEP_GROWTH ** (slot - PLAN_FREE_STEPS - 1));
}

/** Why another step cannot be unlocked now, or null. */
export function unlockProblem(c: Character): string | null {
  const price = slotPrice(c);
  if (price === null) return `A plan has ${PLAN_MAX_STEPS} steps at the most.`;
  return c.xp >= price ? null : 'Not enough experience.';
}

/** Pay experience for one more step, for good. */
export function unlockStep(g: Game): boolean {
  const c = hero(g);
  if (unlockProblem(c)) return false;
  c.xp -= slotPrice(c)!;
  ensure(c).slots = planSlots(c) + 1;
  return true;
}

/** What a plan can farm in a tower: every material it gives (`towerGives`), then gold and experience. */
export function planTargets(towerId: string): string[] {
  const mats = towerGives(towerId);
  return mats.length ? [...mats, PLAN_GOLD, PLAN_XP] : [];
}

/** Why a step cannot be added, or null. */
export function addStepProblem(g: Game, what: string, towerId: string, n: number): string | null {
  const c = hero(g);
  if (planOf(c).steps.length >= planSlots(c)) return 'The plan is full: unlock another step, or remove one.';
  if (!towerOpen(g, towerId) || isSummit(towerId)) return 'That tower is not open to this climber.';
  if (!planTargets(towerId).includes(what)) return `Nothing in ${TOWERS[towerId]?.name ?? 'that tower'} gives it.`;
  return n >= 1 ? null : 'Ask for one at least.';
}

/** Add a step at the end of the plan. */
export function addStep(g: Game, what: string, towerId: string, n: number): boolean {
  if (addStepProblem(g, what, towerId, n)) return false;
  const p = ensure(hero(g));
  p.steps.push({ id: p.next++, what, n: Math.round(n), got: 0, tower: towerId });
  return true;
}

export function removeStep(g: Game, id: number): boolean {
  const p = hero(g).plan;
  const i = p?.steps.findIndex((s) => s.id === id) ?? -1;
  if (!p || i < 0) return false;
  p.steps.splice(i, 1);
  // The step that comes to the top starts counting from here.
  if (i === 0 && p.steps[0]) p.steps[0].got = 0;
  return true;
}

/** Move a step one place earlier (-1) or later (+1). A step that leaves the top or comes to it starts over. */
export function moveStep(g: Game, id: number, by: -1 | 1): boolean {
  const p = hero(g).plan;
  const i = p?.steps.findIndex((s) => s.id === id) ?? -1;
  const j = i + by;
  if (!p || i < 0 || j < 0 || j >= p.steps.length) return false;
  [p.steps[i], p.steps[j]] = [p.steps[j], p.steps[i]];
  if (i === 0 || j === 0) p.steps[0].got = p.steps[1].got = 0;
  return true;
}

/** Ask for a different count; a count already reached finishes the step at the next count. */
export function setStepCount(g: Game, id: number, n: number): boolean {
  const s = hero(g).plan?.steps.find((x) => x.id === id);
  if (!s || !(n >= 1)) return false;
  s.n = Math.round(n);
  return true;
}

/** Follow the plan or set it aside (it keeps its steps). */
export function setPlanOn(g: Game, on: boolean) {
  if (!g.save.classId) return;
  ensure(hero(g)).on = on;
}

/** The step being worked on: the first, while the plan is followed. */
export function planStep(c: Character): PlanStep | null {
  const p = c.plan;
  return p?.on && p.steps.length ? p.steps[0] : null;
}

/** How much of a step's thing the climber holds. */
export function heldOf(c: Character, what: string): number {
  return what === PLAN_GOLD ? c.gold : what === PLAN_XP ? c.xp : (c.mats[what] ?? 0);
}

/**
 * Where the plan sends the next climb from this gate, or undefined when it does not steer (no step, set aside, an
 * attempt's gate, or not the game itself). The first step's tower; the gate's rest asks it before moving on, so a
 * plan holds a climber who would move on, and sends it back to an older tower to farm. It goes on while the player
 * is away: the plan is the player's, and it only ever sends the climber to towers it has opened.
 */
export function planTower(g: Game): string | undefined {
  const run = g.run;
  if (g.away === undefined || !run || run.phase !== 'gate' || isAttempt(run) || !g.save.classId) return undefined;
  const step = planStep(hero(g));
  return step && towerOpen(g, step.tower) ? step.tower : undefined;
}

/**
 * Count what the first step gained since `before` (what was held of its thing then) and finish the steps it
 * completes; the next one starts from nothing. What is gained past a step's count is not carried to the next.
 */
export function countPlan(c: Character, what: string, before: number) {
  const step = planStep(c);
  if (!step || step.what !== what) return;
  const gained = heldOf(c, what) - before;
  if (!(gained > 0)) return;
  step.got += gained;
  if (step.got < step.n) return;
  const p = c.plan!;
  p.steps.shift();
  p.finished = (p.finished ?? 0) + 1;
  p.last = { what: step.what, n: step.n, tower: step.tower };
  if (p.steps[0]) p.steps[0].got = 0;
}
