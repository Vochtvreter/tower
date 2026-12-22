/**
 * The `Sprite` component: a named piece of pixel art (sprites.ts) drawn as an
 * SVG at any size.
 */

import { Component } from 'preact';
import type { CSSProperties } from 'preact';
import { spriteArt } from './sprites';

interface SpriteProps {
  name: string;
  size: number;
  class?: string;
  label?: string;
  style?: CSSProperties;
}

function sameStyle(a: CSSProperties | undefined, b: CSSProperties | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const keys = Object.keys(a) as (keyof CSSProperties)[];
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
}

/**
 * Render a named sprite at any pixel size. Icons and effects are drawn at
 * double their source resolution, with an outline unless they are flat; the
 * Lantern-lit figures are drawn as they are. A hairline stroke in each colour
 * hides the seams between neighbouring cells when the game is scaled.
 *
 * It is drawn again only for other props or other art (the Graphics setting
 * changes the art behind a name): the parts of the page that follow the climb
 * hold icons, which were put together again hundreds of times a second.
 */
export class Sprite extends Component<SpriteProps> {
  private art?: ReturnType<typeof spriteArt>;

  shouldComponentUpdate(next: SpriteProps) {
    const was = this.props;
    return spriteArt(next.name) !== this.art || was.size !== next.size || was.class !== next.class || was.label !== next.label || !sameStyle(was.style, next.style);
  }

  render({ name, size, class: cls, label, style }: SpriteProps) {
    const art = (this.art = spriteArt(name));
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
}
