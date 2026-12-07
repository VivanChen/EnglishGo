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
    name: '鼓舞', en: 'Rally', cost: 6, range: [0, 2], target: 'ally', learn: 4,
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
  marchMap: { name: '涿郡行軍圖', text: '熟悉鄉間小徑，移動力 +1。', source: '在涿郡擊退雷虎', mov: 1 },
  peachKnot: { name: '桃園同心結', text: '我方回合開始時，若身旁有友軍，恢復 6 點兵力。', source: '在桃園立下誓言', adjacentHeal: 6 },
  notes: { name: '軍師筆札', text: '策略力 +4，增強烈火、回春及抵禦策略的能力。', source: '在營中答對張飛的三道考題', int: 4 },
  mirror: { name: '護心鏡', en: 'Heart Mirror', text: '一面古舊的銅鏡，貼身佩戴。防禦 +4。', source: '在大興山西側古樹下結束行動', def: 4 },
  warDrum: { name: '破陣戰鼓', en: 'War Drum', text: '黃巾軍的牛皮大鼓，擂起來士氣大振。攻擊 +3。', source: '在青州東牆邊的黃巾營寨結束行動', atk: 3 },
  fireCloth: {
    name: '火浣布', en: 'Fireproof Cloth', text: '傳說中要用火來洗的布，火燒不壞。防禦 +2，站在火裡也不會被燒傷。',
    source: '在潁川東邊的古廟結束行動', def: 2, fireproof: true,
  },
  luzhiNotes: {
    name: '盧公手札', en: "Lu Zhi's Notes", text: '盧植在軍中親筆寫下的用兵心得。策略力 +2，我方回合開始時多恢復 2 點天書值。',
    source: '在廣宗城東北的官軍舊營結束行動', int: 2, spRegen: 2,
  },
  peachCharm: {
    name: '桃木護符', en: 'Peachwood Charm', text: '用老桃樹的木頭刻成，專破邪術。防禦 +2，受到符咒妖術的傷害減半。',
    source: '在曲陽西邊的老桃樹下結束行動', def: 2, charmWard: 0.5,
  },
  strawSandals: {
    name: '千里草鞋', en: 'Straw Sandals', text: '一雙編得又密又韌的草鞋——玄德公看了直點頭，說比他當年賣的還好。移動力 +1、防禦 +1。',
    source: '在宛城東南河邊的古樹下結束行動', mov: 1, def: 1,
  },
  tigerHelm: {
    name: '虎頭盔', en: 'Tiger Helm', text: '宛城府庫裡的一頂鐵盔，額上鑄著一隻咆哮的猛虎。攻擊 +1、防禦 +3。',
    source: '在宛城東北的府庫結束行動', atk: 1, def: 3,
  },
};

export const learnedSpells = lv => Object.entries(SPELLS).filter(([, spell]) => spell.learn <= lv).map(([id]) => id);
