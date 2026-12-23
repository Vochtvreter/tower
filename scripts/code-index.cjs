// Writes docs/code-index.md: every source file with what it is for (its leading
// comment), its size and what it exports; every test file with what it
// describes; the stylesheet's sections. It is a map for finding your way, made
// from the code so it cannot drift: change a file's leading comment to change
// its line here.
//
//   npm run index            # rewrite docs/code-index.md
//   npm run index -- --check # exit 1 if it is out of date (run by npm run lint)
//
// Every source file outside the tests must start with a comment saying what it
// is for; --check fails on one that does not.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = 'docs/code-index.md';

/** What each folder is, in the order the index lists them. */
const FOLDERS = [
  ['src', 'Entry point, UI state and the game loop, forecasts and meditation on workers, saving, settings, sound and music.'],
  ['src/store', 'The UI\'s store by job: the shared state (`state.ts`), redrawing (`redraw.ts`), saving and `act` (`saving.ts`), tips and toasts, the camera, the Upgrades window, the player\'s other actions, and the game loop. `store.ts` passes on what the rest of the UI may use; nothing outside imports from here directly (checked by `src/architecture.test.ts`).'],
  ['src/game', 'The simulation: DOM-free and repeatable for a seed. Modules import only from those earlier in this chain (`random` → `skills` → `character` → `gear` → `stats` → `save` → `run` → `combat` → `moves` → `actions` → `sim`, checked by `src/architecture.test.ts`); `data.ts` (the tables in `data/`, passed on) and `types.ts` sit under everything, and `forecast`, `optimize`, `bot` and `progression` build on `sim`. Code outside `src/game/` imports the climb and the build from `./game/sim`, the public face, and tables and types straight from `data.ts` and `types.ts`.'],
  ['src/game/data', 'The game\'s content and tuning numbers, one module a kind (classes and stats, skills, gear, enemies, tower rules, towers). They import only each other and `types.ts`; `data.ts` passes them all on, so the rest of the game imports from `./data` and never from here. Each module keeps the setters of its own single-number dials (`CLASS_DIALS` and the rest), as only it can assign them.'],
  ['src/dials', 'The dials page (`dials.html`, or `?dials` on the game\'s address): every tuning dial with what it is for, and the figures they make. Not part of the game.'],
  ['src/assets/refinement', 'Runtime WebP wall materials for Enhanced graphics. The native pixel characters and scenery pieces remain separate.'],
  ['src/render', 'The canvas renderer: keyframe clips, rigs, effects and the frame loop. No Preact here.'],
  ['src/render/towers', 'Each later tower\'s enemy rigs and attack effects.'],
  ['src/ui', 'Preact components and the pixel art of figures and icons.'],
  ['src/ui/actors/forged', 'Approved lossless Forged actor sheets and Skills loops, loaded by Enhanced graphics.'],
  ['src/ui/room', 'The room view\'s parts: its scenery, the plate over it and the readouts under it, drawn with the page; and what moves with the climb (the enemy, the climber\'s plate, the action bar, the room\'s jolts), which redraws itself every frame (`useFrame`).'],
  ['src/ui/towers', 'Each later tower\'s monsters as Lantern-lit figures.'],
  ['src/ui/scenery', 'The rooms\' and the tower map\'s scenery, painted once a tower: the first at startup, the others when the climber first stands in them.'],
  ['src/ui/scenery/towers', 'Each later tower\'s own scenery pieces.'],
  ['src/ui/pacts', 'The five pact demons as 64x64 pixel art: `<name>.png` the figure alone (the vision\'s scene, `src/render/pactVision.ts`), `<name>-bg.png` on its niche (the altar and its row); made by `scripts/pact-art/demons.py`.'],
  ['src/ui/meditation', 'The meditation scene\'s PNGs, made by `scripts/meditation-art/make.sh`.'],
  ['src/ui/timewarp', 'The Timewarp scene\'s four states, each twelve frames of the whole 355x200 scene in a column, made by `scripts/rift-art/timewarp.py` (drawn by `src/render/timewarp.ts`).'],
  ['src/ui/timewarp/tall', 'The tall Timewarp scene (355x266: more sky, the black hole higher), for a page near 4:3 such as a tablet on its side; made by the same painter with `RIFT_TALL=1`.'],
  ['src/ui/upgrades', 'The Upgrades window\'s pixel art, read by `gearArt.ts`: each class\'s big climber in every look, every piece at every look, and the nav icons. The scripts that paint them are not in the repository yet (see `ISSUES.md`).'],
  ['src/ui/upgrades/loops', 'A recorded loop of each skill (and each alteration that changes its move) in the climb, shown on the Upgrades window\'s Skills page.'],
  ['scripts', 'Tools run from the command line.'],
  ['scripts/baselines', 'Frozen renderer snapshots for reproducible paired graphics checks; never imported by the game.'],
  ['scripts/baselines/partial-v1', 'Prior renderer and scenery source snapshots used by the graphics workload benchmarks. Not imported by the game.'],
  ['scripts/pact-art', 'Python (Pillow) painters for the pact demons\' portraits (into `src/ui/pacts/`).'],
  ['scripts/meditation-art', 'Python (Pillow) painters for the meditation scene\'s art.'],
  ['scripts/upgrades-art', 'Makers of the Upgrades window\'s art: the Demon Hunter\'s and the Clown\'s climber, pieces and nav icons from their Lantern-lit parts (`make.sh hunter`, `make.sh clown`), and every class\'s skill loops, recorded from the game (`loops.cjs`).'],
  ['scripts/rift-art', 'Python (Pillow) painters for the timewarp rift\'s pixel art: `timewarp.py` and `altar.py` paint the scene the game shows (into `src/ui/timewarp/`); the others are the earlier designs on the spec\'s canvas.'],
  ['scripts/metrics', 'Builds the metrics dashboard (`metrics/`) from saved balance runs (older ones also hold the retired rework sim).'],
  ['scripts/golden', 'Saves at three blood towers\' doors, which `golden.cjs` fingerprints beside the bot\'s journeys through the first set.'],
  ['scripts/pacing', 'The pacing function (`curve.ts`, docs/specs/pacing-function.md) that `pacing.cjs` holds the bot\'s journeys against, and the misses known when it came in (`known.json`).'],
  ['scripts/meditation-art/inputs', 'The Crooked Spire\'s painted wall, floor and banner, for the terrace.'],
  ['docs', 'Notes and audits.'],
  ['docs/specs', 'Specs for features being built: requirements, open questions for the owner and a progress log (`README.md` says how they work).'],
  ['docs/designs/meditation-planner', 'Mockups for `docs/meditation-planner.md` (open `index.html` from disk): the terrace art as captured from the game, and the game\'s fonts. Not part of the game.'],
  ['docs/designs/final-boss', 'Mockups for `docs/specs/final-boss.md` and `docs/specs/perks.md` (open `index.html` from disk): the Towers screen, the face-off cutscene drawn from the game\'s own climber sprites, the boss\'s card, the Bloodline page and meditation\'s boss goal, and the game\'s fonts. Not part of the game.'],
  ['.github/workflows', 'CI: Check on every branch push and pull request; Deploy on `main`.'],
];

/** Where to start for the usual jobs. CLAUDE.md has the rules for each. */
const JOBS = [
  ['Combat, the climb, rewards', 'the tick in `src/game/sim.ts`, rooms and the gate in `run.ts`, fights in `combat.ts`, timed skills in `moves.ts`, the player\'s changes in `actions.ts`; numbers in `src/game/data/` (enemies and depth in `enemies.ts`, timings in `towers.ts`)'],
  ['A tuning number (stats, enemies, depth, drops)', 'its kind\'s module in `src/game/data/` (each `export let` has a dial in that module\'s `*_DIALS`); then `npm run balance` and `src/game/balance.test.ts`'],
  ['Stats with gear and tower rule, skill text', '`src/game/stats.ts`'],
  ['A skill', '`SKILLS`/`CLASS_SKILLS` in `data/skills.ts`, `skillNumbers` in `skills.ts`, `skillText` in `stats.ts`, icon in `ui/sprites.ts`, pose in `render/hero.ts`, effect in `render/effects.ts`, sound in `soundEvents.ts` + `sound.ts`, bot in `game/bot.ts`'],
  ['Gear: a line, ranks and their prices, tiers and looks, materials and drops', '`GEAR_LINES`, `TOWER_MATS` and `DROPS` in `data/gear.ts`, `src/game/gear.ts`; the Gear page is `src/ui/UpgradesGear.tsx`'],
  ['An enemy (first two towers)', '`ENEMIES` in `data/enemies.ts`, art in `ui/lantern.ts`, rig in `render/foes.ts`, attack in `render/effects.ts`, look in `render/looks.ts`, sound in `soundEvents.ts`'],
  ['An enemy (later towers)', '`ENEMIES` in `data/enemies.ts`, `ui/towers/<tower>.ts`, `render/towers/<tower>.ts`, sound in `soundEvents.ts`'],
  ['A tower', '`TOWER_LIST` in `data/towers.ts`, `ui/scenery/` (themes, sets, painters), `ui/themes.ts`, `SHAPES` in `ui/TowerSelect.tsx`, a tune in `tunes.ts`, styles in `styles.css`'],
  ['Saves and migrations', '`src/game/save.ts` (`migrateSave`, `SAVE_VERSION`), `src/persist.ts`'],
  ['Forecasts', '`src/game/forecast.ts` (the climbs), `src/forecasting.ts` + `src/forecast.worker.ts` (running them)'],
  ['Meditation', '`src/game/optimize.ts`, `src/meditating.ts`, `src/ui/Meditation.tsx`, `src/render/meditation.ts`'],
  ['UI state, actions, the game loop', '`src/store.ts` and the modules it passes on in `src/store/`'],
  ['The Upgrades window (levels, points, skills, gear)', '`src/ui/Upgrades.tsx`, `src/ui/UpgradesGear.tsx` (`ui.upgrades` in the store)'],
  ['The room view and its canvas', '`src/ui/RoomView.tsx`, `src/ui/FxLayer.tsx`, `src/ui/climbView.ts`, `src/render/`'],
  ['The tower map', '`src/ui/TowerView.tsx`, `src/ui/themes.ts`'],
  ['Layout and sizes', '`src/ui/stage.ts`, `src/styles.css`'],
  ['Balance and progression checks', '`src/game/progression.ts`, `src/game/bot.ts`, `scripts/balance.cjs`'],
  ['Pacing targets for the idle player, and the check against them', '`scripts/pacing/curve.ts`, `scripts/pacing.cjs` + `scripts/pacing.ts`, `docs/specs/pacing-function.md`'],
  ['Pacing in real time: days by kind of player', '`scripts/calendar.cjs` + `scripts/calendar.ts`, `docs/specs/pacing.md`'],
  ['Tuning dials, sweeps, class outliers', '`src/game/tuning.ts` (the dials), `src/dials/` (the page that shows them), `scripts/tune.cjs` + `scripts/tune.ts` (runs), `docs/tuning-suite.md`'],
  ['Checks that every content table is complete', '`src/content.test.ts`, `src/render/effects.test.ts`, `src/ui/scenery/scenery.test.ts`'],
];

const SOURCE = /\.(tsx?|cjs|py|sh)$/;
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '__pycache__']);
const SKIP_PATHS = new Set(['docs/room-review-stills']);

function walk(dir) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) || SKIP_PATHS.has(rel) ? [] : walk(rel);
    return [rel];
  });
}

/** The leading comment's first paragraph, as one line; null when the file does not start with one. */
function leadingComment(text, file) {
  let body = text.replace(/^#!.*\n/, '');
  let lines;
  if (file.endsWith('.py')) {
    const m = body.match(/^\s*(?:"""([\s\S]*?)"""|'''([\s\S]*?)''')/);
    if (!m) return null;
    lines = (m[1] ?? m[2]).split('\n');
  } else if (file.endsWith('.sh')) {
    const m = body.match(/^(?:#.*\n)+/);
    if (!m) return null;
    lines = m[0].split('\n').map((l) => l.replace(/^#\s?/, ''));
  } else {
    body = body.replace(/^\s+/, '');
    if (body.startsWith('/*')) {
      const end = body.indexOf('*/');
      lines = body.slice(2, end).split('\n').map((l) => l.replace(/^\s*\*?\s?/, '').replace(/^[-=]{6,}$/, '').replace(/^\*+/, ''));
    } else if (body.startsWith('//')) {
      lines = body.match(/^(?:\/\/.*\n)+/)[0].split('\n').map((l) => l.replace(/^\/\/\s?/, ''));
    } else return null;
  }
  const para = [];
  for (const l of lines.map((x) => x.trim())) {
    if (!l) {
      if (para.length) break;
      continue;
    }
    para.push(l);
  }
  if (!para.length) return null;
  // Whole sentences up to about two lines' worth; one that ends in a colon introduces something not shown here.
  const sentences = para.join(' ').split(/(?<=[.?!:])\s+(?=[A-Z`(])/);
  const kept = [];
  for (const s of sentences) {
    if (kept.length && (s.endsWith(':') || kept.join(' ').length + s.length > 240)) break;
    kept.push(s);
  }
  return kept.join(' ').replace(/:$/, '.');
}

function exportsOf(text) {
  const values = [];
  const types = [];
  for (const m of text.matchAll(/^export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(function\*?|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm)) {
    (m[1] === 'interface' || m[1] === 'type' ? types : values).push(m[2]);
  }
  for (const m of text.matchAll(/^export\s+(type\s+)?\{([^}]*)\}/gm)) {
    for (const part of m[2].split(',')) {
      const s = part.trim();
      if (!s) continue;
      const isType = !!m[1] || s.startsWith('type ');
      const name = s.replace(/^type\s+/, '').split(/\s+as\s+/).pop();
      (isType ? types : values).push(name);
    }
  }
  return { values: [...new Set(values)], types: [...new Set(types)] };
}

/** Titles of a test file's top-level describe blocks (or its tests, when it has none). */
function testTitles(text) {
  const titles = [...text.matchAll(/^describe\(\s*(['"`])(.*?)\1/gm)].map((m) => m[2]);
  if (titles.length) return titles;
  return [...text.matchAll(/^\s*it\(\s*(['"`])(.*?)\1/gm)].map((m) => m[2]);
}

/** The stylesheet's banner sections (comments that open with a rule of dashes) and its `---- name ----` headings. */
function cssSections(text) {
  const out = [];
  for (const m of text.matchAll(/\/\*\s*(?:-{6,}\s*\n([\s\S]*?)-{6,}\s*\*\/|-{3,}\s*(.*?)\s*-{3,}\s*\*\/)/g)) {
    const banner = m[1] !== undefined;
    const title = (banner ? m[1] : m[2]).split('\n').map((l) => l.trim()).filter(Boolean).join(' ');
    const first = title.split(/(?<=\.)\s/)[0].replace(/\.$/, '');
    out.push({ banner, title: first });
  }
  return out;
}

const code = (names) => names.map((n) => '`' + n + '`').join(', ');

function lineCount(text) {
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

function build() {
  const files = [...walk('src'), ...walk('scripts'), ...walk('docs'), ...walk('.github/workflows')]
    .filter((f) => f !== OUT)
    .sort();
  const missing = [];
  const byFolder = new Map();
  for (const f of files) {
    const dir = path.posix.dirname(f);
    if (!byFolder.has(dir)) byFolder.set(dir, []);
    byFolder.get(dir).push(f);
  }
  const known = new Set(FOLDERS.map(([d]) => d));
  for (const dir of byFolder.keys()) if (!known.has(dir)) missing.push(`${dir}/: no entry in FOLDERS in scripts/code-index.cjs`);

  const out = [];
  out.push('# Code index');
  out.push('');
  out.push('<!-- Made by scripts/code-index.cjs. Do not edit: run `npm run index`. -->');
  out.push('');
  out.push('Every file in the project, what it is for and what it exports, for finding your way');
  out.push('without reading everything. Made from the code by `npm run index`; `npm run lint`');
  out.push('fails when it is out of date. A file\'s line here is its leading comment, so change');
  out.push('that comment to change it. Rules and conventions are in `CLAUDE.md`, how the game');
  out.push('plays in `README.md`, open problems in `ISSUES.md`.');
  out.push('');
  out.push('To find where a name is defined, search this file for it; then open the file');
  out.push('and search for `export … <name>`.');
  out.push('');
  out.push('## Where to start');
  out.push('');
  out.push('| Job | Look in |');
  out.push('| --- | --- |');
  for (const [job, where] of JOBS) out.push(`| ${job} | ${where} |`);
  out.push('');

  for (const [dir, about] of FOLDERS) {
    const list = byFolder.get(dir);
    if (!list) continue;
    out.push(`## ${dir}/`);
    out.push('');
    out.push(about);
    out.push('');
    const pngs = list.filter((f) => f.endsWith('.png'));
    const tests = [];
    for (const f of list) {
      const name = path.posix.basename(f);
      if (f.endsWith('.png')) continue;
      const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
      if (/\.test\.tsx?$/.test(f)) {
        tests.push([name, testTitles(text)]);
        continue;
      }
      if (f.endsWith('.md')) {
        const h = text.match(/^#\s+(.*)$/m);
        out.push(`- **${name}**: ${h ? h[1] : ''}`);
        continue;
      }
      if (f.endsWith('.yml')) {
        const n = text.match(/^name:\s*(.*)$/m);
        out.push(`- **${name}**: ${n ? n[1] : ''}`);
        continue;
      }
      if (f.endsWith('.css')) {
        const sections = cssSections(text);
        out.push(`- **${name}** (${lineCount(text)} lines): every style in the game. Sections, in order:`);
        for (const s of sections) out.push(`  ${s.banner ? '-' : '  -'} ${s.title}`);
        continue;
      }
      if (!SOURCE.test(f)) continue;
      const about = leadingComment(text, f);
      if (!about) missing.push(`${f}: does not start with a comment saying what it is for`);
      out.push(`- **${name}** (${lineCount(text)} lines): ${about ?? '(no leading comment)'}`);
      if (/\.tsx?$/.test(f)) {
        const { values, types } = exportsOf(text);
        if (values.length) out.push(`  - Exports: ${code(values)}`);
        if (types.length) out.push(`  - Types: ${code(types)}`);
      }
    }
    if (pngs.length) out.push(`- ${pngs.length} images: ${pngs.map((f) => path.posix.basename(f, '.png')).join(', ')}`);
    if (tests.length) {
      out.push('');
      out.push('Tests:');
      out.push('');
      for (const [name, titles] of tests) out.push(`- **${name}**: ${titles.join('; ')}`);
    }
    out.push('');
  }
  return { text: out.join('\n'), missing };
}

const { text, missing } = build();
const target = path.join(ROOT, OUT);
const check = process.argv.includes('--check');
if (missing.length) {
  console.error('code index: ' + missing.join('\n            '));
}
if (check) {
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (current !== text) {
    console.error(`${OUT} is out of date: run \`npm run index\` and commit it.`);
    process.exit(1);
  }
  if (missing.length) process.exit(1);
} else {
  fs.writeFileSync(target, text);
  console.log(`wrote ${OUT}`);
  if (missing.length) process.exit(1);
}
