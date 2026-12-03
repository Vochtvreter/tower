import { useRef } from 'preact/hooks';
import { CLASSES, ITEM_KINDS, POINTS_PER_LEVEL, POINT_VALUE, RARITY_COLOR, SKILLS, SKILL_ROWS, SLOT_NAME, STAT_INFO, TOWER_RULES, WEIGH, blockShare, pointsText, statText, xpToNext } from '../game/data';
import {
  allocate,
  canUse,
  equipItem,
  findItem,
  hero,
  heroStats,
  hitHere,
  ruleHere,
  weighedStats,
  itemName,
  itemSlot,
  owned,
  chosenIn,
  skillText,
  unchosenRows,
  unequipSlot,
  unspentPoints,
} from '../game/sim';
import type { BonusStat, HeroStats, Item, Slot, StatId } from '../game/types';
import { BONUS_STATS, SLOTS, STAT_IDS } from '../game/types';
import { act, changeCount, game, go, heroStatsNow, resetProgress, saveShown, setTab, tipProps, toast, ui } from '../store';
import type { Tab } from '../store';
import { Bar, EffectLines, ItemTile, KindTile, SkillTile, StatLines, fmt, gradeText, isUpgrade, onlyFor, skillsTitle, statSummary, tierText, wornFor } from './common';
import { css } from './css';
import { BuildForecastStrip } from './ForecastView';
import { Hold } from './Hold';
import { Sprite } from './sprites';
import { TreeTab, focusRow } from './TreeTab';

/* ------------------------------------------------------------------ */
/* Using the height of a tall panel                                    */
/* ------------------------------------------------------------------ */

/**
 * A panel taller than the minimum layout has height to spare. Each tab spends
 * it in two ways: first on showing more (every skill's description, worn items
 * with their stats) once there is enough for that, and then on roomier rows
 * and tiles, up to a cap.
 *
 * SLACK is the height a tab leaves unused in the minimum layout, and the COST
 * of the extra detail is how much taller it makes the tab. Both are measured
 * from the rendered tabs, in design pixels.
 */
const SLACK = { build: 4, tree: 10, items: 124 };
const SKILL_LIST_COST = 162;
/** Each skill in use past the fifth adds a line to the list. */
const SKILL_LINE_COST = 45;
const WORN_ROWS_COST = 282;
/** The hint under the collection, and the tallest card a selected item can need there. */
const ITEM_HINT_H = 85;
const ITEM_CARD_H = 204;

/** Height a tab has to spend. */
function spareHeight(tab: Tab): number {
  return Math.max(0, ui.layout.extra) + SLACK[tab];
}

/** An even share of `budget` for each of `count` things, at most `cap` each. */
function share(budget: number, count: number, cap: number): number {
  return Math.max(0, Math.min(cap, Math.floor(budget / count)));
}

/** Item art is on a 24 unit grid: draw it at 1.5x in a normal tile and 2x in a large one. */
function iconFor(tile: number): number {
  return tile >= 68 ? 48 : 36;
}

/* ------------------------------------------------------------------ */
/* Always-visible header: who you are and how you are doing            */
/* ------------------------------------------------------------------ */

function HeroHeader() {
  const run = game.run!;
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const stats = heroStatsNow();
  const need = xpToNext(c.level);
  // While the room is on screen the health over the climber is the one to read, so this bar steps back.
  const inRoom = ui.camera === 'room' && run.phase !== 'gate';
  // Name what the next level brings, so the bar is a reason to keep climbing.
  const nextLevel = c.level + 1;
  const nextRow = SKILL_ROWS[c.classId].find((r) => r.level === nextLevel);
  const nextUp = nextRow ? `Level ${nextLevel}: ${nextRow.skills.map((id) => SKILLS[id].name).join(' or ')}` : `Level ${nextLevel}: +${pointsText(POINTS_PER_LEVEL)}`;
  const big = !!nextRow;
  const values: Record<BonusStat, number> = { health: stats.maxHp, armor: stats.armor, power: stats.power, speed: stats.speed, crit: stats.crit, regen: stats.regen };
  const detail: Record<BonusStat, string> = {
    health: `${stats.maxHp} health. ${STAT_INFO.health.hint}`,
    armor: armorText(stats.armor),
    power: `Each hit deals about ${Math.round(stats.power)} damage before the enemy's armor. Big hits lose less to armor than small ones.`,
    speed: speedText(stats),
    crit: `${stats.crit}% of hits deal double damage. Raise it with items.`,
    regen: `Restores ${stats.regen.toFixed(1)} health per second while climbing. Comes from items.`,
  };
  return (
    <div class="hero-head">
      <div class="hero-row">
        <div class="portrait">
          <Sprite name={c.classId} size={64} label={cls.name} />
        </div>
        <div class="hero-id">
          <div class="row-between">
            <span class="name">{c.name}</span>
            <span class="muted">
              {cls.name} · Level {c.level}
            </span>
          </div>
          <Bar value={c.xp} max={need} color="#8be05c" class="thin" />
          <div class="row-between muted small">
            <span>
              {fmt(c.xp)} / {fmt(need)} XP
            </span>
            <span class={big ? 'next-up big' : 'next-up'}>{nextUp}</span>
          </div>
        </div>
      </div>
      <div class={`hp-row ${inRoom ? 'quiet' : ''}`}>
        <Bar value={run.hp} max={stats.maxHp} color="#e5484d" class="tall" ghost />
        <span class="hp-text">
          {Math.ceil(run.hp)} / {stats.maxHp}
          {run.ward > 0 && <span style={css({ color: '#9ff7e6' })}> +{Math.ceil(run.ward)}</span>}
        </span>
      </div>
      <div class="chips">
        {BONUS_STATS.map((stat) => (
          <div class="chip" key={stat} tabIndex={0} {...tipProps(STAT_INFO[stat].name, detail[stat])}>
            <Sprite name={stat} size={20} />
            <b>{statText(stat, values[stat])}</b>
            <span>{STAT_INFO[stat].name}</span>
          </div>
        ))}
      </div>
      <BuildForecastStrip />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Build tab: stat points and skills                                   */
/* ------------------------------------------------------------------ */

/**
 * The stat bars show how the build is balanced: each stat's share of the
 * whole, counted in what a stat point buys of it so the four share one unit
 * (a fixed scale per stat filled up within the first tower). The middle mark
 * is an even share, so a balanced build lines up on it and a lopsided one
 * stands out; a bar is full at twice an even share. The bright end of each
 * bar is what the points spent on it bought.
 */
interface StatBars {
  /** Every stat's worth in points, added up. */
  total: number;
  /** How much of each stat the spent points bought. */
  fromPoints: Record<StatId, number>;
}

/** An even share of the build fills this much of a bar. */
const EVEN_FILL = 0.5;

function statValue(stats: HeroStats, stat: StatId): number {
  return stat === 'health' ? stats.maxHp : stats[stat];
}

function statBars(): StatBars {
  const c = hero(game);
  const stats = heroStatsNow();
  const bare = heroStats({ ...c, points: { health: 0, armor: 0, power: 0, speed: 0 } }, ruleHere(game));
  const total = STAT_IDS.reduce((sum, s) => sum + statValue(stats, s) / POINT_VALUE[s], 0);
  const fromPoints = {} as Record<StatId, number>;
  for (const s of STAT_IDS) fromPoints[s] = Math.max(0, Math.min(statValue(stats, s), statValue(stats, s) - statValue(bare, s)));
  return { total, fromPoints };
}

/** A stat's share of the build, 0..1. */
function shareOf(stat: StatId, value: number, bars: StatBars): number {
  return bars.total > 0 ? value / POINT_VALUE[stat] / bars.total : 0;
}

/** A stat's bar: its share of the build against the even mark, the part points bought at the bright end. */
function StatBar({ stat, value, bars }: { stat: StatId; value: number; bars: StatBars }) {
  const color = STAT_INFO[stat].color;
  const fill = (v: number) => Math.max(0, Math.min(1, (shareOf(stat, v, bars) * STAT_IDS.length * EVEN_FILL)));
  const all = fill(value);
  const mine = Math.min(all, fill(bars.fromPoints[stat]));
  return (
    <div class="bar thin stat-bar" aria-hidden="true">
      <div class="bar-fill bar-base" style={css({ transform: `scaleX(${all})`, background: color })} />
      <div class="bar-fill" style={css({ transform: `translateX(${(all - mine) * 100}%) scaleX(${mine})`, background: color })} />
    </div>
  );
}

/** What the bar shows, in words. */
function shareText(stat: StatId, value: number, bars: StatBars, spent: number): string {
  const pct = Math.round(shareOf(stat, value, bars) * 100);
  const even = Math.round(100 / STAT_IDS.length);
  const mine = spent > 0 ? ' The bright end is what your points bought.' : '';
  return `The bar is its share of your build, counting each stat in what a point buys of it: ${pct}%. The mark is an even share (${even}%).${mine}`;
}

/** What armor does against small, usual and big hits, in numbers. */
function armorText(armor: number): string {
  const at = (size: number) => `${Math.round(blockShare(armor, size) * 100)}%`;
  const usual = hitHere(game);
  return `${armor} armor blocks ${at(usual)} of a usual hit for the floor, ${at(usual / 2)} of a bite half that size and ${at(usual * 2)} of a slam twice as big.`;
}

function speedText(stats: HeroStats): string {
  const faster = Math.round((stats.tempo - 1) * 100);
  const skills = faster > 0 ? `skills come back ${faster}% faster than at your class's base speed` : faster < 0 ? `skills come back ${-faster}% slower than at your class's base speed` : "skills come back at your class's usual pace";
  return `${stats.speed.toFixed(2)} hits per second; ${skills}.`;
}

function StatRow({ stat, height, bars }: { stat: StatId; height: number; bars: StatBars }) {
  const c = hero(game);
  const stats = heroStatsNow();
  const info = STAT_INFO[stat];
  const value = statValue(stats, stat);
  const spare = unspentPoints(c);
  const per = stat === 'speed' ? POINT_VALUE[stat].toFixed(2) : String(POINT_VALUE[stat]);
  const hint = stat === 'armor' ? armorText(stats.armor) : stat === 'speed' ? speedText(stats) : info.hint;
  // The Ziggurat's scales: the heaviest stat counts more, the lightest less.
  const scales = ruleHere(game) === 'weighing' ? weighedStats(c.points) : null;
  const weighed = scales?.heavy === stat ? 1 : scales?.light.includes(stat) ? -1 : 0;
  return (
    <div class="stat-row" style={css({ minHeight: height })}>
      <Sprite name={stat} size={32} />
      <div class="stat-mid" {...tipProps(info.name, `${hint} Each point adds ${per}. ${shareText(stat, value, bars, c.points[stat])}`)}>
        <div class="row-between baseline">
          <span class="fs17">
            {info.name}
            {c.points[stat] > 0 && <span class="spent"> +{c.points[stat]} {c.points[stat] === 1 ? 'pt' : 'pts'}</span>}
            {weighed !== 0 && <span class={`weighed ${weighed > 0 ? 'up' : 'down'}`} {...tipProps(TOWER_RULES.weighing.name, TOWER_RULES.weighing.text)}> {weighed > 0 ? '+' : '−'}{Math.round(WEIGH * 100)}%</span>}
          </span>
          <span class="stat-value">{statText(stat, value)}</span>
        </div>
        <StatBar stat={stat} value={value} bars={bars} />
      </div>
      <button type="button" class="btn sq" disabled={c.points[stat] <= 0} onClick={() => act(() => allocate(game, stat, -1))} aria-label={`Take a point back from ${info.name}`}>
        −
      </button>
      <button type="button" class={`btn sq primary ${spare > 0 ? 'gain' : ''}`} disabled={spare <= 0} onClick={() => act(() => allocate(game, stat, 1))} aria-label={`Add a point to ${info.name} (+${per})`}>
        {spare > 0 ? `+${per}` : '+'}
      </button>
    </div>
  );
}

function BuildTab() {
  const c = hero(game);
  const spare = unspentPoints(c);
  const rows = SKILL_ROWS[c.classId];
  const shown = SKILLS[ui.selectedSkill ?? ''] && c.skills.includes(ui.selectedSkill!) ? SKILLS[ui.selectedSkill!] : SKILLS[c.skills[0]];
  // A tall panel describes every skill in use; otherwise only the selected one.
  const room = spareHeight('build');
  const lines = c.skills.length;
  const listAll = room >= SKILL_LIST_COST + (lines - 5) * SKILL_LINE_COST;
  const left = room - (listAll ? SKILL_LIST_COST + (lines - 5) * SKILL_LINE_COST : 0);
  const rowGrow = share(listAll ? left : left * 0.6, STAT_IDS.length, listAll ? 16 : 20);
  const rowHeight = 42 + rowGrow;
  const tileSize = 56 + (listAll ? 0 : share(left - rowGrow * STAT_IDS.length, 1, 24));
  const lineGrow = listAll ? share(left - rowGrow * STAT_IDS.length, lines, 14) : 0;
  const waiting = unchosenRows(c).length;
  const bars = statBars();
  return (
    <div class="tab-body spread">
      <section class="block">
        <div class="row-between">
          <h2>Stats</h2>
          {spare > 0 ? (
            <span class="points">
              {spare} {spare === 1 ? 'point' : 'points'} to spend
            </span>
          ) : (
            <span class="muted fs14">{POINTS_PER_LEVEL === 1 ? 'A point' : `${POINTS_PER_LEVEL} points`} every level · move them freely</span>
          )}
        </div>
        {STAT_IDS.map((stat) => (
          <StatRow key={stat} stat={stat} height={rowHeight} bars={bars} />
        ))}
      </section>

      <section class="block">
        <div class="row-between">
          <h2>{skillsTitle(c.classId)}</h2>
          {waiting > 0 ? (
            <button type="button" class="points link" onClick={() => act(() => focusRow(unchosenRows(c)[0]))}>
              {waiting === 1 ? 'A skill to choose' : `${waiting} skills to choose`} in the tree
            </button>
          ) : (
            <span class="muted fs14">One from each row of the skill tree</span>
          )}
        </div>
        <div class="skill-pick" style={css({ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` })}>
          {rows.map((row, i) => {
            const id = chosenIn(c, i);
            const open = c.level >= row.level;
            if (!id) {
              return (
                <div key={i} class={`pick ${open ? 'waiting' : 'locked'}`}>
                  <button
                    type="button"
                    class="tile empty skill"
                    style={css({ height: tileSize })}
                    aria-label={open ? `Choose ${row.skills.map((s) => SKILLS[s].name).join(' or ')} in the skill tree` : `Opens at level ${row.level}`}
                    onClick={() => act(() => focusRow(i))}
                    {...tipProps(open ? 'Choose a skill' : `Level ${row.level}`, `${row.skills.map((s) => SKILLS[s].name).join(' or ')}. ${open ? 'Pick one in the skill tree.' : `This row of the skill tree opens at level ${row.level}.`}`)}
                  >
                    <Sprite name={open ? 'star' : 'lock'} size={Math.round(tileSize * (open ? 0.4 : 0.72))} />
                  </button>
                  {!listAll && <span class="pick-tag">{open ? 'Choose' : `Level ${row.level}`}</span>}
                </div>
              );
            }
            return (
              <div key={i} class={`pick on ${shown.id === id ? 'shown' : ''}`}>
                <SkillTile id={id} size={tileSize} selected={shown.id === id} onClick={() => act(() => { ui.selectedSkill = id; })} />
                {!listAll && <span class="pick-tag">{row.role}</span>}
              </div>
            );
          })}
        </div>
        {listAll ? (
          <div class="skill-list">
            {c.skills.map((id) => (
              <div key={id} class="skill-line on" style={css({ minHeight: 43 + lineGrow })}>
                <div class="row-between baseline">
                  <span class="pix13">{SKILLS[id].name}</span>
                  <span class="fs14">{rows.find((r) => r.skills.includes(id))!.role}</span>
                </div>
                <div class="skill-desc">{skillText(c, id, undefined, hitHere(game))}</div>
              </div>
            ))}
          </div>
        ) : (
          <div class="skill-detail">
            <div class="row-between baseline">
              <span class="pix14 amber">{shown.name}</span>
              {rows[0].skills.includes(shown.id) ? (
                <span class="muted fs14">Your class's own skill</span>
              ) : (
                <button type="button" class="link fs14" onClick={() => act(() => focusRow(rows.findIndex((r) => r.skills.includes(shown.id))))}>
                  See it in the tree
                </button>
              )}
            </div>
            <div class="soft">{skillText(c, shown.id, undefined, hitHere(game))}</div>
          </div>
        )}
      </section>

      <div class="tab-foot">
        <button type="button" class="btn small" onClick={() => go('class')}>
          Change class
        </button>
        {ui.confirmReset ? (
          <>
            <button type="button" class="btn small danger" onClick={resetProgress}>
              Erase everything
            </button>
            <button type="button" class="btn small" onClick={() => act(() => { ui.confirmReset = false; })}>
              Keep
            </button>
          </>
        ) : (
          <button type="button" class="link" onClick={() => act(() => { ui.confirmReset = true; })}>
            Reset all progress
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Items tab: what you wear and the collection to choose from          */
/* ------------------------------------------------------------------ */

function ItemDetail({ item, where }: { item: Item; where: 'worn' | 'owned' }) {
  const c = hero(game);
  const slot = itemSlot(item);
  const usable = canUse(item, c.classId);
  const worn = where === 'owned' && usable ? wornFor(item) : undefined;
  return (
    <div class="item-card" style={css({ borderColor: RARITY_COLOR[item.rarity] })}>
      <div class="row-between baseline">
        <span class="pix15b" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>
          {itemName(item)}
        </span>
        <span class="muted fs14 clip">{gradeText(item)}</span>
      </div>
      <StatLines item={item} against={worn} />
      <EffectLines item={item} against={worn} />
      <div class="row8">
        {where === 'worn' ? (
          <button type="button" class="btn grow" onClick={() => act(() => unequipSlot(game, slot))}>
            Take off
          </button>
        ) : (
          <button type="button" class="btn good grow" disabled={!usable} onClick={() => act(() => equipItem(game, item.id))}>
            {usable ? `Wear as ${SLOT_NAME[slot].toLowerCase()}` : onlyFor(item)}
          </button>
        )}
      </div>
    </div>
  );
}

/** The kinds a class can wear in a slot, in the order they are listed. */
function slotKinds(slot: Slot) {
  const classId = hero(game).classId;
  return Object.values(ITEM_KINDS).filter((k) => k.slot === slot && (k.classId === classId || k.classId === null));
}

function ItemsTab() {
  const c = hero(game);
  const found = ui.selectedItem !== null ? findItem(game, ui.selectedItem) : null;
  const selected = found && found.where !== 'shop' ? found : null;
  const select = (id: number) => act(() => { ui.selectedItem = id; });
  const kinds = SLOTS.flatMap(slotKinds);
  const have = kinds.filter((k) => owned(game, k.id)).length;
  // A tall panel lists what you wear with its stats; otherwise the collection marks what is worn.
  const room = spareHeight('items');
  // First keep a slot big enough for any selected item, so picking one never makes the tab scroll.
  const cardSlot = Math.min(ITEM_CARD_H, ITEM_HINT_H + room);
  const afterCard = room - (cardSlot - ITEM_HINT_H);
  const wornRows = afterCard >= WORN_ROWS_COST;
  const left = afterCard - (wornRows ? WORN_ROWS_COST : 0);
  const rowGrow = share(wornRows ? left : left * 0.8, SLOTS.length, 30);
  const tileHeight = 50 + rowGrow;
  const wornHeight = 52 + share(left - rowGrow * SLOTS.length, SLOTS.length, 10);
  return (
    <div class="tab-body spread">
      {wornRows && (
        <section class="block">
          <div class="offers">
            {SLOTS.map((slot) => {
              const item = c.equipment[slot];
              return (
                <div class="offer" key={slot}>
                  <div class="offer-tile">
                    <ItemTile item={item} where="worn" height={wornHeight} icon={iconFor(wornHeight)} selected={!!item && ui.selectedItem === item.id} onClick={item ? () => select(item.id) : undefined} />
                  </div>
                  <div class="offer-mid">
                    {item ? (
                      <>
                        <div class="offer-name" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>
                          {itemName(item)} <span class="muted">{tierText(item)}</span>
                        </div>
                        <div class="muted fs14 clip">{statSummary(item)}</div>
                      </>
                    ) : (
                      <div class="muted">Nothing worn</div>
                    )}
                  </div>
                  <span class="slot-tag">{SLOT_NAME[slot]}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section class="block">
        <div class="row-between">
          <h2>
            Collection <span class="count">{have} / {kinds.length} kinds</span>
          </h2>
          <span class="muted fs14" {...tipProps('Your collection', COLLECTION_HINT)}>
            Best of each kind
          </span>
        </div>
        <div class="collection">
          {SLOTS.map((slot) => (
            <div class="collection-row" key={slot}>
              <span class="collection-slot">{SLOT_NAME[slot]}</span>
              <div class="collection-kinds">
                {slotKinds(slot).map((kind) => {
                  const item = owned(game, kind.id);
                  if (!item) return <KindTile key={kind.id} kind={kind} height={tileHeight} icon={iconFor(tileHeight)} />;
                  const isWorn = c.equipment[slot]?.base === kind.id;
                  return (
                    <ItemTile
                      key={kind.id}
                      item={item}
                      where={isWorn ? 'worn' : 'owned'}
                      worn={isWorn}
                      height={tileHeight}
                      icon={iconFor(tileHeight)}
                      selected={ui.selectedItem === item.id}
                      onClick={() => select(item.id)}
                      onDblClick={() => act(() => { if (!equipItem(game, item.id)) toast('Your class cannot use that.', 'bad'); })}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div class="grow-foot" style={css({ minHeight: cardSlot })}>
        {selected ? (
          <ItemDetail item={selected.item} where={selected.where as 'worn' | 'owned'} />
        ) : (
          <div class="item-card hint">
            <div class="soft">Every kind gives some stats for a cost to another. Click one to compare it with what you wear; double-click wears it.</div>
            <div class="muted fs14">Shadowed kinds are still to be found.</div>
          </div>
        )}
      </div>
    </div>
  );
}

const COLLECTION_HINT =
  'You keep the best item found of every kind. A find of a kind you have is kept only if it is better: a rarer one, a higher tier, or the same rarity with a bigger quality. Anything else is sold on the spot for gold. Rare and better items have a quality: one of their stats a little bigger.';

/* ------------------------------------------------------------------ */

interface TabInfo {
  id: Tab;
  label: string;
  badge?: string;
  tone?: string;
}

/** The tabs and what their badges say: points to spend, skills to choose in the tree, better items. */
function panelTabs(): TabInfo[] {
  const c = hero(game);
  const spare = unspentPoints(c);
  const upgrades = game.save.collection.filter(isUpgrade).length;
  const waiting = unchosenRows(c).length;
  return [
    { id: 'build', label: 'Build', badge: spare > 0 ? String(spare) : undefined },
    { id: 'tree', label: 'Tree', badge: waiting > 0 ? String(waiting) : undefined },
    { id: 'items', label: 'Items', badge: upgrades > 0 ? String(upgrades) : undefined, tone: 'good' },
  ];
}

export function Panel() {
  // The tabs show the save and the panel's own state, never the climb, so while a
  // climb moves they only redraw when the save, the layout or the UI changed.
  // Their badges come from the save too.
  const inputs = `${changeCount()}|${JSON.stringify(ui.layout)}|${saveShown()}`;
  const shown = useRef<{ inputs: string; tabs: TabInfo[] } | null>(null);
  const same = shown.current?.inputs === inputs;
  const tabs = same ? shown.current!.tabs : panelTabs();
  shown.current = { inputs, tabs };
  return (
    <aside class="panel">
      <HeroHeader />
      <div class="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={ui.tab === t.id} class={ui.tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
            {t.badge && <span class={`badge ${t.tone ?? ''}`}>{t.badge}</span>}
          </button>
        ))}
      </div>
      <Hold hold={same}>
        {ui.tab === 'build' && <BuildTab />}
        {ui.tab === 'tree' && <TreeTab spare={spareHeight('tree')} />}
        {ui.tab === 'items' && <ItemsTab />}
      </Hold>
    </aside>
  );
}
