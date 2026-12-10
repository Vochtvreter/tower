/**
 * The Upgrades window's Hunt page (docs/specs/perks.md): the tree of perks
 * against the tainted, the chosen perk in words with its price against the
 * trophies held, and the trophies with where each is found.
 */

import { PERKS, PERK_BRANCHES, PERK_IDS, TOWERS, TROPHIES } from '../game/data';
import type { EnemyType, PerkBranch, PerkId } from '../game/data';
import { finalOpen, hero, perkOpen, perkPrice, perkProblem, perkRank, perkText, trophyHome, trophySource } from '../game/sim';
import type { Character } from '../game/types';
import { buyPerkRank, game, tipProps, viewUpgrades } from '../store';
import type { UpgradesView } from '../store';
import { CoinGlyph, fmt } from './common';
import { Sprite } from './Sprite';
import { iconOf } from './sprites';

const BRANCHES: PerkBranch[] = ['root', 'strike', 'endure', 'rite'];
const KIND_WORD = { rank: '', keystone: 'Keystone', capstone: 'Capstone' } as const;

/** What a keystone answers: the phase by name once the final boss has shown itself, and only a hint before (P17). */
function answers(id: PerkId): string | null {
  const phase = PERKS[id].phase;
  if (!phase) return null;
  return finalOpen(game) ? `Answers the final boss's phase ${phase}.` : 'Answers something beneath the towers.';
}

function PerkTile({ c, id, on }: { c: Character; id: PerkId; on: boolean }) {
  const def = PERKS[id];
  const rank = perkRank(c, id);
  const state = rank >= def.max ? 'full' : !perkOpen(c, id) ? 'shut' : perkProblem(game, id) ? 'open' : 'ready';
  return (
    <button type="button" class={`hunt-perk ${state} ${def.kind} ${on ? 'on' : ''}`} aria-pressed={on} data-track={`perk-${id}`} onClick={() => viewUpgrades((v) => (v.perk = id))}>
      <Sprite name={`perk_${id}`} size={36} />
      <span class="hunt-perk-words">
        <b>{def.name}</b>
        <span>
          {rank} / {def.max}
          {KIND_WORD[def.kind] && <i> · {KIND_WORD[def.kind]}</i>}
        </span>
      </span>
    </button>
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
      <span class="pix16b hunt-name">
        <Sprite name={`perk_${id}`} size={48} />
        {def.name}
      </span>
      <span class="soft fs16">
        Rank {rank} of {def.max}. Only against the tainted, and never taken back.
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
                <span>
                  <Sprite name={iconOf(type)} size={24} /> {TROPHIES[type]}
                </span>
                <b>
                  {fmt(held)} / {fmt(n)}
                </b>
              </div>
            );
          })}
          <div class={`hunt-line ${game.save.gold >= price.gold ? 'ok' : 'short'}`}>
            <span>
              <CoinGlyph /> Gold
            </span>
            <b>
              {fmt(Math.min(game.save.gold, price.gold))} / {fmt(price.gold)}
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

/** The trophies held, each with the monster and tower it comes from and the perks that want it. */
function Trophies({ c }: { c: Character }) {
  const held = Object.keys(c.trophies) as EnemyType[];
  return (
    <div class="upg-card hunt-trophies">
      <span class="upg-lbl">Trophies</span>
      {held.length === 0 && <span class="dim fs16">None yet. Turn on the hunt at the gate of a tower you have cleared: the tainted that come up there each leave a trophy of their kind.</span>}
      {held.map((type) => {
        const home = trophyHome(type);
        const wanted = PERK_IDS.filter((id) => PERKS[id].takes.includes(type)).map((id) => PERKS[id].name);
        const where = home ? `${TOWERS[home.towerId].name}, ${home.from === home.to ? `floor ${home.from}` : `floors ${home.from} to ${home.to}`}` : '';
        return (
          <div key={type} class="hunt-line ok" {...tipProps(TROPHIES[type], `From ${trophySource(type)} (${where}). Wanted by ${wanted.join(' and ')}.`)}>
            <span>
              <Sprite name={iconOf(type)} size={24} /> {TROPHIES[type]} <i class="dim">· {where}</i>
            </span>
            <b>{fmt(c.trophies[type])}</b>
          </div>
        );
      })}
    </div>
  );
}

export function HuntPage({ u }: { u: UpgradesView }) {
  const c = hero(game);
  const chosen = (u.perk in PERKS ? u.perk : 'eye') as PerkId;
  return (
    <div class="hunt">
      <div class="upg-card hunt-tree">
        <span class="upg-lbl">The Hunt</span>
        <span class="soft fs16">What you have learned about the thing beneath the towers and its brood. Every perk counts only against the tainted.</span>
        <div class="hunt-branches">
          {BRANCHES.map((b) => (
            <div key={b} class={`hunt-branch ${b}`}>
              {b !== 'root' && <span class="upg-lbl soft">{PERK_BRANCHES[b]}</span>}
              {PERK_IDS.filter((id) => PERKS[id].branch === b).map((id) => (
                <PerkTile key={id} c={c} id={id} on={id === chosen} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div class="hunt-side">
        <Detail c={c} id={chosen} />
        <Trophies c={c} />
      </div>
    </div>
  );
}
