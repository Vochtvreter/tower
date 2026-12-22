/** Holds the room's scene for the canvas to paint; enemies (FoeFigure) join it. */

import { createContext } from 'preact';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { Scene } from '../render/scene';

/** The room's figures, for FoeFigure to join; null outside a room. */
export const SceneContext = createContext<Scene | null>(null);

/**
 * Holds the room's scene: every enemy drawn on canvas (FoeFigure) joins it,
 * and the room's canvas (FxLayer) paints it, under the climber and the
 * effects. It draws nothing itself.
 */
export function SceneLayer({ children }: { children: ComponentChildren }) {
  const scene = useRef<Scene>(null as unknown as Scene);
  if (!scene.current) scene.current = new Scene();
  return <SceneContext.Provider value={scene.current}>{children}</SceneContext.Provider>;
}
