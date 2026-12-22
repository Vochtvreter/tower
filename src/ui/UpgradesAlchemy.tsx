/**
 * The Upgrades window's Alchemist page (docs/specs/alchemy.md), "the lane" (the owner's pick, 2026-12-16, worked out
 * with a UI expert): two tabs. Potions has a line a potion read left to right as a bottle goes (what a brew takes,
 * Brew, the still, the shelf, in use, Auto-drink) under the stations themselves as headings (knowledge, the still,
 * the shelf, in use); a pressed potion opens its mastery, Brew ×5, Drink one and its addition. Research is its own
 * tab: the recipes and additions found and unknown, the materials tower by tower in boxes of their rarity's colour
 * marked researched or never, and a journal of what each research found. Under the Blood Moon each recipe's moon form
 * stands under it, brewed from the blood twins or steeped from a pale bottle (alchemy.md, A26).
 */

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { an, ADDITION_IDS, BELLOWS_STEP, RESEARCH_BATCH, RESEARCH_SLOTS, BREW_QUEUE, KNOW_SHELF, MASTERY_MAX, MASTERY_STEP, MAT_NAME, POTIONS, RARITIES, RARITY_NAME, BLOOD_IDS, SET_ONE_ORDER, SET_TWO_ORDER, PALE_IDS, MOON_POTENCY, moonOf, paleOf, TOWER_MATS, TOWERS, rarityOf, ADD_COST, BOONS, FINDS, RESEARCH_TIER_POTENCY } from '../game/data';
import type { PotionDef, PotionId } from '../game/data';
import type { AlchemyUpgrade } from '../game/sim';
import { additionOf, additionWords, additionsWorking, knownAdditions, potionCover, potionWords, upgradeCost, upgradeLevel, upgradeMax, upgradeProblem, brewCost, brewProblem, brewSeconds, brewing, brewsOf, stillLeft, stills, condenseSeconds, condensing, condensable, condenseProblem, drinkProblem, hero, knownRecipes, researchMats, researchProblem, researchSeconds, knowPrice, masteryBrews, masteryOf, potionShare, recipeOpen, batchOf, boonWords, bottleSeconds, findSeen, shelfMax, moonRisen, potionWaits, steepCost, steepProblem, steepSeconds, researchGauge, researchTier, researchBonus, recipeDepth } from '../game/sim';
import type { Character } from '../game/types';
import { alchemyAddition, alchemyUpgrade, alchemyBrew, alchemySteep, alchemyResearch, alchemyCondense, alchemyDrink, alchemyKeep, changeCount, game, onBeat, tipProps, toast, useFrame, whenClimberChanges, alchemyRepeat } from '../store';
import { CoinGlyph, XpGlyph, fmt } from './common';
import { Keep } from './Hold';
import { MatIcon } from './UpgradesGear';
import { Sprite } from './Sprite';
import { POTION_ICON } from './potionArt';

const ICON = POTION_ICON;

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

const KNOW_INK = '#6fb6ff';
const ink = (color: string) => ({ '--alc': color }) as Record<string, string>;
const givesOf = (c: Character, id: PotionId) => `+${pct(potionShare(c, id))} ${potionWords(c, id)}`;
/** A tower's name without its article, for a label. */
const towerShort = (id: string | undefined) => (TOWERS[id ?? '']?.name ?? '').replace(/^The /, '');
const matsOf = (id: PotionId) => Object.keys(POTIONS[id].mats);
/** The tower a material comes from (a pale one, or a blood one for a twin). */
const matTower = (mat: string) => FINDS[mat]?.tower ?? [...SET_ONE_ORDER, ...SET_TWO_ORDER].find((t) => Object.values(TOWER_MATS[t] ?? {}).includes(mat));
/**
 * The recipes the lane and the tab's count show: an epic find's recipe only once it is in the book, and under the
 * Blood Moon each recipe's moon form under it once the pale recipe is in the book.
 */
const laneRecipes = (c: Character) =>
  PALE_IDS.flatMap((id): PotionId[] => {
    const out: PotionId[] = !keyOf(id) || recipeOpen(c, id) ? [id] : [];
    if (moonRisen(c) && recipeOpen(c, id)) out.push(moonOf(id));
    return out;
  }).concat(moonRisen(c) ? BLOOD_IDS.filter((id) => recipeOpen(c, id)) : []);
/** The towers whose materials the Research tab lists: the blood towers too once the moon has risen. */
const researchTowers = (c: Character) => (moonRisen(c) ? [...SET_ONE_ORDER, ...SET_TWO_ORDER] : SET_ONE_ORDER);
/** A still's brew's whole time: a steeping's is shorter. */
const fullTime = (c: Character, b: { steep?: boolean }) => (b.steep ? steepSeconds(c) : brewSeconds(c));
/** The epic find that alone teaches a recipe, if one does. */
const keyOf = (id: PotionId) => (POTIONS[id] as PotionDef).key;
/** Whether a find (or what it teaches) is a blood tower's: shown only once the Blood Moon has risen. */
const ofBlood = (m: string) => SET_TWO_ORDER.includes(FINDS[m]?.tower ?? '');
/** The additions and the lasting gifts the page lists for this climber: the blood towers' only under the moon. */
const additionsShown = (c: Character) => ADDITION_IDS.filter((m) => moonRisen(c) || !ofBlood(m));
const boonsShown = (c: Character) => Object.keys(BOONS).filter((m) => moonRisen(c) || !ofBlood(m));
/** The Research tab's recipes: every pale one, and under the Blood Moon every moon form. */
const bookRecipes = (c: Character): PotionId[] => (moonRisen(c) ? [...PALE_IDS.flatMap((id): PotionId[] => [id, moonOf(id)]), ...BLOOD_IDS] : PALE_IDS);
/** "found/all" of the recipes the tab shows. */
const bookCount = (c: Character) => {
  const book = bookRecipes(c);
  return `${book.filter((id) => recipeOpen(c, id)).length}/${book.length}`;
};
const isAddition = (mat: string) => ADDITION_IDS.includes(mat);

/** A bar filled to `share`, moved by transform. */
function Fill({ share }: { share: number }) {
  return (
    <span class="alc-bar" aria-hidden="true">
      <span class="alc-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, share))})` }} />
    </span>
  );
}

/** A count beside its cap, the cap amber once it is nearly reached. */
function Capped({ n, used, max }: { n: number; used?: number; max: number }) {
  return (
    <>
      <b class={n ? '' : 'dim'}>{n}</b>
      <span class={(used ?? n) >= max * 0.75 ? 'alc-near' : 'dim'}>/{max}</span>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The stations along the top                                           */
/* ------------------------------------------------------------------ */

/** Making knowledge: the price is on the button, each part red with what is held while the climber is short of it. */
function MakeButtons({ c }: { c: Character }) {
  const price = knowPrice(c);
  const can = condensable(c);
  const one = condenseProblem(c, 1);
  if ((c.alchemy?.know ?? 0) + condensing(c) >= KNOW_SHELF)
    return (
      <span class="upg-lbl soft" tabIndex={0} {...tipProps('Full', `Knowledge keeps ${KNOW_SHELF} at most, what is being made counted.`)}>
        Full
      </span>
    );
  const part = (short: boolean, held: number, need: number) => (short ? `${fmt(held)}/${fmt(need)}` : fmt(need));
  return (
    <span class="row upg-gap6 alc-makes">
      <button
        type="button"
        class={`upg-btn alc-make ${one ? 'off' : 'amber'}`}
        data-track="alchemy-condense"
        {...guarded(one, () => alchemyCondense(1))}
        {...tipProps('Make knowledge', one ?? `Pays ${fmt(price.xp)} experience and ${fmt(price.gold)} gold now. Ready in ${minutes(condenseSeconds(c))}, one at a time, at the gate and while you are away too. The price follows what a kill pays at the deepest floor you have reached.`)}
      >
        Make 1
        <span class={c.xp < price.xp ? 'short' : ''}>
          <XpGlyph /> {part(c.xp < price.xp, c.xp, price.xp)}
        </span>
        <span class={c.gold < price.gold ? 'short' : ''}>
          <CoinGlyph /> {part(c.gold < price.gold, c.gold, price.gold)}
        </span>
      </button>
      {can > 1 && (
        <button type="button" class="upg-btn" data-track="alchemy-condense-all" onClick={() => alchemyCondense('all')} {...tipProps(`Make ${can}`, `As many as your experience, gold and the room allow: ${fmt(price.xp * can)} experience and ${fmt(price.gold * can)} gold, one ready every ${minutes(condenseSeconds(c))}.`)}>
          Make {can}
        </button>
      )}
    </span>
  );
}

/** The knowledge held and what is being made, drawn with the climb. */
function KnowLive({ c }: { c: Character }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box, onBeat);
  const know = c.alchemy?.know ?? 0;
  const n = condensing(c);
  const left = c.alchemy?.condenseLeft ?? condenseSeconds(c);
  return (
    <span ref={box} class="alc-knowlive" style={ink(KNOW_INK)} aria-label={`${know} of ${KNOW_SHELF} knowledge`}>
      <span class="alc-num">
        <Capped n={know} used={know + n} max={KNOW_SHELF} />
      </span>
      {n > 0 && (
        <span class="alc-prog">
          <Fill share={1 - left / condenseSeconds(c)} />
          <span class="soft">{`+${n} · ${minutes(left)}`}</span>
        </span>
      )}
    </span>
  );
}

/** The still's count and when it is done, drawn with the climb. */
function StillLive({ c }: { c: Character }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box, onBeat);
  const n = c.alchemy?.still?.length ?? 0;
  return (
    <span ref={box} class="alc-stilllive">
      <span class="alc-num">
        <Capped n={n} max={BREW_QUEUE} />
      </span>
      <span class="soft fs16">{n ? `done in ${minutes(stillLeft(c))}` : 'idle'}</span>
    </span>
  );
}

/** The still's queue: a bottle a brew, those brewing now with their bars. Drawn with the climb. */
function Queue({ c }: { c: Character }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box, onBeat);
  const still = c.alchemy?.still ?? [];
  const n = stills(c);
  return (
    <div ref={box} class="alc-queue" aria-label={`${still.length} of ${BREW_QUEUE} brews at the still`}>
      {still.map((b, i) => (
        <span key={i} class={`alc-slot ${i < n ? 'now' : ''}`} style={ink(POTIONS[b.id as PotionId].color)}>
          <Sprite name={ICON[b.id as PotionId]} size={22} />
          {i < n && <Fill share={1 - b.left / fullTime(c, b)} />}
        </span>
      ))}
      {still.length === 0 && <span class="alc-slot" />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* A potion's line                                                      */
/* ------------------------------------------------------------------ */

/** A chip of what a brew takes: red with what is held while it is short. */
function Chip({ short, plus, children, tip }: { short: boolean; plus?: boolean; children: ComponentChildren; tip: [string, string] }) {
  return (
    <span class={`alc-chip ${short ? 'short' : ''} ${plus ? 'plus' : ''}`} tabIndex={0} {...tipProps(tip[0], tip[1])}>
      {children}
    </span>
  );
}

/** How what an addition is made of is come by: a find turns up with the time climbed in its tower, the rest only its chests hold. */
const cameBy = (mat: string) => `${FINDS[mat] ? 'Found now and then while climbing' : 'Only from the chests of'} ${TOWERS[matTower(mat) ?? '']?.name}.`;

/**
 * What a brew takes: one knowledge, the recipe's materials and its addition, always on show; what is short is red
 * with what is held, and the tower it comes from is named under it. With additions known and none set, a "+".
 */
function Takes({ c, id, open }: { c: Character; id: PotionId; open: () => void }) {
  const cost = brewCost(id);
  const know = c.alchemy?.know ?? 0;
  const plus = additionOf(c, id);
  let from = '';
  const chips = Object.entries(cost.mats).map(([m, n]) => {
    const need = n + (plus === m ? ADD_COST : 0);
    const held = c.mats[m] ?? 0;
    if (held < n) from = towerShort(matTower(m));
    return (
      <Chip key={m} short={held < n} tip={[MAT_NAME[m], `A brew takes ${n}. You hold ${fmt(held)}. ${isAddition(m) ? cameBy(m) : `From ${TOWERS[matTower(m) ?? POTIONS[id].tower].name}.`}${need > n ? ` Its addition takes ${ADD_COST} more.` : ''}`]}>
        <MatIcon mat={m} size={18} />
        {held < n ? `${fmt(held)}/${n}` : n}
      </Chip>
    );
  });
  const plusHeld = plus ? (c.mats[plus] ?? 0) - (cost.mats[plus] ?? 0) : 0;
  if (plus && plusHeld < ADD_COST && !from) from = `${towerShort(matTower(plus))}${FINDS[plus] ? '' : ' chests'}`;
  return (
    <span class="alc-takes">
      <span class="row upg-gap4 alc-wrap">
        <Chip short={know < 1} tip={['Knowledge', `Every brew takes 1. You hold ${know}.`]}>
          <Sprite name="knowledge" size={18} />
          {know < 1 ? '0/1' : '1'}
        </Chip>
        {chips}
        {plus ? (
          <Chip plus short={plusHeld < ADD_COST} tip={[`Addition: ${MAT_NAME[plus]}`, `The potion ${additionSays(plus, c)}. Every brew takes ${ADD_COST} more. You hold ${fmt(c.mats[plus] ?? 0)}. ${cameBy(plus)}`]}>
            <MatIcon mat={plus} size={18} />
            {plusHeld < ADD_COST ? `${fmt(Math.max(0, plusHeld))}/${ADD_COST}` : ADD_COST}
          </Chip>
        ) : (
          knownAdditions(c).length > 0 && (
            <button type="button" class="alc-chip alc-addb" data-track="alchemy-add-open" aria-label="Add a second effect" onClick={open} {...tipProps('Addition', 'A chest find or a rare find you have researched gives every next brew of this potion a second effect.')}>
              +
            </button>
          )
        )}
      </span>
      {from && <span class="alc-from">{from}</span>}
    </span>
  );
}

/** What an addition does to a potion, after "The potion": "lasts 50% longer", "also gives +5% crit chance". */
const additionSays = (mat: string, c: Character) => (additionWords(mat, c).startsWith('+') ? `also gives ${additionWords(mat, c)}` : additionWords(mat, c));

/** The potion's brews at the still, drawn with the climb: how many, and the bar of the one brewing now. */
function BrewingLive({ c, id }: { c: Character; id: PotionId }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box, onBeat);
  const still = c.alchemy?.still ?? [];
  const q = brewing(c, id);
  const now = still.slice(0, stills(c)).find((b) => b.id === id);
  return (
    <span ref={box} class="alc-cell alc-c-still" style={ink(POTIONS[id].color)}>
      {q > 0 ? (
        <>
          <b>{q}</b>
          {now ? (
            <>
              <Fill share={1 - now.left / fullTime(c, now)} />
              <span class="soft fs16">{minutes(now.left)}</span>
            </>
          ) : (
            <span class="dim fs16">waits</span>
          )}
        </>
      ) : (
        <span class="alc-ghost" aria-hidden="true" />
      )}
    </span>
  );
}

/** The potion's bottles on the shelf, drawn with the climb. */
function HeldLive({ c, id }: { c: Character; id: PotionId }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box, onBeat);
  const n = c.alchemy?.shelf[id] ?? 0;
  return (
    <span ref={box} class="alc-cell alc-c-held" aria-label={`${n} of ${shelfMax(c)} on the shelf`}>
      <Sprite name={ICON[id]} size={22} style={n ? undefined : { opacity: 0.28, filter: 'grayscale(1)' }} />
      <span class="alc-num">
        <Capped n={n} used={n + brewing(c, id)} max={shelfMax(c)} />
      </span>
    </span>
  );
}

/** The potion at work, drawn with the climb: its bar and time, how long the shelf keeps it up, the additions in it. */
function WorkingLive({ c, id }: { c: Character; id: PotionId }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box, onBeat);
  const a = c.alchemy;
  const left = a?.active[id] ?? 0;
  const kept = !!a?.keep[id];
  const shelf = a?.shelf[id] ?? 0;
  const waits = potionWaits(c, id);
  return (
    <span ref={box} class={`alc-cell alc-c-use ${left > 0 && !waits ? 'on' : ''}`} style={ink(POTIONS[id].color)}>
      {waits ? (
        <span class="alc-use" tabIndex={0} {...tipProps('Waits', `${POTIONS[moonOf(paleOf(id))].name} works now: this one waits, with ${minutes(left)} left, and goes on when that runs out. The two never stack.`)}>
          <span class="row upg-gap6">
            <Fill share={left / bottleSeconds(c)} />
            <span class="alc-time dim">{minutes(left)}</span>
          </span>
          <span class="alc-lasts">waits</span>
        </span>
      ) : left > 0 ? (
        <span class="alc-use">
          <span class="row upg-gap6">
            <Fill share={left / bottleSeconds(c)} />
            <span class="alc-time">{minutes(left)}</span>
            {additionsWorking(c, id).map((m) => (
              <MatIcon key={m} mat={m} size={16} />
            ))}
          </span>
          {kept && shelf > 0 && <span class="alc-lasts">lasts {minutes(potionCover(c, id))}</span>}
        </span>
      ) : (
        <>
          <span class="alc-gbar" aria-hidden="true" />
          {kept && <span class="alc-short fs16">ran out</span>}
        </>
      )}
    </span>
  );
}

/** A known potion's line, left to right as a bottle goes. */
function Lane({ c, id, open, toggle }: { c: Character; id: PotionId; open: boolean; toggle: () => void }) {
  const def = POTIONS[id];
  const why = brewProblem(c, id);
  const kept = !!c.alchemy?.keep[id];
  const full = (c.alchemy?.shelf[id] ?? 0) + brewing(c, id) >= shelfMax(c);
  const nudge = !kept && (c.alchemy?.shelf[id] ?? 0) > 0 && !((c.alchemy?.active[id] ?? 0) > 0);
  const moon = !!def.pale;
  return (
    <div class={`alc-row ${open ? 'open' : ''} ${moon ? 'alc-moon' : ''}`} style={ink(def.color)}>
      <button type="button" class="alc-cell alc-c-pot" aria-expanded={open} aria-label={`${def.name}, ${givesOf(c, id)}`} data-track="alchemy-row" onClick={toggle} {...tipProps(def.name, `While it works: ${givesOf(c, id)}. A bottle lasts ${minutes(bottleSeconds(c))} of climbing (never at the gate).`)}>
        <Sprite name={ICON[id]} size={36} />
        <span class="alc-eff">{givesOf(c, id)}</span>
        <span class="alc-star">★{masteryOf(c, id)}</span>
      </button>
      <span class="alc-cell alc-c-takes">
        <Takes c={c} id={id} open={() => !open && toggle()} />
      </span>
      <span class={`alc-cell alc-c-brew ${moon ? 'two' : ''}`}>
        <button type="button" class={`upg-btn ${why ? 'off' : 'amber'}`} data-track="alchemy-brew" {...guarded(why, () => alchemyBrew(id, 1))} {...tipProps(`Brew ${def.short}`, why ?? `Pays what it takes and puts one in the still: ready in ${minutes(brewSeconds(c))}, after what waits there.`)}>
          {full || brewing(c) >= BREW_QUEUE ? 'Full' : 'Brew'}
        </button>
        {moon && <SteepButton c={c} id={id} n={1} />}
      </span>
      <BrewingLive c={c} id={id} />
      <HeldLive c={c} id={id} />
      <WorkingLive c={c} id={id} />
      <span class="alc-cell alc-c-auto">
        <button
          type="button"
          class={`alc-sw ${kept ? 'on' : ''} ${nudge ? 'nudge' : ''}`}
          role="switch"
          aria-checked={kept}
          aria-label={`Auto-drink ${def.short}`}
          data-track="alchemy-keep"
          onClick={() => alchemyKeep(id, !kept)}
          {...tipProps('Auto-drink', kept ? 'When one runs out the next is drunk from the shelf, while you watch and while you are away. Press to stop.' : 'Drinks one now if none works, and the next from the shelf each time one runs out, while you watch and while you are away.')}
        >
          <i aria-hidden="true">
            <b />
          </i>
          <span>{kept ? 'On' : 'Off'}</span>
        </button>
      </span>
    </div>
  );
}

/** Steep pale bottles into a moon form: what it takes is on its tip. */
function SteepButton({ c, id, n }: { c: Character; id: PotionId; n: number }) {
  const why = steepProblem(c, id);
  const cost = steepCost(id as Parameters<typeof steepCost>[0], c);
  const takes = Object.entries(cost.mats).map(([m, k]) => `${k} ${MAT_NAME[m]} (${fmt(c.mats[m] ?? 0)} held)`).join(' and ');
  return (
    <button
      type="button"
      class={`upg-btn alc-steep ${why ? 'off' : ''}`}
      data-track={n > 1 ? 'alchemy-steep-5' : 'alchemy-steep'}
      {...guarded(why, () => alchemySteep(id, n))}
      {...tipProps(
        n > 1 ? `Steep ×${n}` : 'Steep',
        why ?? `Turns ${an(POTIONS[cost.bottle].name)} from the shelf (${c.alchemy?.shelf[cost.bottle] ?? 0} held) into this one, ${MOON_POTENCY}× as strong, with ${takes}, no knowledge. Ready in ${minutes(steepSeconds(c))} at the still${n > 1 ? `, up to ${n}` : ''}.`,
      )}
    >
      {n > 1 ? `Steep ×${n}` : 'Steep'}
    </button>
  );
}

/** A pressed potion's strips: its name and mastery, Brew ×5 and Drink one, and the addition its next brews get. */
function Opened({ c, id, toResearch }: { c: Character; id: PotionId; toResearch: () => void }) {
  const def = POTIONS[id];
  const level = masteryOf(c, id);
  const brewed = brewsOf(c, id);
  const why = brewProblem(c, id);
  const drinkWhy = drinkProblem(c, id);
  const next = level < MASTERY_MAX ? masteryBrews(level + 1) : null;
  const last = level > 0 ? masteryBrews(level) : 0;
  const set = additionOf(c, id);
  const known = knownAdditions(c);
  const toFind = additionsShown(c).length - known.length;
  return (
    <div class="alc-open" style={ink(def.color)}>
      <div class="alc-strip">
        <b class="alc-name">{def.name}</b>
        <span class="alc-mastery" tabIndex={0} {...tipProps(`Mastery ${level}`, `Every brew counts${moonRisen(c) ? ', of both its forms (a steeped bottle was counted when it was brewed)' : ''}. Each ★ makes the potion ${pct(MASTERY_STEP)} of its strength stronger, up to ★${MASTERY_MAX}.`)}>
          <span class="alc-star">★{level}</span>
          {next ? (
            <>
              <Fill share={(brewed - last) / (next - last)} />
              <span class="soft">{`${brewed}/${next} brews to ★${level + 1}`}</span>
            </>
          ) : null}
        </span>
        <span class="ml-auto row upg-gap6">
          <button type="button" class={`upg-btn ${why ? 'off' : ''}`} data-track="alchemy-brew-5" {...guarded(why, () => alchemyBrew(id, 5))} {...tipProps(`Brew ${def.short} ×5`, why ?? `Up to five, as far as your knowledge, materials, the shelf and the still go: ${minutes(brewSeconds(c))} each.`)}>
            Brew ×5
          </button>
          {def.pale && <SteepButton c={c} id={id} n={5} />}
          <button type="button" class={`upg-btn ${drinkWhy ? 'off' : ''}`} data-track="alchemy-drink" {...guarded(drinkWhy, () => alchemyDrink(id))} {...tipProps(`Drink ${def.short}`, drinkWhy ?? `Works for ${minutes(bottleSeconds(c))} of climbing more.`)}>
            Drink one
          </button>
        </span>
      </div>
      <div class="alc-strip">
        <span class="upg-lbl" tabIndex={0} {...tipProps('Addition', `A chest find or a rare find you have researched can go into every next brew of this potion, ${ADD_COST} a brew, for a second effect while the bottle works. One addition a potion; the same addition in two potions counts once. Bottles already brewed keep what they have.`)}>
          Addition
        </span>
        {known.map((m) => {
          const on = set === m;
          return (
            <button key={m} type="button" class={`alc-add ${on ? 'on' : ''}`} aria-pressed={on} data-track="alchemy-addition" onClick={() => alchemyAddition(id, on ? null : m)} {...tipProps(MAT_NAME[m], `The potion ${additionSays(m, c)}. Takes ${ADD_COST} a brew. You hold ${fmt(c.mats[m] ?? 0)}.`)}>
              <MatIcon mat={m} size={22} />
              <span>{additionWords(m, c)}</span>
              <span class="dim fs15">{fmt(c.mats[m] ?? 0)}</span>
            </button>
          );
        })}
        {toFind > 0 && (
          <button type="button" class="upg-btn alc-more" data-track="alchemy-additions-find" onClick={toResearch} {...tipProps('Research', 'Research what a tower’s chests hold, or its rare find, to learn what it adds to a potion.')}>
            {toFind} to find ▸
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * A recipe not yet found keeps its place among the potions, dashed, and leads to Research. A moon form not yet
 * found names the twins that find it: the rule is plain (the blood twins of what its pale recipe takes).
 */
function Unknown({ id, toResearch }: { id: PotionId; toResearch: () => void }) {
  const def = POTIONS[id];
  return (
    <div class={`alc-row shut ${def.pale ? 'alc-moon' : ''}`}>
      <span class="alc-cell alc-c-pot" tabIndex={def.pale ? 0 : undefined} {...(def.pale ? tipProps(def.name, `The moon form of ${POTIONS[def.pale].name}, ${MOON_POTENCY}× as strong. Research ${matsOf(id).map((m) => MAT_NAME[m]).join(' and ')} to find it.`) : {})}>
        <Sprite name={ICON[id]} size={36} style={{ filter: 'brightness(0)', opacity: 0.5 }} />
        <span class="alc-eff dim">{def.pale ? `Blood ${POTIONS[def.pale].short}` : `Unknown ${def.kind}`}</span>
      </span>
      <span class="alc-cell alc-c-takes">
        <span class="row upg-gap4">
          {matsOf(id).map((m) =>
            def.pale ? (
              <span key={m} class="alc-chip dim">
                <MatIcon mat={m} size={18} />
              </span>
            ) : (
              <span key={m} class="alc-chip dim">
                ?
              </span>
            ),
          )}
          <span class="dim fs16">{towerShort(def.tower)}</span>
        </span>
      </span>
      <span class="alc-cell alc-c-find">
        <button type="button" class="upg-btn" data-track="alchemy-to-research" onClick={toResearch} {...tipProps('Research', 'Recipes are found by researching materials.')}>
          Research ▸
        </button>
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Research                                                             */
/* ------------------------------------------------------------------ */

/** Research under way: what it studies, its bar and its time left. Drawn with the climb as it runs down. */
function Researching({ c, icons }: { c: Character; icons?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box, onBeat);
  const r = c.alchemy?.research;
  return (
    <span ref={box} class="alc-prog" style={ink(KNOW_INK)}>
      {r && (
        <>
          {icons && r.mats.map((m) => <MatIcon key={m} mat={m} size={22} />)}
          {icons && <span class="soft">Researching</span>}
          {icons && <Fill share={1 - r.left / researchSeconds(r.mats.length)} />}
          <span class="soft">{minutes(r.left)}</span>
        </>
      )}
    </span>
  );
}

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI'];
const roman = (n: number) => ROMAN[n] ?? String(n);

/**
 * A material's research gauge: a segment a tier, the tiers done full, the next filling with its passes. Gold once
 * researched in full.
 */
function Gauge({ c, m }: { c: Character; m: string }) {
  const g = researchGauge(c, m);
  return (
    <span class={`alc-gauge ${g.tier >= g.top ? 'max' : ''}`} aria-hidden="true">
      {Array.from({ length: g.top }, (_, i) => (
        <span key={i} class="alc-seg">
          <span class="alc-segin" style={{ transform: `scaleX(${i < g.tier ? 1 : i === g.tier && g.need ? g.into / g.need : 0})` }} />
        </span>
      ))}
    </span>
  );
}

/** What a material's research stands at, in words, for its tip. */
function gaugeWords(c: Character, m: string): string {
  const g = researchGauge(c, m);
  const what = BOONS[m] ? 'its lasting gift' : FINDS[m]?.rarity === 'epic' ? 'the recipe it alone teaches' : isAddition(m) ? 'its addition' : 'the recipes made of it';
  if (g.tier === 0) return `Research ${g.into}/${g.need} passes: a full first tier teaches ${what}.`;
  if (g.top === 1) return 'Researched in full.';
  const its = isAddition(m) ? 'its addition' : 'its potions';
  const at = (t: number) => `+${pct(RESEARCH_TIER_POTENCY * (t - 1))}`;
  const note = isAddition(m) ? '' : ' A recipe of two materials takes half of each one’s.';
  if (g.tier >= g.top) return `Researched in full: tier ${roman(g.tier)}, ${its} ${at(g.tier)}.${note}`;
  return `Tier ${roman(g.tier)} of ${roman(g.top)}${g.tier > 1 ? `, ${its} ${at(g.tier)}` : ''}. ${g.into}/${g.need} passes to tier ${roman(g.tier + 1)}: ${its} ${at(g.tier + 1)}.${note}`;
}

const RESEARCH_TIP = `Pick up to ${RESEARCH_SLOTS} materials; a batch of ${RESEARCH_BATCH} of each is used up, or one of a rare, epic or legendary find. Each research is one pass for every material in it, ${minutes(researchSeconds(1))} a material. Every material has a gauge of ${roman(3)} tiers that takes several passes to fill: once its first tier is full it teaches what it makes (a recipe once all its materials have a full first tier, an addition, a lasting gift), and each tier past the first makes those ${pct(RESEARCH_TIER_POTENCY)} stronger. It goes on at the gate and while you are away.`;

/** The Research tab: what is found and what is not, the materials to pick from with their gauges, and the journal. */
function ResearchTab({ c, picked, setPicked, want }: { c: Character; picked: string[]; setPicked: (p: string[]) => void; want: PotionId | null }) {
  const a = c.alchemy;
  const busy = !!a?.research;
  const adds = knownAdditions(c);
  const full = (m: string) => { const g = researchGauge(c, m); return g.tier >= g.top; };
  const chosen = picked.filter((m) => (c.mats[m] ?? 0) >= batchOf(m) && !full(m));
  const why = researchProblem(c, chosen);
  const toggle = (m: string) => {
    if (picked.includes(m)) setPicked(picked.filter((x) => x !== m));
    else if (picked.length < RESEARCH_SLOTS) setPicked([...picked, m]);
    else toast(`Research takes ${RESEARCH_SLOTS} at the most: take one out first.`, 'bad');
  };
  // A found recipe pressed picks its reagents that can go further and are held.
  const reagents = (id: PotionId) => matsOf(id).filter((m) => !full(m) && (c.mats[m] ?? 0) >= batchOf(m)).slice(0, RESEARCH_SLOTS);
  const wantTower = want && !recipeOpen(c, want) ? POTIONS[want].tower : null;
  const rank = (m: string) => RARITIES.indexOf(rarityOf(m));
  const shown = RARITIES.filter((r) => researchMats().some((m) => rarityOf(m) === r));
  const repeat = !!a?.repeat;
  return (
    <div class="alc-res">
      <div class="alc-col alc-col-found">
        <span class="upg-lbl">
          Recipes <span class="soft">{`${bookCount(c)}`}</span>
        </span>
        <div class="alc-scroll">
          {bookRecipes(c).map((id) => {
            if (recipeOpen(c, id)) {
              const bonus = researchBonus(c, id) - 1;
              const further = matsOf(id).some((m) => !full(m));
              return (
                <button
                  key={id}
                  type="button"
                  class="alc-rec alc-recb"
                  style={ink(POTIONS[id].color)}
                  data-track="alchemy-research-recipe"
                  disabled={busy || !reagents(id).length}
                  onClick={() => setPicked(reagents(id))}
                  {...tipProps(POTIONS[id].name, `Found. Made of ${matsOf(id).map((m) => `${MAT_NAME[m]} (tier ${roman(researchTier(c, m))})`).join(' and ')}.${bonus > 0 ? ` Research makes it ${pct(bonus)} stronger.` : ''} ${!further ? 'Its materials are researched in full.' : busy ? 'A research is under way.' : reagents(id).length ? 'Press to pick its materials for research.' : `Research takes ${RESEARCH_BATCH} of each, and you hold too few.`}`)}
                >
                  <Sprite name={ICON[id]} size={30} />
                  <span class="alc-recname">
                    {givesOf(c, id)}
                    {recipeDepth(c, id) > 0 && <small class="alc-recup">{`research +${pct(bonus)}`}</small>}
                  </span>
                  <span class="row upg-gap4">
                    {matsOf(id).map((m) => (
                      <span key={m} class="alc-recmat">
                        <MatIcon mat={m} size={20} />
                        <i class={full(m) ? 'max' : ''}>{roman(researchTier(c, m))}</i>
                      </span>
                    ))}
                  </span>
                </button>
              );
            }
            return (
              <div key={id} class={`alc-rec shut ${want === id ? 'want' : ''}`}>
                <Sprite name={ICON[id]} size={30} style={{ filter: 'brightness(0)', opacity: 0.5 }} />
                <span class="alc-recname dim">
                  {POTIONS[id].pale ? `Blood ${POTIONS[POTIONS[id].pale!].short}` : `Unknown ${POTIONS[id].kind}`}
                  <small>{towerShort(POTIONS[id].tower)}</small>
                </span>
                <span class="row upg-gap4">
                  {POTIONS[id].pale ? (
                    matsOf(id).map((m) => <MatIcon key={m} mat={m} size={20} />)
                  ) : keyOf(id) ? (
                    <span class="alc-chip dim rar-epic" tabIndex={0} {...tipProps('Unknown recipe', `Taught by an epic find of ${TOWERS[POTIONS[id].tower]?.name}.`)}>
                      ?
                    </span>
                  ) : (
                    matsOf(id).map((m) => (
                      <span key={m} class="alc-chip dim">
                        ?
                      </span>
                    ))
                  )}
                </span>
              </div>
            );
          })}
          <span class="upg-lbl alc-sub" tabIndex={0} {...tipProps('Additions', `What only a tower’s chests hold, and a tower’s rare find, can be researched too. Once its first tier is full it can go into any potion’s brews, ${ADD_COST} a brew, for a second effect; each tier past the first makes that ${pct(RESEARCH_TIER_POTENCY)} stronger.`)}>
            Additions <span class="soft">{`${adds.length}/${additionsShown(c).length}`}</span>
          </span>
          {additionsShown(c).map((m) =>
            adds.includes(m) ? (
              <div key={m} class={`alc-rec rar-${rarityOf(m)}`} tabIndex={0} {...tipProps(MAT_NAME[m], `Found. A potion brewed with it ${additionSays(m, c)}. ${gaugeWords(c, m)}`)}>
                <MatIcon mat={m} size={26} />
                <span class="alc-recname">{additionWords(m, c)}</span>
                <span class="alc-recmat">
                  <i class={full(m) ? 'max' : ''}>{roman(researchTier(c, m))}</i>
                </span>
              </div>
            ) : (
              <div key={m} class="alc-rec shut">
                <span class="alc-chip dim">?</span>
                <span class="alc-recname dim">
                  Unknown addition
                  <small>{FINDS[m] ? `${towerShort(matTower(m))}, a rare find` : `${towerShort(matTower(m))} chests`}</small>
                </span>
              </div>
            ),
          )}
          <span class="upg-lbl alc-sub" tabIndex={0} {...tipProps('Lasting', 'What researching a tower’s legendary find gives the alchemist for good.')}>
            Lasting <span class="soft">{`${(a?.boons ?? []).length}/${boonsShown(c).length}`}</span>
          </span>
          {boonsShown(c).map((m) =>
            a?.boons?.includes(m) ? (
              <div key={m} class="alc-rec rar-legendary" tabIndex={0} {...tipProps(MAT_NAME[m], `Researched: ${boonWords(m)}, for good.`)}>
                <MatIcon mat={m} size={26} />
                <span class="alc-recname">{boonWords(m)}</span>
              </div>
            ) : (
              <div key={m} class="alc-rec shut">
                <span class="alc-chip dim rar-legendary">?</span>
                <span class="alc-recname dim">
                  Unknown
                  <small>{towerShort(matTower(m))}, a legendary find</small>
                </span>
              </div>
            ),
          )}
        </div>
      </div>
      <div class="alc-col alc-col-mats">
        <div class="row upg-gap10 alc-wrap">
          <span class="upg-lbl" tabIndex={0} {...tipProps('Research', RESEARCH_TIP)}>
            Materials
          </span>
          <span class="alc-legend">
            {shown.map((r) => (
              <span key={r} class={`rar-${r}`}>
                <i class="alc-sw-r" />
                {RARITY_NAME[r]}
              </span>
            ))}
            <span tabIndex={0} {...tipProps('Research tiers', RESEARCH_TIP)}>
              <span class="alc-gauge alc-gauge-key" aria-hidden="true">
                <span class="alc-seg">
                  <span class="alc-segin" />
                </span>
                <span class="alc-seg">
                  <span class="alc-segin" style={{ transform: 'scaleX(.5)' }} />
                </span>
                <span class="alc-seg" />
              </span>
              tiers
            </span>
            <span>
              <i class="alc-dot" />
              never
            </span>
          </span>
        </div>
        <div class="alc-towers" role="group" aria-label="Materials to research">
          {researchTowers(c).map((t) => (
            <div key={t} class={`alc-tw ${wantTower === t ? 'want' : ''}`}>
              <span class="alc-twname">{towerShort(t)}</span>
              <div class="alc-boxes">
                {researchMats()
                  .filter((m) => matTower(m) === t)
                  .sort((x, y) => rank(x) - rank(y))
                  .map((m) => {
                    const held = c.mats[m] ?? 0;
                    const on = picked.includes(m);
                    const g = researchGauge(c, m);
                    const never = !g.tier && !g.into;
                    const done = g.tier >= g.top;
                    const batch = batchOf(m);
                    const find = FINDS[m];
                    const going = a?.research?.mats.includes(m);
                    // A find never held keeps its place and its colour, and says nothing else of itself.
                    if (find && !findSeen(c, m))
                      return (
                        <span key={m} class={`alc-mat rar-${find.rarity} hid`} tabIndex={0} {...tipProps(`${RARITY_NAME[find.rarity]} find`, `Not found yet. It turns up now and then while you climb ${TOWERS[t]?.name}.`)}>
                          <span class="alc-matin">?</span>
                        </span>
                      );
                    return (
                      <button
                        key={m}
                        type="button"
                        class={`alc-mat rar-${rarityOf(m)} ${on ? 'on' : ''} ${never ? 'new' : ''} ${done ? 'full' : ''} ${going ? 'going' : ''}`}
                        aria-pressed={on}
                        data-track="alchemy-research-mat"
                        disabled={busy || done || (held < batch && !on)}
                        onClick={() => toggle(m)}
                        {...tipProps(MAT_NAME[m], `${RARITY_NAME[rarityOf(m)]}${find ? `, found now and then while climbing ${TOWERS[t]?.name}` : isAddition(m) ? ', only from chests' : ''}. ${gaugeWords(c, m)} ${going ? 'Being researched now. ' : ''}${fmt(held)} held, ${batch > 1 ? `a batch is ${batch}` : 'research takes one'}.${busy && !going ? ' A research is under way.' : ''}`)}
                      >
                        <span class="alc-matin">
                          <MatIcon mat={m} size={22} />
                          <span class={held < batch && !done ? 'alc-short' : ''}>{fmt(held)}</span>
                        </span>
                        {g.tier > 0 && <i class="alc-tier">{roman(g.tier)}</i>}
                        <Gauge c={c} m={m} />
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
        <div class="alc-go">
          {busy ? (
            <Researching c={c} icons />
          ) : (
            <>
              <span class="row upg-gap4">
                {Array.from({ length: RESEARCH_SLOTS }, (_, i) => {
                  const m = picked[i];
                  const g = m ? researchGauge(c, m) : null;
                  const inner = (
                    <>
                      {m ? <MatIcon mat={m} size={24} /> : null}
                      {g && g.need ? <small class={g.into + 1 >= g.need ? 'alc-next' : ''}>{`${g.into + 1}/${g.need}`}</small> : null}
                    </>
                  );
                  // A pick is taken out with a press on its slot.
                  return m ? (
                    <button key={i} type="button" class="alc-pickslot set" data-track="alchemy-research-unpick" onClick={() => toggle(m)} {...tipProps(MAT_NAME[m], `This research is pass ${g && g.need ? `${g.into + 1} of ${g.need} towards tier ${roman(g.tier + 1)}` : ''}. Press to take it out.`)}>
                      {inner}
                    </button>
                  ) : (
                    <span key={i} class="alc-pickslot">
                      {inner}
                    </span>
                  );
                })}
              </span>
              {picked.length > 0 && (
                <button type="button" class="upg-btn small alc-clear" data-track="alchemy-research-clear" aria-label="Clear the picks" onClick={() => setPicked([])} {...tipProps('Clear', 'Take every material out of the picks.')}>
                  ✕
                </button>
              )}
              <span class={`soft fs16 ${chosen.length ? '' : 'alc-gohint'}`}>
                {chosen.length ? (
                  <>
                    {chosen.every((m) => batchOf(m) === RESEARCH_BATCH) && <span class="alc-each">{`${RESEARCH_BATCH} of each · `}</span>}
                    {minutes(researchSeconds(chosen.length))}
                  </>
                ) : (
                  `pick up to ${RESEARCH_SLOTS}`
                )}
              </span>
              <button
                type="button"
                class={`ml-auto upg-btn ${why ? 'off' : 'amber'}`}
                data-track="alchemy-research"
                {...guarded(why, () => {
                  alchemyResearch(chosen);
                  setPicked([]);
                })}
                {...tipProps('Research', why ?? `Uses ${chosen.map((m) => `${batchOf(m)} ${MAT_NAME[m]}`).join(', ')} and takes ${minutes(researchSeconds(chosen.length))}: one pass on each. ${RESEARCH_TIP}`)}
              >
                Research
              </button>
            </>
          )}
          <button
            type="button"
            class={`alc-sw ${repeat ? 'on' : ''}`}
            style={ink(KNOW_INK)}
            role="switch"
            aria-checked={repeat}
            aria-label="Repeat research"
            data-track="alchemy-repeat"
            onClick={() => alchemyRepeat(!repeat)}
            {...tipProps('Repeat', repeat ? 'When a research ends, the same materials go in again, those you hold a batch of and that are not researched in full, while you watch and while you are away. Press to stop.' : 'When a research ends, put the same materials in again, as long as you hold a batch of each and they are not researched in full, while you watch and while you are away.')}
          >
            <i aria-hidden="true">
              <b />
            </i>
            <span>Repeat</span>
          </button>
        </div>
      </div>
      <div class="alc-col alc-col-log">
        <span class="upg-lbl" tabIndex={0} {...tipProps('Journal', 'What each research studied, the tiers it filled and what it found, the newest first.')}>
          Journal
        </span>
        <div class="alc-scroll">
          {(a?.journal ?? []).map((e, i) => (
            <div key={i} class="alc-log">
              <span class="row upg-gap4">
                {e.mats.map((m) => (
                  <MatIcon key={m} mat={m} size={20} />
                ))}
              </span>
              <span class="dim">▸</span>
              <span class="alc-logfound">
                {Object.entries(e.up ?? {}).map(([m, t]) => (
                  <span key={m} class="row upg-gap4 alc-logup">
                    <MatIcon mat={m} size={18} />
                    {`tier ${roman(t)}`}
                  </span>
                ))}
                {e.found.map((id) => (
                  <span key={id} class="row upg-gap4" style={{ color: POTIONS[id as PotionId].color }}>
                    <Sprite name={ICON[id as PotionId]} size={22} />
                    {givesOf(c, id as PotionId)}
                  </span>
                ))}
                {e.adds.map((m) => (
                  <span key={m} class={`alc-logadd rar-${rarityOf(m)}`}>
                    {BOONS[m] ? boonWords(m) : additionWords(m, c)}
                  </span>
                ))}
                {!e.found.length && !e.adds.length && !e.up && <span class="dim">a pass</span>}
              </span>
            </div>
          ))}
          {!a?.journal?.length && <span class="dim fs16">Nothing researched yet.</span>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The page                                                             */
/* ------------------------------------------------------------------ */

/** The page as it was left (its tab, what stood open, the materials picked), so it opens there again, as the Gear and Pentagram tabs do. */
let left: { tab?: 'potions' | 'research'; open?: PotionId | 'still' | null; picked?: string[] } = {};
whenClimberChanges(() => (left = {}));

export function AlchemyPage() {
  const c = hero(game);
  const known = knownRecipes(c);
  const [tab, setTab] = useState<'potions' | 'research'>(() => left.tab ?? (known.length ? 'potions' : 'research'));
  const [open, setOpen] = useState<PotionId | 'still' | null>(left.open ?? null);
  const [picked, setPicked] = useState<string[]>(left.picked ?? []);
  const [want, setWant] = useState<PotionId | null>(null);
  useEffect(() => void (left = { tab, open, picked }));
  const toResearch = (id: PotionId | null) => {
    setWant(id);
    setTab('research');
  };
  // A tab opens at its own top, not as far down as the other was scrolled.
  const page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (page.current) page.current.scrollTop = page.current.parentElement!.scrollTop = 0;
  }, [tab]);
  // What the Research tab shows of the climber: experience and gold, which come with every kill, are not in it.
  const a = c.alchemy;
  const book = tab === 'research' ? JSON.stringify([c.mats, c.towers, !!c.penta, a?.passes, a?.seen, a?.research?.mats, a?.repeat]) : '';
  // Knowledge is what holds the brews up: a potion's materials are there and no knowledge is.
  const hot = (c.alchemy?.know ?? 0) < 1 && known.some((id) => Object.entries(brewCost(id).mats).every(([m, n]) => (c.mats[m] ?? 0) >= n));
  return (
    <div class="alc" ref={page}>
      <div class="alc-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'potions'} data-track="alchemy-tab-potions" onClick={() => setTab('potions')}>
          Potions
        </button>
        <button type="button" role="tab" aria-selected={tab === 'research'} data-track="alchemy-tab-research" onClick={() => toResearch(null)}>
          Research <b>{bookCount(c)}</b>
          {tab !== 'research' && <Researching c={c} />}
        </button>
      </div>
      {tab === 'research' ? (
        <Keep deps={[changeCount(), book, picked, want]}>
          <ResearchTab c={c} picked={picked} setPicked={setPicked} want={want} />
        </Keep>
      ) : (
        <div class="alc-lane">
          <div class="alc-heads">
            <div class={`alc-head alc-h-know ${hot ? 'hot' : ''}`}>
              <span class="row upg-gap6">
                <Sprite name="knowledge" size={22} />
                <span class="upg-lbl" tabIndex={0} {...tipProps('Knowledge', `Experience and gold, made into knowledge. Every brew takes one. Keeps ${KNOW_SHELF} at most.`)}>
                  Knowledge
                </span>
                <KnowLive c={c} />
              </span>
              <MakeButtons c={c} />
            </div>
            <button type="button" class={`alc-head alc-h-still ${open === 'still' ? 'sel' : ''}`} aria-expanded={open === 'still'} data-track="alchemy-still" onClick={() => setOpen(open === 'still' ? null : 'still')} {...tipProps('The still', `Brews ${stills(c) > 1 ? `${stills(c)} potions` : 'one potion'} at a time, ${minutes(brewSeconds(c))} each, in the order you set them, at the gate and while you are away too. Press for its queue and upgrades.`)}>
              <span class="row upg-gap6">
                <span class="upg-lbl">Still</span>
                <StillLive c={c} />
                <span class="ml-auto dim alc-caret">{open === 'still' ? '▴' : '▾'}</span>
              </span>
            </button>
            <div class="alc-head alc-h-shelf">
              <span class="upg-lbl" tabIndex={0} {...tipProps('The shelf', `Potions brewed and not yet drunk. It keeps ${shelfMax(c)} of each, those brewing counted.`)}>
                Shelf
              </span>
            </div>
            <div class="alc-head alc-h-use">
              <span class="upg-lbl" tabIndex={0} {...tipProps('In use', `A bottle lasts ${minutes(bottleSeconds(c))} of climbing; its time runs only while you climb. With Auto-drink the next is drunk from the shelf when one runs out.`)}>
                In use
              </span>
            </div>
          </div>
          {open === 'still' && (
            <div class="alc-draw">
              <Queue c={c} />
              <div class="row upg-gap6 alc-wrap">
                <span class="soft fs16">{`${minutes(brewSeconds(c))} a brew, ${stills(c)} at a time`}</span>
                <span class="ml-auto row upg-gap6 alc-wrap">
                  <UpgradeButton c={c} what="bellows" />
                  <UpgradeButton c={c} what="stills" />
                </span>
              </div>
            </div>
          )}
          <div class="alc-cols" aria-hidden="true">
            <span>Potion</span>
            <span>Takes</span>
            <span />
            <span class="ar">Brewing</span>
            <span class="ar">Held</span>
            <span class="ar">Working</span>
            <span>Auto-drink</span>
          </div>
          <div class="alc-rows">
            {laneRecipes(c).map((id) =>
              recipeOpen(c, id) ? (
                <div key={id} class="alc-item">
                  <Lane c={c} id={id} open={open === id} toggle={() => setOpen(open === id ? null : id)} />
                  {open === id && <Opened c={c} id={id} toResearch={() => toResearch(null)} />}
                </div>
              ) : (
                <div key={id} class="alc-item">
                  <Unknown id={id} toResearch={() => toResearch(id)} />
                </div>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  );
}
