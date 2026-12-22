/**
 * Icons and effect sprites as pixel art (`ART`), every enemy's parts
 * (`FOE_PARTS`), and the art a sprite is drawn from (`spriteArt`). Plain data,
 * read by the canvas renderer and by the `Sprite` component (Sprite.tsx).
 */

import { LANTERN, MONSTER_PARTS, knightRefinement, lanternLook } from './lantern';
import { CHEST_ART } from './chestArt';
import { fromRows, plainLayers, refine } from './pixel';
import { climberRefinement } from './climberRefinement';
import { monsterRefinement } from './monsterRefinement';
import type { Layers, Refined } from './pixel';
import { BLOOD_BOTTLES } from './potionArt';

/** Source pixel art as [fill, path] layers on a square grid. */
interface Art {
  size: number;
  layers: Layers;
  /** Effects that should stay flat: no outline or shading. */
  flat?: boolean;
  /** Art already at its final resolution: used exactly as drawn. */
  plain?: boolean;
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

/**
 * The loose parts of each enemy, back to front (see render/foes.ts): a slime's
 * face slides around its body, a bat's wings beat, the bone guard's skull and
 * sword arm move on their own. Read from each figure's own list of parts in
 * lantern.ts and src/ui/towers/; the art for each part is there, under the
 * enemy's name followed by the part's.
 */
export const FOE_PARTS: Record<string, string[]> = MONSTER_PARTS;

/**
 * The Clown's icons, props and effects, as rows of keys in `CLOWN_INK` (easier to read and redraw than paths). His
 * icons are shaded and outlined like every other; what he throws, drives and trips over is drawn at the size of the
 * figures' own pixels (`clownProp`: 4.5 authored pixels to a pixel, as his 32 grid on a 144 box), so it belongs to them.
 */
const CLOWN_INK: Record<string, string> = {
  // cream, crust and tin
  W: '#ffffff',
  c: '#fff3d6',
  f: '#e8d5ae',
  F: '#c4a878',
  y: '#ffd27a',
  Y: '#d2933a',
  U: '#8a5a1c',
  u: '#5e3c1e',
  n: '#cfc9dd',
  N: '#8a86a6',
  q: '#55516f',
  // banana
  P: '#fff1a0',
  p: '#ffd23f',
  o: '#d99a1e',
  O: '#8f5a14',
  // water
  T: '#e6f7ff',
  b: '#7fd4ff',
  B: '#3b8fc4',
  // rubber and paint
  l: '#ffc4e2',
  a: '#ff8fc6',
  i: '#e85aa3',
  v: '#b83a80',
  x: '#7a1f56',
  z: '#ff8a8a',
  r: '#e5484d',
  R: '#a02c3a',
  X: '#5c1626',
  t: '#3fe0c5',
  e: '#8be05c',
  E: '#3f8f3c',
  g: '#c2c05a',
  h: '#8f8a34',
  // his trousers
  w: '#5e8cf0',
  j: '#3f5fbf',
  // iron and shadow
  L: '#cfcbee',
  m: '#7b77aa',
  d: '#4b4778',
  k: '#2f2b52',
  K: '#1b1832',
};
/** Put together the first time it is drawn, as a figure is (`later` in lantern.ts): most players never meet him. */
function clownArt(size: number, rows: string[], plain = false): Art {
  let layers: Layers | undefined;
  return { size, plain, get layers() { return (layers ??= plainLayers(fromRows(size, rows, CLOWN_INK))); } };
}
const clownProp = (size: number, rows: string[]) => clownArt(size, rows, true);
const CLOWN_SPRITES: Record<string, Art> = {
  /* what he throws, drives and trips over (`clownProp`) */
  pie: clownProp(12, [
    '.....zr.....',
    '.....rR.....',
    '....cWcc....',
    '...cWcccf...',
    '..cWcccfcf..',
    '.cWccccccff.',
    '.cccfccccfF.',
    'yYyyYyyYyyYU',
    '.NnnnnnnnNq.',
    '..NnnnnnNq..',
  ]),
  // its tin, seen from behind once the pie is where it was going
  pieTin: clownProp(12, [
    '....yYyy....',
    '..yYnnnnYy..',
    '.YnnnWnnnNy.',
    '.ynWWnnnnNY.',
    'YnnWnNNnnNNy',
    'ynnnNqqNnnNY',
    'ynnnNqNNnnNy',
    'YnnnnNNnnnNY',
    '.ynnnnnnnNy.',
    '.YnNnnnnNNY.',
    '..yYNNNNYy..',
    '....YyYy....',
  ]),
  // on a face, eyes screwed shut in it and the cherry where a nose goes: it makes a clown of anyone
  cream: clownProp(14, [
    '....W....c....',
    '..WccW.cccc...',
    '.WcccccccccccW',
    '.cckcccccckcf.',
    'Wccckcccckcccf',
    'ccckccrrcckcff',
    '.ccccrzrrccccf',
    '.ccccrrrRcccf.',
    '..cccfrRfcccf.',
    '.cccccffcccff.',
    '.cf.cccccf.cf.',
    '..c..ccf...cf.',
    '.....cf.....c.',
    '......c.......',
  ]),
  splat: clownProp(16, [
    '.....W......c...',
    '..c...c...cc....',
    '...cc.ccccc..W..',
    '.....cccccccc...',
    'W..ccccccccccc..',
    '.ccccccWccccccfW',
    '..cccccccccccf..',
    '.cccWccccccccff.',
    'c.cccccccccccf.c',
    '..ccccccccWccf..',
    '...cccccccccff..',
    '.ccccccccccff.c.',
    '..c..ccccff.f...',
    'W....cc..f...W..',
    '......c...f.....',
  ]),
  peelFx: clownProp(12, [
    '............',
    '......OU....',
    '.....Pp.....',
    '.....Ppo....',
    '....PPpo....',
    '....Pppoo...',
    '...PpcfpoO..',
    '..Ppo.Pp.po.',
    '.Ppo..Pp..po',
    'PpO...po...O',
    'oO....pO....',
    '......O.....',
  ]),
  drop: clownProp(6, ['..b...', '..b...', '.bTb..', '.bTb..', '.bbB..', '..B...']),
  cushionFx: clownProp(16, [
    '................',
    '................',
    '................',
    '................',
    '....llaaa.......',
    '..laaaaaaaai....',
    '.laWlaaaaaaii...',
    '.aaaaaaaaaaiiiia',
    'aaaaaaaaaaaiiiiv',
    'iaaaaaaaaaiiiv.a',
    '.iiiiiiiiiiivv..',
    '..vvvvvvvvvvx...',
  ]),
  cushionFlat: clownProp(16, [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..............ai',
    '.llaaaaaaaaiiaav',
    'aaaaiiaaaiiiiiiv',
    'vvvvvvvvvvvvvxa.',
  ]),
  cannonFx: clownProp(26, [
    '....................RrR...',
    '..................RrryyY..',
    '................RrrzrYyyY.',
    '..............yRrrrzrrYXKY',
    '............yYyRrrrrzrrKKX',
    '..........RryYyyRrrrrrrRKX',
    '.........RrrryYyRrrrrrRYKY',
    '.......yRrrrrryYyRrrrrRYYU',
    '......yYyRrrrrrYyRrrrRYU..',
    '.....yyYyyRrrrrrYyrrRUU...',
    '....RryyYyRrrrrrrRRR......',
    '...RrrryYyrrrrrrRR........',
    '..RrrrrryYyrrrRR..........',
    '..RrrrrrryyRRR............',
    '..RRrrryUUUUUUy...........',
    '...RRyUyyyyyyyyU..........',
    '....yUyyYUUUUYyyUu........',
    '....UyyUyuuuuyUyyUu.......',
    '...uUyUuyyuuyyuUyUuuuuu...',
    '...uUyUuuyyyyuuUyUUUUUUu..',
    '...uUyUuuyyyyuuUyUuuuuuuu.',
    '...uUyUuyyuuyyuUyU...uUUu.',
    '....UyyUyuuuuyUyyU....uu..',
    '....uUyyYUUUUYyyU.........',
    '.....uUyyyyyyyyU..........',
    '......uuUUUUUUu...........',
  ]),
  car: clownProp(34, [
    '.................................',
    '..................t..............',
    '..................L..............',
    '.............yyyyyLyyy...........',
    '...........yyaaaaaaaaaYY.........',
    '..........yaaaaaaaaaaaaaY........',
    '.........laTTTbbaaTTTTbbaY.......',
    '........laTTTbbBaaTTTbbbBaY......',
    '........laTTbbbBaaTTbbbbBaiY.....',
    '.......laaTbbbBBaaTbbbbBBaaiY....',
    '..laaaaaaabbbBBBaabbbBBBBaaaaai..',
    '.laaaaaaaaaaaaaaaaaaaaaaaaaaaaaii',
    'laayaaaaatttaaaaayaaaaatttaaaaiyy',
    'aaaaaaaaatttaaaaaaaaaaatttaaaaiyW',
    'aaaaayaaaaaaaaaaaaaayaaaaaaaaiiyy',
    'iaaaaaaaaaaaayaaaaaaaaaaaaaaaiivY',
    'iiiiiiiiiiiiiiiiiiiiiiiiiiiiiivvv',
    'NvvvvKKKKKvvvvvvvvvvvvKKKKKvvvvxN',
    'nNNNKKyyyKKNNNNNNNNNNKKyyyKKNNNNn',
    '....KyyWyyK..........KyyWyyK.....',
    '....KyWLWyK..........KyWLWyK.....',
    '....KyyWyyK..........KyyWyyK.....',
    '....KKyyyKK..........KKyyyKK.....',
    '......KKK..............KKK.......',
  ]),
  rose: clownProp(9, ['..zrr....', '.rRzrR...', '.rzRrR...', '..RrRR...', '...EE....', '....E.e..', '..e.EeE..', '..EeE....', '....E....']),
  // smoke, in whatever colour it is given
  puff: {
    size: 14,
    plain: true,
    layers: [
      ['currentColor', 'M5 1h4v1h-4zM4 2h6v1h-6zM2 3h9v1h-9zM1 4h11v1h-11zM1 5h12v1h-12zM0 6h14v3h-14zM1 9h12v1h-12zM2 10h4v1h-4zM7 10h5v1h-5zM8 11h3v1h-3z'],
      ['rgba(255, 255, 255, 0.55)', 'M5 1h3v1h-3zM4 2h3v1h-3zM2 3h2v1h-2zM1 4h2v1h-2zM1 5h1v1h-1zM0 6h1v2h-1zM9 5h2v1h-2z'],
      ['rgba(20, 12, 40, 0.14)', 'M12 7h2v2h-2zM5 9h2v1h-2zM9 9h4v1h-4zM3 10h3v1h-3zM8 10h4v1h-4zM8 11h3v1h-3z'],
    ],
  },
  puddle: clownProp(24, ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '....TTTbbbbbbbbbbb......', '.TTbbbbbbbTbbbbbbbbbbb..', 'TbbbbTbbbbbbbbbbTTbbbbbB', '..BBbbbbbbbbbbbbbbbbBB..']),
  /* skills */
  custard: clownArt(12, ['............', '.....zr.....', '.....rR.....', '....WWcc....', '..cWWccccc..', '.cWcccccccc.', '.cccccccccf.', 'yyyyyyyyyyyy', 'YyYyYyYyYyYY', '.nnnnnnnnnn.', '..NNNNNNNN..']),
  peel: clownArt(12, ['.....uU.....', '.....pp.....', '....pPpo....', '....pPpo....', '..pppPppoo..', '.pPpccpccpo.', 'pPpc.pp.cppo', 'pPc.pPpo.cpo', 'pp..pPpo..po', '.po.pPo..oO.', '....pO......']),
  seltzer: clownArt(12, ['...KK.......', '..mLKK.bb..b', '...KK.b..bb.', '...nn.......', '..bbbb......', '.bTbbbb.....', '.bTbbbb.....', '.bWWWWb.....', '.bWrrWB.....', '.bWWWWB.....', '.bbbbBB.....', '.BBBBBB.....']),
  rubber: clownArt(12, ['............', '.aa......aa.', 'aWaa....aaaa', '.aaaaaaaaaa.', '..aaaaaaaa..', '.aaaiiiiaaa.', 'aaai....iaaa', '.ii......ii.']),
  pratfall: clownArt(12, ['rrr......rrr', 'rzrrr..rrrzr', '.RRrr..rrRR.', '...ww..wj...', '.p.ww..wj.p.', 'ppp.wwwj.ppp', '.p..wwwj..p.', '...aaaaai...', '..aaapaaai..', '..aaaaaaii..', '...iiiiii...']),
  bow: clownArt(12, ['....LLLLLL..', '....mLmmmd..', '.p..mLmmmd..', 'ppp.mLmmmd..', '.p..iaaaai..', '....mLmmmd.p', '....mmmmdd..', '.LLLLLLLLLLm', '.mmmmmmmmmmd']),
  applause: clownArt(12, ['.zrr........', 'zrRzr..p....', 'rRzrRr......', 'rzRrRr....p.', 'RrRrRR......', '.RRRR...p...', '...E........', '....E.ee....', '..e.EeeE....', '.eeEEE......', '..E.E.......', '.....E......']),
  clowncar: clownArt(12, ['............', '....aaaaa...', '...aTTaTTa..', '..aTTbaTTba.', '.aaaaaaaaaaa', 'aapaaaapaaay', 'aaaaaaaaaaay', 'iiiiiiiiiiii', '.KKK....KKK.', 'KyWyK..KyWyK', '.KKK....KKK.']),
  cushion: clownArt(12, ['.........gg.', '........gggh', '.........hh.', '...aaaaa....', '..aWWaaaa...', '.aWaaaaaai..', '.aaaaaaaaiaa', '.aaaaaaaiiii', '.iaaaaaiiivv', '..iiiiiiv...', '...vvvvv....']),
  cannon: clownArt(12, ['........yyy.', '.......yrKKy', '.....rryrKKy', '...rryrrryy.', '..rryrrrR...', '.rzryrrR....', '.rrrrrUUU...', '.RrrRUyyyU..', '..RRUyUUyyU.', '....UyUUyyU.', '.....UyyyU..', '......UUU...']),
  encore: clownArt(12, ['.......zr...', '......cWcc..', '.....cWcccc.', '....yyyyyyyy', '.....nnnnnn.', '..zr........', '.cWcc.......', 'cWcccc......', 'yyyyyyyy....', 'YyYyYyYY....', '.nnnnnn.....']),
  /* gear */
  mallet: clownArt(12, ['.yrrrrrrrry.', 'yzyrzzrrryrY', 'yryrrrrrryRY', 'yryrrrrrryRY', 'YRYRRRRRRYRY', '.YRRRRRRRRY.', '.....uU.....', '.....uU.....', '.....uU.....', '.....uU.....', '.....uU.....', '.....UU.....']),
  honker: clownArt(12, ['..........y.', '.........yPy', '.rrr....yyPy', 'rzrrr..yyyPy', 'rrrrryyyyyPy', 'rrrrRYyyyyPY', 'rrrRR..YyyPY', '.RRR....YyPY', '.........YPY', '..........Y.']),
  suit: clownArt(12, ['....nWWn....', '.aaanNNnaaa.', 'aaaaapaaaaaa', 'aai.aaaa.iaa', '.i..aapa..i.', '....aaaai...', '...aaapaai..', '...wwwwwjj..', '...www.wjj..', '..www...wjj.', '..ww.....jj.']),
};

export const ART: Record<string, Art> = {
  /* ---- climbers and monsters: Lantern-lit figures, drawn as they are (see lantern.ts) ---- */
  ...LANTERN,
  // The seven material shapes; each material is one of them in its own tint (MAT_ART in ui/matArt.ts).
  // What only chests hold (chests.md): a stamped seal of wax, a stoppered vial, a cut prism; and the Moon Chisel.
  mat_seal: { size: 12, plain: true, layers: [['#1b1832', 'M4 1h4v1h-4zM2 2h2v1h-2zM8 2h2v1h-2zM1 3h1v2h-1zM10 3h1v2h-1zM1 5h1v3h-1zM10 5h1v3h-1zM2 8h1v1h-1zM9 8h1v1h-1zM3 9h2v1h-2zM7 9h2v1h-2zM5 10h2v1h-2z'], ['#c9472f', 'M4 2h4v1h-4zM2 3h8v5h-8zM3 8h6v1h-6zM5 9h2v1h-2z'], ['#ff8a6a', 'M4 2h2v1h-2zM2 3h2v2h-2z'], ['#7d2a1c', 'M4 4h4v1h-4zM4 5h1v2h-1zM7 5h1v2h-1zM4 7h4v1h-4zM8 8h1v1h-1zM9 6h1v2h-1z'], ['#ffd9a8', 'M5 5h2v2h-2z']] },
  mat_vial: { size: 12, plain: true, layers: [['#1b1832', 'M4 0h4v1h-4zM3 1h1v2h-1zM8 1h1v2h-1zM4 3h1v1h-1zM7 3h1v1h-1zM3 4h1v1h-1zM8 4h1v1h-1zM2 5h1v5h-1zM9 5h1v5h-1zM3 10h6v1h-6z'], ['#8a5a3c', 'M4 1h4v2h-4z'], ['#c9d6ea', 'M5 3h2v1h-2zM4 4h4v1h-4zM3 5h6v2h-6z'], ['#5fc46a', 'M3 7h6v3h-6z'], ['#c4f7b8', 'M3 7h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M4 5h1v1h-1z']] },
  mat_prism: { size: 12, plain: true, layers: [['#1b1832', 'M5 0h2v1h-2zM4 1h1v2h-1zM7 1h1v2h-1zM3 3h1v2h-1zM8 3h1v2h-1zM2 5h1v2h-1zM9 5h1v2h-1zM1 7h1v2h-1zM10 7h1v2h-1zM1 9h10v1h-10z'], ['#e8f0ff', 'M5 1h1v2h-1zM4 3h2v2h-2zM3 5h3v2h-3zM2 7h4v2h-4z'], ['#9fb8f0', 'M6 1h1v2h-1zM6 3h2v2h-2zM6 5h3v2h-3z'], ['#6c7fd0', 'M6 7h4v2h-4z'], ['#ffffff', 'M5 2h1v1h-1zM4 4h1v1h-1z'], ['#ffd166', 'M3 8h1v1h-1z'], ['#ff7a8a', 'M8 8h1v1h-1z']] },
  chisel: { size: 12, layers: [['#1b1832', 'M8 0h3v1h-3zM7 1h1v1h-1zM11 1h1v3h-1zM6 2h1v1h-1zM10 4h1v1h-1zM5 3h1v1h-1zM9 5h1v1h-1zM4 4h1v1h-1zM8 6h1v1h-1zM3 5h1v1h-1zM7 7h1v1h-1zM2 6h1v2h-1zM6 8h1v1h-1zM1 8h1v3h-1zM2 11h2v1h-2zM4 10h1v1h-1zM5 9h1v1h-1z'], ['#8a5a3c', 'M8 1h3v3h-3zM7 2h1v3h-1zM9 4h1v1h-1zM6 3h1v3h-1zM8 5h1v1h-1z'], ['#c9d6ea', 'M5 4h1v3h-1zM4 5h1v3h-1zM6 6h1v2h-1zM7 6h1v1h-1zM3 6h1v4h-1zM2 8h1v3h-1zM5 7h1v2h-1zM4 8h1v2h-1zM3 10h1v1h-1z'], ['#ff5d6c', 'M2 9h1v2h-1zM3 10h1v1h-1z'], ['#ffffff', 'M4 5h1v1h-1zM3 7h1v1h-1z']] },
  potionSeeker: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#d0507a', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#ffc4d6', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  // The five recipes an epic find teaches: the same bottle with a purple stopper.
  potionKeen: { size: 12, layers: [['#b07ef0', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#7fa8f0', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#d6e4ff', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionQuick: { size: 12, layers: [['#b07ef0', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#9ccc4a', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#e4f7b8', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionBulwark: { size: 12, layers: [['#b07ef0', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#2fb8c0', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#b8f1f4', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionFortune: { size: 12, layers: [['#b07ef0', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#f0b83a', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#fff0b8', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionEclipse: { size: 12, layers: [['#b07ef0', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#b8b8d4', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#f2f2ff', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  mat_iron: { size: 12, plain: true, layers: [['#1b1832', 'M4 2h6v1h-6zM3 3h1v1h-1zM10 3h1v1h-1zM2 4h1v1h-1zM10 4h1v1h-1zM1 5h1v1h-1zM10 5h1v1h-1zM1 6h1v1h-1zM9 6h1v1h-1zM1 7h1v1h-1zM8 7h1v1h-1zM2 8h6v1h-6z'], ['#cfcbee', 'M4 3h4v1h-4zM3 4h4v1h-4zM2 5h4v1h-4z'], ['#7b77aa', 'M8 3h1v1h-1zM7 4h1v1h-1zM6 5h1v1h-1zM2 6h4v1h-4z'], ['#4b4778', 'M9 3h1v1h-1zM8 4h2v1h-2zM7 5h3v1h-3zM6 6h3v1h-3zM2 7h6v1h-6z']] },
  mat_sinew: { size: 12, plain: true, layers: [['#1b1832', 'M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM3 3h1v1h-1zM6 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM3 4h1v1h-1zM7 4h1v1h-1zM9 4h1v1h-1zM2 5h1v1h-1zM4 5h2v1h-2zM8 5h1v1h-1zM10 5h1v1h-1zM3 6h1v1h-1zM7 6h2v1h-2zM10 6h1v1h-1zM4 7h3v1h-3zM10 7h1v1h-1zM7 8h3v1h-3z'], ['#d8434a', 'M3 2h1v1h-1zM2 4h1v1h-1zM9 5h1v1h-1zM5 6h1v1h-1zM8 7h1v1h-1z'], ['#ff9a7a', 'M4 2h2v1h-2zM4 6h1v1h-1z'], ['#8a2432', 'M6 2h1v1h-1zM2 3h1v1h-1zM7 3h1v1h-1zM8 4h1v1h-1zM3 5h1v1h-1zM6 6h1v1h-1zM9 6h1v1h-1zM7 7h1v1h-1zM9 7h1v1h-1z']] },
  mat_fang: { size: 12, plain: true, layers: [['#1b1832', 'M2 1h4v1h-4zM1 2h1v1h-1zM6 2h2v1h-2zM1 3h1v1h-1zM8 3h1v1h-1zM2 4h1v1h-1zM9 4h1v1h-1zM3 5h2v1h-2zM9 5h1v1h-1zM5 6h1v1h-1zM9 6h1v1h-1zM6 7h1v1h-1zM9 7h1v1h-1zM6 8h1v1h-1zM9 8h1v1h-1zM7 9h1v1h-1zM9 9h1v1h-1zM8 10h1v1h-1z'], ['#c9b88f', 'M2 2h1v1h-1zM2 3h1v1h-1zM3 4h1v1h-1zM5 5h1v1h-1zM6 6h1v1h-1zM7 7h1v1h-1zM7 8h1v1h-1zM8 9h1v1h-1z'], ['#efe4c4', 'M3 2h3v1h-3zM3 3h2v1h-2zM7 3h1v1h-1zM4 4h5v1h-5zM6 5h3v1h-3zM7 6h2v1h-2zM8 7h1v1h-1zM8 8h1v1h-1z'], ['#ffffff', 'M5 3h2v1h-2z']] },
  mat_shell: { size: 12, plain: true, layers: [['#1b1832', 'M4 1h4v1h-4zM3 2h1v1h-1zM8 2h1v1h-1zM2 3h1v1h-1zM9 3h1v1h-1zM1 4h1v1h-1zM10 4h1v1h-1zM1 5h1v1h-1zM10 5h1v1h-1zM1 6h1v1h-1zM10 6h1v1h-1zM2 7h1v1h-1zM9 7h1v1h-1zM3 8h2v1h-2zM7 8h2v1h-2zM4 9h1v1h-1zM7 9h1v1h-1zM5 10h2v1h-2z'], ['#ffe9a8', 'M4 2h1v1h-1zM6 2h1v1h-1zM3 3h1v1h-1zM6 3h1v1h-1zM2 4h1v1h-1zM5 4h1v1h-1zM8 4h1v1h-1zM4 5h1v1h-1zM7 5h1v1h-1zM3 6h1v1h-1zM6 6h1v1h-1zM9 6h1v1h-1z'], ['#ffb84a', 'M5 2h1v1h-1zM7 2h1v1h-1zM4 3h1v1h-1zM7 3h1v1h-1zM3 4h1v1h-1zM6 4h1v1h-1zM9 4h1v1h-1zM2 5h1v1h-1zM5 5h1v1h-1zM8 5h1v1h-1zM4 6h1v1h-1zM7 6h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM8 7h1v1h-1z'], ['#c9822a', 'M5 3h1v1h-1zM8 3h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM3 5h1v1h-1zM6 5h1v1h-1zM9 5h1v1h-1zM2 6h1v1h-1zM5 6h1v1h-1zM8 6h1v1h-1zM3 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1zM5 8h2v1h-2zM5 9h2v1h-2z']] },
  mat_glyph: { size: 12, plain: true, layers: [['#1b1832', 'M5 0h2v1h-2zM4 1h1v1h-1zM7 1h1v1h-1zM3 2h1v1h-1zM8 2h1v1h-1zM3 3h1v1h-1zM8 3h1v1h-1zM2 4h1v1h-1zM9 4h1v1h-1zM2 5h1v1h-1zM9 5h1v1h-1zM2 6h1v1h-1zM9 6h1v1h-1zM3 7h1v1h-1zM8 7h1v1h-1zM3 8h1v1h-1zM8 8h1v1h-1zM4 9h1v1h-1zM7 9h1v1h-1zM5 10h2v1h-2z'], ['#8c6be2', 'M5 1h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM4 3h1v1h-1zM3 4h2v1h-2zM6 4h1v1h-1zM3 5h1v1h-1zM3 6h2v1h-2zM6 6h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM4 8h2v1h-2zM5 9h1v1h-1z'], ['#4e37a3', 'M6 1h1v1h-1zM7 2h1v1h-1zM7 3h1v1h-1zM7 4h2v1h-2zM7 5h2v1h-2zM7 6h2v1h-2zM7 7h1v1h-1zM6 8h2v1h-2zM6 9h1v1h-1z'], ['#b8fff0', 'M5 2h1v1h-1zM5 3h2v1h-2zM5 4h1v1h-1zM4 5h3v1h-3zM5 6h1v1h-1zM5 7h1v1h-1z']] },
  mat_hide: { size: 12, plain: true, layers: [['#1b1832', 'M1 1h2v1h-2zM8 1h2v1h-2zM1 2h1v1h-1zM3 2h5v1h-5zM9 2h1v1h-1zM2 3h1v1h-1zM8 3h1v1h-1zM2 4h1v1h-1zM9 4h1v1h-1zM1 5h1v1h-1zM9 5h1v1h-1zM1 6h1v1h-1zM9 6h1v1h-1zM2 7h1v1h-1zM8 7h1v1h-1zM2 8h1v1h-1zM4 8h4v1h-4zM9 8h1v1h-1zM1 9h2v1h-2zM8 9h2v1h-2z'], ['#a8743a', 'M2 2h1v1h-1zM8 2h1v1h-1zM3 3h2v1h-2zM6 3h2v1h-2zM3 4h1v1h-1zM5 4h2v1h-2zM8 4h1v1h-1zM2 5h3v1h-3zM6 5h3v1h-3zM2 6h1v1h-1zM4 6h3v1h-3zM8 6h1v1h-1zM3 7h2v1h-2zM6 7h2v1h-2zM3 8h1v1h-1zM8 8h1v1h-1z'], ['#6b4a2a', 'M5 3h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM5 5h1v1h-1zM3 6h1v1h-1zM7 6h1v1h-1zM5 7h1v1h-1z']] },
  mat_pearl: { size: 12, plain: true, layers: [['#1b1832', 'M4 2h4v1h-4zM3 3h1v1h-1zM8 3h1v1h-1zM2 4h1v1h-1zM9 4h1v1h-1zM2 5h1v1h-1zM9 5h1v1h-1zM2 6h1v1h-1zM9 6h1v1h-1zM2 7h1v1h-1zM9 7h1v1h-1zM3 8h1v1h-1zM8 8h2v1h-2zM4 9h4v1h-4z'], ['#ffffff', 'M4 3h1v1h-1zM3 4h1v1h-1z'], ['#b8fff0', 'M5 3h2v1h-2zM4 4h3v1h-3zM3 5h3v1h-3zM3 6h2v1h-2z'], ['#3fe0c5', 'M7 3h1v1h-1zM7 4h1v1h-1zM6 5h2v1h-2zM5 6h3v1h-3zM3 7h4v1h-4zM4 8h1v1h-1z'], ['#2c6a72', 'M8 4h1v1h-1zM8 5h1v1h-1zM8 6h1v1h-1zM7 7h2v1h-2zM5 8h3v1h-3z']] },

  /* ---- the Demon Hunter's gear ---- */
  crossbow: { size: 12, layers: [['#8a5a3c', 'M1 6h9v1h-9zM1 7h2v2h-2z'], ['#dbe4f0', 'M9 1h1v4h-1zM9 7h1v4h-1zM10 2h1v2h-1zM10 8h1v2h-1z'], ['#fff3d6', 'M8 1h1v1h-1zM7 2h1v4h-1zM7 7h1v3h-1zM8 10h1v1h-1z'], ['#ffc94a', 'M10 6h2v1h-2z']] },
  cross: { size: 12, layers: [['#ffc94a', 'M5 1h2v10h-2zM2 3h8v2h-8z'], ['#ffe9a8', 'M5 1h1v10h-1zM2 3h8v1h-8z'], ['#fff3d6', 'M5 3h2v2h-2z']] },
  coat: { size: 12, layers: [['#5a4a7a', 'M3 1h2v1h-2zM7 1h2v1h-2zM1 2h10v1h-10zM0 3h12v2h-12zM2 5h8v6h-8z'], ['#d8434a', 'M4 2h4v2h-4z'], ['#a8743a', 'M2 6h8v1h-8z'], ['#2f2b52', 'M5 7h2v4h-2z']] },

  /* ---- the Clown's effects, skills and gear ---- */
  ...CLOWN_SPRITES,

  /* ---- small map icons (8 grid) ---- */
  fang: { size: 8, layers: [['#9ff7e6', 'M1 0h2v4h-2zM5 0h2v4h-2zM1 4h1v2h-1zM6 4h1v2h-1zM1 6h1v1h-1zM6 6h1v1h-1z'], ['#3fe0c5', 'M2 4h1v2h-1zM5 4h1v2h-1z']] },
  logo: { size: 8, layers: [['#ffb84a', 'M1 0h1v1h-1zM3 0h2v1h-2zM6 0h1v1h-1zM1 1h6v2h-6zM2 3h4v5h-4z'], ['#1d1a33', 'M3 6h2v2h-2z']] },
  coin: { size: 8, layers: [['#ffc94a', 'M2 0h4v1h-4zM1 1h6v1h-6zM0 2h8v4h-8zM1 6h6v1h-6zM2 7h4v1h-4z'], ['#d98a2b', 'M3 2h2v4h-2z']] },
  skull: { size: 8, layers: [['#8f89b3', SKULL], ['#211d3d', SKULL_HOLES]] },
  eliteSkull: { size: 8, layers: [['#ff5d6c', SKULL], ['#211d3d', SKULL_HOLES]] },
  whiteSkull: { size: 8, layers: [['#f4efe1', SKULL], ['#7a2430', SKULL_HOLES]] },
  // The treasure room's chest on the map (the room's own is `bigChest`, chestArt.ts): banded wood, a gold lip and a lock.
  chest: { size: 12, layers: [['#9c6a38', 'M2 2h8v1h-8zM1 3h10v2h-10z'], ['#c28a4c', 'M3 2h6v1h-6z'], ['#754a2a', 'M1 6h10v4h-10z'], ['#4a2e1c', 'M1 9h10v1h-10z'], ['#f2b53a', 'M0 5h12v1h-12zM2 2h1v8h-1zM9 2h1v8h-1z'], ['#ffe9a8', 'M5 5h2v3h-2z'], ['#0d0b18', 'M5 6h1v1h-1z']] },
  chestOpen: { size: 12, layers: [['#f2b53a', 'M2 1h8v1h-8zM1 2h10v3h-10z'], ['#8a2432', 'M2 2h8v3h-8z'], ['#754a2a', 'M1 6h10v4h-10z'], ['#4a2e1c', 'M1 9h10v1h-10z'], ['#f2b53a', 'M0 5h12v1h-12zM2 5h1v5h-1zM9 5h1v5h-1z'], ['#ffe9a8', 'M5 6h2v2h-2z']] },
  ...CHEST_ART,
  // What a chest gives, as it pops out (`chestFx` in render/effects.ts): a coin larger than the kills' own.
  chestCoin: { size: 12, layers: [['#f2b53a', 'M4 1h4v1h-4zM2 2h8v1h-8zM1 3h10v6h-10zM2 9h8v1h-8zM4 10h4v1h-4z'], ['#ffe9a8', 'M4 2h3v1h-3zM2 3h2v2h-2z'], ['#b06a1e', 'M5 4h2v4h-2zM8 8h2v1h-2zM9 6h1v2h-1z']] },
  grave: { size: 8, layers: [['#c2bedb', 'M2 0h4v1h-4zM1 1h6v6h-6zM0 7h8v1h-8z'], ['#4a4466', 'M3 2h2v4h-2zM2 3h4v1h-4z']] },
  pennant: { size: 8, layers: [['#c2bedb', 'M1 0h1v8h-1z'], ['#ffc94a', 'M2 0h5v1h-5zM2 1h4v1h-4zM2 2h5v1h-5zM2 3h3v1h-3z']] },
  crown: { size: 8, layers: [['#ffc94a', 'M0 2h1v2h-1zM3 1h2v3h-2zM7 2h1v2h-1zM0 4h8v3h-8z'], ['#e5484d', 'M3 5h2v1h-2z']] },
  /* the Blood Moon's moves (render/moonFx.ts) */
  crescent: { size: 8, layers: [['#d6304a', 'M2 0h4v1h-4zM1 1h3v1h-3zM0 2h3v1h-3zM0 3h2v2h-2zM0 5h3v1h-3zM1 6h3v1h-3zM2 7h4v1h-4z'], ['#ff8a96', 'M2 1h1v1h-1zM1 2h1v4h-1zM2 6h1v1h-1z']] },
  /** The moon move's sigil: the crescent in moonlight, so it reads on a red wall (Blood Moon round 2, R2). */
  crescentPale: { size: 8, layers: [['#ffe1e5', 'M2 0h4v1h-4zM1 1h3v1h-3zM0 2h3v1h-3zM0 3h2v2h-2zM0 5h3v1h-3zM1 6h3v1h-3zM2 7h4v1h-4z'], ['#ffffff', 'M2 1h1v1h-1zM1 2h1v4h-1zM2 6h1v1h-1z']] },
  hexFlame: { size: 8, layers: [['#b81f3c', 'M3 0h1v1h-1zM3 1h2v1h-2zM2 2h4v2h-4zM1 4h6v3h-6zM2 7h4v1h-4z'], ['#ff6a7c', 'M3 3h2v1h-2zM2 4h4v2h-4zM3 6h2v2h-2z'], ['#ffd0d6', 'M3 5h2v2h-2z']] },
  flame: { size: 8, layers: [['#ff7a3c', 'M3 0h1v1h-1zM3 1h2v1h-2zM2 2h4v2h-4zM1 4h6v3h-6zM2 7h4v1h-4z'], ['#ffe9a8', 'M3 3h2v1h-2zM2 4h4v2h-4zM3 6h2v2h-2z']] },

  /* ---- 12 grid icons ---- */
  /* the later towers' boss marks on the map (12 grid) and banner signs in their rooms (8 grid) */
  lampMark: { size: 12, layers: [['#3f6b74', 'M5 0h2v1h-2zM3 1h6v1h-6zM2 7h8v1h-8zM3 8h6v3h-6zM2 11h8v1h-8z'], ['#ffd166', 'M3 2h6v5h-6z'], ['#fff3d6', 'M5 3h2v3h-2z'], ['#d8434a', 'M3 9h6v1h-6z']] },
  sunMark: { size: 12, layers: [['#ffe9a8', 'M5 0h2v1h-2zM5 11h2v1h-2zM0 5h1v2h-1zM11 5h1v2h-1zM1 1h1v1h-1zM10 1h1v1h-1zM1 10h1v1h-1zM10 10h1v1h-1z'], ['#ffc94a', 'M4 2h4v1h-4zM3 3h6v6h-6zM4 9h4v1h-4zM2 4h1v4h-1zM9 4h1v4h-1z'], ['#3fe0c5', 'M5 5h2v2h-2z']] },
  starMark: { size: 12, layers: [['#cdb4ff', 'M5 0h2v12h-2zM0 5h12v2h-12z'], ['#a65bff', 'M4 3h4v6h-4zM3 4h6v4h-6z'], ['#f6f0ff', 'M5 5h2v2h-2z']] },
  waveSign: { size: 8, layers: [['#ffd166', 'M3 0h2v2h-2z'], ['#9ff7e6', 'M0 4h2v1h-2zM2 3h2v1h-2zM4 4h2v1h-2zM6 3h2v1h-2z'], ['#3fa8b0', 'M0 6h2v1h-2zM2 5h2v1h-2zM4 6h2v1h-2zM6 5h2v1h-2z']] },
  sunSign: { size: 8, layers: [['#ffe9a8', 'M0 0h1v1h-1zM7 0h1v1h-1zM0 7h1v1h-1zM7 7h1v1h-1z'], ['#ffc94a', 'M2 1h4v1h-4zM1 2h6v4h-6zM2 6h4v1h-4z'], ['#3fe0c5', 'M3 3h2v2h-2z']] },
  starSign: { size: 8, layers: [['#a65bff', 'M3 0h2v8h-2zM0 3h8v2h-8zM2 2h4v4h-4z'], ['#f6f0ff', 'M3 3h2v2h-2z']] },
  bell: { size: 12, layers: [['#ffc94a', 'M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v5h-6zM2 8h8v1h-8zM1 9h10v1h-10z'], ['#d98a2b', 'M7 3h2v5h-2zM8 8h2v1h-2zM9 9h2v1h-2zM5 10h2v1h-2z']] },
  cog: { size: 12, layers: [['#dcd8f0', 'M5 0h2v12h-2zM0 5h12v2h-12zM3 2h6v8h-6zM2 3h8v6h-8zM1 1h2v2h-2zM9 1h2v2h-2zM1 9h2v2h-2zM9 9h2v2h-2z'], ['#1d1a33', 'M5 4h2v4h-2zM4 5h4v2h-4z']] },
  lock: { size: 12, layers: [['#8f89b3', 'M3 2h6v1h-6zM3 3h1v2h-1zM8 3h1v2h-1zM2 5h8v6h-8z'], ['#12101f', 'M5 7h2v2h-2z']] },
  health: { size: 12, layers: [['#ff5d6c', HEART], ['#ffb3ba', 'M2 3h2v1h-2z']] },
  armor: { size: 12, layers: [['#6c9bf0', 'M1 1h10v1h-10z'], ['#3b6fd6', SHIELD], ['#ffc94a', 'M5 2h2v7h-2zM2 4h8v1h-8z']] },
  power: { size: 12, layers: [['#eef3fa', 'M5 0h1v8h-1z'], ['#9fb0c9', 'M6 1h1v7h-1z'], ['#ffc94a', 'M3 8h6v1h-6zM5 11h2v1h-2z'], ['#8a5a3c', 'M5 9h2v2h-2z']] },
  speed: { size: 12, layers: [['#8be05c', BOLT]] },
  // An open book, and a lucky star.
  wisdom: { size: 12, layers: [['#efe6ff', 'M1 3h4v7h-4zM7 3h4v7h-4z'], ['#b08cff', 'M2 2h3v1h-3zM7 2h3v1h-3zM2 5h2v1h-2zM8 5h2v1h-2zM2 7h2v1h-2zM8 7h2v1h-2z'], ['#6a4cc0', 'M5 3h2v8h-2z']] },
  luck: { size: 12, layers: [['#ff9ad5', 'M5 0h2v4h-2zM5 8h2v4h-2zM0 5h4v2h-4zM8 5h4v2h-4zM4 4h4v4h-4z'], ['#ffe0f2', 'M5 5h2v2h-2z'], ['#ff9ad5', 'M9 1h1v1h-1zM1 10h1v1h-1z']] },
  crit: { size: 12, layers: [['#ffd166', 'M5 0h2v4h-2zM5 8h2v4h-2zM0 5h4v2h-4zM8 5h4v2h-4zM4 4h4v4h-4zM2 2h2v2h-2zM8 2h2v2h-2zM2 8h2v2h-2zM8 8h2v2h-2z'], ['#fff3c4', 'M5 5h2v2h-2z']] },
  regen: { size: 12, layers: [['#3fe0c5', 'M5 2h2v8h-2zM2 5h8v2h-8z'], ['#9ff7e6', 'M5 2h1v3h-1zM2 5h3v1h-3z']] },

  /* the alchemist's potions (src/ui/UpgradesAlchemy.tsx), one per recipe in `POTIONS`, and condensed knowledge */
  potionVigor: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#e0584f', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#ffb0a8', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionPlenty: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#7fd06a', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#d8ffc0', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionSage: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#4fd6c4', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#c8fff6', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionGilt: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#c99a2e', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#ffe8a0', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionFury: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#f0a040', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#ffe0a8', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionShell: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#4f9ad0', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#bfe4ff', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionSun: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#e8c440', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#fff3b8', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  potionVoid: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#c9d6ea', 'M5 1h2v2h-2zM3 3h6v1h-6zM2 4h8v6h-8zM3 10h6v1h-6z'], ['#9a68e0', 'M3 6h6v4h-6zM2 6h1v4h-1zM9 6h1v4h-1z'], ['#e2ccff', 'M3 6h2v1h-2zM4 8h1v1h-1z'], ['#ffffff', 'M3 4h1v1h-1z']] },
  knowledge: { size: 12, layers: [['#3d6fb0', 'M5 0h2v1h-2zM4 1h4v1h-4zM3 2h6v1h-6zM2 3h8v5h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z'], ['#9fd8ff', 'M4 3h4v4h-4zM5 2h2v1h-2z'], ['#ffffff', 'M4 3h1v2h-1z'], ['#ffe9a8', 'M6 5h1v1h-1z']] },

  /* items */
  sword: { size: 12, layers: [['#eef3fa', 'M5 0h1v8h-1z'], ['#9fb0c9', 'M6 1h1v7h-1z'], ['#ffc94a', 'M3 8h6v1h-6zM5 11h2v1h-2z'], ['#8a5a3c', 'M5 9h2v2h-2z']] },
  shield: { size: 12, layers: [['#6c9bf0', 'M1 1h10v1h-10z'], ['#3b6fd6', SHIELD], ['#ffc94a', 'M5 2h2v7h-2zM2 4h8v1h-8z']] },
  mail: { size: 12, layers: [['#8fa3c4', SHIRT], ['#dbe4f0', 'M3 2h1v1h-1zM4 5h1v5h-1z'], ['#4f5d80', 'M3 8h6v1h-6zM5 2h2v1h-2z']] },
  grimoire: { size: 12, layers: [['#c9472f', BOOK], ['#7d2a1c', 'M2 1h1v10h-1z'], ['#fff3d6', 'M10 2h1v8h-1z'], ['#ffe9a8', 'M6 4h1v1h-1zM5 5h3v2h-3zM6 7h1v1h-1z'], ['#ffc94a', 'M3 1h7v1h-7zM3 10h7v1h-7z']] },
  codex: { size: 12, layers: [['#3b6fd6', BOOK], ['#27479a', 'M2 1h1v10h-1z'], ['#fff3d6', 'M10 2h1v8h-1z'], ['#9ff7e6', 'M5 4h3v1h-3zM4 5h5v2h-5zM5 7h3v1h-3zM6 8h1v1h-1z'], ['#c2bedb', 'M3 1h7v1h-7zM3 10h7v1h-7z']] },
  robe: { size: 12, layers: [['#7a4fe0', 'M3 1h2v1h-2zM7 1h2v1h-2zM1 2h10v1h-10zM0 3h12v2h-12zM3 5h6v4h-6zM2 9h8v2h-8z'], ['#3fe0c5', 'M5 2h2v9h-2z']] },
  band: { size: 12, layers: [['#ffc94a', 'M4 3h4v1h-4zM3 4h1v1h-1zM8 4h1v1h-1zM2 5h1v4h-1zM9 5h1v4h-1zM3 9h1v1h-1zM8 9h1v1h-1zM4 10h4v1h-4z'], ['#3fe0c5', 'M5 1h2v3h-2z'], ['#9ff7e6', 'M5 1h1v1h-1z']] },
  charm: { size: 12, layers: [['#ffc94a', 'M5 0h2v2h-2zM4 1h1v1h-1zM7 1h1v1h-1z'], ['#ff5d6c', 'M2 3h3v1h-3zM7 3h3v1h-3zM1 4h10v3h-10zM2 7h8v1h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z'], ['#ffb3ba', 'M2 4h2v1h-2z']] },

  axe: { size: 12, layers: [['#8a5a3c', 'M5 1h2v10h-2z'], ['#dbe4f0', 'M7 1h3v1h-3zM7 2h4v4h-4zM7 6h3v1h-3z'], ['#9fb0c9', 'M3 1h2v1h-2zM2 2h3v4h-3zM3 6h2v1h-2z'], ['#ffc94a', 'M5 7h2v1h-2z']] },
  mace: { size: 12, layers: [['#8a5a3c', 'M5 5h2v7h-2z'], ['#9fb0c9', 'M4 1h4v4h-4z'], ['#eef3fa', 'M5 0h2v1h-2zM3 2h1v2h-1zM8 2h1v2h-1zM5 2h1v1h-1z'], ['#ffc94a', 'M5 5h2v1h-2z']] },
  buckler: { size: 12, layers: [['#8a5a3c', 'M4 2h4v1h-4zM3 3h6v1h-6zM2 4h8v4h-8zM3 8h6v1h-6zM4 9h4v1h-4z'], ['#c08a5c', 'M4 3h3v1h-3zM3 4h2v1h-2z'], ['#dbe4f0', 'M4 1h4v1h-4zM4 10h4v1h-4zM1 4h1v4h-1zM10 4h1v4h-1z'], ['#ffc94a', 'M5 5h2v2h-2z']] },
  harness: { size: 12, layers: [['#a8443a', SHIRT], ['#ffc94a', 'M3 5h1v1h-1zM4 6h1v1h-1zM5 7h2v1h-2zM7 6h1v1h-1zM8 5h1v1h-1z'], ['#6e2a24', 'M3 10h6v1h-6zM5 2h2v1h-2z']] },
  folio: { size: 12, layers: [['#3fa7c9', BOOK], ['#2a7a99', 'M2 1h1v10h-1z'], ['#fff3d6', 'M10 2h1v8h-1z'], ['#ffe9a8', 'M6 3h2v1h-2zM5 4h2v1h-2zM5 5h3v1h-3zM6 6h2v1h-2zM6 7h1v1h-1z'], ['#c2bedb', 'M3 1h7v1h-7zM3 10h7v1h-7z']] },
  psalter: { size: 12, layers: [['#7a1f2b', BOOK], ['#4a1018', 'M2 1h1v10h-1z'], ['#fff3d6', 'M10 2h1v8h-1z'], ['#ff5d6c', 'M6 3h1v1h-1zM5 4h3v3h-3zM6 7h1v1h-1z'], ['#ffc94a', 'M3 1h7v1h-7zM3 10h7v1h-7z']] },
  orb: { size: 12, layers: [['#7a4fe0', 'M4 1h4v1h-4zM3 2h6v1h-6zM2 3h8v4h-8zM3 7h6v1h-6zM4 8h4v1h-4z'], ['#c9b3ff', 'M4 3h2v1h-2zM3 4h1v1h-1z'], ['#ffc94a', 'M5 9h2v1h-2zM3 10h6v1h-6z']] },
  mantle: { size: 12, layers: [['#3fa7c9', 'M4 1h4v1h-4zM3 2h6v2h-6zM2 4h8v4h-8zM1 8h10v3h-10z'], ['#2a7a99', 'M4 5h1v6h-1zM7 5h1v6h-1z'], ['#ffc94a', 'M5 2h2v1h-2z']] },
  purse: { size: 12, layers: [['#8a5a3c', 'M4 1h4v1h-4zM5 2h2v2h-2zM3 4h6v1h-6zM2 5h8v5h-8zM3 10h6v1h-6z'], ['#c08a5c', 'M3 5h2v1h-2z'], ['#ffc94a', 'M4 3h4v1h-4zM5 6h2v3h-2z']] },
  vial: { size: 12, layers: [['#8a5a3c', 'M5 0h2v1h-2z'], ['#dbe4f0', 'M5 1h2v3h-2z'], ['#8be05c', 'M3 4h6v1h-6zM2 5h8v5h-8zM3 10h6v1h-6z'], ['#c9f7a8', 'M3 5h1v3h-1z']] },
  horn: { size: 12, layers: [['#e8d7a8', 'M1 8h2v2h-2zM3 7h2v3h-2zM5 6h2v4h-2zM7 4h2v6h-2zM9 2h2v8h-2z'], ['#b39a68', 'M1 9h4v1h-4zM5 9h4v1h-4zM9 9h2v1h-2z'], ['#ffc94a', 'M4 7h1v3h-1zM8 4h1v6h-1z'], ['#5a3a24', 'M10 3h1v6h-1z'], ['#8a5a3c', 'M2 5h1v3h-1zM3 4h5v1h-5z']] },
  pilgrim: { size: 12, layers: [['#8a7a5c', SHIRT], ['#c2b48f', 'M3 2h1v1h-1zM4 5h1v5h-1z'], ['#3fe0c5', 'M5 4h2v4h-2zM4 5h4v2h-4z'], ['#9ff7e6', 'M5 4h1v1h-1z']] },
  aegis: { size: 12, layers: [['#9b7bf0', 'M1 1h10v1h-10z'], ['#5a3bb8', SHIELD], ['#3fe0c5', 'M5 3h2v1h-2zM4 4h1v2h-1zM7 4h1v2h-1zM5 6h2v1h-2zM5 7h2v2h-2z'], ['#9ff7e6', 'M5 4h2v2h-2z']] },
  moss: { size: 12, layers: [['#4f8a3c', 'M3 1h2v1h-2zM7 1h2v1h-2zM1 2h10v1h-10zM0 3h12v2h-12zM3 5h6v4h-6zM2 9h8v2h-8z'], ['#8be05c', 'M5 2h2v9h-2z'], ['#c9f7a8', 'M1 3h1v1h-1zM10 3h1v1h-1zM3 9h1v1h-1zM8 9h1v1h-1z']] },

  /* skills */
  /* ---- the Demon Hunter's skills ---- */
  hallowed: { size: 12, layers: [['#ffe9a8', 'M2 9h1v1h-1zM3 8h1v1h-1zM4 7h1v1h-1zM5 6h1v1h-1zM6 5h1v1h-1zM7 4h1v1h-1z'], ['#ffc94a', 'M8 1h3v1h-3zM10 2h1v2h-1zM8 2h2v2h-2z'], ['#fff3d6', 'M1 10h1v1h-1zM0 11h1v1h-1zM2 1h1v3h-1zM1 2h3v1h-3z']] },
  lastrites: { size: 12, layers: [['#ffc94a', 'M3 0h6v1h-6zM2 1h1v1h-1zM9 1h1v1h-1z'], ['#eef3fa', 'M3 3h6v1h-6zM2 4h8v3h-8zM3 7h6v1h-6zM4 8h4v2h-4z'], ['#211d3d', 'M3 5h2v2h-2zM7 5h2v2h-2zM5 9h1v1h-1z']] },
  pin: { size: 12, layers: [['#8a5a3c', 'M0 10h12v2h-12z'], ['#dbe4f0', 'M5 2h2v5h-2z'], ['#ffc94a', 'M4 7h4v1h-4zM5 8h2v2h-2z'], ['#e5484d', 'M4 0h1v2h-1zM7 0h1v2h-1z']] },
  flash: { size: 12, flat: true, layers: [['#ffe9a8', BURST_RAYS], ['#ffffff', 'M5 2h2v8h-2zM3 4h6v2h-6z']] },
  ground: { size: 12, layers: [['#ffc94a', 'M1 8h10v1h-10zM0 9h1v2h-1zM11 9h1v2h-1zM1 11h10v1h-10z'], ['#ffe9a8', 'M5 1h2v7h-2zM3 3h6v2h-6z']] },
  tumble: { size: 12, layers: [['#8be05c', 'M4 1h4v1h-4zM2 2h2v1h-2zM8 2h2v1h-2zM1 3h1v2h-1zM1 7h1v2h-1zM2 9h2v1h-2zM4 10h4v1h-4zM8 9h2v1h-2z'], ['#c9f7a8', 'M9 5h3v1h-3zM10 6h1v1h-1zM10 3h1v2h-1z']] },
  volley: { size: 12, layers: [['#dbe4f0', 'M1 2h7v1h-7zM1 6h7v1h-7zM1 10h7v1h-7z'], ['#ffc94a', 'M8 1h2v3h-2zM8 5h2v3h-2zM8 9h2v3h-2zM10 2h1v1h-1zM10 6h1v1h-1zM10 10h1v1h-1z'], ['#e5484d', 'M0 1h1v1h-1zM0 3h1v1h-1zM0 5h1v1h-1zM0 7h1v1h-1zM0 9h1v1h-1zM0 11h1v1h-1z']] },
  heartseeker: { size: 12, layers: [['#e5484d', HEART], ['#ffb3ba', 'M2 3h2v1h-2z'], ['#dbe4f0', 'M0 11h1v1h-1zM1 10h1v1h-1zM2 9h1v1h-1zM3 8h1v1h-1zM8 3h1v1h-1zM9 2h1v1h-1zM10 1h1v1h-1z'], ['#ffc94a', 'M10 0h2v1h-2zM11 1h1v1h-1z']] },
  beads: { size: 12, layers: [['#8be05c', 'M5 0h2v1h-2zM2 1h1v1h-1zM9 1h1v1h-1zM0 4h1v1h-1zM11 4h1v1h-1zM1 7h1v1h-1zM10 7h1v1h-1z'], ['#ffc94a', 'M5 5h2v7h-2zM3 7h6v1h-6z']] },
  tithe: { size: 12, layers: [['#e5484d', 'M5 1h2v2h-2zM4 3h4v2h-4zM3 5h6v4h-6zM4 9h4v1h-4z'], ['#ffb3ba', 'M4 5h1v2h-1z'], ['#8be05c', 'M8 9h3v1h-3zM9 8h1v3h-1z']] },
  cleave: { size: 12, layers: [['#ffe9a8', SLASH]] },
  bash: { size: 12, layers: [['#6c9bf0', 'M1 1h10v1h-10z'], ['#3b6fd6', SHIELD], ['#ffe9a8', 'M0 0h1v1h-1zM11 0h1v1h-1zM0 9h1v1h-1zM11 9h1v1h-1zM5 4h2v2h-2z']] },
  ironwill: { size: 12, layers: [['#8fa3c4', HEART], ['#dbe4f0', 'M2 3h2v1h-2z'], ['#4f5d80', 'M5 4h2v3h-2zM4 5h4v1h-4z']] },
  secondwind: { size: 12, layers: [['#8be05c', 'M5 2h2v8h-2zM2 5h8v2h-8z'], ['#c9f7a8', 'M5 2h1v3h-1zM2 5h3v1h-3z']] },
  bulwark: { size: 12, layers: [['#eef3fa', 'M1 1h10v1h-10z'], ['#8fa3c4', SHIELD], ['#dbe4f0', 'M2 2h2v4h-2z'], ['#4f5d80', 'M5 4h2v2h-2z']] },
  ember: { size: 12, layers: [['#ff7a3c', 'M6 1h1v1h-1zM5 2h2v2h-2zM4 4h4v2h-4zM3 6h6v3h-6zM4 9h4v1h-4z'], ['#ffe9a8', 'M5 6h2v3h-2z']] },
  ward: { size: 12, layers: [['#3fe0c5', 'M2 2h8v1h-8zM2 3h1v4h-1zM9 3h1v4h-1zM3 7h1v1h-1zM8 7h1v1h-1zM4 8h1v1h-1zM7 8h1v1h-1zM5 9h2v1h-2z'], ['#9ff7e6', 'M5 4h2v3h-2zM4 5h4v1h-4z']] },
  /** The ward's dome over the caster: a pixel arc and a dotted inner one, in the ward's colour (`currentColor`). */
  wardDome: { size: 32, layers: [['currentColor', 'M12 1h8v1h-8zM10 2h3v1h-3zM19 2h3v1h-3zM9 3h2v1h-2zM21 3h2v1h-2zM8 4h2v1h-2zM22 4h2v1h-2zM7 5h2v1h-2zM23 5h2v1h-2zM7 6h1v1h-1zM24 6h1v1h-1zM6 7h2v1h-2zM24 7h2v1h-2zM5 8h2v1h-2zM25 8h2v1h-2zM5 9h1v1h-1zM26 9h1v1h-1zM4 10h2v1h-2zM26 10h2v1h-2zM4 11h1v1h-1zM27 11h1v1h-1zM4 12h1v1h-1zM27 12h1v1h-1zM3 13h2v1h-2zM27 13h2v1h-2zM3 14h1v1h-1zM28 14h1v1h-1zM3 15h1v1h-1zM28 15h1v1h-1zM2 16h2v1h-2zM28 16h2v1h-2zM2 17h1v1h-1zM29 17h1v1h-1zM2 18h1v1h-1zM29 18h1v1h-1zM2 19h1v1h-1zM29 19h1v1h-1zM1 20h2v1h-2zM29 20h2v1h-2zM1 21h1v1h-1zM30 21h1v1h-1zM1 22h1v1h-1zM30 22h1v1h-1zM1 23h1v1h-1zM30 23h1v1h-1zM1 24h1v1h-1zM30 24h1v1h-1zM1 25h1v1h-1zM30 25h1v1h-1zM1 26h1v1h-1zM30 26h1v1h-1zM1 27h1v1h-1zM30 27h1v1h-1zM1 28h1v1h-1zM30 28h1v1h-1zM1 29h1v1h-1zM30 29h1v1h-1zM1 30h1v1h-1zM30 30h1v1h-1z'], ['#e8fffa', 'M13 5h1v1h-1zM16 5h1v1h-1zM19 5h1v1h-1zM12 6h1v1h-1zM11 7h1v1h-1zM20 7h1v1h-1zM10 8h1v1h-1zM22 8h1v1h-1zM9 9h1v1h-1zM8 10h1v1h-1zM23 10h1v1h-1zM7 11h1v1h-1zM24 12h1v1h-1zM25 14h1v1h-1zM6 15h1v1h-1zM5 16h1v1h-1zM26 16h1v1h-1zM5 19h1v1h-1zM26 19h1v1h-1zM4 20h1v1h-1zM27 21h1v1h-1zM4 23h1v1h-1zM27 24h1v1h-1zM4 26h1v1h-1zM27 27h1v1h-1zM4 29h1v1h-1zM27 30h1v1h-1z']] },
  /** A rune that rises off the ward's ring. */
  runeMote: { size: 12, layers: [['currentColor', 'M5 1h2v1h-2zM4 2h4v1h-4zM3 3h2v1h-2zM7 3h2v1h-2zM2 4h2v1h-2zM8 4h2v1h-2zM1 5h2v1h-2zM9 5h2v1h-2zM1 6h2v1h-2zM9 6h2v1h-2zM2 7h2v1h-2zM8 7h2v1h-2zM3 8h2v1h-2zM7 8h2v1h-2zM4 9h4v1h-4zM5 10h2v1h-2z'], ['#e8fffa', 'M5 3h2v1h-2zM5 4h2v1h-2zM3 5h6v1h-6zM5 7h2v1h-2z']] },
  frost: { size: 12, layers: [['#7fd4ff', 'M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v1h-6zM2 4h8v3h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z'], ['#e6f7ff', 'M4 3h2v1h-2zM3 4h2v1h-2z']] },
  siphon: { size: 12, layers: [['#e5484d', 'M5 1h2v2h-2zM4 3h4v2h-4zM3 5h6v4h-6zM4 9h4v1h-4z'], ['#ffb3ba', 'M4 5h1v2h-1z']] },
  storm: { size: 12, layers: [['#ffe9a8', BOLT], ['#7fd4ff', 'M1 2h2v1h-2zM9 8h2v1h-2z']] },
  /* alterations */
  rend: { size: 12, layers: [['#e5484d', 'M8 0h1v1h-1zM7 1h1v1h-1zM11 1h1v1h-1zM6 2h1v1h-1zM10 2h1v1h-1zM5 3h1v1h-1zM9 3h1v1h-1zM4 4h1v1h-1zM8 4h1v1h-1zM3 5h1v1h-1zM7 5h1v1h-1zM11 5h1v1h-1zM2 6h1v1h-1zM6 6h1v1h-1zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h1v1h-1zM9 7h1v1h-1zM4 8h1v1h-1zM8 8h1v1h-1zM3 9h1v1h-1zM7 9h1v1h-1zM6 10h1v1h-1z'], ['#ffb3ba', 'M8 1h1v1h-1zM7 2h1v1h-1zM11 2h1v1h-1zM6 3h1v1h-1zM10 3h1v1h-1zM5 4h1v1h-1zM9 4h1v1h-1zM4 5h1v1h-1zM8 5h1v1h-1zM3 6h1v1h-1zM7 6h1v1h-1zM11 6h1v1h-1zM2 7h1v1h-1zM6 7h1v1h-1zM10 7h1v1h-1zM5 8h1v1h-1zM9 8h1v1h-1zM4 9h1v1h-1zM8 9h1v1h-1zM7 10h1v1h-1z'], ['#8a2230', 'M1 8h1v1h-1zM3 10h1v1h-1zM6 11h1v1h-1z']] },
  executioner: { size: 12, layers: [['#dbe4f0', 'M2 1h3v1h-3zM1 2h5v1h-5zM0 3h5v1h-5zM0 4h4v1h-4zM1 5h3v1h-3zM2 6h2v1h-2z'], ['#9fb0c9', 'M5 3h1v1h-1zM4 4h2v1h-2zM4 5h1v1h-1z'], ['#8a5a3c', 'M6 3h1v1h-1zM7 4h1v1h-1zM8 5h1v1h-1zM9 6h1v1h-1zM10 7h1v1h-1zM11 8h1v1h-1z'], ['#e5484d', 'M2 7h1v1h-1zM1 8h1v1h-1zM3 8h1v1h-1zM2 9h1v1h-1z']] },
  warcry: { size: 12, layers: [['#ffb84a', 'M6 1h1v1h-1zM3 2h1v1h-1zM7 2h1v1h-1zM10 2h1v1h-1zM4 3h1v1h-1zM8 3h1v1h-1zM11 3h1v1h-1zM5 4h1v1h-1zM8 4h1v1h-1zM11 4h1v1h-1zM5 5h1v1h-1zM8 5h1v1h-1zM11 5h1v1h-1zM5 6h1v1h-1zM8 6h1v1h-1zM11 6h1v1h-1zM5 7h1v1h-1zM8 7h1v1h-1zM11 7h1v1h-1zM4 8h1v1h-1zM8 8h1v1h-1zM11 8h1v1h-1zM3 9h1v1h-1zM7 9h1v1h-1zM10 9h1v1h-1zM6 10h1v1h-1z'], ['#ffe9a8', 'M1 4h2v1h-2zM0 5h4v1h-4zM0 6h1v1h-1zM3 6h1v1h-1zM1 7h2v1h-2z'], ['#d98a2b', 'M1 6h2v1h-2z']] },
  riposte: { size: 12, layers: [['#eef3fa', 'M0 0h1v1h-1zM11 0h1v1h-1zM1 1h1v1h-1zM10 1h1v1h-1zM2 2h1v1h-1zM9 2h1v1h-1z'], ['#9fb0c9', 'M3 3h1v1h-1zM8 3h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM5 5h2v1h-2zM5 6h2v1h-2zM4 7h1v1h-1zM7 7h1v1h-1z'], ['#ffc94a', 'M3 7h1v1h-1zM8 7h1v1h-1zM3 8h1v1h-1zM8 8h1v1h-1z'], ['#8a5a3c', 'M2 9h1v1h-1zM9 9h1v1h-1zM1 10h1v1h-1zM10 10h1v1h-1z']] },
  laststand: { size: 12, layers: [['#c2bedb', 'M1 0h1v1h-1zM1 1h1v1h-1zM1 2h1v1h-1zM1 3h1v1h-1zM1 4h1v1h-1zM1 5h1v1h-1zM1 6h1v1h-1zM1 7h1v1h-1zM1 8h1v1h-1zM1 9h1v1h-1zM0 10h3v1h-3z'], ['#ffc94a', 'M2 1h5v1h-5zM2 2h1v1h-1zM5 2h3v1h-3zM2 3h1v1h-1zM6 3h2v1h-2zM2 4h7v1h-7zM2 5h4v1h-4z'], ['#e5484d', 'M3 2h2v1h-2zM3 3h3v1h-3z']] },
  unbroken: { size: 12, layers: [['#8fa3c4', 'M1 0h10v1h-10zM1 1h1v1h-1zM4 1h7v1h-7zM1 2h1v1h-1zM3 2h2v1h-2zM7 2h4v1h-4zM1 3h4v1h-4zM7 3h4v1h-4zM1 4h2v1h-2zM9 4h2v1h-2zM1 5h2v1h-2zM9 5h2v1h-2zM2 6h3v1h-3zM7 6h3v1h-3zM3 7h2v1h-2zM7 7h2v1h-2zM4 8h4v1h-4zM5 9h2v1h-2z'], ['#dbe4f0', 'M2 1h2v1h-2zM2 2h1v1h-1z'], ['#8be05c', 'M5 2h2v1h-2zM5 3h2v1h-2zM3 4h6v1h-6zM3 5h6v1h-6zM5 6h2v1h-2zM5 7h2v1h-2z']] },
  meteor: { size: 12, layers: [['#ff7a3c', 'M0 0h1v1h-1zM1 1h1v1h-1zM4 1h1v1h-1zM2 2h1v1h-1zM5 2h1v1h-1zM3 3h2v1h-2zM6 3h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM3 5h1v1h-1zM5 5h1v1h-1z'], ['#ffe9a8', 'M7 7h2v1h-2zM7 8h3v1h-3zM8 9h2v1h-2z'], ['#c9472f', 'M8 5h2v1h-2zM6 6h5v1h-5zM6 7h1v1h-1zM9 7h2v1h-2zM6 8h1v1h-1zM10 8h1v1h-1zM6 9h2v1h-2zM10 9h1v1h-1zM7 10h3v1h-3z'], ['#ffc94a', 'M5 4h2v1h-2zM6 5h2v1h-2zM5 6h1v1h-1z']] },
  wildfire: { size: 12, layers: [['#ff7a3c', 'M4 0h1v1h-1zM3 1h2v1h-2zM10 1h1v1h-1zM3 2h3v1h-3zM9 2h2v1h-2zM2 3h4v1h-4zM8 3h3v1h-3zM2 4h2v1h-2zM5 4h2v1h-2zM8 4h3v1h-3zM1 5h2v1h-2zM5 5h2v1h-2zM8 5h1v1h-1zM10 5h1v1h-1zM1 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM1 7h1v1h-1zM6 7h2v1h-2zM10 7h1v1h-1z'], ['#ffe9a8', 'M4 4h1v1h-1zM3 5h2v1h-2zM9 5h1v1h-1zM2 6h4v1h-4zM9 6h1v1h-1zM2 7h4v1h-4zM8 7h2v1h-2zM2 8h4v1h-4zM8 8h2v1h-2zM3 9h2v1h-2z'], ['#c9472f', 'M1 8h1v1h-1zM6 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM5 9h2v1h-2zM8 9h2v1h-2zM3 10h2v1h-2z']] },
  tomb: { size: 12, layers: [['#7fd4ff', 'M2 1h8v1h-8zM1 2h1v1h-1zM4 2h5v1h-5zM10 2h1v1h-1zM1 3h1v1h-1zM3 3h6v1h-6zM10 3h1v1h-1zM1 4h4v1h-4zM7 4h2v1h-2zM10 4h1v1h-1zM1 5h3v1h-3zM8 5h1v1h-1zM10 5h1v1h-1zM1 6h3v1h-3zM8 6h1v1h-1zM10 6h1v1h-1zM1 7h4v1h-4zM7 7h2v1h-2zM10 7h1v1h-1zM1 8h8v1h-8zM10 8h1v1h-1zM1 9h1v1h-1zM10 9h1v1h-1zM2 10h8v1h-8z'], ['#e6f7ff', 'M2 2h2v1h-2zM2 3h1v1h-1z'], ['#3b8fc4', 'M9 2h1v1h-1zM9 3h1v1h-1zM5 4h2v1h-2zM9 4h1v1h-1zM4 5h1v1h-1zM7 5h1v1h-1zM9 5h1v1h-1zM4 6h1v1h-1zM7 6h1v1h-1zM9 6h1v1h-1zM5 7h2v1h-2zM9 7h1v1h-1zM9 8h1v1h-1zM2 9h8v1h-8z']] },
  mirror: { size: 12, layers: [['#3fe0c5', 'M4 1h5v1h-5zM3 2h1v1h-1zM8 2h2v1h-2zM3 3h1v1h-1zM7 3h2v1h-2zM3 4h1v1h-1zM7 4h2v1h-2zM3 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM3 6h2v1h-2zM6 6h1v1h-1zM8 6h1v1h-1zM4 7h2v1h-2z'], ['#e6f7ff', 'M4 2h2v1h-2zM4 3h1v1h-1zM7 5h1v1h-1zM7 6h1v1h-1zM6 7h2v1h-2z'], ['#9ff7e6', 'M6 2h2v1h-2zM5 3h2v1h-2zM4 4h3v1h-3zM4 5h2v1h-2zM5 6h1v1h-1z'], ['#ffc94a', 'M4 0h4v1h-4zM3 1h1v1h-1zM9 1h1v1h-1zM2 2h1v1h-1zM10 2h1v1h-1zM2 3h1v1h-1zM9 3h1v1h-1zM2 4h1v1h-1zM9 4h1v1h-1zM2 5h1v1h-1zM9 5h1v1h-1zM2 6h1v1h-1zM9 6h1v1h-1zM3 7h1v1h-1zM8 7h1v1h-1zM4 8h4v1h-4zM5 9h2v1h-2zM4 10h4v1h-4z']] },
  quicken: { size: 12, layers: [['#ffc94a', 'M1 0h10v1h-10zM1 10h10v1h-10z'], ['#3fe0c5', 'M3 2h6v1h-6zM4 3h4v1h-4zM5 4h2v1h-2zM5 5h2v1h-2zM5 7h2v1h-2zM4 8h4v1h-4zM3 9h6v1h-6z'], ['#d98a2b', 'M2 1h1v1h-1zM9 1h1v1h-1zM2 2h1v1h-1zM10 2h1v1h-1zM3 3h1v1h-1zM9 3h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM4 6h1v1h-1zM7 6h1v1h-1zM3 7h1v1h-1zM8 7h1v1h-1zM2 8h1v1h-1zM9 8h1v1h-1zM2 9h1v1h-1zM10 9h1v1h-1z']] },
  lifebind: { size: 12, layers: [['#e5484d', 'M2 2h2v1h-2zM8 2h2v1h-2zM1 3h4v1h-4zM7 3h4v1h-4zM1 4h1v1h-1zM3 4h8v1h-8zM1 5h1v1h-1zM3 5h8v1h-8zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z'], ['#ffb3ba', 'M2 4h1v1h-1zM2 5h1v1h-1z'], ['#3fe0c5', 'M1 1h4v1h-4zM7 1h4v1h-4zM0 2h1v1h-1zM5 2h2v1h-2zM11 2h1v1h-1zM0 3h1v1h-1zM11 3h1v1h-1zM0 4h1v1h-1zM11 4h1v1h-1zM0 5h1v1h-1zM11 5h1v1h-1zM1 6h1v1h-1zM10 6h1v1h-1zM2 7h1v1h-1zM9 7h1v1h-1zM3 8h1v1h-1zM8 8h1v1h-1zM4 9h1v1h-1zM7 9h1v1h-1zM5 10h2v1h-2z']] },
  /* ---- battle effects (flat; `currentColor` ones are tinted from CSS) ---- */
  /** The Demon Hunter's crossbow bolt, flying to the right. */
  quarrel: { size: 12, flat: true, layers: [['#8a5a3c', 'M1 5h8v2h-8z'], ['#e5484d', 'M0 4h2v1h-2zM0 7h2v1h-2z'], ['#dbe4f0', 'M9 4h1v4h-1zM10 5h2v2h-2z']] },
  /** The Holy Cross's light, for his effects. */
  holy: { size: 12, flat: true, layers: [['#ffe9a8', 'M5 0h2v12h-2zM1 3h10v2h-10z'], ['#ffffff', 'M5 3h2v2h-2z']] },
  /** One of his prayer beads. */
  bead: { size: 8, flat: true, layers: [['#8be05c', 'M2 1h4v1h-4zM1 2h6v4h-6zM2 6h4v1h-4z'], ['#c9f7a8', 'M2 2h2v2h-2z']] },
  slash: { size: 12, flat: true, layers: [['#ffe9a8', SLASH], ['#ffffff', 'M4 4h1v2h-1zM3 6h1v2h-1z']] },
  gash: { size: 12, flat: true, layers: [['#e5484d', SLASH], ['#ffb3ba', 'M4 4h1v2h-1zM3 6h1v2h-1z']] },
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
  // ice growing from the floor round a frozen enemy: three spikes on a base, lit from the left
  icicle: {
    size: 12,
    flat: true,
    layers: [
      ['#7fd4ff', 'M5 0h1v1h-1zM5 1h2v1h-2zM1 2h1v1h-1zM5 2h2v1h-2zM1 3h2v1h-2zM4 3h3v1h-3zM10 3h1v1h-1zM1 4h2v1h-2zM4 4h4v1h-4zM9 4h2v1h-2zM0 5h3v1h-3zM4 5h4v1h-4zM9 5h2v1h-2zM0 6h12v1h-12zM0 7h12v2h-12zM1 9h10v1h-10z'],
      ['#3b8fc4', 'M6 2h1v3h-1zM2 3h1v3h-1zM10 4h1v2h-1zM7 5h1v1h-1zM1 8h10v1h-10zM2 9h8v1h-8z'],
      ['#e6f7ff', 'M5 1h1v4h-1zM1 3h1v2h-1zM9 4h1v1h-1zM0 6h3v1h-3zM4 6h2v1h-2z'],
    ],
  },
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

// The moon forms of the recipes (alchemy.md, A26): each bottle with a blood-red stopper, rose glass and its colour
// run toward blood, named `potionBlood<Recipe>` beside `potion<Recipe>`.
for (const [name, art] of Object.entries(ART)) {
  if (!/^potion[A-Z]/.test(name) || name.startsWith('potionBlood')) continue;
  const blood = (hex: string) => {
    const k = (i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
    return `#${[0xc8, 0x1e, 0x2e].map((r, i) => Math.round(k(i) * 0.55 + r * 0.45).toString(16).padStart(2, '0')).join('')}`;
  };
  const layers = art.layers.map(([ink, path], i) => [i === 0 ? '#9c1828' : i === 1 ? '#e2c0c8' : i === 4 ? ink : blood(ink), path]) as Layers;
  ART[`potionBlood${name.slice(6)}`] = { ...art, layers };
}
// The blood towers' own recipes (alchemy.md, A27): the purple-stoppered bottle of an epic's recipe, in blood glass
// and the recipe's colour.
for (const [name, ink] of Object.entries(BLOOD_BOTTLES)) {
  const base = ART.potionKeen;
  const light = (hex: string) => `#${[0, 1, 2].map((i) => Math.min(255, Math.round(parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) * 0.6 + 255 * 0.4)).toString(16).padStart(2, '0')).join('')}`;
  ART[name] = { ...base, layers: base.layers.map(([c, path], i) => [i === 1 ? '#e2c0c8' : i === 2 ? ink : i === 3 ? light(ink) : c, path]) as Layers };
}

const cache = new Map<string, Refined>();
let refinedGraphics = false;
let refinedActors = false;

/** Select the approved Forged actors; callers clear canvas caches when the graphics setting changes. */
export function setActorRefinement(enabled: boolean): boolean {
  if (refinedActors === enabled) return false;
  refinedActors = enabled;
  cache.clear();
  return true;
}

export function actorRefinementEnabled(): boolean {
  return refinedActors;
}

/** Switch the small Knight art pass without altering the original source art. */
export function setSpriteRefinement(enabled: boolean) {
  if (refinedGraphics === enabled) return;
  refinedGraphics = enabled;
  cache.clear();
}

/** A sprite's art as it is drawn: the final grid size and its colour layers. Also used for canvas images (render/bitmaps.ts). */
export function spriteArt(name: string): Refined {
  let art = cache.get(name);
  if (!art) {
    const candidate = refinedActors ? climberRefinement(name, 'forged') ?? monsterRefinement(name, 'forged') : undefined;
    const polished = refinedGraphics ? knightRefinement(name) : undefined;
    const look = ART[name] ? undefined : lanternLook(name);
    const src = (candidate && { ...candidate, plain: true }) ?? (polished && { ...polished, plain: true }) ?? ART[name] ?? (look && { ...look, plain: true }) ?? ART.skull;
    art = src.plain ? { size: src.size, layers: src.layers } : refine(src.size, src.layers, src.flat);
    cache.set(name, art);
  }
  return art;
}

/** The sprite to show for a monster in a 32px slot: a boss is too big, so it has a head-and-shoulders crop. */
export function iconOf(type: string): string {
  return ART[`${type}Icon`] ? `${type}Icon` : type;
}
