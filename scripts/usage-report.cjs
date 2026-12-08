// Reads usage logs (Settings > Usage data > Copy log, saved as files; see
// docs/usage-tracking.md) and reports how the UI is used: where players spend
// their time, how they move between places, what they click, the clicks that
// do nothing, quick returns and repeated clicks (signs of getting lost), and
// the tips they stop to read.
//
//   node scripts/usage-report.cjs log1.json [log2.json ...] [--md report.md]
//
// Each file is one player's log: the JSON array the game copies out.
const fs = require('node:fs');

const args = process.argv.slice(2);
const mdAt = args.indexOf('--md');
const mdFile = mdAt >= 0 ? args[mdAt + 1] : null;
const files = args.filter((a, i) => !a.startsWith('--') && (mdAt < 0 || i !== mdAt + 1));
if (!files.length) {
  console.error('usage: node scripts/usage-report.cjs log.json [more.json ...] [--md report.md]');
  process.exit(2);
}

/** A return to where the player just was within this many ms is a quick return (they went the wrong way). */
const BOUNCE_MS = 4000;
/** This many clicks on the same thing within this many ms are repeated clicks (it did not answer as expected). */
const RAGE_CLICKS = 3;
const RAGE_MS = 1500;

const logs = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const add = (map, key, n = 1) => map.set(key, (map.get(key) ?? 0) + n);
const top = (map, n = 15) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n);
const secs = (ms) => (ms >= 60000 ? `${(ms / 60000).toFixed(1)} min` : `${(ms / 1000).toFixed(1)} s`);

const time = new Map();
const visits = new Map();
const moves = new Map();
const bounces = new Map();
const controls = new Map();
const dead = new Map();
const tipClicks = new Map();
const rage = new Map();
const tips = new Map();
const tipMs = new Map();
const climbs = new Map();
let sessions = 0;
let events = 0;

for (const log of logs) {
  let lastView = null;
  let recent = [];
  for (const e of log) {
    events++;
    const d = e.data ?? {};
    if (e.kind === 'start' && d.why !== 'on') sessions++;
    if (e.kind === 'view') {
      add(time, d.from, d.ms ?? 0);
      add(visits, e.place);
      add(moves, `${d.from} → ${e.place}`);
      if (lastView && lastView.data?.from === e.place && (d.ms ?? Infinity) < BOUNCE_MS) add(bounces, `${e.place} → ${d.from} → ${e.place}`);
      lastView = e;
    }
    if (e.kind === 'end') add(time, e.place, d.ms ?? 0);
    if (e.kind === 'click') {
      const key = `${e.place}  ${d.target}`;
      if (d.kind === 'control') add(controls, key);
      else if (d.kind === 'tip') add(tipClicks, key);
      else add(dead, key);
      recent = recent.filter((r) => e.at - r.at < RAGE_MS && r.key === key);
      recent.push({ at: e.at, key });
      if (recent.length === RAGE_CLICKS) add(rage, key);
    }
    if (e.kind === 'tip') {
      add(tips, d.title);
      add(tipMs, d.title, d.ms ?? 0);
    }
    if (e.kind === 'climb') add(climbs, d.outcome);
  }
}

const out = [];
const table = (title, head, rows) => {
  out.push(`\n## ${title}\n`);
  if (!rows.length) return out.push('None.');
  out.push(`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`));
};

out.push(`# Usage report\n\n${logs.length} log${logs.length === 1 ? '' : 's'}, ${sessions} page loads, ${events} events, ${[...climbs.values()].reduce((a, b) => a + b, 0)} climbs.`);
const total = [...time.values()].reduce((a, b) => a + b, 0) || 1;
table('Where the time goes', ['Place', 'Time', 'Share', 'Visits'], top(time, 30).filter(([p]) => p !== 'away').map(([p, ms]) => [p, secs(ms), `${Math.round((100 * ms) / total)}%`, visits.get(p) ?? 0]));
table('Moves between places', ['From → to', 'Times'], top(moves, 25));
table('Quick returns (back within 4 s: the wrong way?)', ['Path', 'Times'], top(bounces));
table('Controls clicked', ['Place  control', 'Clicks'], top(controls, 30));
table('Clicks on nothing (expected a control here?)', ['Place  what was hit', 'Clicks'], top(dead, 20));
table('Repeated clicks (3 in 1.5 s: it did not answer?)', ['Place  target', 'Times'], top(rage));
table('Tips read (open 0.7 s or more)', ['Tip', 'Times', 'Average'], top(tips, 25).map(([t, n]) => [t, n, secs(tipMs.get(t) / n)]));
table('Tips clicked', ['Place  tip', 'Clicks'], top(tipClicks));
table('Climbs', ['Outcome', 'Climbs'], top(climbs));

const text = out.join('\n');
console.log(text);
if (mdFile) fs.writeFileSync(mdFile, `${text}\n`);
