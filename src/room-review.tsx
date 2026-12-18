/** Per-room design approval; isolated from every gameplay save and progress key. */
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '@fontsource/silkscreen/400.css';
import './room-review.css';
import { ROOM_REVIEWS, ROOM_REVIEW_BASELINE, ROOM_REVIEW_BY_ID, ROOM_REVIEW_COUNTS, ROOM_REVIEW_SCHEMA, REVIEW_PLACES } from './room-review-data';
import type { RoomReview } from './room-review-data';

type Decision = 'pending' | 'approved' | 'revise';
interface Review { status: Decision; note: string; updatedAt?: string }
type ReviewMap = Record<string, Review>;
type View = 'pair' | 'before' | 'after';
declare const __ROOM_REVIEW_CANDIDATE__: string;
const CANDIDATE = __ROOM_REVIEW_CANDIDATE__;
const STORAGE_KEY = `tower:room-material-review:v1:${ROOM_REVIEW_BASELINE}:${CANDIDATE}`;
const EMPTY: Review = { status: 'pending', note: '' };
const STATUS: Record<Decision, string> = { pending: 'Pending', approved: 'Approved', revise: 'Revise' };
const TYPE_LABEL: Record<string, string> = { gate: 'Gate', combat: 'Hall', corridor: 'Corridor', bridge: 'Bridge', treasure: 'Treasure', elite: 'Elite', boss: 'Boss' };
declare global { interface Window { __TOWER_ROOM_SCENE__?: string } }

function readReviews(): ReviewMap {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, Review>;
    return Object.fromEntries(Object.entries(stored).filter(([id, value]) => ROOM_REVIEW_BY_ID.has(id) && value && ['pending', 'approved', 'revise'].includes(value.status) && typeof value.note === 'string'));
  } catch { return {}; }
}

/** Reuses just two documents; changing rooms never mounts a 254-room wall. */
function SceneFrame({ entry, variant, figures }: { entry: RoomReview; variant: 'approved' | 'expanded'; figures: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const send = () => frame.current?.contentWindow?.postMessage({ type: 'tower-room-request', id: entry.id, variant, figures }, '*');
  useEffect(send, [entry.id, variant, figures]);
  return <div class="rr-scene-holder"><iframe ref={frame}
    title={`${variant === 'approved' ? 'Before: approved preview' : 'After: proposed graphics'} — ${entry.tower.name}, ${entry.name}`}
    class="rr-scene" src={window.__TOWER_ROOM_SCENE__ ? undefined : './room-scene.html'}
    srcDoc={window.__TOWER_ROOM_SCENE__}
    onLoad={send} sandbox="allow-scripts allow-same-origin" /></div>;
}

function Gallery() {
  const [reviews, setReviews] = useState<ReviewMap>(readReviews);
  const [place, setPlace] = useState('all');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(() => {
    const fromHash = location.hash.slice(1);
    return ROOM_REVIEW_BY_ID.has(fromHash) ? fromHash : ROOM_REVIEWS[0].id;
  });
  const [view, setView] = useState<View>('pair');
  const [figures, setFigures] = useState(true);
  const [storageIssue, setStorageIssue] = useState(false);
  const [notice, setNotice] = useState('');
  const compare = useRef<HTMLDivElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return ROOM_REVIEWS.filter((entry) => (place === 'all' || entry.towerId === place)
      && (type === 'all' || entry.room.type === type)
      && (status === 'all' || (reviews[entry.id]?.status ?? 'pending') === status)
      && (!q || `${entry.name} ${entry.tower.name} ${entry.id} floor ${entry.floorNumber}`.toLocaleLowerCase().includes(q)));
  }, [place, type, status, search, reviews]);
  const current = filtered.find((entry) => entry.id === selectedId) ?? filtered[0];
  const currentIndex = current ? filtered.indexOf(current) : -1;
  const review = current ? (reviews[current.id] ?? EMPTY) : EMPTY;
  const totalApproved = ROOM_REVIEWS.filter((entry) => reviews[entry.id]?.status === 'approved').length;
  const totalRevise = ROOM_REVIEWS.filter((entry) => reviews[entry.id]?.status === 'revise').length;
  const totalPending = ROOM_REVIEWS.length - totalApproved - totalRevise;

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews)); setStorageIssue(false); }
    catch { setStorageIssue(true); }
  }, [reviews]);
  useEffect(() => {
    // Opaque embedded document previews can forbid History API changes. Room
    // selection remains fully functional when a deep link cannot be written.
    if (current) try { history.replaceState(null, '', `#${current.id}`); } catch { /* optional deep link */ }
  }, [current?.id]);
  const choose = (entry: RoomReview) => { setSelectedId(entry.id); setNotice(''); };
  const move = (delta: number) => {
    const next = filtered[currentIndex + delta];
    if (next) choose(next);
  };
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.altKey || event.ctrlKey || event.metaKey || target?.isContentEditable || target?.matches('input, textarea, select')) return;
      if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
    };
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, [filtered, currentIndex]);

  const update = (patch: Partial<Review>) => {
    if (!current) return;
    setReviews((previous) => ({ ...previous, [current.id]: { ...(previous[current.id] ?? EMPTY), ...patch, updatedAt: new Date().toISOString() } }));
    setNotice(patch.status ? `${current.name}: ${STATUS[patch.status].toLocaleLowerCase()}.` : '');
  };
  const nextPending = () => {
    const ordered = [...filtered.slice(currentIndex + 1), ...filtered.slice(0, currentIndex)];
    const next = ordered.find((entry) => !reviews[entry.id] || reviews[entry.id].status === 'pending');
    if (next) choose(next);
    else setNotice('No other pending room in this selection.');
  };
  const exportReviews = () => {
    const output = {
      schema: ROOM_REVIEW_SCHEMA, project: 'Tower', review: 'all-rooms-hybrid-materials',
      baselineCommit: ROOM_REVIEW_BASELINE, candidate: CANDIDATE, candidateState: 'uncommitted-review', exportedAt: new Date().toISOString(),
      totals: { rooms: ROOM_REVIEWS.length, approved: totalApproved, revise: totalRevise, pending: totalPending },
      rooms: ROOM_REVIEWS.map((entry) => ({
        id: entry.id, place: entry.tower.name, floor: entry.floorNumber, room: entry.roomNumber,
        name: entry.name, type: entry.room.type, designId: entry.designId,
        ...reviews[entry.id] ?? EMPTY,
      })),
    };
    const blob = new Blob([JSON.stringify(output, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tower-room-approvals.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Exported tower-room-approvals.json. Attach it in the conversation to share your decisions.');
  };
  const importReviews = async (file?: File) => {
    if (!file) return;
    try {
      const input = JSON.parse(await file.text()) as { schema?: number; baselineCommit?: string; candidate?: string; rooms?: Array<Review & { id: string }> };
      if (input.schema !== ROOM_REVIEW_SCHEMA || input.baselineCommit !== ROOM_REVIEW_BASELINE || input.candidate !== CANDIDATE || !Array.isArray(input.rooms)) throw new Error('This review file belongs to a different graphics candidate, baseline or format.');
      const next: ReviewMap = {};
      for (const item of input.rooms) {
        if (!ROOM_REVIEW_BY_ID.has(item.id) || !['pending', 'approved', 'revise'].includes(item.status) || typeof item.note !== 'string') throw new Error('A room or decision in this file is invalid.');
        next[item.id] = { status: item.status, note: item.note, updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : undefined };
      }
      setReviews((previous) => ({ ...previous, ...next }));
      setNotice(`Imported ${input.rooms.length} room decisions.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not read the review file.'); }
    if (importInput.current) importInput.current.value = '';
  };

  return (
    <div class="rr-app">
      <header class="rr-topbar">
        <div class="rr-brand"><span class="rr-brand-symbol" aria-hidden="true">T</span><span>TOWER<span class="rr-brand-caption">The room collection</span></span></div>
        <span class="rr-draft">Review candidate · uncommitted</span>
        <div class="rr-top-actions">
          <button type="button" class="rr-quiet" onClick={() => importInput.current?.click()}>Import decisions</button>
          <button type="button" class="rr-export" onClick={exportReviews}>Export decisions</button>
          <input ref={importInput} class="rr-hidden" type="file" accept="application/json,.json" onChange={(event) => void importReviews(event.currentTarget.files?.[0])} aria-label="Import a room decision file" />
        </div>
      </header>

      <main>
        <section class="rr-intro">
          <div><p class="rr-eyebrow">A richer world, room by room</p><h1>Every room.<br /><span>Your final say.</span></h1></div>
          <div class="rr-intro-copy"><p>The painted material treatment now reaches every tower, bridge and Blood Moon room. Compare each proposal with the preview you already approved.</p><p class="rr-small-copy">The original pixel characters and room layouts stay in place. These views use native scenery with the same frozen pose, so the material changes are easy to judge.</p></div>
        </section>

        <section class="rr-progress" aria-label="Review progress">
          <div class="rr-total"><strong>{ROOM_REVIEW_COUNTS.rooms}</strong><span>rooms · {ROOM_REVIEW_COUNTS.places} places</span></div>
          <div class="rr-progress-bar" aria-label={`${totalApproved} approved, ${totalRevise} to revise, ${totalPending} pending`}>
            <span class="rr-progress-approved" style={{ width: `${totalApproved / ROOM_REVIEWS.length * 100}%` }} />
            <span class="rr-progress-revise" style={{ width: `${totalRevise / ROOM_REVIEWS.length * 100}%` }} />
          </div>
          <div class="rr-counts"><span><b>{totalApproved}</b> approved</span><span><b>{totalRevise}</b> revise</span><span><b>{totalPending}</b> pending</span></div>
        </section>

        <section class="rr-workspace" aria-label="Room comparison and decisions">
          <aside class="rr-catalog">
            <div class="rr-catalog-head"><h2>Find a room</h2><button type="button" class="rr-reset" onClick={() => { setPlace('all'); setType('all'); setStatus('all'); setSearch(''); }}>Clear filters</button></div>
            <label class="rr-label">Tower or summit<select value={place} onChange={(event) => setPlace(event.currentTarget.value)}><option value="all">All {REVIEW_PLACES.length} places</option>{REVIEW_PLACES.map((entry) => <option key={entry.id} value={entry.id}>{entry.title} ({entry.roomCount})</option>)}</select></label>
            <div class="rr-filter-row">
              <label class="rr-label">Room type<select value={type} onChange={(event) => setType(event.currentTarget.value)}><option value="all">All types</option>{Object.entries(TYPE_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
              <label class="rr-label">Decision<select value={status} onChange={(event) => setStatus(event.currentTarget.value)}><option value="all">All decisions</option>{Object.entries(STATUS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            </div>
            <label class="rr-label">Search<input type="search" value={search} onInput={(event) => setSearch(event.currentTarget.value)} placeholder="Name, floor or room ID" /></label>
            <p class="rr-match-count">{filtered.length} rooms in this selection</p>
            <div class="rr-room-list" role="navigation" aria-label="Rooms in walking order">
              {REVIEW_PLACES.map((group) => {
                const entries = filtered.filter((entry) => entry.towerId === group.id);
                if (!entries.length) return null;
                return <section key={group.id} class="rr-room-group"><h3>{group.title}</h3>{entries.map((entry) => {
                  const decision = reviews[entry.id]?.status ?? 'pending';
                  return <button type="button" key={entry.id} class={`rr-room-choice ${current?.id === entry.id ? 'is-current' : ''}`} aria-current={current?.id === entry.id ? 'true' : undefined} onClick={() => choose(entry)}>
                    <span class="rr-room-number">F{entry.floorNumber}<small>R{entry.roomNumber}</small></span><span class="rr-room-name">{entry.name}<small>{TYPE_LABEL[entry.room.type]}</small></span><span class={`rr-decision-symbol ${decision}`} title={STATUS[decision]} aria-label={STATUS[decision]}>{decision === 'approved' ? '✓' : decision === 'revise' ? '!' : '·'}</span>
                  </button>;
                })}</section>;
              })}
              {!filtered.length && <p class="rr-empty">No rooms match. Clear a filter to continue.</p>}
            </div>
          </aside>

          <div class="rr-review-panel" ref={compare}>
            {current ? <>
              <div class="rr-room-heading"><div><p class="rr-eyebrow">{current.tower.name} · Floor {current.floorNumber} · Room {current.roomNumber}</p><h2>{current.name}</h2></div><span class={`rr-status ${review.status}`}>{STATUS[review.status]}</span></div>
              <div class="rr-comparison-controls"><div class="rr-view-switch" role="group" aria-label="Comparison view"><button type="button" aria-pressed={view === 'pair'} onClick={() => setView('pair')}>Side by side</button><button type="button" aria-pressed={view === 'before'} onClick={() => setView('before')}>Before, large</button><button type="button" aria-pressed={view === 'after'} onClick={() => setView('after')}>After, large</button></div><label class="rr-figures-toggle"><input type="checkbox" checked={figures} onChange={(event) => setFigures(event.currentTarget.checked)} />Show characters</label></div>
              <div class={`rr-comparison rr-view-${view}`}>
                {view !== 'after' && <figure class="rr-image"><figcaption><span>Before</span><small>Approved preview</small></figcaption><SceneFrame entry={current} variant="approved" figures={figures} /></figure>}
                {view !== 'before' && <figure class="rr-image rr-image-after"><figcaption><span>After</span><small>Proposed graphics</small></figcaption><SceneFrame entry={current} variant="expanded" figures={figures} /></figure>}
              </div>
              <div class="rr-scene-meta"><span>{TYPE_LABEL[current.room.type]}{current.moon ? ' · Blood Moon' : ''}{current.hasLadder ? ' · Ladder exit' : ''}</span><code>{current.id}</code></div>
              {current.baselineHasPaintedWall && <p class="rr-baseline-note">This room already uses the approved painted Spire wall. Its before and after views intentionally retain that material.</p>}
              <div class="rr-decision-panel">
                <div class="rr-decision-heading"><h3>Your decision for this room</h3><span>Applies only to {current.name}</span></div>
                <div class="rr-decision-actions"><button type="button" class="rr-approve" aria-pressed={review.status === 'approved'} onClick={() => update({ status: 'approved' })}>Approve this room</button><button type="button" class="rr-revise" aria-pressed={review.status === 'revise'} onClick={() => update({ status: 'revise' })}>Request changes</button><button type="button" class="rr-quiet" onClick={() => update({ status: 'pending' })} disabled={review.status === 'pending'}>Keep pending</button></div>
                <label class="rr-label" for="room-notes">Notes <span class="rr-optional">optional</span><textarea id="room-notes" value={review.note} onInput={(event) => update({ note: event.currentTarget.value })} placeholder="What should change in this room?" rows={3} /></label>
              </div>
              <div class="rr-room-navigation"><button type="button" class="rr-quiet" onClick={() => move(-1)} disabled={currentIndex <= 0}>Previous room</button><span>{currentIndex + 1} of {filtered.length}</span><button type="button" class="rr-next" onClick={() => move(1)} disabled={currentIndex >= filtered.length - 1}>Next room</button><button type="button" class="rr-quiet" onClick={nextPending}>Next pending</button></div>
            </> : <div class="rr-no-result"><h2>No matching rooms</h2><p>Clear a filter to return to the collection.</p></div>}
          </div>
        </section>

        <p class="rr-notice" role="status" aria-live="polite">{notice || '\u00a0'}</p>
        {storageIssue && <p class="rr-storage-warning">This browser cannot save decisions locally. Use Export decisions before closing this page.</p>}
        <footer class="rr-footer"><div><h2>Ready when you are.</h2><p>Decisions are saved in this browser. Export them and attach the JSON file in our conversation to share your approvals. No room is approved until you choose it.</p></div><div class="rr-footer-facts"><span>12 places, including both summits</span><span>Native scenery · frozen frame</span><span>No commits or publication from this gallery</span><code>{CANDIDATE}</code></div></footer>
      </main>
    </div>
  );
}

render(<Gallery />, document.getElementById('room-review-root')!);
