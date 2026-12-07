/**
 * The Upgrades window's Timewarp page (docs/specs/time-magic.md, R13): the
 * rift's scene (the black hole and the hourglass on its altar) covers the
 * page, and over its dark corner float the gauge and the warps, and the three
 * cravings to feed, lock or soothe. The game's rules say what can be done
 * (`cravingProblem` and the rest in game/rift.ts); this only shows them.
 */

import { useEffect, useRef } from 'preact/hooks';
import { MAT_NAME, TOWERS, WARP_GAIN, WARP_MAX } from '../game/data';
import {
  cravingProblem,
  feedCraving,
  heldFor,
  hero,
  matInfo,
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

export function RiftPage() {
  const c = hero(game);
  const scene = riftScene(c);
  return (
    <section class="tw" aria-label="Timewarp">
      <RiftCanvas scene={scene} />
      <div class="tw-panels">
        <Rift c={c} />
        <Cravings c={c} />
      </div>
    </section>
  );
}

/** The gauge and the warps: what is ready, starting one, and the one running. */
function Rift({ c }: { c: Character }) {
  const r = c.rift;
  const g = Math.floor(r.gauge);
  const running = r.running !== null;
  const problem = warpProblem(c);
  return (
    <div class={`tw-glass tw-rift ${running ? 'on' : ''}`}>
      <div class="row-between" {...tipProps('The gauge', 'Every craving fed in full fills it by its share. A full gauge readies a warp.')}>
        <span class="upg-lbl tw-teal">Gauge</span>
        <span class="row upg-gap4" aria-label={`${r.warps} of ${WARP_MAX} warps ready`}>
          {Array.from({ length: WARP_MAX }, (_, i) => (
            <Glass key={i} glass={i < r.warps ? '#ffb84a' : '#3c3470'} sand={i < r.warps ? '#ffe9a8' : '#262248'} size={18} />
          ))}
        </span>
        <span class="upg-pix15 tw-pale">{g}%</span>
      </div>
      <div class="tw-gauge" role="meter" aria-label="Rift gauge" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g}>
        {Array.from({ length: 25 }, (_, i) => (
          <span key={i} class={(i + 1) * 4 <= g ? 'on' : ''} />
        ))}
      </div>
      {running ? (
        <WarpRunning c={c} />
      ) : (
        r.warps > 0 && (
          <button
            type="button"
            class={`upg-btn ${problem ? 'off' : 'amber'} tw-activate`}
            disabled={!!problem}
            onClick={startWarp}
            {...tipProps('Activate a warp', problem ?? `The game runs at 4x for ${clockText(WARP_GAIN / 3)}, or at 2x for ${clockText(WARP_GAIN)}. 1x pauses it.`)}
          >
            Activate a warp
          </button>
        )
      )}
    </div>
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
      <div class="tw-run-bar" aria-hidden="true">
        <span style={css({ transform: `scaleX(${Math.max(0, Math.min(1, left / WARP_GAIN))})` })} />
      </div>
      <div class="row upg-gap6">
        <span class="fs18 tw-pale">{speed > 1 ? `${clockText(left / (speed - 1))} at ${speed}x` : 'Paused'}</span>
        <span class="ml-auto row upg-gap4">
          {[1, 2, 4].map((n) => (
            <button key={n} type="button" class={`upg-btn small ${speed === n ? 'amber' : ''}`} aria-pressed={speed === n} onClick={() => setSpeed(n)}>
              {n}x
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}

const KIND_TAG: Record<Craving['kind'], string> = { easy: 'Easy', hunger: 'Hunger', gold: 'Gold' };

function Cravings({ c }: { c: Character }) {
  const save = game.save;
  const cost = sootheCost(save);
  const sootheNo = sootheProblem(save, c);
  return (
    <div class="tw-glass tw-cravings">
      <div class="row upg-gap8">
        <span class="upg-lbl tw-teal">The rift craves</span>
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
      {c.rift.cravings.length === 0 && <span class="dim fs16">Nothing yet. Climb, and bring something back.</span>}
      {c.rift.cravings.map((k, i) => (
        <CravingRow key={`${k.id}-${i}`} c={c} k={k} i={i} />
      ))}
      <Locks c={c} />
    </div>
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
  const where = gold ? 'Earned on every climb.' : `From ${TOWERS[info!.towerId].name}${info!.kind === 'rare' ? ' (its rare)' : info!.kind === 'boss' ? ' (its boss)' : ''}. You hold ${fmt(held)}.`;
  return (
    <div class={`tw-crave ${k.kind}`}>
      <span class="tw-crave-ico" {...tipProps(name, where)}>
        {gold ? <CoinGlyph /> : <MatIcon mat={k.id} size={26} />}
      </span>
      <span class="upg-col upg-min0 upg-gap3">
        <span class="row upg-gap6">
          <span class="fs18 tw-ellip">{name}</span>
          <span class={`tw-tag ${k.kind}`}>{KIND_TAG[k.kind]}</span>
        </span>
        <span class="tw-crave-bar" aria-hidden="true">
          <span style={css({ transform: `scaleX(${k.fed / k.want})` })} />
        </span>
        <span class="fs15 dim">
          {fmt(k.fed)} / {fmt(k.want)} · <span class={full ? 'green' : ''}>{fmt(held)} held</span>
        </span>
      </span>
      <span class="upg-pix12 tw-teal" {...tipProps('Gauge', `Fed in full, it fills the gauge ${k.fill}%.`)}>
        +{k.fill}%
      </span>
      <span class="upg-col upg-gap3">
        <button
          type="button"
          class={`upg-btn small ${problem ? 'off' : full ? 'amber' : ''}`}
          disabled={!!problem}
          onClick={() => act(() => void feedCraving(save, c, i))}
          {...tipProps(full ? 'Feed' : 'Feed what you hold', problem ?? (full ? `Give ${fmt(left)}: the gauge fills ${k.fill}%.` : `Give the ${fmt(held)} you hold. ${fmt(left - held)} more fills it.`))}
        >
          {problem || full ? 'Feed' : `Feed ${fmt(held)}`}
        </button>
        {!gold && (
          <button type="button" class="tw-lock" onClick={() => act(() => toggleLock(save, c, k.id))} {...tipProps(`Lock ${name}`, 'The rift will never crave it again; a new craving takes this one\'s place.')}>
            Lock
          </button>
        )}
      </span>
    </div>
  );
}

/** Locked materials, only when there are any: click one to unlock it. */
function Locks({ c }: { c: Character }) {
  if (!c.matLocks.length) return null;
  return (
    <div class="row upg-gap4 wrap tw-locks">
      <span class="faint fs15">Never craved:</span>
      {c.matLocks.map((m) => (
        <button key={m} type="button" class="tw-chip" aria-label={`Unlock ${MAT_NAME[m]}`} onClick={() => act(() => toggleLock(game.save, c, m))} {...tipProps(MAT_NAME[m], 'Locked: the rift never craves it. Click to unlock.')}>
          <MatIcon mat={m} size={18} />
        </button>
      ))}
    </div>
  );
}
