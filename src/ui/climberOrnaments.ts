/** Class-specific plate edges, heraldry, rune stitching and hunting-tool hardware inside the original climber parts. */
import type { ActorFinish, ActorMaterial } from './actorMaterials';
import type { ActorMark } from './actorOrnaments';

/** Marks describe construction, not a repeating surface texture; higher gear keeps its native progression. */
export function climberOrnaments(part: string, look: number | undefined, finish: ActorFinish): ActorMark[] {
  const marks: ActorMark[] = [], tier = look ?? 2, relic = finish === 'relic';
  const steel = relic ? '#b1c2c7' : '#e1ecff', dark = relic ? '#211525' : '#121a30';
  const brass = relic ? '#c29c68' : '#e9c78e', thread = relic ? '#bcb1cf' : '#a9c7eb';
  const hard: ActorMaterial[] = ['metal', 'gold', 'glass', 'stone'];
  const cloth: ActorMaterial[] = ['cloth'], leather: ActorMaterial[] = ['leather'];
  const add = (x: number, y: number, w: number, h: number, color: string, amount = .65, materials?: ActorMaterial[]) => marks.push({ x, y, w, h, color, amount, materials });
  const rivet = (x: number, y: number, color = brass, materials?: ActorMaterial[]) => {
    add(x, y, .5, .5, color, .8, materials); add(x + .5, y + .5, .5, .5, dark, .7, materials);
  };
  const rune = (x: number, y: number, color: string, materials = cloth) => {
    add(x, y, .5, 2.5, color, .62, materials);
    add(x + .5, y + .5, 1, .5, color, .7, materials);
    add(x + 1, y + 1, .5, .5, color, .7, materials);
    add(x + .5, y + 1.5, .5, .5, color, .7, materials);
  };
  if (part === 'knightBody') {
    // Crown ridge, brow, hinged cheek and the separate shoulder plates.
    add(12, 4, 3.5, .5, steel, .72, hard); add(14, 3.5, .5, 2, steel, .65, hard);
    add(16, 4.5, .5, 1.5, dark, .72, hard); add(11.5, 8, 6, .5, steel, .6, hard);
    add(12, 9.5, 5, .5, dark, .55, hard);
    for (const x of [9.5, 18]) {
      add(x, 11, 3, .5, steel, .78, hard); add(x + .5, 12.5, 2.5, .5, dark, .68, hard);
      if (tier >= 1) rivet(x + 1, 12, tier >= 2 ? brass : steel, hard);
    }
    for (const x of [10.5, 17.5]) {
      add(x, 13.5, .5, 4, steel, .58, hard); add(x + 1, 15, .5, 2.5, dark, .65, hard);
      add(x + .5, 22.5, .5, 6, steel, .65, hard); add(x, 25.5, 2, .5, dark, .65, hard);
    }
    // Keep the original red tabard and tower/cross emblem, with a proper sewn border.
    add(13, 13, .5, 8, brass, tier >= 2 ? .5 : .25, cloth);
    add(16.5, 13.5, .5, 7.5, dark, .6, cloth);
    add(14.5, 14, .5, 3, brass, .62, cloth); add(13.5, 15, 2.5, .5, brass, .65, cloth);
    if (tier >= 3) { rivet(11, 23, brass, hard); rivet(17, 23, brass, hard); }
  } else if (part === 'knightArm') {
    add(20, 12, 3, .5, steel, .75, hard); add(20.5, 13, .5, 3, steel, .6, hard);
    add(21, 15, 2.5, .5, dark, .65, hard); rivet(22, 16, tier >= 2 ? brass : steel, hard);
  } else if (part === 'knightSword') {
    add(25, .5, .5, 14, steel, .82, hard); add(26.5, 2, .5, 12.5, dark, .72, hard);
    add(25.5, 3, .5, 2, '#ffffff', .75, hard); add(25.5, 10, .5, 2, steel, .65, hard);
    add(22.5, 15, 6, .5, tier >= 2 ? brass : steel, .65, hard);
    add(24.5, 16, .5, 2.5, brass, .5, leather); add(25.5, 17, 1.5, .5, dark, .65);
  } else if (part === 'knightShield') {
    const surface: ActorMaterial[] = ['metal', 'wood', 'stone', 'glass', 'gold'];
    add(2.5, 12.5, .5, 6.5, tier < 2 ? steel : brass, .65, surface);
    add(3, 13, 7.5, .5, tier < 2 ? steel : brass, .65, surface);
    add(10.5, 14, .5, 5, dark, .65, surface);
    for (const [x, y] of [[3, 20], [4, 21.5], [5, 23], [6.5, 24]]) add(x, y, 1.5, .5, brass, .65, surface);
    for (const [x, y] of [[3.5, 14], [10, 14], [4.5, 20], [8.5, 21]]) rivet(x, y, tier < 2 ? steel : brass, surface);
    if (tier >= 2) { add(5.5, 14.5, .5, 3.5, steel, .5, surface); add(8.5, 15, .5, 3, dark, .6, surface); }
  } else if (part === 'spellwrightBody') {
    // Hat seam, embroidered lapels and two readable vertical robe panels.
    add(11.5, 3, .5, 2, thread, .5, cloth); add(12, 5, .5, 2, thread, .5, cloth);
    add(9, 9, 6, .5, thread, .45, cloth);
    for (const [x, y] of [[9.5, 16.5], [10, 17.5], [10.5, 18.5], [16, 16.5], [15.5, 17.5]]) add(x, y, .5, 1, tier >= 2 ? brass : thread, .65, cloth);
    add(8, 22.5, .5, 6, thread, .52, cloth); add(17, 22.5, .5, 6, dark, .62, cloth);
    add(7.5, 29, 11, .5, brass, tier >= 2 ? .63 : .32, cloth);
    if (tier >= 1) rune(9, 25, thread);
    if (tier >= 2) rune(15.5, 24, relic ? brass : '#82b9d1');
    if (tier >= 3) { rune(8, 18.5, thread); rivet(13, 21, brass, ['gold']); }
  } else if (part === 'spellwrightBook') {
    const pages: ActorMaterial[] = ['bone'];
    add(23, 15, 2.5, .5, '#fff0d0', .6, pages); add(27, 15, 2.5, .5, '#fff0d0', .6, pages);
    add(25.5, 17, .5, 2.5, '#7b563d', .55, pages); add(27, 18.5, 2, .5, '#906a54', .5, pages);
    add(23, 19.5, 6.5, .5, brass, .6); add(24, 20.5, .5, 1, thread, .7, ['leather', 'cloth']);
  } else if (part === 'spellwrightTome') {
    add(8, 22, .5, 4, brass, .72); add(10.5, 22.5, .5, 3, dark, .7);
    add(8.5, 25, 2, .5, brass, .72); rivet(8.5, 22.5, steel);
  } else if (part === 'hunterBody') {
    // A stitched hat band and a diagonal carrying strap, followed by coat seams and iron fasteners.
    add(13.5, 3, 3.5, .5, thread, .45, leather); add(14, 4, 3.5, .5, brass, tier >= 2 ? .6 : .32);
    for (let i = 0; i < 5; i++) add(11 + i * .5, 12 + i, 1, .5, relic ? '#b38b62' : '#bda682', .55, leather);
    for (const [x, y] of [[10.5, 12.5], [13, 15.5], [18.5, 13.5], [11, 19], [19, 19]]) rivet(x, y, tier >= 1 ? steel : brass);
    add(10.5, 16, 9.5, .5, brass, .55); add(15, 16.5, 1, .5, dark, .7);
    add(11, 17.5, .5, 3, thread, .55, leather); add(18.5, 17, .5, 4, dark, .7, leather);
    for (const [x, y] of [[9.5, 21], [9, 22], [8.5, 23], [20, 21], [20.5, 22], [21, 23]]) add(x, y, .5, 1, thread, .48, leather);
    add(14, 10, 3, .5, '#f2a17c', .4, cloth); add(15.5, 11, .5, 2, dark, .65, cloth);
  } else if (part === 'hunterArm') {
    add(20, 12, 3, .5, steel, .5); add(20.5, 13, .5, 2, thread, .6, leather);
    rivet(22, 14, tier >= 1 ? steel : brass);
  } else if (part === 'hunterBow') {
    add(22.5, 13, 6, .5, tier >= 1 ? steel : '#dac4a1', .65);
    add(23, 13.5, 4, .5, dark, .7); add(28, 10, .5, 6, steel, .65);
    rivet(26.5, 13, brass); add(28.5, 12, .5, 2, dark, .65);
  } else if (part === 'hunterCross') {
    add(6, 6.5, .5, 6, tier ? '#fff1c8' : '#dfbf8a', .65);
    add(4.5, 9, 4, .5, tier ? brass : '#dfbf8a', .6);
    add(6.5, 10, .5, 2, dark, .45); rivet(5.5, 9, brass);
  } else if (part === 'clownHead') {
    // One tooth from the next, and a coil here and there in his curls.
    for (const [x, y, h] of [[12.5, 12, 1.5], [14.5, 12, 2.5], [18.5, 12, 2]]) add(x, y, .5, h, '#a9b0cf', .5);
    const curl = relic ? '#dc9a5c' : '#ffc684';
    for (const [x, y] of [[7, 2.5], [6, 6.5], [5.5, 9.5], [6, 11.5], [25, 5.5], [27, 7.5], [24, 8.5], [28.5, 9.5], [26, 11.5], [28, 13.5]]) {
      add(x, y, 1, .5, curl, .6); add(x + .5, y + .5, 1, .5, '#642a10', .5);
    }
  } else if (part === 'clownBody') {
    // Side seams and a hem, fluff on the pompoms, and the welt and laces of his shoes.
    add(10.5, 19, .5, 5, thread, .3, cloth); add(20.5, 18.5, .5, 5.5, dark, .45, cloth);
    for (let x = 9; x < 22; x += 1.5) add(x, 26.5, .5, .5, thread, tier >= 1 ? .5 : .25, cloth);
    for (const [x, y] of [[15.5, 18], [13.5, 22]]) { add(x, y, 1, .5, '#fff3c4', tier >= 1 ? .7 : .2, cloth); add(x + 1.5, y + 1.5, .5, .5, '#7a4c10', .45, cloth); }
    for (const [x, w] of [[2.5, 11], [15.5, 14]]) add(x, 30, w, .5, dark, .35, leather);
    for (const x of [8, 9.5, 18.5, 20]) add(x, 28.5, 1, .5, '#fff0d8', tier >= 1 ? .55 : .2, leather);
  } else if (part === 'clownArm') {
    add(19, 17.5, .5, 2, thread, .35, cloth); add(22, 20.5, .5, 1, dark, .4, cloth);
  } else if (part === 'clownHat') {
    add(13.5, .5, .5, 2, thread, .4, cloth); add(12, 3.5, 6, .5, dark, .3, cloth);
  } else if (part === 'clownHorn') {
    // A bright lip to the bell, a line of light down the pipe, and a glint and a crease on the bulb.
    const brassy: ActorMaterial[] = ['gold', 'metal', 'glass'], rubber: ActorMaterial[] = ['slime'];
    const light = tier === 0 ? steel : tier === 4 ? '#e2fff6' : '#fff0b8';
    add(.5, tier === 4 ? 3 : 0, 4, .5, light, .75, brassy); add(2.5, 7, .5, 6, light, .5, brassy);
    if (tier === 2) add(1, 4, 4, .5, light, .7, brassy);
    add(2.5, 17, .5, .5, '#ffffff', .8, rubber); add(2, 18.5, 3, .5, dark, .4, rubber);
  } else if (part === 'clownMallet') {
    const head: ActorMaterial[] = ['wood', 'gold', 'slime', 'glass'];
    // The head's near edge catches the light, its foot is in shade, and a peg goes through it into the handle.
    add(24, tier === 0 ? 1 : 0, .5, 6, tier === 0 ? '#e2bf8d' : '#fff6de', .5, head); add(24.5, tier === 0 ? 5.5 : 6, 7, .5, dark, .4, head);
    if (tier <= 1) { rivet(26.5, 5, tier ? brass : steel, head); for (const y of [9, 13, 17]) add(26, y, .5, 1.5, '#6b4020', .45, ['wood']); }
    add(26, 21.5, 2, .5, dark, .3, cloth);
  }
  return marks;
}
