/** Size of the fixed stage the whole game is drawn on. */
export const STAGE_W = 1420;
export const STAGE_H = 800;

/**
 * How large to draw the stage in a window. It shrinks to fit small windows,
 * but is not stretched to fill large ones: above its natural size it only
 * grows in half steps, and always leaves a margin around itself.
 */
export function stageScale(width: number, height: number): number {
  const fit = Math.min(width / STAGE_W, height / STAGE_H);
  if (fit <= 1) return fit;
  return Math.max(1, Math.floor(fit * 0.94 * 2) / 2);
}
