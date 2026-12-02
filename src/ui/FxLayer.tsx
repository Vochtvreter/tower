import { useContext, useEffect, useRef } from 'preact/hooks';
import { currentRoom, hero } from '../game/sim';
import type { Run } from '../game/types';
import { game, heroStatsNow, ui } from '../store';
import { bulwarkAura, floatFx, foeFx, motes, moveFx, wardAura } from '../render/effects';
import { drawFx, playFx, startFx } from '../render/fx';
import type { FxRun } from '../render/fx';
import { drawHero, HERO_BOX, HERO_RIGS, newHeroLook } from '../render/hero';
import type { HeroLook, Stance } from '../render/hero';
import { addPainter, reducedMotion } from '../render/loop';
import { clip, play } from '../render/anim';
import type { Clip } from '../render/anim';
import { SceneContext } from './SceneLayer';
import { aimAt, AUTHORED, ENEMY_X, enemySizeOf, foePlace, HERO_X, heroView } from './climbView';
import { ROOM_H, ROOM_W } from './stage';
import { css } from './css';

/** The authored space (`.authored` in styles.css): its offset in the room and its scale. */
const AUTHORED_LEFT = 250 - (200 * 2) / 3;
const AUTHORED_TOP = 380 - (594 * 2) / 3;
/**
 * The room's own motion, which the enemies on this canvas follow as the DOM
 * scene does: heavy moves jolt it (`shake`), the Bell Warden shakes it
 * (`quake`, `quakeSoft`) and each room slides in (`sceneIn`), with the same
 * keys as those keyframes in styles.css. Offsets are room pixels.
 */
const SHAKE_KEYS: [number, { x: number; y: number }][] = [[0, { x: 0, y: 0 }], [0.15, { x: 6, y: -3 }], [0.3, { x: -6, y: 3 }], [0.45, { x: 4, y: 2 }], [0.6, { x: -3, y: -2 }], [0.8, { x: 2, y: 1 }], [1, { x: 0, y: 0 }]];
const QUAKE_KEYS: [number, { x: number; y: number }][] = [[0, { x: 0, y: 0 }], [0.12, { x: 0, y: 6 }], [0.28, { x: -4, y: -4 }], [0.44, { x: 3, y: 3 }], [0.6, { x: -2, y: -2 }], [0.8, { x: 1, y: 1 }], [1, { x: 0, y: 0 }]];
const SHAKE: Record<string, Clip> = {
  heavy: clip(0.3, 'linear', SHAKE_KEYS, { delay: 0.2 }),
  storm: clip(0.3, 'linear', SHAKE_KEYS, { delay: 0.1 }),
  meteor: clip(0.3, 'linear', SHAKE_KEYS, { delay: 0.32 }),
  land: clip(0.4, 'linear', QUAKE_KEYS, { delay: 0.34, scaled: false }),
  slam: clip(0.36, 'linear', QUAKE_KEYS, { delay: 0.16 }),
  toll: clip(0.5, 'linear', [[0, { x: 0 }], [0.2, { x: 3 }], [0.4, { x: -3 }], [0.6, { x: 2 }], [0.8, { x: -1 }], [1, { x: 0 }]], { delay: 0.1 }),
};
const SCENE_IN = clip(0.5, [0.2, 0.8, 0.2, 1], [[0, { o: 0, x: 46 }], [1, { o: 1, x: 0 }]], { scaled: false });
const HEAVY = new Set(['cleave', 'bash', 'storm', 'meteor', 'tomb']);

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

/** Moves whose effect also draws health back with Siphon Verse. */
const DRAINS = new Set(['attack', 'ember', 'frost', 'storm', 'meteor', 'tomb']);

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
  aim: number;
  wardAt: number | null;
  bulwarkAt: number | null;
  moves: FxRun[];
  foes: FxRun[];
  floats: FxRun[];
  /** The room's motion: which jolt, quake and room started when. */
  shake: { key: string; kind: string; at: number };
  quake: { key: string; kind: string; at: number };
  scene: { key: string; at: number };
}

/** Where a floating number starts in the room. */
function floatAt(kind: string, target: string, id: number): [number, number] {
  const jitter = (id * 37) % 48;
  const base = target === 'hero' ? HERO_X - 6 : ENEMY_X + 12;
  const top = kind === 'block' || kind === 'ward' || kind === 'poison' || kind === 'status' ? 300 : kind === 'burn' ? 266 : kind === 'gold' ? 318 : 236;
  const left = kind === 'block' ? HERO_X - 104 : base + jitter;
  return [left, top - (id % 3) * 10];
}

/** Bring the state up to date with the run: note new moves, flinches and changes of place, and start new effects. */
function follow(s: FxState, run: Run, now: number, still: boolean, spawn: boolean) {
  const c = hero(game);
  const speed = game.save.speed;
  if (s.run !== run) {
    // a new climb: nothing seen yet
    s.run = run;
    s.lastAct = 0;
    s.lastFloat = 0;
    s.foeKey = '';
    s.moves = [];
    s.foes = [];
    s.floats = [];
  }
  if (!s.look || s.lookClass !== c.classId) {
    s.look = newHeroLook(HERO_RIGS[c.classId], now);
    s.lookClass = c.classId;
    s.look.hurtSeq = run.heroHurtSeq;
  }
  const l = s.look;
  const v = heroView(run, c, heroStatsNow());
  l.speed = speed;
  // a CSS animation restarts when its name changes: the walk alternates by room
  const moveKey = `${v.move}${v.move === 'walk-out' && v.alt ? ' alt' : ''}`;
  if (moveKey !== s.moveKey) {
    s.moveKey = moveKey;
    l.move = v.move;
    l.moveAt = now;
  }
  if (v.timed) l.moveFor = Math.max(0.05, run.phaseDuration / speed);
  if (v.actId !== l.actId || (v.pose === null) !== (l.act === null)) {
    l.actId = v.actId;
    l.act = v.pose;
    l.actAt = v.pose ? now : null;
  }
  if (run.heroHurtSeq !== l.hurtSeq) {
    l.hurtSeq = run.heroHurtSeq;
    l.hurtAt = run.heroHurtSeq > 0 ? now : null;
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
  if (run.ward > 0 && s.wardAt === null) s.wardAt = now;
  if (run.ward <= 0) s.wardAt = null;
  if (run.bulwark && s.bulwarkAt === null) s.bulwarkAt = now;
  if (!run.bulwark) s.bulwarkAt = null;

  // effects aim at the middle of the enemy, and stay there while it dies
  const target = run.enemy ?? run.dying;
  if (target) s.aim = aimAt(target);
  const newActs = run.acts.filter((a) => a.id > s.lastAct);
  const newFloats = run.fx.filter((f) => f.id > s.lastFloat);
  if (newActs.length) s.lastAct = newActs[newActs.length - 1].id;
  if (newFloats.length) s.lastFloat = newFloats[newFloats.length - 1].id;
  const e = run.enemy;
  const foeKey = e && run.phase === 'fight' && run.enemyAttackSeq > 0 ? `${run.floor}-${run.room}-${run.roomIndex}-${run.enemyAttackSeq}` : s.foeKey;
  const newFoe = foeKey !== s.foeKey;
  s.foeKey = foeKey;
  // the room's motion, restarted when the DOM's shake and quake restart (useReplay in RoomView)
  const fighting = run.phase === 'fight';
  const heavy = fighting ? [...run.acts].reverse().find((a) => HEAVY.has(a.kind) && !a.echo) : undefined;
  const shakeKey = heavy ? `${heavy.id}` : '';
  if (shakeKey !== s.shake.key) s.shake = { key: shakeKey, kind: heavy ? (heavy.kind === 'storm' || heavy.kind === 'meteor' ? heavy.kind : 'heavy') : '', at: now };
  const quake = e && e.boss ? (run.enemyAttackSeq === 0 ? 'land' : run.enemyAttackSeq % 2 ? 'slam' : 'toll') : '';
  const quakeKey = quake ? `${run.roomIndex}-${run.enemyAttackSeq}` : '';
  if (quakeKey !== s.quake.key) s.quake = { key: quakeKey, kind: quake, at: now };
  const sceneKey = `${game.save.runCount}-${run.floor}-${run.room}`;
  if (sceneKey !== s.scene.key) s.scene = { key: sceneKey, at: now };
  if (!spawn) return;
  const siphon = c.skills.includes('siphon');
  for (const a of newActs) {
    const node = moveFx(c.classId, a.kind, { ey: s.aim, alt: a.id % 2 === 1, drain: siphon && DRAINS.has(a.kind), still });
    // An echo (the Needle's rule) replays the effect in violet glass, a little fainter.
    if (node) s.moves.push(startFx(a.echo ? { box: [0, 0, 0, 0], kids: [node], tone: 'echo', rest: { o: 0.8 } } : node, now, speed));
  }
  if (newFoe && e) {
    const { left, feet } = foePlace(e);
    const node = foeFx({ type: e.type, seq: run.enemyAttackSeq, left, size: enemySizeOf(e) * AUTHORED, feet });
    if (node) s.foes.push(startFx(node, now, speed));
  }
  for (const f of newFloats) {
    const [left, top] = floatAt(f.kind, f.target, f.id);
    s.floats.push(startFx(floatFx(f.kind, f.kind === 'hurt' ? `-${f.text}` : f.text, left, top), now, 1));
  }
}

const NO_TINT = { o: 1, b: 1, glow: 0, gray: 0 };

/**
 * The room's one canvas, over the scenery: the enemies (the scene's figures,
 * moving with the room's jolts, quakes and slide-in), the climber and its
 * auras, the effects of its moves and of the enemy's attacks, and the numbers
 * that float up. The climber and the effects are not shaken, as the DOM they
 * replace was not. The canvas loop paints it every frame straight from the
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
    aim: 222,
    wardAt: null,
    bulwarkAt: null,
    moves: [],
    foes: [],
    floats: [],
    shake: { key: '', kind: '', at: 0 },
    quake: { key: '', kind: '', at: 0 },
    scene: { key: '', at: 0 },
  });
  // Moves already made when the room comes into view are history, not news.
  const started = useRef(false);

  useEffect(() => {
    let ctx: CanvasRenderingContext2D | null = null;
    return addPainter((now) => {
      const el = canvas.current;
      const run = game.run;
      const s = state.current;
      if (!el || !el.isConnected || !run) return;
      // Out of view (the room's camera layer is asleep): no painting and no bookkeeping. On waking,
      // the first frame catches up with the run without starting effects for moves already made.
      if (el.closest('.asleep')) {
        if (started.current) {
          started.current = false;
          s.moves = [];
          s.foes = [];
          s.floats = [];
        }
        return;
      }
      const still = reducedMotion();
      follow(s, run, now, still, started.current);
      started.current = true;
      // Canvas pixels per design pixel: the game's scale, the room's zoom and the screen, within the budget.
      const px = Math.min((ui.layout.scale || 1) * ui.layout.roomZoom * (window.devicePixelRatio || 1), maxScale());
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
      // the dust in the air and the enemies, moving with the room: its jolts and quakes, and its slide in
      const dusty = currentRoom(run).type !== 'bridge';
      if (dusty || (scene && scene.figures.size > 0)) {
        const speed = game.save.speed;
        const at = (m: { kind: string; at: number }) => (m.kind && !still ? play(SHAKE[m.kind], (now - m.at) / 1000, speed) : null);
        const jolt = at(s.shake);
        const quake = at(s.quake);
        const slide = play(SCENE_IN, (now - s.scene.at) / 1000, 1);
        const dx = (jolt?.x ?? 0) + (quake?.x ?? 0) + (slide?.x ?? 0);
        const dy = (jolt?.y ?? 0) + (quake?.y ?? 0);
        g.setTransform(px, 0, 0, px, dx * px, dy * px);
        const alpha = slide?.o ?? 1;
        if (dusty) drawFx(g, motes(still), now / 1000, 1, px, { o: alpha, b: 1, glow: 0, gray: 0 }, 'plain');
        if (scene) scene.paint(g, now, px, still, alpha);
      }
      // the authored space: 1.5x, offset into the room
      const apx = (px * 2) / 3;
      g.setTransform(apx, 0, 0, apx, AUTHORED_LEFT * px, AUTHORED_TOP * px);
      const inBox = (draw: () => void) => {
        g.save();
        g.translate(HERO_BOX.x, HERO_BOX.y);
        draw();
        g.restore();
      };
      if (s.wardAt !== null) inBox(() => drawFx(g, wardAura(still), (now - s.wardAt!) / 1000, 1, apx, NO_TINT, 'plain'));
      drawHero(g, s.look, now, apx, still);
      if (s.bulwarkAt !== null) inBox(() => drawFx(g, bulwarkAura(still), (now - s.bulwarkAt!) / 1000, 1, apx, NO_TINT, 'plain'));
      s.moves = s.moves.filter((f) => playFx(g, f, now, apx));
      s.foes = s.foes.filter((f) => playFx(g, f, now, apx));
      g.setTransform(px, 0, 0, px, 0, 0);
      s.floats = s.floats.filter((f) => playFx(g, f, now, px));
    });
  }, []);

  return <canvas ref={canvas} class="fx-canvas" style={css({ width: ROOM_W, height: ROOM_H })} aria-hidden="true" />;
}
