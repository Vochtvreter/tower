/**
 * The Upgrades window's Hunt page (docs/specs/perks.md): the tree of perks
 * against the tainted, the chosen perk in words with its price against the
 * trophies held, and the trophies with where each is found.
 */

import { PERKS, PERK_BRANCHES, PERK_IDS, TOWERS, TOWER_ORDER, TROPHIES } from '../game/data';
import type { EnemyType, PerkId } from '../game/data';
import { finalOpen, hero, perkOpen, perkPrice, perkProblem, perkRank, perkText, trophyHome, trophySource } from '../game/sim';
import type { Character } from '../game/types';
import { buyPerkRank, game, tipProps, viewUpgrades } from '../store';
import type { UpgradesView } from '../store';
import { CoinGlyph, fmt } from './common';
import { PERK_ICON, PERK_PLACE } from './huntArt';
import { Sprite } from './Sprite';
import { iconOf } from './sprites';

const KIND_WORD = { rank: '', keystone: 'Keystone', capstone: 'Capstone' } as const;

/** What a keystone answers: the phase by name once the final boss has shown itself, and only a hint before (P17). */
function answers(id: PerkId): string | null {
  const phase = PERKS[id].phase;
  if (!phase) return null;
  return finalOpen(game) ? `Answers the final boss's phase ${phase}.` : 'Answers something beneath the towers.';
}

/** The tree's grid: six columns and five rows of nodes, in the units the lines between them are drawn in. */
const COLS = 6;
const ROWS = 5;
const at = (id: PerkId): [number, number] => [((PERK_PLACE[id][0] + 0.5) / COLS) * 100, ((PERK_PLACE[id][1] + 0.5) / ROWS) * 100];

/**
 * One perk in the tree: its icon in a frame that says its kind (a square for a perk with ranks, a diamond for a
 * keystone, a double frame for a capstone), its name, and its ranks as pips. What can be bought now glows; what
 * still stands on a perk not yet learned is dim with a lock.
 */
function PerkNode({ c, id, on }: { c: Character; id: PerkId; on: boolean }) {
  const def = PERKS[id];
  const rank = perkRank(c, id);
  const state = rank >= def.max ? 'full' : !perkOpen(c, id) ? 'shut' : perkProblem(game, id) ? 'open' : 'ready';
  const [x, y] = at(id);
  const what = `${rank > 0 ? perkText(id, rank) : perkText(id, 1)}${KIND_WORD[def.kind] ? ` ${KIND_WORD[def.kind]}.` : ''}${state === 'shut' ? ` Stands on ${def.needs.map((n) => PERKS[n].name).join(def.kind === 'capstone' ? ' and ' : ' or ')}.` : state === 'ready' ? ' You can pay for it now.' : ''}`;
  return (
    <button type="button" class={`hunt-node ${state} ${def.kind} ${on ? 'on' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} aria-pressed={on} data-track={`perk-${id}`} onClick={() => viewUpgrades((v) => (v.perk = id))} {...tipProps(def.name, what)}>
      <span class="hunt-frame">
        <Sprite name={PERK_ICON[id]} size={32} />
        {state === 'shut' && (
          <i class="hunt-lock">
            <Sprite name="lock" size={16} />
          </i>
        )}
      </span>
      <b>{def.name}</b>
      {def.max > 1 ? (
        <span class="hunt-pips" aria-label={`Rank ${rank} of ${def.max}`}>
          {Array.from({ length: def.max }, (_, i) => (
            <i key={i} class={i < rank ? 'got' : ''} />
          ))}
        </span>
      ) : (
        <span class="hunt-pips" aria-label={rank ? 'Learned' : 'Not learned'}>
          <i class={rank ? 'got one' : 'one'} />
        </span>
      )}
    </button>
  );
}

/** The lines of the tree: from each perk to the ones it stands on, lit once both ends are learned. */
function TreeLines({ c }: { c: Character }) {
  return (
    <svg class="hunt-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {PERK_IDS.flatMap((id) =>
        PERKS[id].needs.map((n) => {
          const [x1, y1] = at(n);
          const [x2, y2] = at(id);
          const lit = perkRank(c, n) > 0 && perkRank(c, id) > 0;
          const open = perkRank(c, n) > 0;
          return <line key={`${n}-${id}`} x1={x1} y1={y1} x2={x2} y2={y2} class={lit ? 'lit' : open ? 'open' : ''} vector-effect="non-scaling-stroke" />;
        }),
      )}
    </svg>
  );
}

function Detail({ c, id }: { c: Character; id: PerkId }) {
  const def = PERKS[id];
  const rank = perkRank(c, id);
  const full = rank >= def.max;
  const problem = perkProblem(game, id);
  const price = full ? null : perkPrice(id, rank + 1);
  const needs = def.needs.map((n) => PERKS[n].name);
  return (
    <div class="upg-card hunt-detail">
      <span class="upg-lbl">
        {PERK_BRANCHES[def.branch]}
        {KIND_WORD[def.kind] ? ` · ${KIND_WORD[def.kind]}` : ''}
      </span>
      <span class="pix16b">{def.name}</span>
      <span class="soft fs16" tabIndex={0} {...tipProps(def.name, 'A perk counts only against the tainted, and a rank bought is never taken back.')}>
        Rank {rank} of {def.max}
      </span>
      {rank > 0 && (
        <div class="upg-well">
          <span class="upg-lbl soft">Now</span>
          <span class="fs18">{perkText(id, rank)}</span>
        </div>
      )}
      {!full && (
        <div class="upg-well upg-next">
          <span class="upg-lbl">{rank > 0 ? `Rank ${rank + 1}` : 'When learned'}</span>
          <span class="fs18">{perkText(id, rank + 1)}</span>
        </div>
      )}
      {answers(id) && <span class="fs16 amber">{answers(id)}</span>}
      {needs.length > 0 && rank === 0 && (
        <span class="fs15 dim">
          Stands on {needs.join(def.kind === 'capstone' ? ' and ' : ' or ')}
          {def.kind === 'capstone' ? ' (both).' : '.'}
        </span>
      )}
      {price && (
        <div class="hunt-price">
          {price.trophies.map(([type, n]) => {
            const held = c.trophies[type] ?? 0;
            return (
              <div key={type} class={`hunt-line ${held >= n ? 'ok' : 'short'}`} {...tipProps(TROPHIES[type], `From ${trophySource(type)}, on a hunt.`)}>
                <span>{TROPHIES[type]}</span>
                <b>
                  {fmt(held)} / {fmt(n)}
                </b>
              </div>
            );
          })}
          <div class={`hunt-line ${hero(game).gold >= price.gold ? 'ok' : 'short'}`}>
            <span>
              <CoinGlyph /> Gold
            </span>
            <b>
              {fmt(Math.min(hero(game).gold, price.gold))} / {fmt(price.gold)}
            </b>
          </div>
        </div>
      )}
      <button type="button" class={`upg-btn ${problem ? 'off' : 'amber'} hunt-buy`} disabled={!!problem} data-track="perk-buy" onClick={() => buyPerkRank(id)} {...tipProps(def.name, problem ?? 'Buy this rank with the trophies and gold above.')}>
        {full ? 'As high as it goes' : rank > 0 ? `Buy rank ${rank + 1}` : 'Learn'}
      </button>
      {problem && !full && <span class="fs15 dim">{problem}</span>}
    </div>
  );
}

/** The trophies held, a chip each, grouped by the tower they come from; the tip says where and what wants it. */
function Trophies({ c, wanted }: { c: Character; wanted: EnemyType[] }) {
  const held = Object.keys(c.trophies) as EnemyType[];
  const towers = [...new Set(held.map((t) => trophyHome(t)?.towerId).filter((t): t is string => !!t))].sort((a, b) => TOWER_ORDER.indexOf(a) - TOWER_ORDER.indexOf(b));
  return (
    <div class="upg-card hunt-trophies">
      <span class="upg-lbl">Trophies</span>
      {held.length === 0 && <span class="dim fs16">None yet. Press Hunt at the gate of a tower you have cleared.</span>}
      {towers.map((towerId) => (
        <div key={towerId} class="hunt-shelf">
          <span class="dim fs14">{TOWERS[towerId].name}</span>
          <div class="hunt-chips">
            {held
              .filter((t) => trophyHome(t)?.towerId === towerId)
              .map((type) => {
                const home = trophyHome(type)!;
                const wants = PERK_IDS.filter((id) => PERKS[id].takes.includes(type)).map((id) => PERKS[id].name);
                const where = home.from === home.to ? `floor ${home.from}` : `floors ${home.from} to ${home.to}`;
                return (
                  <span key={type} class={`hunt-chip ${wanted.includes(type) ? 'wanted' : ''}`} tabIndex={0} {...tipProps(TROPHIES[type], `From ${trophySource(type)} (${where}). Wanted by ${wants.join(' and ')}.`)}>
                    <Sprite name={iconOf(type)} size={24} />
                    <b>{fmt(c.trophies[type])}</b>
                  </span>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function HuntPage({ u }: { u: UpgradesView }) {
  const c = hero(game);
  const chosen = (u.perk in PERKS ? u.perk : 'eye') as PerkId;
  return (
    <div class="hunt">
      <div class="upg-card hunt-tree">
        <span class="upg-lbl" tabIndex={0} {...tipProps('The Hunt', 'What you have learned about the thing beneath the towers and its brood. Every perk counts only against the tainted. A diamond is a keystone: it answers one phase of the final boss.')}>
          The Hunt
        </span>
        <div class="hunt-graph">
          <TreeLines c={c} />
          {/* The branches' names, over the outer two (the middle one's stands under the root). */}
          <span class="hunt-heads">
            {(['strike', 'endure', 'rite'] as const).map((b) => (
              <span key={b} class="upg-lbl soft">
                {PERK_BRANCHES[b]}
              </span>
            ))}
          </span>
          {PERK_IDS.map((id) => (
            <PerkNode key={id} c={c} id={id} on={id === chosen} />
          ))}
        </div>
      </div>
      <div class="hunt-side">
        <Detail c={c} id={chosen} />
        <Trophies c={c} wanted={perkRank(c, chosen) >= PERKS[chosen].max ? [] : PERKS[chosen].takes} />
      </div>
    </div>
  );
}
