// Fire on the battlefield (scenario.fire). Once the wind rises, a blaze
// spreads up to two tiles downwind at the start of every enemy phase into
// anything that burns, and sideways through dry grass; it burns out to ashes after
// `burn` of those ticks. The rules here are pure: battle.js applies them,
// the enemy AI and the screen use them to see what catches fire next.
import { TERRAIN } from '../data/classes.js';
import { inside, key, terrainKey } from './grid.js';

// Which way a wind carries the flames, and the wind's name: a wind is named
// for where it blows from, so a south wind carries a fire north.
export const WIND = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
export const WIND_NAMES = { north: '南風', south: '北風', east: '西風', west: '東風' };
export const WIND_ARROWS = { north: '↑', south: '↓', east: '→', west: '←' };
export const HEADING = { north: '北', south: '南', east: '東', west: '西' };

export const burnable = (map, x, y) => inside(map, x, y) && Boolean(TERRAIN[terrainKey(map, x, y)]?.burn);

// The tiles the fire takes at the next tick, each with whoever lit the blaze
// it spreads from. Downwind, embers carry it two tiles over burning ground.
export function spreadTargets(state) {
  const fire = state.fire;
  if (!fire?.wind) return [];
  const [dx, dy] = WIND[fire.wind];
  const ablaze = (x, y) => Boolean(fire.tiles[key(x, y)]);
  const next = new Map();
  for (const [spot, blaze] of Object.entries(fire.tiles)) {
    const [x, y] = spot.split(',').map(Number);
    const carries = burnable(state.map, x + dx, y + dy) || ablaze(x + dx, y + dy);
    const reach = [[x + dx, y + dy, false], [x + dy, y + dx, true], [x - dy, y - dx, true], ...(carries ? [[x + 2 * dx, y + 2 * dy, false]] : [])];
    for (const [cx, cy, side] of reach) {
      if (!burnable(state.map, cx, cy) || (side && terrainKey(state.map, cx, cy) !== 'grass')) continue;
      if (!next.has(key(cx, cy))) next.set(key(cx, cy), { x: cx, y: cy, by: blaze.by });
    }
  }
  return [...next.values()];
}

export const fireDanger = state => new Set(spreadTargets(state).map(spot => key(spot.x, spot.y)));

// Player archers shoot fire arrows once the wind has risen.
export const firesArrows = (state, scenario, unit) => Boolean(state.fire?.wind && scenario.fire?.arrows
  && unit.side === 'player' && unit.cls === 'archer');
