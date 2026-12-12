// Plays the built game in a real browser and measures how hard it works.
//
//   npm run build && npx vite preview --port 4173 &
//   node scripts/bench.cjs [url] [--profile out.json] [--seconds 20] [--throttle 4] [--chrome "--disable-gpu"] [--size 1920x1080] [--dpr 3]
//                          [--save s.json] [--boss] [--pixels]
//
// --boss plays a final-boss attempt (the save must have the summit open; the
// face-off is skipped) instead of a climb, in the room view only. --pixels
// also counts the device pixels the room's canvas draws a frame (images and
// fills), the figure to watch beside fps on the software path: it costs a
// little script, so compare like with like.
//
// For each scenario it picks the Knight, starts a climb at 4x speed and records,
// (4x needs a running warp: on a new save the bench makes the save once, gives
// the climber a warp that outlasts the run, and loads it in every scenario),
// over a fixed stretch of play: frame times (requestAnimationFrame deltas),
// and Chrome's own totals for script, style recalculation and layout time.
// The CPU is throttled (default 4x) so a laptop-class machine is what is
// measured, not the CI box. Luck is pinned so every run plays the same climb.
// Needs Playwright with Chromium (not a project dependency).
const { chromium } = require('playwright');
const fs = require('fs');

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const url = args.find((a) => /^https?:/.test(a)) || 'http://localhost:4173/';
const seconds = +opt('--seconds', 20);
const throttle = +opt('--throttle', 4);
const profileOut = opt('--profile', null);
// Each scenario is played this many times; the table shows the median of each figure.
const runs = +opt('--runs', 1);
const traceOut = opt('--trace', null);
// Extra CSS put on the page, to try out a change without rebuilding.
const extraCss = opt('--css', null);
const only = opt('--only', null);
// Which climber to pick on a new save: knight or spellwright.
const climber = opt('--class', 'knight');
// Extra Chrome switches, space-separated, e.g. --chrome "--disable-gpu" to measure without graphics acceleration.
const chromeArgs = (opt('--chrome', '') || '').split(' ').filter(Boolean);
// Window size in CSS pixels, e.g. --size 1920x1080 (with --dpr 2 for a large high-DPI screen).
const [winW, winH] = opt('--size', '1420x800').split('x').map(Number);
// Device pixel ratio of the emulated screen, e.g. --dpr 3 for a phone-dense display.
const dpr = +opt('--dpr', 1);
// A save to start from instead of a new game (a JSON file, as the game stores it).
const saveFile = opt('--save', null);
let saveJson = saveFile ? fs.readFileSync(saveFile, 'utf8') : null;
// Script run on the page once the climb is under way, to try out a change without rebuilding.
const extraJs = opt('--js', null);
// A final-boss attempt instead of a climb.
const boss = args.includes('--boss');
// Count the device pixels the room's canvas draws a frame.
const pixels = args.includes('--pixels');

/** Counts what the room's canvas draws: device pixels covered by drawImage and fillRect, a frame. */
const pixelProbe = () => {
  const P = CanvasRenderingContext2D.prototype;
  const st = { frames: 0, area: 0, draws: 0 };
  const room = (g) => g.canvas && g.canvas.classList && g.canvas.classList.contains('fx-canvas');
  const area = (g, w, h) => {
    const t = g.getTransform();
    return Math.abs(w * h * (t.a * t.d - t.b * t.c));
  };
  const di = P.drawImage;
  P.drawImage = function (img, ...a) {
    if (room(this)) {
      st.draws++;
      st.area += area(this, a.length === 8 ? a[6] : a.length === 4 ? a[2] : img.width, a.length === 8 ? a[7] : a.length === 4 ? a[3] : img.height);
    }
    return di.call(this, img, ...a);
  };
  const fr = P.fillRect;
  P.fillRect = function (x, y, w, h) {
    if (room(this)) st.area += area(this, w, h);
    return fr.call(this, x, y, w, h);
  };
  const cr = P.clearRect;
  P.clearRect = function (...a) {
    if (room(this)) st.frames++;
    return cr.apply(this, a);
  };
  window.__pixels = st;
};

// Pinned luck: the save seed comes from Date.now and Math.random, so both are fixed before the page loads.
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

// Collects rAF deltas inside the page.
const frameProbe = () => {
  window.__frames = [];
  let last = performance.now();
  const tick = (t) => {
    window.__frames.push(t - last);
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

function stats(deltas) {
  const d = [...deltas].sort((a, b) => a - b);
  const pct = (p) => d[Math.min(d.length - 1, Math.floor((p / 100) * d.length))];
  const total = deltas.reduce((a, b) => a + b, 0);
  return {
    frames: d.length,
    fps: +((d.length / total) * 1000).toFixed(1),
    p50: +pct(50).toFixed(1),
    p95: +pct(95).toFixed(1),
    p99: +pct(99).toFixed(1),
    over33: d.filter((x) => x > 33.4).length,
  };
}

/**
 * A new save with the chosen climber, and a warp running on it: speed is
 * earned from the rift, so a new climber plays at 1x and the Speed 4x button
 * is off. The warp lasts far longer than a measured stretch.
 */
async function warpedSave(browser) {
  const ctx = await browser.newContext({ viewport: { width: winW, height: winH }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  await page.addInitScript(pinLuck);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: new RegExp(`Climb as ${climber}`, 'i') }).click();
  await page.getByRole('button', { name: /Start the climb/ }).waitFor();
  await page.waitForFunction(() => localStorage.getItem('tower-save-v1'));
  const raw = await page.evaluate(() => localStorage.getItem('tower-save-v1'));
  await ctx.close();
  const save = JSON.parse(raw);
  for (const c of Object.values(save.chars)) if (c && c.rift) c.rift.running = 1e7;
  save.speed = 4;
  return JSON.stringify(save);
}

async function scenario(browser, name, camera, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: winW, height: winH }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  await page.addInitScript(pinLuck);
  if (saveJson) await page.addInitScript((save) => localStorage.getItem('tower-save-v1') || localStorage.setItem('tower-save-v1', save), saveJson);
  // the boss attempt skips its face-off; the bench plays silent
  if (boss) await page.addInitScript(() => localStorage.getItem('tower-settings-v1') || localStorage.setItem('tower-settings-v1', JSON.stringify({ faceoff: 'never', music: false, sound: false })));
  if (pixels) await page.addInitScript(pixelProbe);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  if (extraCss) await page.addStyleTag({ content: extraCss });
  if (boss) await page.getByRole('button', { name: /^Face The Unsealed/ }).first().click();
  else {
    await page.getByRole('button', { name: /Start the climb/ }).waitFor();
    const four = page.getByRole('button', { name: 'Speed 4x' });
    if (await four.isEnabled()) await four.click();
    // Keep climbing on its own so the stretch measured is all play.
    const auto = page.getByRole('checkbox', { name: /Climb again automatically/ });
    if ((await auto.count()) && !(await auto.isChecked())) await auto.check();
    await page.getByRole('button', { name: /Start the climb/ }).click();
  }
  await page.locator('.enemy-wrap').first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: camera === 'tower' ? 'Map' : 'Room', exact: true }).click();
  // The Upgrades window open over a running climb.
  if (camera === 'upgrades') {
    await page.getByRole('button', { name: /^Upgrades\s*\d*$/ }).click();
    await page.getByRole('dialog', { name: 'Upgrades' }).waitFor();
  }

  if (extraJs) await page.evaluate(extraJs);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  if (opts.profile) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
    await cdp.send('Profiler.start');
  }
  const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const before = await metric();
  await page.evaluate(frameProbe);
  if (pixels) await page.evaluate(() => Object.assign(window.__pixels, { frames: 0, area: 0, draws: 0 }));
  if (opts.trace) await browser.startTracing(page, { path: opts.trace, categories: (process.env.TRACE_CATS || 'devtools.timeline,disabled-by-default-devtools.timeline,toplevel').split(',') });
  await page.waitForTimeout(seconds * 1000);
  if (opts.trace) await browser.stopTracing();
  const deltas = await page.evaluate(() => window.__frames.slice(1));
  const drawn = pixels ? await page.evaluate(() => ({ ...window.__pixels })) : null;
  const after = await metric();
  let profile = null;
  if (opts.profile) profile = (await cdp.send('Profiler.stop')).profile;
  const per = (k) => +(((after[k] - before[k]) / seconds) * 1000).toFixed(1);
  // Per drawn frame: a faster page draws more frames a second, so per second alone hides gains.
  const perFrame = (k) => +(((after[k] - before[k]) / deltas.length) * 1000).toFixed(2);
  await ctx.close();
  return {
    name,
    ...stats(deltas),
    // Milliseconds of each kind of work per second of wall time, and per frame.
    scriptMsPerS: per('ScriptDuration'),
    styleMsPerS: per('RecalcStyleDuration'),
    layoutMsPerS: per('LayoutDuration'),
    taskMsPerS: per('TaskDuration'),
    scriptMsPerFrame: perFrame('ScriptDuration'),
    taskMsPerFrame: perFrame('TaskDuration'),
    ...(drawn ? { canvasKpxPerFrame: Math.round(drawn.area / Math.max(1, drawn.frames) / 1000), drawsPerFrame: Math.round(drawn.draws / Math.max(1, drawn.frames)) } : {}),
    errors: errors.length,
    profile,
  };
}

/** The median of every numeric figure across repeated runs of one scenario. */
function median(all) {
  const out = { ...all[0] };
  for (const k of Object.keys(out)) {
    if (typeof out[k] !== 'number') continue;
    const v = all.map((r) => r[k]).sort((a, b) => a - b);
    out[k] = v[Math.floor(v.length / 2)];
  }
  return out;
}

function topFunctions(profile, n = 25) {
  const byId = new Map(profile.nodes.map((x) => [x.id, x]));
  const self = new Map();
  const dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (dt[i] || 0)));
  const agg = new Map();
  let total = 0;
  for (const [id, us] of self) {
    const cf = byId.get(id).callFrame;
    total += us;
    if (cf.functionName === '(idle)' || cf.functionName === '(program)') continue;
    const key = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}:${cf.lineNumber + 1}:${cf.columnNumber + 1}`;
    agg.set(key, (agg.get(key) || 0) + us);
  }
  return [...agg.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, us]) => `${((us / total) * 100).toFixed(1).padStart(5)}%  ${(us / 1000).toFixed(0).padStart(6)}ms  ${k}`);
}

/** Total time per kind of event on the page's main thread, from a Chrome trace. */
function traceSummary(file, n = 15) {
  const events = JSON.parse(fs.readFileSync(file, 'utf8')).traceEvents;
  const main = events.find((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain');
  const total = new Map();
  for (const e of events) {
    if (e.ph !== 'X' || !main || e.pid !== main.pid || e.tid !== main.tid) continue;
    total.set(e.name, (total.get(e.name) || 0) + e.dur);
  }
  return [...total.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, us]) => `${(us / 1000 / seconds).toFixed(1).padStart(7)} ms/s  ${k}`);
}

(async () => {
  const browser = await chromium.launch({ args: chromeArgs });
  if (!saveJson) saveJson = await warpedSave(browser);
  const results = [];
  for (const [name, cam] of [
    ['room view', 'room'],
    ['tower view', 'tower'],
    ['upgrades open', 'upgrades'],
  ]) {
    if (only && only !== cam) continue;
    if (boss && cam !== 'room') continue;
    const trace = traceOut && traceOut.replace(/\.json$/, `-${cam}.json`);
    const all = [];
    for (let i = 0; i < runs; i++) all.push(await scenario(browser, name, cam, { profile: !!profileOut && i === 0, trace: i === 0 ? trace : null }));
    const r = median(all);
    if (trace) console.log(`\nBusiest main-thread work, ${name}:\n${traceSummary(trace).join('\n')}`);
    if (profileOut) {
      fs.writeFileSync(profileOut.replace(/\.json$/, `-${cam}.cpuprofile`), JSON.stringify(r.profile));
      console.log(`\nTop self time, ${name}:\n${topFunctions(r.profile).join('\n')}`);
    }
    delete r.profile;
    results.push(r);
  }
  await browser.close();
  console.log(`\n${url}  ${seconds}s per scenario, median of ${runs}, CPU throttle ${throttle}x, ${boss ? 'a final-boss attempt at the save\'s speed' : 'game speed 4x'}, ${winW}x${winH}`);
  console.table(results);
})();
