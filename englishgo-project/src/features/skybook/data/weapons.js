import { CAMPAIGN } from './story.js';
import { GEAR, gearStats } from './gear.js';

// The weapons a story scene forges: the sworn brothers' own (see data/gear.js).
// Each belongs to one hero and takes that hero's weapon slot once forged.
export const WEAPONS = Object.fromEntries(Object.entries(GEAR).filter(([, item]) => item.scene));

export const weaponOf = id => Object.keys(WEAPONS).find(weapon => WEAPONS[weapon].owner === id) || null;

// Weapons forged in the stories finished before campaign `step`.
export function weaponsAt(step) {
  const finished = CAMPAIGN.slice(0, Math.max(0, step || 0));
  return Object.keys(WEAPONS).filter(id => finished.some(entry => entry.type === 'story' && entry.id === WEAPONS[id].scene));
}

export const weaponsForBattle = id => weaponsAt(CAMPAIGN.findIndex(entry => entry.type === 'battle' && entry.id === id));

// What the weapon adds, for the guide.
export function weaponLine(id) {
  const weapon = WEAPONS[id];
  return weapon ? `【${weapon.name}】專屬武器・${gearStats({ item: id, lv: 1 })}。${weapon.text}` : '';
}
