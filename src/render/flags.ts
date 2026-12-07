/**
 * Switches for measuring what the game costs to draw, read once from the
 * page's address. They are for measuring (scripts/bench.cjs, or a player's
 * own machine with the browser's task manager open), not player settings:
 *
 *   ?crowd=40    put 40 extra enemies in the room, one of each kind in turn,
 *                moving with the current enemy, to see how drawing scales with
 *                many animated figures
 *   ?hide=canvas,panel   leave parts of the screen out (`HIDE_PARTS`), to find
 *                which one costs what; `canvas` also stops painting the room's
 *                canvas, and `still` holds every CSS animation
 */
const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);

/** Extra enemies drawn in the room. */
export const CROWD = Math.max(0, Math.min(200, Math.floor(Number(params.get('crowd')) || 0)));

/** What `?hide=` can leave out, and the stylesheet's names for it. */
export const HIDE_PARTS = {
  /** The room's canvas: the climber, the enemies and every effect (it is not painted either). */
  canvas: '.fx-canvas',
  /** The room's walls, floor, torches and doors. */
  scenery: '.scene',
  /** The name plates, health bars and shadows over the figures. */
  plates: '.plate, .shadow',
  /** Under the room: the feed, the action bar and the minimap. */
  roomui: '.room-hud',
  /** The panel on the right. */
  panel: '.panel',
  /** The bar along the top. */
  top: '.hud',
  /** Every CSS animation and transition held still. */
  still: '',
} as const;

/** The parts `?hide=` names. */
export const HIDDEN = new Set((params.get('hide') ?? '').split(',').filter((p): p is keyof typeof HIDE_PARTS => p in HIDE_PARTS));

/** Leaves out the parts `?hide=` names. Call once at startup. */
export function hideParts() {
  if (HIDDEN.size === 0) return;
  const rules = [...HIDDEN].map((p) => (p === 'still' ? '*, *::before, *::after { animation: none !important; transition: none !important; }' : `${HIDE_PARTS[p]} { visibility: hidden !important; }`));
  const style = document.createElement('style');
  style.textContent = rules.join('\n');
  document.head.append(style);
  console.info(`Measuring: hiding ${[...HIDDEN].join(', ')}`);
}
