import { describe, expect, it } from 'vitest';
import { tileLooks } from './scenery.js';

const sides = look => ['n', 'e', 's', 'w'].filter(side => look.style[`--${side}`]).join('');

describe('tileLooks', () => {
  const map = { tiles: [
    ['plain', 'road', 'road', 'plain'],
    ['river', 'river', 'bridge', 'river'],
    ['plain', 'forest', 'forest', 'plain'],
  ] };
  const looks = tileLooks(map);

  it('joins neighbouring tiles of one kind and leaves a verge elsewhere', () => {
    // Nothing is cut short at the map's edge; the road runs on onto the bridge.
    expect(sides(looks[0][1])).toBe('sw');
    expect(sides(looks[0][2])).toBe('e');
    expect(sides(looks[2][1])).toBe('nw');
    expect(sides(looks[2][2])).toBe('ne');
  });

  it('runs a bridge deck across the river', () => {
    expect(looks[1][2].className).toContain('is-ns');
    // The water flows on under the deck; its banks are to the north and south.
    expect(sides(looks[1][1])).toBe('ns');
    expect(sides(looks[1][2])).toBe('ns');
  });

  it('scatters grass details only on plain ground', () => {
    expect(looks[1][0].className).toBe('is-patch');
    for (const [x, y] of [[0, 0], [3, 0], [0, 2], [3, 2]]) {
      expect(['', 'g-tuft', 'g-flower']).toContain(looks[y][x].className);
    }
  });
});
