/**
 * The Upgrades window's Timewarp page (docs/specs/time-magic.md, R13): the
 * rift's scene (the black hole and the hourglass on its altar), its gauge and
 * warps, the three cravings to feed, Soothe, and the satchel where a
 * material is locked so no sink takes it. The game's rules say what can be
 * done (`cravingProblem` and the rest in game/rift.ts); this only shows them.
 */

import { useEffect, useRef } from 'preact/hooks';
import { MAT_NAME, TOWERS, WARP_GAIN, WARP_MAX } from '../game/data';
import {
  cravingProblem,
  feedCraving,
  heldFor,
  hero,
  isLocked,
  matInfo,
  riftMats,
  riftSated,
  soothe,
  sootheCost,
  sootheProblem,
  toggleLock,
  warpProblem,
} from '../game/sim';
import type { Character, Craving } from '../game/types';
import { addPainter } from '../render/loop';
import { RIFT_H, RIFT_W, paintRift, preloadRift } from '../render/timewarp';
import type { RiftScene } from '../render/timewarp';
import { act, game, setSpeed, startWarp, tipProps, useFrame } from '../store';
import { CoinGlyph, fmt } from './common';
import { css } from './css';
import { Glass, clockText } from './SpeedControl';
import { MatIcon } from './UpgradesGear';

/** Under this much of the gauge the rift lies dormant; above, it is filling. */
const FILLING_AT = 40;

/** The state the scene shows for a climber's rift. */
export function riftScene(c: Character): RiftScene {
  const r = c.rift;
  if (r.running !== null) return 'warping';
  if (r.warps > 0) return 'ready';
  return r.gauge >= FILLING_AT ? 'filling' : 'dormant';
}

/** Whether the nav shows the Timewarp page's dot: a warp is ready and none runs (R14). It is not one of the chores. */
export function riftCalls(c: Character): boolean {
  return c.rift.warps > 0 && c.rift.running === null;
}

/** The scene, on one small canvas the art's own size, scaled up without smoothing to cover its box; drawn only while the page is open. */
function RiftCanvas({ scene }: { scene: RiftScene }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef(scene);
  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);
  useEffect(() => {
    preloadRift();
    const ctx = ref.current!.getContext('2d')!;
    const t0 = performance.now();
    const drawn = { shown: '' };
    return addPainter((now) => paintRift(ctx, sceneRef.current, (now - t0) / 1000, drawn));
  }, []);
  return <canvas ref={ref} class="tw-scene" width={RIFT_W} height={RIFT_H} aria-hidden="true" />;
}

const MOOD: Record<RiftScene, string> = {
  dormant: 'The rift is hungry.',
  filling: 'The glass is filling.',
  ready: 'A warp is ready in the glass.',
  warping: 'Time runs fast around you.',
};

export function RiftPage() {
  const c = hero(game);
  const scene = riftScene(c);
  const sated = riftSated(c);
  const mood = sated ? 'Sated: start a warp to feed it again.' : MOOD[scene];
  return (
    <div class="tw">
      <div class="tw-left">
        <section class="tw-stage" aria-label={`The rift: ${mood}`}>
          <RiftCanvas scene={scene} />
          <div class="tw-over">
            <h2 class="upg-h tw-teal">The rift</h2>
            <span class="fs18 tw-mood">{mood}</span>
            <Gauge c={c} />
          </div>
        </section>
        <Cravings c={c} />
      </div>
      <div class="tw-right">
        <Warps c={c} />
        <Satchel c={c} />
      </div>
    </div>
  );
}

function Gauge({ c }: { c: Character }) {
  const g = Math.floor(c.rift.gauge);
  return (
    <div class="tw-gauge-box" {...tipProps('The gauge', 'Every craving you feed in full fills it by its share. A full gauge readies a warp and starts again from what overflowed.')}>
      <div class="row-between">
        <span class="upg-lbl tw-teal">Gauge</span>
        <span class="upg-pix15 tw-pale">{g}%</span>
      </div>
      <div class="tw-gauge" role="meter" aria-label="Rift gauge" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g}>
        {Array.from({ length: 25 }, (_, i) => (
          <span key={i} class={(i + 1) * 4 <= g ? 'on' : ''} />
        ))}
      </div>
    </div>
  );
}

function Warps({ c }: { c: Character }) {
  const r = c.rift;
  const running = r.running !== null;
  const problem = warpProblem(c);
  const at4 = clockText(WARP_GAIN / 3);
  const at2 = clockText(WARP_GAIN);
  return (
    <section class={`upg-card tw-warps ${running ? 'on' : ''}`}>
      <div class="row-between">
        <h2 class="upg-h tw-amber">Warps</h2>
        <span class="dim fs17">
          {r.warps} of {WARP_MAX} ready
        </span>
      </div>
      <div class="tw-slots">
        {Array.from({ length: WARP_MAX }, (_, i) => {
          const held = i < r.warps;
          return (
            <div key={i} class={`tw-slot ${held ? 'held' : ''}`}>
              <Glass glass={held ? '#ffb84a' : '#3c3470'} sand={held ? '#ffe9a8' : '#262248'} size={26} />
              <span class="upg-pix10">{held ? 'Ready' : 'Empty'}</span>
            </div>
          );
        })}
      </div>
      {running ? (
        <WarpRunning c={c} />
      ) : (
        <>
          <button
            type="button"
            class={`upg-btn ${problem ? 'off' : 'amber'} tw-activate`}
            disabled={!!problem}
            onClick={startWarp}
            {...tipProps('Activate a warp', problem ?? `The game runs at 4x for ${at4}, or at 2x for ${at2}. 1x pauses it.`)}
          >
            Activate a warp
          </button>
          <span class="dim fs16">
            A warp is {at4} at 4x, or {at2} at 2x. It burns only while the climb moves.
          </span>
        </>
      )}
    </section>
  );
}

/** The running warp: how long it lasts at the speed it runs at, drawn in every frame of the climb as it is spent. */
function WarpRunning({ c }: { c: Character }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const left = c.rift.running ?? 0;
  const speed = game.save.speed;
  return (
    <div ref={box} class="tw-running">
      <div class="row-between">
        <span class="upg-lbl tw-teal">Time is warped</span>
        <span class="fs20">{speed > 1 ? `${clockText(left / (speed - 1))} at ${speed}x` : 'Paused at 1x'}</span>
      </div>
      <div class="tw-run-bar" aria-hidden="true">
        <span style={css({ transform: `scaleX(${Math.max(0, Math.min(1, left / WARP_GAIN))})` })} />
      </div>
      <div class="row upg-gap8">
        <span class="dim fs16">Run at</span>
        {[1, 2, 4].map((n) => (
          <button key={n} type="button" class={`upg-btn small ${speed === n ? 'amber' : ''}`} aria-pressed={speed === n} onClick={() => setSpeed(n)}>
            {n}x
          </button>
        ))}
      </div>
    </div>
  );
}

const KIND_TAG: Record<Craving['kind'], string> = { easy: 'Easy', hunger: 'Hunger', gold: 'Gold' };

function Cravings({ c }: { c: Character }) {
  const save = game.save;
  const cost = sootheCost(save);
  const sootheNo = sootheProblem(save, c);
  const sated = riftSated(c);
  return (
    <section class="upg-card tw-cravings">
      <div class="row upg-gap12">
        <h2 class="upg-h tw-teal">The rift craves</h2>
        <span class="dim fs16">{sated ? 'waiting while every warp is ready' : 'feed one to fill the gauge'}</span>
        <button
          type="button"
          class={`upg-btn small ml-auto ${sootheNo ? 'off' : ''}`}
          disabled={!!sootheNo}
          onClick={() => act(() => void soothe(save, c))}
          {...tipProps('Soothe', sootheNo ?? `Pay ${fmt(cost)} gold to replace the top craving with a new one. What was fed to it is gone.`)}
        >
          Soothe · {fmt(cost)}
        </button>
      </div>
      {c.rift.cravings.length === 0 && <span class="dim fs17">The rift craves nothing yet. Climb, and bring something back.</span>}
      {c.rift.cravings.map((k, i) => (
        <CravingRow key={`${k.id}-${i}`} c={c} k={k} i={i} />
      ))}
    </section>
  );
}

function CravingRow({ c, k, i }: { c: Character; k: Craving; i: number }) {
  const save = game.save;
  const gold = k.id === 'gold';
  const held = heldFor(save, c, k.id);
  const left = k.want - k.fed;
  const problem = cravingProblem(save, c, i);
  const full = held >= left;
  const info = gold ? null : matInfo(k.id);
  const name = gold ? 'Gold' : MAT_NAME[k.id];
  const where = gold ? 'from every climb' : `${TOWERS[info!.towerId].name}${info!.kind === 'rare' ? ' · rare' : info!.kind === 'boss' ? ' · boss drop' : ''}`;
  return (
    <div class={`tw-crave ${k.kind}`}>
      <span class="tw-crave-ico">{gold ? <CoinGlyph /> : <MatIcon mat={k.id} size={30} />}</span>
      <span class="upg-col upg-min0 upg-gap3">
        <span class="row upg-gap8">
          <span class="fs20">{name}</span>
          <span class={`tw-tag ${k.kind}`}>{KIND_TAG[k.kind]}</span>
        </span>
        <span class="dim fs15 tw-ellip">{where}</span>
      </span>
      <span class="upg-col upg-gap4">
        <span class="fs17">
          {fmt(k.fed)} / {fmt(k.want)}
        </span>
        <span class="tw-crave-bar" aria-hidden="true">
          <span style={css({ transform: `scaleX(${k.fed / k.want})` })} />
        </span>
        <span class={`fs15 ${full ? 'green' : 'dim'}`}>you carry {fmt(held)}</span>
      </span>
      <span class="upg-col tw-fill">
        <span class="upg-pix13 tw-teal">+{k.fill}%</span>
        <span class="faint fs14">gauge</span>
      </span>
      <button
        type="button"
        class={`upg-btn small ${problem ? 'off' : full ? 'amber' : ''}`}
        disabled={!!problem}
        onClick={() => act(() => void feedCraving(save, c, i))}
        {...tipProps(full ? 'Feed' : 'Feed what you carry', problem ?? (full ? `Give ${fmt(left)} ${name.toLowerCase()}: the gauge fills ${k.fill}%.` : `Give the ${fmt(held)} you carry. ${fmt(left - held)} more fills it.`))}
      >
        {problem ? 'Feed' : full ? 'Feed' : `Feed ${fmt(held)}`}
      </button>
    </div>
  );
}

function Satchel({ c }: { c: Character }) {
  const mats = riftMats().filter((m) => (c.mats[m] ?? 0) > 0 || isLocked(c, m));
  return (
    <section class="upg-card tw-satchel">
      <h2 class="upg-h">Your satchel</h2>
      <span class="dim fs16">Click a material to lock it: the rift never craves a locked one.</span>
      {mats.length === 0 ? (
        <span class="dim fs17">Nothing yet: monsters drop materials as you climb.</span>
      ) : (
        <div class="tw-chips">
          {mats.map((m) => {
            const locked = isLocked(c, m);
            return (
              <button
                key={m}
                type="button"
                class={`tw-chip ${locked ? 'locked' : ''}`}
                aria-pressed={locked}
                aria-label={`${MAT_NAME[m]}, ${c.mats[m] ?? 0}${locked ? ', locked' : ''}`}
                onClick={() => act(() => toggleLock(game.save, c, m))}
                {...tipProps(MAT_NAME[m], locked ? 'Locked: the rift never craves it. Click to unlock.' : 'Click to lock: the rift will never crave it.')}
              >
                <MatIcon mat={m} size={24} />
                <span>{fmt(c.mats[m] ?? 0)}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
