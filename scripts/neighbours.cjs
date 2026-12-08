// What the game costs the rest of the machine while it runs next to something
// else: the Chrome processes' CPU, the busiest threads (above all the GPU
// process's VizCompositorThread, the display compositor every tab and window
// shares), and how a neighbouring page playing a video keeps its frames.
//
//   npm run build && npx vite preview --port 4173 &
//   node scripts/neighbours.cjs [url] [--seconds 10] [--only gate,room-4x] [--size 1920x1080] [--dpr 2]
//        [--css "..."] [--init "..."] [--video clip.webm] [--chrome "..."] [--threads]
//
// States: none (the neighbour alone), gate (a new Knight at the gate, tower
// map), room-1x and room-4x (climbing, room view), tower-4x (climbing, tower
// map), upgrades (the Upgrades window over a climb). `--css` adds a style to
// the game and `--init` runs a script before it loads, to try a change without
// rebuilding (docs/graphics-performance.md has the ones used there). The
// neighbour plays `--video` if given (a WebM: Playwright's Chromium has no
// H.264), else a canvas animation. No CPU throttle: this measures contention
// on the machine as it is. Needs Playwright with Chromium (not a project
// dependency). Without a GPU, compositing is done in software, so the
// compositor's figures are larger than on real graphics hardware: compare
// states and changes with each other, not with a laptop.
//
// To measure the way a machine with a GPU works (canvases, rasterising and
// compositing done by the GPU process, its main thread shared by every tab),
// run it under a virtual display with Chrome's GPU path on software GL:
//
//   xvfb-run -a node scripts/neighbours.cjs --chrome "--enable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist"
//
// The work then lands on the GPU process's main thread ("GPU main ms/s"). A
// CPU fills its pixels, so it is far slower than a GPU at that; what it shows
// is what the page asks of that thread, which every other tab waits behind.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const url = args.find((a) => /^https?:/.test(a)) || 'http://localhost:4173/';
const seconds = +opt('--seconds', 10);
const only = opt('--only', null);
const extraCss = opt('--css', null);
const initJs = opt('--init', null);
const video = opt('--video', null);
const [winW, winH] = opt('--size', '1420x800').split('x').map(Number);
const dpr = +opt('--dpr', 1);
const chromeArgs = (opt('--chrome', '') || '').split(' ').filter(Boolean);
const STATES = ['none', 'gate', 'room-1x', 'room-4x', 'tower-4x', 'upgrades'];

// Pinned luck, as in bench.cjs: every run plays the same climb.
const pinLuck = () => {
  let s = 12345;
  Math.random = () => {
    s = (s * 1103515245 + 12345) >>> 0;
    return s / 4294967296;
  };
  const realNow = Date.now;
  const start = realNow();
  Date.now = () => 1_700_000_000_000 + (realNow() - start);
};

// The neighbour: a video if one is given, else a canvas animation; either way it records its frame gaps.
function neighbourHtml(src) {
  const probe = `window.__f=[];let l=performance.now();const t=(n)=>{__f.push(n-l);l=n;requestAnimationFrame(t)};requestAnimationFrame(t);`;
  if (src)
    return `<!doctype html><body style="margin:0;background:#000"><video id="v" src="${src}" muted loop autoplay style="width:100%"></video><script>${probe}
window.__vf=0;const v=document.getElementById('v');const vf=()=>{__vf++;v.requestVideoFrameCallback(vf)};v.requestVideoFrameCallback(vf);</script>`;
  return `<!doctype html><body style="margin:0"><canvas id="c" width="1280" height="720"></canvas><script>${probe}
window.__vf=0;const g=document.getElementById('c').getContext('2d');const d=(n)=>{__vf++;g.fillStyle='hsl('+(n/20%360)+',60%,40%)';g.fillRect(0,0,1280,720);g.fillStyle='#fff';g.fillRect((n/3)%1280,300,80,80);requestAnimationFrame(d)};requestAnimationFrame(d);</script>`;
}

async function openGame(browser, state) {
  const ctx = await browser.newContext({ viewport: { width: winW, height: winH }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  await page.addInitScript(pinLuck);
  if (initJs) await page.addInitScript(initJs);
  await page.goto(url, { waitUntil: 'networkidle' });
  if (extraCss) await page.addStyleTag({ content: extraCss });
  await page.getByRole('button', { name: /Climb as knight/i }).click();
  await page.getByRole('button', { name: /Start the climb/ }).waitFor();
  if (state === 'gate') return ctx;
  if (!state.includes('1x')) await page.getByRole('button', { name: 'Speed 4x' }).click();
  const auto = page.getByRole('checkbox', { name: /Climb again automatically/ });
  if ((await auto.count()) && !(await auto.isChecked())) await auto.check();
  await page.getByRole('button', { name: /Start the climb/ }).click();
  await page.locator('.enemy-wrap').first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: state.startsWith('tower') ? 'Tower' : 'Room', exact: true }).click();
  if (state === 'upgrades') {
    await page.getByRole('button', { name: /^Upgrades\s*\d*$/ }).click();
    await page.getByRole('dialog', { name: 'Upgrades' }).waitFor();
  }
  return ctx;
}

function pacing(gaps) {
  const s = [...gaps].sort((a, b) => a - b);
  const total = gaps.reduce((a, b) => a + b, 0) || 1;
  return { fps: +((gaps.length / total) * 1000).toFixed(1), p99: +(s[Math.floor(0.99 * s.length)] || 0).toFixed(1), janks: gaps.filter((x) => x > 25).length };
}

/** Busy milliseconds a second of each thread, from the top-level tasks in a trace. */
function threadLoad(file) {
  const events = JSON.parse(fs.readFileSync(file, 'utf8')).traceEvents;
  const proc = new Map();
  const thread = new Map();
  for (const e of events) {
    if (e.name === 'process_name') proc.set(e.pid, e.args.name);
    if (e.name === 'thread_name') thread.set(`${e.pid}:${e.tid}`, e.args.name);
  }
  const busy = new Map();
  for (const e of events) {
    if (e.ph !== 'X' || !e.dur || !/RunTask/.test(e.name)) continue;
    const k = `${e.pid}:${e.tid}`;
    const b = busy.get(k) || { ms: 0, end: 0 };
    // Nested tasks are counted once, through the outermost.
    if (e.ts >= b.end) {
      b.ms += e.dur / 1000;
      b.end = e.ts + e.dur;
    }
    busy.set(k, b);
  }
  const load = {};
  for (const [k, b] of busy) {
    const name = `${proc.get(+k.split(':')[0]) || '?'} ${thread.get(k) || '?'}`;
    load[name] = Math.max(load[name] || 0, b.ms / seconds);
  }
  return load;
}

(async () => {
  const browser = await chromium.launch({ args: chromeArgs });
  const cdp = await browser.newBrowserCDPSession();
  const cpu = async () => (await cdp.send('SystemInfo.getProcessInfo')).processInfo;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'neighbours-'));
  if (video) fs.copyFileSync(video, path.join(dir, 'clip.webm'));
  fs.writeFileSync(path.join(dir, 'neighbour.html'), neighbourHtml(video ? 'clip.webm' : null));
  const neighbour = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await neighbour.goto(`file://${path.join(dir, 'neighbour.html')}`);
  await neighbour.waitForTimeout(1000);
  const rows = [];
  for (const state of STATES) {
    if (only && !only.split(',').includes(state)) continue;
    const game = state === 'none' ? null : await openGame(browser, state);
    await neighbour.waitForTimeout(1500);
    const frames0 = await neighbour.evaluate(() => {
      __f = [];
      return __vf;
    });
    const before = await cpu();
    const trace = path.join(dir, `${state}.json`);
    await browser.startTracing(undefined, { path: trace, categories: ['toplevel', '__metadata'] });
    const t0 = Date.now();
    await neighbour.waitForTimeout(seconds * 1000);
    await browser.stopTracing();
    const wall = (Date.now() - t0) / 1000;
    const after = await cpu();
    const n = await neighbour.evaluate(() => ({ vf: __vf, gaps: __f.slice(1) }));
    const byType = {};
    for (const p of after) byType[p.type] = (byType[p.type] || 0) + p.cpuTime - (before.find((q) => q.id === p.id)?.cpuTime || 0);
    const pct = (t) => +(((byType[t] || 0) / wall) * 100).toFixed(0);
    const load = threadLoad(trace);
    const top = (re) => +Math.max(0, ...Object.entries(load).filter(([k]) => re.test(k)).map(([, v]) => v)).toFixed(0);
    const p = pacing(n.gaps);
    rows.push({
      state,
      'renderers %': pct('renderer'),
      'GPU process %': pct('GPU'),
      'compositor ms/s': top(/GPU.*VizCompositorThread/),
      // With a GPU (or --chrome "--enable-gpu ..." here), canvases, rasterising and the compositor's drawing run on this thread.
      'GPU main ms/s': top(/GPU.*CrGpuMain/),
      // The game's main thread whenever it is on, as the neighbour's is far lighter.
      'busiest page main ms/s': top(/Renderer CrRendererMain/),
      'neighbour frames/s': +((n.vf - frames0) / wall).toFixed(1),
      'neighbour janks': p.janks,
      'neighbour p99 ms': p.p99,
    });
    // --threads: the eight busiest threads of every process, for finding where the work went.
    if (args.includes('--threads')) console.log(state, Object.entries(load).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' | '));
    if (game) await game.close();
  }
  await browser.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${url}  ${winW}x${winH} at ${dpr}x, ${seconds}s per state${extraCss ? ', with --css' : ''}${initJs ? ', with --init' : ''}`);
  console.table(rows);
})();
