// Measures how many of each monster a climber kills through the progression,
// and turns that into materials at a set of drop rates. The figures behind
// docs/drop-economy.md: rerun after changing enemies, pools, towers or pacing,
// and update the doc's tables from what this prints.
//
//   node scripts/drops.cjs                       # 12 seeds per class, rates 1 in 4 / 1 in 60
//   node scripts/drops.cjs --seeds 4 --common 3 --rare 100 --elite 1
//   node scripts/drops.cjs --json kills.json     # also keep every journey's raw counts
//
// Options:
//   --seeds N     journeys per class (default 12; the balance report's seeds)
//   --common N    a monster's common drops on 1 in N kills (default 4)
//   --rare N      a rare drops on 1 in N kills (default 60)
//   --elite M     an elite drops M of its common, and M>1 also gives 5x the
//                 rare chance (default 3; 1 means an elite is any other kill)
//   --workers N   threads (default: one per core)
//   --json FILE   save the raw journeys
//
// Times are climbing time at 1x (the gate is not counted), medians over every
// journey. Takes about a minute on four cores for 12 seeds.
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const MODULE = path.join(__dirname, 'drops.ts');

// The drop table (docs/drop-economy.md, "The drop table"): one common per
// monster, a rare on five, one guaranteed per boss. Not in the game yet.
const DROPS = {
  slime: ['Gloom Gel'], bat: ['Hide'], bones: ['Iron'], wraith: ['Ghost Wick', 'Wraith Lantern'], warden: ['Bell Glyph'],
  spider: ['Fang'], serpent: ['Sinew'], gargoyle: ['Granite Chip', 'Heartstone'], matriarch: ['Brood Silk'],
  jelly: ['Storm Gel'], crab: ['Shell'], drowned: ['Pearl', 'Drowned Locket'], keeper: ['Beacon Lens'],
  scarab: ['Scarab Gold'], mummy: ['Grave Linen'], priest: ['Sunstone', 'Sun Disc'], king: ['Crown Shard'],
  glass: ['Black Glass'], eye: ['Void Silk'], herald: ['Star Iron', 'Fallen Star'], eclipse: ['Corona Ember'],
};

async function load() {
  const { runnerImport } = await import('vite');
  return (await runnerImport(MODULE)).module;
}

if (!isMainThread) {
  load().then((m) => {
    parentPort.on('message', (job) => parentPort.postMessage(m.journey(job.classId, job.seed)));
    parentPort.postMessage('ready');
  });
} else {
  main().catch((err) => {
    console.error(err);
    process.exit(2);
  });
}

function options() {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : dflt;
  };
  return {
    seeds: +opt('--seeds', 12),
    common: +opt('--common', 4),
    rare: +opt('--rare', 60),
    elite: +opt('--elite', 3),
    workers: +opt('--workers', os.availableParallelism?.() ?? os.cpus().length),
    json: opt('--json', null),
  };
}

const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const fmt = (v) => (v === 0 ? '–' : v < 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v)));
const hours = (min) => (min < 60 ? `${Math.round(min)} min` : `${(min / 60).toFixed(1)} h`);
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

async function main() {
  const o = options();
  const p = await load();
  const jobs = p.CLASS_IDS.flatMap((classId) => Array.from({ length: o.seeds }, (_, n) => ({ classId, seed: p.journeySeed(n) })));
  const n = Math.max(1, Math.min(o.workers, jobs.length));
  const journeys = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, () => new Promise((resolve, reject) => {
      const w = new Worker(__filename);
      w.on('error', reject);
      w.on('message', (msg) => {
        if (msg !== 'ready') {
          journeys.push(msg);
          process.stderr.write(`\rjourneys ${journeys.length}/${jobs.length}`);
        }
        if (next < jobs.length) w.postMessage(jobs[next++]);
        else w.terminate().then(resolve);
      });
    })),
  );
  process.stderr.write('\n');
  if (o.json) fs.writeFileSync(o.json, JSON.stringify(journeys));

  const towers = p.TOWER_ORDER;
  const last = towers[towers.length - 1];
  const legsOf = (t) => journeys.flatMap((j) => j.legs.filter((l) => l.towerId === t));
  const name = (type) => p.ENEMIES[type]?.name ?? type;
  const out = [];
  out.push(`Drop economy figures: ${journeys.length} journeys (${p.CLASS_IDS.join(', ')}, ${o.seeds} seeds each), medians. Climbing time at 1x.`);

  // the pace of the climb
  let sum = 0;
  out.push('\n## Pace\n');
  out.push(table(['Tower', 'Climbing', 'Cleared at (1x)', 'At 4x', 'Level', 'Climbs', 'Cleared'], towers.map((t) => {
    const legs = legsOf(t);
    const minutes = median(legs.map((l) => l.minutes));
    sum += minutes;
    return [p.TOWERS[t].name, hours(minutes), hours(sum), hours(sum / 4), `${median(legs.map((l) => l.levelStart))} → ${median(legs.map((l) => l.level))}`, fmt(median(legs.map((l) => l.climbs))), `${legs.filter((l) => l.cleared).length}/${legs.length}`];
  })));

  // kills: on the way up, an hour farming right after the clear, an hour coming back after the last tower
  const rows = {};
  for (const t of towers) {
    const legs = legsOf(t);
    const ends = legsOf(last).filter((l) => l.back[t]);
    for (const type of [...new Set(legs.flatMap((l) => Object.keys(l.kills)))]) {
      const k = (s, f = 'n') => s?.kills[type]?.[f] ?? 0;
      const floors = legs.flatMap((l) => Object.keys(l.kills[type]?.floors ?? {}).map(Number));
      rows[`${type}@${t}`] = {
        type, t, kills: median(legs.map((l) => k(l))), elite: median(legs.map((l) => k(l, 'elite'))),
        floors: `${Math.min(...floors)}–${Math.max(...floors)}`,
        farm: median(legs.filter((l) => l.farm).map((l) => k(l.farm))), farmElite: median(legs.filter((l) => l.farm).map((l) => k(l.farm, 'elite'))),
        back: t === last ? null : median(ends.map((l) => 2 * k(l.back[t]))), backElite: t === last ? null : median(ends.map((l) => 2 * k(l.back[t], 'elite'))),
      };
    }
  }
  out.push('\n## Kills\n');
  out.push(`"Up" is the climb from the gate to the first clear, failed climbs included. "Farm" is an hour in that tower right after its first clear; "back" an hour there after clearing ${p.TOWERS[last].name}.\n`);
  out.push(table(['Tower', 'Monster', 'Floors', 'Up', 'Elites up', 'Farm / h', 'Back / h'], Object.values(rows).map((r) => [p.TOWERS[r.t].name, name(r.type), r.floors, fmt(r.kills), fmt(r.elite), fmt(r.farm), r.back === null ? '(same)' : fmt(r.back)])));

  // materials at the chosen rates
  const pc = 1 / o.common, pr = 1 / o.rare;
  const give = (kind, kills, elites) => kind === 'boss' ? kills
    : kind === 'common' ? (kills - elites) * pc + elites * (o.elite > 1 ? o.elite : pc)
    : (kills - elites) * pr + elites * (o.elite > 1 ? Math.min(1, 5 * pr) : pr);
  out.push(`\n## Materials at 1 in ${o.common} (common), 1 in ${o.rare} (rare), elites ${o.elite > 1 ? `${o.elite} commons and 5x the rare chance` : 'like any kill'}\n`);
  const mats = [];
  for (const [type, list] of Object.entries(DROPS)) {
    list.forEach((mat, i) => {
      const kind = p.ENEMIES[type]?.boss ? 'boss' : i === 0 ? 'common' : 'rare';
      const per = towers.map((t) => rows[`${type}@${t}`]);
      const up = per.map((r) => (r ? give(kind, r.kills, r.elite) : 0));
      let farm = [0, ''], back = [0, ''];
      for (const r of per.filter(Boolean)) {
        const f = give(kind, r.farm, r.farmElite);
        if (f > farm[0]) farm = [f, p.TOWERS[r.t].name];
        const b = r.back === null ? f : give(kind, r.back, r.backElite);
        if (b > back[0]) back = [b, p.TOWERS[r.t].name];
      }
      mats.push([mat, kind, name(type), ...up.map(fmt), fmt(up.reduce((a, b) => a + b, 0)), `${fmt(farm[0])} (${farm[1]})`, `${fmt(back[0])} (${back[1]})`]);
    });
  }
  out.push(table(['Material', 'Kind', 'Dropped by', ...towers.map((t) => `Up ${p.TOWERS[t].numeral}`), 'All up', 'Best farm / h', 'Best back / h'], mats));
  console.log(out.join('\n'));
}
