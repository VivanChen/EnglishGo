// Wave twists: from the third wave on, most waves bring one surprise that
// changes how it plays. The plan is drawn from the run's seed, so the shop
// can announce the next wave's twist and a resumed run keeps the same ones.
import { ELITE_WAVES, WAVE_COUNT } from './enemies.js';

export const TWISTS = {
  stars: { en: 'Star Shower', zh: '星星雨', icon: '⭐', text: '天上會一直掉星星下來，邊打邊撿！' },
  rush: { en: 'Ink Rush', zh: '墨水暴走', icon: '💨', text: '墨水怪跑得更快，但星星會多掉一些。' },
  giants: { en: 'Big Blots', zh: '大塊頭', icon: '🐘', text: '怪物比較少，但又大又硬，星星掉雙倍。' },
  thief: { en: 'Star Thief', zh: '偷星賊', icon: '💰', text: '偷星賊扛著一大袋星星逃跑，追上去打倒牠還有寶箱！' },
  bottles: { en: 'Ink Bottles', zh: '墨水瓶', icon: '🧪', text: '場上有墨水瓶，撞倒或打破它會炸飛附近的怪物。' },
  study: { en: 'Study Hour', zh: '讀書時間', icon: '📚', text: '這一波經驗值 +50%，必殺技也充得更快。' },
};

export const TWIST_IDS = Object.keys(TWISTS);

// Waves 1–2 teach the basics, and elite waves and the boss have their own drama.
export const hasTwist = wave => wave >= 3 && wave < WAVE_COUNT && !ELITE_WAVES[wave];

const plans = new Map();

// The twist for every wave of a run. Twists come out of a shuffled bag, so a
// run sees each of them before any repeats, and never one twice in a row.
export function twistPlan(seed) {
  const key = seed >>> 0;
  if (plans.has(key)) return plans.get(key);
  let state = (key ^ 0x51ed270b) >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const plan = {};
  let bag = [], previous = null;
  for (let wave = 1; wave <= WAVE_COUNT; wave++) {
    if (!hasTwist(wave)) continue;
    if (!bag.length) {
      bag = [...TWIST_IDS];
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[0] === previous) bag.push(bag.shift());
    }
    previous = plan[wave] = bag.shift();
  }
  if (plans.size > 20) plans.clear();
  plans.set(key, plan);
  return plan;
}

export const twistFor = (seed, wave) => twistPlan(seed)[wave] || null;
