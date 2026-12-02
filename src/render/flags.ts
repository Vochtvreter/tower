/**
 * Switches for trying out the canvas renderer, read once from the page's
 * address. They are for comparing and measuring (scripts/bench.cjs), not
 * player settings:
 *
 *   ?foes=dom    draw every enemy from CSS parts, as before the canvas rigs
 *   ?crowd=40    put 40 extra enemies in the room, one of each kind in turn,
 *                moving with the current enemy, to see how drawing scales with
 *                many animated figures
 */
const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);

/** Draw enemies that have a canvas rig (render/foes.ts) on a canvas. */
export const CANVAS_FOES = params.get('foes') !== 'dom';

/** Extra enemies drawn in the room. */
export const CROWD = Math.max(0, Math.min(200, Math.floor(Number(params.get('crowd')) || 0)));
