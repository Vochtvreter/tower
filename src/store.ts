import { useEffect, useState } from 'preact/hooks';
import { chooseClass, newSave, startRun, step } from './game/sim';
import type { ClassId, Game, Save } from './game/types';

const KEY = 'tower-save-v1';
const DT = 0.05;

export type Screen = 'class' | 'towers' | 'climb' | 'build';
export type Camera = 'tower' | 'room';

function load(): Save | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const save = JSON.parse(raw) as Save;
    if (save.version !== 1 || !save.chars?.knight || !save.chars?.spellwright || !save.towers?.crooked) return null;
    return save;
  } catch {
    return null;
  }
}

function freshSave(): Save {
  return newSave((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
}

export const game: Game = { save: load() ?? freshSave(), run: null };

export const ui = {
  screen: (game.save.classId ? 'towers' : 'class') as Screen,
  camera: 'tower' as Camera,
  selectedItem: null as number | null,
  selectedSkill: null as string | null,
  confirmReset: false,
};

const listeners = new Set<() => void>();

export function notify() {
  for (const fn of listeners) fn();
}

/** Re-render the calling component whenever the game or UI state changes. */
export function useGame() {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const fn = () => setVersion((v) => (v + 1) % 1_000_000);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
}

export function saveNow() {
  try {
    localStorage.setItem(KEY, JSON.stringify(game.save));
  } catch {
    /* storage unavailable: the game still runs, it just will not persist */
  }
}

/** Run a player action, then persist and redraw. */
export function act(fn: () => void) {
  fn();
  saveNow();
  notify();
}

export function go(screen: Screen) {
  act(() => {
    ui.screen = screen;
    ui.confirmReset = false;
  });
}

export function pickClass(classId: ClassId) {
  act(() => {
    chooseClass(game, classId);
    ui.selectedItem = null;
    ui.selectedSkill = null;
    ui.screen = 'towers';
  });
}

export function enterTower() {
  act(() => {
    if (!game.run || game.run.phase === 'dead' || game.run.phase === 'victory') startRun(game);
    ui.camera = game.run?.phase === 'intro' ? 'tower' : ui.camera;
    ui.screen = 'climb';
  });
}

export function climbAgain() {
  act(() => {
    startRun(game);
    ui.camera = 'tower';
    ui.screen = 'climb';
  });
}

export function setCamera(camera: Camera) {
  ui.camera = camera;
  notify();
}

export function cycleSpeed() {
  act(() => {
    game.save.speed = game.save.speed >= 4 ? 1 : game.save.speed * 2;
  });
}

export function resetProgress() {
  game.save = freshSave();
  game.run = null;
  ui.screen = 'class';
  ui.camera = 'tower';
  ui.selectedItem = null;
  ui.selectedSkill = null;
  ui.confirmReset = false;
  saveNow();
  notify();
}

let last = performance.now();
let acc = 0;
let sinceSave = 0;

function tick() {
  const now = performance.now();
  // Cap catch-up so a long-backgrounded tab does not freeze on return.
  const elapsed = Math.min((now - last) / 1000, 600);
  last = now;
  if (ui.screen !== 'climb' || !game.run) return;

  acc += elapsed * game.save.speed;
  while (acc >= DT && game.run) {
    const phase = game.run.phase;
    const runs = game.save.runCount;
    step(game, DT);
    acc -= DT;
    if (game.save.runCount !== runs) ui.camera = 'tower';
    else if (phase === 'intro' && game.run.phase !== 'intro') ui.camera = 'room';
  }
  sinceSave += elapsed;
  if (sinceSave > 5) {
    sinceSave = 0;
    saveNow();
  }
  notify();
}

export function startLoop() {
  last = performance.now();
  setInterval(tick, 50);
  window.addEventListener('beforeunload', saveNow);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
  });
}
