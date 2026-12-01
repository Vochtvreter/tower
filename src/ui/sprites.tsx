import type { CSSProperties } from 'preact';
import { refine } from './pixel';
import type { Layers, Refined } from './pixel';

/** Source pixel art as [fill, path] layers on a square grid. */
interface Art {
  size: number;
  layers: Layers;
  /** Effects that should stay flat: no outline or shading. */
  flat?: boolean;
}

const SKULL = 'M1 0h6v1h-6zM0 1h8v3h-8zM1 4h6v1h-6zM2 5h4v2h-4z';
const SKULL_HOLES = 'M1 2h2v2h-2zM5 2h2v2h-2zM3 6h1v1h-1z';
const SHIELD = 'M1 2h10v5h-10zM2 7h8v1h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z';
const HEART = 'M2 2h3v1h-3zM7 2h3v1h-3zM1 3h10v3h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z';
const SHIRT = 'M3 1h2v1h-2zM7 1h2v1h-2zM1 2h10v1h-10zM0 3h12v2h-12zM3 5h6v6h-6z';
const BOOK = 'M2 1h8v10h-8z';
const BOLT = 'M7 1h2v1h-2zM6 2h2v2h-2zM5 4h2v1h-2zM4 5h5v1h-5zM6 6h2v2h-2zM5 8h2v2h-2zM4 10h2v1h-2z';
const SLASH = 'M8 1h3v1h-3zM6 2h4v1h-4zM4 3h4v1h-4zM3 4h3v2h-3zM2 6h3v2h-3zM3 8h3v1h-3zM4 9h3v1h-3zM6 10h3v1h-3z';

const BURST_RAYS = 'M5 0h2v3h-2zM5 9h2v3h-2zM0 5h3v2h-3zM9 5h3v2h-3zM2 2h2v2h-2zM8 2h2v2h-2zM2 8h2v2h-2zM8 8h2v2h-2z';
const BURST_CORE = 'M4 4h4v4h-4z';

/*
 * The climbers are drawn in parts so each class can move on its own terms:
 * the knight swings a sword and shoves a shield, the spellwright's book and
 * spark float free of her hands. The whole-figure sprites are these parts
 * stacked, so small icons and the animated figure always match.
 */
const KNIGHT_BODY: Layers = [
  ['#e5484d', 'M6 0h2v1h-2zM5 1h4v1h-4z'],
  ['#dbe4f0', 'M4 2h6v2h-6zM6 4h2v2h-2zM9 7h2v1h-2zM7 8h1v1h-1z'],
  ['#8fa3c4', 'M3 3h1v3h-1zM10 3h1v3h-1zM4 5h2v1h-2zM8 5h2v1h-2zM5 6h4v2h-4zM6 8h1v1h-1zM8 8h4v1h-4zM6 9h3v1h-3zM6 11h3v1h-3zM5 12h2v2h-2zM8 12h2v2h-2z'],
  ['#1d1a33', 'M4 4h1v1h-1zM9 4h1v1h-1z'],
  ['#ffe9a8', 'M5 4h1v1h-1zM8 4h1v1h-1z'],
  ['#4f5d80', 'M4 6h1v1h-1zM9 6h1v1h-1zM6 10h1v1h-1zM8 10h1v1h-1z'],
  ['#ffc94a', 'M7 10h1v1h-1z'],
  ['#5a5285', 'M12 8h1v1h-1zM5 14h2v1h-2zM8 14h2v1h-2zM4 15h3v1h-3zM8 15h3v1h-3z'],
  ['#a8323a', 'M9 9h1v3h-1z'],
];
const KNIGHT_SWORD: Layers = [
  ['#eef3fa', 'M14 1h1v6h-1z'],
  ['#ffc94a', 'M13 7h3v1h-3zM14 9h1v1h-1z'],
  ['#8a5a3c', 'M14 8h1v1h-1z'],
];
const KNIGHT_SHIELD: Layers = [
  ['#6c9bf0', 'M1 7h4v1h-4z'],
  ['#3b6fd6', 'M0 8h6v3h-6z'],
  ['#27479a', 'M1 11h4v1h-4zM2 12h2v1h-2z'],
  ['#ffc94a', 'M2 8h2v1h-2zM1 9h4v1h-4zM2 10h2v1h-2z'],
];
const WRIGHT_BODY: Layers = [
  ['#7a4fe0', 'M8 0h1v1h-1zM7 1h2v1h-2zM6 2h2v1h-2zM5 3h4v1h-4zM3 5h9v1h-9zM4 9h7v1h-7zM4 10h2v3h-2zM7 10h3v3h-3zM6 12h1v1h-1zM3 13h8v1h-8z'],
  ['#a98bff', 'M8 2h1v1h-1zM4 9h1v1h-1z'],
  ['#3fe0c5', 'M5 4h5v1h-5zM6 10h1v2h-1z'],
  ['#f2c7a0', 'M5 6h5v2h-5zM11 9h1v1h-1zM3 10h1v1h-1z'],
  ['#1d1a33', 'M6 7h1v1h-1zM8 7h1v1h-1z'],
  ['#e9e4f5', 'M5 8h5v1h-5z'],
  ['#4a2fa3', 'M3 14h8v1h-8z'],
  ['#5a5285', 'M4 15h2v1h-2zM8 15h2v1h-2z'],
];
const WRIGHT_BOOK: Layers = [
  ['#fff3d6', 'M12 8h3v1h-3zM12 9h4v1h-4z'],
  ['#c9472f', 'M12 10h4v1h-4zM15 8h1v1h-1z'],
];
const WRIGHT_SPARK: Layers = [
  ['#9ff7e6', 'M14 4h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM14 6h1v1h-1z'],
  ['#ffffff', 'M14 5h1v1h-1z'],
];

/*
 * Enemies are drawn in parts too (see FoeSprite.tsx): a slime's face slides
 * around its body, a bat's wings beat, the bone guard's skull and club move on
 * their own, the wraith swings its lantern and the Bell Warden has arms and a
 * bell for a head. Parts are listed back to front in FOE_PARTS.
 */
const SLIME_BODY: Layers = [
  ['#2f8f4a', 'M5 6h6v1h-6zM3 7h10v1h-10zM2 8h12v1h-12zM1 9h14v3h-14zM0 12h16v3h-16zM1 15h14v1h-14z'],
  ['#6fdc5c', 'M5 7h6v1h-6zM3 8h10v1h-10zM2 9h12v3h-12zM1 12h14v3h-14z'],
  ['#c9f7a8', 'M4 8h2v1h-2zM3 9h1v1h-1z'],
];
const SLIME_FACE: Layers = [
  ['#12101f', 'M3 10h2v2h-2zM9 10h2v2h-2zM6 13h4v1h-4z'],
  ['#ffffff', 'M3 10h1v1h-1zM9 10h1v1h-1z'],
];
const BONES_BODY: Layers = [
  ['#e9e4d4', 'M7 6h1v1h-1zM3 7h9v1h-9zM3 8h1v3h-1zM5 8h5v3h-5zM11 8h1v3h-1zM2 11h2v1h-2zM7 11h1v1h-1zM11 11h2v1h-2zM5 12h5v1h-5zM5 13h1v2h-1zM9 13h1v2h-1zM4 15h2v1h-2zM9 15h2v1h-2z'],
  ['#12101f', 'M6 8h1v1h-1zM8 8h1v1h-1zM6 10h1v1h-1zM8 10h1v1h-1z'],
];
const BONES_WEAPON: Layers = [
  ['#b9a48c', 'M1 4h1v7h-1z'],
  ['#8a5a3c', 'M0 11h2v1h-2z'],
];
const BONES_SKULL: Layers = [
  ['#e9e4d4', 'M5 0h5v1h-5zM4 1h7v3h-7zM5 4h5v2h-5z'],
  ['#12101f', 'M5 2h2v2h-2zM8 2h2v2h-2zM7 4h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1z'],
  ['#ff5d6c', 'M5 3h1v1h-1zM8 3h1v1h-1z'],
];
const BAT_WINGL: Layers = [
  ['#5b3f8f', 'M1 5h1v1h-1zM0 6h3v1h-3zM0 7h5v2h-5zM1 9h4v1h-4zM2 10h1v1h-1zM4 10h1v1h-1z'],
];
const BAT_WINGR: Layers = [
  ['#5b3f8f', 'M14 5h1v1h-1zM13 6h3v1h-3zM11 7h5v2h-5zM11 9h4v1h-4zM11 10h1v1h-1zM13 10h1v1h-1z'],
];
const BAT_BODY: Layers = [
  ['#5b3f8f', 'M6 4h1v1h-1zM9 4h1v1h-1zM6 5h4v1h-4zM5 6h6v5h-6zM6 11h4v1h-4zM7 12h2v1h-2z'],
  ['#8a6ad0', 'M6 6h4v4h-4z'],
  ['#ff5d6c', 'M6 7h1v1h-1zM9 7h1v1h-1z'],
  ['#f4efe1', 'M7 9h2v1h-2z'],
];
const WRAITH_BODY: Layers = [
  ['#6f7bb5', 'M6 1h4v1h-4zM5 2h6v1h-6zM4 3h2v1h-2zM10 3h2v1h-2zM4 4h1v2h-1zM11 4h1v2h-1zM3 6h3v1h-3zM10 6h3v1h-3zM3 7h10v2h-10zM4 9h8v3h-8zM4 12h9v1h-9zM3 13h2v1h-2zM6 13h3v1h-3zM10 13h3v1h-3zM3 14h1v1h-1zM7 14h2v1h-2zM11 14h1v1h-1z'],
  ['#4a5590', 'M11 7h2v2h-2zM11 9h1v3h-1zM11 12h2v1h-2z'],
  ['#12101f', 'M6 3h4v1h-4zM5 4h6v2h-6zM6 6h4v1h-4z'],
  ['#9ff7e6', 'M6 4h1v1h-1zM9 4h1v1h-1z'],
];
const WRAITH_LANTERN: Layers = [
  ['#8a5a3c', 'M1 7h1v1h-1zM0 8h1v1h-1zM2 8h1v1h-1zM1 9h1v1h-1z'],
  ['#ffe9a8', 'M1 8h1v1h-1z'],
];
const WARDEN_ARMR: Layers = [
  ['#5b5580', 'M13 6h2v4h-2z'],
  ['#8f89b3', 'M13 10h2v1h-2z'],
];
const WARDEN_BODY: Layers = [
  ['#5b5580', 'M2 5h12v1h-12zM3 6h10v1h-10zM4 7h8v4h-8zM4 11h3v3h-3zM9 11h3v3h-3zM3 14h4v1h-4zM9 14h4v1h-4z'],
  ['#7d76a6', 'M2 5h3v1h-3zM4 7h1v4h-1z'],
  ['#2a2550', 'M6 6h1v1h-1zM9 6h1v1h-1zM7 8h2v1h-2z'],
];
const WARDEN_RUNES: Layers = [
  ['#ff5d6c', 'M6 6h1v1h-1zM9 6h1v1h-1zM7 8h2v1h-2z'],
];
const WARDEN_ARML: Layers = [
  ['#5b5580', 'M1 6h2v4h-2z'],
  ['#8f89b3', 'M1 10h2v1h-2z'],
];
const WARDEN_BELL: Layers = [
  ['#ffc94a', 'M6 0h4v1h-4zM5 1h6v1h-6zM4 2h8v2h-8zM3 4h10v1h-10z'],
  ['#d98a2b', 'M10 1h1v1h-1zM10 2h2v2h-2zM11 4h2v1h-2z'],
  ['#12101f', 'M5 3h2v1h-2zM9 3h2v1h-2z'],
  ['#ff5d6c', 'M6 3h1v1h-1zM9 3h1v1h-1z'],
];

/** The loose parts of each enemy, back to front. */
/* Tower II enemies, in the same loose parts. */
const SPIDER_LEGS: Layers = [
  ['#221a36', 'M3 7h1v1h-1zM2 6h1v1h-1zM1 5h1v1h-1zM0 6h1v2h-1zM3 9h1v1h-1zM2 8h1v1h-1zM1 9h1v1h-1zM0 10h1v2h-1zM3 11h1v1h-1zM2 12h1v1h-1zM1 13h1v2h-1zM12 7h1v1h-1zM13 6h1v1h-1zM14 5h1v1h-1zM15 6h1v2h-1zM12 9h1v1h-1zM13 8h1v1h-1zM14 9h1v1h-1zM15 10h1v2h-1zM12 11h1v1h-1zM13 12h1v1h-1zM14 13h1v2h-1z'],
];
const SPIDER_BODY: Layers = [
  ['#3d2a5c', 'M5 6h6v1h-6zM4 7h8v5h-8zM5 12h6v1h-6z'],
  ['#5b3f8f', 'M5 7h6v1h-6zM5 8h1v2h-1z'],
  ['#ff5d6c', 'M5 9h1v1h-1zM10 9h1v1h-1zM7 10h2v1h-2z'],
  ['#f4efe1', 'M6 12h1v2h-1zM9 12h1v2h-1z'],
];
const SERPENT_COIL: Layers = [
  ['#3f9c6b', 'M6 8h7v1h-7zM3 9h11v1h-11zM2 10h12v2h-12zM3 12h10v1h-10zM11 13h4v1h-4zM13 14h3v1h-3z'],
  ['#c9f7a8', 'M7 8h1v1h-1zM8 9h3v1h-3zM4 10h3v1h-3zM11 10h1v1h-1z'],
];
const SERPENT_HEAD: Layers = [
  ['#3f9c6b', 'M3 2h4v1h-4zM2 3h6v2h-6zM5 5h3v3h-3zM8 7h1v1h-1z'],
  ['#c9f7a8', 'M6 6h1v2h-1z'],
  ['#ffd166', 'M4 3h1v1h-1z'],
  ['#ff5d6c', 'M0 4h2v1h-2z'],
];
const GARGOYLE_WINGL: Layers = [['#5a6272', 'M0 6h2v1h-2zM0 7h3v1h-3zM0 8h4v1h-4zM1 9h3v1h-3zM2 10h2v1h-2z']];
const GARGOYLE_WINGR: Layers = [['#5a6272', 'M14 6h2v1h-2zM13 7h3v1h-3zM12 8h4v1h-4zM12 9h3v1h-3zM12 10h2v1h-2z']];
const GARGOYLE_BODY: Layers = [
  ['#7d8798', 'M3 1h1v2h-1zM12 1h1v2h-1zM4 2h1v1h-1zM11 2h1v1h-1zM4 3h8v3h-8zM5 6h6v1h-6zM4 7h8v5h-8zM4 12h3v2h-3zM9 12h3v2h-3zM3 14h4v1h-4zM9 14h4v1h-4z'],
  ['#a3adbd', 'M6 8h4v2h-4z'],
  ['#ffd166', 'M5 4h1v1h-1zM10 4h1v1h-1z'],
  ['#12101f', 'M7 5h2v1h-2z'],
];
const MATRIARCH_LEGS: Layers = [
  ['#1b1430', 'M0 2h1v2h-1zM1 3h1v2h-1zM2 4h1v2h-1zM0 6h3v1h-3zM0 7h1v1h-1zM0 9h3v1h-3zM0 10h1v2h-1zM2 11h2v1h-2zM2 12h1v1h-1zM1 13h2v1h-2zM1 14h1v1h-1zM15 2h1v2h-1zM14 3h1v2h-1zM13 4h1v2h-1zM13 6h3v1h-3zM15 7h1v1h-1zM13 9h3v1h-3zM15 10h1v2h-1zM12 11h2v1h-2zM13 12h1v1h-1zM13 13h2v1h-2zM14 14h1v1h-1z'],
];
const MATRIARCH_BODY: Layers = [
  ['#2f1f4a', 'M4 2h8v1h-8zM3 3h10v8h-10zM4 11h8v1h-8z'],
  ['#7a4fe0', 'M5 7h6v1h-6zM5 8h1v1h-1zM10 8h1v1h-1zM5 9h6v1h-6z'],
  ['#ff5d6c', 'M4 4h2v2h-2zM10 4h2v2h-2zM7 5h2v1h-2z'],
  ['#f4efe1', 'M6 11h1v3h-1zM9 11h1v3h-1z'],
];
const MATRIARCH_CROWN: Layers = [['#ffc94a', 'M5 0h1v1h-1zM7 0h2v1h-2zM10 0h1v1h-1zM5 1h6v1h-6z']];

export const FOE_PARTS: Record<string, string[]> = {
  slime: ['Body', 'Face'],
  bat: ['WingL', 'WingR', 'Body'],
  bones: ['Body', 'Weapon', 'Skull'],
  wraith: ['Body', 'Lantern'],
  warden: ['ArmR', 'Body', 'Runes', 'ArmL', 'Bell'],
  spider: ['Legs', 'Body'],
  serpent: ['Coil', 'Head'],
  gargoyle: ['WingL', 'WingR', 'Body'],
  matriarch: ['Legs', 'Body', 'Crown'],
};

export const ART: Record<string, Art> = {
  /* ---- climbers ---- */
  knight: { size: 16, layers: [...KNIGHT_BODY, ...KNIGHT_SWORD, ...KNIGHT_SHIELD] },
  knightBody: { size: 16, layers: KNIGHT_BODY },
  knightSword: { size: 16, layers: KNIGHT_SWORD },
  knightShield: { size: 16, layers: KNIGHT_SHIELD },
  spellwright: { size: 16, layers: [...WRIGHT_BODY, ...WRIGHT_BOOK, ...WRIGHT_SPARK] },
  spellwrightBody: { size: 16, layers: WRIGHT_BODY },
  spellwrightBook: { size: 16, layers: WRIGHT_BOOK },
  spellwrightSpark: { size: 16, layers: WRIGHT_SPARK },
  ghost: {
    size: 16,
    flat: true,
    layers: [['#c2bedb', 'M6 0h2v1h-2zM5 1h4v1h-4zM4 2h6v2h-6zM3 3h1v3h-1zM10 3h1v3h-1zM4 4h6v3h-6zM1 7h10v1h-10zM0 8h12v3h-12zM1 11h8v1h-8zM2 12h8v2h-8zM5 14h2v1h-2zM8 14h2v1h-2zM4 15h3v1h-3zM8 15h3v1h-3zM14 1h1v9h-1zM13 7h3v1h-3z']],
  },

  /* ---- enemies: whole figures for small icons, loose parts for the room ---- */
  slime: { size: 16, layers: [...SLIME_BODY, ...SLIME_FACE] },
  slimeBody: { size: 16, layers: SLIME_BODY },
  slimeFace: { size: 16, layers: SLIME_FACE, flat: true },
  bones: { size: 16, layers: [...BONES_BODY, ...BONES_WEAPON, ...BONES_SKULL] },
  bonesBody: { size: 16, layers: BONES_BODY },
  bonesWeapon: { size: 16, layers: BONES_WEAPON },
  bonesSkull: { size: 16, layers: BONES_SKULL },
  bat: { size: 16, layers: [...BAT_WINGL, ...BAT_WINGR, ...BAT_BODY] },
  batWingL: { size: 16, layers: BAT_WINGL },
  batWingR: { size: 16, layers: BAT_WINGR },
  batBody: { size: 16, layers: BAT_BODY },
  wraith: { size: 16, layers: [...WRAITH_BODY, ...WRAITH_LANTERN] },
  wraithBody: { size: 16, layers: WRAITH_BODY },
  wraithLantern: { size: 16, layers: WRAITH_LANTERN },
  warden: { size: 16, layers: [...WARDEN_ARMR, ...WARDEN_BODY, ...WARDEN_RUNES, ...WARDEN_ARML, ...WARDEN_BELL] },
  wardenArmR: { size: 16, layers: WARDEN_ARMR },
  wardenBody: { size: 16, layers: WARDEN_BODY },
  wardenRunes: { size: 16, layers: WARDEN_RUNES, flat: true },
  wardenArmL: { size: 16, layers: WARDEN_ARML },
  wardenBell: { size: 16, layers: WARDEN_BELL },

  /* Tower II */
  spider: { size: 16, layers: [...SPIDER_LEGS, ...SPIDER_BODY] },
  spiderLegs: { size: 16, layers: SPIDER_LEGS },
  spiderBody: { size: 16, layers: SPIDER_BODY },
  serpent: { size: 16, layers: [...SERPENT_COIL, ...SERPENT_HEAD] },
  serpentCoil: { size: 16, layers: SERPENT_COIL },
  serpentHead: { size: 16, layers: SERPENT_HEAD },
  gargoyle: { size: 16, layers: [...GARGOYLE_WINGL, ...GARGOYLE_WINGR, ...GARGOYLE_BODY] },
  gargoyleWingL: { size: 16, layers: GARGOYLE_WINGL },
  gargoyleWingR: { size: 16, layers: GARGOYLE_WINGR },
  gargoyleBody: { size: 16, layers: GARGOYLE_BODY },
  matriarch: { size: 16, layers: [...MATRIARCH_LEGS, ...MATRIARCH_BODY, ...MATRIARCH_CROWN] },
  matriarchLegs: { size: 16, layers: MATRIARCH_LEGS },
  matriarchBody: { size: 16, layers: MATRIARCH_BODY },
  matriarchCrown: { size: 16, layers: MATRIARCH_CROWN },

  /* ---- small map icons (8 grid) ---- */
  fang: { size: 8, layers: [['#9ff7e6', 'M1 0h2v4h-2zM5 0h2v4h-2zM1 4h1v2h-1zM6 4h1v2h-1zM1 6h1v1h-1zM6 6h1v1h-1z'], ['#3fe0c5', 'M2 4h1v2h-1zM5 4h1v2h-1z']] },
  logo: { size: 8, layers: [['#ffb84a', 'M1 0h1v1h-1zM3 0h2v1h-2zM6 0h1v1h-1zM1 1h6v2h-6zM2 3h4v5h-4z'], ['#1d1a33', 'M3 6h2v2h-2z']] },
  coin: { size: 8, layers: [['#ffc94a', 'M2 0h4v1h-4zM1 1h6v1h-6zM0 2h8v4h-8zM1 6h6v1h-6zM2 7h4v1h-4z'], ['#d98a2b', 'M3 2h2v4h-2z']] },
  skull: { size: 8, layers: [['#8f89b3', SKULL], ['#211d3d', SKULL_HOLES]] },
  eliteSkull: { size: 8, layers: [['#ff5d6c', SKULL], ['#211d3d', SKULL_HOLES]] },
  whiteSkull: { size: 8, layers: [['#f4efe1', SKULL], ['#7a2430', SKULL_HOLES]] },
  chest: { size: 8, layers: [['#a86a32', 'M0 1h8v2h-8z'], ['#7a4a22', 'M0 4h8v4h-8z'], ['#ffc94a', 'M0 3h8v1h-8zM3 3h2v3h-2z']] },
  chestOpen: { size: 8, layers: [['#a86a32', 'M0 0h8v1h-8z'], ['#ffe9a8', 'M1 1h6v2h-6z'], ['#7a4a22', 'M0 4h8v4h-8z'], ['#ffc94a', 'M0 3h8v1h-8z']] },
  grave: { size: 8, layers: [['#c2bedb', 'M2 0h4v1h-4zM1 1h6v6h-6zM0 7h8v1h-8z'], ['#4a4466', 'M3 2h2v4h-2zM2 3h4v1h-4z']] },
  pennant: { size: 8, layers: [['#c2bedb', 'M1 0h1v8h-1z'], ['#ffc94a', 'M2 0h5v1h-5zM2 1h4v1h-4zM2 2h5v1h-5zM2 3h3v1h-3z']] },
  crown: { size: 8, layers: [['#ffc94a', 'M0 2h1v2h-1zM3 1h2v3h-2zM7 2h1v2h-1zM0 4h8v3h-8z'], ['#e5484d', 'M3 5h2v1h-2z']] },
  flame: { size: 8, layers: [['#ff7a3c', 'M3 0h1v1h-1zM3 1h2v1h-2zM2 2h4v2h-4zM1 4h6v3h-6zM2 7h4v1h-4z'], ['#ffe9a8', 'M3 3h2v1h-2zM2 4h4v2h-4zM3 6h2v2h-2z']] },

  /* ---- 12 grid icons ---- */
  bell: { size: 12, layers: [['#ffc94a', 'M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v5h-6zM2 8h8v1h-8zM1 9h10v1h-10z'], ['#d98a2b', 'M7 3h2v5h-2zM8 8h2v1h-2zM9 9h2v1h-2zM5 10h2v1h-2z']] },
  lock: { size: 12, layers: [['#8f89b3', 'M3 2h6v1h-6zM3 3h1v2h-1zM8 3h1v2h-1zM2 5h8v6h-8z'], ['#12101f', 'M5 7h2v2h-2z']] },
  health: { size: 12, layers: [['#ff5d6c', HEART], ['#ffb3ba', 'M2 3h2v1h-2z']] },
  armor: { size: 12, layers: [['#6c9bf0', 'M1 1h10v1h-10z'], ['#3b6fd6', SHIELD], ['#ffc94a', 'M5 2h2v7h-2zM2 4h8v1h-8z']] },
  power: { size: 12, layers: [['#eef3fa', 'M5 0h1v8h-1z'], ['#9fb0c9', 'M6 1h1v7h-1z'], ['#ffc94a', 'M3 8h6v1h-6zM5 11h2v1h-2z'], ['#8a5a3c', 'M5 9h2v2h-2z']] },
  speed: { size: 12, layers: [['#8be05c', BOLT]] },
  crit: { size: 12, layers: [['#ffd166', 'M5 0h2v4h-2zM5 8h2v4h-2zM0 5h4v2h-4zM8 5h4v2h-4zM4 4h4v4h-4zM2 2h2v2h-2zM8 2h2v2h-2zM2 8h2v2h-2zM8 8h2v2h-2z'], ['#fff3c4', 'M5 5h2v2h-2z']] },
  regen: { size: 12, layers: [['#3fe0c5', 'M5 2h2v8h-2zM2 5h8v2h-8z'], ['#9ff7e6', 'M5 2h1v3h-1zM2 5h3v1h-3z']] },

  /* items */
  sword: { size: 12, layers: [['#eef3fa', 'M5 0h1v8h-1z'], ['#9fb0c9', 'M6 1h1v7h-1z'], ['#ffc94a', 'M3 8h6v1h-6zM5 11h2v1h-2z'], ['#8a5a3c', 'M5 9h2v2h-2z']] },
  shield: { size: 12, layers: [['#6c9bf0', 'M1 1h10v1h-10z'], ['#3b6fd6', SHIELD], ['#ffc94a', 'M5 2h2v7h-2zM2 4h8v1h-8z']] },
  mail: { size: 12, layers: [['#8fa3c4', SHIRT], ['#dbe4f0', 'M3 2h1v1h-1zM4 5h1v5h-1z'], ['#4f5d80', 'M3 8h6v1h-6zM5 2h2v1h-2z']] },
  grimoire: { size: 12, layers: [['#c9472f', BOOK], ['#7d2a1c', 'M2 1h1v10h-1z'], ['#fff3d6', 'M10 2h1v8h-1z'], ['#ffe9a8', 'M6 4h1v1h-1zM5 5h3v2h-3zM6 7h1v1h-1z'], ['#ffc94a', 'M3 1h7v1h-7zM3 10h7v1h-7z']] },
  codex: { size: 12, layers: [['#3b6fd6', BOOK], ['#27479a', 'M2 1h1v10h-1z'], ['#fff3d6', 'M10 2h1v8h-1z'], ['#9ff7e6', 'M5 4h3v1h-3zM4 5h5v2h-5zM5 7h3v1h-3zM6 8h1v1h-1z'], ['#c2bedb', 'M3 1h7v1h-7zM3 10h7v1h-7z']] },
  robe: { size: 12, layers: [['#7a4fe0', 'M3 1h2v1h-2zM7 1h2v1h-2zM1 2h10v1h-10zM0 3h12v2h-12zM3 5h6v4h-6zM2 9h8v2h-8z'], ['#3fe0c5', 'M5 2h2v9h-2z']] },
  band: { size: 12, layers: [['#ffc94a', 'M4 3h4v1h-4zM3 4h1v1h-1zM8 4h1v1h-1zM2 5h1v4h-1zM9 5h1v4h-1zM3 9h1v1h-1zM8 9h1v1h-1zM4 10h4v1h-4z'], ['#3fe0c5', 'M5 1h2v3h-2z'], ['#9ff7e6', 'M5 1h1v1h-1z']] },
  charm: { size: 12, layers: [['#ffc94a', 'M5 0h2v2h-2zM4 1h1v1h-1zM7 1h1v1h-1z'], ['#ff5d6c', 'M2 3h3v1h-3zM7 3h3v1h-3zM1 4h10v3h-10zM2 7h8v1h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z'], ['#ffb3ba', 'M2 4h2v1h-2z']] },

  /* skills */
  cleave: { size: 12, layers: [['#ffe9a8', SLASH]] },
  bash: { size: 12, layers: [['#6c9bf0', 'M1 1h10v1h-10z'], ['#3b6fd6', SHIELD], ['#ffe9a8', 'M0 0h1v1h-1zM11 0h1v1h-1zM0 9h1v1h-1zM11 9h1v1h-1zM5 4h2v2h-2z']] },
  ironwill: { size: 12, layers: [['#8fa3c4', HEART], ['#dbe4f0', 'M2 3h2v1h-2z'], ['#4f5d80', 'M5 4h2v3h-2zM4 5h4v1h-4z']] },
  secondwind: { size: 12, layers: [['#8be05c', 'M5 2h2v8h-2zM2 5h8v2h-8z'], ['#c9f7a8', 'M5 2h1v3h-1zM2 5h3v1h-3z']] },
  bulwark: { size: 12, layers: [['#eef3fa', 'M1 1h10v1h-10z'], ['#8fa3c4', SHIELD], ['#dbe4f0', 'M2 2h2v4h-2z'], ['#4f5d80', 'M5 4h2v2h-2z']] },
  ember: { size: 12, layers: [['#ff7a3c', 'M6 1h1v1h-1zM5 2h2v2h-2zM4 4h4v2h-4zM3 6h6v3h-6zM4 9h4v1h-4z'], ['#ffe9a8', 'M5 6h2v3h-2z']] },
  ward: { size: 12, layers: [['#3fe0c5', 'M2 2h8v1h-8zM2 3h1v4h-1zM9 3h1v4h-1zM3 7h1v1h-1zM8 7h1v1h-1zM4 8h1v1h-1zM7 8h1v1h-1zM5 9h2v1h-2z'], ['#9ff7e6', 'M5 4h2v3h-2zM4 5h4v1h-4z']] },
  frost: { size: 12, layers: [['#7fd4ff', 'M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v1h-6zM2 4h8v3h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z'], ['#e6f7ff', 'M4 3h2v1h-2zM3 4h2v1h-2z']] },
  siphon: { size: 12, layers: [['#e5484d', 'M5 1h2v2h-2zM4 3h4v2h-4zM3 5h6v4h-6zM4 9h4v1h-4z'], ['#ffb3ba', 'M4 5h1v2h-1z']] },
  storm: { size: 12, layers: [['#ffe9a8', BOLT], ['#7fd4ff', 'M1 2h2v1h-2zM9 8h2v1h-2z']] },
  /* ---- battle effects (flat; `currentColor` ones are tinted from CSS) ---- */
  slash: { size: 12, flat: true, layers: [['#ffe9a8', SLASH], ['#ffffff', 'M4 4h1v2h-1zM3 6h1v2h-1z']] },
  burst: { size: 12, flat: true, layers: [['#9ff7e6', BURST_RAYS], ['#ffffff', BURST_CORE]] },
  impact: { size: 12, flat: true, layers: [['currentColor', BURST_RAYS], ['#ffffff', BURST_CORE]] },
  star: { size: 8, layers: [['#ffd166', 'M3 0h2v8h-2zM0 3h8v2h-8zM2 2h4v4h-4z'], ['#fff3c4', 'M3 3h2v2h-2z']] },
  bolt: {
    size: 12,
    flat: true,
    layers: [
      ['#3fe0c5', 'M0 5h6v2h-6zM3 4h3v1h-3zM3 7h3v1h-3z'],
      ['#9ff7e6', 'M6 3h4v6h-4zM5 4h1v4h-1zM10 4h1v4h-1zM11 5h1v2h-1z'],
      ['#ffffff', 'M7 4h2v4h-2zM6 5h4v2h-4z'],
    ],
  },
  rune: {
    size: 16,
    flat: true,
    layers: [
      [
        'currentColor',
        'M5 0h6v1h-6zM3 1h2v1h-2zM11 1h2v1h-2zM2 2h1v1h-1zM13 2h1v1h-1zM1 3h1v2h-1zM14 3h1v2h-1zM0 5h1v6h-1zM15 5h1v6h-1zM1 11h1v2h-1zM14 11h1v2h-1zM2 13h1v1h-1zM13 13h1v1h-1zM3 14h2v1h-2zM11 14h2v1h-2zM5 15h6v1h-6z' +
          'M7 3h2v2h-2zM7 11h2v2h-2zM3 7h2v2h-2zM11 7h2v2h-2zM7 6h2v1h-2zM6 7h4v2h-4zM7 9h2v1h-2z',
      ],
    ],
  },
  wisp: { size: 8, flat: true, layers: [['currentColor', 'M3 0h1v1h-1zM3 1h2v1h-2zM2 2h4v2h-4zM1 4h6v3h-6zM2 7h4v1h-4z'], ['#ffffff', 'M3 3h2v1h-2zM2 4h4v2h-4zM3 6h2v2h-2z']] },
  page: { size: 8, flat: true, layers: [['#fff3d6', 'M1 0h6v8h-6z'], ['#3fe0c5', 'M3 2h2v1h-2zM2 3h4v2h-4zM3 5h2v1h-2z']] },
  shard: { size: 8, flat: true, layers: [['#7fd4ff', 'M3 0h2v1h-2zM2 1h4v4h-4zM3 5h2v2h-2zM3 7h1v1h-1z'], ['#e6f7ff', 'M3 1h1v3h-1z']] },
  lightning: {
    size: 16,
    flat: true,
    layers: [
      ['#fff3c4', 'M8 0h2v2h-2zM7 2h2v1h-2zM6 3h2v1h-2zM5 4h2v1h-2zM5 5h5v1h-5zM8 6h2v1h-2zM9 7h2v2h-2zM8 9h2v1h-2zM7 10h2v1h-2zM6 11h2v1h-2zM6 12h5v1h-5zM9 13h2v1h-2zM8 14h2v2h-2z'],
      ['#ffffff', 'M8 0h1v2h-1zM7 2h1v1h-1zM6 3h1v1h-1zM5 4h1v1h-1zM6 5h3v1h-3zM9 6h1v3h-1zM8 9h1v1h-1zM7 10h1v1h-1zM6 11h1v1h-1zM7 12h3v1h-3zM9 13h1v1h-1zM8 14h1v2h-1z'],
    ],
  },
};

const cache = new Map<string, Refined>();

function refined(name: string): Refined {
  let art = cache.get(name);
  if (!art) {
    const src = ART[name] ?? ART.skull;
    art = refine(src.size, src.layers, src.flat);
    cache.set(name, art);
  }
  return art;
}

interface SpriteProps {
  name: string;
  size: number;
  class?: string;
  label?: string;
  style?: CSSProperties;
}

/**
 * Render a named sprite at any pixel size. The art is drawn at double its
 * source resolution with an outline; a hairline stroke in each colour hides
 * the seams between neighbouring cells when the game is scaled.
 */
export function Sprite({ name, size, class: cls, label, style }: SpriteProps) {
  const art = refined(name);
  return (
    <svg
      class={cls ? `sprite ${cls}` : 'sprite'}
      viewBox={`0 0 ${art.size} ${art.size}`}
      width={size}
      height={size}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      {art.layers.map(([fill, d], i) => (
        <path key={i} fill={fill} stroke={fill} stroke-width="0.14" d={d} />
      ))}
    </svg>
  );
}
