/**
 * Switches for trying out the canvas renderer, read once from the page's
 * address. They are for comparing and measuring (scripts/bench.cjs), not
 * player settings:
 *
 *   ?draw=dom    draw the enemies, the climber and the effects the old way,
 *                from DOM parts and CSS (`?foes=dom` does the same)
 *   ?crowd=40    put 40 extra enemies in the room, one of each kind in turn,
 *                moving with the current enemy, to see how drawing scales with
 *                many animated figures
 */
const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);

/** Draw the room's figures and effects on the canvas; `?draw=dom` (or the older `?foes=dom`) uses the old DOM and CSS. */
export const CANVAS = params.get('draw') !== 'dom' && params.get('foes') !== 'dom';

/** Extra enemies drawn in the room. */
export const CROWD = Math.max(0, Math.min(200, Math.floor(Number(params.get('crowd')) || 0)));
