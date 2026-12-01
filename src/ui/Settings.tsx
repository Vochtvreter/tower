import { useLayoutEffect } from 'preact/hooks';
import type { Settings } from '../settings';
import { closeSettings, openSettings, setSetting, settings, tipProps, ui } from '../store';
import { css } from './css';
import { Sprite } from './sprites';

function focusOnce(el: HTMLElement | null) {
  if (!el || el.dataset.focused) return;
  el.dataset.focused = '1';
  el.focus();
}

interface ChoiceProps<K extends keyof Settings> {
  id: K;
  title: string;
  hint: string;
  options: { value: Settings[K]; label: string }[];
}

/** One setting: what it is, and a row of buttons to pick its value. */
function Choice<K extends keyof Settings>({ id, title, hint, options }: ChoiceProps<K>) {
  return (
    <div class="setting">
      <div class="setting-text">
        <h2 id={`setting-${id}`}>{title}</h2>
        <div class="muted">{hint}</div>
      </div>
      <div class="seg" role="group" aria-labelledby={`setting-${id}`}>
        {options.map((option) => (
          <button type="button" key={option.label} class={settings[id] === option.value ? 'on' : ''} aria-pressed={settings[id] === option.value} onClick={() => setSetting(id, option.value)}>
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
      <div class="setting-text">
        <h2 id={`setting-${id}`}>{title}</h2>
        <div class="muted">{hint}</div>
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

/** The button that opens the settings window: a cog in the top bar, a labelled button elsewhere. */
export function SettingsButton({ label }: { label?: boolean }) {
  return (
    <button type="button" class={label ? 'btn small corner-settings' : 'btn small icon'} aria-label="Settings" onClick={openSettings} {...(label ? {} : tipProps('Settings', 'Sound effects, music and the view a climb starts in.'))}>
      <Sprite name="cog" size={label ? 16 : 20} />
      {label && 'Settings'}
    </button>
  );
}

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
    <div class="settings-back" onClick={(e) => e.target === e.currentTarget && closeSettings()}>
      <section class="settings" role="dialog" aria-modal="true" aria-label="Settings">
        <header class="settings-head">
          <h1>Settings</h1>
          <button type="button" class="btn small" onClick={closeSettings} ref={focusOnce}>
            Close
          </button>
        </header>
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
          hint="The view that follows a climb when it starts. You can still switch at any time with the Tower and Room buttons."
          options={[
            { value: 'tower', label: 'Tower' },
            { value: 'room', label: 'Room' },
          ]}
        />
        <div class="settings-foot muted">Kept in this browser. Resetting progress does not change them.</div>
      </section>
    </div>
  );
}
