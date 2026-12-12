// Fingerprints of how the game plays, for scripts/golden.cjs: the balance bot's journeys, forecasts from their
// checkpoints and climbs stepped frame by frame, each hashed. A refactor must leave every hash as it was
// (docs/refactoring.md, "How a step is checked").
import { createHash } from 'node:crypto';
import { CLASS_IDS, SET_ONE_ORDER } from '../src/game/data';
import { simulate } from '../src/game/forecast';
import { journeySeed, playJourney } from '../src/game/progression';
import { beginClimb, enterTower, migrateSave, step } from '../src/game/sim';
import type { ClassId, Game, Save } from '../src/game/types';

const hash = (x: unknown) => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);

/** A climb stepped at 60 frames a second from a save, the whole run hashed every half second. */
function frames(saveJson: string, towerId: string, climbs: number): string {
  const g: Game = { save: migrateSave(JSON.parse(saveJson) as Save)!, run: null };
  g.save.autoClimb = false;
  if (!enterTower(g, towerId)) return 'not open';
  const h = createHash('sha1');
  for (let n = 0; n < climbs; n++) {
    beginClimb(g);
    for (let f = 0; f < 60 * 3600 && g.run!.phase !== 'gate'; f++) {
      step(g, 1 / 60);
      if (f % 30 === 0) h.update(JSON.stringify(g.run));
    }
    h.update(JSON.stringify(g.save));
  }
  return h.digest('hex').slice(0, 12);
}

/** Every fingerprint for one class on the balance report's first seed, through `towers`, by name. */
export function golden(classId: ClassId, towers: number, climbs: number): Record<string, string> {
  const j = playJourney(classId, journeySeed(0), SET_ONE_ORDER.slice(0, towers));
  const out: Record<string, string> = { [`${classId} journey`]: hash(j) };
  for (const c of j.checkpoints) {
    const at = `${classId} ${c.towerId} F${c.floor}`;
    out[`${at} forecast`] = hash(simulate(JSON.parse(c.save) as Save, { towerId: c.towerId, climbs: 20 }));
    out[`${at} frames`] = frames(c.save, c.towerId, climbs);
  }
  return out;
}

/** Fingerprints from a save of the player's (a blood tower's door, say): a forecast and stepped climbs where it stands. */
export function goldenAt(name: string, saveJson: string, climbs: number): Record<string, string> {
  const save = migrateSave(JSON.parse(saveJson) as Save)!;
  const towerId = save.chars[save.classId!].towerId;
  return { [`${name} forecast`]: hash(simulate(save, { towerId, climbs: 20 })), [`${name} frames`]: frames(JSON.stringify(save), towerId, climbs) };
}

export { CLASS_IDS };
