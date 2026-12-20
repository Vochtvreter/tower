/**
 * DESIGN MOCK ONLY (not for main): the Plan page in Camp, a queue of farming steps, in three layouts for the owner to
 * pick from (`?pm=a|b|c`, `&pick=1` opens the picker on a phone). Nothing here plans or farms.
 */

import { game, tipProps } from '../store';
import { hero, gearNeeds, matInfo } from '../game/sim';
import { MAT_NAME, TOWERS, rarityOf, xpToNext } from '../game/data';
import { Coin, fmt } from './common';
import { MatIcon } from './UpgradesGear';

/** Materials an hour, experience and gold an hour, in each open tower: measured once for the knight-08 save with `simulate` (24 climbs a tower). */
const RATES: Record<string, { mats: Record<string, number>; xp: number; gold: number }> = {"crooked": {"mats": {"gel": 70.64, "hide": 174.91, "iron": 279.19, "wick": 227.05, "wax": 47.09, "lantern": 30.27, "glyph": 40.36}, "xp": 2763, "gold": 7659}, "fangs": {"mats": {"fang": 128.85, "granite": 168.16, "antivenom": 21.84, "broodsilk": 26.21, "hide": 9.83, "sinew": 161.6, "heartstone": 10.92, "wick": 18.56, "lantern": 4.37}, "xp": 12756, "gold": 14739}, "beacon": {"mats": {"shell": 65.56, "stormgel": 41.33, "pearl": 58.43, "whaleoil": 12.47, "locket": 6.06, "lens": 8.55}, "xp": 15684, "gold": 12368}, "ziggurat": {"mats": {"linen": 19.12, "sunstone": 22.42, "scarab": 25.72, "myrrh": 4.62, "hide": 3.96, "granite": 2.64, "sundisc": 1.32}, "xp": 53280, "gold": 26130}};

const q = new URLSearchParams(location.search);
const variant = (q.get('pm') ?? 'a') as 'a' | 'b' | 'c';
const picking = q.has('pick');

const GLYPH = ['..pppppppp..', '.pPPPPPPPPp.', '.pPkkPPPPPp.', '.pPPPPPPPPp.', '.pPkPkkkkPp.', '.pPPPPPPPPp.', '.pPkPkkkPPp.', '.pPPPPPPPPp.', '.pPkPkkkkPp.', '.pPPPPPPPPp.', '..pppppppp..', '............'];
const GLYPH_INK: Record<string, string> = { p: '#7a5a2e', P: '#e8d6a8', k: '#5a3e1c' };
export function PlanGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true" class="pl-glyph">
      {GLYPH.flatMap((row, y) => [...row].map((k, x) => (GLYPH_INK[k] ? <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={GLYPH_INK[k]} /> : null)))}
    </svg>
  );
}

type What = string | 'gold' | 'xp';
interface Step {
  what: What;
  n: number;
  got: number;
  tower: string;
}
/** The plan the shots show: the climber is at the Ziggurat with gear short of Scarab Gold, and heads back for Pearl and a Beacon Lens. */
const PLAN: Step[] = [
  { what: 'scarab', n: 29, got: 8, tower: 'ziggurat' },
  { what: 'pearl', n: 30, got: 0, tower: 'beacon' },
  { what: 'lens', n: 2, got: 0, tower: 'beacon' },
];
const SLOTS = 8;
/** The price of the next step: a share of a level at the climber's level (so it is a price in `xpWorth`), doubling a step. */
const slotPrice = (slot: number) => Math.round(xpToNext(hero(game).level) * 0.5 * 2 ** (slot - 4));

const nameOf = (w: What) => (w === 'gold' ? 'Gold' : w === 'xp' ? 'Experience' : MAT_NAME[w]);
const rateOf = (w: What, tower: string) => (w === 'gold' ? RATES[tower]?.gold : w === 'xp' ? RATES[tower]?.xp : RATES[tower]?.mats[w]) ?? 0;
const hoursOf = (s: Step) => (s.n - s.got) / Math.max(1e-9, rateOf(s.what, s.tower));
function dur(h: number): string {
  const m = Math.max(1, Math.round(h * 60));
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}
const towerName = (t: string) => TOWERS[t]?.name.replace(/^The /, '') ?? t;
const total = PLAN.reduce((s, x) => s + hoursOf(x), 0);

function Icon({ w, size }: { w: What; size: number }) {
  if (w === 'gold') return <Coin size={size} />;
  if (w === 'xp') return <i class="pl-xp" style={`width:${size}px;height:${size}px`} />;
  return <MatIcon mat={w} size={size} />;
}
const rar = (w: What) => (w === 'gold' || w === 'xp' ? 'common' : rarityOf(w));

/** What the picker offers: each open tower's materials, with what is held, the rate there and what the gear is short of. */
function towersOpen() {
  return Object.keys(RATES);
}
function matsOf(t: string): string[] {
  return Object.keys(RATES[t].mats).filter((m) => matInfo(m)?.towerId === t).sort((a, b) => order(a) - order(b));
}
const KIND_ORDER = ['offense', 'defense', 'swift', 'arcane', 'chest', 'rare', 'boss'];
const order = (m: string) => KIND_ORDER.indexOf(matInfo(m)?.kind ?? 'offense');
const held = (w: What) => (w === 'gold' ? Math.round(hero(game).gold) : w === 'xp' ? Math.round(hero(game).xp) : hero(game).mats[w] ?? 0);
function short(m: string) {
  return Math.max(0, (gearNeeds(hero(game))[m] ?? 0) - held(m));
}

function Head({ compact }: { compact?: boolean }) {
  return (
    <div class="pl-head">
      <PlanGlyph size={compact ? 36 : 48} />
      <div class="col pl-say">
        <b class="upg-pix13">Plan</b>
        <span class="soft">
          Step 1 of 3 · farming <b class="pl-now">Scarab Gold</b> in the {towerName('ziggurat')} · all done in about {dur(total)}
        </span>
      </div>
      <span class="pl-run on" {...tipProps('Follow the plan', 'While on, the climbs go where the step at the top needs them, and move on to the next step when it is done, also while you are away. When the last step is done the climber goes back to Farm or Progress, as the switch at the gate says.')}>
        <i class="pl-knob" /> Following
      </span>
    </div>
  );
}

function Bar({ s }: { s: Step }) {
  return (
    <span class="pl-bar">
      <i style={`transform:scaleX(${s.got / s.n})`} />
    </span>
  );
}

function Locked({ slot, row }: { slot: number; row?: boolean }) {
  const next = slot === PLAN.length + 1;
  const price = slotPrice(slot);
  const can = next && hero(game).xp >= price;
  return (
    <div class={`pl-locked ${row ? 'row' : ''} ${next ? 'next' : 'later'}`}>
      <span class="pl-num">{slot}</span>
      {next ? (
        <>
          <span class="soft">Another step</span>
          <button type="button" class={`upg-btn small ml-auto ${can ? 'amber' : 'off'}`} {...tipProps('Unlock a step', 'Pay experience once to make the plan a step longer, for good. Each step costs twice the one before, and the price follows your level.')}>
            Unlock <i class="upg-xp" /> {fmt(price)}
          </button>
        </>
      ) : (
        <span class="dim">🔒 {fmt(price)} XP</span>
      )}
    </div>
  );
}

/* ---------------- A: the route, step cards beside a picker ---------------- */

function StepCard({ s, i }: { s: Step; i: number }) {
  return (
    <div class={`upg-card pl-step rar-${rar(s.what)} ${i === 0 ? 'now' : ''}`}>
      <div class="row upg-gap6 pl-top">
        <span class="pl-num">{i + 1}</span>
        <Icon w={s.what} size={34} />
        <div class="col pl-what">
          <b>
            Farm {fmt(s.n)} <span class="pl-name">{nameOf(s.what)}</span>
          </b>
          <span class="dim fs14">
            in the {towerName(s.tower)} · {i === 0 ? `${dur(hoursOf(s))} left` : `about ${dur(hoursOf(s))}`}
          </span>
        </div>
        <span class="pl-tools">
          <button type="button" class="upg-btn sq" aria-label="Move up" disabled={i === 0}>
            ▲
          </button>
          <button type="button" class="upg-btn sq" aria-label="Move down" disabled={i === PLAN.length - 1}>
            ▼
          </button>
          <button type="button" class="upg-btn sq" aria-label="Remove">
            ✕
          </button>
        </span>
      </div>
      <div class="row upg-gap6">
        <Bar s={s} />
        <span class="pl-count">
          {fmt(s.got)}/{fmt(s.n)}
        </span>
      </div>
    </div>
  );
}

function Picker({ tower = 'ziggurat' }: { tower?: string }) {
  return (
    <div class="upg-card pl-pick">
      <span class="upg-lbl">Add a step</span>
      <div class="pl-tabs">
        {towersOpen().map((t) => (
          <button key={t} type="button" class={`pl-tab ${t === tower ? 'on' : ''}`}>
            {towerName(t)}
          </button>
        ))}
      </div>
      <div class="pl-rowhead" aria-hidden="true">
        <span>Material</span>
        <span class="ar">Held</span>
        <span class="ar">An hour</span>
        <span class="ar">Gear short</span>
        <span />
      </div>
      <div class="pl-rows">
        {matsOf(tower).map((m) => (
          <div key={m} class={`pl-prow rar-${rarityOf(m)}`}>
            <span class="row upg-gap6 pl-mname">
              <MatIcon mat={m} size={20} />
              {MAT_NAME[m]}
            </span>
            <span class="ar">{fmt(held(m))}</span>
            <span class="ar dim">{fmt(Math.round(rateOf(m, tower)))}</span>
            <span class={`ar ${short(m) ? 'pl-short' : 'dim'}`}>{short(m) ? fmt(short(m)) : '—'}</span>
            <button type="button" class="upg-btn small">
              + {short(m) || 10}
            </button>
          </div>
        ))}
        <div class="pl-prow">
          <span class="row upg-gap6 pl-mname">
            <Coin size={20} />
            Gold
          </span>
          <span class="ar">{fmt(held('gold'))}</span>
          <span class="ar dim">{fmt(rateOf('gold', tower))}</span>
          <span class="ar dim">—</span>
          <button type="button" class="upg-btn small">
            + 10k
          </button>
        </div>
        <div class="pl-prow">
          <span class="row upg-gap6 pl-mname">
            <i class="pl-xp" />
            Experience
          </span>
          <span class="ar">{fmt(held('xp'))}</span>
          <span class="ar dim">{fmt(rateOf('xp', tower))}</span>
          <span class="ar dim">—</span>
          <button type="button" class="upg-btn small">
            + 50k
          </button>
        </div>
      </div>
    </div>
  );
}

function Route() {
  return (
    <div class={`pl pl-a ${picking ? 'picking' : ''}`}>
      <Head />
      <div class="pl-a-body">
        <div class="col pl-steps">
          {PLAN.map((s, i) => (
            <StepCard key={i} s={s} i={i} />
          ))}
          {Array.from({ length: SLOTS - PLAN.length }, (_, k) => (
            <Locked key={k} slot={PLAN.length + 1 + k} />
          ))}
          <span class="dim fs14 pl-after">After the last step: back to Farm, as the gate's switch says.</span>
        </div>
        <Picker />
      </div>
    </div>
  );
}

/* ---------------- B: the trail, steps laid out by time, one step edited below ---------------- */

function Trail() {
  const sel = 0;
  const s = PLAN[sel];
  let at = 0;
  return (
    <div class="pl pl-b">
      <Head compact />
      <div class="upg-card pl-trail">
        <div class="row pl-ends">
          <span class="upg-lbl soft">Now</span>
          <span class="upg-lbl soft ml-auto">Done in {dur(total)}, then Farm</span>
        </div>
        <div class="pl-track">
          {PLAN.map((x, i) => {
            const w = hoursOf(x) / total;
            const left = at;
            at += w;
            return (
              <button key={i} type="button" class={`pl-seg rar-${rar(x.what)} ${i === sel ? 'on' : ''}`} style={`left:${left * 100}%;width:${w * 100}%`}>
                <span class="pl-segfill" style={`transform:scaleX(${x.got / x.n})`} />
                <span class="pl-segin">
                  <Icon w={x.what} size={26} />
                  <b>{fmt(x.n)}</b>
                  <span class="pl-segname">{nameOf(x.what)}</span>
                </span>
                <span class="pl-segtime">
                  {i + 1} · {dur(hoursOf(x))} · {towerName(x.tower)}
                </span>
              </button>
            );
          })}
        </div>
        <div class="row upg-gap6 pl-slots">
          {Array.from({ length: SLOTS }, (_, k) => (
            <span key={k} class={`pl-slot ${k < PLAN.length ? 'used' : k === PLAN.length ? 'next' : ''}`}>
              {k < PLAN.length ? k + 1 : '🔒'}
            </span>
          ))}
          <button type="button" class="upg-btn small ml-auto" {...tipProps('Add a step', 'Adds a step at the end of the plan.')}>
            + Step
          </button>
          <button type="button" class="upg-btn small amber" {...tipProps('Unlock a step', 'Pay experience once to make the plan a step longer, for good. Each step costs twice the one before, and the price follows your level.')}>
            Unlock step 4 <i class="upg-xp" /> {fmt(slotPrice(4))}
          </button>
        </div>
      </div>
      <div class="pl-b-body">
        <div class="upg-card pl-edit">
          <span class="upg-lbl">Step {sel + 1}</span>
          <div class="row upg-gap6 pl-bigwhat">
            <Icon w={s.what} size={44} />
            <div class="col">
              <b class={`pl-name rar-${rar(s.what)}`}>{nameOf(s.what)}</b>
              <span class="dim fs14">
                Held {fmt(held(s.what))} · your gear is short of {fmt(short(s.what as string))}
              </span>
            </div>
          </div>
          <span class="upg-lbl soft">How many</span>
          <div class="row upg-gap6 pl-amount">
            <button type="button" class="upg-btn sq">
              −
            </button>
            <b class="pl-amt">{s.n}</b>
            <button type="button" class="upg-btn sq">
              +
            </button>
            <button type="button" class="upg-btn small">10</button>
            <button type="button" class="upg-btn small">50</button>
            <button type="button" class="upg-btn small on">Gear: 29</button>
          </div>
          <span class="upg-lbl soft">Where</span>
          <div class="col pl-where">
            <span class="pl-wopt on">
              ● {towerName('ziggurat')} <span class="dim ml-auto">{fmt(Math.round(rateOf('scarab', 'ziggurat')))} an hour</span>
            </span>
          </div>
          <div class="row upg-gap6 pl-editfoot">
            <button type="button" class="upg-btn small">
              ▲ Earlier
            </button>
            <button type="button" class="upg-btn small">
              ▼ Later
            </button>
            <button type="button" class="upg-btn small ml-auto">
              Remove
            </button>
          </div>
        </div>
        <Picker />
      </div>
    </div>
  );
}

/* ---------------- C: the list, compact rows, the gear's shortfalls one tap away ---------------- */

function List() {
  const needs = towersOpen()
    .flatMap((t) => matsOf(t).map((m) => ({ m, t, n: short(m) })))
    .filter((x) => x.n > 0 && !PLAN.some((s) => s.what === x.m));
  return (
    <div class="pl pl-c">
      <Head />
      <div class="pl-c-body">
        <div class="col pl-list">
          {PLAN.map((s, i) => (
            <div key={i} class={`pl-lrow rar-${rar(s.what)} ${i === 0 ? 'now' : ''}`}>
              <span class="pl-num">{i + 1}</span>
              <Icon w={s.what} size={26} />
              <span class="col pl-lname">
                <b class="pl-name">{nameOf(s.what)}</b>
                <span class="dim fs14">{towerName(s.tower)}</span>
              </span>
              <span class="row pl-stepper">
                <button type="button" class="upg-btn sq">
                  −
                </button>
                <b class="pl-amt">{s.n}</b>
                <button type="button" class="upg-btn sq">
                  +
                </button>
              </span>
              <span class="col pl-lprog">
                <Bar s={s} />
                <span class="dim fs14">
                  {fmt(s.got)}/{fmt(s.n)} · {dur(hoursOf(s))}
                </span>
              </span>
              <span class="pl-grip" aria-label="Drag to reorder">
                ⋮⋮
              </span>
              <button type="button" class="upg-btn sq" aria-label="Remove">
                ✕
              </button>
            </div>
          ))}
          {Array.from({ length: SLOTS - PLAN.length }, (_, k) => (
            <Locked key={k} slot={PLAN.length + 1 + k} row />
          ))}
        </div>
        <div class="col pl-suggest">
          <span class="upg-lbl">Your gear is short of</span>
          <span class="dim fs14">One tap adds a step for what it lacks.</span>
          <div class="pl-chips">
            {needs.map((x) => (
              <button key={x.m} type="button" class={`pl-chip rar-${rarityOf(x.m)}`}>
                <MatIcon mat={x.m} size={20} />
                <b>{fmt(x.n)}</b>
                <span class="pl-name">{MAT_NAME[x.m]}</span>
                <span class="dim">{dur(x.n / Math.max(1e-9, rateOf(x.m, x.t)))}</span>
              </button>
            ))}
          </div>
          <button type="button" class="upg-btn small pl-any">
            Something else ▸
          </button>
        </div>
      </div>
    </div>
  );
}

export function PlannerPage() {
  return variant === 'b' ? <Trail /> : variant === 'c' ? <List /> : <Route />;
}
