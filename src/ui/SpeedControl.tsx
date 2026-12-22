/**
 * The top bar's speed control (docs/specs/time-magic.md, R11): 1x is always
 * free, 2x and 4x open only while a warp runs. Beside the speeds it shows the
 * rift's state: its gauge filling (opens the Timewarp page), a warp ready to
 * start with one click, or the time the running warp has left.
 */

import { useRef } from 'preact/hooks';
import { WARP_GAIN } from '../game/data';
import { SPEEDS, hero, speedProblem, warpRealSeconds } from '../game/sim';
import { game, onBeat, openUpgrades, setSpeed, startWarp, tipProps, ui, useFrame } from '../store';
import { css } from './css';

/** "23m", "1h 05m", "40s": a real time, short. */
export function clockText(seconds: number): string {
  if (!Number.isFinite(seconds)) return '';
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
}

/** A small hourglass, as the design draws the warps. */
export function Glass({ glass = '#3fe0c5', sand = '#ffe9a8', size = 17 }: { glass?: string; sand?: string; size?: number }) {
  return (
    <svg width={Math.round((size * 9) / 13)} height={size} viewBox="0 0 9 13" aria-hidden="true" shape-rendering="crispEdges">
      <path d="M0 0h9v2h-1v2l-2 2 2 2v3h1v2H0v-2h1V8l2-2-2-2V2H0z" fill={glass} />
      <path d="M2 2h5v1L5 5H4L2 3zM3 10l1-2h1l1 2z" fill={sand} />
    </svg>
  );
}

export function SpeedControl() {
  const c = hero(game);
  const r = c.rift;
  const running = r.running !== null;
  return (
    <div class={`speed ${running ? 'warped' : ''}`}>
      {/* The speeds show only while a warp runs: the rest of the time there is one speed and nothing to pick (docs/ui-audit.md, N5). */}
      {running && <div class="seg" role="group" aria-label="Game speed">
        {SPEEDS.map((n) => {
          const problem = speedProblem(c, n);
          return (
            <button
              type="button"
              key={n}
              class={`${game.save.speed === n ? 'on' : ''} ${problem ? 'off' : ''}`}
              aria-pressed={game.save.speed === n}
              aria-disabled={!!problem}
              aria-label={`Speed ${n}x`}
              onClick={() => !problem && setSpeed(n)}
              {...tipProps(`${n}x`, problem ?? (n === 1 ? (running ? 'Pause the warp: the climb runs at 1x and the warp waits.' : 'The climb at its own pace. Always free.') : n === 2 ? 'Half as fast as 4x, so the warp lasts three times as long.' : 'The warp at full speed.'))}
            >
              {n}x
            </button>
          );
        })}
      </div>}
      {running ? (
        <WarpLeft />
      ) : r.warps > 0 ? (
        <button type="button" class="speed-ready" onClick={startWarp} {...tipProps('A warp is ready', `Start it: the game runs at 4x for ${clockText(WARP_GAIN / 3)} (or at 2x for ${clockText(WARP_GAIN)}). Pause it any time with 1x. You hold ${r.warps}.`)}>
          <Glass size={17} />
          Warp ×{r.warps}
        </button>
      ) : (
        <button type="button" class="speed-rift" onClick={() => openUpgrades('rift')} {...tipProps('The rift', 'Feed its cravings to fill the gauge. A full gauge readies a warp: time at 4x, started when you choose.')}>
          Rift
          <span class="speed-gauge" aria-hidden="true">
            <span style={css({ transform: `scaleX(${r.gauge / 100})` })} />
          </span>
          {Math.floor(r.gauge)}%
        </button>
      )}
    </div>
  );
}

/** The running warp's time left at the speed it runs at, drawn with the climb. */
function WarpLeft() {
  const box = useRef<HTMLButtonElement>(null);
  useFrame(box, onBeat);
  const c = hero(game);
  const left = c.rift.running ?? 0;
  const speed = game.save.speed;
  const text = speed > 1 ? `${clockText(warpRealSeconds(c, speed))} left` : 'Paused';
  return (
    <button ref={box} type="button" class="speed-left" onClick={() => openUpgrades('rift')} {...tipProps('Time is warped', `${text} at ${speed}x. At 2x the warp lasts three times as long as at 4x; at 1x it waits. It burns only while the climb moves.`)}>
      {/* On a phone the bar beside it says "left" (round 5: Pia's top bar lost Settings off its edge). */}
      <span class="speed-left-text">{ui.layout.portrait && speed > 1 ? clockText(warpRealSeconds(c, speed)) : text}</span>
      <span class="speed-left-bar" aria-hidden="true">
        <span style={css({ transform: `scaleX(${Math.max(0, Math.min(1, left / WARP_GAIN))})` })} />
      </span>
    </button>
  );
}
