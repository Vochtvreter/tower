/**
 * DESIGN MOCK ONLY (not for main): the merchant's Camp page in three layouts for the owner to pick from
 * (`?mm=a|b|c`, `&away=1` for the merchant away). Nothing here trades.
 */

import { game, tipProps } from '../store';
import { hero } from '../game/sim';
import { MAT_NAME, TOWERS } from '../game/data';
import { matInfo } from '../game/sim';
import { rarityOf } from '../game/data';
import { Coin, fmt } from './common';
import { MatIcon } from './UpgradesGear';
import { board, offersFor, type Offer, type Side } from './merchantMock';

const FACE = ['....hhhh....', '...hhhhhh...', '..hhHHHHhh..', '..hHssssHh..', '..hHesseHh..', '..hHssssHh..', '...HmmmmH...', '..ccHssHcc..', '.cccccccccc.', '.ccgccccgcc.', '.cccccccccc.', '.cc.cccc.cc.'];
const FACE_INK: Record<string, string> = { h: '#2f8f7f', H: '#17524a', s: '#e0b088', e: '#1b1406', m: '#6a4426', c: '#7a5a2e', g: '#f2b53a' };
export function MerchantFace({ size, gone }: { size: number; gone?: boolean }) {
  return (
    <svg class={`mm-face ${gone ? 'gone' : ''}`} width={size} height={size} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
      {FACE.flatMap((row, y) => [...row].map((k, x) => (FACE_INK[k] ? <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={FACE_INK[k]} /> : null)))}
    </svg>
  );
}

const q = new URLSearchParams(location.search);
const variant = (q.get('mm') ?? 'a') as 'a' | 'b' | 'c';
const away = q.has('away');

function Thing({ s, big }: { s: Side; big?: boolean }) {
  if (s.mat === 'gold')
    return (
      <span class={`mm-thing ${big ? 'big' : ''}`}>
        <Coin size={big ? 20 : 16} />
        <b>{fmt(s.n)}</b>
        <span class="dim">gold</span>
      </span>
    );
  return (
    <span class={`mm-thing rar-${rarityOf(s.mat)} ${big ? 'big' : ''}`} {...tipProps(MAT_NAME[s.mat], `From ${TOWERS[matInfo(s.mat)?.towerId ?? '']?.name ?? 'a tower'}.`)}>
      <MatIcon mat={s.mat} size={big ? 26 : 18} />
      <b>{fmt(s.n)}</b>
      <span class="mm-name">{MAT_NAME[s.mat]}</span>
    </span>
  );
}

/** "1.4× usual" as a small tag: red when he asks or pays over the usual price for you, green when it is good for you. */
function Mood({ o }: { o: Offer }) {
  if (o.kind === 'swap') return <span class="mm-mood even">even swap</span>;
  const goodForYou = o.kind === 'buys' ? o.vs > 1 : o.vs < 1;
  const pct = Math.round(Math.abs(o.vs - 1) * 100);
  if (pct < 5) return <span class="mm-mood even">usual price</span>;
  return (
    <span class={`mm-mood ${goodForYou ? 'good' : 'bad'}`} {...tipProps('Supply and demand', 'Against what it usually goes for. Every lot you sell him lowers what he pays for the next; every lot you buy raises what he asks. Prices drift back while he is away.')}>
      {o.vs > 1 ? '▲' : '▼'} {pct}% {o.vs > 1 ? 'over' : 'under'} usual
    </span>
  );
}

const can = (o: Offer) => {
  const c = hero(game);
  return o.give.every((s) => (s.mat === 'gold' ? c.gold >= s.n : (c.mats[s.mat] ?? 0) >= s.n));
};
const heads: Record<Offer['kind'], string> = { buys: 'He buys', sells: 'He sells', swap: 'Swap', deal: 'Rare find', clear: 'Clear out' };

function Head({ compact }: { compact?: boolean }) {
  const c = hero(game);
  return (
    <div class={`mm-head ${away ? 'away' : ''}`}>
      <MerchantFace size={compact ? 44 : 64} gone={away} />
      <div class="col mm-say">
        <b class="upg-pix13">{away ? 'The merchant is away' : 'The merchant'}</b>
        <span class="soft">{away ? 'Back in 24 min of climbing, with new wares and new prices.' : 'Wares from every tower you have climbed. His prices move with what he has and what he lacks.'}</span>
      </div>
      <span class="mm-gold" {...tipProps('Gold', 'What you hold.')}>
        <Coin size={18} /> <b>{fmt(Math.round(c.gold))}</b>
      </span>
      {!away && (
        <button type="button" class="upg-btn small mm-send" {...tipProps('Send him on', 'He leaves with these offers and comes back in 30 minutes of climbing with new ones. Prices drift back toward usual while he is gone.')}>
          New offers ⟳ <span class="dim">30m</span>
        </button>
      )}
    </div>
  );
}

/** Option A: the stall, one card an offer. */
function Stall() {
  const offers = offersFor(hero(game));
  return (
    <div class="mm mm-a">
      <Head />
      <div class="mm-grid">
        {offers.map((o) => (
          <div key={o.id} class={`upg-card mm-card k-${o.kind} ${can(o) ? '' : 'cant'}`}>
            <div class="row upg-gap6">
              <span class="upg-lbl">{heads[o.kind]}</span>
              <span class="ml-auto">
                <Mood o={o} />
              </span>
            </div>
            <div class="mm-trade">
              <div class="col mm-side">
                <span class="upg-lbl soft">You give</span>
                {o.give.map((s) => (
                  <Thing key={s.mat} s={s} big />
                ))}
              </div>
              <span class="mm-arrow">→</span>
              <div class="col mm-side">
                <span class="upg-lbl soft">You get</span>
                {o.get.map((s) => (
                  <Thing key={s.mat} s={s} big />
                ))}
              </div>
            </div>
            <span class="dim fs14">{o.why}</span>
            <div class="row upg-gap6 mm-foot">
              <span class="dim fs14">{o.left > 1 ? `${o.left} lots left${o.step ? `, next ${o.step > 0 ? 'dearer' : 'cheaper'}` : ''}` : 'Only one'}</span>
              <button type="button" class={`upg-btn small ml-auto ${can(o) ? 'amber' : 'off'}`} disabled={!can(o)}>
                {can(o) ? 'Trade' : 'Can’t pay'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Option B: the price board, every material of the towers he deals in, with what he pays and asks today. */
function Board() {
  const c = hero(game);
  const offers = offersFor(c).filter((o) => o.kind === 'swap' || o.kind === 'deal' || o.kind === 'clear');
  return (
    <div class="mm mm-b">
      <Head compact />
      <div class="mm-b-body">
        <div class="mm-table">
          <div class="mm-tr mm-th">
            <span>Material</span>
            <span class="ar">Held</span>
            <span class="ar">He pays</span>
            <span class="ar">He asks</span>
            <span class="ar">Today</span>
            <span />
          </div>
          {board(c).map((t) => (
            <>
              <div class="mm-tower upg-lbl">{TOWERS[t.tower].name}</div>
              {t.rows.map((r) => (
                <div key={r.mat} class="mm-tr">
                  <span class={`row upg-gap6 rar-${rarityOf(r.mat)} mm-matname`}>
                    <MatIcon mat={r.mat} size={18} />
                    {MAT_NAME[r.mat]}
                  </span>
                  <span class="ar">{fmt(r.held)}</span>
                  <span class="ar">
                    <Coin size={12} /> {fmt(r.pays)}
                  </span>
                  <span class="ar">
                    <Coin size={12} /> {fmt(r.asks)}
                  </span>
                  <span class={`ar mm-trend ${r.vs > 1.05 ? 'up' : r.vs < 0.95 ? 'down' : ''}`}>{r.vs > 1.05 ? `▲${Math.round((r.vs - 1) * 100)}%` : r.vs < 0.95 ? `▼${Math.round((1 - r.vs) * 100)}%` : '—'}</span>
                  <span class="row upg-gap6 mm-btns">
                    <button type="button" class={`upg-btn small ${r.held >= 10 ? '' : 'off'}`} disabled={r.held < 10}>
                      Sell 10
                    </button>
                    <button type="button" class={`upg-btn small ${c.gold >= r.asks * 10 ? '' : 'off'}`} disabled={c.gold < r.asks * 10}>
                      Buy 10
                    </button>
                  </span>
                </div>
              ))}
            </>
          ))}
        </div>
        <div class="col mm-specials">
          <span class="upg-lbl">Today only</span>
          {offers.map((o) => (
            <div key={o.id} class="upg-well mm-special">
              <span class="row upg-gap6 mm-wrap">
                {o.give.map((s) => (
                  <Thing key={s.mat} s={s} />
                ))}
                <span class="mm-arrow sm">→</span>
                {o.get.map((s) => (
                  <Thing key={s.mat} s={s} />
                ))}
              </span>
              <span class="row upg-gap6">
                <span class="dim fs14">{o.why}</span>
                <button type="button" class={`upg-btn small ml-auto ${can(o) ? 'amber' : 'off'}`} disabled={!can(o)}>
                  Trade
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Option C: the ledger, one row an offer, read left to right like the alchemist's lane. */
function Ledger() {
  const offers = offersFor(hero(game));
  return (
    <div class="mm mm-c">
      <Head />
      <div class="mm-lrow mm-lhead" aria-hidden="true">
        <span>You give</span>
        <span />
        <span>You get</span>
        <span>Price</span>
        <span class="ar">Left</span>
        <span />
      </div>
      <div class="mm-lrows">
        {offers.map((o) => (
          <div key={o.id} class={`mm-lrow ${can(o) ? '' : 'cant'}`}>
            <span class="col mm-side">
              {o.give.map((s) => (
                <Thing key={s.mat} s={s} />
              ))}
            </span>
            <span class="mm-arrow sm">→</span>
            <span class="col mm-side">
              {o.get.map((s) => (
                <Thing key={s.mat} s={s} />
              ))}
            </span>
            <span class="col mm-pricecol">
              <Mood o={o} />
              <span class="dim fs14">{o.why}</span>
            </span>
            <span class="ar mm-left">{o.left}</span>
            <button type="button" class={`upg-btn small ${can(o) ? 'amber' : 'off'}`} disabled={!can(o)}>
              Trade
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Away() {
  return (
    <div class="mm mm-a">
      <Head />
      <div class="mm-gone">
        <MerchantFace size={96} gone />
        <span class="soft">His cart is gone down the road. Climb on; he comes back with a new stall.</span>
      </div>
    </div>
  );
}

export function MerchantPage() {
  if (away) return <Away />;
  return variant === 'b' ? <Board /> : variant === 'c' ? <Ledger /> : <Stall />;
}
