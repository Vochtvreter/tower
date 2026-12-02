import { SKILLS, SKILL_POINT_EVERY, TREE_GATE, classTree, maxRank, rankCost, skillSlots } from '../game/data';
import type { TreeNode } from '../game/data';
import { buyRank, hero, nodeOpen, parentReady, rankProblem, resetTree, skillText, toggleSkill, treeSpent, unspentSkillPoints } from '../game/sim';
import type { Character } from '../game/types';
import { act, game, tipProps, toast, ui } from '../store';
import { fmt } from './common';
import { css } from './css';
import { Sprite } from './sprites';

/*
 * The skill tree. Each class has one tree, drawn growing upward from its
 * trunk: every node sits above the node it grows out of, and a node with two
 * children forks. Minor upgrades are bought rank by rank with XP; new skills
 * are unlocked with a skill point.
 */

/** Something in the tree that can be bought right now. Shown as a badge on the tab. */
export function treeReady(c: Character): boolean {
  return classTree(c.classId).some((node) => !rankProblem(c, node.id));
}

/** The climber as they would be with one more rank in a node, to show what it changes. */
function withRank(c: Character, node: TreeNode): Character {
  return { ...c, tree: { ...c.tree, [node.id]: (c.tree[node.id] ?? 0) + 1 } };
}

type NodeState = 'owned' | 'ready' | 'open' | 'locked';

function nodeState(c: Character, node: TreeNode): NodeState {
  const rank = c.tree[node.id] ?? 0;
  if (rank >= maxRank(node)) return 'owned';
  if (!rankProblem(c, node.id)) return 'ready';
  return nodeOpen(c, node) ? 'open' : 'locked';
}

/** Where a node is drawn: its column (in leaf widths, from the left) and its height above the trunk. */
interface Spot {
  x: number;
  depth: number;
}

/**
 * Lay a tree out: leaves side by side in the order they are listed, and every
 * other node centred over its children, so forks spread out evenly.
 */
function layoutTree(nodes: TreeNode[]): { spots: Record<string, Spot>; columns: number; rows: number } {
  const spots: Record<string, Spot> = {};
  let leaves = 0;
  let rows = 0;
  const place = (node: TreeNode, depth: number): number => {
    rows = Math.max(rows, depth + 1);
    const xs = nodes.filter((n) => n.parent === node.id).map((child) => place(child, depth + 1));
    const x = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : leaves++;
    spots[node.id] = { x, depth };
    return x;
  };
  for (const trunk of nodes.filter((n) => !n.parent)) place(trunk, 0);
  return { spots, columns: Math.max(1, leaves), rows };
}

function NodeTile({ node, height, place }: { node: TreeNode; height: number; place: Record<string, string | number> }) {
  const c = hero(game);
  const rank = c.tree[node.id] ?? 0;
  const state = nodeState(c, node);
  const selected = ui.selectedNode === node.id;
  const inUse = node.kind === 'skill' && c.skills.includes(node.id);
  const label = node.kind === 'minor' ? `${node.name}, rank ${rank} of ${maxRank(node)}` : `${node.name}, ${rank > 0 ? (inUse ? 'in use' : 'unlocked') : 'not unlocked'}`;
  return (
    <button
      type="button"
      class={`tnode ${node.kind} ${state} ${selected ? 'selected' : ''} ${inUse ? 'in-use' : ''}`}
      style={css({ height, ...place })}
      aria-pressed={selected}
      aria-label={label}
      onClick={() =>
        act(() => {
          ui.selectedNode = node.id;
          ui.confirmTreeReset = false;
        })
      }
    >
      <span class="tnode-icon">
        <Sprite name={node.skill} size={height >= NODE_H + 16 ? 36 : 24} />
        {node.kind === 'minor' ? <span class="tnode-up">+</span> : rank > 0 ? null : <span class="tnode-cost">1</span>}
      </span>
      <span class="tnode-name">{node.name}</span>
      {node.kind === 'minor' && (
        <span class="tnode-pips" aria-hidden="true">
          {Array.from({ length: maxRank(node) }, (_, i) => (
            <i key={i} class={i < rank ? 'on' : i < TREE_GATE ? 'gate' : ''} />
          ))}
        </span>
      )}
    </button>
  );
}

function NodeDetail({ node }: { node: TreeNode }) {
  const c = hero(game);
  const rank = c.tree[node.id] ?? 0;
  const max = maxRank(node);
  const problem = rankProblem(c, node.id);
  const skill = SKILLS[node.skill];
  const owned = rank >= max;

  if (node.kind === 'skill') {
    const on = c.skills.includes(node.id);
    return (
      <div class="tdetail">
        <div class="row-between baseline">
          <span class="pix14 amber">{node.name}</span>
          <span class="muted fs14">New {skill.kind === 'passive' ? 'passive skill' : 'skill'}</span>
        </div>
        <div class="soft">{rank > 0 ? skillText(c, node.id) : skill.desc}</div>
        <div class="tdetail-foot">
          {rank > 0 ? (
            <>
              <span class="muted fs14">
                {on
                  ? `In a skill slot (${c.skills.length} of ${skillSlots(c.level)} used).`
                  : c.skills.length >= skillSlots(c.level)
                    ? 'Unlocked. Every skill slot is in use: switch a skill off in the Build tab to make room.'
                    : 'Unlocked. Put it in a slot to use it.'}
              </span>
              <button
                type="button"
                class={`btn small ${on ? '' : 'primary'}`}
                onClick={() =>
                  act(() => {
                    if (!toggleSkill(game, node.id)) toast('All skill slots are in use. Switch one off first.', 'bad');
                  })
                }
              >
                {on ? 'Stop using' : 'Use'}
              </button>
            </>
          ) : (
            <>
              <span class="muted fs14">{problem ?? 'Unlocking it spends a skill point.'}</span>
              <button type="button" class="btn small primary" disabled={!!problem} onClick={() => act(() => buyRank(game, node.id) && toast(`${node.name} unlocked.`))}>
                Unlock · 1 point
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const cost = rankCost(node, rank);
  return (
    <div class="tdetail">
      <div class="row-between baseline">
        <span class="pix14 amber">{node.name}</span>
        <span class="muted fs14">
          Upgrades {skill.name} · rank {rank} of {max}
        </span>
      </div>
      <div class="soft">Each rank: {node.desc}</div>
      <div class="tdetail-now fs14">
        {rank > 0 && <div>Now: {skillText(c, node.skill)}</div>}
        {!owned && <div class="next">{rank > 0 ? 'Next rank' : 'Rank 1'}: {skillText(withRank(c, node), node.skill)}</div>}
      </div>
      <div class="tdetail-foot">
        <span class="muted fs14">{owned ? 'Fully upgraded.' : problem ?? (rank + 1 === TREE_GATE ? 'This rank opens what grows out of it.' : 'Spends XP from the pool above. Your level stays.')}</span>
        {!owned && (
          <button type="button" class="btn small primary" disabled={!!problem} onClick={() => act(() => buyRank(game, node.id))}>
            Rank {rank + 1} · {fmt(cost)} XP
          </button>
        )}
      </div>
    </div>
  );
}

/** Height of a node, and the gap between two rows, in the smallest layout. A taller panel makes the nodes roomier, up to NODE_GROW. */
const NODE_H = 50;
const ROW_GAP = 12;
const NODE_GROW = 30;

export function TreeTab({ spare }: { spare: number }) {
  const c = hero(game);
  const nodes = classTree(c.classId);
  const points = unspentSkillPoints(c);
  const selected = nodes.find((n) => n.id === ui.selectedNode) ?? nodes.find((n) => nodeState(c, n) === 'ready') ?? nodes[0];
  const spent = treeSpent(c);
  const nextPoint = (Math.floor(c.level / SKILL_POINT_EVERY) + 1) * SKILL_POINT_EVERY;
  const { spots, columns, rows } = layoutTree(nodes);
  const nodeH = NODE_H + Math.max(0, Math.min(NODE_GROW, Math.floor(spare / rows)));
  const height = rows * nodeH + (rows - 1) * ROW_GAP;
  // Node centres across the tree in percent, and heights from its top in pixels.
  const across = (id: string) => ((spots[id].x + 0.5) / columns) * 100;
  const bottomOf = (id: string) => height - spots[id].depth * (nodeH + ROW_GAP);
  // The counters sit in the top left when the top row leaves that corner free, and above the tree otherwise.
  const cornerFree = nodes.every((n) => spots[n.id].depth < rows - 1 || spots[n.id].x >= columns / 2);
  const links = nodes.filter((n) => n.parent).sort((a, b) => Number(parentReady(c, a)) - Number(parentReady(c, b)));

  const counters = (
    <div class={`tree-head ${cornerFree ? 'corner' : ''}`}>
      <span
        class={`tree-cur ${points > 0 ? 'hot' : ''}`}
        tabIndex={0}
        {...tipProps('Skill points', `One every ${SKILL_POINT_EVERY} levels. Each unlocks a new skill in the tree. The next comes at level ${nextPoint}.`)}
      >
        <Sprite name="star" size={16} />
        {points} skill {points === 1 ? 'point' : 'points'}
      </span>
      <span class="tree-cur" tabIndex={0} {...tipProps('XP to spend', 'Every XP you earn also lands here, to buy ranks of minor upgrades. Spending it never costs you a level.')}>
        <Sprite name="regen" size={16} />
        {fmt(Math.floor(c.treeXp))} XP
      </span>
    </div>
  );

  return (
    <div class="tab-body tree-tab">
      {!cornerFree && counters}
      <div class="tree" role="group" aria-label="Skill tree">
        <div class="tree-grow" style={css({ height })}>
          <svg class="tree-links" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
            {links.map((node) => {
              const parent = node.parent!;
              const top = bottomOf(parent) - nodeH;
              const bottom = bottomOf(node.id);
              const mid = Math.round((top + bottom) / 2);
              return <path key={node.id} class={parentReady(c, node) ? 'lit' : ''} d={`M${across(parent)} ${top}V${mid}H${across(node.id)}V${bottom}`} />;
            })}
          </svg>
          {nodes.map((node) => (
            <NodeTile
              key={node.id}
              node={node}
              height={nodeH}
              place={{ left: `${across(node.id)}%`, top: bottomOf(node.id) - nodeH, width: `calc(${100 / columns}% - 8px)` }}
            />
          ))}
          {cornerFree && counters}
          <button
            type="button"
            class="btn small tree-reset"
            disabled={Object.keys(c.tree).length === 0}
            onClick={() => act(() => { ui.confirmTreeReset = true; })}
            {...tipProps('Reset the tree', 'Take back every rank and skill for a full refund of XP and skill points, to spend them another way.')}
          >
            Reset
          </button>
        </div>
      </div>
      {ui.confirmTreeReset ? (
        <div class="tree-confirm">
          <span>Refund {fmt(spent)} XP and every skill point, and take the tree's skills out of their slots?</span>
          <button type="button" class="btn small danger" onClick={() => act(() => { resetTree(game); ui.confirmTreeReset = false; toast('Skill tree reset. Everything was refunded.'); })}>
            Reset
          </button>
          <button type="button" class="btn small" onClick={() => act(() => { ui.confirmTreeReset = false; })}>
            Keep
          </button>
        </div>
      ) : (
        <NodeDetail node={selected} />
      )}
    </div>
  );
}
