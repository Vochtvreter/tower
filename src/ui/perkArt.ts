/**
 * The Hunt's perk icons: one for each perk, written as rows of palette keys
 * on the 12 grid the skill icons use. Keyed by `PerkId`, so a new perk
 * without an icon does not compile; sprites.ts adds them as `perk_<id>`.
 */

import type { PerkId } from '../game/data';
import { fromRows, plainLayers } from './pixel';
import type { Layers } from './pixel';

const INK: Record<string, string> = {
  a: '#ffb84a',
  y: '#ffe9a8',
  r: '#d8434a',
  R: '#8a2432',
  b: '#6c9bf0',
  B: '#3b6fd6',
  t: '#3fe0c5',
  T: '#b8fff0',
  p: '#8c6be2',
  P: '#4e37a3',
  w: '#f4efe1',
  g: '#8f89b3',
  k: '#211d3d',
  G: '#9af08a',
};

const ROWS: Record<PerkId, string[]> = {
  // An open eye: the first thing a hunter learns is to see the taint.
  eye: ['', '', '....yyyy....', '..yyyyyyyy..', '.yywwttwwyy.', 'yywwtkktwwyy', 'yywwtkktwwyy', '.yywwttwwyy.', '..yyyyyyyy..', '....yyyy....'],
  // A hunting knife.
  bane: ['.........ww.', '........www.', '.......wwg..', '......wwg...', '.....wwg....', '..a.wwg.....', '..aawg......', '...aaa......', '..gaaa......', '.gg..aa.....', 'gg..........'],
  // A shield split down the middle.
  sundering: ['.bbbb..bbbb.', '.bBBb.bBBBb.', '.bBb..bBBBb.', '.bBBb..bBBb.', '.bBBBb.bBBb.', '.bBBb..bBBb.', '..bBb.bBBb..', '...bBb.bb...', '....bb.b....', '.....b......'],
  // A hex ring cut through.
  hexbreaker: ['...pppppp...', '..pp....pp.y', '.pp......yy.', '.p......yy..', '.p.....yy.p.', '.p....yy..p.', '.p...yy...p.', '.p..yy....p.', '...yy....pp.', '..yy....pp..', '.yy.pppppp..', 'y...........'],
  // A searing light over the tide.
  rending: ['.....y......', '.y...y...y..', '..y.yyy.y...', '...yywyy....', 'yyyywwwyyyy.', '...yywyy....', '..y.yyy.y...', '.y...y...y..', '.....y......', 'tt..ttt..tt.', '.tttt.tttt..'],
  // A skull with burning eyes.
  killing: ['', '...wwwwww...', '..wwwwwwww..', '.wwwwwwwwww.', '.wrrwwwwrrw.', '.wrrwwwwrrw.', '.wwwwkkwwww.', '..wwwwwwww..', '...wkwwkw...', '...wwwwww...'],
  // A shield with a pale boss.
  warding: ['', '.bbbbbbbbbb.', '.bBBBBBBBBb.', '.bBBBTTBBBb.', '.bBBTTTTBBb.', '.bBBTTTTBBb.', '.bBBBTTBBBb.', '..bBBBBBBb..', '...bBBBBb...', '....bBBb....', '.....bb.....'],
  // The bell whose toll no longer shakes you.
  unshaken: ['.....aa.....', '....aaaa....', '...ayaaaa...', '...ayaaaa...', '..aayaaaaa..', '..aayaaaaa..', '..aaaaaaaa..', '.aaaaaaaaaa.', '.aaaaaaaaaa.', '............', '.....yy.....', '.....yy.....'],
  // A heavy drop of blood.
  thick: ['.....r......', '....rrr.....', '....rrr.....', '...rrrrr....', '...rwrrr....', '..rrwrrrr...', '..rwrrrrR...', '..rrrrrrR...', '..rrrrrRR...', '...rrRRR....', '....RRR.....'],
  // A clear drop: venom finds nothing to hold.
  clean: ['.....T......', '....TTT.....', '....TTT.....', '...TTTTt....', '...TwTTt....', '..TTwTTtt...', '..TwTTTtt...', '..TTTTttt...', '..TTTtttt...', '...ttttt....', '....ttt.....'],
  // A candle kept burning.
  vigil: ['.....y......', '....yay.....', '....yay.....', '.....a......', '....wwww....', '....wwww....', '....wwww....', '....wwgw....', '....wwgw....', '....wwgw....', '..gggggggg..'],
  // An hourglass.
  patience: ['..aaaaaaaa..', '..a......a..', '...ayyyya...', '....ayya....', '.....aa.....', '.....aa.....', '....a.ya....', '...a..y.a...', '...ayyyya...', '..ayyyyyya..', '..aaaaaaaa..'],
  // A heart with an even beat.
  steady: ['..rr...rr...', '.rrrr.rrrr..', 'rrrrrrrrrrr.', 'rrrrwrrrrrr.', 'wwwwrwrwwww.', 'rrrrrrwrrrr.', '.rrrrrrrrr..', '..rrrrrrr...', '...rrrrr....', '....rrr.....', '.....r......'],
  // A long breath.
  breath: ['', '..wwwww.....', '.......w....', '.wwwwwww.gg.', '...........g', '.gggggggggg.', '............', '..wwwwwww...', '.........w..', '.......ww...'],
  // The scales, level.
  unweighed: ['.....yy.....', '.aaaaaaaaaa.', '.a...yy...a.', '.a...yy...a.', 'aaa..yy..aaa', 'a.a..yy..a.a', 'aaa..yy..aaa', '.....yy.....', '.....yy.....', '...yyyyyy...', '..yyyyyyyy..'],
  // Still water: the echo dies in it.
  stillness: ['....pppp....', '..pp....pp..', '.p........p.', '.p..TTTT..p.', 'p..T....T..p', 'p..T.ww.T..p', 'p..T.ww.T..p', 'p..T....T..p', '.p..TTTT..p.', '.p........p.', '..pp....pp..', '....pppp....'],
};

/** Every perk's icon as sprite art, named `perk_<id>`. */
export const PERK_ART: Record<string, { size: number; layers: Layers }> = Object.fromEntries(
  (Object.keys(ROWS) as PerkId[]).map((id) => [`perk_${id}`, { size: 12, layers: plainLayers(fromRows(12, ROWS[id], INK)) }]),
);
