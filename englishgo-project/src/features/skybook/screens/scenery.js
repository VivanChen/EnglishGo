// How each map tile is drawn. Roads, water, camps and the like are patches
// laid on grass: a side that meets different ground pulls in to leave a
// verge, and a corner between two such sides is rounded, so neighbouring
// tiles of one kind join into a single path, river or wood.
const WATER = new Set(['river', 'ford', 'bridge', 'flood', 'breach']);
const ROAD = new Set(['road', 'bridge', 'wagon']);
const PATCHED = new Set(['road', 'river', 'ford', 'bridge', 'camp', 'yurt', 'mountain', 'forest', 'hill', 'flood', 'breach', 'dike', 'wagon']);
const SIDES = [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]];

// A bridge is drawn as water with a deck across it, so only water joins it.
const joins = (a, b) => (a === 'bridge' ? WATER.has(b)
  : a === b || (WATER.has(a) && WATER.has(b)) || (ROAD.has(a) && ROAD.has(b)));

// A fixed scatter of grass tufts and flowers, the same every visit.
function grass(x, y) {
  const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  return hash % 9 < 2 ? 'g-tuft' : hash % 9 === 4 ? 'g-flower' : '';
}

export function tileLooks(map) {
  return map.tiles.map((row, y) => row.map((terrain, x) => {
    if (!PATCHED.has(terrain)) return { className: terrain === 'plain' ? grass(x, y) : '', style: {} };
    const style = {};
    for (const [side, dx, dy] of SIDES) {
      const other = map.tiles[y + dy]?.[x + dx];
      // The map's border never cuts a river or road short.
      style[`--${side}`] = other && !joins(terrain, other) ? 1 : 0;
    }
    // The deck spans the river: north–south when the water runs east–west.
    const across = terrain === 'bridge' ? (WATER.has(map.tiles[y][x - 1]) || WATER.has(map.tiles[y][x + 1]) ? ' is-ns' : ' is-ew') : '';
    return { className: `is-patch${across}`, style };
  }));
}
