/**
 * The room's floating numbers and words: where each one starts, which ones
 * merge (hits that land together, a word said again), and how the live ones
 * stack so that none crosses another. FxLayer starts them and paints them.
 */

import type { Dying, Enemy, Fx } from '../game/types';
import { FINAL_PHASES } from '../game/data';
import { FLOAT_POP, floatFx, floatReach, floatRise, floatSize } from '../render/effects';
import { lifeOf, playFx, startFx } from '../render/fx';
import type { FxRun } from '../render/fx';
import { clip } from '../render/anim';
import { foeLook } from '../render/looks';
import { ENEMY_MID, enemySizeOf, HERO_PLATE_WORDS, HERO_X, PLATE_WORDS } from './climbView';
import { ROOM_H } from './stage';

/**
 * Where a float belongs: the enemy's numbers (in a band over its name plate),
 * words about the enemy (on its upper body), the gold a kill pays (with a
 * coin, low on the fallen enemy, so it never reads as a heal in the hit
 * column), the climber's numbers (over its plate) and words about the
 * climber (beside it, ending clear of its plate). Each group stacks on its own.
 */
type Group = 'foe' | 'foeWord' | 'loot' | 'hero' | 'heroWord';
const GROUPS: readonly Group[] = ['foe', 'foeWord', 'loot', 'hero', 'heroWord'];

/** A floating number or word, where it stands and how far the newer ones have pushed it up. */
export interface Float extends FxRun {
  group: Group;
  /** What it adds up with: the enemy's hits (plain, big and critical), its burns, its mends, the climber's wounds. Words have none. */
  family: string | null;
  kind: string;
  text: string;
  left: number;
  top: number;
  align: number;
  /** When it first appeared (a merged hit keeps it, so a stream of hits does not grow one number for ever). */
  born: number;
  /** Design pixels it has been pushed up, and how far it is going. */
  lift: number;
  liftTo: number;
  fading?: boolean;
}

export interface Floats {
  list: Float[];
  /** The last frame they were settled, for easing the pushes. */
  last: number;
}

export function newFloats(): Floats {
  return { list: [], last: 0 };
}

/**
 * At most this many numbers float over an enemy at once; when another comes,
 * the oldest fades out in FLOAT_FADE seconds. The other groups keep fewer.
 */
export const FOE_FLOATS = 3;
/** At 4x, fewer: hits there already add up over MERGE_FAST_S, so the column is mostly one rolling total and crits. */
export const FOE_FLOATS_FAST = 2;
const MOST: Record<Group, number> = { foe: FOE_FLOATS, foeWord: 2, loot: 2, hero: 3, heroWord: 3 };
const FLOAT_FADE = 0.15;
/**
 * Real seconds in which hits on one target add up into one rising number at
 * 2x and 4x (and hits in the same frame at any speed): at 4x a fast climber
 * lands several a second, and each its own number made a heap no one could
 * read. At 4x the window is longer (MERGE_FAST_S), so the column stays short.
 */
const MERGE_S = 0.3;
const MERGE_FAST_S = 0.6;
/** Words of one blow about the climber share a line up to this many; the next starts a line of its own, so none runs into the door. */
const WORDS_A_LINE = 2;
/** Design pixels between the middles of two floats in a stack: half of each one's height, grown a little for the pop, and a gap. */
const gapOf = (a: string, b: string) => ((floatSize(a) + floatSize(b)) / 2) * 1.15 + 7;
/** Seconds a pushed float takes to slide most of the way to its place. */
const PUSH_S = 0.025;
/** Height of an enemy's name plate (name, health bar, status line), room pixels. */
const PLATE_H = 32;
/** The room's title plate ends here: a float that would rise over it fades. */
const TITLE_BOTTOM = 68;
/** Room pixels a float needs over its start to rise and stack in: less over the plate, and the numbers go beside the enemy. */
const BAND_ROOM = 76;
/** The climber's middle in the room (its box sits in the authored space, scaled by 2/3), and its plate's left edge, which its words end short of. */
const HERO_MID = HERO_X + 48;
/** Where the climber's words end, clear of its plate's left edge with the pop's growth counted (round 4: "BLOCKED" ran into it). */
const HERO_WORDS_END = HERO_MID - 78;

/** The final boss's phase names: the phase tabs and the feed say them, and floated at its chest they covered its status line (round 4, Leo). */
const PHASE_NAMES = new Set(FINAL_PHASES.map((p) => p.name));

/** A number (a hit, a wound, a mend: "-120", "+35", "2102!"), not a word. */
const NUMBER = /^([+-]?)(\d+)(!?)$/;

function groupOf(f: Fx, text: string): Group {
  if (f.kind === 'gold') return 'loot';
  const number = NUMBER.test(text);
  if (f.target === 'hero') return number ? 'hero' : 'heroWord';
  return number ? 'foe' : 'foeWord';
}

/** A group that floats over the enemy. */
const overFoe = (g: Group) => g === 'foe' || g === 'foeWord' || g === 'loot';

function familyOf(kind: string): string {
  return kind === 'dmg' || kind === 'big' || kind === 'crit' ? 'hit' : kind;
}

/**
 * The span of the room, top to bottom, that an enemy's name plate and the
 * column of its numbers over it take up (FOE_FLOATS of the usual size): what
 * a bolt striking it passes behind (`gap` in MoveFxParams). Only the plate
 * when its numbers stand beside it.
 */
export function plateBand(e: Enemy | Dying): [number, number] {
  const size = enemySizeOf(e);
  const look = foeLook(e.type);
  const feet = ROOM_H - 60 - (look.lift ?? 0);
  const [share, gap] = look.plate ?? [1, 10];
  const bottom = feet - size * share - gap;
  const top = bottom - PLATE_H - PLATE_CLEAR - floatReach('crit');
  if (top - TITLE_BOTTOM < BAND_ROOM) return [bottom - PLATE_H - 4, bottom + 4];
  // The real column (playtest round 3: the bolt cut its top numbers): FOE_FLOATS crits stacked, the oldest risen
  // as far as a float rises, and never above where a float fades (FADE_TOP, less the little it rises fading).
  const column = top + COLUMN_RISE - (FOE_FLOATS - 1) * gapOf('crit', 'crit');
  return [Math.max(FADE_TOP - FADE_RISE, column), bottom + 4];
}

/** How far a float can rise over its life (the crit rises most), design pixels, up is negative. */
const COLUMN_RISE = Math.min(floatRise('crit', 99), floatRise('dmg', 99));
/** Over the enemy, a float that rises above this fades (the room's title plate is above it). */
const FADE_TOP = TITLE_BOTTOM - 10;
/** The most a float rises while it fades out. */
const FADE_RISE = 8;

/** Design pixels kept between the lowest a number over an enemy reaches and its name plate's top. */
const PLATE_CLEAR = 4;

/**
 * Where a group's floats start in the room: left (with the text's alignment there) and top. A number over an enemy
 * stands so that, popped at its biggest, it still ends over the plate (`floatReach`: round 4, a crit covered the
 * name); whether the column goes over or beside the enemy is judged for a crit, so every kind goes the same way.
 */
function anchor(group: Group, e: Enemy | Dying | null, kind = 'dmg'): [number, number, number] {
  if (group === 'hero') return [HERO_MID, 200, 0.5];
  // a long word grows to the left, away from the climber's plate
  if (group === 'heroWord') return [HERO_WORDS_END, 300, 1];
  if (!e) return [ENEMY_MID, group === 'foe' ? 236 : 260, 0.5];
  const size = enemySizeOf(e);
  const look = foeLook(e.type);
  // .enemy-wrap stands 60px off the room's bottom, more for a flyer
  const feet = ROOM_H - 60 - (look.lift ?? 0);
  if (group === 'foeWord') return [ENEMY_MID, feet - size * 0.62, 0.5];
  // from its coin, a little left of the enemy's middle, low on its body
  if (group === 'loot') return [ENEMY_MID - 6, feet - Math.min(size * 0.35, 60), 0];
  const [share, gap] = look.plate ?? [1, 10];
  const plateTop = feet - size * share - gap - PLATE_H;
  // too little room over the plate (a boss, a tall elite): beside the enemy, at its chest
  if (plateTop - PLATE_CLEAR - floatReach('crit') - TITLE_BOTTOM < BAND_ROOM) return [ENEMY_MID + size / 2 + 16, feet - size * 0.55, 0];
  return [ENEMY_MID, plateTop - PLATE_CLEAR - floatReach(kind), 0.5];
}

/** Fade a float out now, to make room for a newer one or because the room changed. */
function fadeOut(f: Float, now: number) {
  if (f.fading) return;
  const t = (now - f.at) / 1000;
  f.node = { box: [0, 0, 0, 0], kids: [f.node], clip: clip(FLOAT_FADE, 'linear', [[0, { o: 1 }], [1, { o: 0 }]], { both: true, delay: t, scaled: false }) };
  f.life = t + FLOAT_FADE;
  f.fading = true;
}

/** The newest live float of a group, if any. */
function newest(s: Floats, group: Group): Float | null {
  for (let i = s.list.length - 1; i >= 0; i--) if (s.list[i].group === group && !s.list[i].fading) return s.list[i];
  return null;
}

const RANK: Record<string, number> = { dmg: 0, big: 1, crit: 2 };

/** Add `b`'s number to float `f` and pop it again. */
function merge(f: Float, kind: string, text: string, now: number) {
  const a = NUMBER.exec(f.text);
  const b = NUMBER.exec(text);
  if (!a || !b) return;
  if ((RANK[kind] ?? 0) > (RANK[f.kind] ?? 0)) {
    // A bigger kind reaches further down: over the enemy's plate it stands higher by as much.
    if (f.group === 'foe' && f.align === 0.5) f.top -= floatReach(kind) - floatReach(f.kind);
    f.kind = kind;
  }
  f.text = `${a[1]}${+a[2] + +b[2]}${a[3] || b[3]}`;
  f.node = floatFx(f.kind, f.text, f.left, f.top, f.align);
  f.life = lifeOf(f.node);
  f.at = now - FLOAT_POP * 1000;
}

/**
 * Start the run's new floats. Words that come in one blow join on one line
 * ("Glass · Blocked 2159", at most WORDS_A_LINE); a word still floating is
 * said again by starting it over, never by a second copy; a word the
 * enemy's plate shows (Wounded, Cowed...) is not floated at all; a hit that
 * lands while the last one is still popping adds to it at 2x and 4x. With no
 * enemy to stand over, or once the climber is `leaving` the room, what
 * would float over the enemy fades at once: nothing hangs over an empty spot.
 */
export function addFloats(s: Floats, fresh: Fx[], e: Enemy | Dying | null, now: number, speed: number, leaving = false) {
  // the words of one blow, on one line
  const items: { f: Fx; text: string; group: Group }[] = [];
  const blows = new Map<string, { text: string }>();
  for (const f of fresh) {
    const text = f.kind === 'hurt' ? `-${f.text}` : f.text;
    const group = groupOf(f, text);
    if (group === 'foeWord' && (PLATE_WORDS.has(text) || PHASE_NAMES.has(text))) continue;
    if (group === 'heroWord' && HERO_PLATE_WORDS.has(text)) continue;
    if (group === 'heroWord' || group === 'foeWord') {
      const blow = blows.get(`${group}|${f.at}`);
      if (blow) {
        const words = blow.text.split(' · ');
        if (words.includes(text)) continue;
        if (words.length < WORDS_A_LINE) {
          blow.text += ` · ${text}`;
          continue;
        }
      }
      const item = { f, text, group };
      blows.set(`${group}|${f.at}`, item);
      items.push(item);
    } else items.push({ f, text, group });
  }
  for (const { f, text, group } of items) {
    if (group === 'heroWord' || group === 'foeWord') {
      const same = s.list.findIndex((x) => x.group === group && !x.fading && x.text === text);
      if (same >= 0) {
        // said again: start it over as the newest, where it began
        const [x] = s.list.splice(same, 1);
        x.at = now;
        x.born = now;
        x.lift = 0;
        x.liftTo = 0;
        s.list.push(x);
        continue;
      }
    } else {
      const last = newest(s, group);
      const family = familyOf(f.kind);
      if (last && last.family === family && (now - last.born) / 1000 < (speed >= 4 ? MERGE_FAST_S : MERGE_S) && (speed > 1 || last.born === now)) {
        merge(last, f.kind, text, now);
        continue;
      }
    }
    const [left, top, align] = anchor(group, e, f.kind);
    s.list.push({
      ...startFx(floatFx(f.kind, text, left, top, align), now, 1),
      group,
      family: group === 'foe' || group === 'hero' || group === 'loot' ? familyOf(f.kind) : null,
      kind: f.kind,
      text,
      left,
      top,
      align,
      born: now,
      lift: 0,
      liftTo: 0,
    });
    if (overFoe(group) && (!e || leaving)) fadeOut(s.list[s.list.length - 1], now);
  }
  // the oldest give way
  for (const g of GROUPS) {
    let live = 0;
    for (let i = s.list.length - 1; i >= 0; i--) {
      const x = s.list[i];
      if (x.group !== g || x.fading) continue;
      if (++live > (g === 'foe' && speed >= 4 ? FOE_FLOATS_FAST : MOST[g])) {
        // It leaves the stack, so the one under it moves into its slot: it rises a slot as it fades, never
        // printed over the next (round 4: "839/753").
        fadeOut(x, now);
        x.liftTo += gapOf(x.kind, x.kind);
      }
    }
  }
}

/** Fade every float: the room changed, and nothing may hang in the next one. */
export function fadeFloats(s: Floats, now: number) {
  for (const f of s.list) fadeOut(f, now);
}

const prevY: Record<Group, number> = { foe: 0, foeWord: 0, loot: 0, hero: 0, heroWord: 0 };
const prevKind: Record<Group, string> = { foe: '', foeWord: '', loot: '', hero: '', heroWord: '' };
const seen: Record<Group, boolean> = { foe: false, foeWord: false, loot: false, hero: false, heroWord: false };

/**
 * Stack the live floats of each group, newest at the bottom: one that the
 * next one up would cross is pushed up a slot over it (eased, so a push is a
 * quick slide), and one pushed over the room's title fades.
 */
export function settleFloats(s: Floats, now: number) {
  const k = s.last ? 1 - Math.exp(-Math.max(0, now - s.last) / (PUSH_S * 1000)) : 1;
  s.last = now;
  for (const g of GROUPS) seen[g] = false;
  for (let i = s.list.length - 1; i >= 0; i--) {
    const f = s.list[i];
    const rise = floatRise(f.kind, (now - f.at) / 1000);
    // A fading float leaves the stack (it is gone in FLOAT_FADE): the column closes over it, so the cap is the
    // column's height (playtest round 3: four and five deep with the fading one holding its place).
    if (f.fading) {
      f.lift += (f.liftTo - f.lift) * k;
      if (f.top + rise - f.lift < FADE_TOP - FADE_RISE && overFoe(f.group)) f.liftTo = f.lift = f.top + rise - (FADE_TOP - FADE_RISE);
      continue;
    }
    let y = f.top + rise - f.liftTo;
    const limit = seen[f.group] ? prevY[f.group] - gapOf(prevKind[f.group], f.kind) : Infinity;
    if (y > limit) {
      f.liftTo += y - limit;
      y = limit;
    }
    seen[f.group] = true;
    prevY[f.group] = y;
    prevKind[f.group] = f.kind;
    f.lift += (f.liftTo - f.lift) * k;
    if (!f.fading && f.top + rise - f.lift < (overFoe(f.group) ? FADE_TOP : 0)) fadeOut(f, now);
  }
}

/** Settle and paint the floats (the context is in room pixels); drops the finished ones. */
export function drawFloats(g: CanvasRenderingContext2D, s: Floats, now: number, px: number) {
  settleFloats(s, now);
  let n = 0;
  for (const f of s.list) {
    g.save();
    g.translate(0, -f.lift);
    const on = playFx(g, f, now, px);
    g.restore();
    if (on) s.list[n++] = f;
  }
  s.list.length = n;
}
