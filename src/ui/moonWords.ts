/**
 * The Blood Moon's packs and moon moves in words, where the player meets them (QA systems 2.6): the gate and the
 * Towers screen's line for a blood tower with its monsters' moves in a tip, the room's "A pack of N", and a
 * moon-touched monster's name. Read from `MOON_MOVES` and the tower's pools, never a monster's name.
 */

import { CLASS_SKILLS, ENEMIES, MOON_MOVES, PACK_FROM, SKILLS, TOWERS, monsterName } from '../game/data';
import type { MoonMove } from '../game/data';
import type { Character, Enemy } from '../game/types';
import { packReach } from '../game/sim';

const moveOfType = (type: string): MoonMove | undefined => (MOON_MOVES as Partial<Record<string, MoonMove>>)[type];

/** A blood tower's line for the gate and the Towers screen, and its tip naming every monster's move; null elsewhere. */
export function moonIntro(towerId: string): { line: string; tip: string } | null {
  const tower = TOWERS[towerId];
  if (!tower?.moon) return null;
  const types = [...new Set([...tower.pools.flatMap((p) => p.types), tower.boss])];
  const moves = types.flatMap((type) => {
    const move = moveOfType(type);
    return move ? [`${monsterName(type, ENEMIES[type]?.name ?? type, true)} · ${move.name}: ${move.text}`] : [];
  });
  return {
    line: `Under the Blood Moon: monsters come in packs from floor ${PACK_FROM}, and each has a moon move.`,
    tip: `A pack fights at once: the one in front and the ones behind all strike. Every monster here has a move of its own.\n${moves.join('\n')}`,
  };
}

/** The tip on "A pack of N": how a pack fights, which of the climber's skills reach past the one in front, and the room's count. */
export function packTip(c: Character, size: number, inRoom: number): string {
  const reach = [...new Set([...CLASS_SKILLS[c.classId], ...c.skills])].filter((id) => packReach(id)).map((id) => SKILLS[id].name);
  const behind = size - 1 === 1 ? 'so does the one behind' : `so do the ${size - 1} behind`;
  const skills = reach.length ? ` Your ${list(reach)} also ${reach.length === 1 ? 'reaches' : 'reach'} past the one in front.` : '';
  return `They fight at once: the one in front strikes, and ${behind}.${skills} ${inRoom} ${inRoom === 1 ? 'enemy' : 'enemies'} in this room.`;
}

/** A moon-touched monster's move, for the tip on its name; null for one without. */
export function moonTip(e: Enemy): { title: string; body: string } | null {
  const move = e.moon && !e.final ? moveOfType(e.type) : undefined;
  return move ? { title: `Moon-touched · ${move.name}`, body: move.text } : null;
}

function list(words: string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
