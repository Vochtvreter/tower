/**
 * The game loop: once a frame (and twice a second in a background tab) the
 * climb moves on at the game's speed, catching up in bigger steps after time
 * away, the camera takes its step, sounds and music follow, and the page
 * redraws. `startLoop` also starts sound, claims the tab, watches for the
 * player (time away, `away.ts`) and saves on leaving.
 */

import { alchemyBusy, alchemyMade, firstBossFight, hero, idleAtGate, isAttempt, planStep, restRift, settleSpeed, spendWarp, statsAt, step, tickAlchemy, touchGate } from '../game/sim';
import { MAT_NAME, PLAN_GOLD, PLAN_XP, TOWERS } from '../game/data';
import type { Run } from '../game/types';
import { initAudio } from '../audio';
import { drawnFrame, holdPreactWork, runEffects } from '../drawnFrame';
import { MOTION_FPS, drawGate } from '../frameRate';
import { initMusic, setTune } from '../music';
import { viewAfter } from '../settings';
import { claimTab } from '../tabLock';
import { initSound, play } from '../sound';
import { soundSnap, soundsSince } from '../soundEvents';
import { musicGain, tuneFor } from '../tunes';
import { backAtGate, endingDue, markClimbStart, playBloodMoon, playEnding, settleUnderway, warpSpent } from './actions';
import { moveCamera, stepCamera } from './camera';
import { notify, notifySoon, redrawFrame, redrawMissed } from './redraw';
import { crash, saveNow } from './saving';
import { game, live, setTab, settings, ui } from './state';
import { checkTip, toast, watchTouches } from './tips';
import { stepMarks, stepVision, watchFinds, watchStones } from './upgrades';
import { startUsageWatch, watchUsage } from './usage';
import { MAX_AWAY, startAwayWatch, watchAway, watching } from './away';

/** A plan step's thing in words. */
const planWhat = (what: string) => (what === PLAN_GOLD ? 'gold' : what === PLAN_XP ? 'experience' : MAT_NAME[what] ?? what);

/** A climb on its way out of its tower's first clear (not an attempt on the final boss). */
function firstClear(run: Run): boolean {
  return !isAttempt(run) && run.beatenBefore < TOWERS[run.towerId].floors.length;
}

/** Under this share of its health, a tower's boss on its first clear is fought in real seconds (`finishing`). */
const FINISH_SHARE = 0.25;

/**
 * The last stretch of a tower's first clear: its boss under a quarter of its health and the climber further from
 * falling than it is. It is played in real seconds at any speed, so the kill is seen (round 4 ux T6: four players
 * never saw a boss die; at 4x the stretch was over in a glance). The climb takes the same game steps, so nothing in
 * it changes; it only takes longer to watch, and no warp is spent on it.
 */
function finishing(run: Run): boolean {
  const e = run.enemy;
  if (game.save.speed <= 1 || !e || !firstBossFight(run) || run.phase !== 'fight') return false;
  const share = Math.max(0, e.hp) / e.maxHp;
  return share < FINISH_SHARE && run.hp / statsAt(game).maxHp > share;
}

/** The page's own title, and the title while a tower's boss is fought for its first clear (it reaches a player in another tab). */
const BASE_TITLE = typeof document !== 'undefined' ? document.title : '';
function titleFor(run: Run | null): string {
  return run && firstBossFight(run) ? `⚔ ${run.enemy!.name} · ${BASE_TITLE}` : BASE_TITLE;
}

/** A player seen this recently is taken to be at the screen (the clear's card holds the countdown for them). */
const PRESENT_SECONDS = 20;
/**
 * A player seen this recently, whose tab has stayed shown and in front since, may be watching a boss fight without
 * touching anything: the act's ending plays for them as the victory banner ends, with no click to wake it (playtest
 * round 3, Nico: it waited for the OK on the clear's card). A fight on the Eclipse runs two to four minutes.
 */
const WATCHING_SECONDS = 300;

const DT = 1 / 60;
/** Further behind than this (in game seconds), the climb catches up in the bigger steps forecasts use. */
const CATCH_UP_AFTER = 1;
const CATCH_UP_DT = 0.05;
/** Milliseconds a visible tab spends catching up per frame; the rest waits for the next frames, so the page never freezes. */
const CATCH_UP_BUDGET_MS = 8;

let last = performance.now();
let behind = false;
/** Whether the climb is still catching up on time the page did not play as this frame ends: the room it shows meanwhile is not one the player has watched. */
export const catchingUp = (): boolean => behind;

/** Run a step of the loop; an error stops the game with a notice instead of freezing the page. */
function guarded(fn: () => void) {
  if (ui.notice?.kind === 'crash') return;
  try {
    fn();
  } catch (e) {
    crash(e);
  }
}
let acc = 0;
let sinceSave = 0;
/** What the run looked like the last time sounds were worked out. */
let heard = soundSnap(game);

/** The alchemist's work for `elapsed` real seconds while the climbs are held (meditating, a scene): at 1x, as at the gate. */
function workAtGate(elapsed: number) {
  const c = hero(game);
  if (!alchemyBusy(c)) return;
  const made = alchemyMade(c);
  tickAlchemy(c, elapsed);
  if (alchemyMade(c) !== made) notifySoon();
  sinceSave += elapsed;
  if (sinceSave > 5) {
    sinceSave = 0;
    saveNow();
  }
}

function advance() {
  const now = performance.now();
  // Time away is made up for by playing it only up to a point (store/away.ts pays for the rest).
  const elapsed = Math.min((now - last) / 1000, MAX_AWAY);
  last = now;
  behind = false;
  setTune(live() ? tuneFor(ui.screen, game.run, !!ui.meditation) : null);
  // The tab's title names a first clear's boss while it is fought, inside the game's frame like every other change: asked
  // before the frames that end early, or it stood on after the fight (meditating, or another tab playing on).
  const title = titleFor(live() ? game.run : null);
  if (document.title !== title) document.title = title;
  const cameraStepped = stepCamera();
  checkTip();
  if (!ui.counting) stepVision();
  stepMarks();
  watchUsage();
  // How long the player has been gone: earnings fall after a while (docs/specs/idle.md).
  // A gap too long to play through (a frozen tab, a sleeping computer) is paid for as time away instead.
  // A climb the game closed on ends where it stood (once, before the time it was closed is counted).
  settleUnderway();
  const { gap, paid } = watchAway(elapsed);
  watchStones(paid || !live());
  watchFinds(paid || !live());
  // The act's ending plays once the player is there to see the last blood tower's first clear (blood-moon.md, B22).
  const away = game.away ?? 0;
  if (live() && !document.hidden && (away < PRESENT_SECONDS || (away < WATCHING_SECONDS && watching())) && endingDue()) playEnding();
  // So does the Blood Moon's rising after a win in a tab in the background (`backAtGate`).
  if (ui.moonDue && live() && !document.hidden && !ui.settingsOpen && !ui.meditation && !ui.faceoff && !ui.ending && !ui.counting) playBloodMoon();
  // While the climbs of time away are counted the game stands as it is, and the seconds that takes are climbed after
  // (at the gate the rest's line runs on meanwhile, `GateRest`).
  if (ui.counting) {
    acc = gap ? 0 : Math.min(acc + elapsed * game.save.speed, MAX_AWAY * game.save.speed);
    ui.counting.waited = acc / game.save.speed;
    heard = soundSnap(game);
    redrawFrame(true, cameraStepped);
    return;
  }
  if (paid) heard = soundSnap(game);
  // While meditating the climber sits still at the gate: the next climb waits (the one thing that stops the climbs).
  // The Towers screen is a tab to look at like the others, and the climb goes on behind it; the class select holds it.
  if (ui.screen === 'class' || !game.run || !live() || ui.meditation || ui.faceoff || ui.bloodMoon || ui.ending) {
    acc = 0;
    // The alchemist works on at the gate whatever the climber does (`step` ticks it there too): research, the still
    // and condensing do not wait for a climber who meditates or watches a scene (the owner found research stalled).
    if (ui.screen !== 'class' && game.run && live() && game.save.classId) workAtGate(elapsed);
    heard = soundSnap(game);
    redrawFrame(false, cameraStepped);
    return;
  }

  // Faster than 1x only while the climber's warp runs (a class changed since, say).
  if (settleSpeed(game.save, hero(game))) notify();
  // A first clear shown at its gate waits for a player who is there to answer it (playtest round 3: the countdown
  // started a climb under the Stay / Travel card). A tab left alone farms on, as the owner wants (f2e96ae).
  // Nothing else holds the gate: not Settings, not the Upgrades window (the owner's call: climbs loop).
  if (game.run.phase === 'gate' && hero(game).newClear === game.run.towerId && (game.away ?? 0) < PRESENT_SECONDS) touchGate(game);
  acc = gap ? 0 : Math.min(acc + elapsed * game.save.speed, MAX_AWAY * game.save.speed);
  // A long way behind (back from another tab or a sleep), the climb catches up in bigger
  // steps and, while the page is on screen, a few milliseconds per frame, so it never freezes.
  const catchUp = acc > CATCH_UP_AFTER;
  const budgeted = !document.hidden;
  const from = performance.now();
  let steps = 0;
  let changed = false;
  // What the alchemist finishes in these steps shows on the held pages too.
  const made = alchemyMade(hero(game));
  const planDone = hero(game).plan?.finished ?? 0;
  while (acc >= DT && game.run) {
    if (budgeted && (++steps & 31) === 0 && performance.now() - from > CATCH_UP_BUDGET_MS) break;
    const dt = acc > CATCH_UP_AFTER ? CATCH_UP_DT : DT;
    const before = game.run.phase;
    const towerBefore = game.run.towerId;
    // Waiting at the gate with no countdown a step changes nothing, so there is nothing to redraw.
    if (!idleAtGate(game)) changed = true;
    // The gate's countdown is in real seconds at every speed (time to reach Meditate at 4x), so it takes
    // a step's real time; and the climb is not moving there, so the warp and the rift's rest wait too.
    // A tower's first clear is held as long in real seconds at any speed, so the kill and the banner are seen at
    // 4x too (playtest round 3: three players saw the banner and never the blow). Only the first: farming is not.
    const gate = before === 'gate' || (before === 'victory' && firstClear(game.run));
    // A first clear's last blows take the same step in game time, paid for in real time (`finishing`).
    const finish = !gate && finishing(game.run);
    step(game, gate ? dt / game.save.speed : dt);
    acc -= finish ? dt * game.save.speed : dt;
    // A warp pays for what the climb gains beyond 1x while it moves, never while it waits at the gate.
    if (!gate && !finish && game.save.speed > 1) {
      const speed = game.save.speed;
      if (spendWarp(game.save, hero(game), dt)) {
        // The rest of the time owed was counted at the warp's speed: at 1x it is that much less.
        acc /= speed;
        warpSpent();
      }
    }
    // The rift's places rest in climbing time, warp or not; one that wakes may crave something.
    if (!gate && restRift(hero(game), dt)) notifySoon();
    const after = game.run.phase;
    if (after !== before) {
      // Once a climb is under way the camera goes to the player's view (the last picked, or the default); the gate leaves it be.
      const view = viewAfter(before, after, settings, ui.view);
      if (view) moveCamera(view);
      if (after === 'gate') {
        backAtGate();
        saveNow();
      }
      // A climb that set off by itself starts from here.
      if (before === 'gate') markClimbStart();
      // A climber who moves on has set off in the next tower (`onwardTower`): say so, since nobody pressed anything.
      if (before === 'gate' && game.run.towerId !== towerBefore) {
        ui.confirmTravel = null;
        const planned = planStep(hero(game));
        toast(planned?.tower === game.run.towerId ? `Plan: farming ${planWhat(planned.what)} in ${TOWERS[game.run.towerId].name}.` : `Moving on to ${TOWERS[game.run.towerId].name}.`, 'good', 5000);
        saveNow();
        notify();
      }
    }
  }
  behind = acc > CATCH_UP_AFTER;
  if (game.save.classId && alchemyMade(hero(game)) !== made) notifySoon();
  // A step of the farming plan done: say so, and what comes next.
  const plan = game.save.classId ? hero(game).plan : undefined;
  if (plan && (plan.finished ?? 0) > planDone && plan.last) {
    const next = plan.steps[0];
    toast(`Plan: ${plan.last.n.toLocaleString('en-US')} ${planWhat(plan.last.what)} gathered.${next ? ` Next: ${planWhat(next.what)}.` : ' The plan is done.'}`, 'good', 6000);
    notify();
  }
  sinceSave += elapsed;
  if (sinceSave > 5) {
    sinceSave = 0;
    saveNow();
  }
  // Sounds for what just happened, unless the tab was away and this was a long catch-up.
  const sounds = soundsSince(heard, game);
  heard = soundSnap(game);
  if (settings.sound && !document.hidden && elapsed < 0.5 && !catchUp) for (const name of sounds) play(name, game.save.speed);
  redrawFrame(changed, cameraStepped);
}

export function startLoop() {
  last = performance.now();
  drawGate.setRate(MOTION_FPS[settings.motion]);
  initAudio(() => settings.sound || musicGain(settings.music, settings.musicVolume) > 0);
  initSound(settings.sound);
  initMusic(settings.music, settings.musicVolume);
  // The next frame is asked for first, so an error in this one cannot stop the loop.
  // Frames past the setting's rate (60 a second, or 30 with light motion) are skipped: the climb keeps its own time.
  // Everything the page changes, it changes in those frames: the climb's redraw, Preact's renders and effects,
  // and the CSS animations, which move in the frames drawn, the loops on a beat (drawnFrame.ts, beat.ts).
  holdPreactWork();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (!drawGate.drawsAt(now)) return;
    drawnFrame(now, () => guarded(advance));
  };
  requestAnimationFrame(frame);
  // Animation frames stop in background tabs; this keeps the climb going there.
  setInterval(() => {
    if (!document.hidden) return;
    runEffects();
    guarded(advance);
  }, 500);
  claimTab(
    (state) => {
      setTab(state);
      if (state === 'elsewhere' && !ui.notice) ui.notice = { kind: 'elsewhere' };
      // Start timing from now, not from when the tab was last playing.
      last = performance.now();
      notify();
    },
    (canSave) => {
      if (canSave) saveNow();
    },
  );
  watchTouches();
  startUsageWatch();
  startAwayWatch();
  window.addEventListener('beforeunload', saveNow);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
    else redrawMissed();
  });
}
