/**
 * The dials page (`dials.html`, or `?dials` on the game's address): every
 * tuning dial with its value and what it is for, and the figures they make.
 * A value can be changed on the page to see what it moves; nothing is saved
 * and the game is not touched, and the changes can be copied as a tuning set
 * for `scripts/tune.cjs`.
 */

import { useState } from 'preact/hooks';
import { DIALS, matchDials, resetTuning } from '../game/tuning';
import type { Dial } from '../game/tuning';
import { figures } from './figures';
import type { Figure } from './figures';
import { dataNotes, isSecret, num, sections, skillNotes } from './sheet';
import type { Cell, Section } from './sheet';
import { DATA_SRC, SKILLS_SRC } from './sources';

const NOTES = { ...dataNotes(DATA_SRC), ...skillNotes(SKILLS_SRC) };
/** The dials the page shows: every one but a secret class's. */
const SHOWN = DIALS.filter((d) => !isSecret(d.id));
export const SECTIONS = sections(SHOWN, NOTES);
const FAMILIES = new Set(SHOWN.map((d) => d.family)).size;

/** The figures the page shows, as the dials make them now. */
export function shownFigures(): Figure[] {
  return figures().filter((f) => !isSecret(f.id));
}

/** A note with its `code` spans set as code. */
function Note({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}</>;
}

function changed(d: Dial): boolean {
  return d.get() !== d.def;
}

/** Whether a dial is wanted by the search: its id, its note or its section's title, or a `*` pattern on ids. */
function wanted(q: string, d: Dial, section: Section, note?: string): boolean {
  if (!q) return true;
  if (q.includes('*')) return matchDials(q).includes(d);
  const s = q.toLowerCase();
  return d.id.toLowerCase().includes(s) || !!note?.toLowerCase().includes(s) || section.title.toLowerCase().includes(s);
}

function Value({ cell, onSet }: { cell: Cell; onSet: () => void }) {
  const d = cell.dial;
  const v = d.get();
  return (
    <input
      class={`dv${changed(d) ? ' dv-changed' : ''}`}
      data-id={d.id}
      value={num(v)}
      title={`${d.id}\ndefault ${num(d.def)}${cell.note ? `\n\n${cell.note}` : ''}`}
      size={Math.max(4, num(v).length + 1)}
      onChange={(e) => {
        const text = (e.target as HTMLInputElement).value.trim().replace(/,/g, '');
        const n = text === '' ? d.def : Number(text);
        if (Number.isFinite(n)) d.set(n);
        onSet();
      }}
    />
  );
}

function SectionView({ s, q, onSet }: { s: Section; q: string; onSet: () => void }) {
  const l = s.layout;
  const show = (c: Cell | undefined) => !!c && wanted(q, c.dial, s, c.note);
  let body;
  if (l.kind === 'list') {
    const items = l.items.filter((i) => show(i.cell));
    if (!items.length) return null;
    body = (
      <table class="dt dt-list">
        <tbody>
          {items.map((i) => (
            <tr key={i.cell.dial.id}>
              <th>{i.label}</th>
              <td class="num">
                <Value cell={i.cell} onSet={onSet} />
              </td>
              <td class="dnote">
                <Note text={i.cell.note} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  } else if (l.kind === 'ranked') {
    const rows = l.rows.filter((r) => show(r.value) || show(r.rank));
    if (!rows.length) return null;
    body = (
      <table class="dt dt-list">
        <thead>
          <tr>
            <th>number</th>
            <th class="num">rank 1</th>
            <th class="num">+ a rank</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th>{r.label}</th>
              <td class="num">
                <Value cell={r.value} onSet={onSet} />
              </td>
              <td class="num">{r.rank ? <Value cell={r.rank} onSet={onSet} /> : null}</td>
              <td class="dnote">
                <Note text={r.value.note} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  } else if (l.kind === 'groups') {
    const groups = l.groups.map((g) => ({ ...g, items: g.items.filter((i) => show(i.cell)) })).filter((g) => g.items.length);
    if (!groups.length) return null;
    body = (
      <div class="dgroups">
        {groups.map((g) => (
          <table class="dt dt-list" key={g.label}>
            <thead>
              <tr>
                <th colSpan={2}>{g.label}</th>
              </tr>
            </thead>
            <tbody>
              {g.items.map((i) => (
                <tr key={i.cell.dial.id}>
                  <th>{i.label}</th>
                  <td class="num">
                    <Value cell={i.cell} onSet={onSet} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    );
  } else {
    const rows = l.rows.filter((r) => Object.values(r.cells).some(show));
    if (!rows.length) return null;
    body = (
      <div class="dscroll">
        <table class="dt dt-grid">
          <thead>
            <tr>
              <th />
              {l.cols.map((c) => (
                <th class="num" key={c}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th>{r.label}</th>
                {l.cols.map((c) => (
                  <td class={`num${show(r.cells[c]) ? '' : ' dim'}`} key={c}>
                    {r.cells[c] ? <Value cell={r.cells[c]} onSet={onSet} /> : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <section class="dsec" id={s.id}>
      <h2>
        {s.title} <span class="dcount">{s.dials.length}</span>
      </h2>
      {body}
    </section>
  );
}

function isNum(v: string | number | undefined): boolean {
  return typeof v === 'number' || /^[\d.,-]+$/.test(String(v));
}

function FigureView({ f }: { f: Figure }) {
  return (
    <section class="dsec" id={f.id}>
      <h2>{f.title}</h2>
      <p class="dnote">
        <Note text={f.note} />
      </p>
      <div class="dscroll">
        <table class="dt dt-grid dt-fig">
          <thead>
            <tr>
              {f.cols.map((c, j) => (
                <th class={isNum(f.rows[0]?.[j]) ? 'num' : ''} key={c}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {f.rows.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td class={isNum(v) ? 'num' : ''} key={j}>
                    {typeof v === 'number' ? v.toLocaleString('en-US', { maximumSignificantDigits: Math.max(4, String(Math.round(v)).length) }) : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** The dials changed on the page, as a tuning set. */
function tuningSet(): Record<string, number> {
  return Object.fromEntries(SHOWN.filter(changed).map((d) => [d.id, d.get()]));
}

export function DialsPage() {
  const [q, setQ] = useState(() => new URLSearchParams(location.search).get('q') ?? '');
  const [, setTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const onSet = () => setTick((t) => t + 1);
  const figs = shownFigures();
  const nChanged = SHOWN.filter(changed).length;
  const figsShown = q ? figs.filter((f) => f.title.toLowerCase().includes(q.toLowerCase())) : figs;

  return (
    <div class="dials">
      <header class="dhead">
        <h1>
          Tower <span>dials</span>
        </h1>
        <input
          class="dsearch"
          type="search"
          placeholder="Search ids and notes, or a pattern like enemy.*.hp"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          autofocus
        />
        <span class="dstat">
          {SHOWN.length} dials in {FAMILIES} families{nChanged ? ` · ${nChanged} changed here` : ''}
        </span>
        {nChanged ? (
          <>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(JSON.stringify(tuningSet(), null, 2)).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                });
              }}
            >
              {copied ? 'Copied' : 'Copy as tuning set'}
            </button>
            <button
              type="button"
              onClick={() => {
                resetTuning();
                onSet();
              }}
            >
              Reset
            </button>
          </>
        ) : null}
        <a href="./">Back to the game</a>
      </header>
      <div class="dbody">
        <nav class="dnav">
          <div class="dnav-h">Dials</div>
          {SECTIONS.map((s) => (
            <a href={`#${s.id}`} key={s.id}>
              {s.title}
            </a>
          ))}
          <div class="dnav-h">What they make</div>
          {figs.map((f) => (
            <a href={`#${f.id}`} key={f.id}>
              {f.title}
            </a>
          ))}
        </nav>
        <main class="dmain">
          <p class="dintro">
            Every tuning number in the game (<code>src/game/tuning.ts</code>), as the game plays it. Hover a value for its id, default and note. A value can be
            changed here to see what it moves in the figures below; nothing is saved and the game is not touched. Changes can be copied as a tuning set for{' '}
            <code>node scripts/tune.cjs run --set '…'</code> (inline or saved as a file).
          </p>
          {SECTIONS.map((s) => (
            <SectionView key={s.id} s={s} q={q} onSet={onSet} />
          ))}
          {figsShown.length ? <h1 class="dpart">What the dials make</h1> : null}
          {figsShown.map((f) => (
            <FigureView key={f.id} f={f} />
          ))}
        </main>
      </div>
    </div>
  );
}
