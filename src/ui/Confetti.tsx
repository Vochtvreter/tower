import { css } from './css';

/** Confetti over a climber who has just been found: fixed pieces, so it looks the same each time. */
export function Confetti() {
  const colors = ['#ff6fb5', '#ffd23f', '#3fe0c5', '#ff8a3d', '#84abf2', '#ffffff'];
  return (
    <div class="confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <i
          key={i}
          style={css({
            left: `${(i * 37) % 100}%`,
            background: colors[i % colors.length],
            '--dx': `${((i * 53) % 120) - 60}px`,
            '--spin': `${((i * 97) % 720) - 360}deg`,
            animationDelay: `${(i % 7) * 0.06}s`,
            animationDuration: `${1.4 + ((i * 13) % 9) / 10}s`,
          })}
        />
      ))}
    </div>
  );
}
