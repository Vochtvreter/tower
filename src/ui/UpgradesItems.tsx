/**
 * The Upgrades window's Items page (docs/specs/items.md): the places for
 * items worn, the bag of items found, and the chosen item in words, with
 * where it drops and the button to wear it or take it off. The game's rules
 * say what can be done (`wearProblem` and the rest in game/items.ts).
 */

import { ENEMIES, ITEMS, ITEM_SLOTS_MAX, RARITIES, RARITY } from '../game/data';
import { droppedBy, hero, itemName, itemSlots, itemText, nextSlotAt, parseItem, wearProblem, wornOf } from '../game/sim';
import type { Character } from '../game/types';
import { game, takeOffItem, tipProps, viewUpgrades, wearItem } from '../store';
import type { UpgradesView } from '../store';
import { fmt } from './common';
import { css } from './css';
import { ITEM_ICON, RARITY_COLOR } from './itemArt';
import { Sprite } from './Sprite';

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

/** An item as a tile: its icon in a frame of its rarity's colour, and how many are held. */
function ItemTile({ c, k, on, count }: { c: Character; k: string; on: boolean; count?: number }) {
  const it = parseItem(k)!;
  const worn = c.items.worn.includes(k);
  return (
    <button
      type="button"
      class={`item-tile ${on ? 'on' : ''} ${worn ? 'worn' : ''}`}
      style={css({ borderColor: RARITY_COLOR[it.rarity] })}
      aria-pressed={on}
      data-track={`item-${it.id}`}
      onClick={() => viewUpgrades((v) => (v.item = k))}
      {...tipProps(itemName(k), `${itemText(k)}.${worn ? ' Worn.' : ''}`)}
    >
      <Sprite name={ITEM_ICON[it.id]} size={36} />
      {count !== undefined && count > 1 && <b class="item-count">{fmt(count)}</b>}
    </button>
  );
}

/** The places for items worn: those open, then those that open with more towers cleared. */
function Worn({ c, chosen }: { c: Character; chosen: string | null }) {
  const slots = itemSlots(c);
  const next = nextSlotAt(c);
  return (
    <div class="items-worn">
      {Array.from({ length: ITEM_SLOTS_MAX }, (_, i) => {
        const k = c.items.worn[i];
        if (k) return <ItemTile key={k} c={c} k={k} on={k === chosen} />;
        if (i < slots) return <span key={i} class="item-tile empty" tabIndex={0} {...tipProps('An empty place', 'Choose an item in your bag and wear it here.')} />;
        return (
          <span key={i} class="item-tile shut" tabIndex={0} {...tipProps('A place still shut', next ? `Opens when you have cleared ${next} towers.` : 'Opens as you clear more towers.')}>
            <Sprite name="lock" size={20} />
          </span>
        );
      })}
    </div>
  );
}

/** The chosen item: what it does, where it drops, and wearing it or taking it off. */
function Detail({ c, k }: { c: Character; k: string }) {
  const it = parseItem(k)!;
  const def = ITEMS[it.id];
  const worn = c.items.worn.includes(k);
  const instead = !worn ? wornOf(c, it.id) : null;
  const problem = worn ? null : wearProblem(c, k);
  const from = droppedBy(it.id).map((t) => ENEMIES[t]?.name ?? t);
  const level = RARITY[it.rarity].from;
  return (
    <div class="upg-card item-detail">
      <span class="upg-lbl" style={css({ color: RARITY_COLOR[it.rarity] })}>
        {RARITY[it.rarity].name}
      </span>
      <span class="row upg-gap8">
        <Sprite name={ITEM_ICON[it.id]} size={36} />
        <span class="pix16b">{def.name}</span>
      </span>
      <div class="upg-well">
        <span class="upg-lbl soft">{worn ? 'Worn' : 'When worn'}</span>
        <span class="fs18">{itemText(k)}</span>
      </div>
      <span class="soft fs16">{def.lore}</span>
      <span class="dim fs15">
        You hold {fmt(c.items.held[k] ?? 0)}. Dropped by {from.join(', ')}
        {level > 1 ? `, at monster level ${level} and up` : ''}.
      </span>
      {instead && <span class="fs15 amber">Takes the place of your {itemName(instead)} ({itemText(instead)}).</span>}
      {worn ? (
        <button type="button" class="upg-btn" data-track="item-off" onClick={() => takeOffItem(k)}>
          Take off
        </button>
      ) : (
        <button type="button" class={`upg-btn ${problem ? 'off' : 'amber'}`} disabled={!!problem} data-track="item-wear" onClick={() => wearItem(k)} {...tipProps('Wear', problem ?? 'Items can be put on and taken off whenever you like.')}>
          Wear
        </button>
      )}
      {problem && <span class="fs15 dim">{problem}</span>}
    </div>
  );
}

export function ItemsPage({ u }: { u: UpgradesView }) {
  const c = hero(game);
  const held = sortedHeld(c);
  const chosen = u.item && c.items.held[u.item] ? u.item : (c.items.worn[0] ?? held[0] ?? null);
  return (
    <div class="items">
      <div class="upg-card items-main">
        <span class="upg-lbl" tabIndex={0} {...tipProps('Worn', 'What you wear helps every climb. One of each item at a time; more places open as you clear towers.')}>
          Worn
        </span>
        <Worn c={c} chosen={chosen} />
        <span class="upg-lbl" tabIndex={0} {...tipProps('Your bag', 'Items drop now and then from monsters: the deeper the monster, the likelier, and luck helps. The rarer an item, the more it does. The rift may crave one you do not wear.')}>
          Bag
        </span>
        <div class="items-bag">
          {held.map((k) => (
            <ItemTile key={k} c={c} k={k} on={k === chosen} count={c.items.held[k]} />
          ))}
        </div>
      </div>
      <div class="hunt-side">{chosen ? <Detail c={c} k={chosen} /> : <div class="upg-card dim fs16">Nothing found yet.</div>}</div>
    </div>
  );
}
