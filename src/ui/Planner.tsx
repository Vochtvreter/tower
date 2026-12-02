import { Fragment } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { CLASSES, POINTS_PER_LEVEL, POINT_VALUE, SKILLS, SKILL_ROWS, SLOT_NAME, STAT_INFO, TOWERS, pointsText, rowOf, statText } from '../game/data';
import { RUN_CHOICES, buildKey, placeAt } from '../game/forecast';
import type { Forecast } from '../game/forecast';
import {
  applyBuild,
  buildCost,
  buildProblem,
  buyItem,
  buyPrice,
  canUse,
  cancelOrder,
  findItem,
  hero,
  heroStats,
  itemEffect,
  itemName,
  itemSlot,
  orderFor,
  orderItem,
  orderedBuild,
  ordersCost,
  rerollCost,
  rerollShop,
  shopOpen,
  owned,
  skillKnown,
  tidySkills,
  wouldKeep,
} from '../game/sim';
import type { BonusStat, Build, Character, HeroStats, Item, Slot, StatId } from '../game/types';
import { BONUS_STATS, SLOTS, STAT_IDS } from '../game/types';
import { forecastFor, forecastsAvailable } from '../forecasting';
import { act, changeCount, closePlanner, currentPlan, game, saveShown, tipProps, toast, ui } from '../store';
import type { Plan } from '../store';
import { Coin, ItemTile, SkillTile, fmt, statSummary } from './common';
import { css } from './css';
import { Diff, averageEnd, readings } from './ForecastView';
import { Hold } from './Hold';
import { Sprite } from './sprites';

/** Turn the planner's draft into a build, falling back to what is worn for items that are gone. */
function planBuild(plan: Plan): Build {
  const c = hero(game);
  const equipment: Build['equipment'] = {};
  for (const slot of SLOTS) {
    const id = plan.items[slot];
    const found = id !== undefined ? findItem(game, id) : null;
    const item = found && itemSlot(found.item) === slot && canUse(found.item, c.classId) ? found.item : c.equipment[slot];
    if (item) equipment[slot] = item;
  }
  return { points: { ...plan.points }, skills: plan.skills.filter((id) => SKILLS[id]?.classId === c.classId), equipment };
}

const MAX_KEPT = 3;
/** Rows in the chart of where runs ended; anything further down the tower is lumped together. */
const MAX_END_ROWS = 5;

function copyPlan(plan: Plan): Plan {
  return { points: { ...plan.points }, skills: [...plan.skills], items: { ...plan.items } };
}

function statValue(stats: HeroStats, stat: BonusStat): number {
  return stat === 'health' ? stats.maxHp : stats[stat];
}

/** "+12" / "−0.03" in the stat's own format, or nothing when it did not change. */
function StatChange({ stat, now, planned }: { stat: BonusStat; now: number; planned: number }) {
  const d = Math.round((planned - now) * 100) / 100;
  if (d === 0) return <span class="diff" />;
  return <span class={`diff ${d > 0 ? 'up' : 'down'}`}>{`${d > 0 ? '+' : '−'}${statText(stat, Math.abs(d))}`}</span>;
}

function PointRow({ plan, stat, left }: { plan: Plan; stat: StatId; left: number }) {
  const c = hero(game);
  const info = STAT_INFO[stat];
  const moved = plan.points[stat] - c.points[stat];
  const per = stat === 'speed' ? POINT_VALUE[stat].toFixed(2) : String(POINT_VALUE[stat]);
  // Shift-click moves five points at a time.
  const move = (sign: 1 | -1) => (e: MouseEvent) =>
    act(() => {
      const want = e.shiftKey ? 5 : 1;
      plan.points[stat] += sign > 0 ? Math.min(want, left) : -Math.min(want, plan.points[stat]);
    });
  return (
    <div class="plan-point">
      <Sprite name={stat} size={26} />
      <span class="grow" {...tipProps(info.name, `${info.hint} Each point adds ${per}.`)}>
        {info.name}
      </span>
      <b>{plan.points[stat]}</b>
      <span class={`diff ${moved > 0 ? 'up' : moved < 0 ? 'down' : ''}`}>{moved === 0 ? '' : `${moved > 0 ? '+' : '−'}${Math.abs(moved)}`}</span>
      <button type="button" class="btn sq" disabled={plan.points[stat] <= 0} onClick={move(-1)} aria-label={`Plan one point fewer in ${info.name}`}>
        −
      </button>
      <button type="button" class="btn sq primary" disabled={left <= 0} onClick={move(1)} aria-label={`Plan one point more in ${info.name}`}>
        +
      </button>
    </div>
  );
}

/** "A, B and C" */
function listNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Buy or order a shop item straight from the planner. Items already yours only say where they are. */
function OptionAction({ item, where, plan }: { item: Item; where: 'worn' | 'owned' | 'shop'; plan: Plan }) {
  if (where === 'worn') return <span class="plan-option-tag">Worn</span>;
  if (where === 'owned') return <span class="plan-option-tag">Yours</span>;
  const price = buyPrice(item);
  if (!wouldKeep(game, item)) return <span class="plan-option-tag" {...tipProps(itemName(item), 'You have one of this kind as good or better now, so the shop item is no use to you.')}>Have better</span>;
  if (shopOpen(game)) {
    const cant = game.save.gold < price ? `You have ${fmt(game.save.gold)} gold.` : '';
    return (
      <button
        type="button"
        class={`btn tiny ${cant ? '' : 'primary'}`}
        disabled={!!cant}
        onClick={() =>
          act(() => {
            const slot = itemSlot(item);
            const chosen = plan.items[slot] === item.id;
            const stored = buyItem(game, item.id);
            if (!stored) return;
            // A bought item keeps the id of the one of its kind it replaced, so the plan follows it.
            if (chosen) plan.items[slot] = stored.id;
            toast(`Bought ${itemName(item)}. It is in your collection.`);
          })
        }
        {...tipProps(`Buy ${itemName(item)}`, cant ? `It costs ${fmt(price)} gold. ${cant}` : `Buy it for ${fmt(price)} gold. It goes into your collection${owned(game, item.base) ? `, in place of the ${itemName(item)} you have` : ''}.`)}
      >
        Buy <Coin size={12} />
        {fmt(price)}
      </button>
    );
  }
  const order = orderFor(game, item.id);
  return (
    <button
      type="button"
      class={`btn tiny ${order ? 'good' : ''}`}
      aria-pressed={!!order}
      onClick={() => act(() => (order ? cancelOrder(game, item.id) : orderItem(game, item.id)))}
      {...tipProps(
        order ? `${itemName(item)} is on order` : `Order ${itemName(item)}`,
        order
          ? `It is bought for ${fmt(price)} gold the moment you are back at the gate${order.equip ? ' and put on' : ''}, before the shop restocks. Click to cancel.`
          : `The shop is closed while you climb. Order it now and it is bought for ${fmt(price)} gold the moment you are back at the gate, before the shop restocks, if you have the gold then and have not found one as good.`,
      )}
    >
      {order ? (
        'Ordered'
      ) : (
        <>
          Order <Coin size={12} />
          {fmt(price)}
        </>
      )}
    </button>
  );
}

/** The gate shop: gold in hand, whether it is open, what is on order, and new stock. Its offers are in the slots above. */
function ShopBar() {
  const gold = game.save.gold;
  const open = shopOpen(game);
  const orders = game.save.orders.filter((o) => game.save.shop.some((i) => i.id === o.itemId));
  const owed = ordersCost(game);
  const reroll = rerollCost(game);
  const status =
    orders.length > 0
      ? `${orders.length} on order for ${fmt(owed)} gold${owed > gold ? `, ${fmt(owed - gold)} more than you have now` : ''}. Bought back at the gate.`
      : game.save.shop.length === 0
        ? `Sold out. New stock arrives after your next climb${open ? ', or buy it now' : ''}.`
        : open
          ? 'Buy what the shop offers in each slot above. It only stocks kinds you lack or better ones than yours, rare at most. New stock arrives after every climb.'
          : 'Closed while you climb. Order items now and they are bought when you are back at the gate.';
  return (
    <div class={`plan-shop ${open ? 'open' : 'closed'}`}>
      <div class="plan-shop-head">
        <span class="pix13">{open ? 'Gate shop · open' : 'Gate shop · closed'}</span>
        <span class="plan-purse-gold" {...tipProps('Gold', 'What you have to spend in the shop.')}>
          <Coin size={16} />
          {fmt(gold)}
        </span>
        <button
          type="button"
          class="btn tiny"
          disabled={!open || gold < reroll}
          onClick={() => act(() => { if (rerollShop(game)) toast('New stock is in.'); })}
          {...tipProps('New stock', open ? `Pay ${fmt(reroll)} gold to swap every offer for a fresh one right now.${gold < reroll ? ` You have ${fmt(gold)} gold.` : ''}` : 'The shop only restocks at the gate. It gets new stock by itself after every climb.')}
        >
          New stock <Coin size={12} />
          {fmt(reroll)}
        </button>
      </div>
      <span class={`plan-shop-status ${owed > gold ? 'warn' : ''}`}>{status}</span>
    </div>
  );
}

function SlotPicker({ plan, slot, build }: { plan: Plan; slot: Slot; build: Build }) {
  const c = hero(game);
  const fits = (item: Item) => itemSlot(item) === slot && canUse(item, c.classId);
  const worn = c.equipment[slot];
  const options: { item: Item; where: 'worn' | 'owned' | 'shop' }[] = [
    ...(worn ? [{ item: worn, where: 'worn' as const }] : []),
    ...game.save.collection.filter((item) => fits(item) && item.id !== worn?.id).map((item) => ({ item, where: 'owned' as const })),
    ...game.save.shop.filter(fits).map((item) => ({ item, where: 'shop' as const })),
  ];
  const chosen = build.equipment[slot];
  return (
    <div class="plan-slot">
      <div class="row-between baseline">
        <span class="plan-slot-name">{SLOT_NAME[slot]}</span>
        <span class="muted fs14 clip">{chosen ? `${itemName(chosen)} · ${statSummary(chosen)}${itemEffect(chosen) ? ` · ${itemEffect(chosen)!.text}` : ''}` : 'Nothing to wear here yet'}</span>
      </div>
      <div class="plan-options">
        {options.map(({ item, where }) => (
          <div class="plan-option" key={item.id}>
            <ItemTile item={item} where={where} height={46} icon={34} selected={chosen?.id === item.id} onClick={() => act(() => { plan.items[slot] = item.id; })} />
            <OptionAction item={item} where={where} plan={plan} />
          </div>
        ))}
      </div>
    </div>
  );
}

function share(part: number, whole: number): string {
  const pct = (part / whole) * 100;
  return part > 0 && pct < 1 ? '<1%' : part < whole && pct > 99 ? '>99%' : `${Math.round(pct)}%`;
}

/** "31% · 155 of 500" */
function clearText(f: Forecast): string {
  return `${share(f.clears, f.climbs)} · ${fmt(f.clears)} of ${fmt(f.climbs)}`;
}

/**
 * A change from now to the plan, drawn from the middle: right is more, left
 * is less. The ticks either side of the middle mark how far luck alone moves
 * it (about two standard errors), and a bar that stays inside them is grey. Lengths grow with
 * the square root of the change, so small changes still show and big ones
 * still fit; the tip has the numbers.
 */
interface Change {
  /** Planned minus now, in the row's own unit. */
  d: number;
  /** The difference luck alone could make, in the same unit. */
  luck: number;
  /** The difference that fills one side. */
  full: number;
  /** 1 when more is better, -1 when less is, 0 when neither. */
  good: 1 | -1 | 0;
  tip: string;
}

const LUCK_NOTE = 'The two ticks around the middle mark how far luck alone moves this between one batch of runs and the next; a grey bar inside them may be no change at all.';

function ChangeBar({ title, c }: { title: string; c: Change }) {
  const reach = (x: number) => Math.min(1, Math.sqrt(Math.abs(x) / c.full));
  const real = c.d !== 0 && Math.abs(c.d) > c.luck;
  const tone = !real ? '' : c.good === 0 ? 'even' : c.good * c.d > 0 ? 'up' : 'down';
  const tip = `${c.tip} ${LUCK_NOTE}`;
  return (
    <span class={`plan-change ${tone}`} tabIndex={0} aria-label={`${title}: ${c.tip}`} {...tipProps(title, tip)}>
      <i class="luck" style={css({ left: `${50 - reach(c.luck) * 50}%`, width: `${reach(c.luck) * 100}%` })} />
      <i class="bar" style={css({ transform: `scaleX(${Math.sign(c.d) * reach(c.d)})` })} />
      <i class="mid" />
    </span>
  );
}

const pair = (a: number, b: number) => 2 * Math.sqrt(a * a + b * b);

function clearChange(now: Forecast, planned: Forecast): Change {
  const a = planned.clears / planned.climbs;
  const b = now.clears / now.climbs;
  const errorOf = (p: number, n: number) => Math.sqrt((p * (1 - p)) / n);
  const d = a - b;
  const points = Math.round(Math.abs(d) * 100);
  const tip =
    planned.clears === 0 && now.clears === 0
      ? 'Neither build cleared the tower in any of the runs.'
      : points === 0
        ? `Both builds clear about as often (${share(planned.clears, planned.climbs)} planned, ${share(now.clears, now.climbs)} now).`
        : `The plan clears the tower in ${points}% ${d > 0 ? 'more' : 'fewer'} of the runs (${share(planned.clears, planned.climbs)} against ${share(now.clears, now.climbs)} now).`;
  return { d, luck: pair(errorOf(a, planned.climbs), errorOf(b, now.climbs)), full: 0.5, good: 1, tip };
}

function depthChange(now: Forecast, planned: Forecast): Change {
  const d = planned.depth - now.depth;
  const a = Math.abs(d);
  const top = now.totalRooms;
  let tip: string;
  if (planned.depth >= top && now.depth >= top) {
    tip = Math.round(a * 100) === 0 ? 'Both builds beat the boss with about the same health left.' : `The plan's average run beats the boss with ${Math.round(a * 100)}% ${d > 0 ? 'more' : 'less'} health left.`;
  } else {
    const size = a < 0.95 ? `${Math.round(a * 100)}% of a room` : `${a.toFixed(1)} ${a.toFixed(1) === '1.0' ? 'room' : 'rooms'}`;
    tip = Math.round(a * 100) === 0 ? 'Both builds\' average runs end in about the same place.' : `The plan's average run ends ${size} ${d > 0 ? 'higher' : 'lower'} than now.`;
  }
  return { d, luck: pair(planned.depthError, now.depthError), full: 2, good: 1, tip };
}

function timeChange(now: Forecast, planned: Forecast): Change {
  const s = Math.round(planned.seconds) - Math.round(now.seconds);
  const bothClear = planned.clears === planned.climbs && now.clears === now.climbs;
  const tip =
    s === 0
      ? 'Runs take about as long either way.'
      : `Planned runs last ${Math.abs(s)}s ${s > 0 ? 'longer' : 'less'}.${bothClear ? '' : ' Shorter is not better on its own: a run that falls early is short too.'}`;
  // Measured against the run as it is now, so one bar means the same for a short and a long tower.
  return { d: (planned.seconds - now.seconds) / now.seconds, luck: pair(planned.secondsError, now.secondsError) / now.seconds, full: 0.25, good: bothClear ? -1 : 0, tip };
}

function rateChange(unit: string, now: number, planned: number, nowError: number, planError: number): Change {
  // Per real minute, as the values beside it are.
  const speed = game.save.speed;
  const d = Math.round(planned * speed) - Math.round(now * speed);
  const tip = d === 0 ? `About the same ${unit} a minute either way.` : `${d > 0 ? '+' : '−'}${fmt(Math.abs(d))} ${unit} a minute with the plan.`;
  const base = Math.max(now, 1e-9);
  return { d: (planned - now) / base, luck: pair(planError, nowError) / base, full: 0.25, good: 1, tip };
}

function changeOf(id: 'reach' | 'time' | 'gold' | 'xp', now: Forecast, planned: Forecast): Change {
  if (id === 'time') return timeChange(now, planned);
  if (id === 'gold') return rateChange('gold', now.goldPerMinute, planned.goldPerMinute, now.goldError, planned.goldError);
  if (id === 'xp') return rateChange('XP', now.xpPerMinute, planned.xpPerMinute, now.xpError, planned.xpError);
  return depthChange(now, planned);
}

/** Where the simulated runs ended, room by room from the top of the tower down, for both builds. */
function EndsChart({ now, planned }: { now: Forecast; planned: Forecast }) {
  const last = now.totalRooms;
  const used: number[] = [];
  for (let i = last; i >= 0; i--) if (now.ends[i] > 0 || planned.ends[i] > 0) used.push(i);
  // Keep the highest rooms and fold the rest into one row.
  const own = used.length > MAX_END_ROWS ? used.slice(0, MAX_END_ROWS - 1) : used;
  const rest = used.slice(own.length);
  const count = (f: Forecast, at: number[]) => at.reduce((n, i) => n + f.ends[i], 0);
  const rows = own.map((i) => {
    const at = i === last ? null : placeAt(now.towerId, i);
    return { key: String(i), label: at ? `F${at.floor} · ${at.roomName}` : 'Cleared the tower', now: now.ends[i], planned: planned.ends[i] };
  });
  if (rest.length > 0) rows.push({ key: 'rest', label: 'Further down', now: count(now, rest), planned: count(planned, rest) });
  const top = Math.max(...rows.map((r) => Math.max(r.now / now.climbs, r.planned / planned.climbs)), 0.01);
  const bar = (n: number, of: number) => css({ width: `${(n / of / top) * 100}%` });
  return (
    <div class="ends">
      <div class="row-between">
        <span class="plan-th">{now.climbs === planned.climbs ? `Where ${fmt(now.climbs)} runs ended` : 'Where the runs ended'}</span>
        <span class="ends-legend">
          <span><i class="now" />Now</span>
          <span><i class="planned" />Planned</span>
        </span>
      </div>
      {rows.map((r) => (
        <div
          class="ends-row"
          key={r.key}
          tabIndex={0}
          {...tipProps(r.label, `Now: ${fmt(r.now)} of ${fmt(now.climbs)} runs ended here (${share(r.now, now.climbs)}). Planned: ${fmt(r.planned)} of ${fmt(planned.climbs)} (${share(r.planned, planned.climbs)}).`)}
        >
          <span class="ends-label clip">{r.label}</span>
          <div class="ends-bars">
            <div class="ends-bar">
              <span class="ends-track"><i class="now" style={bar(r.now, now.climbs)} /></span>
              <span class="ends-value">{share(r.now, now.climbs)}</span>
            </div>
            <div class="ends-bar">
              <span class="ends-track"><i class="planned" style={bar(r.planned, planned.climbs)} /></span>
              <span class="ends-value">{share(r.planned, planned.climbs)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Move keyboard focus into the window when it opens. */
function focusOnce(el: HTMLButtonElement | null) {
  if (!el || el.dataset.focused) return;
  el.dataset.focused = '1';
  el.focus();
}

/** The planner window: a draft build to play with, and its forecast next to the real one. */
export function Planner() {
  const plan = ui.planner;
  const open = !!plan;
  // A layout effect, so Escape works from the first moment the window is on screen.
  useLayoutEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closePlanner();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  // The planner shows the save, its own draft and forecasts, never the climb itself
  // (only whether the shop is open), so it only redraws when one of those changed.
  const inputs = plan ? `${changeCount()}|${shopOpen(game)}|${game.run?.towerId}|${JSON.stringify([ui.layout, plan, ui.kept, ui.plannerRuns])}|${saveShown()}` : '';
  const shown = useRef('');
  const same = shown.current === inputs;
  shown.current = inputs;
  if (!plan) return null;
  return (
    <Hold hold={same}>
      <PlannerBody plan={plan} />
    </Hold>
  );
}

function PlannerBody({ plan }: { plan: Plan }) {
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const build = planBuild(plan);
  const draft: Character = { ...c, ...build };
  const towerId = game.run?.towerId ?? game.save.towerId;
  // The stats as the tower will count them (the Ziggurat weighs the points).
  const nowStats = heroStats(c, TOWERS[towerId]?.rule);
  const planStats = heroStats(draft, TOWERS[towerId]?.rule);
  const changed = buildKey(c, towerId, build) !== buildKey(c, towerId);

  const budget = (c.level - 1) * POINTS_PER_LEVEL;
  const left = budget - STAT_IDS.reduce((n, s) => n + plan.points[s], 0);
  const rows = SKILL_ROWS[c.classId];

  const runs = ui.plannerRuns;
  const now = forecastFor(null, runs);
  const planned = forecastFor(build, runs);
  const nowLines = now ? readings(now) : null;
  const planLines = now && planned ? readings(planned, now) : null;
  const done = Math.min(runs, now?.climbs ?? 0, planned?.climbs ?? 0);

  const problem = buildProblem(game, build);
  const cost = buildCost(game, build);
  const shopIsOpen = shopOpen(game);
  // The plan the climber is already set for: what they wear, plus what is on order to be worn.
  const settled = buildKey(c, towerId, build) === buildKey(c, towerId, orderedBuild(game));
  const waiting = game.save.orders
    .filter((o) => o.equip)
    .map((o) => game.save.shop.find((i) => i.id === o.itemId))
    .filter((i): i is Item => !!i);
  const note = settled
    ? waiting.length > 0
      ? `${listNames(waiting.map(itemName))} ${waiting.length === 1 ? 'is' : 'are'} on order: bought and put on when you are back at the gate.`
      : 'Change something on the left to compare it with what you have now.'
    : problem ??
      (cost > 0
        ? shopIsOpen
          ? `Applying buys the shop items in this plan for ${fmt(cost)} gold.`
          : `The shop is closed while you climb. Applying puts the rest on now and orders the shop items for ${fmt(cost)} gold, to be bought and put on when you are back at the gate.${cost > game.save.gold ? ` You have ${fmt(game.save.gold)} gold now.` : ''}`
        : !changed
          ? 'Applying keeps what you wear now. The items on order still get bought, into your collection.'
          : 'Applying puts these points, skills and items on your climber.');

  const isKept = ui.kept.some((k) => buildKey(c, towerId, planBuild(k)) === buildKey(c, towerId, build));

  // Choosing a skill puts down the other one in its row, as in the tree.
  const pick = (id: string) =>
    act(() => {
      if (!skillKnown(c, id)) return;
      plan.skills = tidySkills(c.classId, c.level, [id, ...plan.skills.filter((s) => rowOf(s) !== rowOf(id))]);
    });

  return (
    <div class="planner-back" onClick={(e) => e.target === e.currentTarget && closePlanner()}>
      <section class="planner" role="dialog" aria-modal="true" aria-label="Build planner">
        <header class="planner-head">
          <div>
            <h1>Build planner</h1>
            <div class="muted">
              Try anything here: nothing changes on {c.name} until you apply it, and the climb keeps going.
            </div>
          </div>
          <button type="button" class="btn small" onClick={closePlanner} ref={focusOnce}>
            Close
          </button>
        </header>

        <div class="planner-body">
          <div class="planner-col">
            <section class="block">
              <div class="row-between">
                <h2>Stat points</h2>
                <span class={left > 0 ? 'points' : 'muted fs14'}>{left > 0 ? `${left} left to place` : budget === 0 ? `${pointsText(POINTS_PER_LEVEL)} every level` : 'Shift-click moves 5'}</span>
              </div>
              {STAT_IDS.map((stat) => (
                <PointRow key={stat} plan={plan} stat={stat} left={left} />
              ))}
            </section>
            <section class="block">
              <div class="row-between">
                <h2>{c.classId === 'knight' ? 'Skills' : 'Spells'}</h2>
                <span class="muted fs14">Try either; a chosen row changes only with a tree reset</span>
              </div>
              <div class="plan-rows" style={css({ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` })}>
                {rows.map((row, i) => (
                  <div key={i} class={`plan-row ${c.level >= row.level ? '' : 'locked'}`}>
                    {row.skills.map((id) => {
                      const on = build.skills.includes(id);
                      return (
                        <div key={id} class={`pick ${on ? 'on' : ''}`}>
                          <SkillTile id={id} size={46} selected={on} onClick={() => pick(id)} />
                        </div>
                      );
                    })}
                    <span class="pick-tag">{c.level >= row.level ? row.role : `Level ${row.level}`}</span>
                  </div>
                ))}
              </div>
            </section>
            <section class="block">
              <div class="row-between">
                <h2>Resulting stats</h2>
                <span class="muted fs14">
                  {cls.name} · Level {c.level}
                </span>
              </div>
              <div class="plan-table stats">
                <span />
                <span class="plan-th">Now</span>
                <span class="plan-th">Planned</span>
                <span />
                {BONUS_STATS.map((stat) => (
                  <Fragment key={stat}>
                    <span class="muted">{STAT_INFO[stat].name}</span>
                    <span>{statText(stat, statValue(nowStats, stat))}</span>
                    <b>{statText(stat, statValue(planStats, stat))}</b>
                    <StatChange stat={stat} now={statValue(nowStats, stat)} planned={statValue(planStats, stat)} />
                  </Fragment>
                ))}
              </div>
            </section>
          </div>

          <div class="planner-col">
            <section class="block grow">
              <div class="row-between">
                <h2>Items</h2>
                <span class="muted fs14">Click an item to try it on</span>
              </div>
              <div class="plan-slots">
                {SLOTS.map((slot) => (
                  <SlotPicker key={slot} plan={plan} slot={slot} build={build} />
                ))}
              </div>
              <ShopBar />
            </section>
          </div>

          <div class="planner-col">
            <section class="block">
              <div class="row-between">
                <h2>Simulation</h2>
                <div class="plan-runs" role="group" aria-label="How many runs to simulate">
                  <span class="muted fs14">Runs</span>
                  {RUN_CHOICES.map((n) => (
                    <button key={n} type="button" class={runs === n ? 'on' : ''} aria-pressed={runs === n} onClick={() => act(() => { ui.plannerRuns = n; })}>
                      {fmt(n)}
                    </button>
                  ))}
                </div>
              </div>
              <div class="plan-progress" role="status" aria-label={done >= runs ? `${runs} runs simulated for each build` : `Simulated ${done} of ${runs} runs`}>
                <i style={css({ width: `${Math.min(100, (done / runs) * 100)}%` })} />
              </div>
              {now && planned && nowLines && planLines ? (
                <>
                  <div class="plan-table">
                    <span />
                    <span class="plan-th">Now</span>
                    <span class="plan-th">Planned</span>
                    <span class="plan-th plan-change-th">
                      <span>Less</span>
                      <span>More</span>
                    </span>
                    <span class="muted" {...tipProps('Tower clears', 'How many of the simulated runs beat the boss. More runs narrow down how much of a difference is luck.')}>
                      Clears
                    </span>
                    <span>{clearText(now)}</span>
                    <b>{clearText(planned)}</b>
                    <ChangeBar title="Tower clears" c={clearChange(now, planned)} />
                    <span class="muted" {...tipProps('Average run', 'Where a run ends on average: the room, and how much of it gets beaten. Once the average run beats the boss, the health left at the end.')}>
                      Average
                    </span>
                    <span class="clip">{averageEnd(now)}</span>
                    <b class="clip">{averageEnd(planned)}</b>
                    <ChangeBar title="Average run" c={depthChange(now, planned)} />
                    {planLines.slice(1).map((r, i) => (
                      <Fragment key={r.id}>
                        <span class="muted" {...tipProps(r.label, nowLines[i + 1].hint)}>
                          {r.label}
                        </span>
                        <span class="clip">{nowLines[i + 1].value}</span>
                        <b class="clip">{r.value}</b>
                        <ChangeBar title={r.label} c={changeOf(r.id, now, planned)} />
                      </Fragment>
                    ))}
                  </div>
                  <EndsChart now={now} planned={planned} />
                </>
              ) : (
                <div class="muted plan-wait">{forecastsAvailable() ? 'Playing the first runs…' : 'This browser cannot run simulations.'}</div>
              )}
            </section>

            <section class="block">
              <div class="row-between">
                <h2>Kept to compare</h2>
                <button
                  type="button"
                  class="btn small"
                  disabled={!changed || isKept || ui.kept.length >= MAX_KEPT}
                  onClick={() => act(() => { ui.kept.push(copyPlan(plan)); })}
                  {...tipProps('Keep this plan', `Set this plan aside so you can try something else and compare the two. Up to ${MAX_KEPT} plans; they are forgotten when you leave the game.`)}
                >
                  Keep this plan
                </button>
              </div>
              {ui.kept.length === 0 && <div class="muted fs14">Keep a promising plan here, try another idea, and see which does better.</div>}
              {ui.kept.map((kept, i) => {
                const b = planBuild(kept);
                const f = forecastFor(b, runs);
                const reach = now && f ? readings(f, now)[0] : null;
                const swapped = SLOTS.map((slot) => b.equipment[slot]).filter((item): item is Item => !!item && c.equipment[itemSlot(item)]?.id !== item.id);
                return (
                  <div class={`plan-kept ${buildKey(c, towerId, b) === buildKey(c, towerId, build) ? 'on' : ''}`} key={i}>
                    <span class="plan-kept-points" {...tipProps(`Kept plan ${i + 1}`, swapped.length ? `Wears ${swapped.map(itemName).join(', ')} in place of what you have on.` : 'Wears the same items you have on now.')}>
                      {STAT_IDS.map((stat) => (
                        <span key={stat}>
                          <Sprite name={stat} size={16} />
                          {kept.points[stat]}
                        </span>
                      ))}
                      {swapped.length > 0 && <span class="muted">+{swapped.length} {swapped.length === 1 ? 'item' : 'items'}</span>}
                    </span>
                    <b class="grow clip">{reach ? reach.value : 'Simulating…'}</b>
                    {reach && <Diff r={reach} />}
                    <button type="button" class="btn small" onClick={() => act(() => { ui.planner = copyPlan(kept); })} aria-label={`Load kept plan ${i + 1}`}>
                      Load
                    </button>
                    <button type="button" class="btn small sq" onClick={() => act(() => { ui.kept.splice(i, 1); })} aria-label={`Forget kept plan ${i + 1}`}>
                      ×
                    </button>
                  </div>
                );
              })}
            </section>

            <div class="plan-actions">
              <div class={`plan-note ${!settled && problem ? 'bad' : ''}`}>{note}</div>
              <div class="row8">
                <button
                  type="button"
                  class="btn good grow"
                  disabled={settled || !!problem}
                  onClick={() =>
                    act(() => {
                      const ordering = !shopIsOpen && cost > 0;
                      if (applyBuild(game, build)) {
                        ui.planner = currentPlan();
                        toast(ordering ? 'Build applied. Shop items are on order.' : 'Build applied.');
                      }
                    })
                  }
                >
                  {!settled && !shopIsOpen && cost > 0 ? 'Apply and order' : 'Apply this build'}
                </button>
                <button type="button" class="btn" disabled={settled} onClick={() => act(() => { ui.planner = currentPlan(); })}>
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
