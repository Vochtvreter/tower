/**
 * How the Unsealed, the final boss, moves and strikes: the Eclipse's rig in
 * its own art, with the five broken seals turning slowly about it.
 */

import type { FoeRig } from '../figure';
import type { FxNode } from '../fx';
import type { FoeFxParams } from '../fxKit';
import { loop } from '../rigKit';
import { NEEDLE_FOE_FX, NEEDLE_RIGS } from './needle';

const BLOOD = '#d8343f';
const eclipse = NEEDLE_RIGS.eclipse;

const unsealed: FoeRig = {
  ...eclipse,
  parts: [
    ...eclipse.parts.map((part) => ({
      ...part,
      art: part.art.replace('eclipse', 'unsealed'),
      glow: part.glow && { ...part.glow, color: BLOOD },
    })),
    {
      art: 'unsealedSeals',
      pivot: [0.5, 0.427],
      glow: { color: '#fff0e0', radius: 3 },
      // the seals drift round it, a little faster and slower as it breathes
      idle: loop(
        40,
        [
          [0, { rot: 0 }],
          [1, { rot: 360 }],
        ],
        false,
        'linear',
      ),
      die: eclipse.parts[0].die,
    },
  ],
};

export const SUMMIT_RIGS: Record<string, FoeRig> = { unsealed };

/** It strikes as the Eclipse does: lances of corona, then hands of shadow. */
export const SUMMIT_FOE_FX: Record<string, (p: FoeFxParams) => FxNode[]> = { unsealed: NEEDLE_FOE_FX.eclipse };
