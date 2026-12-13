/**
 * The Upgrades window's Alchemist page (docs/specs/alchemy.md): experience and gold condensed into knowledge, research
 * that fills the recipe book from batches of materials, and the book's recipes, each set brewing at the still from
 * knowledge and first-set materials, onto a shelf once brewed, drunk for a while of climbing or kept up, and
 * mastered a step at a time by brewing.
 */

import { useRef, useState } from 'preact/hooks';
import { BELLOWS_STEP, RESEARCH_BATCH, RESEARCH_SLOTS, BREW_QUEUE, KNOW_SHELF, MASTERY_MAX, MAT_NAME, POTIONS, POTION_IDS, POTION_SECONDS, POTION_SHELF, TOWERS } from '../game/data';
import type { PotionId } from '../game/data';
import type { AlchemyUpgrade } from '../game/sim';
import { upgradeCost, upgradeLevel, upgradeMax, upgradeProblem, brewCost, brewProblem, brewSeconds, brewing, stillLeft, stills, condenseLeft, condenseSeconds, condensing, condensable, condenseProblem, drinkProblem, hero, knownRecipes, researchMats, researchProblem, researchSeconds, knowPrice, masteryBrews, masteryOf, potionShare, recipeOpen } from '../game/sim';
import type { Character } from '../game/types';
import { alchemyUpgrade, alchemyBrew, alchemyResearch, alchemyCondense, alchemyDrink, alchemyKeep, game, tipProps, useFrame } from '../store';
import { CoinGlyph, XpGlyph, fmt } from './common';
import { MatIcon } from './UpgradesGear';
import { Sprite } from './Sprite';

const ICON: Record<PotionId, string> = { vigor: 'potionVigor', fury: 'potionFury', shell: 'potionShell', sun: 'potionSun', void: 'potionVoid', plenty: 'potionPlenty', sage: 'potionSage', gilt: 'potionGilt', seeker: 'potionSeeker' };
const GIVES: Record<string, string> = { health: 'health', armor: 'armor', power: 'power', speed: 'speed', skills: 'skill damage', drops: 'material drops', gold: 'gold', xp: 'experience', stones: 'stones from kills' };

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const minutes = (s: number) => {
  if (s < 3600) return `${Math.max(1, Math.ceil(s / 60))}m`;
  const m = Math.round((s % 3600) / 60);
  return m ? `${Math.floor(s / 3600)}h ${m}m` : `${Math.floor(s / 3600)}h`;
};

/** The page's guard: a button that cannot act says why on its tip. */
function guarded(problem: string | null, fn: () => void) {
  return problem ? { disabled: true, 'aria-disabled': true } : { onClick: fn };
}

/** Knowledge condensing: the one under way with its bar, its time left and how many wait. */
function Condensing({ c }: { c: Character }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const n = condensing(c);
  const left = c.alchemy?.condenseLeft ?? condenseSeconds();
  return (
    <div ref={box} class="alc-still alc-cond">
      {n > 0 ? (
        <>
          <div class="row upg-gap6 fs15">
            <Sprite name="knowledge" size={16} />
            <span class="soft">Condensing {n}</span>
            <span class="ml-auto soft">{`${minutes(left)}${n > 1 ? ` · all in ${minutes(condenseLeft(c))}` : ''}`}</span>
          </div>
          <div class="alc-bar" aria-hidden="true">
            <div class="alc-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, 1 - left / condenseSeconds()))})` }} />
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Knowledge held, its price now, and the buttons that condense it. */
function Condense({ c }: { c: Character }) {
  const price = knowPrice(c);
  const can = condensable(c);
  const know = c.alchemy?.know ?? 0;
  const one = condenseProblem(c, 1);
  return (
    <div class="upg-card alc-know">
      <div class="row upg-gap6">
        <span class="upg-lbl" tabIndex={0} {...tipProps('Condensed knowledge', `Experience and gold, condensed. Every potion takes one. Paid when you condense, ready ${minutes(condenseSeconds())} later, one at a time (at the gate and while you are away too). Its price follows what an ordinary kill pays at the deepest floor you have reached, so it rises as you climb and an old tower does not make it cheaper. Keeps ${KNOW_SHELF} at most, what is condensing counted.`)}>
          Knowledge
        </span>
        <span class="ml-auto row upg-gap4 fs18" aria-label={`${know} of ${KNOW_SHELF} knowledge`}>
          <Sprite name="knowledge" size={24} />
          <b>{know}</b>
          <span class="dim">/ {KNOW_SHELF}</span>
        </span>
      </div>
      <div class="row upg-gap6 fs16">
        <span class="soft">Each:</span>
        <span>
          <XpGlyph /> {fmt(price.xp)}
        </span>
        <span>
          <CoinGlyph /> {fmt(price.gold)}
        </span>
        <span class="ml-auto row upg-gap4">
          <button type="button" class={`upg-btn small ${one ? 'off' : 'amber'}`} data-track="alchemy-condense" {...guarded(one, () => alchemyCondense(1))} {...tipProps('Condense', one ?? `Pays the experience and gold above for one knowledge, ready in ${minutes(condenseSeconds())} after any condensing now.`)}>
            Condense
          </button>
          {can > 1 && (
            <button type="button" class="upg-btn small" data-track="alchemy-condense-all" onClick={() => alchemyCondense('all')} {...tipProps(`Condense ×${can}`, `As many as your experience, gold and the shelf allow: ${fmt(price.xp * can)} experience and ${fmt(price.gold * can)} gold, ready one every ${minutes(condenseSeconds())}.`)}>
              ×{can}
            </button>
          )}
        </span>
      </div>
      <Condensing c={c} />
    </div>
  );
}

/** The still: the brew under way, how long it and the rest waiting will take, and the queue. */
function Still({ c }: { c: Character }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const still = c.alchemy?.still ?? [];
  const first = still[0];
  const done = first ? 1 - first.left / brewSeconds(c) : 0;
  const n = stills(c);
  const tip = `The alchemist brews ${n > 1 ? `${n} potions` : 'one potion'} at a time, ${minutes(brewSeconds(c))} each, in the order you set them. It works on at the gate and while you are away. The still takes ${BREW_QUEUE} brews at a time.`;
  return (
    <div ref={box} class="upg-card alc-still" style={first ? ({ '--alc': POTIONS[first.id as PotionId].color } as Record<string, string>) : undefined}>
      <div class="row upg-gap6">
        <span class="upg-lbl" tabIndex={0} {...tipProps('The still', tip)}>
          The still
        </span>
        <span class="ml-auto fs15 soft">{first ? `${minutes(first.left)} · all in ${minutes(stillLeft(c))}` : 'Idle'}</span>
      </div>
      <div class="alc-bar" aria-hidden="true">
        <div class="alc-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, done))})` }} />
      </div>
      <div class="alc-queue" aria-label={`${still.length} of ${BREW_QUEUE} brews at the still`}>
        {still.length ? still.slice(0, BREW_QUEUE).map((b, i) => <Sprite key={i} name={ICON[b.id as PotionId]} size={i < n ? 24 : 18} />) : <span class="dim fs15">Set a recipe brewing below.</span>}
      </div>
      <div class="row upg-gap6 alc-ups">
        <UpgradeButton c={c} what="bellows" />
        <UpgradeButton c={c} what="stills" />
      </div>
    </div>
  );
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

/** Research under way: what it studies, its bar and its time left. Drawn with the climb as it runs down. */
function Researching({ c }: { c: Character }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const r = c.alchemy?.research;
  if (!r) return <div ref={box} />;
  const all = researchSeconds(r.mats.length);
  return (
    <div ref={box} class="alc-still">
      <div class="row upg-gap6 fs15">
        {r.mats.map((m) => (
          <MatIcon key={m} mat={m} size={18} />
        ))}
        <span class="soft">Researching</span>
        <span class="ml-auto soft">{minutes(r.left)}</span>
      </div>
      <div class="alc-bar" aria-hidden="true">
        <div class="alc-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, 1 - r.left / all))})` }} />
      </div>
    </div>
  );
}

/** The recipe book's research: pick up to `RESEARCH_SLOTS` materials, a batch of each, and what they make is found. */
function Research({ c }: { c: Character }) {
  const [picked, setPicked] = useState<string[]>([]);
  const a = c.alchemy;
  const known = knownRecipes(c).length;
  const mats = researchMats();
  const chosen = picked.filter((m) => (c.mats[m] ?? 0) >= RESEARCH_BATCH);
  const why = researchProblem(c, chosen);
  const toggle = (m: string) => setPicked((p) => (p.includes(m) ? p.filter((x) => x !== m) : p.length >= RESEARCH_SLOTS ? p : [...p, m]));
  const found = a?.found;
  return (
    <div class="upg-card alc-research" style={{ '--alc': '#9fd0ff' } as Record<string, string>}>
      <div class="row upg-gap6">
        <span
          class="upg-lbl"
          tabIndex={0}
          {...tipProps('Research', `The alchemist knows no recipe at first. Put up to ${RESEARCH_SLOTS} batches of ${RESEARCH_BATCH} of the first towers' materials into research: after ${minutes(researchSeconds(1))} a batch, every recipe made only of materials researched together is in your book. The batches are used up whatever it finds. It goes on at the gate and while you are away.`)}
        >
          Research
        </span>
        <span class="ml-auto fs15 soft" aria-label={`${known} of ${POTION_IDS.length} recipes in the book`}>
          Book {known}/{POTION_IDS.length}
        </span>
      </div>
      {a?.research ? (
        <Researching c={c} />
      ) : (
        <>
          <div class="alc-mats" role="group" aria-label="Materials to research">
            {mats.map((m) => {
              const held = c.mats[m] ?? 0;
              const on = picked.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  class={`alc-mat ${on ? 'on' : ''} ${held < RESEARCH_BATCH ? 'short' : ''}`}
                  aria-pressed={on}
                  data-track="alchemy-research-mat"
                  disabled={held < RESEARCH_BATCH && !on}
                  onClick={() => toggle(m)}
                  {...tipProps(MAT_NAME[m], `${fmt(held)} held. A batch is ${RESEARCH_BATCH}.`)}
                >
                  <MatIcon mat={m} size={20} />
                </button>
              );
            })}
          </div>
          <div class="row upg-gap6 fs15">
            <span class="soft">{found ? (found.length ? `Found: ${found.map((id) => POTIONS[id as PotionId].name).join(', ')}` : 'The last research found nothing.') : `${chosen.length}/${RESEARCH_SLOTS} batches`}</span>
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
      )}
    </div>
  );
}

/** The time a potion has left, drawn in every frame of the climb as it runs down. */
function Working({ c, id }: { c: Character; id: PotionId }) {
  const box = useRef<HTMLSpanElement>(null);
  useFrame(box);
  const left = c.alchemy?.active[id] ?? 0;
  return (
    <span ref={box} class={`alc-time ${left > 0 ? 'on' : ''}`}>
      {left > 0 ? `${minutes(left)} left` : 'Not working'}
    </span>
  );
}

/** One recipe: what it gives at its mastery, its reagent, the shelf, and brewing, drinking and keeping it up. */
function Recipe({ c, id }: { c: Character; id: PotionId }) {
  const def = POTIONS[id];
  const open = recipeOpen(c, id);
  const cost = brewCost(id);
  const level = masteryOf(c, id);
  const brewed = c.alchemy?.brewed[id] ?? 0;
  const shelf = c.alchemy?.shelf[id] ?? 0;
  const inStill = brewing(c, id);
  const kept = !!c.alchemy?.keep[id];
  const why = brewProblem(c, id);
  const drinkWhy = drinkProblem(c, id);
  const next = level < MASTERY_MAX ? masteryBrews(level + 1) : null;
  const gives = `+${pct(potionShare(c, id))} ${GIVES[def.gives]}`;
  if (!open)
    return (
      <div
        class="alc-recipe shut"
        tabIndex={0}
        {...tipProps(`An unknown ${def.kind}`, `Not in your book yet. It is made of ${Object.keys(def.mats).length === 1 ? 'one material' : `${Object.keys(def.mats).length} materials`} from ${TOWERS[def.tower].name}: research them together to discover it.`)}
      >
        <Sprite name={ICON[id]} size={36} style={{ filter: 'brightness(0)', opacity: 0.5 }} />
        <b class="dim">Unknown {def.kind}</b>
        <span class="dim fs15">
          {Object.keys(def.mats).length === 1 ? '1 material' : `${Object.keys(def.mats).length} materials`} · {TOWERS[def.tower].name}
        </span>
      </div>
    );
  return (
    <div class={`alc-recipe ${kept ? 'kept' : ''}`} style={{ '--alc': def.color } as Record<string, string>}>
      <div class="row upg-gap6">
        <Sprite name={ICON[id]} size={36} />
        <div class="alc-name">
          <b>{def.name}</b>
          <span class="fs16" {...tipProps(def.name, `While it works: ${gives}, for ${minutes(POTION_SECONDS)} of climbing (never at the gate). Drunk while one works, the time adds up.`)} tabIndex={0}>
            {gives}
          </span>
        </div>
        <span class="ml-auto alc-shelf" tabIndex={0} {...tipProps('On the shelf', `Potions brewed and not yet drunk${inStill ? `, and ${inStill} brewing` : ''}. The shelf keeps ${POTION_SHELF} of each, those brewing counted.`)}>
          {inStill > 0 && <span class="alc-brewing">+{inStill} </span>}
          {shelf}
          <span class="dim">/{POTION_SHELF}</span>
        </span>
      </div>
      <div class="row upg-gap6 fs15">
        <span
          class="alc-mastery"
          tabIndex={0}
          {...tipProps('Mastery', `Every brew teaches you the recipe: each mastery makes its potions ${pct(0.1)} of their strength stronger, up to ${MASTERY_MAX}. ${next ? `The next comes at ${next} brews (${brewed} so far).` : 'Mastered.'}`)}
        >
          Mastery {level}
          {next ? <span class="dim"> · {brewed}/{next}</span> : null}
        </span>
        <span
          class="ml-auto row upg-gap4"
          tabIndex={0}
          {...tipProps('Brewing takes', `One knowledge and ${Object.entries(cost.mats).map(([m, n]) => `${n} ${MAT_NAME[m]} (you hold ${fmt(c.mats[m] ?? 0)})`).join(' and ')}, from ${TOWERS[def.tower].name}.`)}
        >
          <Sprite name="knowledge" size={16} />1
          {Object.entries(cost.mats).map(([m, n]) => (
            <span key={m} class="row upg-gap4">
              +<MatIcon mat={m} size={16} />
              {n}
              <span class={(c.mats[m] ?? 0) >= n ? 'dim' : 'warn'}>({fmt(c.mats[m] ?? 0)})</span>
            </span>
          ))}
        </span>
      </div>
      <div class="row upg-gap4 alc-acts">
        <Working c={c} id={id} />
        <span class="ml-auto row upg-gap4">
          <button type="button" class={`upg-btn small ${why ? 'off' : 'amber'}`} data-track="alchemy-brew" {...guarded(why, () => alchemyBrew(id, 1))} {...tipProps(`Brew ${def.short}`, why ?? `Pays now and sets one brewing at the still: ${minutes(brewSeconds(c))}, after what waits there.`)}>
            Brew
          </button>
          <button type="button" class={`upg-btn small ${why ? 'off' : ''}`} data-track="alchemy-brew-5" {...guarded(why, () => alchemyBrew(id, 5))} {...tipProps(`Brew ${def.short} ×5`, why ?? `Sets up to five brewing, as far as your knowledge, materials, the shelf and the still go: ${minutes(brewSeconds(c))} each.`)}>
            ×5
          </button>
          <button type="button" class={`upg-btn small ${drinkWhy ? 'off' : ''}`} data-track="alchemy-drink" {...guarded(drinkWhy, () => alchemyDrink(id))} {...tipProps(`Drink ${def.short}`, drinkWhy ?? `Works for ${minutes(POTION_SECONDS)} of climbing, more if one works already.`)}>
            Drink
          </button>
          <button
            type="button"
            class={`upg-btn small ${kept ? 'amber' : ''}`}
            aria-pressed={kept}
            data-track="alchemy-keep"
            onClick={() => alchemyKeep(id, !kept)}
            {...tipProps(kept ? 'Kept up' : 'Keep up', kept ? 'When one runs out the next is drunk from the shelf, while you watch and while you are away. Press to stop.' : 'Drinks one now if none works, and the next from the shelf each time one runs out, while you watch and while you are away.')}
          >
            {kept ? '✓ Kept up' : 'Keep up'}
          </button>
        </span>
      </div>
    </div>
  );
}

export function AlchemyPage() {
  const c = hero(game);
  return (
    <div class="alc">
      <div class="alc-side">
        <Condense c={c} />
        <Research c={c} />
        <Still c={c} />
      </div>
      <div class="alc-recipes">
        {[...knownRecipes(c), ...POTION_IDS.filter((id) => !knownRecipes(c).includes(id))].map((id) => (
          <Recipe key={id} c={c} id={id} />
        ))}
      </div>
    </div>
  );
}
