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
  // The higher strategies open at the late promotion levels. Each asks a
  // harder word (`tier`: the longer words of the learner's own list, see
  // hardPool in engine/words.js).
  thunder: {
    name: '落雷', en: 'Thunder', cost: 10, range: [2, 4], target: 'enemy', learn: 20, tier: 1, splash: 0.6,
    text: '召來落雷，劈中 2～4 格內一名敵軍；緊貼在他身旁的敵人也會被波及（六成威力）。不受地形影響，也不會引起火災。',
  },
  // A bound foe cannot move in its next phase (it still strikes whoever stands
  // next to it). How well the word goes decides how hard it holds; a general
  // shakes it off one step more easily.
  bind: {
    name: '定身', en: 'Bind', cost: 10, range: [1, 4], target: 'enemy', learn: 30, tier: 2,
    text: '天書化作金色鎖鏈，纏住 1～4 格內一名敵軍：下個敵軍回合不能移動（仍會攻擊身旁的人）。拼對能纏住兩個回合；答錯只能讓他少走 2 格。敵方主將比較難定住，效果低一級。',
  },
  revive: {
    name: '回天', en: 'Revive', cost: 18, range: [0, 0], target: 'fallen', learn: 40, tier: 3,
    text: '逆天改命：讓本場撤退的一名武將回到軍師身邊，恢復三成兵力（選對五成、拼對七成），下回合就能再戰。每名武將一場只能回天一次。',
  },
};

// How a Bind holds for each answer: 'root' stops the foe moving for `turns`
// of its phases, 'slow' takes 2 from its move. A general gets the next row down.
export const BIND = [
  { hold: 'slow', turns: 1 },
  { hold: 'root', turns: 1 },
  { hold: 'root', turns: 2 },
];
export const BIND_SLOW = 2;
// The share of full strength a revived officer comes back with.
export const REVIVE = { weak: 0.3, normal: 0.5, full: 0.7 };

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
  jadeHook: {
    name: '螭龍玉帶鉤', en: 'Jade Belt Hook', text: '督郵向各縣索賄得來的玉帶鉤，鉤頭雕著一條螭龍。攻擊 +2、防禦 +2。',
    source: '在安喜驛館的馬廄結束行動', atk: 2, def: 2,
  },
  wolfPelt: {
    name: '白狼裘', en: 'White Wolf Coat', text: '烏桓人用白狼皮縫成的皮裘，北風再大也吹不透。防禦 +3，我方回合開始時，若身旁有友軍，恢復 4 點兵力。',
    source: '在漁陽北邊的山丘結束行動', def: 3, adjacentHeal: 4,
  },
  tigerTally: {
    name: '虎符', en: 'Tiger Tally', text: '董卓軍調兵用的銅虎符，剖成兩半，合起來才算數。攻擊 +3、防禦 +1。',
    source: '在汜水關東邊的山丘結束行動', atk: 3, def: 1,
  },
  warHorn: {
    name: '西涼號角', en: 'Xiliang Horn', text: '西涼騎兵衝鋒前吹響的牛角號，聲音在山谷間迴盪。攻擊 +2、移動力 +1。',
    source: '在虎牢關前西邊的營寨結束行動', atk: 2, mov: 1,
  },
  tianfengPlan: {
    name: '田豐兵策', en: "Tian Feng's Plans", text: '袁紹的謀士田豐寫給前線的行軍密策，字字切中要害——可惜袁紹很少聽。策略力 +3、移動力 +1。',
    source: '在磐河東北的山丘結束行動', int: 3, mov: 1,
  },
  greatShield: {
    name: '先登大櫓', en: 'Great Shield', text: '麴義的「先登死士」用來擋箭的大盾，又厚又重，上面插滿了斷箭。防禦 +3，受到弓弩的傷害 −30%。',
    source: '在界橋西邊的淺灘旁結束行動', def: 3, arrowWard: 0.3,
  },
  analects: {
    name: '孔門竹簡', en: 'Bamboo Analects', text: '孔融家傳的《論語》竹簡——他是孔子的第二十代孫。讀著讀著，心就靜了下來。策略力 +2、防禦 +2。',
    source: '在北海城裡的老梨樹下結束行動', int: 2, def: 2,
  },
  mengdeBook: {
    name: '孟德新書', en: "Cao Cao's War Book", text: '曹操親手寫的兵法，字裡行間全是奇謀。攻擊 +2、策略力 +2。',
    source: '在徐州北邊曹營的帥帳旁結束行動', atk: 2, int: 2,
  },
  // `lastStand`: attack and defence up this share while the bearer has less than half its troops.
  beishui: {
    name: '背水陣圖', en: "Han Xin's River Formation", text: '淮陰侯韓信「背水一戰」時畫下的陣圖——他年輕時就在這段淮河邊釣魚。防禦 +2；兵力低於一半時，攻擊、防禦再 +15%。',
    source: '在盱眙東岸的老柳樹下結束行動', def: 2, lastStand: 0.15,
  },
  nightPearl: {
    name: '夜明珠', en: 'Night-shining Pearl', text: '呂布送給曹豹的謝禮，在黑夜裡也會發出淡淡的光。策略力 +3、防禦 +1，我方回合開始時多恢復 1 點天書值。',
    source: '在徐州城裡曹豹的宅邸結束行動', int: 3, def: 1, spRegen: 1,
  },
  // Chapter 9. `gallop`: after a move of 4 tiles or more, an attack hits this share harder.
  wuzhuiWhip: {
    name: '烏騅鞭', en: "Xiang Yu's Riding Whip", text: '西楚霸王項羽在戲馬臺上策馬用的鞭子，鞭柄纏著烏黑的馬鬃。攻擊 +2；移動 4 格以上再攻擊，傷害再 +15%。',
    source: '在彭城東邊的戲馬臺結束行動', atk: 2, gallop: 0.15,
  },
  // `rouse`: at the start of our turn the bearer and everyone of ours within 2 tiles gain this much more Momentum.
  dafengZhu: {
    name: '歌風筑', en: 'Song of the Great Wind', text: '漢高祖劉邦回到家鄉沛縣，擊筑高唱〈大風歌〉時用的樂器。防禦 +2；我方回合開始時，持有者與身旁 2 格內的我方部隊氣勢 +10。',
    source: '在小沛城外河邊的歌風臺結束行動', def: 2, rouse: 10,
  },
  // Chapter 10.
  honghuFeather: {
    name: '鴻鵠羽', en: "The Swan's Feather", text: '秦朝末年，陳勝在大澤鄉替人耕田，望著天上的天鵝說：「燕雀安知鴻鵠之志哉！」後來他就在這裡揭竿而起。攻擊 +1、防禦 +1、移動力 +1。',
    source: '在東邊大澤旁的村莊結束行動', atk: 1, def: 1, mov: 1,
  },
  suShu: {
    name: '黃石素書', en: "The Old Man's Book", text: '下邳的圯橋上，年輕的張良替一位老人撿回掉到橋下的鞋子，老人送了他一卷兵書。策略力 +3；我方回合開始時，多恢復 2 點天書值。',
    source: '在下邳城東的圯橋結束行動', int: 3, spRegen: 2,
  },
  // Chapter 11.
  snakeScale: {
    name: '白蛇鱗', en: "The White Snake's Scale", text: '漢高祖劉邦年輕時喝醉了酒，夜裡走過芒碭山下的沼澤，一條大白蛇擋住了路，他拔劍就把蛇斬成兩段。這片銀白色的鱗，據說就是那條白蛇留下的。攻擊 +2、防禦 +2。',
    source: '在西邊芒碭山腳的沼澤旁結束行動', atk: 2, def: 2,
  },
  jizhaSword: {
    name: '季札劍', en: "Ji Zha's Sword", text: '春秋時，吳國的季札路過徐國。徐國國君很喜歡他的佩劍，卻不好意思開口，季札在心裡默默答應：辦完事回來就送給他。等他回來，徐君已經過世了，季札就把劍掛在徐君墳前的樹上——心裡答應過的事，也要做到。攻擊 +3；兵力低於一半時，攻擊、防禦再 +10%。',
    source: '在土山西南的古墓旁結束行動', atk: 3, lastStand: 0.1,
  },
  // Chapter 12.
  jadeBi: {
    name: '沉河玉璧', en: 'The River Jade', text: '漢武帝的時候，黃河在瓠子決口，淹了十幾個郡。皇帝親自來到河邊，把一匹白馬和一塊玉璧沉進河裡祭河神，又讓將軍和官員們都背著柴草去堵決口。據說這塊玉璧，後來被河水沖到了白馬津的淺灘上。防禦 +3、策略力 +1。',
    source: '在白馬津的淺灘結束行動', def: 3, int: 1,
  },
  suanzaoOath: {
    name: '酸棗盟辭', en: 'The Suanzao Oath', text: '十年前，各路諸侯在酸棗結盟討伐董卓。臧洪登上盟壇念誓詞，說得慷慨激昂，聽的人沒有一個不感動。可是誓詞念完，諸侯們誰也不肯先出兵……只剩這卷盟辭，埋在荒草裡。攻擊 +2；我方回合開始時，持有者與身旁 2 格內的我方部隊氣勢 +8。',
    source: '在延津東南的酸棗舊盟壇結束行動', atk: 2, rouse: 8,
  },
  // Chapter 13.
  beiyeSutra: {
    name: '貝葉經', en: 'The Palm-leaf Sutra', text: '東漢明帝夢見一個身上發著金光的人，就派人往西方去求法。兩位僧人用白馬馱著寫在貝葉上的經書來到洛陽，皇帝便在城外蓋了一座寺，叫做「白馬寺」——那是中國的第一座佛寺。策略力 +2、防禦 +1；我方回合開始時，多恢復 2 點天書值。',
    source: '在洛陽城外的白馬寺結束行動', int: 2, def: 1, spRegen: 2,
  },
  // Chapter 14.
  yuedanReview: {
    name: '月旦評', en: 'The Monthly Verdicts', text: '汝南人許劭和堂兄許靖，每個月初一都要評論一次當代的人物，大家叫它「月旦評」。被他們誇一句，馬上天下聞名。年輕的曹操硬要許劭評他，許劭只好說：「你是治世的能臣，亂世的奸雄。」策略力 +3、防禦 +1。',
    source: '在古城西北的平輿舊宅結束行動', int: 3, def: 1,
  },
  // Chapter 15.
  seismoBall: {
    name: '地動銅珠', en: "Zhang Heng's Bronze Ball", text: '南陽人張衡造了一台「候風地動儀」：八條銅龍各含一顆銅珠，哪一方發生地震，那一方的龍就會吐出銅珠，掉進下面蟾蜍的嘴裡。有一次銅珠落下，京城的人誰也沒感覺到地震——幾天後，隴西的信使才趕來報告。防禦 +2、策略力 +1；受到的弓箭傷害 −25%。',
    source: '在穰山東南的張衡故里遺址結束行動', def: 2, int: 1, arrowWard: 0.25,
  },
  kunyangStone: {
    name: '昆陽隕石', en: 'The Kunyang Star', text: '兩百年前，光武帝劉秀在昆陽被王莽的四十多萬大軍圍住，手下只有幾千人。那天有一顆流星墜進敵營，接著狂風暴雨，劉秀帶著三千敢死之士衝進去，以少勝多，打垮了王莽的大軍。攻擊 +2；兵力低於一半時，攻擊、防禦再 +12%。',
    source: '在南邊山口旁的昆陽古戰場結束行動', atk: 2, lastStand: 0.12,
  },
  // Chapter 16.
  boyaZither: {
    name: '高山流水琴', en: "Boya's Zither", text: '春秋時候，伯牙很會彈琴，只有一個叫鍾子期的樵夫聽得懂：伯牙想著高山，子期就說「好高的山啊」；伯牙想著流水，子期就說「好大的水啊」。後來子期死了，伯牙摔斷琴弦，一輩子不再彈琴。這就是「知音」的由來。策略力 +2、防禦 +1；我方回合開始時，若身旁有友軍，恢復 5 點兵力。',
    source: '在江夏東北的古琴臺結束行動', int: 2, def: 1, adjacentHeal: 5,
  },
  bianheJade: {
    name: '荊山璞玉', en: "Bian He's Jade", text: '楚國人卞和在荊山找到一塊石頭，說裡面藏著美玉。兩位楚王都說那只是石頭，砍斷了他的雙腳。到了第三位楚王，叫人剖開石頭——裡面真的是一塊絕世美玉，就是「和氏璧」。後來它被刻成了傳國玉璽。防禦 +3、策略力 +1。',
    source: '在檀溪東北的荊山腳下結束行動', def: 3, int: 1,
  },
  // Chapter 17.
  fanliSkiff: {
    name: '范蠡扁舟', en: "Fan Li's Skiff", text: '南陽宛人范蠡，幫越王句踐打敗了吳國。大功告成以後，他不要官位，駕著一葉小船悄悄離開，後來做生意致富，大家叫他「陶朱公」。攻擊 +1、防禦 +1、移動力 +1。',
    source: '在八門陣西南的白河渡口結束行動', atk: 1, def: 1, mov: 1,
  },
};

export const learnedSpells = lv => Object.entries(SPELLS).filter(([, spell]) => spell.learn <= lv).map(([id]) => id);
