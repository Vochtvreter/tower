/**
 * Small shared UI pieces: number formats, bars, coins, form and skill tiles,
 * material chips, tooltip and toast.
 */

import { CLASSES, MAT_NAME, PIECE_NAME, SKILLS, STAT_INFO, TOWERS } from '../game/data';
import { effectText, formStrength, hero, hitHere, matInfo, skillCooldown, skillEvery, skillText } from '../game/sim';
import type { FormDef } from '../game/data';
import type { Character, ClassId, Run } from '../game/types';
import { game, heroStatsNow, tipProps, ui } from '../store';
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

/** What a class calls its skills, as a heading ("Skills", "Spells"). */
export function skillsTitle(classId: ClassId): string {
  const word = CLASSES[classId].skillWord;
  return `${word[0].toUpperCase()}${word.slice(1)}s`;
}

/** "−12% armor", or "no cost" for a plain form. */
export function costText(form: FormDef): string {
  return form.cost.share > 0 ? `−${Math.round(form.cost.share * 100)}% ${STAT_INFO[form.cost.stat].name.toLowerCase()}` : 'no cost';
}

/** What a form does for a climber right now, in a short line: "Crits deal 2.3x damage · −12% armor". */
export function formSummary(c: Pick<Character, 'sig'>, form: FormDef): string {
  const e = form.effect;
  return [e ? effectText(e.id, e.value * formStrength(c.sig[form.piece] ?? 0)) : 'Plain', costText(form)].join(' · ');
}

/** A form in full, for its tip: what it does now and at full strength, and what it costs. */
export function formTip(c: Pick<Character, 'sig'>, form: FormDef): string {
  const e = form.effect;
  const strength = formStrength(c.sig[form.piece] ?? 0);
  const does = e ? `${effectText(e.id, e.value * strength)}${strength < 1 ? ` (at full strength: ${lower(effectText(e.id, e.value))})` : ''}. ` : 'The plain form: nothing special. ';
  const costs = form.cost.share > 0 ? `Costs ${Math.round(form.cost.share * 100)}% of your ${STAT_INFO[form.cost.stat].name.toLowerCase()}.` : 'Costs nothing.';
  return `${does}${costs} Changing form is free.`;
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

interface FormTileProps {
  form: FormDef;
  selected?: boolean;
  /** Mark the tile as the form the piece has now. */
  worn?: boolean;
  height?: number;
  icon?: number;
  onClick?: () => void;
}

/** A square tile that shows one form of a piece of gear, with a tip. */
export function FormTile({ form, selected, worn, height = 60, icon = 40, onClick }: FormTileProps) {
  const body = formTip(hero(game), form);
  const tip = tipProps(`${form.name} · ${PIECE_NAME[form.piece]}`, body);
  const cls = `tile form ${selected ? 'selected' : ''} ${worn ? 'worn' : ''}`;
  const inner = (
    <>
      <Sprite name={form.id} size={icon} />
      {worn && <span class="tile-worn">Now</span>}
    </>
  );
  const label = `${form.name}${worn ? ', in use' : ''}${selected ? ', selected' : ''}: ${body}`;
  if (!onClick) {
    return (
      <div class={cls} style={css({ height })} tabIndex={0} role="img" aria-label={label} {...tip}>
        {inner}
      </div>
    );
  }
  return (
    <button type="button" class={cls} style={css({ height })} onClick={onClick} aria-label={label} {...tip}>
      {inner}
    </button>
  );
}

/** Where a material comes from and what it is for, in a sentence. */
export function matTip(mat: string): string {
  const info = matInfo(mat);
  if (!info) return '';
  const tower = TOWERS[info.towerId].name;
  if (info.kind === 'rare') return `A rare find from ${tower}. Strengthens the form of a piece of gear.`;
  if (info.kind === 'boss') return `Dropped by the boss of ${tower}. Reforges a piece of gear.`;
  return `From the monsters of ${tower}. Raises the ranks of your gear.`;
}

/** A material and how many: "12 Iron", with where it comes from in its tip. */
export function MatChip({ mat, n, short }: { mat: string; n: number; short?: boolean }) {
  const kind = matInfo(mat)?.kind;
  const cls = `mat-chip ${kind === 'rare' ? 'rare' : kind === 'boss' ? 'boss' : ''} ${short ? 'short' : ''}`;
  return (
    <span class={cls} tabIndex={0} {...tipProps(MAT_NAME[mat] ?? mat, matTip(mat))}>
      <b>{fmt(n)}</b> {MAT_NAME[mat] ?? mat}
    </span>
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
      <div class="tile empty skill" style={css({ height: size })} role="img" aria-label={lockedLabel ?? 'No skill'} tabIndex={lockedLabel ? 0 : undefined} {...(lockedLabel ? tipProps('Skill tree', lockedLabel) : {})}>
        {lockedLabel && <Sprite name="lock" size={icon} />}
      </div>
    );
  }
  const skill = SKILLS[id];
  // Gear can shorten cooldowns and bring Cleave round sooner, so the timing comes from the build.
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
    const n = skillEvery(stats, id);
    // Cleave keeps its own count, since gear can bring it round a part of a hit sooner.
    const done = id === 'cleave' ? Math.floor(run.cleave ?? 0) : run.hits % n;
    overlay = (
      <span class="pips">
        {Array.from({ length: Math.ceil(n) - 1 }, (_, i) => (
          <i key={i} class={i < done ? 'on' : ''} />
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

  return (
    <div class="tip" style={css({ left, width, ...pos })} role="tooltip">
      <div class="tip-title">{tip.title}</div>
      <div class="tip-body">{tip.body}</div>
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
