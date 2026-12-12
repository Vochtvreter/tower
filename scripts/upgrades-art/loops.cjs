// Records a class's skill loops for the Upgrades window's Skills page
// (src/ui/upgrades/loops/<id>.webp: 880x400, 36 frames 50 ms apart) from the
// game itself, with the room's scenery, plates and floating words left out.
// The page's clock is Playwright's, stepped 50 ms a frame, so every loop is
// sharp and the same each time. The enemy and the climber are kept at full
// health so the fight goes on until the move is seen.
//
//   npx vite --port 5199 &
//   node scripts/upgrades-art/loops.cjs hunter [http://localhost:5199/] [--only volley,heartseeker]
//
// Each loop starts a few frames before its move, so it shows the wind-up. An
// alteration with a move of its own is learned for its loop.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const classId = args[0];
const url = (args[1] && !args[1].startsWith('--') ? args[1] : 'http://localhost:5199/').replace(/\/?$/, '/');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const FRAMES = 36;
// The heals that fire only once the climber is hurt.
const LOW = ['secondwind', 'beads'];
// Where the loop's left edge stands in the room (scene pixels): the climber a quarter in, the enemy at the right.
const X = Number(args.includes('--x') ? args[args.indexOf('--x') + 1] : 190);
const BEFORE = 6;
const STEP = 50;
const out = path.join(__dirname, '../../src/ui/upgrades/loops');
const tmp = fs.mkdtempSync('/tmp/loops-');

async function record(browser, loop) {
  const context = await browser.newContext({ viewport: { width: 1420, height: 800 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.clock.install();
  await page.goto(`${url}?notrack&hide=scenery,roomui`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.class-select');
  // A plain night behind the figures, with the floor's edge, as the other loops have; the shadows stay.
  await page.addStyleTag({
    content: `.room-frame { background: linear-gradient(#0e0b1c 200px, #1b1636 378px, #29254d 378px, #29254d 382px, #111024 382px, #13101f 392px) !important; }
      .vignette, .plate, .room-board > :not(.room-frame-box) { visibility: hidden !important; }`,
  });
  await page.evaluate(
    async ({ classId, loop }) => {
      const store = await import('/src/store.ts');
      const data = await import('/src/game/data.ts');
      const { game, act } = store;
      act(() => {
        game.save.cleared[data.SUMMIT.id] = ['knight'];
      });
      store.pickClass(classId);
      act(() => {
        const c = game.save.chars[classId];
        c.level = 12;
        if (loop.learn) c.skills = [...c.skills, loop.learn];
        game.save.autoClimb = false;
      });
      store.setCamera('room');
      store.startClimb();
      // Keep both alive, and the words that would float off the room unsaid.
      const keep = () => {
        const run = game.run;
        if (run) {
          if (!Object.getOwnPropertyDescriptor(run, 'fx')?.get) Object.defineProperty(run, 'fx', { get: () => [], set: () => {}, configurable: true });
          if (run.enemy) {
            run.enemy.hp = run.enemy.maxHp = 1e12;
            run.enemy.timer = 99;
          }
          // Only the move recorded fires: every other cooldown is held, and so is the count of hits.
          for (const id of Object.keys(run.cds)) if (id !== loop.skill) run.cds[id] = 99;
          if (loop.skill !== loop.nth) run.hits = 1;
          // A heal that waits for the climber to be hurt (Second Wind, Holy Beads) is recorded with the climber low.
          run.hp = loop.low ? Math.min(run.hp, store.heroStatsNow().maxHp * 0.3) : Math.max(run.hp, 1e6);
        }
        requestAnimationFrame(keep);
      };
      keep();
    },
    { classId, loop },
  );
  await page.clock.runFor(1000);
  const room = await page.locator('.room-frame').boundingBox();
  // The room is 840x440 scene pixels; the loop shows the middle 440x200 of its lower part, climber to enemy.
  const z = room.width / 840;
  const clip = { x: room.x + X * z, y: room.y + 200 * z, width: 440 * z, height: 200 * z };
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
      if (ring.length > BEFORE) ring.shift();
      const hit = await page.evaluate(
        async ({ kind, base }) => {
          const { game } = await import('/src/store.ts');
          return !!game.run?.acts.some((a) => a.id > base && a.kind === kind);
        },
        { kind: loop.kind, base },
      );
      if (hit) seen = i;
    } else if (ring.length >= FRAMES) break;
  }
  await context.close();
  if (seen < 0) throw new Error(`${loop.id}: the move never came`);
  const dir = path.join(tmp, loop.id);
  fs.mkdirSync(dir);
  ring.forEach((buf, i) => fs.writeFileSync(path.join(dir, `${String(i).padStart(3, '0')}.png`), buf));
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
  for (const id of CLASS_SKILLS[classId]) {
    const nth = CLASS_SKILLS[classId].find((s) => SKILLS[s].kind === 'nth');
    loops.push({ id, kind: id, learn: null, skill: id, nth, low: LOW.includes(id) });
    for (const alt of Object.values(SKILLS).filter((s) => s.alters === id && s.move)) loops.push({ id: alt.id, kind: alt.id, learn: alt.id, skill: id, nth });
  }
  const browser = await chromium.launch();
  for (const loop of loops.filter((l) => !only || only.includes(l.id))) await record(browser, loop);
  await browser.close();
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
