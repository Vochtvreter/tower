/** Graphics selection changes presentation only, independently of saves. */
import { clearBitmapCache } from './render/bitmaps';
import { installScenery } from './ui/scenery/install';
import { setStoneRefinement } from './ui/scenery/pieces';
import { setSpriteRefinement } from './ui/sprites';
import type { Graphics } from './settings';

export type GraphicsMode = 'original' | 'refined';
/** The internal mode for the player's setting (Settings' "Graphics": Enhanced or Classic). */
export function graphicsModeOf(setting: Graphics): GraphicsMode {
  return setting === 'classic' ? 'original' : 'refined';
}

let selected: GraphicsMode = 'refined';
const listeners = new Set<() => void>();

/** The playable game subscribes its UI; the standalone study needs no save store. */
export function onGraphicsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function graphicsMode(): GraphicsMode {
  return selected;
}

/** Load the approved static tower illustrations when the picker is opened in Enhanced graphics. */
export function loadTowerSelectionGraphics() {
  if (selected === 'refined' && typeof document !== 'undefined') {
    void import('./tower-selection-refined.css');
  }
}

/** Reversible art selection: combat, clocks, equipment and save data are untouched. */
export function applyGraphicsMode(mode: GraphicsMode) {
  const changed = selected !== mode;
  selected = mode;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.graphics = mode;
    // Review scenes explicitly select the accepted baseline or this candidate.
    // Normal game entries use the expanded materials; no save setting changes.
    document.documentElement.dataset.roomMaterials ??= 'expanded';
    installScenery();
  }
  setStoneRefinement(mode === 'refined');
  // The owner's call (2026-12-18): the Knight keeps his original sprite in both looks for now; the polished
  // Knight (`knightRefinement`) stays in the code, off.
  setSpriteRefinement(false);
  if (changed) {
    clearBitmapCache();
    for (const listener of listeners) listener();
  }
}
