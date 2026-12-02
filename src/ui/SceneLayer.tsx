import { createContext } from 'preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { ui } from '../store';
import { addPainter, reducedMotion } from '../render/loop';
import { Scene } from '../render/scene';
import { css } from './css';

/** The scene canvas figures inside it draw on; null outside a scene. */
export const SceneContext = createContext<Scene | null>(null);

/**
 * One canvas over the whole room scene, for every figure drawn on canvas
 * (FoeFigure). Preact only places it; the canvas loop (render/loop.ts) paints
 * it every frame. It sits above the room and the enemy's plate and shadow,
 * and below the enemy's status effects, the climber and the floating numbers
 * (see `.scene-canvas` in foes.css).
 */
export function SceneLayer({ width, height, children }: { width: number; height: number; children: ComponentChildren }) {
  const scene = useRef<Scene>(null as unknown as Scene);
  if (!scene.current) scene.current = new Scene();
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(
    () =>
      addPainter((now) => {
        const el = canvas.current;
        const s = scene.current;
        // Nothing to paint while the room is out of view (its camera layer is asleep).
        if (!el || !el.isConnected || el.closest('.asleep')) return;
        if (s.figures.size === 0 && !s.dirty) return;
        // Device pixels per design pixel: the game's scale, the room's zoom and the screen.
        const px = (ui.layout.scale || 1) * ui.layout.roomZoom * (window.devicePixelRatio || 1);
        const w = Math.round(width * px);
        const h = Math.round(height * px);
        if (el.width !== w || el.height !== h) {
          el.width = w;
          el.height = h;
        }
        const g = el.getContext('2d');
        if (!g) return;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, w, h);
        g.setTransform(px, 0, 0, px, 0, 0);
        s.paint(g, now, px, reducedMotion());
      }),
    [width, height],
  );

  return (
    <SceneContext.Provider value={scene.current}>
      {children}
      <canvas ref={canvas} class="scene-canvas" style={css({ width, height })} aria-hidden="true" />
    </SceneContext.Provider>
  );
}
