// Battle scenarios. Maps are rows of tile characters (see MAP_KEYS in
// classes.js), x to the right and y down. Events fire once when `when`
// matches; `do` steps can say lines, show tips, spawn units, wake sleepers,
// set flags or end the battle. Lines use { who, text } where `who` is a unit
// id, a SPEAKERS id or 'hero'; `think: true` marks the hero's inner voice.

const T = (who, text, extra = {}) => ({ who, text, ...extra });
const think = text => ({ who: 'hero', text, think: true });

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
    { id: 'hero', x: 5, y: 5, lv: 1 },
    { id: 'elder', x: 4, y: 2 },
    { id: 'lian', x: 6, y: 2 },
    { id: 'liubei', x: 8, y: 7, lv: 3 },
    { id: 'guanyu', x: 9, y: 7, lv: 5 },
    { id: 'zhangfei', x: 8, y: 6, lv: 5 },
    { id: 'militia', x: 7, y: 7, lv: 2 },
  ],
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
  },
  events: [
    {
      id: 'intro', when: { start: true }, do: [
        { say: [T('leihu', '怕什麼！對面才幾個人，給我上！把糧食統統搶回來！'), T('liubei', '雲長、翼德，先護住百姓！'), think('天書在發燙……試試看吧！')] },
        { tip: '點選我軍，藍格可以移動，外圈橘色斜紋是移動後能打到的地方。切換「原地攻擊」可看目前射程。劉備或主角撤退就會敗北，別讓他們衝在最前面。' },
      ],
    },
    { id: 'tip-evac', when: { turn: 1, phase: 'player' }, do: [{ tip: '「百姓」不會打仗。賊兵正忙著搶糧，趁這回合帶王老伯和阿蓮往右下角發光的撤離點走，到了選「撤離」就能平安離開。' }] },
    { id: 'tip-book', when: { turn: 2, phase: 'player' }, do: [{ tip: '主角選「天書」可以施展策略：答對英文單字發揮全力，選「全力詠唱」拼出單字，威力 ×1.4！答錯也能施放，只是威力減半。' }] },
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
    { id: 'hero', x: 5, y: 11, lv: 1, drill: 2 },
    { id: 'guanyu', x: 7, y: 10, lv: 5, drill: 1 },
    { id: 'zhangfei', x: 6, y: 9, lv: 5, drill: 1 },
    { id: 'militia', x: 5, y: 9, lv: 2, drill: 2 },
    { id: 'militia_archer', x: 4, y: 10, lv: 4 },
  ],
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
    { id: 'yt_rider', x: 2, y: 2, lv: 4, hardOnly: true, ai: { type: 'charge', wakeTurn: 3 } },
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
      intro: [T('cheng', '紅臉的，你是何人？'), T('guanyu', '河東關雲長。程遠志，可敢一戰？'), T('cheng', '好大的口氣！看刀！')],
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
    militia: [T('militia', '對不住，俺撐不住了！')],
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
        { tip: '敵將附近有「單挑」機會：讓張飛攻擊鄧茂、關羽攻擊程遠志。拿鋤頭的「流民」可以讓劉備或主角站在旁邊「招降」。' },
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

export const SCENARIOS = { zhuo: ZHUO, daxing: DAXING };
