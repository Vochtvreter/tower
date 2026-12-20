/** The sprite of each recipe's bottle (moon forms too), for the alchemist's page and the panel's working potions. */

import { BLOOD_IDS, PALE_IDS, POTIONS, moonOf } from '../game/data';
import type { PotionId } from '../game/data';

const PALE_ICON = {
  vigor: 'potionVigor', fury: 'potionFury', shell: 'potionShell', sun: 'potionSun', void: 'potionVoid', plenty: 'potionPlenty', sage: 'potionSage', gilt: 'potionGilt', seeker: 'potionSeeker',
  keen: 'potionKeen', quick: 'potionQuick', bulwark: 'potionBulwark', fortune: 'potionFortune', eclipse: 'potionEclipse',
};

/** The blood towers' own recipes' bottles, by sprite name, with the colour each is painted in (`sprites.ts`). */
export const BLOOD_BOTTLES: Record<string, string> = Object.fromEntries(BLOOD_IDS.map((id) => [`potion${id[0].toUpperCase()}${id.slice(1)}`, POTIONS[id].color]));

/** Every recipe's bottle, the moon forms' made from their pale recipe's (`potionBlood<Recipe>` in `sprites.ts`). */
export const POTION_ICON = {
  ...PALE_ICON,
  ...Object.fromEntries(PALE_IDS.map((id) => [moonOf(id), PALE_ICON[id].replace(/^potion/, 'potionBlood')])),
  ...Object.fromEntries(BLOOD_IDS.map((id) => [id, `potion${id[0].toUpperCase()}${id.slice(1)}`])),
} as Record<PotionId, string>;
