// Turns one saved run (metrics/runs/<name>.json) into the figures the
// dashboard draws: medians over seeds with their spread, per game (today's
// game and the Upgrades rework), class and tower. Plain data in, plain data
// out; no simulation.

/** Display names of the rework's materials (docs/material-rework.md); ids not listed are shown capitalised. */
const MATERIAL_NAMES = {
  iron: 'Iron', hide: 'Hide', gel: 'Gloom Gel', wick: 'Ghost Wick', lantern: 'Wraith Lantern', glyph: 'Bell Glyph',
  fang: 'Fang', granite: 'Granite Chip', sinew: 'Sinew', heartstone: 'Heartstone', broodsilk: 'Brood Silk',
  pearl: 'Pearl', shell: 'Shell', stormgel: 'Storm Gel', locket: 'Drowned Locket', lens: 'Beacon Lens',
  scarab: 'Scarab Gold', linen: 'Grave Linen', sunstone: 'Sunstone', sundisc: 'Sun Disc', crown: 'Crown Shard',
  glass: 'Black Glass', stariron: 'Star Iron', voidsilk: 'Void Silk', fallenstar: 'Fallen Star', ember: 'Corona Ember',
};
const ROLE_WORDS = { offense: 'offense: power, crit', defense: 'defense: armor, health, regen', swift: 'flow: speed', arcane: 'flow: skills', flow: 'flow: speed, skills', rare: 'rare drop', boss: 'boss drop' };

const SESSION = 20; // minutes of real play in a "session"

const finite = (xs) => xs.filter((x) => typeof x === 'number' && Number.isFinite(x));
function quantile(sorted, q) {
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.min(lo + 1, sorted.length - 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
const median = (xs) => {
  const s = finite(xs).sort((a, b) => a - b);
  return s.length ? quantile(s, 0.5) : null;
};
/** Median and spread over seeds, or null when there is nothing to count. */
function stats(xs) {
  const s = finite(xs).sort((a, b) => a - b);
  if (!s.length) return null;
  const r = (x) => +x.toPrecision(5);
  return { n: s.length, min: r(s[0]), q1: r(quantile(s, 0.25)), med: r(quantile(s, 0.5)), q3: r(quantile(s, 0.75)), max: r(s[s.length - 1]) };
}
/** Gaps between moments, from 0 to `end`. */
function gaps(moments, end) {
  const pts = [0, ...[...moments].sort((a, b) => a - b), end];
  return pts.slice(1).map((m, i) => m - pts[i]);
}
const round = (x, d = 3) => +x.toFixed(d);

/** Each material's home tower and job, from the rework's MATS table. */
function materialInfo(mats, towerOrder) {
  const out = {};
  if (!mats) return out;
  for (const t of towerOrder) {
    const roles = mats[t];
    if (!roles) continue;
    for (const [role, m] of Object.entries(roles)) {
      if (out[m]) continue;
      const flow = roles.swift === roles.arcane && (role === 'swift' || role === 'arcane');
      out[m] = { tower: t, role: flow ? 'flow' : role, job: ROLE_WORDS[flow ? 'flow' : role] ?? role };
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* The rework sim's journeys                                           */
/* ------------------------------------------------------------------ */

const hoursOf = (l) => (l.minutes + (l.farmMinutes ?? 0)) / 60;

function towerFigures(journeys, towerId) {
  const legs = journeys.map((j) => j.legs.find((l) => l.towerId === towerId)).filter(Boolean);
  if (!legs.length) return null;
  const cleared = legs.filter((l) => l.cleared);
  const done = cleared.length ? cleared : legs;
  const gained = (l) => l.level - l.levelStart;
  const out = {
    seeds: journeys.length,
    played: legs.length,
    cleared: cleared.length,
    hours: stats(done.map(hoursOf)),
    farmHours: stats(done.map((l) => (l.farmMinutes ?? 0) / 60)),
    level: stats(done.map((l) => l.level)),
    levelStart: stats(done.map((l) => l.levelStart)),
    levelsGained: stats(done.map(gained)),
    minutesPerLevel: stats(done.filter((l) => gained(l) > 0).map((l) => l.minutes / gained(l))),
    levelsPerHour: stats(done.map((l) => gained(l) / (l.minutes / 60))),
    quiet: stats(done.map((l) => l.quiet)),
    dry: stats(done.map((l) => l.dry)),
    wall: stats(done.filter((l) => l.steps?.length).map((l) => Math.max(...l.steps))),
    spread: null,
  };
  const minutes = done.map((l) => l.minutes).sort((a, b) => a - b);
  if (minutes.length > 1) out.spread = round(quantile(minutes, 0.9) / quantile(minutes, 0.1));
  if (done.some((l) => l.gold)) {
    out.goldEarned = stats(done.map((l) => l.gold?.earned));
    out.goldSpent = stats(done.map((l) => l.gold?.spent));
    out.goldHeld = stats(done.map((l) => l.gold?.held));
    out.goldShare = stats(done.filter((l) => l.gold?.earned > 0).map((l) => l.gold.spent / l.gold.earned));
  }
  const geared = done.filter((l) => Array.isArray(l.gear));
  if (geared.length) {
    out.gearPerSession = stats(geared.map((l) => (l.gear.length / Math.max(1, l.minutes)) * SESSION));
    out.gearLongest = stats(geared.map((l) => Math.max(...gaps(l.gear, l.minutes))));
    out.gearTypical = stats(geared.map((l) => median(gaps(l.gear, l.minutes))));
  }
  const levelled = done.filter((l) => Array.isArray(l.levelUps));
  if (levelled.length) {
    out.levelLongest = stats(levelled.map((l) => Math.max(...gaps(l.levelUps, l.minutes))));
  }
  if (done.some((l) => typeof l.xp === 'number')) out.xpPerMinute = stats(done.filter((l) => typeof l.xp === 'number').map((l) => l.xp / Math.max(1e-9, l.minutes)));
  return out;
}

/** Per seed: when each tower started and ended, and when gear got better and levels came, in hours since the start. */
function timelines(journeys) {
  return journeys.map((j) => {
    let at = 0;
    const towers = [], gear = [], levels = [];
    for (const l of j.legs) {
      const start = at;
      for (const m of l.gear ?? []) gear.push(round((start * 60 + m) / 60));
      for (const m of l.levelUps ?? []) levels.push(round((start * 60 + m) / 60));
      at += hoursOf(l);
      towers.push({ id: l.towerId, start: round(start), end: round(at), cleared: l.cleared });
    }
    return { seed: j.seed, towers, gear, levels: (j.legs.some((l) => l.levelUps) ? levels : null) };
  });
}

function gameFigures(journeys, meta) {
  const towers = {};
  for (const t of meta.towers) {
    const f = towerFigures(journeys, t.id);
    if (f) towers[t.id] = f;
  }
  const allCleared = journeys.filter((j) => meta.towers.every((t) => j.legs.find((l) => l.towerId === t.id)?.cleared));
  return {
    seeds: journeys.length,
    seedList: journeys.map((j) => j.seed),
    towers,
    total: stats(journeys.map((j) => j.legs.reduce((a, l) => a + hoursOf(l), 0))),
    allCleared: allCleared.length,
    timelines: timelines(journeys),
  };
}

function materialFigures(journeys, info) {
  const ids = new Set();
  for (const j of journeys) for (const m of [...Object.keys(j.gained ?? {}), ...Object.keys(j.worth ?? {})]) ids.add(m);
  if (!ids.size) return null;
  const order = Object.keys(info).filter((m) => ids.has(m)).concat([...ids].filter((m) => !info[m]));
  return order.map((m) => {
    const worth = journeys.map((j) => j.worth?.[m]?.rooms);
    const gathered = journeys.map((j) => j.gained?.[m] ?? 0);
    const spent = journeys.map((j) => j.spent?.[m] ?? 0);
    const g = gathered.reduce((a, b) => a + b, 0);
    return {
      id: m,
      name: MATERIAL_NAMES[m] ?? m[0].toUpperCase() + m.slice(1),
      tower: info[m]?.tower ?? null,
      role: info[m]?.role ?? null,
      job: info[m]?.job ?? null,
      worthTower: journeys.map((j) => j.worth?.[m]?.tower).find(Boolean) ?? null,
      gathered: stats(gathered),
      spent: stats(spent),
      spentShare: g > 0 ? round(spent.reduce((a, b) => a + b, 0) / g) : null,
      worth: stats(worth),
    };
  });
}

/** After each first clear: what every open tower (and stat split) brings per minute. */
function farmFigures(journeys, meta, info) {
  const withFarms = journeys.filter((j) => Array.isArray(j.farms) && j.farms.length);
  if (!withFarms.length) return null;
  const order = meta.towers.map((t) => t.id);
  const out = [];
  for (const after of order) {
    const sets = withFarms.map((j) => j.farms.find((f) => f.after === after)).filter(Boolean);
    if (!sets.length) continue;
    const key = (t) => `${t.tower}|${t.split ?? 'bot'}`;
    const groups = new Map();
    for (const s of sets) for (const t of s.trips) {
      if (!groups.has(key(t))) groups.set(key(t), { tower: t.tower, split: t.split ?? 'bot', trips: [] });
      groups.get(key(t)).trips.push(t);
    }
    const mats = new Set();
    for (const g of groups.values()) for (const t of g.trips) for (const m of Object.keys(t.mats ?? {})) mats.add(m);
    const matOrder = Object.keys(info).filter((m) => mats.has(m)).concat([...mats].filter((m) => !info[m]));
    const trips = [...groups.values()]
      .sort((a, b) => order.indexOf(a.tower) - order.indexOf(b.tower))
      .map((g) => ({
        tower: g.tower,
        split: g.split,
        n: g.trips.length,
        xp: stats(g.trips.map((t) => t.xp)),
        gold: stats(g.trips.map((t) => t.gold)),
        depth: stats(g.trips.map((t) => t.depth)),
        // per material for the bot's own split only (the splits are about XP and gold); a trip that
        // found none of a material counts as 0, and a material no trip found is left out
        mats: g.split !== 'bot' ? {} : Object.fromEntries(matOrder.filter((m) => g.trips.some((t) => t.mats?.[m] > 0)).map((m) => [m, stats(g.trips.map((t) => t.mats?.[m] ?? 0))])),
      }));
    const bot = trips.filter((t) => t.split === 'bot');
    const best = (measure) => {
      const pick = (t) => (measure === 'xp' || measure === 'gold' ? t[measure]?.med : t.mats[measure]?.med) ?? -Infinity;
      const top = bot.reduce((a, b) => (pick(b) > pick(a) ? b : a), bot[0]);
      return top && pick(top) > 0 ? top.tower : null;
    };
    const newest = bot.map((t) => t.tower).sort((a, b) => order.indexOf(b) - order.indexOf(a))[0];
    const entry = { after, newest, splits: [...new Set(trips.map((t) => t.split))], materials: matOrder.map((m) => ({ id: m, name: MATERIAL_NAMES[m] ?? m, tower: info[m]?.tower ?? null })), trips, best: {} };
    for (const m of ['xp', 'gold', ...matOrder]) entry.best[m] = best(m);
    if (entry.splits.length > 1) {
      entry.splitBest = {};
      for (const measure of ['xp', 'gold']) {
        const v = (t) => t[measure]?.med ?? -Infinity;
        const perTower = {};
        for (const t of trips) if (!perTower[t.tower] || v(t) > v(perTower[t.tower])) perTower[t.tower] = t;
        const top = trips.reduce((a, b) => (v(b) > v(a) ? b : a));
        const push = trips.find((t) => t.tower === newest && t.split === 'bot');
        entry.splitBest[measure] = {
          perTower: Object.fromEntries(Object.entries(perTower).map(([t, x]) => [t, { split: x.split, value: x[measure]?.med ?? null }])),
          top: { tower: top.tower, split: top.split, value: v(top) },
          push: push ? { tower: push.tower, value: v(push) } : null,
          gain: push && v(push) > 0 ? round(v(top) / v(push) - 1) : null,
        };
      }
    }
    out.push(entry);
  }
  return out;
}

/**
 * The progression rules that apply to these journeys (the lines are RULES in
 * src/game/progression.ts, as the rework sim's own table reads them):
 * every seed clears, each class's typical hours inside the tower's range,
 * growth over the tower before, class parity, luck between seeds, no wall,
 * and nothing-new stretches. One row per tower.
 */
function ruleRows(journeys, meta, classIds) {
  const R = meta.rules;
  if (!R) return null;
  let prev = null;
  return meta.towers.map((t, i) => {
    const legs = journeys.flatMap((j) => j.legs.filter((l) => l.towerId === t.id));
    if (!legs.length) return null;
    const typ = classIds.map((c) => median(journeys.filter((j) => j.classId === c).flatMap((j) => j.legs.filter((l) => l.towerId === t.id)).map((l) => hoursOf(l) * 60)));
    const total = typ.reduce((a, b) => a + (b ?? 0), 0);
    const growth = prev ? total / prev : null;
    prev = total;
    const known = typ.filter((x) => x !== null);
    const parity = known.length > 1 ? Math.max(...known) / Math.min(...known) : null;
    const spreads = classIds.map((c) => {
      const m = journeys.filter((j) => j.classId === c).flatMap((j) => j.legs.filter((l) => l.towerId === t.id)).map((l) => l.minutes).sort((a, b) => a - b);
      return m.length > 1 ? quantile(m, 0.9) / quantile(m, 0.1) : null;
    }).filter((x) => x !== null);
    const spread = spreads.length ? Math.max(...spreads) : null;
    const wall = median(legs.filter((l) => l.steps?.length).map((l) => Math.max(...l.steps)));
    const quiet = median(legs.map((l) => l.quiet));
    const dry = median(legs.map((l) => l.dry));
    const [lo, hi] = R.towerHours[i] ?? [0, Infinity];
    const clearedN = legs.filter((l) => l.cleared).length;
    const check = (ok, warn = false) => (ok ? 'pass' : warn ? 'warn' : 'fail');
    const cells = [
      { rule: 'Every seed clears', value: `${clearedN} of ${journeys.length}`, status: check(clearedN === journeys.length) },
      ...classIds.map((c, k) => ({ rule: `${meta.classes.find((x) => x.id === c)?.name ?? c}: hours in range`, value: typ[k] === null ? '–' : `${(typ[k] / 60).toFixed(1)} h (${lo}–${hi === Infinity ? '…' : hi})`, status: typ[k] === null ? 'none' : check(typ[k] / 60 >= lo && typ[k] / 60 <= hi) })),
      { rule: 'Longer than the tower before', value: growth === null ? '–' : `${growth.toFixed(2)}x (at least ${R.towerGrowth}x)`, status: growth === null ? 'none' : check(growth >= R.towerGrowth) },
      { rule: 'Classes keep pace', value: parity === null ? '–' : `${parity.toFixed(2)}x (warn ${R.parityWarn}, fail ${R.parityFail})`, status: parity === null ? 'none' : parity > R.parityFail ? 'fail' : parity > R.parityWarn ? 'warn' : 'pass' },
      { rule: 'Luck between seeds', value: spread === null ? '–' : `${spread.toFixed(2)}x (at most ${R.spread}x)`, status: spread === null ? 'none' : check(spread <= R.spread) },
      { rule: 'No floor is a wall', value: wall === null ? '–' : `${Math.round(wall * 100)}% of the climb (at most ${Math.round(R.wallShare * 100)}%)`, status: wall === null ? 'none' : check(wall <= R.wallShare) },
      { rule: 'Something new often', value: quiet === null ? '–' : `${Math.round(quiet)} min (at most ${R.quietMinutes})`, status: quiet === null ? 'none' : check(quiet <= R.quietMinutes) },
      { rule: 'A new floor often', value: dry === null ? '–' : `${Math.round(dry)} min (at most ${R.dryMinutes})`, status: dry === null ? 'none' : check(dry <= R.dryMinutes) },
    ];
    return { tower: t.id, cells };
  }).filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* The balance report                                                  */
/* ------------------------------------------------------------------ */

/** The balance report keeps medians and the slow and fast tenths: shown as a median with that spread. */
const tenths = (m) => (m ? { n: null, min: m.p10, q1: null, med: m.median, q3: null, max: m.p90, tenths: true } : null);
const just = (x) => (typeof x === 'number' ? { n: null, min: null, q1: null, med: x, q3: null, max: null } : null);

function balanceFigures(data, meta) {
  const classIds = [...new Set((data.legs ?? []).map((l) => l.classId))];
  const games = {};
  for (const c of classIds) {
    const towers = {};
    for (const l of data.legs.filter((x) => x.classId === c)) {
      const levelsGained = l.levelsGained ?? null;
      const minutes = l.minutes ? { median: l.minutes.median / 60, p10: l.minutes.p10 / 60, p90: l.minutes.p90 / 60 } : null;
      towers[l.towerId] = {
        seeds: l.seeds, played: l.played, cleared: l.cleared,
        hours: tenths(minutes),
        level: just(l.level),
        levelsGained: just(levelsGained),
        minutesPerLevel: levelsGained > 0 ? just(l.minutes.median / levelsGained) : null,
        levelsPerHour: levelsGained !== null && l.minutes?.median ? just(levelsGained / (l.minutes.median / 60)) : null,
        quiet: just(l.quiet?.median), dry: just(l.dry?.median),
        goldEarned: just(l.gold?.earned), goldSpent: just(l.gold?.spent), goldHeld: just(l.gold?.held),
        goldShare: l.gold?.earned > 0 ? just(l.gold.spent / l.gold.earned) : null,
        spread: l.minutes?.p10 > 0 ? round(l.minutes.p90 / l.minutes.p10) : null,
      };
    }
    const sum = meta.towers.reduce((a, t) => a + (towers[t.id]?.hours?.med ?? 0), 0);
    games[c] = { seeds: data.legs.find((x) => x.classId === c)?.seeds ?? null, towers, total: just(sum), sumOfMedians: true, timelines: null };
  }
  const findings = (data.findings ?? []).map((f) => ({ level: f.level, topic: f.topic, classId: f.classId ?? null, towerId: f.towerId ?? null, text: f.text }));
  return { classIds, games, findings };
}

/* ------------------------------------------------------------------ */

function summarize(run, game) {
  const meta = {
    towers: run.meta?.towers ?? game.towers,
    classes: run.meta?.classes ?? game.classes,
    rules: run.meta?.rules ?? game.rules,
  };
  const order = meta.towers.map((t) => t.id);
  const info = materialInfo(run.meta?.mats ?? game.mats, order);
  const out = {
    id: run.id,
    name: run.name ?? run.id,
    made: run.made ?? null,
    commit: run.commit ?? null,
    note: run.note ?? null,
    meta: { towers: meta.towers.map((t) => ({ ...t, short: t.name.split(' ').pop() })), classes: meta.classes, rules: meta.rules },
    sources: [],
    games: {},
    classIds: [],
  };
  const rw = run.rework?.data;
  if (rw) {
    out.sources.push({ kind: 'rework', args: run.rework.args ?? [] });
    const sets = { today: rw.base ?? rw.baseline ?? [], rework: rw.rework ?? [] };
    for (const [g, journeys] of Object.entries(sets)) {
      if (!journeys.length) continue;
      const classIds = meta.classes.map((c) => c.id).filter((c) => journeys.some((j) => j.classId === c));
      const legs = journeys.flatMap((j) => j.legs);
      const earned = legs.reduce((a, l) => a + (l.gold?.earned ?? 0), 0);
      const goldUse = earned > 0 ? round(legs.reduce((a, l) => a + (l.gold?.spent ?? 0), 0) / earned) : null;
      out.games[g] = { source: 'rework-sim', classes: {}, rules: ruleRows(journeys, meta, classIds), goldUse };
      for (const c of classIds) {
        const mine = journeys.filter((j) => j.classId === c);
        const fig = gameFigures(mine, meta);
        const mats = materialFigures(mine, info);
        if (mats) fig.materials = mats;
        const farms = farmFigures(mine, meta, info);
        if (farms) fig.farms = farms;
        fig.hasWorth = mine.some((j) => j.worth);
        out.games[g].classes[c] = fig;
      }
      for (const c of classIds) if (!out.classIds.includes(c)) out.classIds.push(c);
    }
  }
  const bal = run.balance?.data;
  if (bal) {
    out.sources.push({ kind: 'balance', args: run.balance.args ?? [] });
    const b = balanceFigures(bal, meta);
    out.balance = { findings: b.findings, classIds: b.classIds };
    // with no plain game from the rework sim, the balance report's journeys stand in for today's game
    if (!out.games.today) out.games.today = { source: 'balance', classes: b.games, rules: null };
    else out.balance.classes = b.games;
    for (const c of b.classIds) if (!out.classIds.includes(c)) out.classIds.push(c);
  }
  return out;
}

module.exports = { summarize };
