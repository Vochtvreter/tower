/**
 * The room's floating numbers and words: where each one starts, which ones
 * merge (hits that land together, a word said again), and how the live ones
 * stack so that none crosses another. FxLayer starts them and paints them.
 */

import type { Dying, Enemy, Fx } from '../game/types';
import type { DamageNumbers } from '../settings';
import { FINAL_PHASES } from '../game/data';
import { shownAmount, shownLine } from '../game/sim';
import { FLOAT_PEAK, FLOAT_POP, floatFx, floatReach, floatRise, floatSize, floatWidth } from '../render/effects';
import { lifeOf, playFx, startFx } from '../render/fx';
import type { FxRun } from '../render/fx';
import { clip } from '../render/anim';
import { foeLook } from '../render/looks';
import { ENEMY_MID, enemyLeftOf, enemySizeOf, HERO_PLATE_WORDS, HERO_X, packGap, PLATE_WORDS } from './climbView';
import { ROOM_H, ROOM_W } from './stage';

/**
 * Where a float belongs: the enemy's numbers (in a band over its name plate),
 * words about the enemy (on its upper body), the gold a kill pays (with a
 * coin, low on the fallen enemy, so it never reads as a heal in the hit
 * column), the climber's numbers (over its plate) and words about the
 * climber (beside it, ending clear of its plate). Each group stacks on its own.
 */
type Group = 'foe' | 'foeWord' | 'loot' | 'hero' | 'heroWord';
const GROUPS: readonly Group[] = ['foe', 'foeWord', 'loot', 'hero', 'heroWord'];

/**
 * What the room around the enemy is like, for laying out floats: a pack standing behind it (Blood Moon), whose plates
 * fill the space beside it; and the portrait layout, which draws the name plates larger than the scene (styles.css,
 * the last section).
 */
export interface FloatPlace {
  pack?: boolean;
  portrait?: boolean;
  /** Which of the enemy's numbers float (Settings, `numbers`): all of them, its crits only, or none. Words, gold and the climber's numbers always do. */
  numbers?: DamageNumbers;
  /** The one that just fell, if any: a kill's gold rises from it, never from the one that comes next (Blood Moon round 2, Dana). */
  dying?: Dying | null;
  /**
   * The one in front fell and one of its pack stepped up into its place this frame: the kill's words and gold rise
   * beside the newcomer, on the climber's side, not on it (playtest round 3, Ada: "REAPED" and the coin on the next).
   */
  steppedUp?: boolean;
  /** How many stand in the room, the one in front and its pack (where a pack's members stand, `enemyLeftOf`). */
  count?: number;
  /** What the status line of the one in front says (`foeStatusWords`): on a phone it wraps, and the plate grows. */
  status?: readonly string[];
  /** Where the front one's plate stands in its pack (`packPlate`): its numbers go with it, and a narrower one wraps its status sooner. */
  plate?: PackPlate;
  /** Height of what stands under the climber's health on its plate (`heroRowsH`), which grows up by it. */
  heroRows?: number;
}


/** How much larger the portrait layout draws an enemy's name plate, and the climber's (2.2 in its authored space, which is drawn at 1/1.5): `.portrait .enemy-wrap > .plate` and `.portrait .hero-wrap > .plate` in styles.css. */
export const PORTRAIT_FOE_PLATE = 1.45;
export const PORTRAIT_HERO_PLATE = 2.2 / 1.5;

/** A floating number or word, where it stands and how far the newer ones have pushed it up. */
export interface Float extends FxRun {
  group: Group;
  /** What it adds up with: the enemy's hits (plain, big and critical), its burns, its mends, the climber's wounds. Words have none. */
  family: string | null;
  kind: string;
  /** What it says as given (a number in full, "13358880!"), which merges add to; `text` is what it shows (`shownText`). */
  raw: string;
  /** What a number in it is multiplied by to be shown (the climber's scale, `shown.ts`); 1 for words and gold. */
  by: number;
  text: string;
  /** Where it was meant to start, before it was kept inside the room (`fitLeft`), so a merge that grows it fits again from there. */
  at0: number;
  left: number;
  top: number;
  align: number;
  /** When it first appeared (a merged hit keeps it, so a stream of hits does not grow one number for ever). */
  born: number;
  /** Design pixels it has been pushed up, and how far it is going. */
  lift: number;
  liftTo: number;
  fading?: boolean;
  /** A float that rises over this fades (room pixels): the room's title for most, the enemy's plate for a word on its body. */
  ceiling: number;
  /** An enemy's number standing over its plate, by the reach of its kind. */
  overPlate: boolean;
  /** The leftmost its left edge may stand (`fitLeft`). */
  lo: number;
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
/** Seconds a float takes to fade once it gives way: short, as the column closes over it (Blood Moon round 2, R1). */
const FLOAT_FADE = 0.1;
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
/** How wide a name plate is over any enemy but a boss, and the room kept between it and what stands beside it, room pixels. */
export const FOE_PLATE_W = 124;
const PLATE_GAP = 4;
/** Room pixels a float needs over its start to rise and stack in: less over the plate, and the numbers go beside the enemy. */
const BAND_ROOM = 76;
/** On a phone a second row of status words may take a little of it, or the numbers would change sides as those words come and go. */
const BAND_ROOM_PHONE = 72;
/** The climber's middle in the room (its box sits in the authored space, scaled by 2/3), and its plate's left edge, which its words end short of. */
const HERO_MID = HERO_X + 48;
/** Half the climber's plate as the room draws it (124 wide, 1.5x in the authored space), and room left beside it for the pop's growth. */
const HERO_PLATE_HALF = 62;
const HERO_WORDS_CLEAR = 24;
/**
 * Where the climber's words end, clear of its plate's left edge with the pop's growth counted (round 4: "BLOCKED" ran
 * into it); on a phone its plate is drawn larger, and so wider (Blood Moon round 1, Pia: "BLOCKED 14811" on its bar).
 */
const heroWordsEnd = (portrait?: boolean) => HERO_MID - HERO_PLATE_HALF * (portrait ? PORTRAIT_HERO_PLATE : 1) - HERO_WORDS_CLEAR;
/** The climber's plate's right edge in the room. */
const heroPlateRight = (portrait?: boolean) => HERO_MID + HERO_PLATE_HALF * (portrait ? PORTRAIT_HERO_PLATE : 1);
/**
 * In a pack (Blood Moon) the plates of the ones behind stand beside the enemy, so its column stays over its plate,
 * ending at this edge (the plate's right, less a little) and growing toward the climber, clear of the next one's
 * raised plate (`.raised` in styles.css), even where the band is short; it only goes beside the enemy, on the
 * climber's side, when its start would be under `PACK_LOWEST` (a boss). Blood Moon round 1: crits on the next bat's
 * name.
 */
const PACK_EDGE = ENEMY_MID + 56;
const PACK_LOWEST = TITLE_BOTTOM + 24;
/** How far the climber's numbers stand left of its middle in a pack, clear of the enemy's column. */
const HERO_PACK_STEP = 16;
/** Where the climber's plate ends over its head (the Knight's, the highest) and its height with its name and health alone, room pixels. */
const HERO_PLATE_BOTTOM = 264;
const HERO_PLATE_H = 27;
/** Its rows under the health: the ward's bar, and a line for its poison and one for the moon's marks (HeroSpot). */
export const heroRowsH = (ward: boolean, lines: number) => (ward ? 8 : 0) + 15 * lines;
/** Where the climber's numbers start with nothing under its health. */
const HERO_TOP = 200;

/** The final boss's phase names: the phase tabs and the feed say them, and floated at its chest they covered its status line (round 4, Leo). */
const PHASE_NAMES = new Set(FINAL_PHASES.map((p) => p.name));

/** A number (a hit, a wound, a mend: "-120", "+35", "2102!"), not a word. */
const NUMBER = /^([+-]?)(\d+)(!?)$/;

/**
 * What a float says: a number of a million or more to three figures ("13.4M!"), as the plates show health (Blood
 * Moon round 2, owner's call O5: eight-digit crits ran off the room and into the plates); anything else as given.
 */
export function shownText(raw: string): string {
  const m = NUMBER.exec(raw);
  if (!m) return raw;
  const n = +m[2];
  if (n < 1e6) return raw;
  const [v, unit] = n < 1e9 ? [n / 1e6, 'M'] : n < 1e12 ? [n / 1e9, 'B'] : [n / 1e12, 'T'];
  const figures = v < 9.995 ? v.toFixed(2) : v < 99.95 ? v.toFixed(1) : `${Math.round(v)}`;
  return `${m[1]}${figures}${unit}${m[3]}`;
}

/** A float's number put on the climber's scale first (`by`, from `shown.ts`: 1 leaves it), then shown as `shownText` does. */
function scaledText(raw: string, by: number): string {
  const m = by === 1 ? null : NUMBER.exec(raw);
  return shownText(m ? `${m[1]}${shownAmount(+m[2], by)}${m[3]}` : raw);
}

/** Room pixels kept between a float and the room's edge. */
const EDGE = 6;

/**
 * Where a float must start for all of it, popped at its biggest, to stand inside `[lo, ROOM_W - EDGE]` (Blood Moon
 * round 2: "13358880" ran off the room's right edge beside a boss, joined words off its left). It pops about the
 * point it is aligned on, so its left edge is `left - align x width`.
 */
export function fitLeft(left: number, align: number, kind: string, text: string, lo = EDGE): number {
  const w = floatWidth(kind, text) * FLOAT_PEAK[kind === 'crit' ? 'crit' : 'other'];
  const hi = ROOM_W - EDGE;
  if (left + (1 - align) * w > hi) left = hi - (1 - align) * w;
  if (left - align * w < lo) left = lo + align * w;
  return left;
}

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
 * when its numbers stand beside it, and nothing where the plate stands aside
 * of its middle, beside a boss.
 */
export function plateBand(e: Enemy | Dying, place: FloatPlace = {}): [number, number] {
  const size = enemySizeOf(e);
  const look = foeLook(e.type);
  const feet = ROOM_H - 60 - (look.lift ?? 0);
  const [share, gap] = look.plate ?? [1, 10];
  const bottom = feet - size * share - gap;
  const { aside, width } = place.plate ?? { aside: 0, width: FOE_PLATE_W };
  if (Math.abs(aside) > (width * (place.portrait ? PORTRAIT_FOE_PLATE : 1)) / 2) return [bottom, bottom];
  const plateH = plateHeight(place);
  const top = bottom - plateH - PLATE_CLEAR - floatReach('crit');
  if (!columnOver(top, place)) return [bottom - plateH - 4, bottom + 4];
  // The real column (playtest round 3: the bolt cut its top numbers): FOE_FLOATS crits stacked, the oldest risen
  // as far as a float rises, and never above where a float fades (FADE_TOP, less the little it rises fading).
  const column = top + COLUMN_RISE - (FOE_FLOATS - 1) * gapOf('crit', 'crit');
  return [Math.max(FADE_TOP - FADE_RISE, column), bottom + 4];
}

/** Where the name plate of one of a pack stands: how far right of its middle (under zero, left), and its width before a phone's scale. */
export interface PackPlate {
  aside: number;
  width: number;
}

/**
 * Where the name plate of a pack's member goes: over its middle, unless a boss is among them. A boss's art is drawn over
 * the plates (`shoulders` in looks.ts), so the others' stand side by side in the room it leaves, between the climber's
 * plate and it or between it and the room's edge, as wide as that room lets them.
 */
export function packPlate(pack: readonly { type: string }[], slot: number, portrait?: boolean): PackPlate {
  const gap = packGap(pack.length);
  const at = pack.findIndex((e) => foeLook(e.type).shoulders);
  const reach = foeLook(pack[at]?.type ?? '').shoulders;
  // every other one stands a row higher (`.raised` in styles.css), so only those two places apart share a row
  if (!reach || slot === at) return { aside: 0, width: pack.length > 2 ? Math.min(FOE_PLATE_W, 2 * gap - PLATE_GAP) : FOE_PLATE_W };
  const boss = ENEMY_MID + at * gap;
  const mid = ENEMY_MID + slot * gap;
  const [lo, hi] = slot > at ? [boss + reach.right, ROOM_W - PLATE_GAP] : [heroPlateRight(portrait) + PLATE_GAP, boss - (reach.left ?? 0)];
  // how many share that room, and which of them this is
  const [count, i] = slot > at ? [pack.length - 1 - at, slot - at - 1] : [at, slot];
  const scale = portrait && !slot ? PORTRAIT_FOE_PLATE : 1;
  const width = Math.min(FOE_PLATE_W, ((hi - lo + PLATE_GAP) / count - PLATE_GAP) / scale);
  const [half, step] = [(width * scale) / 2, width * scale + PLATE_GAP];
  const x = Math.max(lo + half + i * step, Math.min(hi - half - (count - 1 - i) * step, mid));
  return { aside: x - mid, width };
}

/** How far a float can rise over its life (the crit rises most), design pixels, up is negative. */
const COLUMN_RISE = Math.min(floatRise('crit', 99), floatRise('dmg', 99));
/** Over the enemy, a float that rises above this fades (the room's title plate is above it). */
const FADE_TOP = TITLE_BOTTOM - 10;
/** The most a float rises while it fades out. */
const FADE_RISE = 8;

/** Design pixels kept between the lowest a number over an enemy reaches and its name plate's top. */
const PLATE_CLEAR = 4;

/** An enemy's name plate's height as drawn: larger on a phone, a row taller in a pack. */
function plateHeight(place: FloatPlace): number {
  // on a phone the status line wraps, and the plate grows up by a row each time (playtest round 3, Pia: crits over
  // the Bone Guard's name with "Stunned · Wounded · Cowed" on two rows)
  return place.portrait ? (PLATE_H + STATUS_ROW * statusRowsOnPhone(place.status ?? [], place.plate?.width)) * PORTRAIT_FOE_PLATE : PLATE_H;
}

/** A status row's height on an enemy's plate, room pixels before the phone's scale. */
const STATUS_ROW = 12;
/** How wide a letter of a status line is, and its backing's sides together, room pixels before the phone's scale. */
const STATUS_LETTER = 7.7;
const STATUS_SIDES = 8;
/**
 * The rows beyond the first that an enemy's status line takes on a phone, where it wraps as a browser does: "Wounded ·
 * Cowed" has a row to itself, "Stunned · Wounded" takes two (counted as two words a row, every number stood on the
 * monster's name while it was so).
 */
export function statusRowsOnPhone(words: readonly string[], plateW = FOE_PLATE_W): number {
  const letters = Math.floor((plateW - STATUS_SIDES) / STATUS_LETTER);
  let [rows, filled] = [0, 0];
  for (const part of words.join(' · ').split(' ')) {
    if (filled && filled + 1 + part.length > letters) [rows, filled] = [rows + 1, part.length];
    else filled += (filled ? 1 : 0) + part.length;
  }
  return rows;
}

/** Whether the enemy's numbers rise over its plate (`top`: where a crit would start there), or stand beside it. */
function columnOver(top: number, place: FloatPlace): boolean {
  return top - TITLE_BOTTOM >= (place.portrait ? BAND_ROOM_PHONE : BAND_ROOM) || (!!place.pack && top >= PACK_LOWEST);
}

/** How far a word about the enemy may rise from its start before it fades, at least: about half its rise. */
const WORD_ROOM = 24;

/**
 * Where a group's floats start in the room: left (with the text's alignment there) and top. A number over an enemy
 * stands so that, popped at its biggest, it still ends over the plate (`floatReach`: round 4, a crit covered the
 * name); whether the column goes over or beside the enemy is judged for a crit, so every kind goes the same way.
 */
function anchor(group: Group, e: Enemy | Dying | null, kind = 'dmg', place: FloatPlace = {}): [number, number, number, boolean?, number?] {
  // in a pack the enemy's column grows toward the climber, so its numbers step aside
  if (group === 'hero') {
    // its plate grows up by a row for a ward, poison and the moon's marks, and is larger on a phone: always over it
    const plateTop = HERO_PLATE_BOTTOM - (HERO_PLATE_H + (place.heroRows ?? 0)) * (place.portrait ? PORTRAIT_HERO_PLATE : 1);
    return [HERO_MID - (place.pack ? HERO_PACK_STEP : 0), Math.min(HERO_TOP, plateTop - PLATE_CLEAR - floatReach(kind)), 0.5];
  }
  // a long word grows to the left, away from the climber's plate
  if (group === 'heroWord') return [heroWordsEnd(place.portrait), 300, 1];
  if (!e) return [ENEMY_MID, group === 'foe' ? 236 : 260, 0.5];
  const size = enemySizeOf(e);
  const look = foeLook(e.type);
  // .enemy-wrap stands 60px off the room's bottom, more for a flyer
  const feet = ROOM_H - 60 - (look.lift ?? 0);
  const [share, gap] = look.plate ?? [1, 10];
  const plateBottom = feet - size * share - gap;
  // on its upper body, but low enough under a low plate (the slime's) to rise a while before it meets it and fades
  // (Blood Moon round 1, Max: "SPLIT" over "FROZEN · BURNING")
  // a kill in front whose pack stepped up: beside the newcomer, growing toward the climber
  if (place.steppedUp && (group === 'foeWord' || group === 'loot')) return [ENEMY_MID - size / 2 - 10, group === 'loot' ? feet - 40 : feet - size * 0.62, 1];
  if (group === 'foeWord') return [ENEMY_MID, Math.max(feet - size * 0.62, plateBottom + PLATE_CLEAR + WORD_ROOM), 0.5];
  // from its coin, a little left of the enemy's middle, low on its body (where it stood in a pack)
  if (group === 'loot') return [enemyLeftOf({}, ('slot' in e ? e.slot : 0) ?? 0, place.count) + 64 - 6, feet - Math.min(size * 0.35, 60), 0];
  const plateTop = plateBottom - plateHeight(place);
  // Too little room over the plate (a boss, a tall elite, a flyer): beside the enemy, at its chest; on the climber's
  // side when a pack stands behind it, whose plates fill the other.
  // On the climber's side it stays clear of the climber's plate, which stands at that height: a long number grows
  // over the enemy instead (Blood Moon round 2, Leo: a boss's crits on the climber's plate).
  if (!columnOver(plateTop - PLATE_CLEAR - floatReach('crit'), place))
    return place.pack ? [ENEMY_MID - size / 2 - 16, feet - size * 0.55, 1, false, heroPlateRight(place.portrait) + 8] : [ENEMY_MID + size / 2 + 16, feet - size * 0.55, 0];
  const top = plateTop - PLATE_CLEAR - floatReach(kind);
  return place.pack ? [PACK_EDGE + (place.plate?.aside ?? 0), top, 1, true] : [ENEMY_MID, top, 0.5, true];
}

/** The highest a float of a group may rise before it fades: words on an enemy's body stop under its plate. */
function ceilingOf(group: Group, e: Enemy | Dying | null): number {
  if (!overFoe(group)) return 0;
  if (group !== 'foeWord' || !e) return FADE_TOP;
  const look = foeLook(e.type);
  const [share, gap] = look.plate ?? [1, 10];
  return ROOM_H - 60 - (look.lift ?? 0) - enemySizeOf(e) * share - gap + PLATE_CLEAR;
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
  const a = NUMBER.exec(f.raw);
  const b = NUMBER.exec(text);
  if (!a || !b) return;
  if ((RANK[kind] ?? 0) > (RANK[f.kind] ?? 0)) {
    // A bigger kind reaches further down: over the enemy's plate it stands higher by as much.
    if (f.overPlate) f.top -= floatReach(kind) - floatReach(f.kind);
    f.kind = kind;
  }
  f.raw = `${a[1]}${+a[2] + +b[2]}${a[3] || b[3]}`;
  f.text = scaledText(f.raw, f.by);
  f.left = fitLeft(f.at0, f.align, f.kind, f.text, f.lo);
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
export function addFloats(s: Floats, fresh: Fx[], e: Enemy | Dying | null, now: number, speed: number, leaving = false, place: FloatPlace = {}) {
  // the words of one blow, on one line
  const items: { f: Fx; text: string; group: Group }[] = [];
  const blows = new Map<string, { f: Fx; text: string }>();
  for (const f of fresh) {
    const text = f.kind === 'hurt' ? `-${f.text}` : f.kind === 'block' ? shownLine(f.text) : f.text;
    const group = groupOf(f, text);
    if (group === 'foe' && (place.numbers === 'off' || (place.numbers === 'crits' && f.kind !== 'crit'))) continue;
    if (group === 'foeWord' && (PLATE_WORDS.has(text) || PHASE_NAMES.has(text))) continue;
    if (group === 'heroWord' && HERO_PLATE_WORDS.has(text)) continue;
    if (group === 'heroWord' || group === 'foeWord') {
      const blow = blows.get(`${group}|${f.at}`);
      if (blow) {
        const words = blow.text.split(' · ');
        if (words.includes(text)) continue;
        // the line must still fit between the room's left edge and the climber's plate (Blood Moon round 2, Max:
        // "BLOCKED 40522 · LAST VIGIL" ran off the room)
        if (words.length < WORDS_A_LINE && (group !== 'heroWord' || floatWidth(blow.f.kind, `${blow.text} · ${text}`) * FLOAT_PEAK.other <= heroWordsEnd(place.portrait) - EDGE)) {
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
      const same = s.list.findIndex((x) => x.group === group && !x.fading && x.raw === text);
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
    const over = group === 'loot' && place.dying ? place.dying : e;
    const [at0, top, align, overPlate, lo = EDGE] = anchor(group, over, f.kind, place);
    // Numbers are shown as the fights count them (the fights' scales): nothing is put on a scale here any more.
    const by = 1;
    const shown = scaledText(text, by);
    const left = fitLeft(at0, align, f.kind, shown, lo);
    s.list.push({
      ...startFx(floatFx(f.kind, shown, left, top, align), now, 1),
      group,
      family: group === 'foe' || group === 'hero' || group === 'loot' ? familyOf(f.kind) : null,
      kind: f.kind,
      raw: text,
      by,
      text: shown,
      at0,
      left,
      top,
      align,
      born: now,
      lift: 0,
      liftTo: 0,
      ceiling: ceilingOf(group, over),
      overPlate: !!overPlate,
      lo,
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

/** Fade every float (or a group's): the room changed, and nothing may hang in the next one. */
export function fadeFloats(s: Floats, now: number, group?: Group) {
  for (const f of s.list) if (!group || f.group === group) fadeOut(f, now);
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
      // a word on the enemy's body fades under its plate, never on its status line (playtest round 3, Pia: "SPLIT"
      // between "Wounded" and "Cowed")
      const highest = f.group === 'foeWord' && f.ceiling > 0 ? f.ceiling : FADE_TOP - FADE_RISE;
      if (f.top + rise - f.lift < highest && overFoe(f.group)) f.liftTo = f.lift = f.top + rise - highest;
      // The live column never prints over it: one that the newer ones reach is gone at once (Blood Moon round 2,
      // Pia: "1xxxx" over "4011").
      if (seen[f.group] && f.top + rise - f.lift > prevY[f.group] - gapOf(prevKind[f.group], f.kind)) f.life = Math.min(f.life, (now - f.at) / 1000 - 0.06);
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
    if (!f.fading && f.top + rise - f.lift < f.ceiling) fadeOut(f, now);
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
