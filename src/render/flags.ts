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

/**
 * What `?hide=` can leave out: the rule it adds to the stylesheet, or '' for
 * the ones the game's code reads from `HIDDEN` itself.
 */
export const HIDE_PARTS = {
  /** The room's canvas: the climber, the enemies and every effect (it is not painted either; FxLayer). */
  canvas: '.fx-canvas { visibility: hidden !important; }',
  /** The room's walls, floor, torches and doors. */
  scenery: '.scene { visibility: hidden !important; }',
  /** The name plates, health bars and shadows over the figures. */
  plates: '.plate, .shadow { visibility: hidden !important; }',
  /** Under the room: the feed, the action bar and the minimap. */
  roomui: '.room-hud { visibility: hidden !important; }',
  /** The panel on the right. */
  panel: '.panel { visibility: hidden !important; }',
  /** The bar along the top. */
  top: '.hud { visibility: hidden !important; }',
  /** Every CSS animation and transition held still. */
  still: '*, *::before, *::after { animation: none !important; transition: none !important; }',
  /** Every CSS transition, only. */
  transitions: '*, *::before, *::after { transition: none !important; }',
  /** The looping CSS animations stay on their first frame (`keepTime` never steps them). */
  loops: '',
  /** The one-off CSS animations (plates fading in, the climber's walk, the room sliding in) jump to their end. */
  moves: '',
  /** `keepTime` gives no animation a layer of its own (`will-change`). */
  layers: '',
  /** `keepTime` is not run: CSS animations run on their own, on the browser's clock. */
  beat: '',
  /** The frame gate never leaves out a frame to let a slower screen catch up (`DRAIN_MS` in frameRate.ts). */
  drain: '',
} as const;

/** The parts `?hide=` names. */
export const HIDDEN = new Set((params.get('hide') ?? '').split(',').filter((p): p is keyof typeof HIDE_PARTS => p in HIDE_PARTS));

/** Leaves out the parts `?hide=` names. Call once at startup. */
export function hideParts() {
  if (HIDDEN.size === 0) return;
  const style = document.createElement('style');
  style.textContent = [...HIDDEN].map((p) => HIDE_PARTS[p]).filter(Boolean).join('\n');
  document.head.append(style);
  console.info(`Measuring: hiding ${[...HIDDEN].join(', ')}`);
}
