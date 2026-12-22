/**
 * The game's content and tuning numbers, one module a kind under `data/`
 * from here so the rest of the game imports them from one place. Also gathers
 * every module's single-number dials into `SCALAR_DIALS` for the tuning suite.
 */

import { ALCHEMY_DIALS } from './data/alchemy';
import { CHEST_DIALS } from './data/chests';
import { MERCHANT_DIALS } from './data/merchant';
import { AWAY_DIALS } from './data/away';
import { FINAL_DIALS } from './data/final';
import { PERK_DIALS } from './data/perks';
import { PENTA_DIALS } from './data/pentagram';
import { PLAN_DIALS } from './data/plan';
import { PACT_DIALS } from './data/pacts';
import { CLASS_DIALS } from './data/classes';
import { inFamilyOrder, type ScalarDial } from './data/dials';
import { ENEMY_DIALS } from './data/enemies';
import { GEAR_DIALS } from './data/gear';
import { MOON_DIALS } from './data/moon';
import { RIFT_DIALS } from './data/rift';
import { RULE_DIALS } from './data/rules';
import { SKILL_DIALS } from './data/skills';
import { TOWER_DIALS } from './data/towers';

export * from './data/classes';
export * from './data/skills';
export * from './data/gear';
export * from './data/enemies';
export * from './data/rules';
export * from './data/towers';
export * from './data/rift';
export * from './data/away';
export * from './data/perks';
export * from './data/final';
export * from './data/pentagram';
export * from './data/pacts';
export * from './data/moon';
export * from './data/alchemy';
export * from './data/chests';
export * from './data/merchant';
export * from './data/plan';
export { retuned, tuningChanges, type ScalarDial } from './data/dials';

/**
 * Every single-number tuning constant, by its name, with the family it
 * belongs to, for the tuning suite (`tuning.ts`). Only the module that
 * declares a constant can assign it, so each data module keeps its own
 * setters (`CLASS_DIALS` and the rest); modules that import a constant see a
 * changed value at once.
 */
export const SCALAR_DIALS: Record<string, ScalarDial> = inFamilyOrder([CLASS_DIALS, SKILL_DIALS, GEAR_DIALS, ENEMY_DIALS, MOON_DIALS, RULE_DIALS, TOWER_DIALS, RIFT_DIALS, AWAY_DIALS, PERK_DIALS, FINAL_DIALS, PENTA_DIALS, PACT_DIALS, ALCHEMY_DIALS, CHEST_DIALS, MERCHANT_DIALS, PLAN_DIALS]);
