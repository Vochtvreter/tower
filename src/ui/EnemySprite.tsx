import { useRef } from 'preact/hooks';
import { useReplay } from './HeroSprite';
import { Sprite } from './sprites';
import { css } from './css';

/**
 * How each monster is put together, back to front: loose parts that move on
 * their own, or two whole frames that swap (`f1`, `f2`).
 */
const RIGS: Record<string, [part: string, sprite: string][]> = {
  slime: [['f1', 'slime'], ['f2', 'slimeB']],
  bat: [['f1', 'bat'], ['f2', 'batB']],
  bones: [['body', 'bonesBody'], ['arm', 'bonesArm']],
  wraith: [['body', 'wraithBody'], ['lantern', 'wraithLantern']],
  warden: [['body', 'wardenBody'], ['arm', 'wardenArm']],
};

interface EnemySpriteProps {
  type: string;
  size: number;
  label?: string;
  /** Changes every time the monster attacks. */
  attackId?: number;
  /** Changes every time the monster is hurt. */
  hurtId?: number;
  /** Play its death instead of its stance. */
  dying?: boolean;
}

/**
 * A monster drawn from its parts, so each kind has its own stance, attack,
 * hurt and death. All motion is CSS in enemies.css, keyed off the type, the
 * `dying` class and the `data-attack` / `data-hurt` attributes.
 */
export function EnemySprite({ type, size, label, attackId = 0, hurtId = 0, dying = false }: EnemySpriteProps) {
  const ref = useRef<HTMLDivElement>(null);
  useReplay(ref, 'data-attack', attackId > 0 ? '1' : null, attackId);
  useReplay(ref, 'data-hurt', hurtId > 0 ? '1' : null, hurtId);
  const parts = RIGS[type] ?? [['body', type]];
  return (
    <div ref={ref} class={`enemy-sprite ${type} ${dying ? 'dying' : ''}`} style={css({ width: size, height: size })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <div class="es-all">
        <div class="es-idle">
          {parts.map(([part, sprite]) => (
            <div key={part} class={`part p-${part}`}>
              <Sprite name={sprite} size={size} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
