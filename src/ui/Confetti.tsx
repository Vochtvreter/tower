/** A burst of confetti for a climber the player has found (`ClownPeek`, and his card's first showing on the class select). */

import { css } from './css';

const COLOURS = ['#ff6fb5', '#ffd23f', '#3fe0c5', '#ff8a3d', '#84abf2', '#f4efe1'];
const PIECES = 34;

/**
 * Paper thrown up from one point (`.confetti` in styles.css says where) that opens like a fan and rains down, each
 * piece on a path of its own: fixed ones, so a burst looks the same each time.
 */
export function Confetti() {
  return (
    <div class="confetti" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => {
        // From one side of the fan (-1) to the other (1); the middle is thrown highest.
        const across = (2 * i) / (PIECES - 1) - 1;
        return (
          <i
            key={i}
            style={css({
              background: COLOURS[i % COLOURS.length],
              '--dx': `${Math.round(across * 180 + ((i * 53) % 41) - 20)}px`,
              '--up': `${Math.round(-90 - ((i * 71) % 90) - 70 * (1 - Math.abs(across)))}px`,
              '--spin': `${((i * 97) % 900) - 450}deg`,
              animationDuration: `${1.5 + ((i * 13) % 9) / 10}s`,
            })}
          />
        );
      })}
    </div>
  );
}
