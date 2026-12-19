/** Authored creature details: carved stone, articulated shells, cloth insignia and sharp faces inside the original rig masks. */
import { ornamentLayers } from './actorOrnaments';
import type { ActorMark } from './actorOrnaments';
import type { ActorFinish, ActorMaterials } from './actorMaterials';
import type { Grid, Layers } from './pixel';

type Point = readonly [number, number];
type CreatureBrush = ReturnType<typeof brush>;
type CreatureDesign = (part: string, draw: CreatureBrush) => void;

/** A small deliberate palette per creature; Blood Moon accents follow its existing red light. */
const ACCENTS: Record<string, string> = {
  slime: '#b0e9ad', bat: '#bb8bad', bones: '#e5cdb1', wraith: '#79c5cc', warden: '#d8b484',
  spider: '#9e87cd', serpent: '#74c9c4', gargoyle: '#a5b7df', matriarch: '#c19cda', crab: '#81b8ad',
  jelly: '#a1d5e7', drowned: '#9dbab3', keeper: '#a6c58e', scarab: '#e6c576', mummy: '#ddc29d',
  priest: '#eccf8f', king: '#dbbf87', glass: '#bca3ee', eye: '#b391d7', herald: '#b8acd6',
  eclipse: '#bf9be8', unsealed: '#d6a4ad', reborn: '#d1a69b',
};

function brush(finish: ActorFinish, type: string, moon: boolean) {
  const marks: ActorMark[] = [];
  const relic = finish === 'relic';
  const accent = moon ? (relic ? '#b9796b' : '#f1a190') : ACCENTS[type];
  const light = relic ? '#c7baa8' : '#dfdeea';
  const dark = relic ? '#171825' : '#25233b';
  const metal = relic ? '#b89c78' : '#dfc396';
  const rect = (x: number, y: number, w: number, h: number, color = accent, amount = relic ? .62 : .78) => {
    marks.push({ x, y, w, h, color, amount });
  };
  const line = (points: readonly Point[], color = accent, width = .5, amount = relic ? .62 : .78) => {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
      for (let n = 0; n <= steps; n++) rect(x0 + (x1 - x0) * n / steps, y0 + (y1 - y0) * n / steps, width, width, color, amount);
    }
  };
  const cut = (points: readonly Point[], color = accent) => {
    line(points, dark, 1.5, .76);
    line(points, color, .5, relic ? .66 : .88);
  };
  const gem = (x: number, y: number, w: number, h: number, color = accent) => {
    for (let dy = -h / 2; dy <= h / 2; dy += .5) {
      const span = Math.max(.5, w * (1 - Math.abs(dy) / (h / 2)));
      rect(x - span / 2, y + dy, span, .5, dark, .8);
    }
    line([[x, y - h / 2 + .5], [x - w / 2 + .5, y], [x, y + h / 2 - .5]], color, .5, .9);
    line([[x, y - h / 2 + .5], [x + w / 2 - .5, y], [x, y + h / 2 - .5]], color, .5, .5);
    rect(x, y - .5, .5, 1, light, .9);
  };
  const plate = (x: number, y: number, w: number, h: number) => {
    rect(x, y, w, .5, light, relic ? .32 : .56);
    rect(x, y, .5, h, accent, .62);
    rect(x + w - .5, y + .5, .5, h - .5, dark, .78);
    rect(x + .5, y + h - .5, w - .5, .5, dark, .74);
    if (w >= 4 && h >= 4) {
      rect(x + 1, y + 1, .5, .5, metal, .92);
      rect(x + w - 1.5, y + 1, .5, .5, metal, .92);
    }
  };
  const scales = (x: number, y: number, w: number, h: number, step = 4) => {
    for (let yy = y, row = 0; yy < y + h; yy += step / 2, row++) {
      for (let xx = x + (row % 2 ? step / 2 : 0); xx < x + w; xx += step) {
        line([[xx, yy], [xx + step / 2, yy + 1], [xx + step - .5, yy]], dark, .5, .52);
        rect(xx + .5, yy - .5, 1, .5, accent, .38);
      }
    }
  };
  return { marks, accent, light, dark, metal, rect, line, cut, gem, plate, scales };
}

/** Each authored rig has its own motifs; the clipping brush never invents body geometry or changes its joints. */
const DESIGNS: Record<string, CreatureDesign> = {
  slime(part, b) {
    if (part !== 'Body') return;
    b.line([[6, 18], [8, 14], [12, 12], [17, 12.5]], b.light, 1, .66);
    b.line([[6, 25], [7, 27], [10, 28.5]], b.accent, .5, .32);
    b.rect(7, 21, .5, 2, b.light, .54); b.rect(7.5, 20.5, 1.5, .5, b.accent, .68);
    b.rect(9, 22, .5, 1, b.dark, .32); b.rect(20, 12.5, 1, 1, b.light, .75);
    b.rect(22, 23, 1.5, .5, b.accent, .38);
  },
  bat(part, b) {
    if (part === 'WingL') { b.cut([[9, 12], [6, 11], [3, 10]], b.accent); b.line([[6, 11], [5, 15]], b.dark, .5); }
    if (part === 'WingR') { b.cut([[22, 12], [25, 11], [29, 10]], b.accent); b.line([[25, 11], [26, 15]], b.dark, .5); }
    if (part === 'Body') {
      b.line([[12, 11], [14, 12]], b.dark, 1); b.line([[19, 11], [17, 12]], b.dark, 1);
      b.cut([[13, 16], [15.5, 18], [18, 16]]); b.rect(15, 8, 1, 2, b.light, .55);
    }
  },
  bones(part, b) {
    if (part === 'Skull') { b.cut([[15, 1], [14, 3], [16, 4]], b.dark); b.line([[11, 3], [13, 4]], b.light); b.line([[20, 3], [18, 4]], b.light); }
    if (part === 'Body') { b.line([[16, 11], [16, 21]], b.accent, .5, .7); for (const y of [13, 16, 19]) b.line([[11, y], [15, y + 1], [19, y]], b.light, .5, .62); }
    if (part === 'Weapon') { b.cut([[5, 5], [5, 17]], b.light); b.plate(3, 18, 6, 2); }
  },
  wraith(part, b) {
    if (part === 'Body') {
      b.cut([[12, 4], [9, 10], [10, 15]], b.accent); b.cut([[19, 5], [22, 11], [21, 16]], b.accent);
      b.line([[12, 16], [13.5, 21], [11, 27]], b.accent, .5, .58);
      b.line([[20, 17], [18.5, 23], [20, 29]], b.accent, .5, .52);
      b.gem(15.5, 16.5, 3, 4);
    }
    if (part === 'Lantern') { b.plate(1, 19, 5, 7); b.rect(2, 20, .5, 5, b.metal, .85); }
  },
  warden(part, b) {
    if (part === 'Bell') {
      b.cut([[11, 16], [16, 18], [32, 18], [37, 16]], b.metal);
      b.cut([[23, 2], [23, 7], [25, 9]], b.dark);
      b.line([[12, 9], [17, 10]], b.dark, 1); b.line([[34, 9], [30, 10]], b.dark, 1);
      b.rect(16, 3, 1, 3, b.light, .58); b.rect(30, 4, .5, 3, b.metal, .7);
    }
    if (part === 'Body') { b.plate(12, 23, 11, 13); b.plate(25, 23, 10, 13); b.plate(14, 38, 9, 8); b.plate(27, 38, 8, 8); }
    if (part === 'ArmR') { b.plate(36, 24, 8, 12); b.cut([[37, 29], [42, 30]], b.accent); }
    if (part === 'ArmL') { b.plate(3, 23, 8, 12); b.rect(4, 3, 4, .5, b.light); }
  },
  spider(part, b) {
    if (part === 'Body') { b.gem(16, 18, 7, 9); b.line([[10, 15], [12, 17]], b.light, .5, .66); b.line([[21, 15], [19, 17]], b.light, .5, .66); }
    if (part === 'Legs') for (const y of [15, 20, 25]) { b.rect(5, y, 2, .5, b.accent); b.rect(25, y, 2, .5, b.accent); }
  },
  serpent(part, b) {
    if (part === 'Coil') { b.scales(5, 19, 24, 10, 5); b.cut([[6, 28], [14, 29], [25, 28]], b.accent); }
    if (part === 'Head') { b.line([[3, 5], [8, 4.5], [11, 6]], b.light, .5, .78); b.cut([[9, 9], [10, 12], [12, 15]], b.accent); b.rect(3, 7, 2, .5, b.dark, .85); }
  },
  gargoyle(part, b) {
    if (part === 'Body') {
      b.line([[11, 7], [14, 8]], b.dark, 1); b.line([[21, 7], [18, 8]], b.dark, 1);
      b.cut([[15.5, 5.5], [15.5, 8]], b.light);
      b.cut([[10, 14], [13, 15.5], [16, 14.5], [19, 15.5], [22, 14]], b.accent);
      b.gem(16, 19, 5, 6); b.line([[12, 21], [16, 23], [20, 21]], b.light, .5, .58);
      b.plate(11, 24, 3, 6); b.plate(20, 24, 3, 6);
    }
    if (part === 'WingL') b.cut([[2, 9], [3.5, 12], [7, 14]], b.accent);
    if (part === 'WingR') b.cut([[29, 9], [27.5, 12], [24, 14]], b.accent);
  },
  matriarch(part, b) {
    if (part === 'Body') {
      b.cut([[12, 11], [15, 8], [32, 8], [35, 11]], b.light);
      b.gem(24, 24, 11, 9); b.cut([[12, 22], [15, 26], [18, 27]], b.accent); b.cut([[35, 22], [32, 26], [29, 27]], b.accent);
    }
    if (part === 'Legs') for (const [x, y] of [[5, 20], [9, 29], [4, 39], [40, 20], [35, 29], [41, 39]]) b.plate(x, y, 3, 4);
    if (part === 'Crown') b.line([[19, 4], [23, 2], [27, 4]], b.light, .5, .85);
  },
  crab(part, b) {
    if (part === 'Body') { b.cut([[13, 13], [18, 11], [25, 12], [29, 16]], b.light); b.cut([[15, 16], [20, 18], [26, 16]]); b.gem(22, 14, 4, 3); }
    if (part === 'ClawFront') { b.cut([[3, 6], [8, 7], [12, 11]], b.accent); b.plate(9, 14, 4, 5); }
    if (part === 'ClawBack') b.cut([[2, 21], [8, 23], [12, 23]], b.light);
    if (part === 'Pincer') b.line([[1, 6], [5, 6]], b.light, .5, .84);
  },
  jelly(part, b) {
    if (part === 'Bell') {
      b.line([[7, 11], [10, 7], [15, 5], [20, 7], [24, 11]], b.light, .5, .72);
      b.cut([[10, 12], [14, 13], [20, 12]], b.accent); b.rect(15, 8, 2, 1, b.light, .48);
    }
    if (part === 'Tentacles') { b.line([[9, 17], [10, 22], [14, 26]], b.accent, .5, .65); b.line([[21, 16], [20, 23], [24, 27]], b.accent, .5, .5); }
  },
  drowned(part, b) {
    if (part === 'Body') {
      b.cut([[13, 12], [17, 15], [22, 12]], b.metal); b.cut([[17, 16], [18, 24], [23, 26]], b.accent);
      b.plate(10, 3, 8, 6); for (const y of [18, 22, 26]) b.rect(14, y, 1, 1, b.metal, .85);
    }
    if (part === 'Anchor') { b.cut([[7, 14], [7, 27]], b.light); b.line([[2, 26], [6, 29], [10, 27]], b.accent, 1, .72); }
  },
  keeper(part, b) {
    if (part === 'Body') {
      b.cut([[21, 20], [25, 27], [24, 43]], b.metal); b.cut([[32, 23], [33, 39], [40, 44]], b.accent);
      b.gem(28, 27, 4, 5); b.line([[19, 43], [25, 45], [34, 44]], b.metal, .5, .66);
    }
    if (part === 'Head') { b.line([[18, 10], [22, 11]], b.dark, 1); b.line([[28, 10], [25, 11]], b.dark, 1); b.cut([[22, 15], [23, 19], [26, 21]], b.accent); }
    if (part === 'Lamp') { b.plate(4, 3, 9, 9); b.rect(5, 3, 6, .5, b.light, .88); }
  },
  scarab(part, b) {
    if (part === 'Shell') { b.cut([[14, 10], [20, 9], [27, 12]], b.metal); b.cut([[20, 10], [20, 17]], b.dark); b.gem(20, 14, 7, 5, b.metal); }
    if (part === 'Body') b.scales(12, 19, 17, 3, 4);
    if (part === 'Head') { b.plate(3, 12, 5, 6); b.rect(2, 10, 4, .5, b.light, .7); }
  },
  mummy(part, b) {
    if (part === 'Body') { for (const y of [12, 16, 20, 24]) b.cut([[12, y], [18, y + 1], [22, y]], b.accent); b.gem(18, 14, 4, 5, b.metal); }
    if (part === 'Head') { b.line([[14, 3], [18, 3]], b.light, .5, .75); b.cut([[15, 7], [18, 6]], b.accent); }
    if (part === 'Chain') { b.rect(5, 24, 3, .5, b.light, .84); b.plate(4, 25, 5, 4); }
  },
  priest(part, b) {
    if (part === 'Body') {
      b.cut([[13, 11], [16, 14], [20, 11]], b.metal); b.cut([[14, 16], [14, 25]], b.metal); b.cut([[20, 16], [21, 26]], b.metal);
      b.gem(17, 19, 4, 6, b.metal); b.line([[12, 26], [17, 27], [22, 26]], b.light, .5, .7);
    }
    if (part === 'Staff') { b.rect(5, 10, .5, 17, b.light, .65); b.gem(7, 8, 3, 4, b.metal); }
  },
  king(part, b) {
    if (part === 'Body') {
      b.cut([[18, 23], [25, 26], [32, 23]], b.metal); b.gem(25, 30, 7, 8, b.metal);
      b.cut([[20, 29], [19, 43]], b.accent); b.cut([[29, 29], [31, 44]], b.accent);
      b.line([[17, 12], [23, 14]], b.dark, 1); b.line([[32, 12], [27, 14]], b.dark, 1);
    }
    if (part === 'Chains') { b.line([[18, 5], [22, 8], [30, 6]], b.light, .5, .84); b.line([[17, 13], [25, 17], [33, 13]], b.metal, .5, .8); }
    if (part === 'ArmL' || part === 'ArmR') for (const y of [26, 32, 37]) b.rect(part === 'ArmL' ? 10 : 35, y, 3, .5, b.metal, .65);
  },
  glass(part, b) {
    if (part === 'ShardsBack') { b.cut([[18, 5], [22, 12], [20, 17]], b.light); b.cut([[28, 15], [23, 18], [28, 25]], b.accent); }
    if (part === 'ShardsFront') { b.cut([[7, 5], [12, 13], [9, 19]], b.light); b.cut([[5, 23], [12, 21], [16, 29]], b.accent); }
    if (part === 'Core') b.gem(16, 18, 5, 5, b.light);
  },
  eye(part, b) {
    if (part === 'Orb') { b.cut([[10, 5], [17, 4], [24, 8], [26, 15]], b.accent); b.cut([[23, 9], [20, 12], [23, 16], [20, 21]], b.light); }
    if (part === 'Tendrils') for (const x of [10, 17, 23]) b.line([[x, 21], [x + 1, 25], [x, 29]], b.accent, .5, .6);
  },
  herald(part, b) {
    if (part === 'Body') { b.cut([[12, 13], [16, 15], [22, 12]], b.accent); b.gem(18, 18, 4, 5); b.cut([[13, 22], [14, 29]], b.light); b.cut([[22, 23], [24, 29]], b.accent); }
    if (part === 'Head') { b.cut([[15, 2], [14, 5], [17, 8]], b.light); b.line([[17, 4], [19, 5]], b.dark, 1); }
    if (part === 'Blade') { b.cut([[2, 3], [3, 12], [7, 16]], b.light); b.gem(7, 18, 3, 3); }
  },
  eclipse(part, b) { sealCreature(part, b); },
  unsealed(part, b) { sealCreature(part, b); },
  reborn(part, b) {
    if (part === 'Core') { b.cut([[26, 19], [23, 26], [27, 39], [34, 43], [45, 37], [48, 25], [44, 19]], b.accent); b.plate(24, 29, 5, 7); b.plate(43, 29, 5, 7); }
    if (part === 'Horns') { b.cut([[15, 7], [19, 15], [25, 18]], b.light); b.cut([[55, 7], [51, 15], [45, 18]], b.light); }
    if (part === 'ClawBack') { b.plate(50, 25, 7, 7); b.cut([[53, 20], [58, 25], [61, 31]], b.accent); }
    if (part === 'ClawFront') { b.plate(14, 25, 7, 7); b.cut([[17, 20], [12, 25], [6, 31]], b.accent); }
    if (part === 'HandBack') b.cut([[43, 46], [48, 51], [52, 59]], b.light);
    if (part === 'HandFront') b.cut([[29, 46], [24, 51], [17, 59]], b.light);
  },
};

function sealCreature(part: string, b: CreatureBrush) {
  if (part === 'Disk') {
    b.cut([[15, 12], [19, 9], [28, 9], [33, 13]], b.accent);
    b.cut([[14, 26], [19, 30], [28, 30], [33, 25]], b.accent);
    b.rect(12, 17, 1, 5, b.light, .65); b.rect(35, 18, .5, 5, b.light, .6);
  }
  if (part === 'HandFront') { b.cut([[16, 28], [13, 34], [7, 38]], b.accent); b.plate(9, 35, 5, 4); }
  if (part === 'HandBack') { b.cut([[31, 28], [34, 34], [40, 38]], b.accent); b.plate(34, 35, 5, 4); }
}

/** Optional material marks become ordinary cached layers, with the original alpha and bounds underneath. */
export function monsterOrnaments(type: string, part: string, grid: Grid, roles: ActorMaterials, finish: ActorFinish, moon: boolean): Layers {
  const design = DESIGNS[type];
  if (!design) return [];
  const draw = brush(finish, type, moon);
  design(part, draw);
  return ornamentLayers(grid, roles, draw.marks);
}
