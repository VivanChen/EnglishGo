// Weapons and armour for 天書三國 (Skybook Tactics).
//
// Besides a treasure (EQUIPS in data/spells.js), every fighting unit carries
// one weapon and one suit of armour. A class wields certain kinds of each
// (CLASS_GEAR). Gear grows with use: a weapon with every blow it strikes and
// every spell cast with it, armour with every blow its wearer takes. Each
// level adds 1 to the item's main stat (`stat`), up to MAX_GEAR_LEVEL.
//
//   basic  – standard issue: every soldier has his own, and it stays his
//   owner  – a hero's own gear: nobody else can use it
//   scene  – the story scene that forges it (the sworn brothers' weapons)
//   from   – the rebel officer who carries it: knock him out to seize it
//   follow – a second blow at that share of the damage when attacking
//   crit   – added to the critical rate
//   reach  – the attack range grows to this many tiles
//   healBoost – 回春 heals this much more
//   charmWard – sorcery does this much less harm
export const GEAR_KINDS = {
  sword: { name: '劍', slot: 'weapon' },
  blade: { name: '刀', slot: 'weapon' },
  spear: { name: '槍', slot: 'weapon' },
  bow: { name: '弓', slot: 'weapon' },
  fan: { name: '扇', slot: 'weapon' },
  staff: { name: '杖', slot: 'weapon' },
  mail: { name: '鎧', slot: 'armor' },
  robe: { name: '衣', slot: 'armor' },
};

export const SLOT_NAME = { weapon: '武器', armor: '防具' };
export const STAT_NAME = { atk: '攻擊', def: '防禦', int: '策略力' };

// What each class can wield. Villagers and refugees carry no gear.
export const CLASS_GEAR = {
  lord: { weapon: ['sword'], armor: ['mail'] },
  infantry: { weapon: ['blade'], armor: ['mail'] },
  cavalry: { weapon: ['spear'], armor: ['mail'] },
  archer: { weapon: ['bow'], armor: ['robe'] },
  horsebow: { weapon: ['bow'], armor: ['robe'] },
  sage: { weapon: ['fan', 'staff'], armor: ['robe'] },
  taoist: { weapon: ['staff'], armor: ['robe'] },
  brute: { weapon: ['blade'], armor: ['mail'] },
};

export const GEAR = {
  // ── Standard issue ──
  ironSword: { name: '鐵劍', en: 'Iron Sword', kind: 'sword', atk: 2, basic: true, text: '一把普通的鐵劍。' },
  saber: { name: '環首刀', en: 'Ring Saber', kind: 'blade', atk: 2, basic: true, text: '刀柄末端有個鐵環，是步兵最常用的刀。' },
  longSpear: { name: '長槍', en: 'Long Spear', kind: 'spear', atk: 2, basic: true, text: '騎兵衝鋒用的長槍。' },
  huntBow: { name: '獵弓', en: 'Hunting Bow', kind: 'bow', atk: 2, basic: true, text: '獵戶打獵用的木弓。' },
  featherFan: { name: '羽扇', en: 'Feather Fan', kind: 'fan', stat: 'int', int: 2, basic: true, text: '搖著它，好像頭腦也清楚了些。' },
  woodStaff: { name: '木杖', en: 'Wooden Staff', kind: 'staff', stat: 'int', int: 2, basic: true, text: '道士畫符作法用的木杖。' },
  leather: { name: '皮甲', en: 'Leather Armour', kind: 'mail', def: 2, basic: true, text: '用牛皮縫成的護甲。' },
  clothRobe: { name: '布衣', en: 'Cloth Robe', kind: 'robe', def: 2, basic: true, text: '厚布縫成的戰袍，輕便好走路。' },

  // ── The sworn brothers' own weapons, forged before Daxing ──
  // Each outranks anything the rebels carry of its kind.
  twinSwords: {
    name: '雙股劍', en: 'Twin Swords', kind: 'sword', owner: 'liubei', scene: 'march', move: '雙股連斬', atk: 3, follow: 0.5,
    text: '一對雌雄劍。主動攻擊時連斬兩劍，第二劍五成力道。',
  },
  qinglong: {
    name: '青龍偃月刀', en: 'Green Dragon Blade', kind: 'blade', owner: 'guanyu', scene: 'march', move: '青龍偃月斬', atk: 5, crit: 0.1,
    text: '重八十二斤的大刀。暴擊率 +10%。',
  },
  serpent: {
    name: '丈八蛇矛', en: 'Serpent Spear', kind: 'spear', owner: 'zhangfei', scene: 'march', move: '丈八蛇矛刺', atk: 4, reach: 2,
    text: '矛頭彎彎曲曲像條蛇。攻擊距離 1–2 格，隔一格也能反擊。',
  },

  // ── Guests' own gear ──
  yitian: { name: '倚天劍', en: 'Heaven Sword', kind: 'sword', owner: 'caocao', move: '倚天一閃', atk: 5, crit: 0.05, text: '曹操的寶劍，削鐵如泥。暴擊率 +5%。' },
  guding: { name: '古錠刀', en: 'Guding Blade', kind: 'blade', owner: 'sunjian', move: '古錠刀斬', atk: 5, text: '孫堅家傳的寶刀，用古法鍛造。' },
  redScarf: { name: '赤幘', en: 'Red Headscarf', kind: 'robe', owner: 'sunjian', def: 3, text: '孫堅頭上的紅頭巾，戰場上一眼就認得出來。' },
  xiliang: { name: '西涼鐵甲', en: 'Xiliang Armour', kind: 'mail', owner: 'dongzhuo', def: 4, text: '董卓從西涼帶來的厚重鐵甲。' },
  donglaiBow: {
    name: '東萊寶弓', en: 'Donglai Bow', kind: 'bow', owner: 'taishici', move: '百步穿楊', atk: 5, crit: 0.1,
    text: '太史慈的硬弓，拉滿了能射穿百步外的楊柳葉。暴擊率 +10%。',
  },
  yajiao: { name: '涯角槍', en: 'Horizon Spear', kind: 'spear', owner: 'zhaoyun', move: '七探盤蛇', atk: 5, crit: 0.05, text: '趙雲的銀槍，號稱「海角天涯無對」。暴擊率 +5%。' },

  // ── Seized from rebel officers, or given after a victory ──
  // Every rebel general carries a prize of his own. Each chapter's is a step
  // better than the last, and none beats the brothers' weapons.
  // Prologue and chapter 1: +3 (Guan Hai's armour +4)
  bigSaber: { name: '大環刀', en: 'Great Saber', kind: 'blade', atk: 3, from: 'leihu', text: '黃巾頭目雷虎的大刀，又厚又重。' },
  steelSpear: { name: '點鋼槍', en: 'Steel-tipped Spear', kind: 'spear', atk: 3, from: 'dengmao', text: '槍頭用精鋼打造，黃巾副將鄧茂的兵器。' },
  ironMail: { name: '鐵鎧', en: 'Iron Mail', kind: 'mail', def: 3, from: 'cheng', text: '黃巾大將程遠志穿的鐵片鎧甲。' },
  hornBow: { name: '角弓', en: 'Horn Bow', kind: 'bow', atk: 3, gift: 'qingzhou', text: '用牛角和竹片做成，射得又遠又準。青州太守龔景的謝禮。' },
  rhinoMail: { name: '犀甲', en: 'Rhino Armour', kind: 'mail', def: 4, from: 'guanhai', text: '黃巾渠帥管亥的犀牛皮甲，刀砍不進。' },
  // Chapter 2: +4
  horseLance: { name: '馬槊', en: 'Horse Lance', kind: 'spear', atk: 4, from: 'bocai', text: '騎兵衝鋒用的長槊，槊頭有一尺多長。潁川黃巾渠帥波才的兵器。' },
  turbanRobe: { name: '黃巾道袍', en: 'Yellow Robe', kind: 'robe', def: 3, int: 2, from: 'zhangliang', text: '人公將軍張梁的道袍，繡著符文。策略力 +2。' },
  nineStaff: {
    name: '九節杖', en: 'Nine-knot Staff', kind: 'staff', stat: 'int', int: 4, healBoost: 0.3, from: 'zhangjiao',
    text: '太平道的師父拿著九節竹杖畫符治病。這是天公將軍張角的杖，回春的效果 +30%。',
  },
  ironBow: { name: '鐵胎弓', en: 'Iron Bow', kind: 'bow', atk: 4, gift: 'guangzong', text: '弓身包著鐵片，要很大的力氣才拉得開。皇甫嵩犒賞的軍械。' },
  taipingRobe: {
    name: '太平道袍', en: 'Taiping Robe', kind: 'robe', def: 4, int: 2, charmWard: 0.3, from: 'zhangbao',
    text: '地公將軍張寶披髮作法時穿的道袍。策略力 +2，受到符咒妖術的傷害 −30%。',
  },
  ironLance: { name: '渾鐵槍', en: 'Iron Lance', kind: 'spear', atk: 4, from: 'gaosheng', text: '整根用鐵打成的長槍，沉得很。張寶部將高昇的兵器。' },
  // Chapter 3: +4 to +5
  rhinoCoat: { name: '犀皮衣', en: 'Rhino Coat', kind: 'robe', def: 3, gift: 'openside', text: '犀牛皮縫成的輕甲，弓手和軍師也穿得動。朱儁送來的軍械。' },
  brightMail: { name: '明光鎧', en: 'Bright Mail', kind: 'mail', def: 5, from: 'hanzhong', text: '胸前有兩面磨亮的護心鏡，黃巾渠帥韓忠的鎧甲。' },
  horseSaber: { name: '斬馬刀', en: 'Horse-cutter', kind: 'blade', atk: 4, from: 'sunzhong', text: '長柄大刀，一刀能砍斷馬腿。黃巾渠帥孫仲的兵器。' },
  ironShuo: {
    name: '鐵槊', en: 'Iron Shuo', kind: 'spear', atk: 5, from: 'zhaohong',
    text: '黃巾渠帥趙弘的長槊。演義裡，孫堅就是飛身奪下這桿槊，把趙弘刺下馬。',
  },
  // Chapter 4: +5
  brocadeRobe: {
    name: '錦繡官袍', en: 'Brocade Robe', kind: 'robe', def: 4, int: 1, from: 'duyou',
    text: '督郵身上的錦袍，用各縣送的「孝敬」做的。穿在正直的人身上，總算物盡其用。策略力 +1。',
  },
  mitianLance: {
    name: '彌天槊', en: 'Sky-filling Lance', kind: 'spear', atk: 5, crit: 0.05, from: 'zhangchun',
    text: '自稱「彌天將軍」的張純，馬上用的長槊。暴擊率 +5%。',
  },
  wuhuanBow: {
    name: '烏桓角弓', en: 'Wuhuan Bow', kind: 'bow', atk: 5, from: 'qiuliju',
    text: '烏桓人在馬背上用的短角弓，又小又有力。烏桓大人丘力居的弓。',
  },
  // Chapter 5: no seized blade outdoes Zhang Fei's serpent spear, so Hua Xiong's
  // edge is in its bite; Lü Bu, beaten only in the three heroes' duel, leaves a
  // piece of his armour behind.
  xiongBlade: {
    name: '驍騎大刀', en: "Hua Xiong's Blade", kind: 'blade', atk: 4, crit: 0.1, from: 'huaxiong',
    text: '華雄在汜水關前連斬數將的大刀。刀背很厚，砍下去帶著一股風聲。暴擊率 +10%。',
  },
  beastGuard: {
    name: '獸面護心鏡', en: 'Beast-face Guard', kind: 'mail', def: 7, from: 'lubu',
    text: '三英戰呂布時，從呂布的連環鎧上打落的獸面護心鏡。綁在胸前，刀槍難入。',
  },
  scaleMail: {
    name: '魚鱗甲', en: 'Fish-scale Mail', kind: 'mail', def: 6, from: 'huzhen',
    text: '一片片甲葉像魚鱗一樣疊起來，是西涼部將胡軫的鎧甲。',
  },
  baimaBow: {
    name: '白馬角弓', en: 'White Horse Bow', kind: 'bow', atk: 5, crit: 0.05, gift: 'hulao',
    text: '白馬義從在馬上用的角弓，公孫瓚送來的謝禮。暴擊率 +5%。',
  },
  // Chapter 6: Yuan Shao's officers.
  ironSpear: {
    name: '鐵脊長槍', en: "Wen Chou's Spear", kind: 'spear', atk: 4, crit: 0.05, from: 'wenchou',
    text: '文醜在磐河邊追殺公孫瓚時用的長槍，槍脊鑄了一道鐵稜。暴擊率 +5%。',
  },
  vanguardMail: {
    name: '先登鐵鎧', en: 'Vanguard Mail', kind: 'mail', def: 6, from: 'quyi',
    text: '麴義的鐵鎧，胸前還留著好幾道弩箭擦過的痕跡。',
  },
  yuanSword: {
    name: '四世三公劍', en: 'Yuan Family Sword', kind: 'sword', atk: 3, crit: 0.05, from: 'yuanshao',
    text: '袁家四代人都當過三公，這把劍的劍柄上，鑲著袁氏的家徽。暴擊率 +5%。',
  },
  // Chapter 7: Guan Hai at Beihai, and Cao Cao's officers at Xuzhou.
  kaishanBlade: {
    name: '開山大刀', en: 'Mountain-splitter', kind: 'blade', atk: 4, crit: 0.05, from: 'guanhai_bh',
    text: '管亥在青州丟了刀以後，重新打的一口大刀，比原來那口還重。暴擊率 +5%。',
  },
  pozhenSpear: {
    name: '破陣槍', en: 'Line-breaker Spear', kind: 'spear', atk: 4, crit: 0.1, from: 'xiahoudun',
    text: '夏侯惇衝鋒陷陣用的長槍，專挑敵陣最硬的地方刺。暴擊率 +10%。',
  },
  heiguangMail: {
    name: '黑光鎧', en: 'Black Lacquer Mail', kind: 'mail', def: 7, from: 'yujin',
    text: '塗了黑漆的鐵鎧，擦得能照出人影。于禁治軍最嚴，連鎧甲都一絲不苟。',
  },
  qixingBlade: {
    name: '七星寶刀', en: 'Seven-Star Blade', kind: 'sword', atk: 3, crit: 0.15, from: 'caocao_yz',
    text: '刀鞘上嵌著七顆寶石。曹操當年說要獻給董卓，其實是想用它行刺。暴擊率 +15%。',
  },
  // Chapter 8: Ji Ling at Xuyi, and Lü Bu's officers at Xuzhou.
  sanjianBlade: {
    name: '三尖兩刃刀', en: 'Three-point Blade', kind: 'blade', atk: 4, crit: 0.1, from: 'jiling',
    text: '紀靈的兵器，刀頭分出三個尖、兩邊都開了刃，足足有五十斤重。暴擊率 +10%。',
  },
  baihuaRobe: {
    name: '百花戰袍', en: 'Hundred-Flower Robe', kind: 'robe', def: 5, int: 2, from: 'lubu_xz',
    text: '呂布披在鎧甲外的西川紅錦戰袍，上面繡滿了一百朵花。策略力 +2。',
  },
  xianzhenMail: {
    name: '陷陣鎧', en: 'Breaker Mail', kind: 'mail', def: 7, from: 'gaoshun',
    text: '高順的「陷陣營」只有七百人，人人披著這樣的重鎧，鎧甲每天都擦得發亮。',
  },
  zizhanSpear: {
    name: '紫纓槍', en: 'Plum-tassel Spear', kind: 'spear', atk: 3, crit: 0.05, from: 'xunzheng',
    text: '淮南先鋒荀正的長槍，槍纓染成了袁家的紫色。暴擊率 +5%。',
  },
  gouliangJi: {
    name: '鉤鐮戟', en: 'Hooked Halberd', kind: 'spear', atk: 4, crit: 0.05, from: 'zhangliao',
    text: '張遼的長戟，戟頭帶著一彎鉤刃，能把敵將從馬上鉤下來。暴擊率 +5%。',
  },
  danyangMail: {
    name: '丹陽鐵甲', en: 'Danyang Iron Mail', kind: 'mail', def: 5, from: 'caobao',
    text: '曹豹的鐵甲。丹陽兵是徐州最能打的兵，可惜跟錯了將軍。',
  },
  // Chapter 9: Lü Bu's officers at Pengcheng and Xiapi.
  chuanyunBow: {
    name: '穿雲弓', en: 'Cloud-piercer Bow', kind: 'bow', atk: 4, crit: 0.1, from: 'caoxing',
    text: '曹性的硬弓，據說能射穿天上的雲。他總是躲在樹林裡放冷箭。暴擊率 +10%。',
  },
  zhuifengSpear: {
    name: '追風槍', en: 'Wind-chaser Spear', kind: 'spear', atk: 3, crit: 0.1, from: 'houcheng',
    text: '侯成管著呂布的馬廄，這桿槍掛在赤兔馬的槽頭邊。暴擊率 +10%。',
  },
  suoziMail: {
    name: '鎖子鎧', en: 'Chain Mail', kind: 'mail', def: 6, from: 'songxian',
    text: '宋憲的鎧甲，一個個小鐵環扣成的，又輕又密。',
  },
  yanlingBlade: {
    name: '雁翎刀', en: 'Goose-feather Sabre', kind: 'blade', atk: 3, crit: 0.05, from: 'weixu',
    text: '魏續的佩刀，刀身細長，像一根大雁的羽毛。暴擊率 +5%。',
  },
  fangtianJi: {
    name: '方天畫戟', en: 'Sky Piercer', kind: 'spear', atk: 4, crit: 0.15, from: 'lubu_xp',
    text: '呂布的大戟，戟桿上畫著彩紋。轅門外，他一箭射中的就是這樣一枝戟的小枝。暴擊率 +15%。',
  },
  // Chapter 10: the officer Cao Cao sent to watch us, the self-made emperor,
  // and Cao Cao's man in Xuzhou.
  wusiMail: {
    name: '烏絲甲', en: 'Black Silk Mail', kind: 'mail', def: 5, from: 'zhuling',
    text: '朱靈的鎧甲，甲片外罩著一層黑色絲衣。他原是袁紹的部將，後來才投奔曹操。',
  },
  jinluMail: {
    name: '金縷甲', en: 'Gold-thread Mail', kind: 'mail', def: 6, int: 1, from: 'yuanshu_jj',
    text: '袁術稱帝時穿的鎧甲，甲片用金線一片片串起來，華麗得刺眼。策略力 +1。',
  },
  changyingSpear: {
    name: '長纓槍', en: 'Red-tassel Spear', kind: 'spear', atk: 4, crit: 0.05, from: 'chezhou',
    text: '車冑的長槍，槍頭下繫著一束紅纓。曹操派他坐鎮徐州時親手賜的。暴擊率 +5%。',
  },
  // Chapter 11: the officer who fell for Zhang Fei's trick, and the two who
  // trapped Guan Yu on the hill.
  gongshanSword: {
    name: '公山劍', en: "Liu Dai's Sword", kind: 'sword', atk: 3, int: 1, from: 'liudai',
    text: '劉岱的佩劍，劍鞘上刻著他的字「公山」。他把劍掛在帳中，那天夜裡，連拔劍的時間都沒有。策略力 +1。',
  },
  kaishanAxe: {
    name: '開山大斧', en: 'Mountain-splitting Axe', kind: 'blade', atk: 4, crit: 0.1, from: 'xuhuang',
    text: '徐晃的大斧。他原是楊奉的部將，後來投奔曹操，打起仗來又穩又狠。暴擊率 +10%。',
  },
  huweiMail: {
    name: '虎衛鐵甲', en: "Tiger Guard's Mail", kind: 'mail', def: 7, from: 'xuchu',
    text: '許褚是曹操的貼身護衛，力大如虎，大家都叫他「虎癡」。這副鐵甲又厚又重，只有他穿得動。',
  },
  // Chapter 12: Yuan Shao's general at the White Horse ferry.
  shiziMail: {
    name: '獅子金鎧', en: "Yan Liang's Lion Mail", kind: 'mail', def: 7, from: 'yanliang',
    text: '顏良的鎧甲，胸前鑄著一個張著大嘴的金獅子。河北的兵都說，穿上它的人，萬軍之中也沒人碰得到。',
  },
  // Chapter 13: the officers at the passes who would not let Guan Yu by.
  donglingSpear: {
    name: '守關長槍', en: 'Gatekeeper Spear', kind: 'spear', atk: 3, crit: 0.05, from: 'kongxiu',
    text: '孔秀守東嶺關時用的長槍。他說：「沒有丞相的文書，誰也別想過關。」暴擊率 +5%。',
  },
  luoyangBow: {
    name: '洛陽鵰弓', en: 'Luoyang Eagle Bow', kind: 'bow', atk: 3, crit: 0.15, from: 'hanfu',
    text: '洛陽太守韓福的弓。他躲在城門邊，用這把弓放了一支冷箭。暴擊率 +15%。',
  },
  twinSabres: {
    name: '孟坦雙刀', en: "Meng Tan's Twin Sabres", kind: 'blade', atk: 3, crit: 0.1, from: 'mengtan',
    text: '孟坦的一對雙刀。他本來想假裝敗逃，把關羽引到韓福的箭下——沒想到赤兔馬實在太快了。暴擊率 +10%。',
  },
  meteorHammer: {
    name: '流星錘', en: 'Meteor Hammer', kind: 'blade', atk: 3, reach: 2, from: 'bianxi',
    text: '卞喜的流星錘，鐵錘拴在長長的鏈子上，掄起來呼呼作響，隔一格也打得到人。攻擊範圍 2 格。',
  },
  // Chapter 14: the old general who rode after Guan Yu to Gucheng.
  tigerHelmMail: {
    name: '虎頭鎧', en: "Cai Yang's Tiger-head Mail", kind: 'mail', def: 6, from: 'caiyang',
    text: '蔡陽的鎧甲，胸前鑄著一顆虎頭。他常說自己在曹營打了一輩子的仗，沒有一個年輕人放在眼裡——直到古城的那一通鼓。',
  },
  // Chapter 15: the Hebei generals who went over to Cao Cao at Guandu.
  qiaobianSpear: {
    name: '巧變槍', en: "Zhang He's Spear", kind: 'spear', atk: 4, crit: 0.1, from: 'zhanghe',
    text: '張郃用兵機巧多變，排兵布陣從不吃虧，後來連諸葛亮都要忌憚他三分。暴擊率 +10%。',
  },
  pojingSpear: {
    name: '破營槍', en: "Gao Lan's Spear", kind: 'spear', atk: 4, crit: 0.05, from: 'gaolan',
    text: '官渡之戰時，高覽奉命帶著這把槍去攻打曹營，卻和張郃一起投降了曹操。暴擊率 +5%。',
  },
  // Cao Cao's own sword; its twin, Qinggang, hangs at Xiahou En's side.
  yitianSword: {
    name: '倚天劍', en: "Cao Cao's Yitian Sword", kind: 'sword', atk: 3, crit: 0.1, from: 'caocao_sk',
    text: '曹操有兩把寶劍：一把叫青釭，交給了隨從夏侯恩；另一把就是倚天，他一直佩在自己身上。暴擊率 +10%。',
  },
  // Chapter 16: the Jiangxia rebels, and Cai Mao of Xiangyang.
  jiangxiaSpear: {
    name: '江夏長槍', en: "Zhang Wu's Spear", kind: 'spear', atk: 3, crit: 0.05, from: 'zhangwu',
    text: '張武騎著一匹好馬，拿著這把槍在江夏作亂。可是大家都只記得那匹馬——額頭上有一顆白星的「的盧」。暴擊率 +5%。',
  },
  chuRhinoMail: {
    name: '楚犀甲', en: "Chen Sun's Rhino Hide", kind: 'mail', def: 5, from: 'chensun',
    text: '用犀牛皮做成的鎧甲。古時候楚國的士兵穿著犀甲，連刀槍都刺不太進去。陳孫一直把它當成寶貝。',
  },
  xiangyangSpear: {
    name: '襄陽長槍', en: "Cai Mao's Spear", kind: 'spear', atk: 3, crit: 0.1, from: 'caimao',
    text: '蔡家是襄陽最有勢力的大家族，連劉表的夫人都姓蔡。蔡瑁拿著這把槍，在荊州說一不二。暴擊率 +10%。',
  },
  // Chapter 17: Cao Ren and Li Dian at the golden-lock formation.
  ironWallMail: {
    name: '鐵壁鎧', en: "Cao Ren's Iron Wall", kind: 'mail', def: 7, from: 'caoren',
    text: '曹仁最會守城，後來守江陵、守樊城，都讓敵人攻不下來。他的鎧甲又厚又重，像一道鐵牆。',
  },
  scholarMail: {
    name: '儒將鎧', en: "Li Dian's Scholar Mail", kind: 'mail', def: 5, int: 1, from: 'lidian',
    text: '李典年輕時就愛讀書，打仗也從不莽撞。他早就勸曹仁別把八門金鎖陣看得太牢靠——可惜曹仁不聽。策略力 +1。',
  },
};

export const slotOf = item => GEAR_KINDS[GEAR[item]?.kind]?.slot || null;
export const mainStat = item => GEAR[item]?.stat || (slotOf(item) === 'armor' ? 'def' : 'atk');

// Exp each level needs: index 0 takes Lv 1 to Lv 2.
export const GEAR_EXP = [8, 12, 16, 20, 26, 32, 38, 44, 50];
export const MAX_GEAR_LEVEL = GEAR_EXP.length + 1;
export const gearNeed = lv => GEAR_EXP[lv - 1] ?? Infinity;

// The level gear is issued at, from its bearer's level. Enemies and guests
// carry gear this good; our own grows from there with use.
// A level every three up to Lv 5 at level 12; from level 20, one more every six.
export const gearLevelFor = lv => {
  const level = lv || 1;
  const issued = level < 20 ? Math.min(5, 1 + Math.floor(level / 3)) : 6 + Math.floor((level - 20) / 6);
  return Math.max(1, Math.min(MAX_GEAR_LEVEL, issued));
};

// What a piece of gear adds at its level.
export function gearBonus(gear) {
  const item = gear && GEAR[gear.item];
  if (!item) return { atk: 0, def: 0, int: 0 };
  const bonus = { atk: item.atk || 0, def: item.def || 0, int: item.int || 0 };
  bonus[mainStat(gear.item)] += Math.max(0, (gear.lv || 1) - 1);
  return bonus;
}

// "攻擊 +5・暴擊率 +10%" for cards and lists.
export function gearStats(gear) {
  const item = GEAR[gear?.item];
  if (!item) return '';
  const bonus = gearBonus(gear);
  const parts = ['atk', 'def', 'int'].filter(stat => bonus[stat]).map(stat => `${STAT_NAME[stat]} +${bonus[stat]}`);
  if (item.crit) parts.push(`暴擊率 +${Math.round(item.crit * 100)}%`);
  if (item.follow) parts.push('連斬');
  if (item.reach) parts.push(`射程 1–${item.reach}`);
  if (item.healBoost) parts.push(`回春 +${Math.round(item.healBoost * 100)}%`);
  if (item.charmWard) parts.push(`妖術傷害 −${Math.round(item.charmWard * 100)}%`);
  return parts.join('・');
}

export const gearLabel = gear => (GEAR[gear?.item] ? `${GEAR[gear.item].name} Lv${gear.lv || 1}` : '');
