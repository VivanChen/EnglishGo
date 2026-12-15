// A greedy stand-in player for tests and balance checks. It plays fair (same
// actions as the screen) but knows no tactics beyond "hit what you can,
// keep the leaders safe, walk villagers and guests out, wait for the wind,
// keep out of the fire's way, break any altar it can reach, chase down a
// leader who runs for the gap (the leaders stand in it) and send whoever can
// climb up to the gatehouse, bar a gate held open, sober up a drunk friend,
// talk round an officer ready to change sides, break a dike once the
// villagers are out, under borrowed banners hold every blow until the
// officer we came for is out and ringed, and where the enemy spares one of
// ours, keep the leaders on high ground with him standing guard beside them",
// plus a plain use of each officer's tactic once its gauge is full.
import { CLASSES } from '../data/classes.js';
import { SPELL_POWER } from '../data/spells.js';
import { TACTICS, tacticOf } from '../data/tactics.js';
import {
  aiStep, attackUnit, canEvacuate, castSpell, commandable, createBattle, damSpots, duelFor, endPlayerPhase, escorted, evacuateUnit, moveRange,
  moveUnit, openWinches, recruitTargets, recruitUnit, resolveDuel, scenarioOf, spellTargets, standingAltars, tacticReady, tacticTargets, useItem, useTactic, waitUnit,
  willing,
} from './battle.js';
import { threatMap } from './ai.js';
import { canCast, inRange, previewAttack, spared } from './combat.js';
import { distanceField, key, living, manhattan } from './grid.js';
import { burnable, fireDanger, firesArrows } from './fire.js';

const byUid = (state, uid) => state.units.find(unit => unit.uid === uid);
const careful = unit => unit.id === 'liubei' || unit.id === 'hero';
// The enemy leader we must beat, if he is running for the gap.
const runner = state => {
  const goal = scenarioOf(state).win?.defeat;
  return living(state).find(unit => unit.side === 'enemy' && unit.ai?.type === 'flee' && (unit.id === goal || unit.tag === goal)) || null;
};

function moveTo(state, unit, tile) {
  if (tile.x === unit.x && tile.y === unit.y) return state;
  return moveUnit(state, unit.uid, tile.x, tile.y);
}

// Under borrowed banners (scenario.ruse) nobody strikes before the officer we
// came for is out. Until then the leaders walk to the road he would run by
// and the fighters gather by the gate the signal points at; the turn he
// comes out they close round him, and the blow falls the turn after.
function hush(state, unit) {
  const ruse = state.ruse;
  if (!ruse || ruse.revealed || (ruse.lured != null && ruse.lured < state.turn)) return null;
  const goal = scenarioOf(state).win?.defeat;
  const mark = living(state).find(other => other.side === 'enemy' && (other.id === goal || other.tag === goal));
  if (careful(unit)) {
    const open = (state.escape || []).filter(spot => !living(state).some(other => other.uid !== unit.uid && other.x === spot.x && other.y === spot.y));
    if (open.some(spot => spot.x === unit.x && spot.y === unit.y)) return waitUnit(state, unit.uid);
    return waitUnit(stepToward(state, unit, open.length ? open : [unit]), unit.uid);
  }
  // Everyone waits a little way off the gate; whoever calls at it goes up
  // once the leaders hold the road.
  const staging = (scenarioOf(state).signals || []).map(({ x, y }) => ({ x, y: y + 3 }));
  const calls = (scenarioOf(state).signals || []).some(signal => signal.who === unit.id);
  if (calls && !mark) {
    const leaders = living(state).filter(other => other.side === 'player' && careful(other));
    const placed = leaders.every(leader => (state.escape || []).some(spot => manhattan(spot, leader) <= 1));
    if (placed || state.turn >= 4) return null;
  }
  return waitUnit(stepToward(state, unit, mark ? [mark] : staging.length ? staging : [unit]), unit.uid);
}

// Tiles the fire takes at its next spread.
const scorching = state => (state.fire?.wind ? fireDanger(state) : new Set());
// Where fire is the plan, sleeping camps are left to the flames: only troops awake count.
const threatsNow = state => threatMap(state, 'enemy', { assumeAwake: !state.fire });

// The map as it will be once every barred gate is open.
const opened = map => ({ ...map, tiles: map.tiles.map(row => row.map(terrain => (terrain === 'shut' ? 'gate' : terrain))) });

function stepToward(state, unit, targets, avoid = false) {
  const reach = [...moveRange(state, unit).values()].filter(node => !node.blocked);
  let field = distanceField(state.map, unit.move, targets);
  // No way through yet (the passes on Guan Yu's road north): close up behind the barred gate.
  if (!Number.isFinite(field[unit.y][unit.x])) field = distanceField(opened(state.map), unit.move, targets);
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
  const foes = living(state).filter(other => other.side !== unit.side && CLASSES[other.cls].trait !== 'surrender' && !willing(state, other));
  const threat = threatsNow(state);
  const limit = careful(unit) ? 1 : unit.hp > unit.stats.maxHp * 0.6 ? 2 : 1;
  const danger = scorching(state);
  const arrows = firesArrows(state, scenarioOf(state), unit);
  const altars = standingAltars(state);
  // A leader about to slip away is worth walking into danger for.
  const chased = runner(state);
  // The first blow from under borrowed banners falls on men who took us for friends.
  const surprise = state.ruse && !state.ruse.revealed;
  const high = careful(unit) ? holdGround(state) : [];
  let best = null;
  for (const tile of reach) {
    if (high.length && !high.some(spot => spot.x === tile.x && spot.y === tile.y)) continue;
    // Nobody strikes a unit the enemy has orders to spare.
    const risk = spared(unit) ? 0 : threat.get(key(tile.x, tile.y)) || 0;
    if (danger.has(key(tile.x, tile.y))) continue;
    const placed = { ...unit, x: tile.x, y: tile.y, moveDist: tile.steps };
    for (const foe of foes) {
      if (!surprise && risk > (chased?.uid === foe.uid && !careful(unit) ? limit + 3 : limit)) continue;
      if (!inRange(state, placed, foe)) continue;
      const preview = previewAttack(state, placed, foe);
      if (unit.trait === 'skybook' && !preview.sure) continue;
      const counter = preview.counter ? preview.counter.max : 0;
      if (careful(unit) && unit.hp - counter < unit.stats.maxHp * 0.45) continue;
      const leaders = living(state).filter(other => other.side === 'player' && careful(other));
      const menace = leaders.some(leader => manhattan(leader, foe) <= 6) ? 15 : 0;
      const kindles = arrows && burnable(state.map, foe.x, foe.y) ? 15 : 0;
      // While altars stand, fight on the way to them rather than away from them.
      const pull = altars.length && !careful(unit) ? Math.min(...altars.map(altar => manhattan(altar, tile))) * 4 : 0;
      const chase = chased?.uid === foe.uid ? 60 : 0;
      const score = (preview.min + preview.max) / 2 + (preview.sure ? 40 : 0) + (foe.boss ? 10 : 0) + menace + kindles + chase - counter * 0.6 - pull;
      if (!best || score > best.score) best = { score, tile, foe };
    }
  }
  return best;
}

// The altar this unit can reach and stand on this turn without walking into
// more than `limit` enemies' reach.
function reachableAltar(state, unit) {
  const open = standingAltars(state);
  if (!open.length) return null;
  // Leaders go only where at most one enemy can reach them.
  const limit = careful(unit) ? (unit.hp > unit.stats.maxHp * 0.6 ? 1 : -1) : unit.hp > unit.stats.maxHp * 0.6 ? 3 : 1;
  return [...moveRange(state, unit).values()].find(node => {
    if (node.blocked) return false;
    const index = state.altars.findIndex(altar => !altar.broken && altar.x === node.x && altar.y === node.y);
    if (index < 0) return false;
    // Breaking it sends its own paper soldiers back to paper, so they pose no threat there.
    const threat = threatsNow({ ...state, units: state.units.filter(other => other.bound !== index) });
    return (threat.get(key(node.x, node.y)) || 0) <= limit;
  }) || null;
}

// A winch beside a gate held open that this unit can reach and stand on this
// turn, while the gateway is empty, without walking into too many enemies.
function reachableWinch(state, unit) {
  const winches = openWinches(state);
  if (!winches.length) return null;
  const { gate } = scenarioOf(state).bar;
  if (living(state).some(other => other.x === gate.x && other.y === gate.y)) return null;
  const limit = careful(unit) ? 1 : unit.hp > unit.stats.maxHp * 0.5 ? 4 : 2;
  const threat = threatsNow(state);
  return [...moveRange(state, unit).values()].find(node => !node.blocked && winches.some(spot => spot.x === node.x && spot.y === node.y)
    && (threat.get(key(node.x, node.y)) || 0) <= limit) || null;
}

// The heart of the high ground the leaders hold where the enemy spares one
// of ours: the hill tile nearest the middle of the hill.
const holdGround = state => {
  if (!scenarioOf(state).spare) return [];
  const tiles = [];
  state.map.tiles.forEach((row, y) => row.forEach((terrain, x) => { if (terrain === 'hill') tiles.push({ x, y }); }));
  if (!tiles.length) return [];
  const cx = tiles.reduce((sum, tile) => sum + tile.x, 0) / tiles.length;
  const cy = tiles.reduce((sum, tile) => sum + tile.y, 0) / tiles.length;
  const heart = tiles.reduce((a, b) => (Math.hypot(a.x - cx, a.y - cy) <= Math.hypot(b.x - cx, b.y - cy) ? a : b));
  return [heart];
};

// One of ours the enemy will not strike stands guard beside the leaders: he
// strikes from beside them when he can, and otherwise steps in between them
// and the nearest foes.
function guard(state, unit) {
  if (!spared(unit)) return null;
  const leader = living(state).find(other => other.side === 'player' && careful(other));
  if (!leader) return null;
  const tiles = [...moveRange(state, unit).values()].filter(node => !node.blocked);
  const foes = living(state).filter(other => other.side === 'enemy' && CLASSES[other.cls].trait !== 'surrender');
  if (!foes.length) return null;
  const tactic = playTactic(state, unit);
  if (tactic && manhattan(byUid(tactic, unit.uid), leader) <= 3) return tactic;
  let best = null;
  for (const tile of tiles.filter(node => manhattan(node, leader) <= 3)) {
    const placed = { ...unit, x: tile.x, y: tile.y, moveDist: tile.steps };
    for (const foe of foes) {
      if (!inRange(state, placed, foe)) continue;
      const preview = previewAttack(state, placed, foe);
      const score = (preview.min + preview.max) / 2 + (preview.sure ? 40 : 0) + Math.max(0, 4 - manhattan(foe, leader)) * 10 - manhattan(tile, leader);
      if (!best || score > best.score) best = { score, tile, foe };
    }
  }
  if (best) return attackUnit(moveTo(state, unit, best.tile), unit.uid, best.foe.uid);
  const near = foes.reduce((a, b) => (manhattan(a, leader) <= manhattan(b, leader) ? a : b));
  return waitUnit(stepToward(state, unit, [near]), unit.uid);
}

// Where the leaders hold high ground, they move only to reach it.
function settle(state, unit) {
  const high = careful(unit) ? holdGround(state) : [];
  if (!high.length) return stepToward(state, unit, [unit], true);
  return high.some(spot => spot.x === unit.x && spot.y === unit.y) ? state : stepToward(state, unit, high, true);
}

// Fighters worth a second action, best first.
const INSPIRE_ORDER = ['guanyu', 'zhangfei', 'hero'];

// Uses the unit's tactic when its gauge is full and the moment is right:
// a sweep or roar that catches two or more foes, a ward over two or more
// friends in harm's way, or Liu Bei sending a spent fighter in again.
function playTactic(state, unit) {
  if (!tacticReady(unit)) return null;
  const { kind } = TACTICS[tacticOf(unit)];
  const threat = threatsNow(state);
  const danger = scorching(state);
  const leaders = living(state).filter(other => other.side === 'player' && careful(other));
  const tiles = [...moveRange(state, unit).values()].filter(node => !node.blocked && !danger.has(key(node.x, node.y)));
  let best = null;
  for (const tile of tiles) {
    const moved = moveTo(state, unit, tile);
    const placed = byUid(moved, unit.uid);
    const targets = tacticTargets(moved, placed).filter(other => CLASSES[other.cls].trait !== 'surrender');
    const risk = threat.get(key(tile.x, tile.y)) || 0;
    let score = -Infinity, target = null;
    if (kind === 'sweep' && targets.length >= 2 && (risk <= 3 || unit.hp > unit.stats.maxHp * 0.6)) score = targets.length * 10 - risk;
    if (kind === 'roar' && targets.length >= 2 && unit.hp > unit.stats.maxHp * 0.5) {
      score = targets.length * 10 + (leaders.some(leader => targets.some(foe => manhattan(foe, leader) <= 4)) ? 15 : 0);
    }
    if (kind === 'ward' && risk <= 1) {
      const exposed = targets.filter(ally => (threat.get(key(ally.x, ally.y)) || 0) > 0).length;
      if (exposed >= 2) score = exposed * 10 - risk * 5;
    }
    if (kind === 'inspire' && !risk && unit.hp > unit.stats.maxHp * 0.6) {
      target = targets.filter(ally => INSPIRE_ORDER.includes(ally.id)).sort((a, b) => INSPIRE_ORDER.indexOf(a.id) - INSPIRE_ORDER.indexOf(b.id))[0];
      if (target && living(moved).some(foe => foe.side === 'enemy' && manhattan(foe, target) <= 6)) score = 40 - INSPIRE_ORDER.indexOf(target.id) * 5 - risk * 5;
    }
    if (score > (best?.score ?? -Infinity)) best = { score, moved, target };
  }
  return best ? useTactic(best.moved, unit.uid, best.target?.uid) : null;
}

const persuader = unit => unit.id === 'liubei' || unit.trait === 'skybook' || unit.trait === 'eloquence';
// A willing turncoat this unit can reach and talk round this turn.
function reachableTurncoat(state, unit) {
  if (!persuader(unit)) return null;
  const turncoats = living(state).filter(other => other.side === 'enemy' && willing(state, other));
  for (const node of [...moveRange(state, unit).values()].filter(tile => !tile.blocked)) {
    const target = turncoats.find(other => manhattan(other, node) === 1);
    if (target) return { tile: node, target };
  }
  return null;
}
// The villagers are all out of the town (or gone): time to break the dike.
const townEmpty = state => !living(state).some(other => escorted(state, other) && CLASSES[other.cls].kind === 'civ');

function act(state, unit, seed) {
  const cls = CLASSES[unit.cls];
  const scenario = scenarioOf(state);
  // Villagers and escorted guests head for the exits.
  if (escorted(state, unit)) {
    if (canEvacuate(state, unit)) return evacuateUnit(state, unit.uid);
    const moved = stepToward(state, unit, scenario.exits || [], true);
    const now = byUid(moved, unit.uid);
    if (canEvacuate(moved, now)) return evacuateUnit(moved, unit.uid);
    // A guest who can fight strikes whatever stands in the way, unless badly hurt.
    if (cls.range[1] > 0 && unit.hp > unit.stats.maxHp * 0.45) {
      const foe = living(moved).find(other => other.side === 'enemy' && inRange(moved, now, other));
      if (foe) return attackUnit(moved, unit.uid, foe.uid);
    }
    return waitUnit(moved, unit.uid);
  }
  const hushed = hush(state, unit);
  if (hushed) return hushed;
  // A unit a pending signal waits for (Liu Bei and the gong at Qingzhou) heads there.
  const signals = (scenario.signals || []).filter(signal => signal.who === unit.id && !signal.until?.some(id => state.fired.includes(id)));
  if (signals.length) {
    if (signals.some(signal => signal.x === unit.x && signal.y === unit.y)) return waitUnit(state, unit.uid);
    // Only the leaders tiptoe; a climber heads straight for the gatehouse.
    return waitUnit(stepToward(state, unit, signals, careful(unit)), unit.uid);
  }
  if (unit.hp < unit.stats.maxHp * 0.35 && state.items.herb > 0) return useItem(state, unit.uid, 'herb', unit.uid);
  // Before the wind rises nobody stirs, so the camps sleep on.
  if (state.fire && !state.fire.wind) return waitUnit(state, unit.uid);

  if (unit.trait === 'skybook') {
    if (unit.hp < unit.stats.maxHp * 0.6 && canCast(unit, 'heal')) {
      return castSpell(settle(state, unit), unit.uid, 'heal', unit.uid, SPELL_POWER.normal, { w: 'heal', ok: true });
    }
    // A drunk friend first: 回春 sobers him up.
    const drunk = living(state).find(other => other.side === 'player' && other.buffs?.some(buff => buff.type === 'drunk'));
    if (drunk && canCast(unit, 'heal')) {
      const moved = stepToward(state, unit, [drunk], true);
      const target = spellTargets(moved, byUid(moved, unit.uid), 'heal').find(other => other.uid === drunk.uid);
      if (target) return castSpell(moved, unit.uid, 'heal', target.uid, SPELL_POWER.normal, { w: 'heal', ok: true });
    }
    const wounded = living(state).filter(other => other.side === 'player' && other.hp < other.stats.maxHp * 0.55)
      .sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp)[0];
    if (wounded && canCast(unit, 'heal')) {
      const moved = holdGround(state).length ? settle(state, unit) : stepToward(state, unit, [wounded], true);
      const target = spellTargets(moved, byUid(moved, unit.uid), 'heal').find(other => other.uid === wounded.uid);
      if (target) return castSpell(moved, unit.uid, 'heal', target.uid, SPELL_POWER.normal, { w: 'heal', ok: true });
    }
    if (canCast(unit, 'fire')) {
      const threat = threatsNow(state);
      const danger = scorching(state);
      const high = holdGround(state);
      for (const tile of [...moveRange(state, unit).values()].filter(node => !node.blocked && !danger.has(key(node.x, node.y))
        && (!high.length || high.some(spot => spot.x === node.x && spot.y === node.y)))) {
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

  const guarded = guard(state, unit);
  if (guarded) return guarded;

  // Splash blood on an altar whenever one is in reach.
  const altar = reachableAltar(state, unit);
  if (altar) return waitUnit(moveTo(state, unit, altar), unit.uid);
  // Bar the gate whenever a winch is in reach and the gateway is clear.
  const winch = reachableWinch(state, unit);
  if (winch) return waitUnit(moveTo(state, unit, winch), unit.uid);
  // Talk round an officer ready to change sides.
  const turncoat = reachableTurncoat(state, unit);
  if (turncoat) {
    const moved = moveTo(state, unit, turncoat.tile);
    return recruitUnit(moved, unit.uid, turncoat.target.uid);
  }
  // Break the dike once the villagers are out.
  const dam = townEmpty(state) && !careful(unit) ? damSpots(state) : [];
  const breach = dam.length && [...moveRange(state, unit).values()].find(node => !node.blocked && dam.some(spot => spot.x === node.x && spot.y === node.y));
  if (breach) return waitUnit(moveTo(state, unit, breach), unit.uid);

  // Altars and duels come first; then a tactic if the moment is right.
  const tactic = playTactic(state, unit);
  if (tactic) return tactic;

  const strike = bestStrike(state, unit);
  if (strike) return attackUnit(moveTo(state, unit, strike.tile), unit.uid, strike.foe.uid);

  if (careful(unit)) {
    const refugee = recruitTargets(state, unit)[0];
    if (refugee) return recruitUnit(state, unit.uid, refugee.uid);
    // A leader on the run: stand in the gap he is running for.
    if (runner(state) && state.escape?.length) {
      if (state.escape.some(spot => spot.x === unit.x && spot.y === unit.y)) return waitUnit(state, unit.uid);
      const open = state.escape.filter(spot => !living(state).some(other => other.x === spot.x && other.y === spot.y));
      const moved = stepToward(state, unit, open.length ? open : state.escape, true);
      const near = recruitTargets(moved, byUid(moved, unit.uid))[0];
      return near ? recruitUnit(moved, unit.uid, near.uid) : waitUnit(moved, unit.uid);
    }
    const friends = living(state).filter(other => commandable(other) && !careful(other) && CLASSES[other.cls].trait !== 'evacuate');
    const high = holdGround(state);
    if (high.some(spot => spot.x === unit.x && spot.y === unit.y)) return waitUnit(state, unit.uid);
    const moved = stepToward(state, unit, high.length ? high : friends.length ? friends : living(state).filter(other => other.side === 'enemy'), true);
    const near = recruitTargets(moved, byUid(moved, unit.uid))[0];
    return near ? recruitUnit(moved, unit.uid, near.uid) : waitUnit(moved, unit.uid);
  }
  // Advance as a line: toward the nearest fighting enemy, but not alone
  // into a crowd (the threat map steers it around kill zones).
  const foes = living(state).filter(other => other.side === 'enemy' && CLASSES[other.cls].trait !== 'surrender');
  // While altars stand, they are the goal; a leader on the run comes first.
  const fleeing = runner(state);
  // A gate held open draws them to its winches as much as the nearest foe.
  const turncoats = persuader(unit) ? foes.filter(other => willing(state, other)) : [];
  const dikes = townEmpty(state) ? damSpots(state) : [];
  const goals = fleeing ? [fleeing] : standingAltars(state).length ? standingAltars(state)
    : turncoats.length ? turncoats
      : foes.length ? [...openWinches(state), ...dikes, ...foes] : living(state).filter(other => other.side === 'enemy');
  return waitUnit(stepToward(state, unit, goals, !fleeing && unit.hp < unit.stats.maxHp * 0.8), unit.uid);
}

// `extra` passes further createBattle options, such as a roster.
// `wait` turns are let pass untouched first, as a player who follows the
// plan does at Yanjin: sits on the slope until the bait is taken.
export function autoPlay(scenario, { difficulty = 'normal', seed = 1, maxSteps = 5000, trace = null, wait = 0, ...extra } = {}) {
  let state = createBattle(scenario, { difficulty, seed, ...extra });
  let steps = 0;
  while (!state.outcome && steps++ < maxSteps) {
    trace?.(state);
    if (state.phase === 'player' && state.turn <= wait) { state = endPlayerPhase(state); continue; }
    // An ally's duel: the bot wins about two in three, as with its own.
    if (state.pendingDuel) {
      const { hero, foe } = state.pendingDuel;
      state = resolveDuel(state, hero, foe, (seed + byUid(state, foe).x) % 3 !== 0);
      continue;
    }
    if (state.phase !== 'player') { state = aiStep(state); continue; }
    // Clear the way first, then walk the guests out.
    const ready = living(state).filter(other => commandable(other) && !other.acted);
    // Liu Bei holds a ready Inspire until the others have spent their actions.
    const holds = other => tacticReady(other) && TACTICS[tacticOf(other)].kind === 'inspire';
    const unit = ready.find(other => !escorted(state, other) && !holds(other)) || ready.find(other => !escorted(state, other)) || ready[0];
    if (!unit) { state = endPlayerPhase(state); continue; }
    const next = act(state, unit, seed);
    state = next === state ? waitUnit(state, unit.uid) : next;
    if (state === next && byUid(state, unit.uid) && !byUid(state, unit.uid).acted && !byUid(state, unit.uid).out) state = waitUnit(state, unit.uid);
  }
  return { outcome: state.outcome, turn: state.turn, state };
}
