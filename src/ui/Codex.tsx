/**
 * The Codex (docs/specs/menu.md): a window of things to read, filled from the game's own tables (`src/codex.ts`).
 * The Bestiary (a tower's monsters, each with its numbers on a floor, what it is like, its moon move and drops),
 * the Handbook (what each stat does and where the climber's comes from, and the rules of a fight), the Towers
 * and the Materials. A monster shows once the climber has climbed to where it roams.
 */

import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { AWAY_GRACE_MINUTES, AWAY_SHARE, BEHIND_PAY, ELITE_COMMONS, ELITE_GOLD, ELITE_POWER, ELITE_XP, ENEMY_FURY, FURY_GRACE, FURY_MAX, MAT_NAME, MAX_CRIT, PACK_FROM, STAT_INFO, TAINT_DEPTH, TOWERS, TOWER_MATS, TOWER_RULES, weightOf, VENOM_TIME, eliteHp, floorDepth, hitSize, rarityOf, ruleText, blockShare, statText as figureText } from '../game/data';
import { awayWindow, boonOf, droppersOf, hero, heroStats, huntShown, moonRisen, shownAmount, shownPart } from '../game/sim';
import type { Character, HeroStats } from '../game/types';
import { codexTowers, dropLines, dwellers, everyText, figuresAt, kindIn, met, metCount, moonMoveOf, nameIn, seen, traitsOf } from '../codex';
import type { DropKind, Dweller } from '../codex';
import { CODEX_NAME, CODEX_TABS, changeCount, closeCodex, codexMonster, codexTower, dockTo, game, heroStatsNow, tipProps, ui, viewCodex } from '../store';
import type { CodexView } from '../store';
import { fmt } from './common';
import { dmgText, hpText, lens } from './lens';
import { matArt } from './matArt';
import { BackChip, CodexIcon } from './Dock';
import { Keep } from './Hold';
import { Sprite } from './Sprite';
import { iconOf } from './sprites';


function Mat({ mat, size = 28 }: { mat: string; size?: number }) {
  const art = matArt(mat);
  return <Sprite name={art.icon} size={size} style={art.filter ? { filter: art.filter } : undefined} />;
}

/** A monster's figure, or its shadow while it is not met. */
function Figure({ type, size, known, boss }: { type: string; size: number; known: boolean; boss?: boolean }) {
  return <Sprite name={boss && size < 96 ? iconOf(type) : type} size={size} class={known ? '' : 'cx-shade'} />;
}

function Meter({ share, red }: { share: number; red?: boolean }) {
  const n = Math.max(0, Math.min(5, Math.round(share * 5)));
  return (
    <span class="cx-meter" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} class={i < n ? (red ? 'r' : 'f') : ''} />
      ))}
    </span>
  );
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/* ------------------------------------------------------------------ */
/* Bestiary                                                             */
/* ------------------------------------------------------------------ */

function Entry({ v, c }: { v: CodexView; c: Character }) {
  const tower = TOWERS[v.tower];
  const all = dwellers(v.tower);
  const d = all.find((x) => x.type === v.monster) ?? all[0];
  const upright = ui.layout.portrait && !ui.layout.side;
  const size = upright ? 80 : ui.layout.side ? 96 : 128;
  if (!met(c, v.tower, d))
    return (
      <div class="cx-entry">
        <div class="cx-top">
          <div class="cx-fig">
            <Figure type={d.type} size={size} known={false} boss={d.boss} />
          </div>
          <div>
            <h3>? ? ?</h3>
            <p>Not met yet. {d.boss ? `It waits on floor ${d.from} of ${tower.name}.` : `It roams ${tower.name} from floor ${d.from}.`}</p>
          </div>
        </div>
        {/* What it carries is no secret (the Gear page prices it and Materials lists it): every tester looked for a boss's drop here first (menu test round 2). */}
        <div class="cx-box">
          <div class="cx-lbl">Drops</div>
          <div class="cx-drops">
            {dropLines(c, v.tower, d.from, d.type).map((dr) => (
              <div key={dr.mat} class={`cx-drop rar-${rarityOf(dr.mat)}`}>
                <Mat mat={dr.mat} />
                <div>
                  <b>{MAT_NAME[dr.mat]}</b>
                  <em>{dr.kind === 'boss' ? `Every kill · ${PAYS.boss}` : dr.kind === 'rare' ? `Rare · ${PAYS.rare}` : PAYS.common}</em>
                </div>
                <u>{fmt(dr.held)} held</u>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  const top = tower.floors.length;
  const lo = d.boss ? top : d.from;
  const hi = d.boss ? top : Math.max(d.from, top - 1);
  const floor = Math.max(lo, Math.min(hi, v.floor));
  const f = figuresAt(c, v.tower, floor, d.type);
  // The bars set it against the others it shares the floor's tower with.
  const others = all.filter((x) => !x.boss).map((x) => figuresAt(c, v.tower, floor, x.type));
  const most = (k: 'hp' | 'hit' | 'armor') => Math.max(1, ...others.map((o) => o[k]), f[k]);
  const traits = traitsOf(d.type);
  const move = moonMoveOf(v.tower, d.type);
  const drops = dropLines(c, v.tower, floor, d.type);
  return (
    <div class="cx-entry">
      <div class="cx-top">
        <div class="cx-fig">
          <Figure type={d.type} size={size} known />
        </div>
        <div>
          <h3>{nameIn(v.tower, d.type)}</h3>
          <p>{traits.slice(0, 2).map((t) => t.text).join(' ')}</p>
          <div class="cx-chips">
            {traits.map((t) => (
              <span key={t.tag} class={`cx-chip ${t.tone}`} {...tipProps(t.tag, t.text)}>
                {t.tag}
              </span>
            ))}
            {tower.rule && (
              <span class="cx-chip teal" {...tipProps(TOWER_RULES[tower.rule].name, ruleText(tower.rule, c.classId))}>
                Tower rule: {TOWER_RULES[tower.rule].name}
              </span>
            )}
          </div>
        </div>
      </div>
      <div class="cx-box">
        <div class="cx-lbl cx-numhead">
          <span {...tipProps('Its numbers', 'Its usual health, hit and armor on this floor. Each one you meet rolls a little over or under them, and an elite has more.')}>Its numbers</span>
          <span class="cx-step">
            <button type="button" class="upg-btn sq" aria-label="A floor lower" data-track="codex-floor-down" disabled={floor <= lo} onClick={() => viewCodex((x) => (x.floor = floor - 1))}>
              −
            </button>
            <b>Floor {floor}</b>
            <button type="button" class="upg-btn sq" aria-label="A floor higher" data-track="codex-floor-up" disabled={floor >= hi} onClick={() => viewCodex((x) => (x.floor = floor + 1))}>
              +
            </button>
          </span>
        </div>
        <div class="cx-stats">
          <div class="cx-stat">
            <span>
              <Sprite name="health" size={16} />
              {dmgText(f.hp)}
            </span>
            <Meter share={f.hp / most('hp')} />
            <em>health</em>
          </div>
          <div class="cx-stat">
            <span>
              <Sprite name="power" size={16} />
              {hpText(f.hit)}
            </span>
            <Meter share={f.hit / most('hit')} red />
            <em>a hit</em>
          </div>
          <div class="cx-stat">
            <span>
              <Sprite name="speed" size={16} />
              {f.interval} s
            </span>
            <Meter share={1 / f.interval / 1.1} />
            <em>between hits</em>
          </div>
          <div class="cx-stat">
            <span>
              <Sprite name="armor" size={16} />
              {fmt(shownAmount(f.armor, lens().power))}
            </span>
            <Meter share={f.armor / most('armor')} />
            <em>armor</em>
          </div>
        </div>
        <p class="cx-dim">
          Your armor blocks {pct(f.blocked)} of its hit. {f.armor > 0 ? `Its armor blocks ${pct(f.blocks)} of yours.` : 'It blocks none of yours.'}
        </p>
      </div>
      {move && (
        <div class="cx-box">
          <div class="cx-lbl cx-red">Under the Blood Moon · {move.name}</div>
          <p>{move.text}</p>
        </div>
      )}
      <div class="cx-box">
        <div class="cx-lbl">Drops on floor {floor}</div>
        <div class="cx-drops">
          {drops.map((dr) => (
            <div key={dr.mat} class={`cx-drop rar-${rarityOf(dr.mat)}`}>
              <Mat mat={dr.mat} />
              <div>
                <b>{MAT_NAME[dr.mat]}</b>
                <em>
                  {dr.kind === 'boss' ? 'Every kill' : dr.kind === 'rare' && dr.pity ? `Rare · at the latest every ${dr.pity} kills (${dr.dry} since the last)` : everyText(dr.every)}
                  {` · ${PAYS[dr.kind]}`}
                </em>
              </div>
              <u>{fmt(dr.held)} held</u>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Bestiary({ v }: { v: CodexView }) {
  const c = hero(game);
  const tower = TOWERS[v.tower];
  const all = dwellers(v.tower);
  const upright = ui.layout.portrait && !ui.layout.side;
  const size = upright ? 44 : ui.layout.side ? 40 : 96;
  return (
    <div class="cx-best">
      <nav class="cx-towers" aria-label="Towers">
        {codexTowers(c).map((id) => {
          const t = TOWERS[id];
          const open = seen(c, id);
          return (
            <button type="button" key={id} class={`cx-tw ${id === v.tower ? 'on' : ''} ${t.moon ? 'cx-blood' : ''} ${open ? '' : 'lock'}`} aria-current={id === v.tower ? 'true' : undefined} data-track={`codex-tower-${id}`} onClick={() => codexTower(id)}>
              <i>{t.numeral}</i>
              <span>{t.name.replace(/^The /, '')}</span>
              <em>{open ? `${metCount(c, id)}/${dwellers(id).length}` : '?'}</em>
            </button>
          );
        })}
      </nav>
      <div class="cx-mid">
        <div class="cx-lbl">
          Tower {tower.numeral} · {tower.name}
        </div>
        {tower.rule && (
          <div class="cx-rule">
            <b>{TOWER_RULES[tower.rule].name}</b>
            {ruleText(tower.rule, c.classId)}
          </div>
        )}
        <div class="cx-mons">
          {all.map((d: Dweller) => {
            const known = met(c, v.tower, d);
            return (
              <button type="button" key={d.type} class={`cx-mon ${d.type === v.monster ? 'on' : ''} ${d.boss ? 'boss' : ''} ${known ? '' : 'un'}`} aria-pressed={d.type === v.monster} data-track="codex-monster" onClick={() => codexMonster(d.type)}>
                <Figure type={d.type} size={size} known={known} boss={d.boss} />
                <b>{known ? nameIn(v.tower, d.type) : '? ? ?'}</b>
                <em>{d.boss ? `Boss · floor ${d.from}` : `From floor ${d.from}`}</em>
              </button>
            );
          })}
        </div>
      </div>
      <Entry v={v} c={c} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Handbook                                                             */
/* ------------------------------------------------------------------ */

type BookStat = keyof typeof STAT_INFO;
const BOOK_STATS: BookStat[] = ['health', 'armor', 'power', 'speed', 'crit', 'regen', 'wisdom', 'luck'];

function statValue(c: Character, s: HeroStats, id: BookStat): number {
  if (id === 'health') return s.maxHp;
  if (id === 'wisdom' || id === 'luck') return boonOf(c, id);
  return s[id];
}

/**
 * A stat or a part of one in words. What `heroStats` gives for health, armor and regen is what the fights count, and
 * so is the difference between two climbers' (a part): only plain power still needs the climber's factor (`shown.ts`).
 */
function statText(id: BookStat, raw: number): string {
  if (id === 'wisdom' || id === 'luck') return `+${Math.round(raw * 1000) / 10}%`;
  const n = id === 'power' ? shownPart(id, raw, lens()) : raw;
  // Written as the panel and the Character page write it: 7.3 armor there was 7 here.
  return Math.abs(n) < 1000 ? figureText(id, n) : fmt(Math.round(n));
}

/** Where a stat comes from, a part at a time: the climber bare, then with its gear, its stones and potions, and its points. */
function sources(c: Character, id: BookStat): { name: string; n: number }[] {
  if (id === 'wisdom' || id === 'luck') return [];
  const rule = TOWERS[c.towerId]?.rule;
  const zero = Object.fromEntries(Object.keys(c.points).map((k) => [k, 0])) as Character['points'];
  const noPoints: Character = { ...c, points: zero };
  const noCharms: Character = { ...noPoints, penta: undefined, alchemy: undefined };
  const bare: Character = { ...noCharms, ranks: {} };
  const at = (x: Character) => statValue(x, heroStats(x, rule), id);
  const [a, b, d, e] = [at(bare), at(noCharms), at(noPoints), at(c)];
  return [
    { name: `Level ${c.level}`, n: a },
    { name: 'Gear', n: b - a },
    { name: 'Stones and potions', n: d - b },
    { name: e - d < 0 ? "This tower's Weighing" : 'Stat points', n: e - d },
  ].filter((p, i) => i < 2 || Math.abs(p.n) > 1e-9);
}

/** A line about the climber's own number, for the stats where one says more than the hint. */
function ownLine(c: Character, s: HeroStats, id: BookStat): string | null {
  const tower = TOWERS[c.towerId];
  const floor = Math.max(1, c.towers[c.towerId]?.best ?? 1);
  if (id === 'armor' && tower) {
    const size = hitSize(floorDepth(tower, floor));
    return `On floor ${floor} of ${tower.name} you block ${pct(blockShare(weightOf(s), size))} of a usual hit and ${pct(blockShare(weightOf(s), size * 2))} of one twice that size. Armor is weighed against the size of the hit: the bigger the blow, the smaller the share it stops, and hits grow with every floor.`;
  }
  if (id === 'speed') return s.tempo >= 2 ? `Your skills come back ${s.tempo.toFixed(1)} times as fast for it.` : Math.round((s.tempo - 1) * 100) > 0 ? `Your skills come back ${Math.round((s.tempo - 1) * 100)}% faster for it.` : "Your skills come back at your class's usual pace.";
  if (id === 'crit') return s.critOver > 0 ? `The chance stops at ${MAX_CRIT}%. What you have past it makes each crit ${Math.round(s.critOver * 100)}% of a hit bigger.` : `The chance stops at ${MAX_CRIT}%; crit past that makes each crit bigger.`;
  if (id === 'health') return 'Enemies hit harder the longer a fight lasts, which is the one thing health cannot fix.';
  return null;
}

/** The rules of a fight and of the towers, in the game's own numbers. */
function rules(c: Character): { name: string; tone: 'bad' | 'good' | 'plain'; text: string }[] {
  const hours = awayWindow(game.save);
  return [
    { name: 'Fury', tone: 'bad', text: `After ${FURY_GRACE} seconds of a fight the enemy hits ${Math.round(ENEMY_FURY * 100)}% harder every second, up to ${FURY_MAX} times as hard. Killing faster is a defense.` },
    { name: 'Venom', tone: 'bad', text: `Some bites leave a poison that keeps hurting for ${VENOM_TIME} seconds. A bite you dodge, or that your ward or shield stops whole, leaves none.` },
    { name: 'Elites', tone: 'bad', text: `An elite has about ${eliteHp(floorDepth(TOWERS[c.towerId], 1)).toFixed(1)} times the health and ${ELITE_POWER} times the hit of its kind. It pays ${ELITE_XP} times the experience, ${ELITE_GOLD} times the gold and ${ELITE_COMMONS} of its material.` },
    { name: 'Bosses', tone: 'plain', text: 'The top floor holds the tower\'s boss. It always drops its own material, which raises a piece of gear to its next tier with two finds from the tower\'s chests.' },
    huntShown(c) && { name: 'The tainted', tone: 'plain' as const, text: `On a hunt in a cleared tower some monsters come up tainted: they fight and pay as one ${TAINT_DEPTH} floors deeper and carry trophies for the Hunt.` },
    moonRisen(c) && { name: 'Moon-touched', tone: 'bad' as const, text: `In a blood tower every monster has a move of its own, and from floor ${PACK_FROM} they may come as a pack that strikes all at once.` },
    { name: 'A tower left behind', tone: 'plain', text: `Once you have cleared a tower and a later one stands open, kills there pay at most ${pct(BEHIND_PAY)} of what the later towers pay. Its materials drop as before.` },
    { name: 'Time away', tone: 'good', text: `Your climber keeps climbing while you are away. After ${AWAY_GRACE_MINUTES} minutes alone it earns ${pct(AWAY_SHARE)} of what it earns with you there, for ${Math.round(hours.full / 3600)} hours, then less, and nothing from ${Math.round(hours.cap / 3600)} hours on. Each tower cleared adds to those hours.` },
    ...codexTowers(c).filter((t) => seen(c, t) && TOWERS[t].rule && !TOWERS[t].moon).map((t) => ({ name: `${TOWERS[t].name}: ${TOWER_RULES[TOWERS[t].rule!].name}`, tone: 'plain' as const, text: ruleText(TOWERS[t].rule!, c.classId) })),
  ].filter((r) => !!r) as { name: string; tone: 'bad' | 'good' | 'plain'; text: string }[];
}

function Handbook({ v }: { v: CodexView }) {
  const c = hero(game);
  const stats = heroStats(c, TOWERS[c.towerId]?.rule);
  const id = (BOOK_STATS.includes(v.stat as BookStat) ? v.stat : 'health') as BookStat;
  const info = STAT_INFO[id];
  const parts = sources(c, id);
  const total = parts.reduce((n, p) => n + Math.max(0, p.n), 0) || 1;
  const own = ownLine(c, stats, id);
  return (
    <div class="cx-book">
      <div class="cx-seg" role="group" aria-label="Handbook pages">
        <button type="button" class={v.book === 'stats' ? 'on' : ''} aria-pressed={v.book === 'stats'} data-track="codex-book-stats" onClick={() => viewCodex((x) => (x.book = 'stats'))}>
          Your stats
        </button>
        <button type="button" class={v.book === 'effects' ? 'on' : ''} aria-pressed={v.book === 'effects'} data-track="codex-book-rules" onClick={() => viewCodex((x) => (x.book = 'effects'))}>
          Rules of the climb
        </button>
      </div>
      {v.book === 'stats' ? (
        <div class="cx-two">
          <div class="cx-list">
            {BOOK_STATS.map((s) => (
              <button type="button" key={s} class={`cx-srow ${s === id ? 'on' : ''}`} aria-pressed={s === id} data-track={`codex-stat-${s}`} onClick={() => viewCodex((x) => (x.stat = s))}>
                <Sprite name={s} size={20} />
                <b>{STAT_INFO[s].name}</b>
                <u>{statText(s, statValue(c, stats, s))}</u>
                <em>{STAT_INFO[s].hint.split('. ')[0].replace(/\.$/, '')}.</em>
              </button>
            ))}
          </div>
          <div class="cx-det">
            <div class="cx-box">
              <div class="cx-lbl cx-amber">{info.name} · what it does</div>
              <p>{info.hint}</p>
              {own && <p class="cx-dim">{own}</p>}
            </div>
            {parts.length > 0 && (
              <div class="cx-box">
                <div class="cx-lbl">
                  Where your {statText(id, statValue(c, stats, id))} comes from
                </div>
                <div class="cx-from">
                  {parts.map((p) => (
                    <>
                      <span key={p.name}>{p.name}</span>
                      <span class="cx-bar">
                        <i style={{ width: `${Math.max(0, (p.n / total) * 100)}%`, background: p.name === 'Stat points' ? 'var(--green)' : undefined }} />
                      </span>
                      <u>{statText(id, p.n)}</u>
                    </>
                  ))}
                </div>
              </div>
            )}
            {(id === 'wisdom' || id === 'luck') && (
              <div class="cx-box">
                <div class="cx-lbl">How it grows</div>
                <p>It counts the share of all your points placed in it. Each point adds less than the one before, and past a third of your points it adds nothing more.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div class="cx-rules">
          {rules(c).map((r) => (
            <div key={r.name} class="cx-fxi">
              <b class={r.tone}>{r.name}</b>
              {r.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Towers and materials                                                 */
/* ------------------------------------------------------------------ */

/** Bring the climber's own tower into view when a long list first shows. */
function toHere(el: HTMLElement | null) {
  if (el && !el.dataset.shown) {
    el.dataset.shown = '1';
    el.scrollIntoView({ block: 'nearest' });
  }
}

/** True once `frames` frames have been drawn since this first showed. */
function useTurn(frames: number): boolean {
  const [left, wait] = useState(frames);
  useEffect(() => {
    if (left > 0) wait(left - 1);
  }, [left]);
  return left <= 0;
}

/**
 * A tower in words, with its monsters. Their figures come in its `turn`, a card a frame, so the page stands at once:
 * all fifty in one go held it still, for a second and more on a slow phone.
 */
function LoreCard({ id, turn }: { id: string; turn: number }) {
  const drawn = useTurn(turn);
  const c = hero(game);
  const t = TOWERS[id];
  const p = c.towers[id];
  const open = seen(c, id);
  return (
    <div ref={id === c.towerId ? toHere : undefined} class={`cx-card ${t.moon ? 'cx-blood' : ''} ${open ? '' : 'lock'}`}>
      <h3>
        <i>{t.numeral}</i>
        {t.name}
      </h3>
      <p>{open ? t.blurb : 'Not reached yet.'}</p>
      {open && t.rule && (
        <p class="cx-dim">
          <b class="cx-teal">{TOWER_RULES[t.rule].name}.</b> {ruleText(t.rule, c.classId)}
        </p>
      )}
      {open && (
        <div class="cx-cardfoot">
          <span class="cx-lbl">{p?.cleared ? 'Cleared' : `Best floor ${p?.best ?? 0} of ${t.floors.length}`}</span>
          <span class="cx-who">
            {dwellers(id).map((d) => (
              <button type="button" key={d.type} class="cx-mini" aria-label={met(c, id, d) ? nameIn(id, d.type) : 'Not met yet'} data-track="codex-tower-monster" onClick={() => codexMonster(d.type, id)}>
                {drawn && <Figure type={d.type} size={32} known={met(c, id, d)} boss={d.boss} />}
              </button>
            ))}
          </span>
        </div>
      )}
    </div>
  );
}

function TowersPage() {
  const c = hero(game);
  const ids = codexTowers(c);
  // The climber's own tower first, which the page opens on, then its neighbours outward.
  const from = ids.indexOf(c.towerId);
  const turns = [...ids].sort((a, b) => Math.abs(ids.indexOf(a) - from) - Math.abs(ids.indexOf(b) - from));
  return (
    <div class="cx-cards">
      {ids.map((id) => (
        <LoreCard key={id} id={id} turn={turns.indexOf(id) + 1} />
      ))}
    </div>
  );
}

const KIND_WORD: Record<DropKind, string> = { common: 'Common', rare: 'Rare', boss: 'Boss drop', chest: 'Chest find' };
/** What each kind of material pays for on the Gear page. */
const PAYS: Record<DropKind, string> = { common: "pays this tower's gear ranks", rare: "pays a gear line's last rank here", boss: 'raises a gear piece a tier', chest: "raises a gear piece a tier with the boss's drop" };

function MaterialsPage() {
  const c = hero(game);
  return (
    <div class="cx-mats">
      {codexTowers(c).map((id) => {
        const t = TOWERS[id];
        const open = seen(c, id);
        const mats = [...new Set(Object.values(TOWER_MATS[id]))];
        return (
          <div key={id} ref={id === c.towerId ? toHere : undefined} class={`cx-matgroup ${t.moon ? 'cx-blood' : ''}`}>
            <h3>
              <i>{t.numeral}</i>
              {t.name}
            </h3>
            <div class="cx-matrows">
              {mats.map((m) => {
                const kind = kindIn(id, m);
                const known = open || (c.mats[m] ?? 0) > 0;
                const from = droppersOf(m);
                const source = kind === 'chest' ? 'only in its treasure chests' : from.map((x) => (dwellers(id).some((d) => d.type === x && !met(c, id, d)) ? '?\u00a0?\u00a0?' : nameIn(id, x))).join(', ');
                return (
                  <button type="button" key={m} class={`cx-drop rar-${rarityOf(m)} ${known ? '' : 'un'}`} disabled={!known || !from.length} data-track="codex-material" onClick={() => from[0] && codexMonster(from[0], id)}>
                    <span class={known ? '' : 'cx-shade'}>
                      <Mat mat={m} />
                    </span>
                    <div>
                      <b>{known ? MAT_NAME[m] : '? ? ?'}</b>
                      <em>{known ? `${KIND_WORD[kind]} · ${PAYS[kind]} · ${source}` : 'Not found yet'}</em>
                    </div>
                    <u>{fmt(c.mats[m] ?? 0)} held</u>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The Codex window. Escape closes it. */
export function Codex() {
  const v = ui.codex;
  const open = !!v;
  useLayoutEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !ui.settingsOpen && !ui.notice) closeCodex();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  if (!v) return null;
  const c = hero(game);
  const lore = v.tab === 'towers';
  const counted = v.tab === 'bestiary' || v.tab === 'materials';
  return (
    <section class="cx" role="dialog" aria-modal="true" aria-label="Codex">
      <header class="upg-head cx-head">
        <h1>{lore ? 'Towers' : 'Codex'}</h1>
        {lore ? (
          // Tower lore stands behind the dock's Towers tab, beside the towers themselves.
          <nav class="cx-tabs" aria-label="Towers pages">
            <button type="button" class="cx-tab" data-track="towers-map" onClick={() => dockTo('towers')}>
              <CodexIcon tab="towers" size={26} />
              <b>Travel</b>
            </button>
            <button type="button" class="cx-tab on" aria-current="page">
              <CodexIcon tab="handbook" size={26} />
              <b>Lore</b>
            </button>
          </nav>
        ) : (
          <nav class="cx-tabs" aria-label="Codex pages">
            {CODEX_TABS.map((t) => (
              <button type="button" key={t} class={`cx-tab ${v.tab === t ? 'on' : ''}`} aria-current={v.tab === t ? 'page' : undefined} data-track={`codex-${t}`} onClick={() => viewCodex((x) => (x.tab = t))}>
                <CodexIcon tab={t} size={26} />
                <b>{CODEX_NAME[t]}</b>
              </button>
            ))}
          </nav>
        )}
        <span class="cx-gap" />
        <BackChip />
      </header>
      {/* The climb goes on behind the window and nothing of it shows here (Tower lore alone is nine thousand nodes):
          the pages follow the climber's stats and progress, and where they are counted its materials. */}
      <Keep deps={[changeCount(), ui.layout, heroStatsNow(), huntShown(c), JSON.stringify([c.towers, counted && [c.mats, c.dry]])]}>
        <div class="cx-body">
          {v.tab === 'bestiary' && <Bestiary v={v} />}
          {v.tab === 'handbook' && <Handbook v={v} />}
          {v.tab === 'towers' && <TowersPage />}
          {v.tab === 'materials' && <MaterialsPage />}
        </div>
      </Keep>
    </section>
  );
}
