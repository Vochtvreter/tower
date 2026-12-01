import type { ComponentChildren } from 'preact';
import { Sprite } from './sprites';
import { css } from './css';

interface FoeFxProps {
  type: string;
  /** Counts the enemy's attacks; the effect replays for each one. */
  seq: number;
  /** Tells one enemy's attacks from the next one's. */
  who: string;
  /** Where the enemy stands: left edge, size and height of its feet above the room's bottom. */
  left: number;
  size: number;
  feet: number;
}

/** Middle of the climber, in room coordinates (from the left, from the bottom). */
const HERO_X = 272;
const HERO_Y = 222;

/**
 * What an enemy's attack does to the climber: goo, claw marks, splinters of
 * bone, lantern fire, a quake or the toll of the bell. One effect at a time,
 * anchored on the climber; every animation here ends invisible.
 */
/** Enemies that borrow another enemy's effect: bites look like claw marks, stone fists like a club. */
const LOOK: Record<string, string> = { spider: 'bat', serpent: 'bat', matriarch: 'bat', gargoyle: 'bones' };
const VENOMOUS = new Set(['spider', 'serpent', 'matriarch']);

export function FoeFx({ type: foe, seq, who, left, size, feet }: FoeFxProps) {
  if (seq <= 0) return null;
  const type = LOOK[foe] ?? foe;
  let body: ComponentChildren = null;
  let vars: Record<string, number> = {};
  switch (type) {
    case 'slime':
      body = (
        <>
          <div class="goo" />
          <div class="puddle" />
        </>
      );
      break;
    case 'bat':
      body = (
        <div class="claws">
          <i />
          <i />
          <i />
        </div>
      );
      break;
    case 'bones':
      body = (
        <>
          <div class="crack">
            <Sprite name="impact" size={130} />
          </div>
          <div class="chips" />
        </>
      );
      break;
    case 'wraith':
      // The fire flies from the lantern, on the wraith's left, to the climber.
      vars = { '--dx': left + size * 0.11 - HERO_X - 20, '--dy': HERO_Y - (feet + size * 0.28) };
      body = (
        <>
          <div class="wisp">
            <Sprite name="wisp" size={64} />
          </div>
          <div class="scorch">
            <Sprite name="impact" size={120} />
          </div>
        </>
      );
      break;
    case 'warden':
      if (seq % 2) {
        body = (
          <div class="quake">
            {[0, 1, 2, 3].map((i) => (
              <i key={i} class={`q${i}`} />
            ))}
            <div class="thud">
              <Sprite name="impact" size={150} />
            </div>
          </div>
        );
      } else {
        // The rings spread from the bell, at the top of the warden.
        vars = { '--dx': left + size * 0.5 - HERO_X, '--dy': HERO_Y - (feet + size * 0.78) };
        body = (
          <div class="toll">
            <div class="rings">
              {[0, 1, 2].map((i) => (
                <i key={i} class={`r${i}`} />
              ))}
            </div>
            <div class="thud">
              <Sprite name="impact" size={120} />
            </div>
          </div>
        );
      }
      break;
    default:
      return null;
  }
  return (
    <div class={`foe-fx ${type} ${VENOMOUS.has(foe) ? 'venom' : ''}`} key={`${who}-${seq}`} style={css(vars)}>
      {body}
    </div>
  );
}
