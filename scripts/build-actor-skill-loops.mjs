/** Re-record all committed Skills lessons through the real simulation and native renderer, with matched source timing and the selected Forged II materials. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { runnerImport } from 'vite';
import { ROOT, OUT, TINT, canvas, createCanvas, setOption, sha } from './actor-art-tools.mjs';

const OPTIONS = [{ id: 'forged' }];
const approval = JSON.parse(await readFile(path.join(ROOT, 'docs/actor-graphics-approval.json'), 'utf8'));
const exec = promisify(execFile), check = process.argv.includes('--check');
const onlyAt = process.argv.indexOf('--only');
const only = onlyAt < 0 ? null : new Set(process.argv[onlyAt + 1].split(','));
const DT = 1 / 60, BEFORE = 6, CROP = { x: 190, y: 200, width: 440, height: 200 }, SCALE = 2;
const LOW = new Set(['secondwind', 'beads', 'ironwill']);
const METHOD = 'Controlled native lesson: real fixed-step simulation events, original rig/effect renderer, plain source-recorder background; not a browser or played-save capture.';
globalThis.document = { createElement(kind) { assert.equal(kind, 'canvas'); return createCanvas(1, 1); } };
const game = (await runnerImport(path.join(ROOT, 'scripts/actor-art-runtime.ts'))).module;
const loopDir = path.join(ROOT, 'src/ui/upgrades/loops');
// The lessons with an approved Enhanced version: a loop made since (the secret climber's) has none to hold it to.
const ids = approval.assets.filter(a => a.kind === 'skill').map(a => a.id).sort();
assert.equal(ids.length, 21, 'Every approved Skills lesson must be included');

const INSPECT = `
import sys, json
from PIL import Image, features
out=[]
for file in sys.argv[1:]:
 im=Image.open(file); delays=[]
 for i in range(im.n_frames):
  im.seek(i); im.load(); delays.append(im.info.get('duration',0))
 out.append(dict(width=im.width,height=im.height,frames=im.n_frames,frameDelaysMs=delays,durationMs=sum(delays),loop=im.info.get('loop',0)))
print(json.dumps(dict(pillow=Image.__version__,webp=features.version('webp'),files=out)))
`;
const inspect = async files => JSON.parse((await exec('python3', ['-I', '-c', INSPECT, ...files], { maxBuffer: 8e6 })).stdout);
const originals = await inspect(ids.map(id => path.join(loopDir, `${id}.webp`)));
const metadata = Object.fromEntries(ids.map((id, i) => [id, originals.files[i]]));
for (const m of originals.files) {
  assert.equal(m.width, 880); assert.equal(m.height, 400);
  assert.ok(m.frameDelaysMs.every(d => d === 50), 'Review step follows the current 20fps source cadence');
}

/** Hold only lesson controls, as the original recorder does; acts, status, poses and damage are produced by sim.step. */
function lesson(id) {
  const skill = game.SKILLS[id], base = skill.alters ?? id;
  const classId = game.CLASS_IDS.find(c => game.CLASS_SKILLS[c].includes(base));
  assert.ok(classId && skill, `Uncatalogued Skills loop ${id}`);
  const seed = 0x7151 + game.CLASS_IDS.indexOf(classId), g = game.sim.newGame(seed);
  game.sim.chooseClass(g, classId);
  const c = game.sim.hero(g); c.level = 12;
  if (skill.alters) c.skills.push(id);
  assert.ok(game.sim.enterTower(g)); game.sim.beginClimb(g);
  const nth = game.SKILLS[base].kind === 'nth', passive = id === 'ironwill';
  const kind = skill.alters && !skill.move ? base : id;
  const frames = metadata[id].frames, steps = [], frameSteps = [], events = [];
  let ready = false, fightTicks = 0, trigger = null, triggerFrame = -1, priorAct = 0;
  const controls = {
    seed, classId, level: 12, learnedAlteration: skill.alters ? id : null, baseSkill: base,
    gear: { weapon: 0, offhand: 0, armor: 0 }, enemyHealth: 1e12, enemyTimer: 99,
    otherCooldowns: 99, nonTargetNthCountersHeld: !nth, belowThresholdHealthShare: LOW.has(id) ? .3 : null,
    warmFightSeconds: 1.5, simulationStepSeconds: DT, beforeFrames: BEFORE,
  };
  for (let tick = 0; tick < 60 * 75; tick++) {
    const r = g.run;
    if (r.enemy) { r.enemy.hp = r.enemy.maxHp = controls.enemyHealth; r.enemy.timer = controls.enemyTimer; }
    if (r.phase === 'fight') fightTicks++;
    const stats = game.sim.statsAt(g);
    if (!ready && fightTicks >= 90) {
      ready = true;
      if (game.SKILLS[base].kind === 'cooldown') r.cds[base] = game.sim.skillCooldown(stats, base) * .5;
    }
    for (const name of game.CLASS_SKILLS[classId]) if (game.SKILLS[name].kind === 'cooldown' && (!ready || name !== base)) r.cds[name] = 99;
    if (!ready || !nth) { r.hits = 0; r.plain = 0; r.cleave = 0; }
    // Let a genuine heal remain visible after it fires; the low-health condition is set only until the target is observed.
    if (ready && LOW.has(id) && (!trigger || passive)) r.hp = Math.min(r.hp, stats.maxHp * .3);
    else if (!LOW.has(id) || !ready) r.hp = stats.maxHp;
    game.sim.step(g, DT);
    assert.ok(g.run && g.run.phase !== 'dead', `${id}: controlled lesson must remain alive`);
    const run = g.run, view = game.heroView(run, c, game.sim.statsAt(g));
    const fresh = run.acts.filter(a => a.id > priorAct);
    for (const a of fresh) events.push({ ...a, tick });
    if (fresh.length) priorAct = fresh[fresh.length - 1].id;
    if (ready && !trigger) {
      const event = fresh.find(a => a.kind === kind && !a.echo);
      if (passive && view.ironwill) trigger = { type: 'native-passive-health-threshold', tick, hp: run.hp, maxHp: stats.maxHp, thresholdShare: game.sim.skillNumbers().ironwillBelow, ironwill: true };
      else if (event) trigger = { type: 'native-run-act', tick, event: { ...event }, burning: !!run.enemy?.burn };
    }
    steps.push({ tick, now: (tick + 1) * DT * 1000, run: structuredClone(run), view });
    if (tick % 3 === 2) {
      frameSteps.push(tick);
      if (trigger && triggerFrame < 0) triggerFrame = frameSteps.length - 1;
      if (triggerFrame >= BEFORE && frameSteps.length >= triggerFrame - BEFORE + frames) break;
    }
  }
  assert.ok(trigger, `${id}: no actual native trigger observed`);
  if (id === 'wildfire') assert.equal(trigger.burning, true, 'Wildfire must be Ember with its actual burning state');
  assert.ok(triggerFrame >= BEFORE, `${id}: insufficient pre-trigger frames`);
  const take = frameSteps.slice(triggerFrame - BEFORE, triggerFrame - BEFORE + frames);
  assert.equal(take.length, frames);
  assert.ok(take.every((t, i) => i === 0 || t - take[i - 1] === 3));
  const recipe = {
    controls, trigger, sourceRecorder: 'scripts/upgrades-art/loops.cjs', method: METHOD,
    targetKind: kind, actualEnemy: { type: steps[take[0]].run.enemy.type, name: steps[take[0]].run.enemy.name },
    startTick: take[0], endTick: take.at(-1), frameTicks: take,
    events: events.filter(a => a.tick >= take[0] - 60 && a.tick <= take.at(-1)),
    timeline: take.map(t => {
      const { run, view } = steps[t];
      return { tick: t, time: run.time, phase: run.phase, heroHp: run.hp, ward: run.ward, bulwark: run.bulwark, ironwill: view.ironwill, pose: view.pose, actId: view.actId, enemyHurtSeq: run.enemyHurtSeq, enemy: { type: run.enemy.type, stun: run.enemy.stun, slow: run.enemy.slow, frozen: run.enemy.frozen, burn: run.enemy.burn ?? null, open: run.enemy.open, weak: run.enemy.weak } };
    }),
  };
  return { id, name: skill.name, classId, character: structuredClone(c), steps, take, recipe };
}

/** The display bookkeeping from FxLayer/FoeFigure, consuming native state without manufacturing a pose or event. */
function follow(state, shot, character) {
  const { run, view: v, now } = shot, l = state.hero;
  const moveKey = `${v.move}${v.move === 'walk-out' && v.alt ? ' alt' : ''}`;
  if (state.moveKey !== moveKey) { state.moveKey = moveKey; l.move = v.move; l.moveAt = now; }
  if (v.timed) l.moveFor = Math.max(.05, run.phaseDuration);
  if (v.actId !== l.actId || (v.pose === null) !== (l.act === null)) { l.actId = v.actId; l.act = v.pose; l.actAt = v.pose ? now : null; }
  if (run.heroHurtSeq !== l.hurtSeq) { l.hurtSeq = run.heroHurtSeq; l.hurtAt = run.heroHurtSeq > 0 ? now : null; }
  const stance = v.cheer ? 'cheer' : v.moving ? 'moving' : 'idle';
  if (stance !== l.stance) l.stanceAt = now;
  l.stance = stance; l.bulwark = v.bulwark; l.ironwill = v.ironwill; l.poisoned = !!run.poison;
  if (run.ward > 0 && state.wardAt === null) state.wardAt = now;
  if (run.ward <= 0) state.wardAt = null;
  if (run.bulwark && state.bulwarkAt === null) state.bulwarkAt = now;
  if (!run.bulwark) state.bulwarkAt = null;
  const e = run.enemy;
  if (e) {
    if (!state.foe) state.foe = game.newLook(game.FOE_RIGS[e.type], game.enemySizeOf(e), now, e.type);
    const f = state.foe;
    f.reach = (game.HERO_FRONT - (game.ENEMY_MID - f.size / 2)) / f.size;
    if (run.enemyHurtSeq !== state.hurtId) { state.hurtId = run.enemyHurtSeq; f.hurtAt = state.hurtId > 0 ? now : null; }
    if (run.enemyAttackSeq !== state.foeAct) { state.foeAct = run.enemyAttackSeq; f.actAt = state.foeAct > 0 ? now : null; }
    f.actB = run.enemyAttackSeq > 0 && run.enemyAttackSeq % 2 === 0;
    const stunned = e.stun > 0, frozen = e.frozen > 0;
    if (stunned && !f.stunned) f.pausedSince = now;
    if (!stunned && f.stunned && f.pausedSince !== null) { f.pausedFor += now - f.pausedSince; f.pausedSince = null; }
    f.stunned = stunned; f.elite = !!e.elite; f.tainted = !!e.tainted && !e.final; f.moon = !!e.moon; f.chilled = e.slow > 0;
    if (frozen && !f.status.frozen) f.frozenAt = now;
    f.status = { stunned, frozen, slowed: f.chilled, burning: !!e.burn, wounded: e.open > 0, charging: !!e.charging, stone: (e.stone ?? 0) > 0 };
    for (const a of run.acts.filter(a => a.id > state.lastAct)) {
      const node = game.moveFx(character.classId, a.kind, { ey: game.aimAt(e), alt: a.id % 2 === 1, drain: game.sim.uses(character, 'siphon') && !!game.MOVE_LOOKS[a.kind].drains, still: false });
      if (node) state.moves.push(game.startFx(node, now, 1));
      state.lastAct = a.id;
    }
  }
  state.moves = state.moves.filter(f => (now - f.at) / 1000 <= f.life + .05);
}

function draw(state, shot) {
  const c = canvas(880, 400, '#1b1636'), g = c.getContext('2d'), { now, run } = shot;
  g.setTransform(SCALE, 0, 0, SCALE, -CROP.x * SCALE, -CROP.y * SCALE);
  // The committed recorder's plain scene and floor bands, expressed directly in native room pixels.
  for (const [color, y, h] of [['#0e0b1c', 0, 200], ['#1b1636', 200, 178], ['#29254d', 378, 4], ['#111024', 382, 10], ['#13101f', 392, 48]]) {
    g.fillStyle = color; g.fillRect(0, y, 840, h);
  }
  g.fillStyle = 'rgba(11,10,20,.45)';
  g.fillRect(298 - 112 / 3, 382, 112 * 2 / 3, 6);
  const e = run.enemy;
  if (e && state.foe) {
    const size = game.enemySizeOf(e), left = game.enemyLeftOf(e), top = 380 - size - (game.foeLook(e.type).lift ?? 0);
    g.fillRect(left + size * .1, 382, size * .8, 6);
    g.save(); g.translate(left, top); game.drawFoe(g, state.foe, now, SCALE, false); g.restore();
  }
  const apx = SCALE * 2 / 3;
  g.setTransform(apx, 0, 0, apx, (250 - 200 * 2 / 3 - CROP.x) * SCALE, (380 - 594 * 2 / 3 - CROP.y) * SCALE);
  const aura = (node, at) => {
    g.save(); const o = game.heroPlace(g, state.hero, now);
    if (o > 0) game.drawFx(g, node, (now - at) / 1000, 1, apx, { ...TINT, o }, 'plain');
    g.restore();
  };
  if (state.wardAt !== null) aura(game.wardAura(false), state.wardAt);
  game.drawHero(g, state.hero, now, apx, false);
  if (state.bulwarkAt !== null) aura(game.bulwarkAura(false), state.bulwarkAt);
  for (const fx of state.moves) game.playFx(g, fx, now, apx);
  return c;
}

const PACK = `
import sys,json,hashlib
from pathlib import Path
from PIL import Image
folder,file,delays=sys.argv[1:]
frames=[Image.open(p).convert('RGB') for p in sorted(Path(folder).glob('*.png'))]
frames[0].save(file,save_all=True,append_images=frames[1:],duration=json.loads(delays),loop=0,lossless=True,quality=80,method=6,allow_mixed=False)
im=Image.open(file); actual=[]; hashes=[]
for i in range(im.n_frames):
 im.seek(i);im.load();actual.append(im.info.get('duration',0)); hashes.append(hashlib.sha256(im.convert('RGBA').tobytes()).hexdigest())
print(json.dumps(dict(frames=im.n_frames,frameDelaysMs=actual,width=im.width,height=im.height,rgbaFrameSha256=hashes)))
`;

const reviewDir = path.join(OUT, 'skills');
await mkdir(reviewDir, { recursive: true });
const temp = await mkdtemp(path.join(OUT, '.skill-frames-'));
const entries = [], assets = [];
try {
  for (const id of ids.filter(id => !only || only.has(id))) {
    const seq = lesson(id), meta = metadata[id], source = `src/ui/upgrades/loops/${id}.webp`;
    const sourceBytes = await readFile(path.join(ROOT, source));
    const recipeText = JSON.stringify(seq.recipe, null, 2) + '\n';
    const expected = approval.assets.find(asset => asset.kind === 'skill' && asset.id === id);
    assert.ok(expected, `Unselected Skills lesson ${id}`);
    assert.equal(sha(recipeText), expected.recipeSha256, `${id}: native lesson recipe changed`);
    const recipe = `skills/recipes/${id}.json`;
    if (!check) { await mkdir(path.join(OUT, 'skills/recipes'), { recursive: true }); await writeFile(path.join(OUT, recipe), recipeText); }
    const jobs = [];
    const entry = { id, name: seq.name, classId: seq.classId, images: {}, frames: meta.frames, frameDurationMs: 50, frameDelaysMs: meta.frameDelaysMs, durationMs: meta.durationMs, method: METHOD, recipe: { file: recipe, sha256: sha(recipeText) }, source: { file: source, sha256: sha(sourceBytes), bytes: sourceBytes.length, ...meta }, trigger: seq.recipe.trigger };
    for (const option of OPTIONS) {
      setOption(game, option.id);
      const folder = path.join(temp, `${id}-${option.id}`); await mkdir(folder);
      const state = { hero: game.newHeroLook(game.HERO_RIGS[seq.classId], 0), foe: null, hurtId: 0, foeAct: 0, lastAct: 0, moveKey: '', wardAt: null, bulwarkAt: null, moves: [] };
      state.hero.looks = { weapon: 0, offhand: 0, armor: 0 };
      const take = new Set(seq.take), rawHashes = [];
      let frame = 0;
      for (const shot of seq.steps) {
        follow(state, shot, seq.character);
        if (!take.has(shot.tick)) continue;
        const c = draw(state, shot), png = await c.encode('png');
        rawHashes.push(sha(Buffer.from(c.getContext('2d').getImageData(0, 0, 880, 400).data)));
        await writeFile(path.join(folder, `${String(frame).padStart(3, '0')}.png`), png);
        if ([6, 10, meta.frames - 1].includes(frame) && !check) await writeFile(path.join(reviewDir, `${id}-${option.id}-${frame}.png`), png);
        frame++;
      }
      assert.equal(frame, meta.frames);
      const encodedFile = path.join(temp, `${id}-${option.id}.webp`);
      jobs.push((async () => {
        const encoded = JSON.parse((await exec('python3', ['-I', '-c', PACK, folder, encodedFile, JSON.stringify(meta.frameDelaysMs)], { maxBuffer: 2e6 })).stdout);
        assert.equal(encoded.width, meta.width); assert.equal(encoded.height, meta.height);
        assert.equal(encoded.frames, meta.frames, `${id}/${option.id}: encoded frames changed`);
        assert.deepEqual(encoded.frameDelaysMs, meta.frameDelaysMs, `${id}/${option.id}: delays changed`);
        assert.deepEqual(encoded.rgbaFrameSha256, rawHashes, `${id}/${option.id}: lossless frame changed`);
        const bytes = await readFile(encodedFile), file = `skills/${id}-${option.id}.webp`;
        const output = `src/ui/actors/forged/skills-${id}.webp`;
        assert.equal(sha(bytes), expected.encodedSha256, `${id}: regenerated clip differs from the selected review`);
        assert.deepEqual(rawHashes, expected.rgbaFrameSha256, `${id}: selected rendered frames changed`);
        assert.deepEqual(meta.frameDelaysMs, expected.frameDelaysMs, `${id}: selected timing changed`);
        if (check) {
          if (output) assert.deepEqual(await readFile(path.join(ROOT, output)), bytes, `${output}: stale runtime clip`);
        } else {
          await writeFile(path.join(OUT, file), bytes);
          if (output) { await mkdir(path.dirname(path.join(ROOT, output)), { recursive: true }); await writeFile(path.join(ROOT, output), bytes); }
        }
        const image = { file, width: meta.width, height: meta.height, bytes: bytes.length, sha256: sha(bytes), frames: meta.frames, durationMs: meta.durationMs };
        entry.images[option.id] = image;
        return { id, option: option.id, source, output, review: file, ...image, frameDelaysMs: meta.frameDelaysMs, rgbaFrameSha256: rawHashes, exactRgba: true };
      })());
    }
    assets.push(...await Promise.all(jobs)); entries.push(entry);
    console.log(JSON.stringify({ id, frames: meta.frames, durationMs: meta.durationMs, trigger: seq.recipe.trigger.type, bytes: Object.fromEntries(OPTIONS.map(o => [o.id, entry.images[o.id].bytes])) }));
  }
} finally { await rm(temp, { recursive: true, force: true }); }

const totals = Object.fromEntries(OPTIONS.map(o => [o.id, assets.filter(a => a.option === o.id).reduce((n, a) => n + a.bytes, 0)]));
const manifest = {
  schema: 1, candidateId: approval.review.candidateId, method: METHOD, baseline: 'Matched original art rendered from the same controlled native states; committed old recorded clips remain untouched.',
  encoder: { pillow: originals.pillow, webp: originals.webp, lossless: true, quality: 80, method: 6 },
  sources: ['scripts/build-actor-skill-loops.mjs', 'scripts/actor-art-runtime.ts', 'scripts/actor-art-tools.mjs', 'src/game/sim.ts', 'src/game/moves.ts', 'src/ui/climbView.ts', 'src/render/hero.ts', 'src/render/figure.ts', 'src/render/effects.ts', 'src/ui/actorMaterials.ts', 'src/ui/climberRefinement.ts', 'src/ui/monsterRefinement.ts'],
  coverage: { lessons: entries.length, classes: game.CLASS_IDS, runtimeCandidates: assets.filter(a => a.output).length, matchedReviewClips: assets.length, nativeEventLessons: entries.filter(e => e.trigger.type === 'native-run-act').length, passiveThresholdLessons: entries.filter(e => e.trigger.type === 'native-passive-health-threshold').length, wildfireNativeBurn: entries.find(e => e.id === 'wildfire')?.trigger.burning ?? null, sourceTimingExact: true, losslessRgbaExact: true },
  budgets: { sourceBytes: entries.reduce((n, e) => n + e.source.bytes, 0), encodedBytes: totals, runtimeCandidateBytes: totals.forged, singleDecodedFrameBytes: 880 * 400 * 4, allFramesUpperBytesPerDirection: entries.reduce((n, e) => n + e.frames * 880 * 400 * 4, 0), note: 'Animated WebP decoder caching is browser-specific. All-frames figure is a conservative uncompressed upper bound, not a measured live browser allocation. Native geometry, animation cadence and per-item source duration are unchanged.' },
  skills: entries, assets,
};
const manifestFile = path.join(OUT, only ? 'skill-loop-manifest-partial.json' : 'skill-loop-manifest.json');
if (!check) await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ checked: check, ...manifest.coverage, ...manifest.budgets, manifest: path.relative(ROOT, manifestFile) }));
