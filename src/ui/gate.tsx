/**
 * The gate's controls, shared by the tower map's gate card and the room's gate
 * bar (`room/Gate.tsx`): the start button with the countdown to the next climb, the boss, the hunt
 * and the last climb's result in a few words (Meditate is in the top bar).
 */

import { useRef } from 'preact/hooks';
import { BLOOD_SUMMIT, ENEMIES, FINAL_BOSS, FINAL_PHASES, LINES, PERKS, PERK_IDS, SET_TWO_ORDER, SUMMIT, TOWERS, TOWER_ORDER, finalOf, monsterName } from '../game/data';
import { bloodMoon, bossWaits, climbing, finalOpen, litCount, summitNow, hasKeystone, hero, huntOpen, huntProblem, idleAtGate, perkOpen, perkPath, perkRank, perkTrophyWords, towerOpen, trophyHome } from '../game/sim';
import type { RunResult } from '../game/types';
import { attemptBoss, cancelTravel, chooseOnward, game, dismissClear, startClimb, tipProps, toggleHunt, travel, ui, useFrame } from '../store';
import { forecastFor } from '../forecasting';
import { css } from './css';
import { Sprite } from './Sprite';

/** The final boss fought at a summit, by name. */
const bossAt = (towerId: string) => finalOf(towerId)?.boss.name ?? FINAL_BOSS.name;

/** The result's headline: how far the climb got. */
export function resultTitle(r: RunResult): string {
  if (r.final) return r.outcome === 'cleared' ? `${bossAt(r.towerId)} has fallen` : `${Math.floor(r.final.share * 100)}% of its health taken`;
  return r.outcome === 'cleared' ? 'Tower cleared' : `Reached floor ${r.floor}`;
}

/**
 * What the gate shows in place of the last climb after time away played climbs (playtest round 3: it showed the
 * climb the game closed on, "Climb 146 · Reached floor 2 · new best", beside "New best: floor 11"): how many,
 * what they brought, and the best they reached here. Null once a climb begun since has ended, after an attempt on
 * the final boss (attempts count on the summit, not in `runCount`: round 4, Leo lost three attempts' results to
 * it), or with no card. The headline says a clear made meanwhile, else the deepest floor the climbs reached here
 * (round 4: "the last reached floor 1" named one climb picked at random).
 */
export function awayNews(r: RunResult | null | undefined): { climbs: number; gold: number; xp: number; title: string; best: boolean; line: string } | null {
  const a = ui.away;
  const run = game.run;
  if (!a || !run || a.climbs <= 0 || r?.final || (r && r.runNumber > a.runAt)) return null;
  const many = `${a.climbs} climb${a.climbs === 1 ? '' : 's'} while away`;
  if (a.cleared.includes(run.towerId)) return { climbs: a.climbs, gold: a.gold, xp: a.xp, title: 'Cleared the tower', best: false, line: `${many}. ${TOWERS[run.towerId].name} fell to one of them.` };
  const best = a.best?.towerId === run.towerId ? a.best.floor : 0;
  // The deepest floor the climbs recorded meanwhile reached here (a long absence plays a few and counts the rest).
  const cls = hero(game).classId;
  const top = game.save.climbs.filter((x) => x.towerId === run.towerId && x.classId === cls && x.n > a.runAt - a.climbs && x.n <= a.runAt).reduce((m, x) => Math.max(m, x.outcome === 'cleared' ? TOWERS[run.towerId].floors.length : x.floor), 0);
  return {
    climbs: a.climbs,
    gold: a.gold,
    xp: a.xp,
    title: best ? `Reached floor ${best}` : many,
    best: !!best,
    line: best ? `${many}.` : top ? `The best reached floor ${top}.` : many,
  };
}

/** How the climb ended, in a sentence. A fall is the normal end of a climb, so it is said plainly. */
export function resultLine(r: RunResult): string {
  const tower = TOWERS[r.towerId] ?? TOWERS[game.run!.towerId];
  if (r.final) {
    const phase = FINAL_PHASES[r.final.phase - 1];
    // The Blood Moon's final boss is locked by nothing: what is short is power, and the Pentagram is where it is.
    if (r.towerId === BLOOD_SUMMIT.id) {
      if (r.outcome === 'cleared') return r.newBest ? 'This time nothing of it rises. The red drains from the moon.' : `${bossAt(r.towerId)} falls again.`;
      const p = hero(game).penta;
      const lit = !!p && litCount(p) >= LINES.length;
      const next = !p || !lit ? 'Your Pentagram does not burn: light every line and a demon answers.' : p.bound === undefined ? 'You are bound to no demon: a pact is the power this fight is short of.' : 'Higher stones, a pact rolled better, levels and gear will carry the rest.';
      return `${r.outcome === 'fell' ? 'You fell to' : 'You walked away from'} ${bossAt(r.towerId)} in its ${ordinal(r.final.phase)} phase, ${phase.name.replace(/^The /, 'the ')}. ${next}`;
    }
    // The moon rises once: a later win says so plainly (playtest Blood Moon round 1: a re-win told it again).
    if (r.outcome === 'cleared') return r.newBest ? 'Its power pours up into the moon. The Blood Moon has begun.' : `${FINAL_BOSS.name} falls again. It has nothing more to give.`;
    // What ended it and what answers it, so that a loss names the next thing to hunt for.
    const answer = PERKS[phase.keystone].name;
    // Not held: the way to it starts lower in the tree, often in another tower (round 3, B5).
    const first = perkPath(hero(game), phase.keystone)[0];
    const way = first && first !== phase.keystone ? `: first ${PERKS[first].name}, from ${perkTrophyWords(first)}` : first ? `, from ${perkTrophyWords(first)}` : '';
    const next = hasKeystone(hero(game), r.final.phase) ? `You hold ${answer}, its answer: more of the Hunt and your gear will carry the rest.` : `Its answer is ${answer}, a keystone of the Hunt${way}.`;
    return `${r.outcome === 'fell' ? 'You fell to' : 'You walked away from'} ${FINAL_BOSS.name} in its ${ordinal(r.final.phase)} phase, ${phase.name.replace(/^The /, 'the ')}. ${next}`;
  }
  if (r.left) return r.outcome === 'retreated' ? `The game closed here, in ${/^The /.test(r.roomName) ? '' : 'the '}${r.roomName}; what it earned is kept.` : `The game closed as it ended. ${resultLine({ ...r, left: false })}`;
  if (r.outcome === 'fell') return `Fell in ${/^The /.test(r.roomName) ? '' : 'the '}${r.roomName}${r.lastHit ? ` to ${r.lastHit.enemy}` : ''}.`;
  if (r.outcome === 'cleared') return `${monsterName(tower.boss, ENEMIES[tower.boss].name, !!tower.moon)} is defeated. Every floor is yours.`;
  return 'You walked back to the gate.';
}

function ordinal(n: number): string {
  return ['first', 'second', 'third', 'fourth', 'fifth'][n - 1] ?? `${n}th`;
}

/**
 * The short rest before the next climb sets off by itself, as a line filling: nothing to press (the owner's call:
 * climbs loop). Redrawn every frame the rest runs.
 */
function GateRest() {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const run = game.run!;
  return (
    <div ref={box} class="gate-rest" role="progressbar" aria-label="The next climb sets off by itself">
      <span class="climb-fill" style={css({ transform: `scaleX(${Math.max(0, Math.min(1, 1 - run.timer / run.phaseDuration))})` })} />
    </div>
  );
}

/**
 * Before a climber's first climb, and before an attempt on the final boss, the button that starts it. At every
 * other gate the next climb sets off by itself, and the rest before it shows as a line.
 */
export function ClimbButton({ big = false }: { big?: boolean }) {
  if (!idleAtGate(game)) return <GateRest />;
  return (
    <button type="button" class={`btn primary ${big ? 'big' : ''} climb-btn`} onClick={startClimb}>
      {game.run!.result ? 'Climb again' : 'Start the climb'}
    </button>
  );
}

/**
 * What the climber does once the tower it stands at is cleared: farm it, or progress by itself to the tower the
 * clear opened (`onwardTower` in the simulation is the rule). It counts from the next gate. Shown once the climber
 * has set out, at the gate and on the Towers screen.
 */
export function OnwardSwitch() {
  if (!game.save.classId || game.save.runCount === 0) return null;
  const on = !!hero(game).onward;
  const tip = 'Farm: the climbs stay in this tower after it is cleared. Progress: once this tower is cleared and the next one is open, the next climb sets off there by itself. Only while you are at the game: a climber left alone stays where it is.';
  return (
    <button type="button" class={`onward ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label="Progress to the next tower when this one is cleared" data-track={on ? 'onward-farm' : 'onward-progress'} onClick={() => chooseOnward(!on)} {...tipProps('Farm or progress', tip)}>
      <span class={on ? '' : 'lit'}>Farm</span>
      <i aria-hidden="true">
        <b />
      </i>
      <span class={on ? 'lit' : ''}>Progress</span>
    </button>
  );
}

/**
 * The hunt's switch, shown at the gate of a tower that is cleared (docs/specs/perks.md, P11): a button, since
 * it picks what the next climbs are for and is no setting (docs/ui-audit.md, C4). Lit while the hunt is on.
 */
export function HuntRow({ short }: { short?: boolean } = {}) {
  const id = game.run!.towerId;
  // The Hunt is for the final boss: offered once this climber has seen it or holds a trophy, not to a new climber in
  // tower I because another climber went further (playtest Blood Moon rounds 2 and 3, Dana).
  const on = !!hero(game).hunt?.[id];
  if (huntProblem(game, id) || (!on && !finalOpen(game) && !huntOpen(hero(game)))) return null;
  return (
    <button
      type="button"
      class={`btn hunt-btn ${on ? 'on' : ''} ${short ? 'small' : ''}`}
      aria-pressed={on}
      data-track="hunt"
      onClick={toggleHunt}
      {...tipProps(on ? 'Hunting the tainted' : 'Hunt the tainted', `For the final boss at the Needle's summit: the Hunt's perks act only against the tainted and that boss. Your climbs here seek out the tainted: far stronger, no common materials, a trophy each for the Hunt's perks (Upgrades, The Hunt${huntOpen(hero(game)) ? '' : ', once you hold a trophy'}). ${huntFeeds(id)}`)}
    >
      <Sprite name="grave" size={short ? 14 : 18} />
      {on ? 'Hunting' : 'Hunt'}
    </button>
  );
}

/**
 * Where the Hunt starts and what this tower's trophies buy, as a fact (balance B12: players hunted the Beacon and
 * then found the root perk takes Spire trophies). Never which perk to buy (perks.md, P22).
 */
function huntFeeds(towerId: string): string {
  const c = hero(game);
  const root = PERK_IDS.find((p) => PERKS[p].needs.length === 0)!;
  const homeOf = (t: string) => trophyHome(t)?.towerId;
  const rootHere = PERKS[root].takes.some((t) => homeOf(t) === towerId);
  const start =
    perkRank(c, root) > 0 || rootHere
      ? ''
      : `The Hunt starts with ${PERKS[root].name}, which takes trophies from ${[...new Set(PERKS[root].takes.map((t) => TOWERS[homeOf(t) ?? '']?.name).filter(Boolean))].join(' and ')}. `;
  const feeds = PERK_IDS.filter((p) => PERKS[p].takes.some((t) => homeOf(t) === towerId));
  const fed = feeds.map((p) => PERKS[p].name);
  // Every perk fed from here may still stand on one fed elsewhere (round 3, B5: three hours of Ziggurat trophies bought nothing).
  const left = feeds.filter((p) => perkRank(c, p) < PERKS[p].max);
  const shut = !feeds.length ? '' : !left.length ? ' Every one of them is at its top.' : !left.some((p) => perkOpen(c, p)) ? ' None of them is open to you yet.' : '';
  return `${start}${fed.length ? `Trophies from here go to ${fed.join(', ')}.${shut}` : 'No perk takes trophies from here.'}`;
}

/**
 * The way to the final boss from any gate, once the Needle is cleared (docs/specs/final-boss.md, F2): it starts an
 * attempt on the spot. The Towers screen's card has the same button with the phases and a forecast. Once beaten it
 * is a rematch, offered only at the Needle's own gate (playtest Blood Moon round 3: it stood on every blood tower's).
 */
export function BossButton({ short = false }: { short?: boolean } = {}) {
  const summit = summitNow(game);
  if (!summit) return null;
  const c = hero(game);
  const won = !!c.towers[summit]?.cleared;
  const at = game.run?.towerId ?? c.towerId;
  if (won && at !== TOWERS[summit].requires && at !== summit) return null;
  const name = bossAt(summit);
  const under = TOWERS[TOWERS[summit].requires!].name.replace(/^The /, 'the ');
  return (
    <button
      type="button"
      class="btn boss-btn"
      data-track="attempt-final-gate"
      aria-label={won ? `Face ${name} again` : undefined}
      onClick={() => attemptBoss(summit)}
      {...tipProps(`Face ${name}`, `Climb to ${under}'s summit and fight ${name}: one fight in five phases. An attempt is free, pays nothing, and a fall costs nothing. Its phases and your chances are on the Towers screen.`)}
    >
      {/* In the room's gate bar, once won, the short word: the long one pushed Hunting over the minimap (playtest round 3). */}
      {won ? (short ? 'Face again' : `Face ${name} again`) : short && summit === BLOOD_SUMMIT.id ? 'Face the Reborn' : `Face ${name}`}
    </button>
  );
}

/** The tower whose first clear the gate shows (`Character.newClear`), while the climber stands at its gate; else null. */
export function clearShown(): string | null {
  const run = game.run;
  const id = hero(game).newClear;
  return run && run.phase === 'gate' && id && id === run.towerId ? id : null;
}

/**
 * After a tower's first clear the gate shows it until the player has seen it (`Character.newClear`), so the moment
 * is not missed however many climbs have been made since: what opened, a way there, and OK, which puts it away.
 * It holds nothing up for a tab left alone; a player seen in the last 20 seconds holds the gate's countdown with it
 * (store/loop.ts). Null while there is nothing to show. Away from that gate (mid-climb, at another tower, or
 * from time away) the panel shows it (`PanelClear`), so a clear made while the player looked elsewhere waits for them.
 */
export function ClearNews({ small = false, id = clearShown(), panel = false, bare = false }: { small?: boolean; id?: string | null; panel?: boolean; bare?: boolean }) {
  if (!id) return null;
  // Already standing at the tower it opened (the Towers screen took them there), there is nowhere to travel.
  const opened = nextTowerOf(id);
  const next = opened && opened !== (game.run?.towerId ?? hero(game).towerId) ? opened : undefined;
  // Pieces still waiting on this boss's drop for their next tier (R2-B3): leaving now sends the climber on short.
  const waits = bossWaits(hero(game), id);
  const boss = monsterName(TOWERS[id].boss, ENEMIES[TOWERS[id].boss]?.name ?? 'its boss', !!TOWERS[id].moon);
  // Honest about how often the climbs win (round 4: Nora's "Stay · farm" ended 41 climbs at the top floor).
  const f = forecastFor(null);
  const wins = f && f.towerId === id ? f.clears / f.climbs : null;
  const often = wins !== null && wins < 0.5 ? ` Your climbs beat ${boss} about ${Math.round(wins * 100)}% of the time; each win drops one.` : '';
  const stayTip = waits.waiting
    ? `Puts this away. The climbs go on in this tower to beat ${boss}: each win drops what raises one more piece.${often}`
    : 'Puts this away. The climbs go on farming this tower either way; the Towers screen takes you on any time.';
  // The pieces in words that add up (round 4: "2 pieces still wait (0 of 3 raised)" left the drop in hand out).
  const inHand = waits.pieces - waits.raised - waits.waiting;
  // Stay and Travel weigh the same (playtest round 3: a bright Stay was clicked meaning to travel); while pieces wait,
  // Stay says what staying is for.
  const stay = (
    <button type="button" class="btn small" data-track="held-stay" onClick={dismissClear} {...tipProps('Stay here', stayTip)}>
      {!next ? 'OK' : waits.waiting ? 'Stay · farm' : 'Stay'}
    </button>
  );
  // Mid-climb, travelling asks first: the climb ends where it stands (`travel`).
  const asking = next && ui.confirmTravel === next && !ui.confirmFrom;
  const r = game.run?.result;
  const fell = r && r.outcome === 'cleared' && r.towerId === id && r.hpLeft !== undefined ? `${boss} fell on climb ${r.runNumber} with ${Math.round(r.hpLeft * 100)}% of your health left.` : '';
  return (
    <div class={`clear-news ${small ? 'small' : ''} ${panel ? 'in-panel' : ''}`} role="status">
      <span class="clear-news-line">
        {/* The room's gate names the tower just above. */}
        <b>{small ? 'Cleared.' : panel ? `${TOWERS[id].name} cleared!` : `${TOWERS[id].name} cleared.`}</b> {clearOpened(id)}
      </span>
      {/* The moment itself, when it is the last climb (round 4 ux T6). The room's gate has room for one line under the
          news and none under time away's, or its buttons fell off the bottom (round 5: Carl, Nora, Mia): the pieces
          waiting say why to stay, and the Stay button's tip says it too. */}
      {fell && !bare && !(small && waits.waiting > 0) && <span class="clear-news-how">{fell}</span>}
      {waits.waiting > 0 && !bare && (
        <span class="clear-news-wait" {...tipProps('Tiers', `A piece's next tier takes a drop from ${boss}, and its next band of ranks waits on that tier. ${waits.raised} of ${waits.pieces} pieces are raised with it${inHand > 0 ? `, ${inHand} more can be with the drops in hand` : ''}, and ${waits.waiting} wait${waits.waiting === 1 ? 's' : ''} on more wins.`)}>
          {small ? `${waits.waiting} more from ${boss}` : `Raised ${waits.raised} of ${waits.pieces}${inHand > 0 ? ` · ${inHand} drop${inHand === 1 ? '' : 's'} in hand` : ''} · ${waits.waiting} more from ${boss}`}
        </span>
      )}
      {asking ? (
        // "Travel there" stood on the right: "Not yet" takes its place.
        <LeaveAsk towerId={next} track="held-travel" stay="Not yet" safeRight />
      ) : (
        <span class="row8">
          {stay}
          {next && (
            <button type="button" class="btn small" data-track="held-travel" onClick={() => travel(next)}>
              Travel there
            </button>
          )}
        </span>
      )}
    </div>
  );
}

/**
 * The one way travelling asks (playtest round 3: "Leave" took the place of the button just pressed, and a second
 * click of a mash left the climb). It asks in words, and nothing that leaves stands where the pressed button stood:
 * the safe answer goes there (`safeRight` when that button was on the right), or, where it filled the row, the
 * question does (`askBelow`). Mid-climb it says the climb ends; at the gate it says where, and that old towers pay
 * less. `track` names the asking control: its answers are `<track>-confirm` and `<track>-cancel`; `from` is `travel`'s.
 */
export function LeaveAsk(props: { towerId: string; track: string; from?: string; stay?: string; upg?: boolean; row?: boolean; safeRight?: boolean; askBelow?: boolean; after?: () => void }) {
  const { towerId, track, from, stay = 'Stay', upg = false, row = false, safeRight = false, askBelow = false, after } = props;
  const mid = climbing(game.run);
  const name = TOWERS[towerId].name;
  const here = game.run?.towerId ?? hero(game).towerId;
  const behind = TOWER_ORDER.indexOf(towerId) < TOWER_ORDER.indexOf(here);
  const ask = mid ? 'Leave this climb? It ends here.' : `Go to ${name}?${behind ? ' Old towers pay less.' : ''}`;
  const btn = upg ? 'upg-btn small' : 'btn small';
  const safe = (
    <button type="button" class={btn} data-track={`${track}-cancel`} onClick={cancelTravel}>
      {stay}
    </button>
  );
  const leave = (
    <button
      type="button"
      class={`${btn} leave-go`}
      data-track={`${track}-confirm`}
      onClick={() => {
        travel(towerId, { from });
        after?.();
      }}
      {...tipProps(mid ? 'Leave this climb' : `Go to ${name}`, mid ? `It ends where it stands, as a retreat (the floor reward is paid), and you go to ${name}.` : `You stand at ${name}'s gate.`)}
    >
      {mid ? 'Leave' : 'Go'}
    </button>
  );
  const question = <span class="leave-ask-q">{ask}</span>;
  return (
    <div class={`leave-ask ${row ? 'row' : ''}`} role="group" aria-label={ask}>
      {!askBelow && question}
      <span class="row8">
        {safeRight ? leave : safe}
        {safeRight ? safe : leave}
      </span>
      {askBelow && question}
    </div>
  );
}

/**
 * A first clear the gate is not showing (R2 ux T1: six of eight players never saw a tower fall, since the gate
 * showed it for a few seconds at 4x and never mid-climb or over Upgrades): in the panel, until it is answered.
 * The welcome card shows it in its place when the clear came while the player was away.
 */
export function PanelClear() {
  const id = hero(game).newClear;
  if (!id || !game.run || clearShown() || ui.away?.cleared.includes(id)) return null;
  return <ClearNews id={id} panel />;
}

/** The tower a clear of `towerId` opens, if it is open to this climber. */
export function nextTowerOf(towerId: string): string | undefined {
  return TOWER_ORDER.find((id) => TOWERS[id].requires === towerId && towerOpen(game, id));
}

/**
 * What the first clear of `towerId` opened, in a few words. Under the moon the summit waits no more: the first
 * set's last tower points on to the Blood Spire, and the second set's last closes the act (playtest Blood Moon
 * round 1: the Blood Needle's clear said the Unsealed waited at the summit).
 */
export function clearOpened(towerId: string): string {
  const next = nextTowerOf(towerId);
  if (next) return `${TOWERS[next].name} is open.`;
  if (bloodMoon(game)) {
    if (towerId === BLOOD_SUMMIT.requires) return hero(game).towers[BLOOD_SUMMIT.id]?.cleared ? 'The Blood Moon wanes, for now.' : `${bossAt(BLOOD_SUMMIT.id)} waits at the summit.`;
    if (towerId === SUMMIT.requires) return `The Blood Moon has risen: ${TOWERS[SET_TWO_ORDER[0]].name} is open.`;
    return 'Every floor is yours.';
  }
  return finalOpen(game) ? `${FINAL_BOSS.name} waits at the summit.` : 'Every floor is yours.';
}

/** How the game goes, in three lines, once: before a climber's first climb (the map's gate card, and the room's gate on a phone). */
export function How() {
  const c = hero(game);
  return (
    <ul class="how">
      <li>
        <Sprite name={c.classId} size={24} />
        <span>{c.name} climbs and fights alone.</span>
      </li>
      <li>
        <Sprite name="power" size={24} />
        <span>You shape the build: stats, skills and gear.</span>
      </li>
      <li>
        <Sprite name="grave" size={24} />
        <span>Falling is part of it. You keep everything and climb again stronger.</span>
      </li>
    </ul>
  );
}
