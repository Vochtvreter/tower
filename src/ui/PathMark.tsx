/**
 * The mark the Upgrades window puts beside the next step of the path the
 * player follows from meditation (docs/specs/meditation-path.md), and
 * nothing when there is no path, it is done, or the climber left it.
 */

import { useLayoutEffect, useRef } from 'preact/hooks';
import { STAT_INFO } from '../game/data';
import { hero, upgradeKey, upgradeName } from '../game/sim';
import type { Upgrade } from '../game/sim';
import { nextOnPath } from '../meditating';
import { buildKey } from '../game/forecast';
import { game, tipProps, ui } from '../store';

/** The path's next step, if it passes `match`. */
export function nextOnPathIs(match: (up: Upgrade) => boolean): Upgrade | null {
  const next = nextOnPath();
  return next && match(next) ? next : null;
}

/** What meditation's Show opened the window on, while its page is shown and nothing has been bought since. */
function shownMark(): Upgrade | null {
  const m = ui.upgrades?.mark;
  if (!m || ui.upgrades!.page !== m.page) return null;
  return buildKey(hero(game), game.run?.towerId ?? hero(game).towerId, null, false) === m.key ? m.up : null;
}

/** Whether `up`'s row is the one `n` names (a level whatever its point; a line's row for the piece's ranks that take it). */
const names = (n: Upgrade, up: Upgrade) => (n.kind === up.kind && (n.kind === 'level' || upgradeKey(n) === upgradeKey(up))) || (up.kind === 'rank' && n.kind === 'ranks' && (n.lines[up.line] ?? 0) > 0);

/** "Next on your path" beside `up`'s buy button, when it is the path's next step (a level whatever its point). */
export function PathMark({ up, small = false }: { up: Upgrade; small?: boolean }) {
  // Show opens the window on this one: on a phone a page's lower rows start out of sight, so it is brought into sight,
  // once (`met`), with its row round it (`scroll-margin` in the stylesheet).
  const spot = useRef<HTMLSpanElement>(null);
  const asked = shownMark();
  const here = !small && !!asked && names(asked, up);
  useLayoutEffect(() => {
    const m = ui.upgrades?.mark;
    if (!here || !m || m.met) return;
    m.met = true;
    spot.current?.scrollIntoView({ block: 'nearest' });
  }, [here]);
  // A line's row is marked too when the step is the piece's ranks together and takes one of this line's.
  const next = nextOnPathIs((n) => names(n, up));
  if (!next) {
    const shown = shownMark();
    if (!shown || !names(shown, up)) return null;
    return (
      <span ref={spot} class={`upg-path ${small ? 'small' : ''}`} {...tipProps('Shown by meditation', 'The upgrade meditation showed you. The mark goes once something is bought or the page changes.')}>
        {small ? '⤳' : '⤳ Here'}
      </span>
    );
  }
  const point = next.kind === 'level' && next.point ? ` Put its point in ${STAT_INFO[next.point].name}.` : '';
  return (
    <span ref={spot} class={`upg-path ${small ? 'small' : ''}`} {...tipProps('Next on your path', `The next step of the path meditation laid out for you.${point} Meditate's Path view shows the rest.`)}>
      {small ? '⤳' : '⤳ Next'}
    </span>
  );
}

/** The mark beside Train, while the path's next step is a skill rank or alteration that takes more training first. */
export function TrainMark() {
  const next = nextOnPathIs((n) => n.kind === 'skill' || n.kind === 'alter');
  const named = next && upgradeName(next, hero(game));
  if (!named || named.trains === 0) return null;
  return (
    <span class="upg-path" {...tipProps('Next on your path', `The next step of your path is ${named.name}, which takes ${named.trains === 1 ? 'one more training' : `${named.trains} more trainings`} first.`)}>
      ⤳ Next
    </span>
  );
}
