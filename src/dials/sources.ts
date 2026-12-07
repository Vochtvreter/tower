/**
 * The source text the dials page reads what each number is for from: every
 * data module (`src/game/data/`) for the single-number dials, and `skills.ts`
 * for the skill numbers.
 */

/** Every data module's source, one after another. */
export const DATA_SRC = Object.values(import.meta.glob<string>('../game/data/*.ts', { eager: true, query: '?raw', import: 'default' })).join('\n');

export { default as SKILLS_SRC } from '../game/skills.ts?raw';
