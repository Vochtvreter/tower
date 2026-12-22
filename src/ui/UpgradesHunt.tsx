/**
 * The Upgrades window's Hunt page (docs/specs/perks.md): the tree of perks
 * against the tainted, the chosen perk in words with its price against the
 * trophies held, and the hunting grounds: every tower's trophies, with a
 * button that starts the hunt there (and one on each trophy a price is short of).
 */

import { useLayoutEffect } from 'preact/hooks';
import { PERKS, PERK_BRANCHES, PERK_IDS, SET_ONE_ORDER, TOWERS, TROPHIES } from '../game/data';
import type { EnemyType, PerkId } from '../game/data';
import { finalOpen, hero, huntProblem, hunting, moonRisen, perkOpen, perkPrice, perkProblem, perkRank, perkText, trophyHome, trophySource } from '../game/sim';
import type { Character } from '../game/types';
import { buyPerkRank, closeUpgrades, game, huntArrive, huntIn, tipProps, ui, viewUpgrades } from '../store';
import type { UpgradesView } from '../store';
import { CoinGlyph, bringUp, fmt, useBroughtUp } from './common';
import { LeaveAsk } from './gate';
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
    <button type="button" class={`hunt-node ${state} ${def.kind} ${on ? 'on' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} aria-pressed={on} data-track={`perk-${id}`} onClick={() => (on ? bringUp(document.querySelector('.hunt-detail')) : viewUpgrades((v) => (v.perk = id)))} {...tipProps(def.name, what)}>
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

/** The tower the climber stands at. */
const here = () => game.run?.towerId ?? hero(game).towerId;

/**
 * Start the hunt where a trophy is found (the owner's ask: farming starts from the page that shows what is short).
 * In the tower the climber stands at it is the gate's switch, lit while the hunt is on; for another tower one
 * press asks (`HuntAsk`) and the answer travels, switches the hunt on and closes the window, so the next climb
 * is the hunt. A tower not yet cleared shows a lock and says why. `from` tells its question from another's.
 */
function HuntGo({ towerId, from }: { towerId: string; from: string }) {
  const name = TOWERS[towerId].name;
  const problem = huntProblem(game, towerId);
  if (problem)
    return (
      <span class="hunt-go shut" tabIndex={0} {...tipProps(name, problem)}>
        <Sprite name="lock" size={14} />
        {name}
      </span>
    );
  const at = here() === towerId;
  const on = at && hunting(game, towerId);
  const what = on
    ? `Your climbs in ${name} seek out the tainted. Press to stop: it counts from the next climb.`
    : at
      ? `Press to hunt: your climbs in ${name} will seek out the tainted, from the next one. Far stronger, no common materials, a trophy each.`
      : `Press to go to ${name} and hunt the tainted there: far stronger, no common materials, a trophy each. It asks first.`;
  // The tower's own name, as plain as a label (the owner's call, twice: more subtle): a faint arrow says it goes
  // somewhere, the underline comes on hover, and while the hunt is on the name is lilac behind the Hunt's mark.
  return (
    <button type="button" class={`hunt-go ${on ? 'on' : ''}`} aria-pressed={on} data-track="hunt-go" onClick={() => huntIn(towerId, from)} {...tipProps(on ? 'Hunting the tainted' : `Hunt in ${name}`, what)}>
      {on && <Sprite name="grave" size={14} />}
      <u>{name}</u>
      {!on && <i>⤳</i>}
    </button>
  );
}

/** The question a hunt elsewhere asks, under the control that asked it; "Go" travels, makes the climbs there hunts and closes the window. */
function HuntAsk({ towerId, from }: { towerId: string; from: string }) {
  if (ui.confirmTravel !== towerId || ui.confirmFrom !== from) return null;
  const arrived = () => {
    if (huntArrive(towerId)) closeUpgrades();
  };
  return <LeaveAsk towerId={towerId} track="hunt-travel" from={from} upg row after={arrived} />;
}

function Detail({ c, id }: { c: Character; id: PerkId }) {
  const def = PERKS[id];
  const rank = perkRank(c, id);
  const full = rank >= def.max;
  const problem = perkProblem(game, id);
  const price = full ? null : perkPrice(id, rank + 1);
  const card = useBroughtUp(id);
  // Meditation's Show opened the page on this perk: its card is brought up, once, as the other pages do with their mark.
  useLayoutEffect(() => {
    const m = ui.upgrades?.mark;
    if (m?.up.kind !== 'perk' || m.met) return;
    m.met = true;
    bringUp(card.current);
  }, []);
  return (
    <div ref={card} class="upg-card hunt-detail">
      <span class="upg-lbl">
        {PERK_BRANCHES[def.branch]}
        {KIND_WORD[def.kind] ? ` · ${KIND_WORD[def.kind]}` : ''}
      </span>
      <span class="pix16b">{def.name}</span>
      <span class="soft fs16" tabIndex={0} {...tipProps(def.name, `A perk counts only against the tainted${moonRisen(c) ? ' and the moon-touched' : ''}, and a rank bought is never taken back.`)}>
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
      {price && (
        <div class="hunt-price">
          {price.trophies.map(([type, n]) => {
            const held = c.trophies[type] ?? 0;
            const home = trophyHome(type);
            const from = `hunt-line-${type}`;
            return (
              <>
                <div key={type} class={`hunt-line ${held >= n ? 'ok' : 'short'}`} {...tipProps(TROPHIES[type], `From ${trophySource(type)}, on a hunt.`)}>
                  <span class="hunt-what">
                    <Sprite name={iconOf(type)} size={24} />
                    <span>
                      {TROPHIES[type]}
                      {home && (held < n ? <HuntGo towerId={home.towerId} from={from} /> : <em>{TOWERS[home.towerId].name}</em>)}
                    </span>
                  </span>
                  <b>
                    {fmt(held)} / {fmt(n)}
                  </b>
                </div>
                {home && <HuntAsk towerId={home.towerId} from={from} />}
              </>
            );
          })}
          <div class={`hunt-line ${hero(game).gold >= price.gold ? 'ok' : 'short'}`}>
            <span>
              <CoinGlyph /> Gold
            </span>
            <b>
              {fmt(price.gold)}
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

/** A tower's trophies, by the monster that drops each, in the order they are met on the way up. */
function trophiesOf(towerId: string): EnemyType[] {
  return (Object.keys(TROPHIES) as EnemyType[]).filter((t) => trophyHome(t)?.towerId === towerId).sort((a, b) => trophyHome(a)!.from - trophyHome(b)!.from);
}

/**
 * The hunting grounds: a shelf for each tower with its trophies, held or not (one not held yet is dim), and the
 * button that starts the hunt there. A tower not yet cleared is named with a lock and keeps its trophies to itself.
 * The tip on a trophy says where it is found and what wants it.
 */
function Trophies({ c, wanted }: { c: Character; wanted: EnemyType[] }) {
  return (
    <div class="upg-card hunt-trophies">
      <span class="upg-lbl" tabIndex={0} {...tipProps('Trophies', 'The tainted drop them, on a hunt in a tower you have cleared. A tower\'s name starts one from here.')}>
        Trophies
      </span>
      {SET_ONE_ORDER.map((towerId) => {
        const from = `hunt-shelf-${towerId}`;
        const shut = !!huntProblem(game, towerId);
        return (
          <div key={towerId} class={`hunt-shelf ${shut ? 'shut' : ''}`}>
            <HuntGo towerId={towerId} from={from} />
            <div class="hunt-shelf-row">
              <div class="hunt-chips">
                {!shut &&
                  trophiesOf(towerId).map((type) => {
                    const home = trophyHome(type)!;
                    const held = c.trophies[type] ?? 0;
                    const wants = PERK_IDS.filter((id) => PERKS[id].takes.includes(type) && perkRank(c, id) < PERKS[id].max).map((id) => PERKS[id].name);
                    const where = home.from === home.to ? `floor ${home.from}` : `floors ${home.from} to ${home.to}`;
                    return (
                      <span key={type} class={`hunt-chip ${wanted.includes(type) ? 'wanted' : ''} ${held ? '' : 'none'}`} tabIndex={0} {...tipProps(TROPHIES[type], `From ${trophySource(type)} (${where}).${wants.length ? ` Wanted by ${wants.join(', ')}.` : ''}`)}>
                        <Sprite name={iconOf(type)} size={24} />
                        <b>{fmt(held)}</b>
                      </span>
                    );
                  })}
              </div>
            </div>
            <HuntAsk towerId={towerId} from={from} />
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
        <span class="upg-lbl" tabIndex={0} {...tipProps('The Hunt', `What you have learned about the thing beneath the towers and its brood. Every perk counts only against the tainted${moonRisen(c) ? ' and the moon-touched' : ''}. A diamond is a keystone: it answers one phase of the final boss.`)}>
          The Hunt
        </span>
        <div class="hunt-graph">
          <TreeLines c={c} />
          {/* The branches' names; the middle one stands on the root's line. */}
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
