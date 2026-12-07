import { CAMPAIGN } from './story.js';

// The sworn brothers' own weapons. Unlike treasures they take no equipment
// slot and cannot change hands: each belongs to one general and is forged in
// the story scene `scene`. `follow` adds a second blow at that share of the
// damage, `crit` adds to the critical rate, `reach` extends the attack range.
export const WEAPONS = {
  twinSwords: {
    owner: 'liubei', name: '雙股劍', en: 'Twin Swords', move: '雙股連斬', scene: 'march', atk: 2, follow: 0.5,
    text: '攻擊 +2。主動攻擊時連斬兩劍，第二劍五成力道。',
  },
  qinglong: {
    owner: 'guanyu', name: '青龍偃月刀', en: 'Green Dragon Blade', move: '青龍偃月斬', scene: 'march', atk: 4, crit: 0.1,
    text: '攻擊 +4，暴擊率 +10%。',
  },
  serpent: {
    owner: 'zhangfei', name: '丈八蛇矛', en: 'Serpent Spear', move: '丈八蛇矛刺', scene: 'march', atk: 2, reach: 2,
    text: '攻擊 +2。攻擊距離 1–2 格，隔一格也能反擊。',
  },
};

export const weaponOf = id => Object.keys(WEAPONS).find(weapon => WEAPONS[weapon].owner === id) || null;

// Weapons forged in the stories finished before campaign `step`.
export function weaponsAt(step) {
  const finished = CAMPAIGN.slice(0, Math.max(0, step || 0));
  return Object.keys(WEAPONS).filter(id => finished.some(entry => entry.type === 'story' && entry.id === WEAPONS[id].scene));
}

export const weaponsForBattle = id => weaponsAt(CAMPAIGN.findIndex(entry => entry.type === 'battle' && entry.id === id));

// What the weapon adds, for cards and the guide.
export function weaponLine(id) {
  const weapon = WEAPONS[id];
  return weapon ? `【${weapon.name}】專屬武器・${weapon.text}` : '';
}
