/**
 * The Upgrades window's Timewarp page (docs/specs/time-magic.md, R13): the
 * rift's scene (the black hole and the hourglass on its altar) covers the
 * page, and over its dark corner float the gauge and the warps, and the
 * cravings to feed and the places that rest. The game's rules say what can be done
 * (`cravingProblem` and the rest in game/rift.ts); this only shows them.
 */

import { useEffect, useRef } from 'preact/hooks';
import { CRAVINGS, REWIND_DROPS, SET_ONE_ORDER, TOWERS, WARP_GAIN, WARP_MAX, WARP_REST } from '../game/data';
import { GOLD, moonRisen, rewinding, cravingName, cravingProblem, heldOf, hero, matInfo, riftNeeds, spareOf, trophyOf, trophySource, warpProblem } from '../game/sim';
import { iconOf } from './sprites';
import { Sprite } from './Sprite';
import type { Character, Craving } from '../game/types';
import { addPainter } from '../render/loop';
import { RIFT_H, RIFT_TALL_H, RIFT_TALL_UNDER, RIFT_W, paintRift, preloadRift } from '../render/timewarp';
import type { RiftScene } from '../render/timewarp';
import { feedRift, game, setSpeed, startWarp, tipProps, ui, useFrame } from '../store';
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

/** The wide layout's Upgrades menu and header (styles.css, `.upg`): what the page does not get of the window. */
const NAV_W = 236;
const HEAD_H = 60;

/** Whether the page is shown the tall scene: the wide layout on a window near 4:3 (a tablet on its side). */
function tallPage(): boolean {
  const l = ui.layout;
  return !l.portrait && (l.width - NAV_W) / (l.height - HEAD_H) < RIFT_TALL_UNDER;
}

/** The scene, on one small canvas the art's own size, scaled up without smoothing to cover its box; drawn only while the page is open. */
function RiftCanvas({ scene }: { scene: RiftScene }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tall = tallPage();
  const shown = useRef({ scene, tall });
  useEffect(() => {
    shown.current = { scene, tall };
    preloadRift(tall);
  }, [scene, tall]);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    const t0 = performance.now();
    const drawn = { shown: '' };
    return addPainter((now) => paintRift(ctx, shown.current.scene, (now - t0) / 1000, drawn, shown.current.tall));
  }, []);
  return <canvas ref={ref} class="tw-scene" width={RIFT_W} height={tall ? RIFT_TALL_H : RIFT_H} aria-hidden="true" />;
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
      <div class="row-between" {...tipProps('The gauge', `Every craving fed fills it by its share. A full gauge readies a warp. The hourglasses are the warps you hold: ${r.warps} of ${WARP_MAX}.`)}>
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
      {rewinding(game.save, c, game.run?.towerId ?? c.towerId) && (
        <span class="fs15 tw-teal" {...tipProps('Back in time', `Under the Blood Moon a warp spent in one of the first five towers goes back in time: its monsters drop ${REWIND_DROPS} of their materials at once, for the alchemist's potions.`)} tabIndex={0}>
          Back in time: drops ×{REWIND_DROPS}
        </span>
      )}
      {!rewinding(game.save, c, game.run?.towerId ?? c.towerId) && moonRisen(c) && !SET_ONE_ORDER.includes(game.run?.towerId ?? c.towerId) && (
        <span class="fs15 dim">In the first five towers a warp goes back in time: drops ×{REWIND_DROPS}</span>
      )}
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

function Cravings({ c }: { c: Character }) {
  const r = c.rift;
  const needs = riftNeeds(c);
  const empty = CRAVINGS - r.cravings.length - r.resting.length;
  const slots: string[] = ui.upgrades?.riftSlots ?? [];
  const fedHere: string[] = ui.upgrades?.riftFed ?? [];
  // Rests shown in a fed craving's place are not shown again below.
  const fed = Math.min(r.resting.length, slots.filter((id) => fedHere.includes(id) && !r.cravings.some((k) => k.id === id)).length);
  return (
    <div class="tw-glass tw-cravings">
      <div class="row upg-gap8" {...tipProps('What the rift craves', 'Only what you can spare: materials beyond what the ranks and tiers of their own tower still cost, gold beyond what the ranks your materials pay for, the next training and the Hunt\u2019s perks cost, and trophies beyond what the perks you have not bought take. A craving fed fills the gauge, and its place then rests a while as you play, time away included.')}>
        <span class="upg-lbl tw-teal">The rift craves</span>
        <span class="ml-auto fs15 dim">what your gear can spare</span>
      </div>
      {/* Each craving keeps the place it was first shown in: a fed one turns to a sated row there, so the next click
          does not land on the row that moved up under it (R2 ux T7). New cravings and older rests follow. */}
      {slots.map((id) => {
        const i = r.cravings.findIndex((k) => k.id === id);
        return i >= 0 ? <CravingRow key={id} c={c} k={r.cravings[i]} i={i} spare={spareOf(c, id, needs)} /> : fedHere.includes(id) ? <FedRow key={id} /> : null;
      })}
      {r.cravings.map((k, i) => !slots.includes(k.id) && <CravingRow key={k.id} c={c} k={k} i={i} spare={spareOf(c, k.id, needs)} />)}
      {[...r.resting]
        .sort((a, b) => a - b)
        .slice(fed)
        .map((_, i) => (
          <RestRow key={`rest-${i}`} c={c} i={i + fed} />
        ))}
      {empty > 0 && <span class="dim fs16" tabIndex={0} {...tipProps('Nothing to spare', 'The rift takes only what your gear no longer needs: finish a line\u2019s ranks in a tower, and what is left of its material is the rift\u2019s.')}>{r.cravings.length ? 'Nothing more to spare yet.' : 'Nothing to spare yet.'}</span>}
    </div>
  );
}

function CravingRow({ c, k, i, spare }: { c: Character; k: Craving; i: number; spare: number }) {
  const problem = cravingProblem(c, i);
  const gold = k.id === GOLD;
  const trophy = trophyOf(k.id);
  const info = matInfo(k.id);
  const name = cravingName(k.id);
  const where = gold
    ? `You hold ${fmt(heldOf(c, k.id))}. Your open ranks, next training and the Hunt's perks take the rest; ${fmt(spare)} is spare.`
    : trophy
      ? `A trophy of the Hunt, from ${trophySource(trophy)}. You hold ${fmt(heldOf(c, k.id))}, and the perks you have not bought take the rest: ${fmt(spare)} is spare.`
      : `From ${TOWERS[info!.towerId].name}${info!.kind === 'rare' ? ' (its rare)' : info!.kind === 'boss' ? ' (its boss)' : ''}. You hold ${fmt(heldOf(c, k.id))}, and your gear can spare ${fmt(spare)}.`;
  return (
    <div class="tw-crave">
      <span class="tw-crave-ico" {...tipProps(gold ? 'Gold' : name, where)}>
        {gold ? <CoinGlyph /> : trophy ? <Sprite name={iconOf(trophy)} size={26} /> : <MatIcon mat={k.id} size={26} />}
      </span>
      <span class="upg-col upg-min0 upg-gap3">
        <span class="fs18 tw-ellip">
          {fmt(k.want)} {name}
        </span>
        <span class="fs15 dim">{fmt(spare)} to spare</span>
      </span>
      <span class="upg-pix12 tw-teal" {...tipProps('Gauge', `Fed, it fills the gauge ${k.fill}%.`)}>
        +{k.fill}%
      </span>
      <button
        type="button"
        class={`upg-btn small ${problem ? 'off' : 'amber'}`}
        disabled={!!problem}
        data-track="rift-feed"
        onClick={() => feedRift(i)}
        {...tipProps('Feed', problem ?? `Give ${fmt(k.want)}: the gauge fills ${k.fill}%. This place then rests for ${clockText(k.fill * WARP_REST)} of play, time away included.`)}
      >
        Feed
      </button>
    </div>
  );
}

/** A craving fed on this visit, in the place it had: its rest is counted with the others on the next visit. */
function FedRow() {
  return (
    <div class="tw-crave rest" {...tipProps('Fed', 'The rift took it. This place rests now, as you play; the page lists it with the other rests next time.')}>
      <span class="tw-crave-ico" aria-hidden="true">
        <Glass glass="#3c3470" sand="#262248" size={22} />
      </span>
      <span class="fs16 dim">Fed. This place rests now.</span>
    </div>
  );
}

/** A place that rests after its craving was fed: how much climbing is left before the rift craves there again, drawn as the climb moves. */
function RestRow({ c, i }: { c: Character; i: number }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const left = [...c.rift.resting].sort((a, b) => a - b)[i] ?? 0;
  return (
    <div ref={box} class="tw-crave rest" {...tipProps('Sated', 'The rift was fed here. It craves again after this much play, time away included: the more a craving filled, the longer the rest.')}>
      <span class="tw-crave-ico" aria-hidden="true">
        <Glass glass="#3c3470" sand="#262248" size={22} />
      </span>
      <span class="fs16 dim">Sated. Craves again after {clockText(left)} of play.</span>
    </div>
  );
}
