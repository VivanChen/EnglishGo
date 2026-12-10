// Who carries which weapon and armour, in battle and between battles.
//
// The army's gear lives in save.armory, keyed by a uid: { item, lv, exp }.
// A roster entry names the uid in each slot (roster[id].weapon / .armor);
// with none named, a unit carries its default: its forged weapon if it has
// one, else its own standard issue (uid `${id}:weapon`). Gear nobody has used
// yet is not stored: it is issued at the level its bearer's level calls for.
import { CLASS_GEAR, GEAR, GEAR_KINDS, MAX_GEAR_LEVEL, gearLevelFor, gearNeed, slotOf } from '../data/gear.js';
import { SCENARIOS } from '../data/scenarios.js';
import { CAMPAIGN } from '../data/story.js';
import { UNITS } from '../data/units.js';
import { weaponsAt } from '../data/weapons.js';
import { treasureBearers } from './treasures.js';

export const SLOTS = ['weapon', 'armor'];

const kindsFor = (id, slot) => CLASS_GEAR[UNITS[id]?.cls]?.[slot] || [];
const basicOf = kind => Object.keys(GEAR).find(item => GEAR[item].basic && GEAR[item].kind === kind) || null;

// Whether unit `id` can use `item` in `slot`: a hero's own gear only its
// owner; anything else if its class wields that kind.
export function canWield(id, item, slot = slotOf(item)) {
  const gear = GEAR[item];
  if (!gear || slotOf(item) !== slot || UNITS[id]?.gear === false) return false;
  if (gear.owner) return gear.owner === id;
  return kindsFor(id, slot).includes(gear.kind);
}

export const basicUid = (id, slot) => `${id}:${slot}`;
export const basicItem = (id, slot) => (UNITS[id]?.gear === false ? null : basicOf(kindsFor(id, slot)[0]));

// What a unit of the computer's carries: its own named gear, an officer's
// prize gear, else standard issue, at the level its own level calls for.
// The Yellow Turbans are farmers with makeshift arms: theirs is a level worse.
export function issuedKit(id, lv, rebel = false) {
  const kit = {};
  for (const slot of SLOTS) {
    const own = Object.keys(GEAR).find(item => slotOf(item) === slot && (GEAR[item].owner === id || GEAR[item].from === id));
    const item = own || basicItem(id, slot);
    kit[slot] = item ? { item, lv: Math.max(1, gearLevelFor(lv) - (rebel ? 1 : 0)), exp: 0 } : null;
  }
  return kit;
}

// A hero's own gear grows with him: never below the level his standard
// issue would come at, so it stays his best choice however high he climbs.
export const ownFloor = (gear, bearerLv) => (GEAR[gear?.item]?.owner && gear.lv < gearLevelFor(bearerLv)
  ? { ...gear, lv: gearLevelFor(bearerLv), exp: 0 } : gear);

// The gear one of ours goes into battle with. `forged` lists the brothers'
// weapons made so far; `lv` sets the level of gear issued fresh.
export function kitFor(id, { entry = {}, armory = {}, forged = [], lv = 1 } = {}) {
  const kit = {};
  for (const slot of SLOTS) {
    const own = slot === 'weapon' ? forged.find(item => GEAR[item]?.owner === id) : null;
    const chosen = entry[slot];
    const uid = chosen && armory[chosen] && canWield(id, armory[chosen].item, slot) ? chosen : own || basicUid(id, slot);
    const stored = armory[uid];
    const item = stored?.item || (uid === own ? own : basicItem(id, slot));
    kit[slot] = item ? ownFloor({ uid, item, lv: stored?.lv || gearLevelFor(lv), exp: stored?.exp || 0 }, lv) : null;
  }
  return kit;
}

// Adds exp to a unit's gear; returns the levels it reached.
export function trainGear(unit, slot, amount) {
  const gear = unit?.[slot];
  if (!gear || amount <= 0 || gear.lv >= MAX_GEAR_LEVEL) return [];
  const reached = [];
  gear.exp += amount;
  while (gear.lv < MAX_GEAR_LEVEL && gear.exp >= gearNeed(gear.lv)) {
    gear.exp -= gearNeed(gear.lv);
    gear.lv += 1;
    reached.push(gear.lv);
  }
  if (gear.lv >= MAX_GEAR_LEVEL) gear.exp = 0;
  return reached;
}

// The gear our troops carried out of a battle we won, what was seized from
// the rebel officers and the battle's gifts, added to the armory.
export function armoryAfter(state, armory = {}) {
  const next = { ...armory };
  for (const unit of state.units.filter(other => other.side === 'player' && !other.ally)) {
    for (const slot of SLOTS) {
      const gear = unit[slot];
      if (gear?.uid) next[gear.uid] = { item: gear.item, lv: gear.lv, exp: gear.exp };
    }
  }
  for (const gear of [...(state.loot || []), ...battleGifts(state.id)]) {
    if (!next[gear.uid]) next[gear.uid] = { item: gear.item, lv: gear.lv, exp: gear.exp };
  }
  return next;
}

// What a victory in battle `id` brings besides what is seized in it.
export const battleGifts = id => Object.keys(GEAR).filter(item => GEAR[item].gift === id)
  .map(item => ({ uid: `${id}:${item}`, item, lv: 1, exp: 0 }));

// ─── Between battles ──────────────────────────────────────────────────────

// The battle the campaign is heading to next, if a briefing leads to it.
const upcomingBattle = save => {
  const entry = CAMPAIGN[save.step];
  return entry?.type === 'briefing' || entry?.type === 'battle' ? SCENARIOS[entry.id] : null;
};

// The units whose gear the player sorts out: our own troops, not the guests
// fighting under their own banners in the coming battle.
export function gearBearers(save) {
  const battle = upcomingBattle(save);
  const guests = battle?.allies || {};
  return treasureBearers(save).filter(id => !guests[id] && !battle?.guests?.includes(id) && !guestOnly(id) && kindsFor(id, 'weapon').length);
}

// Guests in every battle they fight in (older saves may list them in the roster).
const guestOnly = id => Object.values(SCENARIOS).every(scenario => scenario.allies?.[id] || scenario.guests?.includes(id)
  || ![...scenario.deploy, ...(scenario.reserve || [])].some(entry => entry.id === id));

// A bearer's level now: saved, else the level the coming battle brings him at.
export function bearerLevel(save, id) {
  const deployed = upcomingBattle(save)?.deploy.find(entry => entry.id === id);
  return save.roster?.[id]?.lv ?? deployed?.lv ?? UNITS[id]?.lv ?? 1;
}

export const kitOf = (save, id) => kitFor(id, {
  entry: save.roster?.[id], armory: save.armory, forged: weaponsAt(save.step), lv: bearerLevel(save, id),
});

// Every piece of gear the army owns that is not someone's standard issue.
export function sharedGear(save) {
  const owned = { ...(save.armory || {}) };
  for (const item of weaponsAt(save.step)) if (!owned[item]) owned[item] = { item, lv: gearLevelFor(bearerLevel(save, GEAR[item].owner)), exp: 0 };
  return Object.entries(owned).filter(([, gear]) => GEAR[gear.item] && !GEAR[gear.item].basic)
    .map(([uid, gear]) => ({ uid, ...ownFloor(gear, bearerLevel(save, GEAR[gear.item].owner)) }));
}

// Who is carrying `uid` in `slot` now, if anyone.
export const holderOf = (save, uid, slot) => gearBearers(save).find(id => kitOf(save, id)[slot]?.uid === uid) || null;

// What `id` could carry in `slot`: his own standard issue and any shared gear he can wield.
export function gearChoices(save, id, slot) {
  const own = kitOf(save, id)[slot];
  const basic = basicItem(id, slot);
  const choices = [];
  const issue = basicUid(id, slot);
  if (basic) choices.push({ uid: issue, item: basic, lv: save.armory?.[issue]?.lv || (own?.uid === issue ? own.lv : gearLevelFor(bearerLevel(save, id))), exp: save.armory?.[issue]?.exp || 0 });
  for (const gear of sharedGear(save)) if (canWield(id, gear.item, slot)) choices.push(gear);
  return choices;
}

// Hands `uid` to `id`. Whoever carried it falls back to his own default.
export function equipGear(save, id, slot, uid) {
  if (!gearBearers(save).includes(id) || !gearChoices(save, id, slot).some(gear => gear.uid === uid)) return save;
  const roster = { ...save.roster };
  const armory = { ...(save.armory || {}) };
  for (const other of gearBearers(save)) {
    if (other !== id && kitOf(save, other)[slot]?.uid === uid) {
      const kept = kitOf(save, other)[slot];
      roster[other] = { ...roster[other], [slot]: null };
      // The one left behind keeps what the shared piece had learned.
      if (kept && !armory[kept.uid]) armory[kept.uid] = { item: kept.item, lv: kept.lv, exp: kept.exp };
    }
  }
  // Remember gear issued fresh, so its level does not move with its bearer's.
  const current = kitOf(save, id)[slot];
  if (current && !armory[current.uid]) armory[current.uid] = { item: current.item, lv: current.lv, exp: current.exp };
  const chosen = gearChoices(save, id, slot).find(gear => gear.uid === uid);
  if (!armory[uid]) armory[uid] = { item: chosen.item, lv: chosen.lv, exp: chosen.exp };
  roster[id] = { ...roster[id], [slot]: uid };
  return { ...save, roster, armory };
}

export const kindName = item => GEAR_KINDS[GEAR[item]?.kind]?.name || '';

// ─── Melting down ─────────────────────────────────────────────────────────

// What melting a piece down is worth to the gear its iron goes into: more
// for a stronger piece, and more again for one already trained.
export const smeltExp = gear => {
  const item = GEAR[gear?.item];
  return item ? 4 * (item.atk || item.def || item.int || 0) + 6 * ((gear.lv || 1) - 1) : 0;
};

// Shared gear nobody is carrying, a hero's own excepted: what can be melted.
export const idleGear = save => sharedGear(save)
  .filter(gear => !GEAR[gear.item].owner && !holderOf(save, gear.uid, slotOf(gear.item)));

// Who could take in the iron of `uid`: whoever carries gear in that slot
// that can still grow.
export function smeltTargets(save, uid) {
  const gear = idleGear(save).find(other => other.uid === uid);
  if (!gear) return [];
  const slot = slotOf(gear.item);
  return gearBearers(save).filter(id => {
    const current = kitOf(save, id)[slot];
    return current && current.lv < MAX_GEAR_LEVEL;
  });
}

// Melts the idle piece `uid` into what `id` carries in its slot: the piece is
// gone, and its worth in exp goes to that gear.
export function smeltGear(save, uid, id) {
  if (!smeltTargets(save, uid).includes(id)) return save;
  const gear = idleGear(save).find(other => other.uid === uid);
  const slot = slotOf(gear.item);
  const unit = { [slot]: { ...kitOf(save, id)[slot] } };
  trainGear(unit, slot, smeltExp(gear));
  const armory = { ...save.armory };
  delete armory[uid];
  const { uid: target, item, lv, exp } = unit[slot];
  armory[target] = { item, lv, exp };
  return { ...save, armory };
}
