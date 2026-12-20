/** The gear and nav sheets' styles keep their size and place when the Enhanced sheets swap the address in. */
import { describe, expect, it } from 'vitest';
import { navIconStyle, pieceStyle } from './gearArt';

describe('sheet styles', () => {
  it('set the image apart from its size, so a swapped sheet keeps its cell', () => {
    for (const style of [navIconStyle('knight', 'char', 36), pieceStyle('knight', 'weapon', 0, 2)]) {
      expect(style).not.toHaveProperty('background');
      expect(style).toHaveProperty('backgroundImage');
      expect(style).toHaveProperty('backgroundSize');
    }
  });
});
