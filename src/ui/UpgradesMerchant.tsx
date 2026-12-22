/**
 * The merchant's page in Camp (docs/specs/merchant.md; the owner's pick, 2026-12-19: "the stall"): one card an offer,
 * what you give and what you get, its price against the usual one, why, each traded once; "New offers" sends him
 * away a while. Every figure comes from `merchant.ts`; the page only says it.
 */

import { useRef } from 'preact/hooks';
import { MERCHANT_AWAY_MINUTES, MAT_NAME, TOWERS, rarityOf } from '../game/data';
import { hero, matInfo, offerSides, tradeProblem, vsUsual } from '../game/sim';
import type { Character, MerchantOffer, TradeSide } from '../game/types';
import { game, merchantNewOffers, merchantTrade, notifySoon, onBeat, tipProps, useFrame } from '../store';
import { Coin, fmt } from './common';
import { MatIcon } from './UpgradesGear';

/** The merchant's face, pixel art on a 12 grid: the one picture that says "this is him", here and on the Camp row. */
const FACE = ['....hhhh....', '...hhhhhh...', '..hhHHHHhh..', '..hHssssHh..', '..hHesseHh..', '..hHssssHh..', '...HmmmmH...', '..ccHssHcc..', '.cccccccccc.', '.ccgccccgcc.', '.cccccccccc.', '.cc.cccc.cc.'];
const FACE_INK: Record<string, string> = { h: '#2f8f7f', H: '#17524a', s: '#e0b088', e: '#1b1406', m: '#6a4426', c: '#7a5a2e', g: '#f2b53a' };
export function MerchantFace({ size, gone }: { size: number; gone?: boolean }) {
  return (
    <svg class={`mm-face ${gone ? 'gone' : ''}`} width={size} height={size} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
      {FACE.flatMap((row, y) => [...row].map((k, x) => (FACE_INK[k] ? <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={FACE_INK[k]} /> : null)))}
    </svg>
  );
}

const towerName = (mat: string) => (TOWERS[matInfo(mat)?.towerId ?? '']?.name ?? '').replace(/^The /, '');
const minutesLeft = (s: number) => `${Math.max(1, Math.ceil(s / 60))} min`;

/** What the climber holds of a thing, on the card itself (the owner's call, 2026-12-21: not only in a tip); red on
 * the side it gives when it holds too little. */
function Held({ s, give }: { s: TradeSide; give: boolean }) {
  const c = hero(game);
  const held = s.mat === 'gold' ? c.gold : (c.mats[s.mat] ?? 0);
  return <span class={`mm-held ${give && held < s.n ? 'short' : ''}`}>you have {fmt(held)}</span>;
}

function Thing({ s, give }: { s: TradeSide; give: boolean }) {
  if (s.mat === 'gold')
    return (
      <span class="mm-thingwrap">
        <span class="mm-thing">
          <Coin size={20} />
          <b>{fmt(s.n)}</b>
          <span class="dim">gold</span>
        </span>
        {give && <Held s={s} give={give} />}
      </span>
    );
  return (
    <span class="mm-thingwrap">
      <span class={`mm-thing rar-${rarityOf(s.mat)}`} tabIndex={0} {...tipProps(MAT_NAME[s.mat] ?? s.mat, `From ${TOWERS[matInfo(s.mat)?.towerId ?? '']?.name ?? 'a tower'}.`)}>
        <MatIcon mat={s.mat} size={26} />
        <b>{fmt(s.n)}</b>
        <span class="mm-name">{MAT_NAME[s.mat] ?? s.mat}</span>
      </span>
      <Held s={s} give={give} />
    </span>
  );
}

const HEADS: Record<MerchantOffer['kind'], string> = { buys: 'He buys', sells: 'He sells', swap: 'Swap', find: 'Rare find', clear: 'Clear out' };

/** Why the price is what it is, in his words: from the kind of offer and how far today's price stands from the usual one. */
function why(o: MerchantOffer, vs: number): string {
  if (o.kind === 'swap') return 'A straight swap, no gold.';
  if (o.kind === 'find') return 'He came by one. Only one.';
  if (o.kind === 'clear') return 'Takes it all off your hands at once, cheap.';
  if (o.kind === 'buys') return vs >= 1.15 ? 'Buyers are asking for it: he pays well.' : vs <= 0.85 ? 'Everyone brings him this: he pays little.' : 'He takes it at a fair price.';
  return vs >= 1.15 ? `Scarce on the road from ${towerName(o.mat)}.` : vs <= 0.85 ? 'A caravan came in: cheap this visit.' : 'At about its usual price.';
}

/** Today's price against the usual one, as a tag coloured by whether it is good for you. */
function Mood({ o, vs }: { o: MerchantOffer; vs: number }) {
  if (o.kind === 'swap') return <span class="mm-mood even">even swap</span>;
  if (o.kind === 'clear') return <span class="mm-mood bad">cheap</span>;
  const pct = Math.round(Math.abs(vs - 1) * 100);
  if (pct < 5) return <span class="mm-mood even">usual price</span>;
  const good = o.kind === 'buys' ? vs > 1 : vs < 1;
  return (
    <span class={`mm-mood ${good ? 'good' : 'bad'}`} tabIndex={0} {...tipProps('Supply and demand', 'Against what it usually goes for. What you sell him goes for less in his next offers, and what you buy from him for more. Prices drift back over the hours.')}>
      {vs > 1 ? '▲' : '▼'} {pct}% {vs > 1 ? 'over' : 'under'} usual
    </span>
  );
}

function OfferCard({ c, o }: { c: Character; o: MerchantOffer }) {
  const out = o.left <= 0;
  const vs = out ? o.mood : vsUsual(c.merchant!, o);
  const { give, get } = offerSides(c, o);
  const problem = tradeProblem(c, o.id);
  return (
    <div class={`upg-card mm-card k-${o.kind} ${problem ? 'cant' : ''}`}>
      <div class="row upg-gap6">
        <span class="upg-lbl">{HEADS[o.kind]}</span>
        <span class="ml-auto">{!out && <Mood o={o} vs={vs} />}</span>
      </div>
      <div class="mm-trade">
        <div class="mm-side">
          <span class="upg-lbl soft">You give</span>
          {give.map((s) => (
            <Thing key={s.mat} s={s} give />
          ))}
        </div>
        <span class="mm-arrow" aria-hidden="true">
          →
        </span>
        <div class="mm-side">
          <span class="upg-lbl soft">You get</span>
          {get.map((s) => (
            <Thing key={s.mat} s={s} give={false} />
          ))}
        </div>
      </div>
      <span class="dim fs14">{why(o, vs)}</span>
      <div class="row upg-gap6 mm-foot">
                <button
          type="button"
          class={`upg-btn small ml-auto ${problem ? 'off' : 'amber'}`}
          disabled={!!problem}
          data-track={`merchant-${o.kind}`}
          onClick={() => merchantTrade(o.id)}
          {...(problem && !out ? tipProps('Not now', problem) : {})}
        >
          {out ? 'Sold out' : problem ? 'Can’t pay' : 'Trade'}
        </button>
      </div>
    </div>
  );
}

/** When he is back, drawn with the climb; the page is drawn again the moment he arrives. */
function BackIn({ c }: { c: Character }) {
  const box = useRef<HTMLSpanElement>(null);
  const was = useRef(c.merchant?.away ?? 0);
  useFrame(box, onBeat);
  const away = c.merchant?.away ?? 0;
  if (was.current > 0 && away <= 0) notifySoon();
  was.current = away;
  return <span ref={box}>{away > 0 ? `Back in ${minutesLeft(away)} of climbing, with new wares and new prices.` : 'He is back.'}</span>;
}

export function MerchantPage() {
  const c = hero(game);
  const m = c.merchant;
  const away = !m || m.away > 0;
  return (
    <div class="mm">
      <div class={`mm-head ${away ? 'away' : ''}`}>
        <MerchantFace size={64} gone={away} />
        <div class="mm-say">
          <b class="upg-pix13">{away ? 'The merchant is away' : 'The merchant'}</b>
          <span class="soft">{!m ? 'He comes by in a moment.' : away ? <BackIn c={c} /> : 'Wares from every tower you have climbed. His prices move with what he has and what he lacks.'}</span>
        </div>
        <span class="mm-gold" {...tipProps('Gold', 'What you hold.')}>
          <Coin size={18} /> <b>{fmt(Math.round(c.gold))}</b>
        </span>
        {!away && (
          <button
            type="button"
            class="upg-btn small mm-send"
            data-track="merchant-new-offers"
            onClick={merchantNewOffers}
            {...tipProps('New offers', `He leaves with these offers and comes back in ${MERCHANT_AWAY_MINUTES} minutes of climbing with new ones. Prices drift back toward usual while he is gone.`)}
          >
            New offers ⟳ <span class="dim">{MERCHANT_AWAY_MINUTES}m</span>
          </button>
        )}
      </div>
      {away ? (
        <div class="mm-gone">
          <MerchantFace size={96} gone />
          <span class="soft">His cart is gone down the road. Climb on: he comes back with a new stall.</span>
        </div>
      ) : (
        <div class="mm-grid">
          {m.offers.map((o) => (
            <OfferCard key={o.id} c={c} o={o} />
          ))}
        </div>
      )}
    </div>
  );
}
