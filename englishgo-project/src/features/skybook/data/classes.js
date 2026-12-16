// Terrain and unit classes for 天書三國 (Skybook Tactics).
//
// Move costs are per move type; null means impassable. `def` is the share of
// damage the terrain absorbs, `fire` scales the Fire spell on that tile, and
// `heal` is the share of max HP a unit standing there recovers at the start
// of its side's phase. In a battle with fire (scenario.fire), `burn` marks
// ground a blaze spreads into; a blaze cannot be entered and burns out to ashes.
export const TERRAIN = {
  plain: { name: '平原', en: 'Plain', cost: { foot: 1, horse: 1 }, def: 0, fire: 1 },
  road: { name: '道路', en: 'Road', cost: { foot: 1, horse: 1 }, def: 0, fire: 1 },
  forest: { name: '樹林', en: 'Forest', cost: { foot: 2, horse: 3 }, def: 0.2, fire: 1.3, burn: true },
  hill: { name: '丘陵', en: 'Hill', cost: { foot: 2, horse: 2 }, def: 0.15, fire: 1, high: true },
  mountain: { name: '山地', en: 'Mountain', cost: { foot: 3, horse: null }, def: 0.3, fire: 1, high: true },
  // Nobody wades a river, but the Dilu (move type 'dilu') leaps it.
  river: { name: '河流', en: 'River', cost: { foot: null, horse: null, dilu: 2 }, def: 0, fire: 0.6 },
  ford: { name: '淺灘', en: 'Shallows', cost: { foot: 3, horse: 2 }, def: -0.1, fire: 0.6 },
  bridge: { name: '木橋', en: 'Bridge', cost: { foot: 1, horse: 1 }, def: 0, fire: 0.8 },
  // Raiders (ai 'plunder') go for any ground with `loot`, and leave it as that terrain.
  village: { name: '村莊', en: 'Village', cost: { foot: 1, horse: 1 }, def: 0.1, fire: 1, heal: 0.15, loot: 'ruins' },
  ruins: { name: '廢墟', en: 'Ruins', cost: { foot: 1, horse: 1 }, def: 0.05, fire: 1 },
  camp: { name: '營寨', en: 'Camp', cost: { foot: 1, horse: 1 }, def: 0.2, fire: 1, heal: 0.15, burn: true },
  // The felt tents of a steppe camp (the Wuhuan at Yuyang): a camp by another look.
  yurt: { name: '氈帳', en: 'Felt Tent', cost: { foot: 1, horse: 1 }, def: 0.15, fire: 1.2, heal: 0.15, burn: true },
  bigtree: { name: '古樹', en: 'Old Tree', cost: { foot: 2, horse: 3 }, def: 0.2, fire: 1.3, high: true, burn: true },
  // Only a climber (move type 'climb', such as Sun Jian) can scale a wall; troops on top can see far.
  wall: { name: '城牆', en: 'City Wall', cost: { foot: null, horse: null, climb: 2 }, def: 0.25, fire: 0.5, high: true },
  gate: { name: '城門', en: 'City Gate', cost: { foot: 1, horse: 1 }, def: 0.25, fire: 0.8, heal: 0.15 },
  // A gate barred shut: nobody passes until a scenario step opens it (it becomes a gate).
  shut: { name: '城門（緊閉）', en: 'Barred Gate', cost: { foot: null, horse: null }, def: 0.25, fire: 0.8 },
  grass: { name: '草叢', en: 'Tall Grass', cost: { foot: 1, horse: 2 }, def: 0.1, fire: 1.3, burn: true },
  blaze: { name: '烈焰', en: 'Blaze', cost: { foot: null, horse: null }, def: 0, fire: 1 },
  ashes: { name: '焦土', en: 'Ashes', cost: { foot: 1, horse: 1 }, def: 0, fire: 0.5 },
  // A sorcerer's altar (scenario.sorcery): one of ours ending a move on it splashes it with blood and breaks it.
  altar: { name: '法壇', en: 'Altar', cost: { foot: 1, horse: 2 }, def: 0.1, fire: 1 },
  brokenaltar: { name: '破壇', en: 'Broken Altar', cost: { foot: 1, horse: 1 }, def: 0.05, fire: 1 },
  // A river dike (scenario.flood): one of ours ending a move on it breaks it, and the water comes in.
  dike: { name: '堤防', en: 'Dike', cost: { foot: 1, horse: 1 }, def: 0.1, fire: 1, high: true },
  breach: { name: '決口', en: 'Breach', cost: { foot: 2, horse: 3, hare: 1 }, def: -0.1, fire: 0.5, wet: true },
  // Ground the flood has taken. Whoever stands in it is soaked at every enemy
  // phase (engine/battle.js); the Red Hare (move type 'hare') crosses it like a road.
  flood: { name: '洪水', en: 'Flood', cost: { foot: 2, horse: 3, hare: 1 }, def: -0.1, fire: 0.5, wet: true },
  // A house up to its eaves in the flood: the roof stays dry.
  roof: { name: '屋頂', en: 'Rooftop', cost: { foot: 2, horse: 3, hare: 2 }, def: 0.1, fire: 0.7 },
  // A supply wagon left on the road (Yanjin): raiders strip it bare and leave the road.
  wagon: { name: '輜重車', en: 'Supply Wagon', cost: { foot: 2, horse: 2 }, def: 0.15, fire: 1.2, loot: 'road' },
};

// Horses of note an officer may ride (a scenario's deploy `mount`): each gives
// +MOUNT_MOV and its own move type (engine/grid.js stepCost).
export const MOUNTS = {
  redhare: { name: '赤兔馬', short: '赤', move: 'hare', text: '渡過洪水如走平地' },
  dilu: { name: '的盧', short: '盧', move: 'dilu', text: '能一躍跳過河流（每格河流移動力 2）' },
};

// One character per tile in a scenario's map rows.
export const MAP_KEYS = {
  '.': 'plain', '=': 'road', f: 'forest', h: 'hill', m: 'mountain', '~': 'river', _: 'ford',
  b: 'bridge', v: 'village', r: 'ruins', c: 'camp', T: 'bigtree', W: 'wall', G: 'gate', S: 'shut',
  g: 'grass', '*': 'blaze', a: 'ashes', A: 'altar', x: 'brokenaltar', Y: 'yurt',
  D: 'dike', w: 'flood', R: 'roof', C: 'wagon',
};

// `kind` drives the advantage triangle: horse beats foot, foot beats bow,
// bow beats horse. Mages stand outside it. Personal abilities scale class growth.
export const CLASSES = {
  lord: {
    name: '君主', en: 'Lord', kind: 'foot', move: 'foot', mov: 4, range: [1, 1], trait: 'command',
    base: { hp: 48, atk: 15, def: 11, int: 10 }, grow: { hp: 5.2, atk: 1.8, def: 1.5, int: 1 },
    blurb: '攻守平衡的領袖，身邊的部隊打得更狠。我方的君主若撤退，戰役就失敗了；敵方的君主一倒，他身邊的部隊也就少了依靠。',
  },
  infantry: {
    name: '步兵', en: 'Infantry', kind: 'foot', move: 'foot', mov: 4, range: [1, 1], trait: 'formation',
    base: { hp: 40, atk: 14, def: 10, int: 4 }, grow: { hp: 4.5, atk: 1.6, def: 1.6, int: 0.4 },
    blurb: '耐打的前排，剋制弓兵、怕騎兵。和其他步兵站在一起更堅固。',
  },
  cavalry: {
    name: '騎兵', en: 'Cavalry', kind: 'horse', move: 'horse', mov: 6, range: [1, 1], trait: 'charge',
    base: { hp: 38, atk: 16, def: 8, int: 4 }, grow: { hp: 4.2, atk: 2, def: 1.2, int: 0.4 },
    blurb: '跑得遠、打得重，剋制步兵、怕弓兵。進不了山地，樹林也難走。',
  },
  archer: {
    name: '弓兵', en: 'Archer', kind: 'bow', move: 'foot', mov: 4, range: [2, 3], trait: 'highground',
    base: { hp: 35, atk: 16, def: 7, int: 5 }, grow: { hp: 3.8, atk: 1.8, def: 1, int: 0.5 },
    blurb: '隔 2～3 格放箭，剋制騎兵。被貼身時無法反擊，要有人保護。',
  },
  sage: {
    name: '行軍參謀', en: 'Strategist', kind: 'mage', move: 'foot', mov: 4, range: [1, 1], trait: 'skybook',
    base: { hp: 38, atk: 9, def: 8, int: 16 }, grow: { hp: 4, atk: 0.9, def: 1, int: 2.1 },
    sp: { base: 20, grow: 2 },
    blurb: '翻開無字天書、唸出英文單字，就能施展烈火、回春與鼓舞。身子骨弱，別站在最前面——軍師撤退，戰役就失敗了。',
  },
  peasant: {
    name: '流民', en: 'Refugee', kind: 'foot', move: 'foot', mov: 3, range: [1, 1], trait: 'surrender',
    base: { hp: 26, atk: 10, def: 5, int: 2 }, grow: { hp: 3, atk: 1, def: 0.8, int: 0.2 },
    blurb: '因饑荒被迫拿起鋤頭的百姓。劉備或軍師站在旁邊，就能招降他們。',
  },
  civilian: {
    name: '百姓', en: 'Villager', kind: 'civ', move: 'foot', mov: 3, range: [0, 0], trait: 'evacuate',
    base: { hp: 26, atk: 0, def: 4, int: 2 }, grow: { hp: 2, atk: 0, def: 0.5, int: 0 },
    blurb: '不會打仗。帶他們走到地圖上發光的撤離點，就能平安離開戰場。',
  },
  taoist: {
    name: '道士', en: 'Taoist', kind: 'mage', move: 'foot', mov: 4, range: [1, 2], trait: 'talisman', magic: true,
    base: { hp: 30, atk: 8, def: 6, int: 14 }, grow: { hp: 3.4, atk: 0.8, def: 0.9, int: 1.8 },
    blurb: '太平道的術士。帶著幾張符咒，能替同伴療傷或施放妖術；符咒用完就只能拿木杖近身肉搏。優先解決他！',
  },
  // Steppe riders who shoot from the saddle: a rider that fights like a bowman.
  horsebow: {
    name: '騎射', en: 'Horse Archer', kind: 'horse', move: 'horse', mov: 6, range: [2, 2],
    base: { hp: 34, atk: 15, def: 7, int: 4 }, grow: { hp: 3.8, atk: 1.8, def: 1, int: 0.4 },
    blurb: '在馬背上隔 2 格放箭，跑得又遠又快，剋制步兵。被貼身時無法反擊，又怕弓兵——用騎兵追上去，或用弓兵對射。',
  },
  brute: {
    name: '力士', en: 'Brute', kind: 'foot', move: 'foot', mov: 3, range: [1, 1],
    base: { hp: 56, atk: 17, def: 9, int: 2 }, grow: { hp: 6, atk: 1.9, def: 1.3, int: 0.2 },
    blurb: '又慢又硬、出手很重。用騎兵和弓兵消耗他。',
  },
};

export const ADVANTAGE = { horse: 'foot', foot: 'bow', bow: 'horse' };

// Class and personal traits, shown in the unit panel.
export const TRAITS = {
  formation: { name: '列陣', en: 'Formation', text: '每有一名相鄰的步兵系友軍，防禦 +10%（最多 +20%）。' },
  charge: { name: '衝鋒', en: 'Charge', text: '移動 4 格以上再攻擊，傷害 +20%。' },
  highground: { name: '居高', en: 'High Ground', text: '站在丘陵、山地或古樹上，射程 +1。' },
  skybook: { name: '天書', en: 'Skybook', text: '可施展天書策略。答對單字，策略得到的經驗 ×1.5；全力詠唱拼出單字，威力 ×1.4。每場戰鬥第一次受到致命傷時，天書護主，留下 1 點兵力。' },
  surrender: { name: '願降', en: 'Will Surrender', text: '劉備、簡雍或軍師相鄰時，可以「招降」，不必擊倒。我軍反擊時會手下留情，不會打倒他們。' },
  evacuate: { name: '撤離', en: 'Evacuate', text: '走到撤離點後可以「撤離」，平安離開戰場。' },
  talisman: { name: '符咒', en: 'Talisman', text: '每張符咒可以治療 2 格內的友軍，或對 2 格內施放妖術（以策略力抵禦）。反擊時不用符咒，只能用木杖還手。' },
  eloquence: { name: '能言善道', en: 'Silver Tongue', text: '簡雍口才好，和劉備、軍師一樣能「招降」相鄰的流民。' },
  benevolence: { name: '仁德', en: 'Benevolence', text: '我方回合開始時，相鄰友軍恢復 10% 兵力。' },
  command: { name: '統率', en: 'Command', text: '君主坐鎮，身旁 2 格內的同陣營部隊攻擊 +10%（君主自己不算，幾位君主也不重複計算）。' },
  oath: { name: '桃園之義', en: 'Oath of the Peach Garden', text: '劉備出手時，站在目標身旁的關羽、張飛會一起殺上去「援護攻擊」，各補一擊（五成傷害、不會被反擊，也不用花他們的行動）。三兄弟圍住同一個敵人最划算！' },
  pedigree: { name: '四世三公', en: 'Four Generations', text: '袁家四代都位列三公，門生故吏遍天下：袁紹的「統率」能照顧到身旁 3 格內的部隊。' },
  fury: { name: '奸雄', en: 'Ruthless Ambition', text: '寧教我負天下人：曹操身旁 2 格內每有一名部下被擊退，他的攻擊就 +10%（最多 +30%）。先拿下曹操，或把他的部隊引開再打！' },
  seal: { name: '玉璽', en: 'Imperial Seal', text: '袁術手握傳國玉璽、自稱皇帝，營中堆滿糧草：每個敵軍回合開始時，自己恢復 10% 兵力。要一口氣打倒他。' },
  slayer: { name: '斬將', en: 'General Slayer', text: '對敵將傷害 +30%，暴擊率提高。' },
  roar: { name: '燕人怒吼', en: 'Roar', text: '兵力低於一半時，攻擊 +25%。' },
  tyrant: { name: '西涼霸氣', en: 'Overlord', text: '驕橫的邊關猛將。受傷時仍然出手兇狠，兵力低於一半時攻擊 +15%。' },
  paper: { name: '紙人', en: 'Paper Soldier', text: '張寶用妖術變出來的紙人。召喚它的法壇一被破壞，就會變回一張紙落在地上。' },
  peerless: { name: '無雙', en: 'Peerless', text: '人中呂布，馬中赤兔。一對一時，打在他身上的傷害只有一半；每多一名我軍貼在他身邊包夾，傷害就多回來四分之一，兩人以上包夾才能正常傷到他。天書策略不受影響。' },
  climb: { name: '先登', en: 'First up the Wall', text: '江東猛虎，攻城總是第一個爬上城頭。能攀爬城牆（每格移動力 2），站在城頭上防禦 +25%。' },
  deadeye: { name: '神射', en: 'Deadeye', text: '東萊太史慈，箭無虛發：射程 +1（2～3 格），射出的箭不受地形防禦影響。' },
  bearer: { name: '扛刀', en: 'Blade Bearer', text: '周倉一輩子替關羽扛著青龍刀：站在關羽身旁時，攻擊、防禦 +15%。' },
  insight: { name: '料敵機先', en: 'Foresight', text: '單福看得穿敵人的每一步：他自己和身旁 2 格內的友軍，防禦 +10%。' },
  dauntless: { name: '一身是膽', en: 'Dauntless', text: '常山趙子龍，越是被敵人包圍越勇猛：身旁每有一名敵軍，攻擊、防禦 +10%（最多 +30%）。' },
  pavise: { name: '大櫓強弩', en: 'Pavise', text: '麴義的「先登死士」：躲在大盾後面，弓箭只能造成一半傷害；強弩專射戰馬，對騎兵傷害再 +20%。讓步兵貼上去打，或用天書策略！' },
  brace: { name: '長戟拒馬', en: 'Halberd Wall', text: '紀靈的長戟兵把長戟斜斜朝外架起：騎兵打他們傷害 −35%，他們打騎兵（包括反擊）傷害 +35%。讓步兵、弓兵去對付，或用天書策略！' },
  breaker: { name: '陷陣', en: 'Breaker', text: '高順的「陷陣營」，所攻無不破：主動攻擊時無視對方的地形防禦，躲在屋裡、門後也照樣被砍中。' },
};
