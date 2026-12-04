// Skybook spells. The protagonist learns them by level. `power` scales
// with Intelligence; how well the word is answered scales the result
// (see SPELL_POWER).
export const SPELLS = {
  fire: {
    name: '烈火', en: 'Fire', cost: 6, range: [1, 3], target: 'enemy', learn: 1,
    text: '在 3 格內燃起烈火。樹林裡威力 ×1.3，水邊減弱。',
  },
  heal: {
    name: '回春', en: 'Heal', cost: 5, range: [0, 2], target: 'ally', learn: 1,
    text: '恢復 2 格內一名友軍（或自己）的兵力。',
  },
  rally: {
    name: '鼓舞', en: 'Rally', cost: 6, range: [0, 2], target: 'ally', learn: 3,
    text: '2 格內一名友軍攻擊 +20%，持續到下下個我方回合。',
  },
};

// How a cast went: a full-power spelled word, a chosen word, or a miss.
export const SPELL_POWER = { full: 1.4, normal: 1, weak: 0.5 };

export const ITEMS = {
  herb: { name: '傷藥', en: 'Herbs', text: '恢復自己或相鄰友軍 40% 兵力。', heal: 0.4, range: [0, 1] },
  tonic: { name: '清心丹', en: 'Tonic', text: '恢復自己或相鄰友軍 12 點天書值。', sp: 12, range: [0, 1] },
};

export const EQUIPS = {
  mirror: { name: '護心鏡', en: 'Heart Mirror', text: '一面古舊的銅鏡，貼身佩戴。防禦 +4。', def: 4 },
};

export const learnedSpells = lv => Object.entries(SPELLS).filter(([, spell]) => spell.learn <= lv).map(([id]) => id);
