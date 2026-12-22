/** The Towers screen: every tower's silhouette, its rule and whether it is open. */

import { BLOOD_SUMMIT, LAST_SUMMIT, SUMMITS, finalOf, CLASSES, CROOKED_SPIRE, FINAL_BOSS, FINAL_PHASES, PERKS, SUMMIT, TOWERS, TOWER_ORDER, TOWER_SETS, setOf, TOWER_RULES, TOWER_TUNE, floorDepth, floorExtent, ruleText } from '../game/data';
import { useLayoutEffect } from 'preact/hooks';
import { climbing, hasKeystone, hero, towerOpen, towerPay, payAt } from '../game/sim';
import { forecastFor } from '../forecasting';
import { bloodTowersCovered, loadTowerSelectionGraphics, onGraphicsChange } from '../graphics';
import { attemptBoss, game, go, look, openLore, playBloodMoon, playEnding, tipProps, travel, ui } from '../store';
import { Bar } from './common';
import { Sprite } from './Sprite';
import { phaseIcon } from './huntArt';
import { css } from './css';
import { LeaveAsk, OnwardSwitch } from './gate';
import { THEME_LOOKS } from './themes';
import { moonIntro } from './moonWords';
import { MOON_TOWERS, MOON_TOWER_SCALE, moonTowerPic } from './scenery/moonTowers';
import { installMoonShapes } from './scenery/install';
import type { JSX } from 'preact';
import type { TowerTheme } from '../game/data';

function Lock({ top = '50%' }: { top?: string }) {
  return (
    <div class="lock-badge" style={css({ top })}>
      <Sprite name="lock" size={36} />
    </div>
  );
}

/** What a silhouette is told: whether its tower is open, and how many floors of it are beaten. */
interface ShapeProps {
  open: boolean;
  best: number;
  /** A Blood Moon tower: its pale tower's shape, stained red, with what the moon did to it laid over (`BloodArt`). */
  moon?: boolean;
}

/** What the moon did to a tower, laid over its silhouette (a still picture, `scenery/moonTowers.ts`). */
function BloodArt({ theme }: { theme: TowerTheme }) {
  if (bloodTowersCovered()) return null;
  const p = moonTowerPic(theme);
  const at = MOON_TOWERS[theme];
  return <div class={`t-blood theme-${theme}`} aria-hidden="true" style={css({ left: at.left, top: at.top, width: p.w * MOON_TOWER_SCALE, height: p.h * MOON_TOWER_SCALE })} />;
}

function CrookedSpire({ best, moon }: ShapeProps) {
  const tower = CROOKED_SPIRE;
  const count = tower.floors.length;
  const { colors, eaves } = THEME_LOOKS.spire.roof;
  return (
    <div class={`t-shape theme-spire ${moon ? 'moonlit' : ''}`} style={css({ '--t-progress-height': `${best >= count ? 420 : Math.max(0, best) * 28}px` })} role="img" aria-label="The Crooked Spire: a teetering stack of offset floors under a red roof">
      <div class="t-glow" />
      <div class="outline t-stack" style={css({ width: tower.columns * 24 })}>
        {tower.floors
          .map((floor, i) => ({ floor, i }))
          .reverse()
          .map(({ floor, i }) => {
            const [a, b] = floorExtent(floor);
            const top = i === count - 1;
            return (
              <div key={i} class={`t-floor ${top ? 'top' : i < best ? 'on' : 'off'}`} style={css({ marginLeft: (a - 1) * 24, width: (b - a + 1) * 24 })}>
                {top && (
                  <div class="t-spire">
                    <div class="pole"><div class="flag" /></div>
                    <div style={css({ width: 16, background: colors[0] })} />
                    <div style={css({ width: 44, background: colors[1] })} />
                    <div style={css({ width: 76, background: colors[0] })} />
                    <div style={css({ width: 112, background: eaves })} />
                  </div>
                )}
              </div>
            );
          })}
        {moon && <BloodArt theme="spire" />}
      </div>
    </div>
  );
}

function TwinFangs({ open, moon }: ShapeProps) {
  const cells: [string, string, boolean?][] = [
    ['2/3', '1/3'], ['1/4', '3/7'], ['2/4', '7/8'], ['1/4', '8/13'],
    ['7/8', '2/4'], ['6/9', '4/7'], ['6/8', '7/8'], ['6/9', '8/13'],
    ['4/6', '5/6', true], ['4/6', '10/11', true], ['1/9', '13/14'],
  ];
  return (
    <div class={`t-shape theme-fangs ${moon ? 'moonlit' : ''}`} role="img" aria-label={`The Twin Fangs: two thin spires joined by bridges${open ? '' : ', locked'}`}>
      {open && <div class="t-glow cold" />}
      <div class="outline t-grid" style={css({ gridTemplateColumns: 'repeat(8,24px)', gridTemplateRows: 'repeat(13,28px)' })}>
        {cells.map(([col, row, bridge], i) => (
          <div key={i} class={`sil ${open ? (bridge ? 'open-bridge' : 'open') : ''}`} style={css({ gridColumn: col, gridRow: row, ...(bridge ? { alignSelf: 'center', height: 12 } : {}) })} />
        ))}
      </div>
      {moon && open && <BloodArt theme="fangs" />}
      {!open && <Lock />}
    </div>
  );
}

function DrownedBeacon({ open, moon }: ShapeProps) {
  return (
    <div class={`t-shape theme-beacon ${moon ? 'moonlit' : ''}`} role="img" aria-label={`The Drowned Beacon: a lighthouse half under water${open ? '' : ', locked'}`}>
      {open && <div class="t-glow lamp" />}
      <div class="outline t-grid" style={css({ gridTemplateColumns: 'repeat(8,24px)', gridTemplateRows: 'repeat(13,28px)' })}>
        <div class={`sil ${open ? 'open-sea' : ''}`} style={css({ gridColumn: '4/6', gridRow: '1/2' })} />
        <div class={`lantern twinkle ${open ? 'lit' : ''}`} style={css({ gridColumn: '3/7', gridRow: '2/4' })} />
        <div class={`sil ${open ? 'open-sea' : ''}`} style={css({ gridColumn: '2/8', gridRow: '4/5' })} />
        <div class={`sil ${open ? 'open-sea' : ''}`} style={css({ gridColumn: '3/7', gridRow: '5/9' })} />
        <div class={`sil ${open ? 'open-sea' : ''}`} style={css({ gridColumn: '2/8', gridRow: '9/14' })} />
      </div>
      {moon && open && <BloodArt theme="beacon" />}
      <div class="water" />
      {!open && <Lock />}
    </div>
  );
}

function HangingZiggurat({ open, moon }: ShapeProps) {
  const cls = `sil ${open ? 'open-sand' : ''}`;
  return (
    <div class={`t-shape theme-ziggurat ${moon ? 'moonlit' : ''}`} role="img" aria-label={`The Hanging Ziggurat: an upside-down pyramid hung from chains${open ? '' : ', locked'}`}>
      {open && <div class="t-glow dusk" />}
      <div class="outline t-grid" style={css({ gridTemplateColumns: 'repeat(9,24px)', gridTemplateRows: 'repeat(14,28px)' })}>
        <div class="chain" style={css({ gridColumn: '2/3', gridRow: '1/4' })} />
        <div class="chain" style={css({ gridColumn: '8/9', gridRow: '1/4' })} />
        <div class={cls} style={css({ gridColumn: '1/10', gridRow: '4/6' })} />
        <div class={cls} style={css({ gridColumn: '2/9', gridRow: '6/8' })} />
        <div class={cls} style={css({ gridColumn: '3/8', gridRow: '8/10' })} />
        <div class={cls} style={css({ gridColumn: '4/7', gridRow: '10/12' })} />
        <div class={cls} style={css({ gridColumn: '5/6', gridRow: '12/13' })} />
      </div>
      {moon && open && <BloodArt theme="ziggurat" />}
      <div class="float-shadow" />
      {!open && <Lock top="46%" />}
    </div>
  );
}

function StarlessNeedle({ open, moon }: ShapeProps) {
  const cls = `sil ${open ? 'open-glass' : ''}`;
  const isle = `sil isle ${open ? 'open-glass' : ''}`;
  return (
    <div class={`t-shape theme-needle ${moon ? 'moonlit' : ''}`} role="img" aria-label={`The Starless Needle: a needle of black glass with a caged star at its tip${open ? '' : ', locked'}`}>
      {open && <div class="t-glow void" />}
      <div class={`needle-star ${open ? 'twinkle' : 'out'}`} />
      <div class="outline t-grid" style={css({ gridTemplateColumns: 'repeat(9,24px)', gridTemplateRows: 'repeat(15,28px)' })}>
        <div class={cls} style={css({ gridColumn: '5/6', gridRow: '2/5' })} />
        <div class={cls} style={css({ gridColumn: '4/7', gridRow: '5/16' })} />
        <div class={isle} style={css({ gridColumn: '8/10', gridRow: '6/7' })} />
        <div class={isle} style={css({ gridColumn: '1/3', gridRow: '9/10' })} />
        <div class={isle} style={css({ gridColumn: '8/10', gridRow: '12/13' })} />
      </div>
      {moon && open && <BloodArt theme="needle" />}
      {!open && <Lock />}
    </div>
  );
}

/** Each theme's silhouette on the Towers screen, keyed like `THEME_LOOKS`, so a new theme without one does not compile. */
const SHAPES: Record<TowerTheme, (props: ShapeProps) => JSX.Element> = {
  spire: CrookedSpire,
  fangs: TwinFangs,
  beacon: DrownedBeacon,
  ziggurat: HangingZiggurat,
  needle: StarlessNeedle,
};

/** Back to the main screen and the tower the climber is at, from the Back button or Escape. */
function back() {
  go('main');
}

/**
 * The final boss's card (docs/specs/final-boss.md, F2): shown only once the
 * Needle is cleared. Its phases with the keystones held, the best attempt,
 * the forecast of an attempt and the button that starts one.
 */
export function FinalCard({ inPanel = false, summit = SUMMIT.id }: { inPanel?: boolean; summit?: string } = {}) {
  const c = hero(game);
  const progress = hero(game).towers[summit];
  const f = forecastFor(null, undefined, summit);
  const boss = finalOf(summit)?.boss ?? FINAL_BOSS;
  // The Blood Moon's: the same fight, come back whole (blood-final.md).
  const blood = summit === BLOOD_SUMMIT.id;
  // An attempt's depth is the summit's one room plus the share of the boss's health taken.
  const usual = f ? Math.min(1, Math.max(0, f.depth - 1)) : null;
  const out = climbing(game.run);
  const count = FINAL_PHASES.length;
  const best = progress?.attempts ? `Attempt ${progress.attempts} · best ${Math.floor((progress.share ?? 0) * 100)}%` : 'Free to try';
  return (
    <div class={`final-card ${progress?.cleared ? 'won' : ''} ${inPanel ? 'in-panel' : ''}`}>
      <div class="row-between">
        <span
          class="pix16b"
          tabIndex={0}
          {...tipProps(
            boss.name,
            blood
              ? "Its power went up into the moon, and the moon has brought it back down whole, onto the Blood Needle's summit. The same five phases, far stronger. Nothing locks the fight: it is won with power, and a burning Pentagram with its pact is most of what is left to gain. An attempt is free and pays nothing."
              : "The seal is broken at every point, and it has risen to the Needle's summit. One fight, five phases, each a tower's power turned on you. An attempt is free and pays nothing.",
          )}
        >
          {boss.name}
        </span>
        {progress?.cleared ? (
          <span class="fs14 blood-word" tabIndex={0} {...tipProps('The Blood Moon', blood ? 'It has fallen, and nothing of it rose. It can be fought again.' : 'It has fallen, and its power has stained the moon red. It can be fought again, and the rift takes whatever you can spare.')}>
            {blood ? 'Beaten · the Blood Moon wanes' : 'Beaten · the Blood Moon has begun'}
          </span>
        ) : (
          <span class="soft fs14">{best}</span>
        )}
      </div>
      {/* The five phases as the fight's own bar draws them, emptied as far as a usual attempt gets; a phase answered is marked. */}
      <div class="boss-bar">
        {FINAL_PHASES.map((p, i) => {
          const held = hasKeystone(c, i + 1);
          const left = usual === null ? 1 : Math.min(1, Math.max(0, 1 - (usual * count - i)));
          return (
            <span key={p.id} class={`boss-seg ${held ? 'held' : ''}`} {...tipProps(`Phase ${i + 1}: ${p.name}`, `${p.text} Drawn through ${TOWERS[p.tower].name}. ${held ? `You hold its answer, ${PERKS[p.keystone].name}.` : `Answered by ${PERKS[p.keystone].name}, a keystone of the Hunt.`}`)}>
              <i class="boss-fill" style={css({ transform: `scaleX(${left})` })} />
              <b>
                <Sprite name={phaseIcon(i + 1)} size={16} label={held ? 'answered' : undefined} />
                {p.name.replace(/^The /, '')}
              </b>
            </span>
          );
        })}
      </div>
      <div class="row-between">
        {/* The win share is in the tip, not on the card: "100% win" before an attempt took the fight's suspense (round 3, B7). */}
        <span
          class="soft fs14"
          tabIndex={0}
          {...tipProps(
            'Forecast',
            `From many simulated attempts with the climber as it is now. The bar above is emptied as far as a usual attempt gets.${f ? ` ${Math.round((f.clears / f.climbs) * 100)}% of them won.` : ''}`,
          )}
        >
          {f && usual !== null ? (usual >= 1 ? 'A usual attempt ends it' : usual < 0.01 ? 'A usual attempt barely marks it' : `A usual attempt takes ${Math.floor(usual * 100)}%`) : 'Working out your chances…'}
        </span>
        {/* In the panel during an attempt there is nothing to start. */}
        {!inPanel && (
          <span class="final-acts">
            {/* The moon's rising, to see again once it has been won. */}
            {!blood && progress?.cleared && (
              <button type="button" class="btn small" data-track="bloodmoon-again" onClick={playBloodMoon} {...tipProps('The Blood Moon rises', 'Watch the moon turn red again.')}>
                Replay
              </button>
            )}
            {/* Once the last boss has fallen: the record of the climb, and the act's ending to play again (blood-moon.md, B22). They stood on a card of their own, which lay over this one. */}
            {summit === LAST_SUMMIT.id && progress?.cleared && (
              <>
                <button type="button" class="btn small" data-track="ending-record" onClick={() => playEnding(true, true)} {...tipProps('The record', 'The climb in figures: its time, its power and its deeds.')}>
                  Record
                </button>
                <button type="button" class="btn small" data-track="ending-again" onClick={() => playEnding(true)} {...tipProps('The Blood Moon wanes', 'Watch the ending again. Every tower stays open, and everything you have earned is yours.')}>
                  Ending
                </button>
              </>
            )}
            <button type="button" class="btn primary small" data-track={blood ? 'attempt-reborn' : 'attempt-final'} onClick={() => attemptBoss(summit)} {...(out ? tipProps(boss.name, 'Your climb underway ends where it stands, as a retreat: the floor reward is paid.') : {})}>
              {progress?.attempts ? 'Attempt again' : 'Attempt'}
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

/** The tip on a tower the climber has cleared: what its kills pay now (`towerPay`, balance B8, round 3 B1). */
function behindTip(id: string) {
  const pay = towerPay(hero(game), id);
  if (!pay.behind) return {};
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  // At its top floor; lower floors lie further under the climber's frontier and pay less (`payAt`).
  const top = payAt(pay, floorDepth(TOWERS[id], TOWERS[id].floors.length));
  return tipProps('Left behind', `You have cleared it, so at its top its kills and floor rewards pay ${pct(top.xp / TOWER_TUNE[id].xp)} of the experience and ${pct(top.gold / TOWER_TUNE[id].gold)} of the gold they did, and less the further you climb past it: the next tower pays better. Its materials, rares, boss drops and trophies drop as before.`);
}

export function TowerSelect() {
  useLayoutEffect(() => {
    loadTowerSelectionGraphics();
    return onGraphicsChange(loadTowerSelectionGraphics);
  }, []);
  const c = hero(game);
  const out = climbing(game.run);
  const where = game.run?.towerId ?? hero(game).towerId;
  // The newest tower open to the climber: the way on.
  const newest = [...TOWER_ORDER].reverse().find((id) => towerOpen(game, id));
  // Once a second set is open (the Blood Moon has risen) the screen shows one set at a time, counted from 1: the
  // newest until the climber has entered it, then the one the climber stands in (docs/specs/blood-moon.md, B14).
  const open = TOWER_SETS.filter((s) => towerOpen(game, s.towers[0])).length;
  const set = Math.min(open, ui.towersSet ?? (c.towers[TOWER_SETS[open - 1].towers[0]].best === 0 ? open : setOf(where) + 1));
  const shown = TOWER_SETS[set - 1].towers;
  // Escape goes back, as it closes the windows; the settings window, when it is open over this screen, closes first.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !ui.settingsOpen && !ui.notice && back();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div class="screen towers">
      {/* The way back is the dock's Climb tab (and Escape); this corner leads to what the Codex knows of the towers. */}
      <button type="button" class="btn small corner-back" data-track="towers-lore" onClick={openLore}>
        <Sprite name="folio" size={16} /> Lore
      </button>
      <div class="towers-body">
        <div class="towers-ground" />
        <div class="towers-inner">
          <div class="stars twinkle" />
          <div class="moon small-moon" />
          <div class="hills wide" />

          <div class="title-block left">
            <h1>Towers</h1>
            <div>
              {c.name} the {CLASSES[c.classId].name}, level {c.level}
            </div>
          </div>
          {/* Farm the tower the climber stands at, or progress by itself: reachable here at any time (the gate's rest is short). */}
          <OnwardSwitch />

          {/* Once the final boss has fallen, the five towers again under the Blood Moon, and a switch between the sets. */}
          {open > 1 && (
            <div class="t-sets" role="tablist">
              {TOWER_SETS.slice(0, open).map((s, i) => (
                <button type="button" role="tab" aria-selected={set === i + 1} class={`btn small ${set === i + 1 ? 'on' : ''} ${s.style ?? ''}`} data-track={`towers-set-${i + 1}`} onClick={() => look(() => (ui.towersSet = i + 1))} key={s.id}>
                  {s.name} {TOWERS[s.towers[0]].numeral}–{TOWERS[s.towers.at(-1)!].numeral}
                </button>
              ))}
            </div>
          )}
          {SUMMITS.filter((s) => towerOpen(game, s.id) && shown.includes(s.requires!)).map((s) => (
            <FinalCard key={s.id} summit={s.id} />
          ))}

          <div class="t-row">
            {shown.map((id) => {
              const tower = TOWERS[id];
              const progress = hero(game).towers[id];
              const Shape = SHAPES[tower.theme];
              if (tower.moon && !bloodTowersCovered()) installMoonShapes();
              return <Shape key={id} open={towerOpen(game, id)} best={progress.cleared ? tower.floors.length : Math.max(0, progress.best)} moon={!!tower.moon} />;
            })}
          </div>

          <div class="t-plates">
            {shown.map((id) => {
              const tower = TOWERS[id];
              const progress = hero(game).towers[id];
              const count = tower.floors.length;
              const open = towerOpen(game, id);
              const here = game.run?.towerId === id;
              return (
                <div class={`t-plate ${here ? 'open' : ''}`} key={id}>
                  <div class={`eyebrow ${here ? 'amber' : ''}`}>
                    Tower {tower.numeral}
                    {here ? ' · here' : ''}
                  </div>
                  <div class={`pix16b ${open ? '' : 'soft'}`}>{tower.name}</div>
                  <div class="muted fs14" {...(tower.rule || moonIntro(id) ? tipProps(tower.rule ? TOWER_RULES[tower.rule].name : 'Under the Blood Moon', [tower.rule && ruleText(tower.rule, hero(game).classId), moonIntro(id) && `${moonIntro(id)!.line} ${moonIntro(id)!.tip}`].filter(Boolean).join('\n\n')) : {})}>
                    {tower.rule ? `Rule: ${TOWER_RULES[tower.rule].name}${moonIntro(id) ? ' · packs' : ''}` : moonIntro(id) ? 'Packs and moon moves' : 'No tower rule'}
                  </div>
                  {open ? (
                    <>
                      <div class="row10 center">
                        <Bar value={progress.cleared ? count : progress.best} max={count} color="#ffb84a" class="thin grow" />
                        <span class="soft fs14" {...behindTip(id)}>
                          {progress.cleared ? 'Cleared' : progress.best ? `Best ${progress.best} / ${count}` : `${count} floors`}
                        </span>
                      </div>
                      {here ? (
                        // One way back is enough: the corner's (ux T14c).
                        <div class="t-here">You are here</div>
                      ) : out && ui.confirmTravel === id && !ui.confirmFrom ? (
                        <LeaveAsk towerId={id} track="travel" />
                      ) : (
                        // Named for the way it goes, and only the newest open tower is the bright one (playtest
                        // round 3: two alike "Travel here" buttons sent a climber back to Tower I).
                        <button type="button" class={`btn ${id === newest ? 'primary' : ''}`} data-track="travel" onClick={() => travel(id)} {...tipProps(`${TOWER_ORDER.indexOf(id) < TOWER_ORDER.indexOf(where) ? 'Go back' : 'Go on'} to ${tower.name}`, out ? 'Your climb underway ends where it stands, as a retreat: the floor reward is paid.' : `You stand at its gate${TOWER_ORDER.indexOf(id) < TOWER_ORDER.indexOf(where) ? '; a tower left behind pays less' : ''}.`)}>
                          {TOWER_ORDER.indexOf(id) < TOWER_ORDER.indexOf(where) ? 'Go back' : 'Go on'} to {tower.numeral}
                        </button>
                      )}
                    </>
                  ) : (
                    towerOpen(game, tower.requires!) ? <div class="muted fs15">Clear {TOWERS[tower.requires!].name} first</div> : null
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
