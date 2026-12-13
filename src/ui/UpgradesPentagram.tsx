/**
 * The Upgrades window's Pentagram page (docs/specs/blood-moon.md, B16): the board with its ten places and the
 * lines their shards light, the stone picked (on the board or in the pouch) with what it gives and what dust
 * does to it, and the pouch with its junk box. Everything is done by the rules in `game/pentagram.ts`.
 */

import { DEMONS, LINES, PACTS, PLACES, POUCH_CAP, PRISM, SET_TWO_ORDER, STONE_BASE, STONE_DROP, STONE_LINE, STONE_TIERS, STONES, TOWERS } from '../game/data';
import type { PactId, StoneKind } from '../game/data';
import {
  answered,
  bestPlaceFor,
  bindCost,
  bindProblem,
  pactNews,
  pactOf,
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
  litAfterSet,
  litCount,
  PLACE_LINES,
  pouchOf,
  recutCost,
  recutOdds,
  shardLines,
  recutProblem,
  settle,
  spareStones,
  stepUpCost,
  stepUps,
  isStepUp,
  stoneById,
  stoneText,
  stoneValue,
  transmuteCost,
  transmuteProblem,
} from '../game/sim';
import type { Penta, Stone } from '../game/types';
import { game, pentaBind, pentaTab, pentaGraft, pentaGraftAll, pentaGrind, pentaJunk, pentaJunkSpare, pentaPick, pentaRecut, pentaReroll, pentaKeepRoll, pentaDropRoll, pentaSet, pentaTakeOut, pentaTap, pentaTransmute, pentaUndo, pressTwice, tipProps, ui, viewUpgrades } from '../store';
import type { UpgradesView } from '../store';
import { fmt } from './common';
import { PathMark } from './PathMark';

/** The shards' colours on the page: five, and the prismatic one that matches any. */
export const SHARD_COLOURS = ['#ff4d5e', '#ffb84a', '#8be05c', '#5fb0ff', '#c07cff'];
const SHARD_NAMES = ['red', 'amber', 'green', 'blue', 'violet'];
const shardColour = (x: number | null) => (x === null ? '#262248' : x === PRISM ? '#ffffff' : SHARD_COLOURS[x]);
const shardName = (x: number) => (x === PRISM ? 'prismatic' : SHARD_NAMES[x]);
const TIER = ['', 'I', 'II', 'III', 'IV', 'V'];
const short = (kind: StoneKind) => STONES[kind].name.replace(/stone$| Shard$/, '');

/** Whether a stone in the pouch would be a step up somewhere it fits (an empty place, or a lower tier): the tab's dot. */
export function pentaCalls(p: Penta | undefined): boolean {
  if (!p) return false;
  return pouchOf(p).some((s) => !s.junk && isStepUp(p, s));
}

/** Where each tier of stone drops: "I in the Blood Spire, II in the Blood Fangs … V in the Blood Needle". */
export function tierSource(): string {
  const at = SET_TWO_ORDER.slice(0, TIER.length - 1).map((id, i) => `${TIER[i + 1]} in ${TOWERS[id].name.replace(/^The /, 'the ')}`);
  return `A blood tower's stones are of its tier: ${at.join(', ')}.`;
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

/** A stone as a small gem: a diamond for a large stone, a round for a small one, in its kind's colour, with its tier. */
function Gem({ s, size = 34 }: { s: Stone; size?: number }) {
  return (
    <span class={`pg-gem ${STONES[s.kind].big ? 'big' : 'small'}`} style={{ width: `${size}px`, height: `${size}px`, '--gem': STONES[s.kind].color } as Record<string, string>}>
      <b>{TIER[s.tier]}</b>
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
 * The four shards of a stone as dots in their colours; on a set stone (`place`) each may be recut. Each recut shard
 * is marked by the line it faces: filled for a lit line (a recut may darken it, so it asks first), a hollow ring for a
 * dark one (a recut can only light more).
 */
function Shards({ p, s, place }: { p: Penta; s: Stone; place: number | null }) {
  const faces = place === null ? [] : shardLines(p, place);
  return (
    <div class="pg-shards">
      {s.shards.map((x, i) => {
        if (place === null)
          return (
            <span key={i} class="pg-shard" tabIndex={0} {...tipProps(`A ${shardName(x)} shard`, x === PRISM ? 'A prismatic shard matches any colour.' : 'A line lights where the shards that meet on it match.')}>
              <i style={{ background: shardColour(x) }} class={x === PRISM ? 'prism' : ''} />
            </span>
          );
        const problem = recutProblem(p, s.id, i);
        const face = faces[i];
        const key = `penta-recut:${s.id}:${i}`;
        const armed = ui.upgrades?.arm?.id === key;
        const odds = armed ? recutOdds(p, s.id, i) : null;
        const where = face.lit ? `Faces ${lineName(p, face.line)}, lit. A recut may darken it.` : `Faces ${lineName(p, face.line)}, dark: a recut can only light more.`;
        const prism = x === PRISM ? ' A prismatic shard matches every colour; a recut almost surely gives that up.' : '';
        return (
          <button
            type="button"
            key={i}
            class={`pg-shard ${problem ? 'off' : ''} ${armed ? 'armed' : ''}`}
            data-track={armed ? 'penta-recut-confirm' : 'penta-recut'}
            {...guarded(problem, () => pressTwice(key, face.lit, () => pentaRecut(s.id, i)))}
            {...facing(
              face.line,
              tipProps(
                armed ? 'Recut? It risks a lit line' : `Recut the ${shardName(x)} shard`,
                both(
                  `${where}${prism} Its colour comes out anew (it may come out the same) for ${fmt(recutCost(s))} dust.` +
                    (odds ? ` ${recutRisk(odds).replace('Recut? d', 'D')}. Press again to recut it.` : face.lit ? ' The first press asks, the second recuts it.' : ''),
                  problem,
                ),
              ),
            )}
          >
            <i style={{ background: shardColour(x) }} class={x === PRISM ? 'prism' : ''} />
            <em class={`pg-face ${face.lit ? 'lit' : 'dark'}`} style={face.lit ? { background: shardColour(x) } : undefined} aria-hidden="true" />
            <span>{armed ? '?' : fmt(recutCost(s))}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The board: the circle, its twenty lines lit in their shards' colour or dark, and a button on each place. */
function Board({ p, u, picked, target }: { p: Penta; u: UpgradesView; picked: Stone | undefined; target: number }) {
  const { lit, shard } = settle(p);
  // The place in focus (the picked stone's target, or the place shown) has its four lines drawn stronger.
  const focus = picked ? target : u.place;
  // A shard under the pointer shows the one line it faces (only while its place's card is up).
  const shown = picked ? null : (u.line ?? null);
  const pos = (i: number) => [PLACES[i].x, PLACES[i].y];
  return (
    <div class="pg-board">
      <svg class="pg-lines" viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true">
        <circle r="1" class="pg-ring" />
        {LINES.map(([a, b], line) => {
          const [x1, y1] = pos(a);
          const [x2, y2] = pos(b);
          const sa = shard[a][PLACE_LINES[a].indexOf(line)];
          const sb = shard[b][PLACE_LINES[b].indexOf(line)];
          const colour = sa === PRISM ? sb : sa;
          const mine = shown != null ? shown === line : a === focus || b === focus;
          return <line key={line} x1={x1} y1={y1} x2={x2} y2={y2} class={`${lit[line] ? 'lit' : ''} ${mine ? 'mine' : ''} ${shown === line ? 'face' : ''}`} style={lit[line] ? { stroke: shardColour(colour) } : undefined} />;
        })}
      </svg>
      {PLACES.map((place, i) => {
        const s = stoneById(p, p.board[i]);
        const can = picked && fits(i, picked.kind);
        const name = s ? `${STONES[s.kind].name}, tier ${TIER[s.tier]}` : place.kind ? `${STONES[place.kind].name}'s point` : 'A crossing';
        return (
          <button
            type="button"
            key={i}
            class={`pg-place ${place.kind ? 'point' : 'cross'} ${u.place === i && !picked ? 'on' : ''} ${can ? 'fits' : ''} ${picked && target === i ? 'target' : ''} ${s ? '' : 'empty'}`}
            style={{ left: `${((place.x + 1.2) / 2.4) * 100}%`, top: `${((place.y + 1.2) / 2.4) * 100}%` }}
            data-track="penta-place"
            aria-label={name}
            // With a stone picked, a tap on a place it fits aims it there; it is set only by the card's Set or Graft.
            onClick={() => pentaTap(i, !!can)}
            {...tipProps(
              name,
              (s ? stoneText(s.kind, stoneValue(s.kind, s.tier, burnAt(p, i))) : place.kind ? `Only a ${STONES[place.kind].name} sits here.` : 'Any small stone sits on a crossing.') +
                (can && target !== i ? ` Tap to aim the ${STONES[picked!.kind].name} here.` : ''),
            )}
          >
            {s ? <Gem s={s} /> : <span class={`pg-gem ${place.kind ? 'big' : 'small'} hollow`} />}
            <b>{s ? short(s.kind) : ''}</b>
          </button>
        );
      })}
    </div>
  );
}

/** What a stone gives where it is set (or would, set in `place`), with the lines it meets. */
function Gives({ p, s, place }: { p: Penta; s: Stone; place: number }) {
  const lines = PLACE_LINES[place].filter((line) => settle(p).lit[line]).length;
  const set = p.board[place] === s.id;
  return (
    <div class="upg-well">
      <span class="upg-lbl soft" tabIndex={0} {...tipProps('Burn', `A stone gives ${Math.round(STONE_BASE * 100)}% of its power alone, and ${Math.round(STONE_LINE * 100)}% more for every lit line it meets: all four lit is full burn.`)}>
        {set ? `Burns at ${Math.round(burnAt(p, place) * 100)}% · ${lines} of 4 lines lit` : 'At full burn'}
      </span>
      <span class="fs18">{stoneText(s.kind, stoneValue(s.kind, s.tier, set ? burnAt(p, place) : 1))}</span>
    </div>
  );
}

/** The shards' label: what an armed recut risks, in the label's own line so nothing below moves. */
function RecutLabel({ p, s }: { p: Penta; s: Stone }) {
  const arm = ui.upgrades?.arm?.id ?? '';
  const prefix = `penta-recut:${s.id}:`;
  if (!arm.startsWith(prefix)) return <span class="upg-lbl soft">Shards · recut one with dust</span>;
  const odds = recutOdds(p, s.id, Number(arm.slice(prefix.length)));
  return <span class="upg-lbl amber">{recutRisk(odds)}</span>;
}

/** The stone set in the place picked: what it gives, its shards to recut, and taking it out. */
function PlaceCard({ p, place }: { p: Penta; place: number }) {
  const s = stoneById(p, p.board[place]);
  const kind = PLACES[place].kind;
  if (!s)
    return (
      <div class="upg-card pg-detail">
        <span class="upg-lbl">{kind ? `${STONES[kind].name}'s point` : 'A crossing'}</span>
        <span class="dim fs16">Empty. Pick a stone in the pouch that fits, then this place.</span>
      </div>
    );
  return (
    <div class="upg-card pg-detail">
      <span class="upg-lbl">{kind ? 'Point' : 'Crossing'} · set</span>
      <span class="pix16b" style={{ color: STONES[s.kind].color }}>
        {STONES[s.kind].name} {TIER[s.tier]}
      </span>
      <Gives p={p} s={s} place={place} />
      <RecutLabel p={p} s={s} />
      <Shards p={p} s={s} place={place} />
      <button type="button" class="upg-btn small" data-track="penta-out" onClick={() => pentaTakeOut(place)}>
        Take out
      </button>
    </div>
  );
}

/** Where a stone picked in the pouch goes: the place aimed at if it fits there, else where it is best put. */
export function targetOf(p: Penta, s: Stone, place: number): number {
  return fits(place, s.kind) ? place : bestPlaceFor(p, s.id);
}

/** "20 → 18 lines", or "stays 20 lines". */
const linesTo = (now: number, then: number) => (now === then ? `stays ${now} lines` : `${now} → ${then} lines`);

/**
 * A stone picked in the pouch: what it would give, and setting it or grafting it on its target, each saying what it
 * does to the lines; transmuting; junk. A Set that would lower the lines or put the bound pact to sleep asks first.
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
  const after = litAfterSet(p, where, s.id);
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
      {armed ? `Set? ${now} → ${after}` : 'Set'}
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
    <div class="upg-card pg-detail">
      <span class="upg-lbl">In the pouch</span>
      <span class="pix16b" style={{ color: STONES[s.kind].color }}>
        {STONES[s.kind].name} {TIER[s.tier]}
      </span>
      <Gives p={p} s={s} place={where} />
      <Shards p={p} s={s} place={null} />
      <span class="fs15 dim">
        {there ? `There now: ${STONES[there.kind].name} ${TIER[there.tier]}.` : `There now: nothing.`} Tap a place that glows to aim it elsewhere.
      </span>
      <div class="row pg-acts">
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
      <span class={`fs15 ${risky ? 'amber' : 'dim'}`}>
        {there && !graftWhy ? `Graft: ${linesTo(now, now)} · ` : ''}
        {setWords}
      </span>
      {swap && !graftWhy && <span class={`fs15 ${graftArmed ? 'amber' : 'dim'}`}>{swapWords}</span>}
    </div>
  );
}

/** The pouch, its stones by kind (the best first), and the junk box with Grind all and its undo. */
function Pouch({ p, picked, place }: { p: Penta; picked: Stone | undefined; place: number }) {
  const held = pouchOf(p);
  const spare = spareStones(p).length;
  const lit = litCount(p);
  const ups = stepUps(p).length;
  const upCost = stepUpCost(p);
  const keep = held.filter((s) => !s.junk).sort((a, b) => (STONES[a.kind].big === STONES[b.kind].big ? 0 : STONES[a.kind].big ? -1 : 1) || a.kind.localeCompare(b.kind) || b.tier - a.tier);
  const junk = held.filter((s) => s.junk);
  const dust = junk.reduce((n, s) => n + grindOf(s.tier), 0);
  const chip = (s: Stone, inJunk: boolean) => (
    <button
      type="button"
      key={s.id}
      class={`pg-chip ${picked?.id === s.id ? 'on' : ''} ${fits(place, s.kind) ? 'fits' : ''}`}
      data-track={inJunk ? 'penta-unjunk' : 'penta-stone'}
      onClick={() =>
        inJunk
          ? pentaJunk(s.id, false)
          : pentaPick(s.id)
      }
      {...tipProps(`${STONES[s.kind].name} ${TIER[s.tier]}`, inJunk ? 'In the junk box. Tap to take it back.' : stoneText(s.kind, stoneValue(s.kind, s.tier)) + ' at full burn.')}
    >
      <Gem s={s} size={26} />
    </button>
  );
  return (
    <div class="upg-card pg-pouch">
      <div class="row pg-pouchhead">
        <span class="upg-lbl" tabIndex={0} {...tipProps('The pouch', `Stones found in the blood towers wait here, up to ${POUCH_CAP} with the junk box. With the pouch full, junk and spare stones are ground first to make room for a better one. ${tierSource()}`)}>
          Pouch · {keep.length}
          {junk.length > 0 && ` · junk ${junk.length}`}
        </span>
        {spare > 0 && (
          <button type="button" class="upg-btn small" data-track="penta-junk-spare" onClick={pentaJunkSpare} {...tipProps('Junk the spare', `Sends to the junk box the ${spare === 1 ? 'stone' : `${spare} stones`} that would be no step up anywhere they fit (a stone of the same or a higher tier is set in every such place). By tier: colours are not weighed, and a Set of a same-tier stone can still light a line${lit < LINES.length ? ' (a stone with a prismatic shard is kept while a line is dark)' : ''}. Nothing is ground until Grind all.`)}>
            Junk the spare · {spare}
          </button>
        )}
        {ups > 0 && (
          <button
            type="button"
            class={`upg-btn small ${upCost.payable ? 'amber' : 'off'}`}
            data-track="penta-graft-all"
            {...guarded(upCost.payable ? null : `Not enough dust: the first takes more than the ${fmt(p.dust)} held.`, pentaGraftAll)}
            {...tipProps(
              upCost.payable < ups ? `Graft ${upCost.payable} of ${ups}` : `Graft ${ups}`,
              `Grafts each stone onto the place of its own kind it betters, keeping that place's shards: the lines stay lit.` +
                (upCost.payable < ups ? ` The dust held pays for ${upCost.payable} of the ${ups} (${fmt(upCost.dust)} dust for all).` : ''),
            )}
          >
            Graft {upCost.payable < ups ? `${upCost.payable}/${ups}` : ups} · {fmt(upCost.payable ? upCost.payableDust : upCost.dust)}
          </button>
        )}
        <span class="pg-dust" tabIndex={0} {...tipProps('Dust', 'Ground from stones. It recuts a shard, grafts a stone in place of another, or transmutes one.')}>
          {fmt(p.dust)} dust
        </span>
      </div>
      {keep.length === 0 && <span class="dim fs16">Empty. Stones drop in the blood towers: one in {Math.round(1 / STONE_DROP)} kills, more from elites, always from a boss. {tierSource()}</span>}
      <div class="pg-chips">{keep.map((s) => chip(s, false))}</div>
      {(junk.length > 0 || p.ground) && (
        <div class="pg-junk">
          <span class="upg-lbl soft">Junk box</span>
          <div class="pg-chips">{junk.map((s) => chip(s, true))}</div>
          <div class="row pg-acts">
            {junk.length > 0 && (
              <button type="button" class="upg-btn small amber" data-track="penta-grind" onClick={pentaGrind}>
                Grind all · {fmt(dust)}
              </button>
            )}
            {p.ground && (
              <button type="button" class="upg-btn small" data-track="penta-undo" onClick={pentaUndo} {...tipProps('Undo', 'Put the stones of the last grind back, while their dust is unspent.')}>
                Undo grind
              </button>
            )}
          </div>
        </div>
      )}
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

export function PentagramPage({ u }: { u: UpgradesView }) {
  const p = hero(game).penta;
  if (!p) return null;
  const picked = u.stone != null && !p.board.includes(u.stone) ? stoneById(p, u.stone) : undefined;
  const place = Math.max(0, Math.min(PLACES.length - 1, u.place));
  const target = picked ? targetOf(p, picked, place) : place;
  const lit = litCount(p);
  return (
    <div class="pg">
      <div class="upg-card pg-boardcard">
        <div class="row pg-pouchhead">
          <span class="upg-lbl" tabIndex={0} {...tipProps('The Pentagram', BOARD_RULE)}>
            The Pentagram
          </span>
          <span class="pg-lit" tabIndex={0} {...tipProps(`${lit} of ${LINES.length} lines lit`, BOARD_RULE)}>
            {lit} / {LINES.length} lines lit
            {p.bound && lit < LINES.length && <span class="amber"> · pact asleep</span>}
          </span>
        </div>
        <Board p={p} u={u} picked={picked} target={target} />
      </div>
      <div class="pg-side">
        <div class="row upg-tabs pg-tabs">
          {(['stones', 'pacts'] as const).map((t) => (
            <button type="button" key={t} class={`upg-tab ${u.pentaTab === t ? 'on' : ''}`} aria-pressed={u.pentaTab === t} data-track={`penta-tab-${t}`} onClick={() => pentaTab(t)}>
              {t === 'stones' ? 'Stones' : 'Pacts'}
              {t === 'pacts' && pactNews(p) && <i class="upg-dot pg-tabdot" aria-label="A demon has answered" />}
            </button>
          ))}
        </div>
        {u.pentaTab === 'pacts' ? (
          <Pacts p={p} />
        ) : (
          <>
            {picked ? <PouchCard p={p} s={picked} where={target} /> : <PlaceCard p={p} place={place} />}
            <Pouch p={p} picked={picked} place={target} />
          </>
        )}
      </div>
    </div>
  );
}
