import { rnd } from '../../doodle-brawl/engine/rng.js';
import { ADVANTAGE, CLASSES } from '../data/classes.js';
import { BIND, BIND_SLOW, EQUIPS, REVIVE, SPELLS, learnedSpells } from '../data/spells.js';
import { UNITS } from '../data/units.js';
import { GEAR, gearBonus } from '../data/gear.js';
import { classRank, growthLevels, personalAbilities, promotionPath } from '../data/progression.js';
import { living, manhattan, terrainAt } from './grid.js';

export const LEVEL_EXP = 100;
// A spell cast with its word answered right teaches the strategist more.
export const WORD_EXP = 1.5;
// Troops caught in an ambush fight and guard this much worse until it wears off.
export const PANIC = 0.2;
// Rebels with no way left to run fight to the death: attack up this much.
export const DESPERATE = 0.25;
// A unit of ours under another's banners (scenario.ruse, buff 'disguise'):
// the enemy takes it for a friend and strikes it not, until the ruse is out.
export const disguised = unit => Boolean(unit?.buffs?.some(buff => buff.type === 'disguise'));
// A unit of ours the enemy has orders to take unharmed (scenario.spare, buff
// 'spared'): they strike it no more than a friend, though it may strike them.
export const spared = unit => Boolean(unit?.buffs?.some(buff => buff.type === 'spared'));
// Zhao Yun (trait 'dauntless'): attack and defence up this much for each foe
// next to him, counting DAUNTLESS_MAX at most.
export const DAUNTLESS = 0.1;
export const DAUNTLESS_MAX = 3;
// Zhou Cang (trait 'bearer'), who carries Guan Yu's blade: next to Guan Yu his
// attack and defence are up this much.
export const BEARER = 0.15;
// Xu Shu (trait 'insight'): he and ours within this reach guard this much better.
export const INSIGHT = 0.1;
export const INSIGHT_REACH = 2;
// Cao Ren's eight-gate golden-lock formation (scenario.lock): the enemy inside
// its ring guards this much better, until it is broken (state.lock.broken).
export const LOCK = 0.3;
// Who guards `unit` with his foresight (trait 'insight'), if anyone does.
export const foresightOf = (state, unit) => living(state).find(other => other.trait === 'insight' && other.side === unit.side
  && manhattan(other, unit) <= INSIGHT_REACH) || null;
export const locked = (state, unit) => {
  const lock = state.lock;
  if (!lock || lock.broken || unit.side !== 'enemy') return false;
  const [x1, y1, x2, y2] = lock.rect;
  return unit.x >= x1 && unit.x <= x2 && unit.y >= y1 && unit.y <= y2;
};
// Qu Yi's crossbowmen behind their great shields (trait 'pavise'): arrows do
// this much less to them, and their bolts this much more to horsemen.
export const PAVISE = { arrows: 0.5, horse: 0.2 };
// Taishi Ci's archery (trait 'deadeye'): this much more reach, and his
// arrows find their mark whatever cover the foe stands in.
export const DEADEYE_REACH = 1;
// Ji Ling's halberdiers (trait 'brace') set their long halberds against
// horsemen: a rider's blow on them loses this share, theirs on a rider gains it.
export const BRACE = 0.35;
// Zhang Fei in his cups (buff 'drunk'): he swings harder but guards worse and
// staggers. 回春 sobers him (engine/battle.js).
export const DRUNK = { atk: 0.1, def: 0.3, mov: 1 };
export const MAX_LEVEL = 50;
// Defence softening: damage × K / (K + defence). Defence grows with level
// while K would not, so past level SOFTEN_FROM K grows with the average level
// of the two units: a fight between two level 40 armies takes about as many
// blows as one between two level 15 ones. Using both levels keeps a gap in
// levels from counting twice (the stronger side's stats already show it).
const K = 28;
export const SOFTEN_FROM = 15;
export const SOFTEN_GROWTH = 1;
export const softening = (a, b = a) => K + SOFTEN_GROWTH * Math.max(0, ((a || 1) + (b || 1)) / 2 - SOFTEN_FROM);
// While any of a sorcerer's altars stands, the sorcerer (unit.ward) takes only
// this share of the harm done to him.
export const WARD = 0.35;
export const warded = (state, unit) => Boolean(unit?.ward && state.altars?.some(altar => !altar.broken));
// Each other fighter of the attacker's side next to the target adds this much
// to a blow (not to a counter), for at most FLANK_MAX of them: ganging up pays.
// A lord's Command (data/classes.js): troops near their lord hit harder.
// Yuan Shao's pedigree carries it a tile further.
export const COMMAND = 0.1;
export const COMMAND_REACH = 2;
export const PEDIGREE_REACH = 3;
export const commandReach = lord => (lord.trait === 'pedigree' ? PEDIGREE_REACH : COMMAND_REACH);
export function commandedBy(state, unit) {
  for (const lord of state.units) {
    if (lord.out || lord.uid === unit.uid || lord.side !== unit.side || CLASSES[lord.cls]?.trait !== 'command') continue;
    if (manhattan(lord, unit) <= commandReach(lord)) return lord;
  }
  return null;
}

// Cao Cao's ambition: each of his men routed near him adds FURY to his attack.
export const FURY = 0.1;
export const FURY_MAX = 3;

// Yuan Shu's seal: he heals this share at the start of each enemy phase.
export const SEAL = 0.1;

// The Peach Garden oath: when Liu Bei strikes, the brothers standing next to
// his target each join in with a blow of this share (see supporters).
export const SUPPORT = 0.5;
export const BROTHERS = { oath: ['guanyu', 'zhangfei'] };

export const FLANK = 0.1;
export const FLANK_MAX = 2;
// Lü Bu's Peerless: the share of a blow that lands on him, by how many of the
// attacker's comrades stand beside him (no one, one, two or more).
export const PEERLESS = [0.5, 0.75, 1];
// On the Red Hare (move 'hare') he wheels away from a ring of blades: however
// many close in, no more than this share of the blow lands.
export const RED_HARE = 0.75;
export const peerlessShare = (state, defender, flank) => (bogged(state, defender) ? 1
  : Math.min(PEERLESS[flank], defender.move === 'hare' ? RED_HARE : 1));
// Lü Bu without the Red Hare (buff 'unhorsed'): this much less move, and up
// to his knees in a flood his Peerless is gone (see bogged).
export const UNHORSED = 2;
// An officer mounted on the Red Hare (unit.mount, from a scenario's deploy) rides this much further.
export const MOUNT_MOV = 1;
// A flood (scenario.flood): whoever stands in its water at the start of an
// enemy phase loses `soak` of their troops, but never below `floor` of them;
// villagers caught in it lose `swept` and may be carried off.
export const FLOOD = { soak: 0.06, floor: 0.5, swept: 0.5 };
export const wet = (state, unit) => Boolean(terrainAt(state.map, unit.x, unit.y).wet);
// Lü Bu stuck in the water on foot: no Peerless there. On the Red Hare he
// crosses a flood as if it were dry ground.
export const bogged = (state, unit) => unit.move !== 'hare' && wet(state, unit);

// What each difficulty changes. The enemy plays the same way on all three:
// only how strong it is, how many come and what we start with differ.
//   level    – share of its level every enemy gains or loses (bosses and
//              later arrivals too): a level 10 rebel is level 7 on easy and
//              level 12 on hard; on hard every enemy gains at least one
//   levelCap – the most levels that share may add or take away, so late in
//              the campaign easy stays a fight and hard stays winnable
//   supplies – the herbs and tonics a new campaign starts with
//   scout    – map marks the Skybook gives away before every battle
//   undo     – how many moves the "天命" can take back
//   charms   – how often a Yellow Turban taoist can heal
// Which enemies come at all is up to each scenario (notEasy, hardOnly).
export const DIFFICULTY = {
  easy: { name: '初陣', en: 'Recruit', level: -0.3, levelCap: 6, supplies: { herb: 4, tonic: 2 }, scout: { treasure: true }, undo: Infinity, charms: 2 },
  normal: { name: '標準', en: 'Officer', level: 0, supplies: { herb: 2, tonic: 1 }, scout: {}, undo: 3, charms: 3 },
  hard: { name: '名將', en: 'General', level: 0.2, levelCap: 5, supplies: { herb: 1, tonic: 0 }, scout: {}, undo: 0, charms: 4 },
};

// An enemy's level on this difficulty.
export function enemyLevel(lv, difficulty) {
  const { level: share = 0, levelCap = Infinity } = DIFFICULTY[difficulty] || {};
  const shift = share > 0 ? Math.min(levelCap, Math.max(1, Math.round(lv * share))) : -Math.min(levelCap, Math.round(lv * -share));
  return Math.max(1, Math.min(MAX_LEVEL, lv + shift));
}

// An ability of 80 gives the class's standard growth rate, 100 gives 120%.
// Keep the same hundredths shown to players, then round once at the target level.
export function growthRates(unit, rank = 0, heroStage = 0) {
  const abilities = personalAbilities(unit, heroStage);
  const growth = CLASSES[unit.cls].grow;
  const rate = (base, rating) => Math.round(base * (20 + rating) * (10 + rank) / 10) / 100;
  return {
    atk: rate(growth.atk, abilities.strength),
    def: rate(growth.def, abilities.leadership),
    int: rate(growth.int, abilities.intelligence),
  };
}

export function baseStats(id, lv, heroStage = 0) {
  const unit = UNITS[id];
  const { cls, hpBonus = 0 } = unit;
  const abilities = personalAbilities(unit, heroStage);
  const { base, grow, sp } = CLASSES[cls];
  const levels = lv - 1;
  const starting = (value, rating) => Math.max(0, value + Math.round((rating - 50) / 10));
  const stats = {
    atk: starting(base.atk, abilities.strength), def: starting(base.def, abilities.leadership),
    int: starting(base.int, abilities.intelligence),
  };
  const breaks = growthLevels(cls);
  const rank = breaks.filter(level => lv >= level).length;
  for (let tier = 0; tier <= rank; tier++) {
    const from = tier === 0 ? 1 : breaks[tier - 1];
    const to = tier === rank ? lv : breaks[tier];
    const rates = growthRates(unit, tier, heroStage);
    for (const key of Object.keys(stats)) stats[key] += rates[key] * (to - from);
    if (tier > 0) {
      for (const [stat, gain] of Object.entries(promotionPath(cls, id)[tier - 1]?.gains || {})) stats[stat] += gain;
    }
  }
  return {
    maxHp: Math.round(base.hp + hpBonus + grow.hp * levels),
    atk: Math.round(stats.atk), def: Math.round(stats.def), int: Math.round(stats.int),
    maxSp: sp ? Math.round(sp.base + sp.grow * levels) : 0,
  };
}

// Enemies are no longer scaled by difficulty (their level is), so this is
// the same as baseStats; the side and difficulty stay for older callers.
export function battleStats(id, lv, side, difficulty, heroStage = 0) {
  return baseStats(id, lv, heroStage);
}

// The item in a unit's weapon or armour slot (older battles stored a bare id).
const itemIn = gear => GEAR[typeof gear === 'string' ? gear : gear?.item] || null;
export const weaponOf = unit => itemIn(unit.weapon);
export const armorOf = unit => itemIn(unit.armor);

// Stats a unit fights with right now: equipment, buffs, traits and the
// terrain it stands on. Pass a copy with other x/y to ask "what if it stood there".
export function effective(state, unit) {
  const cls = CLASSES[unit.cls];
  const terrain = terrainAt(state.map, unit.x, unit.y);
  const equip = unit.equip ? EQUIPS[unit.equip] : null;
  const weapon = weaponOf(unit);
  const arms = gearBonus(typeof unit.weapon === 'string' ? { item: unit.weapon, lv: 1 } : unit.weapon), armour = gearBonus(unit.armor);
  let atk = unit.stats.atk + (equip?.atk || 0) + arms.atk + armour.atk;
  let def = unit.stats.def + (equip?.def || 0) + arms.def + armour.def;
  const int = unit.stats.int + (equip?.int || 0) + arms.int + armour.int;
  let atkScale = 1, defScale = 1;
  for (const buff of unit.buffs || []) {
    if (buff.type === 'rally') atkScale += buff.amount;
    if (buff.type === 'shaken') atkScale -= 0.1;
    if (buff.type === 'panic') { atkScale -= buff.amount || PANIC; defScale -= buff.amount || PANIC; }
    if (buff.type === 'desperate') atkScale += DESPERATE;
    if (buff.type === 'drunk') { atkScale += DRUNK.atk; defScale -= DRUNK.def; }
  }
  // Han Xin's river formation (a treasure): fights hardest with its back to the wall.
  if (equip?.lastStand && unit.hp < unit.stats.maxHp / 2) { atkScale += equip.lastStand; defScale += equip.lastStand; }
  if (unit.trait === 'roar' && unit.hp < unit.stats.maxHp / 2) atkScale += 0.25;
  if (commandedBy(state, unit)) atkScale += COMMAND;
  if (unit.fury) atkScale += FURY * unit.fury;
  if (unit.trait === 'tyrant' && unit.hp < unit.stats.maxHp / 2) atkScale += 0.15;
  // Zhao Yun's courage: the more foes around him, the harder he fights.
  if (unit.trait === 'dauntless') {
    const around = Math.min(DAUNTLESS_MAX, living(state).filter(other => other.side !== unit.side && manhattan(other, unit) === 1
      && CLASSES[other.cls].kind !== 'civ').length);
    atkScale += DAUNTLESS * around;
    defScale += DAUNTLESS * around;
  }
  // Zhou Cang fights hardest at Guan Yu's side.
  if (unit.trait === 'bearer' && living(state).some(other => other.id === 'guanyu' && other.side === unit.side && manhattan(other, unit) === 1)) {
    atkScale += BEARER;
    defScale += BEARER;
  }
  if (foresightOf(state, unit)) defScale += INSIGHT;
  if (locked(state, unit)) defScale += LOCK;
  atk *= atkScale;
  def *= defScale;
  if (cls.trait === 'formation') {
    const friends = living(state).filter(other => other.uid !== unit.uid && other.side === unit.side
      && CLASSES[other.cls].kind === 'foot' && manhattan(other, unit) === 1).length;
    def *= 1 + 0.1 * Math.min(2, friends);
  }
  const range = [...cls.range];
  // Out of charms, a Taoist can only swing a staff at the tile next to it.
  if (cls.magic && !(unit.charms > 0)) range[1] = 1;
  if (weapon?.reach) range[1] = Math.max(range[1], weapon.reach);
  if (cls.trait === 'highground' && terrain.high) range[1] += 1;
  if (unit.trait === 'deadeye') range[1] += DEADEYE_REACH;
  // A Bind (data/spells.js) roots the foe or takes BIND_SLOW from its move.
  const bind = unit.buffs?.find(buff => buff.type === 'bind');
  const reeling = unit.buffs?.some(buff => buff.type === 'drunk') ? DRUNK.mov : 0;
  const unhorsed = unit.buffs?.some(buff => buff.type === 'unhorsed') ? UNHORSED : 0;
  const mounted = unit.mount ? MOUNT_MOV : 0;
  const mov = bind?.hold === 'root' ? 0 : Math.max(0, cls.mov + mounted + (equip?.mov || 0) - (bind ? BIND_SLOW : 0) - reeling - unhorsed);
  return { atk, def, int, mov, range, terrain };
}

export function advantage(attacker, defender) {
  const a = CLASSES[attacker.cls].kind, d = CLASSES[defender.cls].kind;
  if (ADVANTAGE[a] === d) return 1.25;
  if (ADVANTAGE[d] === a) return 0.8;
  return 1;
}

export function inRange(state, attacker, target, from = attacker) {
  const { range } = effective(state, { ...attacker, x: from.x, y: from.y });
  const d = manhattan(from, target);
  return d >= range[0] && d <= range[1];
}

// How many of the attacker's comrades stand next to the target, ready to join in.
export function flankers(state, attacker, defender) {
  const count = living(state).filter(other => other.uid !== attacker.uid && other.uid !== defender.uid && other.side === attacker.side
    && CLASSES[other.cls].kind !== 'civ' && CLASSES[other.cls].trait !== 'surrender' && manhattan(other, defender) === 1).length;
  return Math.min(FLANK_MAX, count);
}

// The sworn brothers who join `attacker`'s blow on `defender`: those standing
// next to the target who could strike it from there.
export function supporters(state, attacker, defender) {
  const brothers = BROTHERS[UNITS[attacker.id]?.bond];
  if (!brothers) return [];
  return living(state).filter(other => brothers.includes(other.id) && other.side === attacker.side && other.uid !== attacker.uid
    && !other.hidden && manhattan(other, defender) === 1 && inRange(state, other, defender));
}

// The share of harm a Skybook Ward (data/tactics.js) takes off.
export const shielded = unit => unit.buffs?.find(buff => buff.type === 'shield')?.amount || 0;

// Whether `defender` strikes back at `attacker`. Charms are never spent on a
// counter, so a Taoist answers only blows from the tile next to it.
export function canCounter(state, defender, attacker) {
  if (!inRange(state, defender, attacker, defender)) return false;
  return !CLASSES[defender.cls].magic || manhattan(defender, attacker) <= 1;
}

// The Skybook saves its bearer from the first blow that would knock them out.
export const skybookGuards = unit => unit.trait === 'skybook' && !unit.guardUsed && unit.hp > 1;

// `scale` shrinks a follow-up blow (see WEAPONS.follow).
function rawDamage(state, attacker, defender, { counter = false, scale = 1 } = {}) {
  const a = effective(state, attacker), d = effective(state, defender);
  const cls = CLASSES[attacker.cls];
  let damage;
  if (cls.magic && !counter && attacker.charms > 0) {
    const k = softening(attacker.lv, defender.lv);
    damage = (a.int * 1.1 + 4) * k / (k + d.int) * (1 - d.terrain.def / 2);
    damage *= 1 - charmWard(defender);
  } else {
    let power = a.atk * advantage(attacker, defender);
    if (attacker.trait === 'slayer' && defender.general) power *= 1.3;
    if (cls.trait === 'charge' && !counter && (attacker.moveDist || 0) >= 4 && !attacker.buffs?.some(buff => buff.type === 'unhorsed')) power *= 1.2;
    // Xiang Yu's riding whip (a treasure): a long ride makes any blow harder.
    const gallop = EQUIPS[attacker.equip]?.gallop;
    if (gallop && !counter && (attacker.moveDist || 0) >= 4) power *= 1 + gallop;
    if (attacker.trait === 'pavise' && CLASSES[defender.cls].kind === 'horse') power *= 1 + PAVISE.horse;
    if (defender.trait === 'brace' && CLASSES[attacker.cls].kind === 'horse') power *= 1 - BRACE;
    if (attacker.trait === 'brace' && CLASSES[defender.cls].kind === 'horse') power *= 1 + BRACE;
    const k = softening(attacker.lv, defender.lv);
    // Taishi Ci's arrows and Gao Shun's breakers find their mark whatever the cover.
    const cover = (attacker.trait === 'deadeye' || attacker.trait === 'breaker') && !counter ? 0 : d.terrain.def;
    damage = power * k / (k + d.def) * (1 - cover);
  }
  if (cls.kind === 'bow' || attacker.cls === 'horsebow') damage *= (1 - arrowWard(defender)) * (defender.trait === 'pavise' ? 1 - PAVISE.arrows : 1);
  if (counter) damage *= 0.7;
  else damage *= 1 + FLANK * flankers(state, attacker, defender);
  if (defender.trait === 'peerless') damage *= peerlessShare(state, defender, flankers(state, attacker, defender));
  damage *= 1 - shielded(defender);
  if (warded(state, defender)) damage *= WARD;
  return Math.max(1, damage * scale);
}

// How much less a unit's treasure lets arrows and crossbow bolts hurt it.
export const arrowWard = unit => Math.min(0.75, EQUIPS[unit.equip]?.arrowWard || 0);

// How much less a unit's treasure and armour let sorcery hurt it.
export const charmWard = unit => Math.min(0.75, (EQUIPS[unit.equip]?.charmWard || 0) + (armorOf(unit)?.charmWard || 0));

export function critChance(attacker, defender) {
  const base = attacker.trait === 'slayer' ? (defender.general ? 0.2 : 0.1) : 0.05;
  return base + (weaponOf(attacker)?.crit || 0);
}

const spread = value => [Math.max(1, Math.round(value * 0.93)), Math.max(1, Math.round(value * 1.07))];

// What the attack panel shows before committing: damage range (both blows
// of a follow-up together), whether it can finish the target, and the
// counterattack that would follow.
export function previewAttack(state, attacker, defender, from = attacker) {
  const placed = { ...attacker, x: from.x, y: from.y };
  const [first, top] = spread(rawDamage(state, placed, defender));
  const share = weaponOf(placed)?.follow;
  const follow = share ? spread(rawDamage(state, placed, defender, { scale: share })) : null;
  let min = first + (follow && first < defender.hp ? follow[0] : 0);
  let max = top + (follow && top < defender.hp ? follow[1] : 0);
  // The brothers' support blows land before any counter.
  const support = supporters(state, placed, defender).map(brother => {
    const [low, high] = spread(rawDamage(state, brother, defender, { scale: SUPPORT }));
    if (min < defender.hp) min += low;
    if (max < defender.hp) max += high;
    return { uid: brother.uid, id: brother.id, min: low, max: high };
  });
  const guarded = skybookGuards(defender);
  const survives = min < defender.hp || guarded;
  let counter = null;
  if (survives && canCounter(state, defender, placed)) {
    const [cMin, cMax] = spread(rawDamage(state, defender, placed, { counter: true }));
    counter = { min: cMin, max: cMax };
  }
  return {
    min, max, kill: max >= defender.hp && !guarded, sure: min >= defender.hp && !guarded, guarded,
    crit: critChance(placed, defender), adv: advantage(placed, defender), counter, follow: Boolean(follow),
    flank: flankers(state, placed, defender), shield: shielded(defender), support,
  };
}

export function rollDamage(state, attacker, defender, options = {}) {
  const base = rawDamage(state, attacker, defender, options);
  const variance = 0.93 + rnd(state) * 0.14;
  const crit = rnd(state) < critChance(attacker, defender);
  return { dmg: Math.max(1, Math.round(base * variance * (crit ? 1.5 : 1))), crit };
}

export function spellAmount(state, caster, spellId, target, power = 1) {
  const c = effective(state, caster);
  if (spellId === 'fire') {
    const t = effective(state, target);
    const k = softening(caster.lv, target.lv);
    const base = (c.int * 1.2 + 6) * k / (k + t.int) * t.terrain.fire * (1 - t.terrain.def / 2);
    return Math.max(1, Math.round(base * power * (warded(state, target) ? WARD : 1)));
  }
  if (spellId === 'heal') return Math.max(1, Math.round((c.int * 1.4 + 12) * power * (1 + (weaponOf(caster)?.healBoost || 0))));
  if (spellId === 'rally') return power >= 1.4 ? 0.3 : power >= 1 ? 0.2 : 0.1;
  if (spellId === 'thunder') return thunderDamage(state, caster, target, power);
  if (spellId === 'bind') return bindHold(target, power);
  if (spellId === 'revive') return Math.max(1, Math.round(target.stats.maxHp * (power >= 1.4 ? REVIVE.full : power >= 1 ? REVIVE.normal : REVIVE.weak)));
  return 0;
}

// Thunder strikes from the sky: the ground neither feeds it nor damps it,
// only cover. A foe next to the one struck takes `share` of its own blow.
export function thunderDamage(state, caster, target, power = 1, share = 1) {
  const c = effective(state, caster), t = effective(state, target);
  const k = softening(caster.lv, target.lv);
  const base = (c.int * 1.2 + 6) * k / (k + t.int) * (1 - t.terrain.def / 2);
  return Math.max(1, Math.round(base * power * share * (warded(state, target) ? WARD : 1)));
}

// The foes a Thunder on `target` also reaches.
export const thunderSplash = (state, caster, target) => living(state).filter(other => other.uid !== target.uid
  && other.side === target.side && manhattan(other, target) === 1 && CLASSES[other.cls].kind !== 'civ');

// How a Bind holds `target` for this answer (BIND); a general one row less.
export function bindHold(target, power = 1) {
  const row = (power >= 1.4 ? 2 : power >= 1 ? 1 : 0) - (target.general ? 1 : 0);
  return BIND[Math.max(0, row)];
}

export function canCast(unit, spellId) {
  const spell = SPELLS[spellId];
  return Boolean(spell && unit.trait === 'skybook' && learnedSpells(unit.lv).includes(spellId) && unit.sp >= spell.cost);
}

export function expFor(attacker, defender, killed) {
  const diff = defender.lv - attacker.lv;
  let exp = Math.max(3, Math.min(25, 10 + diff * 3));
  if (killed) exp += Math.max(10, Math.min(60, 25 + diff * 5)) + (defender.boss ? 40 : defender.general ? 20 : 0);
  return exp;
}

// Adds experience; returns the level-ups it caused.
export function addExp(unit, amount) {
  const ups = [];
  if (unit.side !== 'player' || unit.lv >= MAX_LEVEL) return ups;
  unit.exp += Math.round(amount);
  while (unit.exp >= LEVEL_EXP && unit.lv < MAX_LEVEL) {
    unit.exp -= LEVEL_EXP;
    const before = baseStats(unit.id, unit.lv, unit.heroStage);
    const previousRank = classRank(unit.cls, unit.lv);
    const spellsBefore = learnedSpells(unit.lv);
    unit.lv += 1;
    const after = baseStats(unit.id, unit.lv, unit.heroStage);
    const gains = {};
    for (const stat of ['maxHp', 'atk', 'def', 'int', 'maxSp']) gains[stat] = after[stat] - before[stat];
    unit.stats = { ...unit.stats, ...Object.fromEntries(Object.entries(gains).map(([stat, gain]) => [stat, unit.stats[stat] + gain])) };
    unit.hp = Math.min(unit.stats.maxHp, unit.hp + gains.maxHp);
    unit.sp = Math.min(unit.stats.maxSp, unit.sp + gains.maxSp);
    const learned = unit.trait === 'skybook' ? learnedSpells(unit.lv).filter(id => !spellsBefore.includes(id)) : [];
    const rank = classRank(unit.cls, unit.lv);
    const promotion = rank > previousRank ? promotionPath(unit.cls, unit.id)[rank - 1].name : null;
    ups.push({ lv: unit.lv, gains, learned, promotion });
  }
  if (unit.lv >= MAX_LEVEL) unit.exp = 0;
  return ups;
}
