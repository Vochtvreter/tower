/**
 * The Upgrades window's Items page (docs/specs/items.md): the places for
 * buffs running, with their time left, and the bag as a list on the left;
 * the chosen item on a stage on the right, with its buff now and with one
 * more used, keeping it going from the bag, where it drops and the item at
 * every rarity. The game's rules say what can be done (`consumeProblem` and the
 * rest in game/items.ts).
 */

import { useRef } from 'preact/hooks';
import { ENEMIES, ITEMS, ITEM_SLOTS_MAX, ITEM_SLOT_EVERY, RARITIES, RARITY } from '../game/data';
import type { ItemId } from '../game/data';
import { buffLeft, droppedBy, hero, itemKey, itemLasts, itemName, itemSize, itemSlots, itemText, nextSlotAt, parseItem, runningOf, consumeProblem } from '../game/sim';
import type { Character } from '../game/types';
import { game, setItemAuto, tipProps, useFrame, consumeItemNow, viewUpgrades } from '../store';
import type { UpgradesView } from '../store';
import { fmt } from './common';
import { css } from './css';
import { ITEM_ICON, RARITY_COLOR } from './itemArt';
import { Sprite } from './Sprite';

/** "1h 20m", "42m", "under a minute": time left on a buff, in climbing time. */
export function buffTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  if (m < 1) return seconds > 0 ? 'under a minute' : '0m';
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`;
}

/** "+8.3%": an item's size as a percentage. */
function pct(key: string): string {
  return `+${Math.round(itemSize(key) * 1000) / 10}%`;
}

/** Items held, rarest first, then in the items' own order. */
function sortedHeld(c: Character): string[] {
  const order = Object.keys(ITEMS);
  return Object.keys(c.items.held)
    .filter((k) => parseItem(k))
    .sort((a, b) => {
      const [x, y] = [parseItem(a)!, parseItem(b)!];
      return RARITIES.indexOf(y.rarity) - RARITIES.indexOf(x.rarity) || order.indexOf(x.id) - order.indexOf(y.id);
    });
}

/** An item's icon in a frame of its rarity's colour. */
function Framed({ k, box, size }: { k: string; box: number; size: number }) {
  const it = parseItem(k)!;
  return (
    <span class="item-frame" style={css({ width: box, height: box, borderColor: RARITY_COLOR[it.rarity] })}>
      <Sprite name={ITEM_ICON[it.id]} size={size} />
    </span>
  );
}

/** A buff's time left, redrawn in every frame of the climb as it runs out (the page around it is held). */
function BuffClock({ c, id }: { c: Character; id: ItemId }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box);
  const key = runningOf(c, id);
  const left = key ? c.items.buffs[key] : 0;
  const all = buffLeft(c, id);
  return (
    <span ref={box} class="upg-col upg-gap3 item-clock">
      <span class="upg-pbar" aria-hidden="true">
        <i style={css({ transform: `scaleX(${Math.max(0, Math.min(1, left / itemLasts()))})` })} />
      </span>
      <em>{all > left + 1 ? `${buffTime(left)} · ${buffTime(all)} in all` : `${buffTime(left)} left`}</em>
    </span>
  );
}

/** The places for buffs: those running, those empty, then those that open with more towers cleared. */
function Places({ c }: { c: Character }) {
  const slots = itemSlots(c);
  const next = nextSlotAt(c);
  const running = Object.keys(ITEMS).filter((id) => buffLeft(c, id as ItemId) > 0) as ItemId[];
  return (
    <div class="upg-card item-places">
      <div class="row">
        <span class="upg-h" tabIndex={0} {...tipProps('Buffs', 'Using an item gives its buff for a stretch of climbing time. Using more of the same item adds their time. More places open as you clear towers.')}>
          Buffs
        </span>
        <span class="ml-auto fs16 dim">
          {running.length} of {slots} {slots === 1 ? 'place' : 'places'}
        </span>
      </div>
      <div class="upg-looks item-looks">
        {Array.from({ length: ITEM_SLOTS_MAX }, (_, i) => {
          const id = running[i];
          if (id) {
            const key = runningOf(c, id)!;
            const r = parseItem(key)!.rarity;
            return (
              <button key={id} type="button" class="upg-look now" style={css({ borderColor: RARITY_COLOR[r] })} data-track={`buff-${id}`} onClick={() => viewUpgrades((v) => (v.item = key))} {...tipProps(itemName(key), `${itemText(key)} while it runs.`)}>
                <span class="upg-lk">
                  <Sprite name={ITEM_ICON[id]} size={36} />
                </span>
                <span class="upg-lknm item-on">{ITEMS[id].name}</span>
                <span class="fs14" style={css({ color: RARITY_COLOR[r] })}>
                  {pct(key)}
                </span>
                <BuffClock c={c} id={id} />
              </button>
            );
          }
          if (i < slots)
            return (
              <span key={i} class="upg-look item-empty" tabIndex={0} {...tipProps('An empty place', 'Use an item from your bag to start its buff here.')}>
                <span class="upg-lk" />
                <span class="upg-lknm">Empty</span>
                <em>use an item</em>
              </span>
            );
          const at = next === null ? null : next + (i - slots) * Math.max(1, ITEM_SLOT_EVERY);
          return (
            <span key={i} class="upg-look locked" tabIndex={0} {...tipProps('A place still shut', at ? `Opens when you have cleared ${at} towers.` : 'Opens as you clear more towers.')}>
              <span class="upg-lk">
                <Sprite name="lock" size={20} />
              </span>
              <span class="upg-lknm">Shut</span>
              <em>{at ? `opens at ${at} towers` : 'opens later'}</em>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** One item in the bag, as a row: what its buff gives, how many are held, and using one. */
function BagRow({ c, k, on }: { c: Character; k: string; on: boolean }) {
  const it = parseItem(k)!;
  const problem = consumeProblem(c, k);
  const n = c.items.held[k] ?? 0;
  const running = runningOf(c, it.id) === k;
  return (
    <div class={`upg-skrow ${on ? 'on' : ''}`}>
      <button type="button" class="upg-skpick" data-track={`item-${it.id}`} onClick={() => viewUpgrades((v) => (v.item = k))}>
        <Framed k={k} box={44} size={28} />
        <span class="upg-col upg-gap3 upg-min0">
          <span class="row upg-gap8">
            <span class="upg-pix13">{ITEMS[it.id].name.toUpperCase()}</span>
            <span class="fs16" style={css({ color: RARITY_COLOR[it.rarity] })}>
              {RARITY[it.rarity].name}
            </span>
            {n > 1 && <span class="fs16 dim">×{fmt(n)}</span>}
          </span>
          <span class="fs15 dim">
            {itemText(k)} · {buffTime(itemLasts())} each{running ? ' · running' : ''}
          </span>
        </span>
      </button>
      <button type="button" class={`upg-btn small ${problem ? 'off' : 'amber'}`} disabled={!!problem} data-track="item-use-row" onClick={() => consumeItemNow(k)} {...tipProps('Use one', problem ?? `Starts or lengthens its buff by ${buffTime(itemLasts())}.`)}>
        Use
      </button>
    </div>
  );
}

/** The chosen item: on a stage, its buff now and with one more used, keeping it going, where it drops and every rarity of it. */
function Detail({ c, k }: { c: Character; k: string }) {
  const it = parseItem(k)!;
  const def = ITEMS[it.id];
  const n = c.items.held[k] ?? 0;
  const problem = n > 0 ? consumeProblem(c, k) : 'None of it in your bag.';
  const running = runningOf(c, it.id);
  const total = buffLeft(c, it.id);
  const rarer = running && RARITIES.indexOf(parseItem(running)!.rarity) > RARITIES.indexOf(it.rarity);
  const auto = c.items.auto.includes(it.id);
  const from = droppedBy(it.id).map((t) => ENEMIES[t]?.name ?? t);
  const level = RARITY[it.rarity].from;
  const color = RARITY_COLOR[it.rarity];
  const withOne = !running
    ? `${itemText(k)} for ${buffTime(itemLasts())}`
    : running === k
      ? `${buffTime(total + itemLasts())} in all`
      : rarer
        ? `waits ${buffTime(total)}, then ${pct(k)}`
        : `${pct(k)} now; the rest waits`;
  return (
    <div class="upg-card upg-flush item-detail">
      <div class="upg-stage item-stage">
        <span class="upg-lbl soft upg-stagelbl">{n > 0 ? `In the bag · ${fmt(n)}` : 'None in the bag'}</span>
        <span class="upg-lbl upg-showing" style={css({ color })}>
          {RARITY[it.rarity].name}
        </span>
        <span class="item-glow" style={css({ background: `radial-gradient(closest-side, ${color}55, #0000)` })} aria-hidden="true" />
        <Sprite name={ITEM_ICON[it.id]} size={120} />
        <span class="upg-halo" />
      </div>
      <div class="upg-col upg-gap10 item-body">
        <div class="row upg-gap10">
          <Sprite name={ITEM_ICON[it.id]} size={30} />
          <span class="upg-pix15">{def.name.toUpperCase()}</span>
          <span class="fs18" style={css({ color })}>
            {RARITY[it.rarity].name}
          </span>
          <span class="ml-auto row upg-gap6">
            {n > 1 && (
              <button type="button" class={`upg-btn ${problem ? 'off' : ''}`} disabled={!!problem} data-track="item-use-all" onClick={() => consumeItemNow(k, n)} {...tipProps(`Use all ${fmt(n)}`, problem ?? `${buffTime(n * itemLasts())} more of its buff.`)}>
                Use all {fmt(n)}
              </button>
            )}
            <button type="button" class={`upg-btn ${problem ? 'off' : 'amber'}`} disabled={!!problem} data-track="item-use" onClick={() => consumeItemNow(k)} {...tipProps('Use one', problem ?? `Its buff runs for ${buffTime(itemLasts())} of climbing; using more adds their time.`)}>
              Use one
            </button>
          </span>
        </div>
        <div class="upg-two">
          <div class="upg-well">
            <span class="upg-lbl soft">Now</span>
            <span class="fs18">{running ? `${pct(running)} · ${buffTime(total)} left` : 'No buff running'}</span>
          </div>
          <div class="upg-well upg-next">
            <span class="upg-lbl">With one more</span>
            <span class="fs18 green">{withOne}</span>
          </div>
        </div>
        {problem && n > 0 && <span class="fs15 dim">{problem}</span>}
        <label class="row upg-gap8 fs16 item-auto" {...tipProps('Keep it going', 'When its buff runs out, the next one in your bag is used, rarest first.')}>
          <input type="checkbox" checked={auto} data-track="item-auto" onChange={() => setItemAuto(it.id, !auto)} />
          Keep {def.name} going from the bag
        </label>
        <span class="upg-lbl soft">
          Where it drops{level > 1 ? ` · ${RARITY[it.rarity].name.toLowerCase()} from monster level ${level}` : ''}
        </span>
        <div class="row upg-alts upg-gap8">
          {from.slice(0, 3).map((name) => (
            <div key={name} class="upg-alt fs16">
              {name}
            </div>
          ))}
          {from.length > 3 && <div class="upg-alt fs16 dim">+{from.length - 3} more</div>}
        </div>
        <span class="fs16 dim">“{def.lore}”</span>
        <span class="upg-lbl soft">{def.name} by rarity</span>
        <div class="upg-looks item-ladder">
          {RARITIES.map((r) => {
            const rk = itemKey(it.id, r);
            return (
              <span key={r} class={`upg-look ${r === it.rarity ? 'on' : ''}`} style={css(r === it.rarity ? { borderColor: RARITY_COLOR[r] } : {})}>
                <span class="upg-lknm" style={css({ color: RARITY_COLOR[r] })}>
                  {RARITY[r].name}
                </span>
                <span class="fs16">{pct(rk)}</span>
                <em>{RARITY[r].from > 1 ? `level ${RARITY[r].from}+` : 'any level'}</em>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ItemsPage({ u }: { u: UpgradesView }) {
  const c = hero(game);
  const held = sortedHeld(c);
  const running = Object.keys(ITEMS)
    .map((id) => runningOf(c, id as ItemId))
    .filter((k): k is string => !!k);
  const chosen = u.item && parseItem(u.item) && ((c.items.held[u.item] ?? 0) > 0 || running.includes(u.item)) ? u.item : (held[0] ?? running[0] ?? null);
  return (
    <div class="items">
      <div class="upg-col upg-gap10 upg-min0 items-left">
        <Places c={c} />
        <span class="upg-lbl soft" tabIndex={0} {...tipProps('Your bag', 'Items drop now and then from monsters: the deeper the monster, the likelier, and luck helps. The rarer an item, the stronger its buff. The rift may crave one from your bag.')}>
          Bag
        </span>
        <div class="upg-col upg-gap6 items-bag">
          {held.length ? held.map((k) => <BagRow key={k} c={c} k={k} on={k === chosen} />) : <span class="fs16 dim">Your bag is empty.</span>}
        </div>
      </div>
      {chosen ? <Detail c={c} k={chosen} /> : <div class="upg-card dim fs16">Nothing found yet.</div>}
    </div>
  );
}
