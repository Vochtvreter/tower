/**
 * What the player does outside the Upgrades window: screens, picking a class,
 * travelling, setting off and retreating, speed, settings and
 * a progress reset. Also what the store notes as a climb sets off and comes
 * back (`markClimbStart`, `backAtGate`), which the loop calls too.
 */

import { AWAY_GRACE_MINUTES, LAST_SUMMIT, TOWERS, TOWER_ORDER } from '../game/data';
import { activateWarp, attemptFinal, summitNow, beginClimb, chooseClass, classProblem, climbing, seeClasses, endClimb, enterTower, hero, resumeClimb, seeClear, setHunt, setOnward, levelsReady, recordClimb, retreat, speedProblem, topUpCravings, totalRooms, towerOpen } from '../game/sim';
import type { Character, ClassId } from '../game/types';
import { STAT_IDS } from '../game/types';
import type { AbsencePay } from '../game/absence';
import { placeAt } from '../game/forecast';
import { claimMilestones } from '../milestones';
import { MOTION_FPS, drawGate } from '../frameRate';
import { setMusic } from '../music';
import type { Settings } from '../settings';
import { play, setSoundEnabled } from '../sound';
import { jumpCamera } from './camera';
import { notify } from './redraw';
import { act, keepFound, look, saveNow, waitsForCount } from './saving';
import { SETTINGS_KEY, freshSave, game, live, settings, ui, underwayAtLoad } from './state';
import { toast } from './tips';
import { climbSetOff, followUsageSetting, usageAllowed, noteClimb, noteFinal, noteRift } from './usage';
import type { Screen } from './state';

export function openSettings() {
  look(() => {
    ui.settingsOpen = true;
    ui.tip = null;
  });
}

export function closeSettings() {
  look(() => {
    ui.settingsOpen = false;
    ui.confirmReset = false;
  });
}

/** Change one setting, and remember it for this browser. */
export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  settings[key] = value;
  if (key === 'sound') {
    setSoundEnabled(settings.sound);
    // Let the player hear that it is back on.
    play('good');
  }
  if (key === 'music' || key === 'musicVolume') setMusic(settings.music, settings.musicVolume);
  if (key === 'motion') drawGate.setRate(MOTION_FPS[settings.motion]);
  if (key !== 'usage') settings.usage = usageAllowed();
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable: the setting holds until the page is closed */
  }
  followUsageSetting();
  notify();
}

/**
 * The class select opens: a class the player has found and not seen there yet is welcomed (`ui.welcome`, with the honk
 * he was found by), and a class that joined since the last time is no longer news (the Settings button's mark). With
 * the Blood Moon's rising due, that scene comes in the class select's place, so what there is to say keeps until it shows.
 */
function meetClasses() {
  ui.welcome = null;
  if (ui.moonDue) return;
  const seen = Array.isArray(game.save.classesSeen) ? game.save.classesSeen : [];
  ui.welcome = game.save.found?.find((id) => !seen.includes(id)) ?? null;
  if (ui.welcome) play('honk');
  seeClasses(game.save);
}

export function go(screen: Screen) {
  look(() => {
    ui.screen = screen;
    if (screen === 'class') meetClasses();
    ui.confirmTravel = null;
    ui.confirmFrom = null;
    ui.confirmClass = null;
    ui.upgrades = null;
    ui.codex = null;
    ui.cameFrom = null;
    ui.settingsOpen = false;
    ui.tip = null;
    ui.confirmReset = false;
  });
}

/** What else is forgotten with a climber (`whenClimberChanges`). */
const newClimber: ((startedOver: boolean) => void)[] = [];
/**
 * Called as another climber is played, or as progress starts over (`startedOver`), to forget what was remembered of
 * the one before. What this module cannot know of (the Codex's place, meditation's answer) registers here, from above it.
 */
export function whenClimberChanges(then: (startedOver: boolean) => void) {
  newClimber.push(then);
}

/** What the page was saying of one climber goes before the next is shown: its welcome card, its firsts, what it was asked and the way back. */
function forgetClimber(startedOver: boolean) {
  ui.away = null;
  ui.milestones = [];
  ui.climbStart = null;
  ui.progressTower = null;
  ui.towersSet = null;
  ui.confirmTravel = null;
  ui.confirmFrom = null;
  ui.confirmClass = null;
  ui.meditateNext = false;
  ui.moonDue = false;
  ui.cameFrom = null;
  ui.codex = null;
  ui.upgrades = null;
  ui.tip = null;
  if (startedOver) ui.speeds = {};
  for (const then of newClimber) then(startedOver);
}

/**
 * Climb as another class. Mid-climb the first press only asks (`ui.confirmClass`), since the climb ends there, as
 * travelling does (playtest Blood Moon round 2: it ended without asking). The climber left keeps its speed for this
 * session, and the one picked gets its own back while its warp still runs.
 */
export function pickClass(classId: ClassId) {
  if (classProblem(game.save, classId)) return;
  const other = game.save.classId !== classId;
  if (other && climbing(game.run) && ui.confirmClass !== classId) {
    look(() => {
      ui.confirmClass = classId;
    });
    return;
  }
  act(() => {
    ui.confirmClass = null;
    if (other || !game.run) {
      if (game.save.classId) ui.speeds[game.save.classId] = game.save.speed;
      // Meditating was asked for the climber left, not for the one picked.
      ui.meditateNext = false;
      leaveClimb();
      chooseClass(game, classId);
      enterTower(game);
      forgetClimber(false);
      // A phone's map has no room for the gate's card: its first screen is the room, with the start button and how the game goes.
      jumpCamera(ui.layout.portrait && game.save.runCount === 0 ? 'room' : 'tower');
      const speed = ui.speeds[classId];
      if (speed && !speedProblem(hero(game), speed)) game.save.speed = speed;
    }
    seeClasses(game.save);
    ui.upgrades = null;
    ui.screen = 'main';
  });
}

/** End the climb underway where it stands, and note it as any climb is noted at the gate (history, firsts, usage). */
function leaveClimb() {
  if (endClimb(game)) backAtGate();
}

/**
 * Once, when this tab starts playing a loaded save: the climb that was
 * underway when the game closed ends where it stood and is noted, so the
 * gate has its result and the next climb counts down from it.
 */
let underwayOwed = true;
export function settleUnderway() {
  if (!underwayOwed || !live()) return;
  underwayOwed = false;
  if (!underwayAtLoad || !game.save.classId || !resumeClimb(game, underwayAtLoad)) return;
  ui.climbStart = { level: underwayAtLoad.level };
  backAtGate();
  saveNow();
  notify();
}

/**
 * Go and stand at another tower's gate. Mid-climb (or with `ask`, at the gate too) the first call only asks
 * (`ui.confirmTravel`, and `ui.confirmFrom` names the control that asked); the second ends the climb as a retreat,
 * and notes it. The Towers screen travels from the gate at once; the gear page's way back asks there as well
 * (playtest round 3: a mashed Upgrade button landed on it and sent a climber back to Tower I).
 */
export function travel(towerId: string, opts: { ask?: boolean; from?: string } = {}) {
  if ((opts.ask || climbing(game.run)) && (ui.confirmTravel !== towerId || ui.confirmFrom !== (opts.from ?? null))) {
    look(() => {
      ui.confirmTravel = towerId;
      ui.confirmFrom = opts.from ?? null;
    });
    return;
  }
  act(() => {
    if (!towerOpen(game, towerId)) return;
    ui.confirmTravel = null;
    ui.confirmFrom = null;
    // Moving on: the welcome card has been read.
    ui.away = null;
    // Travelling is answering the first clear's strip, wherever to.
    seeClear(game);
    if (game.run?.towerId !== towerId) {
      leaveClimb();
      enterTower(game, towerId);
      // Going to a cleared tower by hand is choosing to farm there: with Progress left on, the gate's rest would take
      // the climber straight on again.
      if (hero(game).towers[towerId]?.cleared) setOnward(game, false);
      jumpCamera('tower');
    }
    ui.screen = 'main';
    ui.tip = null;
  });
}

/**
 * Face the final boss: the face-off opens over the game, which waits under it (nothing is given up
 * yet), in full on a first attempt and at its last frame after, as Settings say; with "never" the attempt starts at once.
 */
export function attemptBoss(summit?: unknown) {
  // A summit by name (the Towers screen has a card for each), or the one the climber faces now.
  const id = typeof summit === 'string' ? summit : summitNow(game);
  if (!id || !towerOpen(game, id)) return;
  if (settings.faceoff === 'never') return beginAttempt(id);
  const full = settings.faceoff === 'always' || !(hero(game).towers[id]?.attempts ?? 0);
  act(() => {
    ui.screen = 'main';
    ui.upgrades = null;
    ui.tip = null;
    ui.faceoff = { vs: !full, at: performance.now(), summit: id };
  });
}

/** A tap on the face-off: on to its last frame. */
export function skipFaceoff() {
  look(() => {
    if (ui.faceoff) ui.faceoff.vs = true;
  });
}

/**
 * A tap on the scene after a win: on to its last frame, and from there to the Towers screen under the red moon,
 * where a closing word says the game is finished (the owner's call, round 5: the win ends the game for now).
 */
export function passBloodMoon() {
  if (ui.bloodMoon?.done) {
    look(() => (ui.bloodMoon = null));
    go('towers');
  } else if (ui.bloodMoon) look(() => (ui.bloodMoon!.done = true));
}

/** Play the Blood Moon's rising: as a first win is made or found (`moonDue`), and again from the Towers screen (the owner's design page has a replay). */
export function playBloodMoon() {
  look(() => {
    ui.moonDue = false;
    ui.screen = 'main';
    ui.tip = null;
    ui.bloodMoon = { done: false, at: performance.now() };
  });
}

/**
 * The mark in `Character.firsts` that a climber has been shown the act's ending (blood-moon.md, B22). It plays when
 * the Blood Moon's final boss falls (blood-final.md); 'ending' was its mark while the Blood Needle's clear played it,
 * so a climber who saw it then sees it again where it now belongs.
 */
export const ENDING = 'ending-reborn';

/**
 * Whether the ending is owed now: the climber has beaten the last summit's boss (`LAST_SUMMIT`: the end of the game as it stands) and has not been shown it, and
 * nothing else covers the game (a window, the face-off, the moon's rising, a notice). A live clear's victory banner
 * plays out first. The loop asks it only while the player is there (`PRESENT_SECONDS`), so a clear made in a tab left
 * alone, or while the game was closed, is shown when the player is back, and the game never waits under it unseen.
 */
export function endingDue(): boolean {
  if (!game.save.classId || ui.ending) return false;
  const c = hero(game);
  if (!c.towers[LAST_SUMMIT.id]?.cleared || c.firsts?.includes(ENDING)) return false;
  return ui.screen === 'main' && !ui.upgrades && !ui.codex && !ui.settingsOpen && !ui.meditation && !ui.faceoff && !ui.bloodMoon && !ui.notice && !ui.counting && game.run?.phase !== 'victory';
}

/** Play the ending: once by itself for each climber (`endingDue`), and again from the Towers screen, where `done` opens it at the end screen. */
export function playEnding(again = false, done = false) {
  act(() => {
    const c = hero(game);
    if (!c.firsts?.includes(ENDING)) c.firsts = [...(c.firsts ?? []), ENDING];
    ui.screen = 'main';
    ui.tip = null;
    ui.ending = { done, at: performance.now(), ...(again ? { again } : {}) };
  });
}

/** A tap on the ending: on to its last frame, and from there back where it was played from. */
export function passEnding() {
  const e = ui.ending;
  if (e?.done) {
    look(() => (ui.ending = null));
    if (e.again) go('towers');
  } else if (e) look(() => (e.done = true));
}

/** From the end screen to the class select, to start or go on with another climber. */
export function anotherClimber() {
  look(() => (ui.ending = null));
  go('class');
}

/** Turn back from the face-off: the game goes on as it was. */
export function leaveFaceoff() {
  look(() => (ui.faceoff = null));
}

/** Start an attempt on the final boss from wherever the climber is: a climb in progress ends as a retreat first. */
export function beginAttempt(summit?: unknown) {
  if (waitsForCount()) return;
  const id = typeof summit === 'string' ? summit : (ui.faceoff?.summit ?? summitNow(game) ?? undefined);
  if (ui.faceoff) act(() => (ui.faceoff = null));
  if (climbing(game.run)) doRetreat();
  markClimbStart();
  act(() => {
    if (!attemptFinal(game, id)) return;
    jumpCamera('tower');
    ui.screen = 'main';
    ui.tip = null;
  });
}

/** Hunt the tainted in the tower the climber is at, or stop: it counts from the next climb. */
export function toggleHunt() {
  act(() => {
    const id = game.run?.towerId ?? hero(game).towerId;
    setHunt(game, id, !hero(game).hunt?.[id]);
  });
}

/**
 * Start farming a tower's trophies from the Hunt page. At the tower the climber stands at it switches the hunt,
 * as the gate's button does. Elsewhere it asks first, as every way of travelling does (`travel`, `from` names the
 * asking control), and the answer goes through `huntArrive`.
 */
export function huntIn(towerId: string, from: string) {
  const here = game.run?.towerId ?? hero(game).towerId;
  if (here !== towerId) return travel(towerId, { ask: true, from });
  act(() => {
    setHunt(game, towerId, !hero(game).hunt?.[towerId]);
  });
}

/** After the Hunt page's question was answered with "Go": once the climber stands at the tower, its climbs are hunts. Says whether it does. */
export function huntArrive(towerId: string): boolean {
  if ((game.run?.towerId ?? hero(game).towerId) !== towerId) return false;
  act(() => {
    setHunt(game, towerId, true);
  });
  return true;
}

/** Farm the tower the climber stands at, or move on by itself when the next tower is open: it counts from the next gate. */
export function chooseOnward(on: boolean) {
  act(() => setOnward(game, on));
}

export function startClimb() {
  if (waitsForCount()) return;
  markClimbStart();
  act(() => beginClimb(game));
}

export function doRetreat() {
  act(() => {
    if (retreat(game)) {
      backAtGate();
    }
  });
}

/** What else happens when a climb is back at the gate (meditation asked for mid-climb registers here, from above the store). */
const atGate: (() => void)[] = [];
export function whenBackAtGate(then: () => void) {
  atGate.push(then);
}

/** The least time the welcome card stays before a climb's end may put it away. */
const AWAY_KEEP_MS = 60_000;

/**
 * The welcome card puts itself away once the player has clearly moved on (playtest round 3: seven of eight found
 * it lingering across travel, boss fights and hours): a climb begun after it came in sight has ended, at least a minute
 * after it did, and the pointer is not on it. Travelling closes it too (`travel`). Called as a climb ends. An
 * attempt on the final boss keeps the climb count (it counts on the summit), so any attempt's end puts it away too
 * (round 4: the card came back after each of Leo's attempts).
 */
function awayDone(runNumber: number, attempt: boolean) {
  const a = ui.away;
  if (a?.seen && !a.hover && (attempt || runNumber > a.seen.run) && Date.now() - a.seen.at >= AWAY_KEEP_MS) ui.away = null;
}

/** A climb just ended: work out which firsts it reached, once, for the gate card. */
export function backAtGate() {
  const result = game.run?.result;
  if (!game.run || !result || !game.save.classId) return;
  awayDone(result.runNumber, !!result.final);
  ui.milestones = claimMilestones(hero(game), result, result.towerId, levelsReady(hero(game)));
  const c = hero(game);
  // A climb the game closed under before it got past its first room is no climb to remember: it read as a 0:02
  // "walked back" dud in the list and pulled the average down (R2 ux T2).
  if (result.left && result.depth < 1 && result.time < 15) {
    noteClimb(result, c, ui.climbStart);
    return;
  }
  // An attempt on the final boss is not a climb: the summit keeps its own record, and the progress chart leaves it out.
  if (result.final) {
    noteFinal(result, c);
    // A first win plays the Blood Moon's rising (final-boss.md, F22), unless the face-off is switched off. One made in a
    // tab in the background waits for the player: there it ran out unseen, with every climb standing still under it.
    if (ui.milestones.some((m) => m.id === 'final') && settings.faceoff !== 'never') {
      if (document.hidden) ui.moonDue = true;
      else {
        ui.bloodMoon = { done: false, at: performance.now() };
        // It is drawn over the main screen: a win while the player looks at the towers brings that up.
        ui.screen = 'main';
      }
    }
    topUpCravings(c);
    // Meditation asked for during the attempt opens now, as its words say. After the win that ends the act its scene
    // comes first (`endingDue`), and the moon's rising holds it back by itself.
    if (!c.towers[LAST_SUMMIT.id]?.cleared || c.firsts?.includes(ENDING)) for (const then of atGate) then();
    return;
  }
  recordClimb(game.save, {
    n: result.runNumber,
    classId: c.classId,
    towerId: result.towerId,
    // The level the climb set off at (a level can be bought on the way up).
    level: ui.climbStart?.level ?? c.level,
    outcome: result.outcome,
    depth: Math.round(result.depth * 1000) / 1000,
    floor: result.floor,
    roomName: result.roomName,
    foe: result.lastHit?.enemy ?? null,
    time: Math.round(result.time * 10) / 10,
    gold: result.gold + result.reward,
    xp: result.xp,
    kills: result.kills,
    newBest: result.newBest,
    build: buildPrint(c),
    ...(result.left ? { ended: 'closed' as const } : {}),
  });
  noteClimb(result, c, ui.climbStart);
  // A tower's first clear made while the player is about gets a fanfare over the stage, wherever they are looking
  // (R2 ux T1); the clear's card waits in the panel or at the gate until it is answered.
  if (result.outcome === 'cleared' && c.newClear === result.towerId && !result.left && (game.away ?? 0) < AWAY_GRACE_MINUTES * 60) {
    const next = TOWER_ORDER.find((id) => TOWERS[id].requires === result.towerId);
    toast(`${TOWERS[result.towerId].name} cleared!${next ? ` ${TOWERS[next].name} is open.` : ''}`, 'good', 6000, true);
  }
  // What the climber carries has changed: a rift that craved nothing may crave something now.
  topUpCravings(c);
  for (const then of atGate) then();
}

/**
 * The climbs time away with the game closed was paid from (`payAbsence`), into the climb history as made while
 * away (R2 ux T2: a hundred climbs away left the chart empty). Each is numbered on from the save's count.
 */
export function recordAway(pay: AbsencePay) {
  // A farming plan's absence is paid in legs, each in its own tower.
  if (pay.legs) {
    for (const leg of pay.legs) recordAway(leg);
    return;
  }
  const c = hero(game);
  const top = totalRooms(pay.towerId);
  let best = pay.reached;
  for (const p of pay.played) {
    const cleared = p.depth >= top;
    const at = placeAt(pay.towerId, p.depth);
    const floor = cleared ? TOWERS[pay.towerId].floors.length : at.floor;
    // The climb that set the new best is marked as one.
    const newBest = best !== undefined && floor >= best;
    if (newBest) best = undefined;
    game.save.runCount++;
    recordClimb(game.save, {
      n: game.save.runCount,
      classId: c.classId,
      towerId: pay.towerId,
      level: c.level,
      outcome: cleared ? 'cleared' : 'fell',
      depth: Math.round(p.depth * 1000) / 1000,
      floor,
      roomName: at.roomName,
      foe: null,
      time: Math.round(p.seconds * 10) / 10,
      gold: Math.round(p.gold),
      xp: Math.round(p.xp),
      kills: 0,
      newBest,
      build: buildPrint(c),
      ended: 'away',
    });
  }
}

/** A short fingerprint of what the player chose: points and alterations (a higher rank is not a change). */
function buildPrint(c: Character): string {
  const text = JSON.stringify([STAT_IDS.map((s) => c.points[s]), c.skills]);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** The player has seen the first clear the gate shows: the strip goes. `stay`: they chose to farm on here, so the climber no longer moves on by itself. */
export function dismissClear(stay = false) {
  act(() => {
    seeClear(game);
    if (stay) setOnward(game, false);
  });
}

/** The player thought better of travelling mid-climb. */
export function cancelTravel() {
  look(() => {
    ui.confirmTravel = null;
    ui.confirmFrom = null;
  });
}

export function toggleLegend(open: boolean) {
  ui.legendOpen = open;
  notify();
}

/** Run the game at `speed`: 1x is always free, 2x and 4x only while a warp runs (`speedProblem`). */
export function setSpeed(speed: number) {
  act(() => {
    if (speedProblem(hero(game), speed)) return;
    game.save.speed = speed;
  });
}

/** Start a ready warp (at 4x). */
export function startWarp() {
  act(() => {
    if (!game.save.classId) return;
    if (!activateWarp(game.save, hero(game))) return;
    noteRift('warp');
    toast('Time warps: the game runs at 4x. Switch to 2x to make it last longer.', 'good', 5000);
  });
}

/** The running warp was just spent (the loop noticed): the game is back at 1x. */
export function warpSpent() {
  const c = hero(game);
  noteRift('spent');
  toast(c.rift.warps > 0 ? 'The warp is spent: back to 1x. Another warp is ready.' : 'The warp is spent: back to 1x. Feed the rift to ready another.', 'good', 6000);
  saveNow();
}

/** Note the climber's standing as a climb sets off, so the gate can show what the climb gained. */
export function markClimbStart() {
  ui.milestones = [];
  if (!game.run || !game.save.classId) return;
  ui.climbStart = { level: game.save.chars[game.save.classId].level, usage: climbSetOff() };
}

export function resetProgress() {
  if (waitsForCount()) return;
  const before = game.save;
  game.save = freshSave();
  game.run = null;
  // Whom the player has found stays found, and is no news on the class select, which opens now.
  keepFound(before, game.save);
  seeClasses(game.save);
  ui.welcome = null;
  forgetClimber(true);
  ui.screen = 'class';
  jumpCamera('tower');
  ui.confirmReset = false;
  ui.settingsOpen = false;
  ui.legendOpen = null;
  saveNow();
  notify();
}
