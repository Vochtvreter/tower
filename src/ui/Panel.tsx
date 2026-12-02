import { BACKPACK_SIZE, MAX_PLUS, PLUS_STEP, CLASSES, POINTS_PER_LEVEL, POINT_VALUE, RARITY_COLOR, RARITY_NAME, SHOP_SIZE, SKILLS, SKILL_POINT_EVERY, SLOT_NAME, SLOT_UNLOCKS, STAT_INFO, blockShare, classSkills, skillSlots, statText, xpToNext } from '../game/data';
import {
  allocate,
  buyItem,
  buyPrice,
  cancelOrder,
  canUse,
  equipItem,
  findItem,
  hero,
  heroStats,
  itemName,
  itemSlot,
  orderFor,
  orderItem,
  rerollCost,
  rerollShop,
  sellItem,
  sellValue,
  sellOutclassed,
  shopOpen,
  skillChoices,
  skillKnown,
  skillText,
  toggleSkill,
  unspentSkillPoints,
  unequipSlot,
  unspentPoints,
  upgradeCost,
  upgradeItem,
  outclassedItems,
  canUpgrade,
  itemEffect,
  outranks,
} from '../game/sim';
import type { BonusStat, Item, StatId } from '../game/types';
import { BONUS_STATS, SLOTS, STAT_IDS } from '../game/types';
import { act, doRetreat, game, go, resetProgress, setTab, tipProps, toast, ui } from '../store';
import type { Tab } from '../store';
import { Bar, Coin, EffectLines, ItemTile, SkillTile, StatLines, fmt, isUpgrade, statSummary, tierText, versus, wornFor } from './common';
import { css } from './css';
import { BuildForecastStrip } from './ForecastView';
import { Sprite } from './sprites';
import { TreeTab, treeReady } from './TreeTab';

/* ------------------------------------------------------------------ */
/* Using the height of a tall panel                                    */
/* ------------------------------------------------------------------ */

/**
 * A panel taller than the minimum layout has height to spare. Each tab spends
 * it in two ways: first on showing more (every skill's description, worn items
 * with their stats, shop offers compared with what you wear) once there is
 * enough for that, and then on roomier rows and tiles, up to a cap.
 *
 * SLACK is the height a tab leaves unused in the minimum layout, and the COST
 * of the extra detail is how much taller it makes the tab. Both are measured
 * from the rendered tabs, in design pixels.
 */
const SLACK = { build: 4, tree: 10, items: 26, shop: 2 };
const SKILL_LIST_COST = 162;
/** Each skill the tree adds to the list, and the extra height of two rows of skill tiles. */
const SKILL_LINE_COST = 45;
const TWO_ROWS_COST = 26;
const WORN_ROWS_COST = 183;
const SHOP_COMPARE_COST = 120;
/** The hint under the backpack, and the tallest card a selected item can need there. */
const ITEM_HINT_H = 91;
const ITEM_CARD_H = 188;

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
  const stats = heroStats(c);
  const need = xpToNext(c.level);
  // While the room is on screen the health over the climber is the one to read, so this bar steps back.
  const inRoom = ui.camera === 'room' && run.phase !== 'gate';
  // Name what the next level brings, so the bar is a reason to keep climbing.
  const nextLevel = c.level + 1;
  const nextSkill = classSkills(c.classId).find((s) => s.unlock === nextLevel);
  const nextUp = nextSkill
    ? `Level ${nextLevel} unlocks ${nextSkill.name}`
    : SLOT_UNLOCKS.includes(nextLevel)
      ? `Level ${nextLevel} opens a skill slot`
      : nextLevel % SKILL_POINT_EVERY === 0
        ? `Level ${nextLevel}: a skill point`
        : `Level ${nextLevel}: +${POINTS_PER_LEVEL} stat points`;
  const big = !!nextSkill || nextLevel % SKILL_POINT_EVERY === 0;
  const values: Record<BonusStat, number> = { health: stats.maxHp, armor: stats.armor, power: stats.power, speed: stats.speed, crit: stats.crit, regen: stats.regen };
  const detail: Record<BonusStat, string> = {
    health: `${stats.maxHp} health. ${STAT_INFO.health.hint}`,
    armor: `${stats.armor} armor blocks ${Math.round(blockShare(stats.armor) * 100)}% of every hit.`,
    power: `Each hit deals about ${Math.round(stats.power)} damage before the enemy's armor.`,
    speed: `${stats.speed.toFixed(2)} hits per second.`,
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

const STAT_SCALE: Record<StatId, number> = { health: 1000, armor: 200, power: 150, speed: 2.4 };

function StatRow({ stat, height }: { stat: StatId; height: number }) {
  const c = hero(game);
  const stats = heroStats(c);
  const info = STAT_INFO[stat];
  const value = stat === 'health' ? stats.maxHp : stats[stat];
  const spare = unspentPoints(c);
  const per = stat === 'speed' ? POINT_VALUE[stat].toFixed(2) : String(POINT_VALUE[stat]);
  const hint = stat === 'armor' ? `Blocks ${Math.round(blockShare(stats.armor) * 100)}% of every hit you take.` : info.hint;
  return (
    <div class="stat-row" style={css({ minHeight: height })}>
      <Sprite name={stat} size={32} />
      <div class="stat-mid" {...tipProps(info.name, `${hint} Each point adds ${per}.`)}>
        <div class="row-between baseline">
          <span class="fs17">
            {info.name}
            {c.points[stat] > 0 && <span class="spent"> +{c.points[stat]} pts</span>}
          </span>
          <span class="stat-value">{statText(stat, value)}</span>
        </div>
        <Bar value={value} max={STAT_SCALE[stat]} color={info.color} class="thin" />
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
  const slots = skillSlots(c.level);
  const nextSlot = SLOT_UNLOCKS[slots];
  // The level skills, then any the skill tree has unlocked.
  const skills = skillChoices(c).map((id) => SKILLS[id]);
  const shown = SKILLS[ui.selectedSkill ?? ''] && skills.includes(SKILLS[ui.selectedSkill!]) ? SKILLS[ui.selectedSkill!] : SKILLS[c.skills[0]] ?? skills[0];
  // Up to six skills fit on a row. Once the tree adds more they take two rows of smaller tiles, without the tags.
  const twoRows = skills.length > 6;
  const perRow = twoRows ? Math.ceil(skills.length / 2) : Math.max(5, skills.length);
  // A tall panel lists every skill's description; otherwise only the selected one is described.
  const room = spareHeight('build') - (twoRows ? TWO_ROWS_COST : 0);
  const listAll = room >= SKILL_LIST_COST + (skills.length - 5) * SKILL_LINE_COST;
  const left = room - (listAll ? SKILL_LIST_COST + (skills.length - 5) * SKILL_LINE_COST : 0);
  const rowGrow = share(listAll ? left : left * 0.6, STAT_IDS.length, listAll ? 16 : 20);
  const rowHeight = 42 + rowGrow;
  const tileSize = (twoRows ? 42 : 64) + (listAll ? 0 : share(left - rowGrow * STAT_IDS.length, 1, twoRows ? 12 : 28));
  const lineGrow = listAll ? share(left - rowGrow * STAT_IDS.length, skills.length, 14) : 0;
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
            <span class="muted fs14">3 points every level · move them freely</span>
          )}
        </div>
        {STAT_IDS.map((stat) => (
          <StatRow key={stat} stat={stat} height={rowHeight} />
        ))}
      </section>

      <section class="block">
        <div class="row-between">
          <h2>{c.classId === 'knight' ? 'Skills' : 'Spells'}</h2>
          <span class="muted fs14">
            Click to switch on or off · {c.skills.length} of {slots} slots{nextSlot ? ` · next at level ${nextSlot}` : ''}
          </span>
        </div>
        <div class={`skill-pick ${twoRows ? 'tight' : ''}`} style={css({ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` })}>
          {skills.map((skill) => {
            const locked = !skillKnown(c, skill.id);
            const on = c.skills.includes(skill.id);
            return (
              <div key={skill.id} class={`pick ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}>
                <SkillTile
                  id={skill.id}
                  size={tileSize}
                  selected={on}
                  onClick={() =>
                    act(() => {
                      ui.selectedSkill = skill.id;
                      if (locked) return;
                      if (on) toggleSkill(game, skill.id);
                      else if (!toggleSkill(game, skill.id)) toast('All skill slots are in use. Switch one off first.', 'bad');
                    })
                  }
                />
                {!listAll && !twoRows && <span class="pick-tag">{locked ? `Level ${skill.unlock}` : on ? 'In use' : 'Off'}</span>}
              </div>
            );
          })}
        </div>
        {listAll ? (
          <div class="skill-list">
            {skills.map((skill) => {
              const locked = !skillKnown(c, skill.id);
              const on = c.skills.includes(skill.id);
              return (
                <div key={skill.id} class={`skill-line ${on ? 'on' : ''} ${locked ? 'locked' : ''}`} style={css({ minHeight: 43 + lineGrow })}>
                  <div class="row-between baseline">
                    <span class="pix13">{skill.name}</span>
                    <span class="fs14">{locked ? `Unlocks at level ${skill.unlock}` : on ? 'In use' : 'Off'}</span>
                  </div>
                  <div class="skill-desc">{locked ? skill.desc : skillText(c, skill.id)}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <div class="skill-detail">
            <div class="row-between baseline">
              <span class="pix14 amber">{shown.name}</span>
              {twoRows && <span class="muted fs14">{!skillKnown(c, shown.id) ? `Level ${shown.unlock}` : c.skills.includes(shown.id) ? 'In use' : 'Off'}</span>}
            </div>
            <div class="soft">{skillKnown(c, shown.id) ? skillText(c, shown.id) : shown.desc}</div>
            {!skillKnown(c, shown.id) && <div class="muted fs14">Unlocks at level {shown.unlock}.</div>}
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
/* Items tab: what you wear, what you carry                            */
/* ------------------------------------------------------------------ */

/** What the bulk-sell button gets rid of. */
const SELL_HINT = 'Sell everything in the backpack that is for the other class, a smaller version of the kind you wear, or weaker gear from an earlier tower. Other kinds from this tower are kept: those are yours to choose between.';

function ItemDetail({ item, where }: { item: Item; where: 'worn' | 'pack' }) {
  const c = hero(game);
  const slot = itemSlot(item);
  const usable = canUse(item, c.classId);
  const worn = where === 'pack' && usable ? wornFor(item) : undefined;
  const cost = upgradeCost(item);
  const maxed = !canUpgrade(item);
  return (
    <div class="item-card" style={css({ borderColor: RARITY_COLOR[item.rarity] })}>
      <div class="row-between baseline">
        <span class="pix15b" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>
          {itemName(item)}
        </span>
        <span class="muted fs14">
          {where === 'worn' ? `${RARITY_NAME[item.rarity]} ${SLOT_NAME[slot].toLowerCase()} · ${tierText(item)} · equipped` : `${RARITY_NAME[item.rarity]} · ${tierText(item)} · ${versus(item).charAt(0).toLowerCase() + versus(item).slice(1)}`}
        </span>
      </div>
      <StatLines item={item} against={worn} />
      <EffectLines item={item} against={worn} />
      <div class="row8">
        {where === 'worn' ? (
          <button type="button" class="btn grow" disabled={game.save.backpack.length >= BACKPACK_SIZE} onClick={() => act(() => unequipSlot(game, slot))}>
            Unequip
          </button>
        ) : (
          <>
            <button type="button" class="btn good grow" disabled={!usable} onClick={() => act(() => equipItem(game, item.id))}>
              Equip
            </button>
            <button
              type="button"
              class="btn grow"
              onClick={() =>
                act(() => {
                  const value = sellValue(item);
                  if (sellItem(game, item.id)) {
                    ui.selectedItem = null;
                    toast(`Sold ${itemName(item)} for ${value} gold.`);
                  }
                })
              }
            >
              Sell <Coin size={14} />
              {fmt(sellValue(item))}
            </button>
          </>
        )}
        <button
          type="button"
          class="btn grow"
          disabled={maxed || game.save.gold < cost}
          onClick={() => act(() => upgradeItem(game, item.id))}
          {...tipProps('Upgrade', maxed ? `This item has all ${MAX_PLUS} upgrades.` : `Upgrade ${item.plus + 1} of ${MAX_PLUS}: all of its stats grow by ${Math.round(PLUS_STEP * 100)}% of their starting size. What its kind does stays the same. Upgrades stay with this item.`)}
        >
          {maxed ? (
            'Fully upgraded'
          ) : (
            <>
              Upgrade <Coin size={14} />
              {fmt(cost)}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function ItemsTab() {
  const c = hero(game);
  const found = ui.selectedItem !== null ? findItem(game, ui.selectedItem) : null;
  const selected = found && found.where !== 'shop' ? found : null;
  const pack: (Item | undefined)[] = [...game.save.backpack];
  while (pack.length < BACKPACK_SIZE) pack.push(undefined);
  const weaker = outclassedItems(game);
  const weakerGold = weaker.reduce((n, i) => n + sellValue(i), 0);
  const select = (id: number) => act(() => { ui.selectedItem = id; });
  // A tall panel lists what you wear with its stats; otherwise worn items are bare tiles.
  const room = spareHeight('items');
  // First keep a slot big enough for any selected item, so picking one never makes the tab scroll.
  const cardSlot = Math.min(ITEM_CARD_H, ITEM_HINT_H + room);
  const afterCard = room - (cardSlot - ITEM_HINT_H);
  const wornRows = afterCard >= WORN_ROWS_COST;
  const left = afterCard - (wornRows ? WORN_ROWS_COST : 0);
  const packRows = BACKPACK_SIZE / 6;
  const packGrow = share(wornRows ? left : left * 0.8, packRows, 36);
  const packHeight = 52 + packGrow;
  const wornHeight = wornRows ? 52 + share(left - packGrow * packRows, SLOTS.length, 10) : 54 + share(left - packGrow * packRows, 1, 26);
  return (
    <div class="tab-body spread">
      <section class="block">
        {wornRows ? (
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
                      <div class="muted">Nothing equipped</div>
                    )}
                  </div>
                  <span class="slot-tag">{SLOT_NAME[slot]}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div class="grid4">
            {SLOTS.map((slot) => {
              const item = c.equipment[slot];
              return (
                <div class="slot" key={slot}>
                  <ItemTile item={item} where="worn" height={wornHeight} icon={iconFor(wornHeight)} selected={!!item && ui.selectedItem === item.id} onClick={item ? () => select(item.id) : undefined} />
                  <span class="slot-name">{SLOT_NAME[slot]}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section class="block">
        <div class="row-between">
          <h2>
            Backpack <span class="count">{game.save.backpack.length} / {BACKPACK_SIZE}</span>
          </h2>
          <div class="row8">
            <button
              type="button"
              class="btn small"
              disabled={weaker.length === 0}
              onClick={() =>
                act(() => {
                  const n = weaker.length;
                  const gold = sellOutclassed(game);
                  ui.selectedItem = null;
                  toast(`Sold ${n} ${n === 1 ? 'item' : 'items'} for ${gold} gold.`);
                })
              }
              {...tipProps('Sell outclassed items', SELL_HINT)}
            >
              Sell outclassed <Coin size={14} />
              {fmt(weakerGold)}
            </button>
          </div>
        </div>
        <div class="grid6">
          {pack.map((item, i) => (
            <ItemTile
              key={item ? item.id : `e${i}`}
              item={item}
              where="pack"
              height={packHeight}
              icon={iconFor(packHeight)}
              selected={!!item && ui.selectedItem === item.id}
              onClick={item ? () => select(item.id) : undefined}
              onDblClick={item ? () => act(() => { if (!equipItem(game, item.id)) toast('Your class cannot use that.', 'bad'); }) : undefined}
            />
          ))}
        </div>
      </section>

      <div class="grow-foot" style={css({ minHeight: cardSlot })}>
        {selected ? (
          <ItemDetail item={selected.item} where={selected.where as 'worn' | 'pack'} />
        ) : (
          <div class="item-card hint">
            <div class="soft">Hover an item to see its stats. Click it to equip, sell or upgrade it; double-click equips straight away.</div>
            <div class="muted fs14">A green arrow marks a better version of a kind you wear, or something for an empty slot. Which kind to wear is your call: try them in the planner (Plan, above).</div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shop tab: buy at the gate                                           */
/* ------------------------------------------------------------------ */

function ShopTab() {
  const open = shopOpen(game);
  const full = game.save.backpack.length >= BACKPACK_SIZE;
  const reroll = rerollCost(game);
  const weaker = outclassedItems(game);
  const weakerGold = weaker.reduce((n, i) => n + sellValue(i), 0);
  // A tall panel compares every offer with what you wear; otherwise the rows only get roomier.
  const c = hero(game);
  const room = spareHeight('shop');
  const compare = room >= SHOP_COMPARE_COST + 8;
  const left = room - (compare ? SHOP_COMPARE_COST : 0);
  const gapGrow = share(left * 0.2, SHOP_SIZE - 1, 6);
  const offerGap = 6 + gapGrow;
  const offerHeight = 56 + (compare ? 20 : 0) + share(left - gapGrow * (SHOP_SIZE - 1), SHOP_SIZE, 18);
  return (
    <div class="tab-body">
      <div class={`shop-banner ${open ? 'open' : 'closed'}`}>
        <div>
          <div class="pix14">{open ? 'The gate shop is open' : 'Closed while you climb'}</div>
          <div class="fs14">{open ? 'Buy before you set off. New stock arrives after every climb.' : 'Order now: it is bought when you are back at the gate.'}</div>
        </div>
        {!open && (
          <button type="button" class="btn small" onClick={doRetreat} {...tipProps('Retreat', 'Walk back to the gate now. You still get the gold reward for the floor you reached.')}>
            Retreat
          </button>
        )}
      </div>

      <div class="offers" style={css({ gap: offerGap })}>
        {game.save.shop.length === 0 && <div class="muted offer-empty">Sold out. New stock arrives after your next climb, or reroll below.</div>}
        {game.save.shop.map((item) => {
          const price = buyPrice(item);
          const order = orderFor(game, item.id);
          const cant = !open ? '' : game.save.gold < price ? 'Not enough gold.' : full ? 'Your backpack is full.' : '';
          // Short of gold is the one reason a player can act on, so the button says by how much.
          const short = open && game.save.gold < price;
          const worn = canUse(item, c.classId) ? wornFor(item) : undefined;
          const effect = itemEffect(item);
          return (
            <div class="offer" key={item.id} style={css({ minHeight: offerHeight })}>
              <div class="offer-tile">
                <ItemTile item={item} where="shop" height={48} icon={34} />
              </div>
              <div class="offer-mid">
                <div class="offer-name" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>
                  {itemName(item)} <span class="muted">{tierText(item)}</span>
                  {worn && outranks(item, worn) && <span class="tag-up">Upgrade</span>}
                </div>
                <div class="muted fs14 clip">
                  {statSummary(item)}
                  {effect && ` · ${effect.text}`}
                </div>
                {compare && <div class="muted fs14 clip">{versus(item)}</div>}
              </div>
              <div class="buy-col">
                {!open ? (
                  <button
                    type="button"
                    class={`btn buy ordering ${order ? 'good' : ''}`}
                    aria-pressed={!!order}
                    onClick={() => act(() => (order ? cancelOrder(game, item.id) : orderItem(game, item.id)))}
                    {...tipProps(
                      order ? 'On order' : 'Order',
                      order
                        ? `Bought for ${fmt(price)} gold the moment you are back at the gate${order.equip ? ' and put on' : ''}. Click to cancel.`
                        : `The shop is closed while you climb. Order it and it is bought for ${fmt(price)} gold the moment you are back at the gate, before the shop restocks, if you have the gold and backpack room then.`,
                    )}
                  >
                    <span class="buy-price">
                      <Coin size={14} />
                      {fmt(price)}
                    </span>
                    <span class="order-tag">{order ? 'Ordered' : 'Order'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    class={`btn buy ${cant ? '' : 'primary'} ${short ? 'short' : ''}`}
                    disabled={!!cant}
                    title={cant || undefined}
                    onClick={() =>
                      act(() => {
                        if (buyItem(game, item.id)) {
                          ui.selectedItem = item.id;
                          toast(`Bought ${itemName(item)}. It is in your backpack.`);
                        }
                      })
                    }
                  >
                    <span class="buy-price">
                      <Coin size={14} />
                      {fmt(price)}
                    </span>
                    {short && <span class="need">{fmt(price - game.save.gold)} short</span>}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div class="tab-foot">
        <button
          type="button"
          class="btn small"
          disabled={!open || game.save.gold < reroll}
          onClick={() => act(() => rerollShop(game))}
          {...tipProps('New stock', 'Pay to swap every offer for a fresh one right now.')}
        >
          New stock <Coin size={14} />
          {fmt(reroll)}
        </button>
        <button
          type="button"
          class="btn small"
          disabled={weaker.length === 0}
          onClick={() =>
            act(() => {
              const n = weaker.length;
              const gold = sellOutclassed(game);
              toast(`Sold ${n} ${n === 1 ? 'item' : 'items'} for ${gold} gold.`);
            })
          }
          {...tipProps('Sell outclassed items', SELL_HINT)}
        >
          Sell outclassed items <Coin size={14} />
          {fmt(weakerGold)}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function Panel() {
  const c = hero(game);
  const spare = unspentPoints(c);
  const upgrades = game.save.backpack.filter(isUpgrade).length;
  const open = shopOpen(game);
  const skillPoints = unspentSkillPoints(c);
  const tabs: { id: Tab; label: string; badge?: string; tone?: string }[] = [
    { id: 'build', label: 'Build', badge: spare > 0 ? String(spare) : undefined },
    { id: 'tree', label: 'Tree', badge: skillPoints > 0 ? String(skillPoints) : treeReady(c) ? '+' : undefined, tone: skillPoints > 0 ? undefined : 'good' },
    { id: 'items', label: 'Items', badge: upgrades > 0 ? String(upgrades) : undefined, tone: 'good' },
    { id: 'shop', label: 'Shop', badge: open ? 'Open' : undefined, tone: 'good' },
  ];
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
      {ui.tab === 'build' && <BuildTab />}
      {ui.tab === 'tree' && <TreeTab spare={spareHeight('tree')} />}
      {ui.tab === 'items' && <ItemsTab />}
      {ui.tab === 'shop' && <ShopTab />}
    </aside>
  );
}
