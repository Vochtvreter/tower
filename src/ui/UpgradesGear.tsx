/**
 * The Upgrades window's Gear page: all three pieces at a glance, one piece with its
 * looks and lines, and the material bag (every material, where it drops, what is held).
 */

import { CLASSES, DROPS, ENEMIES, GEAR_LINES, LOOK_RANKS, MAT_NAME, STAT_INFO, TOWERS, TOWER_MATS, TOWER_ORDER, statText } from '../game/data';
import type { LineDef, MatKind } from '../game/data';
import { buyRank, canPay, hero, lineAt, lookAhead, lookName, lookOf, looksOf as looksOfPiece, matInfo, nextRank, pieceRanks, pieceUpgradesReady, rankProblem, reforge, reforgeMult, reforgeProblem, upgradesReady } from '../game/sim';
import type { Character, EffectId, Piece } from '../game/types';
import { BONUS_STATS, PIECES } from '../game/types';
import { act, game, tipProps, ui, viewUpgrades } from '../store';
import type { BagKind, BagSort, GearTab, UpgradesView } from '../store';
import { fmt } from './common';
import { figureStyle, fitScale, looksOf, pieceStyle } from './gearArt';
import { MAT_IDS, matArt } from './matArt';
import { Sprite } from './sprites';
import { CoinGlyph } from './Upgrades';

/** What the lines' skill effects are called, and their colour. */
const FX_LABEL: Partial<Record<EffectId, string>> = { haste: 'cooldowns', spellPower: 'timed skills', roomWard: 'opening ward' };
const FX_COLOR = '#c9a7ff';
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** What a line gives at a rank: its figure, what it is of, and its colour ("+31", "power"). */
function lineFigure(c: Character, line: LineDef, rank: number): { value: string; label: string; color: string } {
  const at = lineAt(c, line, rank);
  const stat = BONUS_STATS.find((s) => line.stats?.[s] !== undefined);
  if (stat) return { value: `+${statText(stat, at.stats[stat] ?? 0)}`, label: STAT_INFO[stat].name.toLowerCase(), color: STAT_INFO[stat].color };
  const fx = at.fx!;
  return { value: `${fx.id === 'haste' ? '−' : '+'}${pct(fx.value)}`, label: FX_LABEL[fx.id] ?? fx.id, color: FX_COLOR };
}

/** A material's icon at a size, in its tint (dark when not found yet). */
export function MatIcon({ mat, size, dark }: { mat: string; size: number; dark?: boolean }) {
  const art = matArt(mat);
  const filter = dark ? 'brightness(0)' : art.filter;
  return <Sprite name={art.icon} size={size} style={filter ? { filter, opacity: dark ? 0.5 : undefined } : undefined} />;
}

/** The monsters that drop a material. */
function droppedBy(mat: string): string[] {
  return Object.entries(DROPS)
    .filter(([, drops]) => drops.includes(mat))
    .map(([type]) => ENEMIES[type]?.name ?? type);
}

/** A piece's name and its word in a sentence. */
const pieceDef = (c: Character, piece: Piece) => CLASSES[c.classId].pieces[piece];

/** Where a piece stands on the way to its next look. */
function lookProgress(c: Character, piece: Piece) {
  const sum = pieceRanks(c, piece);
  const look = lookOf(c, piece);
  const last = look >= looksOfPiece(c.classId, piece);
  const at = (look + 1) * LOOK_RANKS;
  return {
    sum,
    look,
    last,
    at,
    share: last ? 1 : (sum - look * LOOK_RANKS) / LOOK_RANKS,
    text: last ? `Every look taken · ${sum} ranks` : `${lookName(c.classId, piece, look + 1)} at ${at} ranks · ${sum}/${at}`,
  };
}

/** Buy a line's next rank, and light up the figure for it. */
function buyLine(c: Character, line: LineDef) {
  const next = nextRank(c, line.id);
  if (!next) return;
  const look = lookAhead(c, line);
  const after = lineFigure(c, line, next.rank);
  act(() => {
    if (!buyRank(game, line.id)) return;
    const u = ui.upgrades;
    if (!u) return;
    u.lastBuy = {
      piece: line.piece,
      n: (u.lastBuy?.n ?? 0) + 1,
      text: `${line.name} rank ${next.rank} · ${after.value} ${after.label}`,
      look: look ? `${lookName(c.classId, line.piece, look)} ${pieceDef(c, line.piece).short}` : '',
    };
    delete u.peek[line.piece];
  });
}

/** A line's cost: its material (what can be paid of it / what it takes), the rare a new look takes, and gold. */
function LineCost({ c, line }: { c: Character; line: LineDef }) {
  const next = nextRank(c, line.id);
  if (!next) return <span class="dim fs17">Highest rank</span>;
  const can = canPay(c, next.band, line.role);
  const look = lookAhead(c, line);
  const rare = TOWER_MATS[TOWER_ORDER[next.band - 1]].rare;
  const rareCan = canPay(c, next.band, 'rare');
  return (
    <span class="upg-cost" {...tipProps(MAT_NAME[next.mat], `${fmt(next.n)} ${MAT_NAME[next.mat]} and ${fmt(next.gold)} gold for rank ${next.rank}. You can pay ${fmt(can)}: later towers' materials count one for one, earlier towers' three for one.${look ? ` This rank gives the ${pieceDef(c, line.piece).short} its next look, which also takes a ${MAT_NAME[rare]}.` : ''}`)}>
      <MatIcon mat={next.mat} size={24} />
      <span class={can < next.n ? 'short' : ''}>
        {fmt(can)}/{fmt(next.n)}
      </span>
      {look > 0 && (
        <>
          <MatIcon mat={rare} size={24} />
          <span class={rareCan < 1 ? 'short' : ''}>{fmt(rareCan)}/1</span>
        </>
      )}
      <CoinGlyph />
      <span class={game.save.gold < next.gold ? 'short' : ''}>{fmt(next.gold)}</span>
    </span>
  );
}

function UpgradeButton({ c, line }: { c: Character; line: LineDef }) {
  const problem = rankProblem(game, line.id);
  return (
    <button type="button" class={`upg-btn ${problem ? 'off' : 'amber'}`} disabled={!!problem} onClick={() => buyLine(c, line)} {...tipProps(`Upgrade ${line.name}`, problem ?? 'Raises it one rank, for good.')}>
      Upgrade
    </button>
  );
}

/** The climber as the gear pages show it: what an upgrade just bought lights up on it. */
function GearFigure({ c, looks, k, label, u }: { c: Character; looks: Record<Piece, number>; k: number; label: string; u: UpgradesView }) {
  const last = u.lastBuy;
  return (
    <div class="upg-figwrap" style={{ width: `${104 * k}px`, height: `${124 * k}px` }}>
      <i role="img" aria-label={label} class="upg-idle" style={figureStyle(c.classId, looks, k)} />
      {last && <i key={`f${last.n}`} aria-hidden="true" class="upg-idle upg-flash" style={figureStyle(c.classId, looks, k, last.piece)} />}
      {last && (
        <span key={`p${last.n}`} class="upg-pop" role="status">
          {last.text}
        </span>
      )}
      {last?.look && (
        <span key={`l${last.n}`} class="upg-newlook">
          New look · {last.look}
        </span>
      )}
    </div>
  );
}

const TABS = (c: Character): { id: GearTab; name: string; ready: number; icon: preact.JSX.Element }[] => [
  { id: 'all', name: 'All gear', ready: upgradesReady(game), icon: <i style={pieceStyle(c.classId, 'weapon', lookOf(c, 'weapon'), fitScale(c.classId, 'weapon', 28, 28))} /> },
  ...PIECES.map((p) => ({ id: p as GearTab, name: pieceDef(c, p).name, ready: pieceUpgradesReady(game, p), icon: <i style={pieceStyle(c.classId, p, lookOf(c, p), fitScale(c.classId, p, 28, 28))} /> })),
  { id: 'bag', name: 'Material bag', ready: 0, icon: <MatIcon mat="hide" size={28} /> },
];

export function GearPage({ u }: { u: UpgradesView }) {
  const c = hero(game);
  return (
    <div class="upg-gear">
      <div class="row upg-tabs" role="tablist" aria-label="Gear">
        {TABS(c).map((t) => (
          <button type="button" role="tab" key={t.id} class={`upg-tab ${u.gear === t.id ? 'on' : ''}`} aria-selected={u.gear === t.id} onClick={() => viewUpgrades((v) => (v.gear = t.id))}>
            <span class="upg-ico">
              {t.icon}
              {t.ready > 0 && <i class="upg-dot" aria-hidden="true" />}
            </span>
            <span>{t.name}</span>
            {t.ready > 0 && <span class="sr">{t.ready} upgrades ready</span>}
          </button>
        ))}
      </div>
      {u.gear === 'all' && <AllGear c={c} u={u} />}
      {u.gear === 'bag' && <Bag c={c} u={u} />}
      {u.gear !== 'all' && u.gear !== 'bag' && <OnePiece c={c} u={u} piece={u.gear} />}
    </div>
  );
}

function AllGear({ c, u }: { c: Character; u: UpgradesView }) {
  const looks = looksOf((p) => lookOf(c, p));
  return (
    <div class="upg-all">
      <section class="upg-card upg-flush">
        <div class="upg-stage upg-allstage">
          <span class="upg-lbl soft upg-stagelbl">{c.name}</span>
          <i class="upg-halo small" />
          <GearFigure c={c} looks={looks} k={2} u={u} label={`${c.name}, wearing the gear as upgraded`} />
        </div>
      </section>
      {PIECES.map((piece) => {
        const def = pieceDef(c, piece);
        const prog = lookProgress(c, piece);
        const ready = pieceUpgradesReady(game, piece);
        return (
          <section class="upg-card upg-gap8" key={piece}>
            <div class="row upg-gap12">
              <span class="upg-ico">
                <span class="upg-thumb">
                  <i style={pieceStyle(c.classId, piece, prog.look, fitScale(c.classId, piece, 52, 52))} />
                </span>
                {ready > 0 && <i class="upg-dot" aria-hidden="true" />}
                {ready > 0 && <span class="sr">{ready} upgrades ready</span>}
              </span>
              <span class="upg-col upg-gap3 grow">
                <b class="upg-pix13">{def.name}</b>
                <span class="fs18">
                  <span class="dim">Looks</span> {lookName(c.classId, piece, prog.look)}
                </span>
                <button type="button" class="upg-btn small upg-open" onClick={() => viewUpgrades((v) => (v.gear = piece))}>
                  Open {def.short}
                </button>
              </span>
            </div>
            <div class="row upg-gap8">
              <span class="upg-pbar">
                <i style={{ transform: `scaleX(${prog.share})` }} />
              </span>
              <span class="dim fs15 nowrap">{prog.text}</span>
            </div>
            {GEAR_LINES[c.classId]
              .filter((l) => l.piece === piece)
              .map((line) => {
                const rank = c.ranks[line.id] ?? 0;
                const now = lineFigure(c, line, rank);
                const next = nextRank(c, line.id);
                const then = next ? lineFigure(c, line, next.rank) : null;
                return (
                  <div class="upg-line" key={line.id}>
                    <span class="fs20">
                      {line.name} <span class="dim fs17">· rank {rank}</span>
                    </span>
                    <UpgradeButton c={c} line={line} />
                    <span class="fs17">
                      <span style={{ color: now.color }}>{now.value}</span>
                      {then && (
                        <>
                          {' '}
                          <span class="dim">→</span> <span style={{ color: now.color }}>{then.value}</span>
                        </>
                      )}{' '}
                      {now.label}
                    </span>
                    <LineCost c={c} line={line} />
                  </div>
                );
              })}
          </section>
        );
      })}
    </div>
  );
}

function OnePiece({ c, u, piece }: { c: Character; u: UpgradesView; piece: Piece }) {
  const def = pieceDef(c, piece);
  const prog = lookProgress(c, piece);
  const shown = u.peek[piece] ?? prog.look;
  const all = looksOfPiece(c.classId, piece);
  const big = Math.max(2, Math.floor(fitScale(c.classId, piece, 320, 380)));
  const looks = { ...looksOf((p) => lookOf(c, p)), [piece]: shown };
  const name = (i: number) => lookName(c.classId, piece, i);
  const showing = shown === prog.look ? `Wearing ${name(shown)}` : shown < prog.look ? `Earlier look · ${name(shown)}` : `Preview · ${name(shown)} at ${shown * LOOK_RANKS} ranks`;
  const lines = GEAR_LINES[c.classId].filter((l) => l.piece === piece);
  const here = game.run?.towerId ?? game.save.towerId;
  // The materials this piece's next ranks take, and the gold.
  const mats = [...new Set(lines.map((l) => nextRank(c, l.id)?.mat).filter((m): m is string => !!m))];
  const forged = c.reforged[piece] ?? 0;
  const forgeWhy = reforgeProblem(game, piece);
  const forgeMat = TOWER_MATS[TOWER_ORDER[Math.min(TOWER_ORDER.length, forged + 1) - 1]].boss;
  return (
    <div class="upg-one">
      <section class="upg-card upg-flush">
        <div class="upg-stage grow">
          <span class="upg-lbl soft upg-stagelbl">{def.name}</span>
          <span class={`upg-lbl upg-showing ${shown > prog.look ? 'peek' : ''}`}>{showing}</span>
          <i class="upg-halo" />
          <div class="row upg-onefigs">
            <i role="img" aria-label={`${def.name}, ${name(shown)} look`} style={pieceStyle(c.classId, piece, shown, big)} />
            <GearFigure c={c} looks={looks} k={2} u={u} label={`${c.name} with the ${name(shown)} ${def.short}`} />
          </div>
        </div>
        <div class="upg-col upg-gap8 upg-looksbox">
          <span class="fs20">
            <span class="dim">Looks</span> {name(prog.look)}
          </span>
          <div class="upg-looks">
            {Array.from({ length: all + 1 }, (_, i) => (
              <button type="button" key={i} class={`upg-look ${i === shown ? 'on' : ''} ${i === prog.look ? 'now' : ''} ${i > prog.look ? 'locked' : ''}`} aria-pressed={i === shown} onClick={() => viewUpgrades((v) => (v.peek[piece] = i))}>
                <span class="upg-lk">
                  <i style={{ ...pieceStyle(c.classId, piece, i, fitScale(c.classId, piece, 50, 50)), ...(i > prog.look ? { opacity: 0.45, filter: 'grayscale(.6)' } : {}) }} />
                </span>
                <span class="upg-lknm">{name(i)}</span>
                <em>{i === prog.look ? 'now' : i < prog.look ? 'had' : `${i * LOOK_RANKS}`}</em>
              </button>
            ))}
          </div>
          <div class="row upg-gap8">
            <span class="upg-pbar">
              <i style={{ transform: `scaleX(${prog.share})` }} />
            </span>
            <span class="dim fs15 nowrap">{prog.text}</span>
          </div>
          <span class="dim fs15">
            Every {LOOK_RANKS} ranks across its lines, the {def.short} takes its next look, in the room too. Pick a look to see it.
          </span>
        </div>
      </section>
      <div class="upg-col upg-gap10 upg-min0">
        <div class="upg-card upg-uses">
          <h2 class="upg-h">Uses</h2>
          {mats.map((m) => {
            const info = matInfo(m);
            return (
              <span key={m} class={`upg-matc ${info?.towerId === here ? 'upg-here' : ''}`}>
                <MatIcon mat={m} size={30} />
                <span class="upg-col upg-min0">
                  <span class="fs19">
                    {fmt(c.mats[m] ?? 0)} <span class="dim fs16">{MAT_NAME[m]}</span>
                  </span>
                  <span class="dim fs14 clip">{droppedBy(m).join(', ')}</span>
                </span>
              </span>
            );
          })}
          <span class="row upg-gap6 fs19 ml-auto">
            <CoinGlyph />
            {fmt(game.save.gold)}
          </span>
        </div>
        {lines.map((line) => {
          const rank = c.ranks[line.id] ?? 0;
          const now = lineFigure(c, line, rank);
          const next = nextRank(c, line.id);
          const then = next ? lineFigure(c, line, next.rank) : null;
          const toLook = prog.last ? 0 : prog.at - prog.sum;
          const from = Math.floor(rank / 10) * 10;
          return (
            <section class="upg-card upg-gap8" key={line.id}>
              <div class="row upg-gap10">
                <b class="upg-pix13">{line.name}</b>
                <span class="dim fs17">
                  rank {rank} · {now.label}
                </span>
                <span class="ml-auto">
                  <UpgradeButton c={c} line={line} />
                </span>
              </div>
              <div class="row upg-gap14">
                <span class="fs24">
                  <span style={{ color: now.color }}>{now.value}</span>
                  {then && (
                    <>
                      {' '}
                      <span class="dim">→</span> <span style={{ color: now.color }}>{then.value}</span>
                    </>
                  )}{' '}
                  <span class="dim fs18">{now.label}</span>
                </span>
                <span class="ml-auto">
                  <LineCost c={c} line={line} />
                </span>
              </div>
              <div class="row upg-gap3">
                {Array.from({ length: 10 }, (_, i) => (
                  <i key={i} class={`upg-pip ${i === rank % 10 ? 'at' : ''}`} style={{ background: i < rank % 10 ? now.color : undefined }} />
                ))}
                <span class="dim fs15 upg-pipwhat">
                  rank {from}–{from + 10}
                  {prog.last ? '' : ` · ${toLook} more across the ${def.short} to look ${name(prog.look + 1)}`}
                </span>
              </div>
            </section>
          );
        })}
        <section class="upg-card upg-reforge">
          <span class="upg-col upg-gap2 grow">
            <b class="upg-pix13">Reforge</b>
            <span class="dim fs16">
              Everything its ranks give ×{reforgeMult(c, piece).toFixed(2)} · {forged} of {TOWER_ORDER.length} done
            </span>
          </span>
          {forged < TOWER_ORDER.length && (
            <span class="upg-cost">
              <MatIcon mat={forgeMat} size={24} />
              <span class={(c.mats[forgeMat] ?? 0) < 1 ? 'short' : ''}>{fmt(c.mats[forgeMat] ?? 0)}/1</span>
            </span>
          )}
          <button
            type="button"
            class={`upg-btn ${forgeWhy ? 'off' : 'amber'}`}
            disabled={!!forgeWhy}
            onClick={() => act(() => void reforge(game, piece))}
            {...tipProps('Reforge', `Each reforge makes everything this ${def.short}'s ranks give bigger, once for each tower, for its boss's drop. ${forgeWhy ?? `The next takes a ${MAT_NAME[forgeMat]}.`}`)}
          >
            Reforge
          </button>
        </section>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- the material bag */

const RARITY: Record<'common' | 'rare' | 'boss', [name: string, color: string]> = { common: ['Common', '#b9b3d9'], rare: ['Rare', '#c9a7ff'], boss: ['Boss', '#ffb84a'] };
const rarityOf = (kind: MatKind): 'common' | 'rare' | 'boss' => (kind === 'rare' || kind === 'boss' ? kind : 'common');
const PER_PAGE = 11;

function Bag({ c, u }: { c: Character; u: UpgradesView }) {
  const b = u.bag;
  const roles = new Set(GEAR_LINES[c.classId].map((l) => l.role));
  const all = MAT_IDS.map((id) => {
    const info = matInfo(id)!;
    const towerId = info.towerId;
    const rarity = rarityOf(info.kind);
    const held = c.mats[id] ?? 0;
    const reached = (game.save.towers[towerId]?.best ?? 0) > 0 || game.save.towers[towerId]?.cleared === true;
    // Rares and boss drops pay for looks and reforges; a common pays for the lines of its role.
    const used = rarity !== 'common' || (Object.keys(TOWER_MATS[towerId]) as MatKind[]).some((k) => TOWER_MATS[towerId][k] === id && roles.has(k as never));
    return { id, name: MAT_NAME[id], towerId, tower: TOWERS[towerId].name, rarity, held, found: held > 0 || reached, used, by: droppedBy(id).join(', ') };
  });
  const q = b.q.trim().toLowerCase();
  let list = all.filter((m) => (!q || m.name.toLowerCase().includes(q) || m.by.toLowerCase().includes(q)) && (b.tower === 'all' || m.towerId === b.tower) && (b.kind === 'all' || m.rarity === b.kind) && (!b.used || m.used) && (!b.held || m.held > 0));
  const byName = (x: { name: string }, y: { name: string }) => x.name.localeCompare(y.name);
  list = [...list].sort(b.sort === 'name' ? byName : b.sort === 'held' ? (x, y) => y.held - x.held || byName(x, y) : (x, y) => TOWER_ORDER.indexOf(x.towerId) - TOWER_ORDER.indexOf(y.towerId));
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(b.page, pages - 1);
  const rows = list.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const set = (change: Partial<UpgradesView['bag']>) => viewUpgrades((v) => Object.assign(v.bag, change, { page: 0 }));
  return (
    <div class="upg-bag">
      <aside class="upg-card upg-gap8" aria-label="Filter materials">
        <label class="upg-lbl soft" for="upg-bagq">
          Search
        </label>
        <input id="upg-bagq" type="search" class="upg-search" placeholder="Material or monster" value={b.q} onInput={(e) => set({ q: (e.currentTarget as HTMLInputElement).value })} />
        <span class="upg-lbl soft upg-mt4">Drops in</span>
        <div class="upg-col upg-gap2">
          {[['all', 'All towers', all.length] as const, ...TOWER_ORDER.map((t) => [t, TOWERS[t].name, all.filter((m) => m.towerId === t).length] as const)].map(([id, label, n]) => (
            <button type="button" key={id} class={`upg-fopt ${b.tower === id ? 'on' : ''}`} aria-pressed={b.tower === id} onClick={() => set({ tower: id })}>
              {label}
              <span>{n}</span>
            </button>
          ))}
        </div>
        <span class="upg-lbl soft upg-mt4">Rarity</span>
        <div class="row">
          {(
            [
              ['all', 'All'],
              ['common', 'Common'],
              ['rare', 'Rare'],
              ['boss', 'Boss'],
            ] as [BagKind, string][]
          ).map(([id, label]) => (
            <button type="button" key={id} class={`upg-seg ${b.kind === id ? 'on' : ''}`} aria-pressed={b.kind === id} onClick={() => set({ kind: id })}>
              {label}
            </button>
          ))}
        </div>
        <span class="upg-lbl soft upg-mt4">Show only</span>
        <div class="row wrap">
          <button type="button" class={`upg-seg ${b.used ? 'on' : ''}`} aria-pressed={b.used} onClick={() => set({ used: !b.used })}>
            Used by my gear
          </button>
          <button type="button" class={`upg-seg ${b.held ? 'on' : ''}`} aria-pressed={b.held} onClick={() => set({ held: !b.held })}>
            Held
          </button>
        </div>
        <button type="button" class="upg-btn upg-clear" onClick={() => set({ q: '', tower: 'all', kind: 'all', used: false, held: false })}>
          Clear filters
        </button>
      </aside>
      <section class="upg-card upg-gap6 upg-min0">
        <div class="row upg-gap10">
          <h2 class="upg-h">Material bag</h2>
          <span class="dim fs16">
            {list.length} of {all.length} materials
          </span>
          <span class="row ml-auto" role="group" aria-label="Sort by">
            <span class="dim fs15 upg-mr8">Sort</span>
            {(
              [
                ['tower', 'Tower'],
                ['name', 'Name'],
                ['held', 'Held'],
              ] as [BagSort, string][]
            ).map(([id, label]) => (
              <button type="button" key={id} class={`upg-seg ${b.sort === id ? 'on' : ''}`} aria-pressed={b.sort === id} onClick={() => viewUpgrades((v) => (v.bag.sort = id))}>
                {label}
              </button>
            ))}
          </span>
        </div>
        <div role="table" aria-label="Materials" class="upg-btab">
          <div role="row" class="upg-bhead">
            <span role="columnheader">Material</span>
            <span role="columnheader">Dropped by</span>
            <span role="columnheader">Rarity</span>
            <span role="columnheader">Tower</span>
            <span role="columnheader">Held</span>
          </div>
          {rows.map((m) => (
            <div role="row" key={m.id} class={`upg-brow ${m.found ? '' : 'lost'}`}>
              <span role="cell" class="row upg-gap8 upg-min0">
                <MatIcon mat={m.id} size={26} dark={!m.found} />
                <span class="clip">
                  {m.name} {!m.found && <span class="dim fs14">not found yet</span>}
                </span>
              </span>
              <span role="cell" class="clip">
                {m.by}
              </span>
              <span role="cell">
                <span class="upg-rarity" style={{ color: RARITY[m.rarity][1], borderColor: RARITY[m.rarity][1] }}>
                  {RARITY[m.rarity][0]}
                </span>
              </span>
              <span role="cell" class="dim">
                {m.tower}
              </span>
              <span role="cell" class={m.found && m.held ? '' : 'dim'}>
                {m.found ? fmt(m.held) : '—'}
              </span>
            </div>
          ))}
        </div>
        {list.length === 0 && <span class="dim fs17 upg-empty">No material matches these filters.</span>}
        <div class="row upg-gap10 upg-pager">
          <span class="dim fs16">{list.length ? `${page * PER_PAGE + 1}–${Math.min(list.length, page * PER_PAGE + PER_PAGE)} of ${list.length}` : '0 of 0'}</span>
          <button type="button" class={`upg-btn ${page > 0 ? '' : 'off'}`} disabled={page <= 0} onClick={() => viewUpgrades((v) => (v.bag.page = Math.max(0, page - 1)))}>
            Previous
          </button>
          <button type="button" class={`upg-btn ${page < pages - 1 ? '' : 'off'}`} disabled={page >= pages - 1} onClick={() => viewUpgrades((v) => (v.bag.page = Math.min(pages - 1, page + 1)))}>
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
