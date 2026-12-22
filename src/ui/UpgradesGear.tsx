/**
 * The Upgrades window's Gear page: a tab for each piece with its tiers (its
 * looks), its lines and raising it to the next tier, and the material bag
 * (every material, where it drops, what is held).
 */

import { shownPart } from '../game/sim';
import { lens } from './lens';
import { CLASSES, CRIT_OVER, ENEMIES, GEAR_LINES, HASTE_OVER, MAT_NAME, STAT_INFO, TIER_BONUS, TIER_NAME, TRADE_AWAY_MINUTES, TRADE_FEE, TRADE_PURSE, TRADE_VISIT, TOWERS, TOWER_MATS, TOWER_ORDER, TWINS, UP_PAY, monsterName, statText } from '../game/data';
import type { LineDef, MatKind } from '../game/data';
import type { Pay } from '../game/sim';
import { buyRank, canPay, droppersOf, hero, pastCap, moonTierOf, offerFor, payPlan, tradeProblem, tradeRank, traderOf, lineAt, lookName, lookOf, matInfo, nextRank, pieceCap, pieceUpgradesReady, rankCap, rankProblem, rareWaitsOn, stretchOf, tierChest, tierCost, tierLook, tierMult, tierOf, tierProblem, tierUp, tierWaitsOn, tiersOf, wornOf } from '../game/sim';
import type { Character, EffectId, Game, Piece } from '../game/types';
import { BONUS_STATS, PIECES } from '../game/types';
import { act, closeUpgrades, game, tipProps, travel, ui, viewUpgrades } from '../store';
import type { BagKind, BagSort, GearTab, UpgradesView } from '../store';
import { CoinGlyph, compact, fmt } from './common';
import { fitScale, looksOf, moonMark, moonTouch, pieceStyle } from './gearArt';
import { ClimberArt } from './ClimberArt';
import { MAT_IDS, matArt } from './matArt';
import { Sprite } from './Sprite';
import { PathMark, nextOnPathIs } from './PathMark';
import { LeaveAsk } from './gate';

/** What the lines' skill effects are called, and their colour. */
const FX_LABEL: Partial<Record<EffectId, string>> = { haste: 'cooldowns', spellPower: 'timed skills', wardBoost: 'to every ward' };
const FX_COLOR = '#c9a7ff';
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** What a line gives at a rank: its figure, what it is of, and its colour ("+31", "power"). */
function lineFigure(c: Character, line: LineDef, rank: number): { value: string; label: string; color: string } {
  const at = lineAt(c, line, rank);
  const stat = BONUS_STATS.find((s) => line.stats?.[s] !== undefined);
  // A line's size is shown beside the climber's total of its stat, on the same scale (`shown.ts`).
  if (stat) return { value: `+${statText(stat, shownPart(stat, at.stats[stat] ?? 0, lens()))}`, label: STAT_INFO[stat].name.toLowerCase(), color: STAT_INFO[stat].color };
  const fx = at.fx!;
  return { value: `${fx.id === 'haste' ? '−' : '+'}${pct(fx.value)}`, label: FX_LABEL[fx.id] ?? fx.id, color: FX_COLOR };
}

/** What a line whose stat stands past its cap says (T3: "+146.5% crit" read as owned while the panel showed 75%). */
function capWords(c: Character, line: LineDef): { note: string; tip: string; rank: string } | null {
  const cap = pastCap(c, line);
  if (!cap) return null;
  const at = cap.what === 'crit' ? `${cap.cap}%` : pct(cap.cap);
  const stop = cap.what === 'crit' ? `Crit chance stops at ${at}, and yours is there` : `Cooldowns stop at ${at} shorter, and yours are there`;
  const into = cap.what === 'crit' ? `each point past it makes your crits hit ${pct(CRIT_OVER)} of a hit harder` : `each 1% past it makes your skills hit ${pct(HASTE_OVER / 100)} harder`;
  return { note: cap.what === 'crit' ? 'past the cap: crit damage' : 'past the cap: skill damage', tip: `${stop}: ${into}.`, rank: `${stop}: ${into}.` };
}

/** A material's icon at a size, in its tint (dark when not found yet). */
export function MatIcon({ mat, size, dark }: { mat: string; size: number; dark?: boolean }) {
  const art = matArt(mat);
  const filter = dark ? 'brightness(0)' : art.filter;
  return <Sprite name={art.icon} size={size} style={filter ? { filter, opacity: dark ? 0.5 : undefined } : undefined} />;
}

/** The monsters that drop a material, by name. */
function droppedBy(mat: string): string[] {
  const moon = Object.values(TWINS).includes(mat);
  return droppersOf(mat).map((type) => monsterName(type, ENEMIES[type]?.name ?? type, moon));
}

/** Where a material drops, for its tip: who drops it, if any monster does, and in which tower. */
function dropsWhere(mat: string): string {
  const by = droppedBy(mat);
  if (matInfo(mat)?.kind === 'chest') return `Found only in the treasure chests of ${towerOf(mat)}.`;
  return by.length ? `Dropped by ${by.join(', ')} in ${towerOf(mat)}.` : `It drops in ${towerOf(mat)}.`;
}

/** The tower a material drops in, by name. */
function towerOf(mat: string): string {
  return TOWERS[matInfo(mat)?.towerId ?? '']?.name ?? 'a tower';
}

/**
 * The way back (R2-B3): a raise or a capstone waits on what only another tower gives (its boss's drop, its rare),
 * and the climber is elsewhere. A quiet link beside the cost, never in the Upgrade button's place (playtest round 3:
 * a mashed Upgrade landed on "Go there" and travelled), names what is wanted and where; it asks before it travels,
 * at the gate too, and closes the window on arrival. `from` tells its question from another line's.
 */
function GoChip({ towerId, mat, from, why }: { towerId: string; mat: string; from: string; why: string }) {
  const name = TOWERS[towerId].name;
  return (
    <button type="button" class="upg-go" data-track="gear-travel" onClick={() => travel(towerId, { ask: true, from })} {...tipProps(`Go to ${name}`, why)}>
      ⤳ {MAT_NAME[mat]} · {name}
    </button>
  );
}

/** The question the way back asks, under the card that asked it, while it is that one's. */
function GoAsk({ towerId, from }: { towerId: string; from: string }) {
  if (ui.confirmTravel !== towerId || ui.confirmFrom !== from) return null;
  const arrived = () => {
    if ((game.run?.towerId ?? hero(game).towerId) === towerId) closeUpgrades();
  };
  return <LeaveAsk towerId={towerId} track="gear-travel" from={from} upg row after={arrived} />;
}

/** The earlier or later tower whose rare a line's capstone waits on, when the climber is elsewhere and nothing else holds the rank back. */
function rareFrom(c: Character, line: LineDef, here: string): string | null {
  const id = rareWaitsOn(c, line.id);
  const next = nextRank(c, line.id);
  if (!id || id === here || !next || next.rank > pieceCap(c, line.piece)) return null;
  // Only the rare is short: the material and gold are there.
  return canPay(c, next.band, line.role) >= next.n && hero(game).gold >= next.gold ? id : null;
}

/** A piece's name and its word in a sentence. */
const pieceDef = (c: Character, piece: Piece) => CLASSES[c.classId].pieces[piece];

/**
 * Where a piece stands in its tier: the ranks its lines hold, from rank 0, against the most its tier lets them
 * hold (R2 ux T10: counted only above the last tier's top, a piece raised with its lines at 16 read "0 of 16").
 */
function tierProgress(c: Character, piece: Piece) {
  const tier = tierOf(c, piece);
  const last = tier >= tiersOf();
  const cap = pieceCap(c, piece);
  const lines = GEAR_LINES[c.classId].filter((l) => l.piece === piece);
  const room = lines.length * cap;
  const done = lines.reduce((n, l) => n + Math.min(cap, c.ranks[l.id] ?? 0), 0);
  const name = lookName(c.classId, piece, tier);
  return {
    tier,
    last,
    cap,
    full: done >= room,
    share: room > 0 ? done / room : 1,
    // Says what the count counts (ux T8e: "0/15" read as nothing).
    text: last ? `${name} · every rank open · ${done} ranks bought` : `${name} · up to rank ${cap} a line · ${done} of ${room} ranks`,
  };
}

/** Buy a line's next rank, and light up the figure for it. */
function buyLine(c: Character, line: LineDef) {
  const next = nextRank(c, line.id);
  if (!next) return;
  const after = lineFigure(c, line, next.rank);
  act(() => {
    if (!buyRank(game, line.id)) return;
    const u = ui.upgrades;
    if (!u) return;
    u.lastBuy = {
      piece: line.piece,
      n: (u.lastBuy?.n ?? 0) + 1,
      text: `${line.name} rank ${next.rank} · ${after.value} ${after.label}`,
      look: '',
    };
    delete u.peek[line.piece];
  });
}

/**
 * Buy a line's ranks one after another until the next cannot be paid or its tier stops it, in one action, with one
 * pop that says how far it went (ux T7). Each rank is still bought on its own price; nothing is picked between lines.
 */
function buyMax(c: Character, line: LineDef) {
  const from = c.ranks[line.id] ?? 0;
  act(() => {
    let n = 0;
    while (n < MAX_AT_ONCE && worthBuying(game, line) && buyRank(game, line.id)) n++;
    const u = ui.upgrades;
    if (!n || !u) return;
    const to = from + n;
    const after = lineFigure(c, line, to);
    u.lastBuy = { piece: line.piece, n: (u.lastBuy?.n ?? 0) + 1, text: n === 1 ? `${line.name} rank ${to} · ${after.value} ${after.label}` : `${line.name} ranks ${from}→${to} · ${after.value} ${after.label}`, look: '' };
    delete u.peek[line.piece];
  });
}

/** The most ranks one press of Max buys: far more than a band holds, only a guard. */
const MAX_AT_ONCE = 200;

/** Whether ×N may buy a line's next rank (past a cap a rank still adds crit or skill damage). */
function worthBuying(g: Game, line: LineDef): boolean {
  return !rankProblem(g, line.id);
}

/** A copy of the game whose climber can be spent on: buying touches only the climber (its materials, ranks and gold). */
function spendable(g: Game): Game {
  const id = g.save.classId!;
  return { ...g, save: { ...g.save, chars: { ...g.save.chars, [id]: structuredClone(g.save.chars[id]) } } };
}

/** How many ranks of a line `g`'s climber could buy one after another, up to `limit` (on a copy: nothing is spent). */
function ranksPayable(g: Game, lineId: string, limit = MAX_AT_ONCE): number {
  const copy = spendable(g);
  let n = 0;
  const line = GEAR_LINES[copy.save.classId!].find((l) => l.id === lineId)!;
  while (n < limit && worthBuying(copy, line) && buyRank(copy, lineId)) n++;
  return n;
}

/**
 * How many ranks of a line could be bought one after another now, up to `limit` (tried on a copy, nothing spent), and
 * what that leaves the class's other lines that pay with the same material: every one whose ranks the material pays
 * for would fall (playtest Blood Moon round 2: Edge ×11 left Point one rank of twelve, and said nothing, since Point
 * could still pay its next). It only says so; nothing is picked between lines.
 */
function affordableRanks(line: LineDef, limit = MAX_AT_ONCE): { n: number; to: number; starves: string[] } {
  if (rankProblem(game, line.id)) return { n: 0, to: 0, starves: [] };
  const id = game.save.classId!;
  const copy = spendable(game);
  const own = nextRank(hero(game), line.id);
  let n = 0;
  while (n < limit && worthBuying(copy, line) && buyRank(copy, line.id)) n++;
  const after = copy.save.chars[id]!;
  const to = after.ranks[line.id] ?? 0;
  if (n < 2 || !own) return { n, to, starves: [] };
  const starves: string[] = [];
  for (const other of GEAR_LINES[id]) {
    if (other.id === line.id) continue;
    const nr = nextRank(hero(game), other.id);
    if (!nr || (nr.mat !== own.mat && nr.rare !== own.mat) || rankProblem(game, other.id)) continue;
    const was = ranksPayable(game, other.id);
    const left = ranksPayable(copy, other.id);
    if (left >= was) continue;
    if (left > 0) {
      starves.push(`${other.name} ${left} ${left === 1 ? 'rank' : 'ranks'} (was ${was})`);
      continue;
    }
    const has = nr.mat === own.mat ? canPay(after, nr.band, other.role) : canPay(after, nr.band, 'rare');
    const needs = nr.mat === own.mat ? nr.n : nr.rares;
    starves.push(`${other.name} short of ${MAT_NAME[own.mat]} (${fmt(has)} of ${fmt(needs)}; was ${was} ${was === 1 ? 'rank' : 'ranks'})`);
  }
  return { n, to, starves };
}

/** Raise a piece to its next tier, and show its new look on the figure. */
function raise(c: Character, piece: Piece) {
  const tier = tierOf(c, piece) + 1;
  act(() => {
    if (!tierUp(game, piece)) return;
    const u = ui.upgrades;
    if (!u) return;
    const name = `${lookName(c.classId, piece, tier)} ${pieceDef(c, piece).short}`;
    // The last tier wears the last look (round 4: "New look" over a figure that had not changed): it says what it gives instead.
    // (past Ascended, the moon's touch grows a step a tier: a new look)
    const same = tierLook(c.classId, piece, tier) === tierLook(c.classId, piece, tier - 1) && moonTierOf(c.classId, piece, tier) === moonTierOf(c.classId, piece, tier - 1);
    u.lastBuy = { piece, n: (u.lastBuy?.n ?? 0) + 1, text: `Ranks up to ${rankCap(tier)} open`, look: same ? '' : name, same: same ? `${name} · +${Math.round(TIER_BONUS * 100)}% to all its ranks` : undefined };
    delete u.peek[piece];
  });
}

/**
 * One material of a price: what is held of it against what it takes. A tier's price may be paid with a later tower's
 * (`pay`): then the figure is the price's own material alone and each stand-in follows with what raising takes of it
 * (`payPlan`, the rule buying spends by), so nothing is spent that the card did not show (the owner's report,
 * 2026-12-17: "4/4" beside a material held at 0 read as a bug).
 */
function Price({ c, band, kind, mat, n, pay = 'own' }: { c: Character; band: number; kind: MatKind; mat: string; n: number; pay?: Pay }) {
  const can = canPay(c, band, kind, pay);
  const plan = can >= n ? payPlan(c, band, kind, n, pay) : [];
  const own = plan.find(([m]) => m === mat)?.[1] ?? 0;
  const others = plan.filter(([m]) => m !== mat);
  if (!others.length)
    return (
      <>
        <MatIcon mat={mat} size={24} />
        <span class={can < n ? 'short' : ''}>
          {fmt(can)}/{fmt(n)}
        </span>
      </>
    );
  return (
    <>
      <MatIcon mat={mat} size={24} />
      <span class="dim">
        {fmt(own)}/{fmt(n)}
      </span>
      {others.map(([m, taken]) => (
        <span class="upg-stand" key={m} aria-label={`and ${fmt(taken)} ${MAT_NAME[m] ?? m}`}>
          +<MatIcon mat={m} size={24} />
          {fmt(taken)}
        </span>
      ))}
    </>
  );
}

/** How long until the merchant is back, in words. */
const backIn = (c: Character) => `${Math.max(1, Math.ceil(traderOf(c).away / 60))} min`;

/** A line's cost: its material (what is held of it / what it takes), the rare a band's last rank takes, and gold. */
function LineCost({ c, line }: { c: Character; line: LineDef }) {
  const next = nextRank(c, line.id);
  if (!next) return <span class="dim fs17">Highest rank</span>;
  return (
    <span class="upg-cost" {...tipProps(MAT_NAME[next.mat], `${fmt(next.n)} ${MAT_NAME[next.mat]} and ${fmt(next.gold)} gold for rank ${next.rank}. It drops in ${TOWERS[matInfo(next.mat)?.towerId ?? '']?.name ?? 'a tower'}.${next.rares ? ` Rank ${next.rank} is the last of its band, which also takes ${next.rares === 1 ? 'a' : next.rares} ${MAT_NAME[next.rare]}.` : ''} Short of it, the merchant trades other towers' materials for it when he is here.`)}>
      <Price c={c} band={next.band} kind={line.role} mat={next.mat} n={next.n} />
      {next.rares > 0 && <Price c={c} band={next.band} kind="rare" mat={next.rare} n={next.rares} />}
      <CoinGlyph />
      <span class={hero(game).gold < next.gold ? 'short' : ''}>{fmt(next.gold)}</span>
    </span>
  );
}

/** The merchant's face, pixel art on a 12 grid: the one picture that says "this is him" wherever he speaks. */
const FACE = ['....hhhh....', '...hhhhhh...', '..hhHHHHhh..', '..hHssssHh..', '..hHesseHh..', '..hHssssHh..', '...HmmmmH...', '..ccHssHcc..', '.cccccccccc.', '.ccgccccgcc.', '.cccccccccc.', '.cc.cccc.cc.'];
const FACE_INK: Record<string, string> = { h: '#2f8f7f', H: '#17524a', s: '#e0b088', e: '#1b1406', m: '#6a4426', c: '#7a5a2e', g: '#f2b53a' };
function MerchantFace({ size }: { size: number }) {
  return (
    <svg class="upg-merchface" width={size} height={size} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
      {FACE.flatMap((row, y) => [...row].map((k, x) => (FACE_INK[k] ? <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={FACE_INK[k]} /> : null)))}
    </svg>
  );
}

/** "3 Shell": what a rank is short of, in words. */
const shortWords = (gets: [string, number][]) => gets.map(([m, n]) => `${fmt(n)} ${MAT_NAME[m] ?? m}`).join(' and ');

/**
 * Who the merchant is and what he does, in one sentence, over a piece that has a rank he could trade for (the owner,
 * 2026-12-17, twice: the page must say at a glance what a trade is, what can be done and why). Away, it says when he
 * is back. The rule in full is its tip. A piece with nothing short does not show him: nothing to explain.
 */
function MerchantCard({ c }: { c: Character }) {
  const t = traderOf(c);
  const here = t.away <= 0;
  return (
    <div class={`upg-card upg-merchant ${here ? 'in' : ''}`} {...tipProps('The merchant', `When a rank is short of its own material, he takes another tower's in its place: a later tower's one for one, an earlier tower's ${UP_PAY} for one. He asks ${tradeGoldWords()}, on top of the rank's price. He shows every offer first. ${TRADE_VISIT} trades a visit, then he is away ${TRADE_AWAY_MINUTES} minutes of climbing.`)}>
      <MerchantFace size={48} />
      <span class="upg-col upg-min0 grow upg-gap3">
        <span class="row upg-gap8">
          <b class="upg-pix13">Merchant</b>
          <span class={`fs16 ${here ? 'upg-teal' : 'dim'}`}>{here ? 'in camp' : `away · back in ${backIn(c)}`}</span>
        </span>
        <span class="fs16 soft">{here ? `Short of a material? He takes another tower's in its place, and ${Math.round(TRADE_PURSE * 100)}% of your spare gold.` : `He trades other towers' materials for the ones you are short of. ${TRADE_VISIT} trades when he returns.`}</span>
      </span>
      {here && (
        <span class="upg-col upg-tradesleft" aria-label={`${t.left} of ${TRADE_VISIT} trades left`}>
          <span class="row upg-gap3">
            {Array.from({ length: TRADE_VISIT }, (_, i) => (
              <i key={i} class={`upg-tradepip ${i < t.left ? 'on' : ''}`} />
            ))}
          </span>
          <span class="dim fs15 nowrap">
            {t.left} {t.left === 1 ? 'trade' : 'trades'} left
          </span>
        </span>
      )}
    </div>
  );
}

/** What the merchant asks in gold, for the tips. */
function tradeGoldWords(): string {
  return `${Math.round(TRADE_PURSE * 100)}% of your spare gold (what you hold beyond your next ranks, your next training and the Hunt's perks), and never less than ${TRADE_FEE === 1 ? "the rank's own gold" : `${Math.round(TRADE_FEE * 100)}% of the rank's gold`}`;
}

/**
 * The merchant's way to a line's next rank, on the line's own card, in words: what is short (the why), what he takes
 * in its place and the gold (the what), and the one button that opens his offer. Away, it says when he is back. The
 * line's own Upgrade button stays what it is, so a trade is never mistaken for an ordinary upgrade.
 */
function TradeBox({ c, line }: { c: Character; line: LineDef }) {
  const problem = rankProblem(game, line.id);
  const offer = problem ? offerFor(c, line.id) : null;
  if (!offer) return null;
  const here = traderOf(c).away <= 0;
  const why = tradeProblem(game, line.id);
  const poor = here && c.gold < offer.gold + offer.fee;
  return (
    <div class={`upg-tradebox ${here ? 'in' : ''}`}>
      <MerchantFace size={36} />
      <span class="upg-col upg-min0 grow upg-gap3">
        <b class="fs17">{shortWords(offer.gets)} short</b>
        {here ? (
          <span class="upg-tradetakes fs16">
            <span class="soft">He takes</span>
            {offer.gives.map(([m, n]) => (
              <span class="upg-tradepart" key={m}>
                <MatIcon mat={m} size={22} />
                {fmt(n)} {MAT_NAME[m] ?? m}
              </span>
            ))}
            <span class="soft">and</span>
            <span class={`upg-tradepart ${poor ? 'short' : ''}`}>
              <CoinGlyph />
              {fmt(offer.fee)} gold
            </span>
            <span class="soft">instead</span>
          </span>
        ) : (
          <span class="fs16 dim">The merchant is back in {backIn(c)}.</span>
        )}
      </span>
      {here && (
        <button type="button" class={`upg-btn ${why ? 'off' : 'trade'}`} disabled={!!why} data-track="rank-trade" onClick={() => viewUpgrades((v) => (v.trade = line.id))} {...tipProps(`Trade for ${line.name}`, why ?? 'Shows his offer. Nothing is traded until you accept.')}>
          Trade
        </button>
      )}
    </div>
  );
}

/**
 * The merchant's offer for a line's next rank, asked before anything is traded (the owner's design, 2026-12-17: the
 * player accepts every trade). It reads as a receipt: why (what the rank is short of), everything paid, each with what
 * is held, and what is got. "Not now" and a tap beside the card close it and cost nothing.
 */
function TradeAsk({ c, u }: { c: Character; u: UpgradesView }) {
  const line = GEAR_LINES[c.classId].find((l) => l.id === u.trade);
  const offer = line ? offerFor(c, line.id) : null;
  if (!line || !offer) return null;
  const why = tradeProblem(game, line.id);
  const left = traderOf(c).left;
  const close = () => viewUpgrades((v) => delete v.trade);
  const rank = c.ranks[line.id] ?? 0;
  const now = lineFigure(c, line, rank);
  const after = lineFigure(c, line, offer.rank);
  const all = offer.gold + offer.fee;
  const trade = () =>
    act(() => {
      const v = ui.upgrades;
      if (!tradeRank(game, line.id) || !v) return;
      v.lastBuy = { piece: line.piece, n: (v.lastBuy?.n ?? 0) + 1, text: `${line.name} rank ${offer.rank} · ${after.value} ${after.label}`, look: '' };
      delete v.peek[line.piece];
      delete v.trade;
    });
  return (
    <div class="upg-ask" onClick={close}>
      <div class="upg-card upg-askcard" role="dialog" aria-label="The merchant's offer" onClick={(e) => e.stopPropagation()}>
        <div class="row upg-gap10">
          <MerchantFace size={48} />
          <span class="upg-col upg-gap3 grow upg-min0">
            <b class="upg-pix13">The merchant's offer</b>
            <span class="fs17 soft">
              {line.name} rank {offer.rank} is {shortWords(offer.gets)} short. He takes other materials in their place.
            </span>
          </span>
        </div>
        <div class="upg-askrow">
          <span class="upg-askside">
            <span class="upg-lbl soft">You pay</span>
            {offer.gives.map(([m, n]) => (
              <span class="upg-askline fs19" key={m}>
                <MatIcon mat={m} size={26} />
                <b>{fmt(n)}</b> {MAT_NAME[m] ?? m}
                <span class="dim fs15 ml-auto nowrap">have {fmt(c.mats[m] ?? 0)}</span>
              </span>
            ))}
            <span class="upg-askline fs19">
              <CoinGlyph />
              <b>{fmt(offer.fee)}</b> gold
              <span class="dim fs15 ml-auto nowrap">{offer.fee > Math.ceil(offer.gold * TRADE_FEE) ? `the merchant · ${Math.round(TRADE_PURSE * 100)}% of spare gold` : 'the merchant'}</span>
            </span>
            <span class="upg-askline fs19">
              <CoinGlyph />
              <b>{fmt(offer.gold)}</b> gold
              <span class="dim fs15 ml-auto nowrap">the upgrade</span>
            </span>
            <span class={`upg-askline upg-asksum fs19 ${c.gold < all ? 'short' : ''}`}>
              <CoinGlyph />
              <b>{fmt(all)}</b> gold in all
              <span class="dim fs15 ml-auto nowrap">have {fmt(c.gold)}</span>
            </span>
          </span>
          <span class="upg-askarrow" aria-hidden="true">
            →
          </span>
          <span class="upg-askside get">
            <span class="upg-lbl soft">You get</span>
            <b class="fs19">
              {line.name} rank {offer.rank}
            </b>
            <span class="fs19">
              {now.value} → <b class="upg-teal">{after.value}</b> {after.label}
            </span>
          </span>
        </div>
        <span class="fs15 dim">
          Trade {TRADE_VISIT - left + 1} of {TRADE_VISIT} this visit{left <= 1 ? `: after it he is away ${TRADE_AWAY_MINUTES} min` : `. After ${TRADE_VISIT} he is away ${TRADE_AWAY_MINUTES} min`}.
        </span>
        <div class="row upg-gap10 upg-askbtns">
          <button type="button" class="upg-btn" data-track="trade-reject" onClick={close}>
            Not now
          </button>
          <button type="button" class={`upg-btn ${why ? 'off' : 'amber'}`} disabled={!!why} data-track="trade-accept" onClick={trade} {...tipProps('Trade and upgrade', why ?? 'Pays what is listed and raises the rank, for good.')}>
            Trade and upgrade
          </button>
        </div>
      </div>
    </div>
  );
}

function UpgradeButton({ c, line }: { c: Character; line: LineDef }) {
  const problem = rankProblem(game, line.id);
  // Max shows only when more than one rank can be paid now (ux T7); it says how many, and what it leaves the lines
  // that share its material.
  const { n: many, to, starves } = problem ? { n: 0, to: 0, starves: [] } : affordableRanks(line);
  const leaves = starves.length ? ` Leaves ${starves.join('; ')}.` : '';
  // Under the moon a line in the Ascended ranks steps straight into the next set's first band (`rankAfter`): the one
  // rank is as big as the ranks it passes, so say so (playtest Blood Moon round 1: rank 39, then 50, at +59%).
  const next = nextRank(c, line.id);
  const cap = capWords(c, line);
  const skip = (cap ? ` ${cap.rank}` : '') + (next && next.rank > (c.ranks[line.id] ?? 0) + 1 ? ` Under the moon it steps straight to rank ${next.rank}, the first of ${(TOWERS[TOWER_ORDER[next.band - 1]]?.name ?? 'the next band').replace(/^The /, 'the ')}'s band, past the rest of the Ascended ranks: a bigger step than the ranks after it.` : '');
  return (
    <>
      {/* The ×N slot is always there, hidden when it has nothing to buy, so Upgrade never moves under the pointer (QA systems 2.11). */}
      {many > 1 ? (
        <button type="button" class={`upg-btn amber upg-max ${starves.length ? 'warn' : ''}`} data-track="rank-max" onClick={() => buyMax(c, line)} {...tipProps(`Upgrade ${line.name} ×${many}`, `Buys ${many} ranks of ${line.name} one after another (ranks ${c.ranks[line.id] ?? 0} → ${to}), each at its own price, as far as your materials and gold go and its tier allows. For good.${skip}${leaves}`)}>
          ×{many}
        </button>
      ) : (
        <span class="upg-btn upg-max upg-max-none" aria-hidden="true">
          ×2
        </span>
      )}
      <button type="button" class={`upg-btn ${problem ? 'off' : 'amber'}`} disabled={!!problem} onClick={() => buyLine(c, line)} {...tipProps(`Upgrade ${line.name}`, `${problem ?? 'Raises it one rank, for good.'}${skip}`)}>
        Upgrade
      </button>
    </>
  );
}

/** The climber as the gear pages show it: what an upgrade just bought lights up on it. */
function GearFigure({ c, worn, k, label, u, piece }: { c: Character; worn: Record<Piece, number>; k: number; label: string; u: UpgradesView; piece: Piece }) {
  // What was just bought shows on its own piece's page only (ux T14b).
  const last = u.lastBuy?.piece === piece ? u.lastBuy : null;
  return (
    <div class="upg-figwrap" style={{ width: `${104 * k}px`, height: `${124 * k}px` }}>
      <ClimberArt classId={c.classId} worn={worn} k={k} label={label} />
      {last && <ClimberArt key={`f${last.n}`} classId={c.classId} worn={worn} k={k} class="upg-flash" flash={last.piece} />}
      {last && (
        <span key={`p${last.n}`} class="upg-pop" role="status">
          {last.text}
        </span>
      )}
      {(last?.look || last?.same) && (
        <span key={`l${last.n}`} class="upg-newlook">
          {last.look ? `New look · ${last.look}` : last.same}
        </span>
      )}
    </div>
  );
}

const TABS = (c: Character): { id: GearTab; name: string; ready: number; icon: preact.JSX.Element }[] => [
  ...PIECES.map((p) => ({ id: p as GearTab, name: pieceDef(c, p).name, ready: pieceUpgradesReady(game, p), icon: <i style={{ ...pieceStyle(c.classId, p, lookOf(c, p), fitScale(c.classId, p, 28, 28)), filter: moonTouch(moonTierOf(c.classId, p, tierOf(c, p))) || undefined }} /> })),
  { id: 'bag', name: 'Material bag', ready: 0, icon: <MatIcon mat="hide" size={28} /> },
];

/** The path's mark on a piece's tab, when its next step is a rank or the tier of that piece. */
function PieceMark({ c, piece }: { c: Character; piece: Piece }) {
  const next = nextOnPathIs((n) => ((n.kind === 'tier' || n.kind === 'ranks') && n.piece === piece) || (n.kind === 'rank' && GEAR_LINES[c.classId].find((l) => l.id === n.line)?.piece === piece));
  return next ? (
    <span class="upg-path small" aria-label="Next on your path">
      ⤳
    </span>
  ) : null;
}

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
            {t.id !== 'bag' && <PieceMark c={c} piece={t.id} />}
            {t.ready > 0 && <span class="sr">{t.ready === 1 ? '1 upgrade ready' : `${t.ready} upgrades ready`}</span>}
          </button>
        ))}
      </div>
      {u.gear === 'bag' && <Bag c={c} u={u} />}
      {u.gear !== 'bag' && <OnePiece c={c} u={u} piece={u.gear} />}
      {u.trade && <TradeAsk c={c} u={u} />}
    </div>
  );
}

function OnePiece({ c, u, piece }: { c: Character; u: UpgradesView; piece: Piece }) {
  const def = pieceDef(c, piece);
  const prog = tierProgress(c, piece);
  const shown = u.peek[piece] ?? prog.tier;
  const all = tiersOf();
  // fits the stage at 1420x800 with the figure row's margin: at 380 high the Coat's hat was cut off (Blood Moon round 2, R8)
  const big = Math.max(2, Math.floor(fitScale(c.classId, piece, 320, 300)));
  const art = (t: number) => tierLook(c.classId, piece, t);
  // past Ascended, the last look with the moon's touch, a step a tier
  const touch = (t: number) => moonTouch(moonTierOf(c.classId, piece, t));
  // and its mark, I to V, so the tiers tell apart at a glance (Blood Moon round 2, R4)
  const mark = (t: number) => {
    const m = moonMark(moonTierOf(c.classId, piece, t));
    return m ? (
      <span class="moon-mark" aria-hidden="true">
        <Sprite name="crescentPale" size={10} />
        {m}
      </span>
    ) : null;
  };
  // the climber as it stands, with this piece at the tier shown
  const worn = { ...looksOf((p) => wornOf(c, p)), [piece]: art(shown) + moonTierOf(c.classId, piece, shown) };
  const name = (i: number) => lookName(c.classId, piece, i);
  const costOf = (i: number) => tierCost(i);
  const showing = shown === prog.tier ? `Wearing ${name(shown)}` : shown < prog.tier ? `Earlier tier · ${name(shown)}` : `Preview · ${name(shown)} for ${costOf(shown).n} ${MAT_NAME[costOf(shown).mat]}`;
  const lines = GEAR_LINES[c.classId].filter((l) => l.piece === piece);
  const here = game.run?.towerId ?? hero(game).towerId;
  // The materials this piece's next ranks take, and the gold.
  // The current band's first; what only a raise opens (a line at its tier's top) last, marked so (playtest round 3).
  const opensLater = (l: LineDef) => (c.ranks[l.id] ?? 0) >= prog.cap;
  const matsNow = lines.filter((l) => !opensLater(l)).map((l) => nextRank(c, l.id)?.mat);
  const matsLater = lines.filter(opensLater).map((l) => nextRank(c, l.id)?.mat);
  const mats = [...new Set([...matsNow, ...matsLater].filter((m): m is string => !!m))];
  const afterRaise = new Set(matsLater.filter((m) => m && !matsNow.includes(m)));
  const next = prog.tier + 1;
  const cost = prog.last ? null : costOf(next);
  const raiseWhy = tierProblem(game, piece);
  // And a few of what only that tower's chests hold (chests.md, C6).
  const chest = cost ? tierChest(next) : null;
  // Only once the piece has nothing left to buy below its tier's top does the raise hold it back.
  const back = prog.full ? tierWaitsOn(c, piece) : null;
  return (
    <div class="upg-one">
      <section class="upg-card upg-flush">
        <div class="upg-stage grow">
          <span class="upg-lbl soft upg-stagelbl">{def.name}</span>
          <span class={`upg-lbl upg-showing ${shown > prog.tier ? 'peek' : ''}`}>{showing}</span>
          <i class="upg-halo" />
          <div class="row upg-onefigs">
            <span class="upg-onepiece">
              <i role="img" aria-label={`${def.name}, ${name(shown)}`} style={{ ...pieceStyle(c.classId, piece, art(shown), big), filter: touch(shown) || undefined }} />
              {mark(shown)}
            </span>
            <GearFigure c={c} worn={worn} k={2} u={u} piece={piece} label={`${c.name} with the ${name(shown)} ${def.short}`} />
          </div>
        </div>
        <div class="upg-col upg-gap8 upg-looksbox">
          <span class="fs20" {...tipProps('Tiers', `A tier is a look, in the room too. Its lines stop at the tier's top rank: the boss drops of the tower whose band comes next raise the ${def.short} and open more. Pick a tier to see it.`)}>
            <span class="dim">Tier</span> {name(prog.tier)}
          </span>
          <div class="upg-looks">
            {Array.from({ length: all + 1 }, (_, i) => (
              <button
                type="button"
                key={i}
                class={`upg-look ${i === shown ? 'on' : ''} ${i === prog.tier ? 'now' : ''} ${i > prog.tier ? 'locked' : ''}`}
                aria-pressed={i === shown}
                onClick={() => viewUpgrades((v) => (v.peek[piece] = i))}
                {...tipProps(name(i), i === 0 ? `Ranks up to ${rankCap(0)}.` : `${costOf(i).n} ${MAT_NAME[costOf(i).mat]} from the boss of ${TOWERS[TOWER_ORDER[i - 1]].name}. Ranks up to ${i >= all ? 'the last' : rankCap(i)}.`)}
              >
                <span class="upg-lk">
                  {mark(i)}
                  <i style={{ ...pieceStyle(c.classId, piece, art(i), fitScale(c.classId, piece, 50, 50)), filter: [touch(i), i > prog.tier ? 'grayscale(.6)' : ''].join(' ').trim() || undefined, ...(i > prog.tier ? { opacity: 0.45 } : {}) }} />
                </span>
                <span class="upg-lknm">{name(i)}</span>
                <em>{i === prog.tier ? 'now' : i < prog.tier ? 'had' : `boss ${TIER_NAME[i - 1]}`}</em>
              </button>
            ))}
          </div>
          <div class="row upg-gap8">
            <span class="upg-pbar">
              <i style={{ transform: `scaleX(${prog.share})` }} />
            </span>
            <span class="dim fs15 nowrap">{prog.text}</span>
          </div>
        </div>
      </section>
      <div class="upg-col upg-gap10 upg-min0">
        {/* The materials this piece's next ranks take, each with its name in full (R2 ux T4: three in a row were cut to "The Starl…"); gold is in the window's header. */}
        {lines.some((l) => rankProblem(game, l.id) && offerFor(c, l.id)) && <MerchantCard c={c} />}
        <div class="upg-card upg-uses">
          <span class="upg-lbl soft">Its next ranks use</span>
          <div class="row upg-gap8 upg-usesrow">
            {mats.map((m) => {
              const info = matInfo(m);
              const held = c.mats[m] ?? 0;
              const later = afterRaise.has(m);
              return (
                // Where it drops is the next question after a cost that is short: the tower is named, and a click finds it in the
                // Material bag, inside the window (round 4: it left for the Towers screen; leaving goes only through the link that asks).
                <button
                  type="button"
                  key={m}
                  class={`upg-matc ${info?.towerId === here ? 'upg-here' : ''} ${later ? 'upg-later' : ''}`}
                  data-track="mat-source"
                  onClick={() => viewUpgrades((v) => ((v.gear = 'bag'), Object.assign(v.bag, { q: MAT_NAME[m] ?? m, tower: 'all', kind: 'all', used: false, held: false, page: 0 })))}
                  {...tipProps(MAT_NAME[m] ?? m, `${fmt(held)} held.${later ? ' For the ranks the next raise opens.' : ''} ${dropsWhere(m)}${info?.towerId === here ? ' That is the tower you are at.' : ''} Click to find it in the Material bag.`)}
                >
                  <MatIcon mat={m} size={30} />
                  <span class="upg-col upg-min0">
                    {/* What can be paid leads, as the rows count it. Three lines on every chip, so the card keeps its height after a
                        buy (playtest Blood Moon round 2: the rows under it moved 18px when "after the raise" came or went). */}
                    <span class={`fs19 clip ${lines.some((l) => { const nr = nextRank(c, l.id); return !!nr && !opensLater(l) && ((nr.mat === m && held < nr.n) || (nr.rare === m && nr.rares > held)); }) ? 'short' : ''}`}>{compact(held)}</span>
                    {/* On its own line: beside the figure it was cut to "after the r…" (round 4, Nora). */}
                    <span class="dim fs15 clip">{MAT_NAME[m]}</span>
                    <span class="dim fs15 clip">{later ? 'after the raise' : info?.towerId === here ? 'from here' : towerOf(m)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <section class={`upg-card upg-tier ${prog.full && !raiseWhy ? 'ready' : ''}`}>
          <span class="upg-col upg-gap2 grow">
            <b class="upg-pix13">{cost ? `Raise to ${name(next)}` : name(prog.tier)}</b>
            <span class="dim fs16">
              {cost
                ? `Opens ranks ${prog.cap + 1}–${next >= all ? 'the last' : rankCap(next)} · +${Math.round(TIER_BONUS * 100)}% to all its ranks give`
                : `Every rank open · all its ranks give ×${tierMult(c, piece).toFixed(2)} in all`}
            </span>
          </span>
          {cost && (
            <span class="upg-cost" {...tipProps(MAT_NAME[cost.mat], `Dropped by the boss of ${TOWERS[TOWER_ORDER[next - 1]].name}, one each time it falls. A later tower's boss drop will do.`)}>
              <Price c={c} band={next} kind="boss" mat={cost.mat} n={cost.n} pay="later" />
            </span>
          )}
          {chest && chest.n > 0 && (
            <span class="upg-cost" {...tipProps(MAT_NAME[chest.mat], `Found only in the treasure chests of ${TOWERS[TOWER_ORDER[next - 1]].name}, about one chest in two. A later tower's will do.`)}>
              <Price c={c} band={next} kind="chest" mat={chest.mat} n={chest.n} pay="later" />
            </span>
          )}
          {cost && <PathMark up={{ kind: 'tier', piece }} />}
          {cost && back && back !== here && raiseWhy && <GoChip towerId={back} mat={cost.mat} from={`raise:${piece}`} why={`Raising it takes ${MAT_NAME[cost.mat]}, which ${monsterName(TOWERS[back].boss, ENEMIES[TOWERS[back].boss]?.name ?? 'its boss', !!TOWERS[back].moon)} drops in ${TOWERS[back].name}.`} />}
          {cost && (
            <button
              type="button"
              class={`upg-btn ${raiseWhy ? 'off' : 'amber'}`}
              disabled={!!raiseWhy}
              onClick={() => raise(c, piece)}
              {...tipProps(`Raise the ${def.short}`, `A new look, everything its ranks give ${Math.round(TIER_BONUS * 100)}% bigger, and the next ranks of its lines open. ${raiseWhy ?? 'For good.'}`)}
            >
              Raise
            </button>
          )}
        </section>
        {cost && back && <GoAsk towerId={back} from={`raise:${piece}`} />}
        {lines.map((line) => {
          const rank = c.ranks[line.id] ?? 0;
          const now = lineFigure(c, line, rank);
          const next = nextRank(c, line.id);
          const then = next ? lineFigure(c, line, next.rank) : null;
          const capped = rank >= prog.cap;
          const statCap = capWords(c, line);
          // The tower whose rare this line's next rank waits on, when the climber stands elsewhere.
          const rare = rareFrom(c, line, here);
          // The band of ranks the next one falls in (the last one's, at the top of the tier).
          const { from, to } = stretchOf(capped ? rank : (next?.rank ?? rank + 1));
          return (
            <section class="upg-card upg-gap8" key={line.id}>
              <div class="row upg-gap10">
                <b class="upg-pix13">{line.name}</b>
                <span class="dim fs17">
                  rank {rank} · {now.label}
                </span>
                <span class="ml-auto row upg-gap8">
                  <PathMark up={{ kind: 'rank', line: line.id }} />
                  <UpgradeButton c={c} line={line} />
                </span>
              </div>
              <div class="row upg-gap14">
                <span class="fs24">
                  <span style={{ color: now.color }}>{now.value}</span>
                  {then && !capped && (
                    <>
                      {' '}
                      <span class="dim">→</span> <span style={{ color: now.color }}>{then.value}</span>
                    </>
                  )}{' '}
                  <span class="dim fs18">{now.label}</span>
                  {statCap && (
                    <span class="dim fs17 upg-capnote" {...tipProps('At the cap', statCap.tip)}>
                      {' '}
                      · {statCap.note}
                    </span>
                  )}
                </span>
                <span class="ml-auto row upg-gap10">
                  {capped && next ? <span class="dim fs17">Top of {name(prog.tier)}</span> : <LineCost c={c} line={line} />}
                </span>
              </div>
              <div class="row upg-gap3 upg-piprow">
                {Array.from({ length: to - from }, (_, i) => (
                  <i key={i} class={`upg-pip ${i === rank - from && !capped ? 'at' : ''}`} style={{ background: i < rank - from ? now.color : undefined }} />
                ))}
                <span class="dim fs15 upg-pipwhat">
                  ranks {from + 1}–{to}
                  {capped && next ? ` · raise the ${def.short} to ${name(prog.tier + 1)} for more` : ''}
                </span>
                {/* In the pips' row, not a row of its own (in the value's row it squeezed "+30% → +31.3%" into four lines, round 4, Ada): coming and going, a row of its own moved every card under it (QA systems 2.11). */}
                {rare && next && (
                  <span class="ml-auto upg-gochip">
                    <GoChip towerId={rare} mat={next.rare} from={line.id} why={`Rank ${next.rank} also takes ${next.rares === 1 ? 'a' : next.rares} ${MAT_NAME[next.rare]}, which drops in ${TOWERS[rare].name} (a later tower's will do).`} />
                  </span>
                )}
              </div>
              <TradeBox c={c} line={line} />
              {rare && <GoAsk towerId={rare} from={line.id} />}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- the material bag */

const RARITY: Record<'common' | 'rare' | 'boss' | 'chest', [name: string, color: string]> = { common: ['Common', '#b9b3d9'], rare: ['Rare', '#c9a7ff'], boss: ['Boss', '#ffb84a'], chest: ['Chest', '#f2b53a'] };
const rarityOf = (kind: MatKind): 'common' | 'rare' | 'boss' | 'chest' => (kind === 'rare' || kind === 'boss' || kind === 'chest' ? kind : 'common');

function Bag({ c, u }: { c: Character; u: UpgradesView }) {
  const b = u.bag;
  const roles = new Set(GEAR_LINES[c.classId].map((l) => l.role));
  const all = MAT_IDS.map((id) => {
    const info = matInfo(id)!;
    const towerId = info.towerId;
    const rarity = rarityOf(info.kind);
    const held = c.mats[id] ?? 0;
    const reached = (hero(game).towers[towerId]?.best ?? 0) > 0 || hero(game).towers[towerId]?.cleared === true;
    // Rares pay for each band's last ranks and boss drops for tiers; a common pays for the lines of its role.
    const used = rarity !== 'common' || (Object.keys(TOWER_MATS[towerId]) as MatKind[]).some((k) => TOWER_MATS[towerId][k] === id && roles.has(k as never));
    return { id, name: MAT_NAME[id], towerId, tower: TOWERS[towerId].name, rarity, held, found: held > 0 || reached, used, by: info.kind === 'chest' ? 'Treasure chests' : droppedBy(id).join(', ') };
  });
  const q = b.q.trim().toLowerCase();
  let list = all.filter((m) => (!q || m.name.toLowerCase().includes(q) || m.by.toLowerCase().includes(q)) && (b.tower === 'all' || m.towerId === b.tower) && (b.kind === 'all' || m.rarity === b.kind) && (!b.used || m.used) && (!b.held || m.held > 0));
  const byName = (x: { name: string }, y: { name: string }) => x.name.localeCompare(y.name);
  list = [...list].sort(b.sort === 'name' ? byName : b.sort === 'held' ? (x, y) => y.held - x.held || byName(x, y) : (x, y) => TOWER_ORDER.indexOf(x.towerId) - TOWER_ORDER.indexOf(y.towerId));
  // One scrolling list (docs/ui-audit.md, I5). The materials of towers not climbed yet wait until one is asked for: by its tower, or by name.
  const asked = !!q || b.tower !== 'all';
  const rows = asked ? list : list.filter((m) => m.found);
  const hidden = list.length - rows.length;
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
              ['chest', 'Chest'],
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
            {rows.length} of {all.length} materials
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
        {hidden > 0 && (
          <span class="dim fs15 upg-pager">
            {hidden} more in towers you have not climbed yet. Pick a tower on the left to see them.
          </span>
        )}
      </section>
    </div>
  );
}
