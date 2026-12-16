/** The sprite of each recipe's bottle, for the alchemist's page and the panel's working potions. */

import type { PotionId } from '../game/data';

export const POTION_ICON: Record<PotionId, string> = {
  vigor: 'potionVigor', fury: 'potionFury', shell: 'potionShell', sun: 'potionSun', void: 'potionVoid', plenty: 'potionPlenty', sage: 'potionSage', gilt: 'potionGilt', seeker: 'potionSeeker',
  keen: 'potionKeen', quick: 'potionQuick', bulwark: 'potionBulwark', fortune: 'potionFortune', eclipse: 'potionEclipse',
};
