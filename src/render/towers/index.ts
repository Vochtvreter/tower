/**
 * Gathers every later tower's enemy rigs and attack effects. A new tower file is added
 * here once.
 */

import type { FoeRig } from '../figure';
import type { FxNode } from '../fx';
import type { FoeFxParams } from '../fxKit';
import { BEACON_FOE_FX, BEACON_RIGS } from './beacon';
import { ZIGGURAT_FOE_FX, ZIGGURAT_RIGS } from './ziggurat';
import { NEEDLE_FOE_FX, NEEDLE_RIGS } from './needle';
import { SUMMIT_FOE_FX, SUMMIT_RIGS } from './summit';

/*
 * The rigs and attack effects of every tower after the first two, gathered
 * from their files here. A new tower adds its file and one entry in each
 * table below; foes.ts and effects.ts pick them up from this.
 */

export const TOWER_RIGS: Record<string, FoeRig> = { ...BEACON_RIGS, ...ZIGGURAT_RIGS, ...NEEDLE_RIGS, ...SUMMIT_RIGS };

export const TOWER_FOE_FX: Record<string, (p: FoeFxParams) => FxNode[]> = { ...BEACON_FOE_FX, ...ZIGGURAT_FOE_FX, ...NEEDLE_FOE_FX, ...SUMMIT_FOE_FX };
