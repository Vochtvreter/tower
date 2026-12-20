/** The sprite of each recipe's bottle (moon forms too), for the alchemist's page and the panel's working potions. */

import { PALE_IDS, moonOf } from '../game/data';
import type { PotionId } from '../game/data';

const PALE_ICON = {
  vigor: 'potionVigor', fury: 'potionFury', shell: 'potionShell', sun: 'potionSun', void: 'potionVoid', plenty: 'potionPlenty', sage: 'potionSage', gilt: 'potionGilt', seeker: 'potionSeeker',
  keen: 'potionKeen', quick: 'potionQuick', bulwark: 'potionBulwark', fortune: 'potionFortune', eclipse: 'potionEclipse',
};

/** Every recipe's bottle, the moon forms' made from their pale recipe's (`potionBlood<Recipe>` in `sprites.ts`). */
export const POTION_ICON = { ...PALE_ICON, ...Object.fromEntries(PALE_IDS.map((id) => [moonOf(id), PALE_ICON[id].replace(/^potion/, 'potionBlood')])) } as Record<PotionId, string>;
