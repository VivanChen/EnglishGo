// Enemy decisions, one unit at a time. Behaviours (unit.ai.type):
//   charge  – go for the best target every turn
//   hold    – stay put until a player comes within `radius`, it is hurt, or
//             turn `wakeTurn` arrives; then charge
//   guard   – like hold, but once awake never strays more than `leash`
//             tiles from its post
//   plunder – head for villages and burn them; fight whoever blocks the way
//   flee    – run for the scenario's escape tiles (state.escape) and leave the
//             field there. On the way, armed rebels hit whoever is in reach of
//             where they stop, but they have no heart for it (panic). Once
//             our troops close every way out they turn and fight to the death
//             (desperate). Refugees only run.
// Taoists heal wounded friends first whatever their behaviour, while their
// charms last. Everyone keeps off ground the fire will take next. A unit with
// `ai.prey` hunts that one target first (Zhang Jiao's riders after Dong Zhuo).
import { rnd } from '../../doodle-brawl/engine/rng.js';
import { CLASSES } from '../data/classes.js';
import { DIFFICULTY, effective, inRange, previewAttack } from './combat.js';
import { distanceField, key, living, manhattan, reachable, terrainAt, terrainKey } from './grid.js';
import { fireDanger } from './fire.js';

const SCORCH = 40;
const scorched = (danger, tile) => (danger?.has(key(tile.x, tile.y)) ? SCORCH : 0);
const HUNT = 30;
const isPrey = (unit, target) => Boolean(unit.ai?.prey && (target.id === unit.ai.prey || target.tag === unit.ai.prey));

export function isAwake(state, unit) {
  const ai = unit.ai || { type: 'charge' };
  if (ai.awake) return true;
  const passive = ai.type === 'hold' || ai.type === 'guard';
  if (ai.wakeTurn != null && state.turn >= ai.wakeTurn) return true;
  if (!passive && ai.wakeTurn == null) return true;
  if (unit.hp < unit.stats.maxHp) return true;
  if (ai.radius != null && living(state).some(other => other.side !== unit.side && manhattan(other, unit) <= ai.radius)) return true;
  return false;
}

export function enemyMoveRange(state, unit, awake = isAwake(state, unit)) {
  const reach = reachable(state, unit, awake ? effective(state, unit).mov : 0);
  const ai = unit.ai;
  if (awake && ai?.type === 'guard' && ai.leash != null) {
    for (const [key, tile] of reach) if (manhattan(tile, ai.post) > ai.leash) reach.delete(key);
  }
  return reach;
}

export function planTurn(state, unit) {
  const ai = unit.ai || (unit.ai = { type: 'charge', post: { x: unit.x, y: unit.y } });
  const foes = living(state).filter(other => other.side !== unit.side);
  if (!foes.length) return { to: null, act: null };
  const awake = isAwake(state, unit);
  if (awake) ai.awake = true;
  const reach = enemyMoveRange(state, unit, awake);
  let tiles = [...reach.values()].filter(node => !node.blocked);
  // Rebels keep off their own altars, so the way to them stays open.
  const offAltar = tiles.filter(node => terrainKey(state.map, node.x, node.y) !== 'altar');
  if (offAltar.length) tiles = offAltar;
  if (!tiles.length) tiles = [{ x: unit.x, y: unit.y, steps: 0 }];
  const danger = state.fire?.wind ? fireDanger(state) : null;

  if (awake && ai.type === 'flee') {
    const plan = fleePlan(state, unit, tiles, foes, danger);
    if (plan) return plan;
    // Cornered: nothing left but to fight.
    const fight = bestAttack(state, unit, tiles, foes, danger);
    return { ...(fight || { to: approach(state, unit, tiles, foes, danger), act: null }), mood: 'desperate' };
  }
  if (CLASSES[unit.cls].trait === 'talisman' && unit.charms > 0) {
    const heal = bestHeal(state, unit, awake ? tiles : tiles.slice(0, 1), foes, danger);
    if (heal) return heal;
  }
  if (awake && ai.type === 'plunder') {
    const plan = plunderPlan(state, unit, tiles, foes);
    if (plan) return plan;
  }
  const attack = bestAttack(state, unit, tiles, foes, danger);
  if (attack) return attack;
  if (!awake) return { to: null, act: null };
  return { to: approach(state, unit, tiles, foes, danger), act: null };
}

// Every tile some enemy could strike next phase, with how many could.
// The screen draws it as the "enemy range" overlay; the test bot uses it to
// keep its leaders out of harm's way.
export function threatMap(state, side = 'enemy', { assumeAwake = true } = {}) {
  const counts = new Map();
  for (const unit of living(state).filter(other => other.side === side && CLASSES[other.cls].range[1] > 0)) {
    const awake = assumeAwake || isAwake(state, unit);
    const tiles = [...enemyMoveRange(state, unit, awake).values()].filter(node => !node.blocked);
    const seen = new Set();
    for (const tile of tiles) {
      const { range } = effective(state, { ...unit, x: tile.x, y: tile.y });
      for (let dy = -range[1]; dy <= range[1]; dy++) {
        for (let dx = -range[1]; dx <= range[1]; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          const x = tile.x + dx, y = tile.y + dy;
          if (d < range[0] || d > range[1] || x < 0 || y < 0 || x >= state.map.w || y >= state.map.h) continue;
          seen.add(`${x},${y}`);
        }
      }
    }
    for (const k of seen) counts.set(k, (counts.get(k) || 0) + 1);
  }
  return counts;
}

function bestAttack(state, unit, tiles, foes, danger = null) {
  const diff = DIFFICULTY[state.difficulty] || DIFFICULTY.normal;
  let best = null;
  for (const tile of tiles) {
    const placed = { ...unit, x: tile.x, y: tile.y, moveDist: tile.steps || 0 };
    const cover = terrainAt(state.map, tile.x, tile.y).def;
    for (const target of foes) {
      if (!inRange(state, placed, target)) continue;
      const preview = previewAttack(state, placed, target);
      const average = (preview.min + preview.max) / 2;
      const kill = preview.sure ? 1 : preview.kill ? 0.5 : 0;
      const counter = preview.counter ? (preview.counter.min + preview.counter.max) / 2 : 0;
      let score = average + kill * diff.kill - counter * 0.5 + cover * 12 - scorched(danger, tile);
      if (target.id === 'liubei' || target.id === 'hero') score += diff.focus;
      if (isPrey(unit, target)) score += HUNT;
      if (state.difficulty === 'hard' && CLASSES[target.cls].kind === 'mage') score += 4;
      score += rnd(state) * diff.noise;
      if (!best || score > best.score) best = { score, to: { x: tile.x, y: tile.y }, act: { type: 'attack', target: target.uid } };
    }
  }
  return best && { to: best.to, act: best.act };
}

function bestHeal(state, unit, tiles, foes, danger = null) {
  const wounded = living(state).filter(other => other.side === unit.side && other.hp < other.stats.maxHp * 0.7);
  if (!wounded.length) return null;
  let best = null;
  for (const tile of tiles) {
    const risk = foes.filter(foe => manhattan(foe, tile) <= 1).length * 8 + scorched(danger, tile);
    for (const friend of wounded) {
      const self = friend.uid === unit.uid;
      const d = self ? 0 : manhattan(tile, friend);
      if (!self && (d < 1 || d > 2)) continue;
      const score = (friend.stats.maxHp - friend.hp) + (friend.boss ? 20 : friend.general ? 10 : 0) - risk;
      if (!best || score > best.score) best = { score, to: { x: tile.x, y: tile.y }, act: { type: 'heal', target: friend.uid } };
    }
  }
  return best && { to: best.to, act: best.act };
}

function villageTiles(state) {
  const out = [];
  state.map.tiles.forEach((row, y) => row.forEach((terrain, x) => { if (terrain === 'village') out.push({ x, y }); }));
  return out;
}

function plunderPlan(state, unit, tiles, foes) {
  const villages = villageTiles(state);
  if (!villages.length) return null;
  const onVillage = tiles.filter(tile => terrainKey(state.map, tile.x, tile.y) === 'village');
  if (onVillage.length) {
    const target = onVillage.sort((a, b) => (a.steps || 0) - (b.steps || 0))[0];
    return { to: { x: target.x, y: target.y }, act: { type: 'plunder' } };
  }
  const field = distanceField(state.map, unit.move, villages);
  let best = tiles[0];
  for (const tile of tiles) if (field[tile.y][tile.x] < field[best.y][best.x]) best = tile;
  if (!Number.isFinite(field[best.y][best.x])) return null;
  const placed = { ...unit, x: best.x, y: best.y, moveDist: best.steps || 0 };
  const target = foes.find(foe => inRange(state, placed, foe));
  return { to: { x: best.x, y: best.y }, act: target ? { type: 'attack', target: target.uid } : null };
}

// How far each tile is from the nearest open way out, walking around our
// troops (rebels cannot pass them). Infinity everywhere means cornered.
export function escapeField(state, unit) {
  const blocked = new Set(living(state).filter(other => other.side !== unit.side).map(other => key(other.x, other.y)));
  return distanceField(state.map, unit.move, state.escape || [], blocked);
}

export const isEscape = (state, tile) => (state.escape || []).some(spot => spot.x === tile.x && spot.y === tile.y);

function fleePlan(state, unit, tiles, foes, danger) {
  if (!state.escape?.length) return null;
  const field = escapeField(state, unit);
  if (!Number.isFinite(field[unit.y][unit.x])) return null;
  const crowd = tile => foes.filter(foe => manhattan(foe, tile) <= 1).length;
  let best = null;
  for (const tile of tiles) {
    const d = field[tile.y][tile.x];
    if (!Number.isFinite(d)) continue;
    const score = -d * 10 - crowd(tile) * 3 - scorched(danger, tile) + terrainAt(state.map, tile.x, tile.y).def;
    if (!best || score > best.score) best = { score, tile };
  }
  if (!best) return null;
  const to = { x: best.tile.x, y: best.tile.y };
  if (isEscape(state, to)) return { to, act: { type: 'flee' }, mood: 'rout' };
  // A parting blow at whoever stands in reach of where it stops; refugees only run.
  const armed = CLASSES[unit.cls].trait !== 'surrender' && CLASSES[unit.cls].range[1] > 0;
  const strike = armed ? bestAttack(state, unit, [best.tile], foes, danger) : null;
  return { to, act: strike?.act || null, mood: 'rout' };
}

function approach(state, unit, tiles, foes, danger = null) {
  const prey = foes.filter(foe => isPrey(unit, foe));
  const field = distanceField(state.map, unit.move, prey.length ? prey : foes);
  const healer = CLASSES[unit.cls].trait === 'talisman';
  const friends = healer ? living(state).filter(other => other.side === unit.side && other.uid !== unit.uid) : [];
  const near = tile => {
    const d = field[tile.y][tile.x];
    return Number.isFinite(d) ? d : Math.min(...foes.map(foe => manhattan(foe, tile))) * 3;
  };
  let best = null;
  for (const tile of tiles) {
    let score = -near(tile) + terrainAt(state.map, tile.x, tile.y).def * 2 - scorched(danger, tile);
    // Healers keep a step behind the line, near their friends.
    if (healer) {
      score -= foes.filter(foe => manhattan(foe, tile) <= 2).length * 4;
      if (friends.length) score -= Math.min(...friends.map(friend => manhattan(friend, tile))) * 0.5;
    }
    if (!best || score > best.score) best = { score, tile };
  }
  return best ? { x: best.tile.x, y: best.tile.y } : null;
}
