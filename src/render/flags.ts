/**
 * A switch for measuring the canvas renderer, read once from the page's
 * address. It is for measuring (scripts/bench.cjs), not a player setting:
 *
 *   ?crowd=40    put 40 extra enemies in the room, one of each kind in turn,
 *                moving with the current enemy, to see how drawing scales with
 *                many animated figures
 */
const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);

/** Extra enemies drawn in the room. */
export const CROWD = Math.max(0, Math.min(200, Math.floor(Number(params.get('crowd')) || 0)));
