// A greedy stand-in player for tests and balance checks. It plays fair (same
// actions as the screen) but knows no tactics beyond "hit what you can,
// keep the leaders safe, walk villagers out, wait for the wind and keep out
// of the fire's way".
import { CLASSES } from '../data/classes.js';
import { SPELL_POWER } from '../data/spells.js';
import {
  attackUnit, canEvacuate, castSpell, createBattle, duelFor, endPlayerPhase, enemyStep, evacuateUnit, moveRange,
  moveUnit, recruitTargets, recruitUnit, resolveDuel, scenarioOf, spellTargets, useItem, waitUnit,
} from './battle.js';
import { threatMap } from './ai.js';
import { canCast, inRange, previewAttack } from './combat.js';
import { distanceField, key, living, manhattan } from './grid.js';
import { burnable, fireDanger, firesArrows } from './fire.js';

const byUid = (state, uid) => state.units.find(unit => unit.uid === uid);
const careful = unit => unit.id === 'liubei' || unit.id === 'hero';

function moveTo(state, unit, tile) {
  if (tile.x === unit.x && tile.y === unit.y) return state;
  return moveUnit(state, unit.uid, tile.x, tile.y);
}

// Tiles the fire takes at its next spread.
const scorching = state => (state.fire?.wind ? fireDanger(state) : new Set());
// Where fire is the plan, sleeping camps are left to the flames: only troops awake count.
const threatsNow = state => threatMap(state, 'enemy', { assumeAwake: !state.fire });

function stepToward(state, unit, targets, avoid = false) {
  const reach = [...moveRange(state, unit).values()].filter(node => !node.blocked);
  const field = distanceField(state.map, unit.move, targets);
  const threat = avoid ? threatsNow(state) : null;
  const danger = scorching(state);
  let best = null;
  for (const tile of reach) {
    let score = -(Number.isFinite(field[tile.y][tile.x]) ? field[tile.y][tile.x] : 99);
    if (avoid) score -= (threat.get(key(tile.x, tile.y)) || 0) * 4;
    if (danger.has(key(tile.x, tile.y))) score -= 50;
    if (!best || score > best.score) best = { score, tile };
  }
  return best ? moveTo(state, unit, best.tile) : state;
}

function bestStrike(state, unit) {
  const reach = [...moveRange(state, unit).values()].filter(node => !node.blocked);
  const foes = living(state).filter(other => other.side !== unit.side && CLASSES[other.cls].trait !== 'surrender');
  const threat = threatsNow(state);
  const limit = careful(unit) ? 1 : unit.hp > unit.stats.maxHp * 0.6 ? 2 : 1;
  const danger = scorching(state);
  const arrows = firesArrows(state, scenarioOf(state), unit);
  let best = null;
  for (const tile of reach) {
    if ((threat.get(key(tile.x, tile.y)) || 0) > limit || danger.has(key(tile.x, tile.y))) continue;
    const placed = { ...unit, x: tile.x, y: tile.y, moveDist: tile.steps };
    for (const foe of foes) {
      if (!inRange(state, placed, foe)) continue;
      const preview = previewAttack(state, placed, foe);
      if (unit.trait === 'skybook' && !preview.sure) continue;
      const counter = preview.counter ? preview.counter.max : 0;
      if (careful(unit) && unit.hp - counter < unit.stats.maxHp * 0.45) continue;
      const leaders = living(state).filter(other => other.side === 'player' && careful(other));
      const menace = leaders.some(leader => manhattan(leader, foe) <= 6) ? 15 : 0;
      const kindles = arrows && burnable(state.map, foe.x, foe.y) ? 15 : 0;
      const score = (preview.min + preview.max) / 2 + (preview.sure ? 40 : 0) + (foe.boss ? 10 : 0) + menace + kindles - counter * 0.6;
      if (!best || score > best.score) best = { score, tile, foe };
    }
  }
  return best;
}

function act(state, unit, seed) {
  const cls = CLASSES[unit.cls];
  const scenario = scenarioOf(state);
  if (cls.trait === 'evacuate') {
    if (canEvacuate(state, unit)) return evacuateUnit(state, unit.uid);
    const moved = stepToward(state, unit, scenario.exits || [], true);
    const now = byUid(moved, unit.uid);
    return canEvacuate(moved, now) ? evacuateUnit(moved, unit.uid) : waitUnit(moved, unit.uid);
  }
  // A unit a pending signal waits for (Liu Bei and the gong at Qingzhou) heads there.
  const signals = (scenario.signals || []).filter(signal => signal.who === unit.id && !signal.until?.some(id => state.fired.includes(id)));
  if (signals.length) {
    if (signals.some(signal => signal.x === unit.x && signal.y === unit.y)) return waitUnit(state, unit.uid);
    return waitUnit(stepToward(state, unit, signals, true), unit.uid);
  }
  if (unit.hp < unit.stats.maxHp * 0.35 && state.items.herb > 0) return useItem(state, unit.uid, 'herb', unit.uid);
  // Before the wind rises nobody stirs, so the camps sleep on.
  if (state.fire && !state.fire.wind) return waitUnit(state, unit.uid);

  if (unit.trait === 'skybook') {
    if (unit.hp < unit.stats.maxHp * 0.6 && canCast(unit, 'heal')) {
      return castSpell(stepToward(state, unit, [unit], true), unit.uid, 'heal', unit.uid, SPELL_POWER.normal, { w: 'heal', ok: true });
    }
    const wounded = living(state).filter(other => other.side === 'player' && other.hp < other.stats.maxHp * 0.55)
      .sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp)[0];
    if (wounded && canCast(unit, 'heal')) {
      const moved = stepToward(state, unit, [wounded], true);
      const target = spellTargets(moved, byUid(moved, unit.uid), 'heal').find(other => other.uid === wounded.uid);
      if (target) return castSpell(moved, unit.uid, 'heal', target.uid, SPELL_POWER.normal, { w: 'heal', ok: true });
    }
    if (canCast(unit, 'fire')) {
      const threat = threatsNow(state);
      const danger = scorching(state);
      for (const tile of [...moveRange(state, unit).values()].filter(node => !node.blocked && !danger.has(key(node.x, node.y)))) {
        const placed = { ...unit, x: tile.x, y: tile.y };
        // Foes standing in dry grass first: the spell sets it alight.
        const targets = spellTargets(state, placed, 'fire').filter(foe => CLASSES[foe.cls].trait !== 'surrender')
          .sort((a, b) => burnable(state.map, b.x, b.y) - burnable(state.map, a.x, a.y));
        const danger = threat.get(key(tile.x, tile.y)) || 0;
        if (targets.length && danger <= (unit.hp > unit.stats.maxHp * 0.7 ? 1 : 0)) {
          const moved = moveTo(state, unit, tile);
          // Roughly one word in four goes wrong.
          const power = (seed + state.turn + unit.x) % 4 === 0 ? SPELL_POWER.weak : SPELL_POWER.normal;
          return castSpell(moved, unit.uid, 'fire', targets[0].uid, power, { w: 'fire', ok: power >= 1 });
        }
      }
    }
  }

  // Duels: the bot wins about two in three.
  for (const foe of living(state).filter(other => other.side === 'enemy')) {
    if (!duelFor(state, unit, foe)) continue;
    const strike = [...moveRange(state, unit).values()].find(node => !node.blocked && inRange(state, { ...unit, x: node.x, y: node.y }, foe));
    if (strike) {
      const moved = moveTo(state, unit, strike);
      return resolveDuel(moved, unit.uid, foe.uid, (seed + foe.x) % 3 !== 0);
    }
  }

  const strike = bestStrike(state, unit);
  if (strike) return attackUnit(moveTo(state, unit, strike.tile), unit.uid, strike.foe.uid);

  if (careful(unit)) {
    const refugee = recruitTargets(state, unit)[0];
    if (refugee) return recruitUnit(state, unit.uid, refugee.uid);
    const friends = living(state).filter(other => other.side === 'player' && !careful(other) && CLASSES[other.cls].trait !== 'evacuate');
    const moved = stepToward(state, unit, friends.length ? friends : living(state).filter(other => other.side === 'enemy'), true);
    const near = recruitTargets(moved, byUid(moved, unit.uid))[0];
    return near ? recruitUnit(moved, unit.uid, near.uid) : waitUnit(moved, unit.uid);
  }
  // Advance as a line: toward the nearest fighting enemy, but not alone
  // into a crowd (the threat map steers it around kill zones).
  const foes = living(state).filter(other => other.side === 'enemy' && CLASSES[other.cls].trait !== 'surrender');
  return waitUnit(stepToward(state, unit, foes.length ? foes : living(state).filter(other => other.side === 'enemy'), unit.hp < unit.stats.maxHp * 0.8), unit.uid);
}

// `extra` passes further createBattle options, such as a roster.
export function autoPlay(scenario, { difficulty = 'normal', seed = 1, maxSteps = 5000, trace = null, ...extra } = {}) {
  let state = createBattle(scenario, { difficulty, seed, ...extra });
  let steps = 0;
  while (!state.outcome && steps++ < maxSteps) {
    trace?.(state);
    if (state.phase === 'enemy') { state = enemyStep(state); continue; }
    const unit = living(state).find(other => other.side === 'player' && !other.acted);
    if (!unit) { state = endPlayerPhase(state); continue; }
    const next = act(state, unit, seed);
    state = next === state ? waitUnit(state, unit.uid) : next;
    if (state === next && byUid(state, unit.uid) && !byUid(state, unit.uid).acted && !byUid(state, unit.uid).out) state = waitUnit(state, unit.uid);
  }
  return { outcome: state.outcome, turn: state.turn, state };
}
