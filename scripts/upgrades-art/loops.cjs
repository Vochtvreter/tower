// Records a class's skill loops for the Upgrades window's Skills page
// (src/ui/upgrades/loops/<id>.webp: 880x400, 36 frames or more 50 ms apart)
// from the game itself, with the room's scenery, plates and floating words
// left out. The page's clock is Playwright's, held still and stepped 50 ms a
// frame, so every loop is sharp, plays at the game's own speed and is the same
// each time. The enemy and the climber are kept at full health so the fight
// goes on until the move is seen.
//
//   npx vite --port 5199 &
//   node scripts/upgrades-art/loops.cjs hunter [http://localhost:5199/] [--only volley,heartseeker] [--out folder]
//
// Each loop starts a few frames before its move, so it shows the wind-up. An
// alteration with a move of its own is learned for its loop; one with nothing of
// its own to see has none, and the page shows its skill's. The enemy holds
// its blows, but for a move that needs one (`BLOWS`): that blow is made to come
// when the loop wants it, through the fight's state in the page alone.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const classId = args[0];
const url = (args[1] && !args[1].startsWith('--') ? args[1] : 'http://localhost:5199/').replace(/\/?$/, '/');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
// The share of health the climber is kept at where the move waits until he is hurt, or (the clown car) for the blow that would fell him.
const HURT = { secondwind: 0.3, beads: 0.3, bow: 0.3, clowncar: 0 };
// The moves with an enemy's blow in them: the seconds from the move to the blow, or 0 where the blow brings the move on.
const BLOWS = { custard: 0.95, encore: 1.45, pratfall: 0, clowncar: 0, cushion: 1.15 };
// Alterations that are seen in the course of their skill's own move: their loop begins with that move.
const WITHIN = ['encore', 'cushion'];
// The look a class wears here, if not the plain one: in his hand-me-downs the clown is not himself yet.
const LOOK = { clown: 1 };
// Where the loop's left edge stands in the room (scene pixels): the climber a quarter in, the enemy at the right.
const X = Number(args.includes('--x') ? args[args.indexOf('--x') + 1] : 190);
const STEP = 50;
// Frames before the move (more where the enemy winds up for the blow that brings it on), after it, and after a blow that follows it.
const BEFORE = 6;
const WINDUP = 11;
const AFTER = 30;
const PAST_BLOW = 20;
const out = args.includes('--out') ? path.resolve(args[args.indexOf('--out') + 1]) : path.join(__dirname, '../../src/ui/upgrades/loops');
const tmp = fs.mkdtempSync('/tmp/loops-');

async function record(browser, loop) {
  const context = await browser.newContext({ viewport: { width: 1420, height: 800 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.clock.install();
  await page.goto(`${url}?notrack&hide=scenery,roomui`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.class-select');
  // Installed, the clock still runs by itself (through every screenshot too) until it is paused.
  await page.clock.pauseAt(Date.now() + 1000);
  // A plain night behind the figures, with the floor's edge, as the other loops have; the shadows stay.
  await page.addStyleTag({
    content: `.room-frame { background: linear-gradient(#0e0b1c 200px, #1b1636 378px, #29254d 378px, #29254d 382px, #111024 382px, #13101f 392px) !important; }
      .vignette, .plate, .room-board > :not(.room-frame-box) { visibility: hidden !important; }`,
  });
  await page.evaluate(
    async ({ classId, loop, look }) => {
      const store = await import('/src/store.ts');
      const data = await import('/src/game/data.ts');
      const { findClass } = await import('/src/game/sim.ts');
      const { game, act } = store;
      // Every class may be played: the Blood Moon has risen, and a secret one is found.
      act(() => {
        game.save.cleared[data.SUMMIT.id] = ['knight'];
        findClass(game.save, classId);
      });
      store.pickClass(classId);
      act(() => {
        const c = game.save.chars[classId];
        c.level = 12;
        c.tiers = { weapon: look, offhand: look, armor: look };
        if (loop.learn) c.skills = [...c.skills, loop.learn];
      });
      store.setCamera('room');
      store.startClimb();
      let foe = null;
      // Keep both alive, and the words that would float off the room unsaid.
      const keep = () => {
        const run = game.run;
        if (run) {
          if (!Object.getOwnPropertyDescriptor(run, 'fx')?.get) Object.defineProperty(run, 'fx', { get: () => [], set: () => {}, configurable: true });
          const e = run.enemy;
          if (e) e.hp = e.maxHp = 1e12;
          // It strikes every few seconds where its blow brings the move on, and else not until it is told to. A timed move comes a second into the fight.
          if (e && e !== foe) {
            foe = e;
            e.interval = loop.blow === 0 ? 5 : 99;
            if (loop.blow !== 0) e.timer = 99;
            if (loop.skill in run.cds) run.cds[loop.skill] = 1;
          }
          // Only the move recorded fires: every other cooldown is held, and so is the count of hits.
          for (const id of Object.keys(run.cds)) if (id !== loop.skill || loop.blow === 0) run.cds[id] = 99;
          if (loop.skill !== loop.nth) run.hits = run.plain = 1;
          // The clown's falls are counted, not rolled: the count is full for that loop, and empty for the others. His car may always come.
          run.trip = loop.id === 'pratfall' ? 1 : 0;
          run.lastStand = false;
          run.hp = loop.hurt === undefined ? Math.max(run.hp, 1e6) : Math.max(1, Math.min(run.hp, store.heroStatsNow().maxHp * loop.hurt));
        }
        requestAnimationFrame(keep);
      };
      keep();
    },
    { classId, loop, look: LOOK[classId] ?? 0 },
  );
  await page.clock.runFor(1000);
  const room = await page.locator('.room-frame').boundingBox();
  // The room is 840x440 scene pixels; the loop shows the middle 440x200 of its lower part, climber to enemy.
  const z = room.width / 840;
  const clip = { x: room.x + X * z, y: room.y + 200 * z, width: 440 * z, height: 200 * z };
  const before = loop.blow === 0 ? WINDUP : BEFORE;
  const frames = before + Math.max(AFTER, ((loop.blow ?? 0) * 1000) / STEP + PAST_BLOW);
  const ring = [];
  let seen = -1;
  const base = await page.evaluate(async () => {
    const { game } = await import('/src/store.ts');
    return game.run?.acts.at(-1)?.id ?? -1;
  });
  for (let i = 0; i < 1200; i++) {
    await page.clock.runFor(STEP);
    const shot = await page.screenshot({ clip, scale: 'device' });
    ring.push(shot);
    if (seen < 0) {
      if (ring.length > before) ring.shift();
      const hit = await page.evaluate(
        async ({ kind, base }) => {
          const { game } = await import('/src/store.ts');
          return !!game.run?.acts.some((a) => a.id > base && a.kind === kind);
        },
        { kind: loop.kind, base },
      );
      if (hit) seen = i;
      if (hit && loop.blow) await page.evaluate(async (s) => ((await import('/src/store.ts')).game.run.enemy.timer = s), loop.blow);
    } else if (ring.length >= frames) break;
  }
  await context.close();
  if (seen < 0) throw new Error(`${loop.id}: the move never came`);
  const dir = path.join(tmp, loop.id);
  fs.mkdirSync(dir);
  ring.forEach((buf, i) => fs.writeFileSync(path.join(dir, `${String(i).padStart(3, '0')}.png`), buf));
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, `${loop.id}.webp`);
  execFileSync('python3', ['-I', '-c', PACK, dir, file]);
  console.log(`${file}: ${ring.length} frames`);
}

// Scales each 2x frame to 880x400 and packs them as a looping lossy webp, 50 ms a frame.
const PACK = `
import sys, glob
from PIL import Image
frames = [Image.open(p).convert('RGB').resize((880, 400), Image.LANCZOS) for p in sorted(glob.glob(sys.argv[1] + '/*.png'))]
frames[0].save(sys.argv[2], save_all=True, append_images=frames[1:], duration=50, loop=0, quality=80, method=6)
`;

(async () => {
  const { CLASS_SKILLS, SKILLS } = await loadData();
  const loops = [];
  const nth = CLASS_SKILLS[classId].find((s) => SKILLS[s].kind === 'nth');
  for (const skill of CLASS_SKILLS[classId]) {
    const loop = (id, learn) => ({ id, kind: WITHIN.includes(id) ? skill : id, learn, skill, nth, hurt: HURT[id], blow: BLOWS[id] });
    loops.push(loop(skill, null));
    for (const alt of Object.values(SKILLS).filter((s) => s.alters === skill && (s.move || s.shows || WITHIN.includes(s.id)))) loops.push(loop(alt.id, alt.id));
  }
  // A name asked for that has no loop is said, not passed over in silence.
  const none = (only ?? []).filter((id) => !loops.some((l) => l.id === id));
  if (none.length) {
    console.error(`no loop for ${none.join(', ')}: not a skill of the ${classId}'s, or an alteration with nothing of its own to see. Loops there are: ${loops.map((l) => l.id).join(', ')}`);
    process.exitCode = 1;
  }
  const browser = await chromium.launch();
  for (const loop of loops.filter((l) => !only || only.includes(l.id))) await record(browser, loop);
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

async function loadData() {
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  try {
    return await server.ssrLoadModule('/src/game/data.ts');
  } finally {
    await server.close();
  }
}
