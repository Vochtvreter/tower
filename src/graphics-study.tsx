/** A native, fixed-scene review of Tower's painted-material and pixel-character treatment. */
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '@fontsource/jersey-10/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './styles.css';
import './graphics-refinement.css';
import './graphics-study.css';
import hybridWall from './assets/refinement/spire-wall-hybrid.webp';
import { applyGraphicsMode } from './graphics';
import type { GraphicsMode } from './graphics';
import { frameGate } from './frameRate';
import { CROOKED_SPIRE } from './game/data/towers';
import { drawHero, HERO_RIGS, newHeroLook } from './render/hero';
import { FOE_RIGS } from './render/foes';
import { drawFoe, newLook } from './render/figure';
import { artBox } from './render/bitmaps';
import { drawFx } from './render/fx';
import { motes } from './render/effects';
import { RoomScenery } from './ui/room/Scenery';
import { Sprite } from './ui/Sprite';
import { css } from './ui/css';
import { spriteArt } from './ui/sprites';
import { roomWall } from './ui/scenery/pieces';
import { SPIRE } from './ui/scenery/themes';

const ROOM_W = 840;
const ROOM_H = 440;
const FLOOR = 4;
const ROOM = CROOKED_SPIRE.floors[FLOOR].rooms[1];
const LABEL: Record<GraphicsMode, string> = { original: 'Original', refined: 'Enhanced' };
const TINT = { o: 1, b: 1, glow: 0, gray: 0 };
const initialMode: GraphicsMode = new URLSearchParams(location.search).get('graphics') === 'original' ? 'original' : 'refined';

applyGraphicsMode(initialMode);

/** Native figures at their exact room positions and sizes; no running game or save changes. */
function StudyScene({ mode, motion }: { mode: GraphicsMode; motion: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useMemo(() => newHeroLook(HERO_RIGS.knight, 0), []);
  const foe = useMemo(() => newLook(FOE_RIGS.bones, 128, 0, 'bones'), []);
  const clock = useRef(12000);
  const [scale, setScale] = useState(Math.min(1, Math.max(0.2, (window.innerWidth - 48) / ROOM_W)));

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / ROOM_W));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const room = stage.current;
    if (!el || !room) return;
    const g = el.getContext('2d');
    if (!g) return;
    // At most two backing pixels per room pixel. The art's own integer-grid
    // bitmap renderer remains in charge of all figures and their edges.
    const px = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * scale));
    el.width = Math.round(ROOM_W * px);
    el.height = Math.round(ROOM_H * px);
    const still = !motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animations = room.getAnimations({ subtree: true });
    for (const animation of animations) animation.pause();
    let cssBeat = -1;

    const paint = () => {
      const now = clock.current;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, el.width, el.height);
      g.imageSmoothingEnabled = false;
      g.setTransform(px, 0, 0, px, 0, 0);
      drawFx(g, motes(still), now / 1000, 1, px, TINT, 'plain');
      g.save();
      g.translate(447, 380 - foe.size);
      drawFoe(g, foe, now, px, still);
      g.restore();
      // The game's authored 900x744 figure space is mounted at 2/3 scale.
      g.setTransform(px * 2 / 3, 0, 0, px * 2 / 3, (250 - 200 * 2 / 3) * px, (380 - 594 * 2 / 3) * px);
      drawHero(g, hero, now, px * 2 / 3, still);
      // The same clock holds CSS torch loops and the rig together, including
      // when a version changes. A paused comparison therefore stays identical.
      const beat = Math.floor(now / 100);
      if (beat !== cssBeat) {
        cssBeat = beat;
        for (const animation of animations) animation.currentTime = beat * 100;
      }
    };
    paint();
    if (still) return;
    // Use the game's normal frame gate for the figures. The small CSS loops
    // still advance together at 10Hz, and a hidden page does not paint.
    const gate = frameGate();
    let previous = performance.now();
    let request = 0;
    const step = (stamp: number) => {
      const elapsed = Math.max(0, Math.min(100, stamp - previous));
      previous = stamp;
      if (!document.hidden) {
        clock.current += elapsed;
        if (gate.drawsAt(stamp)) paint();
      }
      request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    return () => cancelAnimationFrame(request);
  }, [mode, motion, scale, hero, foe]);

  return (
    <div
      ref={stage}
      class="study-native room-view theme-spire type-combat"
      style={css({ height: ROOM_H * scale })}
      role="img"
      aria-label={`${LABEL[mode]} graphics: the Knight and Bone Guard in the Crooked Spire's Great Hall.`}
    >
      <div class="room-frame study-room-frame" style={{ transform: `scale(${scale})` }}>
        <div class="scene">
          <RoomScenery tower={CROOKED_SPIRE} room={ROOM} floor={FLOOR} hasLadder chestOpen={false} />
          <div class="enemy-wrap" style={css({ width: 128, height: 128 })}>
            <div class="shadow" style={css({ width: 102.4 })} />
          </div>
        </div>
        <div class="authored">
          <div class="hero-wrap knight"><div class="shadow" style={css({ width: 112 })} /></div>
        </div>
        <canvas ref={canvas} class="fx-canvas study-figures" width={ROOM_W} height={ROOM_H} aria-hidden="true" />
        <div class="vignette" />
      </div>
    </div>
  );
}

/** Actual source material: the original pixel painter or a crop of the shared painted backdrop. */
function StoneDetail({ mode }: { mode: GraphicsMode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext('2d');
    if (!el || !g || mode !== 'original') return;
    const picture = roomWall(SPIRE);
    g.clearRect(0, 0, el.width, el.height);
    for (let y = 0; y < 28; y++) {
      for (let x = 0; x < 36; x++) {
        const color = picture.px[(y + 4) * picture.w + x + 36];
        if (!color) continue;
        g.fillStyle = color;
        g.fillRect(x * 6, y * 6, 6, 6);
      }
    }
  }, [mode]);
  return mode === 'refined'
    ? <div class="study-painted-stone" style={{ backgroundImage: `url(${hybridWall})` }} role="img" aria-label="Enhanced Spire masonry: a crop of the painted stone material used in the room." />
    : <canvas ref={canvas} width={216} height={168} role="img" aria-label="Original Spire masonry, enlarged to show its native pixel surface." />;
}

/** The same named art used by drawHero, without the empty area of its rig grid. */
function EquipmentDetail({ name, label }: { name: string; label: string }) {
  const art = spriteArt(name);
  const box = artBox(name);
  return (
    <svg
      class="study-equipment"
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      width={box.w * 9}
      height={box.h * 9}
      role="img"
      aria-label={label}
      shape-rendering="crispEdges"
    >
      {art.layers.map(([fill, d], i) => <path key={i} fill={fill} d={d} />)}
    </svg>
  );
}

function Study() {
  const [mode, setMode] = useState<GraphicsMode>(initialMode);
  const [motion, setMotion] = useState(false);
  const select = (next: GraphicsMode) => {
    applyGraphicsMode(next);
    setMode(next);
    const url = new URL(location.href);
    url.searchParams.set('graphics', next);
    history.replaceState(null, '', url);
  };
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.altKey || event.ctrlKey || event.metaKey || target?.isContentEditable || target?.matches('input, textarea, select')) return;
      if (event.key === '1') select('original');
      if (event.key === '2') select('refined');
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);

  return (
    <div class="study-shell">
      <header class="study-topbar">
        <a class="study-brand" href={`./play.html?graphics=${mode}`} aria-label="Tower — open the game">
          <Sprite name="logo" size={32} /> <span>Tower</span>
        </a>
        <span class="study-edition">Graphics study</span>
        <a class="study-game-link" href={`./play.html?graphics=${mode}`}>Open the game</a>
      </header>

      <main>
        <section class="study-intro" aria-labelledby="study-title">
          <p class="study-eyebrow">The Crooked Spire, enhanced</p>
          <h1 id="study-title">Painted stone. Pixel heroes.</h1>
          <p class="study-lead">Richer stone and softer light surround the familiar pixel characters. A more detailed world, built to keep the action clear.</p>
        </section>

        <section class="study-comparison" aria-labelledby="scene-title">
          <div class="study-toolbar">
            <div>
              <p class="study-eyebrow">The Crooked Spire · Floor 5</p>
              <h2 id="scene-title">The Great Hall</h2>
            </div>
            <div class="study-switch" role="group" aria-label="Graphics version">
              <button type="button" aria-pressed={mode === 'original'} onClick={() => select('original')}><span class="study-key" aria-hidden="true">1</span> Original</button>
              <button type="button" aria-pressed={mode === 'refined'} onClick={() => select('refined')}><span class="study-key" aria-hidden="true">2</span> Enhanced</button>
            </div>
          </div>
          <div class="study-room-surround">
            <StudyScene mode={mode} motion={motion} />
          </div>
          <div class="study-scene-caption">
            <p><span class="study-mode-dot" /> <strong aria-live="polite">{LABEL[mode]}</strong><span class="study-caption-divider">/</span>Same room. Same Knight.</p>
            <button type="button" class="study-motion" aria-pressed={motion} onClick={() => setMotion(!motion)}><span aria-hidden="true">{motion ? 'Ⅱ' : '▷'}</span> {motion ? 'Pause motion' : 'Animate scene'}</button>
          </div>
        </section>

        <section class="study-approach" aria-label="How the graphics work together">
          <div class="study-approach-grid">
            <article>
              <h2>One cached backdrop</h2>
              <p>Painted stone and baked shading add depth. The room reuses this still surface while the action moves in front.</p>
            </article>
            <article>
              <h2>Original pixel characters</h2>
              <p>The Knight and enemies keep their crisp shapes and familiar animation. The full game retains its motion timing.</p>
            </article>
          </div>
          {/* Verified build-to-build performance metrics can follow here. Both visual modes use the optimized renderer. */}
        </section>

        <section class="study-details" aria-labelledby="details-title">
          <div class="study-details-heading">
            <h2 id="details-title">The materials, closer up.</h2>
            <p>The switch updates these too.</p>
          </div>
          <div class="study-detail-grid">
            <article class="study-detail-card">
              <div class="study-detail-top"><span>Stonework</span><span class="study-detail-scale">Source detail</span></div>
              <div class="study-detail-art study-stone-art"><StoneDetail mode={mode} /></div>
              <div class="study-detail-copy"><h3>A richer stone surface.</h3><p>Painted bevels, worn faces and quiet violet shadows give the architecture more depth.</p></div>
            </article>
            <article class="study-detail-card">
              <div class="study-detail-top"><span>Sword</span><span class="study-detail-scale">3×</span></div>
              <div class="study-detail-art"><EquipmentDetail key={`sword-${mode}`} name="knightSword" label={`${LABEL[mode]} Knight sword, enlarged.`} /></div>
              <div class="study-detail-copy"><h3>A sharper glint of steel.</h3><p>A bright reflection and a darker blade facet catch the room’s warm light.</p></div>
            </article>
            <article class="study-detail-card">
              <div class="study-detail-top"><span>Shield</span><span class="study-detail-scale">3×</span></div>
              <div class="study-detail-art"><EquipmentDetail key={`shield-${mode}`} name="knightShield" label={`${LABEL[mode]} Knight shield, enlarged.`} /></div>
              <div class="study-detail-copy"><h3>A shield with more depth.</h3><p>A worn metal bevel and small rivets frame the familiar blue face and crest.</p></div>
            </article>
          </div>
        </section>

        <footer class="study-footer">
          <div><p class="study-eyebrow">The details in context</p><p>Try the enhanced graphics during a climb.</p></div>
          <a class="study-play" href={`./play.html?graphics=${mode}`}>Play Tower</a>
        </footer>
      </main>
    </div>
  );
}

render(<Study />, document.getElementById('study-root')!);
