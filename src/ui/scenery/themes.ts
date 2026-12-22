/**
 * Each tower's scenery materials (`SCENERY`): colour ramps, how its walls are laid,
 * its touch on the stones and its own pictures.
 */

import { mix, put } from './paint';
import type { Masonry } from './paint';
import { spirePics } from './pieces';
import type { SceneryTheme } from './pieces';
import { beaconPics } from './towers/beacon';
import { fangsPics } from './towers/fangs';
import { needlePics } from './towers/needle';
import { zigguratPics } from './towers/ziggurat';
import type { TowerDef } from '../../game/data';

/**
 * Each tower's materials, from which its rooms and its map are painted
 * (pieces.ts). The colours are the ones the CSS scenery had, spread into
 * ramps: a shadow and a deep shadow under each, a lit edge and a highlight
 * over it.
 */

const darker = (c: string) => mix(c, '#05040c', 0.45);

export const SPIRE: SceneryTheme = {
  wall: {
    w: 120,
    h: 40,
    course: 10,
    widths: [16, 20, 20, 24],
    stone: ['#110e20', '#18142e', '#1f1b38', '#272144', '#352b52'],
    mortar: '#0c0a17',
    tone: 0.07,
    chips: 0.2,
    cracks: 0.12,
    pits: 1,
  },
  floor: {
    top: ['#1a1631', '#2a2548', '#343060', '#423b71', '#5b5580'],
    face: ['#100e1f', '#18142e', '#1f1b38', '#29234a', '#3a3466'],
    mortar: '#0b0a14',
    lip: '#6f68a0',
  },
  ceiling: { ramp: ['#0d0b18', '#131126', '#1a1730', '#2a2548', '#3c3668'], mortar: '#0b0a14' },
  dressed: ['#1e1a38', '#3c3668', '#57507e', '#7d76a6', '#a9a2cf'],
  wood: ['#3a2210', '#6b3f1c', '#a86a32', '#c98a4a', '#eab070'],
  iron: ['#141126', '#2f2b52', '#55507a', '#8f89b3', '#d8d4ee'],
  cloth: { ramp: ['#4a1420', '#7a2430', '#a8323a', '#c9414a', '#e8705c'], trim: '#ffc94a' },
  sky: { bands: ['#12101f', '#1b1740', '#2c2360'], stars: ['#f4efe1', '#c2bedb', '#f4efe1', '#c2bedb', '#f4efe1', '#c2bedb'], moon: ['#8a86a6', '#b4b0cc', '#d6d2e6', '#f4efe1', '#ffffff'] },
  map: {
    lit: ['#2c1a2c', '#4a2b44', '#5a3550', '#68405e', '#7c4e6c'],
    dim: ['#100e1f', '#18152f', '#211d3d', '#28234a', '#312b57'],
    beaten: ['#22172a', '#382640', '#452f50', '#52395e', '#63456e'],
    here: ['#3e2030', '#653848', '#7a4458', '#8b5067', '#a5627a'],
    solid: ['#24203e', '#3a3460', '#4a4470', '#58517f', '#6c6492'],
    frame: ['#3c3668', '#5b5580', '#7d76a6', '#9a94c4', '#c8c3e4'],
    mortar: darker,
  },
  ground: { grass: ['#0f1d16', '#17301f', '#24402f', '#34583b', '#4e7448'], soil: ['#0b0a14', '#13111e', '#1b1829', '#27233a', '#34304a'] },
  moon: { ramp: ['#8a86a6', '#aaa6c4', '#c9c5dc', '#f4efe1', '#ffffff'], kind: 'moon' },
  pics: spirePics,
};

/* ---- each tower's own touches on its stones ---- */

/** The Twin Fangs: moss creeping along the lower edges of the damp teal stone. */
const moss: Masonry['decor'] = (p, b, r) => {
  if (r() > 0.24 || b.w < 6) return;
  const len = 2 + Math.floor(r() * Math.min(6, b.w - 2));
  const x0 = b.x + Math.floor(r() * (b.w - len));
  for (let i = 0; i < len; i++) {
    put(p, x0 + i, b.y + b.h - 1, i % 3 === 1 ? '#3f7a48' : '#2a5a3a');
    if (r() < 0.4) put(p, x0 + i, b.y + b.h - 2, '#2a5a3a');
    if (r() < 0.25) put(p, x0 + i, b.y + b.h, '#1f4430');
  }
  put(p, x0, b.y + b.h - 1, '#5e9a5a');
};

/** The Drowned Beacon: barnacles and weed on the wet slate, and water running down it. */
const brine: Masonry['decor'] = (p, b, r) => {
  if (r() < 0.08 && b.w > 5 && b.h > 3) {
    // A little cluster of barnacles near the stone's foot, each a pale cone with a dark mouth.
    const x = b.x + 1 + Math.floor(r() * (b.w - 4));
    const y = b.y + b.h - 2;
    for (const dx of r() < 0.5 ? [0, 2] : [0]) {
      put(p, x + dx, y, '#6e8a80');
      put(p, x + dx + 1, y, '#3e5650');
      put(p, x + dx, y - 1, '#4a625c');
    }
  }
  if (r() < 0.28) {
    const len = 2 + Math.floor(r() * 4);
    const x0 = b.x + Math.floor(r() * Math.max(1, b.w - len));
    for (let i = 0; i < len; i++) put(p, x0 + i, b.y + b.h - 1, i % 2 ? '#1f4a3a' : '#2f6a4a');
  }
  if (r() < 0.14) {
    // A wet streak: water catching the lamplight as it runs down.
    const x = b.x + 2 + Math.floor(r() * Math.max(1, b.w - 4));
    for (let y = b.y + 1; y < b.y + b.h - 1; y++) if (r() < 0.75) put(p, x, y, b.ramp[3]);
    put(p, x, b.y + 1, b.ramp[4]);
  }
};

/** Glyphs cut into a few of the Ziggurat's blocks: an eye, a sun, a bird, a figure, lit on their lower edges. */
const GLYPHS = [
  ['.xx.', 'x.xx', '.xx.'],
  ['.x.', 'xxx', '.x.', 'x.x'],
  ['x.x.', '.xxx', '..x.'],
  ['.x.', 'xxx', 'x.x'],
  ['xxx', 'x.x', 'xxx'],
];
const glyphs: Masonry['decor'] = (p, b, r) => {
  if (r() > 0.09 || b.w < 10 || b.h < 6) return;
  const g = GLYPHS[Math.floor(r() * GLYPHS.length)];
  const x0 = b.x + 2 + Math.floor(r() * (b.w - 3 - g[0].length));
  const y0 = b.y + Math.max(1, Math.floor((b.h - g.length) / 2));
  g.forEach((row, y) =>
    [...row].forEach((k, x) => {
      if (k !== 'x') return;
      put(p, x0 + x, y0 + y, b.ramp[0]);
      if (row[x + 1] !== 'x' || x + 1 >= row.length) put(p, x0 + x + 1, y0 + y, b.ramp[3]);
    }),
  );
};

/** The Starless Needle's black glass: a sheen across some panes, a glint, and a few cracks lit violet from within. */
const glass: Masonry['decor'] = (p, b, r) => {
  const roll = r();
  if (roll < 0.45) {
    const len = 3 + Math.floor(r() * Math.min(5, b.h - 2));
    const x0 = b.x + 2 + Math.floor(r() * Math.max(1, b.w - len - 3));
    for (let i = 0; i < len; i++) put(p, x0 + i, b.y + b.h - 3 - i, i === 1 ? b.ramp[4] : b.ramp[3]);
  } else if (roll < 0.5 && b.h > 8) {
    // A crack lit violet from inside: a straight run that kinks once.
    let x = b.x + 3 + Math.floor(r() * (b.w - 6));
    const kink = b.y + 3 + Math.floor(r() * (b.h - 6));
    const end = b.y + 2 + Math.floor(r() * (b.h - 3));
    for (let y = b.y + 1; y <= end; y++) {
      put(p, x, y, y === kink ? '#a65bff' : '#4a3590');
      if (y === kink) x += 1;
    }
  }
  if (r() < 0.06) {
    const x = b.x + 2 + Math.floor(r() * (b.w - 4));
    const y = b.y + 2 + Math.floor(r() * (b.h - 4));
    put(p, x, y, '#e0d4ff');
    put(p, x - 1, y, '#6a5aa8');
    put(p, x + 1, y, '#6a5aa8');
    put(p, x, y - 1, '#6a5aa8');
    put(p, x, y + 1, '#6a5aa8');
  }
};

export const FANGS: SceneryTheme = {
  // Fieldstone: courses of uneven height, stones of every size, their corners worn round.
  wall: { ...SPIRE.wall, courses: [7, 9, 6, 8, 10], widths: [7, 9, 11, 13, 16], stone: ['#0c161c', '#122129', '#192b34', '#213843', '#2c4a55'], mortar: '#060c0f', tone: 0.12, chips: 0.08, cracks: 0.05, pits: 1.6, round: 0.6 },
  floor: { top: ['#1a2e35', '#2c4852', '#355560', '#43656f', '#6f93a3'], face: ['#0c161c', '#122129', '#192b34', '#213843', '#2c4a55'], mortar: '#070d10', lip: '#7fa4b3' },
  ceiling: { ramp: ['#070d10', '#0d181d', '#132229', '#22363f', '#3a5460'], mortar: '#060b0e' },
  dressed: ['#14232a', '#22363f', '#3a5460', '#6f93a3', '#a6c6d0'],
  wood: SPIRE.wood,
  iron: ['#0b1518', '#1f343b', '#3a5460', '#6f93a3', '#c8e4ea'],
  cloth: { ramp: ['#103a42', '#1f5560', '#2f7480', '#3f8f9a', '#6cbcc0'], trim: '#9ff7e6' },
  sky: { bands: ['#0c121c', '#122431', '#1b3c48'], stars: SPIRE.sky.stars, moon: SPIRE.sky.moon },
  map: {
    lit: ['#142a30', '#234550', '#2f5560', '#3a6570', '#4f7c86'],
    dim: ['#0a1216', '#111d24', '#16252e', '#1c2e38', '#253a44'],
    beaten: ['#102228', '#1b3640', '#244550', '#2c5260', '#3a6470'],
    here: ['#1f3c44', '#335f6a', '#3f7480', '#4c8590', '#64a0a8'],
    solid: ['#13212a', '#22363f', '#2b4450', '#355260', '#466572'],
    frame: ['#2f4a55', '#4b6b7a', '#6f93a3', '#8fb0bd', '#bcd8e0'],
    mortar: darker,
    widths: [7, 9, 11, 13],
    lay: { courses: [6, 8], round: 0.6 },
  },
  ground: SPIRE.ground,
  moon: SPIRE.moon,
  decor: moss,
  pics: fangsPics,
};

export const BEACON: SceneryTheme = {
  // Brick, small and even, salt-stained and wet.
  wall: { ...SPIRE.wall, course: 5, widths: [10], stone: ['#0a1315', '#101e21', '#16292c', '#1e3638', '#2a4848'], mortar: '#050b0c', tone: 0.12, chips: 0.12, cracks: 0.02, pits: 0.8 },
  floor: { top: ['#152828', '#23413f', '#2b4f4c', '#3d6e6a', '#6f9a98'], face: ['#0a1315', '#101e21', '#16292c', '#1e3638', '#2a4848'], mortar: '#060e10', lip: '#6f9a98' },
  ceiling: { ramp: ['#060e10', '#0a1517', '#101e21', '#1d3335', '#335856'], mortar: '#050b0c' },
  dressed: ['#11201f', '#1d3335', '#335856', '#6f9a98', '#a8cfc8'],
  wood: ['#2a2218', '#4a3a28', '#7a6040', '#9a7e58', '#c8ac80'],
  rod: ['#2a1e0e', '#5a4420', '#8a6a30', '#c49a4a', '#ffe3a0'],
  iron: ['#1e160a', '#4a3818', '#7a5c28', '#b89048', '#ffe3a0'],
  cloth: { ramp: ['#4a1420', '#7a2430', '#a8323a', '#c9414a', '#e8705c'], stripes: ['#8a8476', '#c4beb0', '#e4dccc', '#f4efe1', '#ffffff'], trim: '#ffd166' },
  sky: { bands: ['#0b1016', '#111f29', '#152833'], stars: ['#7f8c96', '#5e6c76', '#7f8c96', '#5e6c76', '#7f8c96', '#5e6c76'], moon: ['#4e5c66', '#6e7c86', '#8a96a0', '#aab4bc', '#c8d0d6'], horizon: { at: 0.62, colors: ['#2d6670', '#1d4c55', '#123038'] } },
  map: {
    lit: ['#132626', '#213e3e', '#2b4f4f', '#345e5c', '#477472'],
    dim: ['#091314', '#0f1c1e', '#142426', '#1a2e30', '#223a3b'],
    beaten: ['#102020', '#1a3332', '#23403f', '#2b4d4b', '#3a605d'],
    here: ['#1d3836', '#305956', '#3d6e6a', '#4a7f7a', '#619a94'],
    solid: ['#132222', '#203636', '#2a4646', '#335352', '#436664'],
    frame: ['#2d4a49', '#4b706f', '#6f9a98', '#8fb6b2', '#bcdcd6'],
    mortar: darker,
    widths: [8],
    lay: { course: 4, courses: [4, 3, 4, 3] },
  },
  ground: { grass: ['#1d4c55', '#2d6670', '#5fb8b0', '#9ff7e6', '#e4fff8'], soil: ['#081a1f', '#0b2329', '#0f2c33', '#174048', '#1d4c55'], kind: 'sea' },
  moon: { ramp: ['#6e7c86', '#8a96a0', '#aab4bc', '#c8d0d6', '#e4eaee'], kind: 'moon' },
  decor: brine,
  pics: beaconPics,
};

export const ZIGGURAT: SceneryTheme = {
  // Blocks too big to lift: two courses to the wall's height, each block three to four strides long.
  wall: { ...SPIRE.wall, course: 20, widths: [26, 30, 34, 40], stone: ['#1c120c', '#2a1d15', '#38281e', '#473427', '#5c4432'], mortar: '#130b07', tone: 0.07, pits: 0.8 },
  floor: { top: ['#38281e', '#5e4430', '#6c4f37', '#8f6a3a', '#c49a5c'], face: ['#1c120c', '#2a1d15', '#38281e', '#473427', '#5c4432'], mortar: '#110a06', lip: '#e0b04a', inlay: '#3fe0c5' },
  ceiling: { ramp: ['#110a06', '#1c120c', '#2a1d15', '#5e4430', '#8f6a3a'], mortar: '#0e0805' },
  dressed: ['#4a3324', '#8f6a3a', '#b8863e', '#e0b04a', '#ffe3a0'],
  wood: ['#2e1a0c', '#56351a', '#8a5a2a', '#b07a3e', '#dca060'],
  rod: ['#5a3c12', '#8a5f22', '#c49a4a', '#e0b04a', '#fff0b0'],
  deck: ['#2a2838', '#55516f', '#8a86a6', '#aaa6c0', '#cfc9dd'],
  iron: ['#2a1a0c', '#5a3a1a', '#8a5f34', '#c49a5c', '#ffe3a0'],
  cloth: { ramp: ['#0f3a34', '#1f5c52', '#2a7a6c', '#38907e', '#5cb8a0'], trim: '#ffc94a' },
  sky: { bands: ['#2b1638', '#452040', '#6a2c42', '#96413f', '#c2643f'], stars: ['#ffe9c8', '#d8b8c0', '#ffe9c8', '#d8b8c0', '#ffe9c8', '#d8b8c0'], moon: ['#c2643f', '#e0804a', '#ffb07a', '#ffd0a0', '#fff0d0'] },
  map: {
    lit: ['#352414', '#583d24', '#6a4a2c', '#7a5834', '#916b40'],
    dim: ['#150e0b', '#211713', '#2a1d18', '#33241e', '#3f2e26'],
    beaten: ['#251911', '#3c2a1d', '#4a3324', '#573d2b', '#6a4c36'],
    here: ['#45301a', '#73502c', '#8a5f34', '#9c6d3d', '#b8844c'],
    solid: ['#2f2218', '#4c3727', '#5e4430', '#6c4f38', '#836146'],
    frame: ['#6a4a2c', '#8f6a3a', '#c49a5c', '#dcb67a', '#f4dca0'],
    mortar: darker,
    widths: [24, 28],
    lay: { course: 14 },
  },
  ground: { grass: ['#6a4a2c', '#8f6a3a', '#c49a5c', '#dcb67a', '#f4dca0'], soil: ['#1a0e0a', '#2a1812', '#36201a', '#4a3020', '#5a3a28'] },
  moon: { ramp: ['#c2643f', '#e0804a', '#ffb07a', '#ffd0a0', '#fff0d0'], kind: 'sun' },
  decor: glyphs,
  pics: zigguratPics,
};

export const NEEDLE: SceneryTheme = {
  // Slabs of glass the wall's whole height, seams lit faintly violet.
  wall: { ...SPIRE.wall, w: 120, h: 40, course: 40, widths: [10, 14, 18], stone: ['#07050d', '#0b0817', '#110c21', '#18122e', '#2a2050'], mortar: '#1c1236', tone: 0.08, chips: 0, cracks: 0, pits: 0.1 },
  floor: { top: ['#120d22', '#1c1533', '#241b40', '#45377a', '#6a5aa8'], face: ['#07050d', '#0b0817', '#110c21', '#18122e', '#2a2050'], mortar: '#040308', lip: '#6a5aa8', inlay: '#6a48cc' },
  ceiling: { ramp: ['#040308', '#07050d', '#0b0817', '#1c1533', '#2a2050'], mortar: '#030206' },
  dressed: ['#0f0a1e', '#2a2050', '#45377a', '#6a5aa8', '#a89ae0'],
  // What little is not glass is black wood: the ladders, hatches and signs.
  wood: ['#120c22', '#251a44', '#3a2c66', '#58488e', '#8a7cc8'],
  rod: ['#1c1533', '#2a2050', '#45377a', '#6a5aa8', '#cdb4ff'],
  deck: ['#1c1533', '#3d2a80', '#6a48cc', '#8a6ae0', '#cdb4ff'],
  iron: ['#07050d', '#1c1533', '#2a2050', '#6a5aa8', '#cdb4ff'],
  cloth: { ramp: ['#0f0a1e', '#1c1533', '#2a2050', '#352a64', '#4a3a88'], trim: '#a65bff' },
  sky: { bands: ['#05040a', '#0c0916', '#160f2a'], stars: ['#4a4060', '#3a3050', '#4a4060', '#3a3050', '#4a4060', '#3a3050'], moon: ['#0a0714', '#0a0714', '#0a0714', '#a65bff', '#e0c8ff'] },
  map: {
    lit: ['#150f2a', '#241a44', '#2e2156', '#382a66', '#48387e'],
    dim: ['#06040c', '#0a0716', '#0f0a1e', '#140e28', '#1c1434'],
    beaten: ['#110c22', '#1c1536', '#241a44', '#2c2152', '#3a2c68'],
    here: ['#241a48', '#3c2b76', '#4a3590', '#5642a4', '#6c56c0'],
    solid: ['#0c0918', '#151028', '#1c1533', '#231a40', '#2e2454'],
    frame: ['#2a2050', '#45377a', '#6a5aa8', '#8a7cc8', '#c4b8f0'],
    mortar: darker,
    widths: [8, 10, 12],
    lay: { course: 14 },
  },
  ground: { grass: ['#1c1533', '#2a2050', '#45377a', '#6a5aa8', '#a89ae0'], soil: ['#040308', '#07050d', '#0b0817', '#140e24', '#1c1533'] },
  moon: { ramp: ['#0a0714', '#2a1a50', '#6a48cc', '#a65bff', '#e0c8ff'], kind: 'eclipse' },
  decor: glass,
  pics: needlePics,
};

export const SCENERY: Record<TowerDef['theme'], SceneryTheme> = {
  spire: SPIRE,
  fangs: FANGS,
  beacon: BEACON,
  ziggurat: ZIGGURAT,
  needle: NEEDLE,
};
