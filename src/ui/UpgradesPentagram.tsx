/**
 * The Upgrades window's Pentagram page (docs/specs/blood-moon.md, B16), after the owner's design page "The Blood
 * Moon": the board as pixel art on one small canvas (`render/pentagram.ts`) with what it gives under it, the stone
 * picked (on the board or in the pouch) on its card, and the pouch on a shelf a tier, narrowed by the place picked,
 * with its junk box. Everything is done by the rules in `game/pentagram.ts`.
 */

import { useEffect, useRef } from 'preact/hooks';
import { BIG_STONES, COLOURS, DEMONS, LINES, PACTS, PLACES, POUCH_CAP, PRISM, SET_TWO_ORDER, SMALL_STONES, STONE_BASE, STONE_DROP, STONE_LINE, STONE_TIERS, STONES, TOWERS } from '../game/data';
import type { PactId, StoneKind } from '../game/data';
import {
  afterSet,
  emptyFills,
  isSpare,
  lineFixes,
  answered,
  bestPlaceFor,
  bindCost,
  bindProblem,
  pactNews,
  pactFigure,
  pactOf,
  pactPowers,
  pactRange,
  pactText,
  offerOf,
  rerollCost,
  rerollProblem,
  burnAt,
  fits,
  graftCost,
  graftProblem,
  grindOf,
  hero,
  litCount,
  PLACE_LINES,
  pouchOf,
  recutCost,
  carveProblem,
  recutOdds,
  shardLines,
  recutProblem,
  settle,
  spareStones,
  stepUpCost,
  stepUps,
  isStepUp,
  stoneById,
  stonePowers,
  stoneText,
  stoneTierOdds,
  visionCost,
  visionOf,
  visionProblem,
  stoneValue,
  transmuteCost,
  transmuteProblem,
} from '../game/sim';
import type { LineFixes } from '../game/sim';
import type { Pact, Penta, Stone } from '../game/types';
import { addPainter, reducedMotion } from '../render/loop';
import { PENTA_ART, PRISM_INK, SHARD_HI, SHARD_INK, SHARD_LO, STONE_GLYPH, STONE_INK, TIER_METAL, boardMood, boardPainter, placeBox, stoneArt } from '../render/pentagram';
import type { BoardView } from '../render/pentagram';
import { Sprite } from './Sprite';
import { game, pentaCarve, pentaBind, pentaTab, pentaFind, pentaFix, pentaAuto, pentaLights, pentaStepUps, pentaClose, pentaGraft, pentaGrind, pentaJunk, pentaJunkSpare, pentaPick, pentaRecut, pentaReroll, pentaKeepRoll, pentaDropRoll, pentaSet, pentaTakeOut, pentaTap, pentaTransmute, pentaUndo, pentaVision, pentaTakeVision, pentaDropVision, pressTwice, tipProps, ui, viewUpgrades } from '../store';
import type { UpgradesView } from '../store';
import { fmt } from './common';
import { PathMark } from './PathMark';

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
const burnOf = (lines: number) => STONE_BASE + STONE_LINE * lines;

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

/** A kind's rune, as on its stone. */
function Glyph({ kind, px = 3 }: { kind: StoneKind; px?: number }) {
  const rows = STONE_GLYPH[kind];
  const w = rows[0].length;
  const h = rows.length;
  return (
    <svg class="pg-gl" viewBox={`-0.5 -0.5 ${w + 1} ${h + 1}`} width={(w + 1) * px} height={(h + 1) * px} fill={STONE_INK[kind]} shape-rendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((ch, x) => (ch === 'x' ? <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  );
}

const octo = (x0: number, y0: number, x1: number, y1: number, n: number) => `${x0 + n},${y0} ${x1 - n},${y0} ${x1},${y0 + n} ${x1},${y1 - n} ${x1 - n},${y1} ${x0 + n},${y1} ${x0},${y1 - n} ${x0},${y0 + n}`;

/**
 * A tier's mark: a plate in the tier's metal (the metal of the setting round a stone's gem) with its numeral. Full
 * size it has five studs lit up to the tier; IV has a gold haze behind it and V is blackened with red-hot seams.
 */
function TierIcon({ t, sm = false }: { t: number; sm?: boolean }) {
  const tier = Math.max(1, Math.min(STONE_TIERS, t));
  const [m0, m1, m2] = TIER_METAL[tier - 1];
  const blood = tier === 5;
  return (
    <span class={`pg-tier t${tier} ${sm ? 'sm' : ''}`} role="img" aria-label={`Tier ${TIER[tier]} of ${STONE_TIERS}`}>
      <svg viewBox="0 0 44 36" width={sm ? 33 : 44} height={sm ? 27 : 36} aria-hidden="true" shape-rendering="crispEdges">
        {tier === 3 && <polygon points={octo(2, 6, 42, 31, 3)} fill="none" stroke={m2} stroke-width=".5" opacity=".35" />}
        {tier === 4 && <polygon points={octo(1, 5, 43, 32, 4)} fill={m1} opacity=".28" />}
        {blood && <polygon points={octo(0, 4, 44, 33, 5)} fill="#c0102a" opacity=".32" />}
        <polygon points={octo(4, 8, 40, 29, 2)} fill={blood ? '#0e0508' : m1} stroke={blood ? '#000' : m0} stroke-width="1" />
        {blood ? <polygon points={octo(5.5, 9.5, 38.5, 27.5, 1.5)} fill="none" stroke="#ff2a3a" stroke-width=".8" shape-rendering="geometricPrecision" /> : <rect x="6" y="9" width="32" height="1" fill={m2} opacity={tier < 3 ? '.5' : '.8'} />}
        <polygon points={octo(6, 10, 38, 27, 1)} fill={blood ? '#0c0306' : '#100a10'} />
        <text x="22" y={sm ? 22.5 : 20} text-anchor="middle" font-size={sm ? 11 : 10} fill={blood ? '#ff5a60' : m2}>
          {TIER[tier]}
        </text>
        {!sm &&
          [0, 1, 2, 3, 4].map((i) => {
            const x = 22 + (i - 2) * 5;
            return <polygon key={i} points={`${x},22 ${x + 2},24 ${x},26 ${x - 2},24`} fill={i < tier ? (blood ? '#ff4a54' : m2) : '#2a1e28'} />;
          })}
      </svg>
    </span>
  );
}

/** A tiny pentagram with some places lit: where a stone fits, or the place the pouch is narrowed to. */
function MiniPenta({ lit, size = 22 }: { lit: number[]; size?: number }) {
  const at = (i: number) => [12 + PLACES[i].x * 10, 12.5 + PLACES[i].y * 10];
  const star = [0, 2, 4, 1, 3, 0].map((i) => at(i).map((v) => v.toFixed(2)).join(',')).join('L');
  return (
    <svg class="pg-mp" viewBox="0 0 24 25" width={size} height={(size * 25) / 24} aria-hidden="true">
      <circle cx="12" cy="12.5" r="10" fill="none" stroke="#6a5068" stroke-width="1" />
      <path d={`M${star}`} fill="none" stroke="#6a5068" stroke-width="1" />
      {PLACES.map((pl, i) => {
        const [x, y] = at(i);
        const on = lit.includes(i);
        const r = pl.kind ? 1.6 : 1.1;
        return <circle key={i} cx={x} cy={y} r={on ? r + 0.6 : r} fill={on ? '#ff3a44' : '#3a2a38'} stroke={on ? '#ffb0a0' : undefined} stroke-width={on ? 0.6 : undefined} />;
      })}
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

/** "Recut? darkens a line 3 in 4 · lights more 1 in 5". */
const recutRisk = (odds: { more: number; fewer: number }) => `Recut? darkens a line ${oneIn(odds.fewer)}${odds.more > 0 ? ` · lights more ${oneIn(odds.more)}` : ''}`;

/** Shows the line a shard faces on the board while it is under the pointer or in focus (the tip's handlers kept). */
function facing(line: number, props: Record<string, unknown>) {
  const set = (v: number | null) => viewUpgrades((u) => (u.line = v));
  const call = (name: string, e: Event) => (props[name] as ((e: Event) => void) | undefined)?.(e);
  return {
    ...props,
    onPointerEnter: () => set(line),
    onPointerLeave: () => set(null),
    onFocus: (e: Event) => (set(line), call('onFocus', e)),
    onBlur: (e: Event) => (set(null), call('onBlur', e)),
  };
}

/**
 * The four shards of a stone as cut gems in their colours; on a set stone (`place`) each may be recut, and each is
 * lit or dark with the line it faces: a recut of a lit one may darken its line, so it asks first; a dark one can
 * only light more.
 */
function Shards({ p, s, place }: { p: Penta; s: Stone; place: number | null }) {
  const faces = place === null ? [] : shardLines(p, place);
  const carving = place === null || (p.chisels ?? 0) < 1 ? undefined : ui.upgrades?.carve;
  return (
    <div class="pg-shards">
      {s.shards.map((x, i) => {
        if (place === null)
          return (
            <span key={i} class="pg-port" tabIndex={0} {...tipProps(`A ${shardName(x).toLowerCase()} shard`, x === PRISM ? 'A prismatic shard matches any colour.' : 'A line lights where the shards that meet on it match.')}>
              <ShardGem c={x} />
              <small>{shardName(x).slice(0, 3)}</small>
            </span>
          );
        const face = faces[i];
        // Carving with a Moon Chisel: the shards pick which one is carved, and its colour is picked under them (`Carving`).
        if (carving !== undefined)
          return (
            <button type="button" key={i} class={`pg-port ${face.lit ? 'lit' : 'dark'} ${carving === i ? 'armed' : ''}`} aria-pressed={carving === i} data-track="penta-carve-shard" onClick={() => viewUpgrades((v) => (v.carve = i))} {...facing(face.line, tipProps(`Carve the ${shardName(x).toLowerCase()} shard`, `Faces ${lineName(p, face.line)}, ${face.lit ? 'lit' : 'dark'}. Pick it, then the colour it takes.`))}>
              <ShardGem c={x} />
              <small>{shardName(x).slice(0, 3)}</small>
              <span class="pg-cost">carve</span>
            </button>
          );
        const problem = recutProblem(p, s.id, i);
        const key = `penta-recut:${s.id}:${i}`;
        const armed = ui.upgrades?.arm?.id === key;
        const odds = armed ? recutOdds(p, s.id, i) : null;
        const where = face.lit ? `Faces ${lineName(p, face.line)}, lit. A recut may darken it.` : `Faces ${lineName(p, face.line)}, dark: a recut can only light more.`;
        const prism = x === PRISM ? ' A prismatic shard matches every colour; a recut almost surely gives that up.' : '';
        return (
          <button
            type="button"
            key={i}
            class={`pg-port ${face.lit ? 'lit' : 'dark'} ${problem ? 'off' : ''} ${armed ? 'armed' : ''}`}
            data-track={armed ? 'penta-recut-confirm' : 'penta-recut'}
            {...guarded(problem, () => pressTwice(key, face.lit, () => pentaRecut(s.id, i)))}
            {...facing(
              face.line,
              tipProps(
                armed ? 'Recut? It risks a lit line' : `Recut the ${shardName(x).toLowerCase()} shard`,
                both(
                  `${where}${prism} Its colour comes out anew (it may come out the same) for ${fmt(recutCost(s))} dust.` +
                    (odds ? ` ${recutRisk(odds).replace('Recut? d', 'D')}. Press again to recut it.` : face.lit ? ' The first press asks, the second recuts it.' : ''),
                  problem,
                ),
              ),
            )}
          >
            <ShardGem c={x} />
            <small>{armed ? 'Recut?' : shardName(x).slice(0, 3)}</small>
            <span class="pg-cost">
              {fmt(recutCost(s))}
              <i class="pg-dusticon" aria-hidden="true" />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** What the board shows, from the Pentagram and what is picked on the page. */
function boardView(p: Penta, u: UpgradesView, picked: Stone | undefined, target: number): BoardView {
  const { lit, shard } = settle(p);
  return {
    stones: PLACES.map((_, i) => {
      const s = stoneById(p, p.board[i]);
      return s ? { id: s.id, kind: s.kind, tier: s.tier, big: STONES[s.kind].big } : null;
    }),
    shards: shard,
    lit,
    picked: picked ? null : p.board[u.place] != null ? u.place : null,
    marked: picked ? target : u.place,
    fits: picked ? PLACES.map((_, i) => fits(i, picked.kind)) : null,
    face: picked ? null : (u.line ?? null),
  };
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

/**
 * A button along every dark line that a stone meets: a tap asks how to light it (`LineCard`). It covers the stretch
 * between the two places, so the places' own buttons stay free.
 */
function DarkLines({ p, fix }: { p: Penta; fix: number | null }) {
  const { lit } = settle(p);
  return (
    <>
      {LINES.map(([a, b], line) => {
        if (lit[line] || (p.board[a] == null && p.board[b] == null)) return null;
        const [A, B] = [placeBox(a), placeBox(b)];
        const [dx, dy] = [B.x - A.x, B.y - A.y];
        const len = Math.hypot(dx, dy);
        const [from, to] = [A.r / len, 1 - B.r / len];
        const mid = (from + to) / 2;
        // The ring's lines are drawn as arcs between the points: the button sits on the arc, not on its chord.
        const ring = !!PLACES[a].kind && !!PLACES[b].kind && Math.abs(a - b) % 3 === 1;
        const [cx, cy] = [A.x + dx * mid, A.y + dy * mid];
        const out = ring ? Math.hypot(A.x - 0.5, A.y - 0.5) / Math.hypot(cx - 0.5, cy - 0.5) : 1;
        const [x, y] = [0.5 + (cx - 0.5) * out, 0.5 + (cy - 0.5) * out];
        return (
          <button
            type="button"
            key={line}
            class={`pg-linehit ${fix === line ? 'on' : ''}`}
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${(to - from) * len * (ring ? 70 : 100)}%`, transform: `translate(-50%, -50%) rotate(${Math.atan2(dy, dx)}rad)` }}
            data-track="penta-line"
            aria-pressed={fix === line}
            aria-label={`A dark line, ${lineName(p, line).replace(/^the /, '')}: how to light it`}
            onClick={() => pentaFix(line)}
            {...tipProps('A dark line', 'Tap to see every way to light it.')}
          />
        );
      })}
    </>
  );
}

/** The board: the canvas, and over each place a button for taps, tips and the keyboard. */
function Board({ p, u, picked, target }: { p: Penta; u: UpgradesView; picked: Stone | undefined; target: number }) {
  const lit = litCount(p);
  return (
    <div class="pg-board">
      <BoardCanvas view={boardView(p, u, picked, target)} />
      <span class={`pg-mood ${lit >= LINES.length ? 'awake' : ''}`}>{boardMood(lit)}</span>
      {!picked && <DarkLines p={p} fix={u.fix ?? null} />}
      {PLACES.map((place, i) => {
        const s = stoneById(p, p.board[i]);
        const can = picked && fits(i, picked.kind);
        const name = s ? `${STONES[s.kind].name}, tier ${TIER[s.tier]}` : place.kind ? `${STONES[place.kind].name}'s point` : 'A crossing';
        const box = placeBox(i);
        return (
          <button
            type="button"
            key={i}
            class={`pg-place ${place.kind ? 'point' : 'cross'}`}
            style={{ left: `${(box.x - box.r) * 100}%`, top: `${(box.y - box.r) * 100}%`, width: `${box.r * 200}%`, height: `${box.r * 200}%` }}
            data-track="penta-place"
            aria-label={name}
            aria-pressed={!picked && u.place === i && !!u.find}
            // With a stone picked, a tap on a place it fits aims it there; it is set only by the card's Set or Graft.
            onClick={() => pentaTap(i, !!can)}
            {...tipProps(
              name,
              (s ? stoneText(s.kind, stoneValue(s.kind, s.tier, burnAt(p, i))) : place.kind ? `Only a ${STONES[place.kind].name} sits here.` : 'Any small stone sits on a crossing.') +
                (can && target !== i ? ` Tap to aim the ${STONES[picked!.kind].name} here.` : ''),
            )}
          />
        );
      })}
    </div>
  );
}

/** The lines lit as a bar of twenty, with the eye that opens when all are. */
function LinesBar({ p }: { p: Penta }) {
  const lit = litCount(p);
  return (
    <span class={`pg-lines ${lit >= LINES.length ? 'awake' : ''}`} tabIndex={0} {...tipProps(`${lit} of ${LINES.length} lines lit`, BOARD_RULE)}>
      <span class="pg-eye" aria-hidden="true" />
      <i aria-hidden="true">
        {LINES.map((_, i) => (
          <u key={i} class={i < lit ? 'lit' : ''} />
        ))}
      </i>
      <span>
        <b>{lit}</b> / {LINES.length}
      </span>
      {p.bound && lit < LINES.length && <span class="pg-asleep">pact asleep</span>}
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
        <span class="pg-coin" tabIndex={0} {...tipProps('Moon Chisels', 'A rare find in the chests of the blood towers. One carves a shard of a stone on the board to the colour you pick.')}>
          <Sprite name="chisel" size={16} /> <b>{chisels}</b>
        </span>
      )}
    </span>
  );
}

/** How many sure steps up wait in the pouch: a stone for an empty place, or a graft over its own kind at a lower tier. */
function stepsUp(p: Penta): { place: number; id: number }[] {
  return [...emptyFills(p), ...stepUps(p)];
}

/** The one thing most worth doing on the page now, as a line that does it: the steps up waiting, else a dark line to light. */
function NextStep({ p, u }: { p: Penta; u: UpgradesView }) {
  const ups = stepsUp(p);
  if (ups.length)
    return (
      <button type="button" class="pg-next" data-track="penta-next-up" onClick={() => (u.stone === ups[0].id ? undefined : pentaPick(ups[0].id))}>
        <i class="pg-mark up" aria-hidden="true" />
        {ups.length === 1 ? 'A stone in the pouch is a step up' : `${ups.length} stones in the pouch are steps up`}
      </button>
    );
  const { lit } = settle(p);
  const dark = LINES.map((_, i) => i).filter((i) => !lit[i] && LINES[i].every((place) => p.board[place] != null));
  if (dark.length)
    return (
      <button type="button" class="pg-next" data-track="penta-next-line" onClick={() => pentaFix(u.fix != null && dark.includes(u.fix) ? dark[(dark.indexOf(u.fix) + 1) % dark.length] : dark[0])}>
        <i class="pg-mark light" aria-hidden="true" />
        {dark.length === 1 ? 'A line is dark between two stones: see how to light it' : `${dark.length} lines are dark between stones: see how to light one`}
      </button>
    );
  return null;
}

const SMALL_STATS = [
  ['heart', 'health', 0.6],
  ['iron', 'armor', 0.6],
  ['wrath', 'power', 0.6],
  ['quick', 'speed', 0.6],
  ['keen', 'crit', 30],
] as const;

/** What the whole board gives now: each stat the small stones add, and each large stone's power with the lines it has lit. */
function BoardGives({ p }: { p: Penta }) {
  const c = hero(game);
  const powers = stonePowers(c);
  const { lit } = settle(p);
  const pact = litCount(p) >= LINES.length ? pactOf(p, p.bound) : undefined;
  return (
    <div class="pg-gives">
      <div class="pg-smalls">
        {SMALL_STATS.map(([kind, stat, max]) => (
          <div key={kind} class="pg-sb" tabIndex={0} {...tipProps(STAT[kind].label, `${STAT[kind].what} From the ${STONES[kind].name}s set on the crossings.`)}>
            <span>{STAT[kind].short}</span>
            <b>{figure(kind, powers[stat])}</b>
            <i>
              <em style={{ transform: `scaleX(${Math.min(1, powers[stat] / max)})`, background: STONE_INK[kind] }} />
            </i>
          </div>
        ))}
      </div>
      <div class="pg-bigs">
        {BIG_STONES.map((kind, place) => {
          const s = stoneById(p, p.board[place]);
          const lines = s ? PLACE_LINES[place].filter((line) => lit[line]).length : 0;
          return (
            <div key={kind} class={`pg-bigrow ${s ? '' : 'none'}`} tabIndex={0} {...tipProps(STONES[kind].name, s ? `${stoneText(kind, powers[kind])}. ${lines} of 4 lines lit.` : `No ${STONES[kind].name} is set on its point. ${STAT[kind].what}`)}>
              <Glyph kind={kind} px={2} />
              <span>{STAT[kind].short}</span>
              <Veins n={lines} />
              <b style={{ color: s ? STONE_INK[kind] : undefined }}>{s ? figure(kind, powers[kind]) : '–'}</b>
            </div>
          );
        })}
      </div>
      {pact && (
        <span class="pg-pactline">
          {PACTS[pact.id].name} <span class="dim">{pactPowers(c) ? pactText(pact) : ''}</span>
        </span>
      )}
    </div>
  );
}

/** What the stone gives for each number of lit lines, in its own figures; `at` is the step it is on (or would be on, if set). */
function Bloodlines({ s, at }: { s: Stone; at: number | null }) {
  return (
    <div class="pg-lrow" role="list" aria-label="What it gives for each number of lit lines">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} role="listitem" class={i === at ? 'on' : ''} aria-label={`${i} of 4 lit: ${figure(s.kind, stoneValue(s.kind, s.tier, burnOf(i)))}${i === at ? ', this one' : ''}`}>
          <Veins n={i} />
          <b>{figure(s.kind, stoneValue(s.kind, s.tier, burnOf(i)))}</b>
        </div>
      ))}
    </div>
  );
}

/** The tiers as a small bar chart, at full burn, this stone's marked. */
function TierChart({ s }: { s: Stone }) {
  const top = stoneValue(s.kind, STONE_TIERS);
  return (
    <div class="pg-tiers" role="list" aria-label="At full burn, by tier">
      {Array.from({ length: STONE_TIERS }, (_, k) => k + 1).map((t) => {
        const v = stoneValue(s.kind, t);
        return (
          <div key={t} role="listitem" class={t === s.tier ? 'on' : ''} aria-label={`Tier ${TIER[t]}: ${figure(s.kind, v)}`}>
            <b>{figure(s.kind, v)}</b>
            <i>
              <u style={{ height: `${Math.round((v / top) * 100)}%`, background: t === s.tier ? STONE_INK[s.kind] : undefined }} />
            </i>
            <span class="pg-tnum">{TIER[t]}</span>
          </div>
        );
      })}
    </div>
  );
}

/** A stone's card head: its art, name, tier plate, where it fits and where it is. */
function CardHead({ s, where }: { s: Stone; where: string }) {
  const def = STONES[s.kind];
  const home = def.big ? BIG_STONES.indexOf(s.kind as (typeof BIG_STONES)[number]) : -1;
  return (
    <div class="pg-chead">
      <StoneImg s={s} size={80} />
      <div class="pg-ctitle">
        <b style={{ color: STONE_INK[s.kind] }}>{def.name}</b>
        <div class="pg-badges">
          <TierIcon t={s.tier} />
          <span class="pg-badge" tabIndex={0} {...tipProps(def.big ? `Fits only the ${POINT_NAME[home]} point` : 'Fits any crossing', def.big ? 'Each point of the star takes its own large stone.' : 'A small stone sits on any of the five crossings of the star.')}>
            <MiniPenta lit={def.big ? [home] : [5, 6, 7, 8, 9]} />
          </span>
        </div>
        <span class="pg-where">{where}</span>
      </div>
      <TierChart s={s} />
    </div>
  );
}

/** The card's headline: the stone's label (its rule in the tip), one big figure, and the bloodlines. */
function StatBox({ s, value, lines, label, extra, children }: { s: Stone; value: number; lines: number | null; label?: string; extra?: preact.ComponentChildren; children?: preact.ComponentChildren }) {
  const d = STAT[s.kind];
  return (
    <div class="pg-stat">
      <span class="pg-slabel" tabIndex={0} {...tipProps(STONES[s.kind].name, `${d.what} A stone gives ${Math.round(STONE_BASE * 100)}% of its power alone, and ${Math.round(STONE_LINE * 100)}% more for every lit line it meets.`)}>
        {d.label}
        {label}
        <span class="pg-q" aria-hidden="true">
          ?
        </span>
      </span>
      <div class="pg-big">
        <b style={{ color: STONE_INK[s.kind] }}>{figure(s.kind, value)}</b>
        {extra}
      </div>
      {d.note && <div class="pg-note">{d.note}</div>}
      <Bloodlines s={s} at={lines} />
      {children}
    </div>
  );
}

/**
 * The Moon Chisels held (a chest's rare bonus under the moon, chests.md C9) and the switch that carves with one: the
 * shards then pick which is carved, and the five colours show to pick from. Nothing shows with no chisel held.
 */
function Chisel({ p, s }: { p: Penta; s: Stone }) {
  const n = p.chisels ?? 0;
  if (n < 1) return null;
  const carving = ui.upgrades?.carve;
  const on = carving !== undefined;
  return (
    <div class="pg-chisel">
      <button
        type="button"
        class={`upg-btn small ${on ? 'on' : ''}`}
        aria-pressed={on}
        data-track="penta-carve"
        onClick={() => viewUpgrades((v) => (on ? delete v.carve : (v.carve = -1)))}
        {...tipProps('Moon Chisel', `A rare find in the chests of the blood towers. It carves one shard of a stone on the board to the colour you pick, where a recut rolls it anew. You hold ${n}.`)}
      >
        <Sprite name="chisel" size={18} /> {on ? 'Carving' : 'Carve'} · {n}
      </button>
      {on && carving! < 0 && <span class="pg-h">Pick a shard</span>}
      {on &&
        carving! >= 0 &&
        Array.from({ length: COLOURS }, (_, colour) => {
          const problem = carveProblem(p, s.id, carving!, colour);
          return (
            <button type="button" key={colour} class={`pg-port ${problem ? 'off' : ''}`} data-track="penta-carve-colour" {...guarded(problem, () => pentaCarve(s.id, carving!, colour))} {...tipProps(`Carve it ${shardName(colour).toLowerCase()}`, problem ?? 'Spends one Moon Chisel. For good.')}>
              <ShardGem c={colour} />
              <small>{shardName(colour).slice(0, 3)}</small>
            </button>
          );
        })}
    </div>
  );
}

/** The dust held, with its mark. */
function Dust({ p }: { p: Penta }) {
  return (
    <span class="pg-have" tabIndex={0} {...tipProps('Dust', 'Ground from stones. It recuts a shard, grafts a stone in place of another, or transmutes one.')}>
      <i class="pg-dusticon" aria-hidden="true" />
      <b>{fmt(p.dust)}</b> dust
    </span>
  );
}

/** The shards' label: what an armed recut risks, in the label's own line so nothing below moves. */
function RecutLabel({ p, s }: { p: Penta; s: Stone }) {
  const arm = ui.upgrades?.arm?.id ?? '';
  const prefix = `penta-recut:${s.id}:`;
  if (!arm.startsWith(prefix)) return <span class="pg-h">Shards · recut one with dust</span>;
  const odds = recutOdds(p, s.id, Number(arm.slice(prefix.length)));
  return <span class="pg-h warn">{recutRisk(odds)}</span>;
}

/** The stone set in the place picked: what it gives, its shards to recut, and taking it out. */
function PlaceCard({ p, place }: { p: Penta; place: number }) {
  const s = stoneById(p, p.board[place]);
  const kind = PLACES[place].kind;
  if (!s)
    return (
      <div class="upg-card pg-card empty">
        <div class="pg-chead">
          <span class="pg-badge big">
            <MiniPenta lit={[place]} size={44} />
          </span>
          <div class="pg-ctitle">
            <b>{kind ? `${STONES[kind].name}'s point` : 'A crossing'}</b>
            <span class="pg-where">Empty. Pick a stone in the pouch that fits, then Set.</span>
          </div>
        </div>
        {kind && <span class="fs15 dim">{STAT[kind].what}</span>}
      </div>
    );
  const lines = PLACE_LINES[place].filter((line) => settle(p).lit[line]).length;
  return (
    <div class="upg-card pg-card">
      <CardHead s={s} where="On the board" />
      <StatBox s={s} value={stoneValue(s.kind, s.tier, burnAt(p, place))} lines={lines} />
      <RecutLabel p={p} s={s} />
      <Shards p={p} s={s} place={place} />
      <Chisel p={p} s={s} />
      <div class="row pg-acts">
        <span class="pg-sp" />
        <button type="button" class="upg-btn small" data-track="penta-out" onClick={() => pentaTakeOut(place)}>
          Take out
        </button>
      </div>
    </div>
  );
}

/** Where a stone picked in the pouch goes: the place aimed at if it fits there, else where it is best put. */
export function targetOf(p: Penta, s: Stone, place: number): number {
  return fits(place, s.kind) ? place : bestPlaceFor(p, s.id);
}

/** "20 → 18 lines", or "stays 20 lines". */
const linesTo = (now: number, then: number) => (now === then ? `stays ${now} lines` : `${now} → ${then} lines`);

/** A change as a small mark: up in green, down in red. */
function Delta({ d, unit = '' }: { d: number; unit?: string }) {
  if (Math.abs(d) < 0.05) return null;
  return (
    <em class={`pg-delta ${d > 0 ? 'up' : 'down'}`}>
      {d > 0 ? '▲' : '▼'} {r1(Math.abs(d))}
      {unit}
    </em>
  );
}

/**
 * A stone picked in the pouch: what it would give set on its target, and setting it or grafting it there, each
 * saying what it does to the lines; transmuting; junk. A Set that would lower the lines or put the bound pact to
 * sleep asks first.
 */
function PouchCard({ p, s, where }: { p: Penta; s: Stone; where: number }) {
  const there = stoneById(p, p.board[where]);
  const graftWhy = there ? graftProblem(p, where, s.id) : null;
  const transWhy = transmuteProblem(p, s.id);
  // Transmuting cannot be undone and its kind comes at random: it asks first, as Set and Graft do (playtest Blood
  // Moon round 3, Pia: it fired on the first tap and an Hourstone was gone).
  const transKey = `penta-transmute:${s.id}`;
  const transArmed = ui.upgrades?.arm?.id === transKey;
  const now = litCount(p);
  const set = afterSet(p, where, s.id);
  const after = set.board;
  const sleeps = !!p.bound && now >= LINES.length && after < LINES.length;
  const risky = after < now || sleeps;
  const key = `penta-set:${where}:${s.id}`;
  const armed = ui.upgrades?.arm?.id === key;
  // A graft over another kind swaps one stat for another: it is never the default, and it asks first.
  const swap = !!there && there.kind !== s.kind;
  const graftKey = `penta-graft:${where}:${s.id}`;
  const graftArmed = ui.upgrades?.arm?.id === graftKey;
  const graftFirst = !!there && !graftWhy && !swap;
  const burn = burnAt(p, where);
  const swapWords = swap ? `${short(there.kind)} ${TIER[there.tier]} → ${short(s.kind)} ${TIER[s.tier]}: ${stoneText(there.kind, stoneValue(there.kind, there.tier, burn))} gone, ${stoneText(s.kind, stoneValue(s.kind, s.tier, burn))}` : '';
  const setWords = `Set: ${linesTo(now, after)}${sleeps ? ' · the pact would sleep' : ''}`;
  // The headline is what the card's first action would leave: a graft keeps the lines the place has, a Set brings the stone's own shards.
  const hereNow = there ? PLACE_LINES[where].filter((line) => settle(p).lit[line]).length : 0;
  const lines = graftFirst ? hereNow : set.here;
  const value = stoneValue(s.kind, s.tier, burnOf(lines));
  const was = there && !swap ? stoneValue(there.kind, there.tier, burn) : 0;
  const setBtn = (
    <button
      type="button"
      key="set"
      class={`upg-btn small ${armed ? 'armed' : graftFirst ? '' : 'amber'}`}
      data-track={armed ? 'penta-set-confirm' : 'penta-set'}
      onClick={() => pressTwice(key, risky, () => pentaSet(where, s.id))}
      {...tipProps(
        'Set',
        (there ? `Set it in place of the ${STONES[there.kind].name}, which goes back to the pouch, with its own shards: ${linesTo(now, after)}. Free.` : `Set it on the board: ${linesTo(now, after)}. Free; it can be taken out again.`) +
          (risky ? (armed ? ' Press again to set it.' : ' The first press asks, the second sets it.') : ''),
      )}
    >
      {armed ? `Set? ${now} → ${after}` : after === now ? 'Set' : `Set · ${now} → ${after}`}
    </button>
  );
  const graftBtn = there && (
    <button
      type="button"
      key="graft"
      class={`upg-btn small ${graftWhy ? 'off' : graftArmed ? 'armed' : swap ? '' : 'amber'}`}
      data-track={graftArmed ? 'penta-graft-confirm' : 'penta-graft'}
      {...guarded(graftWhy, () => pressTwice(graftKey, swap, () => pentaGraft(where, s.id)))}
      {...tipProps(
        `Graft · ${fmt(graftCost(s))} dust`,
        both(
          `It takes the place of the ${STONES[there.kind].name} and keeps that stone's shards, so the lines stay lit. The old stone is used up.` +
            (swap ? ` ${swapWords}. ${graftArmed ? 'Press again to graft it.' : 'The first press asks, the second grafts it.'}` : ''),
          graftWhy,
        ),
      )}
    >
      {graftArmed ? `Graft over ${short(there.kind)}?` : swap ? `Graft over ${short(there.kind)} ${fmt(graftCost(s))}` : `Graft ${fmt(graftCost(s))}`}
    </button>
  );
  return (
    <div class="upg-card pg-card pg-pouchcard">
      <CardHead s={s} where="In the pouch" />
      <StatBox s={s} value={value} lines={lines} label={graftFirst ? ' · if grafted' : ' · if set'} extra={there && !swap ? <Delta d={(value - was) * (s.kind === 'keen' ? 1 : 100)} unit="%" /> : null}>
        <span class={`pg-note ${risky ? 'warn' : ''}`}>
          {PLACES[where].kind ? `${POINT_NAME[where][0].toUpperCase()}${POINT_NAME[where].slice(1)} point` : 'Crossing'}: {there ? `${short(there.kind)} ${TIER[there.tier]} there now` : 'empty'} ·{' '}
          {there && !graftWhy ? `Graft: ${linesTo(now, now)} · ` : ''}
          {setWords}
        </span>
        {swap && !graftWhy && <span class={`pg-note ${graftArmed ? 'warn' : ''}`}>{swapWords}</span>}
      </StatBox>
      <span class="pg-h">Shards · tap a glowing place to aim it elsewhere</span>
      <Shards p={p} s={s} place={null} />
      <div class="row pg-acts">
        <span class="pg-sp" />
        {graftFirst ? [graftBtn, setBtn] : [setBtn, graftBtn]}
        <PathMark up={{ kind: 'graft', place: where, id: s.id }} small />
        <button
          type="button"
          class={`upg-btn small ${transWhy ? 'off' : transArmed ? 'armed' : ''}`}
          data-track={transArmed ? 'penta-transmute-confirm' : 'penta-transmute'}
          {...guarded(transWhy, () => pressTwice(transKey, true, () => pentaTransmute(s.id)))}
          {...tipProps(
            `Transmute · ${fmt(transmuteCost(s))} dust`,
            both(
              `The ${STONES[s.kind].name} becomes another kind of ${STONES[s.kind].big ? 'large' : 'small'} stone, at random and for good; its tier and shards stay. ${transArmed ? 'Press again to transmute it.' : 'The first press asks, the second transmutes it.'}`,
              transWhy,
            ),
          )}
        >
          {transArmed ? `Transmute ${short(s.kind)}?` : `Transmute ${fmt(transmuteCost(s))}`}
        </button>
        <button type="button" class="upg-btn small" data-track="penta-junk" onClick={() => pentaJunk(s.id, true)} {...tipProps('To the junk box', `Grind it with the rest of the junk for ${fmt(grindOf(s.tier))} dust.`)}>
          Junk
        </button>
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

/** "the top point", "the Keen crossing": a place in a sentence. */
const placeWords = (p: Penta, place: number) => (PLACES[place].kind ? `the ${POINT_NAME[place]} point` : `the ${placeName(p, place)}`);

/**
 * A dark line picked on the board: the colours its two stones show it, and every way to light it as a row with its
 * button, the surest first: a stone from the pouch, a carving, a recut with its chances.
 */
function LineCard({ p, line }: { p: Penta; line: number }) {
  const fx = fixesOf(p, line);
  const done = (
    <div class="row pg-acts">
      <span class="pg-sp" />
      <button type="button" class="upg-btn small" data-track="penta-line-done" onClick={() => pentaFix(null)}>
        Done
      </button>
    </div>
  );
  if (!fx)
    return (
      <div class="upg-card pg-card pg-linecard">
        <b class="pg-ltitle good">The line is lit</b>
        {done}
      </div>
    );
  const now = litCount(p);
  const shardWords = (c: number | null) => (c === null ? 'nothing' : shardName(c).toLowerCase());
  const row = (key: string, gem: preact.ComponentChildren, words: preact.ComponentChildren, button: preact.ComponentChildren) => (
    <div key={key} class="pg-fixrow">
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
      <span class="pg-h">A dark line</span>
      <b class="pg-ltitle">
        {placeWords(p, fx.ends[0]).replace(/^the /, '')} to {placeWords(p, fx.ends[1]).replace(/^the /, '')}
      </b>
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
            <button type="button" class={`upg-btn small ${lower ? '' : 'amber'}`} data-track="penta-line-set" onClick={() => pentaSet(f.place, f.id)}>
              Set
            </button>,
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
      {done}
    </div>
  );
}

/** The colours the set stones round a place show it: what a stone there would have to match. */
function neighbourColours(p: Penta, place: number): number[] {
  const { shard } = settle(p);
  const want = Array.from({ length: COLOURS }, () => 0);
  for (const line of PLACE_LINES[place]) {
    const [a, b] = LINES[line];
    const o = a === place ? b : a;
    const c = shard[o][PLACE_LINES[o].indexOf(line)];
    if (c !== null && c !== PRISM) want[c]++;
  }
  return want;
}

/** Whether a stone passes the pouch's filter: it fits the place, and has a shard of every colour asked for (a prismatic one stands in for one). */
function passes(s: Stone, place: number, cols: number[]): boolean {
  if (!fits(place, s.kind)) return false;
  const missing = cols.filter((c) => !s.shards.includes(c)).length;
  return missing <= s.shards.filter((x) => x === PRISM).length;
}

/**
 * The pouch: a shelf a tier, the highest first, and by kind within a shelf; narrowed to the place picked on the
 * board (and by shard colour) while that is on; and the junk box, where stones wait to be ground all at once.
 */
function Pouch({ p, u, picked, place }: { p: Penta; u: UpgradesView; picked: Stone | undefined; place: number }) {
  const held = pouchOf(p);
  const spare = spareStones(p).length;
  const lit = litCount(p);
  const ups = stepsUp(p);
  const upIds = new Set(ups.map((x) => x.id));
  const upCost = stepUpCost(p);
  const fills = emptyFills(p).length;
  const lights = pentaLights(p);
  /** What a stone in the pouch is to the board: a sure step up, a stone whose Set would light a line, or spare. */
  const markOf = (s: Stone): 'up' | 'light' | 'spare' | '' => (upIds.has(s.id) ? 'up' : (lights.get(s.id) ?? -1) >= 0 ? 'light' : isSpare(p, s) ? 'spare' : '');
  const rank = { up: 0, light: 1, '': 2, spare: 3 };
  const find = !!u.find;
  const cols = u.cols ?? [];
  const order = (a: Stone, b: Stone) => b.tier - a.tier || rank[markOf(a)] - rank[markOf(b)] || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.id - b.id;
  const kept = held.filter((s) => !s.junk);
  const keep = kept.filter((s) => !find || passes(s, place, cols) || s.id === picked?.id).sort(order);
  const junk = held.filter((s) => s.junk).sort(order);
  const dust = junk.reduce((n, s) => n + grindOf(s.tier), 0);
  const near = find ? neighbourColours(p, place) : [];
  const full = held.length >= POUCH_CAP - 6;
  const MARK_WORDS = { up: ' A step up: better than what is set.', light: ' Set over its own kind, it lights more lines.', spare: ' Spare: no step up anywhere it fits.', '': '' };
  const cell = (s: Stone, inJunk: boolean) => {
    const mark = inJunk ? '' : markOf(s);
    return (
      <button
        type="button"
        key={s.id}
        class={`pg-cell ${picked?.id === s.id ? 'on' : ''} ${mark}`}
        aria-pressed={picked?.id === s.id}
        data-track={inJunk ? 'penta-unjunk' : 'penta-stone'}
        onClick={() => {
          if (inJunk) return pentaJunk(s.id, false);
          pentaPick(s.id);
          // A stone that lights a line is aimed at the place where it does.
          const at = lights.get(s.id) ?? -1;
          if (mark === 'light' && at >= 0 && picked?.id !== s.id) viewUpgrades((v) => (v.place = at));
        }}
        {...tipProps(`${STONES[s.kind].name} ${TIER[s.tier]}`, inJunk ? 'In the junk box. Tap to take it back.' : stoneText(s.kind, stoneValue(s.kind, s.tier)) + ' at full burn.' + MARK_WORDS[mark])}
      >
        <StoneImg s={s} />
        {(mark === 'up' || mark === 'light') && <i class={`pg-mark ${mark}`} aria-hidden="true" />}
      </button>
    );
  };
  const shelves = Array.from({ length: STONE_TIERS }, (_, k) => STONE_TIERS - k)
    .map((t) => ({ t, stones: keep.filter((s) => s.tier === t) }))
    .filter((g) => g.stones.length);
  return (
    <div class="upg-card pg-pouch">
      <div class="row pg-pouchhead">
        <span class="upg-lbl" tabIndex={0} {...tipProps('The pouch', `Stones found in the blood towers wait here, up to ${POUCH_CAP} with the junk box. With the pouch full, junk and spare stones are ground first to make room for a better one. ${tierSource(hero(game).towerId)}`)}>
          Pouch
        </span>
        {spare > 0 && (
          <button type="button" class="upg-btn small" data-track="penta-junk-spare" onClick={pentaJunkSpare} {...tipProps('Junk the spare', `Sends to the junk box the ${spare === 1 ? 'stone' : `${spare} stones`} that would be no step up anywhere they fit (a stone of the same or a higher tier is set in every such place). By tier: colours are not weighed, and a Set of a same-tier stone can still light a line${lit < LINES.length ? ' (a stone with a prismatic shard is kept while a line is dark)' : ''}. Nothing is ground until Grind all.`)}>
            Junk the spare · {spare}
          </button>
        )}
        {ups.length > 0 && (
          <button
            type="button"
            class={`upg-btn small ${fills + upCost.payable ? 'amber' : 'off'}`}
            data-track="penta-steps-up"
            {...guarded(fills + upCost.payable ? null : `Not enough dust: the first graft takes more than the ${fmt(p.dust)} held.`, pentaStepUps)}
            {...tipProps(
              'Every step up',
              (fills ? `Sets the best stone in ${fills === 1 ? 'the empty place' : `each of the ${fills} empty places`}, free. ` : '') +
                (ups.length > fills ? `Grafts each stone onto the place of its own kind it betters, keeping that place's shards, so the lines stay lit${upCost.payable < ups.length - fills ? `: the dust held pays for ${upCost.payable} of the ${ups.length - fills} (${fmt(upCost.dust)} dust for all)` : ''}.` : ''),
            )}
          >
            <i class="pg-mark up" aria-hidden="true" /> Steps up {fills + upCost.payable < ups.length ? `${fills + upCost.payable}/${ups.length}` : ups.length}
            {upCost.payableDust > 0 && (
              <>
                {' '}
                · {fmt(upCost.payableDust)}
                <i class="pg-dusticon" aria-hidden="true" />
              </>
            )}
          </button>
        )}
        <button
          type="button"
          class={`upg-btn small pg-auto ${p.auto ? 'on' : ''}`}
          aria-pressed={!!p.auto}
          data-track="penta-auto"
          onClick={() => pentaAuto(!p.auto)}
          {...tipProps('Grind spare as it drops', `${p.auto ? 'On' : 'Off'}. With it on, a stone found that is no step up anywhere it fits goes straight to dust and never reaches the pouch${lit < LINES.length ? ' (a stone with a prismatic shard is kept while a line is dark)' : ''}. The stones already here are left alone.`)}
        >
          Auto-grind
        </button>
        <span class={`pg-cap ${full ? 'full' : ''}`} role="img" aria-label={`Pouch: ${held.length} of ${POUCH_CAP} places used`}>
          <i>
            <b style={{ transform: `scaleX(${Math.min(1, held.length / POUCH_CAP)})` }} />
          </i>
          <span>
            <b>{held.length}</b> / {POUCH_CAP}
          </span>
        </span>
      </div>
      {find && (
        <div class="pg-find" role="group" aria-label="Stones for the place picked">
          <span class="pg-fplace" role="img" aria-label={PLACES[place].kind ? `Stones for the ${POINT_NAME[place]} point` : 'Stones for a crossing'}>
            <MiniPenta lit={[place]} size={28} />
          </span>
          <div class="pg-fcols" role="group" aria-label="Shard colours">
            {Array.from({ length: COLOURS }, (_, c) => (
              <button
                type="button"
                key={c}
                class="pg-fcol"
                aria-pressed={cols.includes(c)}
                aria-label={`${SHARD_NAMES[c]}${near[c] ? `, ${near[c]} beside it` : ''}`}
                data-track="penta-find-colour"
                onClick={() => pentaFind(true, c)}
                {...tipProps(SHARD_NAMES[c], `Show only stones with a ${SHARD_NAMES[c].toLowerCase()} shard (a prismatic shard stands in for one).${near[c] ? ` ${near[c]} of the stones beside this place ${near[c] === 1 ? 'shows' : 'show'} it this colour.` : ''}`)}
              >
                <ShardGem c={c} />
                <span class="pg-near" aria-hidden="true">
                  {Array.from({ length: near[c] ?? 0 }, (_, k) => (
                    <i key={k} />
                  ))}
                </span>
              </button>
            ))}
          </div>
          <span class="pg-fcount">
            <b>{keep.length}</b> of {kept.length}
          </span>
          <button type="button" class="pg-fcol x" aria-label="Show the whole pouch" data-track="penta-find-clear" onClick={() => pentaFind(false)} {...tipProps('Show the whole pouch', 'The pouch is showing only the stones that fit the place picked on the board.')}>
            ×
          </button>
        </div>
      )}
      <div class="pg-shelves">
        {kept.length === 0 && <span class="dim fs16">Empty. Stones drop in the blood towers: one in {Math.round(1 / STONE_DROP)} kills, more from elites and bosses. {tierOdds(hero(game).towerId) || tierSource()}</span>}
        {kept.length > 0 && shelves.length === 0 && <span class="pg-none">None fits</span>}
        {shelves.map((g) => (
          <div key={g.t} class="pg-shelf">
            <div class="pg-shelfhead">
              <TierIcon t={g.t} sm />
              <span>{g.stones.length}</span>
            </div>
            <div class="pg-cells" role="group" aria-label={`Tier ${TIER[g.t]}: ${g.stones.length} ${g.stones.length === 1 ? 'stone' : 'stones'}`}>
              {g.stones.map((s) => cell(s, false))}
            </div>
          </div>
        ))}
        <div class="pg-junk">
          <div class="pg-junkhead">
            <span class="upg-lbl soft">Junk</span>
            {junk.length > 0 && (
              <span class="dim fs15">
                {junk.length} {junk.length === 1 ? 'stone' : 'stones'}
              </span>
            )}
            <span class="pg-sp" />
            {p.ground && (
              <button type="button" class="upg-btn small" data-track="penta-undo" onClick={pentaUndo} {...tipProps('Undo', 'Put the stones of the last grind back, while their dust is unspent.')}>
                Undo grind
              </button>
            )}
            <button type="button" class={`upg-btn small ${junk.length ? 'amber' : 'off'}`} data-track="penta-grind" {...guarded(junk.length ? null : 'The junk box is empty.', pentaGrind)} {...tipProps('Grind all', both('Grinds every stone in the junk box to dust: 2, 4, 8, 16 or 32 by tier. It can be undone while the dust is unspent.', junk.length ? null : 'The junk box is empty.'))}>
              Grind all{junk.length > 0 && ` · +${fmt(dust)}`}
            </button>
          </div>
          {junk.length > 0 ? <div class="pg-cells">{junk.map((s) => cell(s, true))}</div> : <span class="dim fs15">Send stones here with Junk on their card. They wait, still in the pouch, until you grind them all at once.</span>}
        </div>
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

const armedBind = (id: PactId) => ui.upgrades?.arm?.id === `pact-bind:${id}`;

/** The demons that have answered, each with its three pacts (bind one, reroll any), and those still to answer. */
function Pacts({ p }: { p: Penta }) {
  const awake = litCount(p) >= LINES.length;
  const asleep = p.bound && !awake;
  const boundPact = pactOf(p, p.bound);
  const next = DEMONS[answered(p)];
  const row = (id: PactId) => {
    const pact = pactOf(p, id)!;
    const on = p.bound === id;
    const bindWhy = bindProblem(p, id);
    const rollWhy = rerollProblem(p, id);
    const cost = bindCost(p, id);
    const offer = offerOf(pact);
    return (
      <div key={id} class={`pg-pact ${on ? 'on' : ''}`}>
        <div class="pg-pacttext" tabIndex={0} {...tipProps(PACTS[id].name, `${pactText(pact)}. ${pactRange(pact)}.`)}>
          <b>{PACTS[id].name}</b>
          <span class="fs16">{pactText(pact)}.</span>
        </div>
        <Rolls pact={pact} />
        <div class="row pg-acts">
          <PathMark up={{ kind: 'pact', pact: id }} small />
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
        </div>
        {offer && (
          <div class="row pg-offer">
            <span class="fs16" tabIndex={0} {...tipProps('The new roll', `${pactText(offer)}. ${pactRange(offer)}. Keep it, or go back to the roll above; nothing changes until you choose.`)}>
              <span class="soft">New roll: </span>
              {pactText(offer)}.
            </span>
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
  };
  return (
    <div class="upg-card pg-pacts">
      <div class="row pg-pouchhead">
        <span class="upg-lbl" tabIndex={0} {...tipProps('Pacts', `A demon answers when all twenty lines are lit and every stone is at its demon's tier (${TIER[DEMONS[0].tier]} for the first, ${TIER[DEMONS[DEMONS.length - 1].tier]} for the last). One pact is bound at a time, and it works only while all twenty lines are lit.`)}>
          Pacts
        </span>
        <span class="pg-dust" tabIndex={0} {...tipProps('Soul power', 'From every kill in the blood towers: more in the later ones, twice from a boss. It binds and rerolls pacts.')}>
          {fmt(p.soul ?? 0)} soul
        </span>
      </div>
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
      {DEMONS.slice(0, answered(p)).map((d) => (
        <div key={d.name} class="pg-demon">
          <span class="pix16b" style={{ color: d.color }} tabIndex={0} {...tipProps(`${d.name}, ${d.title}`, `A piece of the Unsealed: ${d.piece.replace(/^the Unsealed's /, 'its ')}. It answers a Pentagram whose every line is lit with every stone at tier ${d.tier} or higher.`)}>
            {d.name} <span class="soft fs15">{d.title}</span>
          </span>
          {d.pacts.map(row)}
        </div>
      ))}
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
  );
}

/** The words of the vision's tip: what it weighs and what it costs. */
const VISION_RULE =
  'The moon shows the best way it finds to lay the stones you hold, set and in the pouch (the junk box is left out): higher tiers and more lines lit, and with a pact bound all twenty lines first. A crossing keeps the kind of stone it holds. It costs soul power every time, whatever it finds, a tier of your highest stone more each tier; laying what it shows is free.';

/** A stone in a vision's row: its art, tier and name, or "empty". */
function VisionStone({ s }: { s: Stone | undefined }) {
  if (!s) return <span class="dim fs15">empty</span>;
  return (
    <span class="pg-vstone">
      <StoneImg s={s} size={22} />
      <TierIcon t={s.tier} sm />
      <span class="fs15">{STONES[s.kind].name}</span>
    </span>
  );
}

/** The vision: the board's own meditation. Pay soul power, see the best arrangement found, lay it or let it go. */
function Vision({ p, u }: { p: Penta; u: UpgradesView }) {
  const v = visionOf(p);
  const why = visionProblem(p);
  const cost = visionCost(p);
  const seeking = u.seeking != null;
  const gain = v && v.now.worth > 0 ? v.then.worth / v.now.worth - 1 : null;
  return (
    <div class="upg-card pg-pacts pg-vision">
      <div class="row pg-pouchhead">
        <span class="upg-lbl" tabIndex={0} {...tipProps('Vision', VISION_RULE)}>
          Vision
        </span>
        <span class="pg-dust" tabIndex={0} {...tipProps('Soul power', 'From every kill in the blood towers: more in the later ones, twice from a boss. It rerolls pacts and pays for visions.')}>
          {fmt(p.soul ?? 0)} soul
        </span>
      </div>
      {seeking ? (
        <div class="pg-seek" role="progressbar" aria-label="The vision is forming" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((u.seeking ?? 0) * 100)}>
          <span class="pg-none">The moon turns the stones over</span>
          <i>
            <b style={{ transform: `scaleX(${u.seeking ?? 0})` }} />
          </i>
        </div>
      ) : v ? (
        <>
          <div class="row pg-vsum">
            <span class="fs16">
              <span class="soft">Lines </span>
              {v.now.lit} <span class="soft">to</span> <b class={v.then.lit > v.now.lit ? 'good' : ''}>{v.then.lit}</b>
            </span>
            {gain != null && (
              <span class="fs16" tabIndex={0} {...tipProps('Power', "All the board's stones together, each at its tier and the share it burns at.")}>
                <span class="soft">Power </span>
                <b class={gain > 0.0005 ? 'good' : ''}>+{Math.round(gain * 1000) / 10}%</b>
              </span>
            )}
          </div>
          <div class="row pg-acts">
            {v.moves.length > 0 && (
              <button type="button" class="upg-btn small amber" data-track="penta-vision-take" onClick={pentaTakeVision} {...tipProps('Lay it', 'Sets the board as the vision shows. Free; what it replaces goes back to the pouch.')}>
                Lay it
              </button>
            )}
            <button type="button" class="upg-btn small" data-track="penta-vision-drop" onClick={pentaDropVision}>
              {v.moves.length > 0 ? 'Let it go' : 'Done'}
            </button>
          </div>
          {v.moves.length === 0 ? (
            <span class="dim fs16">The moon finds nothing better than the board as it lies.</span>
          ) : (
            <div class="pg-vmoves">
              {v.moves.map((place) => (
                <div key={place} class="pg-vmove">
                  <span class="pg-none">{PLACES[place].kind ? `${STONES[PLACES[place].kind as StoneKind].name}'s point` : `Crossing ${place - BIG_STONES.length + 1}`}</span>
                  <span class="row pg-vswap">
                    <VisionStone s={stoneById(p, p.board[place])} />
                    <span class="soft" aria-label="becomes">
                      ›
                    </span>
                    <VisionStone s={stoneById(p, v.board[place])} />
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <span class="dim fs16">The moon lays your stones the best way it finds. You choose whether to follow.</span>
          <div class="row pg-acts">
            <button type="button" class="upg-btn small amber" data-track="penta-vision" {...guarded(why, pentaVision)} {...tipProps('Seek a vision', both(VISION_RULE, why))}>
              {`Seek a vision · ${fmt(cost)} soul`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function PentagramPage({ u }: { u: UpgradesView }) {
  const p = hero(game).penta;
  if (!p) return null;
  const picked = u.stone != null && !p.board.includes(u.stone) ? stoneById(p, u.stone) : undefined;
  const place = Math.max(0, Math.min(PLACES.length - 1, u.place));
  const target = picked ? targetOf(p, picked, place) : place;
  return (
    <div class="pg">
      <div class="upg-card pg-boardcard">
        <div class="row pg-boardhead">
          <span class="upg-lbl" tabIndex={0} {...tipProps('The Pentagram', BOARD_RULE)}>
            The Pentagram
          </span>
          <LinesBar p={p} />
          <Purse p={p} />
        </div>
        <NextStep p={p} u={u} />
        <div class="pg-boardwrap">
          <Board p={p} u={u} picked={picked} target={target} />
        </div>
        <BoardGives p={p} />
      </div>
      <div class="pg-side">
        <div class="row upg-tabs pg-tabs">
          {(['stones', 'pacts', 'vision'] as const).map((t) => (
            <button type="button" key={t} class={`upg-tab ${u.pentaTab === t ? 'on' : ''}`} aria-pressed={u.pentaTab === t} data-track={`penta-tab-${t}`} onClick={() => pentaTab(t)}>
              {t === 'stones' ? 'Stones' : t === 'pacts' ? 'Pacts' : 'Vision'}
              {t === 'pacts' && pactNews(p) && <i class="upg-dot pg-tabdot" aria-label="A demon has answered" />}
            </button>
          ))}
        </div>
        {u.pentaTab === 'pacts' ? (
          <Pacts p={p} />
        ) : u.pentaTab === 'vision' ? (
          <Vision p={p} u={u} />
        ) : (
          <>
            {/* On a phone the card is a sheet at the foot of the page, there only while something is picked. */}
            <div class={`pg-cardwrap ${picked || u.fix != null || u.find ? 'open' : ''}`}>
              <button type="button" class="pg-close" aria-label="Close" data-track="penta-close" onClick={pentaClose}>
                ×
              </button>
              {picked ? <PouchCard p={p} s={picked} where={target} /> : u.fix != null ? <LineCard p={p} line={u.fix} /> : <PlaceCard p={p} place={place} />}
            </div>
            <Pouch p={p} u={u} picked={picked} place={target} />
          </>
        )}
      </div>
    </div>
  );
}
