import type { ComponentChildren } from 'preact';
import { ITEM_BASES, RARITY_COLOR, SKILLS } from '../game/data';
import { itemName } from '../game/sim';
import type { Item, Run } from '../game/types';
import { cycleSpeed, game } from '../store';
import { Sprite } from './sprites';
import { css } from './css';

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function Bar({ value, max, color, class: cls }: { value: number; max: number; color: string; class?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div class={`bar ${cls ?? ''}`} aria-hidden="true">
      <div class="bar-fill" style={css({ width: `${pct}%`, background: color })} />
    </div>
  );
}

export function Hud({ title, children }: { title: string; children?: ComponentChildren }) {
  return (
    <header class="hud">
      <div class="hud-logo">
        <Sprite name="logo" size={24} />
        <span>TOWER</span>
      </div>
      <div class="hud-title">{title}</div>
      <div class="hud-right">
        <div class="hud-gold" title="Gold">
          <Sprite name="coin" size={16} />
          <span>{fmt(game.save.gold)}</span>
        </div>
        {children}
      </div>
    </header>
  );
}

export function SpeedButton() {
  return (
    <button type="button" class="btn small" onClick={cycleSpeed} aria-label={`Game speed ${game.save.speed}x. Click to change.`}>
      Speed {game.save.speed}x
    </button>
  );
}

export function ItemIcon({ item, size = 36 }: { item: Item; size?: number }) {
  return <Sprite name={ITEM_BASES[item.base].id} size={size} />;
}

interface ItemTileProps {
  item?: Item;
  selected?: boolean;
  dim?: boolean;
  height?: number;
  onClick?: () => void;
}

/** A square slot that shows an item (or an empty dashed frame). */
export function ItemTile({ item, selected, dim, height = 60, onClick }: ItemTileProps) {
  if (!item) return <div class="tile empty" style={css({ height })} aria-hidden="true" />;
  const border = selected ? '#ffb84a' : RARITY_COLOR[item.rarity];
  const inner = (
    <>
      <ItemIcon item={item} />
      <span class="tile-level">{item.level}</span>
    </>
  );
  const style = css({ height, borderColor: border, borderWidth: selected ? 3 : 2, opacity: dim ? 0.5 : 1 });
  if (!onClick) {
    return (
      <div class="tile" style={style} title={`${itemName(item)} · level ${item.level}`}>
        {inner}
      </div>
    );
  }
  return (
    <button type="button" class="tile" style={style} onClick={onClick} aria-label={`${itemName(item)}, level ${item.level}${selected ? ', selected' : ''}`}>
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

/** A skill slot with live cooldown when a run is passed in. */
export function SkillTile({ id, run, size = 60, selected, lockedLabel, onClick }: SkillTileProps) {
  const icon = Math.floor((size * 0.72) / 12) * 12;
  if (!id) {
    return (
      <div class="tile empty skill" style={css({ height: size })} role="img" aria-label={lockedLabel ?? 'Empty skill slot'}>
        {lockedLabel && <Sprite name="lock" size={icon} />}
      </div>
    );
  }
  const skill = SKILLS[id];
  let overlay = null;
  let ready = false;
  if (run && skill.kind === 'cooldown') {
    const left = run.cds[id] ?? skill.cooldown! * 0.5;
    if (left > 0.05) {
      overlay = (
        <span class="cd" style={css({ height: `${Math.min(100, (left / skill.cooldown!) * 100)}%` })}>
          {Math.ceil(left)}s
        </span>
      );
    } else ready = true;
  }
  if (run && skill.kind === 'nth') {
    const n = skill.nth!;
    overlay = (
      <span class="pips">
        {Array.from({ length: n - 1 }, (_, i) => (
          <i key={i} class={i < run.hits % n ? 'on' : ''} />
        ))}
      </span>
    );
  }
  const cls = `tile skill ${selected || ready ? 'hot' : ''}`;
  const body = (
    <>
      <Sprite name={id} size={icon} />
      {overlay}
    </>
  );
  if (!onClick) {
    return (
      <div class={cls} style={css({ height: size })} role="img" aria-label={skill.name} title={`${skill.name}: ${skill.desc}`}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" class={cls} style={css({ height: size })} onClick={onClick} aria-label={skill.name} title={skill.desc}>
      {body}
    </button>
  );
}
