// Enemy decisions, one unit at a time. Behaviours (unit.ai.type):
//   charge  – go for the best target every turn
//   hold    – stay put until a player comes within `radius`, it is hurt, or
//             turn `wakeTurn` arrives; then charge
//   guard   – like hold, but once awake never strays more than `leash`
//             tiles from its post
//   plunder – head for villages (or supply wagons) and strip them; fight whoever
//             blocks the way
//   flee    – run for the scenario's escape tiles (state.escape) and leave the
//             field there. On the way, armed rebels hit whoever is in reach of
//             where they stop, but they have no heart for it (panic). Once
//             our troops close every way out they turn and fight to the death
//             (desperate). Refugees only run.
// Taoists heal wounded friends first whatever their behaviour, while their
// charms last. Everyone keeps off ground the fire will take next. Rebels hit
// whoever they can hurt most, preferring the foe in front of them to one they
// must run around to reach; they single out nobody, unless the scenario gives
// a unit `ai.prey`: it hunts that one target first (Zhang Jiao's riders after
// Dong Zhuo). The enemy plays the same way on every difficulty.
// A unit taunted by a roar (data/tactics.js) goes only for whoever roared.
// Where a scenario spares the townsfolk (state.spareCivilians), rebels leave
// villagers alone: only the flood or the fire can hurt them there. Nor do
// they strike (or wake for) a unit of ours under their own side's banners
// (buff 'disguise', scenario.ruse) until the ruse is out, or one they have
// orders to take unharmed (buff 'spared', scenario.spare), or one an officer
// holds back from himself (ai.spare).
// Allies (our side, unit.ally) are planned by planAlly at the end of the file.
import { rnd } from '../../doodle-brawl/engine/rng.js';
import { CLASSES, TERRAIN } from '../data/classes.js';
import { disguised, effective, inRange, previewAttack, spared } from './combat.js';
import { distanceField, key, living, manhattan, reachable, terrainAt, terrainKey } from './grid.js';
import { fireDanger } from './fire.js';

const SCORCH = 40;
const scorched = (danger, tile) => (danger?.has(key(tile.x, tile.y)) ? SCORCH : 0);
const HUNT = 30;
// How much a sure kill is worth, and how much chance sways a choice.
const KILL = 25;
const NOISE = 6;
// What each step walked to reach a target costs: troops strike the foe in
// front of them rather than run past it to someone further back.
const REACH = 1;
const isPrey = (unit, target) => Boolean(unit.ai?.prey && (target.id === unit.ai.prey || target.tag === unit.ai.prey));
// Troops thrown into disarray (an ambush, the fire, a rout) have no heart for a fight.
const shaken = unit => Boolean(unit.buffs?.some(buff => buff.type === 'panic'));
const SHAKEN = 10;

// Whoever this unit was goaded into fighting, while they still stand.
export function tauntedBy(state, unit) {
  const taunt = unit.buffs?.find(buff => buff.type === 'taunt');
  const by = taunt && state.units.find(other => other.uid === taunt.by);
  return by && !by.out ? by : null;
}

// An officer can hold back from one of ours (ai.spare, an id or a list of
// them): he neither strikes him nor wakes for him. Yan Liang at the White
// Horse ferry takes the red-faced rider for the brother Liu Bei asked him to send over.
const holdsBack = (unit, other) => Boolean(unit.ai?.spare && [].concat(unit.ai.spare).includes(other.id));

export function isAwake(state, unit) {
  const ai = unit.ai || { type: 'charge' };
  if (ai.awake) return true;
  const passive = ai.type === 'hold' || ai.type === 'guard';
  if (ai.wakeTurn != null && state.turn >= ai.wakeTurn) return true;
  if (!passive && ai.wakeTurn == null) return true;
  if (unit.hp < unit.stats.maxHp) return true;
  // Where the townsfolk are spared (scenario.spareCivilians) they rouse nobody.
  if (ai.radius != null && living(state).some(other => other.side !== unit.side && manhattan(other, unit) <= ai.radius
    && !(state.spareCivilians && CLASSES[other.cls].kind === 'civ') && !disguised(other) && !spared(other) && !holdsBack(unit, other))) return true;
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
  const taunter = tauntedBy(state, unit);
  // Nobody strikes a unit of ours under the enemy's own banners (scenario.ruse),
  // nor one they are ordered to take unharmed (scenario.spare).
  const foes = taunter ? [taunter] : living(state).filter(other => other.side !== unit.side
    && !(state.spareCivilians && CLASSES[other.cls].kind === 'civ') && !disguised(other) && !spared(other) && !holdsBack(unit, other));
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

  if (awake && ai.type === 'flee' && !taunter) {
    const plan = fleePlan(state, unit, tiles, foes, danger);
    if (plan) return plan;
    // Cornered: nothing left but to fight.
    const fight = bestAttack(state, unit, tiles, foes, danger);
    return { ...(fight || { to: approach(state, unit, tiles, foes, danger), act: null }), mood: 'desperate' };
  }
  if (CLASSES[unit.cls].trait === 'talisman' && unit.charms > 0 && !taunter) {
    const heal = bestHeal(state, unit, awake ? tiles : tiles.slice(0, 1), foes, danger);
    if (heal) return heal;
  }
  if (awake && ai.type === 'plunder' && !taunter) {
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
    for (const k of strikeZone(state, unit, assumeAwake || isAwake(state, unit))) counts.set(k, (counts.get(k) || 0) + 1);
  }
  return counts;
}

// Every tile `unit` could strike after its next move.
function strikeZone(state, unit, awake) {
  const tiles = [...enemyMoveRange(state, unit, awake).values()].filter(node => !node.blocked);
  const seen = new Set();
  for (const tile of tiles) {
    const { range } = effective(state, { ...unit, x: tile.x, y: tile.y });
    for (let dy = -range[1]; dy <= range[1]; dy++) {
      for (let dx = -range[1]; dx <= range[1]; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        const x = tile.x + dx, y = tile.y + dy;
        if (d < range[0] || d > range[1] || x < 0 || y < 0 || x >= state.map.w || y >= state.map.h) continue;
        seen.add(key(x, y));
      }
    }
  }
  return seen;
}

// How much harm the enemy could do to `target` on each tile next phase: the
// two hardest blows among the foes that can reach it (rebels spread their
// blows along our whole line; more than two rarely gang up on one unit).
// Shaken troops count for half: they run or waver rather than close in.
const GANG = 2;
function harmMap(state, target) {
  const blows = new Map();
  for (const foe of living(state).filter(other => other.side !== target.side && CLASSES[other.cls].range[1] > 0)) {
    const hit = previewAttack(state, foe, target);
    const dmg = (hit.min + hit.max) / 2 * (shaken(foe) ? 0.5 : 1);
    for (const k of strikeZone(state, foe, true)) blows.set(k, [...(blows.get(k) || []), dmg]);
  }
  const harm = new Map();
  for (const [k, list] of blows) harm.set(k, list.sort((a, b) => b - a).slice(0, GANG).reduce((sum, dmg) => sum + dmg, 0));
  return harm;
}

function bestAttack(state, unit, tiles, foes, danger = null) {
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
      let score = average + kill * KILL - counter * 0.5 + cover * 12 - scorched(danger, tile) - (tile.steps || 0) * REACH;
      if (isPrey(unit, target)) score += HUNT;
      // Strike the wavering first, before they find their nerve again.
      if (shaken(target)) score += SHAKEN;
      score += rnd(state) * NOISE;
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

// Ground worth plundering: villages, and the supply wagons left as bait at Yanjin.
export const lootable = (map, x, y) => Boolean(TERRAIN[terrainKey(map, x, y)]?.loot);

function villageTiles(state) {
  const out = [];
  state.map.tiles.forEach((row, y) => row.forEach((terrain, x) => { if (TERRAIN[terrain]?.loot) out.push({ x, y }); }));
  return out;
}

function plunderPlan(state, unit, tiles, foes) {
  const villages = villageTiles(state);
  if (!villages.length) return null;
  const onVillage = tiles.filter(tile => lootable(state.map, tile.x, tile.y));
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

// ─── Allies ────────────────────────────────────────────────────────────────
// Allies fight beside us but take no orders: each acts on its own in the
// ally phase, between ours and the enemy's. Behaviours (unit.ai.type):
//   charge – hit the best target in reach, else close in on the enemy
//   follow – keep within two tiles of `who`, striking only from there, until
//            one of the events in `until` has fired; then charge
//   hold   – as for rebels: wait until a foe comes within `radius`, the unit
//            is hurt or turn `wakeTurn` comes
// Before any of that: villagers and guests we must `escort` walk to the exits
// (fighting on the way only while healthy) and leave; a unit a scenario
// signal waits for (Sun Jian and the gatehouse) climbs there first; a badly
// hurt ally falls back to our lines; one that can reach a sorcerer's altar
// splashes it (see altarPlan); and at a fire battle nobody stirs before
// the wind rises. Allies never strike refugees, nor an officer who may yet
// change sides (unit.turncoat): those are ours to talk round.
// Unlike rebels they mind their lives: they strike only from where they would
// keep 40% of their troops even if the two hardest blows in reach answered.
// With nowhere that safe, an ally with half its troops or more fights from
// the safest tile it has and one with fewer falls back to our lines. But
// when the enemy near them is thrown into disarray (the gong's ambush, the
// fire, a rout), they press the attack: they will risk all but a fifth of
// their troops, nobody short of badly hurt falls back, and they go for the
// wavering first. A scenario can make an ally bolder (ai.keep, the share it
// keeps back; ai.fallBack, how hurt it must be to fall back) or set it on
// one foe (ai.prey), which it marches on and strikes first.
// Returns { to, act } like planTurn, where act may also be { type: 'evacuate' }.
export function planAlly(state, unit, { escort = false, exits = [], signals = [], rising = null } = {}) {
  const ai = unit.ai || (unit.ai = { type: 'charge', post: { x: unit.x, y: unit.y } });
  const stay = { to: null, act: null };
  if (state.fire && !state.fire.wind) return stay;
  const foes = living(state).filter(other => other.side !== unit.side && CLASSES[other.cls].trait !== 'surrender' && !other.turncoat);
  let tiles = [...enemyMoveRange(state, unit, true).values()].filter(node => !node.blocked);
  if (!tiles.length) tiles = [{ x: unit.x, y: unit.y, steps: 0 }];
  const danger = state.fire?.wind ? fireDanger(state) : null;
  // A post held to the last (Kong Rong in his gateway, Liu Bei's wives behind
  // their door): it never moves and never strikes first, only answers the blows that come.
  if (ai.type === 'still') return stay;
  if (escort) return escortPlan(state, unit, tiles, foes, exits, danger, rising);
  if (signals.length) return signalPlan(state, unit, tiles, foes, signals, danger);
  if (!foes.length) return stay;
  const harm = harmMap(state, unit);
  if (unit.hp < unit.stats.maxHp * (ai.fallBack ?? 0.35)) return fallBack(state, unit, tiles, foes, harm, danger);
  const press = foes.some(foe => shaken(foe) && manhattan(foe, unit) <= effective(state, unit).mov + 3);
  const keep = Math.min(press ? PRESS_KEEP : KEEP, ai.keep ?? 1);
  const altar = altarPlan(state, unit, tiles, foes, danger);
  if (altar) return altar;
  if (ai.type === 'follow' && !ai.until?.some(id => state.fired.includes(id))) {
    const plan = followPlan(state, unit, tiles, foes, harm, danger);
    if (plan) return plan;
  }
  const awake = isAwake(state, unit);
  if (awake) ai.awake = true;
  if (!awake) return bestAttack(state, unit, [{ x: unit.x, y: unit.y, steps: 0 }], foes, danger) || stay;
  let ground = safeTiles(unit, tiles, harm, keep);
  if (!ground.length) {
    if (!press && unit.hp < unit.stats.maxHp * 0.5) return fallBack(state, unit, tiles, foes, harm, danger);
    ground = safest(tiles, harm);
  }
  // While a sorcerer's altars stand, they are what the allies march on.
  const altars = (state.altars || []).filter(altar => !altar.broken);
  const prey = foes.filter(foe => isPrey(unit, foe));
  return bestAttack(state, unit, ground, foes, danger)
    || advance(state, unit, tiles, altars.length ? altars : prey.length ? prey : foes, harm, danger, keep);
}

const harmAt = (harm, tile) => harm.get(key(tile.x, tile.y)) || 0;

// The blood for the sorcerer's altars is Zhu Jun's: his men splash any altar
// they can reach this turn, if it would leave them a fifth of their troops
// (its paper soldiers fall with it, so they are no threat there), and march
// on the altars while any stand.
function altarPlan(state, unit, tiles, foes, danger) {
  for (const tile of tiles) {
    const index = (state.altars || []).findIndex(altar => !altar.broken && altar.x === tile.x && altar.y === tile.y);
    if (index < 0 || scorched(danger, tile)) continue;
    const rest = { ...state, units: state.units.filter(other => other.bound !== index) };
    if (harmAt(harmMap(rest, unit), tile) > unit.hp - unit.stats.maxHp * PRESS_KEEP) continue;
    const left = foes.filter(foe => foe.bound !== index);
    return bestAttack(rest, unit, [tile], left, danger) || { to: { x: tile.x, y: tile.y }, act: null };
  }
  return null;
}
// Where an ally would keep `keep` of its troops even if the foes in reach struck it.
const KEEP = 0.4;
const PRESS_KEEP = 0.2;
const safeTiles = (unit, tiles, harm, keep = KEEP) => tiles.filter(tile => harmAt(harm, tile) <= unit.hp - unit.stats.maxHp * keep);
const safest = (tiles, harm) => {
  const least = Math.min(...tiles.map(tile => harmAt(harm, tile)));
  return tiles.filter(tile => harmAt(harm, tile) <= least);
};

// Closes in on the nearest of `goals` (foes, or altars), around the enemy's kill zones.
function advance(state, unit, tiles, goals, harm, danger, keep = KEEP) {
  const field = distanceField(state.map, unit.move, goals);
  const wary = unit.hp < unit.stats.maxHp * 0.8;
  let best = null;
  for (const tile of tiles) {
    const d = field[tile.y][tile.x];
    const hurt = harmAt(harm, tile);
    const score = -(Number.isFinite(d) ? d : 99) - (hurt > unit.hp - unit.stats.maxHp * keep ? 20 : 0)
      - (wary ? hurt / unit.stats.maxHp * 20 : 0) - scorched(danger, tile);
    if (!best || score > best.score) best = { score, tile };
  }
  return { to: { x: best.tile.x, y: best.tile.y }, act: null };
}

const isExit = (exits, tile) => exits.some(exit => exit.x === tile.x && exit.y === tile.y);

// Villagers never wade into a flood: it would sweep them away. Caught by the
// water, they stay up on a roof, and they keep off the ground the water takes
// when it next rises (`rising`, a set of tile keys).
const DROWN = 60;
const drowning = (state, unit, tile, rising) => (CLASSES[unit.cls].kind !== 'civ' ? 0
  : terrainAt(state.map, tile.x, tile.y).wet ? DROWN : rising?.has(key(tile.x, tile.y)) ? DROWN / 2 : 0);

function escortPlan(state, unit, tiles, foes, exits, danger, rising) {
  const dry = tiles.filter(tile => !drowning(state, unit, tile));
  const out = dry.filter(tile => isExit(exits, tile)).sort((a, b) => (a.steps || 0) - (b.steps || 0))[0];
  if (out) return { to: { x: out.x, y: out.y }, act: { type: 'evacuate' } };
  const field = distanceField(state.map, unit.move, exits);
  const threat = threatMap(state, 'enemy');
  let best = null;
  for (const tile of tiles) {
    const d = field[tile.y][tile.x];
    const score = -(Number.isFinite(d) ? d : 99) - (threat.get(key(tile.x, tile.y)) || 0) * 4 - scorched(danger, tile) - drowning(state, unit, tile, rising);
    if (!best || score > best.score) best = { score, tile };
  }
  const to = { x: best.tile.x, y: best.tile.y };
  // A guest who can fight strikes whatever stands in the way, unless badly hurt.
  if (CLASSES[unit.cls].range[1] > 0 && unit.hp > unit.stats.maxHp * 0.45) {
    const strike = bestAttack(state, unit, [best.tile], foes, danger);
    if (strike) return strike;
  }
  return { to, act: null };
}

function signalPlan(state, unit, tiles, foes, signals, danger) {
  let spot = tiles.find(tile => signals.some(signal => signal.x === tile.x && signal.y === tile.y));
  if (!spot) {
    const field = distanceField(state.map, unit.move, signals);
    for (const tile of tiles) {
      const d = field[tile.y][tile.x];
      if (!spot || d < field[spot.y][spot.x]) spot = tile;
    }
  }
  return bestAttack(state, unit, [spot], foes, danger) || { to: { x: spot.x, y: spot.y }, act: null };
}

// Keeps beside its leader. Null when the leader has left the field.
function followPlan(state, unit, tiles, foes, harm, danger) {
  const leader = living(state).find(other => other.side === unit.side && other.id === unit.ai.who);
  if (!leader) return null;
  const near = safeTiles(unit, tiles.filter(tile => manhattan(tile, leader) <= 2), harm);
  const strike = near.length ? bestAttack(state, unit, near, foes, danger) : null;
  if (strike) return strike;
  let best = null;
  for (const tile of tiles) {
    const score = -manhattan(tile, leader) * 4 - harmAt(harm, tile) / unit.stats.maxHp * 10
      + terrainAt(state.map, tile.x, tile.y).def * 10 - scorched(danger, tile);
    if (!best || score > best.score) best = { score, tile };
  }
  return { to: { x: best.tile.x, y: best.tile.y }, act: null };
}

// Badly hurt: out of the enemy's reach if it can, else beside our own
// troops (Liu Bei's benevolence heals whoever stands next to him). Still in
// reach where it stops, it hits back at whatever it can.
function fallBack(state, unit, tiles, foes, harm, danger) {
  const ours = living(state).filter(other => other.side === unit.side && other.uid !== unit.uid && !other.ally);
  let best = null;
  for (const tile of tiles) {
    const terrain = terrainAt(state.map, tile.x, tile.y);
    const company = ours.length ? Math.min(...ours.map(other => manhattan(other, tile))) : 0;
    const score = -harmAt(harm, tile) / unit.stats.maxHp * 40 - company + terrain.def * 10 + (terrain.heal ? 8 : 0) - scorched(danger, tile);
    if (!best || score > best.score) best = { score, tile };
  }
  const cornered = harmAt(harm, best.tile) > 0 && bestAttack(state, unit, [best.tile], foes, danger);
  return cornered || { to: { x: best.tile.x, y: best.tile.y }, act: null };
}
