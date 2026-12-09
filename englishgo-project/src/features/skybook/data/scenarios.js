// Battle scenarios. Maps are rows of tile characters (see MAP_KEYS in
// classes.js), x to the right and y down. Events fire once when `when`
// matches; `do` steps can say lines, show tips, spawn units, wake sleepers,
// set flags or end the battle. Lines use { who, text } where `who` is a unit
// id, a SPEAKERS id or 'hero'; `think: true` marks the hero's inner voice.

const T = (who, text, extra = {}) => ({ who, text, ...extra });
const think = text => ({ who: 'hero', text, think: true });
// Jian Yong, Liu Bei's oldest friend, makes light of it even as he falls back.
const JIANYONG_OUT = [T('jianyong', '哎呀，憲和本來就不是打仗的料……玄德，我先退一步！')];

// ─── 序章 · 涿郡初遇之戰 ────────────────────────────────────────────────────
export const ZHUO = {
  id: 'zhuo',
  chapter: '序章',
  title: '涿郡初遇之戰',
  en: 'First Meeting at Zhuo',
  bg: 'village',
  map: [
    'fff.h..h.ff',
    'ff.......ff',
    'ff..v.v....',
    'fff..=.....',
    'ff...=..f..',
    'f....==....',
    '...h..==...',
    '..h....==..',
    '......f.===',
  ],
  exits: [{ x: 10, y: 8 }, { x: 10, y: 7 }],
  deploy: [
    { id: 'hero', x: 5, y: 5, lv: 3 },
    { id: 'elder', x: 4, y: 2 },
    { id: 'lian', x: 6, y: 2 },
    { id: 'liubei', x: 8, y: 7, lv: 3 },
    { id: 'guanyu', x: 9, y: 7, lv: 5 },
    { id: 'zhangfei', x: 8, y: 6, lv: 5 },
    { id: 'jianyong', x: 7, y: 7, lv: 3 },
  ],
  // The villagers flee to the exits on their own; we can only shield them.
  allies: { elder: {}, lian: {} },
  enemies: [
    // The raiders are busy looting on turn 1, giving the player one calm
    // turn to start the villagers on their way, unless someone walks up.
    { id: 'leihu', x: 4, y: 0, lv: 3, ai: { type: 'hold', radius: 3, wakeTurn: 4 } },
    { id: 'yt_soldier', x: 3, y: 0, lv: 1, ai: { type: 'hold', radius: 2, wakeTurn: 2 } },
    { id: 'yt_soldier', x: 6, y: 0, lv: 1, ai: { type: 'hold', radius: 1, wakeTurn: 2 } },
    { id: 'yt_soldier', x: 8, y: 1, lv: 1, ai: { type: 'hold', radius: 2, wakeTurn: 2 } },
    { id: 'yt_archer', x: 7, y: 0, lv: 1, ai: { type: 'hold', radius: 2, wakeTurn: 2 } },
    { id: 'yt_soldier', x: 2, y: 1, lv: 1, notEasy: true, ai: { type: 'hold', radius: 2, wakeTurn: 2 } },
  ],
  ambush: [{ x: 0, y: 4 }, { x: 1, y: 3 }, { x: 0, y: 5 }],
  win: { defeat: 'leihu', text: '擊退黃巾頭目雷虎' },
  lose: ['liubei', 'hero'],
  turnLimit: 20,
  par: 8,
  objectives: {
    win: '擊退黃巾頭目 雷虎',
    lose: '劉備或軍師撤退／超過 20 回合',
  },
  bonus: [
    { id: 'people', text: '百姓無一傷亡', check: state => state.stats.civiliansDown === 0 },
    { id: 'swift', text: '8 回合內獲勝', check: state => state.turn <= 8 },
    { id: 'spell', text: '施展過天書策略', check: state => state.words.some(word => word.spell) },
  ],
  retreatLines: {
    hero: [think('眼前一黑……天書……闔上了……'), T('liubei', '先生！快，護住先生！')],
    leihu: [T('leihu', '這、這小鬼的書有古怪……撤！快撤！')],
    elder: [T('elder', '哎喲……老骨頭撐不住了……'), T('liubei', '老人家！')],
    lian: [T('lian', '好痛……'), T('liubei', '可惡，竟對孩子下手！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [T('leihu', '怕什麼！對面才幾個人，給我上！把糧食統統搶回來！'), T('liubei', '雲長、翼德，先護住百姓！'), think('天書在發燙……試試看吧！')] },
        { tip: '點選我軍，藍格可以移動，外圈橘色斜紋是移動後能打到的地方——直接點那裡的敵人，部隊就會走過去準備攻擊。劉備或主角撤退就會敗北，別讓他們衝在最前面。' },
      ],
    },
    { id: 'tip-evac', when: { turn: 1, phase: 'player' }, do: [{ tip: '頭上有綠色「友」字的王老伯和阿蓮是「友軍」，不聽我們指揮：按下「結束回合」後，他們會在「友軍行動」時自己往右下角發光的撤離點逃。賊兵正忙著搶糧——擋在百姓和賊兵之間，護送他們平安離開！' }] },
    { id: 'tip-book', when: { turn: 2, phase: 'player' }, do: [{ tip: '主角選「天書」可以施展策略：答對英文單字發揮全力，經驗也多 50%；選「全力詠唱」拼出單字，威力 ×1.4！答錯也能施放，只是威力減半。' }] },
    {
      id: 'ambush', when: { turn: 3, phase: 'player' }, do: [
        { spawn: [
          { id: 'yt_soldier', side: 'enemy', x: 0, y: 4, lv: 2, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 1, y: 3, lv: 1, tag: 'ambush' },
          { id: 'yt_archer', side: 'enemy', x: 0, y: 5, lv: 1, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 2, y: 3, lv: 2, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('rebel', '殺啊——！'), T('guanyu', '果然有伏兵！'), T('liubei', '先生料事如神！大家別慌，守住百姓的退路！')] },
        { tip: '站在樹林裡防禦 +20%，但騎兵在樹林裡很難走。伏兵從西邊殺來了！' },
      ],
    },
    { id: 'leihu-wake', when: { turn: 4, phase: 'player' }, do: [{ say: [T('leihu', '一群廢物！看我雷虎親自動手！')] }] },
    { id: 'leihu-hurt', when: { hpBelow: ['leihu', 0.5] }, do: [{ say: [T('leihu', '可惡……這群人怎麼這麼難纏！')] }] },
    { id: 'elder-safe', when: { evacuated: 'elder' }, do: [{ say: [T('elder', '多謝各位壯士！老頭子先走一步了！')] }] },
    { id: 'lian-safe', when: { evacuated: 'lian' }, do: [{ say: [T('lian', '大哥哥大姐姐們，一定要贏喔！')] }] },
  ],
};

// ─── 第一關 · 大興山之戰 ────────────────────────────────────────────────────
export const DAXING = {
  id: 'daxing',
  chapter: '第一章',
  title: '大興山之戰',
  en: 'Battle of Daxing Mountain',
  bg: 'daxing',
  map: [
    'mmmhh....hhmmm',
    'mm.h.cccc.h.mm',
    'm...f.cc.f...m',
    '....ff..ff..f.',
    '..h.........f.',
    'hTh..f.=..f...',
    'hh..ff.=.....f',
    '....f..=..ff.v',
    '~~b~~..=......',
    'f.....==...f..',
    'ff..===..f..vf',
    'f...=....f..ff',
  ],
  treasure: { x: 1, y: 5, item: 'mirror' },
  ambush: [{ x: 0, y: 3 }, { x: 0, y: 4 }, { x: 1, y: 3 }],
  deploy: [
    // Weeks of drilling pass between the prologue and this battle: `drill`
    // levels are added to whatever each unit reached at Zhuo. `lv` is the
    // level at Zhuo, for a battle started without a save.
    { id: 'liubei', x: 6, y: 10, lv: 3, drill: 2 },
    { id: 'hero', x: 5, y: 11, lv: 3, drill: 1 },
    { id: 'guanyu', x: 7, y: 10, lv: 5, drill: 1 },
    { id: 'zhangfei', x: 6, y: 9, lv: 5, drill: 1 },
    { id: 'jianyong', x: 4, y: 10, lv: 2, drill: 2 },
  ],
  // Zou Jing's relief column (turn 4) fights under his own command.
  allies: { zoujing: {}, han_archer: {} },
  enemies: [
    { id: 'cheng', x: 6, y: 1, ai: { type: 'guard', leash: 3, radius: 4, wakeTurn: 8 } },
    { id: 'yt_taoist', x: 7, y: 2, lv: 4, ai: { type: 'guard', leash: 4, radius: 5 } },
    { id: 'yt_brute', x: 8, y: 2, lv: 5, ai: { type: 'guard', leash: 3, radius: 4 } },
    { id: 'dengmao', x: 6, y: 4, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'yt_soldier', x: 4, y: 4, lv: 3, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'yt_soldier', x: 8, y: 4, lv: 3, ai: { type: 'hold', radius: 4 } },
    { id: 'yt_soldier', x: 5, y: 3, lv: 3, ai: { type: 'hold', radius: 3 } },
    { id: 'yt_archer', x: 7, y: 3, lv: 3, ai: { type: 'hold', radius: 4 } },
    { id: 'yt_archer', x: 3, y: 1, lv: 3, hardOnly: true, ai: { type: 'guard', leash: 3, radius: 4 } },
    { id: 'yt_soldier', x: 10, y: 1, lv: 3, hardOnly: true, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'refugee', x: 3, y: 4, lv: 2, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 9, y: 4, lv: 2, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 5, y: 5, lv: 2, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 10, y: 6, lv: 2, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'yt_rider', x: 11, y: 1, lv: 3, tag: 'raiders', ai: { type: 'plunder', wakeTurn: 3 } },
    { id: 'yt_rider', x: 11, y: 2, lv: 3, tag: 'raiders', ai: { type: 'plunder', wakeTurn: 3 } },
    { id: 'yt_rider', x: 2, y: 2, lv: 4, notEasy: true, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'yt_brute', x: 9, y: 2, lv: 5, hardOnly: true, ai: { type: 'guard', leash: 4, radius: 4 } },
  ],
  win: { defeat: 'cheng', text: '擊退黃巾大將程遠志' },
  lose: ['liubei', 'hero'],
  turnLimit: 25,
  par: 14,
  objectives: {
    win: '擊退黃巾大將 程遠志',
    lose: '劉備或軍師撤退／超過 25 回合',
  },
  bonus: [
    { id: 'mercy', text: '願降者不殺：沒有擊倒任何流民', check: state => state.stats.refugeesDown === 0 },
    { id: 'villages', text: '東邊兩座村莊都沒被搶', check: state => state.stats.plundered === 0 },
    { id: 'duel', text: '在單挑中擊敗敵將', check: state => state.stats.duelsWon > 0 },
    { id: 'treasure', text: '找到古樹下的寶物', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '14 回合內獲勝', check: state => state.turn <= 14 },
  ],
  duels: [
    {
      hero: 'zhangfei', foe: 'dengmao',
      intro: [T('dengmao', '哪來的黑臉漢子，報上名來！'), T('zhangfei', '燕人張翼德在此！鄧茂，敢與俺單挑嗎？'), T('dengmao', '有何不敢！')],
      win: [{ who: 'narrator', text: '張飛挺起丈八蛇矛，一矛將鄧茂刺落馬下！' }, T('zhangfei', '哈哈哈！還有誰！'), T('rebel', '鄧、鄧將軍敗了……')],
      lose: [T('dengmao', '哼，莽夫一個！'), T('zhangfei', '可惡……俺大意了！')],
    },
    {
      hero: 'guanyu', foe: 'cheng',
      // 程遠志 only takes the challenge once his officer is down and he is hurt.
      requires: (state, foe) => state.units.some(unit => unit.id === 'dengmao' && unit.out) && foe.hp <= foe.stats.maxHp * 0.6,
      locked: '程遠志：「哼，先打贏我的部將鄧茂再說！」（擊退鄧茂、並讓程遠志兵力低於 60% 後才能單挑）',
      intro: [T('cheng', '紅臉的，你是何人？'), T('guanyu', '河東關雲長。程遠志，可敢一戰？'), T('cheng', '好大的口氣！看槍！')],
      win: [{ who: 'narrator', text: '關羽揮動青龍偃月刀，刀光一閃——程遠志落馬敗走！' }, T('guanyu', '（撫鬚）不過如此。')],
      lose: [T('cheng', '哈哈！什麼關雲長，也不過如此！'), T('guanyu', '……是關某輕敵了。')],
    },
  ],
  retreatLines: {
    hero: [think('天書……好重……我撐不住了……'), T('liubei', '先生！全軍後撤，保護先生！')],
    dengmao: [T('dengmao', '可惡……撤、撤退！')],
    cheng: [T('cheng', '這群鄉勇……怎麼可能……'), T('rebel', '主帥敗了！快逃啊！')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('cheng', '區區幾百鄉勇，也敢擋我五萬大軍？鄧茂，給我上！'),
          T('dengmao', '得令！兒郎們，殺！'),
          T('liubei', '反國逆賊，何不早降！拿鋤頭的鄉親們——願降者不殺！'),
          think('演義裡，張飛刺了鄧茂、關羽斬了程遠志……讓他們對上試試！'),
        ] },
        { tip: '敵將附近有「單挑」機會：讓張飛攻擊鄧茂、關羽攻擊程遠志。拿鋤頭的「流民」可以讓劉備、簡雍或主角站在旁邊「招降」。' },
      ],
    },
    {
      id: 'raiders', when: { turn: 2, phase: 'player' }, do: [
        { say: [T('rebel', '東邊有村子！兄弟們，搶糧去！'), T('liubei', '不好，百姓有難！'), think('騎兵跑得快……派雲長從東邊繞過去攔！也可以讓人先站上村莊擋住。')] },
      ],
    },
    {
      id: 'zoujing', when: { turn: 4, phase: 'player' }, do: [
        { spawn: [
          { id: 'zoujing', side: 'player', x: 8, y: 11 },
          { id: 'han_archer', side: 'player', x: 7, y: 11 },
        ] },
        { say: [T('zoujing', '玄德，鄒靖前來接應！'), T('liubei', '來得正好！')] },
        { tip: '鄒靖的官軍是「友軍」（綠色）：他們聽鄒靖的號令，在我軍結束回合後的「友軍行動」時自己出擊。' },
      ],
    },
    {
      id: 'ambush', when: { turn: 5, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'yt_taoist', side: 'enemy', x: 0, y: 3, lv: 4, tag: 'ambush' },
          { id: 'yt_archer', side: 'enemy', x: 0, y: 4, lv: 4, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 1, y: 3, lv: 4, tag: 'ambush', notEasy: true },
          { id: 'yt_brute', side: 'enemy', x: 1, y: 4, lv: 5, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('taoist', '黃天當立！太平道的法術，讓你們見識見識！'), think('西邊山口……是伏兵！太平要術嗎？天書對妖書，來吧！')] },
      ],
    },
    { id: 'dengmao-down', when: { defeated: 'dengmao' }, do: [{ say: [T('cheng', '鄧茂！可惡，全軍給我殺！')] }, { wake: 'cheng' }] },
    { id: 'cheng-hurt', when: { hpBelow: ['cheng', 0.5] }, do: [{ say: [T('cheng', '這、這群人怎麼這麼強……')] }] },
    { id: 'first-recruit', when: { recruited: true }, do: [{ say: [T('rebel', '我們……只是想活下去。'), T('liubei', '放下鋤頭吧。跟著我，不必再挨餓。')] }] },
    { id: 'plunder', when: { plundered: true }, do: [{ say: [T('villager', '我的房子……我的糧食……'), T('liubei', '可惡！')] }] },
    { id: 'cheng-down', when: { defeated: 'cheng' }, do: [{ surrender: true }] },
  ],
  // The Skybook's report before the battle: read it, answer, earn help.
  report: {
    title: 'Scout Report · Daxing Mountain',
    lines: [
      { en: 'The rebel leader, Cheng Yuanzhi, waits in the big camp on the north hill.', zh: '黃巾首領程遠志待在北邊山丘上的大營裡。' },
      { en: 'His officer, Deng Mao, rides at the front.', zh: '他的部將鄧茂騎馬衝在最前面。' },
      { en: 'Many rebels are hungry farmers. They do not want to fight.', zh: '很多黃巾兵其實是挨餓的農民，他們並不想打仗。' },
      { en: 'Two riders are going east to rob the villages.', zh: '兩名騎兵正往東邊去搶劫村莊。' },
      { en: 'Later, more rebels will come through the west pass.', zh: '稍後，會有更多黃巾兵從西邊的山口殺來。' },
      { en: 'An old soldier hid a treasure under the big tree on the west hill.', zh: '一位老兵把寶物藏在西邊山丘的大樹下。' },
    ],
    glossary: {
      leader: '首領', camp: '營地', hill: '山丘', officer: '軍官', front: '前方', hungry: '飢餓的', farmers: '農夫',
      fight: '打仗', riders: '騎兵', east: '東方', rob: '搶劫', villages: '村莊', later: '稍後', west: '西方',
      pass: '山口', treasure: '寶物', tree: '樹', hid: '藏（hide 的過去式）',
    },
    questions: [
      {
        q: '根據軍情，寶物藏在哪裡？', options: ['西邊山丘的大樹下', '東邊村莊的水井裡', '北邊大營的帳篷裡', '南邊小橋的下面'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了寶物的位置！',
      },
      {
        q: '敵人的伏兵會從哪裡殺來？', options: ['東邊的村莊', '西邊的山口', '南邊的道路', '北邊的大營'], answer: 1,
        reward: 'ambush', rewardText: '伏兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第一章 · 青州解圍 ──────────────────────────────────────────────────────
// Liu Bei feigns a retreat to draw the besiegers into the valley, then the
// gong calls Guan Yu and Zhang Fei down from the ridges on either side. Once
// the army pushes back to the walls, Governor Gong Jing sallies out.
const ambushed = state => ['gong', 'gong-late'].some(id => state.fired.includes(id));
const sallied = state => ['sally', 'sally-late'].some(id => state.fired.includes(id));
// They wait in the woods on either slope, halfway down the valley.
// Zou Jing and his archers keep beside Liu Bei through the feint.
const QZ_FOLLOW = { type: 'follow', who: 'liubei', until: ['gong', 'gong-late'] };
const BROTHERS = [{ id: 'guanyu', side: 'player', x: 4, y: 7 }, { id: 'zhangfei', side: 'player', x: 9, y: 7 }];
const SALLY = [
  { spawn: [{ id: 'han_soldier', side: 'player', x: 6, y: 0 }, { id: 'han_rider', side: 'player', x: 6, y: 0 }] },
  { say: [
    T('gongjing', '援軍到了！開城門——青州的弟兄們，隨我殺出去！'),
    T('guanhai', '什麼？城裡的縮頭烏龜也敢出來？'),
    think('龔景開城出擊了！前後夾攻，管亥跑不掉了！'),
  ] },
  { wake: 'guanhai' },
];

export const QINGZHOU = {
  id: 'qingzhou',
  chapter: '第一章',
  title: '青州解圍',
  en: 'The Relief of Qingzhou',
  bg: 'qingzhou',
  map: [
    'WWWWWWGWWWWWWW',
    '.cc...=...cc..',
    '..c.f.=.f..c..',
    '......=.......',
    // The valley: a four-tile road between wooded slopes, under mountain ridges.
    'mhf...=....fhm',
    'mmhhf.=..fhhmm',
    'mmmhf.=..fhmmm',
    'mmThf.==.fhhmm',
    'mmhhf..=.fhmmm',
    'mhhf...=..fhhm',
    'hf.....=....fh',
    'ff.....=....ff',
    'fff....=....ff',
  ],
  treasure: { x: 11, y: 1, item: 'warDrum' },
  ambush: [{ x: 13, y: 10 }, { x: 13, y: 11 }, { x: 12, y: 12 }],
  // Where Liu Bei must end a move to beat the gong.
  signals: [
    { x: 6, y: 11, label: '鳴金', who: 'liubei', until: ['gong', 'gong-late'] },
    { x: 7, y: 11, label: '鳴金', who: 'liubei', until: ['gong', 'gong-late'] },
  ],
  deploy: [
    // The feint: Liu Bei's column stands right before the rebel lines.
    { id: 'liubei', x: 6, y: 4, lv: 6, minLv: 6 },
    { id: 'zoujing', x: 7, y: 4, lv: 5 },
    { id: 'hero', x: 5, y: 5, lv: 6, minLv: 5 },
    { id: 'jianyong', x: 4, y: 5, lv: 5 },
    { id: 'han_archer', x: 8, y: 5, lv: 4 },
  ],
  // Hidden on the ridges until the gong sounds.
  reserve: [{ id: 'guanyu', lv: 7 }, { id: 'zhangfei', lv: 7 }],
  // Zou Jing's men fall back with Liu Bei until the gong sounds; the garrison
  // that sallies from the gate fights its own way.
  allies: { zoujing: QZ_FOLLOW, han_archer: QZ_FOLLOW, han_soldier: {}, han_rider: {} },
  enemies: [
    // The siege line before the gate. Guan Hai leaves it only when the garrison sallies.
    { id: 'guanhai', x: 6, y: 1, ai: { type: 'guard', leash: 2, radius: 3, wakeTurn: 9 } },
    { id: 'yt_brute', x: 5, y: 1, lv: 6, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_taoist', x: 7, y: 1, lv: 5, ai: { type: 'guard', leash: 3, radius: 4 } },
    { id: 'yt_brute', x: 8, y: 1, lv: 6, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 3 } },
    // The two siege camps.
    { id: 'yt_archer', x: 1, y: 1, lv: 5, ai: { type: 'hold', radius: 4 } },
    { id: 'yt_soldier', x: 2, y: 2, lv: 5, ai: { type: 'hold', radius: 3 } },
    { id: 'yt_archer', x: 11, y: 1, lv: 5, ai: { type: 'hold', radius: 4 } },
    { id: 'yt_soldier', x: 10, y: 2, lv: 5, ai: { type: 'hold', radius: 3 } },
    { id: 'refugee', x: 3, y: 1, lv: 3, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 12, y: 2, lv: 3, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 1, y: 4, lv: 3, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 12, y: 4, lv: 3, ai: { type: 'guard', leash: 1, radius: 1 } },
    // The vanguard that chases the feigned retreat.
    { id: 'yt_rider', x: 3, y: 2, lv: 4, ai: { type: 'charge' } },
    { id: 'yt_rider', x: 9, y: 2, lv: 4, ai: { type: 'charge' } },
    { id: 'yt_soldier', x: 5, y: 2, lv: 5, ai: { type: 'charge' } },
    { id: 'yt_soldier', x: 7, y: 2, lv: 5, ai: { type: 'charge' } },
    { id: 'yt_taoist', x: 8, y: 3, lv: 5, ai: { type: 'charge' } },
    { id: 'yt_soldier', x: 4, y: 3, lv: 4, notEasy: true, ai: { type: 'charge' } },
    // One more rider keeps the narrow valley from making the feint a walkover.
    { id: 'yt_rider', x: 9, y: 3, lv: 5, notEasy: true, ai: { type: 'charge' } },
    { id: 'yt_rider', x: 10, y: 3, lv: 6, hardOnly: true, ai: { type: 'charge' } },
  ],
  win: { defeat: 'guanhai', text: '擊退黃巾渠帥管亥，解青州之圍' },
  lose: ['liubei', 'hero'],
  turnLimit: 20,
  par: 13,
  objectives: {
    win: '擊退黃巾渠帥 管亥',
    lose: '劉備或軍師撤退／超過 20 回合',
  },
  bonus: [
    { id: 'lure', text: '誘敵深入：鳴金時有 4 名以上敵兵在山谷裡', check: state => state.stats.lured >= 4 },
    { id: 'mercy', text: '願降者不殺：沒有擊倒任何流民', check: state => state.stats.refugeesDown === 0 },
    { id: 'duel', text: '關羽在單挑中擊敗管亥', check: state => state.stats.duelsWon > 0 },
    { id: 'treasure', text: '找到黃巾營寨裡的戰鼓', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '13 回合內獲勝', check: state => state.turn <= 13 },
  ],
  duels: [
    {
      hero: 'guanyu', foe: 'guanhai',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * 0.6,
      locked: '管亥：「哼，先砍得動我再說！」（讓管亥兵力低於 60% 後才能單挑）',
      intro: [T('guanhai', '紅臉的！聽說程遠志是你砍的？'), T('guanyu', '正是關某。管亥，放下大刀，可留你一命。'), T('guanhai', '哈！問問我這口刀答不答應！')],
      win: [{ who: 'narrator', text: '兩人刀來刀往數十回合——青龍偃月刀一記橫掃，劈斷了管亥的刀柄！' }, T('guanyu', '（撫鬚）此人武藝不凡，可惜走錯了路。')],
      lose: [T('guanhai', '哈哈哈！關雲長，也不過如此！'), T('guanyu', '……好大的力氣。')],
    },
  ],
  retreatLines: {
    hero: [think('天書……字跡模糊了……'), T('liubei', '{zi}！全軍後撤，保護{zi}！')],
    guanhai: [T('guanhai', '可惡……今天算你們走運！撤！'), T('rebel', '渠帥跑了！快逃啊！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    zoujing: [T('zoujing', '鄒某先退，玄德保重！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('guanhai', '哈哈哈！昨天才被打跑，今天又來送死？劉備，你那幾百個鄉勇，夠我塞牙縫嗎？'),
          T('liubei', '（低聲）{zi}，照計畫行事。'),
          T('zoujing', '擂鼓！做做樣子就好，別真的殺進去。'),
          think('先佯敗，把賊兵引進山谷。等玄德公退到南邊的鳴金處，雲長和翼德就會殺出來！'),
        ] },
        { tip: '這一仗要「誘敵」：讓劉備退回南邊發光的「鳴金」處，在那裡結束行動，就會敲鑼發動伏兵。追進山谷的敵兵越多，伏兵越有效；拖到第 4 回合，關羽、張飛也會自己殺出來，但敵軍就不會亂了。鄒靖和官軍弩手是友軍（綠色），會在「友軍行動」時自己跟著劉備後撤。' },
      ],
    },
    { id: 'chase', when: { turn: 1, phase: 'enemy' }, do: [{ say: [T('rebel', '劉備又要逃了！弟兄們，追啊！'), T('guanhai', '一個也別放跑！')] }] },
    {
      id: 'gong', when: { enter: { rect: [6, 11, 7, 11], who: 'liubei' } }, if: state => !ambushed(state), do: [
        { say: [T('liubei', '鳴金——！'), { who: 'narrator', text: '鑼聲響徹山谷。兩側山嶺上，伏兵一齊殺出！' }] },
        { spawn: BROTHERS },
        { panic: { rect: [3, 4, 10, 10], turns: 2 } },
        { say: [T('guanyu', '關雲長在此！賊兵哪裡走！'), T('zhangfei', '燕人張翼德來也！哇呀呀——！'), T('rebel', '有、有埋伏！'), think('成功了！就是現在——三路夾擊！')] },
        { tip: '伏兵發動！山谷裡的黃巾兵陷入「混亂」：攻擊、防禦各 −20%，到下個我方回合結束為止。關羽、張飛這回合就能行動，趁亂殺回去！鄒靖和官軍弩手也不再後撤，會在「友軍行動」時趁亂反攻。' },
      ],
    },
    {
      id: 'gong-late', when: { turn: 4, phase: 'player' }, if: state => !ambushed(state), do: [
        { spawn: BROTHERS },
        { say: [T('zhangfei', '大哥怎麼還不鳴金？俺等不及了！'), T('guanyu', '三弟！……也罷，殺！'), think('伏兵太早現身，賊兵沒有亂……只能硬拚了！')] },
        { tip: '劉備沒有回到鳴金處，關羽、張飛按捺不住先殺出來了。這次敵軍沒有陷入混亂。' },
      ],
    },
    { id: 'sally', when: { enter: { rect: [0, 0, 13, 3] } }, if: state => ambushed(state) && !sallied(state), do: SALLY },
    { id: 'sally-late', when: { turn: 9, phase: 'player' }, if: state => !sallied(state), do: SALLY },
    {
      id: 'ambush', when: { turn: 6, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'yt_rider', side: 'enemy', x: 13, y: 10, lv: 5, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 13, y: 11, lv: 5, tag: 'ambush' },
          { id: 'yt_archer', side: 'enemy', x: 12, y: 12, lv: 5, tag: 'ambush', notEasy: true },
          { id: 'yt_brute', side: 'enemy', x: 13, y: 12, lv: 6, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('rebel', '繞到後面去！抄了他們的營寨！'), think('東南邊……是天書說的騎兵！')] },
      ],
    },
    { id: 'guanhai-hurt', when: { hpBelow: ['guanhai', 0.5] }, do: [{ say: [T('guanhai', '好小子……有兩下子！')] }] },
    { id: 'first-recruit', when: { recruited: true }, do: [{ say: [T('rebel', '城裡有糧……我們只是餓壞了。'), T('liubei', '放下鋤頭吧。青州的糧，會分給每一個人。')] }] },
    { id: 'guanhai-down', when: { defeated: 'guanhai' }, do: [{ surrender: true }] },
  ],
  report: {
    title: 'Scout Report · Qingzhou',
    lines: [
      { en: 'Guan Hai, the rebel chief, stands in front of the city gate.', zh: '黃巾渠帥管亥守在城門前。' },
      { en: 'His army is big, but his men are tired and hungry.', zh: '他的軍隊很龐大，但士兵又累又餓。' },
      { en: 'When we run back, they will chase us into the valley.', zh: '我們一往回跑，他們就會追進山谷。' },
      { en: 'Beat the gong, and our friends will jump out from the hills.', zh: '一敲鑼，我們的伙伴就會從山上殺出來。' },
      { en: 'Later, some riders will come around from the southeast.', zh: '稍後，有些騎兵會從東南方繞過來。' },
      { en: 'The rebels keep a war drum in the small camp by the east wall.', zh: '黃巾軍把一面戰鼓放在東邊城牆旁的小營寨裡。' },
    ],
    glossary: {
      chief: '首領', front: '前面', gate: '城門', army: '軍隊', tired: '疲累的', hungry: '飢餓的', chase: '追趕',
      valley: '山谷', beat: '敲打', gong: '鑼', friends: '朋友；伙伴', jump: '跳', hills: '山丘', later: '稍後',
      riders: '騎兵', southeast: '東南方', keep: '存放', drum: '鼓', camp: '營地', east: '東方', wall: '城牆',
    },
    questions: [
      {
        q: '根據軍情，戰鼓放在哪裡？', options: ['東邊城牆旁的小營寨', '西邊山丘的大樹下', '南邊我軍的營地', '城門前的大路上'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了戰鼓的位置！',
      },
      {
        q: '稍後，騎兵會從哪個方向繞過來？', options: ['西北方', '東南方', '正北方', '西南方'], answer: 1,
        reward: 'ambush', rewardText: '敵軍包抄的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第二章 · 潁川火攻 ──────────────────────────────────────────────────────
// A night attack on rebels camped in dry grass. Once the south wind rises
// (turn 2), fire arrows and the Fire spell set the grass alight and the
// blaze sweeps north through the camps. Cao Cao rides in from the northwest
// to cut off Zhang Liang's retreat.
export const YINGCHUAN = {
  id: 'yingchuan',
  chapter: '第二章',
  title: '潁川火攻',
  en: 'Fire at Yingchuan',
  bg: 'yingchuan',
  night: true,
  fire: { wind: 'north', burn: 2, damage: 0.2, arrows: true },
  map: [
    '=.hhhhccchhhmm',
    '=..hhhc=chh.mm',
    '=......=....f.',
    '.gggggg=ggggg.',
    '.ggccgg=ggccg.',
    '=gggggg=gggggg',
    '.ggggcc=ggggg.',
    '.fggggg=gggff.',
    '..f....=...f..',
    '.......=....r.',
    'ff.....=.....f',
    'fff....=....ff',
  ],
  treasure: { x: 12, y: 9, item: 'fireCloth' },
  ambush: [{ x: 0, y: 4 }, { x: 0, y: 5 }, { x: 0, y: 6 }],
  deploy: [
    { id: 'liubei', x: 7, y: 10, lv: 7, minLv: 7 },
    { id: 'hero', x: 7, y: 11, lv: 7, minLv: 7 },
    { id: 'guanyu', x: 8, y: 10, lv: 8, minLv: 8 },
    { id: 'zhangfei', x: 6, y: 10, lv: 8, minLv: 8 },
    // Jian Yong and Lu Zhi's crossbowmen carry Huangfu Song's fire arrows.
    { id: 'jianyong', x: 4, y: 10, lv: 6, minLv: 6 },
    { id: 'han_archer', x: 10, y: 10, lv: 6 },
  ],
  // Lu Zhi's crossbowmen hold until the wind; Cao Cao's riders (turn 6) fight their own way.
  allies: { caocao: {}, han_rider: {}, han_archer: {} },
  enemies: [
    // Zhang Liang's command post on the north hills, beyond the reach of the fire.
    { id: 'zhangliang', x: 7, y: 0, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'yt_brute', x: 6, y: 1, lv: 8, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_brute', x: 8, y: 1, lv: 8, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_archer', x: 4, y: 1, lv: 7, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'yt_archer', x: 10, y: 1, lv: 7, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'yt_taoist', x: 6, y: 0, lv: 8, hardOnly: true, ai: { type: 'guard', leash: 1, radius: 3 } },
    // The camps asleep in the grass wake when the flames reach them, someone
    // comes near, or turn 5 arrives.
    { id: 'bocai', x: 6, y: 6, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_soldier', x: 5, y: 6, lv: 7, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_soldier', x: 3, y: 4, lv: 7, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_taoist', x: 4, y: 4, lv: 7, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_archer', x: 2, y: 5, lv: 7, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_rider', x: 10, y: 4, lv: 7, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_soldier', x: 11, y: 4, lv: 7, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_archer', x: 10, y: 6, lv: 7, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_soldier', x: 9, y: 3, lv: 7, notEasy: true, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_rider', x: 3, y: 3, lv: 8, hardOnly: true, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_brute', x: 12, y: 5, lv: 8, hardOnly: true, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    // Sentries at the southern edge of the grass.
    { id: 'yt_archer', x: 4, y: 7, lv: 6, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
    { id: 'yt_soldier', x: 9, y: 7, lv: 6, ai: { type: 'hold', radius: 2, wakeTurn: 5 } },
  ],
  win: { defeat: 'zhangliang', text: '擊退人公將軍張梁，火燒潁川黃巾大營' },
  lose: ['liubei', 'hero'],
  turnLimit: 20,
  par: 12,
  objectives: {
    win: '擊退人公將軍 張梁',
    lose: '劉備或軍師撤退／超過 20 回合',
  },
  bonus: [
    { id: 'wait', text: '等待風起：起風之前沒有出手攻擊', check: state => !state.stats.struckEarly },
    { id: 'burn', text: '火燒連營：大火燒到 8 名以上敵兵', check: state => (state.fire?.caught.length || 0) >= 8 },
    { id: 'duel', text: '張飛在單挑中擊敗波才', check: state => state.stats.duelsWon > 0 },
    { id: 'treasure', text: '找到古廟裡的火浣布', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '12 回合內獲勝', check: state => state.turn <= 12 },
  ],
  duels: [
    {
      hero: 'zhangfei', foe: 'bocai',
      intro: [T('bocai', '黑臉的！這把火是你們放的？！'), T('zhangfei', '燕人張翼德在此！波才，敢跟俺單挑嗎？'), T('bocai', '好！先宰了你這黑廝！')],
      win: [{ who: 'narrator', text: '張飛暴喝一聲，丈八蛇矛連刺三下——波才翻身落馬，狼狽而逃！' }, T('zhangfei', '哈哈哈！痛快！這一仗可把俺憋壞了！')],
      lose: [T('bocai', '哼，力氣倒不小！'), T('zhangfei', '可惡……再來！')],
    },
  ],
  retreatLines: {
    hero: [think('好嗆……天書……看不清了……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    zhangliang: [T('zhangliang', '天公將軍不會放過你們的……撤！'), T('rebel', '人公將軍跑了！快逃啊！')],
    bocai: [T('bocai', '這把火……燒得我好苦！撤！')],
    caocao: [T('caocao', '曹某先退一步，諸位保重！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('zhangliang', '官軍不敢來？哈哈哈，那就讓他們在外頭吹冷風吧！'),
          T('liubei', '（低聲）全軍噤聲。風未起，誰都不許出手。'),
          T('zhangfei', '（小聲）大哥，俺的蛇矛都快生鏽了……'),
          think('天書說 wait for the wind。先讓憲和到草叢邊，等南風一起就放火箭！'),
        ] },
        { tip: '夜襲潁川：黃巾兵睡在乾草叢裡。第 2 回合會吹起南風——在那之前先別出手，也別走進敵人 2 格以內把他們吵醒。先讓簡雍到草叢邊就位吧！盧植撥來的官軍弩手是友軍，會等風起再一起放箭。' },
      ],
    },
    {
      id: 'wind', when: { turn: 2, phase: 'player' }, do: [
        { wind: true },
        { say: [{ who: 'narrator', text: '夜半，南風驟起，吹得滿野乾草沙沙作響。' }, T('liubei', '風起了——放火箭！'), think('就是現在！')] },
        { tip: '起風了！弓兵攻擊草叢或營寨裡的敵人會射出「火箭」點燃那一格，軍師的「烈火」也一樣。火每回合往北（下風處）燒一格，乾草還會往兩旁燒開；被火燒到的敵人會受傷、陷入混亂。地圖上冒煙的格子，下次延燒就會起火，別站在那裡！' },
      ],
    },
    {
      id: 'fire', when: { ignited: true }, do: [
        { say: [T('rebel', '著、著火了！營寨著火了！'), T('zhangliang', '慌什麼！快叫醒大家，往南衝出火場！')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 5, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'yt_rider', side: 'enemy', x: 0, y: 5, lv: 7, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 0, y: 4, lv: 7, tag: 'ambush' },
          { id: 'yt_archer', side: 'enemy', x: 0, y: 6, lv: 7, tag: 'ambush', notEasy: true },
          { id: 'yt_rider', side: 'enemy', x: 0, y: 7, lv: 7, tag: 'ambush', notEasy: true },
          { id: 'yt_brute', side: 'enemy', x: 0, y: 3, lv: 8, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('rebel', '援軍到了！從西邊殺過去，救人公將軍！'), think('西邊大路……天書說的援兵！')] },
      ],
    },
    {
      id: 'caocao', when: { turn: 6, phase: 'player' }, do: [
        { spawn: [
          { id: 'caocao', side: 'player', x: 0, y: 1 },
          { id: 'han_rider', side: 'player', x: 0, y: 0, lv: 7 },
          { id: 'han_rider', side: 'player', x: 1, y: 1, lv: 7 },
        ] },
        { say: [
          T('caocao', '騎都尉曹操在此！張梁，你的退路已經斷了！'),
          T('zhangliang', '哪、哪來的紅旗騎兵？！'),
          T('liubei', '好一支精兵……'),
          think('曹操！？未來的魏武帝……現在的他，只是個騎都尉。'),
        ] },
        { tip: '曹操率騎兵從西北方殺到！他們是友軍（綠色），會在「友軍行動」時自己出擊。曹操撤退不會敗北——趁他從背後牽制，我軍一起夾擊張梁！' },
        { wake: 'zhangliang' },
      ],
    },
    { id: 'zhangliang-hurt', when: { hpBelow: ['zhangliang', 0.5] }, do: [{ say: [T('zhangliang', '可惡……太平道的法術，竟敵不過一把火！')] }] },
    { id: 'bocai-down', when: { defeated: 'bocai' }, do: [{ say: [T('zhangliang', '波才！……沒用的東西！')] }] },
  ],
  report: {
    title: 'Scout Report · Yingchuan',
    lines: [
      { en: 'Zhang Liang, the rebel general, sits on the north hill.', zh: '黃巾大將張梁坐鎮在北邊的山丘上。' },
      { en: 'His men sleep in the tall, dry grass.', zh: '他的部下睡在又高又乾的草叢裡。' },
      { en: 'Wait for the south wind. Then shoot fire arrows.', zh: '等南風吹起來，再射火箭。' },
      { en: 'The fire runs north with the wind, so stay behind it.', zh: '火會順著風往北燒，所以要待在火的後面。' },
      { en: 'Later, more rebels will come down the west road.', zh: '稍後，會有更多黃巾兵從西邊的大路過來。' },
      { en: 'A cloth that fire cannot burn is hidden in the old temple to the east.', zh: '一塊燒不壞的布，藏在東邊的古廟裡。' },
    ],
    glossary: {
      rebel: '叛亂的；叛軍', general: '將軍', sits: '坐鎮；坐', north: '北方', hill: '山丘', sleep: '睡覺', tall: '高的',
      dry: '乾燥的', grass: '草', wait: '等待', south: '南方', wind: '風', shoot: '射', fire: '火', arrows: '箭',
      runs: '跑；蔓延', stay: '待著', behind: '在……後面', later: '稍後', rebels: '叛軍', west: '西方', road: '道路',
      cloth: '布', burn: '燒', hidden: '藏起來的', old: '古老的', temple: '廟', east: '東方',
    },
    questions: [
      {
        q: '根據軍情，燒不壞的布藏在哪裡？', options: ['東邊的古廟', '北邊的山丘', '西邊的大路', '草叢裡的營寨'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了古廟的位置！',
      },
      {
        q: '稍後，更多黃巾兵會從哪裡來？', options: ['南邊的河邊', '西邊的大路', '北邊的山丘', '東邊的古廟'], answer: 1,
        reward: 'ambush', rewardText: '援兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第二章 · 廣宗救駕 ──────────────────────────────────────────────────────
// Zhang Jiao's army has routed Dong Zhuo and trapped him north of the river:
// rebels hold the bridge and both shallows, and fast riders hunt him. Break
// through, lead him back to the camp in the south, then drive off Zhang Jiao.
const HUNT = { type: 'charge', prey: 'dongzhuo' };
export const GUANGZONG = {
  id: 'guangzong',
  chapter: '第二章',
  title: '廣宗救駕',
  en: 'Rescue at Guangzong',
  bg: 'guangzong',
  map: [
    'WWWWWWGWWWWWWW',
    'h.....=....cch',
    'hh.f..=..f.c.h',
    '......=.......',
    '.f..h.=.h...f.',
    '......=.......',
    '~~_~~~b~~~~_~~',
    '......=.......',
    'f.....=....f..',
    'ff..h.=.h.....',
    'f.....=.....ff',
    'ff..cc=cc...ff',
  ],
  treasure: { x: 12, y: 1, item: 'luzhiNotes' },
  ambush: [{ x: 0, y: 8 }, { x: 0, y: 9 }, { x: 0, y: 10 }],
  // Dong Zhuo and his riders are safe once they leave from the camp.
  exits: [{ x: 5, y: 11 }, { x: 6, y: 11 }, { x: 7, y: 11 }],
  escort: ['dongzhuo', 'liang_rider'],
  deploy: [
    { id: 'liubei', x: 6, y: 10, lv: 8, minLv: 8 },
    { id: 'hero', x: 5, y: 10, lv: 8, minLv: 8 },
    { id: 'guanyu', x: 7, y: 9, lv: 9, minLv: 9 },
    { id: 'zhangfei', x: 6, y: 9, lv: 9, minLv: 9 },
    { id: 'jianyong', x: 4, y: 10, lv: 7, minLv: 7 },
    { id: 'han_archer', x: 8, y: 10, lv: 7 },
    // The guests, routed and hurt. They are allies: they act on their own.
    { id: 'dongzhuo', x: 6, y: 4, wounded: 0.6 },
    { id: 'liang_rider', x: 5, y: 4, lv: 8, wounded: 0.6 },
    { id: 'liang_rider', x: 7, y: 4, lv: 8, wounded: 0.6 },
  ],
  // Dong Zhuo and his riders make for the camp on their own once we open a way.
  allies: { dongzhuo: {}, liang_rider: {}, han_archer: {} },
  enemies: [
    // Zhang Jiao waits at the city gate until turn 6, or until we come close.
    { id: 'zhangjiao', x: 6, y: 0, ai: { type: 'hold', radius: 2, wakeTurn: 6 } },
    { id: 'yt_taoist', x: 5, y: 1, lv: 9, ai: { type: 'hold', radius: 2, wakeTurn: 6 } },
    // A second Taoist to heal him on the hard road only.
    { id: 'yt_taoist', x: 7, y: 1, lv: 9, hardOnly: true, ai: { type: 'hold', radius: 2, wakeTurn: 6 } },
    { id: 'yt_brute', x: 6, y: 1, lv: 9, hardOnly: true, ai: { type: 'hold', radius: 1, wakeTurn: 6 } },
    { id: 'yt_archer', x: 4, y: 1, lv: 9, hardOnly: true, ai: { type: 'hold', radius: 2, wakeTurn: 6 } },
    // The blockade on the bridge and the two shallows.
    { id: 'yt_soldier', x: 6, y: 6, lv: 9, ai: { type: 'guard', leash: 0, radius: 2 } },
    { id: 'yt_soldier', x: 2, y: 6, lv: 8, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'yt_soldier', x: 11, y: 6, lv: 8, ai: { type: 'guard', leash: 1, radius: 2 } },
    // The hunters on Dong Zhuo's heels.
    { id: 'yt_rider', x: 2, y: 3, lv: 8, ai: HUNT },
    { id: 'yt_rider', x: 11, y: 3, lv: 8, ai: HUNT },
    { id: 'yt_soldier', x: 4, y: 2, lv: 8, ai: HUNT },
    { id: 'yt_archer', x: 9, y: 2, lv: 8, ai: HUNT },
    { id: 'yt_soldier', x: 10, y: 1, lv: 8, hardOnly: true, ai: HUNT },
    { id: 'yt_rider', x: 1, y: 1, lv: 9, hardOnly: true, ai: HUNT },
  ],
  win: { defeat: 'zhangjiao', text: '擊退天公將軍張角，救出董卓' },
  lose: ['liubei', 'hero', 'dongzhuo'],
  turnLimit: 20,
  par: 12,
  objectives: {
    win: '擊退天公將軍 張角',
    lose: '劉備、軍師或董卓撤退／超過 20 回合',
  },
  bonus: [
    { id: 'escort', text: '護送董卓平安回到南邊大營', check: state => state.stats.evacuated.includes('dongzhuo') },
    { id: 'liang', text: '兩名西涼騎兵都沒有撤退', check: state => !state.stats.retreated.includes('liang_rider') },
    { id: 'treasure', text: '找到官軍舊營裡的盧公手札', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '12 回合內獲勝', check: state => state.turn <= 12 },
  ],
  retreatLines: {
    hero: [think('天書……好燙……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    dongzhuo: [T('dongzhuo', '可惡……本將軍竟會敗在這群烏合之眾手裡……'), T('liubei', '董將軍！')],
    liang_rider: [T('dongzhuo', '哼，沒用的東西。')],
    zhangjiao: [T('zhangjiao', '蒼天已死……可是我，還不能死在這裡。撤！'), T('rebel', '天公將軍退了！快回城！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('dongzhuo', '來、來人！哪裡來的援軍？快來救本將軍！'),
          T('zhangjiao', '董卓，你的兵都跑光了。黃天當立——今日就拿你祭旗！'),
          T('liubei', '雲長、翼德，先打通橋頭，接董將軍過河！'),
          think('董卓……將來會火燒洛陽的那個董卓。可是現在，他只是一個快被殺死的人。'),
        ] },
        { tip: '受傷的董卓和兩名西涼騎兵是友軍（綠色），不聽我們指揮：他們會在「友軍行動」時自己往南邊大營發光的「撤離」處逃。黃巾騎兵會死命追殺董卓，木橋和兩處淺灘都被黃巾兵堵住了——替他打通一條路、擋住追兵！董卓撤退就會敗北！' },
      ],
    },
    {
      id: 'safe', when: { evacuated: 'dongzhuo' }, do: [
        { say: [
          T('dongzhuo', '哼……總算來了幾個有點用的。'),
          T('zhangjiao', '跑了？……等等，那孩子手上的書……'),
          T('zhangjiao', '天書？！傳令下去，整軍準備出城！'),
          think('張角……看見天書了？'),
        ] },
      ],
    },
    {
      id: 'sortie', when: { turn: 6, phase: 'player' }, do: [
        { say: [T('zhangjiao', '區區幾個鄉勇，也敢壞我好事？全軍出城！'), think('張角親自出城了！')] },
        { wake: true },
      ],
    },
    {
      id: 'ambush', when: { turn: 5, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'yt_rider', side: 'enemy', x: 0, y: 9, lv: 8, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 0, y: 8, lv: 8, tag: 'ambush' },
          { id: 'yt_archer', side: 'enemy', x: 0, y: 10, lv: 8, tag: 'ambush', hardOnly: true },
          { id: 'yt_brute', side: 'enemy', x: 1, y: 8, lv: 9, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('rebel', '抄後路！別讓他們回大營！'), think('西邊的樹林……天書說的伏兵！')] },
      ],
    },
    { id: 'jiao-hurt', when: { hpBelow: ['zhangjiao', 0.5] }, do: [{ say: [T('zhangjiao', '你也拿到了天書？……原來如此。原來，我不是唯一的一個。'), think('他在說什麼……？')] }] },
  ],
  report: {
    title: 'Scout Report · Guangzong',
    lines: [
      { en: 'General Dong Zhuo is hurt and trapped north of the river.', zh: '董卓將軍受了傷，被困在河的北邊。' },
      { en: 'Rebel riders are hunting him, and they are fast.', zh: '黃巾騎兵正在追殺他，而且跑得很快。' },
      { en: 'Rebels block the bridge and the two shallow crossings.', zh: '黃巾兵堵住了木橋和兩處淺灘。' },
      { en: 'Open a way and bring him back to our camp in the south.', zh: '打通一條路，把他帶回南邊我們的大營。' },
      { en: 'Later, more rebels will come out of the west woods.', zh: '稍後，會有更多黃巾兵從西邊的樹林衝出來。' },
      { en: 'Lu Zhi left his notes in his old camp, northeast of the city gate.', zh: '盧植把他的手札留在城門東北邊的舊營裡。' },
    ],
    glossary: {
      general: '將軍', hurt: '受傷的', trapped: '被困住的', north: '北方', river: '河', rebel: '叛軍的', riders: '騎兵',
      hunting: '追捕', fast: '快的', block: '擋住', bridge: '橋', shallow: '淺的', crossings: '渡口', open: '打開',
      way: '路', bring: '帶來', back: '回來', camp: '營地', south: '南方', later: '稍後', rebels: '叛軍', west: '西方',
      woods: '樹林', left: '留下（leave 的過去式）', notes: '筆記；手札', old: '舊的', northeast: '東北方', city: '城市', gate: '城門',
    },
    questions: [
      {
        q: '根據軍情，盧植的手札留在哪裡？', options: ['城門東北邊的舊營', '南邊我軍的大營', '西邊的樹林', '河上的木橋'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了舊營的位置！',
      },
      {
        q: '稍後，更多黃巾兵會從哪裡衝出來？', options: ['北邊的城門', '西邊的樹林', '東邊的淺灘', '南邊的大營'], answer: 1,
        reward: 'ambush', rewardText: '伏兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第二章 · 曲陽破妖術 ────────────────────────────────────────────────────
// Zhang Bao's sorcery comes from three altars. Each conjures a paper soldier
// every enemy phase, and while any stands he takes only a third of any harm.
// One of ours ending a move on an altar splashes it with blood and breaks it,
// and its paper soldiers fall back into paper.
export const QUYANG = {
  id: 'quyang',
  chapter: '第二章',
  title: '曲陽破妖術',
  en: 'Breaking the Spell at Quyang',
  bg: 'quyang',
  gloom: true,
  map: [
    'mmhh..hh..hhmm',
    'mh...f.=.f..hm',
    'h......=.....h',
    '.h.....A....h.',
    '.hA..f.=.f.Ah.',
    '.......=......',
    'f....h.=.h...f',
    'ff.....=....ff',
    '....f..=..f...',
    'T......=......',
    'ff.....=....ff',
    'fff..cc=cc.fff',
  ],
  sorcery: { altars: [{ x: 2, y: 4 }, { x: 7, y: 3 }, { x: 11, y: 4 }], summon: 'paper_soldier', lv: 8, cap: 3 },
  treasure: { x: 0, y: 9, item: 'peachCharm' },
  ambush: [{ x: 13, y: 7 }, { x: 13, y: 8 }, { x: 13, y: 9 }],
  deploy: [
    { id: 'liubei', x: 7, y: 10, lv: 9, minLv: 9 },
    { id: 'hero', x: 6, y: 11, lv: 9, minLv: 9 },
    { id: 'guanyu', x: 8, y: 10, lv: 10, minLv: 10 },
    { id: 'zhangfei', x: 6, y: 10, lv: 10, minLv: 10 },
    { id: 'jianyong', x: 4, y: 11, lv: 7, minLv: 7 },
    // Zhu Jun's veterans, with the blood for the altars.
    { id: 'han_archer', x: 9, y: 10, lv: 10 },
    { id: 'han_rider', x: 8, y: 11, lv: 10 },
  ],
  // The government troops follow their own officers.
  allies: { han_archer: {}, han_rider: {} },
  enemies: [
    // Zhang Bao on the north hill, shielded by his sorcery.
    { id: 'zhangbao', x: 7, y: 0, ward: true, ai: { type: 'guard', leash: 2, radius: 3, wakeTurn: 9 } },
    { id: 'yt_archer', x: 6, y: 1, lv: 9, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_archer', x: 8, y: 1, lv: 9, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_brute', x: 7, y: 2, lv: 9, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'yt_brute', x: 6, y: 2, lv: 10, hardOnly: true, ai: { type: 'guard', leash: 1, radius: 2 } },
    // A Taoist keeps watch beside each altar.
    { id: 'yt_taoist', x: 1, y: 4, lv: 9, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'yt_taoist', x: 8, y: 3, lv: 9, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'yt_taoist', x: 12, y: 4, lv: 9, ai: { type: 'guard', leash: 1, radius: 2 } },
    // Gao Sheng leads the charge down the valley.
    { id: 'gaosheng', x: 7, y: 5, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'yt_soldier', x: 4, y: 3, lv: 9, ai: { type: 'hold', radius: 3, wakeTurn: 3 } },
    { id: 'yt_soldier', x: 10, y: 3, lv: 9, ai: { type: 'hold', radius: 3, wakeTurn: 3 } },
    { id: 'yt_rider', x: 3, y: 6, lv: 9, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'yt_soldier', x: 10, y: 6, lv: 9, hardOnly: true, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'yt_rider', x: 11, y: 2, lv: 10, hardOnly: true, ai: { type: 'charge', wakeTurn: 3 } },
  ],
  win: { defeat: 'zhangbao', text: '破除妖術，擊退地公將軍張寶' },
  lose: ['liubei', 'hero'],
  turnLimit: 20,
  par: 13,
  objectives: {
    win: '擊退地公將軍 張寶',
    lose: '劉備或軍師撤退／超過 20 回合',
  },
  bonus: [
    { id: 'blood', text: '第 7 回合以前破壞三座法壇', check: state => state.stats.altarsDown != null && state.stats.altarsDown <= 7 },
    { id: 'duel', text: '張飛在單挑中擊敗高昇', check: state => state.stats.duelsWon > 0 },
    { id: 'treasure', text: '找到老桃樹下的桃木護符', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '13 回合內獲勝', check: state => state.turn <= 13 },
  ],
  duels: [
    {
      hero: 'zhangfei', foe: 'gaosheng',
      intro: [T('gaosheng', '黑臉的！昨天被我們的神兵嚇跑的，就是你們吧？'), T('zhangfei', '神兵？紙糊的罷了！燕人張翼德在此，高昇，過來受死！'), T('gaosheng', '好大的口氣！看槍！')],
      win: [{ who: 'narrator', text: '兩馬相交，不到三回合——丈八蛇矛一挑，高昇翻身落馬！' }, T('zhangfei', '哈哈哈！這個可不是紙人！')],
      lose: [T('gaosheng', '哼，也不過如此！'), T('zhangfei', '可惡……再來！')],
    },
  ],
  retreatLines: {
    hero: [think('黑風……天書……看不見了……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    zhangbao: [T('zhangbao', '我的法術……竟然破了……撤！撤回陽城！'), T('rebel', '地公將軍跑了！快逃啊！')],
    gaosheng: [T('gaosheng', '可惡……撤！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('zhangbao', '哈哈哈！昨天的苦頭還沒吃夠？今天讓你們見識真正的天兵天將！'),
          T('liubei', '三座法壇……{zi}說得沒錯。弟兄們，把豬羊狗血帶上！'),
          T('zhangfei', '俺殺了一早上的豬，就等這一刻！'),
          think('法壇立著，張寶就有妖術護體，打他也只傷得了皮毛。先破壇！'),
        ] },
        { tip: '張寶的妖術來自三座「法壇」。只要還有一座法壇立著，張寶就有妖術護體，受到的傷害只剩三成多；每座法壇每回合還會變出一個「紙人兵」。讓我軍走到法壇上結束行動，就能潑上狗血、破壞法壇，它變出來的紙人兵也會一起變回廢紙！朱儁的官軍（友軍）也帶著狗血，走得到法壇時也會去潑。' },
      ],
    },
    {
      id: 'conjure', when: { turn: 1, phase: 'enemy' }, do: [
        { say: [T('zhangbao', '天地無極，紙人聽令——起！'), think('真的變出兵來了！……仔細看，是紙做的。')] },
      ],
    },
    {
      id: 'first-altar', when: { broken: 1 }, do: [
        { say: [T('zhangfei', '嘿！紙人變回一張紙啦！'), T('zhangbao', '誰、誰敢壞我法壇！')] },
      ],
    },
    {
      id: 'spell-broken', when: { broken: 3 }, do: [
        { say: [
          { who: 'narrator', text: '最後一座法壇轟然倒下。滿天黑氣散去，紙人草馬紛紛墜地。' },
          T('zhangbao', '不、不可能！我的法術——！'),
          T('liubei', '妖術已破！全軍，殺上山去！'),
        ] },
        { tip: '三座法壇全破了！張寶的妖術護體消失，現在可以全力攻擊他了。' },
        { wake: 'zhangbao' },
      ],
    },
    {
      id: 'ambush', when: { turn: 6, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'yt_rider', side: 'enemy', x: 13, y: 8, lv: 9, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 13, y: 9, lv: 9, tag: 'ambush' },
          { id: 'yt_archer', side: 'enemy', x: 13, y: 7, lv: 9, tag: 'ambush', hardOnly: true },
          { id: 'yt_brute', side: 'enemy', x: 12, y: 8, lv: 10, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('rebel', '從東邊包抄！救地公將軍！'), think('東邊……天書說的援兵來了！')] },
      ],
    },
    { id: 'zhangbao-hurt', when: { hpBelow: ['zhangbao', 0.5] }, do: [{ say: [T('zhangbao', '大哥說過，總有一天會有人帶著天書來……原來就是你！')] }] },
    { id: 'gaosheng-down', when: { defeated: 'gaosheng' }, do: [{ say: [T('zhangbao', '高昇！……沒用的東西！')] }] },
  ],
  report: {
    title: 'Scout Report · Quyang',
    lines: [
      { en: 'Zhang Bao, the rebel sorcerer, stands on the north hill.', zh: '黃巾的妖術師張寶站在北邊的山丘上。' },
      { en: 'His magic comes from three altars: west, north and east.', zh: '他的法術來自三座法壇：西邊、北邊和東邊。' },
      { en: 'Each altar makes paper soldiers. They are weak, but they keep coming.', zh: '每座法壇都會變出紙人兵。他們很弱，卻會一直出現。' },
      { en: 'Pour blood on an altar to break it, and its paper soldiers will fall.', zh: '把血潑在法壇上就能破壞它，它變出的紙人兵也會倒下。' },
      { en: 'Later, more rebels will come from the east.', zh: '稍後，會有更多黃巾兵從東邊過來。' },
      { en: 'Under the old peach tree in the west, there is a charm against magic.', zh: '西邊的老桃樹下，有一個能抵擋法術的護符。' },
    ],
    glossary: {
      rebel: '叛軍的', sorcerer: '妖術師', stands: '站著', north: '北方', hill: '山丘', magic: '魔法；法術', comes: '來自',
      three: '三', altars: '祭壇；法壇', west: '西方', east: '東方', each: '每一個', makes: '製造', paper: '紙',
      soldiers: '士兵', weak: '弱的', keep: '持續', coming: '來', pour: '倒；潑', blood: '血', break: '打破', fall: '倒下',
      later: '稍後', rebels: '叛軍', under: '在……下面', old: '老的', peach: '桃子', tree: '樹', charm: '護身符', against: '對抗',
    },
    questions: [
      {
        q: '根據軍情，能抵擋法術的護符在哪裡？', options: ['西邊的老桃樹下', '北邊的山丘上', '東邊的法壇旁', '南邊的大營裡'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了老桃樹的位置！',
      },
      {
        q: '稍後，更多黃巾兵會從哪個方向過來？', options: ['北方', '西方', '東方', '南方'], answer: 2,
        reward: 'ambush', rewardText: '援兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第三章 · 宛城・網開一面 ────────────────────────────────────────────────
// Zhu Jun lifts the siege on the southeast and storms the northwest, so the
// rebels pour out of the gate and run down the road for the gap in the
// southeast corner. Strike the fleeing column from the hills and stop Han
// Zhong before he slips away. Close every way out, and they fight to the death.
const RUN = { type: 'flee' };
export const OPENSIDE = {
  id: 'openside',
  chapter: '第三章',
  title: '宛城・網開一面',
  en: 'Leave One Side Open',
  bg: 'wancheng',
  map: [
    'WWWWWW..h..mmm',
    'W.cc.G..hh..mm',
    'W.c..W......fm',
    'W....G==.....h',
    'WWGWWW.=..ff.h',
    '.....f.=..f...',
    '.hh....==..hh.',
    '.hT..f..=..hh.',
    '~~~~~~~~b~_..h',
    '.f..f...=....f',
    'ff......==....',
    'fff..f...=====',
  ],
  // The gap Zhu Jun left open: rebels who reach it are gone.
  escape: [{ x: 13, y: 9 }, { x: 13, y: 10 }, { x: 13, y: 11 }],
  treasure: { x: 2, y: 7, item: 'strawSandals' },
  ambush: [{ x: 6, y: 0 }, { x: 7, y: 0 }, { x: 9, y: 0 }],
  deploy: [
    // Lying in wait on the hills southeast of the city, beside the road.
    { id: 'liubei', x: 12, y: 8, lv: 10, minLv: 10 },
    { id: 'hero', x: 13, y: 7, lv: 10, minLv: 10 },
    { id: 'guanyu', x: 12, y: 6, lv: 11, minLv: 11 },
    { id: 'zhangfei', x: 11, y: 7, lv: 11, minLv: 11 },
    { id: 'jianyong', x: 12, y: 7, lv: 8, minLv: 8 },
    // Zhu Jun's men still watching the south gate. They follow their own
    // officers and ride down Han Zhong from behind when he breaks out.
    { id: 'han_rider', x: 3, y: 6, lv: 9 },
    { id: 'han_archer', x: 5, y: 6, lv: 9 },
  ],
  allies: { han_rider: { type: 'charge', prey: 'hanzhong' }, han_archer: { type: 'charge', prey: 'hanzhong' } },
  enemies: [
    // The vanguard is already out of the gates and running for the gap.
    { id: 'yt_rider', x: 7, y: 5, lv: 10, ai: RUN },
    { id: 'yt_soldier', x: 7, y: 4, lv: 10, ai: RUN },
    { id: 'refugee', x: 6, y: 5, lv: 6, ai: RUN },
    { id: 'refugee', x: 2, y: 5, lv: 6, ai: RUN },
    { id: 'yt_soldier', x: 6, y: 3, lv: 10, ai: RUN },
    { id: 'yt_archer', x: 6, y: 1, lv: 10, notEasy: true, ai: RUN },
    { id: 'yt_rider', x: 8, y: 3, lv: 11, hardOnly: true, ai: RUN },
    // Han Zhong and his guard wait inside until the way is clear.
    { id: 'hanzhong', x: 2, y: 2, ai: { type: 'flee', wakeTurn: 2 } },
    { id: 'yt_brute', x: 3, y: 2, lv: 11, ai: { type: 'flee', wakeTurn: 2 } },
    { id: 'yt_archer', x: 2, y: 1, lv: 10, ai: { type: 'flee', wakeTurn: 2 } },
    { id: 'yt_soldier', x: 3, y: 3, lv: 10, ai: { type: 'flee', wakeTurn: 2 } },
    // His Taoist patches him up as he runs: only the hard road has one.
    { id: 'yt_taoist', x: 1, y: 2, lv: 10, hardOnly: true, ai: { type: 'flee', wakeTurn: 2 } },
    { id: 'yt_brute', x: 4, y: 1, lv: 11, hardOnly: true, ai: { type: 'flee', wakeTurn: 2 } },
    // The last of the townsfolk.
    { id: 'refugee', x: 1, y: 1, lv: 6, ai: { type: 'flee', wakeTurn: 3 } },
    { id: 'refugee', x: 4, y: 3, lv: 6, ai: { type: 'flee', wakeTurn: 3 } },
  ],
  win: { defeat: 'hanzhong', text: '擊退黃巾渠帥韓忠' },
  lose: ['liubei', 'hero'],
  turnLimit: 12,
  par: 7,
  objectives: {
    win: '擊退黃巾渠帥 韓忠',
    lose: '劉備或軍師撤退／韓忠逃出東南缺口／超過 12 回合',
  },
  bonus: [
    { id: 'gap', text: '網開一面：沒有把任何敵軍逼入「死戰」', check: state => state.stats.cornered === 0 },
    { id: 'mercy', text: '願降者不殺：沒有擊倒任何流民', check: state => state.stats.refugeesDown === 0 },
    { id: 'duel', text: '關羽在單挑中擊敗韓忠', check: state => state.stats.duelsWon > 0 },
    { id: 'treasure', text: '找到河邊古樹下的千里草鞋', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '7 回合內獲勝', check: state => state.turn <= 7 },
  ],
  duels: [
    {
      hero: 'guanyu', foe: 'hanzhong',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * 0.6,
      locked: '韓忠：「讓開！我沒空跟你耗！」（讓韓忠兵力低於 60% 後才能單挑）',
      intro: [T('hanzhong', '紅臉的，讓開！我只想帶弟兄們活著出去！'), T('guanyu', '關某奉命在此。韓忠，下馬受縛，可保你部下性命。'), T('hanzhong', '朱儁連降都不讓降，還要我信你？看刀！')],
      win: [{ who: 'narrator', text: '青龍偃月刀一閃——韓忠的大刀脫手飛出，翻身落馬。' }, T('guanyu', '（撫鬚）放下兵器的人，關某不殺。')],
      lose: [T('hanzhong', '想抓我？沒那麼容易！'), T('guanyu', '……拚了命的人，刀法竟如此兇狠。')],
    },
  ],
  retreatLines: {
    hero: [think('天書……好重……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    hanzhong: [T('hanzhong', '我……只是想讓弟兄們活下去……'), T('rebel', '韓將軍倒下了！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '西北方殺聲震天。朱儁親率大軍猛攻宛城西北角，東南的圍兵卻悄悄撤走了。' },
          T('rebel', '東南沒有官軍！快開城門，往東南跑啊！'),
          T('liubei', '雲長、翼德，別急著攔路。讓他們跑，從側面打！'),
          think('韓忠一定會混在逃兵裡出城……絕對不能讓他逃出東南的缺口！'),
        ] },
        { tip: '黃巾兵正往東南角發紅光的「退路」逃走，走到那裡就會離開戰場。逃跑中的敵軍無心戀戰，陷入「混亂」（攻擊、防禦 −20%）；但若我軍把每一條退路都堵死，他們會陷入「死戰」，攻擊 +25%。小兵跑掉沒關係——韓忠逃走就敗北！南門外還有朱儁留下的官軍（友軍），會從後面追殺韓忠。' },
      ],
    },
    {
      id: 'hanzhong-out', when: { turn: 2, phase: 'player' }, do: [
        { say: [T('hanzhong', '前面的弟兄已經衝出去了！跟上，過了河就是生路！'), think('韓忠出城了！先削弱他，再讓雲長去會會他。')] },
        { tip: '韓忠帶著親兵出城了。等韓忠兵力低於 60%，關羽攻擊他時就能「單挑」。' },
      ],
    },
    {
      id: 'cornered', when: { cornered: true }, do: [
        { say: [T('rebel', '沒路了……橫豎是死，跟他們拚了！'), T('liubei', '{zi}，賊兵被逼急了！留一條路給他們！')] },
      ],
    },
    {
      id: 'first-fled', when: { fled: true }, do: [
        { say: [T('zhangfei', '喂！跑掉一個了！'), think('沒關係，放走的是不想再打的人。要攔的，只有韓忠一個。')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'yt_rider', side: 'enemy', x: 6, y: 0, lv: 10, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 7, y: 0, lv: 10, tag: 'ambush' },
          { id: 'yt_rider', side: 'enemy', x: 9, y: 0, lv: 10, tag: 'ambush', notEasy: true },
          { id: 'yt_brute', side: 'enemy', x: 10, y: 0, lv: 11, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('rebel', '趙將軍有令，接應韓將軍！'), think('北邊……天書說的援兵！')] },
      ],
    },
    { id: 'hanzhong-hurt', when: { hpBelow: ['hanzhong', 0.5] }, do: [{ say: [T('hanzhong', '可惡……朝廷不肯受降，你們也不肯放過我們嗎？！')] }] },
    { id: 'first-recruit', when: { recruited: true }, do: [{ say: [T('rebel', '我們……真的可以不打了嗎？'), T('liubei', '放下鋤頭，回家去吧。')] }] },
    { id: 'hanzhong-down', when: { defeated: 'hanzhong' }, do: [{ surrender: true }] },
  ],
  report: {
    title: 'Scout Report · Wancheng',
    lines: [
      { en: 'Han Zhong, the rebel chief, is inside the city. He wants to run away.', zh: '黃巾渠帥韓忠在城裡，他想逃走。' },
      { en: 'General Zhu Jun will attack the northwest wall and leave the southeast open.', zh: '朱儁將軍會猛攻西北城牆，把東南方留空。' },
      { en: 'The rebels will run out of the gate and down the road to the southeast.', zh: '黃巾兵會衝出城門，沿著大路往東南方逃。' },
      { en: 'Do not close every way out, or they will fight to the death.', zh: '不要把每一條退路都堵死，否則他們會拚死一戰。' },
      { en: 'Later, riders will come from the north to help them.', zh: '稍後，會有騎兵從北方趕來接應他們。' },
      { en: 'A farmer hid a pair of fine straw sandals in the old tree by the river.', zh: '一位農夫把一雙上好的草鞋藏在河邊的古樹裡。' },
    ],
    glossary: {
      rebel: '叛軍的', chief: '首領', inside: '在……裡面', city: '城', wants: '想要', run: '跑', away: '離開',
      general: '將軍', attack: '攻擊', northwest: '西北方', wall: '城牆', leave: '留下', southeast: '東南方', open: '開著的',
      rebels: '叛軍', out: '出去', gate: '城門', road: '道路', close: '關上', every: '每一個', way: '路',
      fight: '戰鬥', death: '死亡', later: '稍後', riders: '騎兵', north: '北方', help: '幫助',
      farmer: '農夫', hid: '藏（hide 的過去式）', pair: '一雙', fine: '上好的', straw: '稻草', sandals: '涼鞋；草鞋',
      old: '老的', tree: '樹', river: '河',
    },
    questions: [
      {
        q: '根據軍情，草鞋藏在哪裡？', options: ['河邊的古樹裡', '城裡的營寨', '北邊的山上', '東南的大路旁'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了古樹的位置！',
      },
      {
        q: '稍後，接應的騎兵會從哪個方向來？', options: ['南方', '東南方', '北方', '西方'], answer: 2,
        reward: 'ambush', rewardText: '援兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第三章 · 宛城之戰 ──────────────────────────────────────────────────────
// Zhao Hong has taken Wancheng back. The south gate is barred and archers line
// the wall, but Sun Jian can climb: once one of ours stands on the gatehouse
// beside the gate, it opens. The east gate is left open on purpose, and when
// the walls fall Sun Zhong runs for it.
const OPEN_SOUTH = { open: [{ x: 6, y: 6 }] };
const RUNNERS = { type: 'flee', wakeTurn: 99 };
export const WANCHENG = {
  id: 'wancheng',
  chapter: '第三章',
  title: '宛城之戰',
  en: 'The Battle of Wancheng',
  bg: 'wancheng',
  map: [
    'hWWWWWWWWWWWWh',
    '.W.c......c.W.',
    '.W..cc=cc...W.',
    '.W.v..=...v.G.',
    '.W....=.....W.',
    'fW..f.=.f...Wf',
    'fWWWWWSWWWWWWf',
    '......=.....f.',
    '.hf...=....h..',
    'f.....=..f...f',
    'ff..h.=.......',
    'fff...=....fff',
  ],
  // Out through the east gate, which nobody besieges.
  escape: [{ x: 13, y: 2 }, { x: 13, y: 3 }, { x: 13, y: 4 }],
  treasure: { x: 10, y: 1, item: 'tigerHelm' },
  ambush: [{ x: 13, y: 7 }, { x: 13, y: 8 }, { x: 12, y: 8 }],
  // The gatehouse on either side of the barred south gate.
  signals: [
    { x: 5, y: 6, label: '開門', who: 'sunjian', until: ['gate', 'ram'] },
    { x: 7, y: 6, label: '開門', who: 'sunjian', until: ['gate', 'ram'] },
  ],
  deploy: [
    { id: 'liubei', x: 6, y: 10, lv: 11, minLv: 11 },
    { id: 'hero', x: 5, y: 11, lv: 11, minLv: 11 },
    { id: 'guanyu', x: 7, y: 10, lv: 12, minLv: 12 },
    { id: 'zhangfei', x: 6, y: 9, lv: 12, minLv: 12 },
    { id: 'jianyong', x: 4, y: 10, lv: 9, minLv: 9 },
    { id: 'han_archer', x: 8, y: 10, lv: 10 },
    // The guests: Sun Jian and his Jiangdong men, our allies for this battle.
    { id: 'sunjian', x: 11, y: 10 },
    { id: 'wu_soldier', x: 12, y: 10, lv: 11 },
    { id: 'wu_soldier', x: 12, y: 9, lv: 11 },
  ],
  // Sun Jian climbs to the gatehouse on his own; his men fight their own way.
  allies: { sunjian: {}, wu_soldier: {}, han_archer: {} },
  enemies: [
    // Zhao Hong waits in the hall until the walls fall, then holds the square before it.
    { id: 'zhaohong', x: 6, y: 2, ai: { type: 'guard', leash: 3, radius: 2, prey: 'sunjian', wakeTurn: 99 } },
    { id: 'yt_brute', x: 5, y: 2, lv: 12, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'yt_taoist', x: 7, y: 2, lv: 11, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_brute', x: 8, y: 2, lv: 12, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'yt_taoist', x: 4, y: 2, lv: 12, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_soldier', x: 6, y: 3, lv: 12, notEasy: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    // Sun Zhong and his men, ready to bolt for the east gate.
    { id: 'sunzhong', x: 3, y: 1, ai: RUNNERS },
    { id: 'yt_soldier', x: 2, y: 2, lv: 11, tag: 'runners', ai: RUNNERS },
    { id: 'yt_archer', x: 4, y: 1, lv: 11, tag: 'runners', ai: RUNNERS },
    { id: 'yt_rider', x: 2, y: 3, lv: 11, tag: 'runners', notEasy: true, ai: RUNNERS },
    // Archers on the wall, and the guard behind the gate.
    { id: 'yt_archer', x: 3, y: 6, lv: 11, ai: { type: 'guard', leash: 0, radius: 5 } },
    { id: 'yt_archer', x: 10, y: 6, lv: 11, ai: { type: 'guard', leash: 0, radius: 5 } },
    { id: 'yt_archer', x: 12, y: 6, lv: 11, hardOnly: true, ai: { type: 'guard', leash: 0, radius: 5 } },
    { id: 'yt_soldier', x: 6, y: 5, lv: 11, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'yt_soldier', x: 9, y: 4, lv: 11, notEasy: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'refugee', x: 3, y: 4, lv: 7, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 10, y: 4, lv: 7, ai: { type: 'guard', leash: 1, radius: 1 } },
    // A picket outside the south gate.
    { id: 'yt_soldier', x: 5, y: 7, lv: 11, ai: { type: 'hold', radius: 3, wakeTurn: 2 } },
    { id: 'yt_rider', x: 8, y: 7, lv: 11, ai: { type: 'hold', radius: 3, wakeTurn: 2 } },
    { id: 'yt_soldier', x: 3, y: 8, lv: 11, notEasy: true, ai: { type: 'hold', radius: 3, wakeTurn: 2 } },
    { id: 'yt_rider', x: 10, y: 8, lv: 12, hardOnly: true, ai: { type: 'hold', radius: 3, wakeTurn: 2 } },
  ],
  win: { defeat: 'zhaohong', text: '擊退黃巾渠帥趙弘，收復宛城' },
  lose: ['liubei', 'hero'],
  turnLimit: 18,
  par: 11,
  objectives: {
    win: '擊退黃巾渠帥 趙弘',
    lose: '劉備或軍師撤退／超過 18 回合',
  },
  bonus: [
    { id: 'first', text: '孫堅先登：從城頭上打開南門', check: state => state.fired.includes('gate') },
    { id: 'sunzhong', text: '沒讓孫仲從東門逃走', check: state => !state.stats.fled.includes('sunzhong') },
    { id: 'duel', text: '孫堅在單挑中擊敗趙弘', check: state => state.stats.duelsWon > 0 },
    { id: 'treasure', text: '找到府庫裡的虎頭盔', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '11 回合內獲勝', check: state => state.turn <= 11 },
  ],
  duels: [
    {
      hero: 'sunjian', foe: 'zhaohong',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * 0.6,
      locked: '趙弘：「江東蠻子，先過我親兵這一關！」（讓趙弘兵力低於 60% 後才能單挑）',
      intro: [T('zhaohong', '哪來的江東蠻子，也敢爬我的城牆！'), T('sunjian', '吳郡孫文臺在此！趙弘，你的城，我收下了！'), T('zhaohong', '好大的口氣！看槊！')],
      win: [{ who: 'narrator', text: '孫堅一把奪過趙弘刺來的鐵槊，反手一刺——趙弘翻身落馬！' }, T('sunjian', '哈哈哈！這匹好馬，孫某就不客氣了！')],
      lose: [T('zhaohong', '江東之虎？我看是病貓！'), T('sunjian', '……好槊法。再來！')],
    },
  ],
  retreatLines: {
    hero: [think('城牆好高……天書……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    zhaohong: [T('zhaohong', '江東之虎……名不虛傳……'), T('rebel', '趙將軍倒了！快逃啊！')],
    sunzhong: [T('sunzhong', '可惡……差一步就出城了……')],
    sunjian: [T('sunjian', '孫某先退一步，玄德公保重！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('zhaohong', '哈哈哈！宛城又是我的了！朱儁老兒，有本事再打進來啊！'),
          T('sunjian', '玄德公，城門交給孫某。我爬上城頭，從裡面把門打開！'),
          T('liubei', '有勞孫將軍！弟兄們，先掃清城外的賊兵，等城門一開就殺進去！'),
          think('東門沒有圍……就是天書說的 leave a way out。孫仲多半會往那裡跑。'),
        ] },
        { tip: '南門緊閉，只有「先登」的孫堅能攀爬城牆（每格移動力 2）。孫堅和江東子弟是友軍（綠色），會在「友軍行動」時自己爬上南門兩旁發光的「開門」處，從城頭打開南門——先替他掃掉城上的守軍吧！孫堅撤退不會敗北，拖到第 6 回合，朱儁的衝車也會撞開城門。' },
      ],
    },
    {
      id: 'gate', when: { enter: { rect: [5, 6, 7, 6] } }, if: state => state.map.tiles[6][6] === 'shut', do: [
        OPEN_SOUTH,
        { say: [
          T('sunjian', '江東孫文臺在此！開城門——！'),
          { who: 'narrator', text: '孫堅砍翻守門的賊兵，拉起門閂。南門轟然洞開！' },
          T('zhaohong', '什麼？！誰放他上來的！'),
          T('sunzhong', '城破了……快，從東門走！'),
        ] },
        { wake: 'zhaohong' }, { wake: 'sunzhong' }, { wake: 'runners' },
        { tip: '南門開了！趙弘守在府衙前的廣場上；先把他打到兵力低於 60%，孫堅就會上前「單挑」，到時由你替孫堅應戰。孫仲正往東門外發紅光的「退路」逃走——攔下他能達成額外目標。' },
      ],
    },
    {
      id: 'ram', when: { turn: 6, phase: 'player' }, if: state => state.map.tiles[6][6] === 'shut', do: [
        OPEN_SOUTH,
        { say: [
          T('zhujun', '衝車準備——撞！'),
          { who: 'narrator', text: '轟的一聲，南門被撞開了。' },
          T('zhaohong', '可惡，城門破了！'),
          T('sunzhong', '守不住了……從東門走！'),
        ] },
        { wake: 'zhaohong' }, { wake: 'sunzhong' }, { wake: 'runners' },
      ],
    },
    {
      id: 'ambush', when: { turn: 4, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'yt_rider', side: 'enemy', x: 13, y: 8, lv: 11, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 13, y: 7, lv: 11, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 12, y: 8, lv: 11, tag: 'ambush', notEasy: true },
          { id: 'yt_brute', side: 'enemy', x: 13, y: 9, lv: 12, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('rebel', '從東門繞出去，抄他們的側面！'), think('東門……天書說的那支伏兵！')] },
      ],
    },
    { id: 'sunzhong-fled', when: { fled: 'sunzhong' }, do: [{ say: [T('sunzhong', '哈哈！出城了！後會無期！'), T('zhangfei', '可惡，讓他跑了！')] }] },
    { id: 'zhaohong-hurt', when: { hpBelow: ['zhaohong', 0.5] }, do: [{ say: [T('zhaohong', '韓忠死了，我也逃不掉了嗎……')] }] },
    { id: 'first-recruit', when: { recruited: true }, do: [{ say: [T('rebel', '城破了……我們會被殺嗎？'), T('liubei', '不會。放下鋤頭，就是百姓。')] }] },
    { id: 'zhaohong-down', when: { defeated: 'zhaohong' }, do: [{ surrender: true }] },
  ],
  report: {
    title: 'Scout Report · Wancheng Gates',
    lines: [
      { en: 'Zhao Hong has taken the city back. He waits in the hall in the middle of the city.', zh: '趙弘奪回了宛城，他守在城中央的府衙裡。' },
      { en: 'The south gate is shut, and archers stand on the wall.', zh: '南門緊閉，城牆上站著弓箭手。' },
      { en: 'Sun Jian can climb the wall. Let him open the gate from the top.', zh: '孫堅能爬上城牆，讓他從城頭上打開城門。' },
      { en: 'The east gate is left open. Sun Zhong will try to run out that way.', zh: '東門故意留著沒圍，孫仲會想從那裡逃走。' },
      { en: 'Later, rebels will come out of the east gate to attack our side.', zh: '稍後，黃巾兵會從東門出來，攻擊我軍的側面。' },
      { en: 'A tiger helmet is kept in the storehouse in the northeast of the city.', zh: '一頂虎頭盔收在城東北的府庫裡。' },
    ],
    glossary: {
      taken: '奪取（take 的過去分詞）', city: '城', back: '回來', waits: '等待', hall: '大廳；府衙', middle: '中央',
      south: '南方', gate: '城門', shut: '關閉的', archers: '弓箭手', stand: '站', wall: '城牆', climb: '攀爬',
      open: '打開；開著的', top: '頂端', east: '東方', left: '留下（leave 的過去分詞）', try: '嘗試', run: '跑',
      way: '路；方向', later: '稍後', rebels: '叛軍', attack: '攻擊', side: '側面', tiger: '老虎', helmet: '頭盔',
      kept: '存放（keep 的過去分詞）', storehouse: '倉庫', northeast: '東北方',
    },
    questions: [
      {
        q: '根據軍情，虎頭盔收在哪裡？', options: ['城東北的府庫', '南門的城樓', '西邊的樹林', '城中央的府衙'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了府庫的位置！',
      },
      {
        q: '稍後，黃巾兵會從哪裡出來攻擊我軍？', options: ['北門', '南門', '東門', '西門'], answer: 2,
        reward: 'ambush', rewardText: '伏兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

export const SCENARIOS = {
  zhuo: ZHUO, daxing: DAXING, qingzhou: QINGZHOU, yingchuan: YINGCHUAN, guangzong: GUANGZONG, quyang: QUYANG,
  openside: OPENSIDE, wancheng: WANCHENG,
};
