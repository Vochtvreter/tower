import { CLASSES, ITEM_KINDS, RARITY_COLOR, RARITY_NAME, SKILLS, SLOT_NAME, STAT_INFO, TIER_NAME, statText } from '../game/data';
import { buyPrice, canUse, cleaveEvery, hero, hitHere, itemCost, itemEffect, itemName, itemSlot, itemStats, outranks, owned, sellValue, skillCooldown, skillText } from '../game/sim';
import type { ItemKind } from '../game/data';
import type { BonusStat, ClassId, Item, Run } from '../game/types';
import { BONUS_STATS } from '../game/types';
import { game, heroStatsNow, showTip, tipHandlers, tipProps, ui } from '../store';
import { css } from './css';
import { Sprite } from './sprites';

/**
 * One shared formatter: `toLocaleString` builds a new one on every call, and
 * the HUD formats numbers every frame.
 */
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** A whole number with thousands separators: 20349 as 20,349. */
export function fmt(n: number): string {
  return WHOLE.format(Math.round(n));
}

export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * A bar whose lost portion lingers briefly in a pale colour, so changes read clearly.
 * The fill is scaled rather than resized: bars change every frame during a
 * fight, and a transform needs no layout and animates off the main thread.
 */
export function Bar({ value, max, color, class: cls, ghost }: { value: number; max: number; color: string; class?: string; ghost?: boolean }) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const fill = `scaleX(${share})`;
  return (
    <div class={`bar ${cls ?? ''}`} aria-hidden="true">
      {ghost && <div class="bar-ghost" style={css({ transform: fill })} />}
      <div class="bar-fill" style={css({ transform: fill, background: color })} />
    </div>
  );
}

export function Coin({ size = 16 }: { size?: number }) {
  return <Sprite name="coin" size={size} />;
}

/** The worn item an item would replace, if any. */
export function wornFor(item: Item): Item | undefined {
  return hero(game).equipment[itemSlot(item)];
}

/**
 * True when wearing the item is plainly a step up: it fills an empty slot, or
 * it is a bigger one of the kind that is worn. An item of another kind is
 * never marked: that is a choice, not an upgrade.
 */
export function isUpgrade(item: Item): boolean {
  const c = hero(game);
  if (!canUse(item, c.classId)) return false;
  const worn = c.equipment[itemSlot(item)];
  return !worn || outranks(item, worn);
}

/** "Tier II" */
export function tierText(item: Item): string {
  return `Tier ${TIER_NAME[item.tier - 1] ?? item.tier}`;
}

/** Which class an item is for, as said of one the climber cannot wear ("Spellwright only"). */
export function onlyFor(item: Item): string {
  const owner = ITEM_KINDS[item.base].classId;
  return owner ? `${CLASSES[owner].name} only` : 'Anyone';
}

/** What a class calls its skills, as a heading ("Skills", "Spells"). */
export function skillsTitle(classId: ClassId): string {
  const word = CLASSES[classId].skillWord;
  return `${word[0].toUpperCase()}${word.slice(1)}s`;
}

/** How an item relates to what is worn in its slot, in a few words. */
export function versus(item: Item): string {
  const c = hero(game);
  if (!canUse(item, c.classId)) return onlyFor(item);
  const worn = c.equipment[itemSlot(item)];
  const have = owned(game, item.base);
  if (worn?.id === item.id) return 'Equipped';
  if (have && have.id !== item.id && !outranks(item, have)) return `Your ${itemName(have)} is as good or better`;
  if (!worn) return 'Fills an empty slot';
  if (item.base !== worn.base) return `A different kind from your ${ITEM_KINDS[worn.base].name}`;
  if (outranks(item, worn)) return `A better ${ITEM_KINDS[worn.base].name} than yours: replaces it`;
  return 'In your collection';
}

/** "Rare · Tier I · Power +9% quality" */
export function gradeText(item: Item): string {
  const q = item.quality ? ` · ${STAT_INFO[item.quality.stat].name} +${Math.round(item.quality.bonus * 100)}% quality` : '';
  return `${RARITY_NAME[item.rarity]} · ${tierText(item)}${q}`;
}

/** "−12% armor" */
export function costText(kind: ItemKind | Item): string {
  const cost = 'base' in kind ? itemCost(kind) : kind.cost;
  return `−${Math.round(cost.share * 100)}% ${STAT_INFO[cost.stat].name.toLowerCase()}`;
}

/** "Power +12 · Crit +3% · −12% armor" */
export function statSummary(item: Item): string {
  const stats = itemStats(item);
  return [...BONUS_STATS.filter((s) => stats[s] !== undefined).map((s) => `${STAT_INFO[s].name} +${statText(s, stats[s]!)}`), costText(item)].join(' · ');
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * What an item's kind does beyond stats and what wearing it costs, and, when
 * it would replace a worn item of another kind, what that one did and cost:
 * wearing the new one gives up the first and is rid of the second.
 */
export function EffectLines({ item, against }: { item: Item; against?: Item }) {
  const mine = itemEffect(item);
  const other = against && against.base !== item.base ? against : undefined;
  const theirs = other ? itemEffect(other) : undefined;
  const cost = itemCost(item);
  return (
    <div class="effect-lines">
      {mine && (
        <div class="effect-line">
          <i aria-hidden="true">✦</i>
          <span>{mine.text}</span>
        </div>
      )}
      <div class="effect-line cost">
        <i aria-hidden="true">▾</i>
        <span>
          Costs {Math.round(cost.share * 100)}% of your {STAT_INFO[cost.stat].name.toLowerCase()}
        </span>
      </div>
      {theirs && (
        <div class="effect-line lost">
          <i aria-hidden="true">−</i>
          <span>Gives up: {lower(theirs.text)}</span>
        </div>
      )}
      {other && (
        <div class="effect-line freed">
          <i aria-hidden="true">+</i>
          <span>
            Rid of the {itemName(other)}&apos;s cost: {costText(other).slice(1)}
          </span>
        </div>
      )}
    </div>
  );
}

/** One row per stat an item grants, optionally compared with another item. */
export function StatLines({ item, against }: { item: Item; against?: Item }) {
  const mine = itemStats(item);
  const theirs = against ? itemStats(against) : {};
  const shown = BONUS_STATS.filter((s) => mine[s] !== undefined || theirs[s] !== undefined);
  return (
    <div class={`stat-lines ${shown.length > 4 ? 'many' : ''}`}>
      {shown.map((s: BonusStat) => {
        const a = mine[s] ?? 0;
        const b = theirs[s] ?? 0;
        const diff = Math.round((a - b) * 100) / 100;
        return (
          <div class="stat-line" key={s}>
            <i style={css({ background: STAT_INFO[s].color })} />
            <span class="grow">
              {STAT_INFO[s].name}
              {item.quality?.stat === s && <span class="quality" title="Quality bonus"> +{Math.round(item.quality.bonus * 100)}%</span>}
            </span>
            <b>{a ? `+${statText(s, a)}` : '—'}</b>
            {against && (
              <span class={`diff ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`}>
                {diff === 0 ? '=' : `${diff > 0 ? '+' : '−'}${statText(s, Math.abs(diff))}`}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface ItemTileProps {
  item?: Item;
  where?: 'worn' | 'owned' | 'shop' | 'loot';
  selected?: boolean;
  /** Mark the tile as the one worn in its slot. */
  worn?: boolean;
  /** Dim the tile: a find that was sold. */
  faded?: boolean;
  height?: number;
  icon?: number;
  onClick?: () => void;
  onDblClick?: () => void;
}

/** A square slot that shows an item (or an empty frame), with a hover tip. */
export function ItemTile({ item, where = 'owned', selected, worn, faded, height = 60, icon = 40, onClick, onDblClick }: ItemTileProps) {
  if (!item) return <div class="tile empty" style={css({ height })} aria-hidden="true" />;
  const usable = canUse(item, hero(game).classId);
  const better = where !== 'worn' && where !== 'loot' && isUpgrade(item);
  const tip = tipHandlers((el) => showTip(el, { kind: 'item', item, where }));
  const style = css({ height, borderColor: RARITY_COLOR[item.rarity] });
  const cls = `tile rarity-${item.rarity} ${selected ? 'selected' : ''} ${usable ? '' : 'unusable'} ${worn ? 'worn' : ''} ${faded ? 'faded' : ''}`;
  const inner = (
    <>
      <Sprite name={ITEM_KINDS[item.base].id} size={icon} />
      <span class="tile-level">T{item.tier}</span>
      {item.quality && <span class="tile-plus" aria-hidden="true">★</span>}
      {worn && <span class="tile-worn">Worn</span>}
      {better && <span class="tile-up" aria-hidden="true" />}
    </>
  );
  const label = `${itemName(item)}, ${RARITY_NAME[item.rarity].toLowerCase()}, ${tierText(item).toLowerCase()}${worn ? ', worn' : ''}${better ? ', a step up from what you wear' : ''}${selected ? ', selected' : ''}`;
  if (!onClick) {
    return (
      <div class={cls} style={style} tabIndex={0} role="img" aria-label={label} {...tip}>
        {inner}
      </div>
    );
  }
  return (
    <button type="button" class={cls} style={style} onClick={onClick} onDblClick={onDblClick} aria-label={label} {...tip}>
      {inner}
    </button>
  );
}

/** A kind the collection does not hold yet: its art in shadow, and what it would do. */
export function KindTile({ kind, height = 60, icon = 40 }: { kind: ItemKind; height?: number; icon?: number }) {
  const gives = BONUS_STATS.filter((s) => kind.stats[s] !== undefined).map((s) => STAT_INFO[s].name.toLowerCase());
  const body = `Not found yet. Gives ${listText(gives)}${kind.effect ? `. ${kind.effect.text}` : ''}. Costs ${Math.round(kind.cost.share * 100)}% of your ${STAT_INFO[kind.cost.stat].name.toLowerCase()}.`;
  return (
    <div class="tile unknown" style={css({ height })} tabIndex={0} role="img" aria-label={`${kind.name}: ${body}`} {...tipProps(kind.name, body)}>
      <Sprite name={kind.id} size={icon} />
    </div>
  );
}

/** "a, b and c" */
function listText(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

interface SkillTileProps {
  id?: string;
  run?: Run | null;
  size?: number;
  selected?: boolean;
  lockedLabel?: string;
  onClick?: () => void;
}

/** A skill slot with a live cooldown sweep when a run is passed in. */
export function SkillTile({ id, run, size = 60, selected, lockedLabel, onClick }: SkillTileProps) {
  const icon = Math.round(size * 0.72);
  if (!id) {
    return (
      <div class="tile empty skill" style={css({ height: size })} role="img" aria-label={lockedLabel ?? 'No skill'} tabIndex={lockedLabel ? 0 : undefined} {...(lockedLabel ? tipProps('Skill tree', lockedLabel) : {})}>
        {lockedLabel && <Sprite name="lock" size={icon} />}
      </div>
    );
  }
  const skill = SKILLS[id];
  // Worn items can shorten cooldowns and bring Cleave round sooner, so the timing comes from the build.
  const stats = heroStatsNow();
  let overlay = null;
  let ready = false;
  if (run && run.phase !== 'gate' && skill.kind === 'cooldown') {
    const full = skillCooldown(stats, id);
    const left = run.cds[id] ?? full * 0.5;
    if (left > 0.05) {
      overlay = (
        <>
          <span class="cd" style={css({ transform: `scaleY(${Math.min(1, left / full)})` })} />
          <span class="cd-text">{Math.ceil(left)}</span>
        </>
      );
    } else ready = true;
  }
  if (run && run.phase !== 'gate' && skill.kind === 'nth') {
    const n = id === 'cleave' ? cleaveEvery(stats) : skill.nth!;
    overlay = (
      <span class="pips">
        {Array.from({ length: n - 1 }, (_, i) => (
          <i key={i} class={i < run.hits % n ? 'on' : ''} />
        ))}
      </span>
    );
  }
  const cls = `tile skill ${selected ? 'selected' : ''} ${ready ? 'ready' : ''}`;
  const body = (
    <>
      <Sprite name={id} size={icon} />
      {overlay}
    </>
  );
  // Described with the climber's speed and gear counted in.
  const desc = skillText(hero(game), id, stats, hitHere(game));
  const tip = tipProps(skill.name, desc);
  if (!onClick) {
    return (
      <div class={cls} style={css({ height: size })} role="img" aria-label={`${skill.name}: ${desc}`} tabIndex={0} {...tip}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" class={cls} style={css({ height: size })} onClick={onClick} aria-label={`${skill.name}: ${desc}`} {...tip}>
      {body}
    </button>
  );
}

/** The floating hint for whatever the pointer is over. Rendered once, at stage level. */
export function Tooltip() {
  const tip = ui.tip;
  if (!tip) return null;
  const width = 290;
  const { width: viewW, height: viewH, panel } = ui.layout;
  // Sit to the left of things in the side panel, to the right of things on the stage.
  const left = tip.x >= viewW - panel ? Math.max(8, tip.x - width - 12) : Math.min(viewW - width - 8, tip.x + tip.w + 12);
  const below = tip.y < viewH * 0.55;
  const pos = below ? { top: Math.max(8, tip.y) } : { bottom: Math.max(8, viewH - tip.y - tip.h) };

  if (tip.kind === 'text') {
    return (
      <div class="tip" style={css({ left, width, ...pos })} role="tooltip">
        <div class="tip-title">{tip.title}</div>
        <div class="tip-body">{tip.body}</div>
      </div>
    );
  }

  const item = tip.item;
  const c = hero(game);
  const usable = canUse(item, c.classId);
  const worn = tip.where === 'worn' ? undefined : wornFor(item);
  const kind = ITEM_KINDS[item.base];
  return (
    <div class="tip" style={css({ left, width, borderColor: RARITY_COLOR[item.rarity], ...pos })} role="tooltip">
      <div class="tip-title" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>
        {itemName(item)}
      </div>
      <div class="tip-sub">
        {RARITY_NAME[item.rarity]} {SLOT_NAME[kind.slot].toLowerCase()} · {tierText(item)}
        {item.quality && ` · ${STAT_INFO[item.quality.stat].name} +${Math.round(item.quality.bonus * 100)}% quality`}
        {!usable && <span class="warn"> · {onlyFor(item)}</span>}
      </div>
      <StatLines item={item} against={usable ? worn : undefined} />
      <EffectLines item={item} against={usable ? worn : undefined} />
      <div class="tip-note">{tip.where === 'worn' ? 'Equipped' : tip.where === 'loot' ? lootNote(item) : versus(item)}</div>
      <div class="tip-foot">
        <span>{worn && usable ? 'Changes are against what you wear' : ''}</span>
        {tip.where === 'shop' && (
          <span class="price"><Coin size={14} />{fmt(buyPrice(item))}</span>
        )}
      </div>
    </div>
  );
}

/** What became of a find from the last climb. */
function lootNote(item: Item): string {
  if (game.run?.result?.sold.includes(item.id)) return `You had one as good or better: sold for ${fmt(sellValue(item))} gold`;
  return 'Kept in your collection';
}

export function Toast() {
  const t = ui.toast;
  if (!t) return null;
  return (
    <div class={`toast ${t.tone}`} key={t.id} role="status">
      {t.text}
    </div>
  );
}
