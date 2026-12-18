/** The partial graphics study changes presentation only, independently of saves. */
import { clearBitmapCache } from './render/bitmaps';
import { installScenery } from './ui/scenery/install';
import { setStoneRefinement } from './ui/scenery/pieces';
import { setSpriteRefinement } from './ui/sprites';

export type GraphicsMode = 'original' | 'refined';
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

/** Reversible art selection: combat, clocks, equipment and save data are untouched. */
export function applyGraphicsMode(mode: GraphicsMode) {
  const changed = selected !== mode;
  selected = mode;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.graphics = mode;
    installScenery();
  }
  setStoneRefinement(mode === 'refined');
  setSpriteRefinement(mode === 'refined');
  if (changed) {
    clearBitmapCache();
    for (const listener of listeners) listener();
  }
}
