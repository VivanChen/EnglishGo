// Every unit that can appear on a map. `bonus` is added to the class's base
// stats; `lv` is the level a unit joins at unless the save or scenario says
// otherwise. `sprite` and `portrait` name files under /images/skybook/.
// The protagonist's sprite and portrait depend on the player's choice.
export const UNITS = {
  hero: { name: '{name}', title: '行軍參謀', cls: 'sage', trait: 'skybook', lv: 1, sprite: 'hero', portrait: 'hero' },
  liubei: { name: '劉備', zi: '玄德', cls: 'lord', trait: 'benevolence', lv: 3, bonus: { hp: 6, atk: 1, def: 3, int: 2 }, sprite: 'liubei', portrait: 'liubei' },
  guanyu: { name: '關羽', zi: '雲長', cls: 'cavalry', trait: 'slayer', lv: 6, bonus: { hp: 10, atk: 4, def: 2, int: 2 }, sprite: 'guanyu', portrait: 'guanyu' },
  zhangfei: { name: '張飛', zi: '翼德', cls: 'infantry', trait: 'roar', lv: 6, bonus: { hp: 12, atk: 5, def: 1 }, sprite: 'zhangfei', portrait: 'zhangfei' },
  zoujing: { name: '鄒靖', title: '校尉', cls: 'cavalry', lv: 5, bonus: { hp: 4, atk: 1, def: 2 }, sprite: 'zoujing', portrait: 'zoujing' },
  militia: { name: '鄉勇', title: '步兵', cls: 'infantry', lv: 2, bonus: { hp: -2, atk: -1 }, sprite: 'militia', portrait: 'villager' },
  militia_archer: { name: '鄉勇弓手', title: '弓兵', cls: 'archer', lv: 2, bonus: { hp: -2, atk: -1 }, sprite: 'militia_archer', portrait: 'villager' },
  han_archer: { name: '官軍弩手', title: '弓兵', cls: 'archer', lv: 4, sprite: 'han_archer', portrait: 'zoujing' },
  elder: { name: '王老伯', title: '百姓', cls: 'civilian', lv: 1, sprite: 'villager', portrait: 'villager' },
  lian: { name: '阿蓮', title: '百姓', cls: 'civilian', lv: 1, sprite: 'farmgirl', portrait: 'farmgirl' },

  yt_soldier: { name: '黃巾兵', cls: 'infantry', bonus: { hp: -6, atk: -2, def: -2 }, sprite: 'yt_soldier', portrait: 'rebel' },
  yt_archer: { name: '黃巾弓手', cls: 'archer', bonus: { hp: -4, atk: -2, def: -1 }, sprite: 'yt_archer', portrait: 'rebel' },
  yt_rider: { name: '黃巾騎兵', cls: 'cavalry', bonus: { hp: -6, atk: -2, def: -2 }, sprite: 'yt_rider', portrait: 'rebel' },
  yt_taoist: { name: '黃巾道士', cls: 'taoist', trait: 'talisman', sprite: 'yt_taoist', portrait: 'taoist' },
  refugee: { name: '流民', cls: 'peasant', trait: 'surrender', sprite: 'refugee', portrait: 'rebel' },
  yt_brute: { name: '黃巾力士', cls: 'brute', bonus: { hp: -4, atk: -1 }, sprite: 'yt_brute', portrait: 'rebel' },
  leihu: { name: '雷虎', title: '黃巾頭目', cls: 'infantry', lv: 3, general: true, bonus: { hp: 16, atk: 3, def: 2 }, sprite: 'leihu', portrait: 'leihu' },
  dengmao: { name: '鄧茂', title: '黃巾副將', cls: 'cavalry', lv: 6, general: true, bonus: { hp: 12, atk: 0, def: 2 }, sprite: 'dengmao', portrait: 'dengmao' },
  cheng: { name: '程遠志', title: '黃巾大將', cls: 'cavalry', lv: 8, general: true, boss: true, bonus: { hp: 24, atk: 2, def: 3, int: 2 }, sprite: 'cheng', portrait: 'cheng' },
};

// Speakers in story scenes who never appear as units.
export const SPEAKERS = {
  narrator: { name: '' },
  voice: { name: '？？？' },
  villager: { name: '村民', portrait: 'villager' },
  rebel: { name: '黃巾兵', portrait: 'rebel' },
  taoist: { name: '黃巾道士', portrait: 'taoist' },
  trio: { name: '劉備・關羽・張飛', portrait: 'liubei' },
};
