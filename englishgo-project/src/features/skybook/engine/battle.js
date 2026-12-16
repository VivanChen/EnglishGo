// The battle state machine. Every action takes a state and returns a new
// one (the input is never changed) with `fx` listing what happened, in
// order, for the screen to animate. Scenario scripts (events, objectives)
// live in data/scenarios.js and are looked up by the battle's id.
import { CLASSES, MOUNTS, TERRAIN } from '../data/classes.js';
import { SCENARIOS } from '../data/scenarios.js';
import { EQUIPS, ITEMS, SPELLS } from '../data/spells.js';
import { MOMENTUM, MOMENTUM_MAX, TACTIC_LEVELS, tacticFor, tacticOf } from '../data/tactics.js';
import { UNITS } from '../data/units.js';
import { heroStageForBattle } from '../data/progression.js';
import { GEAR } from '../data/gear.js';
import { weaponsForBattle } from '../data/weapons.js';
import { issuedKit, kitFor, trainGear } from './gear.js';
import { collectTreasures } from './treasures.js';
import { burnable, firesArrows, spreadTargets } from './fire.js';
import { COMMAND_REACH, DIFFICULTY, FLOOD, FURY_MAX, MAX_LEVEL, SEAL, SUPPORT, WORD_EXP, addExp, battleStats, enemyLevel, canCast, canCounter, disguised, effective, expFor, flankers, inRange, rollDamage, skybookGuards, spellAmount, supporters, thunderDamage, thunderSplash, weaponOf, wet } from './combat.js';
import { escapeField, planAlly, planTurn, threatMap } from './ai.js';
import { freeTileNear, key, living, manhattan, parseMap, pathTo, reachable, terrainAt, terrainKey, tilesWithin, unitAt } from './grid.js';

const extraScenarios = {};
export function registerScenario(scenario) { extraScenarios[scenario.id] = scenario; }
export const scenarioOf = state => extraScenarios[state.id] || SCENARIOS[state.id];

const clone = value => (typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value)));
const byUid = (state, uid) => state.units.find(unit => unit.uid === uid);
export const findUnit = (state, idOrTag) => state.units.find(unit => unit.id === idOrTag || unit.tag === idOrTag) || null;
// Our own troops, who take the player's orders. Allies (unit.ally) fight on
// our side but act on their own in the ally phase (see allyStep).
export const commandable = unit => Boolean(unit && unit.side === 'player' && !unit.ally);

// `weapons` lists the named weapons forged so far (data/weapons.js);
// `armory` is the army's gear (engine/gear.js), which the roster hands out.
// `campaign` is how the earlier battles went (save.flags): a scenario's events
// may read it as `state.campaign` (a swift win at Xuyi brings help sooner).
export function createBattle(scenario, {
  roster = {}, difficulty = 'normal', items = {}, treasures = [], seed = 1, marks = {},
  heroStage = heroStageForBattle(scenario.id), weapons = weaponsForBattle(scenario.id), armory = {}, campaign = {},
} = {}) {
  if (!SCENARIOS[scenario.id]) registerScenario(scenario);
  const state = {
    id: scenario.id, turn: 1, phase: 'player', rng: seed >>> 0, difficulty,
    map: parseMap(scenario.map),
    units: [], items: { ...items }, treasures: collectTreasures(treasures, Object.values(roster).map(unit => unit.equip)),
    flags: {}, fired: [], fx: [], words: [], duels: [], queue: [],
    outcome: null, reason: '', bonus: [], undo: DIFFICULTY[difficulty]?.undo ?? 3, marks: { ...marks }, loot: [],
    stats: {
      retreated: [], defeated: 0, plundered: 0, duelsWon: 0, recruited: 0, refugeesDown: 0, evacuated: [], civiliansDown: 0, lured: 0,
      struckEarly: false, alliesBurned: 0, altarsDown: null, mvp: {}, fled: [], cornered: 0, tactics: 0, turned: [], supports: 0,
    },
    treasure: scenario.treasure ? { ...scenario.treasure, found: false } : null,
    // `tiles` maps each blazing tile to how many ticks it has left and who lit it;
    // `caught` lists the enemies the fire has reached.
    fire: scenario.fire ? { wind: null, tiles: {}, caught: [], lit: false } : null,
    // A sorcerer's altars, in the order the scenario lists them.
    altars: scenario.sorcery ? scenario.sorcery.altars.map(spot => ({ x: spot.x, y: spot.y, broken: false })) : null,
    // The gap left open for fleeing rebels (ai type 'flee'): they leave the field there.
    escape: scenario.escape ? scenario.escape.map(spot => ({ x: spot.x, y: spot.y })) : null,
    // A formation that shields the enemy inside its ring (scenario.lock) until it is broken.
    lock: scenario.lock ? { rect: [...scenario.lock.rect], broken: false } : null,
    // A river held back by a dike (scenario.flood): `open` is the turn it broke,
    // `by` who broke it (null when the order came from outside), `raised` the
    // turn the water last rose.
    flood: scenario.flood ? { level: 0, max: scenario.flood.max || 3, open: null, by: null, raised: 0 } : null,
    // Lü Bu's men leave the townsfolk alone (scenario.spareCivilians).
    ...(scenario.spareCivilians ? { spareCivilians: true } : {}),
    // We come under the enemy's own banners (scenario.ruse): `lured` is the turn
    // the officer we drew out came out, `revealed` how the ruse came out
    // ('struck' or 'seen'), `at` the turn it did. See unmask.
    ruse: scenario.ruse ? { lured: null, revealed: null, at: null } : null,
    campaign: { ...campaign },
    nextUid: 1,
  };
  // Our own troops carry the gear the roster gives them; guests their own.
  const armed = entry => {
    const merged = { ...entry, side: 'player', ...(roster[entry.id] || {}) };
    if (scenario.allies?.[entry.id]) return { ...merged, weapon: null, armor: null };
    // A guest brings his own gear (issuedKit) rather than drawing on our armory.
    if (scenario.guests?.includes(entry.id)) return { ...merged, weapon: null, armor: null };
    return { ...merged, ...kitFor(entry.id, { entry: roster[entry.id], armory, forged: weapons, lv: deployLevel(merged) }) };
  };
  for (const deploy of scenario.deploy) addUnit(state, { ...armed(deploy), heroStage: deploy.id === 'hero' ? heroStage : 0 });
  if (state.ruse) for (const unit of state.units.filter(other => other.side === 'player')) unit.buffs.push({ type: 'disguise', turns: 999 });
  // Whoever the enemy is under orders to take unharmed (scenario.spare).
  for (const unit of state.units.filter(other => other.side === 'player' && scenario.spare?.includes(other.id))) unit.buffs.push({ type: 'spared', turns: 999 });
  // Officers an event brings in later carry their saved level, equipment and
  // weapon just like those deployed at the start.
  state.reserve = Object.fromEntries((scenario.reserve || []).map(entry => [entry.id, armed(entry)]));
  for (const enemy of scenario.enemies) if (allowed(enemy, difficulty)) addUnit(state, { ...enemy, side: 'enemy' });
  runEvents(state, { start: true });
  runEvents(state, { turn: 1, phase: 'player' });
  state.fx.unshift({ type: 'phase', phase: 'player', turn: 1 });
  return state;
}

const allowed = (entry, difficulty) => (!entry.hardOnly || difficulty === 'hard') && (!entry.notEasy || difficulty !== 'easy');

export const charmsFor = difficulty => DIFFICULTY[difficulty]?.charms ?? 3;

// A deployed unit's level: what it reached so far (its saved level, else the
// scenario's), never below the scenario's floor, plus the levels the weeks
// of drilling before this battle add on top.
function deployLevel(entry) {
  const template = UNITS[entry.id];
  const reached = Math.max(entry.lv ?? template.lv ?? 1, entry.minLv || 0);
  return Math.min(MAX_LEVEL, reached + (entry.drill || 0));
}

// Who the drilling raises before a battle, for the briefing to show.
export function drillGains(scenario, roster = {}) {
  return scenario.deploy.filter(entry => entry.drill).map(entry => {
    const merged = { ...entry, ...(roster[entry.id] || {}) };
    const from = Math.max(merged.lv ?? UNITS[entry.id].lv ?? 1, entry.minLv || 0);
    return { id: entry.id, from, to: deployLevel(merged) };
  }).filter(gain => gain.to > gain.from);
}

// A scenario's `allies` maps a unit id to how that ally behaves (see planAlly
// in ai.js); every unit of ours with that id in that battle is an ally.
function addUnit(state, entry) {
  const template = UNITS[entry.id];
  if (!template) throw new Error(`Unknown unit ${entry.id}`);
  const cls = CLASSES[template.cls];
  const ally = entry.side === 'player' ? scenarioOf(state)?.allies?.[entry.id] || null : null;
  // The difficulty raises or lowers every enemy's level.
  const lv = entry.side === 'enemy' ? enemyLevel(deployLevel(entry), state.difficulty) : deployLevel(entry);
  const heroStage = entry.heroStage || 0;
  const stats = battleStats(entry.id, lv, entry.side, state.difficulty, heroStage);
  // Gear handed out by the roster, else what the computer's units are issued.
  const issued = issuedKit(entry.id, lv, entry.side === 'enemy');
  const gear = slot => (entry[slot]?.item ? { ...entry[slot] } : issued[slot]);
  const spot = unitAt(state, entry.x, entry.y) ? freeTileNear(state, entry.x, entry.y, template.move || cls.move) : { x: entry.x, y: entry.y };
  const unit = {
    uid: `u${state.nextUid++}`, id: entry.id, tag: entry.tag || entry.id, side: entry.side,
    // `mount` puts an officer on a horse of note (data/classes.js MOUNTS): the Red
    // Hare, which Cao Cao gave Guan Yu, or the Dilu, which leaps a stream.
    cls: template.cls, move: entry.mount ? MOUNTS[entry.mount]?.move || 'hare' : template.move || cls.move, trait: template.trait || null, heroStage,
    ...(entry.mount ? { mount: entry.mount } : {}),
    name: template.name, title: template.title || cls.name, lv, exp: entry.exp || 0,
    // `wounded` starts a unit with that share of its troops (a routed general).
    stats, hp: entry.wounded ? Math.max(1, Math.round(stats.maxHp * entry.wounded)) : stats.maxHp, sp: stats.maxSp, x: spot.x, y: spot.y,
    ...(entry.ward ? { ward: true } : {}), ...(entry.bound != null ? { bound: entry.bound } : {}),
    // An officer who may yet change sides: our allies leave him for us to talk round.
    ...(entry.side === 'enemy' && scenarioOf(state)?.turncoats?.[entry.id] ? { turncoat: true } : {}),
    moved: false, acted: false, moveDist: 0, from: null,
    ai: entry.side === 'enemy' || ally ? { type: 'charge', ...(ally || {}), ...(entry.ai || {}), post: { x: spot.x, y: spot.y } } : null,
    ...(ally ? { ally: true } : {}),
    // A guest (scenario.guests) takes our orders for this battle only.
    ...(entry.side === 'player' && !ally && scenarioOf(state)?.guests?.includes(entry.id) ? { guest: true } : {}),
    // A scenario can start a unit with buffs (Zhang Fei, drunk at Xuzhou).
    buffs: (entry.buffs || []).map(buff => ({ ...buff })), equip: entry.equip || null, weapon: gear('weapon'), armor: gear('armor'), general: Boolean(template.general), boss: Boolean(template.boss), out: false,
    ...(cls.magic ? { charms: charmsFor(state.difficulty), maxCharms: charmsFor(state.difficulty) } : {}),
    // A scenario can start an officer's gauge fuller (Zhang Fei, roused at Anxi).
    ...(entry.side === 'player' && !ally && tacticOf(entry) ? { momentum: Math.min(MOMENTUM_MAX, entry.momentum ?? MOMENTUM.start) } : {}),
  };
  state.units.push(unit);
  return unit;
}

// ─── Events ────────────────────────────────────────────────────────────────

function matches(state, when, trigger) {
  if (when.start) return Boolean(trigger.start);
  if (when.turn != null) return trigger.turn === when.turn && trigger.phase === (when.phase || 'player');
  if (when.defeated) return trigger.defeated === when.defeated;
  if (when.hpBelow) {
    if (!trigger.damaged) return false;
    const [tag, share] = when.hpBelow;
    const unit = findUnit(state, tag);
    return Boolean(unit && !unit.out && unit.hp < unit.stats.maxHp * share);
  }
  // A unit standing in a stretch of the map: ours once one of ours has acted,
  // the enemy's (when.enter.side 'enemy') once one of theirs has marched.
  if (when.enter) {
    if (!(trigger.acted || (trigger.marched && when.enter.side === 'enemy'))) return false;
    const [x1, y1, x2, y2] = when.enter.rect;
    return living(state).some(unit => unit.side === (when.enter.side || 'player') && (!when.enter.who || [].concat(when.enter.who).includes(unit.id))
      && unit.x >= x1 && unit.x <= x2 && unit.y >= y1 && unit.y <= y2);
  }
  // Two units standing side by side once one of ours has acted.
  if (when.adjacent) {
    if (!trigger.acted) return false;
    const [a, b] = when.adjacent.map(id => findUnit(state, id));
    return Boolean(a && b && !a.out && !b.out && manhattan(a, b) === 1);
  }
  if (when.plundered) return Boolean(trigger.plundered);
  if (when.recruited) return Boolean(trigger.recruited);
  if (when.evacuated) return when.evacuated === true ? Boolean(trigger.evacuated) : trigger.evacuated === when.evacuated;
  if (when.fled) return when.fled === true ? Boolean(trigger.fled) : trigger.fled === when.fled;
  if (when.cornered) return Boolean(trigger.cornered);
  if (when.flag) return trigger.flag === when.flag;
  if (when.ignited) return Boolean(trigger.ignited);
  if (when.broken != null) return trigger.broken === when.broken;
  if (when.barred) return Boolean(trigger.barred);
  if (when.sobered) return trigger.sobered === when.sobered;
  if (when.flooded) return Boolean(trigger.flooded);
  if (when.turned) return when.turned === true ? Boolean(trigger.turned) : trigger.turned === when.turned;
  if (when.revealed) return when.revealed === true ? Boolean(trigger.revealed) : trigger.revealed === when.revealed;
  return false;
}

function runEvents(state, trigger) {
  const scenario = scenarioOf(state);
  for (const event of scenario.events || []) {
    if (state.outcome || state.fired.includes(event.id)) continue;
    if (!matches(state, event.when, trigger)) continue;
    if (event.if && !event.if(state)) continue;
    state.fired.push(event.id);
    for (const step of event.do) applyStep(state, step);
  }
}

function applyStep(state, step) {
  if (step.say) state.fx.push({ type: 'say', lines: step.say });
  if (step.tip) state.fx.push({ type: 'tip', text: step.tip });
  if (step.spawn) {
    const uids = [];
    for (const entry of step.spawn) {
      if (!allowed(entry, state.difficulty)) continue;
      const reserve = entry.side === 'player' ? state.reserve?.[entry.id] : null;
      const unit = addUnit(state, reserve ? { ...reserve, ...entry } : entry);
      if (entry.side === 'enemy' && state.phase === 'enemy') unit.acted = true; // arrives, acts next turn
      uids.push(unit.uid);
    }
    if (uids.length) state.fx.push({ type: 'spawn', uids });
  }
  if (step.surrender) {
    const uids = [];
    for (const unit of living(state).filter(u => CLASSES[u.cls].trait === 'surrender' && (step.surrender === true || u.tag === step.surrender))) {
      unit.out = true;
      unit.surrendered = true;
      state.stats.recruited += 1;
      uids.push(unit.uid);
    }
    if (uids.length) state.fx.push({ type: 'surrender', uids });
  }
  // Ambushed troops inside `rect` panic for `turns` of their own phases.
  if (step.panic) {
    const [x1, y1, x2, y2] = step.panic.rect;
    const caught = living(state).filter(unit => unit.side === 'enemy' && CLASSES[unit.cls].trait !== 'surrender'
      && unit.x >= x1 && unit.x <= x2 && unit.y >= y1 && unit.y <= y2);
    for (const unit of caught) unit.buffs = unit.buffs.filter(buff => buff.type !== 'panic').concat({ type: 'panic', turns: step.panic.turns || 2 });
    state.stats.lured += caught.length;
    if (caught.length) state.fx.push({ type: 'panic', uids: caught.map(unit => unit.uid) });
  }
  if (step.wake) {
    for (const unit of state.units.filter(u => step.wake === true || u.tag === step.wake || u.id === step.wake)) if (unit.ai) unit.ai.awake = true;
  }
  if (step.wind && state.fire) {
    state.fire.wind = scenarioOf(state).fire.wind;
    state.fx.push({ type: 'wind', wind: state.fire.wind });
  }
  // Throws barred gates open: each listed tile becomes an open gate.
  if (step.open) {
    const opened = step.open.filter(spot => state.map.tiles[spot.y]?.[spot.x] === 'shut');
    for (const spot of opened) state.map.tiles[spot.y][spot.x] = 'gate';
    if (opened.length) state.fx.push({ type: 'open', tiles: opened.map(({ x, y }) => ({ x, y })) });
  }
  // A cold arrow from `by` at `at`, taking `share` of its troops but never the last of them.
  if (step.shot) {
    const by = living(state).find(unit => unit.id === step.shot.by || unit.tag === step.shot.by);
    const at = living(state).find(unit => unit.id === step.shot.at || unit.tag === step.shot.at);
    if (by && at) {
      const dmg = Math.max(0, Math.min(at.hp - 1, Math.round(at.stats.maxHp * (step.shot.share || 0.3))));
      at.hp -= dmg;
      state.fx.push({ type: 'shot', uid: by.uid, target: at.uid, dmg });
    }
  }
  // Puts a buff on whoever `who` names: { buff: { who, type, amount, turns } }.
  if (step.buff) {
    const { who, ...buff } = step.buff;
    for (const unit of living(state).filter(other => other.id === who || other.tag === who)) {
      unit.buffs = unit.buffs.filter(other => other.type !== buff.type).concat({ ...buff });
      state.fx.push({ type: 'buff', uid: unit.uid, buff: { ...buff } });
    }
  }
  // Changes how a unit fights: { order: { who, ai } } is laid over its ai.
  if (step.order) {
    for (const unit of living(state).filter(other => other.id === step.order.who || other.tag === step.order.who)) {
      unit.ai = { ...(unit.ai || {}), ...step.order.ai };
    }
  }
  // Takes Lü Bu's Red Hare away: he fights on foot, slower.
  if (step.unhorse) {
    for (const unit of living(state).filter(other => other.id === step.unhorse)) {
      unit.move = 'foot';
      unit.buffs = unit.buffs.filter(buff => buff.type !== 'unhorsed').concat({ type: 'unhorsed', turns: 999 });
      state.fx.push({ type: 'unhorse', uid: unit.uid });
    }
  }
  // Officers who pull their men out of the fight and leave the field.
  if (step.withdraw) {
    for (const unit of living(state).filter(other => other.id === step.withdraw || other.tag === step.withdraw)) {
      unit.out = true;
      unit.withdrew = true;
      unit.buffs = [];
      state.fx.push({ type: 'flee', uid: unit.uid, text: '收兵' });
    }
  }
  // Swings open gates shut again, wherever nobody stands in the gateway
  // (`closeText`: what the banner says, if not that the enemy is shut out).
  if (step.close) {
    const closed = step.close.filter(spot => state.map.tiles[spot.y]?.[spot.x] === 'gate' && !unitAt(state, spot.x, spot.y));
    for (const spot of closed) state.map.tiles[spot.y][spot.x] = 'shut';
    if (closed.length) state.fx.push({ type: 'close', tiles: closed.map(({ x, y }) => ({ x, y })), ...(step.closeText ? { sub: step.closeText } : {}) });
  }
  // The officer a ruse was meant to draw out has come out (scenario.ruse).
  if (step.lure && state.ruse && state.ruse.lured == null) state.ruse.lured = state.turn;
  // The order to break the dike, when nobody of ours has done it yet.
  if (step.flood) openDam(state, null);
  // Sets the given spots alight (scenario.fire), as a fire arrow would, but
  // never under one of our own.
  if (step.ignite) ignite(state, step.ignite.filter(spot => unitAt(state, spot.x, spot.y)?.side !== 'player'));
  // Breaks the formation (scenario.lock): its ring shields nobody now.
  if (step.unlock && state.lock) state.lock.broken = true;
  if (step.flag) { state.flags[step.flag] = true; runEvents(state, { flag: step.flag }); }
  if (step.win) setOutcome(state, 'victory', step.win === true ? '' : step.win);
  if (step.lose) setOutcome(state, 'defeat', step.lose === true ? '' : step.lose);
}

function setOutcome(state, outcome, reason = '') {
  if (state.outcome) return;
  state.outcome = outcome;
  state.reason = reason;
  if (outcome === 'victory') {
    const scenario = scenarioOf(state);
    state.bonus = (scenario.bonus || []).map(goal => ({ id: goal.id, text: goal.text, done: Boolean(goal.check(state)) }));
  }
  state.fx.push({ type: 'outcome', outcome, reason });
}

function checkOutcome(state) {
  if (state.outcome) return;
  const scenario = scenarioOf(state);
  // A guest led to safety (unit.safe) has left the field without falling.
  const lost = (scenario.lose || []).map(id => findUnit(state, id)).find(unit => unit?.out && !unit.safe);
  if (lost) return setOutcome(state, 'defeat', `${displayName(lost)}撤退了`);
  const { win } = scenario;
  if (win.defeat) {
    const targets = state.units.filter(unit => unit.tag === win.defeat || unit.id === win.defeat);
    const gone = targets.find(unit => unit.fled);
    if (gone) return setOutcome(state, 'defeat', `${displayName(gone)}逃走了`);
    if (targets.length && targets.every(unit => unit.out)) return setOutcome(state, 'victory', win.text || '');
  }
  if (win.rout && state.units.filter(unit => unit.side === 'enemy').every(unit => unit.out)) setOutcome(state, 'victory', win.text || '');
}

const displayName = unit => (unit.id === 'hero' ? '軍師' : unit.name);

// ─── Shared resolution ─────────────────────────────────────────────────────

function knockOut(state, unit, by) {
  unit.out = true;
  unit.hp = 0;
  const scenario = scenarioOf(state);
  state.fx.push({ type: 'retreat', uid: unit.uid, line: scenario.retreatLines?.[unit.id] || null });
  if (unit.side === 'enemy') seize(state, unit);
  const trait = CLASSES[unit.cls].trait;
  if (trait === 'evacuate') state.stats.civiliansDown += 1;
  // Named allies fight under their own banners: their fall is no mark against us.
  else if (unit.side === 'player') { if (!unit.ally || UNITS[unit.id]?.generic) state.stats.retreated.push(unit.id); }
  else if (trait === 'surrender') state.stats.refugeesDown += 1;
  else state.stats.defeated += 1;
  if (by?.side === 'player') state.stats.mvp[by.id] = (state.stats.mvp[by.id] || 0) + (unit.boss ? 5 : unit.general ? 3 : 1);
  // Who brought each officer down, for goals like "Zhang Fei takes the inspector himself".
  if (by && (unit.general || unit.boss)) (state.stats.downedBy ||= {})[unit.id] = by.id;
  // Cao Cao's ambition feeds on his own men's fall.
  for (const lord of living(state)) {
    if (lord.trait !== 'fury' || lord.side !== unit.side || (lord.fury || 0) >= FURY_MAX || manhattan(lord, unit) > COMMAND_REACH) continue;
    lord.fury = (lord.fury || 0) + 1;
    state.fx.push({ type: 'fury', uid: lord.uid, stacks: lord.fury });
  }
  runEvents(state, { defeated: unit.tag });
  if (unit.tag !== unit.id) runEvents(state, { defeated: unit.id });
  checkOutcome(state);
}

// A beaten rebel officer leaves his prize weapon or armour behind (GEAR.from).
function seize(state, unit) {
  for (const slot of ['weapon', 'armor']) {
    const gear = unit[slot];
    if (!GEAR[gear?.item]?.from) continue;
    const uid = `${state.id}:${gear.item}`;
    if ((state.loot ||= []).some(other => other.uid === uid)) continue;
    state.loot.push({ uid, item: gear.item, lv: 1, exp: 0 });
    state.fx.push({ type: 'loot', uid: unit.uid, item: gear.item });
  }
}

// Gear learns from use: our weapons with each blow and spell, our armour with
// each blow taken. Guests' and rebels' gear stays as it was issued.
function useGear(state, unit, slot, amount) {
  if (!commandable(unit)) return;
  for (const lv of trainGear(unit, slot, amount)) state.fx.push({ type: 'gearup', uid: unit.uid, slot, item: unit[slot].item, lv });
}

// A fleeing rebel slips out through the gap and leaves the field.
function escape(state, unit) {
  unit.out = true;
  unit.fled = true;
  unit.buffs = [];
  state.stats.fled.push(unit.id);
  state.fx.push({ type: 'flee', uid: unit.uid });
  runEvents(state, { fled: unit.tag });
  if (unit.tag !== unit.id) runEvents(state, { fled: unit.id });
  checkOutcome(state);
}

// How a fleeing rebel feels this turn: running (panic) or cornered (desperate).
function setMood(unit, mood) {
  if (!mood) return;
  unit.buffs = unit.buffs.filter(buff => buff.type !== 'panic' && buff.type !== 'desperate');
  if (mood === 'desperate') unit.buffs.push({ type: 'desperate', turns: 1 });
  else if (CLASSES[unit.cls].trait !== 'surrender') unit.buffs.push({ type: 'panic', turns: 1 });
}

// Allies fight under their own banners and learn nothing that stays with us.
function giveExp(state, unit, amount) {
  if (!commandable(unit) || unit.out || amount <= 0) return;
  const ups = addExp(unit, amount);
  state.fx.push({ type: 'exp', uid: unit.uid, amount: Math.round(amount) });
  for (const up of ups) {
    const tactic = TACTIC_LEVELS.includes(up.lv) ? tacticFor(unit) : null;
    state.fx.push({ type: 'levelup', uid: unit.uid, ...up, ...(tactic ? { tactic: tactic.notes.at(-1), tacticName: tactic.name } : {}) });
  }
}

// ─── Momentum and tactics ─────────────────────────────────────────────────

// Only officers with a signature tactic keep a Momentum gauge.
function gainMomentum(state, unit, amount) {
  if (!unit || unit.out || unit.momentum == null || amount <= 0 || unit.momentum >= MOMENTUM_MAX) return;
  unit.momentum = Math.min(MOMENTUM_MAX, unit.momentum + amount);
  if (unit.momentum >= MOMENTUM_MAX) state.fx.push({ type: 'primed', uid: unit.uid });
}

export const tacticReady = unit => Boolean(unit && unit.momentum != null && unit.momentum >= MOMENTUM_MAX && tacticOf(unit));

// The units a tactic would reach from where `unit` stands: whom it strikes,
// shakes or shields, or (inspire) whom the player may pick.
export function tacticTargets(state, unit) {
  const tactic = tacticFor(unit);
  if (!tactic || unit.out) return [];
  const { kind, radius } = tactic;
  const near = other => other.uid !== unit.uid && manhattan(other, unit) <= radius;
  if (kind === 'sweep' || kind === 'roar') return living(state).filter(other => other.side !== unit.side && near(other) && CLASSES[other.cls].trait !== 'surrender');
  if (kind === 'inspire') return living(state).filter(other => commandable(other) && near(other) && other.acted);
  if (kind === 'ward') return living(state).filter(other => other.side === unit.side && (other.uid === unit.uid || near(other)) && CLASSES[other.cls].kind !== 'civ');
  return [];
}

// Puts a shield on `unit` unless it already has a stronger one.
function shieldUnit(unit, amount, turns) {
  const current = unit.buffs.find(buff => buff.type === 'shield');
  if (current && current.amount >= amount && current.turns >= turns) return;
  unit.buffs = unit.buffs.filter(buff => buff.type !== 'shield')
    .concat({ type: 'shield', amount: Math.max(amount, current?.amount || 0), turns: Math.max(turns, current?.turns || 0) });
}

// Spends a full gauge on the unit's tactic. `targetUid` picks whom an inspire
// reaches; the other tactics take everyone in reach.
export function useTactic(input, uid, targetUid = null) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid);
  const id = tacticOf(unit);
  if (!canAct(state, unit) || !tacticReady(unit)) return input;
  const tactic = tacticFor(unit);
  const targets = tacticTargets(state, unit);
  const picked = tactic.kind === 'inspire' ? targets.filter(other => other.uid === targetUid) : targets;
  if (!picked.length) return input;
  unit.momentum = 0;
  state.stats.tactics = (state.stats.tactics || 0) + 1;
  state.fx.push({ type: 'tactic', uid, tactic: id, grade: tactic.grade, targets: picked.map(other => other.uid) });
  if (tactic.kind === 'roar') unmask(state, 'struck');
  if (tactic.kind === 'sweep') {
    for (const foe of picked) {
      if (state.outcome || unit.out) break;
      if (!foe.out) strike(state, unit, foe, { sweep: tactic.power });
    }
  } else if (tactic.kind === 'roar') {
    for (const foe of picked) {
      foe.buffs = foe.buffs.filter(buff => buff.type !== 'panic' && buff.type !== 'taunt')
        .concat({ type: 'panic', turns: 2, ...(tactic.panic ? { amount: tactic.panic } : {}) }, { type: 'taunt', by: unit.uid, turns: 2 });
    }
    if (tactic.guard) shieldUnit(unit, tactic.guard, 1);
    state.fx.push({ type: 'roar', uid, uids: picked.map(foe => foe.uid), panic: tactic.panic || null, guard: tactic.guard || 0 });
    giveExp(state, unit, 10 + 5 * picked.length);
  } else if (tactic.kind === 'inspire') {
    const ally = picked[0];
    Object.assign(ally, { acted: false, moved: false, from: null, moveDist: 0 });
    const healed = tactic.heal ? Math.min(ally.stats.maxHp - ally.hp, Math.round(ally.stats.maxHp * tactic.heal)) : 0;
    ally.hp += healed;
    if (tactic.rally) ally.buffs = ally.buffs.filter(buff => buff.type !== 'rally').concat({ type: 'rally', amount: tactic.rally, turns: 1 });
    state.fx.push({ type: 'inspire', uid, target: ally.uid, healed, rally: tactic.rally || 0 });
    giveExp(state, unit, 15);
  } else if (tactic.kind === 'ward') {
    for (const ally of picked) shieldUnit(ally, tactic.cut, tactic.turns);
    state.fx.push({ type: 'ward', uid, uids: picked.map(ally => ally.uid), cut: tactic.cut, turns: tactic.turns });
    giveExp(state, unit, 8 + 4 * picked.length);
  }
  if (!state.outcome && !unit.out) finishAction(state, unit);
  return state;
}

// `follow` is the share of a weapon's second blow (see WEAPONS.follow);
// `sweep` is the share each foe takes from a sweeping tactic.
// `support` is the share of a sworn brother's blow (see combat.js SUPPORT).
function strike(state, attacker, defender, { counter = false, follow = 0, sweep = 0, support = 0 } = {}) {
  if (!counter && attacker.side === 'player' && defender.side === 'enemy') unmask(state, 'struck');
  const flank = counter ? 0 : flankers(state, attacker, defender);
  const { dmg, crit } = rollDamage(state, attacker, defender, { counter, scale: follow || sweep || support || 1 });
  if (CLASSES[attacker.cls].magic && !counter && attacker.charms > 0) attacker.charms -= 1;
  let dealt = Math.min(defender.hp, dmg);
  // Our soldiers pull their blows when a starving refugee swings at them.
  const spared = counter && attacker.side === 'player' && CLASSES[defender.cls].trait === 'surrender' && dealt >= defender.hp;
  const guarded = !spared && dealt >= defender.hp && skybookGuards(defender);
  if (spared || guarded) dealt = Math.max(0, defender.hp - 1);
  if (guarded) defender.guardUsed = true;
  defender.hp -= dealt;
  state.fx.push({
    type: 'hit', uid: attacker.uid, target: defender.uid, dmg: spared || guarded ? dealt : dmg, crit, counter,
    ...(follow ? { follow: true } : {}), ...(sweep ? { sweep: true } : {}), ...(support ? { support: true } : {}),
    ...(spared ? { spared: true } : {}), ...(flank ? { flank } : {}),
  });
  if (guarded) state.fx.push({ type: 'guard', uid: defender.uid });
  const killed = defender.hp <= 0;
  useGear(state, attacker, 'weapon', killed ? 3 : 1);
  useGear(state, defender, 'armor', 1);
  // A follow-up blow earns only what finishing the foe adds.
  const exp = follow ? (killed ? expFor(attacker, defender, true) - expFor(attacker, defender, false) : 0)
    : expFor(attacker, defender, killed) * (counter || support ? 0.5 : 1);
  giveExp(state, attacker, exp);
  if (!counter && !follow && !sweep && !support) gainMomentum(state, attacker, MOMENTUM.strike);
  if (killed && !counter) gainMomentum(state, attacker, MOMENTUM.kill);
  if (!killed && dealt > 0) gainMomentum(state, defender, MOMENTUM.struck);
  if (killed) knockOut(state, defender, attacker);
  else runEvents(state, { damaged: true });
  return killed;
}

function resolveAttack(state, attacker, defender) {
  const spot = { x: defender.x, y: defender.y };
  let killed = strike(state, attacker, defender);
  const follow = weaponOf(attacker)?.follow;
  if (follow && !killed && !state.outcome && !attacker.out) killed = strike(state, attacker, defender, { follow });
  // The Peach Garden oath: Guan Yu and Zhang Fei beside the target join Liu Bei's blow.
  for (const brother of supporters(state, attacker, defender)) {
    if (killed || state.outcome || attacker.out) break;
    state.stats.supports = (state.stats.supports || 0) + 1;
    killed = strike(state, brother, defender, { support: SUPPORT });
  }
  if (firesArrows(state, scenarioOf(state), attacker) && !state.outcome) kindle(state, spot, attacker, killed ? null : defender);
  if (!killed && !state.outcome && !attacker.out && canCounter(state, defender, attacker)) strike(state, defender, attacker, { counter: true });
}

// ─── Fire ──────────────────────────────────────────────────────────────────

// Sets `spots` ablaze; each spot may name who lit it in `by`.
function ignite(state, spots, by = null) {
  const fire = state.fire;
  if (!fire) return [];
  const lit = spots.filter((spot, i) => burnable(state.map, spot.x, spot.y)
    && spots.findIndex(other => other.x === spot.x && other.y === spot.y) === i);
  if (!lit.length) return [];
  const turns = scenarioOf(state).fire.burn || 2;
  for (const spot of lit) {
    state.map.tiles[spot.y][spot.x] = 'blaze';
    fire.tiles[key(spot.x, spot.y)] = { turns, by: spot.by ?? by };
  }
  state.fx.push({ type: 'ignite', tiles: lit.map(({ x, y }) => ({ x, y })) });
  if (!fire.lit) {
    fire.lit = true;
    runEvents(state, { ignited: true });
  }
  return lit;
}

const panics = unit => unit.side === 'enemy' && CLASSES[unit.cls].trait !== 'surrender';

function catchFire(state, unit, turns) {
  if (!panics(unit)) return;
  unit.buffs = unit.buffs.filter(buff => buff.type !== 'panic').concat({ type: 'panic', turns });
  if (!state.fire.caught.includes(unit.uid)) state.fire.caught.push(unit.uid);
}

// A fire arrow or a Fire spell sets the target's tile alight; whoever stands
// in it panics at once and burns when the fire next spreads.
function kindle(state, spot, by, target) {
  if (!state.fire?.wind || !ignite(state, [spot], by.uid).length) return;
  if (target && !target.out && panics(target)) {
    catchFire(state, target, 2);
    state.fx.push({ type: 'burn', uid: target.uid, dmg: 0, panic: true });
  }
}

// Flames scorch a share of the troops. Fire can finish off a rebel but only
// leaves our own units at 1, and the fireproof cloth keeps its bearer unhurt.
function burnUnit(state, unit, igniter) {
  if (EQUIPS[unit.equip]?.fireproof) {
    state.fx.push({ type: 'burn', uid: unit.uid, dmg: 0, fireproof: true });
    return;
  }
  const share = scenarioOf(state).fire.damage ?? 0.2;
  let dmg = Math.min(unit.hp, Math.max(1, Math.round(unit.stats.maxHp * share)));
  if (unit.side === 'player') {
    dmg = Math.min(dmg, unit.hp - 1);
    state.stats.alliesBurned += 1;
  }
  unit.hp -= dmg;
  catchFire(state, unit, 1);
  state.fx.push({ type: 'burn', uid: unit.uid, dmg, panic: panics(unit) });
  if (unit.hp > 0) { runEvents(state, { damaged: true }); return; }
  const by = igniter && !igniter.out && igniter.side !== unit.side ? igniter : null;
  if (by) giveExp(state, by, expFor(by, unit, true) * 0.5);
  knockOut(state, unit, by);
}

// At the start of each enemy phase the fire spreads, old blazes burn out and
// everyone standing in the flames is burned.
function fireTick(state) {
  const fire = state.fire;
  if (!fire || !Object.keys(fire.tiles).length) return;
  const spread = spreadTargets(state);
  const out = [];
  for (const [spot, blaze] of Object.entries(fire.tiles)) {
    blaze.turns -= 1;
    if (blaze.turns > 0) continue;
    const [x, y] = spot.split(',').map(Number);
    state.map.tiles[y][x] = 'ashes';
    delete fire.tiles[spot];
    out.push({ x, y });
  }
  if (out.length) state.fx.push({ type: 'burnout', tiles: out });
  ignite(state, spread);
  for (const unit of living(state).filter(other => fire.tiles[key(other.x, other.y)])) {
    if (state.outcome) break;
    burnUnit(state, unit, byUid(state, fire.tiles[key(unit.x, unit.y)].by));
  }
}

// ─── Sorcery ───────────────────────────────────────────────────────────────

export const standingAltars = state => (state.altars || []).filter(altar => !altar.broken);

// One of ours ending a move on an altar splashes it with blood: it breaks,
// and the paper soldiers it conjured fall back into paper.
function breakAltar(state, unit) {
  const index = (state.altars || []).findIndex(altar => !altar.broken && altar.x === unit.x && altar.y === unit.y);
  if (index < 0) return;
  const altar = state.altars[index];
  altar.broken = true;
  state.map.tiles[altar.y][altar.x] = 'brokenaltar';
  const paper = living(state).filter(other => other.bound === index);
  for (const other of paper) { other.out = true; other.vanished = true; }
  const left = standingAltars(state).length;
  state.fx.push({ type: 'altar', uid: unit.uid, x: altar.x, y: altar.y, uids: paper.map(other => other.uid), left });
  giveExp(state, unit, 20);
  if (!left) state.stats.altarsDown = state.turn;
  runEvents(state, { broken: state.altars.length - left });
}

// Where a paper soldier rises: an open tile beside its altar, on the side
// facing our troops.
function conjureSpot(state, altar) {
  const players = living(state).filter(unit => unit.side === 'player');
  const near = tile => Math.min(99, ...players.map(unit => manhattan(unit, tile)));
  for (let radius = 1; radius <= 3; radius++) {
    const open = tilesWithin(state.map, altar.x, altar.y, radius, radius)
      .filter(tile => terrainAt(state.map, tile.x, tile.y).cost.foot != null && !unitAt(state, tile.x, tile.y));
    if (open.length) return open.sort((a, b) => near(a) - near(b) || a.y - b.y || a.x - b.x)[0];
  }
  return null;
}

// At the start of each enemy phase every standing altar conjures a paper
// soldier, while fewer than `cap` are on the field. They move from the next phase.
function conjure(state) {
  const sorcery = scenarioOf(state).sorcery;
  if (!sorcery || !state.altars) return;
  const uids = [];
  state.altars.forEach((altar, index) => {
    if (altar.broken || living(state).filter(unit => unit.bound != null).length >= sorcery.cap) return;
    const spot = conjureSpot(state, altar);
    if (!spot) return;
    const unit = addUnit(state, { id: sorcery.summon, side: 'enemy', x: spot.x, y: spot.y, lv: sorcery.lv, bound: index, ai: { type: 'charge' } });
    unit.acted = true;
    uids.push(unit.uid);
  });
  if (uids.length) state.fx.push({ type: 'spawn', uids, conjured: true });
}

// ─── A ruse ────────────────────────────────────────────────────────────────
// We come under the enemy's own banners (scenario.ruse): they take every unit
// of ours for a friend and strike none (buff 'disguise', see ai.js) until one
// of ours strikes first (an attack, a duel, a strategy or roar at them), or
// until the officer we drew out (step 'lure') has had `ruse.patience` more
// turns to look us over. Either way every banner comes down at once, and
// events with `when: { revealed }` run: 'struck' if we struck first, 'seen'
// if they saw through us.
function unmask(state, how) {
  if (!state.ruse || state.ruse.revealed) return;
  state.ruse.revealed = how;
  state.ruse.at = state.turn;
  const uids = [];
  for (const unit of state.units.filter(other => other.side === 'player' && disguised(other))) {
    unit.buffs = unit.buffs.filter(buff => buff.type !== 'disguise');
    uids.push(unit.uid);
  }
  state.fx.push({ type: 'reveal', how, uids });
  runEvents(state, { revealed: how });
}

// ─── Barring a gate ────────────────────────────────────────────────────────
// A gate the enemy has thrown open (scenario.bar = { gate, winches }): one of
// ours ending a move on a winch beside it swings it shut again, unless someone
// stands in the gateway. Whoever is still outside stays outside.
export const gateOpen = state => {
  const bar = scenarioOf(state)?.bar;
  return Boolean(bar && state.map.tiles[bar.gate.y]?.[bar.gate.x] === 'gate');
};

// The winches that would bar the gate now, while it stands open.
export const openWinches = state => (gateOpen(state) ? scenarioOf(state).bar.winches : []);

function barGate(state, unit) {
  const bar = scenarioOf(state).bar;
  if (!openWinches(state).some(spot => spot.x === unit.x && spot.y === unit.y)) return;
  if (unitAt(state, bar.gate.x, bar.gate.y)) return;
  state.map.tiles[bar.gate.y][bar.gate.x] = 'shut';
  state.stats.barred = state.turn;
  state.fx.push({ type: 'close', uid: unit.uid, tiles: [{ x: bar.gate.x, y: bar.gate.y }] });
  giveExp(state, unit, 20);
  runEvents(state, { barred: true });
}

// ─── Flood ─────────────────────────────────────────────────────────────────
// A river held back by a dike (scenario.flood = { dam, height, max }). One of
// ours ending a move on the dike breaks it, or an event step { flood: true }
// does: the water comes in at once and rises a level at the start of every
// enemy phase after that, up to `max`. `height` rows give, for every tile,
// the level that drowns it (a digit; '.' for never). Walls, gates and high
// ground stay dry; a village keeps its roof above the water. Whoever stands
// in the water when an enemy phase starts is soaked (FLOOD in combat.js).

export const floodHeight = (state, x, y) => {
  const mark = scenarioOf(state)?.flood?.height?.[y]?.[x];
  const level = Number(mark);
  return mark && mark !== '.' && level > 0 ? level : Infinity;
};

const STAYS_DRY = new Set(['wall', 'gate', 'shut', 'river', 'flood', 'roof', 'breach', 'dike']);
// What a tile turns into when the water reaches it (null: it stays as it is).
export const drownsAs = terrain => (terrain === 'village' ? 'roof' : STAYS_DRY.has(terrain) || TERRAIN[terrain]?.high ? null : 'flood');

export const damOpen = state => Boolean(state.flood?.open);
// The dike tiles that would break under one of ours, while it still holds.
export const damSpots = state => (state.flood && !state.flood.open ? scenarioOf(state).flood.dam : []);

// The tiles the water takes when it next rises, once the dike is broken (a
// village is not among them: its roof stays above the water).
export function floodDanger(state) {
  const flood = state.flood;
  const out = new Set();
  if (!flood?.open || flood.level >= flood.max) return out;
  state.map.tiles.forEach((row, y) => row.forEach((terrain, x) => {
    if (floodHeight(state, x, y) <= flood.level + 1 && drownsAs(terrain) === 'flood') out.add(key(x, y));
  }));
  return out;
}

function raiseWater(state) {
  const flood = state.flood;
  if (flood.level >= flood.max) return;
  flood.level += 1;
  flood.raised = state.turn;
  const tiles = [];
  state.map.tiles.forEach((row, y) => row.forEach((terrain, x) => {
    const to = floodHeight(state, x, y) <= flood.level ? drownsAs(terrain) : null;
    if (!to) return;
    row[x] = to;
    tiles.push({ x, y, to });
  }));
  state.fx.push({ type: 'flood', level: flood.level, max: flood.max, tiles });
}

function openDam(state, unit = null) {
  if (!state.flood || state.flood.open) return;
  const { dam } = scenarioOf(state).flood;
  state.flood.open = state.turn;
  state.flood.by = unit?.id || null;
  for (const spot of dam) state.map.tiles[spot.y][spot.x] = 'breach';
  state.fx.push({ type: 'dam', uid: unit?.uid || null, tiles: dam.map(({ x, y }) => ({ x, y })) });
  if (unit) giveExp(state, unit, 20);
  raiseWater(state);
  runEvents(state, { flooded: true });
}

function breakDike(state, unit) {
  if (damSpots(state).some(spot => spot.x === unit.x && spot.y === unit.y)) openDam(state, unit);
}

// Troops standing in the water lose a share of their strength, never below
// FLOOD.floor of it; villagers are swept away.
function soak(state, unit) {
  const max = unit.stats.maxHp;
  const dmg = CLASSES[unit.cls].kind === 'civ' ? Math.min(unit.hp, Math.round(max * FLOOD.swept))
    : Math.min(Math.round(max * FLOOD.soak), unit.hp - Math.ceil(max * FLOOD.floor));
  if (dmg <= 0) return;
  unit.hp -= dmg;
  state.fx.push({ type: 'soak', uid: unit.uid, dmg });
  if (unit.hp <= 0) knockOut(state, unit, null);
  else runEvents(state, { damaged: true });
}

// At the start of each enemy phase after the dike broke the water rises (not
// in the turn it broke), and everyone standing in it is soaked.
function floodTick(state) {
  const flood = state.flood;
  if (!flood?.open) return;
  if (flood.raised < state.turn) raiseWater(state);
  for (const unit of living(state).filter(other => wet(state, other))) {
    if (state.outcome) break;
    soak(state, unit);
  }
}

function finishAction(state, unit) {
  unit.acted = true;
  unit.moved = true;
  if (commandable(unit) && state.treasure && !state.treasure.found && unit.x === state.treasure.x && unit.y === state.treasure.y) {
    state.treasure.found = true;
    const { item } = state.treasure;
    let equipped = false;
    if (EQUIPS[item]) {
      if (!state.treasures.includes(item)) {
        state.treasures.push(item);
        unit.equip = item;
        equipped = true;
      }
    } else state.items[item] = (state.items[item] || 0) + 1;
    state.fx.push({ type: 'treasure', uid: unit.uid, item, equipped });
  }
  if (unit.side === 'player') breakAltar(state, unit);
  if (unit.side === 'player' && !unit.out && CLASSES[unit.cls].kind !== 'civ') barGate(state, unit);
  if (commandable(unit) && !unit.out && CLASSES[unit.cls].kind !== 'civ') breakDike(state, unit);
  if (unit.side === 'player') runEvents(state, { acted: true });
  checkOutcome(state);
}

// ─── Player actions ────────────────────────────────────────────────────────

export const moveRange = (state, unit) => reachable(state, unit, effective(state, unit).mov);

export function canAct(state, unit) {
  return Boolean(unit && !unit.out && commandable(unit) && state.phase === 'player' && !state.outcome && !unit.acted);
}

// Where `unit` should stand to strike `target` this turn, for a player who taps
// the foe straight away: out of reach of its counter if possible, then a
// cavalry charge, then the tile fewest foes can reach, the best cover and the
// shortest walk. Null when no reachable tile puts the foe in range.
export function strikeSpot(state, unit, target) {
  if (!canAct(state, unit) || unit.from || !target || target.out || target.side === unit.side) return null;
  if (CLASSES[unit.cls].range[1] <= 0) return null;
  const threat = threatMap(state);
  const charge = CLASSES[unit.cls].trait === 'charge';
  let best = null, bestScore = null;
  for (const node of moveRange(state, unit).values()) {
    if (node.blocked || !inRange(state, unit, target, node)) continue;
    const placed = { ...unit, x: node.x, y: node.y };
    const score = [
      canCounter(state, target, placed) ? 0 : 1,
      charge && node.steps >= 4 ? 1 : 0,
      -(threat.get(key(node.x, node.y)) || 0),
      terrainAt(state.map, node.x, node.y).def,
      -node.cost,
    ];
    if (!bestScore || outranks(score, bestScore)) { best = { x: node.x, y: node.y }; bestScore = score; }
  }
  return best;
}

// Whether score list `a` beats `b`, comparing entry by entry.
function outranks(a, b) {
  const i = a.findIndex((value, n) => value !== b[n]);
  return i >= 0 && a[i] > b[i];
}

export function moveUnit(input, uid, x, y) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid);
  if (!canAct(state, unit) || unit.from) return input;
  const reach = moveRange(state, unit);
  const node = reach.get(key(x, y));
  if (!node || node.blocked) return input;
  const path = pathTo(reach, x, y);
  unit.from = { x: unit.x, y: unit.y };
  unit.x = x;
  unit.y = y;
  unit.moveDist = path.length - 1;
  if (path.length > 1) state.fx.push({ type: 'move', uid, path });
  return state;
}

export function cancelMove(input, uid) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid);
  if (!unit?.from || unit.acted) return input;
  unit.x = unit.from.x;
  unit.y = unit.from.y;
  unit.from = null;
  unit.moveDist = 0;
  return state;
}

export function attackUnit(input, uid, targetUid) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid), target = byUid(state, targetUid);
  if (!canAct(state, unit) || !target || target.out || target.side === unit.side || !inRange(state, unit, target)) return input;
  if (state.fire && !state.fire.wind) state.stats.struckEarly = true;
  resolveAttack(state, unit, target);
  finishAction(state, unit);
  return state;
}

// Who a strategy can reach from where `unit` stands. Revive reaches the
// officers who fell this battle instead (see revivable).
export const spellTargets = (state, unit, spellId) => {
  const spell = SPELLS[spellId];
  if (spell.target === 'fallen') return revivable(state, unit);
  return living(state).filter(other => {
    const d = manhattan(unit, other);
    if (d < spell.range[0] || d > spell.range[1]) return false;
    return spell.target === 'enemy' ? other.side !== unit.side : other.side === unit.side;
  });
};

// The officers on `unit`'s side who fell this battle and can be called back:
// named ones (not common troops or villagers), each once, while there is
// ground to bring them back on.
export function revivable(state, unit) {
  if (!unit) return [];
  return state.units.filter(other => other.out && !other.safe && !other.fled && other.side === unit.side
    && !UNITS[other.id]?.generic && CLASSES[other.cls].kind !== 'civ' && !(state.revived || []).includes(other.uid)
    && freeTileNear(state, unit.x, unit.y, other.move));
}

// `power` is SPELL_POWER for how the word went; `word` is logged for review.
export function castSpell(input, uid, spellId, targetUid, power = 1, word = null) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid), target = byUid(state, targetUid);
  if (!canAct(state, unit) || !canCast(unit, spellId) || !target || !spellTargets(state, unit, spellId).some(other => other.uid === targetUid)) return input;
  unit.sp -= SPELLS[spellId].cost;
  if (SPELLS[spellId].target === 'enemy') unmask(state, 'struck');
  if (word) state.words.push({ ...word, spell: spellId });
  gainMomentum(state, unit, MOMENTUM.cast);
  const amount = spellAmount(state, unit, spellId, target, power);
  // The battle scene writes the chanted word out as the incantation.
  const chant = word?.w ? { word: word.w, ...(word.m ? { meaning: word.m } : {}) } : {};
  const learned = power >= 1 ? WORD_EXP : 1;
  if (spellId === 'fire') {
    if (state.fire && !state.fire.wind) state.stats.struckEarly = true;
    const spot = { x: target.x, y: target.y };
    const dealt = Math.min(target.hp, amount);
    target.hp -= dealt;
    state.fx.push({ type: 'spell', spell: spellId, uid, target: targetUid, amount, power, ...chant });
    const killed = target.hp <= 0;
    useGear(state, unit, 'weapon', killed ? 3 : 1);
    giveExp(state, unit, (expFor(unit, target, killed) + 4) * learned);
    if (killed) knockOut(state, target, unit);
    else runEvents(state, { damaged: true });
    if (!state.outcome) kindle(state, spot, unit, killed ? null : target);
  } else if (spellId === 'heal') {
    const healed = Math.min(amount, target.stats.maxHp - target.hp);
    target.hp += healed;
    state.fx.push({ type: 'spell', spell: spellId, uid, target: targetUid, amount: healed, power });
    useGear(state, unit, 'weapon', 1);
    // 回春 clears a drunk head too (Zhang Fei at Xuzhou).
    const sober = target.buffs.some(buff => buff.type === 'drunk');
    if (sober) {
      target.buffs = target.buffs.filter(buff => buff.type !== 'drunk');
      state.fx.push({ type: 'sober', uid: targetUid });
    }
    giveExp(state, unit, (8 + Math.round(healed / 6) + (sober ? 10 : 0)) * learned);
    if (sober) runEvents(state, { sobered: target.id });
  } else if (spellId === 'rally') {
    target.buffs = target.buffs.filter(buff => buff.type !== 'rally').concat({ type: 'rally', amount, turns: 2 });
    state.fx.push({ type: 'spell', spell: spellId, uid, target: targetUid, amount, power });
    useGear(state, unit, 'weapon', 1);
    giveExp(state, unit, 12 * learned);
  } else if (spellId === 'thunder') {
    // Every blow is worked out before any lands, so a foe knocked out by the
    // strike does not shield its neighbours from the splash.
    const hits = [{ foe: target, dmg: amount }, ...thunderSplash(state, unit, target)
      .map(foe => ({ foe, dmg: thunderDamage(state, unit, foe, power, SPELLS.thunder.splash) }))];
    let downed = 0;
    for (const { foe, dmg } of hits) {
      if (state.outcome) break;
      foe.hp -= Math.min(foe.hp, dmg);
      state.fx.push({ type: 'spell', spell: spellId, uid, target: foe.uid, amount: dmg, power, ...(foe === target ? chant : { splash: true }) });
      if (foe.hp <= 0) { downed += 1; knockOut(state, foe, unit); } else runEvents(state, { damaged: true });
    }
    useGear(state, unit, 'weapon', downed ? 3 : 1);
    giveExp(state, unit, (expFor(unit, target, target.out) + 4 + 3 * (hits.length - 1)) * learned);
  } else if (spellId === 'bind') {
    // A buff on a foe wears off at the start of its phases: one more turn
    // than it is meant to hold for.
    target.buffs = target.buffs.filter(buff => buff.type !== 'bind').concat({ type: 'bind', hold: amount.hold, turns: amount.turns + 1 });
    state.fx.push({ type: 'spell', spell: spellId, uid, target: targetUid, amount: 0, hold: amount.hold, turns: amount.turns, power, ...chant });
    useGear(state, unit, 'weapon', 1);
    giveExp(state, unit, 12 * learned);
  } else if (spellId === 'revive') {
    const spot = freeTileNear(state, unit.x, unit.y, target.move);
    Object.assign(target, { out: false, hp: Math.min(target.stats.maxHp, amount), x: spot.x, y: spot.y, buffs: [], acted: true, moved: true, moveDist: 0, from: null });
    (state.revived ||= []).push(target.uid);
    state.fx.push({ type: 'spell', spell: spellId, uid, target: targetUid, amount: target.hp, power, x: spot.x, y: spot.y });
    useGear(state, unit, 'weapon', 1);
    giveExp(state, unit, 20 * learned);
  }
  finishAction(state, unit);
  return state;
}

export const itemTargets = (state, unit, itemId) => {
  const item = ITEMS[itemId];
  return living(state).filter(other => other.side === unit.side && manhattan(unit, other) <= item.range[1]
    && (item.sp ? other.stats.maxSp > 0 : true));
};

export function useItem(input, uid, itemId, targetUid) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid), target = byUid(state, targetUid);
  const item = ITEMS[itemId];
  if (!canAct(state, unit) || !item || !(state.items[itemId] > 0) || !target || !itemTargets(state, unit, itemId).some(other => other.uid === targetUid)) return input;
  state.items[itemId] -= 1;
  if (item.heal) {
    const healed = Math.min(Math.round(target.stats.maxHp * item.heal), target.stats.maxHp - target.hp);
    target.hp += healed;
    state.fx.push({ type: 'heal', uid: targetUid, amount: healed, source: itemId });
  }
  if (item.sp) {
    const gained = Math.min(item.sp, target.stats.maxSp - target.sp);
    target.sp += gained;
    state.fx.push({ type: 'sp', uid: targetUid, amount: gained, source: itemId });
  }
  finishAction(state, unit);
  return state;
}

// An enemy officer with a grudge (scenario.turncoats[id] = { willing, ai,
// leaves }): once `willing(state)` holds, Liu Bei, Jian Yong or the
// strategist standing beside him can talk him over to our side. He then
// fights as our ally with `ai`, or, given `leaves`, rides off the field.
export const turncoatOf = (state, unit) => (unit?.side === 'enemy' ? scenarioOf(state)?.turncoats?.[unit.id] || null : null);
export const willing = (state, unit) => {
  const turncoat = turncoatOf(state, unit);
  return Boolean(turncoat && (!turncoat.willing || turncoat.willing(state)));
};
const persuades = unit => Boolean(unit && (unit.id === 'liubei' || unit.trait === 'skybook' || unit.trait === 'eloquence'));

// Liu Bei or the strategist can talk a famine refugee into laying down arms,
// or a willing turncoat into changing sides.
export const recruitTargets = (state, unit) => (persuades(unit)
  ? living(state).filter(other => other.side !== unit.side && manhattan(other, unit) === 1
    && (CLASSES[other.cls].trait === 'surrender' || willing(state, other)))
  : []);

function defect(state, unit, by) {
  const turncoat = turncoatOf(state, unit);
  unit.side = 'player';
  unit.ally = true;
  unit.turncoat = false;
  unit.buffs = unit.buffs.filter(buff => buff.type === 'rally');
  unit.ai = { type: 'charge', ...(turncoat.ai || {}) };
  unit.acted = true;
  unit.moved = true;
  state.stats.turned = [...(state.stats.turned || []), unit.id];
  state.fx.push({ type: 'defect', uid: unit.uid, by: by?.uid || null });
  if (by) giveExp(state, by, 25);
  if (turncoat.leaves) {
    unit.out = true;
    unit.safe = true;
    state.fx.push({ type: 'flee', uid: unit.uid, text: turncoat.leaves });
  }
  runEvents(state, { turned: unit.id });
}

export function recruitUnit(input, uid, targetUid) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid), target = byUid(state, targetUid);
  if (!canAct(state, unit) || !recruitTargets(state, unit).some(other => other.uid === targetUid)) return input;
  if (turncoatOf(state, target)) {
    defect(state, target, unit);
    finishAction(state, unit);
    return state;
  }
  target.out = true;
  target.surrendered = true;
  state.stats.recruited += 1;
  state.fx.push({ type: 'surrender', uids: [targetUid], by: uid });
  giveExp(state, unit, 15);
  runEvents(state, { recruited: true });
  finishAction(state, unit);
  return state;
}

// Villagers, and any guest the scenario asks us to escort, leave at an exit.
export const escorted = (state, unit) => Boolean(unit && (CLASSES[unit.cls].trait === 'evacuate'
  || (unit.side === 'player' && scenarioOf(state).escort?.includes(unit.id))));
export const canEvacuate = (state, unit) => Boolean(escorted(state, unit)
  && (scenarioOf(state).exits || []).some(exit => exit.x === unit.x && exit.y === unit.y));

export function evacuateUnit(input, uid) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid);
  if (!canAct(state, unit) || !canEvacuate(state, unit)) return input;
  leave(state, unit);
  finishAction(state, unit);
  return state;
}

function leave(state, unit) {
  unit.out = true;
  unit.safe = true;
  state.stats.evacuated.push(unit.id);
  state.fx.push({ type: 'evacuate', uid: unit.uid });
  runEvents(state, { evacuated: unit.id });
}

export function waitUnit(input, uid) {
  const state = clone(input);
  state.fx = [];
  const unit = byUid(state, uid);
  if (!canAct(state, unit)) return input;
  finishAction(state, unit);
  return state;
}

// A duel the player accepted: `won` comes from the duel screen.
export const duelEntry = (state, hero, foe) => (scenarioOf(state).duels || []).find(duel =>
  duel.hero === hero.id && (duel.foe === foe.id || duel.foe === foe.tag) && !state.duels.includes(`${duel.hero}:${duel.foe}`)) || null;
export const duelFor = (state, hero, foe) => {
  const duel = duelEntry(state, hero, foe);
  return duel && (!duel.requires || duel.requires(state, foe)) ? duel : null;
};

export function resolveDuel(input, heroUid, foeUid, won, words = []) {
  const state = clone(input);
  state.fx = [];
  const hero = byUid(state, heroUid), foe = byUid(state, foeUid);
  const duel = hero && foe && duelFor(state, hero, foe);
  // An ally's duel is the one allyStep stopped for.
  const allied = state.phase === 'ally' && state.pendingDuel?.hero === heroUid && state.pendingDuel?.foe === foeUid;
  if (!(allied || canAct(state, hero)) || !duel || foe.out) return input;
  unmask(state, 'struck');
  state.pendingDuel = null;
  state.duels.push(`${duel.hero}:${duel.foe}`);
  state.words.push(...words.map(word => ({ ...word, duel: true })));
  if (won) {
    state.stats.duelsWon += 1;
    state.flags[`duel_${duel.foe}`] = true;
    if (duel.win) state.fx.push({ type: 'say', lines: duel.win });
    state.fx.push({ type: 'hit', uid: heroUid, target: foeUid, dmg: foe.hp, crit: true, duel: true });
    giveExp(state, hero, expFor(hero, foe, true) + 20);
    gainMomentum(state, hero, MOMENTUM.duel);
    knockOut(state, foe, hero);
    // Seeing their officer cut down in single combat shakes the rebels.
    if (!state.outcome) for (const unit of living(state).filter(other => other.side === foe.side)) {
      unit.buffs = unit.buffs.filter(buff => buff.type !== 'shaken').concat({ type: 'shaken', turns: 99 });
    }
  } else {
    if (duel.lose) state.fx.push({ type: 'say', lines: duel.lose });
    const dmg = Math.min(hero.hp - 1, Math.round(hero.stats.maxHp * 0.3));
    hero.hp -= dmg;
    state.fx.push({ type: 'hit', uid: foeUid, target: heroUid, dmg, crit: false, duel: true });
    giveExp(state, hero, 15);
  }
  finishAction(state, hero);
  return state;
}

// ─── Phases ────────────────────────────────────────────────────────────────

function tickBuffs(state, side) {
  for (const unit of state.units.filter(other => other.side === side)) {
    unit.buffs = unit.buffs.map(buff => ({ ...buff, turns: buff.turns - 1 })).filter(buff => buff.turns > 0);
  }
}

function phaseHeals(state, side) {
  for (const unit of living(state).filter(other => other.side === side)) {
    const terrain = terrainAt(state.map, unit.x, unit.y);
    let share = terrain.heal || 0;
    if (side === 'player' && unit.id !== 'liubei' && living(state).some(other => other.id === 'liubei' && other.side === side && manhattan(other, unit) === 1)) share += 0.1;
    if (unit.trait === 'seal') share += SEAL;
    const effect = EQUIPS[unit.equip]?.adjacentHeal;
    const extra = effect && living(state).some(other => other.side === side && manhattan(other, unit) === 1) ? effect : 0;
    const amount = Math.min(Math.round(unit.stats.maxHp * share) + extra, unit.stats.maxHp - unit.hp);
    if (amount > 0) {
      unit.hp += amount;
      const source = extra ? unit.equip : unit.trait === 'seal' ? 'seal' : terrain.heal ? terrainKey(state.map, unit.x, unit.y) : 'benevolence';
      state.fx.push({ type: 'heal', uid: unit.uid, amount, source });
    }
    if (side === 'player' && unit.stats.maxSp) unit.sp = Math.min(unit.stats.maxSp, unit.sp + 2 + (EQUIPS[unit.equip]?.spRegen || 0));
  }
}

export function endPlayerPhase(input) {
  const state = clone(input);
  state.fx = [];
  if (state.phase !== 'player' || state.outcome) return input;
  for (const unit of state.units) { unit.from = null; if (commandable(unit)) { unit.acted = true; unit.moved = true; } }
  // The officer we drew out has looked at us long enough.
  const patience = scenarioOf(state).ruse?.patience;
  if (state.ruse?.lured != null && patience != null && state.turn >= state.ruse.lured + patience) unmask(state, 'seen');
  if (state.outcome) return state;
  const allies = living(state).filter(unit => unit.ally);
  if (!allies.length) return startEnemyPhase(state);
  state.phase = 'ally';
  state.fx.push({ type: 'phase', phase: 'ally', turn: state.turn });
  for (const unit of allies) { unit.acted = false; unit.moved = false; unit.moveDist = 0; }
  state.queue = allyOrder(state);
  return state;
}

function startEnemyPhase(state) {
  // `state` is already a private copy here.
  state.phase = 'enemy';
  state.queue = [];
  state.pendingDuel = null;
  state.fx.push({ type: 'phase', phase: 'enemy', turn: state.turn });
  for (const unit of state.units.filter(other => other.side === 'enemy')) { unit.acted = false; unit.moved = false; unit.moveDist = 0; }
  phaseHeals(state, 'enemy');
  tickBuffs(state, 'enemy');
  fireTick(state);
  if (state.outcome) return state;
  floodTick(state);
  if (state.outcome) return state;
  conjure(state);
  runEvents(state, { turn: state.turn, phase: 'enemy' });
  state.queue = enemyOrder(state);
  return state;
}

// Allies who fight go first, nearest the enemy first; then the villagers and
// guests heading for the exits, so the fighters can clear their way.
function allyOrder(state) {
  const foes = living(state).filter(unit => unit.side === 'enemy');
  const near = unit => Math.min(99, ...foes.map(foe => manhattan(foe, unit)));
  return living(state).filter(unit => unit.ally)
    .sort((a, b) => escorted(state, a) - escorted(state, b) || near(a) - near(b))
    .map(unit => unit.uid);
}

// The next unit in the phase's queue still to act, taken off the queue.
function nextInQueue(state) {
  while (state.queue.length) {
    const next = byUid(state, state.queue.shift());
    if (next && !next.out && !next.acted) return next;
  }
  return null;
}

const waitingInQueue = state => state.queue.some(uid => { const next = byUid(state, uid); return next && !next.out && !next.acted; });

function walk(state, unit, to) {
  if (!to || (to.x === unit.x && to.y === unit.y)) return;
  const path = pathTo(moveRange(state, unit), to.x, to.y);
  unit.moveDist = path.length - 1;
  unit.x = to.x;
  unit.y = to.y;
  state.fx.push({ type: 'move', uid: unit.uid, path });
}

// A duel the scenario offers this ally and where it would step to fight it.
function allyDuel(state, unit) {
  for (const foe of living(state).filter(other => other.side !== unit.side)) {
    if (!duelFor(state, unit, foe)) continue;
    const spot = [...moveRange(state, unit).values()].filter(node => !node.blocked && inRange(state, unit, foe, node))
      .sort((a, b) => a.steps - b.steps)[0];
    if (spot) return { to: { x: spot.x, y: spot.y }, foe };
  }
  return null;
}

// One ally acts. Call repeatedly while `state.phase === 'ally'`. When an ally
// gets its chance at a scenario duel, the step stops with `state.pendingDuel`
// set ({ hero, foe } uids): the screen plays the duel and passes the result
// to resolveDuel, and the phase goes on from the next step.
export function allyStep(input) {
  const state = clone(input);
  state.fx = [];
  if (state.phase !== 'ally' || state.outcome || state.pendingDuel) return input;
  const unit = nextInQueue(state);
  if (!unit) return startEnemyPhase(state);
  const duel = allyDuel(state, unit);
  if (duel) {
    walk(state, unit, duel.to);
    state.pendingDuel = { hero: unit.uid, foe: duel.foe.uid };
    state.fx.push({ type: 'challenge', uid: unit.uid, target: duel.foe.uid });
    return state;
  }
  const scenario = scenarioOf(state);
  const plan = planAlly(state, unit, {
    escort: escorted(state, unit),
    exits: scenario.exits || [],
    signals: (scenario.signals || []).filter(signal => signal.who === unit.id && !signal.until?.some(id => state.fired.includes(id))),
    rising: state.flood?.open ? floodDanger(state) : null,
  });
  walk(state, unit, plan.to);
  const act = plan.act;
  if (act?.type === 'attack') {
    const target = byUid(state, act.target);
    if (target && !target.out && inRange(state, unit, target)) {
      if (state.fire && !state.fire.wind) state.stats.struckEarly = true;
      resolveAttack(state, unit, target);
    }
  } else if (act?.type === 'evacuate' && canEvacuate(state, unit)) {
    leave(state, unit);
  }
  finishAction(state, unit);
  if (!state.outcome && !waitingInQueue(state)) return startEnemyPhase(state);
  return state;
}

// Whichever side's computer turn is running: the allies' or the enemy's.
export const aiStep = state => (state.phase === 'ally' ? allyStep(state) : enemyStep(state));

// Healers go first so they can patch up last turn's wounds; then whoever is
// closest to the player's units. Fleeing rebels run first, the front of the
// column before the rear, so they do not trip over each other.
function enemyOrder(state) {
  const players = living(state).filter(unit => unit.side === 'player');
  const near = unit => Math.min(...players.map(player => manhattan(player, unit)), 99);
  const running = unit => Boolean(unit.ai?.type === 'flee' && state.escape?.length);
  const fields = new Map();
  const toExit = unit => {
    if (!fields.has(unit.move)) fields.set(unit.move, escapeField(state, unit));
    const d = fields.get(unit.move)[unit.y][unit.x];
    return Number.isFinite(d) ? d : 999;
  };
  return living(state).filter(unit => unit.side === 'enemy')
    .sort((a, b) => running(b) - running(a) || (running(a) ? toExit(a) - toExit(b) : 0)
      || (CLASSES[b.cls].trait === 'talisman') - (CLASSES[a.cls].trait === 'talisman') || near(a) - near(b))
    .map(unit => unit.uid);
}

// One enemy acts. Call repeatedly while `state.phase === 'enemy'`.
export function enemyStep(input) {
  const state = clone(input);
  state.fx = [];
  if (state.phase !== 'enemy' || state.outcome) return input;
  const unit = nextInQueue(state);
  if (!unit) return startPlayerTurn(state);
  const plan = planTurn(state, unit);
  setMood(unit, plan.mood);
  // The first time a rebel finds every way out closed, it turns to fight.
  if (plan.mood === 'desperate' && !unit.cornered) {
    unit.cornered = true;
    state.stats.cornered += 1;
    state.fx.push({ type: 'desperate', uid: unit.uid });
    runEvents(state, { cornered: true });
  }
  walk(state, unit, plan.to);
  runEvents(state, { marched: true });
  const act = plan.act;
  if (act?.type === 'attack') {
    const target = byUid(state, act.target);
    if (target && !target.out && inRange(state, unit, target)) resolveAttack(state, unit, target);
  } else if (act?.type === 'heal') {
    const target = byUid(state, act.target);
    if (target && !target.out && unit.charms > 0) {
      unit.charms -= 1;
      const healed = Math.min(Math.round(target.stats.maxHp * 0.25), target.stats.maxHp - target.hp);
      target.hp += healed;
      state.fx.push({ type: 'spell', spell: 'talisman', uid: unit.uid, target: target.uid, amount: healed, power: 1 });
    }
  } else if (act?.type === 'flee' && state.escape?.some(spot => spot.x === unit.x && spot.y === unit.y)) {
    escape(state, unit);
  } else if (act?.type === 'plunder' && TERRAIN[terrainKey(state.map, unit.x, unit.y)]?.loot) {
    const terrain = terrainKey(state.map, unit.x, unit.y);
    state.map.tiles[unit.y][unit.x] = TERRAIN[terrain].loot;
    state.stats.plundered += 1;
    // Laden with spoils (scenario.spoils), the raider has no heart left for a fight.
    const spoils = scenarioOf(state).spoils;
    if (spoils?.panic) unit.buffs = unit.buffs.filter(buff => buff.type !== 'panic').concat({ type: 'panic', turns: spoils.panic });
    state.fx.push({ type: 'plunder', uid: unit.uid, x: unit.x, y: unit.y, terrain });
    runEvents(state, { plundered: true });
  }
  unit.acted = true;
  unit.moved = true;
  checkOutcome(state);
  if (!state.outcome && !waitingInQueue(state)) return startPlayerTurn(state);
  return state;
}

function startPlayerTurn(state) {
  // `state` is already a private copy here.
  state.turn += 1;
  state.phase = 'player';
  state.queue = [];
  const scenario = scenarioOf(state);
  if (scenario.turnLimit && state.turn > scenario.turnLimit) {
    setOutcome(state, 'defeat', `超過 ${scenario.turnLimit} 回合`);
    return state;
  }
  state.fx.push({ type: 'phase', phase: 'player', turn: state.turn });
  for (const unit of state.units.filter(other => other.side === 'player')) {
    unit.acted = false; unit.moved = false; unit.moveDist = 0; unit.from = null;
  }
  phaseHeals(state, 'player');
  tickBuffs(state, 'player');
  for (const unit of living(state).filter(other => other.side === 'player')) gainMomentum(state, unit, MOMENTUM.turn);
  // Zhang Liang's book (a treasure) lifts everyone near its bearer.
  for (const bearer of living(state).filter(other => other.side === 'player' && EQUIPS[other.equip]?.rouse)) {
    for (const unit of living(state).filter(other => other.side === 'player' && manhattan(other, bearer) <= 2)) gainMomentum(state, unit, EQUIPS[bearer.equip].rouse);
  }
  runEvents(state, { turn: state.turn, phase: 'player' });
  return state;
}

export const allActed = state => living(state).filter(commandable).every(unit => unit.acted);

// Named officers who fell back. Rank only counts them: nameless troops are
// expected to give way.
export const namedRetreats = state => state.stats.retreated.filter(id => !UNITS[id]?.generic);

// Battle rank: S needs a clean, quick win with most objectives.
export function battleRank(state) {
  const scenario = scenarioOf(state);
  if (state.outcome !== 'victory') return null;
  const done = state.bonus.filter(goal => goal.done).length;
  const total = state.bonus.length || 1;
  const par = scenario.par || 12;
  let score = 60 + Math.round(40 * done / total) - Math.max(0, state.turn - par) * 4 - namedRetreats(state).length * 10;
  if (state.difficulty === 'hard') score += 8;
  if (state.difficulty === 'easy') score -= 8;
  return score >= 92 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : 'C';
}

// The survivors' progress to carry into the next battle. Allies and guests
// fight under their own banners, so what they learn leaves with them.
export function rosterAfter(state, roster = {}) {
  const next = { ...roster };
  for (const unit of state.units.filter(other => commandable(other) && !other.guest && CLASSES[other.cls].trait !== 'evacuate')) {
    next[unit.id] = {
      ...next[unit.id], lv: unit.lv, exp: unit.exp, equip: unit.equip || null,
      ...(unit.weapon?.uid ? { weapon: unit.weapon.uid } : {}), ...(unit.armor?.uid ? { armor: unit.armor.uid } : {}),
    };
  }
  return next;
}
