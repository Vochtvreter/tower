import { BACKPACK_SIZE, CLASSES, POINT_VALUE, RARITY_COLOR, RARITY_NAME, SKILLS, SLOT_NAME, SLOT_UNLOCKS, STAT_INFO, blockShare, classSkills, skillSlots, statText, xpToNext } from '../game/data';
import {
  allocate,
  buyItem,
  buyPrice,
  canUse,
  equipBest,
  equipItem,
  findItem,
  hero,
  heroStats,
  itemName,
  itemPower,
  itemSlot,
  rerollCost,
  rerollShop,
  sellItem,
  sellValue,
  sellWeaker,
  shopOpen,
  toggleSkill,
  unequipSlot,
  unspentPoints,
  upgradeCost,
  upgradeItem,
  weakerItems,
} from '../game/sim';
import type { BonusStat, Item, StatId } from '../game/types';
import { BONUS_STATS, SLOTS, STAT_IDS } from '../game/types';
import { act, doRetreat, game, go, resetProgress, setTab, tipProps, toast, ui } from '../store';
import type { Tab } from '../store';
import { Bar, Coin, ItemTile, SkillTile, StatLines, fmt, isUpgrade, statSummary, wornFor } from './common';
import { css } from './css';
import { BuildForecastStrip, WearForecast } from './ForecastView';
import { Sprite } from './sprites';

/* ------------------------------------------------------------------ */
/* Always-visible header: who you are and how you are doing            */
/* ------------------------------------------------------------------ */

function HeroHeader() {
  const run = game.run!;
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const stats = heroStats(c);
  const need = xpToNext(c.level);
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
          <Sprite name={c.classId} size={56} label={cls.name} />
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
            <span>Level {c.level + 1} next</span>
          </div>
        </div>
      </div>
      <div class="hp-row">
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

function StatRow({ stat }: { stat: StatId }) {
  const c = hero(game);
  const stats = heroStats(c);
  const info = STAT_INFO[stat];
  const value = stat === 'health' ? stats.maxHp : stats[stat];
  const spare = unspentPoints(c);
  const per = stat === 'speed' ? POINT_VALUE[stat].toFixed(2) : String(POINT_VALUE[stat]);
  const hint = stat === 'armor' ? `Blocks ${Math.round(blockShare(stats.armor) * 100)}% of every hit you take.` : info.hint;
  return (
    <div class="stat-row">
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
      <button type="button" class="btn sq primary" disabled={spare <= 0} onClick={() => act(() => allocate(game, stat, 1))} aria-label={`Add a point to ${info.name} (+${per})`}>
        +
      </button>
    </div>
  );
}

function BuildTab() {
  const c = hero(game);
  const spare = unspentPoints(c);
  const slots = skillSlots(c.level);
  const nextSlot = SLOT_UNLOCKS[slots];
  const skills = classSkills(c.classId);
  const shown = SKILLS[ui.selectedSkill ?? ''] && SKILLS[ui.selectedSkill!].classId === c.classId ? SKILLS[ui.selectedSkill!] : SKILLS[c.skills[0]] ?? skills[0];
  return (
    <div class="tab-body">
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
          <StatRow key={stat} stat={stat} />
        ))}
      </section>

      <section class="block">
        <div class="row-between">
          <h2>{c.classId === 'knight' ? 'Skills' : 'Spells'}</h2>
          <span class="muted fs14">
            Click to switch on or off · {c.skills.length} of {slots} slots{nextSlot ? ` · next at level ${nextSlot}` : ''}
          </span>
        </div>
        <div class="skill-pick">
          {skills.map((skill) => {
            const locked = skill.unlock > c.level;
            const on = c.skills.includes(skill.id);
            return (
              <div key={skill.id} class={`pick ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}>
                <SkillTile
                  id={skill.id}
                  size={64}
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
                <span class="pick-tag">{locked ? `Level ${skill.unlock}` : on ? 'In use' : 'Off'}</span>
              </div>
            );
          })}
        </div>
        <div class="skill-detail">
          <div class="pix14 amber">{shown.name}</div>
          <div class="soft">{shown.desc}</div>
          {shown.unlock > c.level && <div class="muted fs14">Unlocks at level {shown.unlock}.</div>}
        </div>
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

function ItemDetail({ item, where }: { item: Item; where: 'worn' | 'pack' }) {
  const c = hero(game);
  const slot = itemSlot(item);
  const usable = canUse(item, c.classId);
  const worn = where === 'pack' && usable ? wornFor(item) : undefined;
  const cost = upgradeCost(item);
  const power = itemPower(item);
  const delta = worn ? power - itemPower(worn) : 0;
  return (
    <div class="item-card" style={css({ borderColor: RARITY_COLOR[item.rarity] })}>
      <div class="row-between baseline">
        <span class="pix15b" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>
          {itemName(item)}
        </span>
        <span class="muted fs14">
          {RARITY_NAME[item.rarity]} {SLOT_NAME[slot].toLowerCase()} · Lv {item.level}
        </span>
      </div>
      <StatLines item={item} against={worn} />
      <div class="row-between muted fs14">
        <span>
          Item power <b class="soft">{power}</b>
          {delta !== 0 && <span class={`diff ${delta > 0 ? 'up' : 'down'}`}> {delta > 0 ? '+' : '−'}{Math.abs(delta)}</span>}
        </span>
        {where === 'pack' && usable ? (
          <WearForecast item={item} compact />
        ) : (
          <span>{where === 'worn' ? 'Equipped' : `${c.classId === 'knight' ? 'Spellwright' : 'Knight'} only`}</span>
        )}
      </div>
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
          disabled={game.save.gold < cost}
          onClick={() => act(() => upgradeItem(game, item.id))}
          {...tipProps('Upgrade', `Raise this item to level ${item.level + 1}. All of its stats grow.`)}
        >
          Upgrade <Coin size={14} />
          {fmt(cost)}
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
  const weaker = weakerItems(game);
  const weakerGold = weaker.reduce((n, i) => n + sellValue(i), 0);
  const upgrades = game.save.backpack.filter(isUpgrade).length;
  const select = (id: number) => act(() => { ui.selectedItem = id; });
  return (
    <div class="tab-body">
      <section class="block">
        <div class="grid4">
          {SLOTS.map((slot) => {
            const item = c.equipment[slot];
            return (
              <div class="slot" key={slot}>
                <ItemTile item={item} where="worn" height={46} icon={34} selected={!!item && ui.selectedItem === item.id} onClick={item ? () => select(item.id) : undefined} />
                <span class="slot-name">{SLOT_NAME[slot]}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section class="block">
        <div class="row-between">
          <h2>
            Backpack <span class="count">{game.save.backpack.length} / {BACKPACK_SIZE}</span>
          </h2>
          <div class="row8">
            <button
              type="button"
              class="btn small good"
              disabled={upgrades === 0}
              onClick={() =>
                act(() => {
                  const n = equipBest(game);
                  toast(n ? `Equipped ${n} better ${n === 1 ? 'item' : 'items'}.` : 'You already wear your best items.');
                })
              }
              {...tipProps('Equip best', 'Put on the strongest item you carry for every slot, by item power.')}
            >
              Equip best
            </button>
            <button
              type="button"
              class="btn small"
              disabled={weaker.length === 0}
              onClick={() =>
                act(() => {
                  const n = weaker.length;
                  const gold = sellWeaker(game);
                  ui.selectedItem = null;
                  toast(`Sold ${n} ${n === 1 ? 'item' : 'items'} for ${gold} gold.`);
                })
              }
              {...tipProps('Sell weaker items', 'Sell everything in the backpack that is for the other class or no stronger than what you wear.')}
            >
              Sell weaker <Coin size={14} />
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
              height={42}
              icon={32}
              selected={!!item && ui.selectedItem === item.id}
              onClick={item ? () => select(item.id) : undefined}
              onDblClick={item ? () => act(() => { if (!equipItem(game, item.id)) toast('Your class cannot use that.', 'bad'); }) : undefined}
            />
          ))}
        </div>
      </section>

      <div class="grow-foot">
        {selected ? (
          <ItemDetail item={selected.item} where={selected.where as 'worn' | 'pack'} />
        ) : (
          <div class="item-card hint">
            <div class="soft">Hover an item to see its stats. Click it to equip, sell or upgrade it; double-click equips straight away.</div>
            <div class="muted fs14">A green arrow marks items with more item power. The forecast shows what an item really does to your climb.</div>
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
  const weaker = weakerItems(game);
  const weakerGold = weaker.reduce((n, i) => n + sellValue(i), 0);
  return (
    <div class="tab-body">
      <div class={`shop-banner ${open ? 'open' : 'closed'}`}>
        <div>
          <div class="pix14">{open ? 'The gate shop is open' : 'Closed while you climb'}</div>
          <div class="fs14">{open ? 'Buy before you set off. New stock arrives after every climb.' : 'It reopens when you are back at the gate.'}</div>
        </div>
        {!open && (
          <button type="button" class="btn small" onClick={doRetreat} {...tipProps('Retreat', 'Walk back to the gate now. You still get the gold reward for the floor you reached.')}>
            Retreat
          </button>
        )}
      </div>

      <div class="offers">
        {game.save.shop.length === 0 && <div class="muted offer-empty">Sold out. New stock arrives after your next climb, or reroll below.</div>}
        {game.save.shop.map((item) => {
          const price = buyPrice(item);
          const cant = !open ? 'The shop is closed while you climb.' : game.save.gold < price ? 'Not enough gold.' : full ? 'Your backpack is full.' : '';
          return (
            <div class="offer" key={item.id}>
              <div class="offer-tile">
                <ItemTile item={item} where="shop" height={48} icon={34} />
              </div>
              <div class="offer-mid">
                <div class="offer-name" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>
                  {itemName(item)} <span class="muted">Lv {item.level}</span>
                </div>
                <div class="muted fs14 clip">{statSummary(item)}</div>
              </div>
              <button
                type="button"
                class={`btn buy ${cant ? '' : 'primary'}`}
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
                <Coin size={14} />
                {fmt(price)}
              </button>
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
              const gold = sellWeaker(game);
              toast(`Sold ${n} ${n === 1 ? 'item' : 'items'} for ${gold} gold.`);
            })
          }
          {...tipProps('Sell weaker items', 'Sell everything in the backpack that is for the other class or no stronger than what you wear.')}
        >
          Sell weaker items <Coin size={14} />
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
  const tabs: { id: Tab; label: string; badge?: string; tone?: string }[] = [
    { id: 'build', label: 'Build', badge: spare > 0 ? String(spare) : undefined },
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
      {ui.tab === 'items' && <ItemsTab />}
      {ui.tab === 'shop' && <ShopTab />}
    </aside>
  );
}
