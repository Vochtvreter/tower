/** Graphics selection changes presentation only, independently of saves. */
import { clearBitmapCache } from './render/bitmaps';
import { installScenery } from './ui/scenery/install';
import { setStoneRefinement } from './ui/scenery/pieces';
import { setActorRefinement, setSpriteRefinement } from './ui/sprites';
import { setActorSheetOverrides } from './ui/actorSheetRegistry';
import type { Graphics } from './settings';

export type GraphicsMode = 'original' | 'refined';
/** The internal mode for the player's setting (Settings' "Graphics": Enhanced or Classic). */
export function graphicsModeOf(setting: Graphics): GraphicsMode {
  return setting === 'classic' ? 'original' : 'refined';
}

let selected: GraphicsMode = 'refined';
const listeners = new Set<() => void>();
let actorSheetRequest = 0;

/** Enhanced sheets load lazily; changing back to Classic cancels any in-flight registry selection. */
function loadActorSheets(enabled: boolean) {
  const request = ++actorSheetRequest;
  setActorSheetOverrides();
  if (!enabled) return;
  void import('./ui/actorSheetAssets').then(module => {
    if (request !== actorSheetRequest) return;
    setActorSheetOverrides(module.actorSheetOverrides());
    for (const listener of listeners) listener();
  }).catch(error => {
    if (request === actorSheetRequest) console.warn('Enhanced actor sheets could not load; original sheets remain available.', error);
  });
}

/** The playable game subscribes its UI; the standalone study needs no save store. */
export function onGraphicsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let bloodSheet = false;

/** Load the approved static tower illustrations in Enhanced graphics: once the game stands, or when the picker is opened before that. */
export function loadTowerSelectionGraphics() {
  if (selected === 'refined' && typeof document !== 'undefined') {
    void import('./tower-selection-refined.css');
    void import('./tower-selection-blood.css').then(() => (bloodSheet = true));
  }
}

/** Whether the blood towers' illustrations stand over their shapes, whose own pictures then need no painting. */
export function bloodTowersCovered(): boolean {
  return bloodSheet && selected === 'refined';
}

const bloodTowers = import.meta.glob<string>('./assets/refinement/blood-tower-*.webp', { eager: true, query: '?url', import: 'default' });

let held: HTMLImageElement[] = [];

/**
 * Fetch the blood towers' pictures ahead of the picker: the browser asks for a stylesheet's picture only as it is drawn.
 * They are held on to: let go of, a picker first opened after the server's ten minutes asks about each again and stands empty meanwhile.
 */
export function loadBloodTowers() {
  if (selected !== 'refined' || held.length || typeof Image === 'undefined') return;
  held = Object.values(bloodTowers).map((url) => Object.assign(new Image(), { src: url }));
}

/** Reversible art selection: combat, clocks, equipment and save data are untouched. */
export function applyGraphicsMode(mode: GraphicsMode) {
  const changed = selected !== mode;
  selected = mode;
  const actorsChanged = setActorRefinement(mode === 'refined');
  if (actorsChanged) loadActorSheets(mode === 'refined');
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.graphics = mode;
    if (mode === 'refined') document.documentElement.dataset.actorFinish = 'forged';
    else delete document.documentElement.dataset.actorFinish;
    // Review scenes explicitly select the accepted baseline or this candidate.
    // Normal game entries use the expanded materials; no save setting changes.
    document.documentElement.dataset.roomMaterials ??= 'expanded';
    installScenery();
  }
  setStoneRefinement(mode === 'refined');
  // The earlier Knight-only proposal stays off; Enhanced uses the approved complete actor treatment.
  setSpriteRefinement(false);
  if (changed || actorsChanged) {
    clearBitmapCache();
    for (const listener of listeners) listener();
  }
}
