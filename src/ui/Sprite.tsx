/**
 * The `Sprite` component: a named piece of pixel art (sprites.ts) drawn as an
 * SVG at any size.
 */

import type { CSSProperties } from 'preact';
import { spriteArt } from './sprites';

interface SpriteProps {
  name: string;
  size: number;
  class?: string;
  label?: string;
  style?: CSSProperties;
}

/**
 * Render a named sprite at any pixel size. Icons and effects are drawn at
 * double their source resolution, with an outline unless they are flat; the
 * Lantern-lit figures are drawn as they are. A hairline stroke in each colour
 * hides the seams between neighbouring cells when the game is scaled.
 */
export function Sprite({ name, size, class: cls, label, style }: SpriteProps) {
  const art = spriteArt(name);
  return (
    <svg
      class={cls ? `sprite ${cls}` : 'sprite'}
      viewBox={`0 0 ${art.size} ${art.size}`}
      width={size}
      height={size}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      {art.layers.map(([fill, d], i) => (
        <path key={i} fill={fill} stroke={fill} stroke-width="0.14" d={d} />
      ))}
    </svg>
  );
}
