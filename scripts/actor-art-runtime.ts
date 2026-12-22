/** Native actor catalogs and renderer exports for offline asset reproduction and approval checks; never imported by the game. */
import { CLASSES, CLASS_IDS, ENEMIES, SUMMITS, finalOf } from '../src/game/data';
import { PIECES } from '../src/game/types';
import { MONSTER_PARTS, climberLook, lookPart, moonArt } from '../src/ui/lantern';
import { ART } from '../src/ui/sprites';
import { FOE_RIGS } from '../src/render/foes';
import { HERO_RIGS } from '../src/render/hero';
import { enemySizeOf } from '../src/ui/climbView';

export * as sprites from '../src/ui/sprites';
export * as bitmaps from '../src/render/bitmaps';
export * as sim from '../src/game/sim';
export * as gearArt from '../src/ui/gearArt';
export { CLASS_IDS, CLASS_SKILLS, SKILLS } from '../src/game/data';
export { FOE_RIGS, HERO_RIGS };
export { drawPart, drawFoe, newLook } from '../src/render/figure';
export { drawHero, newHeroLook, HERO_BOX, heroPlace } from '../src/render/hero';
export { MOVE_LOOKS, foeLook } from '../src/render/looks';
export { moonPose } from '../src/render/moonPose';
export { drawFx, startFx, playFx } from '../src/render/fx';
export { moveFx, wardAura, bulwarkAura } from '../src/render/effects';
export { enemySizeOf, enemyLeftOf, heroView, HERO_FRONT, ENEMY_MID, aimAt } from '../src/ui/climbView';

export const MONSTER_CATALOG = [
  ...Object.values(ENEMIES).flatMap(enemy => [false, true].map(moon => ({ id: `${enemy.id}${moon ? '-moon' : ''}`, type: enemy.id, moon, boss: !!enemy.boss, final: false, size: enemySizeOf({ type: enemy.id, boss: enemy.boss }) }))),
  ...SUMMITS.map(tower => {
    const type = finalOf(tower.id)!.wears;
    return { id: type, type, moon: !!tower.moon, boss: true, final: true, size: enemySizeOf({ type, boss: true }) };
  }),
];
/** The climbers the approval covers: the secret one came after it, and waits for the owner's eye by himself (docs/specs/clown.md, Q2). */
const COVERED = CLASS_IDS.filter(id => CLASSES[id].joins !== 'found');
export const CLIMBER_CATALOG = COVERED.map(id => ({ id, parts: HERO_RIGS[id].parts.map(part => part.art), uniformLooks: Array.from({ length: 10 }, (_, worn) => climberLook(id, { weapon: worn, offhand: worn, armor: worn })) }));
const gearKeys = COVERED.flatMap(id => PIECES.flatMap(piece => Array.from({ length: 10 }, (_, worn) => worn).flatMap(worn => HERO_RIGS[id].parts.map(part => part.art).filter(part => {
  const base = { weapon: 0, offhand: 0, armor: 0 };
  return lookPart(part, { ...base, [piece]: 1 }) !== lookPart(part, base);
}).map(part => lookPart(part, { weapon: 0, offhand: 0, armor: 0, [piece]: worn })))));
export const ACTOR_SPRITE_KEYS = [...new Set([
  ...Object.entries(MONSTER_PARTS).flatMap(([type, parts]) => [type, ...(ART[type + 'Icon'] ? [type + 'Icon'] : []), ...parts.flatMap(part => [type + part, moonArt(type + part)])]),
  ...CLIMBER_CATALOG.flatMap(climber => [climber.id, ...climber.parts, ...climber.uniformLooks]),
  ...gearKeys,
])];
