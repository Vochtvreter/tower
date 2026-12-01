import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { ClassId } from '../game/types';
import { Sprite } from './sprites';
import { css } from './css';

/** The separately animated pieces of each climber, back to front. */
const PARTS: Record<ClassId, string[]> = {
  knight: ['Body', 'Shield', 'Sword'],
  spellwright: ['Body', 'Book', 'Spark'],
};

/**
 * Set `attr` to `value` on an element, restarting whatever CSS animations
 * hang off it every time `id` changes. Lets the same move play twice in a row.
 */
export function useReplay(ref: RefObject<HTMLElement | null>, attr: string, value: string | null, id: number) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.removeAttribute(attr);
    if (!value) return;
    void el.offsetWidth;
    el.setAttribute(attr, value);
  }, [value, id]);
}

interface HeroSpriteProps {
  classId: ClassId;
  size: number;
  label?: string;
  /** State classes: `moving`, `cheer`, `bulwark`, `ironwill`. */
  state?: string;
  /** The move to play (see heroes.css); it restarts whenever `actId` changes. */
  act?: string | null;
  actId?: number;
  /** Changes every time the climber is hurt. */
  hurtId?: number;
}

/**
 * A climber drawn from loose parts, so each class has its own stance, walk
 * and moves. All motion is CSS in heroes.css, keyed off the class name, the
 * state classes and the `data-act` / `data-hurt` attributes.
 */
export function HeroSprite({ classId, size, label, state = '', act = null, actId = 0, hurtId = 0 }: HeroSpriteProps) {
  const ref = useRef<HTMLDivElement>(null);
  useReplay(ref, 'data-act', act, actId);
  useReplay(ref, 'data-hurt', hurtId > 0 ? '1' : null, hurtId);
  return (
    <div ref={ref} class={`hero-sprite ${classId} ${state}`} style={css({ width: size, height: size })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <div class="hs-all">
        <div class="hs-idle">
          {PARTS[classId].map((part) => (
            <div key={part} class={`part p-${part.toLowerCase()}`}>
              <Sprite name={`${classId}${part}`} size={size} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
