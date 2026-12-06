import type { CSSProperties } from 'preact';
import { LANTERN, MONSTER_PARTS } from './lantern';
import { fromRows, plainLayers, refine } from './pixel';
import type { Layers, Refined } from './pixel';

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
 * The clown's icons and effects, as rows of keys in `CLOWN_INK` (easier to
 * read and redraw than paths): skills and items are shaded and outlined like
 * the other icons, effects stay flat.
 */
const CLOWN_INK: Record<string, string> = {
  c: '#fff3d6',
  W: '#ffffff',
  y: '#ffd27a',
  Y: '#c98a2b',
  U: '#8a5a1c',
  u: '#6b4a2a',
  h: '#a8743a',
  p: '#ffd23f',
  P: '#fff1a0',
  q: '#b8901e',
  b: '#7fd4ff',
  T: '#e6f7ff',
  B: '#3b8fc4',
  g: '#9fb0c9',
  G: '#5e6b8a',
  a: '#ff6fb5',
  i: '#c23f86',
  v: '#7a1f56',
  k: '#1b1832',
  m: '#4b4778',
  l: '#7b77aa',
  L: '#cfcbee',
  r: '#e5484d',
  R: '#8a2432',
  z: '#ff8a8a',
  n: '#e8e4f0',
  N: '#a8a2c4',
  o: '#ff8a3d',
  t: '#3fe0c5',
  e: '#8be05c',
  f: '#efe6d2',
};
const clownArt = (size: number, rows: string[], flat = false): Art => ({ size, layers: plainLayers(fromRows(size, rows, CLOWN_INK)), flat });
const CLOWN_SPRITES: Record<string, Art> = {
  /* effects */
  pie: clownArt(12, ['............', '............', '...cccccc...', '..cWWccccc..', '.cWcccccccc.', '.yyyyyyyyyy.', '.YyYyYyYyYY.', '..UUUUUUUU..'], true),
  splat: clownArt(12, ['.W.....W....', '..cc..ccc.W.', '.ccccccccc..', 'cccWccccccc.', '.cccccccccc.', '.ccccWccccc.', 'ccccccccccc.', '.cccccccc.c.', '..ccc.ccc...', '.W..c...c...', '....c.......'], true),
  peelFx: clownArt(12, ['............', '.....uu.....', '.....pp.....', '....pPPp....', '....pPPp....', '...pPPPPp...', '..ppqPPqpp..', '.pp.qPPq.pp.', 'pp...pp...pp', 'q..........q'], true),
  drop: clownArt(8, ['...b....', '..bbb...', '..bTb...', '.bbbbb..', '.bTbbb..', '..bbb...'], true),
  cushionFx: clownArt(12, ['............', '............', '............', '............', '...aaaaaa...', '.aaWaaaaaa..', 'aaWaaaaaaaii', 'aaaaaaaaaaii', '.aaaaaaaaii.', '..iiiiiiii..'], true),
  cannonFx: clownArt(16, ['................', '...........kk...', '.........kkLmk..', '.......kkLmmmmk.', '.....kkLmmmmmk..', '....kLmmmmmmk...', '...kLmmmmmmk....', '..kmmmmmmmk.....', '..kmmmmmmk......', '..kmmmmmk.......', '...kkuuuk.......', '..uhhhhhhu......', '.uhhkkkkhhu.....', '.uhkhhhhkhu.....', '.uhhkkkkhhu.....', '..uuuuuuuu......'], true),
  car: clownArt(16, ['................', '................', '................', '.....aaaaaa.....', '....aTTaTTTa....', '....aTTaTTTaa...', '..aaaaaaaaaaaaa.', '.aaaaapaaaaaaaap', '.aaaaaaaaaaaaaa.', '.iiiiiiiiiiiiii.', '..kkk.....kkk...', '.kLLLk...kLLLk..', '.kLkLk...kLkLk..', '..kkk.....kkk...'], true),
  puff: clownArt(12, ['............', '....nnn.....', '...nWWnn.nn.', '.nnnWnnnnWnn', 'nnWnnnnnnnnn', 'nnnnnnnnnNNn', '.nnnnnnNNNn.', '..nNNNNNNn..'], true),
  /* skills */
  custard: clownArt(12, ['............', '............', '...cccccc...', '..cWWccccc..', '.cWcccccccc.', '.cccccccccc.', '.yyyyyyyyyy.', '.YyYyYyYyYY.', '..UUUUUUUU..']),
  peel: clownArt(12, ['.....uu.....', '.....pp.....', '....pPPp....', '....pPPp....', '...pPPPPp...', '...pPPPPp...', '..ppqPPqpp..', '.pp.qPPq.pp.', 'pp..qPPq..pp', 'q...pppp...q']),
  seltzer: clownArt(12, ['..kkk.......', '...l..bb.b..', '..lLlb..b..b', '..bbb.......', '.bbTbb......', '.bTbbb......', '.bTbbb......', '.bbbbb......', '.bbbbb......', '.BBBBB......']),
  rubber: clownArt(12, ['............', '.aa......aa.', 'aWaa....aaaa', '.aaaaaaaaaa.', '..aaaaaaaa..', '.aaaiiiiaaa.', 'aaai....iaaa', '.ii......ii.']),
  pratfall: clownArt(12, ['..p.....p...', '.ppp...ppp..', '..p..p..p...', '....ppp.....', '.....p......', '......rrr...', '.....rzrrr..', '..rrrrrrrrr.', '.rrrrrrrrrrr', '.RRRRRRRRRR.']),
  bow: clownArt(12, ['...kkkkkk...', '...kmkkkk...', '...kmkkkk.p.', '...kmkkkkppp', '...aaaaaa.p.', '...kkkkkk...', 'kkkkkkkkkkkk', '.p..........', 'ppp.........', '.p..........']),
  applause: clownArt(12, ['p..........p', '..p......p..', '....nn.nn...', '...nWnnWnn..', '...nnnnnnn..', '...nnnnnnn..', '....nnnnn...', '....NNNNN...', '.....aaa....', '.....aaa....']),
  clowncar: clownArt(12, ['............', '...aaaaa....', '..aTTaTTa...', '.aaaaaaaaaa.', 'aaaapaaaaaap', 'aaaaaaaaaaaa', 'iiiiiiiiiiii', '.kkk....kkk.', 'kLkLk..kLkLk', '.kkk....kkk.']),
  cushion: clownArt(12, ['............', '............', '...aaaaaa...', '.aaWaaaaaa..', 'aaWaaaaaaaii', 'aaaaaaaaaaii', 'aaaaaaaaaii.', '.iiiiiiiii..']),
  cannon: clownArt(12, ['.........kk.', '.......kkLmk', '.....kkLmmk.', '...kkLmmmk..', '..kLmmmmk...', '.kmmmmmk....', '.kmmmmk.....', '..kkuuk.....', '.uhhhhhu....', 'uhkhhkhhu...', '.uhhhhhu....']),
  encore: clownArt(12, ['.....ccccc..', '....cWcccc..', '...yyyyyyy..', '....UUUUU...', '.cccccc.....', 'cWcccccc....', 'yyyyyyyy..p.', 'YyYyYyYY.ppp', '.UUUUUU...p.']),
  /* items */
  mallet: clownArt(12, ['..rrrrrrrr..', '..zpzzzpzz..', '..rprrrprr..', '..rprrrprr..', '..RpRRRpRR..', '.....hu.....', '.....hu.....', '.....hu.....', '.....hu.....', '.....hu.....', '....uhhu....']),
  pins: clownArt(12, ['..W......W..', '.WWW....WWW.', '.WrW....WrW.', '..W.W..W.W..', '..WW.WW.WW..', '...WWrrWW...', '...WW..WW...', '..WW....WW..', '.WW......WW.', '.rr......rr.']),
  chicken: clownArt(12, ['...rr.......', '..rpp.......', '..pkpo......', '..pppoo.....', '...pp.......', '...ppp......', '...pppp.....', '....pppp....', '.....pppp...', '......ppqp..', '.......qq.q.']),
  honker: clownArt(12, ['.rrr........', 'rzrrr.......', 'rrrrrr......', '.rrrryy.....', '.....yYy....', '......yYy..y', '.......yYyyy', '........yYyy', '.........yyy', '..........yy']),
  umbrella: clownArt(12, ['.....p......', '...aaWaa....', '..aaWWWaa...', '.aaWWaWWaa..', 'aaaWaaaWaaa.', 'a.a.a.a.a.a.', '.....h......', '.....h......', '.....h......', '.....h.h....', '......h.....']),
  balloons: clownArt(12, ['.aa...tt....', 'aWaa.tTtt...', 'aaaa.tttt...', '.aa..ttt....', '..l...l.pp..', '..l...lpPpp.', '...l.l.pppp.', '...l.l..pp..', '....ll..l...', '.....lll....', '.....l......']),
  suit: clownArt(12, ['...aa..aa...', '.aaaaaaaaaa.', 'aaaaapaaaaaa', 'aaa.aaaa.aaa', '...aapaaa...', '...aaaaaa...', '...aapaaa...', '...aaaaaa...', '...aa..aa...', '..aaa..aaa..']),
  motley: clownArt(12, ['...aa..bb...', '.aaaabbbbbb.', 'aabbaaabbaab', 'bbb.bbaa.aaa', '...aabbb...', '...bbaaaa...', '...aabbbb...', '...bbaaaa...', '...aa..bb...', '..aaa..bbb..']),
  coat: clownArt(12, ['...rr..rr...', '.rrrrppRrrr.', 'rrrrRpRrrrrr', 'rrr.RpRr.rrr', '...rRpRrr...', '...rRRRrr...', '...rrppRr...', '...rr..rr...', '..rr....rr..', '.rr......rr.']),
};

export const ART: Record<string, Art> = {
  /* ---- climbers and monsters: Lantern-lit figures, drawn as they are (see lantern.ts) ---- */
  ...Object.fromEntries(Object.entries(LANTERN).map(([name, art]) => [name, { ...art, plain: true }])),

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
  /* skills from the skill tree */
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
  shard: { size: 8, flat: true, layers: [['#7fd4ff', 'M3 0h2v1h-2zM2 1h4v4h-4zM3 5h2v2h-2zM3 7h1v1h-1z'], ['#e6f7ff', 'M3 1h1v3h-1z']] },
  lightning: {
    size: 16,
    flat: true,
    layers: [
      ['#fff3c4', 'M8 0h2v2h-2zM7 2h2v1h-2zM6 3h2v1h-2zM5 4h2v1h-2zM5 5h5v1h-5zM8 6h2v1h-2zM9 7h2v2h-2zM8 9h2v1h-2zM7 10h2v1h-2zM6 11h2v1h-2zM6 12h5v1h-5zM9 13h2v1h-2zM8 14h2v2h-2z'],
      ['#ffffff', 'M8 0h1v2h-1zM7 2h1v1h-1zM6 3h1v1h-1zM5 4h1v1h-1zM6 5h3v1h-3zM9 6h1v3h-1zM8 9h1v1h-1zM7 10h1v1h-1zM6 11h1v1h-1zM7 12h3v1h-3zM9 13h1v1h-1zM8 14h1v2h-1z'],
    ],
  },
  ...CLOWN_SPRITES,
};

const cache = new Map<string, Refined>();

/** A sprite's art as it is drawn: the final grid size and its colour layers. Also used for canvas images (render/bitmaps.ts). */
export function spriteArt(name: string): Refined {
  return refined(name);
}

function refined(name: string): Refined {
  let art = cache.get(name);
  if (!art) {
    const src = ART[name] ?? ART.skull;
    art = src.plain ? { size: src.size, layers: src.layers } : refine(src.size, src.layers, src.flat);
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

/** The sprite to show for a monster in a 32px slot: a boss is too big, so it has a head-and-shoulders crop. */
export function iconOf(type: string): string {
  return ART[`${type}Icon`] ? `${type}Icon` : type;
}

/**
 * Render a named sprite at any pixel size. Icons and effects are drawn at
 * double their source resolution, with an outline unless they are flat; the
 * Lantern-lit figures are drawn as they are. A hairline stroke in each colour
 * hides the seams between neighbouring cells when the game is scaled.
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
