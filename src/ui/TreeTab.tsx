import { SKILLS, SKILL_POINT_EVERY, TREE_BRANCHES, TREE_GATE, classTree, maxRank, rankCost, skillSlots } from '../game/data';
import type { TreeNode } from '../game/data';
import { buyRank, hero, nodeOpen, rankProblem, resetTree, skillText, toggleSkill, treeSpent, unspentSkillPoints } from '../game/sim';
import type { Character } from '../game/types';
import { act, game, tipProps, toast, ui } from '../store';
import { fmt } from './common';
import { css } from './css';
import { Sprite } from './sprites';

/*
 * The skill tree. Each class has three branches, read top to bottom: a minor
 * upgrade for a skill the class already has, the new skill it leads to, a
 * second minor upgrade, and a last new skill. Minor upgrades are bought rank
 * by rank with XP; new skills are unlocked with a skill point.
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

/** Whether the line from a node's prerequisite down to it is lit. */
function linkLit(c: Character, node: TreeNode): boolean {
  const req = node.requires;
  return 'node' in req && (c.tree[req.node] ?? 0) >= req.rank;
}

function NodeTile({ node, height }: { node: TreeNode; height: number }) {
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
      style={css({ height })}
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
        <span class="muted fs14">{owned ? 'Fully upgraded.' : problem ?? (rank + 1 === TREE_GATE ? 'This rank opens the next node in the branch.' : 'Spends XP from the pool above. Your level stays.')}</span>
        {!owned && (
          <button type="button" class="btn small primary" disabled={!!problem} onClick={() => act(() => buyRank(game, node.id))}>
            Rank {rank + 1} · {fmt(cost)} XP
          </button>
        )}
      </div>
    </div>
  );
}

/** Height of a node in the smallest layout. A taller panel makes the nodes roomier, up to NODE_GROW. */
const NODE_H = 56;
const NODE_GROW = 36;

export function TreeTab({ spare }: { spare: number }) {
  const c = hero(game);
  const nodes = classTree(c.classId);
  const points = unspentSkillPoints(c);
  const branches = TREE_BRANCHES[c.classId];
  const selected = nodes.find((n) => n.id === ui.selectedNode) ?? nodes.find((n) => nodeState(c, n) === 'ready') ?? nodes[0];
  const spent = treeSpent(c);
  const nextPoint = (Math.floor(c.level / SKILL_POINT_EVERY) + 1) * SKILL_POINT_EVERY;
  const nodeH = NODE_H + Math.max(0, Math.min(NODE_GROW, Math.floor(spare / 4)));
  return (
    <div class="tab-body tree-tab">
      <div class="tree-head">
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
          {fmt(Math.floor(c.treeXp))} XP to spend
        </span>
        <button
          type="button"
          class="btn small"
          disabled={Object.keys(c.tree).length === 0}
          onClick={() => act(() => { ui.confirmTreeReset = true; })}
          {...tipProps('Reset the tree', 'Take back every rank and skill for a full refund of XP and skill points, to spend them another way.')}
        >
          Reset
        </button>
      </div>
      {ui.confirmTreeReset && (
        <div class="tree-confirm">
          <span>Refund {fmt(spent)} XP and every skill point, and take the tree's skills out of their slots?</span>
          <button type="button" class="btn small danger" onClick={() => act(() => { resetTree(game); ui.confirmTreeReset = false; toast('Skill tree reset. Everything was refunded.'); })}>
            Reset
          </button>
          <button type="button" class="btn small" onClick={() => act(() => { ui.confirmTreeReset = false; })}>
            Keep
          </button>
        </div>
      )}
      <div class="tree" role="group" aria-label="Skill tree">
        {branches.map((name, b) => (
          <div class="tree-col" key={name}>
            <h2>{name}</h2>
            {nodes
              .filter((n) => n.branch === b)
              .sort((x, y) => x.row - y.row)
              .map((node) => (
                <div class="tree-cell" key={node.id}>
                  {node.row > 0 && <i class={`tlink ${linkLit(c, node) ? 'lit' : ''}`} />}
                  <NodeTile node={node} height={nodeH} />
                </div>
              ))}
          </div>
        ))}
      </div>
      <NodeDetail node={selected} />
    </div>
  );
}
