// The metrics dashboard: plays the simulations, saves what they found, and
// builds a static page in metrics/ that charts it (open metrics/index.html
// straight from disk). Nothing in the game uses any of this.
//
//   npm run metrics:run -- <name>                    # play the sims (slow) into metrics/runs/<name>.json
//   npm run metrics:run -- <name> --only rework -- --seeds 4 --knockout off
//   npm run metrics:run -- <name> --only balance -- --sweep off
//   npm run metrics:run -- <name> --splits           # also try stat splits on the farm trips (slower)
//   npm run metrics                                  # build the page from every saved run (fast)
//   node scripts/metrics/metrics.cjs import <name> <file.json>   # bring in a JSON a sim already wrote
//
// run options (before a lone `--`; everything after it goes to the sims unchanged):
//   --only rework|balance   play only one of the two (default: both)
//   --note TEXT             a line about the run, shown in the run picker
//   --splits                pass --splits to the rework sim (stat splits on every farm trip)
//   --no-farm               leave out the farm trips ("Where to spend time")
// The rework sim is scripts/rework-sim.cjs (about 20 minutes with --farm), the
// balance report scripts/balance.cjs (about 2 minutes). A run file holds both
// outputs untouched, plus the names and rules of the game when it was made.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const { summarize } = require('./summarize.cjs');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'metrics');
const RUNS = path.join(OUT, 'runs');

async function loadGame() {
  const { runnerImport } = await import('vite');
  const data = (await runnerImport(path.join(ROOT, 'src', 'game', 'data.ts'))).module;
  const progression = (await runnerImport(path.join(ROOT, 'src', 'game', 'progression.ts'))).module;
  let mats = null;
  try {
    mats = (await runnerImport(path.join(ROOT, 'scripts', 'rework-sim.ts'))).module.MATS;
  } catch (err) {
    console.error(`(could not read the materials from scripts/rework-sim.ts: ${err.message.split('\n')[0]})`);
  }
  const { towerHours, wallShare, parityWarn, parityFail, spread, quietMinutes, dryMinutes, towerGrowth, goldUse } = progression.RULES;
  return {
    towers: data.TOWER_ORDER.map((id) => ({ id, name: data.TOWERS[id].name, numeral: data.TOWERS[id].numeral, floors: data.TOWERS[id].floors.length })),
    classes: data.CLASS_IDS.map((id) => ({ id, name: data.CLASSES[id].name })),
    mats,
    rules: { towerHours, wallShare, parityWarn, parityFail, spread, quietMinutes, dryMinutes, towerGrowth, goldUse },
  };
}

function commit() {
  try {
    const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src', 'scripts'], { cwd: ROOT, encoding: 'utf8' }).trim();
    return dirty ? `${sha} + local changes` : sha;
  } catch {
    return null;
  }
}

const runFile = (name) => path.join(RUNS, `${name}.json`);
const readRun = (name) => (fs.existsSync(runFile(name)) ? JSON.parse(fs.readFileSync(runFile(name), 'utf8')) : null);

function checkName(name) {
  if (!name || !/^[\w.-]+$/.test(name)) throw new Error(`A run needs a name of letters, digits, dots, dashes or underscores (got "${name ?? ''}").`);
}

/** What kind of output a JSON file is: the rework sim's or the balance report's. */
function kindOf(json) {
  if (Array.isArray(json.rework) || Array.isArray(json.base)) return 'rework';
  if (Array.isArray(json.legs) && Array.isArray(json.findings)) return 'balance';
  throw new Error('Not a rework-sim --json file ({ rework, base }) nor a balance --json file ({ legs, findings, ... }).');
}

async function save(name, parts, note, made = null) {
  fs.mkdirSync(RUNS, { recursive: true });
  const run = readRun(name) ?? { name };
  run.made = (made ?? new Date()).toISOString();
  run.commit = made ? `${commit()} when imported` : commit();
  if (note) run.note = note;
  run.meta = await loadGame();
  Object.assign(run, parts);
  fs.writeFileSync(runFile(name), JSON.stringify(run));
  console.log(`Saved ${path.relative(ROOT, runFile(name))}`);
}

async function importRun(args) {
  const [name, file] = args.filter((a) => !a.startsWith('--'));
  checkName(name);
  if (!file) throw new Error('import needs a run name and a JSON file.');
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const kind = kindOf(json);
  const i = args.indexOf('--note');
  // dated by when the sim wrote the file; the code version is today's, so check it is the one the sim ran
  await save(name, { [kind]: { args: [`(imported from ${path.basename(file)})`], data: json } }, i >= 0 ? args[i + 1] : null, fs.statSync(file).mtime);
  await build();
}

function play(script, args) {
  console.log(`\n$ node scripts/${script} ${args.join(' ')}`);
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args], { cwd: ROOT, stdio: 'inherit' });
  return r.status;
}

async function runSims(argv) {
  const split = argv.indexOf('--');
  const own = split >= 0 ? argv.slice(0, split) : argv;
  const extra = split >= 0 ? argv.slice(split + 1) : [];
  const opt = (flag) => {
    const i = own.indexOf(flag);
    return i >= 0 ? own[i + 1] : null;
  };
  const name = own.find((a, i) => !a.startsWith('--') && !['--only', '--note'].includes(own[i - 1]));
  checkName(name);
  const only = opt('--only');
  if (only && !['rework', 'balance'].includes(only)) throw new Error('--only takes rework or balance.');
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'metrics-'));
  const parts = {};
  if (only !== 'balance') {
    const out = path.join(tmp, 'rework.json');
    const args = ['--json', out, ...(own.includes('--no-farm') ? [] : ['--farm']), ...(own.includes('--splits') ? ['--splits'] : []), ...extra];
    const status = play('rework-sim.cjs', args);
    if (!fs.existsSync(out)) throw new Error(`The rework sim stopped (exit ${status}) without writing its JSON.`);
    parts.rework = { args: args.filter((a) => a !== out && a !== '--json'), data: JSON.parse(fs.readFileSync(out, 'utf8')) };
  }
  if (only !== 'rework') {
    const out = path.join(tmp, 'balance.json');
    const args = ['--json', out, ...(only === 'balance' ? extra : [])];
    // the balance report exits with 1 when a rule fails: that is a finding, not an error
    const status = play('balance.cjs', args);
    if (!fs.existsSync(out)) throw new Error(`The balance report stopped (exit ${status}) without writing its JSON.`);
    parts.balance = { args: args.filter((a) => a !== out && a !== '--json'), data: JSON.parse(fs.readFileSync(out, 'utf8')) };
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  await save(name, parts, opt('--note'));
  await build();
}

async function build() {
  const game = await loadGame();
  const files = fs.existsSync(RUNS) ? fs.readdirSync(RUNS).filter((f) => f.endsWith('.json')) : [];
  const runs = files
    .map((f) => {
      const run = JSON.parse(fs.readFileSync(path.join(RUNS, f), 'utf8'));
      run.id = f.replace(/\.json$/, '');
      return run;
    })
    .sort((a, b) => String(b.made).localeCompare(String(a.made)));
  const data = { built: new Date().toISOString(), runs: runs.map((run) => summarize(run, game)) };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'data.js'), `// Built by scripts/metrics/metrics.cjs from metrics/runs/*.json. Do not edit.\nwindow.METRICS = ${JSON.stringify(data)};\n`);
  console.log(`Built metrics/data.js from ${runs.length} run${runs.length === 1 ? '' : 's'}: open metrics/index.html in a browser.`);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'run') return runSims(rest);
  if (cmd === 'import') return importRun(rest);
  if (cmd === 'build' || !cmd) return build();
  throw new Error(`Unknown command "${cmd}". Commands: build (default), run <name>, import <name> <file>.`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(2);
});
