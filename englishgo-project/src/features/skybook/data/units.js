// Each unit type has fixed personal abilities (1–100). Its class and these
// abilities determine battle stats. Scenarios and saves can override its
// joining level. `sprite` and `portrait` name files under /images/skybook/.
// The protagonist's sprite and portrait depend on the player's choice.
// `generic` troops are unnamed soldiers: their retreat does not lower the rank.
// `promotions` gives a named hero a line of its own in place of the class's
// common one (see data/progression.js); their weapons are in data/weapons.js.
export const UNITS = {
  hero: {
    name: '{name}', title: '行軍參謀', cls: 'sage', trait: 'skybook', lv: 3,
    abilities: { strength: 34, leadership: 63, intelligence: 94 },
    sprite: 'hero', portrait: 'hero',
  },
  liubei: {
    name: '劉備', zi: '玄德', cls: 'lord', trait: 'benevolence', lv: 3, hpBonus: 6,
    abilities: { strength: 75, leadership: 88, intelligence: 80 },
    promotions: [{ name: '義勇統帥', gains: { atk: 1, def: 2 } }, { name: '仁德之君', gains: { def: 1, int: 3 } }],
    sprite: 'liubei', portrait: 'liubei',
  },
  guanyu: {
    name: '關羽', zi: '雲長', cls: 'cavalry', trait: 'slayer', lv: 6, hpBonus: 10,
    abilities: { strength: 98, leadership: 95, intelligence: 78 },
    promotions: [{ name: '偃月騎將', gains: { atk: 2, def: 1 } }, { name: '武聖', gains: { atk: 3, def: 2 } }],
    sprite: 'guanyu', portrait: 'guanyu',
  },
  zhangfei: {
    name: '張飛', zi: '翼德', cls: 'infantry', trait: 'roar', lv: 6, hpBonus: 12,
    abilities: { strength: 99, leadership: 82, intelligence: 36 },
    promotions: [{ name: '燕人猛將', gains: { atk: 2, def: 1 } }, { name: '萬人敵', gains: { atk: 3, def: 2 } }],
    sprite: 'zhangfei', portrait: 'zhangfei',
  },
  zoujing: {
    name: '鄒靖', title: '校尉', cls: 'cavalry', lv: 5, hpBonus: 4,
    abilities: { strength: 72, leadership: 76, intelligence: 64 },
    sprite: 'zoujing', portrait: 'zoujing',
  },
  // Jian Yong, a Zhuo man and Liu Bei's friend from boyhood, followed him from
  // the first day. A talker rather than a fighter: he carries a light crossbow
  // and can talk refugees into laying down their hoes.
  jianyong: {
    name: '簡雍', zi: '憲和', cls: 'archer', trait: 'eloquence', lv: 2,
    abilities: { strength: 50, leadership: 56, intelligence: 78 },
    promotions: [{ name: '從事中郎', gains: { atk: 1, int: 2 } }, { name: '昭德將軍', gains: { atk: 2, def: 1, int: 1 } }],
    sprite: 'jianyong', portrait: 'jianyong',
  },
  han_archer: {
    name: '官軍弩手', title: '弓兵', generic: true, cls: 'archer', lv: 4,
    abilities: { strength: 56, leadership: 53, intelligence: 46 },
    sprite: 'han_archer', portrait: 'han_soldier',
  },
  han_soldier: {
    name: '青州守軍', title: '步兵', generic: true, cls: 'infantry', lv: 5,
    abilities: { strength: 52, leadership: 58, intelligence: 40 },
    sprite: 'han_soldier', portrait: 'han_soldier',
  },
  han_rider: {
    name: '官軍騎兵', title: '騎兵', generic: true, cls: 'cavalry', lv: 5,
    abilities: { strength: 58, leadership: 50, intelligence: 42 },
    sprite: 'han_rider', portrait: 'han_soldier',
  },
  elder: {
    name: '王老伯', title: '百姓', cls: 'civilian', lv: 1,
    abilities: { strength: 17, leadership: 33, intelligence: 58 },
    sprite: 'villager', portrait: 'villager',
  },
  lian: {
    name: '阿蓮', title: '百姓', cls: 'civilian', lv: 1,
    abilities: { strength: 12, leadership: 18, intelligence: 42 },
    sprite: 'farmgirl', portrait: 'farmgirl',
  },

  yt_soldier: {
    name: '黃巾兵', cls: 'infantry', hpBonus: -6,
    abilities: { strength: 43, leadership: 31, intelligence: 29 },
    sprite: 'yt_soldier', portrait: 'rebel',
  },
  yt_archer: {
    name: '黃巾弓手', cls: 'archer', hpBonus: -4,
    abilities: { strength: 45, leadership: 34, intelligence: 35 },
    sprite: 'yt_archer', portrait: 'rebel',
  },
  yt_rider: {
    name: '黃巾騎兵', cls: 'cavalry', hpBonus: -6,
    abilities: { strength: 54, leadership: 42, intelligence: 32 },
    sprite: 'yt_rider', portrait: 'rebel',
  },
  yt_taoist: {
    name: '黃巾道士', cls: 'taoist', trait: 'talisman',
    abilities: { strength: 30, leadership: 48, intelligence: 74 },
    sprite: 'yt_taoist', portrait: 'taoist',
  },
  refugee: {
    name: '流民', cls: 'peasant', trait: 'surrender',
    abilities: { strength: 32, leadership: 22, intelligence: 34 },
    sprite: 'refugee', portrait: 'rebel',
  },
  yt_brute: {
    name: '黃巾力士', cls: 'brute', hpBonus: -4,
    abilities: { strength: 64, leadership: 35, intelligence: 23 },
    sprite: 'yt_brute', portrait: 'rebel',
  },
  leihu: {
    name: '雷虎', title: '黃巾頭目', cls: 'infantry', lv: 3, general: true, hpBonus: 16,
    abilities: { strength: 69, leadership: 53, intelligence: 36 },
    sprite: 'leihu', portrait: 'leihu',
  },
  dengmao: {
    name: '鄧茂', title: '黃巾副將', cls: 'cavalry', lv: 6, general: true, hpBonus: 12,
    abilities: { strength: 77, leadership: 60, intelligence: 39 },
    sprite: 'dengmao', portrait: 'dengmao',
  },
  cheng: {
    name: '程遠志', title: '黃巾大將', cls: 'cavalry', lv: 8, general: true, boss: true, hpBonus: 24,
    abilities: { strength: 80, leadership: 73, intelligence: 55 },
    sprite: 'cheng', portrait: 'cheng',
  },
  guanhai: {
    name: '管亥', title: '黃巾渠帥', cls: 'brute', lv: 10, general: true, boss: true, hpBonus: 18,
    abilities: { strength: 90, leadership: 64, intelligence: 33 },
    sprite: 'guanhai', portrait: 'guanhai',
  },
  bocai: {
    name: '波才', title: '黃巾渠帥', cls: 'cavalry', lv: 10, general: true, hpBonus: 14,
    abilities: { strength: 80, leadership: 66, intelligence: 40 },
    sprite: 'bocai', portrait: 'bocai',
  },
  zhangliang: {
    name: '張梁', title: '人公將軍', cls: 'taoist', trait: 'talisman', lv: 12, general: true, boss: true, hpBonus: 26,
    abilities: { strength: 52, leadership: 72, intelligence: 86 },
    sprite: 'zhangliang', portrait: 'zhangliang',
  },
  // A guest: he rides with Liu Bei for part of the Yingchuan fire attack.
  caocao: {
    name: '曹操', zi: '孟德', title: '騎都尉', cls: 'cavalry', lv: 11, hpBonus: 8,
    abilities: { strength: 72, leadership: 96, intelligence: 91 },
    sprite: 'caocao', portrait: 'caocao',
  },
  // Guests at Guangzong: the routed general Liu Bei rescues, and what is left of his guard.
  dongzhuo: {
    name: '董卓', zi: '仲穎', title: '中郎將', cls: 'cavalry', trait: 'tyrant', lv: 12, hpBonus: 18,
    abilities: { strength: 86, leadership: 70, intelligence: 60 },
    sprite: 'dongzhuo', portrait: 'dongzhuo',
  },
  liang_rider: {
    name: '西涼騎兵', title: '騎兵', generic: true, cls: 'cavalry', lv: 8,
    abilities: { strength: 60, leadership: 46, intelligence: 32 },
    sprite: 'liang_rider', portrait: 'han_soldier',
  },
  zhangjiao: {
    name: '張角', title: '天公將軍', cls: 'taoist', trait: 'talisman', lv: 13, general: true, boss: true, hpBonus: 32,
    abilities: { strength: 46, leadership: 88, intelligence: 92 },
    sprite: 'zhangjiao', portrait: 'zhangjiao',
  },
  zhangbao: {
    name: '張寶', title: '地公將軍', cls: 'taoist', trait: 'talisman', lv: 13, general: true, boss: true, hpBonus: 30,
    abilities: { strength: 58, leadership: 70, intelligence: 92 },
    sprite: 'zhangbao', portrait: 'zhangbao',
  },
  gaosheng: {
    name: '高昇', title: '黃巾部將', cls: 'cavalry', lv: 12, general: true, hpBonus: 12,
    abilities: { strength: 78, leadership: 50, intelligence: 30 },
    sprite: 'gaosheng', portrait: 'gaosheng',
  },
  // The last Yellow Turban chiefs, holding Wancheng.
  hanzhong: {
    name: '韓忠', title: '黃巾渠帥', cls: 'infantry', lv: 13, general: true, boss: true, hpBonus: 28,
    abilities: { strength: 74, leadership: 66, intelligence: 45 },
    sprite: 'hanzhong', portrait: 'hanzhong',
  },
  zhaohong: {
    name: '趙弘', title: '黃巾渠帥', cls: 'cavalry', lv: 15, general: true, boss: true, hpBonus: 34,
    abilities: { strength: 84, leadership: 70, intelligence: 46 },
    sprite: 'zhaohong', portrait: 'zhaohong',
  },
  sunzhong: {
    name: '孫仲', title: '黃巾渠帥', cls: 'infantry', lv: 13, general: true, hpBonus: 12,
    abilities: { strength: 70, leadership: 58, intelligence: 40 },
    sprite: 'sunzhong', portrait: 'sunzhong',
  },
  // A guest at Wancheng: the Tiger of Jiangdong scales walls (move type 'climb').
  sunjian: {
    name: '孫堅', zi: '文臺', title: '佐軍司馬', cls: 'infantry', move: 'climb', trait: 'climb', lv: 14, hpBonus: 10,
    abilities: { strength: 92, leadership: 90, intelligence: 75 },
    sprite: 'sunjian', portrait: 'sunjian',
  },
  wu_soldier: {
    name: '江東子弟', title: '步兵', generic: true, cls: 'infantry', lv: 11,
    abilities: { strength: 60, leadership: 55, intelligence: 40 },
    sprite: 'wu_soldier', portrait: 'wu_soldier',
  },
  // Conjured at Zhang Bao's altars; they fall back into paper when their altar breaks.
  paper_soldier: {
    name: '紙人兵', title: '妖術', cls: 'infantry', trait: 'paper', hpBonus: -34,
    abilities: { strength: 46, leadership: 20, intelligence: 10 },
    sprite: 'paper_soldier', portrait: 'taoist',
  },
};

// Speakers in story scenes who never appear as units.
export const SPEAKERS = {
  narrator: { name: '' },
  voice: { name: '？？？' },
  villager: { name: '村民', portrait: 'villager' },
  rebel: { name: '黃巾兵', portrait: 'rebel' },
  taoist: { name: '黃巾道士', portrait: 'taoist' },
  gongjing: { name: '龔景', portrait: 'gongjing' },
  messenger: { name: '信使', portrait: 'han_soldier' },
  luzhi: { name: '盧植', portrait: 'luzhi' },
  huangfusong: { name: '皇甫嵩', portrait: 'huangfusong' },
  zhujun: { name: '朱儁', portrait: 'zhujun' },
  trio: { name: '劉備・關羽・張飛', portrait: 'liubei' },
};
