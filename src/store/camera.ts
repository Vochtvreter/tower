/**
 * The camera between the tower map and the room: `setCamera` for the player,
 * `moveCamera` and `jumpCamera` for the rest of the store, and
 * `stepCamera`, which wakes the layer it is going to a step a frame before
 * the zoom starts (see `WakeStep`).
 */

import { notify, notifySoon } from './redraw';
import { game, ui } from './state';
import type { Camera, WakeStep } from './state';

export function setCamera(camera: Camera) {
  moveCamera(camera);
  notify();
}

/**
 * Send the camera to a view. It moves a few frames later: waking a layer that
 * has been asleep out of view costs a render, then a restyle and a paint of
 * the whole view, and each gets a frame of its own (stepCamera) instead of
 * all landing in the frame the zoom starts in, which made it stutter.
 */
export function moveCamera(camera: Camera) {
  ui.cameraNext = camera === ui.camera ? null : camera;
  const w = ui.waking;
  // A layer that is already awake is drawn again first (the gate card that
  // appears when a climb ends), in a frame of its own.
  if (w && w.to === ui.cameraNext) {
    if (w.step === 'shown') w.step = 'stale';
  } else wakeLayer(ui.cameraNext);
}

/** Start waking a camera layer out of view, unless it already is. */
function wakeLayer(camera: Camera | null) {
  if ((ui.waking?.to ?? null) !== camera) ui.waking = camera ? { to: camera, step: 'asleep' } : null;
}

/** Put the camera on a view at once, with no zoom worth smoothing (a new screen or tower). */
export function jumpCamera(camera: Camera) {
  ui.camera = camera;
  ui.cameraNext = null;
  ui.waking = null;
}

/** What comes after each step of waking a layer (see WakeStep). */
const WAKE_NEXT: Record<WakeStep, WakeStep> = { asleep: 'drawn', drawn: 'shown', shown: 'shown', stale: 'redrawn', redrawn: 'shown' };

/**
 * Once a frame, the layer the camera is going to takes a step towards being
 * in view (WakeStep), and once it is shown (or redrawn) the camera moves. A
 * climb that has ended (the climber fell or won) goes back to the tower, so
 * the tower starts waking as soon as it ends. Says whether the page needs a
 * redraw.
 */
export function stepCamera(): boolean {
  const phase = game.run?.phase;
  const ending = ui.screen === 'main' && (phase === 'dead' || phase === 'victory') && ui.camera !== 'tower';
  wakeLayer(ui.cameraNext ?? (ending ? 'tower' : null));
  const w = ui.waking;
  if (!w) return false;
  const ready = w.step === 'shown' || w.step === 'redrawn';
  if (!ready || ui.cameraNext !== w.to) {
    const step = WAKE_NEXT[w.step];
    if (step === w.step) return false;
    w.step = step;
    return true;
  }
  ui.camera = w.to;
  ui.cameraNext = null;
  ui.waking = null;
  notifySoon();
  return false;
}
