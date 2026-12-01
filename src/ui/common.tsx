import { ITEM_BASES, RARITY_COLOR, RARITY_NAME, SKILLS, SLOT_NAME, STAT_INFO, statText } from '../game/data';
import { buyPrice, canUse, hero, itemName, itemPower, itemSlot, itemStats, sellValue } from '../game/sim';
import type { BonusStat, Item, Run } from '../game/types';
import { BONUS_STATS } from '../game/types';
import { game, hideTip, showTip, tipProps, ui } from '../store';
import { STAGE_H, STAGE_W } from './stage';
import { css } from './css';
import { WearForecast } from './ForecastView';
import { Sprite } from './sprites';

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** A bar whose lost portion lingers briefly in a pale colour, so changes read clearly. */
export function Bar({ value, max, color, class: cls, ghost }: { value: number; max: number; color: string; class?: string; ghost?: boolean }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div class={`bar ${cls ?? ''}`} aria-hidden="true">
      {ghost && <div class="bar-ghost" style={css({ width: `${pct}%` })} />}
      <div class="bar-fill" style={css({ width: `${pct}%`, background: color })} />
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

/** True when the climber can use the item and it beats what is worn in its slot. */
export function isUpgrade(item: Item): boolean {
  const c = hero(game);
  if (!canUse(item, c.classId)) return false;
  const worn = c.equipment[itemSlot(item)];
  return !worn || itemPower(item) > itemPower(worn);
}

/** "Power +12 · Crit +3%" */
export function statSummary(item: Item): string {
  const stats = itemStats(item);
  return BONUS_STATS.filter((s) => stats[s] !== undefined)
    .map((s) => `${STAT_INFO[s].name} +${statText(s, stats[s]!)}`)
    .join(' · ');
}

/** One row per stat an item grants, optionally compared with another item. */
export function StatLines({ item, against }: { item: Item; against?: Item }) {
  const mine = itemStats(item);
  const theirs = against ? itemStats(against) : {};
  const shown = BONUS_STATS.filter((s) => mine[s] !== undefined || theirs[s] !== undefined);
  return (
    <div class="stat-lines">
      {shown.map((s: BonusStat) => {
        const a = mine[s] ?? 0;
        const b = theirs[s] ?? 0;
        const diff = Math.round((a - b) * 100) / 100;
        return (
          <div class="stat-line" key={s}>
            <i style={css({ background: STAT_INFO[s].color })} />
            <span class="grow">{STAT_INFO[s].name}</span>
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
  where?: 'worn' | 'pack' | 'shop' | 'loot';
  selected?: boolean;
  height?: number;
  icon?: number;
  onClick?: () => void;
  onDblClick?: () => void;
}

/** A square slot that shows an item (or an empty frame), with a hover tip. */
export function ItemTile({ item, where = 'pack', selected, height = 60, icon = 40, onClick, onDblClick }: ItemTileProps) {
  if (!item) return <div class="tile empty" style={css({ height })} aria-hidden="true" />;
  const usable = canUse(item, hero(game).classId);
  const better = where !== 'worn' && isUpgrade(item);
  const show = (e: Event) => showTip(e.currentTarget as Element, { kind: 'item', item, where });
  const style = css({ height, borderColor: RARITY_COLOR[item.rarity] });
  const cls = `tile rarity-${item.rarity} ${selected ? 'selected' : ''} ${usable ? '' : 'unusable'}`;
  const inner = (
    <>
      <Sprite name={ITEM_BASES[item.base].id} size={icon} />
      <span class="tile-level">{item.level}</span>
      {better && <span class="tile-up" aria-hidden="true" />}
    </>
  );
  const label = `${itemName(item)}, level ${item.level}${better ? ', better than what you wear' : ''}${selected ? ', selected' : ''}`;
  if (!onClick) {
    return (
      <div class={cls} style={style} tabIndex={0} role="img" aria-label={label} onMouseEnter={show} onFocus={show} onMouseLeave={hideTip} onBlur={hideTip}>
        {inner}
      </div>
    );
  }
  return (
    <button type="button" class={cls} style={style} onClick={onClick} onDblClick={onDblClick} aria-label={label} onMouseEnter={show} onFocus={show} onMouseLeave={hideTip} onBlur={hideTip}>
      {inner}
    </button>
  );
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
      <div class="tile empty skill" style={css({ height: size })} role="img" aria-label={lockedLabel ?? 'Empty skill slot'} {...(lockedLabel ? tipProps('Locked slot', lockedLabel) : {})}>
        {lockedLabel && <Sprite name="lock" size={icon} />}
      </div>
    );
  }
  const skill = SKILLS[id];
  let overlay = null;
  let ready = false;
  if (run && run.phase !== 'gate' && skill.kind === 'cooldown') {
    const left = run.cds[id] ?? skill.cooldown! * 0.5;
    if (left > 0.05) {
      overlay = (
        <>
          <span class="cd" style={css({ height: `${Math.min(100, (left / skill.cooldown!) * 100)}%` })} />
          <span class="cd-text">{Math.ceil(left)}</span>
        </>
      );
    } else ready = true;
  }
  if (run && run.phase !== 'gate' && skill.kind === 'nth') {
    const n = skill.nth!;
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
  const tip = tipProps(skill.name, skill.desc);
  if (!onClick) {
    return (
      <div class={cls} style={css({ height: size })} role="img" aria-label={`${skill.name}: ${skill.desc}`} tabIndex={0} {...tip}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" class={cls} style={css({ height: size })} onClick={onClick} aria-label={`${skill.name}: ${skill.desc}`} {...tip}>
      {body}
    </button>
  );
}

/** The floating hint for whatever the pointer is over. Rendered once, at stage level. */
export function Tooltip() {
  const tip = ui.tip;
  if (!tip) return null;
  const width = 304;
  // Sit to the left of things in the side panel, to the right of things on the stage.
  const left = tip.x > STAGE_W / 2 ? Math.max(8, tip.x - width - 12) : Math.min(STAGE_W - width - 8, tip.x + tip.w + 12);
  const below = tip.y < STAGE_H * 0.55;
  const pos = below ? { top: Math.max(8, tip.y) } : { bottom: Math.max(8, STAGE_H - tip.y - tip.h) };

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
  const base = ITEM_BASES[item.base];
  const power = itemPower(item);
  const delta = worn && usable ? power - itemPower(worn) : 0;
  return (
    <div class="tip" style={css({ left, width, borderColor: RARITY_COLOR[item.rarity], ...pos })} role="tooltip">
      <div class="tip-title" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>
        {itemName(item)}
      </div>
      <div class="tip-sub">
        {RARITY_NAME[item.rarity]} {SLOT_NAME[base.slot].toLowerCase()} · Level {item.level}
        {!usable && <span class="warn"> · {c.classId === 'knight' ? 'Spellwright' : 'Knight'} only</span>}
      </div>
      <StatLines item={item} against={usable ? worn : undefined} />
      {usable && tip.where !== 'worn' && <WearForecast item={item} />}
      <div class="tip-foot">
        <span>
          Item power <b>{power}</b>
          {delta !== 0 && <span class={`diff ${delta > 0 ? 'up' : 'down'}`}> {delta > 0 ? '+' : '−'}{Math.abs(delta)}</span>}
        </span>
        {tip.where === 'shop' ? (
          <span class="price"><Coin size={14} />{fmt(buyPrice(item))}</span>
        ) : (
          <span class="price muted">Sells for <Coin size={14} />{fmt(sellValue(item))}</span>
        )}
      </div>
      {worn && usable && <div class="tip-note">Compared with your {itemName(worn)}</div>}
      {tip.where === 'worn' && <div class="tip-note">Equipped</div>}
    </div>
  );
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
