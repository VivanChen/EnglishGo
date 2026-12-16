import { MAP_KEYS, TERRAIN } from '../data/classes.js';

export const key = (x, y) => `${x},${y}`;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function parseMap(rows) {
  const tiles = rows.map((row, y) => [...row].map((ch, x) => {
    const terrain = MAP_KEYS[ch];
    if (!terrain) throw new Error(`Unknown map tile "${ch}" at ${x},${y}`);
    return terrain;
  }));
  if (tiles.some(row => row.length !== tiles[0].length)) throw new Error('Map rows differ in length');
  return { w: tiles[0].length, h: tiles.length, tiles };
}

export const inside = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h;
export const terrainKey = (map, x, y) => map.tiles[y]?.[x] || 'plain';
export const terrainAt = (map, x, y) => TERRAIN[terrainKey(map, x, y)] || TERRAIN.plain;

// A climber walks like foot troops, and can also scale what lists a `climb`
// cost. The Red Hare (move 'hare') rides like any horse, except where a
// terrain lists a `hare` cost of its own: it crosses a flood like a road.
export function stepCost(map, x, y, move) {
  if (!inside(map, x, y)) return null;
  const { cost } = terrainAt(map, x, y);
  if (move === 'climb') return cost.climb ?? cost.foot ?? null;
  if (move === 'hare') return (cost.hare !== undefined ? cost.hare : cost.horse) ?? null;
  // The Dilu rides like any horse, and leaps what lists a `dilu` cost (a river).
  if (move === 'dilu') return (cost.dilu !== undefined ? cost.dilu : cost.horse) ?? null;
  return cost[move] ?? null;
}

export const living = state => state.units.filter(unit => !unit.out);
export const unitAt = (state, x, y) => state.units.find(unit => !unit.out && unit.x === x && unit.y === y) || null;
export const hostile = (a, b) => a.side !== b.side;

// Cheapest paths from a unit's tile within `budget` movement points.
// Units may walk through friends but not foes, and may not stop on an
// occupied tile (those entries are marked `blocked`).
export function reachable(state, unit, budget) {
  const { map } = state;
  const occupant = new Map(living(state).filter(other => other !== unit && other.uid !== unit.uid).map(other => [key(other.x, other.y), other]));
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, prev: null, steps: 0 }]]);
  const queue = [best.get(start)];
  while (queue.length) {
    let index = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].cost < queue[index].cost) index = i;
    const current = queue.splice(index, 1)[0];
    if (current.cost > best.get(key(current.x, current.y)).cost) continue;
    for (const [dx, dy] of DIRS) {
      const x = current.x + dx, y = current.y + dy;
      const cost = stepCost(map, x, y, unit.move);
      if (cost == null) continue;
      const other = occupant.get(key(x, y));
      if (other && hostile(other, unit)) continue;
      const total = current.cost + cost;
      if (total > budget) continue;
      const k = key(x, y);
      if (total < (best.get(k)?.cost ?? Infinity)) {
        const node = { x, y, cost: total, prev: key(current.x, current.y), steps: current.steps + 1 };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  for (const [k, node] of best) if (occupant.has(k)) node.blocked = true;
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let node = reach.get(key(x, y));
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.prev ? reach.get(node.prev) : null;
  }
  return path;
}

export function tilesWithin(map, x, y, min, max) {
  const out = [];
  for (let dy = -max; dy <= max; dy++) {
    for (let dx = -max; dx <= max; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < min || d > max || !inside(map, x + dx, y + dy)) continue;
      out.push({ x: x + dx, y: y + dy });
    }
  }
  return out;
}

// Movement cost from every tile to the nearest of `targets`, by terrain
// only. Enemies use it to march toward someone they cannot reach yet.
// Tiles in `blocked` (a Set of "x,y" keys) count as impassable.
export function distanceField(map, move, targets, blocked = null) {
  const field = Array.from({ length: map.h }, () => Array(map.w).fill(Infinity));
  const queue = [];
  for (const target of targets) {
    if (!inside(map, target.x, target.y) || blocked?.has(key(target.x, target.y))) continue;
    field[target.y][target.x] = 0;
    queue.push({ x: target.x, y: target.y, cost: 0 });
  }
  while (queue.length) {
    let index = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].cost < queue[index].cost) index = i;
    const current = queue.splice(index, 1)[0];
    if (current.cost > field[current.y][current.x]) continue;
    for (const [dx, dy] of DIRS) {
      const x = current.x + dx, y = current.y + dy;
      // The cost of entering the current tile from (x, y).
      if (!inside(map, x, y) || stepCost(map, x, y, move) == null || blocked?.has(key(x, y))) continue;
      const enter = stepCost(map, current.x, current.y, move);
      if (enter == null) continue;
      const total = current.cost + enter;
      if (total < field[y][x]) {
        field[y][x] = total;
        queue.push({ x, y, cost: total });
      }
    }
  }
  return field;
}

// The nearest free, passable tile to (x, y), for units that arrive mid-battle.
export function freeTileNear(state, x, y, move = 'foot') {
  for (let radius = 0; radius < Math.max(state.map.w, state.map.h); radius++) {
    for (const tile of tilesWithin(state.map, x, y, radius, radius)) {
      if (stepCost(state.map, tile.x, tile.y, move) != null && !unitAt(state, tile.x, tile.y)) return tile;
    }
  }
  return null;
}
