// The six fighters. Each has a passive that changes how answers land and a
// special that fires when its energy bar is full.
//   hp       starting health
//   power    damage multiplier for every hit
//   stun     how long a wrong answer locks the panel (ms)
//   quick    answering within this many ms counts as a quick hit
//   combo    damage added per combo step (capped at five steps)
//   charge   energy multiplier
export const FIGHTERS = {
  blaze: {
    en: 'Blaze', zh: '烈焰虎', element: 'fire', color: '#ff7a1a', glow: '#ffd166',
    hp: 100, power: 1.15,
    passive: '火爆拳：每一擊傷害 +15%。',
    special: { id: 'flame', en: 'Flame Rush', zh: '烈焰猛擊', text: '一記火焰重拳，造成 28 點傷害，會打穿護盾。' },
  },
  frost: {
    en: 'Frost', zh: '冰晶狐', element: 'ice', color: '#5bc8f5', glow: '#d6f4ff',
    hp: 100, stun: 600,
    passive: '冷靜：答錯只會停 0.6 秒（別人是 1.2 秒）。',
    special: { id: 'freeze', en: 'Deep Freeze', zh: '冰封', text: '把對手的答題區凍住 3.5 秒，再造成 8 點傷害。' },
  },
  volt: {
    en: 'Volt', zh: '雷電兔', element: 'thunder', color: '#ffd400', glow: '#8ee8ff',
    hp: 90, quick: 3000,
    passive: '快手：3 秒內答對都算「快攻」（別人是 2 秒），但血量 90。',
    special: { id: 'overcharge', en: 'Overcharge', zh: '超充電', text: '接下來 3 次攻擊傷害變兩倍。' },
  },
  grove: {
    en: 'Grove', zh: '森林熊', element: 'leaf', color: '#4cb04f', glow: '#d7f5b1',
    hp: 125, power: 0.9,
    passive: '厚皮：血量 125，但每一擊傷害 −10%。',
    special: { id: 'bloom', en: 'Blossom Heal', zh: '花之祝福', text: '回復 30 點血量。' },
  },
  aero: {
    en: 'Aero', zh: '旋風鷹', element: 'wind', color: '#3fb8c9', glow: '#e3fbff',
    hp: 100, combo: 0.15,
    passive: '連擊大師：連擊加成更快累積（每段 +15%）。',
    special: { id: 'barrier', en: 'Wind Barrier', zh: '旋風護盾', text: '擋下對手接下來的 2 次攻擊。' },
  },
  shade: {
    en: 'Shade', zh: '影子貓', element: 'shadow', color: '#8a5cf6', glow: '#e3d3ff',
    hp: 100, charge: 1.3,
    passive: '蓄能：必殺技能量累積快 30%。',
    special: { id: 'steal', en: 'Shadow Steal', zh: '暗影偷襲', text: '造成 12 點傷害，並偷走對手一半的必殺技能量。' },
  },
};

export const FIGHTER_IDS = Object.keys(FIGHTERS);

export const BASE = { hp: 100, power: 1, stun: 1200, quick: 2000, combo: 0.1, charge: 1 };

export const fighterStat = (id, stat) => FIGHTERS[id]?.[stat] ?? BASE[stat];

export const STAGES = {
  rooftop: { en: 'Sunset Rooftop', zh: '夕陽屋頂' },
  bamboo: { en: 'Bamboo Dojo', zh: '竹林道場' },
  stars: { en: 'Starlight Arena', zh: '星光擂台' },
};
export const STAGE_IDS = Object.keys(STAGES);

// How the computer plays. It reads each question for `think` ms (a range),
// then answers right with probability `accuracy`.
export const CPU_LEVELS = {
  easy: { en: 'Rookie', zh: '新手', think: [3600, 6200], accuracy: 0.66, text: '慢慢想、常常答錯，適合第一次玩。' },
  normal: { en: 'Fighter', zh: '好手', think: [2500, 4400], accuracy: 0.8, text: '速度和你差不多，要專心才贏得了。' },
  hard: { en: 'Champion', zh: '冠軍', think: [1600, 3000], accuracy: 0.9, text: '又快又準，給單字高手的挑戰。' },
};

const ART_ROOT = '/images/word-clash';
export const fighterArt = id => `${ART_ROOT}/fighters/${id}.webp`;
export const stageArt = id => `${ART_ROOT}/stages/${id}.webp`;
export const COVER_ART = `${ART_ROOT}/cover.webp`;
