/**
 * What stops the game until the player deals with it (a newer or unreadable save,
 * another tab, an error), and the error boundary.
 */

import { Component } from 'preact';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { crash, startOverFromBroken, storedSaveText, ui } from '../store';
import { takeTab } from '../tabLock';
import { focusOnce } from './common';

/** A `ref` that selects a box's text as it appears (named, so a redraw does not run it again). */
function selectAll(el: HTMLTextAreaElement | null) {
  el?.select();
}

/**
 * A button that copies some text (a save) to the clipboard. Where the
 * clipboard is out of reach it shows the text, selected, to copy by hand.
 */
export function CopyButton({ label, text, primary }: { label: string; text: () => string; primary?: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | { manual: string }>('idle');
  const copy = () => {
    const value = text();
    const manual = () => setState({ manual: value });
    if (!navigator.clipboard?.writeText) return manual();
    navigator.clipboard.writeText(value).then(() => setState('copied'), manual);
  };
  return (
    <>
      <button type="button" class={`btn small ${primary ? 'primary' : ''}`} onClick={copy}>
        {state === 'copied' ? 'Copied' : label}
      </button>
      {typeof state === 'object' && (
        <textarea class="save-text" readOnly value={state.manual} aria-label="Save to copy" ref={selectAll} />
      )}
    </>
  );
}

/**
 * Catches an error while drawing the page and stops the game with a notice, instead of leaving it half drawn. Anything
 * drawn outside one takes the notice down with it. `bare` leaves nothing in the part's place, for what stands beside
 * the stage, where the notice shows.
 */
export class ErrorBoundary extends Component<{ children: ComponentChildren; bare?: boolean }, { failed: boolean }> {
  state = { failed: false };

  componentDidCatch(error: unknown) {
    this.setState({ failed: true });
    crash(error);
  }

  render() {
    // Never a blank page: the crash notice shows over this, and if it cannot, this still says what to do
    // (a player once saw only the stage's navy after Show: room-bugs T6).
    if (!this.state.failed) return this.props.children;
    if (this.props.bare) return null;
    return (
      <div class="crash-fallback" role="alert">
        <h1>Something broke</h1>
        <p>The page stopped drawing. Your progress is saved: reload to go on.</p>
        <button type="button" class="btn primary" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}

function Card({ title, children, actions }: { title: string; children: ComponentChildren; actions: ComponentChildren }) {
  return (
    <div class="notice-back">
      <section class="notice" role="alertdialog" aria-modal="true" aria-label={title}>
        <h1>{title}</h1>
        <div class="notice-body">{children}</div>
        <div class="notice-actions">{actions}</div>
      </section>
    </div>
  );
}

/** Whatever stops the game until the player deals with it (see `Notice` in the store), over everything else. */
export function NoticeLayer() {
  const n = ui.notice;
  if (!n) return ui.saveWarning && !ui.settingsOpen ? <div class="save-warning" role="alert">{ui.saveWarning}</div> : null;
  const reload = (
    <button type="button" class="btn small primary" onClick={() => location.reload()} ref={focusOnce}>
      Reload
    </button>
  );
  if (n.kind === 'newer') {
    return (
      <Card title="Your save is from a newer version" actions={<>{reload}<CopyButton label="Copy save" text={() => n.raw} /></>}>
        <p>This browser holds progress saved by a newer version of the game than this page, which may be an old copy kept by the browser. Reload to get the newer version.</p>
        <p class="muted">Until then nothing is saved here, so your progress is safe.</p>
      </Card>
    );
  }
  if (n.kind === 'broken') {
    return (
      <Card
        title="Your save could not be read"
        actions={
          <>
            <CopyButton label="Copy old save" text={() => n.raw} />
            <button type="button" class="btn small danger" onClick={startOverFromBroken}>
              Start over
            </button>
          </>
        }
      >
        <p>The progress stored in this browser is not something this version of the game can load.</p>
        <p class="muted">
          {n.backupKey
            ? 'A copy of it is kept in this browser as a backup. Copy it somewhere safe too if you want to keep it, then start over with a new climber.'
            : 'It could not be backed up, so it stays as it is until you start over. Copy it somewhere safe first if you want to keep it.'}
        </p>
      </Card>
    );
  }
  if (n.kind === 'elsewhere') {
    return (
      <Card
        title="The game is open in another tab"
        actions={
          <button type="button" class="btn small primary" onClick={takeTab} ref={focusOnce}>
            Play here
          </button>
        }
      >
        <p>Only one tab plays at a time, so neither can save over the other's progress.</p>
        <p class="muted">Playing here stops the other tab, after it saves.</p>
      </Card>
    );
  }
  return (
    <Card title="Something went wrong" actions={<>{reload}<CopyButton label="Copy save" text={storedSaveText} /></>}>
      <p>The game has stopped. Reload to return to the last successful save.</p>
      <p class="muted notice-error">{n.message}</p>
    </Card>
  );
}
