/** The settings window and the buttons that open it. */

import { useLayoutEffect, useState } from 'preact/hooks';
import { applyGraphicsMode, graphicsModeOf } from '../graphics';
import { parseSave } from '../persist';
import type { Settings } from '../settings';
import { closeSettings, game, go, look, openSettings, replaceSave, resetProgress, setSetting, settings, storedSaveText, tipProps, ui, usageLogText } from '../store';
import { CLASSES } from '../game/data';
import { newClassWaiting } from '../game/sim';
import { focusOnce } from './common';
import { css } from './css';
import { CopyButton } from './Notice';
import { Sprite } from './Sprite';

interface ChoiceProps<K extends keyof Settings> {
  id: K;
  title: string;
  hint: string;
  /** Each choice, with a tip of its own where its label needs one. */
  options: { value: Settings[K]; label: string; tip?: string }[];
  /** What else a pick does beyond storing it (Graphics redraws the art). */
  then?: (value: Settings[K]) => void;
}

/** One setting: what it is, and a row of buttons to pick its value. */
function Choice<K extends keyof Settings>({ id, title, hint, options, then }: ChoiceProps<K>) {
  return (
    <div class="setting">
      {/* What it does is in the tip: seven switches fit one screen without their paragraphs (docs/ui-audit.md, B5). */}
      <div class="setting-text" tabIndex={0} {...tipProps(title, hint)}>
        <h2 id={`setting-${id}`}>{title}</h2>
      </div>
      <div class="seg" role="group" aria-labelledby={`setting-${id}`}>
        {options.map((option) => (
          <button type="button" key={option.label} class={settings[id] === option.value ? 'on' : ''} aria-pressed={settings[id] === option.value} onClick={() => {
            setSetting(id, option.value);
            then?.(option.value);
          }} {...(option.tip ? tipProps(option.label, option.tip) : {})}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A setting on a scale: what it is, a slider and its value. Greyed out while `off`. */
function Slider({ id, title, hint, off }: { id: 'musicVolume'; title: string; hint: string; off: boolean }) {
  const value = settings[id];
  return (
    <div class={`setting ${off ? 'off' : ''}`}>
      {/* What it does is in the tip: seven switches fit one screen without their paragraphs (docs/ui-audit.md, B5). */}
      <div class="setting-text" tabIndex={0} {...tipProps(title, hint)}>
        <h2 id={`setting-${id}`}>{title}</h2>
      </div>
      <div class="slider">
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          disabled={off}
          aria-labelledby={`setting-${id}`}
          aria-valuetext={`${value}%`}
          style={css({ '--fill': `${value}%` })}
          onInput={(e) => setSetting(id, Number((e.currentTarget as HTMLInputElement).value))}
        />
        <output>{value}%</output>
      </div>
    </div>
  );
}

/**
 * Taking progress out of the browser and bringing it back: the save as text
 * to keep somewhere safe or move to another browser, and a box to paste one
 * into. Loading one keeps a backup of the progress it replaces.
 */
function Progress() {
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const load = () => {
    const read = parseSave(text.trim());
    if (read.kind === 'ok') {
      if (!replaceSave(read.save)) setProblem('The save could not be stored in this browser.');
    } else if (read.kind === 'newer') setProblem('That save is from a newer version of the game. Reload to get it first.');
    else if (read.kind === 'retired') setProblem('That save is from before the game changed, and its progress cannot be carried over.');
    else setProblem('That is not a save this game can read.');
  };
  return (
    <div class="setting progress">
      <div class="setting-text">
        <h2 id="setting-progress" tabIndex={0} {...tipProps('Your progress', 'Copy it to keep it safe or to move it to another browser.')}>Your progress</h2>
      </div>
      <div class="setting-actions" role="group" aria-labelledby="setting-progress">
        <CopyButton label="Copy save" text={storedSaveText} />
        <button type="button" class={`btn small ${loading ? 'on' : ''}`} aria-expanded={loading} onClick={() => setLoading(!loading)}>
          Load a save
        </button>
      </div>
      {loading && (
        <div class="save-load">
          <textarea
            class="save-text"
            value={text}
            placeholder="Paste a copied save here"
            aria-label="Save to load"
            onInput={(e) => {
              setText((e.currentTarget as HTMLTextAreaElement).value);
              setProblem('');
            }}
          />
          <div class="row">
            <button type="button" class="btn small danger" disabled={!text.trim()} onClick={load}>
              Replace my progress
            </button>
            <span class={problem ? 'bad' : 'muted'}>{problem || 'The progress you have now is kept as a backup in this browser.'}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Usage data (src/usage.ts): on or off, and the log kept in this browser to
 * copy out, so a player can send it along with what they found confusing.
 */
function Usage() {
  return (
    <div class="setting">
      {/* One row like the others, its sentence in the tip (playtest round 3: Settings did not fit 720 px). */}
      <div class="setting-text" tabIndex={0} {...tipProps('Usage data', "Anonymous: which screens and buttons are used and how your climbs go (where they end, their forecast, your climber's build and what you buy), sent to the developer to make the game easier to find your way around and to balance it. A random id for this browser, no typed text, no names. Copy usage log copies what this browser has kept.")}>
        <h2 id="setting-usage">Usage data</h2>
      </div>
      <div class="setting-actions">
        <div class="seg" role="group" aria-labelledby="setting-usage">
          {[true, false].map((value) => (
            <button type="button" key={String(value)} class={settings.usage === value ? 'on' : ''} aria-pressed={settings.usage === value} onClick={() => setSetting('usage', value)}>
              {value ? 'On' : 'Off'}
            </button>
          ))}
        </div>
        <CopyButton label="Copy usage log" text={usageLogText} />
      </div>
    </div>
  );
}

/** Brings the question into view: the window's last row grows by it, under the fold on a laptop. */
const intoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

/** Switching to the other class, and starting over. Only once a class is chosen. */
function Climber() {
  if (!game.save.classId) return null;
  return (
    <div class="setting" ref={ui.confirmReset ? intoView : undefined}>
      <div class="setting-text">
        <h2 id="setting-climber">Climber</h2>
        {ui.confirmReset && <div class="muted">Erase every climber, their gear and every tower cleared? This cannot be undone.</div>}
      </div>
      <div class="setting-actions" role="group" aria-labelledby="setting-climber">
        {ui.confirmReset ? (
          <>
            <button type="button" class="btn small danger" onClick={resetProgress}>
              Erase everything
            </button>
            {/* As wide as the button that asked, so it stands where that one stood: a second press there keeps everything. */}
            <button type="button" class="btn small reset-spot" onClick={() => look(() => { ui.confirmReset = false; })}>
              Keep
            </button>
          </>
        ) : (
          <>
            <button type="button" class={`btn small ${newClassWaiting(game.save) ? 'has-news' : ''}`} onClick={() => go('class')} {...tipProps('Change class', `Climb with another climber. Each keeps their own levels and build.${newClassWaiting(game.save) ? ` ${CLASSES[newClassWaiting(game.save)!].name} has joined.` : ''}`)}>
              {newClassWaiting(game.save) && <i class="upg-dot" aria-hidden="true" />}
              Change class
            </button>
            <button type="button" class="btn small danger-line reset-spot" onClick={() => look(() => { ui.confirmReset = true; })}>
              Reset all progress
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** The button that opens the settings window: a cog in the top bar, a labelled button elsewhere. */
export function SettingsButton({ label }: { label?: boolean }) {
  // A class that has joined and not been seen yet marks the button, until the class select is opened (QA systems 2.14).
  const joined = newClassWaiting(game.save);
  return (
    <button
      type="button"
      class={`${label ? 'btn small corner-settings' : 'btn small icon'} ${joined ? 'has-news' : ''}`}
      aria-label="Settings"
      onClick={openSettings}
      {...(joined
        ? tipProps('Settings', `${CLASSES[joined].name} has joined: Settings › Change class.`)
        : label
          ? {}
          : tipProps('Settings', 'Graphics, sound, music, the view a climb starts in, motion, usage data, and copying or loading your progress.'))}
    >
      {joined && <i class="upg-dot" aria-hidden="true" />}
      <Sprite name="cog" size={label ? 16 : 20} />
      {label && 'Settings'}
    </button>
  );
}

/** The last press landed beside the window: a drag out of it (text selected in a pasted save) ends in a click there too, and must not close it. */
let pressedBeside = false;

/** The settings window. Open on any screen; the climb keeps going behind it. */
export function SettingsWindow() {
  const open = ui.settingsOpen;
  // Listen from the moment the window is on screen, so Escape works straight away.
  useLayoutEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeSettings();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  if (!open) return null;
  return (
    <div class="settings-back" onPointerDown={(e) => (pressedBeside = e.target === e.currentTarget)} onClick={(e) => pressedBeside && e.target === e.currentTarget && closeSettings()}>
      <section class="settings" role="dialog" aria-modal="true" aria-label="Settings">
        <header class="settings-head">
          <h1>Settings</h1>
          <button type="button" class="btn small" onClick={closeSettings} ref={focusOnce}>
            Close
          </button>
        </header>
        {ui.saveWarning && <p role="alert">{ui.saveWarning}</p>}
        {/* A climber who has joined puts the Climber row first, where its marked Change class is seen (playtest Blood Moon
            round 2: on a phone it sat under the fold and the cog's dot led nowhere). */}
        {newClassWaiting(game.save) && <Climber />}
        <Choice
          id="graphics"
          title="Graphics"
          hint="Enhanced: painted walls in every tower and polished pixel figures. Classic: the original pixel art. Only the look changes; switch at any time."
          options={[
            { value: 'enhanced', label: 'Enhanced' },
            { value: 'classic', label: 'Classic' },
          ]}
          then={(value) => applyGraphicsMode(graphicsModeOf(value))}
        />
        <Choice
          id="sound"
          title="Sound effects"
          hint="Swings, spells, enemy attacks and the sounds of the climb."
          options={[
            { value: true, label: 'On' },
            { value: false, label: 'Off' },
          ]}
        />
        <Choice
          id="music"
          title="Music"
          hint="A theme for the gate, one for each tower and one for its boss."
          options={[
            { value: true, label: 'On' },
            { value: false, label: 'Off' },
          ]}
        />
        <Slider id="musicVolume" title="Music volume" hint={settings.music ? 'How loud the music plays under the sound effects.' : 'Music is switched off.'} off={!settings.music} />
        <Choice
          id="defaultView"
          title="Default view"
          hint="The view a climb opens on until you pick one with the Map and Room buttons. After that the camera stays where you put it, at the gate too."
          options={[
            { value: 'tower', label: 'Map' },
            { value: 'room', label: 'Room' },
          ]}
        />
        <Choice
          id="motion"
          title="Motion"
          hint="How many frames the game draws a second: 60 when smooth, 30 when light. Light leaves more of the computer to videos and pages open beside it; the climb goes just as fast either way."
          options={[
            { value: 'smooth', label: 'Smooth · 60', tip: 'The game draws 60 frames a second.' },
            { value: 'light', label: 'Light · 30', tip: 'The game draws 30 frames a second: motion is a little less smooth, and more of the computer is left to videos and pages open beside it. The climb goes just as fast.' },
          ]}
        />
        <Choice
          id="numbers"
          title="Damage numbers"
          hint="The numbers that rise over the enemy as it is hit: every hit, its critical hits only, or none. Words, gold and your own numbers still show."
          options={[
            { value: 'all', label: 'All' },
            { value: 'crits', label: 'Crits only' },
            { value: 'off', label: 'Off' },
          ]}
        />
        <Choice
          id="faceoff"
          title="Final boss face-off"
          hint="The scene before an attempt on the final boss: in full every time, in full the first time and only its last frame after, or never."
          options={[
            { value: 'always', label: 'Always' },
            { value: 'first', label: 'First time' },
            { value: 'never', label: 'Never' },
          ]}
        />
        <Usage />
        <Progress />
        {!newClassWaiting(game.save) && <Climber />}
        <div class="settings-foot muted">Settings are kept in this browser. Resetting progress does not change them.</div>
      </section>
    </div>
  );
}
