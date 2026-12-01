import { useRef } from 'preact/hooks';
import { useReplay } from './HeroSprite';
import { FOE_PARTS, Sprite } from './sprites';
import { css } from './css';

interface FoeSpriteProps {
  /** Enemy type id: slime, bat, bones, wraith, warden. */
  type: string;
  size: number;
  label?: string;
  /** State classes: `windup`, `alt`, `elite`, `dying`. */
  state?: string;
  /** `attack` or `attack-b`; it restarts whenever `actId` changes. */
  act?: string | null;
  actId?: number;
  /** Changes every time the enemy is hurt. */
  hurtId?: number;
}

/**
 * An enemy drawn from loose parts, so each kind has its own idle, wind-up,
 * attack, flinch, entrance and death. All motion is CSS in foes.css.
 *
 * Layers, outside in: the root flinches (data-hurt), .fs-enter plays the
 * entrance and the death, .fs-all the attack and wind-up, .fs-idle the idle
 * loop; each part then has its own idle (.part), flinch (.react) and attack
 * (svg).
 */
export function FoeSprite({ type, size, label, state = '', act = null, actId = 0, hurtId = 0 }: FoeSpriteProps) {
  const ref = useRef<HTMLDivElement>(null);
  useReplay(ref, 'data-act', act, actId);
  useReplay(ref, 'data-hurt', hurtId > 0 ? '1' : null, hurtId);
  const parts = FOE_PARTS[type] ?? [];
  return (
    <div ref={ref} class={`foe ${type} ${state}`} style={css({ width: size, height: size })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <div class="fs-enter">
        <div class="fs-all">
          <div class="fs-idle">
            {parts.length === 0 && <Sprite name={type} size={size} />}
            {parts.map((part) => (
              <div key={part} class={`part p-${part.toLowerCase()}`}>
                <div class="react">
                  <Sprite name={`${type}${part}`} size={size} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
