/**
 * How each material looks: one of ten shapes (`mat_<shape>` in sprites.ts) in
 * its own tint, as the Upgrades design drew them.
 */

import { FINDS, MAT_NAME, TWINS } from '../game/data';

export interface MatArt {
  /** The sprite drawn for it. */
  icon: string;
  /** A CSS filter that tints the shape into this material, or '' for the shape's own colours. */
  filter: string;
}

const art = (shape: string, filter = ''): MatArt => ({ icon: `mat_${shape}`, filter });

/** Every material by id (a test checks each one in `MAT_NAME` has an entry). */
export const MAT_ART: Record<string, MatArt> = {
  gel: art('pearl', 'hue-rotate(100deg)'),
  hide: art('hide'),
  iron: art('iron'),
  wick: art('sinew', 'grayscale(1) brightness(1.6)'),
  lantern: art('pearl', 'hue-rotate(-150deg) saturate(2)'),
  glyph: art('glyph'),
  fang: art('fang'),
  sinew: art('sinew'),
  granite: art('shell', 'grayscale(1)'),
  heartstone: art('pearl', 'hue-rotate(-30deg) brightness(.8)'),
  broodsilk: art('sinew', 'hue-rotate(250deg)'),
  stormgel: art('pearl', 'hue-rotate(40deg) saturate(1.5)'),
  shell: art('shell'),
  pearl: art('pearl'),
  locket: art('iron', 'sepia(1) saturate(2.5)'),
  lens: art('pearl', 'brightness(1.6)'),
  scarab: art('iron', 'sepia(1) saturate(4) brightness(1.3)'),
  linen: art('sinew', 'sepia(1) brightness(1.3)'),
  sunstone: art('glyph', 'hue-rotate(-40deg) saturate(1.6)'),
  sundisc: art('glyph', 'sepia(1) saturate(3)'),
  crown: art('shell', 'hue-rotate(-100deg)'),
  glass: art('pearl', 'brightness(.45) hue-rotate(120deg)'),
  voidsilk: art('sinew', 'hue-rotate(220deg)'),
  stariron: art('iron', 'hue-rotate(200deg) brightness(1.3)'),
  fallenstar: art('pearl', 'hue-rotate(180deg) brightness(1.4)'),
  ember: art('pearl', 'hue-rotate(-60deg) saturate(4)'),
  // What only chests hold.
  wax: art('seal'),
  antivenom: art('vial'),
  whaleoil: art('vial', 'hue-rotate(-75deg) saturate(1.4)'),
  myrrh: art('seal', 'hue-rotate(25deg) saturate(1.3) brightness(1.15)'),
  prism: art('prism'),
  // The alchemist's finds: a rare, an epic and a legendary one a tower.
  gravedust: art('shell', 'grayscale(1) brightness(1.5)'),
  bellheart: art('glyph', 'hue-rotate(200deg) saturate(1.6) brightness(1.2)'),
  firstflame: art('prism', 'hue-rotate(150deg) saturate(3) brightness(1.2)'),
  kingvenom: art('vial', 'hue-rotate(150deg) saturate(1.8)'),
  queenegg: art('pearl', 'hue-rotate(60deg) saturate(.6) brightness(1.5)'),
  worldfang: art('fang', 'sepia(1) hue-rotate(-40deg) saturate(5) brightness(1.1)'),
  ambergris: art('seal', 'hue-rotate(15deg) saturate(.7) brightness(1.3)'),
  sirenscale: art('shell', 'hue-rotate(160deg) saturate(2) brightness(1.2)'),
  abysspearl: art('pearl', 'hue-rotate(-90deg) saturate(3) brightness(.9)'),
  sunresin: art('vial', 'hue-rotate(-110deg) saturate(2) brightness(1.2)'),
  pharaohseal: art('seal', 'hue-rotate(230deg) saturate(1.6) brightness(1.2)'),
  suntear: art('prism', 'sepia(1) hue-rotate(-25deg) saturate(6)'),
  stardust: art('prism', 'grayscale(1) brightness(1.5)'),
  voidheart: art('pearl', 'hue-rotate(60deg) saturate(2.5) brightness(.8)'),
  eclipseshard: art('glyph', 'sepia(1) hue-rotate(-50deg) saturate(7) brightness(.9)'),
  // The blood towers' finds: new tints of the same shapes, ringed in the moon's dark red.
  weepash: art('shell', 'grayscale(1) brightness(.9) drop-shadow(0 0 1px #a3142c)'),
  ruinbell: art('glyph', 'hue-rotate(-60deg) saturate(2.4) brightness(1.1) drop-shadow(0 0 1px #a3142c)'),
  redflame: art('prism', 'hue-rotate(-40deg) saturate(5) brightness(1.15) drop-shadow(0 0 1px #a3142c)'),
  thornvenom: art('vial', 'hue-rotate(80deg) saturate(2.2) brightness(.9) drop-shadow(0 0 1px #a3142c)'),
  broodeye: art('pearl', 'hue-rotate(30deg) saturate(2.4) brightness(1.2) drop-shadow(0 0 1px #a3142c)'),
  bloodmaw: art('fang', 'sepia(1) hue-rotate(-60deg) saturate(7) brightness(.85) drop-shadow(0 0 1px #a3142c)'),
  redamber: art('seal', 'hue-rotate(-20deg) saturate(1.4) brightness(1.1) drop-shadow(0 0 1px #a3142c)'),
  drownedcrown: art('shell', 'hue-rotate(130deg) saturate(1.4) brightness(.8) drop-shadow(0 0 1px #a3142c)'),
  tideheart: art('pearl', 'hue-rotate(-140deg) saturate(3) brightness(1.1) drop-shadow(0 0 1px #a3142c)'),
  blackresin: art('vial', 'grayscale(.6) brightness(.6) drop-shadow(0 0 1px #a3142c)'),
  eclipsemask: art('seal', 'hue-rotate(250deg) saturate(2) brightness(.8) drop-shadow(0 0 1px #a3142c)'),
  deadsun: art('prism', 'sepia(1) hue-rotate(-10deg) saturate(3) brightness(.7) drop-shadow(0 0 1px #a3142c)'),
  reddust: art('prism', 'sepia(1) hue-rotate(-40deg) saturate(4) brightness(1.2) drop-shadow(0 0 1px #a3142c)'),
  moonheart: art('pearl', 'hue-rotate(-30deg) saturate(3) brightness(1.3) drop-shadow(0 0 1px #a3142c)'),
  lastlight: art('glyph', 'grayscale(1) brightness(2) drop-shadow(0 0 1px #a3142c)'),
};
/**
 * The Blood Moon's twins (docs/specs/blood-moon.md, B10): the pale material's shape, stained red by the moon. The
 * stain is partial, so each keeps something of its own hue (a full sepia wiped every hue to one red, and a tower's
 * twins in one shape came out alike: Blood Moon round 1, Ada, Eclipse Stone and Black Disc), with the dark red
 * outline the moon's monsters wear.
 */
const MOON_STAIN = 'sepia(.55) hue-rotate(-30deg) saturate(1.8) brightness(.88) drop-shadow(1px 0 0 #a3142c) drop-shadow(-1px 0 0 #a3142c) drop-shadow(0 1px 0 #a3142c) drop-shadow(0 -1px 0 #a3142c)';
for (const [pale, twin] of Object.entries(TWINS)) MAT_ART[twin] = art(MAT_ART[pale].icon.replace(/^mat_/, ''), `${MAT_ART[pale].filter} ${MOON_STAIN}`.trim());

/** A material's art, falling back to a plain shape for an id with none. */
export function matArt(mat: string): MatArt {
  return MAT_ART[mat] ?? art('pearl');
}

/** The gear's materials in the order the game lists them (the alchemist's finds are its own page's). */
export const MAT_IDS = Object.keys(MAT_NAME).filter((id) => !FINDS[id]);
