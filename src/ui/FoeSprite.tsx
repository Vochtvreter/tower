import { useContext, useRef } from 'preact/hooks';
import { useReplay } from './HeroSprite';
import { FOE_PARTS, Sprite } from './sprites';
import { css } from './css';
import { FoeFigure } from './FoeFigure';
import { SceneContext } from './SceneLayer';
import { FOE_RIGS } from '../render/foes';
import { CANVAS_FOES } from '../render/flags';

interface FoeSpriteProps {
  /** Enemy type id: slime, bat, bones, wraith, warden. */
  type: string;
  size: number;
  label?: string;
  /** State classes: `windup`, `alt`, `elite`, `dying`, `stunned`. */
  state?: string;
  /** `attack` or `attack-b`; it restarts whenever `actId` changes. */
  act?: string | null;
  actId?: number;
  /** Changes every time the enemy is hurt. */
  hurtId?: number;
}

/**
 * An enemy drawn from loose parts, so each kind has its own idle, wind-up,
 * attack, flinch, entrance and death. Every enemy has a canvas rig
 * (render/foes.ts) and is handed to FoeFigure to be painted on the scene's
 * canvas. FoeParts below is the old CSS version (motion in foes.css), drawn
 * only for ?foes=dom or outside a scene.
 *
 * Layers, outside in: the root flinches (data-hurt), .fs-enter plays the
 * entrance and the death, .fs-all the attack and wind-up, .fs-idle the idle
 * loop; each part then has its own idle (.part), flinch (.react) and attack
 * (svg).
 */
export function FoeSprite(props: FoeSpriteProps) {
  // Inside a scene with a canvas, enemies that have a rig are drawn on it (unless ?foes=dom asks for the CSS version).
  const scene = useContext(SceneContext);
  const rig = CANVAS_FOES && scene ? FOE_RIGS[props.type] : undefined;
  if (rig) return <FoeFigure rig={rig} type={props.type} size={props.size} label={props.label} state={props.state ?? ''} act={props.act ?? null} actId={props.actId ?? 0} hurtId={props.hurtId ?? 0} />;
  return <FoeParts {...props} />;
}

function FoeParts({ type, size, label, state = '', act = null, actId = 0, hurtId = 0 }: FoeSpriteProps) {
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
