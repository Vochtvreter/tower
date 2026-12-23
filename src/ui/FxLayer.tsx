/**
 * The room's one canvas: enemies, climber, effects and floating numbers, painted every
 * frame from the run.
 */

import { useContext, useEffect, useRef } from 'preact/hooks';
import { currentRoom, hero, moonTiers, uses, wornOf } from '../game/sim';
import type { Enemy, Run } from '../game/types';
import { MOON_MOVES, TOWERS } from '../game/data';
import { OUT_OF_SIGHT, catchingUp, game, heroStatsNow, settings, ui } from '../store';
import { MOTION_FPS } from '../frameRate';
import { bulwarkAura, chestFx, chestGold, chestLoot, cushionProp, fallFx, foeFx, motes, moveFx, PIE_LANDS, wardAura, wideFx, wipeFx } from '../render/effects';
import { heroMoonFx, moonMoveFx } from '../render/moonFx';
import { moonRoomFx } from '../render/moonRoom';
import { dressFor } from './scenery/sets';
import type { HeroMoon } from '../render/moonFx';
import { drawFx, playFx, startFx } from '../render/fx';
import { addFloats, drawFloats, fadeFloats, heroRowsH, newFloats, packPlate, plateBand } from './floats';
import type { FloatPlace, Floats } from './floats';
import type { FxNode, FxRun } from '../render/fx';
import { drawHero, HERO_RIGS, heroPlace, newHeroLook } from '../render/hero';
import type { HeroLook, Stance } from '../render/hero';
import { addPainter, reducedMotion } from '../render/loop';
import { HIDDEN } from '../render/flags';
import { MOVE_LOOKS } from '../render/looks';
import { newPace, paceShare } from '../render/pace';
import { clip, play } from '../render/anim';
import { SceneContext } from './SceneLayer';
import { STOOD_MS } from '../render/scene';
import type { Scene } from '../render/scene';
import { aimAt, AUTHORED, enemySizeOf, faceOf, foePlace, foeStatusWords, foesOf, heroMoonWords, heroView, isDown, sceneKeyOf } from './climbView';
import { ROOM_H, ROOM_W } from './stage';
import { css } from './css';
import { CHEST_BOX, CHEST_MOUTH } from './chestArt';
import { moonRim } from './gearArt';

/** The authored space (`.authored` in styles.css): its offset in the room and its scale. */
const AUTHORED_LEFT = 250 - (200 * 2) / 3;
const AUTHORED_TOP = 380 - (594 * 2) / 3;
/** Seconds (at speed 1) from the Human Cannonball's shot to his landing, on the cushion if he has one. */
const CUSHION_LANDS = 0.45;
/** Each room slides in (`sceneIn` in styles.css), and the dust and the enemies on this canvas with it. Offsets are room pixels. */
const SCENE_IN = clip(0.5, [0.2, 0.8, 0.2, 1], [[0, { o: 0, x: 46 }], [1, { o: 1, x: 0 }]], { scaled: false });
/** How far into its slide a new room is first drawn (`.scene`'s delay in styles.css says the same): from its very start, its first frame was the bare back wall. */
const SCENE_HEAD = 0.07;

/**
 * The most pixels the canvas's backing store may have. The canvas is redrawn
 * in full every frame, so its cost grows with its pixel count, which grows
 * with the square of the screen's pixel ratio and the room's zoom: a dense
 * big screen would otherwise ask for 8 megapixels or more. Above the budget
 * the canvas is drawn at a lower resolution and the browser scales it up
 * pixelated, which pixel art survives well (an art pixel is still several
 * device pixels). Touch devices get a smaller budget: their GPUs have the
 * least fill rate to spare.
 */
const PIXEL_BUDGET = { fine: 2.5e6, touch: 2e6 };
let coarse: MediaQueryList | null = null;
function maxScale(): number {
  if (!coarse && typeof matchMedia === 'function') coarse = matchMedia('(pointer: coarse)');
  return Math.sqrt((coarse?.matches ? PIXEL_BUDGET.touch : PIXEL_BUDGET.fine) / (ROOM_W * ROOM_H));
}

/** How much of its resolution the canvas is drawn at, by how its frames come (`paceShare`). */
const pace = newPace();

/** Everything the layer remembers between frames: what it has already started, and what is playing. */
interface FxState {
  run: Run | null;
  look: HeroLook | null;
  lookClass: string;
  moveKey: string;
  stanceKey: string;
  lastAct: number;
  lastFloat: number;
  foeKey: string;
  /** The enemy in front when last seen. */
  front: Enemy | null;
  /** The blows already seen of each of a pack's members behind the one in front, by its number. */
  packSwings: Map<number, number>;
  /** The pack's members behind the one in front as last drawn, by number: the one that steps up is among them. */
  packUids: Set<number>;
  aim: number;
  /** The target's plate and newest number, about its middle (authored): the bolt passes behind them. */
  gap?: [number, number];
  wardAt: number | null;
  bulwarkAt: number | null;
  /** The enemy in front with custard in its eyes, and since when; and since when a whoopee cushion has lain in front of the climber. */
  blind: { e: Enemy; at: number } | null;
  cushionAt: number | null;
  /** The moon moves already seen (`Run.moonSeq`), and what the moon's monsters have left on the climber, since when. */
  moonSeq: number;
  marks: { key: string; at: number };
  moves: FxRun[];
  foes: FxRun[];
  /** A chest being opened: its room and the climb's gold before it paid, so what it gave can be counted as it pays. */
  loot: { key: string; gold: number } | null;
  /** What the chest threw out, and its gold counted (the room's own pixels). */
  chest: FxRun[];
  floats: Floats;
  /** When the room shown slid in. */
  scene: { key: string; at: number };
  /** The scene whose victory already put the floats away. */
  victory: string;
  /** The climb's own clock when it was last followed, seconds. */
  time: number;
}

/**
 * The climb moving on by more real seconds than this between two frames is a jump, and what it did in it is history: a
 * tab back from the background (its last moves would all start in one frame), or a long catch-up. The sounds have the
 * same rule (store/loop.ts).
 */
const JUMP_S = 0.5;

/** Bring the state up to date with the run: note new moves, flinches and changes of place, and start new effects. */
function follow(s: FxState, run: Run, now: number, still: boolean, spawn: boolean, scene: Scene | null) {
  const c = hero(game);
  const speed = game.save.speed;
  if (run.time - (s.run === run ? s.time : 0) > JUMP_S * speed) spawn = false;
  s.time = run.time;
  if (s.run !== run) {
    // a new climb: nothing seen yet
    s.run = run;
    s.lastAct = 0;
    s.lastFloat = 0;
    s.foeKey = '';
    s.moves = [];
    s.foes = [];
    s.loot = null;
    s.victory = '';
    s.chest = [];
    s.floats = newFloats();
    s.moonSeq = run.moonSeq ?? 0;
  }
  if (!s.look || s.lookClass !== c.classId) {
    s.look = newHeroLook(HERO_RIGS[c.classId], now);
    s.lookClass = c.classId;
    s.look.hurtSeq = run.heroHurtSeq;
  }
  const l = s.look;
  // the climber wears its gear's looks, past Ascended in their moon tiers' casts
  const w = wornOf(c, 'weapon');
  const o = wornOf(c, 'offhand');
  const a = wornOf(c, 'armor');
  if (!l.looks || l.looks.weapon !== w || l.looks.offhand !== o || l.looks.armor !== a) l.looks = { weapon: w, offhand: o, armor: a };
  const v = heroView(run, c, heroStatsNow());
  l.speed = speed;
  // a CSS animation restarts when its name changes: the walk alternates by room
  const moveKey = `${v.move}${v.move === 'walk-out' && v.alt ? ' alt' : ''}`;
  if (moveKey !== s.moveKey) {
    s.moveKey = moveKey;
    l.move = v.move;
    // an arrival that went by out of sight is over: the climber stands in the fight, as its plate does (HeroSpot)
    l.moveAt = v.move.startsWith('arrive') && scene?.heroStood ? now - STOOD_MS : now;
    // the climber leaves the room (or falls): what floated over the fight goes with it
    if (v.move === 'walk-out' || v.move === 'climb-up' || v.move === 'fallen') fadeFloats(s.floats, now);
    // what a class's own fall takes with it (the peel under the clown), whenever the fall is seen: it runs in real time
    const fall = v.move === 'fallen' ? fallFx(c.classId) : null;
    if (fall) s.moves.push(startFx(fall, now, 1));
    // and an enemy still falling fades rather than be walked through
    if (scene) scene.walkFrom = v.move === 'walk-out' ? now : null;
  }
  if (v.timed) l.moveFor = Math.max(0.05, run.phaseDuration / speed);
  if (v.actId !== l.actId || (v.pose === null) !== (l.act === null)) {
    l.actId = v.actId;
    l.act = v.pose;
    l.actAt = v.pose && spawn ? now : null;
  }
  const struck = run.heroHurtSeq !== l.hurtSeq;
  if (struck) {
    l.hurtSeq = run.heroHurtSeq;
    l.hurtAt = run.heroHurtSeq > 0 && spawn ? now : null;
  }
  const stance: Stance = v.cheer ? 'cheer' : v.moving ? 'moving' : 'idle';
  if (stance !== l.stance || `${v.bulwark}` !== s.stanceKey) {
    l.stanceAt = stance !== l.stance ? now : l.stanceAt;
    s.stanceKey = `${v.bulwark}`;
  }
  l.stance = stance;
  l.bulwark = v.bulwark;
  l.ironwill = v.ironwill;
  l.poisoned = !!run.poison;
  // in the Blood Moon's light, and wherever it goes once its gear is past Ascended (the moon's tiers)
  const moonTier = moonTiers(c);
  l.moonlit = !!TOWERS[run.towerId]?.moon || moonTier > 0;
  // each moon tier its own rim, baked like the red one (Blood Moon round 2, R4)
  l.moonRim = moonTier > 0 ? moonRim(moonTier) : undefined;
  if (run.ward > 0 && s.wardAt === null) s.wardAt = now;
  if (run.ward <= 0) s.wardAt = null;
  if (run.bulwark && s.bulwarkAt === null) s.bulwarkAt = now;
  if (!run.bulwark) s.bulwarkAt = null;
  // the cushion is down once he is: he lands a moment after the shot (long ago, if the room was out of view: it lies there)
  if (run.cushion && s.cushionAt === null) s.cushionAt = spawn ? now + (still ? 0 : (CUSHION_LANDS * 1000) / speed) : now - STOOD_MS;
  const marks = heroMoonOf(run);
  const marksKey = `${marks.hex}${marks.web}${marks.coil}${marks.beam}`;
  if (marksKey !== s.marks.key) s.marks = { key: marksKey, at: now };

  // effects aim at the middle of the enemy, and stay there while it dies
  const target = run.enemy ?? run.dying;
  if (target) {
    s.aim = aimAt(target);
    // the plate's span, from the room into the authored space, about the enemy's middle
    const mid = AUTHORED_TOP + ((744 - s.aim) * 2) / 3;
    const [top, bottom] = plateBand(target, floatPlace(run));
    s.gap = [(top - mid) * AUTHORED, (bottom - mid) * AUTHORED];
  }
  const newActs = run.acts.filter((a) => a.id > s.lastAct);
  const fresh = run.fx.filter((f) => f.id > s.lastFloat);
  if (newActs.length) s.lastAct = newActs[newActs.length - 1].id;
  if (fresh.length) s.lastFloat = fresh[fresh.length - 1].id;
  const e = run.enemy;
  const foeKey = e && run.phase === 'fight' && run.enemyAttackSeq > 0 ? `${run.floor}-${run.room}-${run.roomIndex}-${run.enemyAttackSeq}` : s.foeKey;
  const newFoe = foeKey !== s.foeKey;
  s.foeKey = foeKey;
  const sceneKey = sceneKeyOf(game.save.runCount, run);
  // a cushion lies there until a blow comes down on it (out of view, perhaps), or he has left the room
  if (!run.cushion && (!spawn || sceneKey !== s.scene.key || newActs.some((a) => a.kind === 'cushion'))) s.cushionAt = null;
  if (sceneKey !== s.scene.key) {
    s.scene = { key: sceneKey, at: now };
    s.packSwings.clear();
    // nothing floats on into the next room
    fadeFloats(s.floats, now);
  }
  // nor under the victory banner
  if (run.phase === 'victory' && s.victory !== sceneKey) {
    s.victory = sceneKey;
    fadeFloats(s.floats, now);
  }
  // A chest opened: what it holds pops out of it, and its gold is counted over it as the loot pays (the climb's gold
  // then against its gold before: the simulation pays it at the loot's end and says nothing more).
  if (run.phase === 'loot') {
    if (s.loot?.key !== sceneKey) {
      s.loot = { key: sceneKey, gold: run.gold };
      if (spawn) s.chest.push(startFx(chestFx(MOUTH_X, MOUTH_Y, still), now, speed));
    }
  } else if (s.loot) {
    const gave = run.gold - s.loot.gold;
    if (spawn && s.loot.key === sceneKey && gave > 0) {
      s.chest.push(startFx(chestGold(MOUTH_X, MOUTH_Y, gave), now, 1));
      // And what else it held, each on its own line over the gold (`run.chest`, set as the loot pays).
      if (run.chest) for (const node of chestLoot(MOUTH_X, MOUTH_Y, run.chest)) s.chest.push(startFx(node, now, 1));
    }
    s.loot = null;
  }
  // A blow swung blind through custard goes wide, and wipes its eyes: what is in them after it is a new pie's (thrown
  // in the same frame, at speed).
  const wide = newFoe && e?.swung === 'wide';
  const creamedFor = s.blind && s.blind.e === e && (wide || !e.blind) ? now - s.blind.at : 0;
  if (!e?.blind) s.blind = null;
  // (thrown out of view, it has long been there: its figure wears it from the first frame, too)
  else if (s.blind?.e !== e || wide) s.blind = { e, at: spawn ? now : now - STOOD_MS };
  if (!spawn) {
    // back in view: what the pack and the moon did meanwhile is history too
    for (const m of run.pack ?? []) if (m.uid !== undefined) s.packSwings.set(m.uid, m.swings ?? 0);
    s.moonSeq = run.moonSeq ?? 0;
    return;
  }
  const siphon = uses(c, 'siphon');
  const dodged = !struck && newActs.some((a) => MOVE_LOOKS[a.kind].dodges);
  for (const a of newActs) {
    const node = moveFx(c.classId, a.kind, { ey: s.aim, alt: a.id % 2 === 1, drain: siphon && !!MOVE_LOOKS[a.kind].drains, still, gap: s.gap, face: target ? faceOf(target) : undefined, stood: !run.enemy || !isDown(run.enemy) });
    // An echo (the Needle's rule) replays the effect in violet glass, fainter, so the pair does not bury the enemy.
    if (node) s.moves.push(startFx(a.echo ? { box: [0, 0, 0, 0], kids: [node], tone: 'echo', rest: { o: 0.55 } } : node, now, speed));
  }
  if (newFoe && e) {
    const { left, feet } = foePlace(e);
    const node = dodged || wide ? wideFx() : foeFx({ type: e.type, seq: run.enemyAttackSeq, left, size: enemySizeOf(e) * AUTHORED, feet });
    if (node) s.foes.push(startFx(node, now, speed));
    // the custard flies off its face as it swings
    if (creamedFor * speed > PIE_LANDS * 1000) s.foes.push(startFx(wipeFx({ ey: s.aim, face: faceOf(e) }), now, speed));
  }
  // A pack's members behind the one in front strike from where they stand.
  run.pack?.forEach((m, i) => {
    const swings = m.swings ?? 0;
    if (m.uid === undefined || swings <= (s.packSwings.get(m.uid) ?? 0)) return;
    s.packSwings.set(m.uid, swings);
    if (run.phase !== 'fight') return;
    const { left, feet } = foePlace(m, i + 1, (run.pack?.length ?? 0) + 1);
    const node = dodged && !newFoe ? wideFx() : foeFx({ type: m.type, seq: swings, left, size: enemySizeOf(m) * AUTHORED, feet });
    if (node) s.foes.push(startFx(node, now, speed));
  });
  // A moon move: its effect, from the monster that made it (one fallen as it moved stood where the dying one does).
  const moonSeq = run.moonSeq ?? 0;
  if (moonSeq !== s.moonSeq) {
    s.moonSeq = moonSeq;
    const by = run.moonBy;
    if (by && moonSeq > 0) {
      const foes = foesOf(run);
      const slot = foes.findIndex((x) => x.uid !== undefined && x.uid === by.uid);
      const who = slot >= 0 ? foes[slot] : run.dying ? { type: by.type, elite: run.dying.elite, boss: run.dying.boss } : (run.enemy ?? { type: by.type });
      const { left, feet } = foePlace(who as Enemy, slot >= 0 ? slot : (run.dying?.slot ?? 0), slot >= 0 ? foes.length : foes.length + 1);
      // one behind the one in front has its move named over it: the front one's floats as a word (floats.ts)
      const name = slot > 0 && !by.landed ? (MOON_MOVES as Partial<Record<string, { name: string }>>)[by.type]?.name : undefined;
      s.foes.push(startFx(moonMoveFx({ type: by.type, left, size: enemySizeOf(who) * AUTHORED, feet, landed: !!by.landed, name, move: by.move }), now, speed));
    }
  }
  // a new one in front (the next, or one of a pack stepping up): the gold of the kills before it goes, and stays off it
  // one of the pack stepping up into the place of the one that fell: the kill's words and gold rise beside it
  const steppedUp = run.enemy !== s.front && run.enemy?.uid !== undefined && s.packUids.has(run.enemy.uid);
  if (run.enemy !== s.front) {
    s.front = run.enemy;
    fadeFloats(s.floats, now, 'loot');
  }
  s.packUids = new Set((run.pack ?? []).map((m) => m.uid!).filter((u) => u !== undefined));
  if (fresh.length) addFloats(s.floats, fresh, run.enemy ?? run.dying, now, speed, v.move === 'walk-out' || v.move === 'climb-up' || v.move === 'fallen', { ...floatPlace(run), dying: run.dying, steppedUp });
}

/** What the floats need to know of the room around the enemy (a pack behind it, and the phone's larger plates) and which of its numbers the player wants. */
function floatPlace(run: Run): FloatPlace {
  return { pack: (run.pack?.length ?? 0) > 0, portrait: ui.layout.portrait, numbers: settings.numbers, count: foesOf(run).length + (run.dying ? 1 : 0), status: run.enemy ? foeStatusWords(run, run.enemy) : [], plate: packPlate(foesOf(run), 0, ui.layout.portrait), heroRows: heroRowsH(run.ward > 0, (run.poison ? 1 : 0) + (heroMoonWords(run).length ? 1 : 0)) };
}

/** The chest's mouth in the room, design pixels from its left and top. */
const MOUTH_X = CHEST_BOX.left + CHEST_MOUTH[0];
const MOUTH_Y = ROOM_H - CHEST_BOX.bottom - CHEST_BOX.size + CHEST_MOUTH[1];

const NO_TINT = { o: 1, b: 1, glow: 0, gray: 0 };

/** What the moon's monsters have left on the climber now (blood-moon.md, B8). */
function heroMoonOf(run: Run): HeroMoon {
  return { hex: !!run.hex, web: (run.web ?? 0) > 0, coil: (run.coil ?? 0) > 0, beam: !!run.beam };
}

/**
 * The room's one canvas, over the scenery: the enemies (the scene's figures,
 * sliding in with the room), the climber and its auras, the effects of its
 * moves and of the enemy's attacks, and the numbers that float up. The canvas loop paints it every frame straight from the
 * run; Preact only places it. One canvas, not one per layer: every canvas
 * costs the browser a full-size image to put on screen each frame.
 */
export function FxLayer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useContext(SceneContext);
  const state = useRef<FxState>({
    run: null,
    look: null,
    lookClass: '',
    moveKey: '',
    stanceKey: '',
    lastAct: 0,
    lastFloat: 0,
    foeKey: '',
    front: null,
    packSwings: new Map(),
    packUids: new Set(),
    aim: 222,
    wardAt: null,
    moonSeq: 0,
    marks: { key: '', at: 0 },
    bulwarkAt: null,
    blind: null,
    cushionAt: null,
    moves: [],
    foes: [],
    loot: null,
    chest: [],
    floats: newFloats(),
    scene: { key: '', at: 0 },
    victory: '',
    time: 0,
  });
  // Moves already made when the room comes into view are history, not news.
  const started = useRef(false);

  useEffect(() => {
    let ctx: CanvasRenderingContext2D | null = null;
    return addPainter((now) => {
      const el = canvas.current;
      const run = game.run;
      const s = state.current;
      if (!el || !el.isConnected || !run || HIDDEN.has('canvas')) return;
      // Out of view (the room's camera layer is asleep, the Upgrades window covers the screen, or
      // the climber is meditating): no painting and no bookkeeping. On waking, the first frame
      // catches up with the run without starting effects for moves already made.
      if (el.closest(OUT_OF_SIGHT)) {
        if (scene) scene.drawnAt = -Infinity;
        if (started.current) {
          started.current = false;
          s.moves = [];
          s.foes = [];
          s.chest = [];
          s.floats = newFloats();
        }
        return;
      }
      const still = reducedMotion();
      follow(s, run, now, still, started.current, scene);
      started.current = true;
      // (the time now, not the frame's: after a frame that took long, the next is not one after an absence; and a climb
      // still catching up is as unseen in every frame that takes as in the first)
      if (scene && !catchingUp()) scene.drawnAt = performance.now();
      // Canvas pixels per design pixel: the game's scale, the room's zoom and the screen, within the budget.
      const px = Math.min((ui.layout.scale || 1) * ui.layout.roomZoom * (window.devicePixelRatio || 1), maxScale()) * paceShare(pace, now, run.towerId, 1000 / MOTION_FPS[settings.motion]);
      const w = Math.round(ROOM_W * px);
      const h = Math.round(ROOM_H * px);
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      const g = (ctx ??= el.getContext('2d'));
      if (!g || !s.look) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      // the dust in the air and the enemies, sliding in with the room
      const dusty = currentRoom(run).type !== 'bridge';
      if (dusty || (scene && scene.figures.size > 0)) {
        const slide = play(SCENE_IN, (now - s.scene.at) / 1000 + SCENE_HEAD, 1);
        g.setTransform(px, 0, 0, px, (slide?.x ?? 0) * px, 0);
        const alpha = slide?.o ?? 1;
        if (dusty) drawFx(g, motes(still), now / 1000, 1, px, { o: alpha, b: 1, glow: 0, gray: 0 }, 'plain');
        // a rebuilt blood room's own motion: dust in the moonlight, drips, swinging cages, the rune's lights
        const room = currentRoom(run);
        const tower = TOWERS[run.towerId];
        const moonDress = tower?.moon && dusty ? dressFor(tower.theme, room.type, room.name, true).moon : undefined;
        const ladder = !!tower && run.room === tower.floors[run.floor].rooms.length - 1 && run.floor < tower.floors.length - 1;
        if (moonDress) drawFx(g, moonRoomFx(moonDress, still, ladder), now / 1000, 1, px, { o: alpha, b: 1, glow: 0, gray: 0 }, 'plain');
        if (scene) scene.paint(g, now, px, still, alpha);
      }
      // the authored space: 1.5x, offset into the room
      const apx = (px * 2) / 3;
      g.setTransform(apx, 0, 0, apx, AUTHORED_LEFT * px, AUTHORED_TOP * px);
      // the auras go where the climber goes: out of the room with its walk, up the ladder, down with its fall
      const look = s.look;
      const aura = (node: FxNode, at: number) => {
        g.save();
        const o = heroPlace(g, look, now);
        if (o > 0) drawFx(g, node, (now - at) / 1000, 1, apx, { ...NO_TINT, o }, 'plain');
        g.restore();
      };
      // the cushion lies where it fell, whatever he does
      if (s.cushionAt !== null && now >= s.cushionAt) drawFx(g, cushionProp(still), (now - s.cushionAt) / 1000, 1, apx, NO_TINT, 'plain');
      if (s.wardAt !== null) aura(wardAura(still), s.wardAt);
      drawHero(g, look, now, apx, still);
      if (s.bulwarkAt !== null) aura(bulwarkAura(still), s.bulwarkAt);
      for (const n of heroMoonFx(heroMoonOf(run), still)) aura(n, s.marks.at);
      s.moves = s.moves.filter((f) => playFx(g, f, now, apx));
      s.foes = s.foes.filter((f) => playFx(g, f, now, apx));
      g.setTransform(px, 0, 0, px, 0, 0);
      s.chest = s.chest.filter((f) => playFx(g, f, now, px));
      drawFloats(g, s.floats, now, px);
    });
  }, []);

  return <canvas ref={canvas} class="fx-canvas" style={css({ width: ROOM_W, height: ROOM_H })} aria-hidden="true" />;
}
