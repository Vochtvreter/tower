/** A frozen, native room for the review gallery. No running save or game loop. */
import { render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import '@fontsource/jersey-10/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './styles.css';
import './graphics-refinement.css';
import './room-scene.css';
import { applyGraphicsMode } from './graphics';
import { floorEnemyPool, finalOf } from './game/data';
import { drawHero, HERO_RIGS, newHeroLook } from './render/hero';
import { FOE_RIGS } from './render/foes';
import { drawFoe, newLook } from './render/figure';
import { foeLook } from './render/looks';
import { drawFx } from './render/fx';
import { motes } from './render/effects';
import { moonRoomFx } from './render/moonRoom';
import { RoomScenery } from './ui/room/Scenery';
import { css } from './ui/css';
import { installTower } from './ui/scenery/install';
import { dressFor } from './ui/scenery/sets';
import { ROOM_REVIEWS, ROOM_REVIEW_BY_ID } from './room-review-data';
import type { RoomReview } from './room-review-data';

const ROOM_W = 840;
const ROOM_H = 440;
// Past all entrance clips; identical in both frames and on every visit.
const STILL_TIME = 12000;
const TINT = { o: 1, b: 1, glow: 0, gray: 0 };
type Variant = 'approved' | 'expanded';
interface SceneRequest { id: string; variant: Variant; figures: boolean }
const query = new URLSearchParams(location.search);
const initial: SceneRequest = {
  id: query.get('id') ?? ROOM_REVIEWS[0].id,
  variant: query.get('variant') === 'approved' ? 'approved' : 'expanded',
  figures: query.get('figures') !== 'false',
};
document.documentElement.dataset.roomMaterials = initial.variant;
applyGraphicsMode('refined');

function FrozenRoom({ entry, figures }: { entry: RoomReview; figures: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(Math.max(.1, window.innerWidth / ROOM_W));
  const hero = useMemo(() => {
    const look = newHeroLook(HERO_RIGS.knight, 0);
    look.moonlit = entry.moon;
    return look;
  }, [entry.moon]);
  const foe = useMemo(() => {
    const final = finalOf(entry.towerId);
    const pool = entry.tower.pools.length ? floorEnemyPool(entry.tower, entry.floorNumber) : ['bones'];
    const type = entry.room.type === 'boss' ? (final?.wears ?? entry.tower.boss) : pool[entry.roomIndex % pool.length];
    const style = foeLook(type);
    const size = style.size ?? (entry.room.type === 'boss' ? 240 : entry.room.type === 'elite' ? 160 : 128);
    const look = newLook(FOE_RIGS[type] ?? FOE_RIGS.bones, size, 0, type);
    look.moon = entry.moon && !final;
    look.elite = entry.room.type === 'elite';
    return { look, lift: style.lift ?? 0, left: 511 - size / 2 };
  }, [entry]);
  const dress = useMemo(() => entry.moon && entry.room.type !== 'bridge'
    ? dressFor(entry.tower.theme, entry.room.type, entry.name, true).moon
    : undefined, [entry]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => setScale(Math.max(.1, el.clientWidth / ROOM_W));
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
    const px = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * scale));
    el.width = Math.round(ROOM_W * px);
    el.height = Math.round(ROOM_H * px);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, el.width, el.height);
    g.imageSmoothingEnabled = false;
    g.setTransform(px, 0, 0, px, 0, 0);
    if (entry.room.type !== 'bridge') drawFx(g, motes(true), STILL_TIME / 1000, 1, px, TINT, 'plain');
    if (dress) drawFx(g, moonRoomFx(dress, true, entry.hasLadder), STILL_TIME / 1000, 1, px, TINT, 'plain');
    if (figures) {
      // Gate review retains its native quiet entrance; every other room uses a
      // deterministic representative from its real floor's enemy pool.
      if (entry.room.type !== 'gate') {
        g.save();
        g.translate(foe.left, 380 - foe.look.size - foe.lift);
        drawFoe(g, foe.look, STILL_TIME, px, true);
        g.restore();
      }
      g.setTransform(px * 2 / 3, 0, 0, px * 2 / 3, (250 - 200 * 2 / 3) * px, (380 - 594 * 2 / 3) * px);
      drawHero(g, hero, STILL_TIME, px * 2 / 3, true);
    }
    for (const animation of room.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = STILL_TIME;
    }
    parent.postMessage({ type: 'tower-room-ready', id: entry.id }, '*');
  }, [entry, figures, scale, hero, foe, dress]);

  return (
    <div ref={stage}
      class={`review-native room-view theme-${entry.tower.theme} type-${entry.room.type} ${entry.moon ? 'moonlit' : ''} ${entry.rebuilt ? 'rebuilt' : ''}`}
      style={css({ height: ROOM_H * scale, '--gs': '1' })}
      role="img" aria-label={`${entry.tower.name}, floor ${entry.floorNumber}, ${entry.name}. Frozen native room.`}>
      <div class="room-frame" style={{ transform: `scale(${scale})` }}>
        <div class="scene">
          <RoomScenery tower={entry.tower} room={entry.room} floor={entry.floorIndex} hasLadder={entry.hasLadder} chestOpen={false} />
          {entry.moon && !entry.rebuilt && <div class="moonlight" aria-hidden="true" />}
          {figures && entry.room.type !== 'gate' && (
            <div class="enemy-wrap" style={css({ left: foe.left, bottom: 60 + foe.lift, width: foe.look.size, height: foe.look.size })}>
              <div class="shadow" style={css({ width: foe.look.size * .8, bottom: -8 - foe.lift })} />
            </div>
          )}
        </div>
        {figures && <div class="authored"><div class="hero-wrap knight"><div class="shadow" style={css({ width: 112 })} /></div></div>}
        <canvas ref={canvas} class="fx-canvas review-figures" width={ROOM_W} height={ROOM_H} aria-hidden="true" />
        <div class="vignette" />
      </div>
    </div>
  );
}

function Scene() {
  const [request, setRequest] = useState(initial);
  useLayoutEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== parent || !event.data || event.data.type !== 'tower-room-request') return;
      const { id, variant, figures } = event.data;
      if (!ROOM_REVIEW_BY_ID.has(id) || !['approved', 'expanded'].includes(variant)) return;
      document.documentElement.dataset.roomMaterials = variant;
      setRequest({ id, variant, figures: figures !== false });
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  const entry = ROOM_REVIEW_BY_ID.get(request.id) ?? ROOM_REVIEWS[0];
  installTower(entry.tower.theme, entry.moon);
  return <FrozenRoom key={entry.id} entry={entry} figures={request.figures} />;
}

render(<Scene />, document.getElementById('room-scene-root')!);
