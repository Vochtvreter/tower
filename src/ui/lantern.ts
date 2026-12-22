/**
 * The Lantern-lit figures: climbers and the first two towers' monsters as rows of
 * palette keys, split into the parts their rigs move, and the climbers' parts in
 * each look of their gear.
 */

import { fromRows, plainLayers, rimLight } from './pixel';
import type { Grid, Layers, Rim } from './pixel';
import { COLD, GLOW, GREEN, PALETTE, WARM } from './lanternKit';
import { MOON_CASTS, castColour } from './moonCast';
import type { Figure } from './lanternKit';
import { TOWER_FIGURES } from './towers';
import type { ClassId, Piece } from '../game/types';

/**
 * Lantern-lit character art. Figures are drawn on a 32px grid (bosses on
 * 48px) with no outline: dark, cool shapes with a warm rim of torch light on
 * the side facing it, and a few colours that glow on their own (eyes, the
 * lantern, the book). Each sprite is written as rows of palette keys, one
 * character per pixel, '.' for empty; short rows are padded on the right.
 *
 * Everything is split into loose parts so it can move on its own terms: the
 * climbers for their rigs in render/hero.ts, the monsters for theirs in
 * render/foes.ts (their parts are listed in FOE_PARTS in sprites.ts).
 */
// The palette, the rims and the shape of a monster are shared with the
// towers' own figure files (src/ui/towers/), so they live in lanternKit.ts.
/* ------------------------------------------------------------------ */
/* Climbers: each part catches the light on its own edge               */
/* ------------------------------------------------------------------ */
interface Part {
  /** Which light catches its edge; null for things that glow themselves. */
  rim: Rim | null;
  rows: string[];
  /** Extra palette keys for this part (they may also replace a shared key's colour). */
  palette?: Record<string, string>;
  /** The part this one was cut apart from: the light falls on the two as on one, so no seam shows where they meet. */
  half?: string;
}

/** Colours the climbers add to the shared palette: a fuller ramp for steel, the red cloth, the shield and the robe. */
const KNIGHT_RAMPS: Record<string, string> = {
  i: '#625d93',
  v: '#a7a1cf',
  f: '#f07a5c',
  F: '#561a3c',
  a: '#5d80dc',
  E: '#161d52',
};
const ROBE_RAMPS: Record<string, string> = {
  g: '#8c6be2',
  w: '#4e37a3',
  x: '#31226a',
  Q: '#170f38',
  F: '#561a3c',
};

/** The clown's colours: the suit from light to dark (a, i, v, x, Q), greasepaint (f, F), the hair (O, g, X, H), rosy cheeks (D), the shoes' shine and soles (w, I), yellow pompoms and brass (Y, J) and the trousers' shade (E). */
const CLOWN_RAMPS: Record<string, string> = {
  a: '#ff8fc6',
  i: '#e2559e',
  v: '#b0387b',
  x: '#741e54',
  Q: '#451037',
  f: '#f3e2cc',
  F: '#d2bca2',
  O: '#ffb066',
  g: '#f07c2c',
  X: '#b04c1c',
  H: '#6a2a10',
  D: '#ff9aa4',
  w: '#ff9d94',
  I: '#4a0f1c',
  Y: '#ffd23f',
  J: '#b97a18',
  E: '#141d4a',
};

const CLIMBER_PARTS: Record<string, Part> = {
  knightBody: {
    rim: WARM,
    palette: KNIGHT_RAMPS,
    rows: [
      '..........fff',
      '.........rffrRR',
      '........rrfrrRRF',
      '........rF..lvvli',
      '.......rR..lvvllim',
      '.......R...illllimd',
      '...........imKKKKKd',
      '...........imKyKKyd',
      '...........limmmmmd',
      '............limmmd',
      '............dmimdd',
      '.........lvlidmimilvli',
      '.........liimmilimillid',
      '.........lmmdfrrRdmmd',
      '..........mmdfroRimd',
      '..........mmdfoyommd',
      '..........mmdfroRimd',
      '..........dmdrrRRmdd',
      '..........dKKkokKKKd',
      '..........lidrfrRimd',
      '..........imdrfRRmmd',
      '..........mmddrRdmdd',
      '..........limd..imdd',
      '..........limd..imdd',
      '..........dmmd..dddk',
      '..........lvid..ilmd',
      '..........mmdd..mddk',
      '..........limd..imdd',
      '..........limd..imdd',
      '..........mmdd..mddk',
      '..........dmmdk.dmddk',
      '.........kkddkK.kkddkK',
    ],
  },
  // The sword arm, apart from the body so it can swing from the shoulder (see hero.ts).
  knightArm: {
    rim: null,
    palette: KNIGHT_RAMPS,
    rows: [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '.....................lid',
      '.....................ilmd',
      '......................imd',
    ],
  },
  knightSword: {
    rim: null,
    palette: KNIGHT_RAMPS,
    rows: [
      '.........................L',
      '.........................Lv',
      '.........................Lv',
      '.........................Wv',
      '.........................Lv',
      '.........................Ll',
      '.........................Ll',
      '.........................Ll',
      '.........................Ll',
      '.........................Ll',
      '.........................Ll',
      '.........................Ll',
      '.........................Ll',
      '.........................Li',
      '.........................Li',
      '......................UoyyooUu',
      '........................lvid',
      '........................limd',
      '........................mmdk',
      '.........................oU',
    ],
  },
  knightShield: {
    rim: WARM,
    palette: KNIGHT_RAMPS,
    rows: [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '..bbbbbbbbbbU',
      '..baaaabbbbBU',
      '..baaLbLbLbBU',
      '..babLLLLNbBU',
      '..bbbbLLNbBBU',
      '..bbbbLLNbBBU',
      '..bbbbLKNbBEU',
      '..bbbbbbbBBEU',
      '..bbbbbbBBBEU',
      '...bbbbBBBEU',
      '...bbbBBBEEU',
      '....bbBBEEU',
      '.....bBEEU',
      '......BEU',
      '.......u',
    ],
  },
  spellwrightBody: {
    rim: WARM,
    palette: ROBE_RAMPS,
    rows: [
      '...........PP',
      '..........PgA',
      '..........PgPA',
      '...........PgPA',
      '...........PgPPA',
      '..........PpgPAA',
      '..........pgpPPAQ',
      '.........pgppPPPAQ',
      '.........tTttttttts',
      '......pggppPPPPPPPAAA',
      '.......AQQQQQQQQQQAA',
      '..........nKKKKKKN',
      '..........nKTtKTtN',
      '..........nKKKKKKN',
      '..........nnKKKKNN',
      '.........pnnPPPPNNA',
      '........pgpPPPPPPAAQ',
      '........ppPPtPPPPAAQpP',
      '.......ppPPPtPPPPAAQ.PAn',
      '.......pPPPPtPPPAAAQ',
      '.......pPPPPtPPAAAQQ',
      '.......poyoooooUUuuA',
      '.......pPPoPtPPPPAAQ',
      '......pPPPUPtPPxPPAAQ',
      '......pPPxPPtPwxPPAAQ',
      '......pPwxPPtPPxPAAQQ',
      '......pPxPPPtPPPxPAQQ',
      '.....pPwxPPPtPPwxPAAQQ',
      '.....pPxPPPPtPPPxPAQQA',
      '.....pPAPPPPtPPPAPAQQA',
      '.....pA.wPA.s.PA.PAQ.Q',
      '.....A...A.......A',
    ],
  },
  spellwrightBook: {
    rim: null,
    palette: ROBE_RAMPS,
    rows: [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '.......................ccc.ccc',
      '.......................ctc.ctc',
      '.......................cccCccc',
      '.......................ctcCctc',
      '.......................CccuccC',
      '.......................rRRRRRF',
      '........................RFtFR',
      '..........................t',
    ],
  },
  spellwrightSpark: {
    rim: null,
    rows: [
      '',
      '',
      '',
      '',
      '',
      '',
      '..........................t',
      '..........................T',
      '........................tTWTt',
      '..........................T',
      '..........................t',
    ],
  },
  // The grimoire, hung at her hip under the belt (its looks are TOME below).
  spellwrightTome: {
    rim: null,
    palette: ROBE_RAMPS,
    rows: [...Array<string>(22).fill(''), ...tomeRows(2)],
  },
  // The Demon Hunter, as the owner's Blood Moon page drew him: a wide hat, a long coat with a red scarf, a hand
  // crossbow in the front hand and a Holy Cross held up in the other.
  hunterBody: {
    rim: WARM,
    rows: [
      '',
      '..............kddk',
      '.............kdmmdk',
      '.............kdmmddk',
      '.............RRRRRRk',
      '..........kdddmmmmdddk',
      '...........kkkkkkkkkk',
      '.............KKKKKKk',
      '.............KKKyKKy',
      '.............rrrrrrd',
      '............rrrrrRRd',
      '..........dmmdrrRRdmmd',
      '.........dmmmdmrRdmmmmd',
      '.........dmdmmmmRdmmmmd',
      '.........dmdmmmmmdmmmd',
      '..........ddmmmmmdmmmd',
      '..........dUUUoUUUUUd',
      '..........dmmmmmmdmmd',
      '..........dmmmmmmdmmmd',
      '.........dmmmmmmmdmmmd',
      '.........dmmmmmmmdmmmmd',
      '........dmmRmmmmmdmmRmd',
      '........dmRR.kdk.kdkRRmd',
      '.......dmRR..kdk.kdk.RRmd',
      '.......dRR...kdk.kdk..RRd',
      '........R....kdk.kdk...R',
      '.............kdk.kdk',
      '.............kdk.kdk',
      '.............uUu.uUu',
      '.............uUu.uUu',
      '.............uUuu.uUuu',
      '............kkkkk.kkkkk',
    ],
  },
  // The front arm, reaching to the crossbow.
  hunterArm: {
    rim: WARM,
    rows: ['', '', '', '', '', '', '', '', '', '', '', '', '....................dmm', '....................dm', '.....................dll'],
  },
  // The Holy Cross, held up in the back hand: the one cold, white-gold light in a red room.
  hunterCross: {
    rim: null,
    rows: ['', '', '', '', '', '', '......o', '......y', '......y', '....oyWyo', '......y', '......y', '......y', '.....lyllmd', '......o'],
  },
  // The hand crossbow: its stock (U, u), its limbs (l, L) and the string (c).
  hunterBow: {
    rim: null,
    rows: [
      '', '', '', '', '', '', '', '', '',
      '............................l',
      '...........................cl',
      '..........................c.L',
      '.........................c..l',
      '......................UUUUUUUuL',
      '.........................c..l',
      '..........................c.L',
      '...........................cl',
      '............................l',
    ],
  },
  // The Clown (docs/specs/clown.md): a pot belly in a baggy suit, and shoes like boats. The bent arm behind him holds the
  // horn up. His neck, and the ruff behind it, only show when his head is not where it should be.
  clownBody: {
    rim: WARM,
    half: 'clownHead',
    palette: CLOWN_RAMPS,
    rows: [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '...........nNffffffffNn',
      '......aivWnNnfffffffFnNnW',
      '.....aiiWNnWnNnWnNnWnNnWnN',
      '.....aiiWnNWnNWnNWnNWnNWnN',
      '.....aiivNiinNiinNvvnNvvN',
      '......ivxaiiiiiYYYivvvxQ',
      '......aaaaiiiiYYYJivvvxQ',
      '......aaaiiiiiiYJJvvvvxxQ',
      '......aaiiiiiiiiivvvvxxxQ',
      '......aiiiiiiYYYvvvvxxxQQ',
      '.......iiiiivYYYJvvxxxQQ',
      '........vvivvvYJJvxxxQQ',
      '........jbbbbbB.bbbbBBE',
      '........jbbbbbB.bbbbbBE',
      '....wrr....Wn.....Wn....rrr',
      '...wwrrrrr.nN.....nNrrrwwrrR',
      '..wrrrrrrrYrrR.rrYrrrrrrrrrrRR',
      '..rrrrrrrrrrRR.rrrrrrrrrrrrrRR',
      '..IIIIIIIIIIII.IIIIIIIIIIIIIII',
    ],
  },
  // His head, too big for him: one eye twice the other, a nose like a tomato and a gap in his grin. It is a part of its own
  // so that it can turn on his neck, and it shows no gear, so no look and no moon tier ever changes his face.
  clownHead: {
    rim: WARM,
    half: 'clownBody',
    palette: CLOWN_RAMPS,
    rows: [
      '...............g',
      '........g.....g',
      '.......OgX....gg',
      '......OggX...cccc......g',
      '.......ggXjbbcccccf...ggX',
      '......OggjWWWbfffffffFggXgg',
      '.....OgXOWWWWWbffffbbbOggXggX',
      '.....ggggWWKKWbzzrfWKWgggXgXH.gX',
      '......gXOWWKKWzWzrrWWWgXgggXXgXX',
      '.....OgXgjWWWbzzrrRffFFgggXgXXXH',
      '.....gggrcjbbfrrrRRfDDfrggXggXH',
      '.....OgXrrDDDffRRRfDDDrrgXggXXH',
      '......gXfrrWWWWWWWWWWrrFXggXXgXX',
      '.......XffrrWWWWKKWWrrFFXXgXXXXH',
      '.........ffrrrWWKKWrrrFHHXXXXH',
      '..........fffrrrrrRFFF....XHXH',
      '............................XH',
    ],
  },
  // His hat, far too small and slipping over the small eye, with its flower on a spring; apart from the head so it can hop
  // off it (there is one curl under it).
  clownHat: {
    rim: WARM,
    palette: CLOWN_RAMPS,
    rows: [
      '.............llmmd...W',
      '.............lmmmd..WYW',
      '............lmmmdd.LNW',
      '..........l.aaiivvLN',
      '..........mmmmmmddd',
      '................Kddkk',
    ],
  },
  // The bicycle horn in his back hand: its bell and its loop (Y, J, u), the glove, and the bulb he squeezes (r, R).
  clownHorn: {
    rim: null,
    palette: CLOWN_RAMPS,
    rows: [
      '.YYYY',
      'YuuuuY',
      'YYJJYJ',
      '.yYYJ',
      '..YJ',
      '..YJ',
      '..YJ',
      'YYYJ',
      'Y..J',
      'Y..J',
      'YYJJ',
      '...YJ',
      '...YJ',
      '...WWn',
      '..WnnnN',
      '...nnnN',
      '..zrrR',
      '.rWzrrR',
      '.rrrrRR',
      '..rRRR',
    ],
  },
  // The arm he bonks and throws with, swung from the shoulder.
  clownArm: {
    rim: null,
    palette: CLOWN_RAMPS,
    rows: [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '...................aiv',
      '..................aaivvx',
      '..................aaivvxx',
      '...................aaivvxY',
      '.....................aivYWW',
      '.......................JWnnnN',
      '........................WnnnN',
      '.........................nnN',
    ],
  },
  // The squeaky mallet, carried on the arm; the fingers round its handle (rows 21 and 22) go with it.
  clownMallet: {
    rim: null,
    palette: CLOWN_RAMPS,
    rows: [
      '........................yYrrrrrY',
      '........................yYwrrrrY',
      '........................YYwrrrrY',
      '........................YYrrrrRY',
      '........................YYrrrrRJ',
      '........................YYrrrRRJ',
      '........................JJRRRRRJ',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
      '..........................nn',
      '..........................nN',
      '..........................Uu',
      '..........................Uu',
      '..........................Uu',
    ],
  },
};

/* ------------------------------------------------------------------ */
/* Climbers in their gear's looks                                      */
/* ------------------------------------------------------------------ */

/**
 * One look of a climber's part, as the Upgrades design drew the piece (plain
 * iron, then steel, gold, jewels and the last look's own colour), made from
 * the part's rows: the room draws `<part>@<look>`.
 */
interface LookDef {
  /** Colours for this look (they may also replace one the part already has). */
  palette?: Record<string, string>;
  /** A pixel's key in this look, from its key in the part's rows and where it is. */
  recolor?: (key: string, x: number, y: number) => string;
  /** Keys written over the rows after the recolour, from x along row y: '.' clears a pixel, ' ' leaves it. */
  patch?: [x: number, y: number, keys: string][];
  /** The glow the part's rig gives it, in this look's colour. */
  glow?: string;
}

/** The plate's steel ramp: dull iron, then bright steel, then the sea-green of the last look. */
const IRON = { v: '#8e8ba3', l: '#6d6a83', i: '#56536b', m: '#434058', d: '#2c2a3c' };
const STEEL = { v: '#c9c6ea', l: '#9b97c9', i: '#7571ad', m: '#56528b', d: '#36325f' };
const BRINE = { v: '#a6f2e0', l: '#56c7b0', i: '#329c8c', m: '#23716b', d: '#174b4b' };
/** Gold on the plate: the pauldrons' edges and the knees, then a chin band and a jewel. */
const PLATE_GOLD: [number, number, string][] = [[9, 12, 'UoU'], [19, 12, 'UoU'], [11, 25, 'U'], [17, 25, 'U']];
const PLATE_JEWEL: [number, number, string][] = [...PLATE_GOLD, [13, 8, 'UUUUU'], [15, 12, 'z']];
const plate = (palette: Record<string, string>, patch: [number, number, string][] = []): LookDef => ({ palette, patch });
const PLATE: LookDef[] = [plate(IRON), plate(STEEL), plate(STEEL, PLATE_GOLD), plate(STEEL, PLATE_JEWEL), plate(BRINE, [...PLATE_JEWEL, [9, 10, 'r'], [21, 10, 'r']])];
/** The sword arm is plate too, without the trim. */
const ARM: LookDef[] = [IRON, STEEL, STEEL, STEEL, BRINE].map((palette) => ({ palette }));

/** The blade is x 25 and 26 down to row 14, the guard row 15, the pommel row 19. */
const blade = (map: Record<string, string>) => (k: string, _x: number, y: number) => (y <= 14 ? (map[k] ?? k) : k);
const FULLER: [number, number, string][] = [[26, 6, 'o'], [26, 9, 'o']];
const SWORD: LookDef[] = [
  { palette: { 1: '#a3a0b8', 2: '#6d6a83', 3: '#4f4c64' }, recolor: blade({ L: '1', W: '1', v: '2', l: '2', i: '3' }), patch: [[22, 15, '.3211223.'], [25, 19, '23']] },
  { recolor: blade({ W: 'L' }), patch: [[22, 15, 'dlvLLvld'], [25, 19, 'ld']] },
  { patch: FULLER },
  { patch: [...FULLER, [21, 15, 'UoyozzoyoU'], [25, 19, 'zR']] },
  { recolor: blade({ L: 'T', v: 't', l: 't', i: 's' }), patch: [[21, 15, 'UoytTtyoU'], [25, 19, 'tS']] },
];

/** The shield's face is b, a, L, K and N, its shade B and E, its rim U; it runs from row 11. */
const FACE = 'baLKN';
const wood = (k: string, x: number) => (FACE.includes(k) ? (x % 3 === 0 ? '7' : '6') : 'BE'.includes(k) ? (x % 3 === 0 ? '7' : '8') : k === 'U' ? 'm' : k === 'u' ? 'd' : k);
const WOOD = { 6: '#a8743a', 7: '#5a3a22', 8: '#7a5230' };
const BAND: [number, number, string][] = [[3, 12, 'rrrrrrrrR']];
const gilded = (k: string, _x: number, y: number) => (y === 11 ? 'U' : k);
const SHIELD: LookDef[] = [
  { palette: WOOD, recolor: wood },
  { palette: WOOD, recolor: (k, x, y) => (y === 14 || y === 20 ? (k === '.' ? k : 'm') : wood(k, x)), patch: [[6, 16, 'vl'], [6, 17, 'li']] },
  { patch: BAND },
  { recolor: gilded, patch: [...BAND, [7, 11, 'z']] },
  {
    palette: { b: '#2b8f86', a: '#5fd0bb', B: '#1e615e', E: '#133f42' },
    recolor: (k, x, y) => (k === 'L' ? 'T' : gilded(k, x, y)),
    patch: [[3, 12, 'kkWkkkWkk'], [7, 11, 'z'], [4, 18, 'n'], [9, 15, 'n'], [5, 21, 'n']],
  },
];

/** The robe is everything below row 14 but her hair (n, N), the stripe (t) and the belt (row 21). */
const robe = (map: Record<string, string>, belt: Record<string, string> = {}, hem?: string) => (k: string, _x: number, y: number) => {
  if (y < 15 || k === 'n' || k === 'N' || k === 't') return k;
  if (y === 21 && 'oyUu'.includes(k)) return belt[k] ?? k;
  if (hem && y === 30 && k !== '.') return hem;
  return map[k] ?? k;
};
const STARS: [number, number, string][] = [[9, 18, 'W'], [15, 20, 'T'], [8, 25, 'W'], [17, 24, 'W'], [10, 28, 'T'], [15, 27, 'W']];
const ROBE: LookDef[] = [
  { palette: { 1: '#5c5178', 2: '#3e3658', 3: '#2a2440', 4: '#18142a' }, recolor: robe({ p: '1', g: '1', P: '2', w: '2', A: '3', x: '3', Q: '4' }, { o: 'U', y: 'U', U: 'u' }) },
  { recolor: robe({}, { o: 'r', y: 'r', U: 'R', u: 'R' }, 'n') },
  { recolor: robe({}, {}, 'U'), patch: [[9, 27, 'o'], [16, 26, 'o']] },
  { recolor: robe({}, {}, 'o'), patch: [[10, 15, 'o'], [17, 15, 'o'], ...STARS] },
  { palette: { 5: '#3c43a8', 6: '#252a78', 7: '#181b50', 8: '#0e1032' }, recolor: robe({ p: '5', g: '5', P: '6', w: '6', A: '7', x: '7', Q: '8' }, {}, 'o'), patch: STARS },
];

/** The open codex in her hand: pages c, glyphs t (rows 16 to 18), cover r, R, F; a clasp and a ribbon under it. */
const pages = (glyph: string, cover: Record<string, string> = {}) => (k: string, _x: number, y: number) =>
  k === 't' && y >= 16 && y <= 18 ? glyph : y >= 19 && y <= 21 ? (cover[k] ?? k) : k;
const CORNERS: [number, number, string][] = [[23, 15, 'o'], [29, 15, 'o']];
const CODEX: LookDef[] = [
  { recolor: pages('C', { r: 'U', R: 'u', F: 'u', t: 'u' }), patch: [[26, 22, '.']] },
  { recolor: pages('C', { t: 'o' }), patch: [[26, 22, 'r']] },
  { recolor: pages('b', { t: 'o' }), patch: [[26, 22, 'r']] },
  { recolor: pages('b', { t: 'o' }), patch: [[26, 22, 'r'], ...CORNERS] },
  { recolor: pages('p', { r: 'P', R: 'A', F: 'A', t: 'o' }), patch: [[26, 22, 'p'], ...CORNERS] },
];
/** The spark over the codex takes the colour of its sigil. */
const sparkIn = (t: string, T: string, glow: string): LookDef => ({ palette: { t, T }, glow });
const SPARK: LookDef[] = [{}, {}, {}, sparkIn('#7f9bff', '#dfe6ff', '#7f9bff'), sparkIn('#b77bff', '#f1dcff', '#b77bff')];

/** The grimoire at her hip, three pixels by four, from row 22 at x 8. */
function tomeRows(look: number): string[] {
  const books = [
    ['uuu', 'uUu', 'uUu', 'uuu'],
    ['uuu', 'ubu', 'uUu', 'uuu'],
    ['UoU', 'uzu', 'uUu', 'UoU'],
    ['ogo', 'gTg', 'gpg', 'ogo'],
    ['obo', 'bWb', 'bjb', 'obo'],
  ];
  return books[look].map((row) => `........${row}`);
}
const TOME: LookDef[] = [0, 1, 2, 3, 4].map((look) => ({
  patch: tomeRows(look).map((row, i): [number, number, string] => [0, 22 + i, row]),
}));

/** The hunter's coat (m, d) and scarf (r, R): worn leather, then waxed, studded, trimmed in gold, and the moon's own red. */
const coat = (palette: Record<string, string>, patch: [number, number, string][] = []): LookDef => ({ palette, patch });
const COAT_STUDS: [number, number, string][] = [[11, 12, 'L'], [11, 14, 'L'], [20, 12, 'L'], [20, 14, 'L'], [11, 19, 'L'], [20, 19, 'L']];
const COAT_GOLD: [number, number, string][] = [...COAT_STUDS, [13, 5, 'oooooo'], [9, 21, 'o'], [21, 21, 'o']];
const COAT: LookDef[] = [
  coat({ m: '#5a4a3e', d: '#3a2e28', r: '#8a6a4a', R: '#5a4030' }),
  coat({}),
  coat({}, COAT_STUDS),
  coat({ r: '#e8e2f4', R: '#a8a2c4' }, COAT_GOLD),
  coat({ m: '#6a1a2a', d: '#3a0c16', r: '#ff3446', R: '#a01428' }, COAT_GOLD),
];
/** The coat's sleeve on the bow arm follows the coat. */
const SLEEVE: LookDef[] = ([{ m: '#5a4a3e', d: '#3a2e28' }, {}, {}, {}, { m: '#6a1a2a', d: '#3a0c16' }] as Record<string, string>[]).map((palette) => ({ palette }));
/** The crossbow's limbs are l and L, its stock U and u (row 13). */
const limbs = (map: Record<string, string>) => (k: string) => map[k] ?? k;
const BOW: LookDef[] = [
  { recolor: limbs({ l: 'u', L: 'U', U: 'u', u: 'K' }) },
  {},
  { recolor: limbs({ l: 'L', L: 'W' }) },
  { recolor: limbs({ l: 'o', L: 'y', U: 'o' }), patch: [[24, 13, 'y']] },
  { recolor: limbs({ l: 'r', L: 'z', U: 'R' }), patch: [[24, 13, 'z']], glow: '#ff3446' },
];
/** The Cross: plain wood, gilt, haloed, a reliquary with a stone, and the sun's own white-gold. */
const HALO: [number, number, string][] = [[5, 5, 'y.y'], [3, 7, 'y'], [9, 7, 'y'], [3, 11, 'y'], [9, 11, 'y']];
const CROSS: LookDef[] = [
  { recolor: (k) => ({ y: 'U', o: 'u', W: 'U' })[k] ?? k },
  {},
  { patch: HALO },
  { patch: [...HALO, [6, 9, 'z']] },
  { palette: { y: '#fffbe8', o: '#ffe9a8' }, patch: [...HALO, [6, 9, 'W'], [4, 6, 'o'], [8, 6, 'o']], glow: '#ffe9a8' },
];

/** A look's own drawing of a thing, written over the part from (x, y), one string a row. */
const over = (x: number, y: number, rows: string[]) => rows.map((row, i): [number, number, string] => [x, y + i, row]);
/** A key's colour changed for another by a table. */
const dye = (map: Record<string, string>) => (k: string) => map[k] ?? k;

/**
 * The clown's suit, on the body, the sleeve and the hat. On the body his ruff is rows 13 to 17 (W, n, N; its first two
 * are under his chin, and seen only as his head turns), the suit goes down to row 24, and the trousers, socks and shoes
 * are under it. His face is a part of its own, which no look changes.
 */
const LEGS = 25;
const ruff = (k: string, y: number, map: Record<string, string>) => (y >= 13 && y <= 17 ? (map[k] ?? k) : k);
/** The hand-me-down: sackcloth, a limp ruff (1 to 3), a wooden button and a lost one, odd socks, and scuffed shoes (4 to 7). */
const RAGS = { a: '#a39385', i: '#7d6d61', v: '#5d5049', x: '#4a3e3b', Q: '#372d2d', 1: '#d3c6a8', 2: '#ac9e82', 3: '#7c705c', 4: '#8e5040', 5: '#5e3129', 6: '#b9785c', 7: '#2c1a18' };
const ragged = (k: string, x: number, y: number) => {
  if (y >= LEGS) return 'Wn'.includes(k) ? (x < 15 ? 'G' : 'N') : dye({ j: 'q', b: 'q', B: 'd', E: 'k', r: '4', R: '5', w: '6', I: '7', Y: 'u' })(k);
  return ruff(dye(y < 21 ? { Y: 'U', J: 'u' } : { Y: 'i', J: 'v' })(k), y, { W: '1', n: '2', N: '3' });
};
/** Mirror sequins, two pixels to a tile: every other tile a step lighter or darker than the cloth under it, as on a disco ball. */
const MIRROR = { a: '#eef2ff', i: '#c3caee', v: '#8a92c8', x: '#565b94', Q: '#363867' };
const mirror = (k: string, x: number, y: number) => {
  const tile = (Math.floor(x / 2) + 2 * Math.floor(y / 2)) % 4;
  if (tile === 0) return dye({ i: 'a', v: 'i', x: 'v', Q: 'x' })(k);
  if (tile === 2) return dye({ a: 'i', i: 'v', v: 'x', x: 'Q' })(k);
  return k;
};
/** The harlequin's violet (the suit's own keys) and lime (1 to 5), light to dark. */
const MOTLEY = { a: '#9a78ee', i: '#6240c0', v: '#452b94', x: '#2e1c68', Q: '#1d1245', 1: '#e8ffa6', 2: '#a9e043', 3: '#639f30', 4: '#386526', 5: '#20401e' };
const lime = dye({ a: '1', i: '2', v: '3', x: '4', Q: '5', j: '1', b: '2', B: '3' });
const inDiamond = (x: number, y: number, cx: number, cy: number, r: number) => Math.abs(x - cx) + Math.abs(y - cy) <= r;
/** Half violet and half lime, each half with a diamond of the other, and each sleeve and leg in the colour its side is not. */
const motley = (k: string, x: number, y: number) => {
  if (y >= LEGS) return x < 15 ? lime(k) : dye({ b: 'i', B: 'v', E: 'x' })(k);
  if (y < 14) return k;
  if (x <= 8 && x + y <= 25) return lime(k);
  if (x < (y < 21 ? 16 : 15)) return inDiamond(x, y, 10, 20, 3) ? lime(k) : ruff(k, y, { N: 'o' });
  return inDiamond(x, y, 20, 22, 2) ? dye({ v: 'i', x: 'i', Q: 'v' })(k) : ruff(lime(k), y, { N: 'o' });
};
const SUIT: LookDef[] = [
  // patched at the belly, and a toe through the shoe
  {
    palette: RAGS,
    recolor: ragged,
    patch: [...over(8, 21, ['jjj', 'jjb', 'jbb']), ...over(19, 22, ['UUu', 'Uuu']), ...over(14, 22, ['u', ' u', 'u']), [10, 25, 'UU'], [26, 27, 'K'], ...over(25, 28, ['KffK', 'KffFK'])],
  },
  {},
  // big dots all over, cooler in the shade, and on the trousers; striped socks and yellow toe caps
  {
    recolor: (k, _x, y) => (y >= LEGS ? dye({ W: 'z', n: 'R' })(k) : k),
    patch: [
      ...over(5, 15, ['cc', 'cc']),
      ...over(8, 18, ['ccc', 'ccc']),
      ...over(6, 21, ['cc', 'cc']),
      ...over(10, 21, ['cc', 'ccc', 'cc']),
      ...over(17, 21, ['Wn', 'WnN', 'nN']),
      ...over(21, 22, ['nN', 'nN']),
      [10, 25, 'c'], [13, 26, 'c'], [18, 25, 'n'], [21, 26, 'n'],
      ...over(2, 28, [' YY', 'YYY', 'YYJ']),
      ...over(25, 28, [' YJ', 'YYYJJ', 'YYJJJ']),
    ],
  },
  // a gold edge to the ruff, gold socks and buckles, and a glint of every light in the room
  {
    palette: MIRROR,
    recolor: (k, x, y) => (y >= LEGS ? dye({ W: 'o', n: 'U', N: 'U', j: 'p', b: 'P', B: 'A', E: 'k' })(k) : ruff(mirror(k, x, y), y, { N: 'o' })),
    patch: [[8, 20, 'z'], [12, 21, 't'], [9, 23, 'y'], [18, 21, 'z'], [21, 22, 'y'], [17, 24, 't'], [9, 29, 'oo'], [17, 29, 'oo'], [5, 29, 'W'], [24, 29, 'W']],
  },
  // and bells on his toes
  { palette: MOTLEY, recolor: motley, patch: [...over(2, 25, ['yo', 'oU', ' r']), ...over(28, 25, ['yo', 'oU']), [27, 27, 'rR']] },
];
const CLOWN_SLEEVE: LookDef[] = [
  { palette: RAGS, recolor: dye({ Y: '1', J: '3' }), patch: over(20, 18, ['jj', 'jb']) },
  {},
  { patch: over(20, 17, ['cc', 'cc']) },
  { palette: MIRROR, recolor: (k, x, y) => mirror(dye({ Y: 'o', J: 'U' })(k), x, y), patch: [[21, 18, 't']] },
  { palette: MOTLEY, recolor: (k, x, y) => dye({ Y: 'o', J: 'U' })(inDiamond(x, y, 21, 18, 1) ? lime(k) : k) },
];
/** The hat goes with the suit; the hand-me-down has a hole his one curl grows through, and its daisy has wilted. */
const HAT: LookDef[] = [
  {
    palette: { l: '#8a6a4a', m: '#6b4a2a', d: '#4a3220', k: '#2e1f14' },
    recolor: dye({ a: 'd', i: 'd', v: 'k' }),
    patch: [...over(20, 0, ['...', '...']), [15, 0, '..'], ...over(18, 2, [' LLL', 'L...y', '   yuy', '    y'])],
  },
  {},
  { recolor: dye({ l: 'a', m: 'i', d: 'v', k: 'x', a: 'j', i: 'b', v: 'B' }), patch: [[14, 1, 'cc'], [16, 2, 'n'], [12, 4, 'cc'], [16, 4, 'n'], [21, 1, 'z']] },
  { palette: { l: '#eef2ff', m: '#c3caee', d: '#8a92c8', k: '#565b94' }, recolor: dye({ a: 'y', i: 'o', v: 'U' }), patch: [[14, 3, 'z'], [21, 1, 'z']] },
  { palette: { ...MOTLEY, l: '#9a78ee', m: '#6240c0', d: '#452b94', k: '#2e1c68' }, recolor: dye({ a: '1', i: '2', v: '3', W: 'e' }) },
];
/** The mallet's head is rows 0 to 6, a wide band (y, Y, J) and a thin one with its face (w, r, R) between them, and under it is the handle (U, u). */
const mallet = (head: Record<string, string>, stick: Record<string, string>) => (k: string, _x: number, y: number) => dye(y < 7 ? head : stick)(k);
/** The star-spangled one: its bands striped a row at a time, its handle a stick of rock. */
const spangled = (k: string, x: number, y: number) =>
  mallet(
    { w: 'j', r: 'b', R: 'B', ...(y % 2 ? { y: 'W', Y: 'W', J: 'n' } : { y: 'r', Y: 'r', J: 'R' }) },
    y % 4 < 2 ? { U: 'r', u: 'R' } : { U: 'W', u: 'n' },
  )(k, x, y);
/** Each paints its mark on the head's face, and no more than that (the Upgrades painter finds it so): a star, a ruby set in gold, and a thunderbolt. */
const MALLET: LookDef[] = [
  // a bare block of wood
  { palette: { 1: '#e0b070', 2: '#c08a4c' }, patch: over(24, 0, ['........', '1111122.', '12222UUu', '2uu222Uu', '2222uuUu', 'UUUUUUuu', '.uuuuuu.']) },
  {},
  { recolor: spangled, patch: over(26, 1, ['  W', '  W', 'WWWWW', ' WWW', ' W W']) },
  { recolor: mallet({ y: 'W', Y: 'y', J: 'U', w: 'W', r: 'o', R: 'U' }, { U: 'r', u: 'R' }), patch: over(26, 2, [' zzr', 'zzrR', 'zrRR', ' RR']) },
  // with its sparks
  {
    recolor: mallet({ y: 'T', Y: 't', J: 's', w: 'p', r: 'P', R: 'A' }, { U: 't', u: 's' }),
    patch: [...over(27, 0, ['  yy', ' yy', 'yy', 'yWyy', '  y', ' y', 'y']), [24, 8, 'y'], [31, 8, 'y'], [29, 9, 'y']],
    glow: '#ffe9a8',
  },
];
/** The horn above the glove is x 0 to 7 on rows 0 to 12, the bulb under it z, r and R from row 16: bent tin, brass with a loop, one bell on another, a gold gramophone's, and one so loud it shows. */
const bulb = (z: string, r: string, R: string) => (k: string, _x: number, y: number) => (y < 16 ? k : dye({ z, r, R })(k));
const HORN: LookDef[] = [
  { recolor: bulb('m', 'd', 'k'), patch: over(0, 0, ['.....', '.nnnN', 'nkkkkN', 'nnnNNq', '.nNNq', '..Nq', '..Nq', '.nN.', '.Nq..', '..Nq.', '..Nq.', '...Nq', '...Nq']) },
  {},
  { recolor: bulb('j', 'b', 'B'), patch: over(0, 0, ['.YYYY.', 'YuuuuJ', 'yYYYJJ', '..YJ..', '.YYYYY.', 'YuuuuuJ', 'yYYYYJJ', '.yYYJJ', '..yYJ', '...YJ', '...YJ', '...YJ', '...YJ']) },
  { recolor: bulb('j', 'p', 'P'), patch: over(0, 0, ['.yy.yY.', 'yyuuuYU', 'yuKKKuU', 'yuKKKuU', 'yyuuuYU', '.yYYoU', '..yoU', '...yU', '..zzr', '..zrR', '...yU', '...yU', '...yU']) },
  { recolor: bulb('a', 'i', 'x'), patch: over(0, 0, ['T..W..T.', '.T.W.T..', '......', 'tttttts', 'tSSSSSs', '.tTtss', '.ttts', '..tts', '..ts.', '.tTts', '..ts.', '...ts', '...ts']), glow: '#3fe0c5' },
];


/** Every part that wears a look: which piece's look it shows, and how each of the five looks it. */
const PART_LOOKS: Record<string, { piece: Piece; looks: LookDef[] }> = {
  knightBody: { piece: 'armor', looks: PLATE },
  knightArm: { piece: 'armor', looks: ARM },
  knightShield: { piece: 'offhand', looks: SHIELD },
  knightSword: { piece: 'weapon', looks: SWORD },
  spellwrightBody: { piece: 'armor', looks: ROBE },
  spellwrightTome: { piece: 'weapon', looks: TOME },
  spellwrightBook: { piece: 'offhand', looks: CODEX },
  spellwrightSpark: { piece: 'offhand', looks: SPARK },
  hunterBody: { piece: 'armor', looks: COAT },
  hunterArm: { piece: 'armor', looks: SLEEVE },
  hunterCross: { piece: 'offhand', looks: CROSS },
  hunterBow: { piece: 'weapon', looks: BOW },
  clownBody: { piece: 'armor', looks: SUIT },
  clownHat: { piece: 'armor', looks: HAT },
  clownHorn: { piece: 'offhand', looks: HORN },
  clownArm: { piece: 'armor', looks: CLOWN_SLEEVE },
  clownMallet: { piece: 'weapon', looks: MALLET },
};

/** Each class's climber parts, back to front, as its rig draws them. */
const CLIMBERS: Record<ClassId, string[]> = {
  knight: ['knightBody', 'knightArm', 'knightShield', 'knightSword'],
  spellwright: ['spellwrightBody', 'spellwrightTome', 'spellwrightBook', 'spellwrightSpark'],
  hunter: ['hunterBody', 'hunterCross', 'hunterArm', 'hunterBow'],
  clown: ['clownBody', 'clownHead', 'clownHat', 'clownHorn', 'clownArm', 'clownMallet'],
};

/** Read-only part ordering for native actor authoring; the game still uses the original climber grids. */
export const CLIMBER_ART_PARTS: Readonly<Record<ClassId, readonly string[]>> = CLIMBERS;

/** How many looks a part has (the plain one and one for each of a piece's four). */
export const LOOKS = 5;

function lookRows(rows: string[], def: LookDef): string[] {
  const out = Array.from({ length: CLIMBER_SIZE }, (_, y) => {
    const row = (rows[y] ?? '').padEnd(CLIMBER_SIZE, '.');
    return [...row].map((k, x) => (k === '.' || !def.recolor ? k : def.recolor(k, x, y)));
  });
  for (const [x0, y, keys] of def.patch ?? []) [...keys].forEach((k, i) => k !== ' ' && x0 + i < CLIMBER_SIZE && (out[y][x0 + i] = k));
  return out.map((row) => row.join(''));
}

function lookGrid(name: string, look: number): Grid {
  const src = CLIMBER_PARTS[name];
  const def = PART_LOOKS[name].looks[look];
  const palette = { ...PALETTE, ...src.palette, ...def.palette };
  return partLight(name, fromRows(CLIMBER_SIZE, lookRows(src.rows, def), palette));
}

/** A climber's part, drawn, with its rim light on: on its own edge, or, for a half (`Part.half`), on that of the two together. */
export function partLight(name: string, grid: Grid): Grid {
  const { rim, half } = CLIMBER_PARTS[name];
  if (!rim) return grid;
  const other = half ? fromRows(CLIMBER_SIZE, CLIMBER_PARTS[half].rows, { ...PALETTE, ...CLIMBER_PARTS[half].palette }) : null;
  return rimLight(grid, rim, GLOW, other ? grid.map((row, y) => row.map((c, x) => c ?? other[y][x])) : grid);
}

/** The resolved authored keys of one climber part, before its rim light and Moon cast. */
export interface ClimberPartSource {
  size: number;
  rows: string[];
  palette: Record<string, string>;
  /** The piece of gear it shows, which gives it its looks; null for a part that shows none (the clown's head). */
  piece: Piece | null;
}

/** A fresh source view for actor materials; never mutates the canonical rows or palettes. */
export function climberPartSource(name: string, look?: number): ClimberPartSource | undefined {
  const src = CLIMBER_PARTS[name];
  if (!src || (look !== undefined && (!Number.isInteger(look) || look < 0 || look >= LOOKS))) return undefined;
  const def = look === undefined ? undefined : PART_LOOKS[name]?.looks[look];
  if (look !== undefined && !def) return undefined;
  return {
    size: CLIMBER_SIZE,
    rows: def ? lookRows(src.rows, def) : Array.from({ length: CLIMBER_SIZE }, (_, y) => (src.rows[y] ?? '').padEnd(CLIMBER_SIZE, '.')),
    palette: { ...PALETTE, ...src.palette, ...def?.palette },
    piece: PART_LOOKS[name]?.piece ?? null,
  };
}

/**
 * The art name of a climber's part in what the piece it shows is worn at (`wornOf`: a look, and past the last look
 * the moon's tiers), or the part's own name for one that shows none. A moon tier is the last look in its cast
 * (`castColour`), drawn as `<part>@<look>m<tier>`.
 */
export function lookPart(part: string, worn: Record<Piece, number> | null): string {
  const def = PART_LOOKS[part];
  if (!def || !worn) return part;
  const w = Math.max(0, worn[def.piece] ?? 0);
  const look = Math.min(LOOKS - 1, w);
  return w > look ? `${part}@${look}m${Math.min(MOON_TIER_MAX, w - look)}` : `${part}@${look}`;
}

/** The most moon tiers a part has past its last look (Moonlit to Moonsworn). */
const MOON_TIER_MAX = MOON_CASTS.length;

/** The glow a part's look gives it instead of the rig's own colour, if it has one (in the moon tier's cast). */
export function lookGlow(art: string): string | undefined {
  const m = /^(\w+)@(\d)(?:m(\d))?$/.exec(art);
  const glow = m ? PART_LOOKS[m[1]]?.looks[+m[2]]?.glow : undefined;
  return glow && m?.[3] ? castColour(glow, +m[3]) : glow;
}

/** The art name of a whole climber in what each piece is worn at (`wornOf`; for the portraits and scenes): see `lanternLook`. */
export function climberLook(classId: ClassId, worn: Record<Piece, number>): string {
  return `${classId}@${worn.weapon}${worn.offhand}${worn.armor}`;
}

/* ------------------------------------------------------------------ */
/* Monsters: lit as a whole figure, then taken apart                   */
/* ------------------------------------------------------------------ */
const MONSTERS: Record<string, Figure> = {
  slime: {
    size: 32,
    rim: GREEN,
    glow: ['Face'],
    palette: {
      a: '#4f9e5c',
      g: '#378253',
      f: '#205a42',
      v: '#0e2a2a',
      i: '#8fdc8a',
      x: '#94b896',
      w: '#5f876c',
    },
    parts: [
      [
        'Body',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '............aaaggggG',
          '..........aaaaggggGGGf',
          '........aaaeeaaggggGGGff',
          '.......aaieeiaaggGGGGGffh',
          '......aaaeiaaggggGGGGGfffh',
          '......aaiaaggggGGGGGGGffhh',
          '.....aaaaaggggGGGGGGGGfffhh',
          '.....aaaaggggGGGGGGGGGfffhh',
          '.....aaaggggGGGGGGGGGGfffhh',
          '....aaggggGGGGGGGGGGGGffhhhh',
          '....aggggGGGGxxxwGGGGGffhhhh',
          '....agggGGGGxxxxwwGGGGffhhhh',
          '....aggGGGGGxvxxvwGGGffhhhhh',
          '...aggGGGGGGwxxxwwGGfffhhhhhh',
          '...agGGGGGGGGwvwvGGGffhhhhhhh',
          '...agGGGGGGGGGGGGGGfffhhhhhhh',
          '...gGGGGGGGGGGGGGGfffhhhhhhhh',
          '..gGGGGGGGGGGGGGGfffhhhhhhhhhv',
          '..gGGGGGGGGGGGGffffhhhhhhhhhvv',
          '..GGGGGGGGGGGGffffhhhhhhhhhvvv',
          '..GGGGGGGGGffffffhhhhhhhhhvvvv',
          '...fffffffffffhhhhhhhhhhvvvvv',
          '....hhhhhhhhhhhhvvvvvvvvvvvv',
        ],
      ],
      [
        'Face',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '..........vv.......vv',
          '.........eeev.....veee',
          '.........eWe.......eWe',
        ],
      ],
    ],
  },
  bat: {
    size: 32,
    rim: WARM,
    palette: {
      a: '#5c3a62',
    },
    parts: [
      [
        'WingL',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '....mlm',
          '..mmlmdmm',
          '.mdddmdddm',
          'mdAAdmdAAdm',
          'mAkk.mAkkAd',
          'mk....mAkkk',
          'm.......kkd',
        ],
      ],
      [
        'WingR',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '.........................mmm',
          '.......................mmdmmmm',
          '......................mdddmdddm',
          '.....................mdAAdmdAAdm',
          '.....................dAkkAm.kkAm',
          '.....................kkkAm....km',
          '.....................dkk.......m',
        ],
      ],
      [
        'Body',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '............m......m',
          '............ml....md',
          '............mam..mad',
          '............maammaad',
          '...........mlmmmmmmdd',
          '...........mmAAmmAAdd',
          '...........dzzAmmAzzA',
          '...........dAzAmmAzAA',
          '...........ddAAlmAAdA',
          '...........ddAnkknAdk',
          '...........kddNdANAAk',
          '............kdmmmdAk',
          '............kkdmmdkk',
          '.............kkAdkk',
          '..............lmlm',
        ],
      ],
    ],
  },
  bones: {
    size: 32,
    rim: WARM,
    palette: {
      x: '#ebe4d6',
    },
    parts: [
      [
        'Body',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '...............nN',
          '...............nN',
          '...........nxxxnnnnnnnN',
          '.............xnnnnnN..n',
          '.............NKKnKKq..n',
          '.............xnnnnnN..n',
          '.............NKKnKKq..N',
          '..............nnnnN...n',
          '...............nN.....n',
          '...............nN.....nN',
          '.............xnnqnnN',
          '.............nN...nN',
          '.............n.....n',
          '.............n.....n',
          '.............nN....nN',
          '.............xn....xn',
          '.............n.....n',
          '.............n.....N',
          '.............n.....N',
          '.............nN....nN',
          '...........xnnN..xnnN',
          '..........nnnNq.nnnNq',
        ],
      ],
      [
        'Weapon',
        [
          '',
          '',
          '',
          '',
          '.....l',
          '.....lm',
          '.....Lm',
          '.....lm',
          '.....lq',
          '.....lm',
          '.....lm',
          '.....qm',
          '.....lm....n',
          '.....lm...nN',
          '.....lm...n',
          '.....lq..nN',
          '.....lm..n',
          '.....lm..N',
          '.....qm.nN',
          '.....lm.n',
          '...mllmmdN',
          '.....UuxN',
          '.....uU',
          '.....md',
        ],
      ],
      [
        'Skull',
        [
          '............mmmmmmm',
          '...........mlLlmmmdd',
          '..........mlmmmmmmddk',
          '.........mlmmmmmmmmdddk',
          '...........NNNNqqqqq',
          '...........nKKnnnKKq',
          '...........nzKnnnzKN',
          '...........nxxnKnNNq',
          '............xKxKnKN',
          '............NnnnnNq',
        ],
      ],
    ],
  },
  wraith: {
    size: 32,
    rim: COLD,
    glow: ['Lantern'],
    palette: {
      a: '#24203f',
    },
    parts: [
      [
        'Body',
        [
          '...............dk',
          '..............mdak',
          '.............mddakk',
          '............mmddaakk',
          '...........mmdddaakk',
          '..........ddmmdddaakk',
          '..........dmaKKKKKkkk',
          '.........ddmkKKKKKKKkk',
          '.........ddmKTtKKTtKkk',
          '.........ddmkKKKKKKKkk',
          '.........dddmkKKKKkakk',
          '........dddddmKKKkakkkk',
          '........dddddmmkaakkkkk',
          '.......dmmdddakdddakkkkk',
          '......dmmdmddakdddakkkkkk',
          '.....dmmdamddakdddakkkaKk',
          '....namddamddakdddakkkaKkk',
          '...nN.kaadmddakdddakkkaKkk',
          '......ddddmmdakdddakkkaKkk',
          '......ddddmmdakddddakkkaKkk',
          '.......dddmmdakddddakkkaKkk',
          '.......ddddmmdakdddakkkkaKk',
          '.......ddddmmdakddddakkkaKkk',
          '........dddmmdakddddakkkaKkk',
          '........dddmmdakddddakkkkaKk',
          '........dddmmdakddddakkkkaKk',
          '.........ddmmdakddddakkkKaak',
          '.........ddmmda.adddakkk.kaak',
          '..........dmma...addakk...kak',
          '..........dma.....ddak.....ak',
          '...........ma......da......ak',
          '...........m.......d........k',
        ],
      ],
      [
        'Lantern',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '...l',
          '...m',
          '..lmd',
          '.lmmmd',
          '.myyyd',
          '.myWyd',
          '.myWyd',
          '.moyod',
          '.mmmmd',
          '..m.d',
        ],
      ],
    ],
  },
  warden: {
    size: 48,
    rim: WARM,
    glow: ['Runes'],
    palette: {
      a: '#3c3866',
      x: '#e0aa5c',
      g: '#8a5c30',
      f: '#4a2f22',
    },
    parts: [
      [
        'ArmR',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '...................................amlmmmmaa',
          '...................................amllmmmmad',
          '...................................ammlmmmmaad',
          '...................................ammmmmmmaad',
          '...................................kdaaaaaaadk',
          '....................................dmmmmmmaad',
          '.....................................dmmmmaad',
          '.....................................dmmmmaad',
          '.....................................dmlmmaad',
          '.....................................daaaaaad',
          '.....................................dmmmmaad',
          '.....................................dmmmmaad',
          '.....................................dmmmmaad',
          '.....................................dmlmmmaad',
          '.....................................dmmmmmaad',
          '.....................................dmamamaad',
          '......................................daaaadk',
        ],
      ],
      [
        'Body',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '..........mmmmmmdaaaaaaaaaaaaaaaddddkk',
          '.............dmllmmmmmmlammmmmaaadk',
          '.............dmllmmmmmmlammmmaaaadk',
          '.............dmmmmmmmmmlammmmaaaadk',
          '.............dmmmmlmmmmlammmalaaadk',
          '.............dmmmmmmmmmlammmaaaaadk',
          '.............dmmmmmmmmmlammmaaaaadk',
          '.............dmmmmmmmKKlaKKmaaaaadk',
          '.............dmmmmmmKKKKKKKKmaaaadk',
          '.............dmmmmmmmKKlaKKmaaaaadk',
          '..............daaaaaaaaaaaaaaaaaak',
          '..............dmllmmmmmmmmmaaaaaak',
          '..............dmmmmmmmmmmmmaaaaadk',
          '..............kdddddddKKKKddaaaaak',
          '..............kkkkkkkkKKKKkkkkkkkk',
          '..............dmmmmmmmakkammmaaaak',
          '..............mmmmmmaak..dmmmmaaad',
          '..............mmmmmmaak..dmmmmaaad',
          '..............mmmmmmaak..dmmmmaaad',
          '..............mmllmmaak..dmlmmaaad',
          '..............mmmmmmaak..dmmmmaaad',
          '..............daaaaaaak..kaaaaaaak',
          '..............mmmmmmaak..dmmmmaaad',
          '.............mmmmmmmaak..dmmmmmaaad',
          '.............mmmmmmmaak..dmmmmaaaad',
          '............dmmmmmddaak..dmmmmddaaak',
          '............kkkkkkkkkkk..kkkkkkkkkkk',
        ],
      ],
      [
        'Runes',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '.....................oo..oo',
          '....................oyyooyyo',
          '.....................oo..oo',
          '',
          '',
          '',
          '......................oooo',
          '......................oyyo',
        ],
      ],
      [
        'ArmL',
        [
          '',
          '....kkkkkk',
          '...kmmmmadk',
          '..kmlLlmmadk',
          '.kmllllmmmadk',
          '.kmllmmmmmadk',
          '.kmlmmmmmaadk',
          '.kmmmmmmaaddk',
          '.kammmmaaddkk',
          '..kaaddddkk',
          '...kkkkkkk',
          '......ma',
          '......Ug',
          '......Ug',
          '......Ug',
          '......Ug',
          '......Ug',
          '......Ug',
          '......Ug',
          '......Ug',
          '......Ug',
          '......Ug',
          '....mmllmmmaa',
          '...mmllmmmmad',
          '..mmllmmmmmad',
          '..mmmmmmmmaad',
          '..daaaaaaaadk',
          '..mmlmmmmaad',
          '...mmmmmaad',
          '...mmmmmaad',
          '...mlmmmaad',
          '...aaaaaaad',
          '...mmmmmaad',
          '...mmmmmaad',
          '...mmmmmaad',
          '..mlmmmmaad',
          '..mmmmmmaad',
          '..mmamamaad',
          '...daaaadk',
          '......Ug',
          '......Ug',
          '......ma',
        ],
      ],
      [
        'Bell',
        [
          '......................UUUU',
          '.....................xU..Uu',
          '.....................UxUggu',
          '..................UxUgguuuuuuf',
          '................UxxUUgguuuuuuuff',
          '...............UxxUUggguuuuuuuuff',
          '..............UxxxUUgguuuuuuuuuuff',
          '..............UxxxUUgguuuuuuuuuuff',
          '.............UgxxUUggguuuuuuuuuufff',
          '.............UgxxUUggguuuuuuuuuufff',
          '.............UgxKKKKgguuuuuuKKKKfff',
          '............UgxxKzzzKguuuuuKzzzKffff',
          '............UgxxxKKKKguuuuuKKKKfffff',
          '............UgxxxUUggguuuuuuuuuuufff',
          '...........UgxxxUUUggguuuuuuuuuuuufff',
          '...........UgxxxUUUgggyuuyuuuuuuuufff',
          '..........UgxxxUUUgggyuyyuyuuuuuuuufff',
          '.........UgxxxxUUUggggyuuyuuuuuuuuuffff',
          '.......UgxxxxUUUUgggguuuuuuuuuuuuuuuuffff',
          '......UUxxxxxUUUUUUUUggggggggguuuuuuuuffff',
          '.......kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
        ],
      ],
    ],
  },
  spider: {
    size: 32,
    rim: WARM,
    palette: {
      v: '#3e3869',
      w: '#9d7ff0',
      Z: '#ffc8b4',
    },
    glowKeys: 'Z',
    parts: [
      [
        'Legs',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '.......m................m',
          '......m.mv............vm.m',
          '......m.mv............vm.m',
          '.....m...mv..........vm...m',
          '.....m...mv..........vm...m',
          '....mm....................mm',
          '....mmmm................mmmm',
          '...m.mvvm..............mvvm.m',
          '...mm...v..............v...mm',
          '..m.m......................m.m',
          '..m.m......................m.m',
          '.m..m..mm..............mm..m..m',
          '.m.m...mv..............vm...m.m',
          'm..m...m................m...m..m',
          '...m..m..................m..m',
          '...m..m...mv........vm...m..m',
          '..m...m..mv..........vm..m...m',
          '..m...m..m............m..m...m',
          '..m...m..m............m..m...m',
          '..m...m..m............m..m...m',
          '.m...m...m............m...m...m',
          '.m...m...m............m...m...m',
          '.m...m...m............m...m...m',
        ],
      ],
      [
        'Body',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '.............dddddd',
          '...........dvvvvddddd',
          '..........dvmmvvdddddA',
          '..........vmlmPPPPddAA',
          '.........dvmlvPwpPddAAd',
          '.........dvvmvdPPdddAAd',
          '.........dvkkvdddddkkAd',
          '.........dvZzddddddZzAd',
          '.........ddzrdzddzdzrkA',
          '.........ddddddddddAAAA',
          '..........AddddddddAAk',
          '..........kAmvdkkmvdAk',
          '...........kAvdkkvdAk',
          '............kAnkknAk',
          '..............n..N',
          '..............N..N',
        ],
      ],
    ],
  },
  serpent: {
    size: 32,
    rim: WARM,
    palette: {
      f: '#7cc29a',
      g: '#3f8a80',
      x: '#0f2733',
    },
    parts: [
      [
        'Coil',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '............ggggggggggggg',
          '.........gffgsssggggggsssss',
          '.......ggssessssssssssessssSS',
          '......sssssssssssssssSSSSSSSx',
          '.....gfgxxxxxxxxxxxxxxxxxsssSx',
          '....gffgggggggggggssssssssSSSx',
          '...gsssssessssssssssssesssssSx',
          '...gssssssssssssssssSSSSSSSSSxx',
          '...gfxxxxxxxxxxxxxxxxxxxxxxssSx',
          '..gffggggggggggsssssssssssSSSx',
          '..gsssessssssssssssesssssssSSxx',
          '..gsssssssssssssssssssSSSSSSSSxx',
          '..SssssssssssssssSSSSSSSSSSSSxxx',
          '...SSSSSSSSSSSSxxxxxxxxxxxxxxxx',
          '.....SSSSSSSSxxxxxxxxxxxxxxxxxxx',
        ],
      ],
      [
        'Head',
        [
          '',
          '',
          '',
          '.....fgggg',
          '...gffgggss',
          '..ggyKSSssssS',
          'zgfggsssSSsSS',
          '.zxxnxxxsssSS',
          'z.gsNSSssssSS',
          '.......ggsssS',
          '........gfssSS',
          '.........gfsSS',
          '.........ggsSx',
          '.........ggssSx',
          '..........ggsSx',
          '..........ggsSx',
          '..........ggsSx',
          '.........ggssSx',
        ],
      ],
    ],
  },
  gargoyle: {
    size: 32,
    rim: WARM,
    palette: {
      i: '#a8a2cc',
      v: '#615c92',
    },
    parts: [
      [
        'WingL',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '..m',
          '.mlm',
          'mlvvm',
          'mldvvm',
          'mlddvvm',
          'mldddvvm',
          'mlkdddvd',
          'mlk.kddd',
          'mk...kkd',
          'm.....kd',
          'm......d',
        ],
      ],
      [
        'WingR',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '.............................m',
          '............................mvm',
          '...........................mvvvm',
          '..........................mvvdvm',
          '.........................mvvddvm',
          '........................mvvdddvm',
          '........................dvdddkvm',
          '........................dddk.kvm',
          '........................dkk...km',
          '........................dk.....m',
          '........................d......m',
        ],
      ],
      [
        'Body',
        [
          '',
          '',
          '......m..................m',
          '......mv................lm',
          '.......mv..............lm',
          '.......mlv..mmmmmmmm..mlm',
          '........mllmliilllllmlvm',
          '........mlllmmllllmmllvm',
          '........mllyyKllllKyylvm',
          '........mllvvllmmlvvlvvm',
          '.........mlllvKKKKvlvvm',
          '.........mmlvnKnNKNvvmm',
          '..........mmmvvvvmmmdd',
          '.......mmiilllvmmllllvvmm',
          '......mliilllllvvllllvvvvm',
          '......mllmliillvllllvvmlvm',
          '......mlm.mlvvvlllvvvm.mvm',
          '......mlm.mllllmmllvvm.mvm',
          '......mlm.mllllllllvvm.mvm',
          '......mlm.mllllllllvvm.mvm',
          '......dmd.mmllllllvvmm.dmd',
          '..........mmllllllvvmm',
          '..........mlillllllvvm',
          '..........mlilmddmllvm',
          '..........mllm....mlvm',
          '..........mllm....mlvm',
          '..........mllm....mlvm',
          '..........mlld....dlvm',
          '.........mmlld....dlvmm',
          '.........mllld....dllvm',
          '........mmillm....mllvmm',
          '........dddddd....dddddd',
        ],
      ],
    ],
  },
  matriarch: {
    size: 48,
    iconTop: 2,
    rim: WARM,
    glow: ['Crown'],
    palette: {
      v: '#3e3869',
      w: '#9d7ff0',
      Z: '#ffc8b4',
    },
    glowKeys: 'Z',
    parts: [
      [
        'Legs',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '.........mv..........................mv',
          '.........mvv........................mvv',
          '........mvvv........................vvvm',
          '........mv.mv......................mv.mv',
          '.......mv..mv......................mv..mv',
          '.......mv...mv....................mv...mv',
          '.......mv...mv....................mv...mv',
          '......mv.....mv..................mv.....mv',
          '......mv.....mv..................mv.....mv',
          '.....mv.......mv................mv.......mv',
          '.....mv.......mv................mv.......mv',
          '.....vvmm......mv..............mv......mmvv',
          '....mv.vvmm....mv..............mv....mmvv.mv',
          '....mv.mv.mv....mv............mv....mv.mv.mv',
          '....vvmv...mv......................mv...vmvv',
          '...mv.mv....mvv..................mvv....mv.mv',
          '...mv.mv......mv................mv......mv.mv',
          '..mv..mv.......mv..............mv.......mv..mv',
          '..mv..mv................................mv..mv',
          '..mv..mv................................mv..mv',
          '.mv..mv..................................mv..mv',
          '.mv..mv......mmmmm............mmmmm......mv..mv',
          'mv...mv..mmmmv....................vmmmm..mv...mv',
          'mv...mv..mv..........................mv..mv...mv',
          '.....mv..mv......mv..........mv......mv..mv',
          '.....mv..mv.....mv............mv.....mv..mv',
          '....mv...mv....mv..............mv....mv...mv',
          '....mv..mv.....mv..............mv.....mv..mv',
          '....mv..mv....mv................mv....mv..mv',
          '....mv..mv...mv..................mv...mv..mv',
          '....mv..mv...mv..................mv...mv..mv',
          '....mv..mv...mv..................mv...mv..mv',
          '...mv...mv...mv..................mv...mv...mv',
          '...mv...mv...mv..................mv...mv...mv',
          '...mv...mv...mv..................mv...mv...mv',
          '...mv...mv...mv..................mv...mv...mv',
          '...mv..mv....mv..................mv....mv..mv',
          '...mv..mv....mv..................mv....mv..mv',
          '..mv...mv....mv..................mv....mv...mv',
          '..mv...mv....mv..................mv....mv...mv',
          '..mv...mv....mv..................mv....mv...mv',
        ],
      ],
      [
        'Body',
        [
          '',
          '',
          '',
          '',
          '',
          '',
          '..............vvvvmmmvvvdddddddddd',
          '............vvmmmllmmvvvvddddddddddA',
          '...........vvmmllmmmmvvvvddddddddddAA',
          '..........vvmmlmmmmvvvvvddddddddddAAAd',
          '.........vvvkkkmmvvvddAAAAdddddddkkkAAd',
          '.........vvvZzzmvvkkvdZzzzddkkdddZzzAAd',
          '.........vvvzzzvvdZzddzzzrddZzdddzzzAAd',
          '.........dvvzzrvddzrddAAAAddzrddAzzrAAd',
          '.........ddvAAAdddAAddddddddAAdAAAAAAAd',
          '.........dddddPPPPPPPPPPPPPPPPPPAAAAAAd',
          '.........ddddPPwwpppppPPPPpppppppPAAAAd',
          '.........ddddPwPPPPPPPpPPpPPPPPPPpAAAAd',
          '.........ddddPPpppppppPPPPpppppppPAAAAd',
          '.........dddddPPPPPPPPPPPPPPPPPPAAAAAAd',
          '.........ddddddddddddddddddddddAAAAAAAd',
          '.........dddddddddddddddddddddAAAAAAAAd',
          '..........AdddddddddddddddddAAAAAAAAAk',
          '..........kAAdddddddddddddAAAAAAAAAAkk',
          '...........kkAAAmvvddAAAAAvvddAAAAkkk',
          '............kkkAvvddAkkkkkvdddAkkkkk',
          '..............kkkAvdAkkkkkkAddAkkk',
          '..................nnkkkkkkkknN',
          '..................nN........nN',
          '..................nN........nN',
          '...................N........N',
        ],
      ],
      [
        'Crown',
        [
          '',
          '.................y...y....y...y',
          '.................yo..yo..oo..oo',
          '.................oyU.oyUoyU.oyU',
          '.................yyoooooooooooU',
          '.................UyUyUyUUyUyUyU',
        ],
      ],
    ],
  },
};

export interface LanternArt {
  size: number;
  layers: Layers;
  /** Used exactly as drawn (`ART` in sprites.ts). */
  plain?: boolean;
}

const CLIMBER_SIZE = 32;

function climberGrid(name: string): Grid {
  const src = CLIMBER_PARTS[name];
  return partLight(name, fromRows(CLIMBER_SIZE, src.rows, src.palette ? { ...PALETTE, ...src.palette } : PALETTE));
}

/**
 * A monster's parts with the rim light worked out on the whole figure as it
 * stands, so only its true outer edge is lit and no seam shows where two
 * parts meet. Each lit pixel goes to the part drawn on top there.
 */
function monsterGrids(fig: Figure): Record<string, Grid> {
  const n = fig.size;
  const grids: Record<string, Grid> = {};
  const owner: (string | null)[][] = Array.from({ length: n }, () => Array<string | null>(n).fill(null));
  const palette = fig.palette ? { ...PALETTE, ...fig.palette } : PALETTE;
  const glows = fig.glowKeys ? new Set([...GLOW, ...[...fig.glowKeys].map((k) => palette[k])]) : GLOW;
  for (const [name, rows] of fig.parts) {
    grids[name] = fromRows(n, rows, palette);
    grids[name].forEach((row, y) => row.forEach((c, x) => c !== null && (owner[y][x] = name)));
  }
  const firstX = owner.map((row) => row.findIndex((p) => p !== null));
  const firstY = owner[0].map((_, x) => owner.findIndex((row) => row[x] !== null));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const part = owner[y][x];
      if (part === null || fig.glow?.includes(part)) continue;
      const cell = grids[part][y][x];
      if (cell === null || glows.has(cell)) continue;
      if (firstX[y] === x) grids[part][y][x] = fig.rim.side;
      else if (firstY[x] === y) grids[part][y][x] = fig.rim.top;
    }
  }
  return grids;
}

const toArt = (size: number, ...grids: Grid[]): LanternArt => ({ size, layers: grids.flatMap(plainLayers), plain: true });

/** Art put together the first time it is drawn: there are hundreds of sprites, and one sitting shows a few dozen of them. */
function later(size: number, grids: () => Grid[]): LanternArt {
  let layers: Layers | undefined;
  return { size, plain: true, get layers() { return (layers ??= grids().flatMap(plainLayers)); } };
}

/** What a figure's sprites share, worked out once, when the first of them is drawn. */
function once<T>(make: () => T): () => T {
  let made: T | undefined;
  return () => (made ??= make());
}

/** A square window onto a figure, for slots too small for all of it. */
function crop(size: number, left: number, top: number, grids: Grid[]): Grid[] {
  return grids.map((g) => g.slice(top, top + size).map((row) => row.slice(left, left + size)));
}

/** A whole figure as one flat-coloured shape, for markers such as the fallen climber. */
function silhouette(color: string, size: number, grids: Grid[]): Grid {
  const out: Grid = Array.from({ length: size }, () => Array<string | null>(size).fill(null));
  for (const g of grids) g.forEach((row, y) => row.forEach((c, x) => c !== null && (out[y][x] = color)));
  return out;
}

/** The first two towers' monsters live here; every later tower's in its own file under src/ui/towers/. */
const ALL_MONSTERS: Record<string, Figure> = { ...MONSTERS, ...TOWER_FIGURES };

/** Original monster definitions for native material art; callers treat the figure and its rows as read-only. */
export function monsterFigure(type: string): Figure | undefined {
  return ALL_MONSTERS[type];
}

/** The loose parts of every monster, back to front, as its figure lists them (FOE_PARTS in sprites.ts). */
export const MONSTER_PARTS: Record<string, string[]> = Object.fromEntries(
  Object.entries(ALL_MONSTERS).map(([type, fig]) => [type, fig.parts.map(([name]) => name)]),
);

/** What a moon-touched monster's part is called: its own name and this (`moonArt`). */
const MOON_ART = '~moon';
const SPINE = '#2a0a14';
const SPINE_TIP = '#ff3446';

/**
 * The parts of a figure with the Blood Moon's crest of spines (the design page's `moonTouched`): along the middle
 * three fifths of its top edge, every third column grows a dark spine one to three cells tall with a red tip, on
 * whichever part is the figure's top there, so a head that bobs carries its own.
 */
function moonCrest(n: number, parts: Grid[]): Grid[] {
  const out = parts.map((g) => g.map((row) => [...row]));
  const top: number[] = [];
  const owner: number[] = [];
  for (let x = 0; x < n; x++) {
    let y = 0;
    while (y < n && !parts.some((g) => g[y][x] !== null)) y++;
    top.push(y < n ? y : -1);
    owner.push(y < n ? parts.reduce((last, g, i) => (g[y][x] !== null ? i : last), -1) : -1);
  }
  const xs = top.map((t, x) => (t >= 0 ? x : -1)).filter((x) => x >= 0);
  if (!xs.length) return out;
  const lo = xs[0];
  const hi = xs[xs.length - 1];
  const span = hi - lo;
  for (let x = lo + Math.ceil(span * 0.2); x <= hi - Math.ceil(span * 0.2); x++) {
    const t = top[x];
    if (t < 2 || (x - lo) % 3 !== 1) continue;
    const len = 1 + ((x * 7) % 3 === 0 ? 1 : 0) + (Math.abs(x - (lo + hi) / 2) < span * 0.2 ? 1 : 0);
    for (let i = 1; i <= len && t - i >= 0; i++) out[owner[x]][t - i][x] = i === len ? SPINE_TIP : SPINE;
  }
  return out;
}

/** The art a part is drawn from when its monster is moon-touched: with its spines, or its own where it has none. */
export function moonArt(name: string): string {
  return LANTERN[`${name}${MOON_ART}`] ? `${name}${MOON_ART}` : name;
}

function build(): Record<string, LanternArt> {
  const art: Record<string, LanternArt> = {};
  for (const [name, parts] of Object.entries(CLIMBERS)) {
    for (const p of parts) art[p] = later(CLIMBER_SIZE, () => [climberGrid(p)]);
    art[name] = later(CLIMBER_SIZE, () => parts.map(climberGrid));
  }
  art.ghost = later(CLIMBER_SIZE, () => [silhouette('#c2bedb', CLIMBER_SIZE, CLIMBERS.knight.map(climberGrid))]);
  for (const name of Object.keys(PART_LOOKS)) for (let look = 0; look < LOOKS; look++) art[`${name}@${look}`] = later(CLIMBER_SIZE, () => [lookGrid(name, look)]);

  for (const [type, fig] of Object.entries(ALL_MONSTERS)) {
    const all = once(() => {
      const grids = monsterGrids(fig);
      return fig.parts.map(([name]) => grids[name]);
    });
    fig.parts.forEach(([name], i) => (art[`${type}${name}`] = later(fig.size, () => [all()[i]])));
    // Under the Blood Moon the figure grows a crest of spines (the design page's bestiary): each part as it is, with
    // the spines that stand on it.
    const crest = once(() => moonCrest(fig.size, all()));
    fig.parts.forEach(([name], i) => (art[`${type}${name}${MOON_ART}`] = later(fig.size, () => [crest()[i]])));
    art[type] = later(fig.size, all);
    // a boss does not fit a 32px slot: show its head and shoulders there
    if (fig.size > 32) art[`${type}Icon`] = later(32, () => crop(32, (fig.size - 32) / 2, fig.iconTop ?? 0, all()));
  }
  return art;
}

/** Every Lantern-lit sprite by name: the loose parts, and each figure put together for icons. */
export const LANTERN: Record<string, LanternArt> = build();

/** A few material pixels on the Knight's existing equipment, on the same 32px grid. */
function knightDetailGrid(part: 'knightSword' | 'knightShield', look?: number): Grid {
  const grid = look === undefined ? climberGrid(part) : lookGrid(part, look);
  const palette = { ...PALETTE, ...KNIGHT_RAMPS, ...(look === undefined ? {} : PART_LOOKS[part].looks[look].palette) };
  // Only repaint occupied cells: every gear silhouette, hand position and rig pivot stays exact.
  const pixel = (x: number, y: number, key: string) => {
    if (grid[y][x] !== null) grid[y][x] = palette[key];
  };
  if (part === 'knightSword') {
    const iron = look === 0;
    const brine = look === 4;
    // A short diagonal reflection and a darker lower facet make the two-pixel blade read as steel.
    // Rows 6 and 9 retain the gold fuller's marks in the later equipment looks.
    pixel(25, 3, iron ? 'L' : 'W');
    pixel(26, 4, iron ? '1' : brine ? 'T' : 'L');
    pixel(26, 5, iron ? '1' : brine ? 'T' : 'v');
    for (const y of [7, 8, 10]) pixel(26, y, iron ? '3' : brine ? 's' : 'i');
    for (const y of [11, 12, 13]) pixel(26, y, iron ? '3' : brine ? 's' : 'm');
    pixel(26, 14, iron ? '3' : brine ? 'S' : 'd');
  } else if (look === 0 || look === 1) {
    // The early shields remain wood: small iron fasteners and dark grain, with no gold upgrade.
    pixel(4, 13, 'l');
    pixel(10, 13, 'm');
    pixel(4, 18, '7');
    pixel(8, 22, '7');
  } else {
    // The existing warm outline becomes a bevel. Keep the crest, red band and jewel untouched.
    for (const x of [3, 5, 6, 8]) pixel(x, 11, 'o');
    pixel(4, 11, 'y');
    pixel(12, 12, 'o');
    pixel(12, 13, 'U');
    pixel(11, 14, 'E');
    pixel(11, 15, 'E');
    pixel(11, 16, 'E');
    pixel(3, 15, 'a');
    pixel(4, 18, 'a');
    pixel(5, 21, 'B');
    pixel(6, 22, 'B');
    // A pair of restrained rivets ties the enamel face to its metal rim.
    pixel(3, 13, 'o');
    pixel(11, 13, 'U');
  }
  return grid;
}

const knightDetailCache = new Map<string, LanternArt>();

/**
 * Optional equipment polish for the graphics comparison. Original LANTERN art is never changed.
 * The caller chooses this lookup in refined mode and keeps its rendering caches separate by mode.
 */
export function knightRefinement(name: string): LanternArt | undefined {
  const cached = knightDetailCache.get(name);
  if (cached) return cached;
  let art: LanternArt | undefined;
  const part = /^(knightSword|knightShield)(?:@(\d)(?:m(\d))?)?$/.exec(name);
  if (part) {
    const look = part[2] === undefined ? undefined : +part[2];
    const moon = part[3] === undefined ? 0 : +part[3];
    if ((look !== undefined && look >= LOOKS) || moon > MOON_TIER_MAX) return undefined;
    let grid = knightDetailGrid(part[1] as 'knightSword' | 'knightShield', look);
    if (moon) grid = grid.map((row) => row.map((cell) => (cell === null ? null : castColour(cell, moon))));
    art = toArt(CLIMBER_SIZE, grid);
  } else {
    const worn = /^knight@(\d)(\d)(\d)$/.exec(name);
    if (name !== 'knight' && !worn) return undefined;
    const gear: Record<Piece, number> | null = worn ? { weapon: +worn[1], offhand: +worn[2], armor: +worn[3] } : null;
    const parts = CLIMBERS.knight.map((p) => {
      const key = lookPart(p, gear);
      return knightRefinement(key) ?? lanternLook(key)!;
    });
    art = { size: CLIMBER_SIZE, layers: parts.flatMap((p) => p.layers) };
  }
  knightDetailCache.set(name, art);
  return art;
}

/**
 * A whole climber in its gear (`climberLook`), or one part in a moon tier (`lookPart`), put together the first time
 * it is asked for.
 */
export function lanternLook(name: string): LanternArt | undefined {
  if (LANTERN[name]) return LANTERN[name];
  const part = /^(\w+)@(\d)m(\d)$/.exec(name);
  if (part && PART_LOOKS[part[1]]) {
    const n = +part[3];
    const grid = lookGrid(part[1], +part[2]).map((row) => row.map((cell) => (cell === null ? null : castColour(cell, n))));
    return (LANTERN[name] = toArt(CLIMBER_SIZE, grid));
  }
  const m = /^(\w+)@(\d)(\d)(\d)$/.exec(name);
  if (!m || !(m[1] in CLIMBERS)) return undefined;
  const worn: Record<Piece, number> = { weapon: +m[2], offhand: +m[3], armor: +m[4] };
  const parts = CLIMBERS[m[1] as ClassId].map((p) => {
    const art = lookPart(p, worn);
    return LANTERN[art] ?? lanternLook(art)!;
  });
  return (LANTERN[name] = { size: CLIMBER_SIZE, layers: parts.flatMap((a) => a.layers) });
}
