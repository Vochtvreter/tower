/**
 * A climber outside the room (the class select pedestals), drawn from its rig on a
 * small canvas of its own.
 */

import { useEffect, useRef } from 'preact/hooks';
import type { ClassId } from '../game/types';
import { ui } from '../store';
import { drawHero, HERO_BOX, HERO_RIGS, newHeroLook } from '../render/hero';
import type { HeroLook } from '../render/hero';
import { addPainter, reducedMotion } from '../render/loop';
import { css } from './css';

/** Room around the climber's box that its moves reach into, as fractions of its size: sides, top, bottom. */
const REACH = { side: 0.5, top: 0.5, bottom: 0.25 };

interface HeroFigureProps {
  classId: ClassId;
  /** The climber's box in design pixels; draw it at a whole multiple of its 32px grid. */
  size: number;
  label?: string;
  /** The move to play; it starts over whenever `actId` changes. */
  act?: string | null;
  actId?: number;
}

/**
 * A climber outside the room (the pedestals on the class select screen),
 * drawn from the same rig as in a climb (render/hero.ts) on a canvas of its
 * own, standing in its stance and playing the move it is given. It takes up
 * a box of `size` in the layout; the canvas reaches past it so swings and
 * lunges are not cut off at the box's edge.
 */
export function HeroFigure({ classId, size, label, act = null, actId = 0 }: HeroFigureProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const look = useRef<HeroLook | null>(null);
  const now = performance.now();
  if (!look.current || look.current.rig !== HERO_RIGS[classId]) look.current = newHeroLook(HERO_RIGS[classId], now);
  const l = look.current;
  if (actId !== l.actId) {
    l.actId = actId;
    l.act = act;
    l.actAt = act ? now : null;
  }

  const left = size * REACH.side;
  const top = size * REACH.top;
  const width = size * (1 + 2 * REACH.side);
  const height = size * (1 + REACH.top + REACH.bottom);

  useEffect(() => {
    let ctx: CanvasRenderingContext2D | null = null;
    return addPainter((t) => {
      const el = canvas.current;
      const hero = look.current;
      if (!el || !el.isConnected || !hero) return;
      // Canvas pixels per design pixel, then per pixel of the rig's 144px box.
      const px = (ui.layout.scale || 1) * (window.devicePixelRatio || 1);
      const w = Math.round(width * px);
      const h = Math.round(height * px);
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      const g = (ctx ??= el.getContext('2d'));
      if (!g) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      const k = (px * size) / HERO_BOX.size;
      g.setTransform(k, 0, 0, k, left * px - HERO_BOX.x * k, top * px - HERO_BOX.y * k);
      drawHero(g, hero, t, k, reducedMotion());
    });
  }, [size, left, top, width, height]);

  return (
    <div class="hero-figure" style={css({ width: size, height: size })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <canvas ref={canvas} style={css({ left: -left, top: -top, width, height })} aria-hidden="true" />
    </div>
  );
}
