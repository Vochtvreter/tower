import { CLASSES, CROOKED_SPIRE, LOCKED_TOWERS, floorExtent } from '../game/data';
import { hero } from '../game/sim';
import { enterTower, game, go } from '../store';
import { Hud } from './common';
import { Sprite } from './sprites';
import { css } from './css';

function Lock({ top = '50%' }: { top?: string }) {
  return (
    <div class="lock-badge" style={css({ top })}>
      <Sprite name="lock" size={36} />
    </div>
  );
}

function CrookedSpire({ best }: { best: number }) {
  const tower = CROOKED_SPIRE;
  const count = tower.floors.length;
  return (
    <div class="t-shape" role="img" aria-label="The Crooked Spire: a teetering stack of offset floors under a red roof">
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
                    <div style={css({ width: 16, background: '#c9414a' })} />
                    <div style={css({ width: 44, background: '#a8323a' })} />
                    <div style={css({ width: 76, background: '#c9414a' })} />
                    <div style={css({ width: 112, background: '#8a2832' })} />
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}

function TwinFangs() {
  const cells: [string, string, boolean?][] = [
    ['2/3', '1/3'], ['1/4', '3/7'], ['2/4', '7/8'], ['1/4', '8/13'],
    ['7/8', '2/4'], ['6/9', '4/7'], ['6/8', '7/8'], ['6/9', '8/13'],
    ['4/6', '5/6', true], ['4/6', '10/11', true], ['1/9', '13/14'],
  ];
  return (
    <div class="t-shape" role="img" aria-label="The Twin Fangs: two thin spires joined by bridges, locked">
      <div class="outline t-grid" style={css({ gridTemplateColumns: 'repeat(8,24px)', gridTemplateRows: 'repeat(13,28px)' })}>
        {cells.map(([col, row, bridge], i) => (
          <div key={i} class="sil" style={css({ gridColumn: col, gridRow: row, ...(bridge ? { alignSelf: 'center', height: 12 } : {}) })} />
        ))}
      </div>
      <Lock />
    </div>
  );
}

function DrownedBeacon() {
  return (
    <div class="t-shape" role="img" aria-label="The Drowned Beacon: a lighthouse half under water, locked">
      <div class="outline t-grid" style={css({ gridTemplateColumns: 'repeat(8,24px)', gridTemplateRows: 'repeat(13,28px)' })}>
        <div class="sil" style={css({ gridColumn: '4/6', gridRow: '1/2' })} />
        <div class="lantern twinkle" style={css({ gridColumn: '3/7', gridRow: '2/4' })} />
        <div class="sil" style={css({ gridColumn: '2/8', gridRow: '4/5' })} />
        <div class="sil" style={css({ gridColumn: '3/7', gridRow: '5/9' })} />
        <div class="sil" style={css({ gridColumn: '2/8', gridRow: '9/14' })} />
      </div>
      <div class="water" />
      <Lock />
    </div>
  );
}

function HangingZiggurat() {
  return (
    <div class="t-shape" role="img" aria-label="The Hanging Ziggurat: an upside-down pyramid hung from chains, locked">
      <div class="outline t-grid" style={css({ gridTemplateColumns: 'repeat(9,24px)', gridTemplateRows: 'repeat(14,28px)' })}>
        <div class="chain" style={css({ gridColumn: '2/3', gridRow: '1/4' })} />
        <div class="chain" style={css({ gridColumn: '8/9', gridRow: '1/4' })} />
        <div class="sil" style={css({ gridColumn: '1/10', gridRow: '4/6' })} />
        <div class="sil" style={css({ gridColumn: '2/9', gridRow: '6/8' })} />
        <div class="sil" style={css({ gridColumn: '3/8', gridRow: '8/10' })} />
        <div class="sil" style={css({ gridColumn: '4/7', gridRow: '10/12' })} />
        <div class="sil" style={css({ gridColumn: '5/6', gridRow: '12/13' })} />
      </div>
      <div class="float-shadow" />
      <Lock top="46%" />
    </div>
  );
}

export function TowerSelect() {
  const progress = game.save.towers.crooked;
  const count = CROOKED_SPIRE.floors.length;
  const c = hero(game);
  const climbing = game.run && game.run.phase !== 'dead' && game.run.phase !== 'victory';
  return (
    <div class="screen towers">
      <Hud title="Choose a tower">
        <button type="button" class="btn small" onClick={() => go('build')}>Build</button>
        <button type="button" class="btn small" onClick={() => go('class')}>Class</button>
      </Hud>
      <div class="towers-body">
        <div class="stars twinkle" />
        <div class="moon small-moon">
          <div style={css({ width: 32 })} /><div style={css({ width: 48 })} /><div style={css({ width: 64 })} /><div style={css({ width: 64 })} />
          <div style={css({ width: 64 })} /><div style={css({ width: 64 })} /><div style={css({ width: 48 })} /><div style={css({ width: 32 })} />
        </div>
        <div class="hills wide" />
        <div class="towers-ground" />

        <div class="title-block left">
          <h1>Choose a tower</h1>
          <div>
            {c.name} the {CLASSES[c.classId].name}, level {c.level}. Clear a tower to open the next one.
          </div>
        </div>

        <div class="t-row">
          <CrookedSpire best={progress.cleared ? count : Math.max(0, progress.best)} />
          <TwinFangs />
          <DrownedBeacon />
          <HangingZiggurat />
        </div>

        <div class="t-plates">
          <div class="t-plate open">
            <div class="eyebrow amber">Tower {CROOKED_SPIRE.numeral}</div>
            <div class="pix16b">{CROOKED_SPIRE.name}</div>
            <div class="row10 center">
              <div class="bar thin grow" aria-hidden="true">
                <div class="bar-fill" style={css({ width: `${(progress.best / count) * 100}%`, background: '#ffb84a' })} />
              </div>
              <span class="soft fs14">{progress.cleared ? 'Cleared' : progress.best ? `Best ${progress.best} / ${count}` : `${count} floors`}</span>
            </div>
            <button type="button" class="btn primary" onClick={enterTower}>
              {climbing ? 'Return to the climb' : 'Enter tower'}
            </button>
          </div>
          {LOCKED_TOWERS.map((t, i) => (
            <div class="t-plate" key={t.id}>
              <div class="eyebrow">Tower {t.numeral}</div>
              <div class="pix16b soft">{t.name}</div>
              <div class="muted fs15">
                {i === 0 && progress.cleared ? 'Unlocked, but not in this build yet.' : `Locked. Clear ${t.needs} to open it.`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
