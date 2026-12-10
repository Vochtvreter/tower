// Reads usage logs (Settings > Usage data > Copy log, saved as files; see
// docs/usage-tracking.md) and reports how the UI is used: where players spend
// their time, how they move between places, what they click, the clicks that
// do nothing, quick returns and repeated clicks (signs of getting lost), and
// the tips they stop to read. And how the game plays, for tuning: where climbs
// end and to what, how they went against their forecast, the climbs that ended
// far sooner than forecast, and what was bought.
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
/** A climb that ended as soon as or sooner than this share of its forecast's climbs ended sooner than forecast. */
const SOONER = 0.1;
const towers = new Map();
const foes = new Map();
const calib = new Map();
const sooner = [];
const buys = new Map();
const finals = [];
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
    if (e.kind === 'climb') {
      add(climbs, d.outcome);
      const key = `${d.tower} ${d.cls}`;
      const t = towers.get(key) ?? { n: 0, cleared: 0, fell: 0, floors: 0, seconds: 0 };
      t.n++;
      t.seconds += d.seconds ?? 0;
      if (d.outcome === 'cleared') t.cleared++;
      if (d.outcome === 'fell') {
        t.fell++;
        t.floors += d.floor ?? 0;
        if (d.foe) add(foes, `${d.tower}  floor ${d.floor}  ${d.foe}`);
      }
      towers.set(key, t);
      // With a forecast: was it right about clearing, and did this climb end far sooner than it said?
      if (d.forecast && d.outcome !== 'retreated') {
        const band = Math.min(4, Math.floor(d.fc_clear * 5));
        const c = calib.get(band) ?? { n: 0, cleared: 0, said: 0 };
        c.n++;
        c.said += d.fc_clear;
        if (d.outcome === 'cleared') c.cleared++;
        calib.set(band, c);
        if (d.outcome === 'fell' && d.fc_worse <= SOONER) sooner.push([new Date(e.at).toISOString().slice(0, 16).replace('T', ' '), d.tower, d.cls, d.level, `${d.floor} (${d.room})`, d.fc_floor, `${Math.round(d.fc_clear * 100)}%`, `${Math.round(d.fc_worse * 100)}%`, d.foe || '?']);
      }
    }
    if (e.kind === 'buy') add(buys, `${d.what}  ${d.what === 'level' || d.what === 'train' ? '' : d.id}`.trim());
    if (e.kind === 'final') finals.push([new Date(e.at).toISOString().slice(0, 16).replace('T', ' '), d.cls, d.level, d.outcome, `${Math.round((d.share ?? 0) * 100)}%`, d.phase, d.seconds]);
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
table(
  'Climbs by tower and class',
  ['Tower class', 'Climbs', 'Cleared', 'Fell', 'Usual floor fallen on', 'Average seconds'],
  [...towers].sort().map(([k, t]) => [k, t.n, `${Math.round((100 * t.cleared) / t.n)}%`, t.fell, t.fell ? (t.floors / t.fell).toFixed(1) : '', Math.round(t.seconds / t.n)]),
);
table('What ends climbs', ['Tower  floor  struck last by', 'Climbs'], top(foes, 25));
table(
  'Forecast against result (was the clear % right?)',
  ['Forecast said', 'Climbs', 'Forecast clears', 'Cleared'],
  [...calib].sort((a, b) => a[0] - b[0]).map(([band, c]) => [`${band * 20} to ${band * 20 + 20}%`, c.n, `${Math.round((100 * c.said) / c.n)}%`, `${Math.round((100 * c.cleared) / c.n)}%`]),
);
table(
  `Falls far sooner than forecast (as soon as the soonest ${SOONER * 100}% of its climbs)`,
  ['When (UTC)', 'Tower', 'Class', 'Level', 'Fell on floor', 'Forecast floor', 'Forecast clears', 'Forecast climbs this soon', 'Struck last by'],
  sooner.slice(-40),
);
table('Bought', ['What', 'Times'], top(buys, 40));
table('Attempts on the final boss', ['When (UTC)', 'Class', 'Level', 'Outcome', 'Health taken', 'Phase', 'Seconds'], finals.slice(-40));

const text = out.join('\n');
console.log(text);
if (mdFile) fs.writeFileSync(mdFile, `${text}\n`);
