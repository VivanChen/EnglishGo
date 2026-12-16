import { CLASSES } from './classes.js';
import { UNITS } from './units.js';

// How an attack plays in the battle scene (screens/BattleScene.jsx).
//
// The famous generals each have a signature art: their own move name, colour,
// effects, number of blows and battle cries. Other named officers fight with
// their class's art and still speak; the rank and file come on as a squad of
// three, without a word. Signatures are looked up by the unit's id and then by
// its name, so every Lü Bu (lubu, lubu_xz, lubu_xp) swings the same halberd.
//
// `vfx` names the effects the scene layers over the target, in order:
//   slash     one sweeping blade arc
//   crescent  a huge moon-shaped arc that cuts the whole screen
//   cross     two blades crossing in an X
//   thrusts   spear points stabbing in, one per blow
//   claws     three raking slashes, like a tiger's
//   ring      shockwave rings bursting out from the blow
//   quake     the ground cracks and dust flies up
//   flash     the screen goes dark and a single white line cuts it in two
//   dragon    a long ribbon of light coils round the target (a dragon, a serpent)
//   ghosts    afterimages trail the attacker's charge
//   arrow     one arrow with a long bright trail
//   volley    a rain of arrows
//   bolt      a bolt of lightning from above
//   pages     glowing pages of the Skybook whirl into a beam
// `style` is how the attacker closes in: dash (on foot), charge (a long
// gallop), shoot (stays put and looses) or cast (stays put and conjures).
// `weight: 'heavy'` shakes the whole scene on the blow.
export const VFX = ['slash', 'crescent', 'cross', 'thrusts', 'claws', 'ring', 'quake', 'flash', 'dragon', 'ghosts', 'arrow', 'volley', 'bolt', 'pages'];

export const SIGNATURES = {
  劉備: {
    move: '雙股連斬', en: 'Twin Sword Strike', color: '#f4d27a', vfx: ['cross'], hits: 2, style: 'dash',
    cry: ['為了天下蒼生！', '兄弟們，跟我上！'], crit: ['這一劍，為了百姓！'], hurt: ['唔……我還不能倒下！'],
  },
  關羽: {
    move: '青龍偃月斬', en: 'Green Dragon Crescent', color: '#3fd68f', vfx: ['dragon', 'crescent'], hits: 1, style: 'charge', weight: 'heavy',
    cry: ['關某在此！', '插標賣首之徒，報上名來！'], crit: ['看我青龍偃月刀！'], hurt: ['……區區小傷。'],
    support: ['大哥，關某來助你！', '兄長退後，此人交給我！'],
  },
  張飛: {
    move: '丈八蛇矛刺', en: 'Serpent Spear Barrage', color: '#ff8a3c', vfx: ['ring', 'thrusts'], hits: 3, style: 'dash', sound: 'roar',
    cry: ['燕人張翼德在此！', '哇呀呀呀——！'], crit: ['誰敢與我決一死戰！'], hurt: ['好小子，有兩下子！'],
    support: ['大哥閃開，看俺的！', '敢動我大哥？吃俺一矛！'],
  },
  hero: {
    move: '天書・破陣', en: 'Skybook Strike', color: '#8fe3ff', vfx: ['pages'], hits: 1, style: 'cast',
    cry: ['天書，請借我力量！', '讓我看看你的破綻……'], crit: ['就是現在！'], hurt: ['好險……天書還在發光。'],
  },
  趙雲: {
    move: '七探盤蛇', en: 'Seven Coiling Thrusts', color: '#d8ecff', vfx: ['ghosts', 'dragon', 'thrusts'], hits: 4, style: 'charge',
    cry: ['常山趙子龍在此！', '一身是膽，何懼之有！'], crit: ['看槍！'], hurt: ['這點傷，不算什麼！'],
  },
  呂布: {
    move: '方天畫戟・無雙', en: 'Peerless Halberd', color: '#ff3b3b', vfx: ['ghosts', 'crescent', 'ring'], hits: 1, style: 'charge', weight: 'heavy',
    cry: ['天下無人是我呂布的對手！', '螻蟻也敢擋我？'], crit: ['人中呂布，馬中赤兔！'], hurt: ['有意思……再來！'],
  },
  曹操: {
    move: '倚天一閃', en: 'Heaven Sword Flash', color: '#b9a6ff', vfx: ['flash'], hits: 1, style: 'dash',
    cry: ['吾之大業，豈容阻擋！', '來得好。'], crit: ['倚天之鋒，誰能擋之！'], hurt: ['哼，有膽量。'],
  },
  孫堅: {
    move: '古錠刀斬', en: 'Tiger Blade', color: '#ffb347', vfx: ['claws'], hits: 3, style: 'dash',
    cry: ['江東猛虎在此！', '孫文臺來也！'], crit: ['給我讓開！'], hurt: ['這點傷算什麼！'],
  },
  太史慈: {
    move: '百步穿楊', en: 'Hundred-Pace Arrow', color: '#fff1a0', vfx: ['arrow'], hits: 1, style: 'shoot',
    cry: ['看我一箭！', '百步之外，取你首級！'], crit: ['箭無虛發！'], hurt: ['唔……好險。'],
  },
  張遼: {
    move: '突騎破陣', en: 'Breakthrough Charge', color: '#8ec5ff', vfx: ['ghosts', 'slash', 'ring'], hits: 2, style: 'charge',
    cry: ['張文遠在此！', '擋我者死！'], crit: ['破陣！'], hurt: ['……不愧是名將。'],
  },
  許褚: {
    move: '虎癡猛擊', en: 'Tiger Fool Smash', color: '#ffcf6b', vfx: ['quake', 'ring'], hits: 1, style: 'dash', weight: 'heavy',
    cry: ['吃我一刀！', '誰敢動丞相！'], crit: ['給我倒下！'], hurt: ['不痛不痛！'],
  },
  徐晃: {
    move: '開山大斧', en: 'Mountain Splitter', color: '#d9a35c', vfx: ['slash', 'quake'], hits: 1, style: 'charge', weight: 'heavy',
    cry: ['徐公明在此！', '看斧！'], crit: ['開山！'], hurt: ['好硬的手……'],
  },
  夏侯惇: {
    move: '剛烈一擊', en: 'Fierce Strike', color: '#9aa8ff', vfx: ['slash', 'ring'], hits: 1, style: 'charge',
    cry: ['夏侯元讓在此！', '休想從我面前過去！'], crit: ['給我記住這一刀！'], hurt: ['哼，這點小傷！'],
  },
  顏良: {
    move: '河北名刀', en: 'Hebei Glaive', color: '#ffd24a', vfx: ['crescent'], hits: 1, style: 'charge',
    cry: ['河北顏良在此！', '誰敢上前送死？'], crit: ['河北名將，豈是虛名！'], hurt: ['好大的膽子！'],
  },
  文醜: {
    move: '鐵槍連刺', en: 'Iron Spear Flurry', color: '#ffae5c', vfx: ['thrusts'], hits: 3, style: 'charge',
    cry: ['文醜來也！', '給我兄弟償命！'], crit: ['刺穿你！'], hurt: ['可惡……！'],
  },
  華雄: {
    move: '關西大刀', en: 'Western Broadblade', color: '#ff7a5c', vfx: ['slash', 'ring'], hits: 1, style: 'charge', weight: 'heavy',
    cry: ['華雄在此！來一個死一個！', '還有誰敢來？'], crit: ['一刀兩斷！'], hurt: ['什麼？！'],
  },
  董卓: {
    move: '西涼霸王', en: 'Xiliang Tyrant', color: '#c9572e', vfx: ['quake'], hits: 1, style: 'charge', weight: 'heavy',
    cry: ['老夫的西涼鐵騎，天下無敵！', '跪下！'], crit: ['誰敢違抗老夫！'], hurt: ['大膽！'],
  },
  張角: {
    move: '黃天雷法', en: 'Yellow Heaven Thunder', color: '#ffe14a', vfx: ['bolt', 'ring'], hits: 1, style: 'cast',
    cry: ['蒼天已死，黃天當立！', '天雷，降下吧！'], crit: ['黃天之怒！'], hurt: ['我的道術……！'],
  },
  張寶: {
    move: '妖術・黑風', en: 'Black Wind Sorcery', color: '#b07aff', vfx: ['bolt'], hits: 2, style: 'cast',
    cry: ['風來！', '妖風起！'], crit: ['捲走他們！'], hurt: ['怎、怎麼會……'],
  },
  張梁: {
    move: '妖術・地裂', en: 'Earth Rend Sorcery', color: '#9be06a', vfx: ['quake', 'bolt'], hits: 1, style: 'cast',
    cry: ['大地啊，裂開吧！'], crit: ['黃天在上！'], hurt: ['哥哥們……'],
  },
  高順: {
    move: '陷陣破軍', en: 'Vanguard Breaker', color: '#c0c6d8', vfx: ['ghosts', 'cross'], hits: 2, style: 'dash',
    cry: ['陷陣之志，有死無生！'], crit: ['所攻無不破！'], hurt: ['……還站得住。'],
  },
  公孫瓚: {
    move: '白馬義從', en: 'White Horse Volunteers', color: '#f4f8ff', vfx: ['ghosts', 'volley'], hits: 3, style: 'charge',
    cry: ['白馬義從，隨我衝鋒！'], crit: ['踏破他們！'], hurt: ['可惡……'],
  },
  紀靈: {
    move: '三尖兩刃刀', en: 'Trident Blade', color: '#e0b06a', vfx: ['cross'], hits: 2, style: 'charge',
    cry: ['紀靈在此！', '仲家大將，豈容小覷！'], crit: ['斬！'], hurt: ['好厲害……'],
  },
  周倉: {
    move: '扛刀猛劈', en: 'Bearer\'s Cleave', color: '#a8c46a', vfx: ['slash', 'quake'], hits: 1, style: 'dash', weight: 'heavy',
    cry: ['周倉在此！', '敢擋關將軍的路？'], crit: ['給我趴下！'], hurt: ['這點傷，扛得住！'],
  },
  關平: {
    move: '虎子連槍', en: 'Tiger Cub Spear', color: '#7fe0a8', vfx: ['ghosts', 'thrusts'], hits: 2, style: 'charge',
    cry: ['關平在此！', '父親，看孩兒的！'], crit: ['不負關家之名！'], hurt: ['還沒完呢！'],
  },
  蔡陽: {
    move: '老將大刀', en: 'Veteran\'s Glaive', color: '#8fa2c8', vfx: ['slash', 'ring'], hits: 1, style: 'charge', weight: 'heavy',
    cry: ['還我外甥命來！', '老夫征戰一生，會怕你？'], crit: ['砍下你的頭！'], hurt: ['好小子……！'],
  },
  張郃: {
    move: '巧變槍陣', en: 'Shifting Spear', color: '#9ec4ff', vfx: ['ghosts', 'cross', 'thrusts'], hits: 3, style: 'charge',
    cry: ['張儁乂在此！', '前後都是死路，投降吧！'], crit: ['破綻在這裡！'], hurt: ['……有點本事。'],
  },
  高覽: {
    move: '破營突刺', en: 'Camp-breaker Thrust', color: '#c98a6a', vfx: ['thrusts', 'ring'], hits: 2, style: 'charge',
    cry: ['高覽來也！', '大耳賊，哪裡走！'], crit: ['刺穿你！'], hurt: ['可惡……！'],
  },
  張武: {
    move: '躍馬突槍', en: 'Leaping Lance', color: '#b58ad8', vfx: ['thrusts', 'ring'], hits: 2, style: 'charge',
    cry: ['我這匹馬，天下第一！', '江夏是我的地盤！'], crit: ['刺穿你！'], hurt: ['好險……！'],
  },
  陳孫: {
    move: '奪馬劈斬', en: 'Horse-thief Hack', color: '#a07ab8', vfx: ['slash'], hits: 1, style: 'charge', weight: 'heavy',
    cry: ['把那匹馬還來！', '殺啊！'], crit: ['砍死你！'], hurt: ['哎喲！'],
  },
  蔡瑁: {
    move: '襄陽槍', en: 'Xiangyang Spear', color: '#9a7ac8', vfx: ['thrusts', 'cross'], hits: 2, style: 'charge',
    cry: ['劉備，你走不了了！', '在荊州，是我蔡家說了算！'], crit: ['拿下！'], hurt: ['可惡……！'],
  },
  單福: {
    move: '擊劍破陣', en: 'Formation-breaking Sword', color: '#8fd0ff', vfx: ['cross', 'ghosts'], hits: 3, style: 'dash',
    cry: ['陣有生門，人有破綻！', '單福在此！'], crit: ['看穿了！'], hurt: ['這一招……我料到了。'],
  },
  曹仁: {
    move: '金鎖大刀', en: 'Golden-lock Saber', color: '#c8a84a', vfx: ['slash', 'quake'], hits: 1, style: 'charge', weight: 'heavy',
    cry: ['曹子孝在此！', '我的金鎖陣，誰破得了？'], crit: ['斬！'], hurt: ['……有點本事。'],
  },
  李典: {
    move: '儒將長戟', en: 'Scholar\'s Halberd', color: '#7fa2c8', vfx: ['thrusts'], hits: 2, style: 'dash',
    cry: ['李曼成在此！', '穩住陣腳！'], crit: ['破綻在這！'], hurt: ['果然不能小看……'],
  },
};

// A tactic's effects over its band, in its owner's colour.
export const TACTIC_ARTS = {
  sweep: { color: SIGNATURES.關羽.color, vfx: ['dragon', 'crescent'], hits: 1 },
  roar: { color: SIGNATURES.張飛.color, vfx: ['ring', 'quake'], hits: 1 },
  inspire: { color: SIGNATURES.劉備.color, vfx: ['ring'], hits: 1 },
  ward: { color: SIGNATURES.hero.color, vfx: ['pages', 'ring'], hits: 1 },
};

// The strategist's strategies against the foe (data/spells.js) in the battle
// scene. Each opens with the Skybook falling open and the chanted word written
// out in gold; a word spelled out in full (SPELL_POWER.full) calls up the grand
// form, a missed one only a weak flicker. `vfx` (and `grandVfx`) for strategies:
//   flames   tongues of fire bursting up round the target, with embers
//   phoenix  a phoenix of fire sweeping across the stage into the target
//   storm    the sky goes dark and stormy
//   bolts    forked lightning striking down, one bolt per blow
//   dragon   a dragon of lightning diving out of the clouds
//   chains   golden chains shooting in and coiling round the target
//   seal     a great golden seal stamped over the bound foe
// Every strategy also turns a magic circle under the caster and the target.
export const SPELL_ARTS = {
  fire: {
    move: '烈火', en: 'Fire', grand: '火鳳燎原', grandEn: 'Phoenix Blaze', color: '#ff8a3c', hits: 3,
    vfx: ['flames'], grandVfx: ['phoenix', 'flames'],
    cry: ['烈火，燒盡眼前之敵！', '風起了——燒吧！'], grandCry: ['以天書之名，火鳳降臨！'],
  },
  thunder: {
    move: '落雷', en: 'Thunder', grand: '九天雷龍', grandEn: 'Thunder Dragon', color: '#9fd8ff', hits: 2,
    vfx: ['storm', 'bolts'], grandVfx: ['storm', 'dragon', 'bolts'],
    cry: ['九天之雷，聽我號令！', '雷霆萬鈞——落！'], grandCry: ['雷龍啊，從九天之上降下吧！'],
  },
  bind: {
    move: '定身', en: 'Bind', grand: '天書金鎖', grandEn: 'Golden Chains', color: '#ffd76a', hits: 0,
    vfx: ['chains'], grandVfx: ['chains', 'seal'],
    cry: ['天書金鎖，給我定！', '別想再往前一步！'], grandCry: ['天書為鎖，萬象皆定！'],
  },
};
// What a foe caught in the chains cries out.
export const BOUND_LINES = ['動、動不了了……！', '這是什麼妖術！', '可惡，給我鬆開！'];

// The art a strategy's effect plays with in the battle scene, or null for the
// strategies cast on our own side.
export function spellArtOf(fx) {
  const art = SPELL_ARTS[fx?.spell];
  if (!art) return null;
  const grand = fx.power >= 1.4, weak = fx.power < 1;
  return {
    spell: fx.spell, color: art.color, hits: art.hits, style: 'cast', signature: true, grand, weak,
    move: grand ? art.grand : art.move, en: grand ? art.grandEn : art.en, vfx: grand ? art.grandVfx : art.vfx,
    weight: grand ? 'heavy' : undefined, cry: grand ? art.grandCry : art.cry,
  };
}

// Each class's own art, for named officers without a signature and for the
// rank and file. Soldiers do not get the move name's English.
export const CLASS_ARTS = {
  foot: { move: '近身交鋒', en: 'Close Combat', color: '#ffe1a0', vfx: ['slash'], hits: 1, style: 'dash' },
  horse: { move: '突騎衝鋒', en: 'Cavalry Charge', color: '#ffd38a', vfx: ['slash'], hits: 1, style: 'charge' },
  bow: { move: '引弓放矢', en: 'Arrow Shot', color: '#fff3c0', vfx: ['arrow'], hits: 1, style: 'shoot' },
  horsebow: { move: '馬上騎射', en: 'Mounted Archery', color: '#fff3c0', vfx: ['volley'], hits: 2, style: 'shoot' },
  mage: { move: '符光破陣', en: 'Talisman Light', color: '#b9f0ff', vfx: ['bolt'], hits: 1, style: 'cast' },
};

// What a named officer without a signature shouts, by kind.
const CLASS_LINES = {
  foot: { cry: ['看刀！', '吃我一擊！'], crit: ['就是這裡！'], hurt: ['唔……！', '可惡……！'] },
  horse: { cry: ['衝啊！', '駕！'], crit: ['擋我者死！'], hurt: ['唔……！', '好險！'] },
  bow: { cry: ['看箭！', '放箭！'], crit: ['正中紅心！'], hurt: ['唔……！'] },
  mage: { cry: ['急急如律令！'], crit: ['敕！'], hurt: ['唔……！'] },
};
const COUNTER_LINES = ['還你一擊！', '休想得逞！', '看招！'];

const kindOf = unit => (unit.cls === 'horsebow' ? 'horsebow' : CLASSES[unit.cls]?.kind || 'foot');
const linesKind = unit => (kindOf(unit) === 'horsebow' ? 'bow' : kindOf(unit) === 'civ' ? 'foot' : kindOf(unit));

// A named officer (one with a war banner) as against the rank and file.
export function isOfficer(unit) {
  const template = UNITS[unit.id];
  return Boolean(template && !template.generic && template.cls !== 'civilian' && !/^(yt_|refugee|paper_)/.test(unit.id));
}

export const signatureOf = unit => SIGNATURES[unit.id] || (isOfficer(unit) ? SIGNATURES[UNITS[unit.id]?.name] : null) || null;

// The art this unit attacks with: its signature, or its class's.
export function artOf(unit) {
  const signature = signatureOf(unit);
  if (signature) return { ...signature, signature: true };
  return { ...(CLASS_ARTS[kindOf(unit)] || CLASS_ARTS.foot), signature: false };
}

// What the unit says when it strikes (cry), strikes hard (crit), strikes back
// (counter), joins a brother's blow (support) or is hurt (hurt). The rank and file say nothing. `seed` picks
// among the lines so the same officer does not repeat himself every blow.
export function lineFor(unit, kind, seed = 0) {
  if (!isOfficer(unit)) return null;
  const own = signatureOf(unit) || {};
  const pool = CLASS_LINES[linesKind(unit)] || CLASS_LINES.foot;
  const lines = kind === 'counter' ? (own.cry?.length ? [...own.cry, ...COUNTER_LINES] : COUNTER_LINES)
    : own[kind]?.length ? own[kind] : pool[kind] || pool.cry;
  return lines[Math.abs(seed) % lines.length];
}

// The battle scene's backdrop for the ground the blow lands on.
const BACKDROPS = {
  forest: 'forest', bigtree: 'forest',
  hill: 'mountain', mountain: 'mountain',
  river: 'river', ford: 'river', bridge: 'river', flood: 'river', breach: 'river', roof: 'river',
  village: 'village', ruins: 'village',
  wall: 'castle', gate: 'castle', shut: 'castle',
  camp: 'camp', yurt: 'camp',
};
export const BACKDROP_IDS = ['plain', 'forest', 'mountain', 'river', 'village', 'castle', 'camp'];
export const backdropOf = terrain => BACKDROPS[terrain] || 'plain';
