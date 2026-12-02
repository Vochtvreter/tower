import { SKILLS, SKILL_ROWS, rowsOpen } from '../game/data';
import { chooseProblem, chooseSkill, chosenIn, hero, skillText, unchosenRows } from '../game/sim';
import type { Character } from '../game/types';
import { act, game, tipProps, ui } from '../store';
import { css } from './css';
import { Sprite } from './sprites';

/*
 * The skill tree: one row per job, drawn growing up from the class's own skill
 * at the trunk. Each row opens at a level and holds two skills; the climber
 * uses the one chosen and can switch at any time, for free. Clicking a skill
 * chooses it. The card under the tree sets the two skills of a row side by
 * side, so they can be weighed against each other.
 */

/** The row the card under the tree describes: the one picked, else the first waiting for a choice, else the next to open. */
export function shownRow(c: Character): number {
  const rows = SKILL_ROWS[c.classId];
  if (ui.treeRow !== null && ui.treeRow < rows.length) return ui.treeRow;
  const waiting = unchosenRows(c);
  if (waiting.length) return waiting[0];
  return Math.min(rows.length - 1, rowsOpen(c.classId, c.level));
}

/** Show a row in the Tree tab. */
export function focusRow(row: number) {
  ui.tab = 'tree';
  ui.tip = null;
  ui.treeRow = row;
}

function choose(skillId: string, row: number) {
  act(() => {
    ui.treeRow = row;
    chooseSkill(game, skillId);
  });
}

function Node({ id, row, height }: { id: string; row: number; height: number }) {
  const c = hero(game);
  const skill = SKILLS[id];
  const locked = !!chooseProblem(c, id);
  const on = c.skills.includes(id);
  const waiting = !locked && !chosenIn(c, row);
  const state = locked ? 'locked' : on ? 'on' : waiting ? 'waiting' : 'off';
  const label = `${skill.name}: ${locked ? chooseProblem(c, id) : on ? 'in use' : 'click to use'}`;
  return (
    <button
      type="button"
      class={`tnode ${state} ${ui.treeRow === row ? 'focus' : ''}`}
      style={css({ height })}
      aria-pressed={on}
      aria-label={label}
      onClick={() => (locked ? act(() => { ui.treeRow = row; }) : choose(id, row))}
      {...tipProps(skill.name, locked ? `${skillText(c, id)} ${chooseProblem(c, id)}` : skillText(c, id))}
    >
      <Sprite name={id} size={height >= 56 ? 36 : 24} />
      <span class="tnode-name">{skill.name}</span>
    </button>
  );
}

function RowCard({ row }: { row: number }) {
  const c = hero(game);
  const def = SKILL_ROWS[c.classId][row];
  const open = c.level >= def.level;
  const trunk = def.skills.length === 1;
  const note = trunk ? 'Your class’s own skill, always in use.' : !open ? `Opens at level ${def.level}.` : chosenIn(c, row) ? 'Use one of the two. Switch any time, for free.' : 'Choose one of the two to use.';
  return (
    <div class="tdetail">
      <div class="row-between baseline">
        <span class="pix12 amber">
          {trunk ? def.role : `Level ${def.level} · ${def.role}`}
        </span>
        <span class="muted fs14">{note}</span>
      </div>
      <div class={`tchoice ${trunk ? 'single' : ''}`}>
        {def.skills.map((id) => {
          const skill = SKILLS[id];
          const on = c.skills.includes(id);
          return (
            <button key={id} type="button" class={`topt ${on ? 'on' : ''} ${open ? '' : 'locked'}`} disabled={!open || on} onClick={() => choose(id, row)}>
              <span class="row-between baseline">
                <span class="pix12">{skill.name}</span>
                <span class="fs14 topt-tag">{on ? 'In use' : open ? 'Use this' : `Level ${def.level}`}</span>
              </span>
              <span class="topt-desc">{skillText(c, id)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Height of a row of the tree in the smallest layout. A taller panel makes the rows roomier, up to ROW_GROW. */
const ROW_H = 40;
const ROW_GROW = 24;

export function TreeTab({ spare }: { spare: number }) {
  const c = hero(game);
  const rows = SKILL_ROWS[c.classId];
  const open = rowsOpen(c.classId, c.level);
  const shown = shownRow(c);
  const rowH = ROW_H + Math.max(0, Math.min(ROW_GROW, Math.floor(spare / rows.length)));
  // Drawn top down: the highest row first, the trunk at the bottom.
  const order = rows.map((_, i) => i).reverse();
  return (
    <div class="tab-body tree-tab">
      <div class="tree" role="group" aria-label="Skill tree">
        <div class="tree-trunk" style={css({ height: `${(100 * (open - 0.5)) / rows.length}%` })} />
        {order.map((i) => {
          const def = rows[i];
          const isOpen = c.level >= def.level;
          const chosen = chosenIn(c, i);
          if (def.skills.length === 1) {
            return (
              <div key={i} class="trow trunk" style={css({ height: rowH })}>
                <span />
                <Node id={def.skills[0]} row={i} height={rowH} />
                <span />
              </div>
            );
          }
          const [left, right] = def.skills;
          return (
            <div key={i} class={`trow ${isOpen ? 'open' : ''} ${shown === i ? 'shown' : ''}`} style={css({ height: rowH })}>
              <i class={`tbranch left ${chosen === left ? 'lit' : ''}`} />
              <i class={`tbranch right ${chosen === right ? 'lit' : ''}`} />
              <Node id={left} row={i} height={rowH} />
              <button type="button" class={`tlevel ${isOpen ? 'open' : ''} ${isOpen && !chosen ? 'waiting' : ''}`} onClick={() => act(() => { ui.treeRow = i; })} aria-label={`Level ${def.level}: ${def.role}`}>
                {def.level}
              </button>
              <Node id={right} row={i} height={rowH} />
            </div>
          );
        })}
      </div>
      <RowCard row={shown} />
    </div>
  );
}
