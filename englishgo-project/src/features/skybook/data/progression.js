import { CLASSES } from './classes.js';
import { CAMPAIGN } from './story.js';
import { UNITS } from './units.js';

export const PROMOTION_LEVELS = [6, 12];
// Each tier grants `gains` once, on the level it is reached. Named heroes
// with `promotions` in data/units.js follow their own line instead.
export const PROMOTIONS = {
  cavalry:  [{ name: '重騎兵', gains: { def: 2 } }, { name: '驍騎兵', gains: { atk: 3 } }],
  infantry: [{ name: '重步兵', gains: { def: 2 } }, { name: '近衛步兵', gains: { def: 3 } }],
  archer:   [{ name: '強弓兵', gains: { atk: 2 } }, { name: '神射手', gains: { atk: 3 } }],
  lord:     [{ name: '義軍統帥', gains: { def: 2 } }, { name: '仁德之君', gains: { int: 3 } }],
  taoist:   [{ name: '符術師', gains: { int: 2 } }, { name: '太平法師', gains: { int: 3 } }],
  brute:    [{ name: '重甲力士', gains: { def: 2 } }, { name: '黃巾勇士', gains: { atk: 3 } }],
};

export const STAT_NAMES = { atk: '攻擊', def: '防禦', int: '策略力' };
export const gainText = gains => Object.entries(gains).map(([stat, gain]) => `${STAT_NAMES[stat]} +${gain}`).join('、');

// The tiers unit `id` of class `cls` is promoted through.
export const promotionPath = (cls, id) => UNITS[id]?.promotions || PROMOTIONS[cls] || [];
export const hasOwnLine = id => Boolean(UNITS[id]?.promotions);
export const AWAKENINGS = [
  { scene: 'oath', event: '桃園立誓', name: '天書軍師', ability: 'leadership', label: '統率', gain: 5 },
  { scene: 'aftermath', event: '解讀命運符紙', name: '天命軍師', ability: 'intelligence', label: '智力', gain: 5 },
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
