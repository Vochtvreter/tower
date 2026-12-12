/**
 * The Upgrades window's Pentagram page (docs/specs/blood-moon.md, B16): the board with its ten places and the
 * lines their shards light, the stone picked (on the board or in the pouch) with what it gives and what dust
 * does to it, and the pouch with its junk box. Everything is done by the rules in `game/pentagram.ts`.
 */

import { DEMONS, LINES, PACTS, PLACES, PRISM, STONES } from '../game/data';
import type { PactId, StoneKind } from '../game/data';
import {
  answered,
  bindCost,
  bindProblem,
  pactOf,
  pactText,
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
  recutProblem,
  settle,
  stoneById,
  stoneText,
  stoneValue,
  transmuteCost,
  transmuteProblem,
} from '../game/sim';
import type { Penta, Stone } from '../game/types';
import { game, pentaBind, pentaGraft, pentaGrind, pentaJunk, pentaRecut, pentaReroll, pentaSet, pentaTakeOut, pentaTransmute, pentaUndo, tipProps, viewUpgrades } from '../store';
import type { UpgradesView } from '../store';
import { fmt } from './common';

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
  return pouchOf(p).some((s) => !s.junk && p.board.some((id, place) => fits(place, s.kind) && (stoneById(p, id)?.tier ?? 0) < s.tier));
}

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

/** The four shards of a stone as dots in their colours; on a set stone each may be recut (`recutting`). */
function Shards({ p, s, recutting }: { p: Penta; s: Stone; recutting: boolean }) {
  return (
    <div class="pg-shards">
      {s.shards.map((x, i) => {
        const problem = recutProblem(p, s.id, i);
        return recutting ? (
          <button
            type="button"
            key={i}
            class={`pg-shard ${problem ? 'off' : ''}`}
            disabled={!!problem}
            data-track="penta-recut"
            onClick={() => pentaRecut(s.id, i)}
            {...tipProps(`Recut the ${shardName(x)} shard`, problem ?? `Its colour comes out anew (it may come out the same) for ${fmt(recutCost(s))} dust.`)}
          >
            <i style={{ background: shardColour(x) }} class={x === PRISM ? 'prism' : ''} />
            <span>{fmt(recutCost(s))}</span>
          </button>
        ) : (
          <span key={i} class="pg-shard" tabIndex={0} {...tipProps(`A ${shardName(x)} shard`, x === PRISM ? 'A prismatic shard matches any colour.' : 'A line lights where the shards that meet on it match.')}>
            <i style={{ background: shardColour(x) }} class={x === PRISM ? 'prism' : ''} />
          </span>
        );
      })}
    </div>
  );
}

/** The board: the circle, its twenty lines lit in their shards' colour or dark, and a button on each place. */
function Board({ p, u, picked }: { p: Penta; u: UpgradesView; picked: Stone | undefined }) {
  const { lit, shard } = settle(p);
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
          return <line key={line} x1={x1} y1={y1} x2={x2} y2={y2} class={lit[line] ? 'lit' : ''} style={lit[line] ? { stroke: shardColour(colour) } : undefined} />;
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
            class={`pg-place ${place.kind ? 'point' : 'cross'} ${u.place === i && !picked ? 'on' : ''} ${can ? 'fits' : ''} ${s ? '' : 'empty'}`}
            style={{ left: `${((place.x + 1.2) / 2.4) * 100}%`, top: `${((place.y + 1.2) / 2.4) * 100}%` }}
            data-track="penta-place"
            aria-label={name}
            onClick={() =>
              picked && can
                ? pentaSet(i, picked.id)
                : viewUpgrades((v) => {
                    v.place = i;
                    v.stone = null;
                  })
            }
            {...tipProps(name, s ? stoneText(s.kind, stoneValue(s.kind, s.tier, burnAt(p, i))) : place.kind ? `Only a ${STONES[place.kind].name} sits here.` : 'Any small stone sits on a crossing.')}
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
      <span class="upg-lbl soft">{set ? `Burns at ${Math.round(burnAt(p, place) * 100)}% · ${lines} of 4 lines lit` : 'At full burn'}</span>
      <span class="fs18">{stoneText(s.kind, stoneValue(s.kind, s.tier, set ? burnAt(p, place) : 1))}</span>
    </div>
  );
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
      <span class="upg-lbl soft">Shards · recut one with dust</span>
      <Shards p={p} s={s} recutting />
      <button type="button" class="upg-btn small" data-track="penta-out" onClick={() => pentaTakeOut(place)}>
        Take out
      </button>
    </div>
  );
}

/** A stone picked in the pouch: what it would give, setting it or grafting it where it fits, transmuting, junk. */
function PouchCard({ p, s, place }: { p: Penta; s: Stone; place: number }) {
  // Where it goes: the place picked if it fits there, else its own point or the first crossing.
  const where = fits(place, s.kind) ? place : PLACES.findIndex((_, i) => fits(i, s.kind));
  const there = stoneById(p, p.board[where]);
  const graftWhy = there ? graftProblem(p, where, s.id) : null;
  const transWhy = transmuteProblem(p, s.id);
  return (
    <div class="upg-card pg-detail">
      <span class="upg-lbl">In the pouch</span>
      <span class="pix16b" style={{ color: STONES[s.kind].color }}>
        {STONES[s.kind].name} {TIER[s.tier]}
      </span>
      <Gives p={p} s={s} place={where} />
      <Shards p={p} s={s} recutting={false} />
      {there && <span class="fs15 dim">There now: {STONES[there.kind].name} {TIER[there.tier]}. Tap a place that glows to set it there.</span>}
      <div class="row pg-acts">
        <button type="button" class="upg-btn small amber" data-track="penta-set" onClick={() => pentaSet(where, s.id)} {...tipProps('Set', there ? `Set it in place of the ${STONES[there.kind].name}, which goes back to the pouch. Free.` : 'Set it on the board. Free; it can be taken out again.')}>
          Set
        </button>
        {there && (
          <button
            type="button"
            class={`upg-btn small ${graftWhy ? 'off' : ''}`}
            disabled={!!graftWhy}
            data-track="penta-graft"
            onClick={() => pentaGraft(where, s.id)}
            {...tipProps(`Graft · ${fmt(graftCost(s))} dust`, graftWhy ?? `It takes the place of the ${STONES[there.kind].name} and keeps that stone's shards, so the lines stay lit. The old stone is used up.`)}
          >
            Graft {fmt(graftCost(s))}
          </button>
        )}
        <button
          type="button"
          class={`upg-btn small ${transWhy ? 'off' : ''}`}
          disabled={!!transWhy}
          data-track="penta-transmute"
          onClick={() => pentaTransmute(s.id)}
          {...tipProps(`Transmute · ${fmt(transmuteCost(s))} dust`, transWhy ?? `It becomes another ${STONES[s.kind].big ? 'large' : 'small'} stone at random; its tier and shards stay.`)}
        >
          Transmute {fmt(transmuteCost(s))}
        </button>
        <button type="button" class="upg-btn small" data-track="penta-junk" onClick={() => pentaJunk(s.id, true)} {...tipProps('To the junk box', `Grind it with the rest of the junk for ${fmt(grindOf(s.tier))} dust.`)}>
          Junk
        </button>
      </div>
    </div>
  );
}

/** The pouch, its stones by kind (the best first), and the junk box with Grind all and its undo. */
function Pouch({ p, picked, place }: { p: Penta; picked: Stone | undefined; place: number }) {
  const held = pouchOf(p);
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
          : viewUpgrades((v) => {
              v.stone = v.stone === s.id ? null : s.id;
            })
      }
      {...tipProps(`${STONES[s.kind].name} ${TIER[s.tier]}`, inJunk ? 'In the junk box. Tap to take it back.' : stoneText(s.kind, stoneValue(s.kind, s.tier)) + ' at full burn.')}
    >
      <Gem s={s} size={26} />
    </button>
  );
  return (
    <div class="upg-card pg-pouch">
      <div class="row pg-pouchhead">
        <span class="upg-lbl" tabIndex={0} {...tipProps('The pouch', `Stones found in the blood towers wait here, up to 60. With the pouch full, what is found is ground to dust.`)}>
          Pouch · {held.length}
        </span>
        <span class="pg-dust" tabIndex={0} {...tipProps('Dust', 'Ground from stones. It recuts a shard, grafts a stone in place of another, or transmutes one.')}>
          {fmt(p.dust)} dust
        </span>
      </div>
      {keep.length === 0 && <span class="dim fs16">Empty. Stones drop in the blood towers: one in twenty kills, more from elites, always from a boss.</span>}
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

/** The demons that have answered, each with its three pacts (bind one, reroll any), and those still to answer. */
function Pacts({ p }: { p: Penta }) {
  const awake = litCount(p) >= LINES.length;
  const asleep = p.bound && !awake;
    const row = (id: PactId) => {
    const pact = pactOf(p, id)!;
    const on = p.bound === id;
    const bindWhy = bindProblem(p, id);
    const rollWhy = rerollProblem(p, id);
    const cost = bindCost(p, id);
    return (
      <div key={id} class={`pg-pact ${on ? 'on' : ''}`}>
        <div class="pg-pacttext">
          <b>{PACTS[id].name}</b>
          <span class="fs16">{pactText(pact)}.</span>
        </div>
        <div class="row pg-acts">
          {on ? (
            <span class="upg-lbl soft">{asleep ? 'Bound · asleep' : 'Bound'}</span>
          ) : (
            <button type="button" class={`upg-btn small ${bindWhy ? 'off' : 'amber'}`} disabled={!!bindWhy} data-track="pact-bind" onClick={() => pentaBind(id)} {...tipProps(`Bind ${PACTS[id].name}`, bindWhy ?? (p.bound ? `It takes the place of ${PACTS[p.bound].name}. ` : '') + (cost ? `Costs ${fmt(cost)} soul power.` : 'Your first pact is free.'))}>
              Bind{cost ? ` ${fmt(cost)}` : ''}
            </button>
          )}
          <button type="button" class={`upg-btn small ${rollWhy ? 'off' : ''}`} disabled={!!rollWhy} data-track="pact-reroll" onClick={() => pentaReroll(id)} {...tipProps('Reroll', rollWhy ?? `Its figures are rolled anew (they may come out worse) for ${fmt(rerollCost(id))} soul power.`)}>
            Reroll {fmt(rerollCost(id))}
          </button>
        </div>
      </div>
    );
  };
  return (
    <div class="upg-card pg-pacts">
      <div class="row pg-pouchhead">
        <span class="upg-lbl" tabIndex={0} {...tipProps('Pacts', 'A demon answers when all twenty lines are lit and every stone is at its tier. One pact is bound at a time, and it works only while all twenty lines are lit.')}>
          Pacts
        </span>
        <span class="pg-dust" tabIndex={0} {...tipProps('Soul power', 'From every kill in the blood towers: more in the later ones, twice from a boss. It binds and rerolls pacts.')}>
          {fmt(p.soul ?? 0)} soul
        </span>
      </div>
      {asleep && <span class="fs15 amber">The pact sleeps until all twenty lines are lit.</span>}
      {DEMONS.map((d, i) =>
        i < answered(p) ? (
          <div key={d.name} class="pg-demon">
            <span class="pix16b" style={{ color: d.color }}>
              {d.name} <span class="soft fs15">{d.title}</span>
            </span>
            {d.pacts.map(row)}
          </div>
        ) : (
          <div key={d.name} class="pg-demon shut">
            <span class="dim fs16">
              {i === answered(p) ? `A demon answers when all twenty lines are lit and every stone is tier ${TIER[d.tier]} or higher.` : `A demon of tier ${TIER[d.tier]} stones.`}
            </span>
          </div>
        ),
      )}
    </div>
  );
}

export function PentagramPage({ u }: { u: UpgradesView }) {
  const p = hero(game).penta;
  if (!p) return null;
  const picked = u.stone != null && !p.board.includes(u.stone) ? stoneById(p, u.stone) : undefined;
  const place = Math.max(0, Math.min(PLACES.length - 1, u.place));
  return (
    <div class="pg">
      <div class="upg-card pg-boardcard">
        <div class="row pg-pouchhead">
          <span class="upg-lbl" tabIndex={0} {...tipProps('The Pentagram', 'Each point of the star takes its own large stone, each crossing any small one. Every stone has four shards; where two shards of one colour meet on a line it lights, and a stone burns brighter for each lit line it meets. The shards turn by themselves to light the most.')}>
            The Pentagram
          </span>
          <span class="pg-lit">{litCount(p)} / 20 lines lit</span>
        </div>
        <Board p={p} u={u} picked={picked} />
      </div>
      <div class="pg-side">
        <div class="row upg-tabs pg-tabs">
          {(['stones', 'pacts'] as const).map((t) => (
            <button type="button" key={t} class={`upg-tab ${u.pentaTab === t ? 'on' : ''}`} aria-pressed={u.pentaTab === t} data-track={`penta-tab-${t}`} onClick={() => viewUpgrades((v) => (v.pentaTab = t))}>
              {t === 'stones' ? 'Stones' : `Pacts${answered(p) ? ` · ${answered(p)}` : ''}`}
            </button>
          ))}
        </div>
        {u.pentaTab === 'pacts' ? (
          <Pacts p={p} />
        ) : (
          <>
            {picked ? <PouchCard p={p} s={picked} place={place} /> : <PlaceCard p={p} place={place} />}
            <Pouch p={p} picked={picked} place={place} />
          </>
        )}
      </div>
    </div>
  );
}
