import { describe, expect, it } from 'vitest';
import { CLASS_IDS, SKILLS, SKILL_ROWS, TOWERS, TREE_RESET_PER_LEVEL, classSkills, rowOf, skillLevel, xpToNext } from './data';
import { buildKey } from './forecast';
import {
  applyBuild,
  beginClimb,
  buildProblem,
  chooseProblem,
  chooseSkill,
  chooseClass,
  enterTower,
  hero,
  heroStats,
  levelUp,
  migrateSave,
  needsReset,
  newGame,
  resetCost,
  resetProblem,
  resetTree,
  skillCooldown,
  skillKnown,
  skillNumbers,
  skillText,
  step,
  tidySkills,
  unchosenRows,
} from './sim';
import type { ClassId, Game } from './types';

function atGate(classId: ClassId = 'knight', seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

/** A climber of a given level. */
function leveled(classId: ClassId, level: number): Game {
  const g = atGate(classId);
  const c = hero(g);
  c.level = level;
  if (g.run) g.run.hp = heroStats(c).maxHp;
  return g;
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
  it('is a row per job for each class: its own skill at the trunk, then pairs that open with levels', () => {
    for (const classId of CLASS_IDS) {
      const rows = SKILL_ROWS[classId];
      expect(rows[0]).toMatchObject({ level: 1, skills: [classSkills(classId)[0].id] });
      rows.slice(1).forEach((row, i) => {
        expect(row.skills).toHaveLength(2);
        expect(row.level).toBeGreaterThan(rows[i].level);
      });
      // Every skill of the class is in the tree exactly once, and nothing else is.
      const listed = rows.flatMap((r) => r.skills);
      expect(new Set(listed).size).toBe(listed.length);
      expect(listed.sort()).toEqual(Object.values(SKILLS).filter((s) => s.classId === classId).map((s) => s.id).sort());
    }
  });

  it('starts a climber with only the class skill, and opens each row at its level', () => {
    const g = atGate();
    const c = hero(g);
    expect(c.skills).toEqual(['cleave']);
    expect(unchosenRows(c)).toEqual([]);
    expect(skillKnown(c, 'bash')).toBe(false);
    expect(chooseProblem(c, 'bash')).toMatch(/level 2/);
    expect(chooseSkill(g, 'bash')).toBe(false);
    c.level = 2;
    expect(skillKnown(c, 'bash')).toBe(true);
    expect(skillKnown(c, 'warcry')).toBe(true);
    expect(skillKnown(c, 'ember')).toBe(false);
    expect(unchosenRows(c)).toEqual([1]);
  });

  it('uses one skill per row, and keeps it until the tree is reset', () => {
    const g = leveled('knight', 4);
    expect(chooseSkill(g, 'warcry')).toBe(true);
    expect(chooseSkill(g, 'secondwind')).toBe(true);
    expect(hero(g).skills).toEqual(['cleave', 'warcry', 'secondwind']);
    expect(chooseProblem(hero(g), 'bash')).toMatch(/You chose War Cry.*Reset the tree/);
    expect(chooseSkill(g, 'bash')).toBe(false);
    expect(hero(g).skills).toEqual(['cleave', 'warcry', 'secondwind']);
    expect(unchosenRows(hero(g))).toEqual([2]);
    // The class skill is always in use, and another class's skills never are.
    expect(chooseSkill(g, 'cleave')).toBe(true);
    expect(hero(g).skills[0]).toBe('cleave');
    expect(chooseSkill(g, 'ember')).toBe(false);
  });

  it('resets for gold: every row empties, and each reset doubles the next', () => {
    const g = leveled('knight', 4);
    const c = hero(g);
    expect(resetProblem(g)).toMatch(/Nothing is chosen/);
    chooseSkill(g, 'warcry');
    chooseSkill(g, 'riposte');
    const first = TREE_RESET_PER_LEVEL * 4;
    expect(resetCost(c)).toBe(first);
    g.save.gold = first - 1;
    expect(resetProblem(g)).toContain(`costs ${first.toLocaleString('en-US')} gold`);
    expect(resetTree(g)).toBe(false);
    g.save.gold = first * 5;
    expect(resetTree(g)).toBe(true);
    expect(g.save.gold).toBe(first * 4);
    expect(c.skills).toEqual(['cleave']);
    expect(unchosenRows(c)).toEqual([1, 2, 3]);
    expect(resetCost(c)).toBe(first * 2);
    chooseSkill(g, 'bash');
    expect(resetTree(g)).toBe(true);
    expect(resetCost(c)).toBe(first * 4);
    // The price grows with the climber's level too.
    c.level = 8;
    expect(resetCost(c)).toBe(first * 8);
  });

  it('takes one doubling off the reset price on the first clear of a tower, not on later ones', () => {
    const clear = (g: Game) => {
      const run = inFight(g);
      // The last room of the top floor, with its enemy all but beaten.
      run.floor = TOWERS[run.towerId].floors.length - 1;
      run.room = TOWERS[run.towerId].floors[run.floor].rooms.length - 1;
      run.queue = [];
      run.hp = 1e9;
      run.enemy!.hp = 0.0001;
      runUntil(g, (x) => x.run!.phase === 'victory', 30);
      expect(g.run!.phase).toBe('victory');
      runUntil(g, (x) => x.run!.phase === 'gate', 60);
    };
    const g = leveled('knight', 10);
    hero(g).treeResets = 2;
    clear(g);
    expect(hero(g).treeResets).toBe(1);
    clear(g);
    expect(hero(g).treeResets).toBe(1);
  });

  it('keeps any list of skills fit to use', () => {
    expect(tidySkills('knight', 3, ['riposte', 'ironwill', 'bulwark', 'ember', 'nothing', 'warcry'])).toEqual(['cleave', 'warcry', 'riposte']);
    expect(tidySkills('spellwright', 1, [])).toEqual(['ember']);
  });

  it('says in the log when a new row opens', () => {
    const g = leveled('knight', 1);
    hero(g).xp = xpToNext(1);
    beginClimb(g);
    const said = () => g.run!.log.some((l) => l.text.includes('choose Shield Bash or War Cry'));
    // Not while the experience is only banked: the row opens when the level is bought.
    runUntil(g, (x) => x.run!.kills > 0 || x.run!.phase === 'gate', 600);
    expect(hero(g).level).toBe(1);
    expect(said()).toBe(false);
    expect(levelUp(g)).toBeNull();
    expect(hero(g).level).toBe(2);
    expect(said()).toBe(true);
  });

  it('will not apply a build with two skills from one row, or a row not open yet', () => {
    const g = leveled('knight', 3);
    const c = hero(g);
    const build = { points: c.points, skills: ['cleave', 'bash', 'riposte'], form: c.form };
    expect(buildProblem(g, build)).toBeNull();
    chooseSkill(g, 'warcry');
    expect(buildProblem(g, build)).toMatch(/changes a skill chosen.*War Cry/);
    g.save.gold = 1e6;
    resetTree(g);
    expect(buildProblem(g, { ...build, skills: ['cleave', 'bash', 'warcry'] })).toMatch(/same row/);
    expect(buildProblem(g, { ...build, skills: ['cleave', 'secondwind'] })).toMatch(/not open/);
    expect(applyBuild(g, { ...build, skills: ['riposte', 'bash'] })).toBe(true);
    expect(c.skills).toEqual(['cleave', 'bash', 'riposte']);
  });

  it('swaps a chosen skill as a plan is applied only when asked to reset the tree, and charges for it', () => {
    const g = leveled('knight', 3);
    const c = hero(g);
    chooseSkill(g, 'warcry');
    chooseSkill(g, 'ironwill');
    const build = { points: c.points, skills: ['cleave', 'warcry', 'riposte'], form: c.form };
    expect(needsReset(g, build)).toBe(true);
    expect(needsReset(g, { ...build, skills: [...c.skills] })).toBe(false);
    const cost = resetCost(c);
    // Without the gold for the reset, nothing changes.
    g.save.gold = cost - 1;
    expect(buildProblem(g, build, true)).toContain(`tree reset for ${cost.toLocaleString('en-US')} gold`);
    expect(applyBuild(g, build, true)).toBe(false);
    expect(c.skills).toEqual(['cleave', 'warcry', 'ironwill']);
    // Without being asked to reset, it is refused as before.
    g.save.gold = cost + 100;
    expect(applyBuild(g, build)).toBe(false);
    expect(applyBuild(g, build, true)).toBe(true);
    expect(c.skills).toEqual(['cleave', 'warcry', 'riposte']);
    expect(g.save.gold).toBe(100);
    expect(c.treeResets).toBe(1);
    // A plan that keeps the chosen skills costs no reset, asked or not.
    expect(applyBuild(g, { ...build, points: { ...c.points } }, true)).toBe(true);
    expect(c.treeResets).toBe(1);
    expect(g.save.gold).toBe(100);
  });

  it('counts the skills chosen in the forecast key', () => {
    const g = leveled('knight', 3);
    chooseSkill(g, 'ironwill');
    const before = buildKey(hero(g), 'crooked');
    g.save.gold = 1e6;
    resetTree(g);
    chooseSkill(g, 'riposte');
    expect(buildKey(hero(g), 'crooked')).not.toBe(before);
  });

  it('turns an older save with skill points, tree XP and slots into rows', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    // A level short of the one that opens Rend's row.
    const level = skillLevel('rend') - 1;
    Object.assign(old.chars.knight, { level, xp: 300, tree: { honed: 3, rend: 1 }, treeXp: 5000 });
    old.chars.knight.skills = ['bash', 'cleave', 'rend', 'ironwill', 'riposte', 'nothing'];
    const save = migrateSave(old)!;
    const c = save.chars.knight as unknown as Record<string, unknown>;
    expect(c.tree).toBeUndefined();
    expect(c.treeXp).toBeUndefined();
    expect(save.chars.knight.treeResets).toBe(0);
    // Rend's row is not open at that level; Iron Will came first in its row.
    expect(save.chars.knight.skills).toEqual(['cleave', 'bash', 'ironwill']);
  });

  it('describes every skill with the numbers combat uses', () => {
    const g = leveled('knight', 40);
    const c = hero(g);
    const n = skillNumbers();
    expect(skillText(c, 'cleave')).toContain(`${Math.round(n.cleave * 100)}%`);
    expect(skillText(c, 'executioner')).toContain(`${Math.round(n.execute * 100)}%`);
    for (const skill of Object.values(SKILLS)) expect(rowOf(skill.id)).toBeGreaterThanOrEqual(0);
  });
});

describe('the newer skills in a fight', () => {
  it('Rend leaves a wound that makes the enemy take more damage', () => {
    const g = leveled('knight', 10);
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
    expect(hitFor(3) / hitFor(0)).toBeCloseTo(1 + skillNumbers().rendOpen, 1);
  });

  it('War Cry makes the enemy hit softer for a while', () => {
    const taken = (cry: boolean) => {
      const g = leveled('knight', 10);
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

  it('Last Stand keeps the climber up once per floor', () => {
    const g = leveled('knight', 20);
    hero(g).skills = ['laststand'];
    const run = inFight(g);
    run.swing = -1e9;
    const e = run.enemy!;
    e.hp = e.maxHp = 1e9;
    e.power = 1e7;
    runUntil(g, (x) => x.run!.lastStand, 30);
    expect(run.phase).toBe('fight');
    expect(run.hp).toBe(Math.round(heroStats(hero(g)).maxHp * skillNumbers().laststand));
    runUntil(g, (x) => x.run!.phase !== 'fight', 30);
    expect(run.phase).toBe('dead');
  });

  it('Last Stand is ready again on the next floor', () => {
    const g = leveled('knight', 20);
    hero(g).skills = ['laststand'];
    beginClimb(g);
    const run = g.run!;
    run.lastStand = true;
    run.phase = 'climb';
    run.timer = 0;
    step(g, 0.05);
    expect(run.floor).toBe(1);
    expect(run.lastStand).toBe(false);
  });

  it('Riposte parries some blows and strikes back', () => {
    const g = leveled('knight', 40);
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
    hero(g).skills = ['tomb'];
    const run = inFight(g);
    // Sturdy enough to stand through the spell: a climber of this level would fell a first-floor enemy with it.
    run.enemy!.hp = run.enemy!.maxHp = 1e9;
    run.cds.tomb = 0;
    step(g, 0.05);
    expect(run.enemy!.frozen).toBeGreaterThan(2);
    expect(run.enemy!.stun).toBeGreaterThan(2);
  });

  it('Wildfire raises crit chance, and its crits leave the enemy burning', () => {
    const g = leveled('spellwright', 8);
    const before = heroStats(hero(g)).crit;
    hero(g).skills = ['wildfire'];
    expect(heroStats(hero(g)).crit).toBe(before + skillNumbers().wildfireCrit);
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

  it('Mirror Page puts up a ward as every room begins', () => {
    const g = leveled('spellwright', 40);
    hero(g).skills = ['ember', 'mirror'];
    const run = inFight(g);
    // The Ward Codex a spellwright starts with adds its own ward to the page's.
    const stats = heroStats(hero(g));
    expect(stats.fx.roomWard).toBeGreaterThan(0);
    expect(run.ward).toBe(Math.round(stats.maxHp * (skillNumbers().mirrorWard + stats.fx.roomWard)));
    // With an off hand that wards nothing, the ward is the page's alone.
    const h = leveled('spellwright', 40);
    hero(h).skills = ['ember', 'mirror'];
    hero(h).form.offhand = 'orb';
    expect(inFight(h).ward).toBe(Math.round(heroStats(hero(h)).maxHp * skillNumbers().mirrorWard));
  });

  it('Lifebind turns healing past full health into a ward', () => {
    const g = leveled('spellwright', 40);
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
    const g = leveled('spellwright', 8);
    const before = skillCooldown(heroStats(hero(g)), 'ember');
    hero(g).skills = ['ember', 'quicken'];
    expect(skillCooldown(heroStats(hero(g)), 'ember')).toBeCloseTo(before * (1 - skillNumbers().quicken));
  });

  it('Ward Page turns aside half of any poison, and a ward soaks up the rest', () => {
    const lost = (skills: string[], ward: number) => {
      const g = leveled('spellwright', 20);
      hero(g).skills = skills;
      beginClimb(g);
      const run = g.run!;
      // Out of a fight, so only poison moves the numbers.
      run.phase = 'walk';
      run.timer = 1e9;
      run.hp = 1000;
      run.ward = ward;
      run.poison = { dps: 40, time: 10, from: 'Fang Spider', fromType: 'spider' };
      const regen = heroStats(hero(g)).regen;
      step(g, 1);
      return { hp: 1000 + regen - run.hp, ward: ward - run.ward };
    };
    expect(lost(['ember'], 0).hp).toBeCloseTo(40, 0);
    expect(lost(['ember', 'ward'], 0).hp).toBeCloseTo(40 * (1 - skillNumbers().wardVenom), 0);
    // A ward holding soaks up what is left; without Ward Page a ward does not stop poison.
    expect(lost(['ember', 'ward'], 100)).toEqual({ hp: expect.closeTo(0, 0), ward: expect.closeTo(20, 0) });
    expect(lost(['ember'], 100).ward).toBe(0);
  });

  it('Unbroken heals a knight below half health', () => {
    const g = leveled('knight', 40);
    hero(g).skills = ['unbroken'];
    beginClimb(g);
    const run = g.run!;
    // Out of a fight, so only healing moves the number.
    run.phase = 'walk';
    run.timer = 1e9;
    const max = heroStats(hero(g)).maxHp;
    run.hp = max * 0.3;
    step(g, 1);
    expect(run.hp - max * 0.3).toBeCloseTo(max * skillNumbers().unbroken + heroStats(hero(g)).regen, 0);
  });
});

describe('the newer moves', () => {
  it('are reported so the room can animate them and play their sounds', () => {
    const seen = (classId: ClassId, skills: string[]) => {
      const g = leveled(classId, 40);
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
    const knight = seen('knight', ['rend', 'warcry']);
    expect(knight).toContain('rend');
    expect(knight).toContain('warcry');
    const spellwright = seen('spellwright', ['meteor', 'tomb']);
    expect(spellwright).toContain('meteor');
    expect(spellwright).toContain('tomb');
  });
});
