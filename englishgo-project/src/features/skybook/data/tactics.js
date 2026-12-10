// Signature tactics (戰法). Each named officer below builds up Momentum (氣勢)
// by fighting, casting and taking blows; at MOMENTUM_MAX the tactic is ready
// and using it spends the whole gauge.
//   sweep   – strike every enemy next to the user at once (refugees who would
//             surrender are spared); nobody strikes back
//   roar    – shake every enemy within `radius`: they panic and must come at the user
//   inspire – an ally next to the user who has already acted may act again
//   ward    – allies within `radius` (the user too) take less harm until our next turn
//
// From level 20 a tactic rises a grade at every promotion (TACTIC_LEVELS).
// Each grade changes some of these numbers, and later grades keep the
// changes of the earlier ones:
//   power  – sweep: the share of a full blow each foe takes
//   guard  – roar: the share of harm the roaring officer is spared until our next turn
//   panic  – roar: how much the shaken foes lose in attack and defence
//   heal   – inspire: the share of full strength the inspired ally recovers
//   rally  – inspire: attack the inspired ally gains until our next turn
//   cut    – ward: the share of harm taken off
//   turns  – ward: how many of our turns it lasts
export const MOMENTUM_MAX = 100;
// Where every gauge starts a battle, and what raises it.
export const MOMENTUM = { start: 20, turn: 10, strike: 20, kill: 10, struck: 10, cast: 20, duel: 30 };

export const TACTICS = {
  sweep: {
    owner: 'guanyu', name: '青龍偃月斬', en: 'Crescent Sweep', kind: 'sweep', radius: 1, power: 1,
    text: '揮刀橫掃，同時砍向身旁所有敵軍，對方無法反擊。衝進敵陣再發動最划算。',
    grades: [
      { power: 1.2, note: '刀勢更沉：每一刀傷害 +20%' },
      { radius: 2, note: '刀氣縱橫：2 格內的敵軍都掃得到' },
      { power: 1.4, note: '武聖一斬：每一刀傷害 +40%' },
    ],
  },
  roar: {
    owner: 'zhangfei', name: '燕人咆哮', en: 'Roar of Yan', kind: 'roar', radius: 2,
    text: '一聲大吼，2 格內的敵軍全部陷入混亂（攻防 −20%），下回合只能衝著張飛來。用來保護軍師和劉備。',
    grades: [
      { radius: 3, note: '聲震四野：3 格內的敵軍都會混亂' },
      { guard: 0.3, note: '怒目圓睜：吼完到下個我方回合，張飛受到的傷害 −30%' },
      { panic: 0.3, note: '長坂一吼：混亂的敵軍攻防改為 −30%' },
    ],
  },
  inspire: {
    owner: 'liubei', name: '仁德激勵', en: 'Inspire', kind: 'inspire', radius: 1,
    text: '激勵身旁一名已行動的友軍，讓他這回合再行動一次。',
    grades: [
      { heal: 0.2, note: '仁德感召：被激勵的友軍同時回復 20% 兵力' },
      { radius: 2, note: '號令更遠：2 格內的友軍都能激勵' },
      { rally: 0.2, note: '同心同德：被激勵的友軍攻擊 +20%，直到下個我方回合' },
    ],
  },
  ward: {
    owner: 'hero', name: '天書護陣', en: 'Skybook Ward', kind: 'ward', radius: 2, cut: 0.3, turns: 1,
    text: '天書金光罩住 2 格內的友軍（含自己），直到下個我方回合，受到的傷害 −30%。',
    grades: [
      { radius: 3, note: '金光更廣：3 格內的友軍都護得到' },
      { cut: 0.4, note: '金光更厚：受到的傷害改為 −40%' },
      { turns: 2, note: '天書長明：護陣多撐一整輪' },
    ],
  },
};

// The levels a tactic rises a grade at: the promotions from the third on
// (PROMOTION_LEVELS in data/progression.js; the strategist's too, by level).
export const TACTIC_LEVELS = [20, 30, 40];
export const GRADE_NAMES = ['初段', '二段', '三段', '奧義'];

export const tacticOf = unit => (unit ? Object.keys(TACTICS).find(id => TACTICS[id].owner === unit.id) || null : null);
export const tacticGrade = lv => TACTIC_LEVELS.filter(level => (lv || 1) >= level).length;

// The tactic `unit` wields at its level: the base numbers with every grade
// reached laid over them, its grade, and the notes of the grades reached.
export function tacticFor(unit) {
  const id = tacticOf(unit);
  if (!id) return null;
  const { grades = [], ...base } = TACTICS[id];
  const grade = tacticGrade(unit.lv);
  const reached = grades.slice(0, grade);
  const tactic = { ...base, id, grade, notes: reached.map(step => step.note) };
  for (const { note, ...changes } of reached) Object.assign(tactic, changes);
  return tactic;
}

// The tactic's name with its grade once it has risen past the first.
export const tacticTitle = tactic => (tactic.grade ? `${tactic.name}・${GRADE_NAMES[tactic.grade]}` : tactic.name);
