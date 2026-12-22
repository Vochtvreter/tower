/**
 * The Upgrades window's Pentagram page (docs/specs/blood-moon.md, B16): the board is the page. The board as pixel art
 * on one small canvas (`render/pentagram.ts`) with what it gives, one panel for whatever is picked (a stone of the
 * pouch, a place, a dark line, the vision, every better stone at once) and the pouch, sorted by what each stone is to
 * the board. Every change is shown on the board before it is made. The pacts take the whole page, as an altar: a
 * demon's portrait (`ui/pacts/`) or the moon's vision of the pacts (`render/pactVision.ts`), the five demons in a
 * row, and its pacts beside them. Everything is done by the rules in `game/pentagram.ts`.
 */

import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { an, AUTO_REROLLS, BIG_STONES, DEMONS, LINES, PACTS, PLACES, POUCH_CAP, PRISM, SET_TWO_ORDER, SMALL_STONES, STONE_BASE, STONE_DROP, STONE_LINE, STONE_TIERS, STONES, TOWERS } from '../game/data';
import type { PactId, StoneKind } from '../game/data';
import {
  answered,
  bestPlaceFor,
  bindCost,
  bindProblem,
  boardWorth,
  burnAt,
  emptyFills,
  fits,
  graftCost,
  grindOf,
  hero,
  isSpare,
  isStepUp,
  lineFixes,
  litCount,
  offerOf,
  pactFigure,
  pactNews,
  pactOf,
  pactPowers,
  pactRange,
  pactText,
  PLACE_LINES,
  pouchOf,
  putBetter,
  putWay,
  recutProblem,
  rerollCost,
  autoRerollProblem,
  upgradeChance,
  rerollProblem,
  setStone,
  settle,
  stepUps,
  stoneById,
  stonePowers,
  stoneText,
  stoneTierOdds,
  stoneValue,
  takeVision,
  visionCost,
  visionOf,
  visionProblem,
  pactAlike,
  pactVisionOf,
  pactVisionProblem,
} from '../game/sim';
import type { LineFixes } from '../game/sim';
import type { Pact, PactWeighed, Penta, Stone } from '../game/types';
import { gainText, pactVisionShare, seekPactVision } from '../pactVision';
import { addPainter, reducedMotion } from '../render/loop';
import { DEMON_FACES, DEMON_FIGURES, SCENE_H, SCENE_W, sceneHeight, scenePainter } from '../render/pactVision';
import type { SceneView } from '../render/pactVision';
import { PENTA_ART, PRISM_INK, SHARD_HI, SHARD_INK, SHARD_LO, STONE_INK, boardMood, boardPainter, placeBox, stoneArt } from '../render/pentagram';
import type { BoardView } from '../render/pentagram';
import { Sprite } from './Sprite';
import {
  game,
  pentaAuto,
  pentaBind,
  pentaBulk,
  pentaCarve,
  pentaClose,
  pentaDropRoll,
  pentaDemon,
  pentaDropVision,
  pentaGaze,
  pentaFix,
  pentaGrindThese,
  pentaKeepRoll,
  pentaLights,
  pentaPick,
  pentaPut,
  pentaPutAll,
  pentaRecut,
  pentaReroll,
  pentaAutoReroll,
  pentaSee,
  pentaSet,
  pentaTab,
  pentaTakeOut,
  pentaTakeVision,
  pentaTap,
  pentaUndo,
  pentaVision,
  pressTwice,
  showTip,
  tipHandlers,
  tipProps,
  ui,
} from '../store';
import type { UpgradesView } from '../store';
import { fmt } from './common';

const SHARD_NAMES = ['Crimson', 'Amber', 'Verdant', 'Azure', 'Violet'];
const shardName = (x: number) => (x === PRISM ? 'Prismatic' : SHARD_NAMES[x]);
const TIER = ['', 'I', 'II', 'III', 'IV', 'V'];
const short = (kind: StoneKind) => STONES[kind].name.replace(/stone$| Shard$/, '');
const POINT_NAME = ['top', 'right', 'lower right', 'lower left', 'left'];
const KIND_ORDER: StoneKind[] = [...BIG_STONES, ...SMALL_STONES];

/**
 * What each stone gives as one figure: its label, a few words under the figure, its sign, a short name for the
 * board's summary, and the rule in a sentence (the label's tip).
 */
const STAT: Record<StoneKind, { label: string; note: string; sign: string; short: string; what: string }> = {
  hour: { label: 'Enemy fury builds', note: 'slower, so long fights hurt less', sign: '−', short: 'Fury', what: 'In a long fight enemies hit harder and harder (fury). This makes it build slower, so long fights and bosses hurt less.' },
  pyre: { label: 'Burst when an enemy falls', note: 'of its health, onto the others in the room', sign: '', short: 'Burst', what: "When an enemy falls, the other enemies in the room take this share of its full health. It never kills." },
  blood: { label: 'Blows taken, delayed', note: 'bleeds over 4 s · forgiven when the room is clear', sign: '', short: 'Delayed', what: 'This share of every blow you take is not taken at once: it bleeds out over 4 seconds. What is still owed when the room is cleared (or Last Vigil holds) is forgiven.' },
  soul: { label: 'Per elite or boss slain', note: 'blows harder, blows taken softer, this climb', sign: '+', short: 'Per elite', what: 'Each elite or boss slain makes your blows this much harder and the blows you take as much softer, until the climb ends.' },
  grave: { label: 'Execute below', note: 'of its health · a boss below half that', sign: '', short: 'Execute', what: 'An enemy that drops below this share of its health falls at once; a boss only below half of it.' },
  heart: { label: 'Health', note: '', sign: '+', short: 'Health', what: 'Health: you fall when it reaches 0. Heals and wards are a share of it.' },
  iron: { label: 'Armor', note: '', sign: '+', short: 'Armor', what: 'Armor: blocks a share of each blow you take, most of small quick bites, little of big slams.' },
  wrath: { label: 'Power', note: '', sign: '+', short: 'Power', what: 'Power: the damage each of your blows deals.' },
  quick: { label: 'Speed', note: '', sign: '+', short: 'Speed', what: 'Speed: how often you act, and, less strongly, how fast your skills come back.' },
  keen: { label: 'Crit chance', note: '', sign: '+', short: 'Crit', what: 'Crit: the chance for a blow to strike much harder.' },
};
const r1 = (v: number) => String(Math.round(v * 10) / 10);
/** A stone's value as a figure: "−6.6%", "+2.8%". */
const figure = (kind: StoneKind, v: number) => `${STAT[kind].sign}${r1(kind === 'keen' ? v : v * 100)}%`;

/** Whether a stone in the pouch would be a step up somewhere it fits (an empty place, or a lower tier): the tab's dot. */
export function pentaCalls(p: Penta | undefined): boolean {
  if (!p) return false;
  return pouchOf(p).some((s) => !s.junk && isStepUp(p, s));
}

/** Where each tier of stone mostly drops, and, for a blood tower, its odds of each tier (`stoneTierOdds`). */
export function tierSource(towerId?: string): string {
  const at = SET_TWO_ORDER.slice(0, TIER.length - 1).map((id, i) => `${TIER[i + 1]} in ${TOWERS[id].name.replace(/^The /, 'the ')}`);
  return `A stone is most often of its tower's tier (${at.join(', ')}), sometimes lower, seldom higher. ${tierOdds(towerId)}`.trim();
}

/** A blood tower's odds of each tier of stone, in words ("In the Blood Beacon: I 12%, …"); nothing for another tower. */
export function tierOdds(towerId?: string): string {
  const odds = towerId ? stoneTierOdds(towerId) : [];
  if (odds.length === 0) return '';
  const share = (x: number) => (x >= 0.095 ? `${Math.round(x * 100)}%` : `${Math.round(x * 1000) / 10}%`);
  return `In ${TOWERS[towerId!].name.replace(/^The /, 'the ')}: ${odds.map((x, i) => `${TIER[i + 1]} ${share(x)}`).join(', ')}.`;
}

/** The board's rule, for the tips on its title and its count of lines lit. */
const BOARD_RULE =
  'Each point of the star takes its own large stone, each crossing any small one. Every stone has four shards; where two shards of one colour meet on a line it lights, and a stone burns brighter for each lit line it meets. The shards turn by themselves to light the most. A pact works only with all twenty lit.';

/** A button that does nothing while `why` says why not, yet still opens its tip on a tap (a disabled button takes no taps on a phone). */
function guarded(why: string | null, run: () => void) {
  return { 'aria-disabled': why ? (true as const) : undefined, onClick: () => !why && run() };
}

/** A tip that says what a thing does, and then why it cannot be done now, if it cannot. */
const both = (text: string, why: string | null) => (why ? `${text} ${why}` : text);

/** The pentagram as the tab's icon. */
export function PentaIcon({ size, lit }: { size: number; lit: boolean }) {
  const pts = PLACES.slice(0, 5).map((pl) => `${pl.x * 0.9},${pl.y * 0.9}`);
  const star = [0, 2, 4, 1, 3].map((i) => pts[i]).join(' ');
  return (
    <svg width={size} height={size} viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true">
      <circle r="0.98" fill="none" stroke={lit ? '#ff4d5e' : '#7a5aa8'} stroke-width="0.12" />
      <polygon points={star} fill="none" stroke={lit ? '#ff9aa4' : '#b9b3d9'} stroke-width="0.12" stroke-linejoin="round" />
    </svg>
  );
}

/** A stone off the board as its pixel art: its gem over its four shards as cut chips. */
function StoneImg({ s, size }: { s: Stone; size?: number }) {
  const src = stoneArt({ id: s.id, kind: s.kind, tier: s.tier, big: STONES[s.kind].big }, s.shards);
  const box = size ? { width: `${size}px`, height: `${size}px` } : undefined;
  if (!src) return <span class="pg-art none" style={{ ...box, background: STONE_INK[s.kind] }} />;
  return <img class="pg-art" src={src} alt="" draggable={false} style={box} />;
}

/** A shard as a small cut gem in its colour. */
function ShardGem({ c, size = 14 }: { c: number; size?: number }) {
  const prism = c === PRISM;
  return (
    <svg class="pg-sh" viewBox="0 0 7 9" width={size} height={(size * 9) / 7} aria-hidden="true">
      <path d="M3.5 0 7 4.5 3.5 9 0 4.5Z" fill={prism ? PRISM_INK : SHARD_INK[c]} />
      <path d="M3.5 0 7 4.5 3.5 4.5Z" fill={prism ? '#ffffff' : SHARD_HI[c]} />
      <path d="M0 4.5 3.5 9 3.5 4.5Z" fill={prism ? '#8a86a6' : SHARD_LO[c]} />
    </svg>
  );
}

/** How many of a stone's four lines are lit, as four slanted marks. */
function Veins({ n }: { n: number }) {
  return (
    <span class="pg-veins" aria-hidden="true">
      {[0, 1, 2, 3].map((v) => (
        <i key={v} class={v < n ? 'lit' : ''} />
      ))}
    </span>
  );
}

/** A place's name in a line's name: its point's stone, or the stone on a crossing. */
function placeName(p: Penta, place: number): string {
  const kind = PLACES[place].kind;
  if (kind) return short(kind);
  const s = stoneById(p, p.board[place]);
  return s ? `${short(s.kind)} crossing` : 'empty crossing';
}

/** "the Hour–Keen crossing line": the line between two places. */
const lineName = (p: Penta, line: number) => `the ${placeName(p, LINES[line][0])}–${placeName(p, LINES[line][1])} line`;

/** "1 in 4": a chance in words. */
function oneIn(x: number): string {
  if (x <= 0) return 'never';
  if (x >= 0.995) return 'always';
  const n = Math.round(1 / x);
  return n >= 2 && Math.abs(1 / n - x) < 0.04 ? `1 in ${n}` : `${Math.round(x * 100)}%`;
}

/** Which of the board's figures (`stonePowers`) each kind of stone adds to. */
const POWER_KEY: Record<StoneKind, keyof ReturnType<typeof stonePowers>> = { hour: 'hour', pyre: 'pyre', blood: 'blood', soul: 'soul', grave: 'grave', heart: 'health', iron: 'armor', wrath: 'power', quick: 'speed', keen: 'crit' };

/** "the top point", "the Keen crossing": a place in a sentence. */
const placeWords = (p: Penta, place: number) => (PLACES[place].kind ? `the ${POINT_NAME[place]} point` : `the ${placeName(p, place)}`);

const nameOf = (s: Stone) => `${STONES[s.kind].name} ${TIER[s.tier]}`;

/**
 * The better stones in the pouch and the place each goes to: the best stone for an empty place, a sure step up over
 * its own kind, or a Set that lights more lines (weighed a few a frame, `pentaLights`). The page has one mark for all.
 */
function betterOf(p: Penta): Map<number, number> {
  const out = new Map<number, number>();
  // One stone a place: the mark says "set this", and a second stone for a place is no better once the first is in.
  const taken = new Set<number>();
  const add = (id: number, place: number) => {
    if (place < 0 || out.has(id) || taken.has(place)) return;
    out.set(id, place);
    taken.add(place);
  };
  for (const { place, id } of [...emptyFills(p), ...stepUps(p)]) add(id, place);
  const lights = [...pentaLights(p)].sort((x, y) => (stoneById(p, y[0])?.tier ?? 0) - (stoneById(p, x[0])?.tier ?? 0) || x[0] - y[0]);
  for (const [id, place] of lights) add(id, place);
  return out;
}

/** Where a stone picked in the pouch goes: the place aimed at if it fits there, else where it is best put. */
function targetOf(p: Penta, s: Stone, place: number): number {
  return fits(place, s.kind) ? place : bestPlaceFor(p, s.id);
}

/** What the page's panel is given over to. */
type PanelKind = 'bulk' | 'vision' | 'pact' | 'stone' | 'line' | 'place' | 'idle';

/**
 * A change shown on the board before it is made: the Pentagram as it would be, and what is being weighed (a stone's
 * way in, every better stone at once, the vision, a Set from a dark line's list).
 */
interface Preview {
  after: Penta;
  word: string;
  /** A stone's way in (`putWay`). */
  graft?: boolean;
  cost?: number;
  /** Every better stone at once: how many go in, the dust it takes, and how many wait for dust. */
  n?: number;
  left?: number;
}

let previewKept: { p: Penta; key: string; pre: Preview | null } | null = null;

/** The change the panel is weighing, if any, kept while the board and what is picked stand as they did (it is a few searches). */
function previewOf(p: Penta, u: UpgradesView, kind: PanelKind, picked: Stone | undefined, target: number): Preview | null {
  const key = `${p.rev}|${kind}|${picked?.id}|${target}|${u.see ? `${u.see.place}:${u.see.id}` : ''}|${kind === 'bulk' ? [...pentaLights(p)].join() : kind === 'vision' ? (p.vision?.board.join() ?? '') : ''}`;
  if (previewKept && previewKept.p === p && previewKept.key === key) return previewKept.pre;
  let pre: Preview | null = null;
  if (kind === 'bulk') {
    const after = structuredClone(p);
    const n = putBetter(after, pentaLights(p));
    if (n > 0) pre = { after, word: 'Preview', n, cost: p.dust - after.dust, left: stepUps(after).length };
  } else if (kind === 'vision') {
    const v = visionOf(p);
    if (v && v.moves.length) {
      const after = structuredClone(p);
      takeVision(after);
      pre = { after, word: 'The vision' };
    }
  } else if (kind === 'stone' && picked) {
    const way = putWay(p, target, picked.id);
    if (way) pre = { after: way.after, word: 'Preview', graft: way.graft, cost: way.cost };
  } else if (kind === 'line' && u.see) {
    const after = structuredClone(p);
    if (setStone(after, u.see.place, u.see.id)) pre = { after, word: 'Preview' };
  }
  previewKept = { p, key, pre };
  return pre;
}

/** The board's canvas: painted by `render/pentagram.ts` a few times a second while the page is open. */
function BoardCanvas({ view }: { view: BoardView }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shown = useRef(view);
  shown.current = view;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const painter = boardPainter();
    const stop = addPainter((now) => painter.paint(ctx, shown.current, now, reducedMotion()));
    return () => {
      stop();
      painter.drop();
    };
  }, []);
  return <canvas ref={ref} class="pg-canvas" width={PENTA_ART} height={PENTA_ART} aria-hidden="true" />;
}

/** The middle of the star, where its eye is. */
const MID = (() => {
  const boxes = [0, 1, 2, 3, 4].map(placeBox);
  return { x: boxes.reduce((n, b) => n + b.x, 0) / 5, y: boxes.reduce((n, b) => n + b.y, 0) / 5 };
})();

/** Whether a line is one of the ring's arcs between two points (the first five of `LINES`). */
const onRing = (line: number) => line < 5;

/** A line as an SVG path over the board (0 to 100 each way): the ring's lines are arcs, the star's are straight. */
function linePath(line: number): string {
  const [A, Z] = [placeBox(LINES[line][0]), placeBox(LINES[line][1])];
  if (!onRing(line)) return `M${A.x * 100} ${A.y * 100}L${Z.x * 100} ${Z.y * 100}`;
  const rad = Math.hypot(A.x - MID.x, A.y - MID.y) * 100;
  const turn = (A.x - MID.x) * (Z.y - MID.y) - (A.y - MID.y) * (Z.x - MID.x) > 0 ? 1 : 0;
  return `M${A.x * 100} ${A.y * 100}A${rad} ${rad} 0 0 ${turn} ${Z.x * 100} ${Z.y * 100}`;
}

/** What a change does to the board, drawn still over the canvas: lines gained pale, lines lost red and dashed, a ring round each place that changes. */
function BoardDiff({ p, after }: { p: Penta; after: Penta }) {
  const [now, then] = [settle(p).lit, settle(after).lit];
  return (
    <svg class="pg-diff" viewBox="0 0 100 100" aria-hidden="true">
      {LINES.map((_, line) =>
        then[line] && !now[line] ? (
          <path key={line} d={linePath(line)} fill="none" stroke="#fff3c4" stroke-width=".7" stroke-linecap="round" />
        ) : !then[line] && now[line] ? (
          <g key={line}>
            <path d={linePath(line)} fill="none" stroke="#050205" stroke-width="2.6" />
            <path d={linePath(line)} fill="none" stroke="#ff6a6a" stroke-width="1.1" stroke-dasharray="2.2 2.2" />
          </g>
        ) : null,
      )}
      {PLACES.map((_, place) => {
        if (after.board[place] === p.board[place]) return null;
        const b = placeBox(place);
        return <circle key={place} cx={b.x * 100} cy={b.y * 100} r={b.r * 100 + 0.8} fill="none" stroke="#ffb84a" stroke-width=".6" stroke-dasharray="1.6 1.4" />;
      })}
    </svg>
  );
}

/** A mark at the middle of every dark line between two stones: a tap asks how to light it (`LineCard`). */
function DarkLines({ p, fix }: { p: Penta; fix: number | null }) {
  const { lit } = settle(p);
  return (
    <>
      {LINES.map(([a, b], line) => {
        if (lit[line] || p.board[a] == null || p.board[b] == null) return null;
        const [A, B] = [placeBox(a), placeBox(b)];
        const [dx, dy] = [B.x - A.x, B.y - A.y];
        const len = Math.hypot(dx, dy);
        const [from, to] = [A.r / len, 1 - B.r / len];
        const mid = (from + to) / 2;
        // The ring's lines are drawn as arcs between the points: the button sits on the arc, not on its chord.
        const [cx, cy] = [A.x + dx * mid, A.y + dy * mid];
        const out = onRing(line) ? Math.hypot(A.x - MID.x, A.y - MID.y) / Math.hypot(cx - MID.x, cy - MID.y) : 1;
        const [x, y] = [MID.x + (cx - MID.x) * out, MID.y + (cy - MID.y) * out];
        return (
          <button
            type="button"
            key={line}
            class={`pg-linehit ${fix === line ? 'on' : ''}`}
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${(to - from) * len * (onRing(line) ? 62 : 100)}%`, transform: `translate(-50%, -50%) rotate(${Math.atan2(dy, dx)}rad)` }}
            data-track="penta-line"
            aria-pressed={fix === line}
            aria-label={`A dark line, ${lineName(p, line).replace(/^the /, '')}: how to light it`}
            onClick={() => pentaFix(line)}
            {...tipProps('A dark line', 'The shards that meet on it do not match. Tap to see every way to light it.')}
          />
        );
      })}
    </>
  );
}

/** What a tip says of a stone set on the board: what it gives now, and what it would with all four of its lines lit. */
function setTip(p: Penta, s: Stone, place: number): string {
  const lines = PLACE_LINES[place].filter((line) => settle(p).lit[line]).length;
  const full = lines < 4 ? ` · ${figure(s.kind, stoneValue(s.kind, s.tier, STONE_BASE + STONE_LINE * 4))} with all four` : '';
  return `${stoneText(s.kind, stoneValue(s.kind, s.tier, burnAt(p, place)))}. ${lines} of its 4 lines lit${full}.`;
}

/**
 * The board: the canvas, over it what a weighed change would do, and a button over each place, each dark line and the
 * eye in the middle (the pacts), for taps, tips and the keyboard.
 */
function Board({ p, u, kind, hand, target, pre, better }: { p: Penta; u: UpgradesView; kind: PanelKind; hand: Stone | undefined; target: number; pre: Preview | null; better: Map<number, number> }) {
  const lit = litCount(p);
  const shown = pre ? pre.after : p;
  const set = settle(shown);
  const picked = kind === 'place' && u.find;
  const view: BoardView = {
    stones: PLACES.map((_, i) => {
      const s = stoneById(shown, shown.board[i]);
      return s ? { id: s.id, kind: s.kind, tier: s.tier, big: STONES[s.kind].big } : null;
    }),
    shards: set.shard,
    lit: set.lit,
    picked: picked && p.board[u.place] != null ? u.place : null,
    marked: hand ? target : picked ? u.place : null,
    fits: hand ? PLACES.map((_, i) => fits(i, hand.kind)) : null,
    face: pre || kind !== 'line' ? null : (u.line ?? null),
  };
  const waits = new Set(better.values());
  const pacts = answered(p) > 0;
  return (
    <div class={`pg-board ${pre ? 'pre' : ''}`}>
      <BoardCanvas view={view} />
      {pre && <BoardDiff p={p} after={pre.after} />}
      <span class={`pg-mood ${pre ? 'pre' : lit >= LINES.length ? 'awake' : ''}`}>{pre ? pre.word : boardMood(lit)}</span>
      {!pre && !hand && <DarkLines p={p} fix={kind === 'line' ? (u.fix ?? null) : null} />}
      {PLACES.map((place, i) => {
        const s = stoneById(p, p.board[i]);
        const can = !!hand && fits(i, hand.kind);
        const name = s ? nameOf(s) : place.kind ? `${STONES[place.kind].name}'s point` : 'A crossing';
        const box = placeBox(i);
        const r = Math.max(box.r, 0.088);
        return (
          <button
            type="button"
            key={i}
            class={`pg-place ${can && target !== i ? 'fit' : ''}`}
            style={{ left: `${(box.x - r) * 100}%`, top: `${(box.y - r) * 100}%`, width: `${r * 200}%`, height: `${r * 200}%` }}
            data-track="penta-place"
            aria-label={name}
            aria-pressed={picked && u.place === i}
            // With a stone in hand, a tap on a place it fits aims it there; it goes in only by the panel's Set.
            onClick={() => pentaTap(i, can)}
            {...tipProps(
              name,
              (s ? setTip(p, s, i) : place.kind ? `Empty. Only ${an(STONES[place.kind].name)} sits here.` : 'Empty. Any small stone sits on a crossing.') +
                (can && target !== i ? ` Tap to aim the ${STONES[hand!.kind].name} here.` : !hand && waits.has(i) ? ' A better stone waits in the pouch.' : ''),
            )}
          >
            {!pre && !hand && waits.has(i) && <i class="pg-mark" aria-hidden="true" />}
          </button>
        );
      })}
      <button
        type="button"
        class={`pg-eyehit ${kind === 'pact' ? 'on' : ''} ${pactNews(p) ? 'news' : ''}`}
        style={{ left: `${(MID.x - 0.085) * 100}%`, top: `${(MID.y - 0.085) * 100}%` }}
        data-track="penta-eye"
        aria-label="Pacts"
        aria-pressed={kind === 'pact'}
        onClick={() => (kind === 'pact' ? pentaClose() : pentaTab('pacts'))}
        {...tipProps('Pacts', pacts ? (pactNews(p) ? 'A demon has answered. Tap to see its pacts.' : 'The demons that answered and their pacts.') : 'A demon answers when all twenty lines are lit and every stone is at its tier.')}
      />
    </div>
  );
}

/** The lines lit as a bar of twenty, with the eye that opens when all are; with a change weighed, the lines it gains and loses. */
function LinesBar({ p, after }: { p: Penta; after: Penta | null }) {
  const lit = litCount(p);
  const now = settle(p).lit;
  const then = after ? settle(after).lit : now;
  const to = after ? litCount(after) : lit;
  // The bar counts lines, it does not place them: gains are shown after the lit ones, losses at their end.
  const [gain, loss] = [then.filter((x, i) => x && !now[i]).length, now.filter((x, i) => x && !then[i]).length];
  return (
    <span class={`pg-lines ${lit >= LINES.length ? 'awake' : ''}`} tabIndex={0} {...tipProps(`${lit} of ${LINES.length} lines lit`, BOARD_RULE)}>
      <span class="pg-eye" aria-hidden="true" />
      <i aria-hidden="true">
        {LINES.map((_, i) => (
          <u key={i} class={i < lit - loss ? 'lit' : i < lit ? 'loss' : i < lit + gain ? 'gain' : ''} />
        ))}
      </i>
      <span>
        {to !== lit ? (
          <>
            {lit} <b class={to > lit ? 'good' : 'bad'}>→ {to}</b>
          </>
        ) : (
          <b>{lit}</b>
        )}{' '}
        / {LINES.length}
      </span>
      {p.bound && lit < LINES.length && <span class="pg-asleep">pact asleep</span>}
    </span>
  );
}

/** The dust held, with its mark. */
function Dust({ p }: { p: Penta }) {
  return (
    <span class="pg-have" tabIndex={0} {...tipProps('Dust', 'Ground from spare stones. It pays for a recut of a shard, and for a better stone to keep the shards of the one it replaces.')}>
      <i class="pg-dusticon" aria-hidden="true" />
      <b>{fmt(p.dust)}</b> dust
    </span>
  );
}

/** What the page spends, always in view: soul power, dust and the Moon Chisels held. */
function Purse({ p }: { p: Penta }) {
  const chisels = p.chisels ?? 0;
  return (
    <span class="pg-purse">
      <span class="pg-coin soul" tabIndex={0} {...tipProps('Soul power', 'From every kill in the blood towers: more in the later ones, twice from a boss. It rerolls pacts and pays for visions.')}>
        <b>{fmt(p.soul ?? 0)}</b> soul
      </span>
      <Dust p={p} />
      {chisels > 0 && (
        <span class="pg-coin" tabIndex={0} {...tipProps('Moon Chisels', 'A rare find in the chests of the blood towers. One carves a shard of a stone on the board to the colour a dark line needs: tap the line.')}>
          <Sprite name="chisel" size={16} /> <b>{chisels}</b>
        </span>
      )}
    </span>
  );
}

/**
 * What the whole board gives now, a figure a kind of stone: the stats the small stones add and each large stone's
 * power. With a change weighed, a figure that moves shows what it was and what it would be.
 */
function BoardGives({ p, after }: { p: Penta; after: Penta | null }) {
  const now = stonePowers({ penta: p });
  const then = after ? stonePowers({ penta: after }) : now;
  const lit = litCount(p);
  const bound = pactOf(p, p.bound);
  const cell = (kind: StoneKind) => {
    const key = POWER_KEY[kind];
    const [a, b] = [now[key], then[key]];
    const moved = Math.abs(a - b) > 1e-9;
    const big = STONES[kind].big;
    return (
      <div
        key={kind}
        class={`pg-gv ${moved ? (b > a ? 'up' : 'down') : ''} ${!b && !moved ? 'zero' : ''}`}
        tabIndex={0}
        {...tipProps(STAT[kind].label, `${STAT[kind].what} ${big ? (a ? '' : `No ${STONES[kind].name} is set on its point.`) : `From the ${STONES[kind].name}s set on the crossings.`}`.trim())}
      >
        <span>{STAT[kind].short}</span>
        <div>
          {moved && <s>{a ? figure(kind, a) : '–'}</s>}
          <b style={{ color: moved ? undefined : STONE_INK[kind] }}>{b || moved ? figure(kind, b) : '–'}</b>
        </div>
      </div>
    );
  };
  return (
    <div class="pg-gives">
      {SMALL_STONES.map(cell)}
      {BIG_STONES.map(cell)}
      {(answered(p) > 0 || lit >= 15) && (
        <button type="button" class="pg-pactline" data-track="penta-pactline" onClick={() => pentaTab('pacts')}>
          <em>Pact</em>
          <span>{bound ? `${lit < LINES.length ? 'Asleep until all 20 lines are lit · ' : ''}${PACTS[bound.id].name}${lit >= LINES.length && pactPowers({ penta: p }) ? ` · ${pactText(bound)}` : ''}` : answered(p) > 0 ? 'None bound' : 'A demon answers at 20 lines'}</span>
        </button>
      )}
    </div>
  );
}

/** The panel's close button: puts down whatever is picked. */
function CloseBtn() {
  return (
    <button type="button" class="pg-x" aria-label="Close" data-track="penta-close" onClick={pentaClose}>
      ×
    </button>
  );
}

/** What a change does, a line a thing that moves: each figure of the board, the lines lit, the pact. Nothing for a change that moves nothing. */
function moves(p: Penta, after: Penta): { key: string; good: boolean; words: string; to: string }[] {
  const [a, b] = [stonePowers({ penta: p }), stonePowers({ penta: after })];
  const [n0, n1] = [litCount(p), litCount(after)];
  const out: { key: string; good: boolean; words: string; to: string }[] = [];
  for (const kind of KIND_ORDER) {
    const [x, y] = [a[POWER_KEY[kind]], b[POWER_KEY[kind]]];
    if (Math.abs(x - y) < 1e-9) continue;
    out.push({ key: kind, good: y > x, words: `${STAT[kind].short} ${x ? figure(kind, x) : '–'} →`, to: y ? figure(kind, y) : '–' });
  }
  if (n1 !== n0) out.push({ key: 'lines', good: n1 > n0, words: `Lines ${n0} →`, to: String(n1) });
  if (p.bound && n0 >= LINES.length && n1 < LINES.length) out.push({ key: 'pact', good: false, words: 'Your pact', to: 'sleeps' });
  if (p.bound && n0 < LINES.length && n1 >= LINES.length) out.push({ key: 'pact', good: true, words: 'Your pact', to: 'wakes' });
  return out;
}

/** A change in plain lines, the board's figures that move first (`moves`). */
function Verdict({ p, after }: { p: Penta; after: Penta }) {
  const list = moves(p, after);
  return (
    <div class="pg-verdict">
      {list.length === 0 && <span class="dim">Changes nothing</span>}
      {list.map((m) => (
        <span key={m.key} class={m.good ? 'good' : 'bad'}>
          {m.words} <b>{m.to}</b>
        </span>
      ))}
    </div>
  );
}

/** What a pouch stone is to the board, for its tip and its card: better than what sits at its place, spare, or neither. */
function standing(p: Penta, s: Stone, better: Map<number, number>): string {
  const place = better.get(s.id);
  if (place !== undefined) {
    const there = stoneById(p, p.board[place]);
    return there && there.tier >= s.tier ? `Lights more lines than your ${nameOf(there)}` : `Better than ${there ? `your ${nameOf(there)}` : 'an empty place'}`;
  }
  if (s.junk || (isSpare(p, s) && pentaLights(p).get(s.id) === -1)) return 'Spare: no better than what is set';
  return 'Not better right now';
}

/** A stone of the pouch as a cell: its art, its tier and the mark of a better stone. Its tip says what it does and what it is to the board. */
function Cell({ p, s, better, on, dim, place }: { p: Penta; s: Stone; better: Map<number, number>; on: boolean; dim?: boolean; place?: number }) {
  const up = better.has(s.id);
  const tip = () => {
    const at = place !== undefined && fits(place, s.kind) ? place : (better.get(s.id) ?? bestPlaceFor(p, s.id));
    const way = putWay(p, at, s.id);
    const burn = way ? burnAt(way.after, at) : STONE_BASE;
    return `${stoneText(s.kind, stoneValue(s.kind, s.tier, burn))}. ${standing(p, s, better)}.`;
  };
  return (
    <button
      type="button"
      class={`pg-cell ${on ? 'on' : ''} ${up ? 'up' : ''} ${dim ? 'dimmed' : ''}`}
      aria-pressed={on}
      aria-label={nameOf(s)}
      data-track="penta-stone"
      data-tip={nameOf(s)}
      onClick={() => pentaPick(s.id, place ?? better.get(s.id))}
      {...tipHandlers((el) => showTip(el, { kind: 'text', title: nameOf(s), body: tip() }))}
    >
      <StoneImg s={s} />
      <span class="pg-ct">{TIER[s.tier]}</span>
      {up && <i class="pg-mark" aria-hidden="true" />}
    </button>
  );
}

/**
 * A stone picked in the pouch: one line on what it is to the board, what setting it would change, and one Set (the
 * game picks the way in, `putWay`; a Set that would lower the lines or put the bound pact to sleep asks first). The
 * board shows it done.
 */
function StoneCard({ p, s, target, pre }: { p: Penta; s: Stone; target: number; pre: Preview | null }) {
  const there = stoneById(p, p.board[target]);
  const [now, then] = [litCount(p), pre ? litCount(pre.after) : litCount(p)];
  const good = !!pre && (boardWorth(pre.after).worth > boardWorth(p).worth + 1e-9 || then > now);
  const sleeps = !!p.bound && now >= LINES.length && then < LINES.length;
  const risky = then < now || sleeps;
  const key = `penta-put:${target}:${s.id}`;
  const armed = ui.upgrades?.arm?.id === key;
  const cost = pre?.graft ? (pre.cost ?? graftCost(s)) : 0;
  return (
    <div class="upg-card pg-card">
      <div class="pg-chead">
        <span class="pg-artbox">
          <StoneImg s={s} />
        </span>
        <div class="pg-ctitle">
          <b style={{ color: STONE_INK[s.kind] }}>{nameOf(s)}</b>
          <span class="pg-where">{good ? (there ? `${there.tier >= s.tier && then > now ? 'Lights more lines than' : 'Better than'} your ${nameOf(there)}` : `Fills ${placeWords(p, target)}`) : there ? `No better than your ${nameOf(there)}` : `Fits ${placeWords(p, target)}`}</span>
        </div>
        <CloseBtn />
      </div>
      {pre ? <Verdict p={p} after={pre.after} /> : <div class="pg-verdict dim">It cannot be set there.</div>}
      <div class="row pg-acts">
        {pre && (
          <button
            type="button"
            class={`upg-btn pg-go ${armed ? 'armed' : good ? 'amber' : ''}`}
            data-track={armed ? 'penta-set-confirm' : 'penta-set'}
            onClick={() => pressTwice(key, risky, () => pentaPut(target, s.id))}
            {...tipProps(
              'Set',
              (pre.graft && there
                ? `It takes the place of your ${nameOf(there)} and keeps that stone's shards, so its lines stay lit, for ${fmt(cost)} dust. The old stone is used up.`
                : there
                  ? `It takes the place of your ${nameOf(there)}, which goes back to the pouch. Free.`
                  : 'Free; it can be taken out again.') + (risky ? (armed ? ' Press again to set it.' : ' It would leave fewer lines lit: the first press asks, the second sets it.') : ''),
            )}
          >
            {armed ? `Set? Lines ${now} → ${then}` : 'Set'}
            {!armed && cost > 0 && (
              <>
                {' '}
                · {fmt(cost)}
                <i class="pg-dusticon" aria-hidden="true" />
              </>
            )}
          </button>
        )}
        <span class="pg-sp" />
        <button type="button" class="upg-btn small pg-quiet" data-track="penta-grind-one" onClick={() => pentaGrindThese([s.id])} {...tipProps('Grind', `Grinds it to ${fmt(grindOf(s.tier))} dust. The pouch's Undo brings it back while the dust is unspent.`)}>
          Grind · +{fmt(grindOf(s.tier))}
          <i class="pg-dusticon" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** The place picked on the board: the stone set there and what it gives, the better stones waiting for it, and taking it out; or, empty, what fits it. */
function PlaceCard({ p, place, better }: { p: Penta; place: number; better: Map<number, number> }) {
  const s = stoneById(p, p.board[place]);
  const kind = PLACES[place].kind;
  const rank = (x: Stone) => (better.get(x.id) === place ? 0 : better.has(x.id) ? 1 : 2);
  const fit = pouchOf(p)
    .filter((x) => !x.junk && fits(place, x.kind))
    .sort((a, b) => rank(a) - rank(b) || b.tier - a.tier || a.id - b.id);
  const where = placeWords(p, place).replace(/^the /, '');
  if (!s)
    return (
      <div class="upg-card pg-card">
        <div class="pg-chead">
          <div class="pg-ctitle">
            <b>{kind ? `A ${STONES[kind].name} sits here` : 'Any small stone sits here'}</b>
            <span class="pg-where">{where} · empty</span>
          </div>
          <CloseBtn />
        </div>
        {fit.length ? (
          <div class="pg-mini">
            {fit.slice(0, 8).map((x) => (
              <Cell key={x.id} p={p} s={x} better={better} on={false} place={place} />
            ))}
          </div>
        ) : (
          <span class="fs16 dim">None in the pouch yet. Every blood tower can drop one.</span>
        )}
      </div>
    );
  const lines = PLACE_LINES[place].filter((line) => settle(p).lit[line]).length;
  const ups = fit.filter((x) => better.get(x.id) === place);
  return (
    <div class="upg-card pg-card">
      <div class="pg-chead">
        <span class="pg-artbox">
          <StoneImg s={s} />
        </span>
        <div class="pg-ctitle">
          <b style={{ color: STONE_INK[s.kind] }}>{nameOf(s)}</b>
          <span class="pg-where">{where}</span>
        </div>
        <CloseBtn />
      </div>
      <div class="pg-verdict">
        <span>{stoneText(s.kind, stoneValue(s.kind, s.tier, burnAt(p, place)))}</span>
        <span class="pg-burn" tabIndex={0} {...tipProps(`${lines} of its 4 lines lit`, `A stone gives ${Math.round(STONE_BASE * 100)}% of its power alone, and ${Math.round(STONE_LINE * 100)}% more for every lit line it meets. ${STAT[s.kind].what}`)}>
          <Veins n={lines} /> {lines} of 4 lines lit
        </span>
      </div>
      {ups.length > 0 && (
        <div class="pg-chead">
          <span class="fs16 good">▲ Better in the pouch</span>
          <div class="pg-mini">
            {ups.slice(0, 5).map((x) => (
              <Cell key={x.id} p={p} s={x} better={better} on={false} place={place} />
            ))}
          </div>
        </div>
      )}
      <div class="row pg-acts">
        <span class="pg-sp" />
        <button type="button" class="upg-btn small pg-quiet" data-track="penta-out" onClick={() => pentaTakeOut(place)} {...tipProps('Take out', 'It goes back to the pouch. Free.')}>
          Take out
        </button>
      </div>
    </div>
  );
}

/** Every better stone at once, shown on the board: what it changes, and doing it. */
function BulkCard({ p, pre }: { p: Penta; pre: Preview }) {
  const n = pre.n ?? 0;
  const cost = pre.cost ?? 0;
  return (
    <div class="upg-card pg-card">
      <div class="pg-chead">
        <div class="pg-ctitle">
          <span class="pg-h">Preview</span>
          <b>
            Set {n} better {n === 1 ? 'stone' : 'stones'}
          </b>
        </div>
        <CloseBtn />
      </div>
      <Verdict p={p} after={pre.after} />
      {(pre.left ?? 0) > 0 && (
        <span class="fs16 dim">
          {pre.left} more {pre.left === 1 ? 'waits' : 'wait'} for dust.
        </span>
      )}
      <div class="row pg-acts">
        <button type="button" class="upg-btn pg-go amber" data-track="penta-put-all" onClick={pentaPutAll} {...tipProps('Do it', 'Each stone goes in the way that leaves the board worth the most: into an empty place, or over its own kind at a lower tier. What a stone replaces goes back to the pouch, or is used up where dust keeps its shards.')}>
          Do it{' '}
          {cost > 0 ? (
            <>
              · {fmt(cost)}
              <i class="pg-dusticon" aria-hidden="true" />
            </>
          ) : (
            '· free'
          )}
        </button>
        <button type="button" class="upg-btn small pg-quiet" data-track="penta-put-all-no" onClick={pentaClose}>
          Not now
        </button>
      </div>
    </div>
  );
}

/** The words of the vision's tip: what it weighs and what it costs. */
const VISION_RULE =
  'The moon shows the best way it finds to lay the stones you hold, set and in the pouch: higher tiers and more lines lit, and with a pact bound all twenty lines first. A crossing keeps the kind of stone it holds. It costs soul power every time, whatever it finds, more for each tier of your highest stone; laying what it shows is free.';

/** The vision: the board's own meditation. Pay soul power, see the best arrangement found on the board, lay it or let it go. */
function VisionCard({ p, u, pre }: { p: Penta; u: UpgradesView; pre: Preview | null }) {
  const v = visionOf(p);
  const why = visionProblem(p);
  const seeking = u.seeking != null;
  const n = v?.moves.length ?? 0;
  return (
    <div class="upg-card pg-card">
      <div class="pg-chead">
        <div class="pg-ctitle">
          <span class="pg-h" tabIndex={0} {...tipProps('Vision', VISION_RULE)}>
            The vision
          </span>
          <b>{seeking ? 'The moon turns the stones over' : v ? (n ? `${n} ${n === 1 ? 'place changes' : 'places change'}` : 'The moon finds nothing better') : 'Ask the moon for the best board'}</b>
        </div>
        <CloseBtn />
      </div>
      {seeking ? (
        <div class="pg-seek" role="progressbar" aria-label="The vision is forming" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((u.seeking ?? 0) * 100)}>
          <i>
            <b style={{ transform: `scaleX(${u.seeking ?? 0})` }} />
          </i>
        </div>
      ) : v ? (
        <>
          {pre ? <Verdict p={p} after={pre.after} /> : <span class="fs16 dim">Your board is the best your stones make.</span>}
          <div class="row pg-acts">
            {n > 0 && (
              <button type="button" class="upg-btn pg-go amber" data-track="penta-vision-take" onClick={pentaTakeVision} {...tipProps('Lay it', 'Sets the board as the vision shows. Free; what it replaces goes back to the pouch.')}>
                Lay it
              </button>
            )}
            <button type="button" class="upg-btn small pg-quiet" data-track="penta-vision-drop" onClick={pentaDropVision}>
              {n > 0 ? 'Let it go' : 'Done'}
            </button>
          </div>
        </>
      ) : (
        <div class="row pg-acts">
          <button type="button" class={`upg-btn pg-go ${why ? 'off' : 'amber'}`} data-track="penta-vision" {...guarded(why, pentaVision)} {...tipProps('Seek a vision', both(VISION_RULE, why))}>
            Vision · {fmt(visionCost(p))} soul
          </button>
        </div>
      )}
      {answered(p) > 0 && !seeking && (
        <button type="button" class="pg-rowb pick" data-track="penta-vision-pacts" onClick={() => pentaTab('pacts')}>
          <i class="pg-ri gem" aria-hidden="true" />
          <span>Which pact is best? The moon weighs them too</span>
          <em>Pacts ›</em>
        </button>
      )}
    </div>
  );
}

/**
 * Nothing picked: what there is to do on the board, a row a thing, the most worth first. Only "Set all" is loud; the
 * rest lead to the place, the line or the panel that does it.
 */
function IdleCard({ p, u, better }: { p: Penta; u: UpgradesView; better: Map<number, number> }) {
  const { lit } = settle(p);
  const n = litCount(p);
  const dark = LINES.map((_, i) => i).filter((i) => !lit[i] && LINES[i].every((place) => p.board[place] != null));
  const waits = new Set(better.values());
  const empty = PLACES.map((_, i) => i).filter((i) => p.board[i] == null && !waits.has(i));
  const full = p.board.every((id) => id != null);
  const v = visionOf(p);
  const news = pactNews(p);
  const bound = pactOf(p, p.bound);
  const pick = pactVisionOf(p)?.best;
  const cost = visionCost(p);
  const why = visionProblem(p);
  const first = [...better][0];
  const rows: ComponentChildren[] = [];
  if (news)
    rows.push(
      <button type="button" key="news" class="pg-rowb pick" data-track="penta-idle-pacts" onClick={() => pentaTab('pacts')}>
        <i class="pg-ri gem amber" aria-hidden="true" />
        <span>A demon has answered</span>
        <em>Pacts ›</em>
      </button>,
    );
  if (v || u.seeking != null)
    rows.push(
      <button type="button" key="vision" class="pg-rowb pick" data-track="penta-idle-vision-look" onClick={() => pentaTab('vision')}>
        <i class="pg-ri soul" aria-hidden="true" />
        <span>A vision waits</span>
        <em>Look ›</em>
      </button>,
    );
  if (better.size)
    rows.push(
      <div key="better" class="pg-rowb">
        <i class="pg-mark" aria-hidden="true" />
        <span>
          <b class="n">{better.size}</b> better {better.size === 1 ? 'stone' : 'stones'} in the pouch
        </span>
        <button type="button" class="upg-btn small amber" data-track={better.size === 1 ? 'penta-idle-show' : 'penta-idle-set-all'} onClick={() => (better.size === 1 ? pentaPick(first[0], first[1]) : pentaBulk(true))} {...tipProps(better.size === 1 ? 'Show' : 'Set all', 'The board shows it done first. Nothing changes until you say so.')}>
          {better.size === 1 ? 'Show' : 'Set all'}
        </button>
      </div>,
    );
  if (dark.length)
    rows.push(
      <button type="button" key="dark" class="pg-rowb pick" data-track="penta-idle-dark" onClick={() => pentaFix(dark[0])}>
        <i class="pg-ri dash" aria-hidden="true" />
        <span>
          <b class="n">{dark.length}</b> dark {dark.length === 1 ? 'line' : 'lines'} between stones
        </span>
        <em>How to light ›</em>
      </button>,
    );
  if (empty.length)
    rows.push(
      <button type="button" key="empty" class="pg-rowb pick" data-track="penta-idle-empty" onClick={() => pentaTap(empty[0], false)}>
        <i class="pg-ri ring" aria-hidden="true" />
        <span>
          <b class="n">{empty.length}</b> empty {empty.length === 1 ? 'place' : 'places'}, nothing in the pouch fits
        </span>
        <em>›</em>
      </button>,
    );
  if (full && !v && u.seeking == null)
    rows.push(
      <div key="seek" class="pg-rowb">
        <i class="pg-ri soul" aria-hidden="true" />
        <span>Ask the moon for the best board</span>
        <button type="button" class={`upg-btn small ${why ? 'off' : ''}`} data-track="penta-vision" {...guarded(why, pentaVision)} {...tipProps('Seek a vision', both(VISION_RULE, why))}>
          Vision · {fmt(cost)} soul
        </button>
      </div>,
    );
  if (n >= LINES.length && !news)
    rows.push(
      <button type="button" key="pacts" class="pg-rowb pick" data-track="penta-idle-pacts" onClick={() => pentaTab('pacts')}>
        <i class="pg-ri gem" aria-hidden="true" />
        <span>
          Every line is lit. {bound ? `Bound: ${PACTS[bound.id].name}` : 'No pact is bound'}
          {pick && pick.id !== bound?.id ? `. The moon picks ${PACTS[pick.id].name}` : pick?.offer ? '. The moon picks its new roll' : ''}
        </span>
        <em>{answered(p) && !pick ? 'Which is best? ›' : 'Pacts ›'}</em>
      </button>,
    );
  return (
    <div class="upg-card pg-card idle">
      {rows.length ? <div class="pg-rows">{rows}</div> : <span class="fs16 dim">{p.stones.length ? 'Nothing in the pouch is better. More stones drop in the blood towers.' : 'Stones of power drop in the blood towers. Set them here.'}</span>}
    </div>
  );
}

/**
 * The pouch: the better stones first, then the rest by tier, then the spare ones (no better than what is set, and
 * lighting no line) apart, to be ground at one press, with the switch that grinds such stones as they drop.
 */
function Pouch({ p, u, kind, picked, better }: { p: Penta; u: UpgradesView; kind: PanelKind; picked: Stone | undefined; better: Map<number, number> }) {
  const held = pouchOf(p);
  const lights = pentaLights(p);
  const lit = litCount(p);
  // Every stone is weighed again, a few a frame, when the page opens and when the board changes: until its turn a
  // stone stays where it was, and one not weighed yet waits with the spare, where nearly all of them end.
  const last = useRef(new Map<number, number>());
  for (const [id, at] of lights) last.current.set(id, at);
  const isSpareNow = (s: Stone) => !!s.junk || (!better.has(s.id) && isSpare(p, s) && (lights.get(s.id) ?? last.current.get(s.id) ?? -1) === -1);
  const order = (a: Stone, b: Stone) => b.tier - a.tier || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.id - b.id;
  const spare = held.filter(isSpareNow).sort(order);
  const keep = held.filter((s) => !isSpareNow(s)).sort((a, b) => Number(better.has(b.id)) - Number(better.has(a.id)) || order(a, b));
  const dust = spare.reduce((n, s) => n + grindOf(s.tier), 0);
  const full = held.length >= POUCH_CAP - 6;
  // With a place picked, the stones that do not fit it step back.
  const dim = (s: Stone) => kind === 'place' && !fits(u.place, s.kind);
  const cell = (s: Stone) => <Cell key={s.id} p={p} s={s} better={better} on={picked?.id === s.id} dim={dim(s)} />;
  return (
    <div class="upg-card pg-pouch">
      <div class="row pg-pouchhead">
        <span class="upg-lbl" tabIndex={0} {...tipProps('The pouch', `Stones found in the blood towers wait here, up to ${POUCH_CAP}. With the pouch full, spare stones are ground first to make room for a better one. ${tierSource(hero(game).towerId)}`)}>
          Pouch
        </span>
        <span class={`pg-cap ${full ? 'full' : ''}`} role="img" aria-label={`Pouch: ${held.length} of ${POUCH_CAP} places used`}>
          <i>
            <b style={{ transform: `scaleX(${Math.min(1, held.length / POUCH_CAP)})` }} />
          </i>
          <span>
            <b>{held.length}</b> / {POUCH_CAP}
          </span>
        </span>
      </div>
      <div class="pg-shelves">
        {held.length === 0 && (
          <span class="dim fs16">
            Empty. Stones drop in the blood towers: one in {Math.round(1 / STONE_DROP)} kills, more from elites and bosses. {tierOdds(hero(game).towerId) || tierSource()}
          </span>
        )}
        {keep.length > 0 && (
          <div class="pg-cells" role="group" aria-label="Stones in the pouch">
            {keep.map(cell)}
          </div>
        )}
        <div class="pg-sparehead">
          <span class="upg-lbl soft" tabIndex={0} {...tipProps('Spare stones', `No better than what is set anywhere they fit, and a Set of one lights no line${lit < LINES.length ? ' (a stone with a prismatic shard is kept while a line is dark)' : ''}. They are worth their dust: 2, 4, 8, 16 or 32 by tier.`)}>
            Spare · {spare.length}
          </span>
          {spare.length > 0 && (
            <button type="button" class="upg-btn small" data-track="penta-grind-spare" onClick={() => pentaGrindThese(spare.filter((s) => s.junk || lights.has(s.id)).map((s) => s.id))} {...tipProps('Grind the spare', 'Grinds every spare stone to dust. Undo brings them back while the dust is unspent.')}>
              Grind · +{fmt(dust)}
              <i class="pg-dusticon" aria-hidden="true" />
            </button>
          )}
          {p.ground && (
            <button type="button" class="upg-btn small" data-track="penta-undo" onClick={pentaUndo} {...tipProps('Undo', 'Puts the stones of the last grind back, while their dust is unspent.')}>
              Undo
            </button>
          )}
          <button
            type="button"
            class={`pg-sw ${p.auto ? 'on' : ''}`}
            role="switch"
            aria-checked={!!p.auto}
            data-track="penta-auto"
            onClick={() => pentaAuto(!p.auto)}
            {...tipProps('Grind spare stones as they drop', `${p.auto ? 'On' : 'Off'}. With it on, a stone found that is no better than what is set and lights no line goes straight to dust and never reaches the pouch. The stones already here are left alone.`)}
          >
            as they drop <i aria-hidden="true" />
          </button>
        </div>
        {spare.length > 0 && (
          <div class="pg-cells spare" role="group" aria-label="Spare stones">
            {spare.map(cell)}
          </div>
        )}
      </div>
    </div>
  );
}

/** The fixes of the line picked, kept while the board stands as it did: working them out is a few searches. */
let fixesKept: { p: Penta; rev: number; line: number; fixes: LineFixes | null } | null = null;
function fixesOf(p: Penta, line: number): LineFixes | null {
  if (!fixesKept || fixesKept.p !== p || fixesKept.rev !== p.rev || fixesKept.line !== line) fixesKept = { p, rev: p.rev, line, fixes: lineFixes(p, line) };
  return fixesKept.fixes;
}
/**
 * A dark line picked on the board: the colours its two stones show it, and every way to light it as a row with its
 * button, the surest first: a stone from the pouch, a carving, a recut with its chances.
 */
function LineCard({ p, line, see }: { p: Penta; line: number; see: { place: number; id: number } | null }) {
  const fx = fixesOf(p, line);
  if (!fx) return null;
  const now = litCount(p);
  const shardWords = (c: number | null) => (c === null ? 'nothing' : shardName(c).toLowerCase());
  const row = (key: string, gem: ComponentChildren, words: ComponentChildren, button: ComponentChildren, show?: { place: number; id: number }) => (
    <div key={key} class={`pg-fixrow ${show && see?.place === show.place && see.id === show.id ? 'on' : ''}`} onPointerEnter={show && (() => pentaSee(show))} onPointerLeave={show && (() => pentaSee(null))}>
      <span class="pg-fixgem">{gem}</span>
      <span class="pg-fixwords">{words}</span>
      {button}
    </div>
  );
  // A carving is sure and loses nothing: it comes after the stones that are no step down, before those that are.
  const carveRow =
    fx.carve &&
    row(
            'carve',
            <ShardGem c={fx.carve.colour} />,
            <>
              Carve the shard of {placeWords(p, fx.carve.place)} {shardName(fx.carve.colour).toLowerCase()}
              <span class="dim"> · sure</span>
            </>,
            <button type="button" class="upg-btn small" data-track="penta-line-carve" onClick={() => pentaCarve(fx.carve!.id, fx.carve!.shard, fx.carve!.colour)} {...tipProps('Carve', 'Spends one Moon Chisel. For good.')}>
              <Sprite name="chisel" size={16} /> Carve
            </button>,
          );
  return (
    <div class="upg-card pg-card pg-linecard">
      <div class="pg-chead">
        <div class="pg-ctitle">
          <span class="pg-h">A dark line</span>
          <b>
            {placeWords(p, fx.ends[0]).replace(/^the /, '')} to {placeWords(p, fx.ends[1]).replace(/^the /, '')}
          </b>
        </div>
        <CloseBtn />
      </div>
      {fx.empty >= 0 ? (
        <span class="fs16 dim">It ends at {placeWords(p, fx.empty)}, which holds no stone.</span>
      ) : (
        <span class="pg-faces">
          <ShardGem c={fx.faces[0]!} /> {shardWords(fx.faces[0])} meets <ShardGem c={fx.faces[1]!} /> {shardWords(fx.faces[1])}
          <span class="dim"> · it lights where the two match</span>
        </span>
      )}
      <div class="pg-fixes">
        {[false, true].map((low) => [
          low && carveRow,
          ...fx.sets.map((f) => {
          const s = stoneById(p, f.id)!;
          const there = stoneById(p, p.board[f.place]);
          const lower = !!there && s.tier < there.tier;
          if (lower !== low) return null;
          return row(
            `set${f.place}:${f.id}`,
            <StoneImg s={s} size={30} />,
            <>
              Set the {STONES[s.kind].name} {TIER[s.tier]} on {placeWords(p, f.place)}
              <span class={lower ? 'amber' : 'dim'}>
                {' '}
                · {now} → {f.lit} lines{lower ? ` · a tier lower than the ${TIER[there.tier]} there` : there && s.tier > there.tier ? ' · a tier higher' : ''}
              </span>
            </>,
            <button type="button" class={`upg-btn small ${lower ? '' : 'amber'}`} data-track="penta-line-set" onFocus={() => pentaSee({ place: f.place, id: f.id })} onBlur={() => pentaSee(null)} onClick={() => pentaSet(f.place, f.id)}>
              Set
            </button>,
            { place: f.place, id: f.id },
          );
          }),
        ])}
        {fx.empty >= 0 && fx.sets.length === 0 && <span class="fs16 dim">Nothing in the pouch fits there yet.</span>}
        {fx.recuts.map((f) => {
          const s = stoneById(p, f.id)!;
          const why = recutProblem(p, f.id, f.shard);
          return row(
            `recut${f.place}`,
            <ShardGem c={s.shards[f.shard]} />,
            <>
              Recut the {shardName(s.shards[f.shard]).toLowerCase()} shard of {placeWords(p, f.place)}
              <span class="dim">
                {' '}
                · lights more {oneIn(f.more)}
                {f.fewer > 0 ? ` · darkens a line ${oneIn(f.fewer)}` : ''}
              </span>
            </>,
            <button type="button" class={`upg-btn small ${why ? 'off' : ''}`} data-track="penta-line-recut" {...guarded(why, () => pentaRecut(f.id, f.shard))} {...tipProps('Recut', both('Its colour comes out anew, at random; it may come out the same.', why))}>
              Recut {fmt(f.cost)}
              <i class="pg-dusticon" aria-hidden="true" />
            </button>,
          );
        })}
      </div>
    </div>
  );
}

const rollText = (kind: '%' | 's' | 'n', v: number) => (kind === '%' ? `${r1(v * 100)}%` : kind === 's' ? `${r1(v)} s` : r1(v));

/** How good a pact's roll is: each figure with a bar for where it fell in its range (full is the best end). */
function Rolls({ pact }: { pact: Pact }) {
  const def = PACTS[pact.id];
  return (
    <div class="pg-rolls">
      {def.rolls.map(([worst, best], i) => (
        <div key={i} class="pg-roll">
          <span>{rollText(def.kinds[i], pactFigure(pact, i))}</span>
          <i>
            <b style={{ transform: `scaleX(${Math.max(0, Math.min(1, pact.q[i] ?? 0))})` }} />
          </i>
          <span class="dim">
            {rollText(def.kinds[i], Math.min(worst, best))}–{rollText(def.kinds[i], Math.max(worst, best))}
          </span>
        </div>
      ))}
    </div>
  );
}

/** The words of the vision of the pacts' tip: what it weighs and what it costs. */
const PACT_VISION_RULE =
  'The moon plays your climbs in the place you stand with each pact bound in turn, with its figures and with any new roll waiting on offer, and with no pact, on the same luck, and says which takes you deepest. Tithe brings soul power, which it does not count. It costs as the board\'s vision does, paid when it lands.';

/** Where a pact or roll stands in the last vision of the pacts: its gain over no pact, and the moon's pick. */
function PactGain({ row, best, tower, climbs }: { row: PactWeighed | undefined; best: PactWeighed | null; tower: string; climbs: number }) {
  if (!row) return null;
  const top = !!best && (row === best || pactAlike(row, best));
  const sure = row.gain - 2 * row.error > 0;
  const where = TOWERS[tower]?.name ?? 'there';
  return (
    <span
      class={`pg-vgain ${top ? 'top' : sure ? 'good' : 'dim'}`}
      tabIndex={0}
      {...tipProps(
        top ? (row === best ? "The moon's pick" : 'As good as the pick') : 'The vision',
        `Over ${climbs} climbs in ${where.replace(/^The /, 'the ')}, against no pact: ${gainText(row.gain, tower)} a climb (luck could move it ${gainText(row.error, tower).slice(1)}).` +
          (top && row !== best ? ' Too close to the pick for the climbs played to tell apart.' : '') +
          (!sure ? ' Not surely better than no pact.' : ''),
      )}
    >
      {top && <i class="pg-ri soul" aria-hidden="true" />}
      {top ? (row === best ? 'Best ' : 'As good ') : ''}
      {sure ? gainText(row.gain, tower) : 'no sure gain'}
    </span>
  );
}

/** The vision of the pacts at the head of the Pacts panel: ask it, watch it weigh, read its pick. */
function PactVisionHead({ p }: { p: Penta }) {
  const share = pactVisionShare(p);
  const v = pactVisionOf(p);
  const why = pactVisionProblem(p);
  if (!answered(p)) return null;
  const best = v?.best ?? null;
  const alike = best ? v!.rows.filter((r) => r !== best && pactAlike(r, best)) : [];
  // One press to follow the pick: keep its new roll, or bind it (asking first when it replaces a bound pact).
  // When luck cannot tell the pick from the pact bound, nothing is worth changing.
  const keepBound = !!best && alike.some((r) => r.id === p.bound && !r.offer);
  const follow = !best || keepBound ? null : best.offer ? (
    <button type="button" class="upg-btn small amber" data-track="pact-vision-keep" onClick={() => pentaKeepRoll(best.id)} {...tipProps('Keep new', `Keeps the new roll of ${PACTS[best.id].name} in place of its old figures. Bind it after.`)}>
      Keep new
    </button>
  ) : p.bound !== best.id ? (
    <button
      type="button"
      class={`upg-btn small ${armedBind(best.id) ? 'armed' : 'amber'}`}
      data-track={armedBind(best.id) ? 'pact-vision-bind-confirm' : 'pact-vision-bind'}
      {...guarded(bindProblem(p, best.id), () => pressTwice(`pact-bind:${best.id}`, !!p.bound, () => pentaBind(best.id)))}
      {...tipProps(`Bind ${PACTS[best.id].name}`, p.bound ? `It takes the place of ${PACTS[p.bound].name}, whose figures are kept. The first press asks, the second binds it.` : 'Binding is free.')}
    >
      {armedBind(best.id) ? `Replace ${PACTS[p.bound!].name}?` : 'Bind it'}
    </button>
  ) : null;
  const ask = (
    <button type="button" class={`upg-btn small ${why ? 'off' : v ? '' : 'amber'}`} data-track="penta-pact-vision" {...guarded(why, () => {
        pentaGaze();
        seekPactVision();
      })} {...tipProps('Which pact is best?', both(PACT_VISION_RULE, why))}>
      {v ? 'Again' : 'Vision'} · {fmt(visionCost(p))} soul
    </button>
  );
  if (share != null)
    return (
      <div class="pg-seek" role="progressbar" aria-label="The moon weighs the pacts" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
        <span class="fs16 soft">The moon weighs the pacts…</span>
        <i>
          <b style={{ transform: `scaleX(${share})` }} />
        </i>
      </div>
    );
  return (
    <div class="pg-vhead">
      <i class="pg-ri soul" aria-hidden="true" />
      <span class="fs16">
        {!v ? (
          <span class="soft">Ask the moon which pact and roll serve you best here.</span>
        ) : best ? (
          <>
            <span class="soft">The moon's pick: </span>
            <b>
              {PACTS[best.id].name}
              {best.offer ? ' (its new roll)' : ''}
            </b>
            <span class="soft">
              {' '}
              · {gainText(best.gain, v.tower)} a climb in {(TOWERS[v.tower]?.name ?? 'there').replace(/^The /, 'the ')}
              {alike.length ? ` · as good: ${alike.map((r) => PACTS[r.id].name + (r.offer ? ' (new roll)' : r.id === p.bound ? ' (bound)' : '')).join(', ')}` : ''}
              {keepBound ? '. What you have bound serves as well' : ''}
              {p.bound === best.id && !best.offer ? ' · bound' : ''}
            </span>
          </>
        ) : (
          <span class="soft">No pact took you surely deeper than none{v.climbs ? ` in ${v.climbs} climbs` : ''}.</span>
        )}
        {v && v.unweighed > 0 && <span class="dim"> · {v.unweighed === 1 ? 'a roll' : `${v.unweighed} rolls`} on offer since</span>}
      </span>
      {follow}
      {ask}
    </div>
  );
}

const armedBind = (id: PactId) => ui.upgrades?.arm?.id === `pact-bind:${id}`;

/** One pact on the altar: what it does, the vision's word on it, its rolls, Bind, Reroll and Auto-reroll, and a new roll on offer. */
function PactRow({ p, id }: { p: Penta; id: PactId }) {
  const asleep = p.bound && litCount(p) < LINES.length;
  const seen = pactVisionOf(p);
  const gainOf = (offer: boolean) => (seen ? <PactGain row={seen.rows.find((r) => r.id === id && r.offer === offer)} best={seen.best} tower={seen.tower} climbs={seen.climbs} /> : null);
  const pact = pactOf(p, id)!;
  const on = p.bound === id;
  const bindWhy = bindProblem(p, id);
  const rollWhy = rerollProblem(p, id);
  const cost = bindCost(p, id);
  const offer = offerOf(pact);
  const autoWhy = autoRerollProblem(p, id);
  const chance = upgradeChance(pact);
  return (
    <div class={`pg-pact ${on ? 'on' : ''}`}>
      <div class="pg-pacttext" tabIndex={0} {...tipProps(PACTS[id].name, `${pactText(pact)}. ${pactRange(pact)}.`)}>
        <b>{PACTS[id].name}</b>
        <span class="fs16">{pactText(pact)}.</span>
      </div>
      {gainOf(false)}
      <Rolls pact={pact} />
      <div class="row pg-acts">
        {on ? (
          <span class="upg-lbl soft">{asleep ? 'Bound · asleep' : 'Bound'}</span>
        ) : (
          <button
            type="button"
            class={`upg-btn small ${bindWhy ? 'off' : armedBind(id) ? 'armed' : p.bound ? '' : 'amber'}`}
            data-track={armedBind(id) ? 'pact-bind-confirm' : 'pact-bind'}
            {...guarded(bindWhy, () => pressTwice(`pact-bind:${id}`, !!p.bound, () => pentaBind(id)))}
            {...tipProps(
              `Bind ${PACTS[id].name}`,
              both(
                (p.bound ? `One pact is bound at a time: it takes the place of ${PACTS[p.bound].name}, whose figures are kept should you bind it again. ` : '') +
                  (cost ? `Costs ${fmt(cost)} soul power.` : 'Binding is free.') +
                  (p.bound ? (armedBind(id) ? ' Press again to bind it.' : ' The first press asks, the second binds it.') : ''),
                bindWhy,
              ),
            )}
          >
            {armedBind(id) ? `Replace ${PACTS[p.bound!].name}?` : `${p.bound ? 'Bind instead' : 'Bind'}${cost ? ` ${fmt(cost)}` : ''}`}
          </button>
        )}
        <button
          type="button"
          class={`upg-btn small ${rollWhy ? 'off' : ''}`}
          data-track="pact-reroll"
          {...guarded(rollWhy, () => pentaReroll(id))}
          {...tipProps(
            'Reroll',
            both(
              `Rolls its figures anew for ${fmt(rerollCost(id))} soul power and shows the new roll beside this one: keep whichever you like. ${pactRange(pact)}.` +
                (offer ? ' Rerolling again replaces the roll on offer, not this one.' : ''),
              rollWhy,
            ),
          )}
        >
          {`Reroll ${fmt(rerollCost(id))}`}
        </button>
        <button
          type="button"
          class={`upg-btn small ${autoWhy ? 'off' : ''}`}
          data-track="pact-auto-reroll"
          {...guarded(autoWhy, () => pentaAutoReroll(id))}
          {...tipProps(
            'Auto-reroll',
            both(
              `Rerolls for ${fmt(rerollCost(id))} soul power a roll until one is better in every figure than the roll above, then asks whether to keep it. ` +
                `It stops after ${fmt(AUTO_REROLLS)} rolls or when soul power runs short. ` +
                (chance > 2 / 3 ? 'Most rolls are better.' : chance > 0 ? `About one roll in ${fmt(1 / chance)} is better.` : ''),
              autoWhy,
            ),
          )}
        >
          Auto-reroll
        </button>
      </div>
      {offer && (
        <div class="row pg-offer">
          <span class="fs16" tabIndex={0} {...tipProps('The new roll', `${pactText(offer)}. ${pactRange(offer)}. Keep it, or go back to the roll above; nothing changes until you choose.`)}>
            <span class="soft">New roll: </span>
            {pactText(offer)}.
          </span>
          {gainOf(true)}
          <button type="button" class="upg-btn small amber" data-track="pact-keep-roll" onClick={() => pentaKeepRoll(id)}>
            Keep new
          </button>
          <button type="button" class="upg-btn small" data-track="pact-drop-roll" onClick={() => pentaDropRoll(id)}>
            Keep old
          </button>
        </div>
      )}
    </div>
  );
}

/** Which demon offers a pact: its place in `DEMONS`. */
const demonOf = (id: PactId) => DEMONS.findIndex((d) => d.pacts.includes(id));

/** The moon's vision of the pacts as a scene on the altar (`render/pactVision.ts`), painted while the page is open. */
function SceneCanvas({ view }: { view: SceneView }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shown = useRef(view);
  shown.current = view;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const painter = scenePainter();
    // as tall as the stage asks, so the scene fills a tall stage too; the new height is set in a drawn frame
    const stage = ctx.canvas.parentElement;
    let want = stage ? sceneHeight(stage.clientWidth, stage.clientHeight) : SCENE_H;
    const watch = stage && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => (want = sceneHeight(stage.clientWidth, stage.clientHeight))) : null;
    if (stage) watch?.observe(stage);
    const stop = addPainter((now) => {
      if (ctx.canvas.height !== want) ctx.canvas.height = want;
      painter.paint(ctx, shown.current, now, reducedMotion());
    });
    return () => {
      stop();
      watch?.disconnect();
    };
  }, []);
  return <canvas ref={ref} class="pg-scene" width={SCENE_W} height={SCENE_H} aria-hidden="true" />;
}

/**
 * The pacts (the owner's pick of three designs, 2026-12-21: "the altar"): the page is the demons'. One stands on the
 * altar, large, the five wait in a row under it, and its three pacts stand beside it. While the moon weighs the pacts,
 * and after, until another demon is picked, the altar shows the vision: its eye sweeps the demons and holds on the pick.
 */
function Altar({ p, u }: { p: Penta; u: UpgradesView }) {
  const n = answered(p);
  const v = pactVisionOf(p);
  const share = pactVisionShare(p);
  const pick = v?.best ? demonOf(v.best.id) : -1;
  const sel = n ? Math.min(n - 1, u.demon ?? (pick >= 0 ? pick : p.bound ? demonOf(p.bound) : n - 1)) : 0;
  const gaze = !n || share != null || (!!u.gaze && !!v);
  const d = DEMONS[sel];
  const boundPact = pactOf(p, p.bound);
  const asleep = p.bound && litCount(p) < LINES.length;
  const next = DEMONS[n];
  const lore = (i: number) =>
    `A piece of the Unsealed: ${DEMONS[i].piece.replace(/^the Unsealed's /, 'its ')}. It answers a Pentagram whose every line is lit with every stone at tier ${TIER[DEMONS[i].tier]} or higher.`;
  const scene: SceneView = { state: share != null ? 'seek' : v?.best && n ? 'show' : 'rest', pick: Math.max(0, pick), answered: n };
  return (
    <div class="pg-altar">
      <div class="upg-card pg-altarcard">
        <div class="row pg-pouchhead">
          <span class="upg-lbl" tabIndex={0} {...tipProps('Pacts', `A demon answers when all twenty lines are lit and every stone is at its demon's tier (${TIER[DEMONS[0].tier]} for the first, ${TIER[DEMONS[DEMONS.length - 1].tier]} for the last). One pact is bound at a time, and it works only while all twenty lines are lit.`)}>
            Pacts
          </span>
          <span class="pg-sp" />
          <span class="pg-coin soul" tabIndex={0} {...tipProps('Soul power', 'From every kill in the blood towers: more in the later ones, twice from a boss. It rerolls pacts and pays for visions.')}>
            <b>{fmt(p.soul ?? 0)}</b> soul
          </span>
          <CloseBtn />
        </div>
        <div class={`pg-altarstage ${gaze ? 'gaze' : ''}`} style={{ '--dc': d.color }}>
          {gaze ? (
            <SceneCanvas view={scene} />
          ) : (
            <>
              <img class="pg-altarface" src={DEMON_FIGURES[sel]} alt="" draggable={false} />
              <div class="pg-altarname" tabIndex={0} {...tipProps(`${d.name}, ${d.title}`, lore(sel))}>
                <b style={{ color: d.color }}>{d.name}</b>
                <span>{d.title}</span>
              </div>
              {v && (
                <button type="button" class="pg-altareye" data-track="pact-gaze" aria-label="The moon's vision" onClick={pentaGaze} {...tipProps("The moon's vision", 'Shows the last vision of the pacts again.')}>
                  <i />
                </button>
              )}
            </>
          )}
        </div>
        <PactVisionHead p={p} />
        <div class="pg-demons" role="tablist" aria-label="The demons">
          {DEMONS.map((dd, i) => {
            const open = i < n;
            return (
              <button
                type="button"
                key={dd.name}
                role="tab"
                aria-selected={open && !gaze && i === sel}
                class={`pg-demontab ${open ? '' : 'shut'} ${open && !gaze && i === sel ? 'on' : ''}`}
                style={{ '--dc': dd.color }}
                data-track="pact-demon"
                aria-disabled={!open}
                onClick={() => open && pentaDemon(i)}
                {...tipProps(open ? `${dd.name}, ${dd.title}` : 'Not yet answered', open ? lore(i) : `It answers when every stone is tier ${TIER[dd.tier]} and all twenty lines are lit.`)}
              >
                {open ? <img src={DEMON_FACES[i]} alt="" draggable={false} /> : <span class="pg-demonlock">{TIER[dd.tier]}</span>}
                <span class="pg-demonname">{open ? dd.name : '?'}</span>
                {open && p.bound && dd.pacts.includes(p.bound) && <i class="pg-demonseal" aria-label="Bound" />}
                {open && i === pick && <i class="pg-demoneye" aria-label="The moon's pick" />}
              </button>
            );
          })}
        </div>
      </div>
      <div class="upg-card pg-pacts">
        <span class="fs15">
          {boundPact ? (
            <>
              <span class="soft">Bound: </span>
              {PACTS[boundPact.id].name} · {pactText(boundPact)}
            </>
          ) : (
            <span class="dim">None bound</span>
          )}
        </span>
        {asleep && <span class="fs15 amber">The pact sleeps until all twenty lines are lit.</span>}
        {n > 0 && (
          <div class="pg-demon">
            <span class="pix16b" style={{ color: d.color }} tabIndex={0} {...tipProps(`${d.name}, ${d.title}`, lore(sel))}>
              {d.name} <span class="soft fs15">{d.title}</span>
            </span>
            {d.pacts.map((id) => (
              <PactRow key={id} p={p} id={id} />
            ))}
          </div>
        )}
        {/* The next demon only, in one line (the Pacts label's tip gives the whole ladder): playtest Blood Moon round 2. */}
        {next && (
          <div class="pg-demon shut">
            <span class="dim fs16">
              Next: {next.name} answers when every stone is tier {TIER[next.tier]} and all twenty lines are lit.{' '}
              {next.tier <= STONE_TIERS && SET_TWO_ORDER[next.tier - 1] ? `Tier ${TIER[next.tier]} stones drop in ${TOWERS[SET_TWO_ORDER[next.tier - 1]].name.replace(/^The /, 'the ')}.` : ''}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function PentagramPage({ u }: { u: UpgradesView }) {
  const p = hero(game).penta;
  if (!p) return null;
  const picked = u.stone != null && !p.board.includes(u.stone) ? stoneById(p, u.stone) : undefined;
  const place = Math.max(0, Math.min(PLACES.length - 1, u.place));
  const target = picked ? targetOf(p, picked, place) : place;
  const better = betterOf(p);
  let kind: PanelKind = u.bulk ? 'bulk' : u.pentaTab === 'vision' ? 'vision' : u.pentaTab === 'pacts' ? 'pact' : picked ? 'stone' : u.fix != null && !settle(p).lit[u.fix] ? 'line' : u.find ? 'place' : 'idle';
  const pre = previewOf(p, u, kind, picked, target);
  // Nothing better is left to set (the last one went in some other way): the panel is free again.
  if (kind === 'bulk' && !pre) kind = 'idle';
  const hand = kind === 'stone' ? picked : undefined;
  if (kind === 'pact')
    return (
      <div class="pg pacting">
        <Altar p={p} u={u} />
      </div>
    );
  return (
    <div class={`pg ${kind === 'idle' ? '' : 'picking'}`}>
      <div class="upg-card pg-boardcard">
        <div class="row pg-boardhead">
          <span class="upg-lbl" tabIndex={0} {...tipProps('The Pentagram', BOARD_RULE)}>
            The Pentagram
          </span>
          <LinesBar p={p} after={pre?.after ?? null} />
          <Purse p={p} />
        </div>
        <div class="pg-stage">
          <div class="pg-boardwrap">
            <Board p={p} u={u} kind={kind} hand={hand} target={target} pre={pre} better={better} />
          </div>
          <BoardGives p={p} after={pre?.after ?? null} />
        </div>
      </div>
      <div class="pg-side">
        {/* On a phone the panel is a sheet at the foot of the page while something is picked; with nothing picked it heads the pouch. */}
        <div class={`pg-cardwrap ${kind === 'idle' ? '' : 'open'} ${kind}`}>
          {kind === 'bulk' && pre ? (
            <BulkCard p={p} pre={pre} />
          ) : kind === 'vision' ? (
            <VisionCard p={p} u={u} pre={pre} />
          ) : kind === 'stone' && picked ? (
            <StoneCard p={p} s={picked} target={target} pre={pre} />
          ) : kind === 'line' ? (
            <LineCard p={p} line={u.fix!} see={u.see ?? null} />
          ) : kind === 'place' ? (
            <PlaceCard p={p} place={place} better={better} />
          ) : (
            <IdleCard p={p} u={u} better={better} />
          )}
        </div>
        <Pouch p={p} u={u} kind={kind} picked={picked} better={better} />
      </div>
    </div>
  );
}
