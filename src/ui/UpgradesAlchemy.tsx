/**
 * The Upgrades window's Alchemist page (docs/specs/alchemy.md), laid out to be read at a glance (the owner's ask,
 * 2026-12-16): three stations along the top in the order things flow (knowledge, the still, the recipe book), a
 * shelf of tiles that show only each potion's state (what it gives, how many are held, a bar while it works), and
 * one panel for whatever is picked, which holds every button: brewing, drinking and keeping a potion up, research
 * for an unknown recipe, the still's upgrades.
 */

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { BELLOWS_STEP, RESEARCH_BATCH, RESEARCH_SLOTS, BREW_QUEUE, KNOW_SHELF, MASTERY_MAX, MASTERY_STEP, MAT_NAME, POTIONS, POTION_IDS, POTION_SECONDS, POTION_SHELF, SET_ONE_ORDER, TOWER_MATS, TOWERS } from '../game/data';
import type { PotionId } from '../game/data';
import type { AlchemyUpgrade } from '../game/sim';
import { upgradeCost, upgradeLevel, upgradeMax, upgradeProblem, brewCost, brewProblem, brewSeconds, brewing, stillLeft, stills, condenseSeconds, condensing, condensable, condenseProblem, drinkProblem, hero, knownRecipes, researchMats, researchProblem, researchSeconds, knowPrice, masteryBrews, masteryOf, potionShare, recipeOpen } from '../game/sim';
import type { Character } from '../game/types';
import { alchemyUpgrade, alchemyBrew, alchemyResearch, alchemyCondense, alchemyDrink, alchemyKeep, game, tipProps, ui, useFrame } from '../store';
import { CoinGlyph, XpGlyph, fmt } from './common';
import { MatIcon } from './UpgradesGear';
import { Sprite } from './Sprite';

const ICON: Record<PotionId, string> = { vigor: 'potionVigor', fury: 'potionFury', shell: 'potionShell', sun: 'potionSun', void: 'potionVoid', plenty: 'potionPlenty', sage: 'potionSage', gilt: 'potionGilt', seeker: 'potionSeeker' };
const GIVES: Record<string, string> = { health: 'health', armor: 'armor', power: 'power', speed: 'speed', skills: 'skill damage', drops: 'material drops', gold: 'gold', xp: 'experience', stones: 'stones from kills' };

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const minutes = (s: number) => {
  const all = Math.max(1, Math.ceil(s / 60));
  const m = all % 60;
  return all < 60 ? `${all}m` : m ? `${Math.floor(all / 60)}h ${m}m` : `${all / 60}h`;
};

/** The page's guard: a button that cannot act says why on its tip. */
function guarded(problem: string | null, fn: () => void) {
  return problem ? { disabled: true, 'aria-disabled': true } : { onClick: fn };
}

const UPGRADE: Record<AlchemyUpgrade, { name: string; track: string; does: (c: Character) => string }> = {
  bellows: { name: 'Bellows', track: 'alchemy-bellows', does: () => `Each level makes the still ${Math.round(BELLOWS_STEP * 100)}% faster.` },
  stills: { name: 'Still', track: 'alchemy-still', does: () => 'Another still: one more potion brews at the same time.' },
};

/** One of the alchemist's upgrades (chests.md, C7): its level, and its next level's price in what a tower's chests hold and gold. */
function UpgradeButton({ c, what }: { c: Character; what: AlchemyUpgrade }) {
  const level = upgradeLevel(c, what);
  const cost = upgradeCost(c, what);
  const why = upgradeProblem(c, what);
  const def = UPGRADE[what];
  const shown = what === 'stills' ? level + 1 : level;
  return (
    <button type="button" class={`upg-btn small alc-up ${why ? 'off' : 'amber'}`} data-track={def.track} {...guarded(why, () => alchemyUpgrade(what))} {...tipProps(`${def.name} ${shown} of ${upgradeMax(what) + (what === 'stills' ? 1 : 0)}`, `${def.does(c)} ${cost ? `The next takes ${cost.n} ${MAT_NAME[cost.mat]} and ${fmt(cost.gold)} gold. ` : ''}${why ?? 'For good.'}`)}>
      <span>
        {def.name} {shown}
      </span>
      {cost && (
        <span class="alc-upcost">
          <MatIcon mat={cost.mat} size={16} />
          <span class={(c.mats[cost.mat] ?? 0) < cost.n ? 'short' : ''}>{cost.n}</span>
          <CoinGlyph />
          <span class={c.gold < cost.gold ? 'short' : ''}>{fmt(cost.gold)}</span>
        </span>
      )}
    </button>
  );
}


/** What the page has picked: a recipe (known or not) or one of the three stations. */
type Pick = PotionId | 'know' | 'still' | 'book';

const KNOW_INK = '#6fb6ff';
const ink = (color: string) => ({ '--alc': color }) as Record<string, string>;
const givesOf = (c: Character, id: PotionId) => `+${pct(potionShare(c, id))} ${GIVES[POTIONS[id].gives]}`;
/** A tower's name without its article, for a row's label. */
const towerShort = (id: string) => (TOWERS[id]?.name ?? '').replace(/^The /, '');
const matsOf = (id: PotionId) => Object.keys(POTIONS[id].mats);
const hintOf = (id: PotionId) => `${matsOf(id).length === 1 ? '1 material' : `${matsOf(id).length} materials`} · ${towerShort(POTIONS[id].tower)}`;

/** A bar filled to `share`, moved by transform. */
function Fill({ share }: { share: number }) {
  return (
    <span class="alc-bar" aria-hidden="true">
      <span class="alc-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, share))})` }} />
    </span>
  );
}

/** What one knowledge costs, each part red while the climber is short of it. */
function Price({ c }: { c: Character }) {
  const price = knowPrice(c);
  return (
    <span class="row upg-gap8 fs16" tabIndex={0} {...tipProps('One knowledge costs', 'Its price follows what an ordinary kill pays at the deepest floor you have reached, so it rises as you climb and an old tower does not make it cheaper.')}>
      <span class={c.xp < price.xp ? 'alc-short' : ''}>
        <XpGlyph /> {fmt(price.xp)}
      </span>
      <span class={c.gold < price.gold ? 'alc-short' : ''}>
        <CoinGlyph /> {fmt(price.gold)}
      </span>
    </span>
  );
}

/** The buttons that condense knowledge: one, and as many as can be paid. */
function CondenseButtons({ c }: { c: Character }) {
  const price = knowPrice(c);
  const can = condensable(c);
  const one = condenseProblem(c, 1);
  return (
    <span class="row upg-gap4">
      <button type="button" class={`upg-btn small ${one ? 'off' : 'amber'}`} data-track="alchemy-condense" {...guarded(one, () => alchemyCondense(1))} {...tipProps('Condense', one ?? `Pays ${fmt(price.xp)} experience and ${fmt(price.gold)} gold for one knowledge, ready in ${minutes(condenseSeconds())} after any condensing now.`)}>
        Condense
      </button>
      {can > 1 && (
        <button type="button" class="upg-btn small" data-track="alchemy-condense-all" onClick={() => alchemyCondense('all')} {...tipProps(`Condense ×${can}`, `As many as your experience, gold and the shelf allow: ${fmt(price.xp * can)} experience and ${fmt(price.gold * can)} gold, ready one every ${minutes(condenseSeconds())}.`)}>
          ×{can}
        </button>
      )}
    </span>
  );
}

/** Knowledge condensing: its bar, how many are on the way and when the next is ready. Nothing while none is. */
function CondenseBar({ c }: { c: Character }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box);
  const n = condensing(c);
  const left = c.alchemy?.condenseLeft ?? condenseSeconds();
  return (
    <span ref={box} class="alc-prog" style={ink(KNOW_INK)}>
      {n > 0 && (
        <>
          <Fill share={1 - left / condenseSeconds()} />
          <span class="soft">{`+${n} · ${minutes(left)}`}</span>
        </>
      )}
    </span>
  );
}

/** The knowledge held, drawn with the climb (one more as each is condensed). */
function KnowCount({ c, size }: { c: Character; size: number }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box);
  const know = c.alchemy?.know ?? 0;
  return (
    <span ref={box} class="alc-num" aria-label={`${know} of ${KNOW_SHELF} knowledge`}>
      <Sprite name="knowledge" size={size} />
      <b>{know}</b>
      <span class="dim">/{KNOW_SHELF}</span>
    </span>
  );
}

/** When the still's next brew is ready, and all of them. */
function stillWhen(c: Character): string {
  const still = c.alchemy?.still ?? [];
  if (!still.length) return 'Idle';
  return `${minutes(still[0].left)}${still.length > 1 ? ` · all ${minutes(stillLeft(c))}` : ''}`;
}

/** The still's queue: a bottle a brew, those brewing now with their bars, up to `max` of them. Drawn with the climb. */
function Queue({ c, max, when }: { c: Character; max: number; when?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const still = c.alchemy?.still ?? [];
  const n = stills(c);
  return (
    <div ref={box} class="alc-queue" aria-label={`${still.length} of ${BREW_QUEUE} brews at the still`}>
      {still.slice(0, max).map((b, i) => (
        <span key={i} class={`alc-slot ${i < n ? 'now' : ''}`} style={ink(POTIONS[b.id as PotionId].color)}>
          <Sprite name={ICON[b.id as PotionId]} size={22} />
          {i < n && <Fill share={1 - b.left / brewSeconds(c)} />}
        </span>
      ))}
      {still.length === 0 && <span class="alc-slot" />}
      {still.length > max && <span class="dim fs15">+{still.length - max}</span>}
      {when && <span class="ml-auto soft fs15">{stillWhen(c)}</span>}
    </div>
  );
}

/** Research under way: what it studies, its bar and its time left. Drawn with the climb as it runs down. */
function Researching({ c, icons }: { c: Character; icons?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box);
  const r = c.alchemy?.research;
  return (
    <span ref={box} class="alc-prog" style={ink(KNOW_INK)}>
      {r && (
        <>
          {icons && r.mats.map((m) => <MatIcon key={m} mat={m} size={18} />)}
          <Fill share={1 - r.left / researchSeconds(r.mats.length)} />
          <span class="soft">{minutes(r.left)}</span>
        </>
      )}
    </span>
  );
}

/** A station along the top: its name, its count and what it is doing. Pressing it shows it in the panel. */
function Station({ what, name, on, pick, count, children }: { what: Pick; name: string; on: boolean; pick: (p: Pick) => void; count: ComponentChildren; children?: ComponentChildren }) {
  return (
    <div class={`alc-station ${on ? 'sel' : ''}`} onClick={() => pick(what)}>
      <button type="button" class="alc-sthead" aria-pressed={on} data-track={`alchemy-station-${what}`}>
        <span class="upg-lbl">{name}</span>
        {count}
      </button>
      {children}
    </div>
  );
}

/** What a tile shows of a potion as the climb goes: how many are held and brewing, and its bar while it works. */
function TileLive({ c, id }: { c: Character; id: PotionId }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box);
  const a = c.alchemy;
  const shelf = a?.shelf[id] ?? 0;
  const left = a?.active[id] ?? 0;
  const inStill = brewing(c, id);
  return (
    <span ref={box} class={`alc-live ${left > 0 ? 'on' : shelf || inStill ? '' : 'none'}`}>
      <span class="alc-cnt">
        <b class={shelf ? '' : 'dim'}>{shelf}</b>
        {inStill > 0 && <span class="alc-brewing"> +{inStill}</span>}
      </span>
      <span class="alc-stat">
        {left > 0 ? (
          <>
            <Fill share={left / POTION_SECONDS} />
            <span class="alc-time">{minutes(left)}</span>
          </>
        ) : (
          <span class="dim">{shelf ? 'Not working' : inStill ? 'Brewing' : 'None'}</span>
        )}
      </span>
    </span>
  );
}

/** A recipe on the shelf: only its state. Pressing it shows its buttons in the panel. */
function Tile({ c, id, on, pick, order }: { c: Character; id: PotionId; on: boolean; pick: (p: Pick) => void; order: number }) {
  const def = POTIONS[id];
  if (!recipeOpen(c, id))
    return (
      <button type="button" class={`alc-tile shut ${on ? 'sel' : ''}`} style={{ order }} aria-pressed={on} data-track="alchemy-tile-unknown" onClick={() => pick(id)}>
        <Sprite name={ICON[id]} size={44} style={{ filter: 'brightness(0)', opacity: 0.5 }} />
        <span class="alc-cnt dim">?</span>
        <span class="alc-eff dim">Unknown</span>
        <span class="alc-stat dim">{hintOf(id)}</span>
      </button>
    );
  const kept = !!c.alchemy?.keep[id];
  return (
    <button type="button" class={`alc-tile ${on ? 'sel' : ''}`} style={{ ...ink(def.color), order }} aria-pressed={on} aria-label={`${def.name}, ${givesOf(c, id)}`} data-track="alchemy-tile" onClick={() => pick(id)}>
      <Sprite name={ICON[id]} size={44} />
      <span class="alc-eff">{givesOf(c, id)}</span>
      <TileLive c={c} id={id} />
      {kept && <span class="alc-kept">Kept up</span>}
    </button>
  );
}

/** What a brew takes: one knowledge and the recipe's reagents, each red with what is held while it is short. */
function Cost({ c, id }: { c: Character; id: PotionId }) {
  const cost = brewCost(id);
  const know = c.alchemy?.know ?? 0;
  return (
    <span class="row upg-gap4 alc-cost">
      <span class={`alc-chip ${know < 1 ? 'short' : ''}`} tabIndex={0} {...tipProps('Knowledge', `A brew takes 1. You hold ${know}.`)}>
        <Sprite name="knowledge" size={18} />
        {know < 1 ? '0/1' : '1'}
      </span>
      {Object.entries(cost.mats).map(([m, n]) => {
        const held = c.mats[m] ?? 0;
        return (
          <span key={m} class={`alc-chip ${held < n ? 'short' : ''}`} tabIndex={0} {...tipProps(MAT_NAME[m], `A brew takes ${n}. You hold ${fmt(held)}. From ${TOWERS[POTIONS[id].tower].name}.`)}>
            <MatIcon mat={m} size={18} />
            {held < n ? `${fmt(held)}/${n}` : n}
          </span>
        );
      })}
    </span>
  );
}

/** The picked potion's shelf and what it has left, drawn with the climb. */
function ShelfLive({ c, id }: { c: Character; id: PotionId }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const shelf = c.alchemy?.shelf[id] ?? 0;
  const left = c.alchemy?.active[id] ?? 0;
  const inStill = brewing(c, id);
  return (
    <div ref={box} class="row upg-gap6">
      <span class="upg-lbl" tabIndex={0} {...tipProps('On the shelf', `Potions brewed and not yet drunk. The shelf keeps ${POTION_SHELF} of each, those brewing counted.`)}>
        Shelf
      </span>
      <span class="alc-num">
        <b>{shelf}</b>
        <span class="dim">/{POTION_SHELF}</span>
        {inStill > 0 && <span class="alc-brewing"> +{inStill}</span>}
      </span>
      <span class={`alc-prog ml-auto ${left > 0 ? 'on' : ''}`}>
        {left > 0 ? (
          <>
            <Fill share={left / POTION_SECONDS} />
            <span class="alc-time">{minutes(left)}</span>
          </>
        ) : (
          <span class="dim">Not working</span>
        )}
      </span>
    </div>
  );
}

/** The panel for a known recipe: what it gives and its mastery, its shelf with drinking and keeping up, and brewing. */
function PotionPanel({ c, id }: { c: Character; id: PotionId }) {
  const def = POTIONS[id];
  const level = masteryOf(c, id);
  const brewed = c.alchemy?.brewed[id] ?? 0;
  const kept = !!c.alchemy?.keep[id];
  const why = brewProblem(c, id);
  const drinkWhy = drinkProblem(c, id);
  const next = level < MASTERY_MAX ? masteryBrews(level + 1) : null;
  const last = level > 0 ? masteryBrews(level) : 0;
  return (
    <div class="alc-panel" style={ink(def.color)}>
      <div class="row upg-gap10">
        <Sprite name={ICON[id]} size={52} />
        <div class="alc-name">
          <b tabIndex={0} {...tipProps(def.name, `While it works: ${givesOf(c, id)}, for ${minutes(POTION_SECONDS)} of climbing (never at the gate). Drunk while one works, the time adds up.`)}>
            {givesOf(c, id)}
          </b>
          <span class="soft fs16">{def.name}</span>
        </div>
        <span class="ml-auto alc-mastery" tabIndex={0} {...tipProps(`Mastery ${level}`, `Every brew teaches you the recipe: each mastery makes its potions ${pct(MASTERY_STEP)} of their strength stronger, up to ${MASTERY_MAX}. ${next ? `The next comes at ${next} brews (${brewed} so far).` : 'Mastered.'}`)}>
          <span class="alc-star">★{level}</span>
          {next ? <Fill share={(brewed - last) / (next - last)} /> : null}
        </span>
      </div>
      <hr />
      <ShelfLive c={c} id={id} />
      <div class="row upg-gap6 alc-acts">
        <button type="button" class={`upg-btn small ${drinkWhy ? 'off' : ''}`} data-track="alchemy-drink" {...guarded(drinkWhy, () => alchemyDrink(id))} {...tipProps(`Drink ${def.short}`, drinkWhy ?? `Works for ${minutes(POTION_SECONDS)} of climbing, more if one works already.`)}>
          Drink
        </button>
        <button
          type="button"
          class={`alc-sw ml-auto ${kept ? 'on' : ''}`}
          role="switch"
          aria-checked={kept}
          data-track="alchemy-keep"
          onClick={() => alchemyKeep(id, !kept)}
          {...tipProps(kept ? 'Kept up' : 'Keep up', kept ? 'When one runs out the next is drunk from the shelf, while you watch and while you are away. Press to stop.' : 'Drinks one now if none works, and the next from the shelf each time one runs out, while you watch and while you are away.')}
        >
          <span>Keep up</span>
          <i aria-hidden="true">
            <b />
          </i>
        </button>
      </div>
      <hr />
      <div class="row upg-gap6">
        <span class="upg-lbl" tabIndex={0} {...tipProps('Brewing', `A brew is paid when you set it and waits its turn at the still: ${minutes(brewSeconds(c))} each.`)}>
          Brew
        </span>
        <span class="ml-auto soft fs15">{minutes(brewSeconds(c))} each</span>
      </div>
      <div class="row upg-gap6 alc-acts alc-wrap">
        <Cost c={c} id={id} />
        <span class="ml-auto row upg-gap4">
          <button type="button" class={`upg-btn small ${why ? 'off' : 'amber'}`} data-track="alchemy-brew" {...guarded(why, () => alchemyBrew(id, 1))} {...tipProps(`Brew ${def.short}`, why ?? `Pays now and sets one brewing at the still: ${minutes(brewSeconds(c))}, after what waits there.`)}>
            Brew
          </button>
          <button type="button" class={`upg-btn small ${why ? 'off' : ''}`} data-track="alchemy-brew-5" {...guarded(why, () => alchemyBrew(id, 5))} {...tipProps(`Brew ${def.short} ×5`, why ?? `Sets up to five brewing, as far as your knowledge, materials, the shelf and the still go: ${minutes(brewSeconds(c))} each.`)}>
            ×5
          </button>
        </span>
      </div>
    </div>
  );
}

/**
 * Research: the first towers' materials to pick from, a row a tower with what is held under each, and the button
 * that puts a batch of each picked into research. `towers` narrows the rows (an unknown recipe names its tower).
 */
function ResearchPick({ c, towers, picked, setPicked }: { c: Character; towers: readonly string[]; picked: string[]; setPicked: (p: string[]) => void }) {
  const a = c.alchemy;
  if (a?.research)
    return (
      <div class="row upg-gap6 fs15">
        <span class="soft">Researching</span>
        <Researching c={c} icons />
      </div>
    );
  const chosen = picked.filter((m) => (c.mats[m] ?? 0) >= RESEARCH_BATCH);
  const why = researchProblem(c, chosen);
  const toggle = (m: string) => setPicked(picked.includes(m) ? picked.filter((x) => x !== m) : picked.length >= RESEARCH_SLOTS ? picked : [...picked, m]);
  const found = a?.found;
  return (
    <>
      <div class="alc-mats" role="group" aria-label="Materials to research">
        {towers.map((t) => (
          <div key={t} class="alc-matrow">
            <span class="alc-tower">{towerShort(t)}</span>
            {researchMats()
              .filter((m) => matTower(m) === t)
              .map((m) => {
                const held = c.mats[m] ?? 0;
                const on = picked.includes(m);
                return (
                  <button key={m} type="button" class={`alc-mat ${on ? 'on' : ''}`} aria-pressed={on} data-track="alchemy-research-mat" disabled={held < RESEARCH_BATCH && !on} onClick={() => toggle(m)} {...tipProps(MAT_NAME[m], `${fmt(held)} held. A batch is ${RESEARCH_BATCH}.`)}>
                    <MatIcon mat={m} size={20} />
                    <span class={held < RESEARCH_BATCH ? 'alc-short' : ''}>{fmt(held)}</span>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
      {found && <span class="soft fs15">{found.length ? `Found: ${found.map((id) => POTIONS[id as PotionId].name).join(', ')}` : 'The last research found nothing.'}</span>}
      <div class="row upg-gap6 fs15 alc-acts">
        <span class="soft">{`${chosen.length}/${RESEARCH_SLOTS}${chosen.length ? ` · ${minutes(researchSeconds(chosen.length))}` : ''}`}</span>
        <button
          type="button"
          class={`ml-auto upg-btn small ${why ? 'off' : 'amber'}`}
          data-track="alchemy-research"
          {...guarded(why, () => {
            alchemyResearch(chosen);
            setPicked([]);
          })}
          {...tipProps('Research', why ?? `Uses ${chosen.map((m) => `${RESEARCH_BATCH} ${MAT_NAME[m]}`).join(', ')} and takes ${minutes(researchSeconds(chosen.length))}.`)}
        >
          Research
        </button>
      </div>
    </>
  );
}

/** The first-set tower a reagent comes from. */
function matTower(mat: string): string | undefined {
  return SET_ONE_ORDER.find((t) => Object.values(TOWER_MATS[t] ?? {}).includes(mat));
}

const RESEARCH_TIP = `The alchemist knows no recipe at first. Put up to ${RESEARCH_SLOTS} batches of ${RESEARCH_BATCH} of the first towers' materials into research: after ${minutes(researchSeconds(1))} a batch, every recipe made only of materials researched together is in your book. The batches are used up whatever it finds. It goes on at the gate and while you are away.`;

/** The panel under the shelf's tiles and stations: everything that can be done with what is picked. */
function Panel({ c, sel, pick, picked, setPicked }: { c: Character; sel: Pick; pick: (p: Pick) => void; picked: string[]; setPicked: (p: string[]) => void }) {
  if (sel === 'know')
    return (
      <div class="alc-panel" style={ink(KNOW_INK)}>
        <div class="row upg-gap6">
          <span class="upg-lbl" tabIndex={0} {...tipProps('Condensed knowledge', `Experience and gold, condensed. Every potion takes one. Paid when you condense, ready ${minutes(condenseSeconds())} later, one at a time (at the gate and while you are away too). Keeps ${KNOW_SHELF} at most, what is condensing counted.`)}>
            Knowledge
          </span>
          <span class="ml-auto">
            <KnowCount c={c} size={24} />
          </span>
        </div>
        <hr />
        <div class="row upg-gap6 alc-acts alc-wrap">
          <Price c={c} />
          <span class="ml-auto">
            <CondenseButtons c={c} />
          </span>
        </div>
        <CondenseBar c={c} />
      </div>
    );
  if (sel === 'still')
    return (
      <div class="alc-panel">
        <div class="row upg-gap6">
          <span class="upg-lbl" tabIndex={0} {...tipProps('The still', `The alchemist brews ${stills(c) > 1 ? `${stills(c)} potions` : 'one potion'} at a time, ${minutes(brewSeconds(c))} each, in the order you set them. It works on at the gate and while you are away. The still takes ${BREW_QUEUE} brews at a time.`)}>
            The still
          </span>
          <span class="ml-auto soft fs15">{minutes(brewSeconds(c))} each</span>
        </div>
        <Queue c={c} max={BREW_QUEUE} when />
        <hr />
        <div class="row upg-gap6 alc-acts alc-wrap">
          <UpgradeButton c={c} what="bellows" />
          <UpgradeButton c={c} what="stills" />
        </div>
      </div>
    );
  if (sel === 'book' || !recipeOpen(c, sel)) {
    const id = sel === 'book' ? null : sel;
    return (
      <div class="alc-panel" style={ink(KNOW_INK)}>
        {id ? (
          <div class="row upg-gap10">
            <Sprite name={ICON[id]} size={52} style={{ filter: 'brightness(0)', opacity: 0.5 }} />
            <div class="alc-name">
              <b style={{ color: 'var(--text)' }}>Unknown {POTIONS[id].kind}</b>
              <span class="soft fs16">{`${matsOf(id).length === 1 ? '1 material' : `${matsOf(id).length} materials`} · ${TOWERS[POTIONS[id].tower].name}`}</span>
            </div>
          </div>
        ) : null}
        {id ? <hr /> : null}
        <div class="row upg-gap6">
          <span class="upg-lbl" tabIndex={0} {...tipProps('Research', RESEARCH_TIP)}>
            {id ? 'Research' : 'Recipe book'}
          </span>
          {id ? (
            !c.alchemy?.research && (
              <button type="button" class="ml-auto alc-link" data-track="alchemy-all-mats" onClick={() => pick('book')}>
                All materials
              </button>
            )
          ) : (
            <span class="ml-auto alc-num" aria-label={`${knownRecipes(c).length} of ${POTION_IDS.length} recipes in the book`}>
              <b>{knownRecipes(c).length}</b>
              <span class="dim">/{POTION_IDS.length}</span>
            </span>
          )}
        </div>
        <ResearchPick c={c} towers={id ? [POTIONS[id].tower] : SET_ONE_ORDER} picked={picked} setPicked={setPicked} />
      </div>
    );
  }
  return <PotionPanel c={c} id={sel} />;
}

export function AlchemyPage() {
  const c = hero(game);
  const known = knownRecipes(c);
  const order = [...known, ...POTION_IDS.filter((id) => !known.includes(id))];
  const [sel, setSel] = useState<Pick>(() => order.find((id) => (c.alchemy?.active[id] ?? 0) > 0) ?? known[0] ?? 'book');
  const [picked, setPicked] = useState<string[]>([]);
  const pick = (p: Pick) => {
    setSel(p);
    if (p !== sel && p !== 'book') setPicked([]);
  };
  // A phone held upright has no room beside the shelf: the panel opens under the row of the tile that is picked
  // (over the shelf for a station), so what was pressed and its buttons are in one view.
  const inline = ui.layout.portrait && !ui.layout.side;
  const at = order.indexOf(sel as PotionId);
  const panel = <Panel c={c} sel={sel} pick={pick} picked={picked} setPicked={setPicked} />;
  const under = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) under.current?.scrollIntoView({ block: 'nearest' });
    first.current = false;
  }, [sel]);
  const left = POTION_IDS.length - known.length;
  return (
    <div class={`alc ${inline ? 'inline' : ''}`}>
      <div class="alc-stations">
        <Station what="know" name="Knowledge" on={sel === 'know'} pick={pick} count={<KnowCount c={c} size={20} />}>
          <div class="row upg-gap6 alc-stacts">
            <Price c={c} />
            <span class="ml-auto">
              <CondenseButtons c={c} />
            </span>
          </div>
          <CondenseBar c={c} />
        </Station>
        <Station what="still" name="Still" on={sel === 'still'} pick={pick} count={null}>
          <Queue c={c} max={inline ? 3 : 8} when />
        </Station>
        <Station
          what="book"
          name="Recipes"
          on={sel === 'book'}
          pick={pick}
          count={
            <span class="alc-num" aria-label={`${known.length} of ${POTION_IDS.length} recipes in the book`}>
              <b>{known.length}</b>
              <span class="dim">/{POTION_IDS.length}</span>
            </span>
          }
        >
          {c.alchemy?.research ? <Researching c={c} /> : <span class="soft fs15 alc-left">{left > 0 ? `${left} to find` : 'All found'}</span>}
        </Station>
      </div>
      <div class="alc-shelf">
        {order.map((id, i) => (
          <Tile key={id} c={c} id={id} on={sel === id} pick={pick} order={i * 2} />
        ))}
        {inline && (
          <div ref={under} class="alc-under" style={{ order: at < 0 ? -1 : (Math.floor(at / 3) + 1) * 6 - 1 }}>
            {panel}
          </div>
        )}
      </div>
      {!inline && panel}
    </div>
  );
}
