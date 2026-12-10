import { CLASSES } from './classes.js';
import { CAMPAIGN } from './story.js';
import { UNITS } from './units.js';

// The levels a unit is promoted at. Each tier grants its `gains` once, on
// the level it is reached, and speeds up growth from then on; from the third
// on each also raises a signature tactic a grade (data/tactics.js).
export const PROMOTION_LEVELS = [6, 12, 20, 30, 40];
// Named heroes with `promotions` in data/units.js follow their own line instead.
export const PROMOTIONS = {
  cavalry: [
    { name: '重騎兵', gains: { def: 2 } }, { name: '驍騎兵', gains: { atk: 3 } }, { name: '突騎隊長', gains: { atk: 2, def: 2 } },
    { name: '鐵騎都尉', gains: { atk: 3, def: 2 } }, { name: '驃騎將軍', gains: { atk: 4, def: 2 } },
  ],
  infantry: [
    { name: '重步兵', gains: { def: 2 } }, { name: '近衛步兵', gains: { def: 3 } }, { name: '陷陣營', gains: { atk: 2, def: 2 } },
    { name: '步兵校尉', gains: { atk: 2, def: 3 } }, { name: '鎮軍將軍', gains: { atk: 2, def: 4 } },
  ],
  archer: [
    { name: '強弓兵', gains: { atk: 2 } }, { name: '神射手', gains: { atk: 3 } }, { name: '連弩隊長', gains: { atk: 3, def: 1 } },
    { name: '射聲校尉', gains: { atk: 3, def: 2 } }, { name: '百步穿楊', gains: { atk: 5, def: 1 } },
  ],
  lord: [
    { name: '義軍統帥', gains: { def: 2 } }, { name: '一郡太守', gains: { int: 3 } }, { name: '一州之牧', gains: { def: 2, int: 2 } },
    { name: '鎮東將軍', gains: { atk: 2, def: 2, int: 1 } }, { name: '一方霸主', gains: { atk: 2, def: 2, int: 2 } },
  ],
  taoist: [
    { name: '符術師', gains: { int: 2 } }, { name: '太平法師', gains: { int: 3 } }, { name: '呼風術士', gains: { def: 1, int: 3 } },
    { name: '通天道人', gains: { def: 1, int: 4 } }, { name: '太平天師', gains: { def: 1, int: 5 } },
  ],
  brute: [
    { name: '重甲力士', gains: { def: 2 } }, { name: '黃巾勇士', gains: { atk: 3 } }, { name: '鐵甲巨漢', gains: { atk: 1, def: 3 } },
    { name: '千斤力士', gains: { atk: 3, def: 2 } }, { name: '萬夫莫敵', gains: { atk: 4, def: 2 } },
  ],
};

export const STAT_NAMES = { atk: '攻擊', def: '防禦', int: '策略力' };
export const gainText = gains => Object.entries(gains).map(([stat, gain]) => `${STAT_NAMES[stat]} +${gain}`).join('、');

// The tiers unit `id` of class `cls` is promoted through.
export const promotionPath = (cls, id) => UNITS[id]?.promotions || PROMOTIONS[cls] || [];
export const hasOwnLine = id => Boolean(UNITS[id]?.promotions);
export const AWAKENINGS = [
  { scene: 'oath', event: '桃園立誓', name: '天書軍師', ability: 'leadership', label: '統率', gain: 5 },
  { scene: 'aftermath', event: '解讀命運符紙', name: '天命軍師', ability: 'intelligence', label: '智力', gain: 5 },
  { scene: 'luoyang', event: '回覆求救符紙', name: '逆命軍師', ability: 'leadership', label: '統率', gain: 5 },
];

// The campaign cursor already records exactly which stories were completed,
// including skipped scenes and campaigns saved before awakenings existed.
export function heroStageAt(step) {
  const finished = CAMPAIGN.slice(0, Math.max(0, step || 0));
  return AWAKENINGS.filter(reward => finished.some(entry => entry.type === 'story' && entry.id === reward.scene)).length;
}

export function heroStageForBattle(id) {
  return heroStageAt(CAMPAIGN.findIndex(entry => entry.type === 'battle' && entry.id === id));
}

export function personalAbilities(unit, heroStage = 0) {
  if (unit.cls !== 'sage' || !heroStage) return unit.abilities;
  const abilities = { ...unit.abilities };
  for (const reward of AWAKENINGS.slice(0, heroStage)) {
    abilities[reward.ability] = Math.min(100, abilities[reward.ability] + reward.gain);
  }
  return abilities;
}

export function classRank(cls, lv) {
  return PROMOTIONS[cls] ? PROMOTION_LEVELS.filter(level => lv >= level).length : 0;
}

// The levels a unit's growth speeds up at: its promotions, or for a fighting
// class with no promotion line (the strategist, horse archers, refugees) the
// late promotion levels alone, so nobody falls behind from level 20 on.
export function growthLevels(cls) {
  if (PROMOTIONS[cls]) return PROMOTION_LEVELS;
  return CLASSES[cls].kind === 'civ' ? [] : PROMOTION_LEVELS.slice(2);
}

// `id` picks a named hero's own line; without it the class's common one.
export function career(cls, lv, heroStage = 0, id = null) {
  if (cls === 'sage') {
    const next = AWAKENINGS[heroStage];
    return {
      name: AWAKENINGS[heroStage - 1]?.name || CLASSES.sage.name,
      next: next ? `${next.event} → ${next.name}（${next.label} +${next.gain}）` : '',
    };
  }
  const rank = classRank(cls, lv);
  const path = promotionPath(cls, id);
  const next = path[rank];
  return {
    name: path[rank - 1]?.name || CLASSES[cls].name,
    next: next ? `Lv ${PROMOTION_LEVELS[rank]} → ${next.name}（${gainText(next.gains)}）` : '',
  };
}
