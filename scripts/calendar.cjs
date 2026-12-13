// Plays the five towers on a real calendar, for kinds of player: how many
// days each tower takes someone who is at the game all day, who checks in a
// few times a day with the tab left open, or who plays one sitting a day.
// `npm run balance` counts game time; this counts real time, with the away
// rule, the rift's warps and the hours the game is closed. The figures behind
// docs/specs/pacing.md: rerun after changing the pacing, the rift or the away
// window.
//
//   node scripts/calendar.cjs                          # every player, 2 seeds a class, rift fed
//   node scripts/calendar.cjs --players engaged --rift on,off --towers
//   node scripts/calendar.cjs --set stretch.json --days 120
//   node scripts/calendar.cjs --from win.json --rift off --towers   # set two, from saves at the win
//
// Options:
//   --players a,b  marathon, engaged, casual, evening, sitdown
//                  (PLAYERS in scripts/calendar.ts; default: all)
//   --seeds N      journeys per class (default 2; the balance report's seeds)
//   --class a,b    only these classes (default: every class)
//   --rift on,off  with the bot feeding the rift and running its warps, without,
//                  or both (default on)
//   --set FILE     a tuning set (JSON, as scripts/tune.cjs takes) laid over
//                  the dials, or the JSON itself
//   --days N       give up after N days (default 60)
//   --from FILE    play set two (the blood towers) from these saves at the final
//                  boss's fall (a JSON array, as `scripts/blood.cjs --save`
//                  writes): one journey a save and player; --class and --seeds
//                  then only pick from them
//   --towers       also print each tower's game hours, purchases and longest
//                  wait for a floor (the first player and rift setting)
//   --json FILE    save every journey
//   --workers N    threads (default: one per core)
//
// Days are counted from the first session's start. About 2 seconds a journey
// today; longer the longer the towers take.
const fs = require('node:fs');
const { opt, flag, tuningSet, WORKERS, workerScript, playAll, median, fromRoot } = require('./lib.cjs');

workerScript(fromRoot('scripts', 'calendar.ts'), (m, job) => m.playCalendar(job.player, job.classId, job.seed, job.rift, job.opt), main);

async function main() {
  const players = opt('--players', 'marathon,engaged,casual,evening,sitdown').split(',');
  const classes = opt('--class', 'knight,spellwright').split(',');
  const rifts = opt('--rift', 'on').split(',').map((r) => r === 'on');
  const seeds = +opt('--seeds', 2);
  const options = { tuning: tuningSet(), maxDays: +opt('--days', 60) };
  const from = opt('--from', null);
  const saves = from ? [].concat(JSON.parse(fs.readFileSync(from, 'utf8'))) : null;
  const numerals = from ? ['VI', 'VII', 'VIII', 'IX', 'X'] : ['I', 'II', 'III', 'IV', 'V'];
  if (saves && !flag('class')) classes.splice(0, classes.length, ...new Set(saves.map((s) => s.classId)));

  const jobs = [];
  for (const player of players) for (const rift of rifts) for (const classId of classes) {
    if (saves) {
      // One journey a save of the class, up to --seeds of them.
      const own = saves.filter((s) => s.classId === classId).slice(0, flag('seeds') ? seeds : Infinity);
      own.forEach((save, n) => jobs.push({ player, classId, seed: n + 1, rift, opt: { ...options, from: save } }));
    } else for (let n = 0; n < seeds; n++) jobs.push({ player, classId, seed: (n + 1) * 7919, rift, opt: options });
  }
  const results = await playAll(__filename, jobs, 'journeys', WORKERS);

  const json = opt('--json', null);
  if (json) fs.writeFileSync(json, JSON.stringify(results));

  const of = (player, rift, classId) => results.filter((r) => r.player === player && r.rift === rift && r.classId === classId);
  console.log(`| Player | Rift | Class | Days to clear ${numerals.join(' / ')} | Hours at the game | Game hours | Warps | Biggest return (towers) |`);
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const player of players) for (const rift of rifts) for (const classId of classes) {
    const rs = of(player, rift, classId);
    const days = [0, 1, 2, 3, 4].map((i) => {
      const xs = rs.map((r) => r.cleared[i]).filter((x) => x !== undefined);
      // Not every seed got there in the days given: say how many did.
      return xs.length === rs.length ? median(xs).toFixed(1) : `${xs.length} of ${rs.length}`;
    });
    console.log(`| ${player} | ${rift ? 'fed' : 'none'} | ${classId} | ${days.join(' / ')} | ${median(rs.map((r) => r.activeHours)).toFixed(1)} | ${median(rs.map((r) => r.gameHours)).toFixed(0)} | ${median(rs.map((r) => r.warps)).toFixed(0)} | ${Math.max(...rs.map((r) => r.jump)).toFixed(2)} |`);
  }

  if (flag('towers')) {
    console.log(`\nEach tower as the climber left it (${players[0]}, rift ${rifts[0] ? 'fed' : 'none'}; medians):\n`);
    console.log('| Class | Tower | Game hours | To the clear | Climbs | Level | Trainings | Gear ranks | Tiers | Longest wait for a floor | Gold held | Over its band gold | Band owned |');
    console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const classId of classes) for (let i = 0; i < 5; i++) {
      const legs = of(players[0], rifts[0], classId).map((r) => r.towers[i]).filter(Boolean);
      if (!legs.length) continue;
      const m = (key) => median(legs.map((t) => t[key]));
      console.log(`| ${classId} | ${numerals[i]} | ${m('gameHours').toFixed(1)} | ${m('clearHours').toFixed(1)} | ${m('climbs')} | ${m('level')} | ${m('trained')} | ${m('ranks')} | ${m('tiers')} | ${m('dryHours').toFixed(1)} h (${Math.round((100 * m('dryHours')) / m('clearHours'))}%), from floor ${m('dryFloor')} | ${Math.round(m('gold')).toLocaleString('en-US')} | ${m('goldOverBand').toFixed(2)}x | ${Math.round(m('bandOwned') * 100)}% |`);
    }
  }
}
