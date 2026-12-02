import { describe, expect, it } from 'vitest';
import { MINOR_COSTS, SKILLS, TREE, TREE_GATE, classTree, skillPointsAt } from './data';
import { buildKey } from './forecast';
import {
  beginClimb,
  buildProblem,
  buyRank,
  chooseClass,
  enterTower,
  hero,
  heroStats,
  migrateSave,
  newGame,
  rankProblem,
  resetTree,
  skillChoices,
  skillCooldown,
  skillKnown,
  skillNumbers,
  skillText,
  step,
  toggleSkill,
  unspentSkillPoints,
  xpEarned,
} from './sim';
import type { ClassId, Game } from './types';

function atGate(classId: ClassId = 'knight', seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

/** A climber of a given level with plenty of XP to spend. */
function leveled(classId: ClassId, level: number, treeXp = 1e7): Game {
  const g = atGate(classId);
  const c = hero(g);
  c.level = level;
  c.treeXp = treeXp;
  if (g.run) g.run.hp = heroStats(c).maxHp;
  return g;
}

/** Buy ranks until the node has `rank` of them. */
function rankUp(g: Game, nodeId: string, rank: number) {
  while ((hero(g).tree[nodeId] ?? 0) < rank) expect(buyRank(g, nodeId)).toBe(true);
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 3600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

/** Into the first fight of a climb, with the climber unable to hit unless a test says so. */
function inFight(g: Game) {
  beginClimb(g);
  runUntil(g, (x) => x.run!.phase === 'fight' && !!x.run!.enemy);
  return g.run!;
}

describe('the skill tree', () => {
  it('is one tree for each class: a trunk that forks, with every skill growing out of a minor upgrade', () => {
    for (const classId of ['knight', 'spellwright'] as const) {
      const nodes = classTree(classId);
      expect(nodes).toHaveLength(12);
      const trunk = nodes.filter((n) => n.parent === null);
      expect(trunk).toHaveLength(1);
      expect(trunk[0].kind).toBe('minor');
      // Listed depth first: every node comes after its parent, which is in the same tree.
      nodes.forEach((node, i) => {
        if (node.parent) expect(nodes.findIndex((n) => n.id === node.parent)).toBeLessThan(i);
        expect(SKILLS[node.skill].classId).toBe(classId);
        if (node.kind === 'skill') {
          expect(SKILLS[node.id].tree).toBe(true);
          expect(TREE[node.parent!].kind).toBe('minor');
        }
      });
      // It branches: some nodes have two children, and it fans out to several leaves.
      const children = (id: string) => nodes.filter((n) => n.parent === id).length;
      expect(nodes.filter((n) => children(n.id) >= 2).length).toBeGreaterThanOrEqual(2);
      expect(nodes.filter((n) => children(n.id) === 0).length).toBeGreaterThanOrEqual(4);
    }
  });

  it('gives a skill point every ten levels', () => {
    expect(skillPointsAt(9)).toBe(0);
    expect(skillPointsAt(10)).toBe(1);
    expect(skillPointsAt(29)).toBe(2);
    expect(unspentSkillPoints(hero(leveled('knight', 20)))).toBe(2);
  });

  it('puts every XP earned into the pool to spend as well, without costing a level', () => {
    const g = atGate();
    beginClimb(g);
    runUntil(g, (x) => hero(x).xp > 0);
    const c = hero(g);
    expect(c.treeXp).toBe(xpEarned(c.level, c.xp));
    c.treeXp = 1000;
    const { level, xp } = c;
    expect(buyRank(g, 'honed')).toBe(true);
    expect(c.treeXp).toBe(1000 - MINOR_COSTS[1][0]);
    expect([c.level, c.xp]).toEqual([level, xp]);
  });

  it('sells minor ranks for XP, each dearer than the last, up to five', () => {
    const g = leveled('knight', 5, MINOR_COSTS[1][0] + MINOR_COSTS[1][1] - 1);
    expect(buyRank(g, 'honed')).toBe(true);
    expect(rankProblem(hero(g), 'honed')).toMatch(/Needs .* XP/);
    expect(buyRank(g, 'honed')).toBe(false);
    hero(g).treeXp = 1e7;
    rankUp(g, 'honed', 5);
    expect(rankProblem(hero(g), 'honed')).toBe('Fully upgraded.');
  });

  it('opens a minor upgrade once its parent has three ranks and the skill it improves is known', () => {
    const g = leveled('knight', 4);
    expect(rankProblem(hero(g), 'ironhide')).toMatch(/Honed Edge at rank 3/);
    rankUp(g, 'honed', TREE_GATE);
    expect(rankProblem(hero(g), 'ironhide')).toMatch(/Iron Will, which unlocks at level 5/);
    hero(g).level = 5;
    expect(rankProblem(hero(g), 'ironhide')).toBeNull();
  });

  it('unlocks a new skill with a skill point once the minor above it has three ranks', () => {
    const g = leveled('knight', 10);
    expect(rankProblem(hero(g), 'rend')).toMatch(/Honed Edge at rank 3/);
    rankUp(g, 'honed', TREE_GATE);
    expect(skillKnown(hero(g), 'rend')).toBe(false);
    expect(buyRank(g, 'rend')).toBe(true);
    expect(skillKnown(hero(g), 'rend')).toBe(true);
    expect(unspentSkillPoints(hero(g))).toBe(0);
    // The next skill needs another point, even with its minor ready.
    rankUp(g, 'ironhide', TREE_GATE);
    expect(rankProblem(hero(g), 'laststand')).toMatch(/skill point.*level 20/);
    // Both minors growing out of a skill open once that skill is unlocked.
    expect(rankProblem(hero(g), 'deepcuts')).toBeNull();
    expect(rankProblem(hero(g), 'heavyrim')).toBeNull();
    expect(rankProblem(hero(g), 'deepbreath')).toMatch(/Unlock Last Stand first/);
  });

  it('puts a newly unlocked skill in a free slot, and offers it for slots from then on', () => {
    const g = leveled('knight', 10);
    hero(g).skills = ['cleave'];
    rankUp(g, 'honed', TREE_GATE);
    expect(skillChoices(hero(g))).not.toContain('rend');
    buyRank(g, 'rend');
    expect(hero(g).skills).toEqual(['cleave', 'rend']);
    expect(skillChoices(hero(g))).toContain('rend');
    expect(toggleSkill(g, 'rend')).toBe(true);
    expect(toggleSkill(g, 'rend')).toBe(true);
    expect(hero(g).skills).toContain('rend');
  });

  it('will not slot or plan a tree skill that is not unlocked', () => {
    const g = leveled('knight', 20);
    expect(toggleSkill(g, 'warcry')).toBe(false);
    const c = hero(g);
    expect(buildProblem(g, { points: c.points, skills: ['warcry'], equipment: c.equipment })).toMatch(/not unlocked/);
  });

  it('opens a fifth skill slot at level 20', () => {
    const g = leveled('knight', 20);
    hero(g).skills = ['cleave', 'bash', 'ironwill', 'secondwind'];
    expect(toggleSkill(g, 'bulwark')).toBe(true);
    expect(hero(g).skills).toHaveLength(5);
  });

  it('refunds everything on a reset and takes the tree skills out of their slots', () => {
    const g = leveled('knight', 20, 50000);
    rankUp(g, 'honed', 5);
    buyRank(g, 'rend');
    expect(hero(g).skills).toContain('rend');
    expect(resetTree(g)).toBe(true);
    const c = hero(g);
    expect(c.tree).toEqual({});
    expect(c.treeXp).toBe(50000);
    expect(c.skills).not.toContain('rend');
    expect(unspentSkillPoints(c)).toBe(2);
    expect(resetTree(g)).toBe(false);
  });

  it('makes each rank of a minor upgrade show in the skill it improves', () => {
    const g = leveled('knight', 20);
    const c = hero(g);
    expect(skillNumbers(heroStats(c)).cleave).toBeCloseTo(2.2);
    expect(skillText(c, 'cleave')).toContain('220%');
    rankUp(g, 'honed', 2);
    expect(skillNumbers(heroStats(c)).cleave).toBeCloseTo(2.2 + 2 * TREE.honed.per);
    expect(skillText(c, 'cleave')).toContain(`${Math.round((2.2 + 2 * TREE.honed.per) * 100)}%`);
    rankUp(g, 'honed', 3);
    rankUp(g, 'ironhide', 3);
    rankUp(g, 'shieldwall', 2);
    expect(skillCooldown(heroStats(c), 'bulwark')).toBeCloseTo(10 - 2 * TREE.shieldwall.per);
  });

  it('counts the tree in the forecast key, so buying a rank refreshes the forecast', () => {
    const g = leveled('knight', 5);
    const before = buildKey(hero(g), 'crooked');
    buyRank(g, 'honed');
    expect(buildKey(hero(g), 'crooked')).not.toBe(before);
    // Spending XP alone does not change it.
    const after = buildKey(hero(g), 'crooked');
    hero(g).treeXp += 500;
    expect(buildKey(hero(g), 'crooked')).toBe(after);
  });

  it('gives a climber from an older save every XP they ever earned to spend', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    Object.assign(old.chars.knight, { level: 12, xp: 300 });
    delete old.chars.knight.tree;
    delete old.chars.knight.treeXp;
    old.chars.knight.skills = ['cleave', 'rend', 'nothing'];
    const save = migrateSave(old)!;
    expect(save.chars.knight.tree).toEqual({});
    expect(save.chars.knight.treeXp).toBe(xpEarned(12, 300));
    expect(save.chars.knight.skills).toEqual(['cleave']);
  });
});

describe('tree skills in a fight', () => {
  it('Rend leaves a wound that makes the enemy take more damage', () => {
    const g = leveled('knight', 10);
    hero(g).tree = { honed: 3, rend: 1 };
    hero(g).skills = ['rend'];
    const run = inFight(g);
    const e = run.enemy!;
    e.hp = e.maxHp = 1e9;
    run.cds.rend = 0;
    step(g, 0.05);
    expect(run.acts.some((a) => a.kind === 'rend')).toBe(true);
    expect(e.open).toBeGreaterThan(3.5);
    // Hits while the wound is open land harder than the same hits without it.
    const hitFor = (open: number) => {
      const copy = JSON.parse(JSON.stringify(g)) as Game;
      copy.run!.enemy!.open = open;
      copy.run!.cds.rend = 1e9;
      copy.run!.swing = 0.999;
      const hp = copy.run!.enemy!.hp;
      step(copy, 0.05);
      return hp - copy.run!.enemy!.hp;
    };
    expect(hitFor(3) / hitFor(0)).toBeCloseTo(1 + skillNumbers(heroStats(hero(g))).rendOpen, 1);
  });

  it('War Cry makes the enemy hit softer for a while', () => {
    const taken = (cry: boolean) => {
      const g = leveled('knight', 10);
      hero(g).tree = { heavyrim: 3, warcry: 1 };
      hero(g).skills = cry ? ['warcry'] : [];
      const run = inFight(g);
      run.swing = -1e9;
      run.hp = 1e6;
      run.cds.warcry = 0;
      const e = run.enemy!;
      e.hp = e.maxHp = 1e9;
      e.power = 100;
      let lost = 0;
      for (let t = 0; t < 5; t += 0.05) {
        const before = run.hp;
        step(g, 0.05);
        lost += Math.max(0, before - run.hp);
      }
      return lost;
    };
    expect(taken(true)).toBeLessThan(taken(false) * 0.8);
  });

  it('Last Stand keeps the climber up once per climb', () => {
    const g = leveled('knight', 20);
    hero(g).tree = { ironhide: 3, laststand: 1 };
    hero(g).skills = ['laststand'];
    const run = inFight(g);
    run.swing = -1e9;
    const e = run.enemy!;
    e.hp = e.maxHp = 1e9;
    e.power = 1e7;
    runUntil(g, (x) => x.run!.lastStand, 30);
    expect(run.phase).toBe('fight');
    expect(run.hp).toBe(Math.round(heroStats(hero(g)).maxHp * 0.25));
    runUntil(g, (x) => x.run!.phase !== 'fight', 30);
    expect(run.phase).toBe('dead');
  });

  it('Riposte parries some blows and strikes back', () => {
    const g = leveled('knight', 40);
    hero(g).tree = { heavyrim: 3, warcry: 1, shieldwall: 3, riposte: 1 };
    hero(g).skills = ['riposte'];
    const run = inFight(g);
    run.swing = -1e9;
    run.hp = 1e9;
    const e = run.enemy!;
    e.hp = e.maxHp = 1e9;
    runUntil(g, () => g.run!.fx.some((f) => f.text === 'Parried'), 120);
    expect(e.hp).toBeLessThan(1e9);
  });

  it('Glacial Tomb freezes the enemy in place', () => {
    const g = leveled('spellwright', 20);
    hero(g).tree = { rime: 3, tomb: 1 };
    hero(g).skills = ['tomb'];
    const run = inFight(g);
    run.cds.tomb = 0;
    step(g, 0.05);
    expect(run.enemy!.frozen).toBeGreaterThan(2);
    expect(run.enemy!.stun).toBeGreaterThan(2);
  });

  it('Wildfire raises crit chance, and its crits leave the enemy burning', () => {
    const g = leveled('spellwright', 20);
    const before = heroStats(hero(g)).crit;
    hero(g).tree = { kindling: 3, meteor: 1, pyre: 3, wildfire: 1 };
    hero(g).skills = ['wildfire'];
    expect(heroStats(hero(g)).crit).toBe(before + 10);
    const run = inFight(g);
    run.hp = 1e9;
    const e = run.enemy!;
    e.hp = e.maxHp = 1e9;
    runUntil(g, () => !!g.run!.enemy?.burn, 60);
    expect(e.burn).not.toBeNull();
    const hp = e.hp;
    run.swing = -1e9;
    runUntil(g, () => e.hp < hp, 2);
    expect(e.hp).toBeLessThan(hp);
  });

  it('Mirror Page bursts when a ward breaks', () => {
    const g = leveled('spellwright', 40);
    hero(g).tree = { rime: 3, tomb: 1, vellum: 3, mirror: 1 };
    hero(g).skills = ['mirror'];
    const run = inFight(g);
    run.swing = -1e9;
    run.hp = 1e9;
    run.ward = 1;
    const e = run.enemy!;
    e.hp = e.maxHp = 1e9;
    runUntil(g, () => g.run!.ward <= 0, 10);
    expect(run.log.some((l) => l.text.startsWith('Mirror Page hits'))).toBe(true);
  });

  it('Lifebind turns healing past full health into a ward', () => {
    const g = leveled('spellwright', 40);
    hero(g).tree = { thunder: 3, quicken: 1, hunger: 3, lifebind: 1 };
    hero(g).skills = ['siphon', 'lifebind'];
    const run = inFight(g);
    run.ward = 0;
    const e = run.enemy!;
    e.hp = e.maxHp = 1e9;
    e.power = 0.001;
    runUntil(g, () => g.run!.ward > 0, 30);
    expect(run.ward).toBeGreaterThan(0);
    expect(run.ward).toBeLessThanOrEqual(heroStats(hero(g)).maxHp * 0.2);
  });

  it('Quickened Ink shortens cooldowns like haste', () => {
    const g = leveled('spellwright', 20);
    const before = skillCooldown(heroStats(hero(g)), 'ember');
    hero(g).tree = { thunder: 3, quicken: 1 };
    hero(g).skills = ['ember', 'quicken'];
    expect(skillCooldown(heroStats(hero(g)), 'ember')).toBeCloseTo(before * 0.8);
  });

  it('Unbroken heals a knight below half health', () => {
    const g = leveled('knight', 40);
    hero(g).tree = { ironhide: 3, laststand: 1, deepbreath: 3, unbroken: 1 };
    hero(g).skills = ['unbroken'];
    beginClimb(g);
    const run = g.run!;
    // Out of a fight, so only healing moves the number.
    run.phase = 'walk';
    run.timer = 1e9;
    const max = heroStats(hero(g)).maxHp;
    run.hp = max * 0.3;
    step(g, 1);
    expect(run.hp - max * 0.3).toBeCloseTo(max * 0.015 + heroStats(hero(g)).regen, 0);
  });
});

describe('tree moves', () => {
  it('are reported so the room can animate them and play their sounds', () => {
    const seen = (classId: ClassId, tree: Record<string, number>, skills: string[]) => {
      const g = leveled(classId, 40);
      hero(g).tree = tree;
      hero(g).skills = skills;
      hero(g).points = { health: 60, armor: 20, power: 37, speed: 0 };
      const kinds = new Set<string>();
      beginClimb(g);
      for (let t = 0; t < 240 && g.run!.phase !== 'gate'; t += 0.05) {
        step(g, 0.05);
        for (const act of g.run?.acts ?? []) kinds.add(act.kind);
      }
      return kinds;
    };
    const knight = seen('knight', { honed: 3, rend: 1, heavyrim: 3, warcry: 1 }, ['rend', 'warcry']);
    expect(knight).toContain('rend');
    expect(knight).toContain('warcry');
    const spellwright = seen('spellwright', { kindling: 3, meteor: 1, rime: 3, tomb: 1 }, ['meteor', 'tomb']);
    expect(spellwright).toContain('meteor');
    expect(spellwright).toContain('tomb');
  });
});
