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
    name: '劉備', zi: '玄德', cls: 'lord', trait: 'benevolence', bond: 'oath', lv: 3, hpBonus: 6,
    abilities: { strength: 75, leadership: 88, intelligence: 80 },
    promotions: [
      { name: '義勇統帥', gains: { atk: 1, def: 2 } }, { name: '平原相', gains: { def: 1, int: 3 } },
      { name: '豫州牧', gains: { atk: 2, def: 2, int: 1 } }, { name: '左將軍', gains: { atk: 2, def: 2, int: 2 } },
      { name: '仁德之君', gains: { atk: 3, def: 3, int: 3 } },
    ],
    sprite: 'liubei', portrait: 'liubei',
  },
  guanyu: {
    name: '關羽', zi: '雲長', cls: 'cavalry', trait: 'slayer', lv: 6, hpBonus: 10,
    abilities: { strength: 98, leadership: 95, intelligence: 78 },
    promotions: [
      { name: '偃月騎將', gains: { atk: 2, def: 1 } }, { name: '別部司馬', gains: { atk: 3, def: 2 } },
      { name: '盪寇將軍', gains: { atk: 3, def: 2 } }, { name: '前將軍', gains: { atk: 4, def: 3 } },
      { name: '武聖', gains: { atk: 6, def: 3 } },
    ],
    sprite: 'guanyu', portrait: 'guanyu',
  },
  zhangfei: {
    name: '張飛', zi: '翼德', cls: 'infantry', trait: 'roar', lv: 6, hpBonus: 12,
    abilities: { strength: 99, leadership: 82, intelligence: 36 },
    promotions: [
      { name: '燕人猛將', gains: { atk: 2, def: 1 } }, { name: '中郎將', gains: { atk: 3, def: 2 } },
      { name: '征虜將軍', gains: { atk: 3, def: 3 } }, { name: '右將軍', gains: { atk: 4, def: 3 } },
      { name: '萬人敵', gains: { atk: 5, def: 4 } },
    ],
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
    promotions: [
      { name: '從事中郎', gains: { atk: 1, int: 2 } }, { name: '縱橫說客', gains: { atk: 2, def: 1, int: 1 } },
      { name: '昭德將軍', gains: { atk: 2, def: 2, int: 1 } }, { name: '談笑名士', gains: { atk: 2, def: 2, int: 2 } },
      { name: '蜀漢元老', gains: { atk: 3, def: 3, int: 2 } },
    ],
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
  // Chapter 4, Anxi: the inspector who came to squeeze the county, and his escort.
  // They are government men in government red, but they take his orders.
  duyou: {
    name: '督郵', title: '郡府督郵', cls: 'infantry', lv: 13, general: true, boss: true, hpBonus: 6,
    abilities: { strength: 38, leadership: 45, intelligence: 62 },
    sprite: 'duyou', portrait: 'duyou',
  },
  escort: {
    name: '督郵親兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -4,
    abilities: { strength: 50, leadership: 44, intelligence: 34 },
    sprite: 'han_soldier', portrait: 'han_soldier',
  },
  escort_rider: {
    name: '督郵騎從', title: '騎兵', generic: true, cls: 'cavalry', hpBonus: -6,
    abilities: { strength: 55, leadership: 40, intelligence: 32 },
    sprite: 'han_rider', portrait: 'han_soldier',
  },
  escort_archer: {
    name: '督郵弩手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -4,
    abilities: { strength: 50, leadership: 38, intelligence: 36 },
    sprite: 'han_archer', portrait: 'han_soldier',
  },
  // The county elders who came to plead for Liu Bei and were beaten at the gate.
  fulao: {
    name: '安喜父老', title: '百姓', generic: true, cls: 'civilian', lv: 6,
    abilities: { strength: 20, leadership: 40, intelligence: 50 },
    sprite: 'villager', portrait: 'villager',
  },
  // Chapter 4, Yuyang: Zhang Chun's rebellion and his Wuhuan riders.
  zhangchun: {
    name: '張純', title: '彌天將軍', cls: 'cavalry', lv: 16, general: true, boss: true, hpBonus: 32,
    abilities: { strength: 82, leadership: 74, intelligence: 58 },
    sprite: 'zhangchun', portrait: 'zhangchun',
  },
  // The Wuhuan chieftain. Liu Yu means to make peace with him, not war.
  qiuliju: {
    name: '丘力居', title: '烏桓大人', cls: 'horsebow', lv: 15, general: true, hpBonus: 16,
    abilities: { strength: 80, leadership: 78, intelligence: 52 },
    sprite: 'qiuliju', portrait: 'qiuliju',
  },
  wuhuan_rider: {
    name: '烏桓騎射', title: '騎射', generic: true, cls: 'horsebow', hpBonus: -4,
    abilities: { strength: 56, leadership: 40, intelligence: 30 },
    sprite: 'wuhuan_rider', portrait: 'wuhuan_rider',
  },
  zc_soldier: {
    name: '叛軍步兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -4,
    abilities: { strength: 50, leadership: 42, intelligence: 30 },
    sprite: 'zc_soldier', portrait: 'zc_soldier',
  },
  // Chapter 5: Dong Zhuo's Xiliang army at Sishui and Hulao, and Gongsun Zan's
  // white-horse riders who fight beside us.
  huaxiong: {
    name: '華雄', title: '驍騎校尉', cls: 'cavalry', lv: 18, general: true, boss: true, hpBonus: 30,
    abilities: { strength: 90, leadership: 72, intelligence: 40 },
    sprite: 'huaxiong', portrait: 'huaxiong',
  },
  huzhen: {
    name: '胡軫', title: '西涼部將', cls: 'infantry', lv: 16, general: true, hpBonus: 14,
    abilities: { strength: 74, leadership: 66, intelligence: 48 },
    sprite: 'huzhen', portrait: 'huzhen',
  },
  // Peerless (combat.js): alone against him, a blow lands at half strength.
  lubu: {
    name: '呂布', zi: '奉先', title: '中郎將', cls: 'cavalry', trait: 'peerless', lv: 17, general: true, boss: true, hpBonus: 50,
    abilities: { strength: 100, leadership: 82, intelligence: 30 },
    sprite: 'lubu', portrait: 'lubu',
  },
  gongsunzan: {
    name: '公孫瓚', zi: '伯珪', title: '北平太守', cls: 'cavalry', lv: 17, hpBonus: 16,
    abilities: { strength: 82, leadership: 80, intelligence: 66 },
    sprite: 'gongsunzan', portrait: 'gongsunzan',
  },
  baima: {
    name: '白馬義從', title: '騎射', generic: true, cls: 'horsebow', hpBonus: -2,
    abilities: { strength: 64, leadership: 56, intelligence: 36 },
    sprite: 'baima', portrait: 'baima',
  },
  xl_soldier: {
    name: '西涼步兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -2,
    abilities: { strength: 58, leadership: 46, intelligence: 32 },
    sprite: 'xl_soldier', portrait: 'xl_soldier',
  },
  xl_archer: {
    name: '西涼弩手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -4,
    abilities: { strength: 54, leadership: 42, intelligence: 36 },
    sprite: 'xl_archer', portrait: 'xl_soldier',
  },
  // Chapter 6: Gongsun Zan's war with Yuan Shao, and the young spearman from
  // Changshan who left Yuan Shao for him. Zhao Yun fights beside us as a guest
  // (scenario.guests): we command him, but he serves under his own banner.
  zhaoyun: {
    name: '趙雲', zi: '子龍', title: '常山義士', cls: 'cavalry', trait: 'dauntless', lv: 18, hpBonus: 12,
    abilities: { strength: 96, leadership: 90, intelligence: 76 },
    promotions: [
      { name: '常山槍騎', gains: { atk: 2, def: 1 } }, { name: '主騎', gains: { atk: 3, def: 2 } },
      { name: '牙門將軍', gains: { atk: 3, def: 2 } }, { name: '翊軍將軍', gains: { atk: 4, def: 3 } },
      { name: '常勝將軍', gains: { atk: 5, def: 4 } },
    ],
    sprite: 'zhaoyun', portrait: 'zhaoyun',
  },
  wenchou: {
    name: '文醜', title: '河北名將', cls: 'cavalry', trait: 'tyrant', lv: 19, general: true, boss: true, hpBonus: 40,
    abilities: { strength: 94, leadership: 70, intelligence: 30 },
    sprite: 'wenchou', portrait: 'wenchou',
  },
  // Qu Yi led Yuan Shao's "first up the wall" vanguard: crossbowmen crouched
  // behind great shields (trait 'pavise').
  quyi: {
    name: '麴義', title: '先登校尉', cls: 'infantry', lv: 19, general: true, hpBonus: 24,
    abilities: { strength: 84, leadership: 86, intelligence: 58 },
    sprite: 'quyi', portrait: 'quyi',
  },
  yuanshao: {
    name: '袁紹', zi: '本初', title: '冀州牧', cls: 'lord', trait: 'pedigree', lv: 20, general: true, boss: true, hpBonus: 30,
    abilities: { strength: 70, leadership: 84, intelligence: 72 },
    sprite: 'yuanshao', portrait: 'yuanshao',
  },
  ys_soldier: {
    name: '冀州步兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -2,
    abilities: { strength: 56, leadership: 48, intelligence: 34 },
    sprite: 'ys_soldier', portrait: 'ys_soldier',
  },
  ys_rider: {
    name: '冀州騎兵', title: '騎兵', generic: true, cls: 'cavalry', hpBonus: -4,
    abilities: { strength: 60, leadership: 46, intelligence: 32 },
    sprite: 'ys_rider', portrait: 'ys_soldier',
  },
  ys_archer: {
    name: '冀州弓手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -4,
    abilities: { strength: 54, leadership: 44, intelligence: 36 },
    sprite: 'ys_archer', portrait: 'ys_soldier',
  },
  xiandeng: {
    name: '先登死士', title: '強弩', generic: true, cls: 'archer', trait: 'pavise', hpBonus: -2,
    abilities: { strength: 58, leadership: 54, intelligence: 34 },
    sprite: 'xiandeng', portrait: 'ys_soldier',
  },
  // Chapter 7: the relief of Beihai and Cao Cao's revenge on Xuzhou.
  // Taishi Ci rides with us as a guest at Beihai (trait 'deadeye', combat.js).
  taishici: {
    name: '太史慈', zi: '子義', title: '東萊義士', cls: 'horsebow', trait: 'deadeye', lv: 19, hpBonus: 10,
    abilities: { strength: 92, leadership: 80, intelligence: 70 },
    sprite: 'taishici', portrait: 'taishici',
  },
  kongrong: {
    name: '孔融', zi: '文舉', title: '北海相', cls: 'lord', lv: 18, hpBonus: 14,
    abilities: { strength: 32, leadership: 66, intelligence: 88 },
    sprite: 'kongrong', portrait: 'kongrong',
  },
  // Guan Hai again, years after Qingzhou, with a bigger army and a bigger blade.
  guanhai_bh: {
    name: '管亥', title: '黃巾渠帥', cls: 'brute', lv: 21, general: true, boss: true, hpBonus: 40,
    abilities: { strength: 92, leadership: 66, intelligence: 33 },
    sprite: 'guanhai', portrait: 'guanhai',
  },
  // Cao Cao's army, in mourning white over black armour for his murdered father.
  caocao_yz: {
    name: '曹操', zi: '孟德', title: '兗州牧', cls: 'lord', trait: 'fury', lv: 22, general: true, boss: true, hpBonus: 80,
    abilities: { strength: 72, leadership: 96, intelligence: 91 },
    sprite: 'caocao', portrait: 'caocao',
  },
  xiahoudun: {
    name: '夏侯惇', zi: '元讓', title: '曹軍先鋒', cls: 'cavalry', lv: 21, general: true, hpBonus: 30,
    abilities: { strength: 90, leadership: 84, intelligence: 58 },
    sprite: 'xiahoudun', portrait: 'xiahoudun',
  },
  yujin: {
    name: '于禁', zi: '文則', title: '曹軍大將', cls: 'infantry', lv: 21, general: true, hpBonus: 30,
    abilities: { strength: 80, leadership: 88, intelligence: 66 },
    sprite: 'yujin', portrait: 'yujin',
  },
  cc_soldier: {
    name: '兗州步兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -2,
    abilities: { strength: 58, leadership: 50, intelligence: 34 },
    sprite: 'cc_soldier', portrait: 'cc_soldier',
  },
  cc_rider: {
    name: '兗州騎兵', title: '騎兵', generic: true, cls: 'cavalry', hpBonus: -4,
    abilities: { strength: 62, leadership: 48, intelligence: 32 },
    sprite: 'cc_rider', portrait: 'cc_soldier',
  },
  cc_archer: {
    name: '兗州弓手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -4,
    abilities: { strength: 56, leadership: 46, intelligence: 36 },
    sprite: 'cc_archer', portrait: 'cc_soldier',
  },
  xzmin: {
    name: '徐州百姓', title: '百姓', generic: true, cls: 'civilian', lv: 8,
    abilities: { strength: 20, leadership: 40, intelligence: 50 },
    sprite: 'villager', portrait: 'villager',
  },
  // Chapter 8: Yuan Shu's army under Ji Ling at Xuyi, and Lü Bu's night raid on
  // Xuzhou. Yuan Shu's Huainan army wears plum purple and gold.
  jiling: {
    name: '紀靈', title: '袁術上將', cls: 'cavalry', lv: 23, general: true, boss: true, hpBonus: 44,
    abilities: { strength: 88, leadership: 76, intelligence: 50 },
    sprite: 'jiling', portrait: 'jiling',
  },
  xunzheng: {
    name: '荀正', title: '紀靈副將', cls: 'cavalry', lv: 21, general: true, hpBonus: 14,
    abilities: { strength: 74, leadership: 58, intelligence: 40 },
    sprite: 'xunzheng', portrait: 'xunzheng',
  },
  hn_soldier: {
    name: '淮南步兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -2,
    abilities: { strength: 56, leadership: 48, intelligence: 34 },
    sprite: 'hn_soldier', portrait: 'hn_soldier',
  },
  // They set their halberds against horsemen (trait 'brace', combat.js).
  hn_halberd: {
    name: '淮南長戟兵', title: '長戟', generic: true, cls: 'infantry', trait: 'brace',
    abilities: { strength: 58, leadership: 54, intelligence: 32 },
    sprite: 'hn_halberd', portrait: 'hn_soldier',
  },
  hn_archer: {
    name: '淮南弓手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -4,
    abilities: { strength: 54, leadership: 44, intelligence: 36 },
    sprite: 'hn_archer', portrait: 'hn_soldier',
  },
  hn_rider: {
    name: '淮南騎兵', title: '騎兵', generic: true, cls: 'cavalry', hpBonus: -4,
    abilities: { strength: 60, leadership: 46, intelligence: 32 },
    sprite: 'hn_rider', portrait: 'hn_soldier',
  },
  // Xuzhou's own garrison, in the Han army's red.
  xz_soldier: {
    name: '徐州兵', title: '步兵', generic: true, cls: 'infantry', lv: 18,
    abilities: { strength: 54, leadership: 58, intelligence: 40 },
    sprite: 'han_soldier', portrait: 'han_soldier',
  },
  xz_archer: {
    name: '徐州弩手', title: '弓兵', generic: true, cls: 'archer', lv: 18,
    abilities: { strength: 54, leadership: 52, intelligence: 44 },
    sprite: 'han_archer', portrait: 'han_soldier',
  },
  // Chen Deng of Xiapi, left behind to keep Zhang Fei off the wine. A guest:
  // he takes our orders at Xuzhou but serves under his own banner.
  chendeng: {
    name: '陳登', zi: '元龍', title: '典農校尉', cls: 'archer', lv: 21, hpBonus: 8,
    abilities: { strength: 66, leadership: 82, intelligence: 90 },
    sprite: 'chendeng', portrait: 'chendeng',
  },
  // Liu Bei's wives, who stay behind their door in the governor's residence.
  ganfuren: {
    name: '甘夫人', title: '劉備夫人', cls: 'civilian', lv: 16, hpBonus: 14,
    abilities: { strength: 18, leadership: 52, intelligence: 72 },
    sprite: 'ganfuren', portrait: 'ganfuren',
  },
  mifuren: {
    name: '糜夫人', title: '劉備夫人', cls: 'civilian', lv: 16, hpBonus: 14,
    abilities: { strength: 16, leadership: 48, intelligence: 70 },
    sprite: 'mifuren', portrait: 'mifuren',
  },
  // Lü Bu again, still Peerless, with Gao Shun's breakers and Zhang Liao's
  // riders behind him; Cao Bao and his Danyang men open the gate.
  lubu_xz: {
    name: '呂布', zi: '奉先', title: '溫侯', cls: 'cavalry', trait: 'peerless', lv: 25, general: true, boss: true, hpBonus: 140,
    abilities: { strength: 100, leadership: 82, intelligence: 30 },
    sprite: 'lubu', portrait: 'lubu',
  },
  gaoshun: {
    name: '高順', title: '陷陣營統領', cls: 'infantry', trait: 'breaker', lv: 23, general: true, hpBonus: 30,
    abilities: { strength: 84, leadership: 92, intelligence: 62 },
    sprite: 'gaoshun', portrait: 'gaoshun',
  },
  zhangliao: {
    name: '張遼', zi: '文遠', title: '呂布部將', cls: 'cavalry', lv: 23, general: true, hpBonus: 30,
    abilities: { strength: 92, leadership: 90, intelligence: 78 },
    sprite: 'zhangliao', portrait: 'zhangliao',
  },
  caobao: {
    name: '曹豹', title: '徐州部將', cls: 'infantry', lv: 21, general: true, hpBonus: 16,
    abilities: { strength: 66, leadership: 54, intelligence: 40 },
    sprite: 'caobao', portrait: 'caobao',
  },
  xianzhen: {
    name: '陷陣營', title: '陷陣', generic: true, cls: 'infantry', trait: 'breaker', hpBonus: 2,
    abilities: { strength: 64, leadership: 66, intelligence: 36 },
    sprite: 'xianzhen', portrait: 'bz_soldier',
  },
  bz_rider: {
    name: '并州狼騎', title: '騎兵', generic: true, cls: 'cavalry', hpBonus: -2,
    abilities: { strength: 64, leadership: 48, intelligence: 32 },
    sprite: 'bz_rider', portrait: 'bz_soldier',
  },
  dy_soldier: {
    name: '丹陽兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -2,
    abilities: { strength: 58, leadership: 44, intelligence: 32 },
    sprite: 'dy_soldier', portrait: 'dy_soldier',
  },
  dy_archer: {
    name: '丹陽弩手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -4,
    abilities: { strength: 54, leadership: 42, intelligence: 34 },
    sprite: 'dy_archer', portrait: 'dy_soldier',
  },
  // Chapter 9: Lü Bu's last year. Cao Xing, the archer who shoots Xiahou Dun
  // in the eye unless we find him first; and the three officers Lü Bu has
  // wronged once too often, who can be talked over to our side
  // (scenario.turncoats).
  caoxing: {
    name: '曹性', title: '呂布部將', cls: 'archer', lv: 23, general: true, hpBonus: 10,
    abilities: { strength: 70, leadership: 56, intelligence: 46 },
    sprite: 'caoxing', portrait: 'caoxing',
  },
  bz_archer: {
    name: '并州弓手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -4,
    abilities: { strength: 56, leadership: 44, intelligence: 34 },
    sprite: 'bz_archer', portrait: 'bz_soldier',
  },
  houcheng: {
    name: '侯成', title: '呂布部將', cls: 'cavalry', lv: 23, general: true, hpBonus: 14,
    abilities: { strength: 72, leadership: 58, intelligence: 44 },
    sprite: 'houcheng', portrait: 'houcheng',
  },
  songxian: {
    name: '宋憲', title: '呂布部將', cls: 'infantry', lv: 23, general: true, hpBonus: 14,
    abilities: { strength: 70, leadership: 56, intelligence: 40 },
    sprite: 'songxian', portrait: 'songxian',
  },
  weixu: {
    name: '魏續', title: '呂布部將', cls: 'infantry', lv: 23, general: true, hpBonus: 14,
    abilities: { strength: 68, leadership: 54, intelligence: 42 },
    sprite: 'weixu', portrait: 'weixu',
  },
  // Lü Bu in Xiapi, still on the Red Hare: it carries him over a flood like
  // dry ground (move 'hare'). Hou Cheng can lead it away (step 'unhorse').
  lubu_xp: {
    name: '呂布', zi: '奉先', title: '溫侯', cls: 'cavalry', trait: 'peerless', move: 'hare', lv: 26, general: true, boss: true, hpBonus: 150,
    abilities: { strength: 100, leadership: 82, intelligence: 30 },
    sprite: 'lubu', portrait: 'lubu',
  },
  // Chapter 10: Heroes over Warm Wine. Yuan Shu, the self-made Emperor of
  // Zhong, running north with an army that has nothing left to eat; Zhu Ling,
  // who rides with us to keep an eye on Liu Bei for Cao Cao; and Che Zhou,
  // whom Cao Cao leaves to hold Xuzhou, with orders to kill Liu Bei.
  yuanshu_jj: {
    name: '袁術', zi: '公路', title: '仲家皇帝', cls: 'lord', trait: 'seal', lv: 26, general: true, boss: true, hpBonus: 70,
    abilities: { strength: 60, leadership: 66, intelligence: 62 },
    sprite: 'yuanshu', portrait: 'yuanshu',
  },
  // His starving soldiers would sooner eat than fight: Liu Bei, Jian Yong or
  // the strategist beside them can win them over with a meal.
  hn_hungry: {
    name: '淮南飢兵', title: '飢兵', generic: true, cls: 'peasant', trait: 'surrender',
    abilities: { strength: 40, leadership: 24, intelligence: 30 },
    sprite: 'hn_hungry', portrait: 'hn_soldier',
  },
  zhuling: {
    name: '朱靈', zi: '文博', title: '曹軍監軍', cls: 'cavalry', lv: 24, general: true, hpBonus: 20,
    abilities: { strength: 78, leadership: 76, intelligence: 60 },
    sprite: 'zhuling', portrait: 'zhuling',
  },
  chezhou: {
    name: '車冑', title: '徐州刺史', cls: 'cavalry', lv: 27, general: true, boss: true, hpBonus: 44,
    abilities: { strength: 74, leadership: 66, intelligence: 50 },
    sprite: 'chezhou', portrait: 'chezhou',
  },
  // Chapter 11: the Three Terms on the Hill. Liu Dai, sent against Xuzhou
  // under Cao Cao's banner; then Cao Cao's own best, Xu Huang and Xu Chu,
  // who trap Guan Yu on the earthen hill outside Xiapi.
  liudai: {
    name: '劉岱', zi: '公山', title: '曹軍將領', cls: 'cavalry', lv: 27, general: true, boss: true, hpBonus: 46,
    abilities: { strength: 62, leadership: 64, intelligence: 56 },
    sprite: 'liudai', portrait: 'liudai',
  },
  xuhuang: {
    name: '徐晃', zi: '公明', title: '曹軍大將', cls: 'cavalry', lv: 28, general: true, hpBonus: 34,
    abilities: { strength: 90, leadership: 86, intelligence: 70 },
    sprite: 'xuhuang', portrait: 'xuhuang',
  },
  xuchu: {
    name: '許褚', zi: '仲康', title: '虎衛軍統領', cls: 'infantry', lv: 28, general: true, hpBonus: 44,
    abilities: { strength: 96, leadership: 64, intelligence: 30 },
    sprite: 'xuchu', portrait: 'xuchu',
  },
  // Chapter 12: Yuan Shao's great general at the White Horse ferry. (Wen Chou,
  // his sworn brother-in-arms, comes on at Yanjin.)
  yanliang: {
    name: '顏良', title: '河北名將', cls: 'cavalry', lv: 30, general: true, boss: true, hpBonus: 60,
    abilities: { strength: 93, leadership: 76, intelligence: 40 },
    sprite: 'yanliang', portrait: 'yanliang',
  },
  // Chapter 13: the officers at Cao Cao's passes on Guan Yu's road north.
  kongxiu: {
    name: '孔秀', title: '東嶺關守將', cls: 'cavalry', lv: 29, general: true, hpBonus: 26,
    abilities: { strength: 70, leadership: 58, intelligence: 40 },
    sprite: 'kongxiu', portrait: 'kongxiu',
  },
  hanfu: {
    name: '韓福', title: '洛陽太守', cls: 'archer', lv: 30, general: true, hpBonus: 24,
    abilities: { strength: 62, leadership: 66, intelligence: 60 },
    sprite: 'hanfu', portrait: 'hanfu',
  },
  mengtan: {
    name: '孟坦', title: '洛陽牙將', cls: 'cavalry', lv: 29, general: true, hpBonus: 28,
    abilities: { strength: 74, leadership: 50, intelligence: 36 },
    sprite: 'mengtan', portrait: 'mengtan',
  },
  bianxi: {
    name: '卞喜', title: '汜水關守將', cls: 'infantry', lv: 30, general: true, hpBonus: 34,
    abilities: { strength: 78, leadership: 56, intelligence: 54 },
    sprite: 'bianxi', portrait: 'bianxi',
  },
  // Chapter 14: Cao Cao's old general, who rides after Guan Yu to avenge his
  // nephew Qin Qi, and the flag-bearer who knows why he came.
  caiyang: {
    name: '蔡陽', title: '曹軍老將', cls: 'cavalry', lv: 33, general: true, boss: true, hpBonus: 56,
    abilities: { strength: 82, leadership: 68, intelligence: 42 },
    sprite: 'caiyang', portrait: 'caiyang',
  },
  cy_banner: {
    name: '掌旗兵', title: '蔡陽部下', cls: 'infantry', lv: 28, hpBonus: -6,
    abilities: { strength: 46, leadership: 40, intelligence: 44 },
    sprite: 'cy_banner', portrait: 'cc_soldier',
  },
  // Zhou Cang of Wolong Mountain, once one of Zhang Bao's men, who will carry
  // Guan Yu's blade for the rest of his life; and Guan Ping, the son Guan Yu
  // takes at Guan Ding's farm.
  zhoucang: {
    name: '周倉', zi: '元福', title: '臥牛山好漢', cls: 'infantry', trait: 'bearer', lv: 31, hpBonus: 16,
    abilities: { strength: 88, leadership: 58, intelligence: 40 },
    promotions: [
      { name: '扛刀力士', gains: { atk: 1, def: 2 } }, { name: '關家親兵', gains: { atk: 2, def: 2 } },
      { name: '都督親衛', gains: { atk: 2, def: 3 } }, { name: '鐵脊將軍', gains: { atk: 3, def: 3 } },
      { name: '忠義刀將', gains: { atk: 4, def: 4 } },
    ],
    sprite: 'zhoucang', portrait: 'zhoucang',
  },
  guanping: {
    name: '關平', title: '關羽義子', cls: 'cavalry', lv: 29, hpBonus: 6,
    abilities: { strength: 80, leadership: 74, intelligence: 64 },
    promotions: [
      { name: '少年騎將', gains: { atk: 2, def: 1 } }, { name: '關家少將', gains: { atk: 2, def: 2 } },
      { name: '偏將軍', gains: { atk: 3, def: 2 } }, { name: '虎門將軍', gains: { atk: 3, def: 3 } },
      { name: '忠孝將軍', gains: { atk: 4, def: 3 } },
    ],
    sprite: 'guanping', portrait: 'guanping',
  },
  // Chapter 15: the Runan captains who took Liu Bei in, once Yellow Turbans,
  // and the Hebei generals who went over to Cao Cao at Guandu.
  liupi: {
    name: '劉辟', title: '汝南頭領', cls: 'infantry', lv: 30, hpBonus: 30,
    abilities: { strength: 70, leadership: 60, intelligence: 42 },
    sprite: 'liupi', portrait: 'liupi',
  },
  gongdu: {
    name: '龔都', title: '汝南頭領', cls: 'infantry', lv: 30, hpBonus: 20,
    abilities: { strength: 72, leadership: 56, intelligence: 38 },
    sprite: 'gongdu', portrait: 'gongdu',
  },
  // Cao Cao home from Guandu, now Minister of Works and master of the north.
  caocao_sk: {
    name: '曹操', zi: '孟德', title: '司空', cls: 'lord', trait: 'fury', lv: 35, general: true, boss: true, hpBonus: 64,
    abilities: { strength: 72, leadership: 98, intelligence: 94 },
    sprite: 'caocao', portrait: 'caocao',
  },
  zhanghe: {
    name: '張郃', zi: '儁乂', title: '曹軍大將', cls: 'cavalry', lv: 34, general: true, boss: true, hpBonus: 58,
    abilities: { strength: 88, leadership: 90, intelligence: 72 },
    sprite: 'zhanghe', portrait: 'zhanghe',
  },
  gaolan: {
    name: '高覽', title: '曹軍降將', cls: 'cavalry', lv: 33, general: true, hpBonus: 40,
    abilities: { strength: 84, leadership: 68, intelligence: 46 },
    sprite: 'gaolan', portrait: 'gaolan',
  },
  // Conjured at Zhang Bao's altars; they fall back into paper when their altar breaks.
  paper_soldier: {
    name: '紙人兵', title: '妖術', cls: 'infantry', trait: 'paper', hpBonus: -34,
    abilities: { strength: 46, leadership: 20, intelligence: 10 },
    sprite: 'paper_soldier', portrait: 'taoist',
  },
  // Chapter 16: Jingzhou. The Jiangxia rebels (Zhang Wu rides the Dilu), Liu
  // Biao's own Jingzhou army, and Cai Mao, who wants Liu Bei dead.
  zhangwu: {
    name: '張武', title: '江夏叛將', cls: 'cavalry', lv: 35, general: true, boss: true, hpBonus: 40,
    abilities: { strength: 80, leadership: 58, intelligence: 40 },
    sprite: 'zhangwu', portrait: 'zhangwu',
  },
  chensun: {
    name: '陳孫', title: '江夏叛將', cls: 'cavalry', lv: 34, general: true, hpBonus: 34,
    abilities: { strength: 76, leadership: 52, intelligence: 36 },
    sprite: 'chensun', portrait: 'chensun',
  },
  jx_soldier: {
    name: '江夏叛兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -4,
    abilities: { strength: 54, leadership: 42, intelligence: 30 },
    sprite: 'jz_soldier', portrait: 'jz_soldier',
  },
  jx_rider: {
    name: '江夏叛騎', title: '騎兵', generic: true, cls: 'cavalry', hpBonus: -6,
    abilities: { strength: 58, leadership: 40, intelligence: 28 },
    sprite: 'jz_rider', portrait: 'jz_soldier',
  },
  jx_archer: {
    name: '江夏叛弓手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -6,
    abilities: { strength: 52, leadership: 40, intelligence: 32 },
    sprite: 'jz_archer', portrait: 'jz_soldier',
  },
  jz_soldier: {
    name: '荊州步兵', title: '步兵', generic: true, cls: 'infantry', hpBonus: -2,
    abilities: { strength: 56, leadership: 48, intelligence: 36 },
    sprite: 'jz_soldier', portrait: 'jz_soldier',
  },
  jz_rider: {
    name: '荊州騎兵', title: '騎兵', generic: true, cls: 'cavalry', hpBonus: -4,
    abilities: { strength: 60, leadership: 46, intelligence: 34 },
    sprite: 'jz_rider', portrait: 'jz_soldier',
  },
  jz_archer: {
    name: '荊州弓手', title: '弓兵', generic: true, cls: 'archer', hpBonus: -4,
    abilities: { strength: 54, leadership: 44, intelligence: 38 },
    sprite: 'jz_archer', portrait: 'jz_soldier',
  },
  caimao: {
    name: '蔡瑁', zi: '德珪', title: '荊州大將', cls: 'cavalry', lv: 36, general: true, boss: true, hpBonus: 46,
    abilities: { strength: 70, leadership: 80, intelligence: 72 },
    sprite: 'caimao', portrait: 'caimao',
  },
  // Chapter 17: Xu Shu, who comes to Xinye calling himself Shan Fu, and Cao
  // Ren and Li Dian with their eight-gate golden-lock formation.
  xushu: {
    name: '單福', title: '新野軍師', cls: 'infantry', trait: 'insight', lv: 34, hpBonus: 6,
    abilities: { strength: 70, leadership: 86, intelligence: 93 },
    promotions: [
      { name: '擊劍遊俠', gains: { atk: 2, def: 1 } }, { name: '潁川名士', gains: { atk: 1, def: 2 } },
      { name: '新野軍師', gains: { atk: 2, def: 2 } }, { name: '破陣奇才', gains: { atk: 3, def: 2 } },
      { name: '元直先生', gains: { atk: 3, def: 3 } },
    ],
    sprite: 'xushu', portrait: 'xushu',
  },
  caoren: {
    name: '曹仁', zi: '子孝', title: '曹軍大將', cls: 'cavalry', lv: 37, general: true, boss: true, hpBonus: 60,
    abilities: { strength: 84, leadership: 88, intelligence: 64 },
    sprite: 'caoren', portrait: 'caoren',
  },
  lidian: {
    name: '李典', zi: '曼成', title: '曹軍副將', cls: 'infantry', lv: 35, general: true, hpBonus: 36,
    abilities: { strength: 72, leadership: 80, intelligence: 78 },
    sprite: 'lidian', portrait: 'lidian',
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
  liuyu: { name: '劉虞', portrait: 'liuyu' },
  escortcaptain: { name: '督郵親兵', portrait: 'han_soldier' },
  clerk: { name: '縣吏' },
  yuanshu: { name: '袁術', portrait: 'yuanshu' },
  wuhuan: { name: '烏桓騎兵', portrait: 'wuhuan_rider' },
  tianfeng: { name: '田豐', portrait: 'tianfeng' },
  yangang: { name: '嚴綱', portrait: 'baima' },
  envoy: { name: '朝廷使者', portrait: 'han_soldier' },
  mizhu: { name: '糜竺', portrait: 'mizhu' },
  taoqian: { name: '陶謙', portrait: 'taoqian' },
  ccscout: { name: '曹軍探馬', portrait: 'cc_soldier' },
  chengong: { name: '陳宮', portrait: 'chengong' },
  hnscout: { name: '淮南探馬', portrait: 'hn_soldier' },
  danyang: { name: '丹陽兵', portrait: 'dy_soldier' },
  guojia: { name: '郭嘉', portrait: 'guojia' },
  xiandi: { name: '漢獻帝', portrait: 'xiandi' },
  dongcheng: { name: '董承', portrait: 'dongcheng' },
  cook: { name: '庖人' },
  wangzhong: { name: '王忠', portrait: 'wangzhong' },
  xunyu: { name: '荀彧', portrait: 'xunyu' },
  chenzhen: { name: '陳震' },
  xunyou: { name: '荀攸' },
  puqing: { name: '普淨', portrait: 'puqing' },
  huban: { name: '胡班', portrait: 'cc_soldier' },
  sunqian: { name: '孫乾', portrait: 'sunqian' },
  peiyuanshao: { name: '裴元紹', portrait: 'rebel' },
  guanding: { name: '關定', portrait: 'villager' },
  liubiao: { name: '劉表', portrait: 'liubiao' },
  yiji: { name: '伊籍', portrait: 'yiji' },
  simahui: { name: '司馬徽', portrait: 'simahui' },
  // Shan Fu, once he owns to his true name.
  xushu_real: { name: '徐庶', portrait: 'xushu' },
};
