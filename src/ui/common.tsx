/**
 * Small shared UI pieces: number formats, bars, coins, skill tiles,
 * material chips, tooltip and toast.
 */

import { CLASSES, MAT_NAME, SKILLS, TOWERS, rarityOf } from '../game/data';
import { hero, hitHere, matInfo, skillCooldown, skillEvery, skillText } from '../game/sim';
import { Fragment } from 'preact';
import type { Ref } from 'preact';
import type { ClassId, HeroStats, Run } from '../game/types';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { game, heroStatsNow, tipProps, ui, useSettle } from '../store';
import { css } from './css';
import { Sprite } from './Sprite';

/**
 * One shared formatter: `toLocaleString` builds a new one on every call, and
 * the HUD formats numbers every frame.
 */
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** On a phone or tablet held upright the card a press on a list or a tree fills stands under it, out of view: this brings it up. */
export function bringUp(card: Element | null | undefined) {
  if (ui.layout.portrait && !ui.layout.side) card?.scrollIntoView({ block: 'nearest' });
}

/**
 * Brings that card up when `key` (what is picked) changes: give the answer to the card as its ref. A press on what is
 * picked already changes nothing, so it asks `bringUp` itself.
 */
export function useBroughtUp(key: string) {
  const card = useRef<HTMLDivElement>(null);
  const was = useRef(key);
  useLayoutEffect(() => {
    if (was.current !== key) bringUp(card.current);
    was.current = key;
  }, [key]);
  return card;
}

/** A whole number with thousands separators: 20349 as 20,349. */
export function fmt(n: number): string {
  return WHOLE.format(Math.round(n));
}

/**
 * A tip's title, broken only between its parts (" · "), never inside one: "Moon-touched" broke at its hyphen
 * (playtest round 3, Ada: "MOON- / TOUCHED · DRINK").
 */
function tipTitle(title: string) {
  const parts = title.split(' · ');
  return parts.length < 2 && !title.includes('-')
    ? title
    : parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && ' · '}
          <span class="tip-part">{p}</span>
        </Fragment>
      ));
}

/** A large number to three figures: 20,349 as 20.3k. */
export function compact(n: number): string {
  const a = Math.abs(Math.round(n));
  if (a < 10000) return fmt(a);
  if (a < 99950) return `${(a / 1000).toFixed(1)}k`;
  if (a < 999500) return `${Math.round(a / 1000)}k`;
  if (a < 999.95e6) return `${(a / 1e6).toFixed(1)}M`;
  // billions: "1684.0M" did not fit the gate's tally (playtest round 3, Nico)
  return `${(a / 1e9).toFixed(1)}B`;
}

export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * How a live bar follows its value, worked out in the frames the page draws
 * rather than by CSS transitions (which would make the browser draw every
 * frame in between, docs/graphics-performance.md): the fill slides to a new
 * value in `FILL_S` seconds, easing out; the pale ghost behind it waits
 * `GHOST_WAIT` seconds, then drains in `GHOST_S`, easing in. A new value
 * starts from wherever each one is, but one under `SLIVER` of the bar away only
 * moves where a ghost on its way is going: health that mends a little in every
 * frame started the wait again in each, and what a blow had taken stood pale
 * behind a Knight's health for the whole fight.
 */
const FILL_S = 0.16;
const GHOST_WAIT = 0.22;
const GHOST_S = 0.55;
const SLIVER = 0.01;

interface Slide {
  from: number;
  to: number;
  /** When it started, in performance.now() milliseconds. */
  at: number;
}

const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
const easeIn = (x: number) => x * x;

/** Where a slide is `now`, after waiting `wait` seconds and then moving for `secs`. */
function slideAt(s: Slide, now: number, wait: number, secs: number, ease: (x: number) => number): number {
  const x = ((now - s.at) / 1000 - wait) / secs;
  return x <= 0 ? s.from : x >= 1 ? s.to : s.from + (s.to - s.from) * ease(x);
}

/** Retarget a slide to `to` from where it is now. */
function retarget(s: Slide, to: number, now: number, wait: number, secs: number, ease: (x: number) => number): void {
  if (s.to === to) return;
  s.from = slideAt(s, now, wait, secs, ease);
  s.to = to;
  s.at = now;
}

/**
 * A bar. The fill is scaled rather than resized: a transform needs no layout.
 * With `ghost` (bars redrawn every frame of a climb, in `useFrame` parts), the
 * fill slides to each new value and the lost portion lingers briefly in a pale
 * colour, so changes read clearly; any other bar shows its value at once, and
 * so does one just `back` in view: what it lost out of sight is history.
 */
export function Bar({ value, max, color, class: cls, ghost, back, box }: { value: number; max: number; color: string; class?: string; ghost?: boolean; back?: boolean; box?: Ref<HTMLDivElement> }) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const slides = useRef<{ fill: Slide; ghost: Slide } | null>(null);
  let fill = share;
  let pale = share;
  if (ghost) {
    const now = performance.now();
    if (!slides.current || back) slides.current = { fill: { from: share, to: share, at: now }, ghost: { from: share, to: share, at: now } };
    const s = slides.current;
    retarget(s.fill, share, now, 0, FILL_S, easeOut);
    const going = now - s.ghost.at < (GHOST_WAIT + GHOST_S) * 1000;
    if (going && Math.abs(share - s.ghost.to) < SLIVER) s.ghost.to = share;
    else retarget(s.ghost, share, now, GHOST_WAIT, GHOST_S, easeIn);
    fill = slideAt(s.fill, now, 0, FILL_S, easeOut);
    pale = slideAt(s.ghost, now, GHOST_WAIT, GHOST_S, easeIn);
  }
  useSettle(!!ghost && (fill !== share || pale !== share));
  return (
    <div ref={box} class={`bar ${cls ?? ''}`} aria-hidden="true">
      {ghost && <div class="bar-ghost" style={css({ transform: `scaleX(${pale})` })} />}
      <div class="bar-fill" style={css({ transform: `scaleX(${fill})`, background: color })} />
    </div>
  );
}

/**
 * A `ref` that puts the keyboard on a dialog's first button as it appears, and only then: a ref written in the markup
 * is a new function, and runs again, with every redraw, which took the keyboard back from wherever the player had
 * tabbed to.
 */
export function focusOnce(el: HTMLElement | null) {
  el?.focus({ preventScroll: true });
}

export function Coin({ size = 16 }: { size?: number }) {
  return <Sprite name="coin" size={size} />;
}

/** What a class calls its skills, as a heading ("Skills", "Spells"). */
export function skillsTitle(classId: ClassId): string {
  const word = CLASSES[classId].skillWord;
  return `${word[0].toUpperCase()}${word.slice(1)}s`;
}

/** Where a material comes from and what it is for, in a sentence. */
export function matTip(mat: string): string {
  const info = matInfo(mat);
  if (!info) return '';
  const tower = TOWERS[info.towerId].name;
  if (info.kind === 'rare') return `A rare find from ${tower}. Each line of your gear takes one for its last rank in ${tower}'s band.`;
  if (info.kind === 'boss') return `Dropped by the boss of ${tower}. Raises a piece of gear to its next tier, which opens its next ranks.`;
  if (info.kind === 'chest') return `Found only in the treasure chests of ${tower}, about one chest in two. Raising a piece of gear to that tower's tier takes a few, and the alchemist's upgrades take them.`;
  return `From the monsters of ${tower}. Raises the ranks of your gear.`;
}

/** A material and how many: "12 Iron", with where it comes from in its tip. */
export function MatChip({ mat, n, short }: { mat: string; n: number; short?: boolean }) {
  const cls = `mat-chip rar-${rarityOf(mat)} ${short ? 'short' : ''}`;
  return (
    <span class={cls} tabIndex={0} {...tipProps(MAT_NAME[mat] ?? mat, matTip(mat))}>
      <b>{fmt(n)}</b> {MAT_NAME[mat] ?? mat}
    </span>
  );
}

interface SkillTileProps {
  id: string;
  run?: Run | null;
  size?: number;
  selected?: boolean;
  onClick?: () => void;
}

/**
 * What each skill does, as the tiles' tips say it, kept per set of stats: the
 * stats are worked out again whenever the save changes (`heroStatsNow`), so
 * the words are only rebuilt then or on another floor, not on every frame.
 */
const descs = new WeakMap<HeroStats, Map<string, string>>();

function skillDesc(id: string, stats: HeroStats): string {
  let known = descs.get(stats);
  if (!known) descs.set(stats, (known = new Map()));
  const hit = hitHere(game);
  const key = `${id}|${hit}`;
  let desc = known.get(key);
  if (desc === undefined) known.set(key, (desc = skillText(hero(game), id, stats, hit)));
  return desc;
}

/** A skill slot with a live cooldown sweep when a run is passed in. */
export function SkillTile({ id, run, size = 60, selected, onClick }: SkillTileProps) {
  const icon = Math.round(size * 0.72);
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
    const n = skillEvery(id);
    // Cleave keeps its own count, since gear can bring it round a part of a hit sooner.
    const done = id === 'cleave' ? Math.floor(run.cleave ?? 0) : Math.floor((run.plain ?? run.hits) % n);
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
  const desc = skillDesc(id, stats);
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
  const box = useRef<HTMLDivElement>(null);
  const viewH = ui.layout.height;
  // A tall tip (a blood tower's rule with all its moon moves) ran off the top of the window: once it is laid out, it is
  // moved back inside. The tip is keyed by what it explains, so the next one starts from its own place.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const top = Math.max(8, Math.min(el.offsetTop, viewH - el.offsetHeight - 8));
    if (top !== el.offsetTop) {
      el.style.top = `${top}px`;
      el.style.bottom = 'auto';
    }
  });
  if (!tip) return null;
  const { width: viewW, portrait } = ui.layout;
  const key = `${tip.title}|${tip.x}|${tip.y}`;
  // Held upright, a tip is as wide as the screen and stands clear above or below what it explains, never on it.
  if (portrait) {
    const under = tip.y + tip.h / 2 < viewH * 0.5;
    const at = under ? { top: Math.round(tip.y + tip.h + 8) } : { bottom: Math.round(viewH - tip.y + 8) };
    return (
      <div class="tip" key={key} ref={box} style={css({ left: 8, width: viewW - 16, ...at })} role="tooltip">
        <div class="tip-title">{tipTitle(tip.title)}</div>
        <div class="tip-body">{tip.body}</div>
      </div>
    );
  }
  // A very long tip (a blood tower's rule with every moon move) is wider, or it is taller than a laptop's window.
  const width = tip.body.length > 600 ? 460 : 290;
  // Only the main screen has the side panel; the others (and meditation over it) use the whole stage.
  const panel = ui.screen === 'main' && !ui.meditation && !ui.faceoff && !ui.bloodMoon && !ui.ending ? ui.layout.panel : 0;
  // Sit to the left of things in the side panel and of things with no room on their right (a button in the corner), to the right of the rest.
  const toLeft = tip.x >= viewW - panel || tip.x + tip.w + 12 + width > viewW - 8;
  const left = toLeft ? Math.max(8, tip.x - width - 12) : tip.x + tip.w + 12;
  const below = tip.y < viewH * 0.55;
  const pos = below ? { top: Math.max(8, tip.y) } : { bottom: Math.max(8, viewH - tip.y - tip.h) };

  return (
    <div class="tip" key={key} ref={box} style={css({ left, width, ...pos })} role="tooltip">
      <div class="tip-title">{tipTitle(tip.title)}</div>
      <div class="tip-body">{tip.body}</div>
    </div>
  );
}

export function Toast() {
  const t = ui.toast;
  if (!t) return null;
  return (
    // Its fade lasts as long as it stays.
    <div class={`toast ${t.tone} ${t.big ? 'big' : ''} ${ui.upgrades ? 'on-upg' : ''}`} key={t.id} role="status" style={css({ animationDuration: `${t.ms}ms` })}>
      {t.text}
    </div>
  );
}

/** The Upgrades window's experience and gold marks, set beside a price. */
export function XpGlyph() {
  return <i class="upg-xp" aria-hidden="true" />;
}
export function CoinGlyph() {
  return <i class="upg-coin" aria-hidden="true" />;
}
