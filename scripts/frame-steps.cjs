// Whether the game's frames keep in step: it plays the room at 4x with
// "Light" motion (30 a second) on this machine's 60 Hz clock, which stands in
// for 60 a second on a 120 Hz one, traces it, and counts the gaps between the
// frames the page presented in BeginFrame ticks. In step, every gap is 2. A
// gap of 1 is two frames in one slot: on a computer with two screens at
// different rates, that is what leaves a frame waiting on the slower screen
// and makes every window there stutter (docs/graphics-performance.md, "Frames
// out of step"). "3 then 1" is a frame presented late; "1 1" one drawn too many.
//
//   npm run build && npx vite preview --port 4173 &
//   xvfb-run -a node scripts/frame-steps.cjs [url] [--seconds 20] [--runs 2] [--css "..."] [--query "?hide=still"]
//
// Run it under xvfb-run with Chrome's GPU path (the default flags here), and
// compare a change with the build before it and with `--query "?hide=still"`
// (no CSS animations at all, about 5% one-tick gaps here), over a few runs:
// one run moves by several points. Needs Playwright with Chromium.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const url = args.find((a) => /^https?:/.test(a)) ?? 'http://localhost:4173/';
const seconds = Number(opt('seconds', 20));
const runs = Number(opt('runs', 2));
const css = opt('css', '');
const query = opt('query', '');
const GPU = ['--enable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
/** The source id of the page's own frames in Chrome's frame reports (the browser's own are another). */
const PAGE_SOURCE = 4294967296;

async function run() {
  const browser = await chromium.launch({ args: GPU });
  const page = await browser.newPage({ viewport: { width: 1420, height: 800 } });
  await page.addInitScript(() => localStorage.setItem('tower-settings-v1', JSON.stringify({ sound: false, music: false, motion: 'light' })));
  await page.goto(url + query, { waitUntil: 'networkidle' });
  if (css) await page.addStyleTag({ content: css });
  await page.getByRole('button', { name: /Climb as knight/i }).click();
  // 4x needs a warp since speed is earned (the rift): a new climber has none and plays at 1x, where it waited forever.
  const four = page.getByRole('button', { name: 'Speed 4x' });
  if (await four.count()) await four.click();
  await page.getByRole('button', { name: /Start the climb/ }).click();
  await page.locator('.enemy-wrap').first().waitFor({ state: 'attached', timeout: 30000 });
  // The mouse off the page, so no hover changes under it.
  await page.mouse.move(-20, -20);
  await page.waitForTimeout(3000);
  const file = path.join(os.tmpdir(), `frame-steps-${process.pid}.json`);
  await browser.startTracing(page, { path: file, categories: ['cc', 'viz', 'gpu', '__metadata'] });
  await page.waitForTimeout(seconds * 1000);
  await browser.stopTracing();
  await browser.close();
  const events = JSON.parse(fs.readFileSync(file, 'utf8')).traceEvents;
  fs.unlinkSync(file);
  const presented = new Set();
  for (const e of events) {
    const f = e.name === 'PipelineReporter' && e.ph === 'b' ? e.args?.frame_reporter : null;
    if (f && f.frame_source === PAGE_SOURCE && /PRESENTED/.test(f.state)) presented.add(f.frame_sequence);
  }
  const seqs = [...presented].sort((a, b) => a - b);
  const gaps = {};
  let ones = 0;
  for (let i = 1; i < seqs.length; i++) {
    const g = seqs[i] - seqs[i - 1];
    gaps[g] = (gaps[g] ?? 0) + 1;
    if (g === 1) ones++;
  }
  const images = events.filter((e) => e.name === 'SharedImageStub::OnCreateSharedImage' && e.ph !== 'E').length / seconds;
  const started = events.filter((e) => e.name === 'ElementAnimations::SetRunState' && /->STARTING/.test(e.args?.State ?? '')).length / seconds;
  return { frames: seqs.length / seconds, ones: (100 * ones) / Math.max(1, seqs.length - 1), gaps, images, started };
}

(async () => {
  console.log(`${url}${query}${css ? ' with --css' : ''}: ${runs} run(s) of ${seconds} s, Light motion (30 a second) on a 60 Hz clock`);
  console.log('| run | frames a second | one-tick gaps | gaps (ticks: count) | new GPU images a second | compositor animations started a second |');
  console.log('| --- | --- | --- | --- | --- | --- |');
  for (let r = 1; r <= runs; r++) {
    const m = await run();
    const gaps = Object.entries(m.gaps).map(([g, n]) => `${g}: ${n}`).join(', ');
    console.log(`| ${r} | ${m.frames.toFixed(1)} | ${m.ones.toFixed(1)}% | ${gaps} | ${m.images.toFixed(1)} | ${m.started.toFixed(1)} |`);
  }
})();
