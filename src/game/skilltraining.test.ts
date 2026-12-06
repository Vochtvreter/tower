import { describe, expect, it } from 'vitest';
import { BOT_SKILLS, botGaps, manage, overrideBotSkills } from './bot';
import { CLASS_IDS, CLASS_SKILLS, SKILLS, SKILL_MAX_RANK, alterationsOf, blockShare, classSkills, trainCost, xpToNext } from './data';
import type { SkillId } from './data';
import { buildKey } from './forecast';
import {
  SAVE_VERSION,
  applyBuild,
  beginClimb,
  buildProblem,
  chooseClass,
  enterTower,
  hero,
  heroStats,
  learn,
  learnProblem,
  migrateSave,
  newCharacter,
  newGame,
  rankGain,
  rankOf,
  rankUp,
  ranked,
  skillCooldown,
  skillNumbers,
  skillPoints,
  skillPointsInAll,
  skillPointsSpent,
  skillRankProblem,
  skillText,
  step,
  tidySkills,
  train,
  trainProblem,
} from './sim';
import type { RankedNumber } from './sim';
import { applyTuning, matchDials, resetTuning } from './tuning';
import type { Character, ClassId, Game } from './types';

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

/** Into the first fight of a climb. */
function inFight(g: Game) {
  beginClimb(g);
  runUntil(g, (x) => x.run!.phase === 'fight' && !!x.run!.enemy);
  return g.run!;
}

/** Into a fight against an enemy that will not fall, with the climber's own hits held back. */
function holding(g: Game) {
  const run = inFight(g);
  run.swing = -1e9;
  run.hp = heroStats(hero(g)).maxHp;
  const e = run.enemy!;
  e.hp = e.maxHp = 1e9;
  return { run, e };
}

/** What a skill point buys: a rank is one point, an alteration its cost. */
const priceOf = (id: string) => (SKILLS[id].alters ? SKILLS[id].cost! : 1);
/** The alterations of a class, in the order the game lists them. */
const alterations = (classId: ClassId) => CLASS_SKILLS[classId].flatMap((id) => alterationsOf(id).map((a) => a.id));
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Each ranked number, the skill whose rank it follows, and its twin. */
const RANKED_NUMBERS: [RankedNumber, SkillId][] = [
  ['cleave', 'cleave'],
  ['bashStun', 'bash'],
  ['ironwill', 'ironwill'],
  ['ironwillMaxHit', 'ironwill'],
  ['secondwind', 'secondwind'],
  ['ember', 'ember'],
  ['ward', 'ward'],
  ['frost', 'frost'],
  ['storm', 'storm'],
  ['meteor', 'meteor'],
];

describe('a class\'s skills', () => {
  it('are all in use from the first climb, at rank 1, with nothing trained', () => {
    for (const classId of CLASS_IDS) {
      const c = newCharacter(classId);
      expect(CLASS_SKILLS[classId]).toHaveLength(5);
      expect(c.skills).toEqual(CLASS_SKILLS[classId]);
      expect(c.skillRanks).toEqual({});
      expect(c.trained).toBe(0);
      expect(skillPoints(c)).toBe(0);
      expect(skillPointsSpent(c)).toBe(0);
      for (const id of CLASS_SKILLS[classId]) expect(rankOf(c.skillRanks, id), id).toBe(1);
      // The game's climber is the same.
      expect(hero(atGate(classId)).skills).toEqual(CLASS_SKILLS[classId]);
    }
  });

  it('are each of the five followed by its alterations', () => {
    for (const classId of CLASS_IDS) {
      const listed = classSkills(classId).map((s) => s.id);
      expect(new Set(listed).size).toBe(listed.length);
      expect([...listed].sort()).toEqual(Object.values(SKILLS).filter((s) => s.classId === classId).map((s) => s.id).sort());
      for (const id of CLASS_SKILLS[classId]) {
        const at = listed.indexOf(id);
        expect(listed.slice(at + 1, at + 1 + alterationsOf(id).length)).toEqual(alterationsOf(id).map((a) => a.id));
      }
    }
  });

  it('keep any list fit to use: the five always, then the class\'s alterations it names, once each', () => {
    const five: string[] = CLASS_SKILLS.knight;
    expect(tidySkills('knight', [])).toEqual(five);
    expect(tidySkills('spellwright', ['cleave', 'rend'])).toEqual(CLASS_SKILLS.spellwright);
    const tidy = tidySkills('knight', ['riposte', 'ember', 'nothing', 'rend', 'rend', 'bulwark', 'siphon']);
    expect(tidy.slice(0, five.length)).toEqual(five);
    expect(tidy.slice(five.length).sort()).toEqual(['rend', 'riposte']);
    // The same list in any order comes out the same way.
    expect(tidySkills('knight', ['rend', 'riposte'])).toEqual(tidy);
    expect(tidySkills('knight', tidy)).toEqual(tidy);
  });

  it('take as many skill points as every rank and every alteration cost', () => {
    for (const classId of CLASS_IDS) {
      const learned = alterations(classId).reduce((n, id) => n + SKILLS[id].cost!, 0);
      expect(skillPointsInAll(classId)).toBe(CLASS_SKILLS[classId].length * (SKILL_MAX_RANK - 1) + learned);
      // A climber with everything has spent exactly that.
      const c: Character = { ...newCharacter(classId), skills: tidySkills(classId, alterations(classId)), skillRanks: Object.fromEntries(CLASS_SKILLS[classId].map((id) => [id, SKILL_MAX_RANK])) };
      expect(skillPointsSpent(c)).toBe(skillPointsInAll(classId));
    }
  });
});

describe('training', () => {
  it('costs experience and gold, more every time', () => {
    const most = Math.max(...CLASS_IDS.map(skillPointsInAll));
    for (let done = 0; done < most; done++) {
      const now = trainCost(done);
      const next = trainCost(done + 1);
      expect(now.xp).toBeGreaterThan(0);
      expect(now.gold).toBeGreaterThanOrEqual(10);
      expect(now.gold % 10).toBe(0);
      expect(next.xp, `training ${done + 2}`).toBeGreaterThan(now.xp);
      expect(next.gold).toBeGreaterThanOrEqual(now.gold);
    }
  });

  it('spends them and gives a skill point', () => {
    const g = atGate();
    const c = hero(g);
    const cost = trainCost(0);
    c.xp = cost.xp + 7;
    g.save.gold = cost.gold + 3;
    expect(trainProblem(c, g.save.gold)).toBeNull();
    expect(train(g)).toBeNull();
    expect(c.xp).toBe(7);
    expect(g.save.gold).toBe(3);
    expect(c.trained).toBe(1);
    expect(skillPoints(c)).toBe(1);
    // The level is untouched: the same experience buys one or the other.
    expect(c.level).toBe(1);
    // The next one costs what the second training costs.
    const second = trainCost(1);
    c.xp = second.xp;
    g.save.gold = second.gold;
    expect(train(g)).toBeNull();
    expect([c.xp, g.save.gold, c.trained, skillPoints(c)]).toEqual([0, 0, 2, 2]);
  });

  it('is refused, with nothing spent, when short of experience or of gold', () => {
    const g = atGate();
    const c = hero(g);
    const cost = trainCost(0);
    c.xp = cost.xp - 5;
    g.save.gold = cost.gold;
    expect(train(g)).toBe('5 more XP to train.');
    expect([c.xp, g.save.gold, c.trained]).toEqual([cost.xp - 5, cost.gold, 0]);
    c.xp = cost.xp;
    g.save.gold = cost.gold - 4;
    expect(train(g)).toBe('4 more gold to train.');
    expect([c.xp, g.save.gold, c.trained]).toEqual([cost.xp, cost.gold - 4, 0]);
  });

  it('ends when there is nothing left to spend a point on', () => {
    const g = atGate();
    const c = hero(g);
    c.xp = 1e15;
    g.save.gold = 1e15;
    c.trained = skillPointsInAll(c.classId) - 1;
    expect(train(g)).toBeNull();
    expect(c.trained).toBe(skillPointsInAll(c.classId));
    const before = [c.xp, g.save.gold];
    expect(train(g)).toMatch(/nothing left/);
    expect([c.xp, g.save.gold]).toEqual(before);
    expect(c.trained).toBe(skillPointsInAll(c.classId));
  });

  it('can be done in the middle of a climb', () => {
    const g = atGate();
    const run = inFight(g);
    const cost = trainCost(0);
    hero(g).xp = cost.xp;
    g.save.gold = cost.gold;
    expect(train(g)).toBeNull();
    expect(rankUp(g, 'cleave')).toBeNull();
    expect(run.phase).toBe('fight');
    expect(heroStats(hero(g)).ranks).toEqual({ cleave: 2 });
  });
});

describe('ranking a skill up', () => {
  it('takes a skill point a rank, up to the highest', () => {
    const g = atGate();
    const c = hero(g);
    expect(skillRankProblem(c, 'cleave')).toMatch(/Train for one/);
    expect(rankUp(g, 'cleave')).toMatch(/skill point/);
    expect(c.skillRanks).toEqual({});
    c.trained = SKILL_MAX_RANK + 2;
    for (let rank = 2; rank <= SKILL_MAX_RANK; rank++) {
      const before = skillPoints(c);
      expect(rankUp(g, 'cleave')).toBeNull();
      expect(rankOf(c.skillRanks, 'cleave')).toBe(rank);
      expect(skillPoints(c)).toBe(before - 1);
    }
    expect(c.skillRanks).toEqual({ cleave: SKILL_MAX_RANK });
    expect(rankUp(g, 'cleave')).toBe(`Rank ${SKILL_MAX_RANK} is the highest.`);
    expect(rankOf(c.skillRanks, 'cleave')).toBe(SKILL_MAX_RANK);
    // The points left go to another skill.
    expect(skillPoints(c)).toBe(3);
    expect(rankUp(g, 'bash')).toBeNull();
    expect(c.skillRanks).toEqual({ cleave: SKILL_MAX_RANK, bash: 2 });
  });

  it('is only for the class\'s five: not an alteration, another class\'s skill or a made-up one', () => {
    const g = atGate();
    const c = hero(g);
    c.trained = 10;
    for (const id of ['rend', 'ember', 'nothing']) {
      expect(rankUp(g, id), id).toMatch(/not one of your skills/);
    }
    expect(c.skillRanks).toEqual({});
    expect(skillPoints(c)).toBe(10);
  });

  it('reads a rank of anything out of range as one it can be', () => {
    expect(rankOf(undefined, 'cleave')).toBe(1);
    expect(rankOf({ cleave: 0 }, 'cleave')).toBe(1);
    expect(rankOf({ cleave: 2.9 }, 'cleave')).toBe(2);
    expect(rankOf({ cleave: 99 }, 'cleave')).toBe(SKILL_MAX_RANK);
  });
});

describe('learning an alteration', () => {
  it('takes its skill points, once, and puts it in use for good', () => {
    const g = atGate();
    const c = hero(g);
    const cost = SKILLS.rend.cost!;
    c.trained = cost - 1;
    expect(learnProblem(c, 'rend')).toBe(`Takes ${cost} skill points. You have ${cost - 1}.`);
    expect(learn(g, 'rend')).toMatch(/skill points/);
    expect(c.skills).toEqual(CLASS_SKILLS.knight);
    c.trained = cost + SKILLS.riposte.cost! + 1;
    expect(learn(g, 'riposte')).toBeNull();
    expect(learn(g, 'rend')).toBeNull();
    // After the five, in the game's own order whatever the order learned in.
    expect(c.skills).toEqual(tidySkills('knight', ['rend', 'riposte']));
    expect(c.skills.slice(0, 5)).toEqual(CLASS_SKILLS.knight);
    expect(skillPointsSpent(c)).toBe(cost + SKILLS.riposte.cost!);
    expect(skillPoints(c)).toBe(1);
    expect(learn(g, 'rend')).toBe('Already learned.');
    expect(skillPoints(c)).toBe(1);
    expect(c.skills.filter((id) => id === 'rend')).toHaveLength(1);
  });

  it('is only for the class\'s alterations', () => {
    const g = atGate();
    const c = hero(g);
    c.trained = 20;
    for (const id of ['cleave', 'wildfire', 'ember', 'nothing']) expect(learn(g, id), id).toMatch(/not an alteration of your skills/);
    expect(c.skills).toEqual(CLASS_SKILLS.knight);
    expect(skillPoints(c)).toBe(20);
  });

  it('shares its points with the ranks', () => {
    const g = atGate('spellwright');
    const c = hero(g);
    c.trained = SKILLS.tomb.cost! + 1;
    expect(rankUp(g, 'frost')).toBeNull();
    expect(learn(g, 'tomb')).toBeNull();
    expect(skillPoints(c)).toBe(0);
    expect(rankUp(g, 'frost')).toMatch(/Train for one/);
    expect(learn(g, 'siphon')).toMatch(/You have 0/);
  });
});

describe('a rank', () => {
  it('adds its twin to the number the skill works with', () => {
    const n = skillNumbers() as unknown as Record<string, number>;
    for (const [name, skill] of RANKED_NUMBERS) {
      expect(n[`${name}Rank`], `${name}Rank`).not.toBe(0);
      expect(ranked(undefined, name)).toBe(n[name]);
      expect(ranked({}, name)).toBe(n[name]);
      for (let rank = 2; rank <= SKILL_MAX_RANK; rank++) {
        expect(ranked({ [skill]: rank }, name), `${name} at rank ${rank}`).toBeCloseTo(n[name] + n[`${name}Rank`] * (rank - 1), 9);
        // Asked about by rank, whatever the climber has.
        expect(ranked({}, name, rank)).toBe(ranked({ [skill]: rank }, name));
      }
      // Another skill's rank changes nothing.
      const other = CLASS_SKILLS[SKILLS[skill].classId].find((id) => id !== skill)!;
      expect(ranked({ [other]: SKILL_MAX_RANK }, name)).toBe(n[name]);
    }
  });

  it('shortens the cooldown of a timed skill that says so, and never to nothing', () => {
    const timed = Object.values(SKILLS).filter((s) => s.kind === 'cooldown');
    expect(timed.filter((s) => s.cooldownRank).length).toBeGreaterThan(0);
    for (const skill of timed) {
      const c = newCharacter(skill.classId);
      const first = skillCooldown(heroStats(c), skill.id);
      for (let rank = 2; rank <= SKILL_MAX_RANK; rank++) {
        c.skillRanks = { [skill.id]: rank };
        const now = skillCooldown(heroStats(c), skill.id);
        const base = Math.max(0.5, skill.cooldown! - (skill.cooldownRank ?? 0) * (rank - 1));
        expect(now / first, `${skill.id} at rank ${rank}`).toBeCloseTo(base / skill.cooldown!, 6);
        expect(now).toBeGreaterThan(0);
        // The same answer when asked about a rank the climber does not have.
        expect(skillCooldown(heroStats(newCharacter(skill.classId)), skill.id, rank)).toBeCloseTo(now, 9);
      }
    }
  });

  it('shows in the skill\'s description and in what the next rank brings', () => {
    for (const classId of CLASS_IDS) {
      for (const id of CLASS_SKILLS[classId]) {
        const c = newCharacter(classId);
        const gain = rankGain(c, id);
        // Every rank of the five changes something a player can read.
        expect(gain, `${id} rank 2`).toMatch(/\(now .+\)/);
        c.skillRanks = { [id]: SKILL_MAX_RANK };
        expect(rankGain(c, id), `${id} at the top`).toBe('');
        expect(skillText(c, id)).not.toBe(skillText(newCharacter(classId), id));
      }
      for (const id of alterations(classId)) expect(rankGain(newCharacter(classId), id), id).toBe('');
    }
    const knight = newCharacter('knight');
    expect(skillText(knight, 'cleave')).toContain(pct(ranked({}, 'cleave')));
    expect(rankGain(knight, 'cleave')).toBe(`${pct(ranked({}, 'cleave', 2))} power (now ${pct(ranked({}, 'cleave'))})`);
    knight.skillRanks = { cleave: 3 };
    expect(skillText(knight, 'cleave')).toContain(pct(ranked({ cleave: 3 }, 'cleave')));
    // The description of another rank, for the button that buys it.
    expect(skillText(knight, 'cleave', undefined, undefined, 4)).toContain(pct(ranked({}, 'cleave', 4)));
    const wright = newCharacter('spellwright');
    expect(skillText(wright, 'meteor')).toContain(pct(ranked({}, 'meteor')));
    // A timed skill's next rank names the shorter cooldown too.
    expect(rankGain(wright, 'meteor')).toMatch(/every .+s \(now .+s\)/);
    // The alterations are described with their own numbers.
    const n = skillNumbers();
    expect(skillText(knight, 'executioner')).toContain(pct(n.execute));
    expect(skillText(knight, 'rend')).toContain(pct(n.rendOpen));
    expect(skillText(knight, 'warcry')).toContain(pct(n.warcry));
    expect(skillText(wright, 'wildfire')).toContain(pct(n.wildfire));
    expect(skillText(wright, 'quicken')).toContain(pct(n.quicken));
  });

  it('is what combat uses', () => {
    // Second Wind heals more at a higher rank.
    const healed = (rank: number) => {
      const g = leveled('knight', 10);
      hero(g).skills = ['secondwind'];
      hero(g).skillRanks = rank > 1 ? { secondwind: rank } : {};
      const { run } = holding(g);
      run.enemy!.timer = 1e9;
      const max = heroStats(hero(g)).maxHp;
      run.hp = Math.floor(max * skillNumbers().secondwindBelow) - 1;
      run.cds.secondwind = 0;
      const before = run.hp;
      step(g, 0.001);
      expect(run.acts.some((a) => a.kind === 'secondwind')).toBe(true);
      return { gain: run.hp - before, max };
    };
    for (const rank of [1, 3, SKILL_MAX_RANK]) {
      const { gain, max } = healed(rank);
      expect(gain, `rank ${rank}`).toBeCloseTo(Math.round(max * ranked({ secondwind: rank }, 'secondwind')), 0);
    }
    // Shield Bash stuns for longer.
    const stunned = (rank: number) => {
      const g = leveled('knight', 10);
      hero(g).skills = ['bash'];
      hero(g).skillRanks = rank > 1 ? { bash: rank } : {};
      const { run, e } = holding(g);
      run.cds.bash = 0;
      step(g, 0.001);
      return e.stun;
    };
    expect(stunned(1)).toBeCloseTo(ranked({}, 'bashStun'), 1);
    expect(stunned(4)).toBeCloseTo(ranked({ bash: 4 }, 'bashStun'), 1);
    // A ward holds more.
    const warded = (rank: number) => {
      const g = leveled('spellwright', 10);
      hero(g).skills = ['ward'];
      hero(g).form.offhand = 'orb';
      hero(g).skillRanks = rank > 1 ? { ward: rank } : {};
      const { run } = holding(g);
      run.enemy!.timer = 1e9;
      run.ward = 0;
      run.cds.ward = 0;
      step(g, 0.001);
      return { ward: run.ward, max: heroStats(hero(g)).maxHp };
    };
    for (const rank of [1, 5]) {
      const { ward, max } = warded(rank);
      expect(ward, `rank ${rank}`).toBe(Math.round(max * ranked({ ward: rank }, 'ward')));
    }
  });

  it('makes Iron Will hold against bigger hits', () => {
    const c = newCharacter('knight');
    const stats = heroStats(c);
    const least = (rank: number) => blockShare(stats.armor, 100 * ranked({ ironwill: rank }, 'ironwillMaxHit'));
    expect(least(SKILL_MAX_RANK)).toBeGreaterThan(least(1));
    expect(ranked({ ironwill: SKILL_MAX_RANK }, 'ironwillMaxHit')).toBeGreaterThan(0);
    expect(ranked({ ironwill: SKILL_MAX_RANK }, 'ironwill')).toBeGreaterThan(ranked({}, 'ironwill'));
  });

  it('counts in the forecast key, as a learned alteration does', () => {
    const g = atGate();
    const c = hero(g);
    c.trained = 10;
    const keys = new Set([buildKey(c, 'crooked')]);
    rankUp(g, 'ironwill');
    keys.add(buildKey(c, 'crooked'));
    learn(g, 'riposte');
    keys.add(buildKey(c, 'crooked'));
    expect(keys.size).toBe(3);
    // Training alone changes nothing a forecast would see.
    c.trained++;
    expect(keys.has(buildKey(c, 'crooked'))).toBe(true);
  });
});

describe('a build', () => {
  it('is points and forms: applying one leaves skills, ranks and trainings as they are', () => {
    const g = leveled('knight', 3);
    const c = hero(g);
    c.trained = 5;
    rankUp(g, 'bash');
    learn(g, 'rend');
    const before = JSON.stringify([c.skills, c.skillRanks, c.trained]);
    const build = { points: { health: 1, armor: 0, power: 1, speed: 0 }, form: { ...c.form, weapon: 'axe' } };
    expect(buildProblem(g, build)).toBeNull();
    expect(applyBuild(g, build)).toBe(true);
    expect(c.points).toEqual(build.points);
    expect(c.form.weapon).toBe('axe');
    expect(JSON.stringify([c.skills, c.skillRanks, c.trained])).toBe(before);
    // A build copied from another climber cannot bring its skills along: they are not part of it.
    expect(Object.keys(build).sort()).toEqual(['form', 'points']);
  });
});

describe('the alterations in a fight', () => {
  it('Rend: Cleave leaves a wound that makes the enemy take more damage', () => {
    const cleaving = (rend: boolean) => {
      const g = leveled('knight', 10);
      hero(g).skills = rend ? ['cleave', 'rend'] : ['cleave'];
      const run = inFight(g);
      const e = run.enemy!;
      e.hp = e.maxHp = 1e9;
      // The next hit is the wide one.
      run.cleave = 1e9;
      run.swing = 0.999;
      step(g, 0.05);
      return { g, run, e };
    };
    const plain = cleaving(false);
    expect(plain.run.acts.map((a) => a.kind)).toContain('cleave');
    expect(plain.run.acts.map((a) => a.kind)).not.toContain('rend');
    expect(plain.e.open).toBeLessThanOrEqual(0);
    const { g, run, e } = cleaving(true);
    // The move is reported as Rend's, so the room shows the cut.
    expect(run.acts.map((a) => a.kind)).toContain('rend');
    expect(run.acts.map((a) => a.kind)).not.toContain('cleave');
    expect(e.open).toBeGreaterThan(skillNumbers().rendTime - 0.5);
    expect(e.open).toBeLessThanOrEqual(skillNumbers().rendTime);
    // A plain hit does not open one.
    const again = leveled('knight', 10);
    hero(again).skills = ['cleave', 'rend'];
    const calm = inFight(again);
    calm.enemy!.hp = calm.enemy!.maxHp = 1e9;
    calm.cleave = 0;
    calm.swing = 0.999;
    step(again, 0.05);
    expect(calm.acts.map((a) => a.kind)).toEqual(['attack']);
    expect(calm.enemy!.open).toBeLessThanOrEqual(0);
    // Hits while the wound is open land harder than the same hits without it.
    const hitFor = (open: number) => {
      const copy = JSON.parse(JSON.stringify(g)) as Game;
      copy.run!.enemy!.open = open;
      copy.run!.cleave = 0;
      copy.run!.swing = 0.999;
      const hp = copy.run!.enemy!.hp;
      step(copy, 0.05);
      return hp - copy.run!.enemy!.hp;
    };
    expect(hitFor(3) / hitFor(0)).toBeCloseTo(1 + skillNumbers().rendOpen, 1);
  });

  it('War Cry: a bash also makes the enemy hit softer for a while', () => {
    const bashing = (cry: boolean) => {
      const g = leveled('knight', 10);
      hero(g).skills = cry ? ['bash', 'warcry'] : ['bash'];
      const { run, e } = holding(g);
      run.hp = 1e6;
      run.cds.bash = 0;
      e.power = 100;
      step(g, 0.05);
      const kinds = run.acts.map((a) => a.kind);
      const weak = e.weak;
      let lost = 0;
      for (let t = 0; t < 5; t += 0.05) {
        const before = run.hp;
        step(g, 0.05);
        lost += Math.max(0, before - run.hp);
      }
      return { kinds, weak, lost };
    };
    const plain = bashing(false);
    const cry = bashing(true);
    expect(plain.kinds).toEqual(['bash']);
    expect(plain.weak).toBeLessThanOrEqual(0);
    expect(cry.kinds).toEqual(['warcry']);
    expect(cry.weak).toBeGreaterThan(skillNumbers().warcryTime - 0.5);
    expect(plain.lost).toBeGreaterThan(0);
    expect(cry.lost).toBeLessThan(plain.lost * 0.8);
  });

  it('Glacial Tomb: Frost Script freezes the enemy instead of slowing it', () => {
    const n = skillNumbers();
    const casting = (tomb: boolean, steady = 0) => {
      const g = leveled('spellwright', 20);
      hero(g).skills = tomb ? ['frost', 'tomb'] : ['frost'];
      const { run, e } = holding(g);
      e.steady = steady;
      run.cds.frost = 0;
      step(g, 0.05);
      return { kinds: run.acts.map((a) => a.kind), e };
    };
    const plain = casting(false);
    expect(plain.kinds).toEqual(['frost']);
    expect(plain.e.slow).toBeGreaterThan(n.frostTime - 0.5);
    expect(plain.e.stun).toBeLessThanOrEqual(0);
    expect(plain.e.frozen).toBeLessThanOrEqual(0);
    const frozen = casting(true);
    expect(frozen.kinds).toEqual(['tomb']);
    expect(frozen.e.frozen).toBeGreaterThan(n.tombStun - 0.5);
    expect(frozen.e.stun).toBeGreaterThan(n.tombStun - 0.5);
    expect(frozen.e.slow).toBeLessThanOrEqual(0);
    // An enemy just out of a stun cannot be frozen: it is slowed as before.
    const guarded = casting(true, 5);
    expect(guarded.kinds).toEqual(['tomb']);
    expect(guarded.e.stun).toBeLessThanOrEqual(0);
    expect(guarded.e.frozen).toBeLessThanOrEqual(0);
    expect(guarded.e.slow).toBeGreaterThan(n.frostTime - 0.5);
  });

  it('Wildfire: an ember\'s hit burns on for a share of it', () => {
    const casting = (wildfire: boolean) => {
      const g = leveled('spellwright', 8);
      hero(g).skills = wildfire ? ['ember', 'wildfire'] : ['ember'];
      const { run, e } = holding(g);
      run.cds.ember = 0;
      step(g, 0.05);
      expect(run.acts.map((a) => a.kind)).toEqual(['ember']);
      return { g, run, e, dealt: 1e9 - e.hp };
    };
    expect(casting(false).e.burn).toBeNull();
    const { g, e, dealt } = casting(true);
    expect(dealt).toBeGreaterThan(0);
    expect(e.burn).toMatchObject({ dmg: Math.max(1, Math.round((dealt * skillNumbers().wildfire) / 3)), ticks: 3 });
    // The burn then lands by itself, with the climber's hits still held back.
    const hp = e.hp;
    runUntil(g, () => e.burn === null, 5);
    expect(e.burn).toBeNull();
    expect(hp - e.hp).toBe(Math.max(1, Math.round((dealt * skillNumbers().wildfire) / 3)) * 3);
  });

  it('Quickened Ink: after a star falls the other spells come back sooner for a while', () => {
    const n = skillNumbers();
    const falling = (quicken: boolean) => {
      const g = leveled('spellwright', 8);
      hero(g).skills = quicken ? ['ember', 'meteor', 'quicken'] : ['ember', 'meteor'];
      const { run } = holding(g);
      run.cds.meteor = 0;
      run.cds.ember = 1000;
      step(g, 0.05);
      expect(run.acts.map((a) => a.kind)).toEqual(['meteor']);
      return { g, run };
    };
    const plain = falling(false);
    expect(plain.run.quick ?? 0).toBe(0);
    const tick = (run: Game['run'], g: Game, seconds: number) => {
      const before = { ember: run!.cds.ember, meteor: run!.cds.meteor };
      for (let t = 0; t < seconds - 1e-9; t += 0.05) step(g, 0.05);
      return { ember: before.ember - run!.cds.ember, meteor: before.meteor - run!.cds.meteor };
    };
    expect(tick(plain.run, plain.g, 1).ember).toBeCloseTo(1, 6);
    const { g, run } = falling(true);
    expect(run.quick).toBe(n.quickenTime);
    const quick = tick(run, g, 1);
    expect(quick.ember).toBeCloseTo(1 + n.quicken, 6);
    // The star's own cooldown is not hurried.
    expect(quick.meteor).toBeCloseTo(1, 6);
    // It wears off.
    tick(run, g, n.quickenTime);
    expect(run.quick).toBe(0);
    expect(tick(run, g, 1).ember).toBeCloseTo(1, 6);
  });

  it('Executioner: hits land harder on an enemy below half health', () => {
    const hit = (skills: string[], share: number) => {
      const g = leveled('knight', 10);
      hero(g).skills = skills;
      const run = inFight(g);
      const e = run.enemy!;
      e.maxHp = 1e9;
      e.hp = 1e9 * share;
      run.cleave = 0;
      run.swing = 0.999;
      const hp = e.hp;
      step(g, 0.05);
      return hp - e.hp;
    };
    const n = skillNumbers();
    const below = n.executeBelow * 0.8;
    expect(hit(['cleave', 'executioner'], below) / hit(['cleave'], below)).toBeCloseTo(1 + n.execute, 1);
    expect(hit(['cleave', 'executioner'], 1)).toBe(hit(['cleave'], 1));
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
    expect(run.ward).toBeLessThanOrEqual(heroStats(hero(g)).maxHp * skillNumbers().lifebind);
  });

  it('Siphon Verse heals for a share of the damage dealt', () => {
    const healed = (skills: string[]) => {
      const g = leveled('spellwright', 10);
      hero(g).skills = skills;
      const run = inFight(g);
      const e = run.enemy!;
      e.hp = e.maxHp = 1e9;
      e.timer = 1e9;
      const max = heroStats(hero(g)).maxHp;
      run.hp = max * 0.5;
      run.swing = 0.999;
      step(g, 0.05);
      return { gain: run.hp - max * 0.5, dealt: 1e9 - e.hp, regen: heroStats(hero(g)).regen * 0.05, leech: heroStats(hero(g)).fx.leech };
    };
    const with_ = healed(['siphon']);
    expect(with_.dealt).toBeGreaterThan(0);
    expect(with_.gain - with_.regen).toBeCloseTo(Math.max(1, Math.round(with_.dealt * (skillNumbers().siphon + with_.leech))), 6);
    const without = healed([]);
    expect(without.gain).toBeLessThan(with_.gain);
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
    expect(lost(['ember', 'ward'], 100)).toEqual({ hp: expect.closeTo(0, 0), ward: expect.closeTo(40 * (1 - skillNumbers().wardVenom), 0) });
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

describe('the moves a climb reports', () => {
  /** Every kind of move a climber of a class makes in four minutes of climbing. */
  const seen = (classId: ClassId, learned: string[], level = 40) => {
    const g = leveled(classId, level);
    hero(g).skills = tidySkills(classId, learned);
    // Sturdy enough to climb for a while, at a high level.
    if (level >= 40) hero(g).points = { health: 60, armor: 20, power: 37, speed: 0 };
    const kinds = new Set<string>();
    beginClimb(g);
    for (let t = 0; t < 240 && g.run!.phase !== 'gate'; t += 0.05) {
      step(g, 0.05);
      for (const act of g.run?.acts ?? []) kinds.add(act.kind);
    }
    return kinds;
  };

  it('are every skill of the five that fires, from the first climb', () => {
    // A new climber: its fights last long enough for the shield to take a blow.
    const knight = seen('knight', [], 1);
    for (const kind of ['attack', 'cleave', 'bash', 'bulwark', 'block']) expect(knight, kind).toContain(kind);
    for (const kind of ['rend', 'warcry']) expect(knight, kind).not.toContain(kind);
    const wright = seen('spellwright', [], 1);
    for (const kind of ['attack', 'ember', 'ward', 'frost', 'storm', 'meteor']) expect(wright, kind).toContain(kind);
    expect(wright).not.toContain('tomb');
  });

  it('show an altered move under the alteration\'s name, so the room plays its clip and sound', () => {
    const knight = seen('knight', ['rend', 'warcry']);
    for (const kind of ['rend', 'warcry']) expect(knight, kind).toContain(kind);
    for (const kind of ['cleave', 'bash']) expect(knight, kind).not.toContain(kind);
    const wright = seen('spellwright', ['tomb']);
    expect(wright).toContain('tomb');
    expect(wright).toContain('meteor');
    expect(wright).not.toContain('frost');
  });
});

describe('an older save', () => {
  /** A save as version 10 wrote it: a skill tree with a skill chosen in each open row. */
  function oldSave(change: (chars: Record<string, Record<string, unknown>>) => void) {
    const save = JSON.parse(JSON.stringify(atGate().save));
    save.version = SAVE_VERSION - 1;
    for (const c of Object.values(save.chars) as Record<string, unknown>[]) {
      delete c.skillRanks;
      delete c.trained;
      c.treeResets = 0;
    }
    change(save.chars);
    return save;
  }

  it('keeps every alteration it was using, as if trained for, and gets the five', () => {
    expect(SAVE_VERSION).toBe(11);
    const old = oldSave((chars) => {
      Object.assign(chars.knight, { level: 9, skills: ['cleave', 'warcry', 'riposte', 'unbroken', 'rend'], tree: { rend: 1 }, treeXp: 5000, treeResets: 2 });
      Object.assign(chars.spellwright, { skills: ['ember'] });
    });
    const save = migrateSave(old)!;
    expect(save.version).toBe(SAVE_VERSION);
    const c = save.chars.knight;
    for (const gone of ['tree', 'treeXp', 'treeResets']) expect(gone in c, gone).toBe(false);
    expect(c.level).toBe(9);
    expect(c.skills).toEqual(tidySkills('knight', ['warcry', 'riposte', 'unbroken', 'rend']));
    expect(c.skills.slice(0, 5)).toEqual(CLASS_SKILLS.knight);
    expect(c.skills.slice(5).sort()).toEqual(['rend', 'riposte', 'unbroken', 'warcry']);
    expect(c.skillRanks).toEqual({});
    const spent = ['warcry', 'riposte', 'unbroken', 'rend'].reduce((n, id) => n + SKILLS[id].cost!, 0);
    expect(skillPointsSpent(c)).toBe(spent);
    expect(c.trained).toBe(spent);
    expect(skillPoints(c)).toBe(0);
    // A climber with only its first skill gets the other four and nothing more.
    const w = save.chars.spellwright;
    expect(w.skills).toEqual(CLASS_SKILLS.spellwright);
    expect(w.trained).toBe(0);
    expect('treeResets' in w).toBe(false);
    // Once upgraded, nothing changes on the next load.
    expect(migrateSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('drops skills that are not the class\'s, and a list that is not a list', () => {
    const save = migrateSave(
      oldSave((chars) => {
        chars.knight.skills = ['ember', 'siphon', 'nothing', 7, 'executioner'];
        chars.spellwright.skills = 'all of them';
      }),
    )!;
    expect(save.chars.knight.skills).toEqual([...CLASS_SKILLS.knight, 'executioner']);
    expect(save.chars.knight.trained).toBe(SKILLS.executioner.cost);
    expect(save.chars.spellwright.skills).toEqual(CLASS_SKILLS.spellwright);
  });
});

describe('a save with broken skill numbers', () => {
  it('is put right on loading: ranks of the five within range, and never fewer trainings than points spent', () => {
    const raw = JSON.parse(JSON.stringify(atGate().save));
    Object.assign(raw.chars.knight, {
      skills: [...CLASS_SKILLS.knight, 'rend'],
      skillRanks: { cleave: 99, bash: 2.7, ironwill: -3, secondwind: 'four', bulwark: 1, ember: 4, rend: 5 },
      trained: -4,
    });
    Object.assign(raw.chars.spellwright, { skillRanks: [3, 3], trained: 'lots' });
    const save = migrateSave(raw)!;
    const c = save.chars.knight;
    // Only the five, whole, from 2 to the highest; rank 1 is not written down.
    expect(c.skillRanks).toEqual({ cleave: SKILL_MAX_RANK, bash: 2 });
    expect(c.trained).toBe(skillPointsSpent(c));
    expect(c.trained).toBe(SKILL_MAX_RANK - 1 + 1 + SKILLS.rend.cost!);
    expect(skillPoints(c)).toBe(0);
    expect(save.chars.spellwright.skillRanks).toEqual({});
    expect(save.chars.spellwright.trained).toBe(0);
    // Trainings past what is spent are kept, as whole numbers.
    const more = JSON.parse(JSON.stringify(save));
    more.chars.knight.trained = c.trained + 3.9;
    expect(migrateSave(more)!.chars.knight.trained).toBe(c.trained + 3);
    expect(skillPoints(migrateSave(more)!.chars.knight)).toBe(3);
  });
});

describe('the balance bot', () => {
  /** A climber at the gate with `trained` skill points and nothing else to spend. */
  const withPoints = (classId: ClassId, trained: number) => {
    const g = atGate(classId);
    hero(g).trained = trained;
    hero(g).xp = 0;
    g.save.gold = 0;
    manage(g);
    return hero(g);
  };
  /** What the first `count` entries of an order buy: the alterations learned and the rank of each of the five. */
  const bought = (classId: ClassId, order: readonly string[], count: number) => {
    const learned: string[] = [];
    const ranks: Record<string, number> = {};
    let cost = 0;
    for (const id of order.slice(0, count)) {
      cost += priceOf(id);
      if (SKILLS[id].alters) learned.push(id);
      else ranks[id] = (ranks[id] ?? 1) + 1;
    }
    return { skills: tidySkills(classId, learned), ranks, cost };
  };

  it('has a skill order for every class, of that class\'s skills, within what can be bought', () => {
    for (const classId of CLASS_IDS) {
      expect(botGaps(classId), classId).toEqual([]);
      const order = BOT_SKILLS[classId];
      expect(order.length).toBeGreaterThan(0);
      const whole = bought(classId, order, order.length);
      for (const id of order) expect(SKILLS[id].classId, id).toBe(classId);
      // No alteration twice, no skill past its highest rank.
      expect(whole.skills.length - CLASS_SKILLS[classId].length).toBe(order.filter((id) => SKILLS[id].alters).length);
      for (const [id, rank] of Object.entries(whole.ranks)) expect(rank, id).toBeLessThanOrEqual(SKILL_MAX_RANK);
      expect(whole.cost).toBeLessThanOrEqual(skillPointsInAll(classId));
    }
  });

  it('spends its skill points down the order, an entry at a time', () => {
    for (const classId of CLASS_IDS) {
      const order = BOT_SKILLS[classId];
      for (let count = 0; count <= order.length; count++) {
        const want = bought(classId, order, count);
        const c = withPoints(classId, want.cost);
        expect(c.skills, `${classId}, ${count} entries`).toEqual(want.skills);
        expect(c.skillRanks, `${classId}, ${count} entries`).toEqual(want.ranks);
        expect(skillPoints(c)).toBe(0);
      }
    }
  });

  it('keeps its points for an entry it cannot pay for yet', () => {
    for (const classId of CLASS_IDS) {
      const order = BOT_SKILLS[classId];
      const at = order.findIndex((id) => priceOf(id) > 1);
      expect(at, `${classId}: an alteration in the order`).toBeGreaterThanOrEqual(0);
      const before = bought(classId, order, at);
      const c = withPoints(classId, before.cost + priceOf(order[at]) - 1);
      expect(c.skills).toEqual(before.skills);
      expect(c.skillRanks).toEqual(before.ranks);
      expect(skillPoints(c)).toBe(priceOf(order[at]) - 1);
    }
  });

  it('past the end of the order, ranks its skills evenly and then learns what is left', () => {
    for (const classId of CLASS_IDS) {
      const order = BOT_SKILLS[classId];
      const whole = bought(classId, order, order.length);
      const five = CLASS_SKILLS[classId];
      const ranksLeft = five.reduce((n, id) => n + SKILL_MAX_RANK - (whole.ranks[id] ?? 1), 0);
      // A few points past the order go to the lowest ranks first.
      if (ranksLeft >= 2) {
        const c = withPoints(classId, whole.cost + 2);
        const least = Math.min(...five.map((id) => whole.ranks[id] ?? 1));
        const raised = five.filter((id) => rankOf(c.skillRanks, id) > (whole.ranks[id] ?? 1));
        expect(raised.length).toBeGreaterThan(0);
        for (const id of raised) expect(whole.ranks[id] ?? 1, id).toBeLessThanOrEqual(least + 1);
        expect(c.skills).toEqual(whole.skills);
      }
      // With every point there is, everything is bought.
      const all = withPoints(classId, skillPointsInAll(classId));
      expect(all.skills).toEqual(tidySkills(classId, alterations(classId)));
      expect(all.skillRanks).toEqual(Object.fromEntries(five.map((id) => [id, SKILL_MAX_RANK])));
      expect(skillPoints(all)).toBe(0);
    }
  });

  it('follows another order while one is laid over its own', () => {
    const first = alterations('knight').find((id) => id !== BOT_SKILLS.knight[0])!;
    try {
      overrideBotSkills({ knight: [first as SkillId, 'ironwill', 'ironwill'] });
      const c = withPoints('knight', priceOf(first) + 2);
      expect(c.skills).toEqual(tidySkills('knight', [first]));
      expect(c.skillRanks).toEqual({ ironwill: 3 });
      // A class without an override keeps its own order.
      const w = withPoints('spellwright', priceOf(BOT_SKILLS.spellwright[0]));
      expect(bought('spellwright', BOT_SKILLS.spellwright, 1)).toMatchObject({ skills: w.skills, ranks: w.skillRanks });
    } finally {
      overrideBotSkills(null);
    }
    const c = withPoints('knight', priceOf(BOT_SKILLS.knight[0]));
    expect(bought('knight', BOT_SKILLS.knight, 1)).toMatchObject({ skills: c.skills, ranks: c.skillRanks });
  });

  it('buys levels and trainings with its experience, and lets no training it cannot pay for hold a level up', () => {
    const g = atGate();
    const c = hero(g);
    // Plenty of both: it levels and trains, and spends the points it trained for.
    c.xp = xpToNext(1) + xpToNext(2) + trainCost(0).xp + trainCost(1).xp;
    g.save.gold = 1e9;
    manage(g);
    expect(c.level).toBeGreaterThan(1);
    expect(c.trained).toBeGreaterThan(0);
    expect(skillPointsSpent(c) + skillPoints(c)).toBe(c.trained);
    // No gold for training: the levels are still bought.
    const h = atGate();
    hero(h).xp = xpToNext(1) + xpToNext(2) + trainCost(0).xp;
    h.save.gold = 0;
    manage(h);
    expect(hero(h).trained).toBe(0);
    expect(hero(h).level).toBeGreaterThanOrEqual(3);
  });
});

describe('the skill dials', () => {
  it('cover training, the highest rank, every rank twin, cooldown steps and what alterations cost', () => {
    for (const id of ['SKILL_MAX_RANK', 'TRAIN_XP_BASE', 'TRAIN_XP_POWER', 'TRAIN_GOLD_SHARE']) expect(matchDials(id), id).toHaveLength(1);
    for (const [name] of RANKED_NUMBERS) {
      expect(matchDials(`skillnum.${name}`), name).toHaveLength(1);
      expect(matchDials(`skillnum.${name}Rank`), `${name}Rank`).toHaveLength(1);
    }
    for (const skill of Object.values(SKILLS)) {
      expect(matchDials(`skill.${skill.id}.cooldownRank`), skill.id).toHaveLength(skill.cooldownRank === undefined ? 0 : 1);
      expect(matchDials(`skill.${skill.id}.cost`), skill.id).toHaveLength(skill.alters ? 1 : 0);
    }
    // The tree's dials went with the tree.
    expect(matchDials('row.*')).toEqual([]);
  });

  it('change the game while a set is laid over them, and leave it as it was after', () => {
    const before = { train: trainCost(3), all: skillPointsInAll('knight'), cd: skillCooldown(heroStats(newCharacter('knight')), 'bash', 3), cost: SKILLS.rend.cost!, cleave: ranked({}, 'cleave', 4) };
    try {
      applyTuning({ TRAIN_XP_BASE: { x: 2 }, SKILL_MAX_RANK: { add: 1 }, 'skill.bash.cooldownRank': { x: 2 }, 'skill.rend.cost': { add: 1 }, 'skillnum.cleaveRank': { x: 2 } });
      expect(trainCost(3).xp).toBeGreaterThan(before.train.xp * 1.9);
      expect(trainCost(3).gold).toBeGreaterThan(before.train.gold);
      expect(skillPointsInAll('knight')).toBe(before.all + CLASS_SKILLS.knight.length + 1);
      expect(skillCooldown(heroStats(newCharacter('knight')), 'bash', 3)).toBeLessThan(before.cd);
      expect(SKILLS.rend.cost).toBe(before.cost + 1);
      expect(ranked({}, 'cleave', 4) - ranked({}, 'cleave')).toBeCloseTo((before.cleave - ranked({}, 'cleave')) * 2, 9);
      // A climber can be ranked up to the new highest rank.
      const g = atGate();
      hero(g).trained = 99;
      let ranks = 1;
      while (!rankUp(g, 'cleave')) ranks++;
      expect(ranks).toBe(SKILL_MAX_RANK);
    } finally {
      resetTuning();
    }
    expect({ train: trainCost(3), all: skillPointsInAll('knight'), cd: skillCooldown(heroStats(newCharacter('knight')), 'bash', 3), cost: SKILLS.rend.cost!, cleave: ranked({}, 'cleave', 4) }).toEqual(before);
  });
});
