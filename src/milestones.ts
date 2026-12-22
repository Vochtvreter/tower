/**
 * One-time firsts for the gate card, worked out from a climb's result and remembered
 * on the climber (`c.firsts`): each climber is shown its own firsts once.
 */

import { BLOOD_FINAL_BOSS, BLOOD_SUMMIT, FINAL_BOSS, SUMMIT, TOWERS, isSummit } from './game/data';
import type { Character, RunResult } from './game/types';

/** A first worth a line on the gate card, shown once to each climber. */
export interface Milestone {
  id: string;
  title: string;
  text: string;
}

/** Every milestone, most notable first. */
const ALL: Milestone[] = [
  { id: 'reborn', title: `${BLOOD_FINAL_BOSS.name} has fallen`, text: 'This time nothing of it rises. The red drains from the moon.' },
  { id: 'moonfall', title: 'The moon is coming down', text: `With the Blood Needle cleared, ${BLOOD_FINAL_BOSS.name} takes shape on its summit. Face it from this gate or the Towers screen. Nothing locks the fight: a burning Pentagram and its pact are the power that wins it.` },
  { id: 'final', title: `${FINAL_BOSS.name} has fallen`, text: 'Its power pours up into the moon and stains it red. The Blood Moon has begun.' },
  { id: 'beneath', title: 'The seal is broken', text: 'With the last warden down, something is rising through the Needle. Face it with the new button here at the gate, or from the Towers screen, as often as you like.' },
  { id: 'trophy', title: 'First trophy', text: 'The tainted leave trophies of their kind. They buy the perks of the Hunt, a new page in Upgrades.' },
  { id: 'cleared', title: 'First tower cleared', text: 'The boss is down and every floor is yours. Left alone, your climber now earns an hour longer before it tires, and so for every tower cleared. The Hunt button at this gate now sends your climbs after the tainted.' },
  { id: 'elite', title: 'First elite beaten', text: 'Elites pay three times the experience and four times the gold.' },
  { id: 'treasure', title: 'First treasure room', text: 'Every chest holds gold.' },
  { id: 'reward', title: 'First climb reward', text: 'From floor 2 up, every climb pays gold for the floor you reach.' },
  { id: 'level', title: 'Experience for a level', text: 'Buy level 2 in Upgrades: a level gives growth in every stat and a stat point. The same experience, with gold, also trains skill points.' },
  { id: 'loot', title: 'First materials found', text: 'Monsters drop what your gear is raised with. Spend it on your three pieces in Upgrades, on the Gear page.' },
];

/** Only one is shown after a climb, so the gate card stays short; the rest wait for a later climb that earns them again. */
const PER_CLIMB = 1;

/** The kinds of room the climb got all the way through. */
function roomsPassed(result: RunResult, towerId: string): Set<string> {
  const tower = TOWERS[towerId];
  const passed = new Set<string>();
  if (!tower) return passed;
  const lastFloor = result.outcome === 'cleared' ? tower.floors.length : result.floor - 1;
  tower.floors.forEach((floor, f) => {
    // On the floor where the climb ended, only the rooms before the last one were finished.
    const end = f < lastFloor ? floor.rooms.length : f === lastFloor ? Math.max(0, floor.rooms.findIndex((r) => r.name === result.roomName)) : 0;
    for (let i = 0; i < end; i++) passed.add(floor.rooms[i].type);
  });
  return passed;
}

/**
 * The milestones this climb reached for the first time, most notable first.
 * `seen` are the ones already celebrated; `levels` is how many levels the climber's experience would buy.
 */
export function newMilestones(result: RunResult, towerId: string, levels: number, seen: readonly string[]): Milestone[] {
  const passed = roomsPassed(result, towerId);
  const attempt = isSummit(towerId);
  const earned: Record<string, boolean> = {
    final: towerId === SUMMIT.id && result.outcome === 'cleared',
    reborn: towerId === BLOOD_SUMMIT.id && result.outcome === 'cleared',
    moonfall: towerId === BLOOD_SUMMIT.requires && result.outcome === 'cleared',
    beneath: towerId === SUMMIT.requires && result.outcome === 'cleared',
    trophy: Object.keys(result.trophies ?? {}).length > 0,
    cleared: !attempt && result.outcome === 'cleared',
    elite: passed.has('elite'),
    treasure: passed.has('treasure'),
    reward: result.reward > 0,
    level: !attempt && levels > 0,
    loot: Object.keys(result.mats).length > 0,
  };
  return ALL.filter((m) => earned[m.id] && !seen.includes(m.id)).slice(0, PER_CLIMB);
}

/** Work out this climb's milestones and remember them on the climber, so each shows once for each climber. */
export function claimMilestones(c: Character, result: RunResult, towerId: string, levels: number): Milestone[] {
  const fresh = newMilestones(result, towerId, levels, c.firsts ?? []);
  if (fresh.length) c.firsts = [...(c.firsts ?? []), ...fresh.map((m) => m.id)];
  return fresh;
}
