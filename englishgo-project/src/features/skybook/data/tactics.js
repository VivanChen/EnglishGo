// Signature tactics (戰法). Each named officer below builds up Momentum (氣勢)
// by fighting, casting and taking blows; at MOMENTUM_MAX the tactic is ready
// and using it spends the whole gauge.
//   sweep   – strike every enemy next to the user at once (refugees who would
//             surrender are spared); nobody strikes back
//   roar    – shake every enemy within `radius`: they panic and must come at the user
//   inspire – an ally next to the user who has already acted may act again
//   ward    – allies within `radius` (the user too) take less harm until our next turn
export const MOMENTUM_MAX = 100;
// Where every gauge starts a battle, and what raises it.
export const MOMENTUM = { start: 20, turn: 10, strike: 20, kill: 10, struck: 10, cast: 20, duel: 30 };

export const TACTICS = {
  sweep: {
    owner: 'guanyu', name: '青龍偃月斬', en: 'Crescent Sweep', kind: 'sweep', radius: 1, power: 1,
    text: '揮刀橫掃，同時砍向身旁所有敵軍，對方無法反擊。衝進敵陣再發動最划算。',
  },
  roar: {
    owner: 'zhangfei', name: '燕人咆哮', en: 'Roar of Yan', kind: 'roar', radius: 2,
    text: '一聲大吼，2 格內的敵軍全部陷入混亂（攻防 −20%），下回合只能衝著張飛來。用來保護軍師和劉備。',
  },
  inspire: {
    owner: 'liubei', name: '仁德激勵', en: 'Inspire', kind: 'inspire', radius: 1,
    text: '激勵身旁一名已行動的友軍，讓他這回合再行動一次。',
  },
  ward: {
    owner: 'hero', name: '天書護陣', en: 'Skybook Ward', kind: 'ward', radius: 2, cut: 0.3,
    text: '天書金光罩住 2 格內的友軍（含自己），直到下個我方回合，受到的傷害 −30%。',
  },
};

export const tacticOf = unit => (unit ? Object.keys(TACTICS).find(id => TACTICS[id].owner === unit.id) || null : null);
