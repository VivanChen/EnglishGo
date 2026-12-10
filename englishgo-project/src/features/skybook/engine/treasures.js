import { CLASSES } from '../data/classes.js';
import { SCENARIOS } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN } from '../data/story.js';
import { UNITS } from '../data/units.js';

export function collectTreasures(...groups) {
  return [...new Set(groups.flat().filter(id => Object.hasOwn(EQUIPS, id)))];
}

export function ownedTreasures(save) {
  const storyRewards = CAMPAIGN.slice(0, save.step || 0).map(entry => entry.treasure);
  const equipped = Object.values(save.roster || {}).map(unit => unit.equip);
  return collectTreasures(save.treasures, equipped, storyRewards);
}

export function treasureBearers(save) {
  const entry = CAMPAIGN[save.step];
  const battle = entry?.type === 'briefing' ? SCENARIOS[entry.id] : null;
  // Guests (scenario.guests) carry only their own kit.
  const upcoming = (battle?.deploy || []).filter(unit => !battle.guests?.includes(unit.id));
  const ids = [...Object.keys(save.roster || {}), ...upcoming.map(unit => unit.id)];
  return [...new Set(ids)].filter(id => UNITS[id] && CLASSES[UNITS[id].cls].kind !== 'civ');
}

// A treasure has one owner at most. Replacing a slot returns its old item to the collection.
export function assignTreasure(save, item, bearer) {
  const treasures = ownedTreasures(save);
  if (!treasures.includes(item) || (bearer && !treasureBearers(save).includes(bearer))) return save;
  const roster = { ...save.roster };
  for (const [id, unit] of Object.entries(roster)) {
    if (unit.equip === item) roster[id] = { ...unit, equip: null };
  }
  if (bearer) roster[bearer] = { ...roster[bearer], equip: item };
  return { ...save, treasures, roster };
}
