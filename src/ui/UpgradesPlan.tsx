/**
 * The Plan page in Camp (docs/specs/plan.md; the owner's pick, 2026-12-20: "the route"): the farming plan's steps
 * as numbered cards with the locked ones under them, and beside them "Add a step", a tab a tower with what it gives,
 * what is held, how many come an hour and how many the gear is still short of. The rules are in `game/plan.ts`.
 */

import { useRef, useState } from 'preact/hooks';
import { MAT_NAME, PLAN_GOLD, PLAN_MAX_STEPS, PLAN_STEP_GROWTH, PLAN_XP, TOWERS, TOWER_ORDER, rarityOf } from '../game/data';
import { addStepProblem, gearNeeds, heldOf, hero, matInfo, planOf, planSlots, planTargets, slotPrice, towerOpen, unlockProblem } from '../game/sim';
import type { Character, PlanStep } from '../game/types';
import { forecastFor } from '../forecasting';
import { game, onBeat, planAdd, planCount, planFollow, planMove, planRemove, planUnlock, tipProps, ui, useFrame } from '../store';
import { Sprite } from './Sprite';
import { Coin, fmt } from './common';
import { MatIcon } from './UpgradesGear';

/** The page's mark in Camp's row: a list on parchment, in pixels. */
const GLYPH = ['..pppppppp..', '.pPPPPPPPPp.', '.pPkkPPPPPp.', '.pPPPPPPPPp.', '.pPkPkkkkPp.', '.pPPPPPPPPp.', '.pPkPkkkPPp.', '.pPPPPPPPPp.', '.pPkPkkkkPp.', '.pPPPPPPPPp.', '..pppppppp..', '............'];
const GLYPH_INK: Record<string, string> = { p: '#7a5a2e', P: '#e8d6a8', k: '#5a3e1c' };
export function PlanGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true" class="pl-glyph">
      {GLYPH.flatMap((row, y) => [...row].map((k, x) => (GLYPH_INK[k] ? <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={GLYPH_INK[k]} /> : null)))}
    </svg>
  );
}

const nameOf = (w: string) => (w === PLAN_GOLD ? 'Gold' : w === PLAN_XP ? 'Experience' : (MAT_NAME[w] ?? w));
const rar = (w: string) => (w === PLAN_GOLD || w === PLAN_XP ? 'common' : rarityOf(w));
const towerName = (t: string) => TOWERS[t]?.name ?? t;

function Icon({ w, size }: { w: string; size: number }) {
  if (w === PLAN_GOLD) return <Coin size={size} />;
  if (w === PLAN_XP) return <i class="pl-xp" style={`width:${size}px;height:${size}px`} aria-hidden="true" />;
  return <MatIcon mat={w} size={size} />;
}

/** How many of a thing a tower brings in an hour of climbing, from the climber's forecast there (undefined while it is worked out). */
function rateOf(w: string, tower: string): number | undefined {
  const f = forecastFor(null, undefined, tower);
  if (!f) return undefined;
  return 60 * (w === PLAN_GOLD ? f.goldPerMinute : w === PLAN_XP ? f.xpPerMinute : (f.matsPerMinute[w] ?? 0));
}

function dur(hours: number | undefined): string {
  if (hours === undefined) return '…';
  const m = Math.max(1, Math.round(hours * 60));
  return m < 60 ? `${m}m` : m < 60 * 48 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${Math.round(m / 1440)} days`;
}

/** The hours a step still takes: endless when the climber, as strong as it is, brings none of it back. */
const hoursLeft = (s: PlanStep) => {
  const r = rateOf(s.what, s.tower);
  return r === undefined ? undefined : r > 0 ? Math.max(0, s.n - s.got) / r : Infinity;
};

/** What the gear still needs of a material beyond what is held. */
function short(c: Character, needs: Record<string, number>, m: string): number {
  return Math.max(0, Math.ceil((needs[m] ?? 0) - heldOf(c, m)));
}

/** The amount a step is added with: what the gear lacks, or a sensible handful by rarity, or an hour's gold or experience. */
function amountFor(c: Character, needs: Record<string, number>, m: string, tower: string): number {
  if (m === PLAN_GOLD || m === PLAN_XP) {
    const r = rateOf(m, tower) ?? 0;
    const step = 10 ** Math.max(1, Math.floor(Math.log10(Math.max(10, r))));
    return Math.max(step, Math.round(r / step) * step);
  }
  const lack = short(c, needs, m);
  if (lack > 0) return lack;
  return { common: 50, uncommon: 10, rare: 5, epic: 1, legendary: 1 }[rarityOf(m)];
}

/** A count's step for − and +: a tenth of it, at least one, in round figures. */
function nudge(n: number): number {
  const t = Math.max(1, n / 10);
  const p = 10 ** Math.floor(Math.log10(t));
  return Math.max(1, Math.round(t / p) * p);
}

/** The first step's progress, drawn with the climb (the page itself is held). */
function LiveCount({ c, s }: { c: Character; s: PlanStep }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box, onBeat);
  const step = c.plan?.steps[0]?.id === s.id ? c.plan.steps[0] : s;
  return (
    <div ref={box} class="row upg-gap6 pl-prog">
      <span class="pl-bar">
        <i style={`transform:scaleX(${Math.min(1, step.got / step.n)})`} />
      </span>
      <span class="pl-count">
        {fmt(Math.floor(step.got))}/{fmt(step.n)}
      </span>
    </div>
  );
}

function StepCard({ c, s, i, count, on }: { c: Character; s: PlanStep; i: number; count: number; on: boolean }) {
  const now = i === 0 && on;
  const by = nudge(s.n);
  const left = hoursLeft(s);
  return (
    <div class={`upg-card pl-step rar-${rar(s.what)} ${now ? 'now' : ''}`}>
      <div class="row upg-gap6 pl-top">
        <span class="pl-num">{i + 1}</span>
        <Icon w={s.what} size={34} />
        <div class="pl-what">
          <b>
            Farm{' '}
            <span class="pl-amt">
              <button type="button" class="pl-nudge" data-track="plan-less" aria-label="Fewer" disabled={s.n - by < 1} onClick={() => planCount(s.id, s.n - by)}>
                −
              </button>
              <span class="pl-n">{fmt(s.n)}</span>
              <button type="button" class="pl-nudge" data-track="plan-more" aria-label="More" onClick={() => planCount(s.id, s.n + by)}>
                +
              </button>
            </span>{' '}
            <span class="pl-name">{nameOf(s.what)}</span>
          </b>
          <span class="dim fs14">
            in {towerName(s.tower)} · {left === Infinity ? 'none come at this strength' : now ? `${dur(left)} left` : `about ${dur(left)}`}
          </span>
        </div>
        <span class="pl-tools">
          <button type="button" class="upg-btn sq" data-track="plan-up" aria-label="Earlier" disabled={i === 0} onClick={() => planMove(s.id, -1)}>
            ▲
          </button>
          <button type="button" class="upg-btn sq" data-track="plan-down" aria-label="Later" disabled={i === count - 1} onClick={() => planMove(s.id, 1)}>
            ▼
          </button>
          <button type="button" class="upg-btn sq" data-track="plan-remove" aria-label="Remove" onClick={() => planRemove(s.id)}>
            ✕
          </button>
        </span>
      </div>
      {now ? (
        <LiveCount c={c} s={s} />
      ) : (
        <div class="row upg-gap6 pl-prog">
          <span class="pl-bar" />
          <span class="pl-count dim">waits</span>
        </div>
      )}
    </div>
  );
}

function Locked({ c, slot }: { c: Character; slot: number }) {
  const next = slot === planSlots(c) + 1;
  const price = slotPrice(c, slot) ?? 0;
  const problem = unlockProblem(c);
  return (
    <div class={`pl-locked ${next ? 'next' : 'later'}`}>
      <span class="pl-num">{slot}</span>
      {next ? (
        <>
          <span class="soft">Another step</span>
          <button
            type="button"
            class={`upg-btn small ml-auto ${problem ? 'off' : 'amber'}`}
            data-track="plan-unlock"
            disabled={!!problem}
            onClick={planUnlock}
            {...tipProps('Unlock a step', `Pay experience once to make the plan a step longer, for good. Each step costs ${PLAN_STEP_GROWTH === 2 ? 'twice' : `${PLAN_STEP_GROWTH} times`} what the one before did, and the price follows your level.${problem ? ` ${problem}` : ''}`)}
          >
            Unlock <i class="upg-xp" /> {fmt(price)}
          </button>
        </>
      ) : (
        <span class="row upg-gap6 dim">
          <Sprite name="lock" size={16} /> {fmt(price)} XP
        </span>
      )}
    </div>
  );
}

/** The towers a plan can farm: open to the climber, with something to give. */
function towersOpen(): string[] {
  return TOWER_ORDER.filter((t) => towerOpen(game, t) && planTargets(t).length > 0);
}

function Picker({ c, tower, setTower }: { c: Character; tower: string; setTower: (t: string) => void }) {
  const needs = gearNeeds(c);
  return (
    <div class="upg-card pl-pick">
      <span class="upg-lbl">Add a step</span>
      <div class="pl-tabs" role="tablist">
        {towersOpen().map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === tower} class={`pl-tab ${t === tower ? 'on' : ''}`} data-track="plan-tower" onClick={() => setTower(t)}>
            {towerName(t).replace(/^The /, '')}
          </button>
        ))}
      </div>
      <div class="pl-rowhead" aria-hidden="true">
        <span>Farm</span>
        <span class="ar">Held</span>
        <span class="ar">An hour</span>
        <span class="ar">Gear short</span>
        <span />
      </div>
      <div class="pl-rows">
        {planTargets(tower).map((m) => {
          const n = amountFor(c, needs, m, tower);
          const lack = m === PLAN_GOLD || m === PLAN_XP ? 0 : short(c, needs, m);
          const r = rateOf(m, tower);
          const problem = addStepProblem(game, m, tower, n);
          // An hour's gold or experience is not known until the tower's forecast lands.
          const waits = r === undefined && (m === PLAN_GOLD || m === PLAN_XP);
          const own = matInfo(m)?.towerId;
          return (
            <div key={m} class={`pl-prow rar-${rar(m)}`}>
              <span class="row upg-gap6 pl-mname" {...tipProps(nameOf(m), own && own !== tower ? `Comes from ${towerName(own)}; it drops here too.` : `${nameOf(m)} in ${towerName(tower)}.`)}>
                <Icon w={m} size={20} />
                {nameOf(m)}
              </span>
              <span class="ar">{fmt(Math.floor(heldOf(c, m)))}</span>
              <span class="ar dim">{r === undefined ? '…' : r >= 10 ? fmt(Math.round(r)) : r > 0 ? r.toFixed(1) : '0'}</span>
              <span class={`ar ${lack ? 'pl-short' : 'dim'}`}>{lack ? fmt(lack) : '—'}</span>
              <button type="button" class="upg-btn small" data-track="plan-add" disabled={!!problem || waits} onClick={() => planAdd(m, tower, n)} {...(problem || waits ? tipProps('Add a step', problem || 'Working out what an hour there brings.') : {})}>
                + {waits ? '…' : n >= 10000 ? `${fmt(Math.round(n / 1000))}k` : fmt(n)}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PlanPage() {
  const c = hero(game);
  const p = planOf(c);
  const open = towersOpen();
  const [tab, setTab] = useState<string>(() => (open.includes(c.towerId) ? c.towerId : (open[open.length - 1] ?? TOWER_ORDER[0])));
  const tower = open.includes(tab) ? tab : (open[0] ?? tab);
  const [picking, setPicking] = useState(false);
  /** Opens or closes the picker; on a phone the page shows one or the other, so it goes back to the top. */
  const pick = (e: Event, on: boolean) => {
    (e.currentTarget as HTMLElement).closest('.pl')?.scrollIntoView({ block: 'start' });
    setPicking(on);
  };
  const slots = planSlots(c);
  const first = p.steps[0];
  const total = p.steps.reduce<number | undefined>((sum, s) => {
    const h = hoursLeft(s);
    return sum === undefined || h === undefined ? undefined : sum + h;
  }, 0);
  const status = !p.steps.length
    ? 'No steps yet: add what to farm, and the climber works through it in order.'
    : !p.on
      ? `Set aside: ${p.steps.length} ${p.steps.length === 1 ? 'step waits' : 'steps wait'}.`
      : `Step 1 of ${p.steps.length} · farming ${nameOf(first.what)} in ${towerName(first.tower)} · ${total === Infinity ? 'not every step brings something at this strength' : `all done in about ${dur(total)}`}`;
  return (
    <div class={`pl ${picking ? 'picking' : ''}`}>
      <div class="pl-head">
        <PlanGlyph size={48} />
        <div class="pl-say">
          <b class="upg-pix13">Plan</b>
          <span class="soft">{status}</span>
        </div>
        <button
          type="button"
          class={`pl-run ${p.on ? 'on' : ''}`}
          data-track="plan-follow"
          aria-pressed={p.on}
          onClick={() => planFollow(!p.on)}
          {...tipProps('Follow the plan', 'While on, the climbs go where the first step farms (and stay there rather than move on), and the next step starts when it is done, also while you are away. When the last step is done the climber farms or moves on as the gate’s switch says.')}
        >
          <i class="pl-knob" /> {p.on ? 'Following' : 'Set aside'}
        </button>
      </div>
      <div class="pl-body">
        <div class="pl-steps">
          {p.steps.map((s, i) => (
            <StepCard key={s.id} c={c} s={s} i={i} count={p.steps.length} on={p.on} />
          ))}
          {Array.from({ length: slots - p.steps.length }, (_, k) => {
            const words = (
              <>
                <span class="pl-num">{p.steps.length + k + 1}</span>
                <span class="dim">Free step: pick what to farm</span>
              </>
            );
            // Only a phone, which shows the steps or the picker, has a picker to open: elsewhere it stands beside them.
            return ui.layout.portrait ? (
              <button key={`free${k}`} type="button" class="pl-free" data-track="plan-free" onClick={(e) => pick(e, true)}>
                {words}
              </button>
            ) : (
              <div key={`free${k}`} class="pl-free">
                {words}
              </div>
            );
          })}
          {Array.from({ length: Math.max(0, PLAN_MAX_STEPS - slots) }, (_, k) => slots + 1 + k).map((slot) => (
            <Locked key={slot} c={c} slot={slot} />
          ))}
        </div>
        <div class="pl-side">
          {picking && (
            <button type="button" class="upg-btn small pl-back" data-track="plan-back" onClick={(e) => pick(e, false)}>
              ◂ The plan
            </button>
          )}
          <Picker c={c} tower={tower} setTower={setTab} />
        </div>
      </div>
    </div>
  );
}
