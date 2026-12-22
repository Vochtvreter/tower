// What the command-line scripts share: reading options and tuning sets,
// loading the game's TypeScript through Vite, running jobs on a pool of
// worker threads, the medians and Markdown tables their reports print, and
// the pinned luck the browser scripts play with.
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ARGS = process.argv.slice(2);

/** The value after `--name` on the command line (with or without the dashes), or `dflt`. */
function opt(name, dflt) {
  const i = ARGS.indexOf(name.startsWith('--') ? name : `--${name}`);
  return i < 0 ? dflt : ARGS[i + 1];
}

/** Whether `--name` is on the command line. */
const flag = (name) => ARGS.includes(name.startsWith('--') ? name : `--${name}`);

/** JSON given inline or as a file's path; `undefined` when not given. */
function readJson(given) {
  if (given === undefined || given === null) return undefined;
  return given.trim().startsWith('{') || given.trim().startsWith('[') || !fs.existsSync(given) ? JSON.parse(given) : JSON.parse(fs.readFileSync(given, 'utf8'));
}

/** The tuning set of `--set` (scripts/tune.cjs's format): inline JSON or a file, `{}` when not given. */
const tuningSet = () => readJson(opt('set')) ?? {};

/** How many workers to start when `--workers` does not say. */
const WORKERS = +opt('workers', os.availableParallelism?.() ?? os.cpus().length);

/** A TypeScript module loaded through Vite, as the game's tests load it. */
async function load(file) {
  const { runnerImport } = await import('vite');
  return (await runnerImport(file)).module;
}

/** Run a script's `main`, printing what it throws and exiting with `code`. */
function run(main, code = 2) {
  main().catch((err) => {
    console.error(err);
    process.exit(code);
  });
}

/**
 * A script that plays its jobs on worker threads: in a worker, loads `module`
 * and answers each job with `handle(module, job)`; in the main thread, runs
 * `main`. Pair with `startPool(__filename)`.
 */
function workerScript(module, handle, main) {
  if (isMainThread) return run(main);
  load(module).then((m) => {
    parentPort.on('message', (job) => {
      try {
        parentPort.postMessage({ ok: true, result: handle(m, job) });
      } catch (err) {
        parentPort.postMessage({ ok: false, error: String(err && err.stack ? err.stack : err) });
      }
    });
    parentPort.postMessage('ready');
  });
}

/**
 * Start `count` workers running `script` (a `workerScript`), once each has
 * loaded. `run(jobs, label)` plays jobs on them, results in job order, with a
 * count on stderr; `close()` ends them.
 */
async function startPool(script, count = WORKERS) {
  const workers = await Promise.all(
    Array.from({ length: Math.max(1, count) }, () => new Promise((resolve, reject) => {
      const w = new Worker(script);
      w.once('error', reject);
      w.once('message', () => resolve(w));
    })),
  );
  const started = Date.now();
  return {
    async run(jobs, label = 'jobs') {
      const results = new Array(jobs.length);
      let next = 0;
      let done = 0;
      await Promise.all(
        workers.map((w) => new Promise((resolve, reject) => {
          const take = () => {
            if (next >= jobs.length) return resolve();
            const at = next++;
            w.once('message', (r) => {
              if (!r.ok) return reject(new Error(r.error));
              results[at] = r.result;
              process.stderr.write(`\r${label} ${++done}/${jobs.length}, ${Math.round((Date.now() - started) / 1000)} s`);
              take();
            });
            w.postMessage(jobs[at]);
          };
          w.once('error', reject);
          take();
        })),
      );
      if (jobs.length) process.stderr.write('\n');
      return results;
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}

/** Play `jobs` on a pool started for them alone. */
async function playAll(script, jobs, label, count = WORKERS) {
  if (!jobs.length) return [];
  const pool = await startPool(script, Math.min(count, jobs.length));
  const results = await pool.run(jobs, label);
  await pool.close();
  return results;
}

/** The middle of `xs`, `empty` when there is none. */
function median(xs, empty = NaN) {
  if (!xs.length) return empty;
  const s = [...xs].sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
}

/** A Markdown table. */
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

/**
 * Pinned luck for a page played in a browser (`page.addInitScript(pinLuck)`):
 * a save's seed comes from `Date.now` and `Math.random`, so both are fixed
 * before the page loads and every run plays the same climb.
 */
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

/** Where the game keeps its save (`SAVE_KEY` in src/persist.ts). */
const SAVE_KEY = 'tower-save-v1';

/** The save of a new game with a class picked, as the built game at `url` stores it; `view` is the browser context's options. */
async function freshSave(browser, url, climber, view = {}) {
  const ctx = await browser.newContext(view);
  const page = await ctx.newPage();
  await page.addInitScript(pinLuck);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: new RegExp(`Climb as ${climber}`, 'i') }).click();
  await page.getByRole('button', { name: /Start the climb/ }).waitFor();
  await page.waitForFunction((key) => localStorage.getItem(key), SAVE_KEY);
  const raw = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
  await ctx.close();
  return raw;
}

/**
 * A save (JSON) at 4x, with a warp running for every climber that outlasts any measured stretch: speed is earned from
 * the rift, so without one the game plays at 1x and its Speed 4x button is off or not there.
 */
const warped = (json) => {
  const save = JSON.parse(json);
  for (const c of Object.values(save.chars)) if (c && c.rift) c.rift.running = 1e7;
  save.speed = 4;
  return JSON.stringify(save);
};

/** Load a page with a save in place, unless it holds one already (a reload keeps its own). */
const withSave = (page, json) => page.addInitScript(([key, save]) => localStorage.getItem(key) || localStorage.setItem(key, save), [SAVE_KEY, json]);

/** A path from the repository's root. */
const fromRoot = (...parts) => path.join(__dirname, '..', ...parts);

module.exports = { opt, flag, readJson, tuningSet, WORKERS, load, run, workerScript, startPool, playAll, median, table, pinLuck, freshSave, warped, withSave, fromRoot };
