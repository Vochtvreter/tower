/**
 * The planner's gear column: the forms each piece can take (tried in the
 * draft, like points and skills), and what materials buy for it (ranks,
 * signature steps and reforges), which are bought on the spot.
 */

import { FORMS, GEAR_LINES, MAT_NAME, PIECE_NAME, STAT_INFO, TIER_NAME, TOWERS, TOWER_MATS, TOWER_ORDER, formsOf, statText } from '../game/data';
import type { LineDef } from '../game/data';
import {
  bandsOpen,
  buyRank,
  buySig,
  canPay,
  formStrength,
  hero,
  lineAt,
  maxRank,
  maxSig,
  nextRank,
  rankProblem,
  reforge,
  reforgeMult,
  reforgeProblem,
  sigProblem,
} from '../game/sim';
import type { Build, Character, EffectId, Piece } from '../game/types';
import { BONUS_STATS, PIECES } from '../game/types';
import { act, game, tipProps } from '../store';
import type { Plan } from '../store';
import { Coin, FormTile, MatChip, fmt, formSummary } from './common';

/** What the lines' skill effects are called in a row, and how their number reads. */
const FX_LABEL: Partial<Record<EffectId, string>> = { haste: 'Cooldowns', spellPower: 'Timed skills', roomWard: 'Opening ward' };
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** What a line gives at a rank: its name and its figure ("Power", "31.2"). */
function lineFigure(c: Character, line: LineDef, rank: number): { label: string; value: string } {
  const at = lineAt(c, line, rank);
  const stat = BONUS_STATS.find((s) => line.stats?.[s] !== undefined);
  if (stat) return { label: STAT_INFO[stat].name, value: `+${statText(stat, at.stats[stat] ?? 0)}` };
  const fx = at.fx!;
  return { label: FX_LABEL[fx.id] ?? fx.id, value: `${fx.id === 'haste' ? '−' : '+'}${pct(fx.value)}` };
}

/** Buy something for the gear (`act` saves): materials are spent for good. */
function buy(how: () => boolean) {
  act(() => {
    how();
  });
}

function LineRow({ line }: { line: LineDef }) {
  const c = hero(game);
  const rank = c.ranks[line.id] ?? 0;
  const next = nextRank(c, line.id);
  const problem = rankProblem(game, line.id);
  const now = lineFigure(c, line, rank);
  const then = next ? lineFigure(c, line, next.rank) : null;
  const band = next ? `Band ${TIER_NAME[next.band - 1]}: ${TOWERS[TOWER_ORDER[next.band - 1]].name}. ` : '';
  const others = next && next.band <= bandsOpen(game.save) ? ` You can pay ${fmt(canPay(c, next.band, line.role))} (later towers' materials count one for one, earlier towers' three for one).` : '';
  return (
    <div class="gear-row">
      <span class="gear-row-name" {...tipProps(line.name, `${now.label} from your ${PIECE_NAME[line.piece].toLowerCase()}. Rank ${rank} of ${maxRank()}.`)}>
        {line.name}
        <i>{rank}</i>
      </span>
      <span class="gear-row-value">
        {now.label} <b>{now.value}</b>
        {then && <span class="diff up"> → {then.value}</span>}
      </span>
      {next ? (
        <button type="button" class="gear-buy" disabled={!!problem} onClick={() => buy(() => buyRank(game, line.id))} {...tipProps(`Raise ${line.name}`, `${band}${problem ?? 'Raises it one rank.'}${others}`)}>
          <span>
            {fmt(next.n)} {MAT_NAME[next.mat]}
          </span>
          <span class="gear-buy-gold">
            <Coin size={11} />
            {fmt(next.gold)}
          </span>
        </button>
      ) : (
        <span class="gear-max">Max</span>
      )}
    </div>
  );
}

function PiecePanel({ plan, piece, build }: { plan: Plan; piece: Piece; build: Build }) {
  const c = hero(game);
  const chosen = FORMS[build.form[piece]];
  const sig = c.sig[piece] ?? 0;
  const forged = c.reforged[piece] ?? 0;
  const sigWhy = sigProblem(game, piece);
  const forgeWhy = reforgeProblem(game, piece);
  const sigBand = Math.min(TOWER_ORDER.length, Math.floor(sig / (maxSig() / TOWER_ORDER.length)) + 1);
  const forgeBand = Math.min(TOWER_ORDER.length, forged + 1);
  return (
    <div class="plan-slot">
      <div class="row-between baseline">
        <span class="plan-slot-name">{PIECE_NAME[piece]}</span>
        <span class="muted fs14 clip">
          {chosen.name} · {formSummary(c, chosen)}
        </span>
      </div>
      <div class="gear-top">
        <div class="gear-forms">
          {formsOf(c.classId, piece).map((form) => (
            <FormTile key={form.id} form={form} worn={c.form[piece] === form.id} height={46} icon={34} selected={chosen.id === form.id} onClick={() => act(() => { plan.form[piece] = form.id; })} />
          ))}
        </div>
        <div class="gear-steps">
          <button
            type="button"
            class="gear-buy wide"
            disabled={!!sigWhy}
            onClick={() => buy(() => buySig(game, piece))}
            {...tipProps('Strengthen the form', `A form's effect starts at ${pct(formStrength(0))} of its strength and reaches all of it in ${maxSig()} steps, two for each tower. Now ${pct(formStrength(sig))}. ${sigWhy ?? `The next step takes a ${MAT_NAME[TOWER_MATS[TOWER_ORDER[sigBand - 1]].rare]}.`}`)}
          >
            <span>Form {pct(formStrength(sig))}</span>
            <span class="gear-buy-gold">{sig >= maxSig() ? 'Full' : `1 ${MAT_NAME[TOWER_MATS[TOWER_ORDER[sigBand - 1]].rare]}`}</span>
          </button>
          <button
            type="button"
            class="gear-buy wide"
            disabled={!!forgeWhy}
            onClick={() => buy(() => reforge(game, piece))}
            {...tipProps('Reforge', `Each reforge makes everything this piece's ranks give bigger, once for each tower. Now x${reforgeMult(c, piece).toFixed(2)}. ${forgeWhy ?? `The next takes a ${MAT_NAME[TOWER_MATS[TOWER_ORDER[forgeBand - 1]].boss]}.`}`)}
          >
            <span>Reforged {forged}</span>
            <span class="gear-buy-gold">{forged >= TOWER_ORDER.length ? 'Full' : `1 ${MAT_NAME[TOWER_MATS[TOWER_ORDER[forgeBand - 1]].boss]}`}</span>
          </button>
        </div>
      </div>
      {GEAR_LINES[c.classId].filter((l) => l.piece === piece).map((line) => (
        <LineRow key={line.id} line={line} />
      ))}
    </div>
  );
}

/** The materials the climber holds, by tower. */
export function Purse() {
  const c = hero(game);
  const held = TOWER_ORDER.flatMap((t) => [...new Set(Object.values(TOWER_MATS[t]))]).filter((m) => (c.mats[m] ?? 0) > 0);
  if (held.length === 0) return <div class="muted fs14">Monsters drop the materials that raise your gear.</div>;
  return (
    <div class="mat-purse">
      {held.map((m) => (
        <MatChip key={m} mat={m} n={c.mats[m]} />
      ))}
    </div>
  );
}

/** The gear column's body: materials held, then the three pieces. */
export function GearPanel({ plan, build }: { plan: Plan; build: Build }) {
  return (
    <>
      <Purse />
      <div class="plan-slots">
        {PIECES.map((piece) => (
          <PiecePanel key={piece} plan={plan} piece={piece} build={build} />
        ))}
      </div>
    </>
  );
}
