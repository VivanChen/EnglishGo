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
    // Level 1 raiders cannot be made weaker on easy, so the first battle
    // thins their camp instead: a newcomer should win it, not lose it.
    { id: 'yt_soldier', x: 3, y: 0, lv: 1, notEasy: true, ai: { type: 'hold', radius: 2, wakeTurn: 2 } },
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
    // On hard an archer covers the road to the gate, or Sun Jian's help makes it a stroll.
    { id: 'yt_archer', x: 4, y: 7, lv: 12, hardOnly: true, ai: { type: 'hold', radius: 3, wakeTurn: 2 } },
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

// ─── 第四章 · 安喜驛館之戰 ──────────────────────────────────────────────────
// The inspector has shut himself in the post station and beaten the elders
// who came to plead at the gate. Zhang Fei gets there first, alone and roused
// (his Momentum starts full); the others follow on turn 2. Once one of ours
// stands beside the front gate it is kicked open, and the inspector runs out
// of the back gate for the north road. If he reaches the west end of it he is
// gone, and Liu Bei will be named a rebel.
const KICKERS = ['zhangfei', 'guanyu', 'liubei', 'jianyong', 'hero'];
const OPEN_FRONT = { open: [{ x: 6, y: 5 }] };
export const ANXI = {
  id: 'anxi',
  chapter: '第四章',
  title: '安喜驛館之戰',
  en: 'The Post Station at Anxi',
  bg: 'anxi',
  map: [
    '=========..hf',
    'f.vWWWWWGW.ff',
    '...Wvv...W..h',
    '.v.W.....W.v.',
    '...W.....W...',
    '.f.WWWSWWW.f.',
    '......=......',
    '.v....=======',
    'f..v..=..v..f',
    '.h....=.....h',
    'ff....=....ff',
  ],
  // Where the elders get clear of the guards, down the street to the south.
  exits: [{ x: 5, y: 10 }, { x: 6, y: 10 }, { x: 7, y: 10 }],
  // The road to the commandery seat, where the inspector would cry rebellion.
  escape: [{ x: 0, y: 0 }],
  treasure: { x: 8, y: 4, item: 'jadeHook' },
  ambush: [{ x: 12, y: 7 }, { x: 12, y: 6 }, { x: 11, y: 6 }],
  deploy: [
    // Zhang Fei, a few cups of wine in him, rides up alone.
    { id: 'zhangfei', x: 6, y: 8, lv: 13, minLv: 13, momentum: 100 },
    // The elders, beaten back from the gate. They make for the south street by themselves.
    { id: 'fulao', x: 4, y: 6 },
    { id: 'fulao', x: 5, y: 6 },
    { id: 'fulao', x: 7, y: 6 },
    { id: 'fulao', x: 5, y: 7 },
  ],
  allies: { fulao: {} },
  reserve: [
    { id: 'liubei', lv: 12, minLv: 12 },
    { id: 'hero', lv: 12, minLv: 12 },
    { id: 'jianyong', lv: 10, minLv: 10 },
    { id: 'guanyu', lv: 13, minLv: 13 },
  ],
  enemies: [
    // The doormen, cudgels out, driving the elders off.
    { id: 'escort', x: 6, y: 6, lv: 10, tag: 'door' },
    { id: 'escort', x: 8, y: 6, lv: 10, tag: 'door' },
    // In the yard: the inspector in the hall, his guard and his riders by the stable.
    { id: 'duyou', x: 4, y: 2, ai: { type: 'flee', wakeTurn: 99 } },
    { id: 'escort', x: 5, y: 4, lv: 11, tag: 'yard', ai: { type: 'hold', radius: 0, wakeTurn: 99 } },
    { id: 'escort', x: 7, y: 4, lv: 11, tag: 'yard', ai: { type: 'hold', radius: 0, wakeTurn: 99 } },
    { id: 'escort_archer', x: 6, y: 3, lv: 11, tag: 'yard', ai: { type: 'hold', radius: 0, wakeTurn: 99 } },
    { id: 'escort_rider', x: 7, y: 2, lv: 11, tag: 'yard', ai: { type: 'guard', leash: 4, radius: 0, wakeTurn: 99 } },
    { id: 'escort_rider', x: 8, y: 3, lv: 11, tag: 'yard', notEasy: true, ai: { type: 'guard', leash: 4, radius: 0, wakeTurn: 99 } },
    { id: 'escort', x: 4, y: 3, lv: 11, tag: 'yard', hardOnly: true, ai: { type: 'hold', radius: 0, wakeTurn: 99 } },
    // Crossbowmen posted on the rooftops along the street.
    { id: 'escort_archer', x: 11, y: 3, lv: 11, notEasy: true, ai: { type: 'hold', radius: 4, wakeTurn: 3 } },
    { id: 'escort_archer', x: 11, y: 8, lv: 12, hardOnly: true, ai: { type: 'hold', radius: 3, wakeTurn: 3 } },
  ],
  win: { defeat: 'duyou', text: '拿下督郵' },
  lose: ['liubei', 'hero'],
  turnLimit: 12,
  par: 7,
  objectives: {
    win: '拿下督郵（別讓他從西北的大路逃走）',
    lose: '劉備或軍師撤退／督郵逃走／超過 12 回合',
  },
  bonus: [
    { id: 'elders', text: '安喜父老無一傷亡', check: state => state.stats.civiliansDown === 0 },
    { id: 'whip', text: '張飛親手拿下督郵', check: state => state.stats.downedBy?.duyou === 'zhangfei' },
    { id: 'tactic', text: '發動過戰法', check: state => (state.stats.tactics || 0) > 0 },
    { id: 'treasure', text: '找到馬廄裡的螭龍玉帶鉤', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '7 回合內獲勝', check: state => state.turn <= 7 },
  ],
  retreatLines: {
    hero: [think('眼前……一片模糊……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    duyou: [T('duyou', '哎喲！別、別打了！我認栽、我認栽……'), T('zhangfei', '想跑？門都沒有！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……這酒喝得不是時候……大哥，俺先退一步！')],
    fulao: [T('villager', '哎喲……老骨頭挨不住了……'), T('zhangfei', '連老人家都打？！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('escortcaptain', '督郵大人正在辦案！一群老不死的，還不快滾！'),
          T('villager', '劉公是好官哪！你們怎麼能誣賴他……哎喲！'),
          T('zhangfei', '住手——！哪個鳥人敢打俺安喜的百姓？！'),
          T('escortcaptain', '你、你是劉備的結義兄弟……攔住他！'),
        ] },
        { tip: '張飛喝了酒、正在氣頭上——他的「氣勢」已經滿了！選張飛行動，走到門口兩名親兵 2 格以內，再選指令裡的戰法「燕人咆哮」：親兵會陷入混亂，下回合只能衝著張飛來，老人家就能趁機往南邊大街的撤離點逃。' },
      ],
    },
    {
      id: 'arrive', when: { turn: 2, phase: 'player' }, do: [
        { spawn: [
          { id: 'liubei', side: 'player', x: 4, y: 10 },
          { id: 'hero', side: 'player', x: 5, y: 9 },
          { id: 'jianyong', side: 'player', x: 8, y: 10 },
          // Guan Yu has ridden round to the north road, behind the back gate.
          { id: 'guanyu', side: 'player', x: 9, y: 0 },
        ] },
        { say: [
          T('liubei', '翼德！別鬧出人命！'),
          T('guanyu', '大哥，關某已繞到驛館後面的大路上。督郵若從後門逃，正好撞在我刀口上。'),
          think('督郵一旦逃回郡裡，就會說玄德公「造反」。絕對不能放他走！'),
        ] },
        { tip: '驛館的前門還關著——讓我軍任何一人站到門前，就能一腳踢開。門一開，督郵會從北邊的後門逃，沿著北邊大路往西北角發紅光的「退路」跑。關羽已經繞到驛館後面的大路上——讓他守住後門，督郵就無路可逃！' },
      ],
    },
    {
      id: 'kick', when: { enter: { rect: [5, 6, 7, 6], who: KICKERS } }, if: state => state.map.tiles[5][6] === 'shut', do: [
        OPEN_FRONT,
        { say: [
          T('zhangfei', '開門——！'),
          { who: 'narrator', text: '一聲巨響，驛館的大門被一腳踹開了！' },
          T('duyou', '反、反了！劉備的人造反了！快備馬，我要回郡裡稟報太守！'),
        ] },
        { wake: 'yard' }, { wake: 'duyou' },
      ],
    },
    {
      id: 'bolt', when: { turn: 5, phase: 'enemy' }, if: state => !state.fired.includes('kick'), do: [
        { say: [T('duyou', '外面吵成這樣……不行，從後門走！'), think('督郵要從後門溜了！')] },
        { wake: 'yard' }, { wake: 'duyou' },
      ],
    },
    {
      id: 'ambush', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'escort_rider', side: 'enemy', x: 12, y: 7, lv: 11, tag: 'ambush' },
          { id: 'escort', side: 'enemy', x: 12, y: 6, lv: 11, tag: 'ambush' },
          { id: 'escort_rider', side: 'enemy', x: 11, y: 6, lv: 12, tag: 'ambush', notEasy: true },
        ] },
        { say: [T('escortcaptain', '巡邏的弟兄回來了！快，保護督郵大人！'), think('東邊的大路……天書說的騎從！')] },
      ],
    },
    { id: 'duyou-hurt', when: { hpBelow: ['duyou', 0.5] }, do: [{ say: [T('duyou', '你們敢打朝廷命官？！我、我記住你們了！')] }] },
    { id: 'duyou-cornered', when: { cornered: true }, do: [{ say: [T('duyou', '沒、沒路了……來人！來人哪！'), T('zhangfei', '叫啊！叫破喉嚨也沒人理你！')] }] },
    { id: 'elders-safe', when: { evacuated: true }, do: [{ say: [T('villager', '三將軍，多謝了！我們先回去了！')] }] },
  ],
  report: {
    title: 'Scout Report · Anxi Post Station',
    lines: [
      { en: 'The inspector is hiding in the hall of the post station.', zh: '督郵躲在驛館的大廳裡。' },
      { en: 'The front gate is shut. Stand by it, and we can kick it open.', zh: '前門關著。站到門前，就能一腳把它踢開。' },
      { en: 'Then the inspector will run out of the back gate and take the north road west.', zh: '那時督郵會從後門跑出去，沿著北邊的大路往西逃。' },
      { en: 'The old men at the gate are hurt. Keep the guards away from them.', zh: '門口的老人家受了傷。別讓衛兵靠近他們。' },
      { en: 'On turn three, riders will come back along the east road.', zh: '第三回合，騎兵會沿著東邊的大路回來。' },
      { en: 'A jade belt hook is hidden in the stable in the east corner of the yard.', zh: '一個玉帶鉤藏在院子東邊角落的馬廄裡。' },
    ],
    glossary: {
      inspector: '督察官；督郵', hiding: '躲藏', hall: '大廳', post: '驛站', station: '站', front: '前面的', gate: '大門',
      shut: '關閉的', stand: '站', by: '在……旁邊', kick: '踢', open: '打開', then: '然後', run: '跑', back: '後面的',
      take: '走（某條路）', north: '北方', road: '道路', west: '向西', old: '年老的', men: '人們（man 的複數）',
      hurt: '受傷的', keep: '使保持', guards: '衛兵', away: '遠離', turn: '回合', three: '三', riders: '騎兵',
      come: '來', along: '沿著', jade: '玉', belt: '腰帶', hook: '鉤子', hidden: '藏起來的（hide 的過去分詞）',
      stable: '馬廄', east: '東方', corner: '角落', yard: '院子',
    },
    questions: [
      {
        q: '根據軍情，玉帶鉤藏在哪裡？', options: ['大廳的屏風後面', '院子東邊角落的馬廄', '北邊的大路旁', '南邊大街的民房'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了馬廄的位置！',
      },
      {
        q: '第三回合，騎兵會從哪裡回來？', options: ['西邊的小路', '南邊的大街', '東邊的大路', '驛館的後門'], answer: 2,
        reward: 'ambush', rewardText: '騎從的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第四章 · 漁陽之戰 ──────────────────────────────────────────────────────
// Zhang Chun has thrown in with the Wuhuan. His camp of felt tents lies across
// the river; his Wuhuan horse archers ride out to rob the villages on our
// side, and more wait in the reeds. Liu Yu wants Zhang Chun alone: let
// Qiuliju's people go home and the peace can hold.
const RAID = { type: 'plunder', wakeTurn: 2 };
export const YUYANG = {
  id: 'yuyang',
  chapter: '第四章',
  title: '漁陽之戰',
  en: 'The Fields of Yuyang',
  bg: 'yuyang',
  map: [
    'hh.....Y.Y..hmm',
    'h..f..Y.Y.Y..hm',
    '............f.h',
    '.gg..h.........',
    '~~~~~~b~~~~_~~~',
    '.ggg..=........',
    '..g...=..f...v.',
    'v.....=........',
    '..f...===...f..',
    '...v....=.....h',
    'f.......=....hh',
    'ff......=...ffh',
  ],
  treasure: { x: 0, y: 0, item: 'wolfPelt' },
  // Wuhuan riders lying low in the reeds west of the bridge.
  ambush: [{ x: 1, y: 5 }, { x: 2, y: 5 }, { x: 3, y: 5 }],
  deploy: [
    { id: 'liubei', x: 7, y: 10, lv: 13, minLv: 13 },
    { id: 'hero', x: 8, y: 11, lv: 13, minLv: 13 },
    { id: 'guanyu', x: 9, y: 9, lv: 14, minLv: 14 },
    { id: 'zhangfei', x: 7, y: 9, lv: 14, minLv: 14 },
    { id: 'jianyong', x: 6, y: 10, lv: 11, minLv: 11 },
    // Zou Jing and Liu Yu's men, our allies, on the east wing by the ford.
    { id: 'zoujing', x: 11, y: 9, lv: 13 },
    { id: 'han_rider', x: 11, y: 8, lv: 12 },
    { id: 'han_archer', x: 10, y: 10, lv: 12 },
  ],
  allies: { zoujing: {}, han_rider: {}, han_archer: {} },
  enemies: [
    // Zhang Chun keeps to his tents until the battle comes to him.
    { id: 'zhangchun', x: 8, y: 1, ai: { type: 'guard', leash: 2, radius: 3, wakeTurn: 7 } },
    { id: 'zc_soldier', x: 7, y: 2, lv: 12, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'zc_soldier', x: 9, y: 2, lv: 12, notEasy: true, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'wuhuan_rider', x: 10, y: 0, lv: 12, hardOnly: true, ai: { type: 'guard', leash: 3, radius: 4 } },
    // The bridge is held.
    { id: 'zc_soldier', x: 6, y: 3, lv: 12, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'zc_soldier', x: 5, y: 2, lv: 12, ai: { type: 'guard', leash: 2, radius: 3 } },
    // Qiuliju and his riders range along the north bank.
    { id: 'qiuliju', x: 11, y: 2, ai: { type: 'guard', leash: 5, radius: 5 } },
    { id: 'wuhuan_rider', x: 3, y: 2, lv: 12, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'wuhuan_rider', x: 9, y: 3, lv: 12, ai: { type: 'guard', leash: 4, radius: 4 } },
    // Raiders bound for the villages on our side of the river.
    { id: 'wuhuan_rider', x: 13, y: 2, lv: 12, tag: 'raiders', ai: RAID },
    { id: 'wuhuan_rider', x: 12, y: 3, lv: 12, tag: 'raiders', notEasy: true, ai: RAID },
  ],
  win: { defeat: 'zhangchun', text: '擊退彌天將軍張純' },
  lose: ['liubei', 'hero'],
  turnLimit: 16,
  par: 10,
  objectives: {
    win: '擊退彌天將軍 張純',
    lose: '劉備或軍師撤退／超過 16 回合',
  },
  bonus: [
    { id: 'peace', text: '劉虞的和議：沒有擊倒烏桓大人丘力居', check: state => !state.units.some(unit => unit.id === 'qiuliju' && unit.out) },
    { id: 'villages', text: '村莊都沒被烏桓騎兵劫掠', check: state => state.stats.plundered === 0 },
    { id: 'duel', text: '劉備在單挑中擊敗張純', check: state => state.stats.duelsWon > 0 },
    { id: 'treasure', text: '找到西北山丘上的白狼裘', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '10 回合內獲勝', check: state => state.turn <= 10 },
  ],
  // The story that follows asks whether Qiuliju was left standing.
  flags: state => ({ spared_qiuliju: !state.units.some(unit => unit.id === 'qiuliju' && unit.out) }),
  duels: [
    {
      hero: 'liubei', foe: 'zhangchun',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * 0.6,
      locked: '張純：「賣草鞋的，也配和本將軍交手？」（讓張純兵力低於 60% 後才能單挑）',
      intro: [
        T('zhangchun', '劉備？一個賣草鞋的，也敢來擋彌天將軍的路！'),
        T('liubei', '張純！你身為漢臣，卻勾結外族、劫掠百姓。今日劉備替幽州父老討個公道！'),
        T('zhangchun', '好大的口氣！看槊！'),
      ],
      win: [{ who: 'narrator', text: '雙股劍一架一絞，張純的長槊脫手飛出——劉備反手一劍，張純翻身落馬！' }, T('liubei', '下馬受縛吧。劉公只要你一人。')],
      lose: [T('zhangchun', '哈哈哈！漢室宗親，就這點本事？'), T('liubei', '……再來！')],
    },
  ],
  retreatLines: {
    hero: [think('箭……好多箭……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    liubei: [T('liubei', '我……中箭了……'), T('guanyu', '大哥！')],
    zhangchun: [T('zhangchun', '可惡……烏桓的騎兵呢？！怎麼沒人來救我！'), T('wuhuan', '張純敗了！撤，回草原去！')],
    qiuliju: [T('qiuliju', '漢人的刀……好快……'), T('wuhuan', '大人受傷了！快，護著大人走！')],
    zoujing: [T('zoujing', '鄒某老了……玄德，接下來靠你了！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……射冷箭算什麼本事！大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('zhangchun', '劉虞那個老好人，也想擋我張純？烏桓的勇士們，給我把幽州搶個精光！'),
          T('zoujing', '玄德，我帶騎兵守東邊的淺灘。木橋那邊，就交給你們了！'),
          T('liubei', '好！弟兄們，先護住河南岸的村子！'),
          think('烏桓騎兵在馬上放箭，最怕被貼身……還有劉虞說的：只要張純一人。'),
        ] },
        { tip: '烏桓騎兵是「騎射」：隔 2 格放箭、移動力很高、剋制步兵；但被貼身時無法反擊，又怕弓兵。讓關羽或簡雍去對付他們！部分烏桓騎兵會渡過東邊的淺灘去搶村莊。劉虞只要張純：不擊倒烏桓大人丘力居就能達成額外目標。' },
      ],
    },
    {
      id: 'raid', when: { turn: 2, phase: 'player' }, do: [
        { say: [T('wuhuan', '過河！村子裡有糧食和牛羊！'), T('zoujing', '烏桓騎兵往淺灘去了！玄德，別讓他們搶了村子！')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'wuhuan_rider', side: 'enemy', x: 1, y: 5, lv: 12, tag: 'ambush' },
          { id: 'wuhuan_rider', side: 'enemy', x: 3, y: 5, lv: 12, tag: 'ambush' },
          { id: 'zc_soldier', side: 'enemy', x: 2, y: 5, lv: 12, tag: 'ambush', notEasy: true },
          { id: 'wuhuan_rider', side: 'enemy', x: 2, y: 6, lv: 13, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('wuhuan', '蘆葦裡的弟兄們，放箭！'), think('西邊的蘆葦叢……天書說的伏兵！')] },
      ],
    },
    {
      id: 'zhangchun-wake', when: { turn: 7, phase: 'player' }, do: [
        { say: [T('zhangchun', '一群廢物！牽我的馬來，本將軍親自出陣！')] },
      ],
    },
    { id: 'plunder', when: { plundered: true }, do: [{ say: [T('villager', '我的牛……我的羊……'), T('liubei', '可惡！快追！')] }] },
    { id: 'zhangchun-hurt', when: { hpBelow: ['zhangchun', 0.5] }, do: [{ say: [T('zhangchun', '丘力居！你收了我的金子，還不快來救我！')] }] },
    {
      id: 'qiuliju-hurt', when: { hpBelow: ['qiuliju', 0.5] }, do: [
        { say: [T('qiuliju', '張純說漢軍不堪一擊……他騙了我們。'), think('丘力居動搖了……別把他逼死，劉虞要的是和議。')] },
      ],
    },
  ],
  report: {
    title: 'Scout Report · The Fields of Yuyang',
    lines: [
      { en: 'Zhang Chun waits in his camp of felt tents across the river.', zh: '張純待在河對岸的氈帳營地裡。' },
      { en: 'The Wuhuan shoot from their horses. They cannot shoot a man right beside them.', zh: '烏桓人在馬背上射箭。緊貼在他們身旁的人，他們射不到。' },
      { en: 'Some riders will cross the shallows in the east to rob the villages.', zh: '有些騎兵會渡過東邊的淺灘，去搶劫村莊。' },
      { en: 'More riders are hiding in the reeds to the west of the bridge.', zh: '還有騎兵躲在木橋西邊的蘆葦叢裡。' },
      { en: 'Lord Liu Yu wants peace with the Wuhuan. Beat Zhang Chun, and they will go home.', zh: '劉虞大人想和烏桓人和平相處。打敗張純，他們就會回家。' },
      { en: 'A white wolf coat lies on the hill in the far northwest.', zh: '一件白狼裘放在西北角的山丘上。' },
    ],
    glossary: {
      waits: '等待', camp: '營地', felt: '毛氈', tents: '帳篷', across: '在對面', river: '河', shoot: '射箭',
      horses: '馬（複數）', cannot: '不能', man: '人', right: '正好', beside: '在旁邊', some: '一些', riders: '騎兵',
      cross: '渡過', shallows: '淺灘', east: '東方', rob: '搶劫', villages: '村莊', more: '更多的', hiding: '躲藏',
      reeds: '蘆葦', west: '西方', bridge: '橋', lord: '大人；主公', wants: '想要', peace: '和平', beat: '打敗',
      home: '家', white: '白色的', wolf: '狼', coat: '外套；皮裘', lies: '放著；躺著', hill: '山丘', far: '遠的',
      northwest: '西北方',
    },
    questions: [
      {
        q: '根據軍情，白狼裘放在哪裡？', options: ['張純的氈帳裡', '西北角的山丘上', '東邊的淺灘旁', '我軍後方的村莊'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了山丘的位置！',
      },
      {
        q: '還有騎兵躲在哪裡？', options: ['張純的營地後面', '東邊的山上', '木橋西邊的蘆葦叢', '南邊的樹林'], answer: 2,
        reward: 'ambush', rewardText: '伏兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第五章 · 汜水關之戰 ──────────────────────────────────────────────────
// Hua Xiong has broken Sun Jian's camp in the night and come out of the pass
// with his whole army. Sun Jian's red headscarf hangs on a burnt post in the
// ashes of that camp, his riders circling it. Cao Cao has poured Guan Yu a cup
// of hot wine: bring Hua Xiong down by turn 6 and it is still warm.
const OURS = ['liubei', 'guanyu', 'zhangfei', 'jianyong', 'hero'];
const WINE_TURNS = 6;
const wineWarm = state => state.stats.downedBy?.huaxiong === 'guanyu' && state.turn <= WINE_TURNS;
const coldIfAlive = state => state.units.some(unit => unit.id === 'huaxiong' && !unit.out);
export const SISHUI = {
  id: 'sishui',
  chapter: '第五章',
  title: '汜水關之戰',
  en: 'Sishui Pass',
  bg: 'sishui',
  map: [
    'mmmmmWWGWWmmmmm',
    'mmh....=....hmm',
    'mf.....=.....fm',
    '.f..c..=..c..f.',
    '....c..=..c....',
    '~~~~~~~b~~~_~~~',
    '..ra...=...f...',
    '.aaa...=...f...',
    '..a.f..=.......',
    'f......=...h...',
    'ff.....=.....ff',
    'fff....=....fff',
  ],
  treasure: { x: 12, y: 1, item: 'tigerTally' },
  // Riders who cross the ford in the east to take us in the flank.
  ambush: [{ x: 12, y: 6 }, { x: 13, y: 7 }, { x: 12, y: 7 }],
  deploy: [
    { id: 'liubei', x: 6, y: 10, lv: 15, minLv: 15 },
    { id: 'hero', x: 7, y: 11, lv: 15, minLv: 15 },
    { id: 'guanyu', x: 8, y: 9, lv: 16, minLv: 16 },
    { id: 'zhangfei', x: 6, y: 9, lv: 16, minLv: 16 },
    { id: 'jianyong', x: 5, y: 10, lv: 13, minLv: 13 },
    // What is left of Sun Jian's vanguard, regrouping by the western woods.
    { id: 'sunjian', x: 1, y: 9, lv: 16, wounded: 0.55 },
    { id: 'wu_soldier', x: 2, y: 10, lv: 14, wounded: 0.7 },
    { id: 'wu_soldier', x: 0, y: 8, lv: 14, wounded: 0.7 },
  ],
  allies: { sunjian: {}, wu_soldier: {} },
  enemies: [
    // Hua Xiong waits on the far bank, then rides out on turn 3.
    { id: 'huaxiong', x: 8, y: 3, ai: { type: 'guard', leash: 3, radius: 4, wakeTurn: 3 } },
    { id: 'huzhen', x: 7, y: 4, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'xl_soldier', x: 6, y: 4, lv: 14, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'xl_soldier', x: 8, y: 4, lv: 14, notEasy: true, ai: { type: 'guard', leash: 1, radius: 2 } },
    // Crossbowmen in the camps on the north bank.
    { id: 'xl_archer', x: 4, y: 4, lv: 14, ai: { type: 'hold', radius: 4 } },
    { id: 'xl_archer', x: 10, y: 4, lv: 14, ai: { type: 'hold', radius: 4 } },
    { id: 'xl_archer', x: 10, y: 3, lv: 15, hardOnly: true, ai: { type: 'hold', radius: 4 } },
    // Riders circling the burnt post, wary of an ambush (as they were with Zu Mao).
    { id: 'liang_rider', x: 1, y: 6, lv: 14, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'liang_rider', x: 3, y: 7, lv: 14, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'liang_rider', x: 3, y: 6, lv: 14, notEasy: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'liang_rider', x: 12, y: 3, lv: 14, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'xl_soldier', x: 2, y: 3, lv: 15, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 3 } },
  ],
  win: { defeat: 'huaxiong', text: '斬華雄' },
  lose: ['liubei', 'hero'],
  turnLimit: 14,
  par: 8,
  objectives: {
    win: '擊敗華雄',
    lose: '劉備或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'wine', text: `溫酒斬華雄：${WINE_TURNS} 回合內由關羽擊倒華雄`, check: wineWarm },
    { id: 'scarf', text: '從燒焦的柱子上取回孫堅的赤幘', check: state => Boolean(state.flags.scarf) },
    { id: 'sunjian', text: '孫堅沒有撤退', check: state => !state.units.some(unit => unit.id === 'sunjian' && unit.out) },
    { id: 'treasure', text: '找到關口東邊山丘上的虎符', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '8 回合內獲勝', check: state => state.turn <= 8 },
  ],
  // The story that follows asks whether the wine was still warm and the scarf came home.
  flags: state => ({ wine_warm: wineWarm(state), scarf_returned: Boolean(state.flags.scarf) }),
  duels: [
    {
      hero: 'guanyu', foe: 'huaxiong',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * 0.7,
      locked: '華雄：「先過了我的西涼鐵騎再說！」（讓華雄兵力低於 70% 後才能單挑）',
      intro: [
        T('huaxiong', '紅臉的！你就是那個馬弓手？諸侯帳下沒人了嗎，派你來送死！'),
        T('guanyu', '關某的酒還在帳中溫著。華雄，借你的頭一用。'),
        T('huaxiong', '狂妄！看刀！'),
      ],
      win: [{ who: 'narrator', text: '青龍偃月刀一閃——華雄連人帶刀，被劈落馬下！' }, T('guanyu', '（撫鬚）回營，喝酒。')],
      lose: [T('huaxiong', '哈哈哈！馬弓手就這點本事？'), T('guanyu', '……再來。')],
    },
  ],
  retreatLines: {
    hero: [think('天書……好燙……眼前發黑……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    huaxiong: [T('huaxiong', '我華雄……竟會敗在一個馬弓手手上……'), T('zhangfei', '哈哈！什麼馬弓手，那是俺二哥！')],
    huzhen: [T('huzhen', '華將軍……末將先退了！')],
    sunjian: [T('sunjian', '可惡……孫堅也有今天……弟兄們，退！')],
    guanyu: [T('guanyu', '關某……慚愧。這杯酒，怕是要涼了。')],
    zhangfei: [T('zhangfei', '可惡……西涼兵還真不好惹！大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          T('huaxiong', '昨夜殺得孫堅丟盔棄甲，連頭巾都留下了！諸侯還有誰敢出來，跟我華雄打一場？'),
          T('sunjian', '華雄……祖茂的仇，孫堅一定要報！'),
          T('liubei', '孫太守，先退到樹林邊歇一歇！西涼兵交給我們！'),
          T('guanyu', '大哥，那杯酒還在帳中溫著。關某去去便回。'),
          think(`曹操斟的那杯熱酒……${WINE_TURNS} 回合之內讓雲長斬了華雄，酒就還是溫的！`),
        ] },
        { tip: `華雄在河對岸，第 3 回合才會出陣。等華雄兵力低於 70%，關羽攻擊他時就能「單挑」；${WINE_TURNS} 回合內由關羽擊倒華雄，就達成「溫酒斬華雄」。孫堅的赤幘掛在西邊燒焦的柱子上——讓我軍任何一人走到那根柱子上，就能取回來。孫堅和江東子弟是友軍，他們受了傷，別讓西涼騎兵追上他們。` },
      ],
    },
    {
      id: 'huaxiong-out', when: { turn: 3, phase: 'player' }, do: [
        { say: [T('huaxiong', '一群縮頭烏龜！看我親自過河，把你們一個個砍了！'), think('華雄出陣了！')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'liang_rider', side: 'enemy', x: 12, y: 6, lv: 14, tag: 'ambush' },
          { id: 'liang_rider', side: 'enemy', x: 13, y: 7, lv: 14, tag: 'ambush' },
          { id: 'xl_soldier', side: 'enemy', x: 12, y: 7, lv: 14, tag: 'ambush', notEasy: true },
          { id: 'liang_rider', side: 'enemy', x: 13, y: 6, lv: 15, tag: 'ambush', hardOnly: true },
        ] },
        { say: [T('huzhen', '從淺灘繞過去，抄他們的後路！'), think('東邊的淺灘……天書說的騎兵！')] },
      ],
    },
    {
      id: 'wine-cooling', when: { turn: 5, phase: 'player' }, if: coldIfAlive, do: [
        { say: [{ who: 'narrator', text: '（諸侯帳中，曹操斟下的那杯酒，熱氣漸漸散了……）' }] },
      ],
    },
    {
      id: 'wine-cold', when: { turn: WINE_TURNS + 1, phase: 'player' }, if: coldIfAlive, do: [
        { say: [{ who: 'narrator', text: '（那杯酒，已經涼透了。）' }, T('zhangfei', '二哥，酒涼了也照樣喝！先把華雄砍了再說！')] },
      ],
    },
    {
      id: 'scarf', when: { enter: { rect: [2, 6, 2, 6], who: OURS } }, do: [
        { flag: 'scarf' },
        { say: [
          { who: 'narrator', text: '燒焦的柱子上，掛著一頂被燻黑的紅頭巾。' },
          T('zhangfei', '這是……孫堅的赤幘！西涼兵圍著它轉了一整夜，原來是怕有埋伏！'),
          T('liubei', '收好。打完這一仗，親手還給孫太守。'),
        ] },
      ],
    },
    { id: 'huaxiong-hurt', when: { hpBelow: ['huaxiong', 0.5] }, do: [{ say: [T('huaxiong', '可惡……諸侯帳下，什麼時候冒出這幾個人來！')] }] },
    { id: 'sunjian-hurt', when: { hpBelow: ['sunjian', 0.35] }, do: [{ say: [T('sunjian', '咳……還撐得住！'), T('liubei', '孫太守，別硬撐，往後退！')] }] },
  ],
  report: {
    title: 'Scout Report · Sishui Pass',
    lines: [
      { en: 'Hua Xiong has come out of the pass with his Xiliang army.', zh: '華雄帶著西涼軍出了關口。' },
      { en: 'Last night he beat Sun Jian. Sun Jian\'s men are hurt and need help.', zh: '昨晚他打敗了孫堅。孫堅的部下受了傷，需要幫助。' },
      { en: 'Sun Jian\'s red headscarf hangs on a burnt post in his old camp.', zh: '孫堅的紅頭巾掛在他舊營地裡一根燒焦的柱子上。' },
      { en: 'On turn three, riders will cross the shallow water in the east.', zh: '第三回合，騎兵會渡過東邊的淺水。' },
      { en: 'Lord Cao has poured a cup of hot wine for Guan Yu. Come back before it gets cold!', zh: '曹公為關羽斟了一杯熱酒。要在酒涼之前回來！' },
      { en: 'A bronze tiger tally lies on the hill east of the pass.', zh: '一枚銅虎符落在關口東邊的山丘上。' },
    ],
    glossary: {
      come: '來（過去分詞同形）', out: '出來', pass: '關口', army: '軍隊', last: '上一個', night: '夜晚', beat: '打敗（過去式同形）',
      men: '部下；人們', hurt: '受傷的', need: '需要', help: '幫助', red: '紅色的', headscarf: '頭巾', hangs: '懸掛',
      burnt: '燒焦的', post: '柱子', old: '舊的', camp: '營地', turn: '回合', three: '三', riders: '騎兵', cross: '渡過',
      shallow: '淺的', water: '水', east: '東方', lord: '大人；主公', poured: '倒（pour 的過去分詞）', cup: '杯',
      hot: '熱的', wine: '酒', back: '回來', before: '在……之前', gets: '變得', cold: '冷的', bronze: '青銅',
      tiger: '老虎', tally: '符節', lies: '放著；躺著', hill: '山丘',
    },
    questions: [
      {
        q: '根據軍情，虎符落在哪裡？', options: ['關口東邊的山丘上', '孫堅燒毀的營寨裡', '木橋的橋頭', '西邊的樹林裡'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了虎符的位置！',
      },
      {
        q: '第三回合，騎兵會從哪裡過河？', options: ['中間的木橋', '西邊的河灘', '東邊的淺水', '關口的城門'], answer: 2,
        reward: 'ambush', rewardText: '騎兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第五章 · 虎牢關之戰 ──────────────────────────────────────────────────
// Lü Bu is Peerless (combat.js): one against him lands half a blow, two land
// three quarters, and only three around him fight him as an equal. When Liu
// Bei, Guan Yu and Zhang Fei all stand beside him, Liu Bei can call the three
// heroes' fight. Wear him down far enough and he rides back into the pass.
const LUBU_RETREAT = 0.5;
const besideLubu = (state, foe, id) => state.units.some(unit => unit.id === id && !unit.out
  && Math.abs(unit.x - foe.x) + Math.abs(unit.y - foe.y) === 1);
export const HULAO = {
  id: 'hulao',
  chapter: '第五章',
  title: '虎牢關之戰',
  en: 'Hulao Pass',
  bg: 'hulao',
  map: [
    'mmmmWWWGWWWmmmm',
    'mmh.c..=..c.hmm',
    'mh.....=.....hm',
    'f......=......f',
    '..f....=....f..',
    '..h....=....h..',
    '.......=.......',
    'f..f...=...f..f',
    '....c..=..c....',
    'v......=......v',
    'ff.....=.....ff',
    'fff...===...fff',
  ],
  treasure: { x: 4, y: 1, item: 'warHorn' },
  // Fresh riders out of the pass gate.
  ambush: [{ x: 6, y: 1 }, { x: 8, y: 1 }, { x: 7, y: 1 }],
  deploy: [
    { id: 'liubei', x: 7, y: 10, lv: 16, minLv: 16 },
    { id: 'hero', x: 7, y: 11, lv: 16, minLv: 16 },
    { id: 'guanyu', x: 8, y: 9, lv: 17, minLv: 17 },
    { id: 'zhangfei', x: 6, y: 9, lv: 17, minLv: 17 },
    { id: 'jianyong', x: 5, y: 10, lv: 14, minLv: 14 },
    // Gongsun Zan and his white-horse archers, out in front on the east.
    { id: 'gongsunzan', x: 10, y: 7, lv: 17 },
    { id: 'baima', x: 11, y: 8, lv: 15 },
    { id: 'baima', x: 12, y: 8, lv: 15 },
  ],
  // They hold their ground until Lü Bu or his riders come within reach.
  allies: { gongsunzan: { type: 'guard', radius: 4 }, baima: { type: 'guard', radius: 4 } },
  enemies: [
    // Lü Bu rides out on turn 2, and goes for Gongsun Zan first.
    { id: 'lubu', x: 7, y: 3, ai: { type: 'charge', prey: 'gongsunzan', wakeTurn: 2 } },
    { id: 'liang_rider', x: 5, y: 3, lv: 15, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'liang_rider', x: 9, y: 3, lv: 15, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'liang_rider', x: 6, y: 2, lv: 15, notEasy: true, ai: { type: 'charge', wakeTurn: 4 } },
    { id: 'liang_rider', x: 8, y: 2, lv: 16, hardOnly: true, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'xl_soldier', x: 4, y: 4, lv: 14, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'xl_soldier', x: 10, y: 4, lv: 14, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'xl_archer', x: 2, y: 5, lv: 14, ai: { type: 'hold', radius: 4 } },
    { id: 'xl_archer', x: 12, y: 5, lv: 14, notEasy: true, ai: { type: 'hold', radius: 4 } },
    { id: 'xl_archer', x: 2, y: 1, lv: 16, hardOnly: true, ai: { type: 'hold', radius: 4 } },
  ],
  win: { defeat: 'lubu', text: '擊退呂布' },
  lose: ['liubei', 'hero'],
  turnLimit: 14,
  par: 9,
  objectives: {
    win: `擊退呂布（兵力打到 ${Math.round(LUBU_RETREAT * 100)}% 以下，或在「三英戰呂布」中獲勝）`,
    lose: '劉備或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'trio', text: '三英戰呂布：劉關張合力，在單挑中擊退呂布', check: state => Boolean(state.flags.duel_lubu) },
    { id: 'gongsun', text: '公孫瓚沒有撤退', check: state => !state.units.some(unit => unit.id === 'gongsunzan' && unit.out) },
    { id: 'brothers', text: '關羽、張飛都沒有撤退', check: state => !state.units.some(unit => ['guanyu', 'zhangfei'].includes(unit.id) && unit.out) },
    { id: 'treasure', text: '找到關口西邊營寨裡的西涼號角', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '9 回合內獲勝', check: state => state.turn <= 9 },
  ],
  flags: state => ({ trio: Boolean(state.flags.duel_lubu) }),
  duels: [
    {
      hero: 'liubei', foe: 'lubu', title: '三英戰呂布', foeLives: 5, party: ['guanyu', 'zhangfei'],
      requires: (state, foe) => besideLubu(state, foe, 'guanyu') && besideLubu(state, foe, 'zhangfei'),
      locked: '呂布：「一個一個來，我一個也不放在眼裡！」（讓關羽、張飛都貼在呂布身邊，劉備才能發動「三英戰呂布」）',
      intro: [
        T('zhangfei', '三姓家奴！燕人張飛在此！'),
        T('guanyu', '翼德，關某來助你！'),
        T('liubei', '二位賢弟，備來也！'),
        T('lubu', '哈哈哈！三個一起上？好——今日就讓天下看看，誰才是天下無雙！'),
      ],
      win: [
        { who: 'narrator', text: '三匹馬丁字兒廝殺，像走馬燈一樣圍著呂布轉。呂布架隔遮攔不定，虛晃一戟，撥馬便走！' },
      ],
      lose: [T('lubu', '哼！三個打一個，也不過如此！'), T('liubei', '穩住陣腳……再來！')],
    },
  ],
  retreatLines: {
    hero: [think('呂布的戟……好快……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    lubu: [T('lubu', '哼……今日就到這裡！'), { who: 'narrator', text: '呂布撥轉赤兔馬，退回了虎牢關。' }],
    gongsunzan: [T('gongsunzan', '呂布太強了……玄德，我先退一步！')],
    guanyu: [T('guanyu', '關某……慚愧。呂布之勇，名不虛傳。')],
    zhangfei: [T('zhangfei', '可惡……三姓家奴，下回再跟你打！'), T('liubei', '翼德！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '虎牢關前，方悅、穆順已經死在呂布戟下，武安國也被砍斷了手腕。諸侯的陣腳，亂了。' },
          T('lubu', '十八路諸侯，就只有這點本事？還有誰，出來受死！'),
          T('gongsunzan', '呂布小兒，休得猖狂！白馬義從，隨我來！'),
          think('呂布有「無雙」——一對一，誰都只能打出一半的力氣。要圍住他，越多人越好！'),
        ] },
        { tip: `呂布有特性「無雙」：只有一人打他時，傷害只有一半；每多一名我軍貼在他身邊，傷害就多回來一些，兩人以上包夾才能正常傷到他。把他的兵力打到 ${Math.round(LUBU_RETREAT * 100)}% 以下，他就會退回關裡。只要關羽、張飛都貼在呂布身邊，劉備攻擊他時就能發動「三英戰呂布」！呂布第 2 回合出陣，會先衝向公孫瓚。` },
      ],
    },
    {
      id: 'lubu-out', when: { turn: 2, phase: 'player' }, do: [
        { say: [T('lubu', '公孫瓚！就先拿你開刀！'), T('zhangfei', '三姓家奴休走！燕人張飛在此！'), think('呂布衝向公孫瓚了！')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 4, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'liang_rider', side: 'enemy', x: 6, y: 1, lv: 15, tag: 'ambush' },
          { id: 'liang_rider', side: 'enemy', x: 8, y: 1, lv: 15, tag: 'ambush' },
          { id: 'xl_soldier', side: 'enemy', x: 7, y: 1, lv: 15, tag: 'ambush', notEasy: true },
        ] },
        { say: [{ who: 'narrator', text: '虎牢關的城門大開，又一隊西涼騎兵衝了出來！' }, think('關門……天書說的援兵！')] },
      ],
    },
    { id: 'lubu-hurt', when: { hpBelow: ['lubu', 0.7] }, do: [{ say: [T('lubu', '有點本事……可惜，還差得遠！')] }] },
    {
      id: 'lubu-retreat', when: { hpBelow: ['lubu', LUBU_RETREAT] }, do: [
        { say: [T('lubu', '……哼，今日暫且饒你們！'), { who: 'narrator', text: '呂布撥轉赤兔馬，退回了虎牢關。' }] },
        { win: '呂布退回虎牢關' },
      ],
    },
    { id: 'gongsun-hurt', when: { hpBelow: ['gongsunzan', 0.5] }, do: [{ say: [T('gongsunzan', '好厲害的方天畫戟……'), T('zhangfei', '公孫將軍快走，這傢伙交給俺！')] }] },
  ],
  report: {
    title: 'Scout Report · Hulao Pass',
    lines: [
      { en: 'Lu Bu is the strongest fighter under heaven. He rides a red horse called Red Hare.', zh: '呂布是天下最強的武將。他騎著一匹叫「赤兔」的紅馬。' },
      { en: 'Nobody can beat him alone. Stand around him together, and he can be hurt.', zh: '沒有人能單獨打敗他。大家一起圍住他，才能傷到他。' },
      { en: 'Lu Bu will ride straight at Gongsun Zan first.', zh: '呂布會先直接衝向公孫瓚。' },
      { en: 'On turn four, more riders will come out of the pass gate.', zh: '第四回合，會有更多騎兵從關口的城門衝出來。' },
      { en: 'When Lu Bu is badly hurt, he will run back into the pass.', zh: '呂布傷得很重時，就會逃回關裡。' },
      { en: 'A war horn was left in the camp on the west side of the pass.', zh: '一支號角被留在關口西邊的營寨裡。' },
    ],
    glossary: {
      strongest: '最強的', fighter: '戰士', under: '在……之下', heaven: '天', rides: '騎', red: '紅色的', horse: '馬',
      called: '叫做', hare: '野兔', nobody: '沒有人', beat: '打敗', alone: '單獨地', stand: '站', around: '在周圍',
      together: '一起', hurt: '傷害（過去分詞同形）', straight: '直接地', first: '首先', turn: '回合', four: '四',
      more: '更多的', riders: '騎兵', come: '來', out: '出來', pass: '關口', gate: '城門', badly: '嚴重地', run: '跑',
      back: '回去', into: '進入', war: '戰爭', horn: '號角', left: '留下（leave 的過去分詞）', camp: '營寨', west: '西邊',
      side: '邊',
    },
    questions: [
      {
        q: '根據軍情，號角被留在哪裡？', options: ['關口西邊的營寨', '關口東邊的山丘', '我軍的營寨', '南邊的村莊'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了營寨的位置！',
      },
      {
        q: '第四回合，援兵會從哪裡出來？', options: ['西邊的樹林', '虎牢關的城門', '東邊的山丘', '我軍的後方'], answer: 1,
        reward: 'ambush', rewardText: '援兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第六章 · 磐河之戰 ──────────────────────────────────────────────────────
// Wen Chou has routed Gongsun Zan on the north bank, and his horse has thrown
// him on the slope. Wen Chou's riders hunt him while Wen Chou regroups by his
// archers, then rides out on turn 3 without straying far from his lines. Zhao
// Yun rides out of the grass to the west at the end of our first turn and
// fights beside us as a guest. Drive Wen Chou back.
const WENCHOU_RETREAT = 0.35;
const WENCHOU_DUEL = 0.6;
export const PANHE = {
  id: 'panhe',
  chapter: '第六章',
  title: '磐河之戰',
  en: 'The Pan River',
  bg: 'panhe',
  map: [
    'mmm.cc.=.cc.mmm',
    'mm...c.=.c...hm',
    'g.....h=.......',
    'gg.....=....f..',
    'g..hh..=.....h.',
    '.......=.......',
    '~~~~~~~b~~~~_~~',
    '..f....=.......',
    'ff..c..=..c..ff',
    'f......=.......',
    '.......=......f',
    '...v...=...v...',
  ],
  treasure: { x: 13, y: 1, item: 'tianfengPlan' },
  // Riders who cross at the eastern ford to take us in the flank.
  ambush: [{ x: 13, y: 4 }, { x: 14, y: 5 }, { x: 12, y: 5 }],
  guests: ['zhaoyun'],
  deploy: [
    { id: 'liubei', x: 7, y: 9, lv: 17, minLv: 17 },
    { id: 'hero', x: 7, y: 10, lv: 17, minLv: 17 },
    { id: 'guanyu', x: 8, y: 8, lv: 18, minLv: 18 },
    { id: 'zhangfei', x: 6, y: 8, lv: 18, minLv: 18 },
    { id: 'jianyong', x: 5, y: 9, lv: 15, minLv: 15 },
    // Gongsun Zan, thrown on the slope, and what is left of his white horses.
    { id: 'gongsunzan', x: 4, y: 4, lv: 18, wounded: 0.32 },
    { id: 'baima', x: 2, y: 5, lv: 16, wounded: 0.6 },
    { id: 'baima', x: 5, y: 5, lv: 16, wounded: 0.5 },
  ],
  reserve: [{ id: 'zhaoyun', x: 1, y: 3, lv: 18 }],
  allies: { gongsunzan: {}, baima: {} },
  enemies: [
    // Wen Chou regroups by his archers, then rides out on turn 3; his riders go for Gongsun Zan.
    { id: 'wenchou', x: 7, y: 1, ai: { type: 'guard', leash: 4, radius: 3, wakeTurn: 3, prey: 'gongsunzan' } },
    { id: 'ys_rider', x: 6, y: 2, lv: 17, ai: { type: 'charge', prey: 'gongsunzan' } },
    { id: 'ys_rider', x: 8, y: 2, lv: 17, ai: { type: 'charge', prey: 'gongsunzan', wakeTurn: 2 } },
    { id: 'ys_rider', x: 10, y: 2, lv: 17, notEasy: true, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'ys_soldier', x: 5, y: 3, lv: 16, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'ys_soldier', x: 9, y: 3, lv: 16, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'ys_archer', x: 4, y: 1, lv: 16, ai: { type: 'hold', radius: 4 } },
    { id: 'ys_archer', x: 10, y: 1, lv: 16, notEasy: true, ai: { type: 'hold', radius: 4 } },
    { id: 'ys_soldier', x: 12, y: 3, lv: 17, hardOnly: true, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'ys_rider', x: 11, y: 1, lv: 18, hardOnly: true, ai: { type: 'charge', wakeTurn: 3 } },
  ],
  win: { defeat: 'wenchou', text: '擊退文醜' },
  lose: ['liubei', 'hero'],
  turnLimit: 14,
  par: 9,
  objectives: {
    win: `擊退文醜（兵力打到 ${Math.round(WENCHOU_RETREAT * 100)}% 以下，或在單挑中擊敗他）`,
    lose: '劉備或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'zilong', text: '趙雲大戰文醜：由趙雲在單挑中擊退文醜', check: state => Boolean(state.flags.duel_wenchou) },
    { id: 'met', text: '玄德遇子龍：讓劉備走到趙雲身旁', check: state => Boolean(state.flags.met_zilong) },
    { id: 'gongsun', text: '公孫瓚沒有撤退', check: state => !state.units.some(unit => unit.id === 'gongsunzan' && unit.out) },
    { id: 'treasure', text: '找到磐河東北山丘上的田豐兵策', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '9 回合內獲勝', check: state => state.turn <= 9 },
  ],
  flags: state => ({
    met_zilong: Boolean(state.flags.met_zilong),
    zilong_duel: Boolean(state.flags.duel_wenchou),
    gongsun_safe: !state.units.some(unit => unit.id === 'gongsunzan' && unit.out),
  }),
  duels: [
    {
      hero: 'zhaoyun', foe: 'wenchou',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * WENCHOU_DUEL,
      locked: `文醜：「哪來的毛頭小子？先過了我的冀州兵再說！」（讓文醜兵力低於 ${Math.round(WENCHOU_DUEL * 100)}% 後，趙雲攻擊他就能單挑）`,
      intro: [
        T('wenchou', '哪裡來的白臉小子，敢擋我文醜的路？報上名來！'),
        T('zhaoyun', '常山趙子龍。'),
        T('wenchou', '沒聽過！看槍！'),
      ],
      win: [
        { who: 'narrator', text: '兩匹馬盤旋交錯，槍來槍往，戰了五六十回合——文醜越打越心驚，撥馬便走！' },
        T('zhaoyun', '……河北名將，不過如此。'),
      ],
      lose: [T('wenchou', '小子，再練幾年吧！'), T('zhaoyun', '再來！')],
    },
  ],
  retreatLines: {
    hero: [think('文醜的槍……好重……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    wenchou: [T('wenchou', '可惡……鳴金！退回大營！'), { who: 'narrator', text: '文醜撥轉馬頭，逃回了袁紹的大營。' }],
    zhaoyun: [T('zhaoyun', '子龍……先退一步，稍後再戰！')],
    gongsunzan: [T('gongsunzan', '可惡……白馬義從，撤！'), T('liubei', '伯珪兄！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……袁紹的兵還真多！大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '磐河北岸的山坡上，公孫瓚的馬前蹄一軟，把他摔了下來。' },
          T('wenchou', '公孫瓚！快下馬受降！'),
          T('gongsunzan', '袁紹的走狗……我公孫瓚寧死不降！'),
          T('liubei', '伯珪兄撐住！備來也！'),
          think('文醜盯上公孫將軍了！得快點過河——木橋在中間，東邊還有一處淺灘。'),
        ] },
        { tip: `袁軍騎兵正追著公孫瓚；文醜在北岸重整人馬，第 3 回合會再殺出來，但不會離開自己的陣地太遠。把文醜的兵力打到 ${Math.round(WENCHOU_RETREAT * 100)}% 以下，他就會退兵。公孫瓚傷得很重，會自己往後撤；白馬義從是友軍，由電腦指揮。磐河東北的山丘上，好像掉了什麼東西。` },
      ],
    },
    {
      id: 'zilong', when: { turn: 1, phase: 'enemy' }, do: [
        { spawn: [{ id: 'zhaoyun', side: 'player', x: 1, y: 3, lv: 18 }] },
        { say: [
          { who: 'narrator', text: '忽然，西邊的草坡上轉出一騎白馬。馬上的少年將軍挺著一桿銀槍，直衝文醜而來。' },
          T('zhaoyun', '文醜休得無禮！'),
          T('wenchou', '哪裡來的毛頭小子？'),
          think('來了……「草坡左側轉出個少年將軍」——常山趙子龍！'),
        ] },
      ],
    },
    {
      id: 'zilong-guest', when: { turn: 2, phase: 'player' }, do: [
        { say: [T('zhaoyun', '在下常山趙雲。願助諸位一臂之力——請下令吧！'), think('趙雲願意聽我們指揮！')] },
        { tip: `趙雲以「客將」身分加入，這一戰由你指揮。特性「一身是膽」：身旁每有一名敵軍，攻擊、防禦 +10%（最多 +30%）——讓他衝進敵陣吧！等文醜兵力低於 ${Math.round(WENCHOU_DUEL * 100)}%，趙雲攻擊他就能「單挑」。讓劉備走到趙雲身旁，兩人就能說上話。` },
      ],
    },
    {
      id: 'ambush', when: { turn: 4, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'ys_rider', side: 'enemy', x: 13, y: 4, lv: 17, tag: 'ambush' },
          { id: 'ys_rider', side: 'enemy', x: 14, y: 5, lv: 17, tag: 'ambush' },
          { id: 'ys_soldier', side: 'enemy', x: 12, y: 5, lv: 17, tag: 'ambush', notEasy: true },
          { id: 'ys_rider', side: 'enemy', x: 13, y: 5, lv: 18, tag: 'ambush', hardOnly: true },
        ] },
        { say: [{ who: 'narrator', text: '東北方塵土飛揚，袁紹的騎兵從淺灘繞了過來！' }, think('東邊的淺灘……天書說的那隊騎兵！')] },
      ],
    },
    {
      id: 'met', when: { adjacent: ['liubei', 'zhaoyun'] }, do: [
        { flag: 'met_zilong' },
        { say: [
          T('liubei', '這位小將軍，好槍法！在下劉備，字玄德。'),
          T('zhaoyun', '……您就是破黃巾、戰虎牢的劉玄德？子龍久仰！'),
          T('liubei', '虛名而已。今日能與子龍並肩，是備的福氣。'),
          think('劉備和趙雲……第一次見面。'),
        ] },
      ],
    },
    { id: 'wenchou-hurt', when: { hpBelow: ['wenchou', 0.75] }, do: [{ say: [T('wenchou', '哼，有兩下子……可惜還不夠！')] }] },
    {
      id: 'wenchou-retreat', when: { hpBelow: ['wenchou', WENCHOU_RETREAT] }, do: [
        { say: [T('wenchou', '可惡……今天先放過你們！'), { who: 'narrator', text: '文醜撥轉馬頭，退回了袁紹的大營。' }] },
        { win: '文醜退回袁營' },
      ],
    },
    { id: 'gongsun-hurt', when: { hpBelow: ['gongsunzan', 0.2] }, do: [{ say: [T('gongsunzan', '咳……這條命，難道要丟在磐河邊？'), T('liubei', '伯珪兄，往橋南撤！')] }] },
  ],
  report: {
    title: 'Scout Report · The Pan River',
    lines: [
      { en: 'Gongsun Zan fell from his horse on the north bank. Wen Chou is chasing him.', zh: '公孫瓚在北岸從馬上摔了下來。文醜正在追他。' },
      { en: 'Wen Chou is the bravest general of the north. Hurt him badly and he will go back.', zh: '文醜是河北最勇猛的大將。把他打成重傷，他就會退回去。' },
      { en: 'A young rider in white is waiting in the grass to the west.', zh: '一位穿白衣的年輕騎士，正在西邊的草叢裡等待。' },
      { en: 'On turn four, riders will cross the shallow water in the east.', zh: '第四回合，騎兵會渡過東邊的淺水。' },
      { en: 'A book of war plans was dropped on the hill in the north-east.', zh: '一本兵書掉在東北方的山丘上。' },
    ],
    glossary: {
      fell: '跌落（fall 的過去式）', from: '從', his: '他的', horse: '馬', on: '在……上', north: '北方', bank: '河岸',
      chasing: '追趕', him: '他', bravest: '最勇敢的', general: '將軍', hurt: '傷害', badly: '嚴重地', and: '而且；就',
      will: '將會', go: '去', back: '回去', young: '年輕的', rider: '騎士', white: '白色', waiting: '等待',
      grass: '草叢', west: '西方', turn: '回合', four: '四', riders: '騎兵', cross: '渡過', shallow: '淺的',
      water: '水', east: '東方', book: '書', war: '戰爭', plans: '計畫', dropped: '掉落（drop 的過去分詞）',
      hill: '山丘', 'north-east': '東北方',
    },
    questions: [
      {
        q: '根據軍情，兵書掉在哪裡？', options: ['西邊的草叢裡', '東北方的山丘上', '中間的木橋邊', '我軍的營寨裡'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了兵書的位置！',
      },
      {
        q: '第四回合，騎兵會從哪裡過河？', options: ['中間的木橋', '西邊的草坡', '東邊的淺水', '袁紹的大營'], answer: 2,
        reward: 'ambush', rewardText: '騎兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第六章 · 界橋之戰 ──────────────────────────────────────────────────────
// Qu Yi's vanguard crouch behind great shields in the grass south of the
// bridge (trait 'pavise'): arrows barely hurt them and their crossbows tear
// into horsemen, so the foot must lead. On turn 3 Qu Yi charges for Gongsun
// Zan's banner; once he falls, Yuan Shao's camp north of the bridge lies
// open. Wound Yuan Shao badly enough and he flees.
const YUANSHAO_FLEE = 0.6;
export const JIEQIAO = {
  id: 'jieqiao',
  chapter: '第六章',
  title: '界橋之戰',
  en: 'Jie Bridge',
  bg: 'jieqiao',
  map: [
    'mmh..cc.cc..hmm',
    'mh...cc.cc...hm',
    '.....W.=.W.....',
    'f......=......f',
    '~~_~~~~b~~~~~~~',
    '.......=.......',
    '.ggggg.=.ggggg.',
    '.......=.......',
    'f..h...=...h..f',
    '.......=.......',
    'ff...cc=cc...ff',
    'fff..cc=cc..fff',
  ],
  treasure: { x: 1, y: 5, item: 'greatShield' },
  // Riders who come round both ends of the river on turn 6.
  ambush: [{ x: 0, y: 5 }, { x: 14, y: 5 }, { x: 13, y: 5 }],
  guests: ['zhaoyun'],
  deploy: [
    { id: 'liubei', x: 7, y: 9, lv: 18, minLv: 18 },
    { id: 'hero', x: 7, y: 10, lv: 18, minLv: 18 },
    { id: 'guanyu', x: 9, y: 9, lv: 19, minLv: 19 },
    { id: 'zhangfei', x: 6, y: 8, lv: 19, minLv: 19 },
    { id: 'jianyong', x: 5, y: 9, lv: 16, minLv: 16 },
    { id: 'zhaoyun', x: 8, y: 8, lv: 19 },
    // Gongsun Zan holds his banner in the camp behind us.
    { id: 'gongsunzan', x: 7, y: 11, lv: 18 },
    { id: 'baima', x: 4, y: 10, lv: 17 },
    { id: 'baima', x: 10, y: 10, lv: 17 },
  ],
  allies: { gongsunzan: { type: 'guard', radius: 3 }, baima: { type: 'guard', radius: 3 } },
  enemies: [
    // Qu Yi and his escort wait at the bridgehead, then charge on turn 3.
    { id: 'quyi', x: 7, y: 5, ai: { type: 'hold', radius: 2, wakeTurn: 3, prey: 'gongsunzan' } },
    { id: 'ys_soldier', x: 6, y: 5, lv: 17, ai: { type: 'hold', radius: 2, wakeTurn: 3 } },
    { id: 'ys_soldier', x: 8, y: 5, lv: 17, ai: { type: 'hold', radius: 2, wakeTurn: 3 } },
    // The vanguard crouched behind their shields in the tall grass: they hold
    // their line and shoot whoever comes in reach.
    { id: 'xiandeng', x: 2, y: 6, lv: 16, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'xiandeng', x: 4, y: 6, lv: 16, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'xiandeng', x: 10, y: 6, lv: 16, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'xiandeng', x: 12, y: 6, lv: 16, notEasy: true, ai: { type: 'guard', leash: 1, radius: 3 } },
    // Yuan Shao takes his ease in his camp with a few guards.
    { id: 'yuanshao', x: 7, y: 1, tag: 'hq', ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'ys_soldier', x: 7, y: 2, lv: 17, tag: 'hq', ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'ys_archer', x: 5, y: 1, lv: 17, tag: 'hq', ai: { type: 'hold', radius: 4 } },
    { id: 'ys_archer', x: 9, y: 1, lv: 17, tag: 'hq', ai: { type: 'hold', radius: 4 } },
    { id: 'ys_rider', x: 8, y: 0, lv: 17, tag: 'hq', notEasy: true, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'ys_rider', x: 6, y: 0, lv: 18, tag: 'hq', hardOnly: true, ai: { type: 'guard', leash: 3, radius: 3 } },
  ],
  win: { defeat: 'yuanshao', text: '擊退袁紹' },
  lose: ['liubei', 'hero'],
  turnLimit: 15,
  par: 10,
  objectives: {
    win: `擊退袁紹（兵力打到 ${Math.round(YUANSHAO_FLEE * 100)}% 以下）`,
    lose: '劉備或軍師撤退／超過 15 回合',
  },
  bonus: [
    { id: 'quyi', text: '趙雲斬麴義：由趙雲擊倒麴義', check: state => state.stats.downedBy?.quyi === 'zhaoyun' },
    { id: 'gongsun', text: '帥旗不倒：公孫瓚沒有撤退', check: state => !state.units.some(unit => unit.id === 'gongsunzan' && unit.out) },
    { id: 'horses', text: '騎兵不陷陣：關羽、趙雲都沒有撤退', check: state => !state.units.some(unit => ['guanyu', 'zhaoyun'].includes(unit.id) && unit.out) },
    { id: 'treasure', text: '找到界橋西邊淺灘旁的先登大櫓', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '10 回合內獲勝', check: state => state.turn <= 10 },
  ],
  flags: state => ({ quyi_by_zilong: state.stats.downedBy?.quyi === 'zhaoyun' }),
  retreatLines: {
    hero: [think('弩箭……太密了……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    quyi: [T('quyi', '先登營……竟然被一個人衝破了……'), T('zhaoyun', '常山趙子龍在此！')],
    yuanshao: [T('yuanshao', '撤……撤過界橋！'), { who: 'narrator', text: '袁紹被親兵護著，逃回了大營。' }],
    zhaoyun: [T('zhaoyun', '子龍……先退一步，稍後再戰！')],
    gongsunzan: [T('gongsunzan', '帥旗……倒了……'), T('liubei', '伯珪兄！')],
    guanyu: [T('guanyu', '關某……慚愧。這弩陣，好生厲害。')],
    zhangfei: [T('zhangfei', '可惡……全身都是箭！大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '嚴綱帶著白馬義從衝向袁軍的盾陣。盾牌後面一聲梆子響，一千張強弩一齊放箭——' },
          T('yangang', '有埋伏！撤——'),
          { who: 'narrator', text: '衝在最前面的騎兵，連人帶馬倒在了界橋南邊的草叢裡。' },
          T('quyi', '哈哈哈！白馬義從，也不過如此！先登營，守住陣腳！'),
          T('gongsunzan', '嚴綱……！'),
          think('果然是弩陣。騎兵不能硬衝——步兵和天書，先上！'),
        ] },
        { tip: '草叢裡的「先登死士」有特性「大櫓強弩」：躲在大盾後面，弓箭只能造成一半傷害；強弩專射戰馬，對騎兵的傷害很高。讓張飛、劉備這些步兵貼上去打，或用天書策略。麴義第 3 回合會衝向公孫瓚的帥旗；擊倒麴義，袁紹的大營就門戶大開了。把袁紹的兵力打到 60% 以下，他就會逃走。' },
      ],
    },
    {
      id: 'quyi-out', when: { turn: 3, phase: 'enemy' }, do: [
        { say: [T('quyi', '先登營，隨我過橋！砍倒公孫瓚的帥旗！'), think('麴義衝出來了——他要去砍帥旗！')] },
      ],
    },
    {
      id: 'hq-open', when: { defeated: 'quyi' }, do: [
        { say: [
          T('zhaoyun', '麴義已死！袁紹就在橋北！'),
          { who: 'narrator', text: '袁紹的中軍大營裡，袁紹正和幾個將領閒坐說笑，身邊只剩下幾百名弓手。' },
          T('tianfeng', '主公！敵兵殺過來了，快躲到牆後面！'),
          T('yuanshao', '大丈夫願臨陣鬥死，豈可入牆而望活乎！'),
        ] },
        { wake: 'hq' },
      ],
    },
    {
      id: 'ambush', when: { turn: 6, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'ys_rider', side: 'enemy', x: 0, y: 5, lv: 17, tag: 'ambush' },
          { id: 'ys_rider', side: 'enemy', x: 14, y: 5, lv: 17, tag: 'ambush' },
          { id: 'ys_soldier', side: 'enemy', x: 13, y: 5, lv: 17, tag: 'ambush', notEasy: true },
          { id: 'ys_rider', side: 'enemy', x: 1, y: 5, lv: 18, tag: 'ambush', hardOnly: true },
        ] },
        { say: [{ who: 'narrator', text: '河的兩頭揚起塵土——袁紹的援軍繞過河來了！' }, think('天書說的那兩隊騎兵！')] },
      ],
    },
    { id: 'quyi-hurt', when: { hpBelow: ['quyi', 0.5] }, do: [{ say: [T('quyi', '哼……先登營的人，沒有一個會後退！')] }] },
    { id: 'yuanshao-hurt', when: { hpBelow: ['yuanshao', 0.85] }, do: [{ say: [T('yuanshao', '我袁本初四世三公，豈會敗在你們這群烏合之眾手上！')] }] },
    {
      id: 'yuanshao-flee', when: { hpBelow: ['yuanshao', YUANSHAO_FLEE] }, do: [
        { say: [T('tianfeng', '主公，留得青山在啊！'), T('yuanshao', '……撤！'), { who: 'narrator', text: '袁紹被親兵護著，逃回了大營。' }] },
        { win: '袁紹敗走' },
      ],
    },
    { id: 'gongsun-hurt', when: { hpBelow: ['gongsunzan', 0.4] }, do: [{ say: [T('gongsunzan', '帥旗……不能倒！'), think('公孫將軍有危險！')] }] },
  ],
  report: {
    title: 'Scout Report · Jie Bridge',
    lines: [
      { en: 'Qu Yi\'s soldiers hide behind big shields in the tall grass.', zh: '麴義的士兵躲在高高草叢裡的大盾後面。' },
      { en: 'Their crossbows are deadly to horses. Send foot soldiers first.', zh: '他們的強弩對馬匹非常致命。先派步兵上去。' },
      { en: 'On turn three, Qu Yi will run for Gongsun Zan\'s flag.', zh: '第三回合，麴義會衝向公孫瓚的帥旗。' },
      { en: 'Yuan Shao is resting in his camp north of the bridge.', zh: '袁紹正在橋北的營寨裡休息。' },
      { en: 'On turn six, riders will come around both ends of the river.', zh: '第六回合，騎兵會從河的兩頭繞過來。' },
      { en: 'A great shield was left by the shallow water in the west.', zh: '一面大盾被留在西邊的淺水旁。' },
    ],
    glossary: {
      soldiers: '士兵', hide: '躲藏', behind: '在……後面', big: '大的', shields: '盾牌', tall: '高的', grass: '草叢',
      their: '他們的', crossbows: '弩', deadly: '致命的', to: '對', horses: '馬', send: '派遣', foot: '徒步的',
      first: '首先', turn: '回合', three: '三', will: '將會', run: '跑', for: '朝向', flag: '旗幟', resting: '休息',
      camp: '營寨', north: '北方', of: '……的', bridge: '橋', six: '六', riders: '騎兵', come: '來', around: '繞過',
      both: '兩個都', ends: '盡頭', river: '河', great: '巨大的', shield: '盾牌', left: '留下（leave 的過去分詞）',
      by: '在……旁邊', shallow: '淺的', water: '水', west: '西方',
    },
    questions: [
      {
        q: '根據軍情，對付盾牌後的強弩，應該先派誰上去？', options: ['騎兵', '步兵', '弓兵', '百姓'], answer: 1,
        reward: 'ambush', rewardText: '援軍的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
      {
        q: '大盾被留在哪裡？', options: ['橋北的營寨', '東邊的草叢', '西邊的淺水旁', '公孫瓚的帥旗下'], answer: 2,
        reward: 'treasure', rewardText: '天書在地圖上標出了大盾的位置！',
      },
    ],
  },
};

// ─── 第七章 · 北海之戰 ──────────────────────────────────────────────────────
// Guan Hai has Beihai ringed in. Kong Rong holds the gate himself (he is the
// only way in, and if he falls the city falls): brutes hammer at him from the
// one tile before it while archers and Taoists shoot over. Liu Bei comes up
// from the south with Taishi Ci, a guest whose arrows reach three tiles and
// ignore cover (trait 'deadeye'). Beat Guan Hai and the siege breaks; Guan Yu
// owes him a blow from Qingzhou.
const GUANHAI_DUEL = 0.6;
const BH_HOLD = { type: 'still' };
export const BEIHAI = {
  id: 'beihai',
  chapter: '第七章',
  title: '北海之戰',
  en: 'The Relief of Beihai',
  bg: 'beihai',
  map: [
    'hT.v.v.=.v.v.~~',
    '..v...v=v...v.~',
    'WWWWWWWGWWWWWW~',
    '.c.....=.....c~',
    '.cc.f..=..f.cc~',
    '..c.ff.=.ff.c..',
    'f...f..=..f...f',
    '.h.c...=...c.h.',
    'hhf...g=g...fhh',
    'm.f...g=g...f.m',
    'm......=......m',
    'mm.....=.....mm',
  ],
  // The old pear tree in the Kong family's courtyard, inside the walls.
  treasure: { x: 1, y: 0, item: 'analects' },
  // Riders who come round behind us on turn 4.
  ambush: [{ x: 1, y: 10 }, { x: 13, y: 10 }, { x: 2, y: 11 }],
  guests: ['taishici'],
  deploy: [
    { id: 'liubei', x: 7, y: 10, lv: 19, minLv: 19 },
    { id: 'hero', x: 7, y: 11, lv: 19, minLv: 19 },
    { id: 'guanyu', x: 8, y: 9, lv: 20, minLv: 20 },
    { id: 'zhangfei', x: 6, y: 9, lv: 20, minLv: 20 },
    { id: 'jianyong', x: 5, y: 10, lv: 17, minLv: 17 },
    { id: 'taishici', x: 9, y: 10, lv: 20 },
    // Kong Rong in the gateway, and the last of his archers on the streets behind.
    { id: 'kongrong', x: 7, y: 2, lv: 18 },
    { id: 'han_archer', x: 6, y: 1, lv: 17 },
    { id: 'han_archer', x: 8, y: 1, lv: 17 },
  ],
  allies: { kongrong: BH_HOLD, han_archer: { type: 'guard', leash: 1, radius: 9 } },
  enemies: [
    // Guan Hai himself at the gate, hacking at Kong Rong; his brutes guard his back.
    { id: 'guanhai_bh', x: 7, y: 3, lv: 22, ai: { type: 'guard', leash: 1, radius: 2, prey: 'kongrong' } },
    { id: 'yt_brute', x: 6, y: 4, lv: 20, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'yt_brute', x: 8, y: 4, lv: 20, notEasy: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'yt_archer', x: 5, y: 3, lv: 19, ai: { type: 'guard', leash: 1, radius: 4, prey: 'kongrong' } },
    { id: 'yt_archer', x: 9, y: 4, lv: 19, hardOnly: true, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'yt_archer', x: 11, y: 5, lv: 19, notEasy: true, ai: { type: 'guard', leash: 1, radius: 4 } },
    { id: 'yt_brute', x: 7, y: 5, lv: 20, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    // The siege ring facing south, and riders in the camps.
    { id: 'yt_soldier', x: 5, y: 7, lv: 19, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_soldier', x: 9, y: 7, lv: 19, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'yt_soldier', x: 7, y: 7, lv: 19, ai: { type: 'guard', leash: 2, radius: 3 } },
    // Sorcerers behind the ring, patching up whoever we wound.
    { id: 'yt_taoist', x: 6, y: 6, lv: 19, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'yt_taoist', x: 8, y: 6, lv: 19, notEasy: true, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'yt_rider', x: 3, y: 7, lv: 19, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'yt_rider', x: 11, y: 7, lv: 19, ai: { type: 'charge', wakeTurn: 2 } },
    // Hungry men driven along with the army.
    { id: 'refugee', x: 1, y: 5, lv: 12, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 13, y: 5, lv: 12, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 0, y: 7, lv: 12, ai: { type: 'guard', leash: 1, radius: 1 } },
    { id: 'refugee', x: 14, y: 7, lv: 12, ai: { type: 'guard', leash: 1, radius: 1 } },
  ],
  win: { defeat: 'guanhai_bh', text: '擊退管亥，解北海之圍' },
  lose: ['liubei', 'hero', 'kongrong'],
  turnLimit: 14,
  par: 8,
  objectives: {
    win: '擊退黃巾渠帥管亥',
    lose: '劉備、軍師或孔融撤退／超過 14 回合',
  },
  bonus: [
    { id: 'duel', text: '關雲長了結青州舊帳：關羽在單挑中擊敗管亥', check: state => Boolean(state.flags.duel_guanhai_bh) },
    { id: 'gate', text: '孔融的兵力始終沒有低於一半', check: state => !state.flags.gate_shaken },
    { id: 'recruit', text: '收容 2 名以上流民', check: state => state.stats.recruited >= 2 },
    { id: 'treasure', text: '找到北海城裡老梨樹下的孔門竹簡', check: state => Boolean(state.treasure?.found) },
    { id: 'swift', text: '8 回合內獲勝', check: state => state.turn <= 8 },
  ],
  flags: state => ({
    guanhai_duel: Boolean(state.flags.duel_guanhai_bh),
    gate_held: !state.flags.gate_shaken,
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'guanhai_bh',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * GUANHAI_DUEL,
      locked: `管亥：「紅臉的，青州那一刀，老子記了好幾年！先砍得動我再說！」（讓管亥兵力低於 ${Math.round(GUANHAI_DUEL * 100)}% 後，關羽攻擊他就能單挑）`,
      intro: [
        T('guanhai', '紅臉的！青州那筆帳，今天跟你一起算！'),
        T('guanyu', '管亥，青州放你一條生路，你卻仍不知悔改。'),
        T('guanhai', '少廢話！看我這口新打的大刀！'),
      ],
      win: [
        { who: 'narrator', text: '兩馬相交，只戰了數合——青龍偃月刀寒光一閃，管亥的大刀連同刀柄，一起飛上了半空！' },
        T('guanyu', '（撫鬚）兩次了。'),
        T('taishici', '……好刀法！'),
      ],
      lose: [T('guanhai', '哈哈哈！紅臉的，你老了！'), T('guanyu', '……再來。')],
    },
  ],
  retreatLines: {
    hero: [think('箭……從哪裡飛來的……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    guanhai_bh: [T('guanhai', '又是你們……又是你們！撤！'), T('rebel', '渠帥又跑了！快逃啊！')],
    kongrong: [T('kongrong', '城門……守不住了……'), T('liubei', '文舉公！')],
    taishici: [T('taishici', '箭用完了……子義先退一步！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……黃巾賊怎麼越打越多！大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
    han_archer: [T('han_soldier', '箭……射完了……')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '北海城外，黃巾軍把城圍得水洩不通。城門前，孔融親自提劍守著門洞。' },
          T('guanhai', '孔融！開城借一萬石糧來，就饒你一城的百姓！'),
          T('kongrong', '城裡的糧，是百姓過冬的口糧。我孔融寧可戰死，也不交給賊人！'),
          T('taishici', '孔北海！太史慈請來救兵了——平原劉玄德到了！'),
          T('guanhai', '劉備？……又是你們這幫人！'),
          think('管亥。青州那一仗被他跑掉了……這一次，跑不掉了。'),
        ] },
        { tip: '孔融守在城門口——他若撤退，北海就失守了。管亥親自在城門前猛砍，弓手也朝孔融放箭；城門會替孔融恢復一點兵力，但撐不了太久。突破黃巾的包圍圈，去城門前擊退管亥！' },
        { tip: '太史慈以「客將」身分加入，這一戰由你指揮。特性「神射」：射程 2～3 格，射出的箭不受地形防禦影響，躲在樹林、營寨裡的敵人也照樣射得中。他是騎射手，被貼身時無法反擊，別讓步兵靠近他。' },
      ],
    },
    {
      id: 'ambush', when: { turn: 4, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'yt_rider', side: 'enemy', x: 1, y: 10, lv: 19, tag: 'ambush' },
          { id: 'yt_rider', side: 'enemy', x: 13, y: 10, lv: 19, tag: 'ambush' },
          { id: 'yt_soldier', side: 'enemy', x: 2, y: 11, lv: 19, tag: 'ambush', notEasy: true },
          { id: 'yt_rider', side: 'enemy', x: 12, y: 11, lv: 20, tag: 'ambush', hardOnly: true },
        ] },
        { say: [{ who: 'narrator', text: '我軍背後殺聲四起——黃巾騎兵從東西兩邊的山腳下繞了過來！' }, think('後面！保護好憲和！')] },
      ],
    },
    {
      id: 'sally', when: { enter: { rect: [5, 3, 9, 4] } }, do: [
        { say: [
          T('kongrong', '是玄德公的旗號！將士們，再撐一會兒，援軍到了！'),
          T('liubei', '文舉公，備來遲了！'),
        ] },
      ],
    },
    {
      id: 'meet-kongrong', when: { adjacent: ['liubei', 'kongrong'] }, do: [
        { flag: 'met_kongrong' },
        { say: [
          T('kongrong', '玄德公！素不相識，竟肯為孔融千里來援……'),
          T('liubei', '文舉公以仁義待百姓，天下皆知。備豈能坐視？'),
        ] },
      ],
    },
    {
      id: 'old-foes', when: { adjacent: ['guanyu', 'guanhai_bh'] }, do: [
        { say: [T('guanhai', '紅臉的！你還記得我嗎？'), T('guanyu', '青州城下，斷刀之人。')] },
      ],
    },
    { id: 'guanhai-taunt', when: { turn: 2, phase: 'enemy' }, do: [{ say: [T('guanhai', '孔融！你的城門還能撐幾刀？哈哈哈！')] }] },
    { id: 'guanhai-hurt', when: { hpBelow: ['guanhai_bh', 0.75] }, do: [{ say: [T('guanhai', '好小子……幾年不見，更難纏了！')] }] },
    {
      id: 'gate-shaken', when: { hpBelow: ['kongrong', 0.5] }, do: [
        { flag: 'gate_shaken' },
        { say: [T('kongrong', '咳……城門，快頂不住了！'), T('liubei', '文舉公撐住！')] },
        { tip: '孔融的兵力不到一半了！把城門前的力士打倒，或讓孔融身邊的敵人少一點。' },
      ],
    },
    {
      id: 'guanhai-down', when: { defeated: 'guanhai_bh' }, do: [
        { surrender: true },
        { say: [{ who: 'narrator', text: '管亥一倒，圍城的黃巾軍頓時亂成一團，丟下刀槍四散奔逃。' }] },
      ],
    },
    { id: 'first-recruit', when: { recruited: true }, do: [{ say: [T('rebel', '我們只是想討口飯吃……'), T('liubei', '跟我回平原吧。地，有你們種的。')] }] },
  ],
  report: {
    title: 'Scout Report · Beihai',
    lines: [
      { en: 'Guan Hai and his Yellow Turbans are all around the city of Beihai.', zh: '管亥和他的黃巾軍，把北海城團團圍住了。' },
      { en: 'Kong Rong is holding the city gate. If he falls, the city falls.', zh: '孔融正守著城門。他倒下，城就失守了。' },
      { en: 'Taishi Ci can hit a man from far away, even behind a tree.', zh: '太史慈能射中很遠的人，就算躲在樹後也一樣。' },
      { en: 'On turn four, riders will come up behind us from the west and the east.', zh: '第四回合，騎兵會從西邊和東邊繞到我們背後。' },
      { en: 'An old book is hidden under a pear tree inside the city.', zh: '一本古書藏在城裡的一棵梨樹下。' },
    ],
    glossary: {
      and: '和', his: '他的', are: '是；正在', all: '全部', around: '在……周圍', the: '這個；那個', city: '城市', of: '……的',
      is: '是；正在', holding: '守住', gate: '城門', if: '如果', he: '他', falls: '倒下；失守（fall 的第三人稱）',
      can: '能夠', hit: '射中；打中', a: '一個', man: '人', from: '從', far: '遠的', away: '離開；在遠處', even: '甚至；就算',
      behind: '在……後面', tree: '樹', on: '在……時', turn: '回合', four: '四', riders: '騎兵', will: '將會', come: '來',
      up: '向上；靠近', us: '我們', west: '西方', east: '東方', an: '一個', old: '古老的', book: '書', hidden: '藏起來的',
      under: '在……下面', pear: '梨子', inside: '在……裡面',
    },
    questions: [
      {
        q: '根據軍情，古書藏在哪裡？', options: ['城外的營寨裡', '城裡的梨樹下', '東邊的海邊', '管亥的帳篷裡'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了古書的位置！',
      },
      {
        q: '第四回合，騎兵會從哪裡出現？', options: ['城門裡面', '北邊的海上', '我們背後的西邊和東邊', '管亥的身邊'], answer: 2,
        reward: 'ambush', rewardText: '騎兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第七章 · 徐州之戰 ──────────────────────────────────────────────────────
// Cao Cao has come to avenge his father, and the people of Xuzhou run for the
// three gates of Tancheng across the river; his riders hunt them. We cannot
// beat his whole army: hold out until turn XUZHOU_HOLD, when Lü Bu's raid on
// Yanzhou calls him home, or rout both his vanguard generals (Xiahou Dun, Yu
// Jin) and he withdraws at once. Cao Cao himself waits in his camp with his
// war book beside him.
const XUZHOU_HOLD = 10;
const YUJIN_DUEL = 0.6;
export const XUZHOU = {
  id: 'xuzhou',
  chapter: '第七章',
  title: '徐州之戰',
  en: 'The Defence of Xuzhou',
  bg: 'xuzhou',
  map: [
    'mm.ccc.=.ccc.mm',
    'm..c...=...c..m',
    'h......=......h',
    '..v..f.=.f..v..',
    '.v..h..=..h..v.',
    '.......=.......',
    '~~_~~~~b~~~~_~~',
    '.......=.......',
    '..f..h.=.h..f..',
    '...f...=...f...',
    'WWWGWWWGWWWGWWW',
    '.v.v...=...v.v.',
  ],
  // The three gates of Tancheng.
  exits: [{ x: 3, y: 10 }, { x: 7, y: 10 }, { x: 11, y: 10 }],
  // Cao Cao's war book, in the tent beside his.
  treasure: { x: 4, y: 0, item: 'mengdeBook' },
  // Riders who sweep in on both flanks on turn 3.
  ambush: [{ x: 0, y: 3 }, { x: 14, y: 3 }, { x: 0, y: 5 }],
  guests: ['zhaoyun'],
  deploy: [
    // We came in over the bridge; the river and its two fords are our line.
    { id: 'liubei', x: 7, y: 8, lv: 20, minLv: 20 },
    { id: 'hero', x: 7, y: 9, lv: 20, minLv: 20 },
    { id: 'guanyu', x: 3, y: 7, lv: 21, minLv: 21 },
    { id: 'zhangfei', x: 8, y: 7, lv: 21, minLv: 21 },
    { id: 'jianyong', x: 6, y: 8, lv: 18, minLv: 18 },
    { id: 'zhaoyun', x: 11, y: 7, lv: 21 },
    // The villagers on the far bank, running for the city by themselves.
    { id: 'xzmin', x: 2, y: 5, lv: 14 },
    { id: 'xzmin', x: 5, y: 5, lv: 14 },
    { id: 'xzmin', x: 9, y: 5, lv: 14 },
    { id: 'xzmin', x: 12, y: 5, lv: 14 },
  ],
  allies: { xzmin: {} },
  enemies: [
    // Cao Cao in his camp, his guard at his side.
    { id: 'caocao_yz', x: 7, y: 0, lv: 23, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'cc_soldier', x: 6, y: 1, lv: 19, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'cc_soldier', x: 8, y: 1, lv: 19, ai: { type: 'guard', leash: 1, radius: 2 } },
    // The vanguard: Xiahou Dun's riders hunt the villagers; Yu Jin's foot follows in good order.
    { id: 'xiahoudun', x: 4, y: 1, lv: 20, tag: 'vanguard', ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'yujin', x: 10, y: 1, lv: 21, tag: 'vanguard', ai: { type: 'guard', leash: 6, radius: 3, wakeTurn: 4 } },
    { id: 'cc_rider', x: 3, y: 2, lv: 19, ai: { type: 'charge', wakeTurn: 2, prey: 'xzmin' } },
    { id: 'cc_rider', x: 11, y: 2, lv: 19, ai: { type: 'charge', wakeTurn: 2, prey: 'xzmin' } },
    { id: 'cc_soldier', x: 5, y: 2, lv: 19, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'cc_soldier', x: 9, y: 2, lv: 19, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'cc_archer', x: 3, y: 1, lv: 18, ai: { type: 'guard', leash: 5, radius: 4, wakeTurn: 3 } },
    { id: 'cc_archer', x: 11, y: 1, lv: 18, notEasy: true, ai: { type: 'guard', leash: 5, radius: 4, wakeTurn: 3 } },
    { id: 'cc_rider', x: 12, y: 1, lv: 19, notEasy: true, ai: { type: 'charge', wakeTurn: 3, prey: 'xzmin' } },
    { id: 'cc_rider', x: 13, y: 2, lv: 20, hardOnly: true, ai: { type: 'charge', wakeTurn: 2, prey: 'xzmin' } },
    { id: 'cc_archer', x: 2, y: 2, lv: 20, hardOnly: true, ai: { type: 'guard', leash: 5, radius: 4, wakeTurn: 3 } },
  ],
  win: { defeat: 'vanguard', text: '擊退曹軍先鋒，逼曹操退兵' },
  lose: ['liubei', 'hero'],
  turnLimit: 12,
  par: XUZHOU_HOLD,
  objectives: {
    win: `撐到第 ${XUZHOU_HOLD} 回合（曹操就會退兵），或擊退夏侯惇與于禁`,
    lose: '劉備或軍師撤退',
  },
  bonus: [
    { id: 'people', text: '徐州百姓無一傷亡', check: state => state.stats.civiliansDown === 0 },
    { id: 'yujin', text: '張飛在單挑中擊敗于禁', check: state => Boolean(state.flags.duel_yujin) },
    { id: 'zilong', text: '趙雲沒有撤退', check: state => !state.units.some(unit => unit.id === 'zhaoyun' && unit.out) },
    { id: 'treasure', text: '找到曹營帥帳旁的孟德新書', check: state => Boolean(state.treasure?.found) },
    { id: 'vanguard', text: '擊退夏侯惇與于禁', check: state => state.units.filter(unit => unit.tag === 'vanguard').every(unit => unit.out) },
  ],
  flags: state => ({
    people_safe: state.stats.civiliansDown === 0,
    yujin_duel: Boolean(state.flags.duel_yujin),
    beat_caocao: state.units.some(unit => unit.id === 'caocao_yz' && unit.out),
    vanguard_routed: state.units.filter(unit => unit.tag === 'vanguard').every(unit => unit.out),
  }),
  duels: [
    {
      hero: 'zhangfei', foe: 'yujin',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * YUJIN_DUEL,
      locked: `于禁：「軍令如山，陣不可亂！」（讓于禁兵力低於 ${Math.round(YUJIN_DUEL * 100)}% 後，張飛攻擊他就能單挑）`,
      intro: [
        T('zhangfei', '燕人張翼德在此！那個板著臉的，出來跟俺打一場！'),
        T('yujin', '曹軍于禁。張飛，你的名號，我在虎牢關前聽過。'),
        T('zhangfei', '聽過就好！看矛！'),
      ],
      win: [
        { who: 'narrator', text: '蛇矛像一陣狂風，一矛快過一矛——于禁守得滴水不漏，最後還是被一矛挑飛了頭盔，只好收兵後退。' },
        T('zhangfei', '哈哈！板著臉也沒用！'),
        T('yujin', '……撤！陣形不許亂！'),
      ],
      lose: [T('yujin', '有勇無謀，不過如此。'), T('zhangfei', '你說什麼？！再來！')],
    },
  ],
  retreatLines: {
    hero: [think('曹軍……太多了……'), T('liubei', '{zi}！快，扶{zi}退進城裡！')],
    caocao_yz: [T('caocao', '……劉玄德，你給我記住了。撤！'), { who: 'narrator', text: '曹操在親兵的簇擁下，退回了後方的大營。' }],
    xiahoudun: [T('xiahoudun', '可惡……夏侯惇今日認栽！'), { who: 'narrator', text: '夏侯惇撥轉馬頭，退回了曹營。' }],
    yujin: [T('yujin', '傳令，全軍有序後撤，不許亂！')],
    zhaoyun: [T('zhaoyun', '子龍……先退一步，稍後再戰！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……曹軍怎麼殺都殺不完！大哥，俺先退一步！')],
    jianyong: JIANYONG_OUT,
    xzmin: [T('villager', '救命啊——'), T('liubei', '可惡……！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '郯城外，曹軍的營帳連綿幾十里。全軍披著白袍，旗上寫著四個大字——「報讎雪恨」。' },
          T('caocao', '陶謙老賊，還我父親命來！傳令下去：徐州的城，一座也不許留！'),
          T('villager', '曹軍來了！快逃進城裡去！'),
          T('liubei', '百姓還在城外——雲長、翼德、子龍，護住他們！'),
          think('天書說：撐住，他的家裡很快就會起火。只要撐到那一天……'),
        ] },
        { tip: `百姓會自己過河、往郯城的三座城門逃；曹軍騎兵專挑百姓下手。河上只有一座橋和東西兩處淺灘，守住這三個渡口吧！撐到第 ${XUZHOU_HOLD} 回合就能獲勝；如果擊退夏侯惇和于禁，曹操也會提早退兵。曹操本人坐鎮北邊大營，不會輕易出來。` },
        { tip: '軍師已經升到 Lv20：天書上的「落雷」能劈中 2～4 格內的一名敵軍，緊貼在他身旁的敵人也會被波及——曹軍擠在一起的時候，就是落雷的好時機。' },
      ],
    },
    {
      id: 'ambush', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_rider', side: 'enemy', x: 0, y: 3, lv: 19, tag: 'ambush', ai: { type: 'charge', prey: 'xzmin' } },
          { id: 'cc_rider', side: 'enemy', x: 14, y: 3, lv: 19, tag: 'ambush', ai: { type: 'charge', prey: 'xzmin' } },
          { id: 'cc_soldier', side: 'enemy', x: 0, y: 5, lv: 19, tag: 'ambush', notEasy: true },
          { id: 'cc_rider', side: 'enemy', x: 14, y: 5, lv: 20, tag: 'ambush', hardOnly: true },
        ] },
        { say: [{ who: 'narrator', text: '東西兩翼塵土大起——曹軍的騎兵包抄過來了！' }, think('兩邊都有！得讓百姓快點過河！')] },
      ],
    },
    {
      id: 'letter', when: { turn: 5, phase: 'player' }, do: [
        { say: [
          { who: 'narrator', text: '劉備寫了一封信，派人冒死送進曹營，勸曹操以國家為重，暫且罷兵。' },
          T('caocao', '劉備是什麼人？也敢寫信來教訓我！來人，把送信的給我轟出去！'),
          T('liubei', '……看來，只能再撐一撐了。'),
        ] },
      ],
    },
    {
      id: 'second-wave', when: { turn: 6, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_soldier', side: 'enemy', x: 3, y: 0, lv: 19 },
          { id: 'cc_soldier', side: 'enemy', x: 11, y: 0, lv: 19, notEasy: true },
          { id: 'cc_rider', side: 'enemy', x: 5, y: 0, lv: 20, hardOnly: true },
        ] },
        { say: [T('caocao', '後隊壓上！今天之內，給我拿下郯城！'), think('還有援軍？！撐住……再撐幾個回合就好！')] },
      ],
    },
    {
      id: 'warm-wine', when: { enter: { rect: [3, 0, 11, 2], who: 'guanyu' } }, do: [
        { say: [
          T('caocao', '紅臉長鬚……是你。汜水關前，那杯酒還沒涼，你就提著華雄的頭回來了。'),
          T('guanyu', '曹將軍。今日關某是來護百姓的。'),
          T('caocao', '可惜啊可惜……這樣的人，為什麼不在我帳下？'),
        ] },
      ],
    },
    {
      id: 'old-friends', when: { adjacent: ['liubei', 'caocao_yz'] }, do: [
        { say: [
          T('caocao', '玄德。虎牢關前一起討董卓的時候，可沒想到會有今天。'),
          T('liubei', '孟德兄，殺你父親的是張闓，不是徐州的百姓。'),
          T('caocao', '……哼。'),
        ] },
      ],
    },
    { id: 'first-safe', when: { evacuated: true }, do: [{ say: [T('villager', '謝謝劉使君！謝謝各位將軍！'), T('liubei', '快進城，別回頭！')] }] },
    { id: 'xiahoudun-hurt', when: { hpBelow: ['xiahoudun', 0.5] }, do: [{ say: [T('xiahoudun', '哈！有意思！再來！')] }] },
    { id: 'xiahoudun-down', when: { defeated: 'xiahoudun' }, do: [{ say: [T('caocao', '元讓也退下來了？……劉備身邊，竟有這等人物。')] }] },
    { id: 'yujin-down', when: { defeated: 'yujin' }, do: [{ say: [T('caocao', '連文則的陣都被衝破了？')] }] },
    {
      id: 'caocao-down', when: { defeated: 'caocao_yz' }, do: [
        { say: [{ who: 'narrator', text: '曹軍見主公退走，軍心大亂，紛紛退回了大營。' }] },
        { win: '逼退曹操' },
      ],
    },
    {
      id: 'withdraw', when: { turn: XUZHOU_HOLD, phase: 'player' }, do: [
        { say: [
          T('ccscout', '報——！主公，大事不好！呂布偷襲兗州，已經佔了濮陽！'),
          T('caocao', '什麼？！兗州一失，我們就沒有家可回了！'),
          T('caocao', '……也罷。劉備寫信勸和，我就賣他一個人情。傳令，退兵！'),
          think('來了——天書說的那把火。呂布燒到曹操的家門口了。'),
        ] },
        { win: '曹操退兵' },
      ],
    },
  ],
  report: {
    title: 'Scout Report · Xuzhou',
    lines: [
      { en: 'Cao Cao has come to Xuzhou to take revenge for his father.', zh: '曹操來到徐州，要為他的父親報仇。' },
      { en: 'The people are running to the three gates of the city. Keep the riders away from them.', zh: '百姓正往城的三座城門跑。別讓騎兵靠近他們。' },
      { en: 'Hold on until turn ten. Then Cao Cao will have to go home.', zh: '撐到第十回合，曹操就不得不回家了。' },
      { en: 'On turn three, riders will come from the west and the east.', zh: '第三回合，騎兵會從西邊和東邊殺過來。' },
      { en: 'Cao Cao keeps his book of war in the tent next to his own.', zh: '曹操把他的兵書放在自己旁邊的那頂帳篷裡。' },
    ],
    glossary: {
      has: '已經', come: '來', to: '到；去', take: '拿；採取', revenge: '報仇', for: '為了', his: '他的', father: '父親',
      the: '這個；那個', people: '人們；百姓', are: '正在', running: '跑', three: '三', gates: '城門（複數）', of: '……的',
      city: '城市', keep: '保持；使……遠離', riders: '騎兵', away: '離開', from: '從', them: '他們', hold: '撐住',
      on: '繼續；在……時', until: '直到', turn: '回合', ten: '十', then: '然後；到那時', will: '將會', have: '必須',
      go: '去', home: '家', west: '西方', and: '和', east: '東方', keeps: '保存；放著', book: '書',
      war: '戰爭', in: '在……裡面', tent: '帳篷', next: '旁邊的', own: '自己的',
    },
    questions: [
      {
        q: '根據軍情，曹操的兵書放在哪裡？', options: ['郯城的城門裡', '他旁邊的那頂帳篷裡', '河邊的村子裡', '夏侯惇的馬上'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了兵書的位置！',
      },
      {
        q: '要撐到第幾回合，曹操才會回家？', options: ['第三回合', '第五回合', '第十回合', '第十二回合'], answer: 2,
        reward: 'ambush', rewardText: '天書標出了第三回合騎兵包抄的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第八章 · 盱眙之戰 ──────────────────────────────────────────────────────
// The edict from Xu sends Liu Bei against Yuan Shu, and Ji Ling has come over
// the Huai to meet him. Xun Zheng's vanguard is already on our bank; Ji Ling's
// halberdiers (trait 'brace') hold the pontoon bridge and both fords, and Ji
// Ling waits in his camp beyond. Zhang Fei is alone in Xuzhou, so win fast: a
// victory by turn XUYI_SWIFT brings Liu Bei and Guan Yu home two turns sooner.
export const XUYI_SWIFT = 8;
const JILING_RETREAT = 0.35;
const JILING_DUEL = 0.6;
export const XUYI = {
  id: 'xuyi',
  chapter: '第八章',
  title: '盱眙之戰',
  en: 'The Stand at Xuyi',
  bg: 'xuyi',
  map: [
    'mh.cc.ccc.cc.hm',
    'h..c...=...c..h',
    '.g..f..=..f..g.',
    '..g....=....g..',
    '~~_~~~~b~~~~_~~',
    '.......=......T',
    '.f..g..=..g..f.',
    'f....h.=.h....f',
    '..v....=....v..',
    '.h..f..=..f..h.',
    'v.....c=c.....v',
    'vv....c=c....vv',
  ],
  // The old willow on the east bank, where young Han Xin used to fish.
  treasure: { x: 14, y: 5, item: 'beishui' },
  // Riders who come over both fords on turn 4.
  ambush: [{ x: 0, y: 3 }, { x: 14, y: 3 }, { x: 1, y: 2 }],
  deploy: [
    { id: 'liubei', x: 7, y: 10, lv: 21, minLv: 21 },
    { id: 'hero', x: 7, y: 11, lv: 21, minLv: 21 },
    { id: 'guanyu', x: 8, y: 9, lv: 22, minLv: 22 },
    { id: 'jianyong', x: 6, y: 9, lv: 19, minLv: 19 },
    // Xuzhou's own garrison, marching with their new governor.
    { id: 'xz_soldier', x: 5, y: 10, lv: 19 },
    { id: 'xz_soldier', x: 9, y: 10, lv: 19 },
    { id: 'xz_archer', x: 6, y: 11, lv: 19 },
  ],
  allies: { xz_soldier: {}, xz_archer: {} },
  enemies: [
    // Xun Zheng's vanguard, over the river already and spoiling for a fight.
    { id: 'xunzheng', x: 7, y: 6, lv: 22, ai: { type: 'charge' } },
    { id: 'hn_rider', x: 5, y: 5, lv: 20, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'hn_rider', x: 9, y: 5, lv: 20, hardOnly: true, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'hn_soldier', x: 4, y: 6, lv: 20, ai: { type: 'hold', radius: 2, wakeTurn: 3 } },
    { id: 'hn_soldier', x: 10, y: 6, lv: 20, notEasy: true, ai: { type: 'hold', radius: 2, wakeTurn: 3 } },
    { id: 'hn_archer', x: 8, y: 5, lv: 20, ai: { type: 'hold', radius: 4 } },
    { id: 'hn_soldier', x: 6, y: 5, lv: 21, hardOnly: true, ai: { type: 'hold', radius: 3, wakeTurn: 2 } },
    // The halberd wall at the bridgehead and the fords, archers behind it.
    { id: 'hn_halberd', x: 7, y: 3, lv: 21, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'hn_halberd', x: 6, y: 3, lv: 21, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'hn_halberd', x: 8, y: 3, lv: 21, notEasy: true, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'hn_halberd', x: 2, y: 3, lv: 20, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'hn_halberd', x: 12, y: 3, lv: 20, hardOnly: true, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'hn_archer', x: 5, y: 2, lv: 20, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'hn_archer', x: 9, y: 2, lv: 20, notEasy: true, ai: { type: 'guard', leash: 2, radius: 4 } },
    // Ji Ling in his camp, his own halberdiers at his side.
    { id: 'jiling', x: 7, y: 1, lv: 24, ai: { type: 'guard', leash: 3, radius: 3, wakeTurn: 6 } },
    { id: 'hn_halberd', x: 6, y: 1, lv: 21, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'hn_halberd', x: 8, y: 1, lv: 21, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'hn_soldier', x: 3, y: 1, lv: 20, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'hn_soldier', x: 11, y: 1, lv: 20, notEasy: true, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'hn_archer', x: 7, y: 0, lv: 21, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 4 } },
  ],
  win: { defeat: 'jiling', text: '擊退紀靈' },
  lose: ['liubei', 'hero'],
  turnLimit: 16,
  par: 9,
  objectives: {
    win: `擊退紀靈（兵力打到 ${Math.round(JILING_RETREAT * 100)}% 以下，或讓關羽在單挑中擊敗他）`,
    lose: '劉備或軍師撤退／超過 16 回合',
  },
  bonus: [
    { id: 'swift', text: `${XUYI_SWIFT} 回合內獲勝（星夜回師：下一戰劉備、關羽提早兩回合趕回徐州）`, check: state => state.turn <= XUYI_SWIFT },
    { id: 'duel', text: '關羽在單挑中擊敗紀靈', check: state => Boolean(state.flags.duel_jiling) },
    { id: 'vanguard', text: '第 3 回合結束前擊退先鋒荀正', check: state => Boolean(state.flags.vanguard_broken) },
    { id: 'garrison', text: '徐州兵都沒有撤退', check: state => !state.units.some(unit => ['xz_soldier', 'xz_archer'].includes(unit.id) && unit.out) },
    { id: 'treasure', text: '找到淮河東岸老柳樹下的背水陣圖', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    xuyi_swift: state.turn <= XUYI_SWIFT,
    jiling_duel: Boolean(state.flags.duel_jiling),
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'xunzheng',
      intro: [
        T('xunzheng', '紅臉的！聽說你在汜水關斬了華雄？我荀正可不是華雄！'),
        T('guanyu', '……報上名來，關某刀下，不斬無名之將。'),
        T('xunzheng', '我剛剛報過了！'),
      ],
      win: [
        { who: 'narrator', text: '兩馬一錯，青龍刀寒光一閃——荀正連人帶槍，摔下馬來。' },
        T('guanyu', '（撫鬚）原來已經報過了。'),
        T('jiling', '荀正！……一合？！'),
      ],
      lose: [T('xunzheng', '哈哈！什麼汜水關，不過如此！'), T('guanyu', '……方才是關某大意了。')],
    },
    {
      hero: 'guanyu', foe: 'jiling',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * JILING_DUEL,
      locked: `紀靈：「我這口三尖兩刃刀，先砍翻你的兵，再來砍你！」（讓紀靈兵力低於 ${Math.round(JILING_DUEL * 100)}% 後，關羽攻擊他就能單挑）`,
      intro: [
        T('jiling', '關雲長！我家主公說，劉備是個賣草鞋的，也配當徐州牧？'),
        T('guanyu', '賣草鞋又如何？天子親封的徐州牧，豈容你們袁家說三道四。'),
        T('jiling', '好！今天就讓你見識見識，淮南第一大將的刀！'),
      ],
      win: [
        { who: 'narrator', text: '兩人大戰了三十回合。青龍偃月刀一記橫掃，把三尖兩刃刀震得脫手飛出，插在淮河的爛泥裡。' },
        T('jiling', '……好大的力氣！撤！撤回淮南！'),
        T('guanyu', '大哥，紀靈退了。'),
      ],
      lose: [T('jiling', '哈哈！汜水關的關雲長，也不過如此！'), T('guanyu', '……再來。')],
    },
  ],
  retreatLines: {
    hero: [think('箭……從河對岸射過來的……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    jiling: [T('jiling', '可惡……劉備這幫人，怎麼比傳聞還難纏！'), { who: 'narrator', text: '紀靈撥轉馬頭，退回了淮河南岸的大營。' }],
    xunzheng: [T('xunzheng', '紀將軍……救我……')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    jianyong: JIANYONG_OUT,
    xz_soldier: [T('xz_soldier', '頂不住了……')],
    xz_archer: [T('xz_soldier', '箭……射完了……')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '盱眙，淮河邊。袁術的上將紀靈，帶著十萬淮南大軍，搭起浮橋渡河而來。' },
          T('jiling', '劉備！你一個賣草鞋的，也敢跟我家主公爭徐州？'),
          T('xunzheng', '紀將軍，殺雞焉用牛刀！我荀正打頭陣，先拿下那個紅臉的！'),
          T('liubei', '雲長，敵將來了。'),
          T('guanyu', '大哥放心。'),
          think('演義裡，這一仗打成了僵局，兩軍隔著淮河對峙了一個多月……可是徐州等不了一個多月。'),
          think('翼德只答應我「少喝一點」。WINE……速戰速決！'),
        ] },
        { tip: `紀靈的「長戟兵」守著浮橋和兩處淺灘：特性「長戟拒馬」，騎兵打他們傷害 −35%，他們反擊騎兵傷害 +35%——讓劉備、簡雍和軍師去對付，關羽專打其他敵軍。荀正一開始就會衝過來，關羽攻擊他就能單挑！` },
        { tip: `把紀靈的兵力打到 ${Math.round(JILING_RETREAT * 100)}% 以下，他就會退兵。如果 ${XUYI_SWIFT} 回合內獲勝，下一戰劉備和關羽就能星夜趕回徐州，比原本早兩回合到！` },
      ],
    },
    {
      id: 'ambush', when: { turn: 4, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'hn_rider', side: 'enemy', x: 0, y: 3, lv: 20, tag: 'ambush' },
          { id: 'hn_rider', side: 'enemy', x: 14, y: 3, lv: 20, tag: 'ambush' },
          { id: 'hn_rider', side: 'enemy', x: 1, y: 2, lv: 21, tag: 'ambush', notEasy: true },
          { id: 'hn_rider', side: 'enemy', x: 13, y: 2, lv: 21, tag: 'ambush', hardOnly: true },
        ] },
        { say: [{ who: 'narrator', text: '淮南騎兵從上游和下游的淺灘涉水而來，想從兩翼包抄！' }, think('兩邊的淺灘！別讓他們繞到玄德公背後！')] },
      ],
    },
    {
      id: 'xunzheng-early', when: { defeated: 'xunzheng' }, if: state => state.turn <= 3, do: [{ flag: 'vanguard_broken' }],
    },
    {
      id: 'xunzheng-down', when: { defeated: 'xunzheng' }, do: [
        { say: [T('jiling', '荀正？！……好個關雲長。傳令，長戟兵守住浮橋，一個也別放過來！'), think('先鋒破了。接下來，是浮橋上的長戟陣。')] },
      ],
    },
    {
      id: 'jiling-out', when: { turn: 6, phase: 'player' }, do: [
        { say: [T('jiling', '一群廢物！都讓開，看我親自出馬！'), think('紀靈出營了——就是現在，一口氣打過去！')] },
      ],
    },
    {
      id: 'restless', when: { turn: 7, phase: 'player' }, do: [
        { say: [think('已經第七回合了……天快黑了。徐州那邊，翼德現在……在喝酒嗎？')] },
      ],
    },
    { id: 'jiling-hurt', when: { hpBelow: ['jiling', 0.75] }, do: [{ say: [T('jiling', '有兩下子……不過我淮南兵多的是！')] }] },
    {
      id: 'jiling-retreat', when: { hpBelow: ['jiling', JILING_RETREAT] }, do: [
        { say: [
          T('jiling', '不行……再打下去，十萬大軍都要折在這裡了！撤回南岸！'),
          { who: 'narrator', text: '紀靈拆了浮橋，退回淮河南岸的大營，再也不敢渡河。' },
        ] },
        { win: '紀靈退回南岸' },
      ],
    },
  ],
  report: {
    title: 'Scout Report · Xuyi',
    lines: [
      { en: 'Ji Ling has come across the Huai River with a big army from the south.', zh: '紀靈帶著一支大軍，從南方渡過淮河而來。' },
      { en: 'His halberd men hold the bridge. Horses should not run into them.', zh: '他的長戟兵守著橋。騎兵不該衝進他們的陣裡。' },
      { en: 'On turn four, riders will cross the river at the two shallow places.', zh: '第四回合，騎兵會從兩處淺灘渡河。' },
      { en: 'Long ago, young Han Xin fished under an old willow on the east bank.', zh: '很久以前，年輕的韓信在東岸的一棵老柳樹下釣魚。' },
      { en: 'Win fast. Zhang Fei is alone in Xuzhou.', zh: '速戰速決。張飛一個人留在徐州。' },
    ],
    glossary: {
      has: '已經', come: '來（過去分詞同形）', across: '越過', the: '這個；那個', river: '河', with: '帶著', a: '一個',
      big: '大的', army: '軍隊', from: '從', south: '南方', his: '他的', halberd: '戟', men: '人們（man 的複數）',
      hold: '守住', bridge: '橋', horses: '馬（複數）', should: '應該', not: '不', run: '跑', into: '進入',
      them: '他們', on: '在……時', turn: '回合', four: '四', riders: '騎兵', will: '將會', cross: '渡過', at: '在',
      two: '兩個', shallow: '淺的', places: '地方（複數）', long: '長久地', ago: '以前', young: '年輕的',
      fished: '釣魚（fish 的過去式）', under: '在……下面', an: '一個', old: '老的', willow: '柳樹', east: '東方的',
      bank: '河岸', win: '獲勝', fast: '快', is: '是', alone: '獨自', in: '在……裡',
    },
    questions: [
      {
        q: '根據軍情，韓信從前在哪裡釣魚？', options: ['浮橋的下面', '東岸的老柳樹下', '紀靈的大營裡', '西邊的淺灘'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了老柳樹的位置！',
      },
      {
        q: '第四回合，騎兵會從哪裡渡河？', options: ['浮橋', '兩處淺灘', '我軍的營寨', '盱眙城門'], answer: 1,
        reward: 'ambush', rewardText: '渡河騎兵的位置標出來了，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第八章 · 徐州夜戰 ──────────────────────────────────────────────────────
// The wine came after all. Zhang Fei got drunk and whipped Cao Bao, and Cao
// Bao has opened the north gate to his son-in-law Lü Bu at the fourth watch:
// Lü Bu is already inside with his bodyguard. Zhang Fei starts drunk (buff
// 'drunk'): 回春 sobers him. While the gate stands open, Lü Bu's men keep
// coming; one of ours ending a move on a winch beside it bars it again
// (scenario.bar), if the gateway is empty, and Lü Bu is shut in with us. Liu Bei's
// wives wait behind the east door of the residence: if either falls, Xuzhou is
// lost. Liu Bei and Guan Yu ride in on turn XIAPI_RELIEF, or XIAPI_SWIFT_RELIEF
// after a swift win at Xuyi. Drive Lü Bu off, or hold until dawn.
const XIAPI_RELIEF = 6;
const XIAPI_SWIFT_RELIEF = 4;
const XIAPI_DAWN = 10;
const LUBU_XZ_RETREAT = 0.4;
const swiftHome = state => Boolean(state.campaign?.xuyi_swift);
// Lü Bu gives up the city only once Liu Bei is back; until then he fights on.
const liubeiBack = state => state.units.some(unit => unit.id === 'liubei' && !unit.out);
const lubuInside = state => state.units.some(unit => unit.id === 'lubu_xz' && !unit.out && unit.y > 2);
const gateStillOpen = state => state.map.tiles[2][7] === 'gate';
const RELIEF = [
  { spawn: [{ id: 'liubei', side: 'player', x: 7, y: 11 }, { id: 'guanyu', side: 'player', x: 8, y: 11 }] },
  { say: [
    T('liubei', '翼德！{zi}！備回來了！'),
    T('guanyu', '三姓家奴，又是你。'),
    T('lubu', '劉備？！你不是在盱眙嗎？！'),
    think('玄德公和雲長到了！只要讓三兄弟一起圍住呂布……'),
  ] },
  { tip: '劉備和關羽趕到了！呂布有「無雙」：只要關羽、張飛都貼在呂布身邊，劉備攻擊他就能發動「三英戰呂布」。' },
];
const PEERLESS_TIP = '呂布有特性「無雙」：一個人打他只有一半傷害，要多人包夾。';
export const XIAPI = {
  id: 'xiapi',
  chapter: '第八章',
  title: '徐州夜戰',
  en: 'The Night Raid on Xuzhou',
  bg: 'xiapi',
  night: true,
  map: [
    'f..c...=...c..f',
    '.......=.......',
    'WWWWWWWGWWWWWWW',
    '.cc.v..=..v.cc.',
    '.c..v..=..v..c.',
    '....vv.=.vv....',
    '.......=.......',
    '.f..v..=.......',
    '....v..=..WWWWW',
    '.v.....=..Gvvvv',
    '.v..f..=..Wvvvv',
    '.......=..Wvvvv',
  ],
  // The north gate Cao Bao threw open, and the winches on either side of it.
  bar: { gate: { x: 7, y: 2 }, winches: [{ x: 6, y: 3 }, { x: 8, y: 3 }] },
  // Cao Bao's house by the north gate, where he hid Lü Bu's gift.
  treasure: { x: 10, y: 3, item: 'nightPearl' },
  // Where more of Lü Bu's men ride up outside the gate.
  ambush: [{ x: 7, y: 0 }, { x: 5, y: 0 }, { x: 9, y: 0 }],
  guests: ['chendeng'],
  deploy: [
    // The strategist and Jian Yong, in at the south gate after riding all night
    // and halfway up the main street.
    { id: 'hero', x: 7, y: 8, lv: 22, minLv: 22 },
    { id: 'jianyong', x: 8, y: 9, lv: 20, minLv: 20 },
    // Zhang Fei in his banquet hall, drunk, and Chen Deng beside him.
    { id: 'zhangfei', x: 5, y: 5, lv: 23, minLv: 23, buffs: [{ type: 'drunk', turns: 3 }] },
    { id: 'chendeng', x: 4, y: 5, lv: 22 },
    // The guard on the residence door, and Liu Bei's wives in the back rooms,
    // out of bowshot from the street.
    { id: 'xz_soldier', x: 10, y: 9, lv: 20 },
    { id: 'xz_archer', x: 12, y: 10, lv: 20 },
    { id: 'ganfuren', x: 13, y: 11 },
    { id: 'mifuren', x: 14, y: 11 },
  ],
  reserve: [{ id: 'liubei', lv: 22, minLv: 22 }, { id: 'guanyu', lv: 23, minLv: 23 }],
  allies: {
    xz_soldier: { type: 'guard', leash: 0, radius: 2 }, xz_archer: { type: 'guard', leash: 1, radius: 4 },
    ganfuren: { type: 'still' }, mifuren: { type: 'still' },
  },
  enemies: [
    // Cao Bao and his Danyang men hold the winches, so the gate stays open.
    { id: 'caobao', x: 6, y: 3, lv: 22, ai: { type: 'guard', leash: 0, radius: 2 } },
    { id: 'dy_soldier', x: 8, y: 3, lv: 20, ai: { type: 'guard', leash: 0, radius: 2 } },
    // The rest of the Danyang barracks turn out against us.
    { id: 'dy_soldier', x: 1, y: 3, lv: 20, ai: { type: 'charge', prey: 'zhangfei', wakeTurn: 2 } },
    { id: 'dy_soldier', x: 2, y: 3, lv: 20, hardOnly: true, ai: { type: 'charge', prey: 'zhangfei', wakeTurn: 2 } },
    { id: 'dy_archer', x: 1, y: 4, lv: 20, ai: { type: 'hold', radius: 4, wakeTurn: 2 } },
    { id: 'dy_soldier', x: 12, y: 3, lv: 20, ai: { type: 'charge', prey: 'ganfuren', wakeTurn: 2 } },
    { id: 'dy_archer', x: 13, y: 4, lv: 20, ai: { type: 'hold', radius: 4, wakeTurn: 2 } },
    { id: 'dy_soldier', x: 13, y: 3, lv: 21, hardOnly: true, ai: { type: 'charge', prey: 'ganfuren', wakeTurn: 2 } },
    // Lü Bu just inside the gate, looking for Zhang Fei; Gao Shun's foot and
    // the wolf riders still outside, forming up to follow him in.
    { id: 'lubu_xz', x: 7, y: 3, lv: 25, ai: { type: 'charge', prey: 'zhangfei', wakeTurn: 2 } },
    { id: 'gaoshun', x: 6, y: 1, lv: 24, ai: { type: 'charge', prey: 'ganfuren', wakeTurn: 2 } },
    { id: 'xianzhen', x: 8, y: 1, lv: 22, ai: { type: 'charge', prey: 'ganfuren', wakeTurn: 2 } },
    { id: 'xianzhen', x: 8, y: 0, lv: 22, hardOnly: true, ai: { type: 'charge', prey: 'ganfuren', wakeTurn: 3 } },
    { id: 'bz_rider', x: 3, y: 1, lv: 21, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'bz_rider', x: 11, y: 1, lv: 21, hardOnly: true, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'bz_rider', x: 12, y: 1, lv: 22, hardOnly: true, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'xianzhen', x: 5, y: 1, lv: 23, hardOnly: true, ai: { type: 'charge', prey: 'ganfuren', wakeTurn: 2 } },
  ],
  win: { defeat: 'lubu_xz', text: '擊退呂布，保住徐州' },
  lose: ['hero', 'liubei', 'ganfuren', 'mifuren'],
  turnLimit: 12,
  par: XIAPI_DAWN,
  objectives: {
    win: `擊退呂布（劉備回城後，把呂布兵力打到 ${Math.round(LUBU_XZ_RETREAT * 100)}% 以下，或「三英再戰呂布」獲勝），或撐到第 ${XIAPI_DAWN} 回合天亮`,
    lose: '軍師、劉備、甘夫人或糜夫人撤退',
  },
  bonus: [
    { id: 'gate', text: '關上北門，斷了呂布的後援', check: state => Boolean(state.stats.barred) },
    { id: 'sober', text: '用天書「回春」替張飛醒酒', check: state => Boolean(state.flags.sobered) },
    { id: 'trio', text: '三英再戰呂布：劉關張合力，在單挑中擊退呂布', check: state => Boolean(state.flags.duel_lubu_xz) },
    { id: 'zhangfei', text: '張飛沒有撤退', check: state => !state.units.some(unit => unit.id === 'zhangfei' && unit.out) },
    { id: 'treasure', text: '找到曹豹宅邸裡的夜明珠', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    gate_barred: Boolean(state.stats.barred),
    trapped_lubu: Boolean(state.flags.trapped_lubu),
    trio_xz: Boolean(state.flags.duel_lubu_xz),
    zhangfei_held: !state.units.some(unit => unit.id === 'zhangfei' && unit.out),
    sobered: Boolean(state.flags.sobered),
  }),
  duels: [
    {
      hero: 'liubei', foe: 'lubu_xz', title: '三英再戰呂布', foeLives: 5, party: ['guanyu', 'zhangfei'],
      requires: (state, foe) => besideLubu(state, foe, 'guanyu') && besideLubu(state, foe, 'zhangfei'),
      locked: '呂布：「虎牢關那一次，是我讓著你們！」（讓關羽、張飛都貼在呂布身邊，劉備才能發動「三英戰呂布」）',
      intro: [
        T('zhangfei', '三姓家奴！趁俺喝醉了來偷城，算什麼英雄！'),
        T('guanyu', '翼德，酒醒了就好。今夜，替你把面子討回來。'),
        T('liubei', '奉先，備收留你，你卻半夜來奪我的城——二位賢弟，上！'),
        T('lubu', '哈哈哈！又是你們三個！來啊——虎牢關的帳，今晚一起算！'),
      ],
      win: [
        { who: 'narrator', text: '火光裡，三匹馬又一次把赤兔馬圍在中間。蛇矛、青龍刀、雙股劍輪番殺到，呂布的方天畫戟越擋越慢——' },
        T('lubu', '……可惡！撤！'),
        { who: 'narrator', text: '呂布虛晃一戟，撥轉赤兔馬，殺開一條血路逃出了徐州。' },
      ],
      lose: [T('lubu', '哼！三個打一個，也還是差一點！'), T('liubei', '穩住……再來！')],
    },
  ],
  retreatLines: {
    hero: [think('天……天書……'), T('jianyong', '{zi}！撐住，我背你走！')],
    lubu_xz: [T('lubu', '……哼，今夜就到這裡！'), { who: 'narrator', text: '呂布撥轉赤兔馬，殺開一條血路逃出了徐州。' }],
    gaoshun: [T('gaoshun', '陷陣營……後撤。陣形不許亂。')],
    zhangliao: [T('zhangliao', '好身手……文遠先退一步。')],
    caobao: [T('caobao', '張飛……你這醉鬼……'), { who: 'narrator', text: '曹豹倒在城門邊，再也爬不起來。' }],
    zhangfei: [T('zhangfei', '可惡……酒……都是酒害的……'), T('chendeng', '翼德將軍！快退到後面去！')],
    chendeng: [T('chendeng', '元龍先退一步……翼德將軍，別再喝了！')],
    jianyong: JIANYONG_OUT,
    guanyu: [T('guanyu', '關某……慚愧。')],
    liubei: [T('liubei', '備……先退一步……'), T('zhangfei', '大哥！')],
    ganfuren: [T('ganfuren', '啊——！'), T('lubu', '劉備的家眷，我呂布收下了！')],
    mifuren: [T('mifuren', '放開我！'), T('lubu', '劉備的家眷，我呂布收下了！')],
    xz_soldier: [T('xz_soldier', '夫人……小的盡力了……')],
    xz_archer: [T('xz_soldier', '箭……射完了……')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '四更天，徐州城。北門大開，呂布已經帶著親兵衝進了城。' },
          T('caobao', '賢婿！張飛那醉鬼還在府裡睡覺！高順的兵馬上就進城了！'),
          T('lubu', '哈哈哈！劉備，你的徐州，我呂布收下了！'),
          T('chendeng', '翼德將軍！醒醒！呂布打進來了！'),
          T('zhangfei', '嗝……誰？誰敢在俺老張的地盤撒野……嗝……'),
          T('jianyong', '{zi}，你看——我們還是晚了一步！'),
          think('不……還沒晚！門開著，可是城還沒丟。只要把門關回去——'),
        ] },
        { tip: '張飛喝醉了（頭上有「醉」字）：攻擊 +10%，但防禦 −30%、移動 −1，三回合後才會醒。軍師對他施展「回春」，就能立刻替他醒酒！呂布第 2 回合衝進城，會先找張飛。' },
        { tip: '北門開著，高順和呂布的援兵會一波一波從門外湧進來。北門兩旁發光的「關門」處，有曹豹和丹陽兵守著——打倒他們，讓我軍在「關門」處結束行動（門洞裡不能有人），就能把北門關上，呂布也就被關在城裡了！' },
        { tip: '甘夫人、糜夫人躲在東邊府邸裡，只有一道門進得去。她們只要有一人倒下，徐州就失守了——守住那道門！' },
      ],
    },
    {
      id: 'intro-swift', when: { start: true }, if: swiftHome, do: [
        { tip: `盱眙速戰速決，劉備和關羽星夜回師：第 ${XIAPI_SWIFT_RELIEF} 回合就會從南門趕到！撐到天亮（第 ${XIAPI_DAWN} 回合），或擊退呂布，就能獲勝。` },
      ],
    },
    {
      id: 'intro-late', when: { start: true }, if: state => !swiftHome(state), do: [
        { tip: `劉備和關羽第 ${XIAPI_RELIEF} 回合會從南門趕到。撐到天亮（第 ${XIAPI_DAWN} 回合），或擊退呂布，就能獲勝。` },
      ],
    },
    {
      id: 'lubu-charge', when: { turn: 2, phase: 'enemy' }, do: [
        { say: [T('lubu', '張飛！虎牢關的帳，今晚跟你一個人算！'), think(`呂布動了！${PEERLESS_TIP}`)] },
      ],
    },
    {
      id: 'gaoshun-in', when: { turn: 2, phase: 'enemy' }, if: gateStillOpen, do: [{ say: [T('gaoshun', '陷陣營，進城。')] }],
    },
    {
      id: 'sober', when: { sobered: 'zhangfei' }, do: [
        { flag: 'sobered' },
        { say: [
          { who: 'narrator', text: '天書金光一閃，張飛像被兜頭澆了一桶冰水。' },
          T('zhangfei', '噗——！好冷！……軍師？呂布？！俺……俺怎麼睡著了？！'),
          T('hero', '翼德，醒了就好。呂布進城了——這一次，我們一起把他趕出去！'),
          T('zhangfei', '三姓家奴！敢趁俺喝酒來偷城！看俺不戳他十八個窟窿！'),
        ] },
      ],
    },
    {
      id: 'awake', when: { turn: 4, phase: 'player' }, if: state => !state.flags.sobered && state.units.some(unit => unit.id === 'zhangfei' && !unit.out), do: [
        { say: [T('zhangfei', '嗝……頭好痛……呂布？！可惡，俺醒了！'), T('chendeng', '翼德將軍，總算醒了！')] },
      ],
    },
    {
      id: 'barred-trap', when: { barred: true }, if: lubuInside, do: [
        { flag: 'trapped_lubu' },
        { say: [
          { who: 'narrator', text: '絞盤嘎嘎轉動，沉重的北門轟然關上——呂布和他的人馬，被關在了城裡。' },
          T('lubu', '什麼？！門……誰把門關上了？！'),
          T('chengong', '（城外）主公！城門關了，後隊進不去！'),
          T('jianyong', '這叫什麼來著？{zi}，你們家鄉的說法？'),
          T('hero', '關門打狗。'),
        ] },
      ],
    },
    {
      id: 'barred', when: { barred: true }, if: state => !lubuInside(state), do: [
        { say: [
          { who: 'narrator', text: '絞盤嘎嘎轉動，沉重的北門轟然關上。' },
          T('chengong', '（城外）城門關了？……主公，看來城裡有高人。'),
          think('門關上了！城外的援兵進不來了！'),
        ] },
      ],
    },
    {
      id: 'zhangliao', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'zhangliao', side: 'enemy', x: 7, y: 0, lv: 24, ai: { type: 'charge' } },
          { id: 'bz_rider', side: 'enemy', x: 5, y: 0, lv: 21, ai: { type: 'charge' } },
          { id: 'bz_rider', side: 'enemy', x: 9, y: 0, lv: 21, notEasy: true, ai: { type: 'charge' } },
        ] },
      ],
    },
    {
      id: 'zhangliao-open', when: { turn: 3, phase: 'enemy' }, if: gateStillOpen, do: [
        { say: [T('zhangliao', '文遠的狼騎到了！主公，我們從門洞殺進去！'), think('張遼……演義裡的五子良將。援兵越來越多了！')] },
      ],
    },
    {
      id: 'zhangliao-shut', when: { turn: 3, phase: 'enemy' }, if: state => !gateStillOpen(state), do: [
        { say: [T('zhangliao', '城門……關了？……陳宮先生，看來今夜進不去了。'), T('chengong', '（城外）文遠，在門外等著，見機行事。')] },
      ],
    },
    {
      id: 'wave-5', when: { turn: 5, phase: 'enemy' }, if: gateStillOpen, do: [
        { spawn: [
          { id: 'xianzhen', side: 'enemy', x: 7, y: 0, lv: 22, ai: { type: 'charge', prey: 'ganfuren' } },
          { id: 'bz_rider', side: 'enemy', x: 6, y: 0, lv: 21, ai: { type: 'charge' } },
          { id: 'bz_rider', side: 'enemy', x: 8, y: 0, lv: 22, hardOnly: true, ai: { type: 'charge' } },
        ] },
        { say: [T('chengong', '（城外）後隊跟上！趁天還沒亮，拿下徐州！'), think('又一批……一定要把門關上！')] },
      ],
    },
    {
      id: 'wave-7', when: { turn: 7, phase: 'enemy' }, if: gateStillOpen, do: [
        { spawn: [
          { id: 'bz_rider', side: 'enemy', x: 7, y: 0, lv: 22, ai: { type: 'charge' } },
          { id: 'bz_rider', side: 'enemy', x: 5, y: 0, lv: 22, notEasy: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '城外又湧來一隊并州狼騎。' }] },
      ],
    },
    {
      id: 'relief-early', when: { turn: XIAPI_SWIFT_RELIEF, phase: 'player' }, if: swiftHome, do: [
        { say: [{ who: 'narrator', text: '南門外馬蹄聲急——盱眙一戰速勝的劉備和關羽，星夜趕回來了！' }] },
        ...RELIEF,
      ],
    },
    {
      id: 'relief', when: { turn: XIAPI_RELIEF, phase: 'player' }, if: state => !state.fired.includes('relief-early'), do: [
        { say: [{ who: 'narrator', text: '南門外馬蹄聲急——劉備和關羽從盱眙趕回來了！' }] },
        ...RELIEF,
      ],
    },
    {
      id: 'wenyuan', when: { adjacent: ['guanyu', 'zhangliao'] }, do: [
        { say: [
          T('zhangliao', '你就是關雲長？汜水關前溫酒斬華雄的那一位。'),
          T('guanyu', '正是關某。閣下槍法沉穩，不像是趁夜偷城的人。'),
          T('zhangliao', '……各為其主罷了。雲長，請。'),
        ] },
      ],
    },
    {
      id: 'caobao-down', when: { defeated: 'caobao' }, do: [
        { say: [T('danyang', '曹將軍倒了！'), T('zhangfei', '哼！就是你這傢伙開的門？俺打你那幾鞭，打得還太輕了！')] },
      ],
    },
    {
      id: 'family-hurt', when: { hpBelow: ['ganfuren', 0.6] }, do: [
        { say: [T('ganfuren', '玄德……'), think('甘夫人有危險！府邸的門一定要守住！')] },
      ],
    },
    {
      id: 'family-hurt-mi', when: { hpBelow: ['mifuren', 0.6] }, do: [
        { say: [T('mifuren', '哥哥（糜竺）說過，玄德公一定會回來的……'), think('糜夫人有危險！')] },
      ],
    },
    { id: 'lubu-hurt', when: { hpBelow: ['lubu_xz', 0.75] }, do: [{ say: [T('lubu', '有意思……張飛醒了，倒有幾分虎牢關的樣子！')] }] },
    {
      id: 'lubu-stubborn', when: { hpBelow: ['lubu_xz', LUBU_XZ_RETREAT] }, if: state => !liubeiBack(state), do: [
        { say: [
          T('lubu', '哈哈哈！痛快！劉備不在，誰能把我呂布趕出這座城？'),
          T('chendeng', '只憑我們幾個，趕不走他……一定要撐到主公回來！'),
        ] },
      ],
    },
    {
      id: 'lubu-retreat', when: { hpBelow: ['lubu_xz', LUBU_XZ_RETREAT] }, if: liubeiBack, do: [
        { say: [
          T('lubu', '……可惡！陳宮，你不是說今夜十拿九穩嗎！'),
          { who: 'narrator', text: '呂布撥轉赤兔馬，帶著殘兵殺開一條血路，逃出了徐州。' },
        ] },
        { win: '呂布逃出徐州' },
      ],
    },
    {
      id: 'dawn', when: { turn: XIAPI_DAWN, phase: 'player' }, do: [
        { say: [
          { who: 'narrator', text: '東方發白。徐州城的百姓全醒了，家家戶戶點起火把，提著棍棒湧上街頭。' },
          T('chengong', '（城外）天亮了，城沒拿下……主公，再拖下去，劉備的大軍就全回來了。撤吧！'),
          T('lubu', '……哼！撤！'),
        ] },
        { win: '天亮了，呂布退兵' },
      ],
    },
  ],
  report: {
    title: 'Scout Report · Xuzhou by Night',
    lines: [
      { en: 'Cao Bao has opened the north gate, and Lu Bu is riding in.', zh: '曹豹打開了北門，呂布正騎馬衝進來。' },
      { en: 'Zhang Fei drank too much wine. A Heal from the Skybook can wake him up.', zh: '張飛喝了太多酒。天書的「回春」能讓他清醒過來。' },
      { en: 'Close the gate, and no more of Lu Bu\'s men can come in.', zh: '把城門關上，呂布就再也沒有人馬能進來。' },
      { en: 'Liu Bei\'s two wives are in the house behind the east door. Keep that door.', zh: '劉備的兩位夫人在東邊那道門後面的宅子裡。守住那道門。' },
      { en: 'Cao Bao hid a shining pearl in his house near the gate.', zh: '曹豹把一顆會發光的珍珠，藏在城門附近他的宅子裡。' },
    ],
    glossary: {
      has: '已經', opened: '打開（open 的過去分詞）', the: '這個；那個', north: '北方的', gate: '城門', and: '而且；和',
      is: '是；正在', riding: '騎馬', in: '進來；在……裡', drank: '喝（drink 的過去式）', too: '太', much: '多的',
      wine: '酒', a: '一個', heal: '回春（治療）', from: '從', skybook: '天書', can: '能夠', wake: '叫醒', him: '他',
      up: '（完全）起來', close: '關上', no: '沒有', more: '更多的', of: '……的', men: '人們（man 的複數）', come: '來',
      two: '兩個', wives: '妻子（wife 的複數）', are: '是；在', house: '房子', behind: '在……後面', east: '東邊的',
      door: '門', keep: '守住', that: '那個', hid: '藏（hide 的過去式）', shining: '發光的', pearl: '珍珠', his: '他的',
      near: '在……附近',
    },
    questions: [
      {
        q: '根據軍情，夜明珠藏在哪裡？', options: ['南門的城樓上', '曹豹在城門附近的宅子裡', '張飛的酒罈裡', '劉備夫人的房裡'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了曹豹宅邸的位置！',
      },
      {
        q: '怎樣才能讓呂布的人馬不再進城？', options: ['把張飛灌醉', '打開南門', '把北門關上', '躲進府邸'], answer: 2,
        reward: 'ambush', rewardText: '天書標出了城外援兵湧來的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第九章 · 彭城馳援 ──────────────────────────────────────────────────────
// Lü Bu has turned on Liu Bei again, and Cao Cao sends Xiahou Dun to help.
// Gao Shun's breakers hold the camp north of Pengcheng. Xiahou Dun (an ally)
// charges straight at Gao Shun, careless of his own men, and Cao Xing waits
// in the west woods to shoot him in the eye on turn PENGCHENG_ARROW unless
// we beat Cao Xing first (step 'shot'). Zhang Liao rides in on turn 3: Guan
// Yu beside him talks him out of the fight (step 'withdraw'). Wear Gao Shun
// down, or beat him in Zhang Fei's duel, to win.
export const PENGCHENG_ARROW = 4;
const GAOSHUN_RETREAT = 0.4;
const GAOSHUN_DUEL = 0.6;
const standing = (state, id) => state.units.some(unit => unit.id === id && !unit.out);
const arrowWaiting = state => standing(state, 'caoxing') && standing(state, 'xiahoudun');
export const PENGCHENG = {
  id: 'pengcheng',
  chapter: '第九章',
  title: '彭城馳援',
  en: 'To the Aid of Pengcheng',
  bg: 'pengcheng',
  map: [
    'mm.c..ccc..c.mm',
    'm.....c=c.....m',
    'ff.....=.....f.',
    'fff.g..=..g....',
    'ff.....=.......',
    'f..h...=...h...',
    '.......=.....hh',
    '..v....=....h..',
    '.......=.......',
    '.v..f..=..f..v.',
    'v.....c=c.....v',
    'vv....c=c....vv',
  ],
  // Xiang Yu's riding terrace (戲馬臺) on the hill east of the road.
  treasure: { x: 14, y: 6, item: 'wuzhuiWhip' },
  // Where Zhang Liao's riders come in on turn 3.
  ambush: [{ x: 13, y: 1 }, { x: 12, y: 1 }, { x: 13, y: 2 }],
  deploy: [
    { id: 'liubei', x: 9, y: 10, lv: 23, minLv: 23 },
    { id: 'hero', x: 9, y: 11, lv: 23, minLv: 23 },
    { id: 'guanyu', x: 10, y: 9, lv: 24, minLv: 24 },
    { id: 'zhangfei', x: 8, y: 9, lv: 24, minLv: 24 },
    { id: 'jianyong', x: 10, y: 11, lv: 21, minLv: 21 },
    // Xiahou Dun and the men Cao Cao sent with him, on the west road.
    { id: 'xiahoudun', x: 3, y: 8, lv: 23 },
    { id: 'cc_soldier', x: 2, y: 9, lv: 21 },
    { id: 'cc_soldier', x: 4, y: 9, lv: 21 },
    { id: 'cc_archer', x: 3, y: 10, lv: 21 },
  ],
  // Xiahou Dun charges Gao Shun whatever it costs him.
  allies: { xiahoudun: { type: 'charge', prey: 'gaoshun', keep: 0.15, fallBack: 0.2 }, cc_soldier: {}, cc_archer: {} },
  enemies: [
    // Gao Shun's camp: the breakers never leave their lines until he does.
    { id: 'gaoshun', x: 7, y: 0, lv: 24, ai: { type: 'guard', leash: 2, radius: 3, wakeTurn: 6 } },
    { id: 'xianzhen', x: 6, y: 1, lv: 22, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'xianzhen', x: 8, y: 1, lv: 22, notEasy: true, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'xianzhen', x: 7, y: 1, lv: 23, hardOnly: true, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'bz_archer', x: 5, y: 2, lv: 21, ai: { type: 'hold', radius: 4 } },
    { id: 'bz_archer', x: 9, y: 2, lv: 21, notEasy: true, ai: { type: 'hold', radius: 4 } },
    // The front line, already marching on us.
    { id: 'xianzhen', x: 7, y: 4, lv: 21, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'bz_rider', x: 3, y: 4, lv: 21, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'bz_rider', x: 11, y: 4, lv: 21, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'xianzhen', x: 9, y: 4, lv: 21, notEasy: true, ai: { type: 'charge', wakeTurn: 3 } },
    { id: 'bz_rider', x: 10, y: 3, lv: 22, hardOnly: true, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'bz_archer', x: 12, y: 5, lv: 21, hardOnly: true, ai: { type: 'hold', radius: 3 } },
    // Cao Xing in the west woods, his bow on Xiahou Dun.
    { id: 'caoxing', x: 1, y: 3, lv: 23, ai: { type: 'guard', leash: 0, radius: 2 } },
  ],
  win: { defeat: 'gaoshun', text: '擊退高順' },
  lose: ['liubei', 'hero'],
  turnLimit: 15,
  par: 9,
  objectives: {
    win: `擊退高順（兵力打到 ${Math.round(GAOSHUN_RETREAT * 100)}% 以下，或讓張飛在單挑中擊敗他）`,
    lose: '劉備或軍師撤退／超過 15 回合',
  },
  bonus: [
    { id: 'eye', text: '在曹性放冷箭之前擊退他，保住夏侯惇的眼睛', check: state => Boolean(state.flags.eye_saved) },
    { id: 'wenyuan', text: '讓關羽走到張遼身邊說服他收兵', check: state => Boolean(state.flags.wenyuan) },
    { id: 'duel', text: '張飛在單挑中擊敗高順', check: state => Boolean(state.flags.duel_gaoshun) },
    { id: 'xiahou', text: '夏侯惇沒有撤退', check: state => !state.units.some(unit => unit.id === 'xiahoudun' && unit.out) },
    { id: 'treasure', text: '找到戲馬臺上的烏騅鞭', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    xiahou_eye: Boolean(state.flags.eye_saved),
    wenyuan: Boolean(state.flags.wenyuan),
  }),
  duels: [
    {
      hero: 'zhangfei', foe: 'gaoshun',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * GAOSHUN_DUEL,
      locked: `高順：「……」（他一句話也不說。讓高順兵力低於 ${Math.round(GAOSHUN_DUEL * 100)}% 後，張飛攻擊他就能單挑）`,
      intro: [
        T('zhangfei', '喂！那個不說話的！徐州那一夜，你的陷陣營差點衝進大哥的家！'),
        T('gaoshun', '……'),
        T('zhangfei', '說話啊！'),
        T('gaoshun', '……來。'),
      ],
      win: [
        { who: 'narrator', text: '蛇矛一抖，連刺三槍。高順擋下兩槍，第三槍挑飛了他的頭盔。' },
        T('gaoshun', '……好槍。'),
        T('zhangfei', '哈！總算多說了兩個字！'),
      ],
      lose: [T('gaoshun', '……'), T('zhangfei', '可惡！這傢伙連贏了都不吭一聲！')],
    },
  ],
  retreatLines: {
    hero: [think('箭……箭是從哪裡來的……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    liubei: [T('liubei', '備……先退一步……'), T('guanyu', '大哥！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……這陷陣營是鐵打的嗎？！')],
    jianyong: JIANYONG_OUT,
    xiahoudun: [T('xiahoudun', '可惡……高順這傢伙，比傳聞還硬！'), { who: 'narrator', text: '夏侯惇被親兵架著，退出了戰場。' }],
    caoxing: [T('caoxing', '被發現了……撤！'), { who: 'narrator', text: '曹性丟下弓，鑽進樹林深處不見了。' }],
    gaoshun: [T('gaoshun', '陷陣營……退。陣形不許亂。')],
    zhangliao: [T('zhangliao', '好身手……文遠先退一步。')],
    cc_soldier: [T('cc_soldier', '夏侯將軍，小的頂不住了……')],
    cc_archer: [T('cc_soldier', '箭……射完了……')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '彭城外。呂布又翻臉了——他派高順攻打劉備，曹操派夏侯惇帶兵來救。' },
          T('xiahoudun', '劉玄德！我家主公說了：呂布那廝，交給我夏侯惇！'),
          T('liubei', '多謝元讓將軍遠道而來。'),
          T('gaoshun', '……陷陣營，列陣。'),
          think('夏侯惇……演義裡就是這一仗：曹性躲在暗處放冷箭，射中了他的左眼。'),
          think('天書上的那一句：An arrow is looking for his eye. ……先找到那個弓手！'),
        ] },
        { tip: `西邊樹林裡躲著呂布的神射手曹性。第 ${PENGCHENG_ARROW} 回合敵軍行動時，他會對夏侯惇放冷箭！在那之前擊退曹性，就能保住夏侯惇的眼睛。曹性是弓兵，貼在他身邊打，他無法反擊。` },
        { tip: `夏侯惇是友軍，會自己行動，一心只想去打高順。把高順的兵力打到 ${Math.round(GAOSHUN_RETREAT * 100)}% 以下就能獲勝；高順兵力低於 ${Math.round(GAOSHUN_DUEL * 100)}% 時，張飛攻擊他就能單挑。` },
      ],
    },
    {
      id: 'arrow-warning', when: { turn: PENGCHENG_ARROW - 1, phase: 'player' }, if: arrowWaiting, do: [
        { say: [think('曹性還在樹林裡……再過一回合，那支箭就要射出來了！')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'zhangliao', side: 'enemy', x: 13, y: 1, lv: 24, ai: { type: 'charge' } },
          { id: 'bz_rider', side: 'enemy', x: 12, y: 1, lv: 21, tag: 'liaoqi', ai: { type: 'charge' } },
          { id: 'bz_rider', side: 'enemy', x: 13, y: 2, lv: 21, tag: 'liaoqi', hardOnly: true, ai: { type: 'charge' } },
        ] },
        { say: [
          T('zhangliao', '張遼在此！高順，我來助你！'),
          think('張遼……徐州那一夜，他和雲長交過手，彼此都很敬重對方。讓雲長去跟他說說話？'),
        ] },
        { tip: '張遼到了！讓關羽走到張遼身邊，兩人說上幾句話，張遼就會帶著他的騎兵收兵離開。' },
      ],
    },
    {
      id: 'eye-saved', when: { defeated: 'caoxing' }, if: state => !state.fired.includes('cold-arrow') && standing(state, 'xiahoudun'), do: [
        { flag: 'eye_saved' },
        { say: [
          T('xiahoudun', '樹林裡還藏著一個放冷箭的？好險！'),
          T('xiahoudun', '……{zi}，這份情，我夏侯惇記下了。'),
          think('眼睛保住了。歷史……又改了一點點。'),
        ] },
      ],
    },
    {
      id: 'cold-arrow', when: { turn: PENGCHENG_ARROW, phase: 'enemy' }, if: arrowWaiting, do: [
        { say: [{ who: 'narrator', text: '嗖——！樹林裡飛出一支冷箭。' }, T('caoxing', '著！')] },
        { shot: { by: 'caoxing', at: 'xiahoudun', share: 0.35 } },
        { say: [
          { who: 'narrator', text: '箭正中夏侯惇的左眼！' },
          T('xiahoudun', '（一把拔出箭）父精母血，不可棄也！'),
          { who: 'narrator', text: '夏侯惇撕下戰袍纏住傷眼，挺槍直取樹林裡的曹性。' },
          think('……還是沒能攔住那支箭。'),
        ] },
        { buff: { who: 'xiahoudun', type: 'rally', amount: 0.3, turns: 99 } },
        { order: { who: 'xiahoudun', ai: { prey: 'caoxing' } } },
      ],
    },
    {
      id: 'caoxing-down', when: { defeated: 'caoxing' }, if: state => state.fired.includes('cold-arrow'), do: [
        { say: [T('xiahoudun', '一箭之仇，報了！'), { who: 'narrator', text: '夏侯惇重新轉過馬頭，衝向高順的大營。' }] },
        { order: { who: 'xiahoudun', ai: { prey: 'gaoshun' } } },
      ],
    },
    {
      id: 'wenyuan', when: { adjacent: ['guanyu', 'zhangliao'] }, do: [
        { say: [
          T('guanyu', '文遠。'),
          T('zhangliao', '關雲長。徐州那一夜，我們交過手。'),
          T('guanyu', '那一夜各為其主。可呂布才在轅門射戟、說好不再與劉使君為敵，轉眼又反悔——這樣的主公，值得文遠為他拚命嗎？'),
          T('zhangliao', '……'),
          T('zhangliao', '雲長這番話，張遼記住了。今天這一仗，我不打了。'),
        ] },
        { withdraw: 'zhangliao' },
        { withdraw: 'liaoqi' },
        { flag: 'wenyuan' },
        { say: [{ who: 'narrator', text: '張遼收攏人馬，退出了戰場。' }, think('不用一兵一卒……雲長的一句話，比青龍刀還重。')] },
      ],
    },
    {
      id: 'gaoshun-out', when: { turn: 6, phase: 'player' }, do: [
        { say: [T('gaoshun', '……陷陣營，出營。'), think('高順出營了。他的兵進退都整整齊齊，一點破綻也沒有……')] },
      ],
    },
    {
      id: 'gaoshun-hurt', when: { hpBelow: ['gaoshun', 0.75] }, do: [
        { say: [T('gaoshun', '……'), T('zhangfei', '這傢伙怎麼一句話都不說？')] },
      ],
    },
    {
      id: 'gaoshun-retreat', when: { hpBelow: ['gaoshun', GAOSHUN_RETREAT] }, do: [
        { say: [
          T('gaoshun', '陷陣營……退。陣形不許亂。'),
          { who: 'narrator', text: '高順的陷陣營整整齊齊地退回小沛，連一面旗都沒丟。' },
        ] },
        { win: '高順退兵' },
      ],
    },
  ],
  report: {
    title: 'Scout Report · Pengcheng',
    lines: [
      { en: 'Gao Shun waits in his camp in the north. His men never run.', zh: '高順在北邊的營寨裡等著。他的兵從來不逃跑。' },
      { en: 'Xiahou Dun will ride straight at him.', zh: '夏侯惇會直接騎馬衝向他。' },
      { en: 'An archer hides in the west woods. On turn four, he will shoot.', zh: '一名弓手躲在西邊的樹林裡。第四回合，他會放箭。' },
      { en: 'On turn three, Zhang Liao will come from the east.', zh: '第三回合，張遼會從東邊趕來。' },
      { en: 'Long ago, Xiang Yu rode his black horse on the high terrace in the east.', zh: '很久以前，項羽在東邊的高臺上騎著他的黑馬。' },
    ],
    glossary: {
      waits: '等待', in: '在……裡', his: '他的', camp: '營寨', the: '這個；那個', north: '北方', men: '人們（man 的複數）',
      never: '從不', run: '跑；逃跑', will: '將會', ride: '騎（馬）', straight: '直直地', at: '向；在', him: '他',
      an: '一個', archer: '弓手', hides: '躲藏', west: '西邊的', woods: '樹林', on: '在……時；在……上面', turn: '回合',
      four: '四', he: '他', shoot: '射箭', three: '三', come: '來', from: '從', east: '東方', long: '長久地', ago: '以前',
      rode: '騎（ride 的過去式）', black: '黑色的', horse: '馬', high: '高的', terrace: '高臺',
    },
    questions: [
      {
        q: '根據軍情，項羽曾經在哪裡騎著他的黑馬？', options: ['北邊的營寨裡', '東邊的高臺上', '西邊的樹林裡', '南邊的村子裡'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了戲馬臺的位置！',
      },
      {
        q: '第三回合，誰會從東邊趕來？', options: ['夏侯惇', '張遼', '曹操', '呂布'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了張遼趕到的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第九章 · 水淹小沛 ──────────────────────────────────────────────────────
// Lü Bu is shut up in Xiaopei, and Guo Jia's plan is to flood the city
// (scenario.flood): one of ours ending a move on the dike in the north-west
// breaks it, or Cao Cao has it broken on turn PEI_FLOOD_ORDER. The water
// rises a level each turn after; whoever stands in it is soaked, and the
// townsfolk are swept away, so first let them out through the east and west
// gates. Lü Bu's men leave the townsfolk alone. Three of his officers can be
// talked over (scenario.turncoats): Hou Cheng at once, who leads off the Red
// Hare (Lü Bu fights on foot, and in the water without his Peerless); Song
// Xian and Wei Xu at the gates once Hou Cheng has gone over or the water
// stands at level 2. Bring Lü Bu below PEI_CAPTURE of his troops to take
// him alive, or below half with Song Xian and Wei Xu both on our side.
export const PEI_FLOOD_ORDER = 7;
const PEI_CAPTURE = 0.3;
const PEI_BIND = 0.5;
const ZHANGLIAO_DUEL = 0.6;
const PEI_FOLK = 4;
const turned = (state, id) => (state.stats.turned || []).includes(id);
const gatesWilling = state => turned(state, 'houcheng') || (state.flood?.level || 0) >= 2;
const lubuWeak = (state, share) => state.units.some(unit => unit.id === 'lubu_xp' && !unit.out && unit.hp < unit.stats.maxHp * share);
const bothGuards = state => turned(state, 'songxian') && turned(state, 'weixu');
const folkInside = state => state.units.some(unit => unit.id === 'xzmin' && !unit.out);
const BOUND = [
  { flag: 'bound' },
  { say: [
    T('songxian', '溫侯，得罪了！'),
    T('weixu', '這都是為了小沛城裡的百姓！'),
    { who: 'narrator', text: '宋憲、魏續趁呂布疲憊，一擁而上，用繩子把他捆了個結結實實。' },
    T('lubu', '你們……！我待你們不薄啊！'),
    T('weixu', '一罈酒打五十鞭，叫做不薄？'),
  ] },
  { win: '生擒呂布' },
];
export const XIAOPEI_FLOOD = {
  id: 'xiaopeiflood',
  chapter: '第九章',
  title: '水淹小沛',
  en: 'The Flooding of Xiaopei',
  bg: 'flood',
  map: [
    '~~~~~~~~~~~~~~~',
    'hD...f...f...hh',
    '..WWWWWWWWWWW..',
    '..Wv.......vW..',
    '..W..v...v..W..',
    '..G....c....G..',
    '..W.v.....v.W..',
    '..Wv..c.c..vW..',
    '..WWWWWGWWWWW..',
    '.c.....=.....c.',
    '.f..~~~b~~~.f..',
    '..f....=....h..',
  ],
  // The dike on the Si River, and the level of water that drowns each tile.
  flood: {
    dam: [{ x: 1, y: 1 }],
    max: 3,
    height: [
      '...............',
      '..11111111111..',
      '11...........33',
      '11.111111111.33',
      '11.111111111.33',
      '22.222232222.33',
      '22.222222222.33',
      '22.333333333.33',
      '33...........33',
      '333333333333333',
      '...............',
      '...............',
    ],
  },
  spareCivilians: true,
  // The west, east and south gates of Xiaopei.
  exits: [{ x: 2, y: 5 }, { x: 12, y: 5 }, { x: 7, y: 8 }],
  // The Song of the Wind terrace on the river bank, where Liu Bang sang in his home town.
  treasure: { x: 14, y: 1, item: 'dafengZhu' },
  // Where Chen Gong's riders come to hold the dike on turn 4.
  ambush: [{ x: 3, y: 1 }, { x: 6, y: 1 }, { x: 8, y: 1 }],
  deploy: [
    { id: 'liubei', x: 7, y: 11, lv: 24, minLv: 24 },
    { id: 'hero', x: 6, y: 11, lv: 24, minLv: 24 },
    { id: 'guanyu', x: 3, y: 10, lv: 25, minLv: 25 },
    { id: 'zhangfei', x: 11, y: 10, lv: 25, minLv: 25 },
    { id: 'jianyong', x: 8, y: 11, lv: 22, minLv: 22 },
    // Cao Cao's men by their camp east of the city.
    { id: 'xiahoudun', x: 13, y: 9, lv: 24 },
    { id: 'cc_soldier', x: 14, y: 9, lv: 22 },
    { id: 'cc_soldier', x: 13, y: 10, lv: 22 },
    { id: 'cc_archer', x: 14, y: 11, lv: 22 },
    // The townsfolk, shut in with Lü Bu.
    { id: 'xzmin', x: 5, y: 4, lv: 16 },
    { id: 'xzmin', x: 9, y: 4, lv: 16 },
    { id: 'xzmin', x: 4, y: 6, lv: 16 },
    { id: 'xzmin', x: 10, y: 6, lv: 16 },
  ],
  allies: { xiahoudun: { type: 'charge' }, cc_soldier: {}, cc_archer: {}, xzmin: {} },
  turncoats: {
    houcheng: { leaves: '牽走赤兔馬' },
    songxian: { willing: gatesWilling, hint: '侯成倒戈，或水位漲到 2 以後，就願意倒戈', ai: { type: 'charge', prey: 'lubu_xp' } },
    weixu: { willing: gatesWilling, hint: '侯成倒戈，或水位漲到 2 以後，就願意倒戈', ai: { type: 'charge', prey: 'lubu_xp' } },
  },
  enemies: [
    // Lü Bu in his hall, Gao Shun on the south gate, Zhang Liao by the east wall.
    { id: 'lubu_xp', x: 7, y: 5, lv: 27, ai: { type: 'guard', leash: 2, radius: 3, wakeTurn: PEI_FLOOD_ORDER } },
    { id: 'gaoshun', x: 7, y: 8, lv: 26, ai: { type: 'guard', leash: 0, radius: 2 } },
    { id: 'zhangliao', x: 9, y: 5, lv: 26, ai: { type: 'guard', leash: 3, radius: 3, wakeTurn: 5 } },
    { id: 'xianzhen', x: 6, y: 7, lv: 24, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'xianzhen', x: 8, y: 7, lv: 24, notEasy: true, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'xianzhen', x: 7, y: 4, lv: 25, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    { id: 'bz_archer', x: 7, y: 6, lv: 25, hardOnly: true, ai: { type: 'hold', radius: 3 } },
    { id: 'bz_archer', x: 4, y: 4, lv: 24, ai: { type: 'hold', radius: 4 } },
    { id: 'bz_archer', x: 10, y: 4, lv: 24, notEasy: true, ai: { type: 'hold', radius: 4 } },
    // The two gate captains, sore at Lü Bu.
    { id: 'songxian', x: 2, y: 5, lv: 24, ai: { type: 'guard', leash: 0, radius: 1 } },
    { id: 'weixu', x: 12, y: 5, lv: 24, ai: { type: 'guard', leash: 0, radius: 1 } },
    // Hou Cheng with Lü Bu's horses, in the pasture south-west of the walls.
    { id: 'houcheng', x: 1, y: 9, lv: 24, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'bz_rider', x: 0, y: 8, lv: 24, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'bz_rider', x: 2, y: 9, lv: 24, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 3 } },
    // The guard on the dike.
    { id: 'xianzhen', x: 2, y: 1, lv: 24, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'bz_archer', x: 4, y: 1, lv: 24, ai: { type: 'guard', leash: 1, radius: 4 } },
    // Riders outside the south gate.
    { id: 'bz_rider', x: 4, y: 9, lv: 24, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'bz_rider', x: 10, y: 9, lv: 24, notEasy: true, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'bz_rider', x: 5, y: 9, lv: 25, hardOnly: true, ai: { type: 'charge', wakeTurn: 2 } },
  ],
  win: { defeat: 'lubu_xp', text: '擊敗呂布' },
  lose: ['liubei', 'hero'],
  turnLimit: 18,
  par: 12,
  objectives: {
    win: `生擒呂布（兵力打到 ${Math.round(PEI_CAPTURE * 100)}% 以下；宋憲、魏續都倒戈後，${Math.round(PEI_BIND * 100)}% 以下就行）`,
    lose: '劉備或軍師撤退／超過 18 回合',
  },
  bonus: [
    { id: 'folk', text: '沒有一個百姓被洪水沖走', check: state => state.stats.civiliansDown === 0 },
    { id: 'dike', text: `百姓全部出城後，在第 ${PEI_FLOOD_ORDER} 回合曹操下令前親手決堤`, check: state => Boolean(state.flags.own_dam) },
    { id: 'turncoats', text: '說服侯成、宋憲、魏續三人倒戈', check: state => ['houcheng', 'songxian', 'weixu'].every(id => turned(state, id)) },
    { id: 'duel', text: '關羽在單挑中擊敗張遼', check: state => Boolean(state.flags.duel_zhangliao) },
    { id: 'treasure', text: '找到河邊歌風臺上的歌風筑', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    folk_saved: state.stats.civiliansDown === 0,
    own_dam: Boolean(state.flags.own_dam),
    lubu_bound: Boolean(state.flags.bound),
    turned_all: ['houcheng', 'songxian', 'weixu'].every(id => turned(state, id)),
    wenyuan_duel: Boolean(state.flags.duel_zhangliao),
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'zhangliao',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * ZHANGLIAO_DUEL,
      locked: `張遼：「雲長，水都淹到膝蓋了，還要打嗎？」（讓張遼兵力低於 ${Math.round(ZHANGLIAO_DUEL * 100)}% 後，關羽攻擊他就能單挑）`,
      intro: [
        T('zhangliao', '雲長。彭城一別，又見面了。'),
        T('guanyu', '文遠，呂布氣數已盡。何苦陪他泡在這水城裡？'),
        T('zhangliao', '主公待我不薄。要我放下兵器，先贏過我手上這桿戟。'),
      ],
      win: [
        { who: 'narrator', text: '青龍刀和鉤鐮戟在水花裡交擊了三十回合。最後一刀，關羽用刀背把張遼震下馬來。' },
        T('zhangliao', '……我輸了。雲長，要殺便殺。'),
        T('guanyu', '關某不殺英雄。文遠，到城樓上，再聽聽曹公怎麼說吧。'),
      ],
      lose: [T('zhangliao', '雲長，你的刀慢了。'), T('guanyu', '……水太深了。再來。')],
    },
  ],
  retreatLines: {
    hero: [think('水……好冷……'), T('jianyong', '{zi}！抓住我的手！')],
    liubei: [T('liubei', '備……先退一步……'), T('zhangfei', '大哥！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……俺老張最討厭泡水了！')],
    jianyong: JIANYONG_OUT,
    xiahoudun: [T('xiahoudun', '可惡……水太深，馬跑不起來！'), { who: 'narrator', text: '夏侯惇被親兵扶上小船，退回了曹營。' }],
    lubu_xp: [T('lubu', '……我呂布，竟然會敗在這種地方……'), { who: 'narrator', text: '呂布倒在小沛城裡的大水中，被曹軍七手八腳地捆了起來。' }],
    gaoshun: [T('gaoshun', '……'), { who: 'narrator', text: '高順扔下刀，一言不發，任由曹兵把他綁走。' }],
    zhangliao: [T('zhangliao', '主公……文遠盡力了。')],
    houcheng: [T('houcheng', '溫侯……您連一罈酒都不讓我喝……')],
    songxian: [T('songxian', '早知道……就先倒戈了……')],
    weixu: [T('weixu', '姊夫……你從來不聽人勸……')],
    xzmin: [T('villager', '水……水來了——！'), T('liubei', '不——！')],
    cc_soldier: [T('cc_soldier', '水太深了……撤！')],
    cc_archer: [T('cc_soldier', '弓弦……泡濕了……')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '小沛城。曹操和劉備的大軍已經圍城一個多月，呂布死守不出。' },
          T('caocao', '玄德，奉孝（郭嘉）獻了一計：掘開泗水大堤，水淹小沛！'),
          T('liubei', '孟德兄，城裡還有百姓啊……'),
          T('hero', '曹公，給我們幾個回合——先讓百姓出城，再決堤。'),
          T('caocao', `好！到第 ${PEI_FLOOD_ORDER} 回合，你們若還沒動手，我就派人去決堤。`),
          T('lubu', '哈哈哈！有赤兔馬在，就算大水來了，我呂布照樣來去自如！'),
          think('赤兔馬……侯成管著呂布的馬廄，前幾天才因為釀了一罈酒，被呂布打了五十鞭。'),
          think('天書上說：Water does not choose. Let the people out first.'),
        ] },
        { tip: `西北角的「堤防」：我軍武將在上面結束行動就會決堤，洪水灌進小沛城，之後每回合敵軍行動前水位漲一格（最高 3）。站在水裡的部隊每回合損失兵力（最多降到一半），百姓卻會被沖走！第 ${PEI_FLOOD_ORDER} 回合曹操會自己下令決堤。` },
        { tip: '城裡有 4 戶百姓，要從東、西城門出城。守門的宋憲、魏續，和西南馬場的侯成，都對呂布心懷不滿：讓劉備、簡雍或軍師站到他們身邊，選「勸降」就能讓他倒戈！侯成隨時肯；宋憲、魏續要等侯成倒戈，或水位漲到 2 才肯。' },
        { tip: `呂布騎著赤兔馬，涉水如走平地，還有「無雙」：包夾再多人，也只能打出 75% 傷害。侯成倒戈時會牽走赤兔馬：呂布下了馬，移動 −2，包夾兩人就能破他的無雙，站在水裡時「無雙」完全失效！呂布兵力低於 ${Math.round(PEI_CAPTURE * 100)}% 就會被生擒。` },
      ],
    },
    {
      id: 'eye-thanks', when: { start: true }, if: state => Boolean(state.campaign?.xiahou_eye), do: [
        { say: [T('xiahoudun', '{zi}！彭城那一箭的情，我還記著。今天看我的！')] },
      ],
    },
    {
      id: 'eye-patch', when: { start: true }, if: state => !state.campaign?.xiahou_eye, do: [
        { say: [T('xiahoudun', '（摸了摸眼罩）一隻眼睛，照樣看得清呂布在哪裡！')] },
      ],
    },
    {
      id: 'houcheng-turns', when: { turned: 'houcheng' }, do: [
        { say: [
          T('houcheng', '玄德公說得對！一罈酒就打我五十鞭……這口氣，我忍不下了！'),
          T('houcheng', '我這就去把赤兔馬牽出來，送到曹公營裡！'),
          { who: 'narrator', text: '侯成溜進馬廄，牽著赤兔馬出了城。' },
          T('lubu', '我的赤兔馬呢？！侯成——！！'),
        ] },
        { unhorse: 'lubu_xp' },
        { tip: '赤兔馬被牽走了！呂布移動 −2，兩人包夾就能破他的無雙，站在水裡時「無雙」完全失效。守門的宋憲、魏續，現在也願意倒戈了。' },
      ],
    },
    {
      id: 'gates-wet', when: { flooded: true }, if: state => !turned(state, 'houcheng'), do: [
        { say: [think('水進城了……守門的宋憲、魏續泡在水裡，該動搖了。現在去勸他們！')] },
      ],
    },
    {
      id: 'songxian-turns', when: { turned: 'songxian' }, do: [
        { say: [T('songxian', '呂布只聽他老婆和陳宮的，從不把我們當自己人。西門，我替你們打開！')] },
      ],
    },
    {
      id: 'weixu-turns', when: { turned: 'weixu' }, do: [
        { say: [T('weixu', '我是他的小舅子，他照樣打罵我。東門，交給你們了！')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 4, phase: 'enemy' }, if: state => !state.flood?.open, do: [
        { spawn: [
          { id: 'bz_rider', side: 'enemy', x: 3, y: 1, lv: 24, ai: { type: 'guard', leash: 2, radius: 3 } },
          { id: 'bz_rider', side: 'enemy', x: 6, y: 1, lv: 24, ai: { type: 'guard', leash: 2, radius: 3 } },
          { id: 'bz_rider', side: 'enemy', x: 8, y: 1, lv: 25, notEasy: true, ai: { type: 'guard', leash: 2, radius: 3 } },
        ] },
        { say: [T('chengong', '（城上）曹軍想掘堤！快，派騎兵守住泗水大堤！'), think('陳宮看出來了……堤防邊的守兵變多了！')] },
      ],
    },
    {
      id: 'order-near', when: { turn: PEI_FLOOD_ORDER - 2, phase: 'player' }, if: state => !state.flood?.open && folkInside(state), do: [
        { say: [think(`再過兩回合，曹公就要下令決堤了……城裡還有百姓！`)] },
      ],
    },
    {
      id: 'cao-order', when: { turn: PEI_FLOOD_ORDER, phase: 'enemy' }, if: state => !state.flood?.open, do: [
        { say: [T('caocao', '時辰到了！傳令——決堤！'), { who: 'narrator', text: '曹軍掘開了泗水大堤。' }] },
        { flood: true },
      ],
    },
    {
      id: 'flood-ours', when: { flooded: true }, if: state => Boolean(state.flood?.by) && !folkInside(state), do: [{ flag: 'own_dam' }],
    },
    {
      id: 'flood-in', when: { flooded: true }, do: [
        { say: [
          { who: 'narrator', text: '轟隆——！泗水的大水衝破堤防，灌進了小沛城。' },
          T('chengong', '水……水進城了！主公，快上城樓！'),
          T('lubu', '慌什麼！我呂布有萬夫不當之勇！'),
        ] },
      ],
    },
    {
      id: 'folk-stuck', when: { flooded: true }, if: folkInside, do: [
        { say: [think('百姓還在城裡！……讓他們留在屋頂上，千萬別下水！')] },
      ],
    },
    {
      id: 'lubu-hurt', when: { hpBelow: ['lubu_xp', 0.75] }, do: [
        { say: [T('lubu', '……我呂布縱橫天下，難道要困死在這座水城裡？')] },
      ],
    },
    { id: 'bound', when: { hpBelow: ['lubu_xp', PEI_BIND] }, if: bothGuards, do: BOUND },
    { id: 'bound-turn', when: { turned: true }, if: state => bothGuards(state) && lubuWeak(state, PEI_BIND) && !state.fired.includes('bound'), do: BOUND },
    {
      id: 'captured', when: { hpBelow: ['lubu_xp', PEI_CAPTURE] }, do: [
        { say: [
          T('lubu', '……可惡……水……腳下全是水……'),
          { who: 'narrator', text: '呂布在大水裡一個踉蹌，曹兵一擁而上，把他捆了起來。' },
        ] },
        { win: '生擒呂布' },
      ],
    },
  ],
  report: {
    title: 'Scout Report · Xiaopei',
    lines: [
      { en: 'The river is high. Break the dike in the north, and the water will run into the city.', zh: '河水很高。掘開北邊的堤防，水就會流進城裡。' },
      { en: 'Let the people out first. They can leave by the east and west gates.', zh: '先讓百姓出去。他們可以從東門和西門離開。' },
      { en: 'Hou Cheng keeps Lu Bu\'s horses. He is angry with Lu Bu.', zh: '侯成管著呂布的馬。他在生呂布的氣。' },
      { en: 'On turn four, riders will come to guard the dike.', zh: '第四回合，騎兵會來守堤防。' },
      { en: 'Long ago, Liu Bang sang a song of the great wind on the hill by the river.', zh: '很久以前，劉邦在河邊的山丘上，唱了一首大風之歌。' },
    ],
    glossary: {
      the: '這個；那個', river: '河', is: '是', high: '高的', break: '打破；掘開', dike: '堤防', in: '在……裡', north: '北方',
      and: '而且；和', water: '水', will: '將會', run: '流；跑', into: '進入', city: '城', let: '讓', people: '人們；百姓',
      out: '出去', first: '首先', they: '他們', can: '能夠', leave: '離開', by: '經由', east: '東邊的', west: '西邊的',
      gates: '城門（複數）', keeps: '照管', horses: '馬（複數）', he: '他', angry: '生氣的', with: '對……', on: '在……時；在……上面',
      turn: '回合', four: '四', riders: '騎兵', come: '來', to: '去（做某事）', guard: '守衛', long: '長久地', ago: '以前',
      sang: '唱（sing 的過去式）', a: '一首；一個', song: '歌', of: '……的', great: '大的', wind: '風', hill: '山丘',
    },
    questions: [
      {
        q: '根據軍情，劉邦在哪裡唱了一首大風之歌？', options: ['北邊的堤防上', '河邊的山丘上', '呂布的大廳裡', '南邊的城門'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了歌風臺的位置！',
      },
      {
        q: '第四回合，騎兵會去守哪裡？', options: ['白門', '堤防', '曹軍大營', '馬場'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了守堤騎兵趕到的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十章 · 截擊袁術 ──────────────────────────────────────────────────────
// Yuan Shu made himself Emperor of Zhong, ate his lands bare, and now marches
// north to hand his title to his brother Yuan Shao. Liu Bei, with Cao Cao's
// men under Zhu Ling, blocks the road. Ji Ling leads the van: Zhang Fei can
// finish him in a duel. Yuan Shu's starving soldiers (hn_hungry) can be won
// over with a meal (招降). Once Ji Ling falls, or on turn JIEJI_DASH, Yuan
// Shu runs for the roads north (ai 'flee'): if he reaches one of the escape
// tiles he is through, and the battle is lost. Bring his troops below
// JIEJI_RETREAT and he turns back south.
export const JIEJI_DASH = 8;
const JIEJI_RETREAT = 0.4;
const JIEJI_SWIFT = 10;
const JILING_LAST_DUEL = 0.7;
const JIEJI_FED = 3;
export const JIEJI = {
  id: 'jieji',
  chapter: '第十章',
  title: '截擊袁術',
  en: 'Cutting Off Yuan Shu',
  bg: 'jieji',
  map: [
    'mmmmmh.=.hmmf.f',
    'mmmh...=...hf..',
    'mmh..c.=.c..h..',
    'mh.....=......f',
    'h..f...=...f...',
    '..ff...=....g_g',
    '.f....h=h..g__v',
    '......h=h...g_g',
    'v.f....=.....g.',
    '..f..c.=.c..f..',
    '.h...c===c...h.',
    'hh.....=.....hh',
  ],
  // The roads north to Yuan Shao: the mountain pass, and the trail past the marsh.
  escape: [{ x: 6, y: 0 }, { x: 7, y: 0 }, { x: 8, y: 0 }, { x: 13, y: 0 }],
  escapeShown: true,
  // Dazexiang, the village by the big marsh, where Chen Sheng once ploughed and dreamed.
  treasure: { x: 14, y: 6, item: 'honghuFeather' },
  // Where Huainan riders come up the south-east trail on turn 4.
  ambush: [{ x: 13, y: 9 }, { x: 14, y: 10 }, { x: 12, y: 11 }],
  deploy: [
    { id: 'liubei', x: 7, y: 2, lv: 25, minLv: 25 },
    { id: 'hero', x: 6, y: 1, lv: 25, minLv: 25 },
    { id: 'guanyu', x: 8, y: 3, lv: 26, minLv: 26 },
    { id: 'zhangfei', x: 6, y: 3, lv: 26, minLv: 26 },
    { id: 'jianyong', x: 8, y: 1, lv: 23, minLv: 23 },
    // The men Cao Cao lent us, and the officer he sent to watch us.
    { id: 'zhuling', x: 4, y: 3, lv: 25 },
    { id: 'cc_soldier', x: 3, y: 4, lv: 23 },
    { id: 'cc_soldier', x: 5, y: 4, lv: 23 },
    { id: 'cc_archer', x: 5, y: 2, lv: 23 },
  ],
  allies: { zhuling: {}, cc_soldier: {}, cc_archer: {} },
  enemies: [
    // Ji Ling's van on the road.
    { id: 'jiling', x: 7, y: 7, lv: 26, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'hn_rider', x: 5, y: 7, lv: 23, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'hn_rider', x: 9, y: 7, lv: 23, notEasy: true, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'hn_rider', x: 10, y: 8, lv: 24, hardOnly: true, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'hn_halberd', x: 6, y: 8, lv: 23, ai: { type: 'hold', radius: 3 } },
    { id: 'hn_halberd', x: 8, y: 8, lv: 23, ai: { type: 'hold', radius: 3 } },
    { id: 'hn_archer', x: 7, y: 9, lv: 23, ai: { type: 'hold', radius: 4 } },
    { id: 'hn_archer', x: 4, y: 9, lv: 23, hardOnly: true, ai: { type: 'hold', radius: 3 } },
    // The emperor in his carriage, and his guard. He sits tight until Ji Ling
    // falls or turn JIEJI_DASH comes (events 'jiling-down' and 'dash').
    { id: 'yuanshu_jj', x: 7, y: 10, lv: 26, ai: { type: 'hold', radius: 1 } },
    { id: 'hn_halberd', x: 6, y: 10, lv: 24, tag: 'yuguard', ai: { type: 'hold', radius: 2 } },
    { id: 'hn_halberd', x: 8, y: 10, lv: 24, tag: 'yuguard', ai: { type: 'hold', radius: 2 } },
    { id: 'hn_archer', x: 7, y: 11, lv: 24, tag: 'yuguard', notEasy: true, ai: { type: 'hold', radius: 3 } },
    { id: 'hn_rider', x: 9, y: 10, lv: 24, tag: 'yuguard', hardOnly: true, ai: { type: 'hold', radius: 2 } },
    // Starving soldiers, straggling along beside the column: too weak to
    // march on anyone, they only lash out at whoever comes right up to them.
    { id: 'hn_hungry', x: 4, y: 6, lv: 19, ai: { type: 'hold', radius: 1 } },
    { id: 'hn_hungry', x: 10, y: 6, lv: 19, ai: { type: 'hold', radius: 1 } },
    { id: 'hn_hungry', x: 3, y: 8, lv: 19, ai: { type: 'hold', radius: 1 } },
    { id: 'hn_hungry', x: 11, y: 9, lv: 19, ai: { type: 'hold', radius: 1 } },
    { id: 'hn_hungry', x: 2, y: 10, lv: 19, ai: { type: 'hold', radius: 1 } },
  ],
  win: { defeat: 'yuanshu_jj', text: '擊退袁術' },
  lose: ['liubei', 'hero'],
  turnLimit: 16,
  par: 10,
  objectives: {
    win: `擊退袁術（兵力打到 ${Math.round(JIEJI_RETREAT * 100)}% 以下）`,
    lose: '劉備或軍師撤退／袁術衝出北邊的退路／超過 16 回合',
  },
  bonus: [
    { id: 'duel', text: '張飛在單挑中擊敗紀靈', check: state => Boolean(state.flags.duel_jiling) },
    { id: 'fed', text: `招降 ${JIEJI_FED} 名以上的淮南飢兵`, check: state => state.stats.recruited >= JIEJI_FED },
    { id: 'pass', text: '袁術連北邊的山口都沒能靠近', check: state => !state.flags.pass_breached },
    { id: 'swift', text: `${JIEJI_SWIFT} 回合內獲勝`, check: state => state.turn <= JIEJI_SWIFT },
    { id: 'treasure', text: '找到東邊大澤旁村莊裡的鴻鵠羽', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    jiling_slain: Boolean(state.flags.duel_jiling),
    hungry_fed: state.stats.recruited >= JIEJI_FED,
  }),
  duels: [
    {
      hero: 'zhangfei', foe: 'jiling',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * JILING_LAST_DUEL,
      locked: `紀靈：「黑臉的，先過了我的騎兵再說！」（讓紀靈兵力低於 ${Math.round(JILING_LAST_DUEL * 100)}% 後，張飛攻擊他就能單挑）`,
      intro: [
        T('jiling', '張飛！盱眙城下，你二哥讓我丟了刀。今天，我要從你身上討回來！'),
        T('zhangfei', '少囉嗦！俺老張的蛇矛，可沒二哥那麼客氣！'),
      ],
      win: [
        { who: 'narrator', text: '兩人交手不到十個回合，張飛大喝一聲，一矛把紀靈刺下馬來。' },
        T('zhangfei', '哈！淮南第一大將？不過如此！'),
        T('yuanshu_jj', '紀靈——！'),
      ],
      lose: [T('jiling', '哈哈！張翼德，原來你也不過如此！'), T('zhangfei', '可惡……再來！')],
    },
  ],
  retreatLines: {
    hero: [think('頭好暈……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    liubei: [T('liubei', '備……先退一步……'), T('guanyu', '大哥！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……這群淮南兵，怎麼越打越多！')],
    jianyong: JIANYONG_OUT,
    zhuling: [T('zhuling', '玄德公，朱靈先退一步。丞相那邊，我會照實稟報。')],
    cc_soldier: [T('cc_soldier', '朱將軍，小的頂不住了……')],
    cc_archer: [T('cc_soldier', '箭……射完了……')],
    jiling: [T('jiling', '主公……紀靈……盡力了……'), { who: 'narrator', text: '紀靈從馬上摔了下來，再也沒有站起來。' }],
    yuanshu_jj: [T('yuanshu_jj', '朕……朕是天子啊……'), { who: 'narrator', text: '袁術從車駕上滾了下來，被親兵拖著逃回了南方。' }],
    hn_hungry: [T('hn_hungry', '沒力氣了……')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '徐州北邊的大路上。袁術的「仲家皇帝」車駕，帶著一支餓得東倒西歪的大軍，一路往北走。' },
          T('yuanshu_jj', '朕的玉璽、朕的龍袍，都要送去給本初！讓開，賣草鞋的！'),
          T('jiling', '劉備！盱眙那一仗，我紀靈還沒打夠！'),
          T('zhangfei', '上回是二哥打跑你。這回，換俺老張來！'),
          T('zhuling', '玄德公，丞相只叫我們跟著你，可沒叫我們替你拚命。'),
          think('朱靈……曹操派來盯著玄德公的人。'),
          think('天書說：Hungry men do not want to fight.（餓著肚子的人，不想打仗。）'),
        ] },
        { tip: '袁術的「淮南飢兵」餓得走不動了：讓劉備、簡雍或軍師站到他們身邊，選「招降」分他們一口飯吃，他們就會放下兵器回家。' },
        { tip: `紀靈一倒下，袁術就會往北突圍（最晚第 ${JIEJI_DASH} 回合）：他只要走到地圖北邊紅色的「退路」，就算衝過去了，戰鬥失敗！把袁術的兵力打到 ${Math.round(JIEJI_RETREAT * 100)}% 以下，他就會退回淮南。紀靈兵力低於 ${Math.round(JILING_LAST_DUEL * 100)}% 時，張飛攻擊他就能單挑。` },
      ],
    },
    {
      id: 'jiling-charge', when: { turn: 2, phase: 'player' }, do: [
        { say: [T('jiling', '淮南的兒郎們，隨我衝！先砍翻那個黑臉的！'), T('zhangfei', '來得好！')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 4, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'hn_rider', side: 'enemy', x: 13, y: 9, lv: 23, ai: { type: 'charge' } },
          { id: 'hn_rider', side: 'enemy', x: 14, y: 10, lv: 23, ai: { type: 'charge' } },
          { id: 'hn_rider', side: 'enemy', x: 12, y: 11, lv: 24, hardOnly: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '一隊淮南騎兵，從東南邊大澤旁的小路繞了上來！' }, think('那條小路……也通往北邊！')] },
      ],
    },
    {
      id: 'fed', when: { recruited: true }, do: [
        { say: [T('hn_hungry', '有……有飯吃？'), T('liubei', '吃吧。吃飽了，就回家去。'), T('hn_hungry', '當了這麼久的兵，第一次有人分飯給我們……')] },
      ],
    },
    { id: 'jiling-hurt', when: { hpBelow: ['jiling', 0.75] }, do: [{ say: [T('jiling', '……這黑臉的，比關雲長還兇！')] }] },
    {
      id: 'jiling-down', when: { defeated: 'jiling' }, do: [
        { say: [
          T('yuanshu_jj', '紀……紀靈倒下了？！'),
          T('yuanshu_jj', '快！調轉車駕，往北衝！衝過去就是本初的地盤了！'),
          think('袁術要突圍了！絕不能讓他走到北邊的路口！'),
        ] },
        { order: { who: 'yuanshu_jj', ai: { type: 'flee', awake: true } } },
        { wake: 'yuguard' },
        { tip: '袁術開始往北突圍了！地圖北邊紅色的「退路」就是他要去的地方：讓部隊擋在路上，或乾脆站到「退路」上把路堵死。袁術逃跑時心慌意亂，攻擊、防禦都會下降；被堵死了就會「死戰」。' },
      ],
    },
    {
      id: 'dash-warning', when: { turn: JIEJI_DASH - 1, phase: 'player' }, if: state => !state.fired.includes('jiling-down'), do: [
        { say: [think('袁術的車駕在後面動來動去……他等不了多久了。下一回合，他一定會往北衝！')] },
      ],
    },
    {
      id: 'dash', when: { turn: JIEJI_DASH, phase: 'enemy' }, if: state => !state.fired.includes('jiling-down'), do: [
        { say: [T('yuanshu_jj', '紀靈這個廢物！朕等不及了——往北衝！')] },
        { order: { who: 'yuanshu_jj', ai: { type: 'flee', awake: true } } },
        { wake: 'yuguard' },
      ],
    },
    {
      id: 'pass', when: { enter: { side: 'enemy', who: 'yuanshu_jj', rect: [0, 0, 14, 2] } }, do: [
        { flag: 'pass_breached' },
        { say: [T('yuanshu_jj', '山口就在眼前了！再衝一步，朕就到本初那裡了！'), think('袁術衝到山口了！快擋住他！')] },
      ],
    },
    { id: 'yuanshu-hurt', when: { hpBelow: ['yuanshu_jj', 0.75] }, do: [{ say: [T('yuanshu_jj', '大膽！你們竟敢傷朕的龍體！')] }] },
    {
      id: 'cornered', when: { cornered: true }, if: state => state.units.some(unit => unit.id === 'yuanshu_jj' && unit.cornered && !unit.out), do: [
        { say: [T('yuanshu_jj', '朕……朕是天子！誰敢攔朕的路！'), think('路被堵死了，袁術要拚命了！')] },
      ],
    },
    {
      id: 'retreat', when: { hpBelow: ['yuanshu_jj', JIEJI_RETREAT] }, do: [
        { say: [
          T('yuanshu_jj', '不……不去了！回壽春！快回壽春！'),
          { who: 'narrator', text: '袁術丟下大半的車馬和糧車，調轉車駕，往南逃回淮南去了。' },
        ] },
        { win: '袁術退回淮南' },
      ],
    },
  ],
  report: {
    title: 'Scout Report · The North Road',
    lines: [
      { en: 'Yuan Shu calls himself emperor, but his army has no food.', zh: '袁術自稱皇帝，可是他的軍隊沒有糧食。' },
      { en: 'His men are hungry. Give them food, and they will stop fighting.', zh: '他的兵都餓著肚子。給他們東西吃，他們就不打了。' },
      { en: 'When Ji Ling falls, Yuan Shu will run for the roads in the north.', zh: '紀靈一倒下，袁術就會往北邊的路衝。' },
      { en: 'On turn four, riders will come up the little road in the southeast.', zh: '第四回合，騎兵會從東南邊的小路上來。' },
      { en: 'Long ago, a poor farmer looked up at the swans by the big marsh in the east.', zh: '很久以前，一個窮苦的農夫在東邊的大澤旁，抬頭望著天鵝。' },
    ],
    glossary: {
      calls: '稱呼', himself: '他自己', emperor: '皇帝', but: '但是', his: '他的', army: '軍隊', has: '有', no: '沒有',
      food: '食物；糧食', men: '人們（man 的複數）', are: '是', hungry: '飢餓的', give: '給', them: '他們', and: '而且；就',
      they: '他們', will: '將會', stop: '停止', fighting: '打仗（fight 的 -ing 形）', when: '當……的時候', falls: '倒下',
      run: '跑', for: '朝向', the: '這個；那個', roads: '道路（複數）', in: '在……裡', north: '北方', on: '在……時',
      turn: '回合', four: '四', riders: '騎兵', come: '來', up: '向上', little: '小的', road: '道路', southeast: '東南方',
      long: '長久地', ago: '以前', a: '一個', poor: '窮苦的', farmer: '農夫', looked: '看（look 的過去式）', at: '向；在',
      swans: '天鵝（複數）', by: '在……旁邊', big: '大的', marsh: '沼澤', east: '東方',
    },
    questions: [
      {
        q: '根據軍情，很久以前，一個窮苦的農夫在哪裡抬頭望著天鵝？', options: ['北邊的山口', '東邊的大澤旁', '袁術的大營裡', '西邊的山上'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了大澤鄉的位置！',
      },
      {
        q: '第四回合，騎兵會從哪裡上來？', options: ['北邊的山口', '西邊的山上', '東南邊的小路', '袁術的車駕旁'], answer: 2,
        reward: 'ambush', rewardText: '天書標出了淮南騎兵繞上來的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十章 · 賺城斬車冑 ────────────────────────────────────────────────────
// Cao Cao has written to Che Zhou, his man in Xuzhou, to kill Liu Bei on his
// way home. Chen Deng warned us and planned the answer: we come by night
// under Cao Cao's banners (scenario.ruse), and the enemy takes us for
// friends and strikes nobody of ours until we strike first. Guan Yu or Zhang
// Fei calling at the gate draws Che Zhou out to greet the "relief" (step
// 'lure'). The moment our colours show, Chen Deng bars the gate behind him,
// and Che Zhou runs for the west road to Xu (ai 'flee'): if he gets away, the
// battle is lost. Strike before he grows suspicious (he sees through us at
// the end of the turn after he comes out) and his men are thrown into
// disarray. Strike before anyone calls at the gate, and Che Zhou stays
// inside with his ambush ready: Chen Deng then opens the gate for us.
const CHEZHOU_SWIFT = 6;
const CHEZHOU_LAST_DUEL = 0.6;
export const ZHUANCHENG = {
  id: 'zhuancheng',
  chapter: '第十章',
  title: '賺城斬車冑',
  en: 'The Gate by Night',
  bg: 'nightgate',
  map: [
    'vv..c.vvv.c..vv',
    '.v....=.=....v.',
    '..c...===...c..',
    'WWWWWWWSWWWWWWW',
    '.f.....=.....f.',
    '..f...===..~...',
    '=======.=..b..h',
    '.h..f...=..~...',
    'hh..c...=..~.f.',
    '.f......=..~...',
    '..f.....=..~.f.',
    '.c......=..~...',
  ],
  ruse: { patience: 1 },
  // The west road to Xu, where Che Zhou runs once he sees he has been fooled.
  escape: [{ x: 0, y: 5 }, { x: 0, y: 6 }, { x: 0, y: 7 }],
  escapeShown: true,
  // Where Guan Yu calls up to the wall.
  signals: [{ who: 'guanyu', x: 7, y: 5, until: ['gate-call', 'alarm'], label: '叫門' }],
  // The Yi Bridge east of Xiapi, where young Zhang Liang fetched an old man's shoe.
  treasure: { x: 11, y: 6, item: 'suShu' },
  // Where Che Zhou's night riders come back on turn 3.
  ambush: [{ x: 13, y: 11 }, { x: 14, y: 9 }, { x: 12, y: 8 }],
  deploy: [
    { id: 'liubei', x: 6, y: 11, lv: 26, minLv: 26 },
    { id: 'hero', x: 5, y: 11, lv: 26, minLv: 26 },
    { id: 'guanyu', x: 7, y: 11, lv: 27, minLv: 27 },
    { id: 'zhangfei', x: 4, y: 10, lv: 27, minLv: 27 },
    { id: 'jianyong', x: 6, y: 10, lv: 24, minLv: 24 },
  ],
  enemies: [
    // Che Zhou's ambush in the gatehouse yard, and his archers behind the wall.
    { id: 'cc_archer', x: 6, y: 2, lv: 25, ai: { type: 'hold', radius: 4 } },
    { id: 'cc_archer', x: 8, y: 2, lv: 25, notEasy: true, ai: { type: 'hold', radius: 4 } },
    { id: 'cc_archer', x: 4, y: 2, lv: 26, hardOnly: true, ai: { type: 'hold', radius: 4 } },
    { id: 'cc_soldier', x: 5, y: 1, lv: 25, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'cc_soldier', x: 9, y: 1, lv: 25, ai: { type: 'guard', leash: 2, radius: 3 } },
    // His camp on the west road.
    { id: 'cc_rider', x: 3, y: 7, lv: 25, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 4, y: 8, lv: 25, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_rider', x: 2, y: 5, lv: 25, notEasy: true, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_archer', x: 1, y: 9, lv: 26, hardOnly: true, ai: { type: 'hold', radius: 3 } },
  ],
  win: { defeat: 'chezhou', text: '擊敗車冑' },
  lose: ['liubei', 'hero'],
  turnLimit: 14,
  par: 7,
  objectives: {
    win: '擊敗車冑',
    lose: '劉備或軍師撤退／車冑逃出西邊的退路／超過 14 回合',
  },
  bonus: [
    { id: 'lure', text: '讓關羽或張飛到城門下叫門，騙車冑出城', check: state => state.ruse?.lured != null },
    { id: 'surprise', text: '車冑起疑之前，搶先動手', check: state => Boolean(state.flags.surprise) },
    { id: 'duel', text: '關羽在單挑中斬車冑', check: state => Boolean(state.flags.duel_chezhou) },
    { id: 'swift', text: `${CHEZHOU_SWIFT} 回合內獲勝`, check: state => state.turn <= CHEZHOU_SWIFT },
    { id: 'treasure', text: '找到下邳城東圯橋上的黃石素書', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    chezhou_duel: Boolean(state.flags.duel_chezhou),
    ruse_clean: Boolean(state.flags.surprise),
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'chezhou',
      requires: (state, foe) => foe.hp <= foe.stats.maxHp * CHEZHOU_LAST_DUEL,
      locked: `車冑：「關羽？我車冑可不會跟你單打獨鬥！」（讓車冑兵力低於 ${Math.round(CHEZHOU_LAST_DUEL * 100)}% 後，關羽攻擊他就能單挑）`,
      intro: [
        T('chezhou', '關雲長！丞相待你們不薄，你們竟敢背叛丞相！'),
        T('guanyu', '要取我大哥性命的，是你。'),
      ],
      win: [
        { who: 'narrator', text: '車冑挺槍來迎。兩馬一錯，關羽手起刀落，把車冑斬於馬下。' },
        T('guanyu', '大哥，車冑已除。'),
      ],
      lose: [T('chezhou', '哈哈！關羽也不過如此！'), T('guanyu', '……夜色太暗，這一刀看偏了。')],
    },
  ],
  retreatLines: {
    hero: [think('天太黑了……看不清……'), T('liubei', '{zi}！快，扶{zi}退下！')],
    liubei: [T('liubei', '備……先退一步……'), T('zhangfei', '大哥！')],
    guanyu: [T('guanyu', '關某……慚愧。')],
    zhangfei: [T('zhangfei', '可惡……這甕城裡怎麼藏了這麼多人！')],
    jianyong: JIANYONG_OUT,
    chezhou: [T('chezhou', '丞相……車冑……有負所託……'), { who: 'narrator', text: '車冑倒在下邳城外的大路上，再也沒有起來。' }],
    cc_soldier: [T('cc_soldier', '車將軍……快逃啊！')],
    cc_archer: [T('cc_soldier', '天太黑，什麼也看不見……')],
    cc_rider: [T('cc_soldier', '撤！回許都報信！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '深夜，下邳城外。劉備的人馬打著曹軍的旗號，悄悄來到城下。' },
          T('guanyu', '元龍說，車冑在甕城裡埋了伏兵，只等大哥一進城就動手。'),
          T('zhangfei', '那俺們就扮成曹兵，騙他出來！'),
          T('liubei', '雲長、翼德，一切小心。'),
          think('天書說：At night, a flag can lie.（夜裡，旗子也會說謊。）'),
          think('只要我們不先動手，車冑的人就會把我們當成自己人。'),
        ] },
        { tip: '我軍全都打著曹軍旗號（頭上的「曹」字）：敵軍把我們當成自己人，不會攻擊。可是我軍只要有人出手（攻擊、單挑、對敵人施展天書策略或戰法），旗號就會被識破！' },
        { tip: '讓關羽或張飛走到城門前發光的「叫門」處，車冑就會開門出城迎接。趁他還沒起疑（出城後的下一回合結束前），先把他和往西的大路圍住，再一起動手，敵軍就會陷入混亂！車冑會往西邊的大路逃回許都，走到「退路」就算逃走，戰鬥失敗。' },
      ],
    },
    {
      id: 'gate-call', when: { enter: { who: ['guanyu', 'zhangfei'], rect: [6, 4, 8, 5] } }, if: state => !state.ruse?.revealed, do: [
        { say: [
          T('guanyu', '（高聲）城上的聽著！曹丞相差張文遠將軍，連夜趕來徐州！快開城門！'),
          { who: 'narrator', text: '城頭上一陣騷動。過了好一會兒，車冑才探出頭來。' },
          T('chezhou', '天這麼黑……張將軍怎麼不先派人送個信來？'),
          T('chendeng', '（城上）車將軍，丞相的兵馬在城外受凍，若是怠慢了，丞相怪罪下來……'),
          T('chezhou', '……也罷。開城門！本將軍親自出城迎接！'),
        ] },
        { open: [{ x: 7, y: 3 }] },
        { spawn: [
          { id: 'chezhou', side: 'enemy', x: 7, y: 4, lv: 27, ai: { type: 'hold', radius: 0 } },
          { id: 'cc_soldier', side: 'enemy', x: 6, y: 4, lv: 25, tag: 'chezhou_guard', ai: { type: 'hold', radius: 1 } },
          { id: 'cc_soldier', side: 'enemy', x: 8, y: 4, lv: 25, tag: 'chezhou_guard', notEasy: true, ai: { type: 'hold', radius: 1 } },
        ] },
        { lure: true },
        { tip: '車冑出城了，還沒認出我們！趁這一回合和下一回合，先把他身邊和往西的大路圍住，再一起動手。下一回合結束前不動手，他就會起疑。' },
      ],
    },
    {
      id: 'nudge', when: { turn: 3, phase: 'player' }, if: state => !state.ruse?.revealed && state.ruse?.lured == null, do: [
        { say: [think('天快亮了……得趕快讓雲長或翼德到城門下叫門！')] },
      ],
    },
    {
      id: 'ambush', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_rider', side: 'enemy', x: 13, y: 11, lv: 24, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 14, y: 9, lv: 24, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 12, y: 8, lv: 25, notEasy: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '東南邊傳來馬蹄聲——車冑的巡夜騎兵回來了。' }, think('他們還以為我們是自己人……可是一動手，他們就會從背後殺過來。')] },
      ],
    },
    {
      id: 'seen', when: { revealed: 'seen' }, do: [
        { say: [T('chezhou', '等等……張文遠的兵，怎麼一個也不認得？你們……你們是劉備的人！')] },
      ],
    },
    {
      id: 'surprise', when: { revealed: 'struck' }, if: state => state.ruse?.lured != null, do: [
        { flag: 'surprise' },
        { panic: { rect: [3, 2, 11, 7], turns: 2 } },
      ],
    },
    {
      id: 'unmasked', when: { revealed: true }, if: state => state.ruse?.lured != null, do: [
        { say: [
          T('guanyu', '車冑！看清楚了——關某在此！'),
          T('chezhou', '關……關羽？！中計了！快，退回城裡！'),
          T('chendeng', '（城上）車冑！城門，我陳登已經關上了！'),
          T('chezhou', '陳元龍，你……！往西走，回許都找丞相！'),
        ] },
        { close: [{ x: 7, y: 3 }], closeText: '陳登關上了城門，車冑回不了城了' },
        { order: { who: 'chezhou', ai: { type: 'flee', awake: true } } },
        { wake: true },
        { tip: '車冑往西邊的大路逃了！別讓他走到地圖西邊紅色的「退路」。' },
      ],
    },
    {
      id: 'alarm', when: { revealed: true }, if: state => state.ruse?.lured == null, do: [
        { say: [
          { who: 'narrator', text: '城頭上，有人認出了關羽的大刀。' },
          T('chezhou', '（城上）城外的不是曹軍，是劉備的人！弓箭手，放箭！'),
          T('chendeng', '（城上）計被看穿了……雲長、翼德，我替你們打開城門，殺進來吧！'),
        ] },
        { open: [{ x: 7, y: 3 }] },
        { spawn: [{ id: 'chezhou', side: 'enemy', x: 7, y: 1, lv: 27, ai: { type: 'guard', leash: 2, radius: 3 } }] },
        { wake: true },
        { tip: '車冑躲在城裡，甕城裡還有伏兵。從城門殺進去，擊敗車冑！' },
      ],
    },
    {
      id: 'chezhou-cornered', when: { cornered: true }, if: state => state.units.some(unit => unit.id === 'chezhou' && unit.cornered && !unit.out), do: [
        { say: [T('chezhou', '前無去路……好，我跟你們拚了！')] },
      ],
    },
    { id: 'chezhou-hurt', when: { hpBelow: ['chezhou', 0.6] }, do: [{ say: [T('chezhou', '丞相……丞相會替我報仇的！')] }] },
  ],
  report: {
    title: 'Scout Report · Xiapi by Night',
    lines: [
      { en: 'Che Zhou waits inside the gate with hidden men.', zh: '車冑帶著伏兵，在城門裡面等著。' },
      { en: 'At night, a flag can lie. They will think we are friends.', zh: '夜裡，旗子也會說謊。他們會以為我們是自己人。' },
      { en: 'Call at the gate, and Che Zhou will come out.', zh: '到城門下叫門，車冑就會出來。' },
      { en: 'On turn three, his night riders will come back from the southeast.', zh: '第三回合，他的巡夜騎兵會從東南邊回來。' },
      { en: 'Long ago, an old man dropped his shoe from the little bridge in the east, and a young man brought it back.', zh: '很久以前，一位老人的鞋子從東邊的小橋上掉了下去，一個年輕人替他撿了回來。' },
    ],
    glossary: {
      waits: '等待', inside: '在……裡面', the: '這個；那個', gate: '城門', with: '帶著', hidden: '隱藏的', men: '人們（man 的複數）',
      at: '在', night: '夜晚', a: '一個；一面', flag: '旗子', can: '能夠；可能', lie: '說謊', they: '他們', will: '將會',
      think: '以為；認為', we: '我們', are: '是', friends: '朋友（複數）', call: '叫；喊', and: '而且；就', come: '來',
      out: '出來', on: '在……時', turn: '回合', three: '三', his: '他的', riders: '騎兵', back: '回來', from: '從',
      southeast: '東南方', long: '長久地', ago: '以前', an: '一位；一個', old: '老的', man: '人；男人',
      dropped: '掉下（drop 的過去式）', shoe: '鞋子', little: '小的', bridge: '橋', in: '在……裡', east: '東方',
      young: '年輕的', brought: '帶來（bring 的過去式）', it: '它',
    },
    questions: [
      {
        q: '根據軍情，很久以前，老人的鞋子從哪裡掉了下去？', options: ['城門上', '東邊的小橋上', '西邊的大路上', '車冑的家裡'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了圯橋的位置！',
      },
      {
        q: '第三回合，巡夜騎兵會從哪裡回來？', options: ['城裡', '西邊的大路', '東南邊', '北門'], answer: 2,
        reward: 'ambush', rewardText: '天書標出了巡夜騎兵回來的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十一章 · 智擒劉岱 ────────────────────────────────────────────────────
// Cao Cao sends Liu Dai against Xuzhou under his own banner. Zhang Fei
// pretends to be drunk and lets a beaten soldier run to Liu Dai with news of
// a raid tonight: Liu Dai hides his men in the woods along the high road to
// meet it. Two bands of Xuzhou men (allies) march up that road as bait,
// while we circle round both flanks to the back of the camp. Whoever of ours
// reaches the rear rows sets the tents alight, and the north wind carries the
// fire south into the woods where the ambush waits: everyone the fire finds
// is thrown into disarray. Walk past the woods first and the ambush sees us
// (flag 'spotted'). Zhang Fei can take Liu Dai alive in a duel once the camp
// burns.
const LIUDAI_SWIFT = 8;
const LIUDAI_REAR = [2, 0, 12, 1];
// Every tent at the back of the camp: what the rear party sets alight.
const LIUDAI_TENTS = [
  [4, 1], [5, 1], [6, 1], [8, 1], [9, 1], [10, 1],
  [3, 2], [4, 2], [5, 2], [9, 2], [10, 2], [11, 2],
].map(([x, y]) => ({ x, y }));
const OURS_LIUDAI = ['zhangfei', 'hero', 'jianyong', 'chendeng'];
export const LIUDAI = {
  id: 'liudai',
  chapter: '第十一章',
  title: '智擒劉岱',
  en: "Zhang Fei's Trick",
  bg: 'nightcamp',
  night: true,
  // The north wind: a fire in the camp runs south, into the woods by the road.
  fire: { wind: 'south', burn: 2, damage: 0.2 },
  map: [
    'mh..g..=..g..hm',
    'h...ccc=ccc...h',
    '...ccc.=.ccc...',
    '.f..ccc=ccc..f.',
    '..h..g.=.g..h..',
    '.h..fff=fff..h.',
    '_...fff=fff...v',
    '__..fff=fff....',
    '_.h..g.=.g..h..',
    '..f..g.=.g..f..',
    '.h.....=.....h.',
    'h......=......h',
  ],
  // The marsh below Mangdang Hill, where a drunken Liu Bang once cut a white snake in two.
  treasure: { x: 0, y: 7, item: 'snakeScale' },
  // Where Liu Dai's rearguard rides in from the east on turn 4.
  ambush: [{ x: 14, y: 3 }, { x: 14, y: 4 }, { x: 14, y: 5 }],
  // The two bands of Xuzhou men march up the high road to "raid" the camp,
  // while Zhang Fei and Jian Yong lead the two flanking parties to its back.
  signals: [
    { who: 'xz_soldier', x: 7, y: 4, until: ['blaze'], label: '劫寨' },
    { who: 'zhangfei', x: 3, y: 1, until: ['blaze'], label: '放火' },
    { who: 'jianyong', x: 11, y: 1, until: ['blaze'], label: '放火' },
  ],
  deploy: [
    { id: 'zhangfei', x: 3, y: 10, lv: 28, minLv: 28 },
    { id: 'hero', x: 2, y: 11, lv: 27, minLv: 27 },
    { id: 'jianyong', x: 11, y: 10, lv: 25, minLv: 25 },
    { id: 'chendeng', x: 12, y: 11, lv: 25 },
    // The bait: thirty-odd men sent up the road to make a noise at the gate.
    { id: 'xz_soldier', x: 7, y: 10, lv: 25 },
    { id: 'xz_soldier', x: 7, y: 11, lv: 25 },
  ],
  guests: ['chendeng'],
  allies: { xz_soldier: {} },
  enemies: [
    // Liu Dai in his camp, and the few he kept back to guard it.
    { id: 'liudai', x: 7, y: 1, lv: 27, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 5, y: 0, lv: 25, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 9, y: 0, lv: 25, notEasy: true, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 6, y: 2, lv: 25, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_archer', x: 8, y: 2, lv: 25, ai: { type: 'hold', radius: 3 } },
    // The ambush in the woods along the high road, waiting for Zhang Fei.
    { id: 'cc_archer', x: 6, y: 5, lv: 25, tag: 'ambusher', ai: { type: 'hold', radius: 2 } },
    { id: 'cc_archer', x: 8, y: 5, lv: 25, tag: 'ambusher', notEasy: true, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 6, y: 6, lv: 25, tag: 'ambusher', ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 8, y: 6, lv: 25, tag: 'ambusher', ai: { type: 'hold', radius: 2 } },
    { id: 'cc_rider', x: 6, y: 8, lv: 25, tag: 'ambusher', ai: { type: 'hold', radius: 2 } },
    { id: 'cc_rider', x: 8, y: 8, lv: 26, tag: 'ambusher', hardOnly: true, ai: { type: 'hold', radius: 2 } },
  ],
  win: { defeat: 'liudai', text: '生擒劉岱' },
  lose: ['zhangfei', 'hero'],
  turnLimit: 14,
  par: LIUDAI_SWIFT,
  objectives: {
    win: '生擒劉岱（擊敗劉岱）',
    lose: '張飛或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'trick', text: '沒被伏兵發現，從營寨後方放火', check: state => Boolean(state.flags.trick) },
    { id: 'decoys', text: '劫寨的徐州兵，至少一隊撐到最後', check: state => state.units.some(unit => unit.id === 'xz_soldier' && unit.side === 'player' && !unit.out) },
    { id: 'duel', text: '張飛在單挑中活捉劉岱', check: state => Boolean(state.flags.duel_liudai) },
    { id: 'swift', text: `${LIUDAI_SWIFT} 回合內獲勝`, check: state => state.turn <= LIUDAI_SWIFT },
    { id: 'treasure', text: '找到芒碭山腳沼澤旁的白蛇鱗', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    liudai_duel: Boolean(state.flags.duel_liudai),
    trick_clean: Boolean(state.flags.trick),
  }),
  duels: [
    {
      hero: 'zhangfei', foe: 'liudai',
      requires: state => Boolean(state.fire?.lit),
      locked: '劉岱：「張、張飛？快，快擋住他！」（營寨燒起來以後，張飛攻擊劉岱就能單挑）',
      intro: [
        T('zhangfei', '劉岱！俺喝醉了沒有，你看清楚了！'),
        T('liudai', '你……你沒醉？！'),
      ],
      win: [
        { who: 'narrator', text: '張飛只一個照面，就伸手揪住劉岱的衣甲，把他從馬上活生生地拎了過來。' },
        T('zhangfei', '大哥說要活的——俺就給他帶個活的回去！'),
      ],
      lose: [T('liudai', '來人啊！快擋住張飛！'), T('zhangfei', '哼，讓你多跑幾步！')],
    },
  ],
  retreatLines: {
    hero: [think('火光太亮……看不清楚路了……'), T('zhangfei', '軍師！快退到後面去！')],
    zhangfei: [T('zhangfei', '可惡……計策是好的，是俺太急了！')],
    jianyong: JIANYONG_OUT,
    chendeng: [T('chendeng', '登……先退一步。翼德，接下來看你的了。')],
    xz_soldier: [T('xz_soldier', '劫寨的弟兄們……撐不住了！')],
    liudai: [T('liudai', '我、我投降！別打了！'), { who: 'narrator', text: '劉岱被五花大綁，押回了徐州。' }],
    cc_soldier: [T('cc_soldier', '火、火燒過來了！快跑！')],
    cc_archer: [T('cc_soldier', '張飛不是喝醉了嗎？！')],
    cc_rider: [T('cc_soldier', '中計了！快撤！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { wind: true },
        { say: [
          { who: 'narrator', text: '深夜，劉岱的大營外。北風呼呼地吹。' },
          T('zhangfei', '嘿嘿，劉岱那傢伙，這會兒一定以為俺喝醉了，正等著俺從大路上去劫寨呢！'),
          T('jianyong', '那個挨了打的小兵，果然跑去向劉岱告密了。'),
          T('zhangfei', '弟兄們從大路上去，把他的伏兵引出來。俺跟軍師從西邊，憲和、元龍從東邊，繞到他營寨後面放火！'),
          think('天書說：A drunk man may not be drunk.（喝醉的人，也許沒有醉。）'),
          think('翼德……居然會用計了！'),
        ] },
        { tip: '張飛的計策：兩隊徐州兵（友軍）會從大路去「劫寨」，引出劉岱埋伏在大路兩旁樹林裡的伏兵。我軍兵分兩路，從東、西兩邊繞到劉岱營寨的後方——只要有人走到地圖最上面兩排，就會放火燒營！' },
        { tip: '北風正緊：營寨一燒起來，火就會往南延燒，一路燒進伏兵藏身的樹林，被火燒到的敵軍會陷入混亂。別從大路或樹林旁邊走，被伏兵發現，計策就不靈了！' },
      ],
    },
    {
      id: 'sprung', when: { turn: 1, phase: 'enemy' }, do: [
        { say: [
          { who: 'narrator', text: '大路兩旁的樹林裡，劉岱的伏兵一齊殺出，把劫寨的徐州兵團團圍住！' },
          think('伏兵上鉤了！要快——劫寨的弟兄撐不了多久。'),
        ] },
      ],
    },
    {
      id: 'spotted', when: { enter: { who: OURS_LIUDAI, rect: [4, 4, 10, 9] } }, if: state => !state.fire?.lit, do: [
        { flag: 'spotted' },
        { say: [T('cc_soldier', '咦？那不是張飛嗎？他怎麼會在這裡？！'), think('糟了，被伏兵看見了！')] },
        { wake: 'ambusher' },
      ],
    },
    // Listed before 'rear-fire': the tents are not yet alight when this one looks.
    {
      id: 'rear-first', when: { enter: { who: OURS_LIUDAI, rect: LIUDAI_REAR } }, if: state => !state.fire?.lit && !state.flags.spotted, do: [
        { flag: 'trick' },
      ],
    },
    {
      id: 'rear-fire', when: { enter: { who: OURS_LIUDAI, rect: LIUDAI_REAR } }, do: [
        { say: [T('zhangfei', '就是現在——放火！'), { who: 'narrator', text: '一支支火把丟進了營帳。北風一吹，火苗「轟」的一聲竄了起來。' }] },
        { ignite: LIUDAI_TENTS },
      ],
    },
    {
      id: 'blaze', when: { ignited: true }, do: [
        { say: [
          T('cc_soldier', '營、營寨著火了！'),
          T('liudai', '怎麼會從後面燒起來？！張飛……張飛根本沒醉！'),
          T('zhangfei', '劉岱！你張爺爺在這裡！'),
        ] },
        { panic: { rect: [2, 0, 12, 9], turns: 2 } },
        { wake: true },
        { order: { who: 'liudai', ai: { type: 'guard', leash: 2, radius: 4, awake: true } } },
        { tip: '營寨燒起來了！火會順著北風往南燒進樹林；冒煙的格子下次就會起火，別站在那裡。現在張飛攻擊劉岱就能單挑，活捉他！' },
      ],
    },
    {
      id: 'reinforce', when: { turn: 4, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_rider', side: 'enemy', x: 14, y: 3, lv: 25, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 14, y: 4, lv: 25, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 14, y: 5, lv: 26, notEasy: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '東邊傳來馬蹄聲——劉岱留在後面的騎兵趕來了。' }] },
      ],
    },
    { id: 'liudai-hurt', when: { hpBelow: ['liudai', 0.5] }, do: [{ say: [T('liudai', '丞相……丞相沒說張飛會用計啊！')] }] },
  ],
  report: {
    title: 'Scout Report · The Camp by Night',
    lines: [
      { en: 'Liu Dai thinks Zhang Fei is drunk.', zh: '劉岱以為張飛喝醉了。' },
      { en: 'His men hide in the woods by the big road.', zh: '他的兵躲在大路旁的樹林裡。' },
      { en: 'Go around the woods and burn the camp from behind.', zh: '繞過樹林，從後面燒他的營寨。' },
      { en: 'On turn four, riders will come from the east.', zh: '第四回合，騎兵會從東邊來。' },
      { en: 'Long ago, a drunk man cut a white snake in two in the marsh in the west.', zh: '很久以前，一個喝醉的人，在西邊的沼澤裡把一條白蛇斬成兩段。' },
    ],
    glossary: {
      thinks: '以為；認為', is: '是', drunk: '喝醉的', his: '他的', men: '人們（man 的複數）', hide: '躲藏', in: '在……裡',
      the: '這個；那個', woods: '樹林', by: '在……旁邊', big: '大的', road: '道路', go: '走；去', around: '繞過', and: '而且；然後',
      burn: '燒', camp: '營寨', from: '從', behind: '後面', on: '在……時', turn: '回合', four: '四', riders: '騎兵',
      will: '將會', come: '來', east: '東方', long: '長久地', ago: '以前', a: '一個；一條', man: '人；男人', cut: '切；砍',
      white: '白色的', snake: '蛇', two: '二；兩段', marsh: '沼澤', west: '西方',
    },
    questions: [
      {
        q: '根據軍情，很久以前，喝醉的人在哪裡斬了一條白蛇？', options: ['大路旁的樹林', '東邊的山上', '西邊的沼澤裡', '劉岱的營寨'], answer: 2,
        reward: 'treasure', rewardText: '天書在地圖上標出了芒碭山腳沼澤的位置！',
      },
      {
        q: '第四回合，騎兵會從哪裡來？', options: ['西邊', '東邊', '大路上', '營寨後面'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了劉岱騎兵趕來的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十一章 · 土山之圍 ────────────────────────────────────────────────────
// Xiahou Dun has goaded Guan Yu out of Xiapi and led him twenty li west;
// the strategist rode out with him. On the first enemy phase Xu Huang and
// Xu Chu close the trap from the woods north and south, and riders cut the
// road back. Cao Cao wants Guan Yu alive and unharmed (scenario.spare, buff
// 'spared'): the enemy never strikes him, only everyone beside him. Hold out
// until dawn (turn TUSHAN_DAWN), best on the earthen hill in the middle.
// The ring round the hill keeps to its posts (ai 'guard', TUSHAN_RING): it
// cannot reach the hilltop itself, only whoever stands on the hill's edge or
// comes down. What does come up are the waves sent on turns 3, 5 and 7, and
// Xu Chu, who loses patience on turn 5.
export const TUSHAN_DAWN = 9;
const TUSHAN_RING = { type: 'guard', leash: 2, radius: 3 };
const TUSHAN_HILL = state => ['guanyu', 'hero'].every(id => {
  const unit = state.units.find(other => other.id === id && !other.out);
  return Boolean(unit && state.map.tiles[unit.y]?.[unit.x] === 'hill');
});
export const TUSHAN = {
  id: 'tushan',
  chapter: '第十一章',
  title: '土山之圍',
  en: 'The Earthen Hill',
  bg: 'tushan',
  night: true,
  spare: ['guanyu'],
  map: [
    'mmff...=...ffmm',
    'mf...g.=.g...fm',
    'f..g.......g..f',
    '.......h.......',
    '..g...hhh...g..',
    '=====hhhhh=====',
    '..g...hhh...g..',
    '.......h.......',
    'f..g.......g..f',
    'fr..g.....g..ff',
    'mf...g.=.g...fm',
    'mmff...=...ffmm',
  ],
  // Xiahou Dun's way out, once he has drawn Guan Yu far enough.
  escape: [{ x: 0, y: 5 }],
  // The old grave south-west of the hill, with a sword hung on the tree beside it.
  treasure: { x: 1, y: 9, item: 'jizhaSword' },
  // Where Cao Cao's riders charge up from the west on turn 5.
  ambush: [{ x: 0, y: 4 }, { x: 0, y: 6 }, { x: 1, y: 5 }],
  deploy: [
    { id: 'guanyu', x: 11, y: 5, lv: 29, minLv: 29 },
    { id: 'hero', x: 12, y: 5, lv: 28, minLv: 28 },
    // Guan Yu's own men from Xiapi; they keep close to the strategist.
    { id: 'xz_soldier', x: 12, y: 4, lv: 25 },
    { id: 'xz_soldier', x: 12, y: 6, lv: 25 },
    { id: 'xz_archer', x: 13, y: 5, lv: 25 },
  ],
  allies: { xz_soldier: { type: 'follow', who: 'hero' }, xz_archer: { type: 'follow', who: 'hero' } },
  enemies: [
    // Xiahou Dun, who has been shouting at the walls all morning, and his
    // riders: they have led Guan Yu as far as the foot of the hill.
    { id: 'xiahoudun', x: 9, y: 4, lv: 28, ai: { type: 'hold', radius: 1 } },
    { id: 'cc_rider', x: 8, y: 3, lv: 25, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_rider', x: 9, y: 6, lv: 25, notEasy: true, ai: { type: 'hold', radius: 2 } },
  ],
  win: { text: '撐到天亮' },
  lose: ['guanyu', 'hero'],
  turnLimit: 12,
  par: TUSHAN_DAWN,
  objectives: {
    win: `撐到第 ${TUSHAN_DAWN} 回合天亮`,
    lose: '關羽或軍師撤退',
  },
  bonus: [
    { id: 'duel', text: '關羽在單挑中擊退夏侯惇', check: state => Boolean(state.flags.duel_xiahoudun) },
    { id: 'hill', text: '天亮時，關羽和軍師都站在土山上', check: TUSHAN_HILL },
    { id: 'soldiers', text: '下邳的弟兄全都撐到天亮', check: state => !state.units.some(unit => unit.side === 'player' && unit.ally && unit.out) },
    { id: 'generals', text: '擊退徐晃或許褚', check: state => state.units.some(unit => (unit.id === 'xuhuang' || unit.id === 'xuchu') && unit.out) },
    { id: 'treasure', text: '找到土山西南古墓旁的季札劍', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    tushan_duel: Boolean(state.flags.duel_xiahoudun),
    tushan_hill: TUSHAN_HILL(state),
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'xiahoudun',
      intro: [
        T('xiahoudun', '關羽！你敢跟我單打獨鬥嗎？'),
        T('guanyu', '有何不敢！'),
      ],
      win: [
        { who: 'narrator', text: '兩人刀來槍往，戰了十幾個回合。夏侯惇虛晃一槍，撥馬就走。' },
        T('xiahoudun', '（回頭）好刀法！……可惜，你上當了。'),
      ],
      lose: [T('xiahoudun', '哈哈！關羽也不過如此！'), T('guanyu', '……再來！')],
    },
  ],
  retreatLines: {
    hero: [think('撐不住了……雲長，對不起……'), T('guanyu', '軍師！')],
    guanyu: [T('guanyu', '大哥……關某……')],
    xz_soldier: [T('xz_soldier', '關將軍……我們先走一步了！')],
    xz_archer: [T('xz_soldier', '箭、箭用完了……')],
    xiahoudun: [T('xiahoudun', '哼，關羽，土山上見！')],
    xuhuang: [T('xuhuang', '雲長的刀……還是這麼快。'), { who: 'narrator', text: '徐晃收兵，退下了土山。' }],
    xuchu: [T('xuchu', '好大的力氣……俺許褚記住你了！')],
    cc_soldier: [T('cc_soldier', '丞相說不能傷關羽……那要怎麼打啊！')],
    cc_archer: [T('cc_soldier', '不許射關羽……射旁邊的！')],
    cc_rider: [T('cc_soldier', '撤！撤！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '下邳城西二十里。夏侯惇在城下罵了一整個早上，關羽終於忍不住，提刀殺出城來。' },
          T('xiahoudun', '關羽！你大哥丟下你跑了，你還守著這座城做什麼？'),
          T('guanyu', '夏侯惇，休得胡言！'),
          think('天書說：Lure the tiger away from the mountain.（調虎離山。）'),
          think('我拉不住雲長……只好跟著他一起出來了。'),
        ] },
        { tip: '曹操下了命令：「只許活捉關羽，誰也不許傷他！」所以敵軍不會攻擊關羽（頭上的「令」字）——可是軍師和下邳的弟兄就沒這麼好運了。' },
        { tip: '這一仗要撐到第 9 回合天亮。夏侯惇想跟關羽單挑，關羽攻擊他就能單挑。' },
      ],
    },
    {
      id: 'trap', when: { turn: 1, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'xuhuang', side: 'enemy', x: 7, y: 1, lv: 28, ai: TUSHAN_RING },
          { id: 'cc_soldier', side: 'enemy', x: 5, y: 2, lv: 25, ai: TUSHAN_RING },
          { id: 'cc_soldier', side: 'enemy', x: 9, y: 2, lv: 25, notEasy: true, ai: TUSHAN_RING },
          { id: 'xuchu', side: 'enemy', x: 7, y: 9, lv: 28, ai: TUSHAN_RING },
          { id: 'cc_soldier', side: 'enemy', x: 5, y: 8, lv: 25, ai: TUSHAN_RING },
          { id: 'cc_soldier', side: 'enemy', x: 9, y: 8, lv: 25, notEasy: true, ai: TUSHAN_RING },
          { id: 'cc_rider', side: 'enemy', x: 12, y: 5, lv: 25, ai: TUSHAN_RING },
          { id: 'cc_rider', side: 'enemy', x: 12, y: 4, lv: 25, hardOnly: true, ai: TUSHAN_RING },
        ] },
        { order: { who: 'xiahoudun', ai: { type: 'flee', awake: true } } },
        { say: [
          { who: 'narrator', text: '一聲炮響，徐晃、許褚從南北兩邊的樹林裡殺了出來，東邊的大路也被截斷了！' },
          T('xuhuang', '雲長，丞相等你很久了。'),
          T('xuchu', '哪裡走！'),
          T('guanyu', '……中計了。'),
        ] },
        { tip: '回下邳的路被截斷了！曹軍把土山團團圍住，守在原地，只會攻擊走近他們的人。把軍師帶到地圖正中間的土山頂上（丘陵：防禦 +15%），包圍的曹軍就打不到；不過每隔幾個回合，曹軍會派人殺上山來。撐到第 9 回合天亮！' },
      ],
    },
    {
      id: 'xiapi-falls', when: { turn: 3, phase: 'player' }, do: [
        { say: [
          { who: 'narrator', text: '東邊的天空，忽然紅了一片。下邳城裡火光沖天——' },
          T('guanyu', '下邳……！二位嫂嫂還在城裡！'),
          think('曹操派進城的那些「降兵」，打開了城門……演義裡就是這樣。'),
          T('hero', '雲長！曹操要的是你，他不會傷害二位夫人的。我們先撐到天亮！'),
        ] },
      ],
    },
    {
      id: 'wave-east', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_archer', side: 'enemy', x: 3, y: 3, lv: 25, ai: TUSHAN_RING },
          { id: 'cc_archer', side: 'enemy', x: 11, y: 7, lv: 25, notEasy: true, ai: TUSHAN_RING },
          { id: 'cc_rider', side: 'enemy', x: 14, y: 6, lv: 25, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 14, y: 7, lv: 25, notEasy: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '曹軍的弓手也趕到了。東邊的大路上，一隊騎兵直衝土山而來！' }] },
      ],
    },
    {
      id: 'xuchu-charge', when: { turn: 5, phase: 'player' }, do: [
        { say: [
          T('xuchu', '圍了一整天，俺的手都癢了！丞相只說不能傷關羽——旁邊那些人，俺可沒答應！'),
          T('xuhuang', '仲康，回來！……唉。'),
        ] },
        { order: { who: 'xuchu', ai: { type: 'charge', awake: true } } },
        { tip: '許褚殺上山來了！他不會攻擊關羽，會直接找軍師和士兵——讓關羽擋在前面。' },
      ],
    },
    {
      id: 'wave-west', when: { turn: 5, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_rider', side: 'enemy', x: 0, y: 4, lv: 25, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 0, y: 6, lv: 25, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 1, y: 5, lv: 26, hardOnly: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '天黑了。又一批曹軍騎兵從西邊趕到，衝上土山。' }] },
      ],
    },
    {
      id: 'night', when: { turn: 7, phase: 'player' }, do: [
        { say: [
          { who: 'narrator', text: '夜深了。關羽幾次想殺下山去，都被一陣亂箭射了回來。' },
          T('guanyu', '曹操……你到底想做什麼？'),
          think('再撐兩個回合，天就亮了。'),
        ] },
      ],
    },
    {
      id: 'wave-north', when: { turn: 7, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_soldier', side: 'enemy', x: 6, y: 0, lv: 25, ai: { type: 'charge' } },
          { id: 'cc_soldier', side: 'enemy', x: 8, y: 0, lv: 25, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 7, y: 11, lv: 26, notEasy: true, ai: { type: 'charge' } },
          { id: 'cc_archer', side: 'enemy', x: 11, y: 3, lv: 26, hardOnly: true, ai: { type: 'charge' } },
        ] },
        { order: { who: 'xuhuang', ai: { type: 'charge', awake: true } } },
        { say: [{ who: 'narrator', text: '天亮之前，曹軍又從南北兩邊殺上山來——' }, T('xuhuang', '天快亮了。雲長，得罪了！')] },
      ],
    },
    {
      id: 'dawn', when: { turn: TUSHAN_DAWN, phase: 'player' }, do: [
        { say: [
          { who: 'narrator', text: '東方發白。圍在土山下的曹軍，忽然往兩邊讓開了一條路。' },
          { who: 'narrator', text: '一個人沒帶兵器，獨自騎著馬，慢慢走上山來。' },
          T('guanyu', '……張文遠？'),
        ] },
        { win: '天亮了，張遼上山來了' },
      ],
    },
    { id: 'xuhuang-hurt', when: { hpBelow: ['xuhuang', 0.5] }, do: [{ say: [T('xuhuang', '雲長，你我相識一場……何必呢？')] }] },
    { id: 'xuchu-hurt', when: { hpBelow: ['xuchu', 0.5] }, do: [{ say: [T('xuchu', '不能傷他……俺的手都快綁起來了！')] }] },
  ],
  report: {
    title: 'Scout Report · The Earthen Hill',
    lines: [
      { en: 'Cao Cao wants Guan Yu alive. His men will not hit him.', zh: '曹操要活的關羽。他的兵不會打關羽。' },
      { en: 'But they will hit everyone next to him.', zh: '可是，他們會打關羽身邊的每一個人。' },
      { en: 'Go up the hill and wait for the sun.', zh: '走上山丘，等太陽出來。' },
      { en: 'On turn five, riders will come from the west.', zh: '第五回合，騎兵會從西邊來。' },
      { en: 'Long ago, a man hung his sword on a tree by an old grave, to keep a promise.', zh: '很久以前，有一個人把他的劍掛在一座古墓旁的樹上，為了守住一個承諾。' },
    ],
    glossary: {
      wants: '想要', alive: '活著的', his: '他的', men: '人們（man 的複數）', will: '將會', not: '不', hit: '打',
      him: '他', but: '但是；可是', they: '他們', everyone: '每一個人', next: '旁邊的', to: '向；為了', go: '走；去',
      up: '向上', the: '這個；那個', hill: '山丘', and: '而且；然後', wait: '等待', for: '為了；等',
      sun: '太陽', on: '在……時；在……上', turn: '回合', five: '五', riders: '騎兵', come: '來', from: '從', west: '西方',
      long: '長久地', ago: '以前', a: '一個；一棵', man: '人；男人', hung: '掛（hang 的過去式）', sword: '劍', tree: '樹',
      by: '在……旁邊', an: '一座；一個', old: '老的；古老的', grave: '墳墓', keep: '守住；保持', promise: '承諾',
    },
    questions: [
      {
        q: '根據軍情，很久以前，那個人把劍掛在哪裡？', options: ['土山頂上', '古墓旁的樹上', '下邳的城門上', '曹操的帳篷裡'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了那座古墓的位置！',
      },
      {
        q: '第五回合，騎兵會從哪裡來？', options: ['東邊', '北邊的樹林', '西邊', '土山上'], answer: 2,
        reward: 'ambush', rewardText: '天書標出了曹軍騎兵趕來的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十二章 · 白馬解圍 ────────────────────────────────────────────────────
// Yan Liang has the White Horse ferry under siege. Song Xian and Wei Xu rode
// out against him and came back cut to pieces; they start the battle wounded
// in front of his line (guests: bring them back alive). His men stand in a
// wall of shields across the plain, mountains on either side, and he sits
// behind it on a hill under his great parasol. Liu Bei, in Yuan Shao's camp,
// once told him what Guan Yu looks like and asked him to send his brother
// over: so when a red-faced rider comes at him, Yan Liang waits to hear him
// out. Until he is hurt or turn BAIMA_ALARM comes, he holds still (flag
// 'alarm' unset) and Guan Yu, on the Red Hare, can take him in single combat.
export const BAIMA_ALARM = 5;
const BAIMA_SWIFT = 5;
const BAIMA_LINE = { type: 'guard', leash: 1, radius: 2 };
const BAIMA_SAVED = state => ['songxian', 'weixu'].every(id => state.units.some(unit => unit.id === id && !unit.out));
const BAIMA_WAKE = [
  { flag: 'alarm' },
  { order: { who: 'yanliang', ai: { type: 'guard', leash: 2, radius: 4, awake: true, spare: null } } },
  { order: { who: 'parasol', ai: { spare: null } } },
];
// Yan Liang's own guard under the parasol waits for his word: until the alarm
// they, like him, leave Guan Yu alone.
const BAIMA_PARASOL = { type: 'guard', leash: 1, spare: 'guanyu' };
export const BAIMA = {
  id: 'baima',
  chapter: '第十二章',
  title: '白馬解圍',
  en: 'The White Horse Ferry',
  bg: 'baimajin',
  map: [
    '~~~__~~~~~~~~~~',
    'm...f.hhh.f...m',
    '..c..h...h..c..',
    '..c....=....c..',
    'h......=......h',
    'mmmm...=...mmmm',
    'g......=......g',
    '.......=.......',
    '.f.....=.....f.',
    '...g...=...g...',
    'WWW....=....WWW',
    'WWWWWWWGWWWWWWW',
  ],
  // The shallows of the White Horse ferry, where the river gives back what it was given.
  treasure: { x: 3, y: 0, item: 'jadeBi' },
  // Where Yuan Shao's riders cross the ferry on turn 3.
  ambush: [{ x: 4, y: 0 }, { x: 3, y: 1 }, { x: 11, y: 1 }],
  deploy: [
    { id: 'guanyu', x: 7, y: 9, lv: 30, minLv: 30, mount: 'redhare' },
    { id: 'hero', x: 7, y: 10, lv: 29, minLv: 29 },
    { id: 'zhangliao', x: 5, y: 9, lv: 30 },
    { id: 'xuhuang', x: 9, y: 9, lv: 30 },
    // Beaten back from their charge at Yan Liang, and badly cut up.
    { id: 'songxian', x: 5, y: 7, lv: 27, wounded: 0.35 },
    { id: 'weixu', x: 9, y: 7, lv: 27, wounded: 0.3 },
  ],
  guests: ['zhangliao', 'xuhuang', 'songxian', 'weixu'],
  enemies: [
    // Yan Liang under his parasol, and the guard round him.
    // Until the alarm he holds back from Guan Yu (ai.spare): he never strikes him.
    { id: 'yanliang', x: 7, y: 1, lv: 31, ai: { type: 'hold', radius: 0, wakeTurn: BAIMA_ALARM, spare: 'guanyu' } },
    { id: 'ys_soldier', x: 6, y: 1, lv: 27, tag: 'parasol', ai: { ...BAIMA_PARASOL, radius: 1 } },
    { id: 'ys_soldier', x: 8, y: 1, lv: 27, tag: 'parasol', ai: { ...BAIMA_PARASOL, radius: 1 } },
    { id: 'ys_archer', x: 5, y: 2, lv: 26, tag: 'parasol', ai: { ...BAIMA_PARASOL, radius: 3 } },
    { id: 'ys_archer', x: 9, y: 2, lv: 26, tag: 'parasol', notEasy: true, ai: { ...BAIMA_PARASOL, radius: 3 } },
    // The wall of shields across the plain, with bowmen behind it.
    { id: 'ys_soldier', x: 4, y: 5, lv: 26, ai: BAIMA_LINE },
    { id: 'ys_soldier', x: 5, y: 5, lv: 26, ai: BAIMA_LINE },
    { id: 'ys_soldier', x: 6, y: 5, lv: 26, ai: BAIMA_LINE },
    { id: 'ys_soldier', x: 7, y: 5, lv: 27, ai: BAIMA_LINE },
    { id: 'ys_soldier', x: 8, y: 5, lv: 26, ai: BAIMA_LINE },
    { id: 'ys_soldier', x: 9, y: 5, lv: 26, ai: BAIMA_LINE },
    { id: 'ys_soldier', x: 10, y: 5, lv: 26, ai: BAIMA_LINE },
    { id: 'ys_archer', x: 5, y: 4, lv: 26, ai: BAIMA_LINE },
    // Riders on the wings, behind the mountains.
    { id: 'ys_rider', x: 2, y: 3, lv: 26, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'ys_rider', x: 12, y: 3, lv: 26, notEasy: true, ai: { type: 'guard', leash: 3, radius: 3 } },
  ],
  win: { defeat: 'yanliang', text: '斬顏良，解白馬之圍' },
  lose: ['guanyu', 'hero'],
  turnLimit: 12,
  par: BAIMA_SWIFT,
  objectives: {
    win: '擊敗顏良',
    lose: '關羽或軍師撤退／超過 12 回合',
  },
  bonus: [
    { id: 'duel', text: '關羽在萬軍之中單挑斬顏良', check: state => Boolean(state.flags.duel_yanliang) },
    { id: 'saved', text: '宋憲、魏續都撐到最後', check: BAIMA_SAVED },
    { id: 'guests', text: '張遼、徐晃都撐到最後', check: state => ['zhangliao', 'xuhuang'].every(id => state.units.some(unit => unit.id === id && !unit.out)) },
    { id: 'swift', text: `${BAIMA_SWIFT} 回合內獲勝`, check: state => state.turn <= BAIMA_SWIFT },
    { id: 'treasure', text: '找到白馬津淺灘上的沉河玉璧', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    baima_duel: Boolean(state.flags.duel_yanliang),
    baima_saved: BAIMA_SAVED(state),
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'yanliang',
      requires: state => !state.flags.alarm,
      locked: '顏良已經回過神來，嚴陣以待——只能硬碰硬，把他打倒！',
      intro: [
        T('yanliang', '紅臉、長鬍子……你就是劉玄德說的那位關雲長？玄德要我轉告你——'),
        { who: 'narrator', text: '話還沒說完，赤兔馬已經衝到了麾蓋底下。' },
      ],
      win: [
        { who: 'narrator', text: '青龍刀只一閃。顏良連刀都還沒舉起來，就跌下了馬。' },
        T('guanyu', '河北名將……插標賣首罷了。'),
      ],
      lose: [T('yanliang', '慢、慢著！你到底是來投奔我的，還是來殺我的？'), T('guanyu', '……好快的刀。'), think('顏良還在猶豫……趁他回過神之前，想辦法打倒他！')],
    },
  ],
  retreatLines: {
    hero: [think('河北軍太多了……我撐不住了……'), T('guanyu', '軍師！')],
    guanyu: [T('guanyu', '大哥……關某……')],
    zhangliao: [T('zhangliao', '雲長，張某先退一步……顏良就交給你了！')],
    xuhuang: [T('xuhuang', '連我也……雲長，小心！')],
    songxian: [T('songxian', '顏良……還是……'), think('宋憲……和演義裡一樣……')],
    weixu: [T('weixu', '可惡……魏某……')],
    yanliang: [T('yanliang', '你……你不是來投奔我的嗎……'), { who: 'narrator', text: '顏良倒在了自己的麾蓋底下。' }],
    ys_soldier: [T('ys_soldier', '那匹紅馬……根本擋不住！')],
    ys_archer: [T('ys_soldier', '射不中……那匹馬太快了！')],
    ys_rider: [T('ys_soldier', '撤！快撤回河北！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '白馬城外。宋憲、魏續先後出陣，都被顏良殺得大敗，滿身是血地退了下來。' },
          T('songxian', '顏良……太強了……'),
          T('xuhuang', '連我也只撐了二十合。雲長，就看你的了。'),
          T('guanyu', '（遠遠望著山坡上那頂大傘）……坐在麾蓋底下的那個，就是顏良？'),
          think('天書說：The sea of soldiers opens like waves.（萬軍之中，如波開浪裂。）'),
          think('演義裡，宋憲和魏續都死在這一仗……這一次，我要把他們救回來。'),
        ] },
        { tip: '顏良躲在大軍後面的山丘上，他的兵在平原上排成一道人牆，兩旁是騎兵過不去的高山。先打出一個缺口，再讓騎著赤兔馬（頭上的「赤」字：移動力 +1）的關羽衝進去！' },
        { tip: `劉備在袁紹那裡時，曾經向顏良提過關羽的長相，所以顏良會以為關羽是來投奔他的：第 ${BAIMA_ALARM} 回合以前，只要沒有人傷到顏良，關羽攻擊他就能單挑。宋憲、魏續受了重傷，就在敵陣前面——先把他們撤到後面吧！` },
      ],
    },
    {
      id: 'alarm-hurt', when: { hpBelow: ['yanliang', 1] }, if: state => !state.flags.alarm, do: [
        { say: [T('yanliang', '好大的膽子！……來人，擋住他們！')] },
        ...BAIMA_WAKE,
      ],
    },
    {
      id: 'alarm-time', when: { turn: BAIMA_ALARM, phase: 'player' }, if: state => !state.flags.alarm, do: [
        { say: [T('yanliang', '那個紅臉的……不對！他根本不是來投奔我的！'), T('yanliang', '全軍聽令，給我擋住他！')] },
        ...BAIMA_WAKE,
        { tip: '顏良回過神來了，不能再單挑——只能硬碰硬，把他打倒！' },
      ],
    },
    {
      id: 'riders', when: { turn: 3, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'ys_rider', side: 'enemy', x: 4, y: 0, lv: 26, ai: { type: 'charge' } },
          { id: 'ys_rider', side: 'enemy', x: 3, y: 1, lv: 26, ai: { type: 'charge' } },
          { id: 'ys_rider', side: 'enemy', x: 11, y: 1, lv: 27, notEasy: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '北岸的河北騎兵，渡過白馬津殺了過來！' }] },
      ],
    },
    {
      id: 'more-riders', when: { turn: 6, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'ys_rider', side: 'enemy', x: 4, y: 0, lv: 27, notEasy: true, ai: { type: 'charge' } },
          { id: 'ys_rider', side: 'enemy', x: 11, y: 1, lv: 27, hardOnly: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '又一批河北騎兵渡河趕到。' }] },
      ],
    },
    { id: 'yanliang-hurt', when: { hpBelow: ['yanliang', 0.5] }, do: [{ say: [T('yanliang', '區區一個降將……竟然……！')] }] },
    { id: 'songxian-safe', when: { enter: { who: 'songxian', rect: [0, 8, 14, 11] } }, do: [{ say: [T('songxian', '多、多謝……宋某撿回一條命了。')] }] },
  ],
  report: {
    title: 'Scout Report · The White Horse Ferry',
    lines: [
      { en: 'Yan Liang sits on a hill under a big umbrella.', zh: '顏良坐在山丘上的一把大傘底下。' },
      { en: 'His men stand in a long wall in front of him.', zh: '他的兵在他前面排成一道長長的人牆。' },
      { en: 'He thinks the man with the red face is his friend.', zh: '他以為那個紅臉的人是他的朋友。' },
      { en: 'On turn three, riders will cross the river.', zh: '第三回合，騎兵會渡河過來。' },
      { en: 'Long ago, an emperor gave a white horse and a jade to the river.', zh: '很久以前，一位皇帝把一匹白馬和一塊玉送給了黃河。' },
    ],
    glossary: {
      sits: '坐', on: '在……上；在……時', a: '一個；一把', hill: '山丘', under: '在……底下', big: '大的', umbrella: '傘',
      his: '他的', men: '人們（man 的複數）', stand: '站', in: '在……裡；成為', long: '長的', wall: '牆', front: '前面', of: '……的',
      him: '他', he: '他', thinks: '以為；認為', the: '這個；那個', man: '人；男人', with: '有……的', red: '紅色的', face: '臉',
      is: '是', friend: '朋友', turn: '回合', three: '三', riders: '騎兵', will: '將會', cross: '渡過；越過', river: '河',
      ago: '以前', an: '一位；一個', emperor: '皇帝', gave: '給（give 的過去式）', white: '白色的', horse: '馬', and: '和',
      jade: '玉', to: '給；到',
    },
    questions: [
      {
        q: '根據軍情，很久以前，那位皇帝把什麼送給了黃河？', options: ['一把寶劍', '一匹白馬和一塊玉', '一面戰鼓', '一卷兵書'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了白馬津的那片淺灘！',
      },
      {
        q: '第三回合，騎兵會從哪裡來？', options: ['南邊的白馬城', '渡過北邊的黃河', '東邊的樹林', '西邊的高山'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了河北騎兵渡河的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十二章 · 延津誅文醜 ──────────────────────────────────────────────────
// Wen Chou has crossed the river after Cao Cao. Cao's men wait on the slope to
// the south with their horses unsaddled, and the supply wagons stand out on
// the road as bait (terrain 'wagon'). Wen Chou's vanguard (ai 'plunder', tag
// 'looter') makes for the wagons; laden with spoils (scenario.spoils) a looter
// panics for two of its turns. Once YANJIN_BAIT wagons are taken (flag
// 'bait') Wen Chou, raging at his men, stands alone at the ferry, and Guan
// Yu can take him in single combat. Strike north of the slope before that
// (flag 'early') and Wen Chou, warned, rides at us: no duel and no bait.
export const YANJIN_BAIT = 3;
const YANJIN_SWIFT = 7;
const OURS_YANJIN = ['guanyu', 'hero', 'zhangliao', 'xuhuang'];
export const YANJIN = {
  id: 'yanjin',
  chapter: '第十二章',
  title: '延津誅文醜',
  en: 'The Bait at Yanjin',
  bg: 'yanjin',
  spoils: { panic: 2 },
  map: [
    '~~~~~~__~~~~~~~',
    'f.....==......f',
    '..g...=C.....g.',
    '....C.=.......h',
    '..f...=..C..f..',
    '......==.......',
    '.g.C...=..C..g.',
    '.......=.......',
    '..f..C.=....f..',
    'hhh....=....hhh',
    'hhhh...=...hhhh',
    'mhhh...=...hhhm',
  ],
  // The old altar of the Suanzao oath, on the rise east of the ferry road.
  treasure: { x: 14, y: 3, item: 'suanzaoOath' },
  // Where more of Wen Chou's men come over the ferry on turn 2.
  ambush: [{ x: 6, y: 0 }, { x: 7, y: 0 }, { x: 5, y: 1 }],
  deploy: [
    { id: 'guanyu', x: 7, y: 10, lv: 31, minLv: 31, mount: 'redhare' },
    { id: 'hero', x: 7, y: 11, lv: 30, minLv: 30 },
    { id: 'zhangliao', x: 3, y: 10, lv: 31 },
    { id: 'xuhuang', x: 11, y: 10, lv: 31 },
    // Cao Cao's riders, waiting by their unsaddled horses for the word.
    { id: 'cc_rider', x: 5, y: 10, lv: 28 },
    { id: 'cc_rider', x: 9, y: 10, lv: 28 },
  ],
  guests: ['zhangliao', 'xuhuang'],
  allies: { cc_rider: { type: 'follow', who: 'hero', until: ['bait', 'early'] } },
  enemies: [
    // Wen Chou at the ferry, with the few who stayed by him.
    { id: 'wenchou', x: 7, y: 1, lv: 32, ai: { type: 'hold', radius: 0, wakeTurn: 4 } },
    { id: 'ys_archer', x: 6, y: 1, lv: 27, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'ys_soldier', x: 8, y: 1, lv: 27, ai: { type: 'guard', leash: 1, radius: 2 } },
    // The vanguard, who will not pass up a wagon of loot.
    { id: 'ys_rider', x: 5, y: 1, lv: 27, tag: 'looter', ai: { type: 'plunder' } },
    { id: 'ys_rider', x: 9, y: 1, lv: 27, tag: 'looter', ai: { type: 'plunder' } },
    { id: 'ys_rider', x: 3, y: 2, lv: 27, tag: 'looter', ai: { type: 'plunder' } },
    { id: 'ys_rider', x: 11, y: 2, lv: 27, tag: 'looter', notEasy: true, ai: { type: 'plunder' } },
    { id: 'ys_soldier', x: 4, y: 1, lv: 27, tag: 'looter', ai: { type: 'plunder' } },
    { id: 'ys_soldier', x: 10, y: 1, lv: 27, tag: 'looter', hardOnly: true, ai: { type: 'plunder' } },
  ],
  win: { defeat: 'wenchou', text: '誅文醜' },
  lose: ['guanyu', 'hero'],
  turnLimit: 14,
  par: YANJIN_SWIFT,
  objectives: {
    win: '擊敗文醜',
    lose: '關羽或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'duel', text: '關羽在單挑中斬文醜', check: state => Boolean(state.flags.duel_wenchou) },
    { id: 'bait', text: '沒有提早出擊，讓河北兵中了誘敵之計', check: state => Boolean(state.flags.bait) },
    { id: 'guests', text: '張遼、徐晃都撐到最後', check: state => ['zhangliao', 'xuhuang'].every(id => state.units.some(unit => unit.id === id && !unit.out)) },
    { id: 'swift', text: `${YANJIN_SWIFT} 回合內獲勝`, check: state => state.turn <= YANJIN_SWIFT },
    { id: 'treasure', text: '找到酸棗舊盟壇上的盟辭', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    yanjin_duel: Boolean(state.flags.duel_wenchou),
    yanjin_bait: Boolean(state.flags.bait),
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'wenchou',
      requires: state => Boolean(state.flags.bait),
      locked: `文醜的兵還圍在他身邊……等河北兵散去搶了 ${YANJIN_BAIT} 輛輜重車，關羽攻擊文醜就能單挑。`,
      intro: [
        T('wenchou', '紅臉的！就是你殺了我兄弟顏良？'),
        T('guanyu', '正是關某。'),
      ],
      win: [
        { who: 'narrator', text: '文醜撥馬想繞著河岸逃走。赤兔馬幾步就追了上去，青龍刀從背後一揮——' },
        T('guanyu', '顏良在黃泉路上等你。'),
      ],
      lose: [T('wenchou', '哈！顏良就是死在這種刀法下？'), T('guanyu', '……哼，再來！')],
    },
  ],
  retreatLines: {
    hero: [think('河北騎兵……太多了……'), T('guanyu', '軍師！')],
    guanyu: [T('guanyu', '大哥……關某……')],
    zhangliao: [T('zhangliao', '文醜的箭好準……張某先退下了！')],
    xuhuang: [T('xuhuang', '好大的力氣……雲長，交給你了！')],
    cc_rider: [T('cc_soldier', '馬鞍還沒裝好……撤！')],
    wenchou: [T('wenchou', '顏良兄弟……我……來陪你了……'), { who: 'narrator', text: '文醜倒在了黃河邊。' }],
    ys_soldier: [T('ys_soldier', '搶來的東西……不要了，快逃！')],
    ys_archer: [T('ys_soldier', '文將軍呢？文將軍在哪裡？！')],
    ys_rider: [T('ys_soldier', '中計了！那些車是誘餌！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '延津南坡。曹軍的騎兵全都下了馬，馬鞍卸在一旁；輜重車就這樣丟在大路上。' },
          T('zhangliao', '河北騎兵渡河了！丞相，真的不上馬嗎？'),
          T('caocao', '急什麼？等他們搶起東西來，自然就亂了。'),
          T('guanyu', '……關某只等文醜一人。'),
          think('天書說：Leave the bait, and wait.（留下誘餌，然後等待。）'),
        ] },
        { tip: `大路上的輜重車是誘餌。河北騎兵會搶著去拿，搶到東西的兵只顧抱著財物，會陷入混亂。先在南邊的山坡上等，等他們搶走 ${YANJIN_BAIT} 輛車再出擊！` },
        { tip: '要是太早越過地圖中間（第 5 排以北），河北兵就會發現埋伏，文醜不會落單，關羽就沒辦法跟他單挑了。' },
      ],
    },
    {
      id: 'early', when: { enter: { who: OURS_YANJIN, rect: [0, 0, 14, 5] } }, if: state => !state.flags.bait, do: [
        { flag: 'early' },
        { say: [
          T('ys_soldier', '喂！山坡後面有曹兵！是埋伏！'),
          T('caocao', '……唉，還不到時候啊。'),
        ] },
        { order: { who: 'wenchou', ai: { type: 'charge', awake: true } } },
        { tip: '誘敵之計被看穿了！文醜帶著親兵殺過來，不會再落單——關羽沒辦法跟他單挑了。' },
      ],
    },
    {
      id: 'bait', when: { plundered: true }, if: state => state.stats.plundered >= YANJIN_BAIT && !state.flags.early, do: [
        { flag: 'bait' },
        { say: [
          { who: 'narrator', text: '河北的兵你推我擠，搶金子的搶金子、牽馬的牽馬，隊伍全亂了。' },
          T('wenchou', '混帳！誰叫你們搶東西的！給我回來——！'),
          T('xunyou', '丞相，時候到了。'),
          T('caocao', '上馬！'),
        ] },
        { order: { who: 'wenchou', ai: { type: 'guard', leash: 2, radius: 4, awake: true } } },
        { tip: '誘敵成功！搶到東西的河北兵亂成一團，曹軍騎兵也上馬出擊了。文醜身邊沒人了——關羽攻擊文醜就能單挑！' },
      ],
    },
    {
      id: 'arrow', when: { enter: { who: 'zhangliao', rect: [3, 0, 11, 3] } }, do: [
        { say: [
          T('zhangliao', '文醜！休走！'),
          { who: 'narrator', text: '文醜回身拈弓搭箭，「嗖」的一聲——正中張遼的頭盔！' },
          T('zhangliao', '唔……好箭法！'),
        ] },
        { shot: { by: 'wenchou', at: 'zhangliao', share: 0.3 } },
      ],
    },
    {
      id: 'ferry', when: { turn: 2, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'ys_soldier', side: 'enemy', x: 6, y: 0, lv: 27, ai: { type: 'charge' } },
          { id: 'ys_soldier', side: 'enemy', x: 7, y: 0, lv: 27, notEasy: true, ai: { type: 'charge' } },
          { id: 'ys_archer', side: 'enemy', x: 5, y: 1, lv: 27, hardOnly: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '又有一批河北兵渡過了延津。' }] },
      ],
    },
    {
      id: 'riders', when: { turn: 4, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'ys_rider', side: 'enemy', x: 6, y: 0, lv: 27, ai: { type: 'charge' } },
          { id: 'ys_rider', side: 'enemy', x: 7, y: 0, lv: 28, notEasy: true, ai: { type: 'charge' } },
          { id: 'ys_rider', side: 'enemy', x: 5, y: 1, lv: 28, hardOnly: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '河北的騎兵一隊接一隊地渡河過來。' }] },
      ],
    },
    {
      id: 'liu-banner', when: { turn: 5, phase: 'player' }, do: [
        { say: [
          { who: 'narrator', text: '黃河北岸，河北軍的後隊裡，飄起了一面「劉」字大旗。' },
          think('那面旗子……玄德公就在河的對岸！'),
          think('可是現在不能告訴雲長——他會丟下一切，單騎渡河的。先打完這一仗！'),
        ] },
      ],
    },
    { id: 'wenchou-hurt', when: { hpBelow: ['wenchou', 0.5] }, do: [{ say: [T('wenchou', '可惡……顏良兄弟，我替你報仇！')] }] },
  ],
  report: {
    title: 'Scout Report · The Bait at Yanjin',
    lines: [
      { en: 'Leave the wagons on the road.', zh: '把輜重車留在路上。' },
      { en: 'The riders from the north love to take things.', zh: '北方來的騎兵最喜歡搶東西。' },
      { en: 'Wait on the hill until they take three wagons.', zh: '在山坡上等，等他們搶走三輛車。' },
      { en: 'On turn two, more men will cross the river.', zh: '第二回合，會有更多人渡河過來。' },
      { en: 'Ten years ago, many lords made a promise on an old stage in the east.', zh: '十年前，許多諸侯在東邊一座古老的高台上立下了誓約。' },
    ],
    glossary: {
      leave: '留下', the: '這些；那個', wagons: '貨車（wagon 的複數）', on: '在……上；在……時', road: '道路', riders: '騎兵',
      from: '從；來自', north: '北方', love: '喜愛', to: '去（做某事）', take: '拿走；搶', things: '東西', wait: '等待',
      hill: '山丘；山坡', until: '直到', they: '他們', three: '三', turn: '回合', two: '二', more: '更多的', men: '人們（man 的複數）',
      will: '將會', cross: '渡過', river: '河', ten: '十', years: '年（year 的複數）', ago: '以前', many: '許多的',
      lords: '諸侯（lord 的複數）', made: '做（make 的過去式）', a: '一個', promise: '承諾；誓約', an: '一座', old: '古老的',
      stage: '高台；舞台', in: '在……裡', east: '東方',
    },
    questions: [
      {
        q: '根據軍情，十年前，諸侯們在哪裡立下了誓約？', options: ['北邊的黃河上', '東邊一座古老的高台上', '南邊的山坡上', '袁紹的帳篷裡'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了酸棗舊盟壇的位置！',
      },
      {
        q: '第二回合，會發生什麼事？', options: ['下起大雨', '更多人渡河過來', '曹操撤退', '輜重車起火'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了河北援兵渡河的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十三章 · 過五關斬六將 ────────────────────────────────────────────────
// Guan Yu takes his brother's wives north without Cao Cao's pass. Three walls
// cross the map, each with one barred gate: Dongling Pass (Kong Xiu),
// Luoyang (Han Fu, who keeps the gate, and Meng Tan) and Sishui Pass (Bian
// Xi). A gate opens when the officer who holds it falls. Gan and Mi (cls
// civilian) must reach the ferry at the right edge and leave there (exits).
// Han Fu looses a cold arrow at Guan Yu the first time he rides into Luoyang;
// at the Zhenguo temple below Sishui Pass, Bian Xi's swordsmen wait behind
// the hangings (tag 'ambusher') until the monk Pujing gives them away.
const WUGUAN_SWIFT = 12;
const OURS_WUGUAN = ['guanyu', 'hero', 'ganfuren', 'mifuren'];
const WUGUAN_GATES = { kongxiu: { x: 3, y: 6 }, hanfu: { x: 8, y: 4 }, bianxi: { x: 12, y: 7 } };
const WUGUAN_SIX = state => ['kongxiu', 'mengtan', 'hanfu', 'bianxi'].every(id => state.units.some(unit => unit.id === id && unit.out));
const WUGUAN_LADIES = ['ganfuren', 'mifuren'];
const WUGUAN_UNHURT = state => WUGUAN_LADIES.every(id => state.units.some(unit => unit.id === id && unit.hp >= unit.stats.maxHp));
export const WUGUAN = {
  id: 'wuguan',
  chapter: '第十三章',
  title: '過五關斬六將',
  en: 'Five Passes, Six Generals',
  bg: 'wuguan',
  map: [
    'mmmWmmmmWmmmWmm',
    'm..Wv..fWvv.W.m',
    '...W....W...W..',
    '.h.W..h.W.f.W..',
    '...W.===S==.W..',
    '...W.=..W.=.W..',
    '===S==..W.=.W..',
    '...W..h.W.==S==',
    '.f.W....W...W..',
    '...W..f.W.f.W..',
    'm..W....W...W.m',
    'mmmWmmmmWmmmWmm',
  ],
  // The White Horse Temple outside Luoyang, the first in the land.
  treasure: { x: 4, y: 1, item: 'beiyeSutra' },
  // Where the riders from Dongling Pass come up behind us on turn 6.
  ambush: [{ x: 0, y: 5 }, { x: 0, y: 6 }, { x: 0, y: 7 }],
  // The ferry over the Yellow River, past the last pass.
  exits: [{ x: 14, y: 6 }, { x: 14, y: 7 }, { x: 14, y: 8 }],
  deploy: [
    { id: 'guanyu', x: 1, y: 5, lv: 32, minLv: 32, mount: 'redhare' },
    { id: 'hero', x: 1, y: 7, lv: 31, minLv: 31 },
    // Two years in the field have taught them to keep their heads down.
    { id: 'ganfuren', x: 0, y: 6, lv: 28 },
    { id: 'mifuren', x: 0, y: 7, lv: 28 },
    // Guan Yu's own men from Xiapi, who keep by the carriage.
    { id: 'xz_soldier', x: 0, y: 5, lv: 27 },
    { id: 'xz_soldier', x: 0, y: 8, lv: 27 },
  ],
  allies: { xz_soldier: { type: 'follow', who: 'ganfuren' } },
  enemies: [
    // Dongling Pass: Kong Xiu has come out alone to ask for the pass; his men wait inside the gate.
    { id: 'kongxiu', x: 2, y: 6, lv: 29, ai: { type: 'hold', radius: 1 } },
    { id: 'cc_soldier', x: 4, y: 7, lv: 27, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    // Luoyang: Han Fu keeps the gate; Meng Tan rides out to meet us.
    { id: 'mengtan', x: 6, y: 6, lv: 28, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'hanfu', x: 7, y: 5, lv: 29, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'cc_soldier', x: 7, y: 4, lv: 27, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'cc_soldier', x: 4, y: 9, lv: 28, hardOnly: true, ai: { type: 'hold', radius: 2 } },
    // Sishui Pass, and the swordsmen hidden in the Zhenguo temple.
    { id: 'bianxi', x: 11, y: 7, lv: 30, ai: { type: 'guard', leash: 1, radius: 3 } },
    { id: 'cc_soldier', x: 9, y: 2, lv: 28, tag: 'ambusher', ai: { type: 'hold', radius: 0 } },
    { id: 'cc_soldier', x: 11, y: 5, lv: 28, tag: 'ambusher', ai: { type: 'hold', radius: 0 } },
    { id: 'cc_archer', x: 11, y: 9, lv: 28, tag: 'ambusher', hardOnly: true, ai: { type: 'hold', radius: 0 } },
    { id: 'cc_soldier', x: 9, y: 8, lv: 28, tag: 'ambusher', hardOnly: true, ai: { type: 'hold', radius: 0 } },
  ],
  win: { text: '護送二位夫人過關' },
  lose: ['guanyu', 'hero', 'ganfuren', 'mifuren'],
  turnLimit: 18,
  par: WUGUAN_SWIFT,
  objectives: {
    win: '護送甘夫人、糜夫人走到最右邊發光的渡口，選「撤離」',
    lose: '關羽、軍師或任一位夫人撤退／超過 18 回合',
  },
  bonus: [
    { id: 'six', text: '擊敗孔秀、孟坦、韓福、卞喜四員守將', check: WUGUAN_SIX },
    { id: 'duels', text: '關羽單挑斬將兩次以上', check: state => state.stats.duelsWon >= 2 },
    { id: 'unhurt', text: '二位夫人毫髮無傷', check: WUGUAN_UNHURT },
    { id: 'swift', text: `${WUGUAN_SWIFT} 回合內獲勝`, check: state => state.turn <= WUGUAN_SWIFT },
    { id: 'treasure', text: '找到洛陽城外白馬寺的貝葉經', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    wuguan_six: WUGUAN_SIX(state),
    wuguan_unhurt: WUGUAN_UNHURT(state),
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'kongxiu',
      intro: [T('kongxiu', '沒有文書，就把兩位夫人留下當人質！'), T('guanyu', '你敢！')],
      win: [{ who: 'narrator', text: '孔秀挺槍來迎，只一個回合，就被青龍刀斬落馬下。' }],
      lose: [T('kongxiu', '哼，關羽也不過如此！'), T('guanyu', '……再來！')],
    },
    {
      hero: 'guanyu', foe: 'mengtan',
      intro: [T('mengtan', '關羽！吃我孟坦一刀！'), think('演義裡，孟坦想假裝敗逃，把雲長引到韓福的箭下……')],
      win: [{ who: 'narrator', text: '孟坦撥馬想逃，可是赤兔馬太快了——還沒跑出三步，就被追上斬了。' }],
      lose: [T('mengtan', '哈哈！來追我啊！'), T('guanyu', '……哼。')],
    },
    {
      hero: 'guanyu', foe: 'bianxi',
      intro: [T('bianxi', '關將軍一路辛苦，何必動刀動槍？'), T('guanyu', '你在寺裡埋伏刀斧手，還敢說這種話！')],
      win: [{ who: 'narrator', text: '卞喜掄起流星錘打來，被青龍刀一刀砍斷了鏈子，連人帶錘倒在關前。' }],
      lose: [T('bianxi', '流星錘的滋味如何？'), T('guanyu', '……雕蟲小技！')],
    },
  ],
  retreatLines: {
    hero: [think('關門……太多了……'), T('guanyu', '軍師！')],
    guanyu: [T('guanyu', '大哥……關某……')],
    ganfuren: [T('ganfuren', '叔叔……'), T('guanyu', '嫂嫂！')],
    mifuren: [T('mifuren', '啊——！'), T('guanyu', '嫂嫂！')],
    xz_soldier: [T('xz_soldier', '二將軍……我們先走一步了！')],
    kongxiu: [T('kongxiu', '沒有……文書……'), { who: 'narrator', text: '孔秀倒在了東嶺關前。' }],
    mengtan: [T('mengtan', '那匹紅馬……怎麼這麼快……')],
    hanfu: [T('hanfu', '我的箭……射中了啊……'), { who: 'narrator', text: '韓福倒在了洛陽城門下。' }],
    bianxi: [T('bianxi', '這……這不可能……'), { who: 'narrator', text: '卞喜倒在了汜水關前。' }],
    cc_soldier: [T('cc_soldier', '是關羽！快跑啊！')],
    cc_archer: [T('cc_soldier', '射、射不中！')],
    cc_rider: [T('cc_soldier', '追不上了……撤！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '往北的路上，一道關接著一道關。沒有丞相的文書，哪一道都不肯開。' },
          T('kongxiu', '要過東嶺關，就先過我孔秀這一關！'),
          T('guanyu', '嫂嫂，坐穩了。'),
          think('天書說：A closed gate opens for the brave.（緊閉的關門，為勇敢的人打開。）'),
        ] },
        { tip: '地圖上有三道城牆，每道牆上只有一扇緊閉的關門。打倒守關的將領，那扇門就會打開：東嶺關是孔秀，洛陽是韓福，汜水關是卞喜。' },
        { tip: '甘夫人、糜夫人由我們指揮，但不會打仗。帶她們穿過三道關門，走到最右邊發光的渡口，選「撤離」就能平安過河。兩位夫人都過河就獲勝；任何一位撤退就失敗！' },
      ],
    },
    {
      id: 'gate-dongling', when: { defeated: 'kongxiu' }, do: [
        { open: [WUGUAN_GATES.kongxiu] },
        { say: [{ who: 'narrator', text: '孔秀一倒，守關的兵嚇得打開了東嶺關的城門。' }] },
      ],
    },
    {
      id: 'cold-arrow', when: { enter: { who: 'guanyu', rect: [4, 0, 7, 11] } }, do: [
        { say: [
          { who: 'narrator', text: '關羽剛進洛陽地界，城門邊忽然飛來一支冷箭——' },
          T('hanfu', '中了！'),
          T('guanyu', '（一把拔出左臂上的箭）……鼠輩！'),
        ] },
        { shot: { by: 'hanfu', at: 'guanyu', share: 0.15 } },
        { tip: '韓福躲在城門邊放冷箭！打倒韓福，洛陽的城門就會打開。' },
      ],
    },
    {
      id: 'gate-luoyang', when: { defeated: 'hanfu' }, do: [
        { open: [WUGUAN_GATES.hanfu] },
        { say: [{ who: 'narrator', text: '韓福倒在城門下，洛陽的城門開了。' }] },
      ],
    },
    {
      id: 'temple', when: { enter: { who: OURS_WUGUAN, rect: [9, 0, 11, 11] } }, do: [
        { say: [
          { who: 'narrator', text: '汜水關外的鎮國寺裡，一位老和尚迎了出來，手裡的戒刀，悄悄指了指牆上的布幔。' },
          T('puqing', '將軍，還認得老僧嗎？我們是同鄉啊。……寺裡的布幔後面，風大得很。'),
          T('guanyu', '……多謝長老。'),
          T('bianxi', '被看穿了？刀斧手，給我殺！'),
        ] },
        { wake: 'ambusher' },
        { tip: '普淨長老識破了卞喜的埋伏！刀斧手從寺裡殺出來了——保護好兩位夫人。打倒卞喜，汜水關的城門就會打開。' },
      ],
    },
    {
      id: 'gate-sishui', when: { defeated: 'bianxi' }, do: [
        { open: [WUGUAN_GATES.bianxi] },
        { say: [{ who: 'narrator', text: '卞喜倒下，汜水關的城門開了。前面就是通往黃河的大路！' }] },
      ],
    },
    {
      id: 'pursuit', when: { turn: 6, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_rider', side: 'enemy', x: 0, y: 5, lv: 28, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 0, y: 7, lv: 28, notEasy: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '背後揚起一陣塵土——東嶺關的騎兵追上來了！' }] },
      ],
    },
    { id: 'gan-safe', when: { evacuated: 'ganfuren' }, do: [{ say: [T('ganfuren', '叔叔，我先上船了。你們也要快點來！')] }] },
    { id: 'mi-safe', when: { evacuated: 'mifuren' }, do: [{ say: [T('mifuren', '軍師，叔叔，船在等你們呢！')] }] },
    {
      id: 'across', when: { evacuated: true }, if: state => WUGUAN_LADIES.every(id => state.stats.evacuated.includes(id)), do: [
        { say: [{ who: 'narrator', text: '兩位夫人都平安上了船。' }, T('guanyu', '大哥……關某，就快到了。')] },
        { win: '二位夫人平安過關' },
      ],
    },
  ],
  report: {
    title: 'Scout Report · Five Passes',
    lines: [
      { en: 'Three gates stand on the road north.', zh: '往北的路上，有三道關門。' },
      { en: 'Each gate opens when its captain falls.', zh: '守將一倒下，那道門就會打開。' },
      { en: 'Keep the two ladies safe, and take them to the river.', zh: '保護好兩位夫人，帶她們到河邊。' },
      { en: 'On turn six, riders will come from behind.', zh: '第六回合，騎兵會從後面追來。' },
      { en: 'Long ago, a white horse carried old books to a temple near Luoyang.', zh: '很久以前，一匹白馬把古老的經書馱到洛陽附近的一座寺廟。' },
    ],
    glossary: {
      three: '三', gates: '關門（gate 的複數）', stand: '立著；站', on: '在……上；在……時', the: '這條；那個', road: '道路',
      north: '往北；北方', each: '每一個', gate: '門', opens: '打開', when: '當……的時候', its: '它的', captain: '守將；隊長',
      falls: '倒下', keep: '保持', two: '二', ladies: '夫人們（lady 的複數）', safe: '安全的', and: '而且；然後', take: '帶',
      them: '她們；他們', to: '到', river: '河', turn: '回合', six: '六', riders: '騎兵', will: '將會', come: '來',
      from: '從', behind: '後面', long: '長久地', ago: '以前', a: '一匹；一座', white: '白色的', horse: '馬',
      carried: '運送（carry 的過去式）', old: '古老的', books: '書（book 的複數）', temple: '寺廟', near: '在……附近',
    },
    questions: [
      {
        q: '根據軍情，很久以前，白馬把什麼馱到了寺廟？', options: ['一袋金子', '古老的經書', '一把寶劍', '兩位夫人'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了白馬寺的位置！',
      },
      {
        q: '第六回合，騎兵會從哪裡來？', options: ['前面的關門', '後面', '北邊的黃河', '寺廟裡'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了追兵出現的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十四章 · 古城斬蔡陽 ──────────────────────────────────────────────────
// Zhang Fei holds Gucheng and will not believe Guan Yu, who served Cao Cao,
// until he sees him cut down the general Cao's camp has sent: Cai Yang, who
// rides after him to avenge his nephew Qin Qi. Zhang Fei stands behind the
// barred gate (an ally who does not stir, ai 'still') and beats three rolls
// of the drum, three turns each: Cai Yang must fall before the third ends.
// He hunts Guan Yu (ai.prey) and Guan Yu may take him in single combat. His
// flag-bearer (a turncoat, willing from the start) knows Cai Yang came on his
// own: talked over by the strategist, he runs to the gate to tell Zhang Fei.
// Zhou Cang (trait 'bearer') fights harder at Guan Yu's side.
export const GUCHENG_DRUMS = 9;
const GUCHENG_DRUM = 3;
const GUCHENG_GATE = { x: 11, y: 5 };
const GUCHENG_WITNESS = state => (state.stats.turned || []).includes('cy_banner');
const GUCHENG_OLD_HANDS = state => state.units.filter(unit => unit.id === 'xz_soldier').every(unit => !unit.out);
export const GUCHENG = {
  id: 'gucheng',
  chapter: '第十四章',
  title: '古城斬蔡陽',
  en: 'Three Drums at Gucheng',
  bg: 'gucheng',
  map: [
    'mm.f...hh..Wvvv',
    'mv..f......W.v.',
    '...h...f...W.=.',
    '.f.....h...W.=.',
    '...........W.=v',
    '===========S===',
    '..h........W...',
    '.f...f.h...W.v.',
    '....h......W.v.',
    '.f.....f..hW.vv',
    'mm.....g...W...',
    'mmm.f....mmWmmm',
  ],
  // Xu Shao's old house at Pingyu, where the monthly verdicts were given.
  treasure: { x: 1, y: 1, item: 'yuedanReview' },
  // Where Cai Yang's rearguard comes up on turn 4.
  ambush: [{ x: 0, y: 2 }, { x: 0, y: 8 }, { x: 2, y: 0 }],
  deploy: [
    { id: 'guanyu', x: 9, y: 5, lv: 33, minLv: 33, mount: 'redhare' },
    { id: 'hero', x: 10, y: 6, lv: 32, minLv: 32 },
    { id: 'zhoucang', x: 9, y: 6, lv: 31, minLv: 31 },
    // The twenty-odd old hands from Xiapi who came all the way with Guan Yu.
    { id: 'xz_soldier', x: 10, y: 4, lv: 28 },
    { id: 'xz_soldier', x: 10, y: 7, lv: 28 },
    // Behind the gate with the drum: he will not lift a hand until he believes.
    { id: 'zhangfei', x: 14, y: 5, lv: 33 },
  ],
  allies: { xz_soldier: { type: 'charge' }, zhangfei: { type: 'still' } },
  turncoats: {
    cy_banner: { leaves: '奔向城門，向張飛說出真相' },
  },
  enemies: [
    // Cai Yang, his flag and his guard ride in on turn 2, straight for Guan Yu.
    { id: 'caiyang', x: 0, y: 5, lv: 33, ai: { type: 'charge', prey: 'guanyu', wakeTurn: 2 } },
    { id: 'cy_banner', x: 0, y: 4, lv: 28, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'cc_soldier', x: 1, y: 4, lv: 29, ai: { type: 'charge', wakeTurn: 2 } },
    { id: 'cc_soldier', x: 1, y: 6, lv: 29, notEasy: true, ai: { type: 'charge', wakeTurn: 2 } },
    // The vanguard, already at the gate.
    { id: 'cc_rider', x: 5, y: 3, lv: 29, ai: { type: 'charge' } },
    { id: 'cc_rider', x: 6, y: 7, lv: 29, ai: { type: 'charge' } },
    { id: 'cc_soldier', x: 6, y: 5, lv: 29, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_soldier', x: 6, y: 4, lv: 29, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_soldier', x: 6, y: 6, lv: 29, hardOnly: true, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_archer', x: 3, y: 2, lv: 29, ai: { type: 'guard', leash: 3, radius: 4 } },
    { id: 'cc_archer', x: 4, y: 8, lv: 29, notEasy: true, ai: { type: 'guard', leash: 3, radius: 4 } },
    { id: 'cc_rider', x: 0, y: 6, lv: 29, hardOnly: true, ai: { type: 'charge', wakeTurn: 2 } },
  ],
  win: { defeat: 'caiyang', text: '鼓聲未盡，斬了蔡陽' },
  lose: ['guanyu', 'hero'],
  turnLimit: GUCHENG_DRUMS,
  par: 4,
  objectives: {
    win: '在三通鼓打完以前，擊敗蔡陽',
    lose: `關羽或軍師撤退／三通鼓打完（超過 ${GUCHENG_DRUMS} 回合）`,
  },
  bonus: [
    { id: 'drum', text: `一通鼓還沒打完，就斬了蔡陽（${GUCHENG_DRUM} 回合內）`, check: state => state.turn <= GUCHENG_DRUM },
    { id: 'duel', text: '關羽單挑斬蔡陽', check: state => Boolean(state.flags.duel_caiyang) },
    { id: 'witness', text: '說服蔡陽的掌旗兵，向張飛說出真相', check: GUCHENG_WITNESS },
    { id: 'oldhands', text: '跟著關羽的徐州舊部都撐到最後', check: GUCHENG_OLD_HANDS },
    { id: 'treasure', text: '找到平輿舊宅裡的月旦評', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    gucheng_drum: state.turn <= GUCHENG_DRUM,
    gucheng_witness: GUCHENG_WITNESS(state),
  }),
  duels: [
    {
      hero: 'guanyu', foe: 'caiyang',
      intro: [
        T('caiyang', '關羽！還我外甥秦琪的命來！'),
        T('guanyu', '秦琪攔著關某不讓過河，是他自己找死。'),
        T('zhangfei', '（在城頭上大喊）擂鼓！給俺用力擂！'),
      ],
      win: [{ who: 'narrator', text: '鼓聲還沒落下，青龍刀已經一閃而過——蔡陽連人帶刀，跌下了馬。' }],
      lose: [T('caiyang', '哼！老夫的刀，可不是秦琪那種小輩比得上的！'), T('guanyu', '……有幾分本事。')],
    },
  ],
  retreatLines: {
    hero: [think('鼓聲……還在響……'), T('guanyu', '軍師！')],
    guanyu: [T('guanyu', '三弟……二哥沒有騙你……'), T('zhangfei', '二哥——！')],
    zhoucang: [T('zhoucang', '將軍……周倉先退一步……')],
    xz_soldier: [T('xz_soldier', '二將軍，我們撐不住了！')],
    caiyang: [T('caiyang', '秦琪……舅舅替你……'), { who: 'narrator', text: '蔡陽倒在了古城門前。' }],
    cy_banner: [T('cy_banner', '我、我只是拿旗子的啊……')],
    cc_soldier: [T('cc_soldier', '蔡將軍都打不過……快逃！')],
    cc_archer: [T('cc_soldier', '那把刀……太可怕了！')],
    cc_rider: [T('cc_soldier', '撤！快撤回許都！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '古城門前。城頭上，張飛讓人抬來一面大鼓，掄起了鼓槌。' },
          T('zhangfei', '二哥！第一通鼓——開始了！'),
          { who: 'narrator', text: '咚！咚！咚！' },
          T('caiyang', '關羽！今天老夫要拿你的人頭，祭我外甥秦琪！'),
          T('guanyu', '周倉，跟緊我。'),
          T('zhoucang', '是！將軍去哪裡，周倉就去哪裡！'),
          think('天書說：Before the third drum ends.（第三通鼓打完以前。）'),
        ] },
        { tip: `張飛在城頭擂鼓：每 ${GUCHENG_DRUM} 回合打完一通鼓，三通鼓（${GUCHENG_DRUMS} 回合）打完以前，一定要打倒蔡陽！蔡陽一心要找關羽報仇，會直接衝著關羽來——關羽攻擊他就能單挑。` },
        { tip: '蔡陽身邊的「掌旗兵」（頭上有「倒」字）知道蔡陽為什麼追來：讓軍師站到他身邊，選「勸降」，他就會跑到城下，把真相告訴張飛。周倉站在關羽身旁時，攻擊、防禦 +15%。' },
      ],
    },
    {
      id: 'drum-two', when: { turn: GUCHENG_DRUM + 1, phase: 'player' }, do: [
        { say: [T('zhangfei', '第二通鼓！二哥，你還在磨蹭什麼！'), { who: 'narrator', text: '咚！咚！咚！' }] },
      ],
    },
    {
      id: 'rearguard', when: { turn: GUCHENG_DRUM + 1, phase: 'enemy' }, do: [
        { spawn: [
          { id: 'cc_rider', side: 'enemy', x: 0, y: 2, lv: 29, ai: { type: 'charge' } },
          { id: 'cc_rider', side: 'enemy', x: 0, y: 8, lv: 29, notEasy: true, ai: { type: 'charge' } },
          { id: 'cc_soldier', side: 'enemy', x: 2, y: 0, lv: 29, hardOnly: true, ai: { type: 'charge' } },
        ] },
        { say: [{ who: 'narrator', text: '蔡陽的後隊，從西邊趕上來了！' }] },
      ],
    },
    {
      id: 'drum-three', when: { turn: GUCHENG_DRUM * 2 + 1, phase: 'player' }, do: [
        { say: [T('zhangfei', '第三通鼓了！再砍不下那老頭的腦袋，就別怪俺翻臉！'), { who: 'narrator', text: '咚！咚！咚！' }] },
        { tip: `最後一通鼓！第 ${GUCHENG_DRUMS} 回合結束以前，一定要打倒蔡陽！` },
      ],
    },
    {
      id: 'witness', when: { turned: 'cy_banner' }, do: [
        { say: [
          T('cy_banner', '張將軍！蔡將軍是聽說外甥被殺，自己帶兵追來報仇的——丞相根本不知道這件事！'),
          T('zhangfei', '……什麼？那、那二哥他……'),
        ] },
      ],
    },
    { id: 'caiyang-hurt', when: { hpBelow: ['caiyang', 0.5] }, do: [{ say: [T('caiyang', '可惡……老夫征戰一生，竟然……！')] }] },
    { id: 'gate', when: { defeated: 'caiyang' }, do: [{ open: [GUCHENG_GATE] }, { say: [T('zhangfei', '……二哥！')] }] },
  ],
  report: {
    title: 'Scout Report · Three Drums at Gucheng',
    lines: [
      { en: 'Zhang Fei will beat the drum three times.', zh: '張飛會擂三通鼓。' },
      { en: 'Before the third drum ends, Cai Yang must fall.', zh: '第三通鼓打完以前，蔡陽必須倒下。' },
      { en: 'His flag man knows why he came.', zh: '他的掌旗兵知道他為什麼來。' },
      { en: 'On turn four, more riders will come from the west.', zh: '第四回合，更多騎兵會從西邊來。' },
      { en: 'Long ago, two men near here talked about famous people on the first day of every month.', zh: '很久以前，這附近有兩個人，每個月的第一天都會評論有名的人物。' },
    ],
    glossary: {
      zhang: '張（姓）', fei: '飛（名字）', will: '將會', beat: '敲；擂', the: '這個；那個', drum: '鼓', three: '三', times: '次（time 的複數）',
      before: '在……以前', third: '第三', ends: '結束', cai: '蔡（姓）', yang: '陽（名字）', must: '必須', fall: '倒下',
      his: '他的', flag: '旗子', man: '人；男人', knows: '知道', why: '為什麼', he: '他', came: '來（come 的過去式）',
      on: '在……時', turn: '回合', four: '四', more: '更多的', riders: '騎兵', come: '來', from: '從', west: '西方',
      long: '長久地', ago: '以前', two: '二', men: '人們（man 的複數）', near: '在……附近', here: '這裡', talked: '談論（talk 的過去式）',
      about: '關於', famous: '有名的', people: '人們', first: '第一', day: '天', of: '……的', every: '每一個', month: '月',
    },
    questions: [
      {
        q: '根據軍情，很久以前那兩個人，每個月的第一天會做什麼？', options: ['擂鼓', '評論有名的人物', '渡過黃河', '上山打獵'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了平輿舊宅的位置！',
      },
      {
        q: '第四回合，騎兵會從哪裡來？', options: ['古城裡', '西邊', '南邊的山上', '東邊的城牆'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了蔡陽後隊趕到的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十五章 · 穰山之戰 ────────────────────────────────────────────────────
// Cao Cao, back from Guandu, meets Liu Bei below Rangshan. Cao keeps to his
// lines at the north edge with his guard; Xu Chu rides out on turn 2 after
// Zhao Yun (ai.prey) and may be met in single combat. Guan Yu and Zhang Fei
// wait in the woods on either flank (reserve) and burst out on turn 3, close
// by Cao's lines: Liu Bei's blow with both brothers beside the foe is the
// Peach Garden's support attack (state.stats.supports counts them). Gong
// Du's grain wagons stand at the south-west corner; on turn 2 riders come
// round from the west to strip them (ai 'plunder').
const RANGSHAN_SWIFT = 8;
const RANGSHAN_GRAIN = state => state.stats.plundered === 0;
const RANGSHAN_OATH = state => (state.stats.supports || 0) > 0;
export const RANGSHAN = {
  id: 'rangshan',
  chapter: '第十五章',
  title: '穰山之戰',
  en: 'The Battle of Rangshan',
  bg: 'rangshan',
  map: [
    'mmhh...=...hhmm',
    'mh...c.=.c...hm',
    'ff.....=.....ff',
    'ff.....=.....ff',
    'f......=......f',
    '.......=.......',
    '..h....=....h..',
    '.......=.......',
    '.......=.......',
    '.C.....=....r..',
    'CC.....=.......',
    'mC....c=c....mm',
  ],
  // The ruins of the village Zhang Heng came from, the man who built the earthquake vane.
  treasure: { x: 12, y: 9, item: 'seismoBall' },
  // Where Cao Cao's raiders come round for the grain on turn 2.
  ambush: [{ x: 0, y: 6 }, { x: 0, y: 7 }, { x: 0, y: 5 }],
  // A raider laden with grain has no heart left for a fight.
  spoils: { panic: 2 },
  deploy: [
    { id: 'liubei', x: 7, y: 10, lv: 33, minLv: 33 },
    { id: 'hero', x: 6, y: 10, lv: 33, minLv: 33 },
    { id: 'zhaoyun', x: 7, y: 8, lv: 34, minLv: 34 },
    { id: 'jianyong', x: 8, y: 10, lv: 31, minLv: 31 },
    { id: 'zhoucang', x: 5, y: 9, lv: 32, minLv: 32 },
    { id: 'guanping', x: 9, y: 9, lv: 30, minLv: 30 },
    // The Runan captains who took Liu Bei in.
    { id: 'liupi', x: 4, y: 10, lv: 31 },
    { id: 'gongdu', x: 2, y: 10, lv: 31 },
  ],
  guests: ['liupi', 'gongdu'],
  // In the woods on either flank until turn 3.
  reserve: [{ id: 'guanyu', lv: 34, minLv: 34, mount: 'redhare' }, { id: 'zhangfei', lv: 34, minLv: 34 }],
  enemies: [
    // Cao Cao at the head of his lines, with his guard.
    { id: 'caocao_sk', x: 7, y: 0, lv: 35, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'cc_soldier', x: 6, y: 1, lv: 29, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'cc_soldier', x: 8, y: 1, lv: 29, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'cc_archer', x: 7, y: 1, lv: 29, ai: { type: 'guard', leash: 1, radius: 4 } },
    { id: 'cc_archer', x: 2, y: 0, lv: 28, notEasy: true, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'cc_archer', x: 12, y: 0, lv: 28, notEasy: true, ai: { type: 'guard', leash: 2, radius: 4 } },
    // Xu Chu rides out for Zhao Yun on turn 2.
    { id: 'xuchu', x: 7, y: 4, lv: 34, ai: { type: 'charge', prey: 'zhaoyun', wakeTurn: 2 } },
    // The line across the field.
    { id: 'cc_soldier', x: 5, y: 4, lv: 28, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_soldier', x: 9, y: 4, lv: 28, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_archer', x: 4, y: 3, lv: 28, ai: { type: 'hold', radius: 4 } },
    { id: 'cc_archer', x: 10, y: 3, lv: 28, hardOnly: true, ai: { type: 'hold', radius: 4 } },
    { id: 'cc_rider', x: 3, y: 5, lv: 28, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'cc_rider', x: 11, y: 5, lv: 28, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'cc_soldier', x: 7, y: 3, lv: 29, hardOnly: true, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_rider', x: 12, y: 6, lv: 29, hardOnly: true, ai: { type: 'guard', leash: 3, radius: 3 } },
  ],
  win: { defeat: 'caocao_sk', text: '擊退曹操' },
  lose: ['liubei', 'hero'],
  turnLimit: 14,
  par: RANGSHAN_SWIFT,
  objectives: {
    win: '擊退曹操',
    lose: '劉備或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'duel', text: '趙雲單挑擊敗許褚', check: state => Boolean(state.flags.duel_xuchu) },
    { id: 'grain', text: '左下角的糧車一輛也沒被搶', check: RANGSHAN_GRAIN },
    { id: 'oath', text: '三兄弟並肩：劉備出手時，關羽或張飛一起援護攻擊', check: RANGSHAN_OATH },
    { id: 'swift', text: `${RANGSHAN_SWIFT} 回合內獲勝`, check: state => state.turn <= RANGSHAN_SWIFT },
    { id: 'treasure', text: '找到張衡故里的地動銅珠', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    rangshan_duel: Boolean(state.flags.duel_xuchu),
    rangshan_grain: RANGSHAN_GRAIN(state),
    rangshan_oath: RANGSHAN_OATH(state),
  }),
  duels: [
    {
      hero: 'zhaoyun', foe: 'xuchu',
      intro: [T('xuchu', '你就是常山趙子龍？來，跟我許褚比比力氣！'), T('zhaoyun', '子龍奉陪！')],
      win: [
        { who: 'narrator', text: '兩人大戰三十回合，許褚的刀越來越慢——趙雲一槍挑飛了他的頭盔。' },
        T('xuchu', '好、好快的槍……今天算你贏了！'),
      ],
      lose: [T('xuchu', '哈哈，痛快！再來！'), T('zhaoyun', '……好大的力氣。')],
    },
  ],
  retreatLines: {
    hero: [think('曹軍太多了……我撐不住了……'), T('liubei', '軍師！')],
    liubei: [T('liubei', '我……又輸給曹操了嗎……')],
    zhaoyun: [T('zhaoyun', '主公……子龍先退一步！')],
    jianyong: JIANYONG_OUT,
    zhoucang: [T('zhoucang', '將軍不在……周倉一個人扛不住了……')],
    guanping: [T('guanping', '父親……孩兒先退下了……')],
    guanyu: [T('guanyu', '大哥……關某……')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    liupi: [T('liupi', '主公，劉辟先退一步！')],
    gongdu: [T('gongdu', '糧車……就拜託大家了！')],
    caocao_sk: [T('caocao_sk', '劉備……我小看你了。全軍退後三十里！'), { who: 'narrator', text: '曹操退回了本陣。' }],
    xuchu: [T('xuchu', '仲康……今天先退下了！')],
    cc_soldier: [T('cc_soldier', '兩邊都有伏兵！快逃！')],
    cc_archer: [T('cc_soldier', '射、射不過來了！')],
    cc_rider: [T('cc_soldier', '撤！撤回本陣！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '穰山下，兩軍擺開了陣勢。' },
          T('caocao_sk', '仲康，去把那個大耳賊給我抓過來！'),
          T('xuchu', '誰敢來跟我許褚打一場？'),
          T('zhaoyun', '常山趙子龍在此！'),
          think('天書說：Hide two blades at his sides.（在他兩側藏兩把刀。）'),
        ] },
        { tip: '曹操坐鎮在北邊的本陣，打倒曹操就能獲勝！許褚第 2 回合會直接衝著趙雲來——讓趙雲攻擊他就能單挑。' },
        { tip: '關羽、張飛埋伏在兩邊的樹林裡，第 3 回合會殺出來。左下角是龔都守著的糧車（輜重車）：第 2 回合會有騎兵從西邊繞過來搶糧——站在車上，或把騎兵擋在半路！' },
      ],
    },
    {
      id: 'raiders', when: { turn: 2, phase: 'player' }, do: [
        { spawn: [
          { id: 'cc_rider', side: 'enemy', x: 0, y: 6, lv: 28, tag: 'raider', ai: { type: 'plunder' } },
          { id: 'cc_rider', side: 'enemy', x: 0, y: 7, lv: 28, tag: 'raider', ai: { type: 'plunder' } },
          { id: 'cc_rider', side: 'enemy', x: 0, y: 5, lv: 29, tag: 'raider', notEasy: true, ai: { type: 'plunder' } },
        ] },
        { say: [
          { who: 'narrator', text: '一隊曹軍騎兵從西邊繞了過來，直撲我們的糧車！' },
          T('gongdu', '有人來搶糧了！快來幫忙！'),
        ] },
      ],
    },
    {
      id: 'pincer', when: { turn: 3, phase: 'player' }, do: [
        { spawn: [
          { id: 'guanyu', side: 'player', x: 14, y: 3 },
          { id: 'zhangfei', side: 'player', x: 0, y: 3 },
        ] },
        { say: [
          T('guanyu', '關雲長在此！'),
          T('zhangfei', '燕人張翼德來也！曹賊，吃俺一矛！'),
          T('caocao_sk', '什麼？兩邊都有伏兵！'),
          { who: 'narrator', text: '曹軍沒想到樹林裡藏著人，陣腳一下子亂了。' },
          T('caocao_sk', '仲康！別管那個白袍將了，快回來護駕！'),
        ] },
        // Cao calls Xu Chu back to guard him, two steps before his lines.
        { order: { who: 'xuchu', ai: { type: 'guard', leash: 2, radius: 3, post: { x: 7, y: 2 }, prey: null } } },
        { buff: { who: 'cc_soldier', type: 'shaken', turns: 3 } },
        { buff: { who: 'cc_archer', type: 'shaken', turns: 3 } },
        { buff: { who: 'cc_rider', type: 'shaken', turns: 3 } },
        { tip: '關羽、張飛殺出來了！曹軍陣腳大亂，三個回合內攻擊力下降。劉備攻擊時，站在目標身旁的關羽、張飛會一起「援護攻擊」——三兄弟圍住曹操最划算！' },
      ],
    },
    { id: 'xuchu-down', when: { defeated: 'xuchu' }, do: [{ say: [T('caocao_sk', '連仲康都退下了……劉備身邊，竟然有這樣的人物。')] }] },
    { id: 'caocao-hurt', when: { hpBelow: ['caocao_sk', 0.5] }, do: [{ say: [T('caocao_sk', '大耳賊……竟然把我逼到這個地步！')] }] },
    { id: 'grain-lost', when: { plundered: true }, do: [{ say: [T('gongdu', '糟了，糧車被搶走了一輛！')] }] },
  ],
  report: {
    title: 'Scout Report · Rangshan',
    lines: [
      { en: 'Zhao Yun will hold the middle of the field.', zh: '趙雲會守住戰場的中央。' },
      { en: 'Guan Yu and Zhang Fei hide in the woods on both sides.', zh: '關羽和張飛埋伏在兩邊的樹林裡。' },
      { en: 'Keep the grain safe. An army cannot fight hungry.', zh: '保護好糧食。軍隊餓著肚子沒辦法打仗。' },
      { en: 'On turn two, riders will come from the west to take the grain.', zh: '第二回合，騎兵會從西邊來搶糧食。' },
      { en: 'Long ago, a man from this land made a machine that could feel the ground shake far away.', zh: '很久以前，這片土地上有一個人造了一台機器，能感覺到很遠的地方大地在搖晃。' },
    ],
    glossary: {
      zhao: '趙（姓）', yun: '雲（名字）', will: '將會', hold: '守住', the: '這個；那個', middle: '中間', of: '……的', field: '戰場；田野',
      guan: '關（姓）', yu: '羽（名字）', and: '和', zhang: '張（姓）', fei: '飛（名字）', hide: '躲藏；埋伏', in: '在……裡',
      woods: '樹林', on: '在……上；在……時', both: '兩邊的；兩個都', sides: '邊（side 的複數）', keep: '保持', grain: '糧食',
      safe: '安全的', an: '一支', army: '軍隊', cannot: '不能', fight: '打仗', hungry: '餓的', turn: '回合', two: '二',
      riders: '騎兵', come: '來', from: '從；來自', west: '西方', to: '去（做某事）', take: '拿走；搶', long: '長久地',
      ago: '以前', a: '一個；一台', man: '人；男人', this: '這', land: '土地', made: '做（make 的過去式）', machine: '機器',
      that: '（那個）……的', could: '能夠（can 的過去式）', feel: '感覺', ground: '地面；大地', shake: '搖晃', far: '遠的', away: '在遠處',
    },
    questions: [
      {
        q: '根據軍情，那台機器能感覺到什麼？', options: ['遠方的大地在搖晃', '明天會不會下雨', '敵軍藏在哪裡', '誰在說謊'], answer: 0,
        reward: 'treasure', rewardText: '天書在地圖上標出了張衡故里的位置！',
      },
      {
        q: '第二回合，騎兵會來做什麼？', options: ['送信', '搶糧食', '投降', '放火燒營'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了曹軍騎兵繞過來的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十五章 · 穰山突圍 ────────────────────────────────────────────────────
// Night. Runan has fallen behind Liu Bei and he is caught in the valley: Zhang
// He holds the pass on the road south, men wait in the woods to the west
// (tag 'ambusher'), and on turn 2 Gao Lan comes down from the north with
// torches. Liu Pi, an ally, holds the rear and will throw himself at Gao Lan
// (ai.prey, keep and fallBack all but nil) as he did in the novel, where he
// died: save him. Guan Yu, Zhang Fei, Guan Ping and Zhou Cang come back up
// the road from the south on turn 5 (reserve). Liu Bei (scenario.escort) wins
// the battle by leaving at the mouth of the valley.
const YEZOU_SWIFT = 10;
const YEZOU_LIUPI = state => state.units.some(unit => unit.id === 'liupi' && !unit.out);
const OURS_YEZOU = ['liubei', 'hero', 'zhaoyun', 'jianyong'];
export const YEZOU = {
  id: 'yezou',
  chapter: '第十五章',
  title: '穰山突圍',
  en: 'Breaking Out of Rangshan',
  bg: 'nightflight',
  night: true,
  map: [
    'mmm....=....mmm',
    'mm..c..=..c..mm',
    'm......=......m',
    'm.f....=....h.m',
    'mff....=......m',
    'mf.h...=...f..m',
    'mff..mm=mm....m',
    'mf...mm=mm..h.m',
    'mf...m.=.mmm..m',
    'mff..m.=.m....m',
    'm.f....=......m',
    'mmmm...=...mmmm',
  ],
  // The old field of Kunyang, where a falling star broke Wang Mang's host.
  treasure: { x: 1, y: 10, item: 'kunyangStone' },
  // Where Gao Lan's torches come over the ridge on turn 2.
  ambush: [{ x: 6, y: 0 }, { x: 7, y: 0 }, { x: 8, y: 0 }],
  // The mouth of the valley, and the road to Jingzhou.
  exits: [{ x: 6, y: 11 }, { x: 7, y: 11 }, { x: 8, y: 11 }],
  escort: ['liubei'],
  deploy: [
    { id: 'liubei', x: 7, y: 3, lv: 34, minLv: 34 },
    { id: 'hero', x: 6, y: 3, lv: 34, minLv: 34 },
    { id: 'zhaoyun', x: 7, y: 4, lv: 35, minLv: 35 },
    { id: 'jianyong', x: 8, y: 3, lv: 32, minLv: 32 },
    // Holding the rear, as he did that night.
    { id: 'liupi', x: 7, y: 1, lv: 31 },
  ],
  allies: { liupi: { type: 'hold', radius: 3, prey: 'gaolan', keep: 0.05, fallBack: 0 } },
  // Back up the road from the south on turn 5.
  reserve: [
    { id: 'guanyu', lv: 35, minLv: 35, mount: 'redhare' }, { id: 'zhangfei', lv: 35, minLv: 35 },
    { id: 'guanping', lv: 31, minLv: 31 }, { id: 'zhoucang', lv: 33, minLv: 33 },
  ],
  enemies: [
    // Zhang He in the pass.
    { id: 'zhanghe', x: 7, y: 9, lv: 34, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'cc_soldier', x: 6, y: 8, lv: 31, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'cc_soldier', x: 8, y: 8, lv: 31, ai: { type: 'guard', leash: 1, radius: 2 } },
    { id: 'cc_archer', x: 7, y: 10, lv: 31, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'cc_soldier', x: 6, y: 10, lv: 31, notEasy: true, ai: { type: 'guard', leash: 2, radius: 2 } },
    // The hill road to the east, watched by riders.
    { id: 'cc_rider', x: 12, y: 9, lv: 31, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'cc_archer', x: 12, y: 7, lv: 30, notEasy: true, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'cc_rider', x: 10, y: 10, lv: 31, hardOnly: true, ai: { type: 'guard', leash: 3, radius: 3 } },
    // The men in the woods to the west, who wait for us to walk in.
    { id: 'cc_soldier', x: 3, y: 8, lv: 30, tag: 'ambusher', ai: { type: 'hold', radius: 0 } },
    { id: 'cc_archer', x: 2, y: 10, lv: 30, tag: 'ambusher', ai: { type: 'hold', radius: 0 } },
    { id: 'cc_soldier', x: 4, y: 9, lv: 30, tag: 'ambusher', hardOnly: true, ai: { type: 'hold', radius: 0 } },
  ],
  win: { text: '劉備殺出重圍' },
  lose: ['liubei', 'hero'],
  turnLimit: 14,
  par: YEZOU_SWIFT,
  objectives: {
    win: '讓劉備走到最南邊發光的山口，選「撤離」',
    lose: '劉備或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'liupi', text: '劉辟撐到最後（改寫他的命運）', check: YEZOU_LIUPI },
    { id: 'duel', text: '趙雲單挑，一槍刺倒高覽', check: state => Boolean(state.flags.duel_gaolan) },
    { id: 'zhanghe', text: '擊退張郃', check: state => state.units.some(unit => unit.id === 'zhanghe' && unit.out) },
    { id: 'swift', text: `${YEZOU_SWIFT} 回合內突圍`, check: state => state.turn <= YEZOU_SWIFT },
    { id: 'treasure', text: '找到昆陽古戰場的隕石', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    yezou_liupi: YEZOU_LIUPI(state),
    yezou_duel: Boolean(state.flags.duel_gaolan),
  }),
  duels: [
    {
      hero: 'zhaoyun', foe: 'gaolan',
      intro: [T('gaolan', '白袍小將，給我閃開！'), T('zhaoyun', '想動主公，先過子龍這一關！')],
      win: [{ who: 'narrator', text: '趙雲挺槍躍馬，只一槍，就把高覽刺落馬下。' }],
      lose: [T('gaolan', '哈！常山趙子龍，也不過如此！'), T('zhaoyun', '……再來！')],
    },
  ],
  retreatLines: {
    hero: [think('天書的光……越來越暗了……'), T('liubei', '軍師！')],
    liubei: [T('liubei', '難道我劉備……今天就要死在這裡……')],
    zhaoyun: [T('zhaoyun', '主公……子龍無能……')],
    jianyong: JIANYONG_OUT,
    liupi: [T('liupi', '主公……劉辟……只能送你到這裡了……'), think('劉辟……和演義裡一樣……')],
    guanyu: [T('guanyu', '大哥……關某……')],
    zhangfei: [T('zhangfei', '可惡……大哥，俺先退一步！')],
    guanping: [T('guanping', '父親……孩兒先退下了……')],
    zhoucang: [T('zhoucang', '將軍……周倉扛不住了……')],
    zhanghe: [T('zhanghe', '劉備的部下……個個都這麼拚命……'), { who: 'narrator', text: '張郃退出了山口。' }],
    gaolan: [T('gaolan', '這……這是什麼槍法……'), { who: 'narrator', text: '高覽倒在了穰山的山路上。' }],
    cc_soldier: [T('cc_soldier', '擋、擋不住了！')],
    cc_archer: [T('cc_soldier', '太暗了，看不清楚！')],
    cc_rider: [T('cc_soldier', '撤！快撤！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '夜裡的穰山，四面八方都是曹軍的火把。' },
          T('liubei', '前有張郃，後有追兵……'),
          T('zhaoyun', '主公跟緊子龍！我們往南殺出去！'),
          T('liupi', '主公快走！後面的追兵，交給劉辟！'),
          think('劉辟……演義裡，他就是在這一夜戰死的。這一次，絕對不行！'),
          think('天書說：Run south. Do not look back.（往南跑，不要回頭。）'),
        ] },
        { tip: '讓劉備走到最南邊發光的山口，選「撤離」就能突圍成功！大路上的山口有張郃把守；西邊的樹林小路比較難走，東邊的山路也有騎兵看守。' },
        { tip: '劉辟是「友軍」，不聽我們指揮：追兵一到，他就會不顧性命地衝向敵將高覽。讓趙雲趕回去單挑高覽，或用回春替劉辟療傷，別讓他像演義裡一樣戰死！' },
      ],
    },
    {
      id: 'gaolan', when: { turn: 2, phase: 'player' }, do: [
        { spawn: [
          { id: 'gaolan', side: 'enemy', x: 7, y: 0, lv: 34, ai: { type: 'charge', prey: 'liubei' } },
          { id: 'cc_rider', side: 'enemy', x: 6, y: 0, lv: 31, ai: { type: 'charge', prey: 'liubei' } },
          { id: 'cc_rider', side: 'enemy', x: 8, y: 0, lv: 31, hardOnly: true, ai: { type: 'charge', prey: 'liubei' } },
        ] },
        { say: [
          { who: 'narrator', text: '北邊的山脊上，忽然亮起了一排火把——' },
          T('gaolan', '大耳賊，哪裡走！高覽來也！'),
          T('liupi', '主公快走！劉辟來擋住他！'),
        ] },
        { tip: '高覽從北邊追來了！趙雲攻擊高覽就能單挑。' },
      ],
    },
    {
      id: 'woods', when: { enter: { who: OURS_YEZOU, rect: [1, 6, 4, 10] } }, do: [
        { say: [{ who: 'narrator', text: '樹林裡忽然殺出一隊伏兵！' }, T('cc_soldier', '張將軍早就料到你們會走小路了！')] },
        { wake: 'ambusher' },
      ],
    },
    {
      id: 'brothers', when: { turn: 5, phase: 'player' }, do: [
        { spawn: [
          { id: 'guanyu', side: 'player', x: 4, y: 11 },
          { id: 'zhangfei', side: 'player', x: 10, y: 11 },
          { id: 'guanping', side: 'player', x: 5, y: 11 },
          { id: 'zhoucang', side: 'player', x: 9, y: 11 },
        ] },
        { say: [
          T('zhangfei', '大哥！俺們回來了！'),
          T('guanyu', '張郃！休傷我兄長！'),
          T('zhanghe', '關羽、張飛……來得好快！'),
        ] },
        { tip: '關羽、張飛、關平、周倉從南邊殺回來了！前後夾擊，打開山口！' },
      ],
    },
    { id: 'liupi-hurt', when: { hpBelow: ['liupi', 0.4] }, do: [{ say: [T('liupi', '主公……快走……'), think('劉辟撐不住了！')] }] },
    { id: 'zhanghe-hurt', when: { hpBelow: ['zhanghe', 0.5] }, do: [{ say: [T('zhanghe', '劉備的部下……個個都不要命了嗎？')] }] },
    {
      id: 'escape', when: { evacuated: 'liubei' }, do: [
        { say: [T('liubei', '大家快跟上！往南走！')] },
        { win: '劉備殺出重圍' },
      ],
    },
  ],
  report: {
    title: 'Scout Report · The Night at Rangshan',
    lines: [
      { en: 'Run south. The road out of the valley is the only way.', zh: '往南跑。走出山谷的那條路，是唯一的出路。' },
      { en: 'Zhang He holds the pass on the road.', zh: '張郃守著大路上的山口。' },
      { en: 'Men are hiding in the woods to the west.', zh: '西邊的樹林裡藏著伏兵。' },
      { en: 'On turn two, riders with torches will come from the north.', zh: '第二回合，舉著火把的騎兵會從北邊來。' },
      { en: 'Long ago, a falling star and a great storm saved a small army near here.', zh: '很久以前，在這附近，一顆流星和一場大風雨救了一支小小的軍隊。' },
    ],
    glossary: {
      run: '跑', south: '南方', the: '這條；那個', road: '道路', out: '出去', of: '……的；從……', valley: '山谷', is: '是', only: '唯一的',
      way: '路；方法', zhang: '張（姓）', he: '郃（名字）', holds: '守住', pass: '山口；關口', on: '在……上；在……時', men: '人們（man 的複數）',
      are: '是；正在', hiding: '躲藏（hide 的 -ing）', in: '在……裡', woods: '樹林', to: '在……（方向）', west: '西方', turn: '回合',
      two: '二', riders: '騎兵', with: '帶著', torches: '火把（torch 的複數）', will: '將會', come: '來', from: '從', north: '北方',
      long: '長久地', ago: '以前', a: '一顆；一場；一支', falling: '落下的', star: '星星', and: '和', great: '巨大的', storm: '暴風雨',
      saved: '救（save 的過去式）', small: '小的', army: '軍隊', near: '在……附近', here: '這裡',
    },
    questions: [
      {
        q: '根據軍情，很久以前，是什麼救了一支小小的軍隊？', options: ['一場大火', '一顆流星和一場大風雨', '一條大河', '一座城牆'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了昆陽古戰場的位置！',
      },
      {
        q: '第二回合，舉著火把的騎兵會從哪裡來？', options: ['南邊的山口', '北邊', '西邊的樹林', '東邊的山上'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了高覽追兵出現的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十六章 · 江夏討賊 ────────────────────────────────────────────────────
// Zhang Wu and Chen Sun rise at Jiangxia and rob the villages. A river runs
// down the middle of the field, crossed only by a bridge in the north and a
// ford in the south, but Zhang Wu rides the Dilu (mount 'dilu'), which leaps
// it anywhere. Rebel riders (ai 'plunder') come round on turn 2 for the
// villages on our side. Zhao Yun may meet Zhang Wu in single combat and win
// the horse; when Zhang Wu falls Chen Sun rides out to take it back.
const JIANGXIA_SWIFT = 8;
const JIANGXIA_VILLAGES = state => state.stats.plundered === 0;
const JIANGXIA_FEIDE = state => state.stats.downedBy?.chensun === 'zhangfei';
export const JIANGXIA = {
  id: 'jiangxia',
  chapter: '第十六章',
  title: '江夏討賊',
  en: 'Rebels at Jiangxia',
  bg: 'jiangxia',
  map: [
    'mmf..f.~..f.hmm',
    'mc.c...~.v...h.',
    'f......b.......',
    'f..h...~..f....',
    '..f....~.....v.',
    '.......~..h....',
    '..h...f~.......',
    'f......~...f...',
    '.f.....~.......',
    '...f..._..v....',
    'mm.....~....f..',
    'mmm..f.~...mmmm',
  ],
  // The terrace where Boya played for the only friend who understood him.
  treasure: { x: 13, y: 1, item: 'boyaZither' },
  // Where the raiders come round on turn 2.
  ambush: [{ x: 0, y: 2 }, { x: 0, y: 8 }, { x: 0, y: 5 }],
  deploy: [
    { id: 'liubei', x: 12, y: 8, lv: 35, minLv: 35 },
    { id: 'hero', x: 12, y: 9, lv: 35, minLv: 35 },
    { id: 'guanyu', x: 10, y: 5, lv: 36, minLv: 36, mount: 'redhare' },
    { id: 'zhangfei', x: 10, y: 8, lv: 36, minLv: 36 },
    { id: 'zhaoyun', x: 9, y: 7, lv: 36, minLv: 36 },
    { id: 'jianyong', x: 13, y: 7, lv: 33, minLv: 33 },
    { id: 'guanping', x: 11, y: 6, lv: 32, minLv: 32 },
    { id: 'zhoucang', x: 9, y: 6, lv: 34, minLv: 34 },
  ],
  enemies: [
    // Zhang Wu on the Dilu, who rides straight over the river at us.
    { id: 'zhangwu', x: 4, y: 5, lv: 35, mount: 'dilu', tag: 'chief', ai: { type: 'charge', wakeTurn: 2 } },
    // Chen Sun keeps the camp.
    { id: 'chensun', x: 2, y: 2, lv: 34, tag: 'chief', ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'jx_soldier', x: 5, y: 3, lv: 31, ai: { type: 'hold', radius: 3 } },
    { id: 'jx_soldier', x: 5, y: 7, lv: 31, ai: { type: 'hold', radius: 3 } },
    { id: 'jx_soldier', x: 6, y: 2, lv: 31, notEasy: true, ai: { type: 'hold', radius: 2 } },
    { id: 'jx_archer', x: 2, y: 4, lv: 31, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'jx_archer', x: 3, y: 8, lv: 31, notEasy: true, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'jx_rider', x: 3, y: 1, lv: 31, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'jx_soldier', x: 6, y: 9, lv: 31, hardOnly: true, ai: { type: 'hold', radius: 2 } },
    { id: 'jx_rider', x: 1, y: 6, lv: 32, hardOnly: true, ai: { type: 'charge', wakeTurn: 3 } },
  ],
  win: { defeat: 'chief', text: '討平江夏叛亂' },
  lose: ['liubei', 'hero'],
  turnLimit: 14,
  par: JIANGXIA_SWIFT,
  objectives: {
    win: '擊敗張武與陳孫',
    lose: '劉備或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'duel', text: '趙雲單挑擊敗張武，奪下的盧馬', check: state => Boolean(state.flags.duel_zhangwu) },
    { id: 'feide', text: '張飛親手擊敗陳孫', check: JIANGXIA_FEIDE },
    { id: 'villages', text: '河這一邊的村莊一個也沒被搶', check: JIANGXIA_VILLAGES },
    { id: 'swift', text: `${JIANGXIA_SWIFT} 回合內獲勝`, check: state => state.turn <= JIANGXIA_SWIFT },
    { id: 'treasure', text: '找到古琴臺上的高山流水琴', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    jiangxia_duel: Boolean(state.flags.duel_zhangwu),
    jiangxia_villages: JIANGXIA_VILLAGES(state),
    jiangxia_feide: JIANGXIA_FEIDE(state),
  }),
  duels: [
    {
      hero: 'zhaoyun', foe: 'zhangwu',
      intro: [T('zhangwu', '小白臉，你也想要我這匹馬？'), T('zhaoyun', '馬留下，人也留下！')],
      win: [
        { who: 'narrator', text: '只三回合，趙雲一槍把張武刺下馬來，伸手拉住了那匹好馬的韁繩。' },
        T('zhaoyun', '好馬！額頭上一顆白星……主公一定會喜歡。'),
      ],
      lose: [T('zhangwu', '哈哈！追得上我的馬再說！'), T('zhaoyun', '……好快的馬。')],
    },
  ],
  retreatLines: {
    hero: [think('叛軍太多了……我先退一步……'), T('liubei', '軍師！')],
    liubei: [T('liubei', '景升兄……備有負所託……')],
    guanyu: [T('guanyu', '大哥……關某先退一步。')],
    zhangfei: [T('zhangfei', '可惡，這群賊……大哥，俺先退一步！')],
    zhaoyun: [T('zhaoyun', '主公……子龍先退一步！')],
    jianyong: JIANYONG_OUT,
    guanping: [T('guanping', '父親……孩兒先退下了……')],
    zhoucang: [T('zhoucang', '將軍……周倉扛不住了……')],
    zhangwu: [T('zhangwu', '我的馬……我的馬啊……'), { who: 'narrator', text: '張武倒在了江邊。' }],
    chensun: [T('chensun', '馬……那匹馬……'), { who: 'narrator', text: '陳孫倒在了陣前。' }],
    jx_soldier: [T('jx_soldier', '打、打不過了！快逃！')],
    jx_archer: [T('jx_soldier', '箭射完了！撤！')],
    jx_rider: [T('jx_soldier', '快跑！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '江夏。張武、陳孫聚眾造反，到處搶劫百姓。' },
          T('zhangwu', '劉表派來的？哈，你們追得上我這匹馬嗎？'),
          T('zhaoyun', '主公，那匹馬額頭上有一顆白星……真是千里良駒！'),
          T('liubei', '好馬。可惜騎在賊人身上。'),
          think('天書說：Win the horse with the white star.（贏下那匹額頭有白星的馬。）'),
        ] },
        { tip: '張武騎著「的盧」：牠能一躍跳過河流，從哪裡都可能殺過來！讓趙雲攻擊張武就能單挑——打贏了，就能奪下的盧馬。' },
        { tip: '河上只有北邊的木橋和南邊的淺灘能過。第 2 回合會有叛軍騎兵從西邊繞過來，過河搶劫我們這一邊的村莊——守住橋和淺灘！' },
      ],
    },
    {
      id: 'raiders', when: { turn: 2, phase: 'player' }, do: [
        { spawn: [
          { id: 'jx_rider', side: 'enemy', x: 0, y: 2, lv: 31, tag: 'raider', ai: { type: 'plunder' } },
          { id: 'jx_rider', side: 'enemy', x: 0, y: 8, lv: 31, tag: 'raider', ai: { type: 'plunder' } },
          { id: 'jx_rider', side: 'enemy', x: 0, y: 5, lv: 31, tag: 'raider', notEasy: true, ai: { type: 'plunder' } },
        ] },
        { say: [
          { who: 'narrator', text: '一隊叛軍騎兵從西邊冒了出來，直奔河上的橋和淺灘！' },
          T('jianyong', '玄德，他們要去搶河這邊的村子！'),
        ] },
      ],
    },
    {
      id: 'zhangwu-down', when: { defeated: 'zhangwu' }, do: [
        { say: [
          T('chensun', '張武！……那匹馬！把那匹馬給我搶回來！'),
          T('zhangfei', '想搶馬？先問問俺這把蛇矛！'),
        ] },
        { order: { who: 'chensun', ai: { type: 'charge', prey: 'zhaoyun', awake: true } } },
      ],
    },
    { id: 'zhangwu-hurt', when: { hpBelow: ['zhangwu', 0.5] }, do: [{ say: [T('zhangwu', '可惡……我的馬再快，也躲不開嗎？')] }] },
    { id: 'village-lost', when: { plundered: true }, do: [{ say: [T('liubei', '可惡，百姓的村子被搶了……')] }] },
  ],
  report: {
    title: 'Scout Report · Jiangxia',
    lines: [
      { en: 'Zhang Wu rides a fine horse with a white star on its head.', zh: '張武騎著一匹好馬，馬頭上有一顆白星。' },
      { en: 'That horse can jump across the river.', zh: '那匹馬能跳過河。' },
      { en: 'Chen Sun stays in the camp on the other side.', zh: '陳孫待在對岸的營寨裡。' },
      { en: 'On turn two, riders will cross the river to rob the villages.', zh: '第二回合，騎兵會過河來搶劫村莊。' },
      { en: 'Long ago, a man played music here, and only one friend understood it.', zh: '很久以前，有一個人在這裡彈琴，只有一個朋友聽得懂。' },
    ],
    glossary: {
      zhang: '張（姓）', wu: '武（名字）', rides: '騎（ride 的第三人稱）', a: '一匹；一顆；一個', fine: '好的；出色的', horse: '馬',
      with: '帶著；有', white: '白色的', star: '星星', on: '在……上；在……時', its: '牠的', head: '頭', that: '那', can: '能夠',
      jump: '跳', across: '越過；橫過', the: '這條；那個', river: '河', chen: '陳（姓）', sun: '孫（名字）', stays: '待在（stay 的第三人稱）',
      in: '在……裡', camp: '營寨', other: '另一邊的', side: '邊', turn: '回合', two: '二', riders: '騎兵', will: '將會',
      cross: '越過；渡過', to: '去（做某事）', rob: '搶劫', villages: '村莊（village 的複數）', long: '長久地', ago: '以前',
      man: '人；男人', played: '演奏（play 的過去式）', music: '音樂', here: '這裡', and: '而且', only: '只有', one: '一個',
      friend: '朋友', understood: '聽懂（understand 的過去式）', it: '它',
    },
    questions: [
      {
        q: '根據軍情，很久以前，只有一個朋友聽得懂什麼？', options: ['他說的外國話', '他彈的音樂', '他畫的圖', '他寫的信'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了古琴臺的位置！',
      },
      {
        q: '第二回合，騎兵過河來做什麼？', options: ['送信', '搶劫村莊', '投降', '修橋'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了叛軍騎兵繞過來的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十六章 · 躍馬檀溪 ────────────────────────────────────────────────────
// The feast at Xiangyang. Cai Mao has barred the north, south and east gates;
// only the west gate stands open, because beyond it runs the Tan Stream,
// which nobody can cross. Liu Bei rides the Dilu (mount 'dilu'), which can
// leap it: he must get out of the hall, out of the west gate and over the
// stream (scenario.escort) while the strategist and Zhao Yun hold off Cai
// Mao's men. On turn 2 Cai Mao throws the north and south gates open and
// sends riders round after him. In the stream Liu Bei can be reached from
// the east bank alone, so whoever holds that bank shields him.
const TANXI_SWIFT = 3;
const TANXI_UNHURT = state => {
  const liubei = state.units.find(unit => unit.id === 'liubei');
  return Boolean(liubei && liubei.hp >= liubei.stats.maxHp);
};
const TANXI_ZILONG = state => state.units.some(unit => unit.id === 'zhaoyun' && !unit.out);
const TANXI_GATES = [{ x: 12, y: 1 }, { x: 12, y: 10 }];
export const TANXI = {
  id: 'tanxi',
  chapter: '第十六章',
  title: '躍馬檀溪',
  en: 'Leap over the Tan Stream',
  bg: 'tanxi',
  map: [
    'h.~~h..f..f...h',
    '..~~h....WWWSWW',
    '..~~..f..Wv..vW',
    '..~~...h.W....W',
    '..~~.f...W..ccW',
    '..~~=====G==ccS',
    '..~~..h..W.v..W',
    '..~~.f...W....W',
    '..~~...f.Wv..vW',
    '..~~h....W....W',
    '..~~.f...WWWSWW',
    'h.~~..f..h...f.',
  ],
  // Below Mount Jing, where Bian He found the stone that held the finest jade.
  treasure: { x: 5, y: 1, item: 'bianheJade' },
  // Where Cai Mao's riders come round the walls after the first turn.
  ambush: [{ x: 5, y: 0 }, { x: 5, y: 11 }, { x: 8, y: 0 }],
  // The far bank of the Tan Stream.
  exits: [{ x: 0, y: 3 }, { x: 0, y: 4 }, { x: 0, y: 5 }, { x: 0, y: 6 }, { x: 0, y: 7 }],
  escort: ['liubei'],
  deploy: [
    { id: 'liubei', x: 12, y: 5, lv: 35, minLv: 35, mount: 'dilu' },
    { id: 'hero', x: 12, y: 4, lv: 35, minLv: 35 },
    { id: 'zhaoyun', x: 10, y: 8, lv: 36, minLv: 36 },
    // Zhao Yun's three hundred men.
    { id: 'xz_soldier', x: 11, y: 8, lv: 31 },
    { id: 'xz_soldier', x: 10, y: 7, lv: 31 },
  ],
  allies: { xz_soldier: { type: 'charge' } },
  enemies: [
    // Cai Mao, who wants Liu Bei dead before Liu Biao names his heir.
    { id: 'caimao', x: 11, y: 2, lv: 36, ai: { type: 'charge', prey: 'liubei', wakeTurn: 2 } },
    // Swordsmen behind the screens of the hall.
    { id: 'jz_soldier', x: 13, y: 3, lv: 31, ai: { type: 'hold', radius: 2 } },
    { id: 'jz_soldier', x: 13, y: 6, lv: 31, ai: { type: 'hold', radius: 2 } },
    { id: 'jz_soldier', x: 11, y: 6, lv: 31, notEasy: true, ai: { type: 'hold', radius: 1 } },
    // The guards on the barred gates.
    { id: 'jz_soldier', x: 12, y: 2, lv: 31, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'jz_soldier', x: 12, y: 9, lv: 31, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'jz_archer', x: 13, y: 8, lv: 31, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'jz_archer', x: 10, y: 3, lv: 31, hardOnly: true, ai: { type: 'guard', leash: 2, radius: 4 } },
  ],
  win: { text: '躍馬過檀溪' },
  lose: ['liubei', 'hero'],
  turnLimit: 8,
  par: 4,
  objectives: {
    win: '讓劉備騎著的盧躍過檀溪，走到對岸發光的地方，選「撤離」',
    lose: '劉備或軍師撤退／超過 8 回合',
  },
  bonus: [
    { id: 'unhurt', text: '劉備毫髮無傷地躍過檀溪', check: TANXI_UNHURT },
    { id: 'swift', text: `${TANXI_SWIFT} 回合內躍過檀溪`, check: state => state.turn <= TANXI_SWIFT },
    { id: 'zilong', text: '趙雲撐到最後', check: TANXI_ZILONG },
    { id: 'treasure', text: '找到荊山腳下的璞玉', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    tanxi_unhurt: TANXI_UNHURT(state),
  }),
  retreatLines: {
    hero: [think('天書的光……越來越暗了……'), T('liubei', '軍師！')],
    liubei: [T('liubei', '難道我劉備……真的要死在襄陽……')],
    zhaoyun: [T('zhaoyun', '主公……子龍……'), think('子龍！')],
    xz_soldier: [T('xz_soldier', '趙將軍，我們撐不住了！')],
    caimao: [T('caimao', '可惡……劉備，算你走運！'), { who: 'narrator', text: '蔡瑁退回了城裡。' }],
    jz_soldier: [T('jz_soldier', '這、這仗跟說好的不一樣啊！')],
    jz_archer: [T('jz_soldier', '撤！')],
    jz_rider: [T('jz_soldier', '追不上了！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '襄陽的宴會上，伊籍舉著酒杯走到劉備身邊，低聲說了一句話。' },
          T('yiji', '請使君更衣。'),
          { who: 'narrator', text: '劉備會意，跟著他走到後園。' },
          T('yiji', '蔡瑁設下埋伏，要害使君！東、南、北三門都有重兵把守，只有西門可以走——快走！'),
          T('liubei', '伊先生……多謝！'),
          think('天書說：Go west. The water will not stop you.（往西走，河水擋不住你。）'),
        ] },
        { tip: '讓劉備走出西門，往西騎到檀溪。劉備騎著「的盧」：牠能跳過河流（每格河流移動力 2）。躍上對岸發光的地方，選「撤離」就獲勝！' },
        { tip: '其他人過不了檀溪。軍師和趙雲留下來擋住蔡瑁的追兵——軍師撤退也算失敗，別衝得太前面。' },
      ],
    },
    {
      id: 'pursuit', when: { turn: 1, phase: 'enemy' }, do: [
        { open: TANXI_GATES },
        { spawn: [
          { id: 'jz_rider', side: 'enemy', x: 5, y: 0, lv: 31, ai: { type: 'charge', prey: 'liubei' } },
          { id: 'jz_rider', side: 'enemy', x: 5, y: 11, lv: 31, ai: { type: 'charge', prey: 'liubei' } },
          { id: 'jz_rider', side: 'enemy', x: 8, y: 0, lv: 31, notEasy: true, ai: { type: 'charge', prey: 'liubei' } },
          { id: 'jz_archer', side: 'enemy', x: 7, y: 11, lv: 32, hardOnly: true, ai: { type: 'charge', prey: 'liubei' } },
        ] },
        { say: [
          T('caimao', '劉備跑了？打開南北兩門，給我追！'),
          { who: 'narrator', text: '北門和南門轟然打開，蔡瑁的騎兵繞過城牆，從兩邊包抄過來！' },
        ] },
        { tip: '追兵出現了！劉備站在檀溪裡時，敵人的步騎只能從東岸靠近他——先讓趙雲或軍師佔住岸邊，就能替他擋下追兵。' },
      ],
    },
    {
      id: 'stream', when: { enter: { who: 'liubei', rect: [0, 0, 4, 11] } }, do: [
        { say: [
          { who: 'narrator', text: '前面是一條溪，水流又急又深——檀溪。劉備策馬下水，的盧前蹄一陷，衣袍全被溪水浸濕了。' },
          T('liubei', '的盧，的盧！今日妨吾！'),
        ] },
        { tip: '只有的盧能跳過檀溪：走到對岸發光的地方，選「撤離」！' },
      ],
    },
    {
      id: 'leap', when: { evacuated: 'liubei' }, do: [
        { say: [
          { who: 'narrator', text: '那馬忽然從水中湧身而起，一躍三丈，飛上了西岸！' },
          T('caimao', '使君何故逃席？'),
          T('liubei', '我與你無冤無仇，你為什麼要害我？'),
          { who: 'narrator', text: '劉備撥轉馬頭，往西南去了。蔡瑁望著湍急的溪水，只能乾瞪眼。' },
        ] },
        { win: '躍馬過檀溪' },
      ],
    },
    { id: 'liubei-hurt', when: { hpBelow: ['liubei', 0.5] }, do: [{ say: [T('liubei', '軍師……備……還撐得住……'), think('玄德公！快帶他離開！')] }] },
  ],
  report: {
    title: 'Scout Report · Xiangyang',
    lines: [
      { en: 'Cai Mao has closed the north, south and east gates.', zh: '蔡瑁關上了北門、南門和東門。' },
      { en: 'Only the west gate is open.', zh: '只有西門是開著的。' },
      { en: 'Past the west gate runs the Tan Stream. Nobody can cross it.', zh: '出了西門，就是檀溪。誰也過不去。' },
      { en: "But Liu Bei's horse can jump over the water.", zh: '可是劉備的馬能跳過溪水。' },
      { en: 'Long ago, a man found a stone in these hills, and nobody believed it held jade.', zh: '很久以前，有一個人在這片山裡找到一塊石頭，可是沒有人相信裡面有玉。' },
    ],
    glossary: {
      cai: '蔡（姓）', mao: '瑁（名字）', has: '已經（have 的第三人稱）', closed: '關上（close 的過去分詞）', the: '這；那',
      north: '北方', south: '南方', and: '和', east: '東方', gates: '城門（gate 的複數）', only: '只有', west: '西方', gate: '城門',
      is: '是', open: '開著的', past: '經過；越過', runs: '流過（run 的第三人稱）', tan: '檀（溪名）', stream: '小溪',
      nobody: '沒有人', can: '能夠', cross: '越過；渡過', it: '它', but: '可是', liu: '劉（姓）', bei: '備（名字）',
      "bei's": '劉備的', horse: '馬', jump: '跳', over: '越過', water: '水', long: '長久地', ago: '以前', a: '一個；一塊',
      man: '人；男人', found: '找到（find 的過去式）', stone: '石頭', in: '在……裡', these: '這些', hills: '山丘（hill 的複數）',
      believed: '相信（believe 的過去式）', held: '包含（hold 的過去式）', jade: '玉',
    },
    questions: [
      {
        q: '根據軍情，很久以前，大家不相信那塊石頭裡有什麼？', options: ['黃金', '美玉', '寶劍', '一本書'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了荊山腳下的位置！',
      },
      {
        q: '哪一個城門是開著的？', options: ['北門', '南門', '東門', '西門'], answer: 3,
        reward: 'ambush', rewardText: '天書標出了蔡瑁追兵出現的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

// ─── 第十七章 · 八門金鎖陣 ──────────────────────────────────────────────────
// Cao Ren draws up his eight-gate golden-lock formation: an eight-sided ring
// of shields (walls) with a gate in each side. While it stands, his men inside
// the ring guard far better (scenario.lock). Shan Fu (Xu Shu) knows the way:
// in by the Gate of Life in the south-east corner, out by the Gate of View in
// the west, and the formation falls apart (step 'unlock'). Every other gate
// is a trap: whoever walks in finds men rising up around him.
const BAMEN_SWIFT = 9;
const BAMEN_SHENG = { x: 10, y: 8 };
const BAMEN_JING = { x: 3, y: 5 };
const BAMEN_RING = [3, 1, 11, 10];
const BAMEN_CLEAN = state => Boolean(state.flags.bamen_broken && !state.flags.bamen_wrong);
const OURS_BAMEN = ['liubei', 'hero', 'xushu', 'zhaoyun', 'guanyu', 'zhangfei', 'guanping', 'zhoucang'];
const at = spot => [spot.x, spot.y, spot.x, spot.y];
const unbroken = state => !state.lock?.broken;
// A wrong gate (傷、休、驚 wound; 杜、死 kill): men rise up on both sides of it.
const trap = (id, name, gate, outside, inside, lv = 32) => ({
  id: `trap-${id}`, when: { enter: { who: OURS_BAMEN, rect: at(gate) } }, if: unbroken, do: [
    { say: [
      { who: 'narrator', text: `陣門一轉，四面殺出伏兵——這是「${name}」！` },
      T('xushu', '走錯門了！快退出來，從東南角的生門進去！'),
    ] },
    { spawn: [
      { id: 'cc_soldier', side: 'enemy', x: outside.x, y: outside.y, lv, tag: 'trap', ai: { type: 'charge' } },
      { id: 'cc_soldier', side: 'enemy', x: inside.x, y: inside.y, lv, tag: 'trap', ai: { type: 'charge' } },
    ] },
    { flag: 'bamen_wrong' },
  ],
});
// The same officer must go in by the Gate of Life and out by the Gate of View.
const through = id => [
  { id: `sheng-${id}`, when: { enter: { who: id, rect: at(BAMEN_SHENG) } }, if: unbroken, do: [{ flag: `bamen_in_${id}` }] },
  {
    id: `jing-${id}`, when: { enter: { who: id, rect: at(BAMEN_JING) } }, if: state => Boolean(state.flags[`bamen_in_${id}`] && unbroken(state)), do: [
      { unlock: true },
      { panic: { rect: BAMEN_RING, turns: 2 } },
      { say: [
        { who: 'narrator', text: '生門進、景門出——整座金鎖陣像斷了線的珠子，一下子亂成一團！' },
        T('caoren', '什麼？陣……陣破了！'),
        T('xushu', '金鎖已開！主公，趁現在殺進去，擊退曹仁！'),
      ] },
      ...(id === 'zhaoyun' ? [{ flag: 'zilong_through' }] : []),
      { flag: 'bamen_broken' },
    ],
  },
];
export const BAMEN = {
  id: 'bamen',
  chapter: '第十七章',
  title: '八門金鎖陣',
  en: 'The Eight-Gate Golden Lock',
  bg: 'bamen',
  map: [
    '..f.h..=..h.f..',
    'f.....WGW.....f',
    '..h..W...W..h..',
    '.f..G.....G.f..',
    '...W.......W...',
    '...G...c...G...',
    '.h.W.......W.h.',
    '...W.......W...',
    '.f..G.....G..f.',
    '..h..W...W.....',
    '._....WGW......',
    'h~~f.........hh',
  ],
  // The ford on the White River, where Fan Li's people lived.
  treasure: { x: 1, y: 10, item: 'fanliSkiff' },
  // The five gates that are traps.
  ambush: [{ x: 11, y: 5 }, { x: 7, y: 1 }, { x: 7, y: 10 }, { x: 4, y: 8 }, { x: 4, y: 3 }],
  lock: { rect: BAMEN_RING },
  deploy: [
    { id: 'liubei', x: 13, y: 10, lv: 36, minLv: 36 },
    { id: 'hero', x: 12, y: 10, lv: 36, minLv: 36 },
    { id: 'xushu', x: 13, y: 9, lv: 35, minLv: 35 },
    { id: 'zhaoyun', x: 12, y: 9, lv: 37, minLv: 37 },
    { id: 'guanyu', x: 14, y: 8, lv: 37, minLv: 37, mount: 'redhare' },
    { id: 'zhangfei', x: 11, y: 11, lv: 37, minLv: 37 },
    { id: 'guanping', x: 14, y: 10, lv: 33, minLv: 33 },
    { id: 'zhoucang', x: 13, y: 11, lv: 35, minLv: 35 },
  ],
  enemies: [
    // Cao Ren at the heart of the formation.
    { id: 'caoren', x: 7, y: 5, lv: 37, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'cc_soldier', x: 6, y: 4, lv: 32, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 8, y: 7, lv: 32, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 6, y: 7, lv: 32, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 8, y: 4, lv: 32, notEasy: true, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_archer', x: 9, y: 3, lv: 32, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_archer', x: 5, y: 8, lv: 32, notEasy: true, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_rider', x: 7, y: 8, lv: 32, ai: { type: 'hold', radius: 2 } },
    { id: 'cc_soldier', x: 7, y: 2, lv: 32, hardOnly: true, ai: { type: 'hold', radius: 2 } },
    // Li Dian keeps the rear; a few more outside the ring.
    { id: 'lidian', x: 7, y: 0, lv: 35, ai: { type: 'guard', leash: 2, radius: 3 } },
    { id: 'cc_rider', x: 1, y: 2, lv: 32, ai: { type: 'guard', leash: 3, radius: 3 } },
    { id: 'cc_soldier', x: 1, y: 6, lv: 32, ai: { type: 'hold', radius: 3 } },
    { id: 'cc_archer', x: 13, y: 3, lv: 32, notEasy: true, ai: { type: 'guard', leash: 2, radius: 4 } },
    { id: 'cc_rider', x: 13, y: 1, lv: 33, hardOnly: true, ai: { type: 'guard', leash: 3, radius: 3 } },
  ],
  win: { defeat: 'caoren', text: '大破八門金鎖陣' },
  lose: ['liubei', 'hero'],
  turnLimit: 14,
  par: BAMEN_SWIFT,
  objectives: {
    win: '擊退曹仁',
    lose: '劉備或軍師撤退／超過 14 回合',
  },
  bonus: [
    { id: 'broken', text: '照單福的指示，從生門殺入、景門殺出，破了八門金鎖陣', check: state => Boolean(state.flags.bamen_broken) },
    { id: 'zilong', text: '趙雲親自從生門殺入、從景門殺出', check: state => Boolean(state.flags.zilong_through) },
    { id: 'clean', text: '破陣時一扇錯門也沒走', check: BAMEN_CLEAN },
    { id: 'swift', text: `${BAMEN_SWIFT} 回合內獲勝`, check: state => state.turn <= BAMEN_SWIFT },
    { id: 'treasure', text: '找到白河渡口的范蠡扁舟', check: state => Boolean(state.treasure?.found) },
  ],
  flags: state => ({
    bamen_broken: Boolean(state.flags.bamen_broken),
    bamen_zilong: Boolean(state.flags.zilong_through),
  }),
  retreatLines: {
    hero: [think('陣法……好可怕……'), T('liubei', '軍師！')],
    liubei: [T('liubei', '單福先生……備先退一步……')],
    xushu: [T('xushu', '單福失算了……主公，請小心！')],
    zhaoyun: [T('zhaoyun', '主公……子龍先退一步！')],
    guanyu: [T('guanyu', '大哥……關某先退一步。')],
    zhangfei: [T('zhangfei', '這什麼鬼陣！大哥，俺先退一步！')],
    guanping: [T('guanping', '父親……孩兒先退下了……')],
    zhoucang: [T('zhoucang', '將軍……周倉扛不住了……')],
    caoren: [T('caoren', '撤！全軍撤退！'), { who: 'narrator', text: '曹仁丟下陣勢，往北逃走了。' }],
    lidian: [T('lidian', '我早就說過……'), { who: 'narrator', text: '李典退出了戰場。' }],
    cc_soldier: [T('cc_soldier', '陣、陣破了！快逃！')],
    cc_archer: [T('cc_soldier', '看不清楚敵人從哪來！')],
    cc_rider: [T('cc_soldier', '撤！')],
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [
          { who: 'narrator', text: '曹仁在新野城外擺開了一座大陣，盾牌和長槍圍成八個角，每一面都留著一道門。' },
          T('caoren', '劉備！你認得我這陣嗎？'),
          T('xushu', '這叫「八門金鎖陣」。八門是休、生、傷、杜、景、死、驚、開。'),
          T('xushu', '從生門、景門、開門進去就吉；從傷門、驚門、休門進去就傷；從杜門、死門進去就亡。'),
          T('xushu', '這陣看起來嚴密，可惜中間少了主持的人。子龍將軍！從東南角的生門殺進去，往正西的景門殺出來——陣就會自己亂掉！'),
          think('天書說：In by the Gate of Life. Out by the west.（從生門進去，從西邊出來。）'),
        ] },
        { tip: '八門金鎖陣：站在陣裡的敵軍，防禦 +30%。讓一名武將從「東南角的生門」走進陣裡，再讓「同一名」武將走到「正西的景門」——陣就破了，陣中敵軍會大亂。' },
        { tip: '休門（正東）、驚門（正北）、傷門（正南）、杜門（西南）、死門（西北）是陷阱，走進去會冒出伏兵！單福有「料敵機先」：他自己和身旁 2 格內的友軍，防禦 +10%。' },
      ],
    },
    {
      id: 'sheng', when: { enter: { who: OURS_BAMEN, rect: at(BAMEN_SHENG) } }, if: unbroken, do: [
        { say: [T('xushu', '好！從生門進去了！就是這位將軍——穿過陣中，從正西的景門殺出去！')] },
      ],
    },
    ...OURS_BAMEN.flatMap(through),
    {
      id: 'jing-early', when: { enter: { who: OURS_BAMEN, rect: at(BAMEN_JING) } }, if: unbroken, do: [
        { say: [T('xushu', '景門是吉門，走這裡不會中埋伏。可是要破陣，得先從東南角的生門殺進去，再從這裡殺出來！')] },
      ],
    },
    {
      id: 'kai', when: { enter: { who: OURS_BAMEN, rect: at({ x: 10, y: 3 }) } }, if: unbroken, do: [
        { say: [T('xushu', '開門也是吉門，走這裡不會中埋伏。不過要破陣，得從東南角的生門進去。')] },
      ],
    },
    trap('xiu', '休門', { x: 11, y: 5 }, { x: 12, y: 5 }, { x: 10, y: 5 }),
    trap('jingmen', '驚門', { x: 7, y: 1 }, { x: 6, y: 0 }, { x: 7, y: 2 }),
    trap('shang', '傷門', { x: 7, y: 10 }, { x: 7, y: 11 }, { x: 7, y: 9 }),
    trap('du', '杜門', { x: 4, y: 8 }, { x: 3, y: 8 }, { x: 5, y: 7 }, 33),
    trap('si', '死門', { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 5, y: 4 }, 33),
    { id: 'caoren-hurt', when: { hpBelow: ['caoren', 0.5] }, do: [{ say: [T('caoren', '劉備身邊……什麼時候多了這樣的人？')] }] },
    { id: 'lidian-down', when: { defeated: 'lidian' }, do: [{ say: [T('caoren', '曼成！……可惡！')] }] },
  ],
  report: {
    title: 'Scout Report · The Golden Lock',
    lines: [
      { en: "Cao Ren's formation has eight gates.", zh: '曹仁的陣有八道門。' },
      { en: 'Go in by the Gate of Life in the south-east corner.', zh: '從東南角的「生門」進去。' },
      { en: 'Then fight your way out by the gate in the west.', zh: '然後從西邊的門殺出來。' },
      { en: 'Five of the other gates are traps. Do not go in there.', zh: '其他的門裡，有五道是陷阱，不要從那裡進去。' },
      { en: 'Long ago, a clever man from this land helped his king win, then sailed away on a small boat.', zh: '很久以前，這片土地上一個聰明的人幫國王打了勝仗，然後坐著一條小船離開了。' },
    ],
    glossary: {
      cao: '曹（姓）', ren: '仁（名字）', "ren's": '曹仁的', formation: '陣；陣形', has: '有', eight: '八', gates: '門（gate 的複數）',
      go: '走；去', in: '進去；在……裡', by: '經由', the: '這；那', gate: '門', of: '……的', life: '生命；生',
      south: '南', east: '東', corner: '角落', then: '然後', fight: '戰鬥', your: '你的', way: '路', out: '出去', west: '西方',
      other: '其他的', are: '是', five: '五', traps: '陷阱（trap 的複數）', do: '（助動詞）', not: '不', there: '那裡', long: '長久地', ago: '以前',
      a: '一個；一條', clever: '聰明的', man: '人；男人', from: '來自', this: '這', land: '土地', helped: '幫助（help 的過去式）',
      his: '他的', king: '國王', win: '贏', sailed: '航行（sail 的過去式）', away: '離開；遠去', on: '在……上', small: '小的', boat: '船',
    },
    questions: [
      {
        q: '根據軍情，很久以前那個聰明人幫國王打贏以後，做了什麼？', options: ['當了大官', '坐小船離開了', '回家種田', '寫了一本兵書'], answer: 1,
        reward: 'treasure', rewardText: '天書在地圖上標出了白河渡口的位置！',
      },
      {
        q: '要從哪一道門殺進陣裡？', options: ['正北的門', '東南角的生門', '正西的門', '西南角的門'], answer: 1,
        reward: 'ambush', rewardText: '天書標出了五道陷阱陣門的位置，另外多得 1 次「天命」（悔棋）！',
      },
    ],
  },
};

export const SCENARIOS = {
  zhuo: ZHUO, daxing: DAXING, qingzhou: QINGZHOU, yingchuan: YINGCHUAN, guangzong: GUANGZONG, quyang: QUYANG,
  openside: OPENSIDE, wancheng: WANCHENG, anxi: ANXI, yuyang: YUYANG, sishui: SISHUI, hulao: HULAO,
  panhe: PANHE, jieqiao: JIEQIAO, beihai: BEIHAI, xuzhou: XUZHOU, xuyi: XUYI, xiapi: XIAPI,
  pengcheng: PENGCHENG, xiaopeiflood: XIAOPEI_FLOOD, jieji: JIEJI, zhuancheng: ZHUANCHENG, liudai: LIUDAI, tushan: TUSHAN,
  baima: BAIMA, yanjin: YANJIN, wuguan: WUGUAN, gucheng: GUCHENG, rangshan: RANGSHAN, yezou: YEZOU,
  jiangxia: JIANGXIA, tanxi: TANXI, bamen: BAMEN,
};
