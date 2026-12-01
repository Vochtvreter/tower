import { BACKPACK_SIZE, CLASSES, CROOKED_SPIRE, POINT_VALUE, RARITY_COLOR, SKILLS, SLOT_NAME, SLOT_UNLOCKS, STAT_INFO, blockShare, classSkills, skillSlots, xpToNext } from '../game/data';
import { allocate, canUse, equipItem, findItem, hero, heroStats, itemName, itemSlot, itemStats, sellItem, sellValue, toggleSkill, unequipSlot, unspentPoints, upgradeCost, upgradeItem } from '../game/sim';
import type { Item, StatId } from '../game/types';
import { SLOTS, STAT_IDS } from '../game/types';
import { act, enterTower, game, go, resetProgress, ui } from '../store';
import { Bar, Hud, ItemTile, SkillTile, fmt } from './common';
import { Sprite } from './sprites';
import { css } from './css';

function statText(stat: StatId, value: number): string {
  return stat === 'speed' ? value.toFixed(2) : String(Math.round(value));
}

function StatRow({ stat }: { stat: StatId }) {
  const c = hero(game);
  const stats = heroStats(c);
  const info = STAT_INFO[stat];
  const value = stat === 'health' ? stats.maxHp : stats[stat];
  const scale: Record<StatId, number> = { health: 900, armor: 180, power: 130, speed: 2.4 };
  const hint = stat === 'armor' ? `Blocks ${Math.round(blockShare(stats.armor) * 100)}% of every hit` : info.hint;
  const spare = unspentPoints(c);
  return (
    <div class="stat-row">
      <Sprite name={stat} size={36} />
      <div class="stat-mid">
        <div class="row-between baseline">
          <span class="fs17">
            {info.name}
            {c.points[stat] > 0 && <span class="spent"> +{c.points[stat]}</span>}
          </span>
          <span class="muted fs14">{hint}</span>
        </div>
        <Bar value={value} max={scale[stat]} color={info.color} class="mid" />
      </div>
      <span class="stat-value">{statText(stat, value)}</span>
      <button type="button" class="btn sq" disabled={c.points[stat] <= 0} onClick={() => act(() => allocate(game, stat, -1))} aria-label={`Take a point back from ${info.name}`}>
        -
      </button>
      <button type="button" class="btn sq primary" disabled={spare <= 0} onClick={() => act(() => allocate(game, stat, 1))} aria-label={`Add a point to ${info.name} (+${POINT_VALUE[stat]})`}>
        +
      </button>
    </div>
  );
}

function ItemCard({ item, equipped }: { item: Item; equipped: boolean }) {
  const c = hero(game);
  const slot = itemSlot(item);
  const worn = c.equipment[slot];
  const usable = canUse(item, c.classId);
  const mine = itemStats(item);
  const theirs = !equipped && worn ? itemStats(worn) : {};
  const cost = upgradeCost(item);
  const owner = usable ? SLOT_NAME[slot] : `${SLOT_NAME[slot]} · ${c.classId === 'knight' ? 'Spellwright' : 'Knight'} only`;
  return (
    <div class="item-card" style={css({ boxShadow: `0 0 0 3px ${RARITY_COLOR[item.rarity]}` })}>
      <div class="row-between baseline">
        <span class="pix15b" style={css({ color: item.rarity === 'common' ? '#f4efe1' : RARITY_COLOR[item.rarity] })}>{itemName(item)}</span>
        <span class="muted fs14">{owner} · Lv {item.level}</span>
      </div>
      <div class="stack4">
        {STAT_IDS.filter((s) => mine[s] !== undefined || theirs[s] !== undefined).map((s) => {
          const a = mine[s] ?? 0;
          const b = theirs[s] ?? 0;
          const diff = a - b;
          return (
            <div class="row-between fs16" key={s}>
              <span>
                {STAT_INFO[s].name} +{statText(s, a)}
              </span>
              {!equipped && usable && (
                <span class="pix13" style={css({ color: diff > 0 ? '#c9f7a8' : diff < 0 ? '#ff8087' : '#b9b3d9' })}>
                  {diff === 0 ? 'same' : `${diff > 0 ? '+' : '-'}${statText(s, Math.abs(diff))} ${diff > 0 ? 'better' : 'worse'}`}
                </span>
              )}
            </div>
          );
        })}
        {equipped && <div class="muted fs14">Equipped</div>}
      </div>
      <div class="row8">
        {equipped ? (
          <button type="button" class="btn grow" disabled={game.save.backpack.length >= BACKPACK_SIZE} onClick={() => act(() => unequipSlot(game, slot))}>
            Unequip
          </button>
        ) : (
          <>
            <button type="button" class="btn good grow" disabled={!usable} onClick={() => act(() => equipItem(game, item.id))}>
              Equip
            </button>
            <button type="button" class="btn grow" onClick={() => act(() => { sellItem(game, item.id); ui.selectedItem = null; })}>
              Sell +{sellValue(item)}
            </button>
          </>
        )}
        <button type="button" class="btn grow" disabled={game.save.gold < cost} onClick={() => act(() => upgradeItem(game, item.id))} title="Raise this item's level by one">
          Upgrade {fmt(cost)}
        </button>
      </div>
    </div>
  );
}

export function BuildScreen() {
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const stats = heroStats(c);
  const spare = unspentPoints(c);
  const slots = skillSlots(c.level);
  const nextSlot = SLOT_UNLOCKS[slots];
  const skills = classSkills(c.classId);
  const shownSkill = SKILLS[ui.selectedSkill ?? ''] && SKILLS[ui.selectedSkill!].classId === c.classId ? SKILLS[ui.selectedSkill!] : skills[0];
  const selected = ui.selectedItem !== null ? findItem(game, ui.selectedItem) : null;
  const progress = game.save.towers.crooked;
  const need = xpToNext(c.level);
  const pack: (Item | undefined)[] = [...game.save.backpack];
  while (pack.length < BACKPACK_SIZE) pack.push(undefined);
  const climbing = game.run && game.run.phase !== 'dead' && game.run.phase !== 'victory';

  return (
    <div class="screen build">
      <Hud title="Build your climber">
        <button type="button" class="btn small" onClick={() => go('towers')}>Towers</button>
      </Hud>
      <div class="build-body">
        <section class="panel climber">
          <div class="pedestal-stage tall">
            <div class="spot" style={css({ background: `radial-gradient(ellipse at 50% 50%, ${cls.accent}48 0, transparent 68%)` })} />
            <Sprite name={c.classId} size={160} class="bob" label={`${c.name} the ${cls.name}`} />
            <div class="slab a" />
            <div class="slab b" />
          </div>
          <div class="stack6">
            <div class="pix22b">{c.name}</div>
            <div class="muted fs16">
              {cls.name} · Level {c.level}
            </div>
            <Bar value={c.xp} max={need} color="#8be05c" class="thin" />
            <div class="muted small">
              {fmt(c.xp)} / {fmt(need)} XP to level {c.level + 1}
            </div>
          </div>
          <button type="button" class="btn" onClick={() => go('class')}>Change class</button>
          <div class="climber-foot">
            <div class="soft fs15">
              {progress.cleared ? 'The Crooked Spire is cleared.' : progress.best ? `Best climb: floor ${progress.best} of ${CROOKED_SPIRE.floors.length}.` : 'The tower is waiting.'}
              {climbing ? ' The climb is paused while you are here.' : ''}
            </div>
            <button type="button" class="btn primary big" onClick={enterTower}>
              {climbing ? 'Back to the climb' : 'Enter the tower'}
            </button>
            {ui.confirmReset ? (
              <div class="row8">
                <button type="button" class="btn danger grow" onClick={resetProgress}>Erase everything</button>
                <button type="button" class="btn grow" onClick={() => act(() => { ui.confirmReset = false; })}>Keep</button>
              </div>
            ) : (
              <button type="button" class="link" onClick={() => act(() => { ui.confirmReset = true; })}>Reset all progress</button>
            )}
          </div>
        </section>

        <div class="build-mid">
          <section class="panel">
            <div class="row-between center">
              <h2>Stats</h2>
              {spare > 0 ? <span class="points blink">{spare} {spare === 1 ? 'point' : 'points'} to spend</span> : <span class="muted fs14">3 points every level</span>}
            </div>
            {STAT_IDS.map((stat) => (
              <StatRow key={stat} stat={stat} />
            ))}
          </section>

          <section class="panel grow">
            <div class="row-between center">
              <h2>{c.classId === 'knight' ? 'Skills' : 'Spells'}</h2>
              <span class="muted fs14">
                {c.skills.length} of {slots} slots used{nextSlot ? ` · next slot at level ${nextSlot}` : ''}
              </span>
            </div>
            <div class="skills-area">
              <div class="skill-pick">
                {skills.map((skill) => {
                  const locked = skill.unlock > c.level;
                  const on = c.skills.includes(skill.id);
                  return (
                    <div key={skill.id} class={`pick ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}>
                      <SkillTile
                        id={skill.id}
                        size={68}
                        selected={on}
                        onClick={() =>
                          act(() => {
                            if (ui.selectedSkill === skill.id || on) toggleSkill(game, skill.id);
                            else if (!locked && c.skills.length < slots) toggleSkill(game, skill.id);
                            ui.selectedSkill = skill.id;
                          })
                        }
                      />
                      <span class="pick-tag">{locked ? `Lv ${skill.unlock}` : on ? 'In use' : 'Off'}</span>
                    </div>
                  );
                })}
              </div>
              <div class="skill-detail">
                <div class="pix14 amber">{shownSkill.name}</div>
                <div class="soft fs15">{shownSkill.desc}</div>
                {shownSkill.unlock > c.level && <div class="muted fs14">Unlocks at level {shownSkill.unlock}.</div>}
              </div>
            </div>
            <div class="muted fs14">Click a skill to switch it on or off. Skills fire on their own in battle.</div>
          </section>
        </div>

        <section class="panel items">
          <h2>Items</h2>
          <div class="grid4">
            {SLOTS.map((slot) => {
              const item = c.equipment[slot];
              return (
                <div class="slot" key={slot}>
                  <ItemTile item={item} height={64} selected={!!item && ui.selectedItem === item.id} onClick={item ? () => act(() => { ui.selectedItem = item.id; }) : undefined} />
                  <span class="slot-name muted">{SLOT_NAME[slot]}</span>
                </div>
              );
            })}
          </div>
          <div class="row-between center" style={css({ marginTop: 4 })}>
            <span class="label">Backpack</span>
            <span class="muted fs14">
              {game.save.backpack.length} of {BACKPACK_SIZE}
            </span>
          </div>
          <div class="grid5">
            {pack.map((item, i) => (
              <ItemTile key={item ? item.id : `e${i}`} item={item} selected={!!item && ui.selectedItem === item.id} dim={!!item && !canUse(item, c.classId)} onClick={item ? () => act(() => { ui.selectedItem = item.id; }) : undefined} />
            ))}
          </div>
          <div class="items-foot">
            {selected ? (
              <ItemCard item={selected.item} equipped={selected.equipped} />
            ) : (
              <div class="item-card hint">
                <div class="soft fs15">Pick an item to compare, equip, sell or upgrade it. Enemies, elites and chests drop new ones.</div>
                <div class="muted fs14">Health {stats.maxHp} · Armor {stats.armor} · Power {Math.round(stats.power)} · Speed {stats.speed.toFixed(2)}</div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
