import { describe, expect, it } from 'vitest';
import { PENGCHENG, PENGCHENG_ARROW, PEI_FLOOD_ORDER, XIAOPEI_FLOOD } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import { TERRAIN } from '../data/classes.js';
import {
  allyStep, attackUnit, createBattle, damSpots, endPlayerPhase, enemyStep, findUnit, floodDanger, moveUnit, recruitTargets,
  recruitUnit, waitUnit, willing,
} from './battle.js';
import { FLOOD, UNHORSED, bogged, effective, previewAttack } from './combat.js';
import { planTurn } from './ai.js';
import { stepCost } from './grid.js';

const finishEnemyPhase = state => {
  let next = state;
  while (next.phase === 'ally' && !next.outcome) next = allyStep(next);
  while (next.phase === 'enemy' && !next.outcome) next = enemyStep(next);
  return next;
};
const nextTurn = state => finishEnemyPhase(endPlayerPhase(state));
// Clears every enemy but those named, so a test sees one rule at work.
const only = (state, ...ids) => ({ ...state, units: state.units.filter(unit => unit.side !== 'enemy' || ids.includes(unit.id)) });
// Our own officers and the enemies named, nobody else.
const bare = (state, ...ids) => ({ ...state, units: state.units.filter(unit => (unit.side === 'player' && !unit.ally) || ids.includes(unit.id)) });
const place = (unit, x, y) => Object.assign(unit, { x, y });
// Lü Bu stays in his hall.
const lull = state => {
  const lubu = findUnit(state, 'lubu_xp');
  lubu.ai = { ...lubu.ai, type: 'hold', radius: 0, wakeTurn: 99 };
  return state;
};

describe('chapter 9', () => {
  it('runs from the dawn after the night raid through Pengcheng and the flood to the White Gate Tower', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:dawn'), ids.indexOf('story:baimen') + 1)).toEqual([
      'story:dawn', 'story:yuanmen', 'briefing:pengcheng', 'battle:pengcheng', 'story:floodplan',
      'briefing:xiaopeiflood', 'battle:xiaopeiflood', 'story:baimen',
    ]);
  });

  it('gives every line of the new scenes and battles a speaker we can draw', () => {
    const lines = [
      ...['yuanmen', 'floodplan', 'baimen'].flatMap(id => STORY[id]),
      ...[PENGCHENG, XIAOPEI_FLOOD].flatMap(scenario => [
        ...scenario.events.flatMap(event => event.do.flatMap(step => step.say || [])),
        ...scenario.duels.flatMap(duel => [...duel.intro, ...duel.win, ...duel.lose]),
        ...Object.values(scenario.retreatLines).flat(),
      ]),
    ];
    for (const line of lines.filter(line => line.who && line.who !== 'hero')) {
      expect(UNITS[line.who] || SPEAKERS[line.who], line.who).toBeTruthy();
    }
  });

  it('keeps every unit and marked tile of both battles on usable ground', () => {
    for (const scenario of [PENGCHENG, XIAOPEI_FLOOD]) {
      for (const difficulty of ['easy', 'hard']) {
        const state = createBattle(scenario, { seed: 1, difficulty });
        for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), `${scenario.id} ${unit.id}`).not.toBeNull();
      }
      const state = createBattle(scenario, { seed: 1 });
      const spawns = scenario.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
      for (const spot of [...spawns, ...(scenario.ambush || []), ...(scenario.exits || []), scenario.treasure]) {
        expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${scenario.id} ${spot.x},${spot.y}`).not.toBeNull();
      }
      expect(EQUIPS[scenario.treasure.item]).toBeTruthy();
      for (const question of scenario.report.questions) expect(question.options[question.answer]).toBeTruthy();
      for (const row of scenario.map) expect(row).toHaveLength(scenario.map[0].length);
    }
    for (const row of XIAOPEI_FLOOD.flood.height) expect(row).toHaveLength(XIAOPEI_FLOOD.map[0].length);
    const state = createBattle(XIAOPEI_FLOOD, { seed: 1 });
    for (const spot of damSpots(state)) expect(state.map.tiles[spot.y][spot.x]).toBe('dike');
  });

  it('arms Cao Xing, Hou Cheng, Song Xian, Wei Xu and Lü Bu with prizes of their own', () => {
    const pengcheng = createBattle(PENGCHENG, { seed: 1 }), flood = createBattle(XIAOPEI_FLOOD, { seed: 1 });
    expect(findUnit(pengcheng, 'caoxing').weapon.item).toBe('chuanyunBow');
    expect(findUnit(flood, 'houcheng').weapon.item).toBe('zhuifengSpear');
    expect(findUnit(flood, 'songxian').armor.item).toBe('suoziMail');
    expect(findUnit(flood, 'weixu').weapon.item).toBe('yanlingBlade');
    expect(findUnit(flood, 'lubu_xp').weapon.item).toBe('fangtianJi');
  });
});

describe('the aid of Pengcheng', () => {
  it(`lets Cao Xing shoot Xiahou Dun in the eye on turn ${PENGCHENG_ARROW}, never taking the last of his troops`, () => {
    // Xiahou Dun alone, far from the woods: Cao's own men would go for Cao Xing.
    let state = only(createBattle(PENGCHENG, { seed: 1 }), 'gaoshun', 'caoxing');
    state.units = state.units.filter(unit => !unit.id.startsWith('cc_'));
    const xiahou = findUnit(state, 'xiahoudun');
    place(xiahou, 14, 8);
    xiahou.ai = { type: 'hold', radius: 0 };
    while (state.turn <= PENGCHENG_ARROW && !state.outcome) state = nextTurn(state);
    expect(state.fired).toContain('cold-arrow');
    const hurt = findUnit(state, 'xiahoudun');
    expect(hurt.hp).toBe(hurt.stats.maxHp - Math.round(hurt.stats.maxHp * 0.35));
    expect(hurt.buffs.some(buff => buff.type === 'rally')).toBe(true);
    expect(hurt.ai.prey).toBe('caoxing');
    expect(PENGCHENG.flags(state).xiahou_eye).toBe(false);
  });

  it('saves the eye if Cao Xing is beaten first', () => {
    let state = only(createBattle(PENGCHENG, { seed: 1 }), 'gaoshun', 'caoxing');
    const caoxing = findUnit(state, 'caoxing'), guanyu = findUnit(state, 'guanyu');
    caoxing.hp = 1;
    place(guanyu, 2, 3);
    state = attackUnit(state, guanyu.uid, caoxing.uid);
    expect(state.flags.eye_saved).toBe(true);
    while (state.turn <= PENGCHENG_ARROW && !state.outcome) state = nextTurn(state);
    expect(state.fired).not.toContain('cold-arrow');
    expect(PENGCHENG.flags(state).xiahou_eye).toBe(true);
  });

  it('sends Zhang Liao and his riders home once Guan Yu stands beside him', () => {
    let state = only(createBattle(PENGCHENG, { seed: 1 }), 'gaoshun');
    while (state.turn <= 3 && !state.outcome) state = nextTurn(state);
    const zhangliao = findUnit(state, 'zhangliao');
    expect(zhangliao).toBeTruthy();
    const guanyu = findUnit(state, 'guanyu');
    const spot = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: zhangliao.x + dx, y: zhangliao.y + dy }))
      .find(({ x, y }) => stepCost(state.map, x, y, guanyu.move) != null && !state.units.some(unit => !unit.out && unit.x === x && unit.y === y));
    place(guanyu, spot.x, spot.y);
    state = waitUnit(state, guanyu.uid);
    expect(state.flags.wenyuan).toBe(true);
    expect(state.units.filter(unit => unit.id === 'zhangliao' || unit.tag === 'liaoqi').every(unit => unit.out)).toBe(true);
    expect(state.stats.retreated).not.toContain('zhangliao');
    expect(state.outcome).toBeNull();
  });

  it('wins once Gao Shun falls below forty percent', () => {
    let state = only(createBattle(PENGCHENG, { seed: 1 }), 'gaoshun');
    const gaoshun = findUnit(state, 'gaoshun'), guanyu = findUnit(state, 'guanyu');
    gaoshun.hp = Math.ceil(gaoshun.stats.maxHp * 0.42);
    place(guanyu, 7, 1);
    state = attackUnit(state, guanyu.uid, gaoshun.uid);
    expect(state.outcome).toBe('victory');
  });

  it('gives the Black Steed whip a charge bonus after a long ride', () => {
    const state = only(createBattle(PENGCHENG, { seed: 1 }), 'gaoshun');
    const guanyu = findUnit(state, 'guanyu'), gaoshun = findUnit(state, 'gaoshun');
    guanyu.equip = 'wuzhuiWhip';
    const still = previewAttack(state, { ...guanyu, moveDist: 0 }, gaoshun, { x: 7, y: 1 });
    const rode = previewAttack(state, { ...guanyu, moveDist: 4 }, gaoshun, { x: 7, y: 1 });
    expect(rode.max).toBeGreaterThan(still.max * (1 + EQUIPS.wuzhuiWhip.gallop) - 2);
    expect(EQUIPS.wuzhuiWhip.atk).toBeGreaterThan(0);
  });
});

describe('the flooding of Xiaopei', () => {
  it('breaks the dike under one of ours and floods the low ground, roofs and all', () => {
    let state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp');
    const zhangfei = findUnit(state, 'zhangfei');
    place(zhangfei, 1, 2);
    state = waitUnit(moveUnit(state, zhangfei.uid, 1, 1), zhangfei.uid);
    expect(state.flood).toMatchObject({ open: 1, by: 'zhangfei', level: 1 });
    expect(state.map.tiles[1][1]).toBe('breach');
    expect(state.map.tiles[3][3]).toBe('roof');
    expect(state.map.tiles[4][3]).toBe('flood');
    expect(state.map.tiles[2][4]).toBe('wall');
    expect(state.map.tiles[6][4]).toBe('village');
    expect(floodDanger(state).has('3,6')).toBe(true);
    // A village keeps its roof above the water: no danger there.
    expect(floodDanger(state).has('4,6')).toBe(false);
    expect(damSpots(state)).toEqual([]);
  });

  it(`has Cao Cao break it on turn ${PEI_FLOOD_ORDER}, then raises the water a level a turn up to three`, () => {
    let state = lull(bare(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp'));
    while (state.turn <= PEI_FLOOD_ORDER && !state.outcome) state = nextTurn(state);
    expect(state.flood).toMatchObject({ open: PEI_FLOOD_ORDER, by: null, level: 1 });
    expect(state.flags.own_dam).toBeFalsy();
    state = nextTurn(state);
    expect(state.flood.level).toBe(2);
    state = nextTurn(nextTurn(state));
    expect(state.flood.level).toBe(3);
    expect(floodDanger(state).size).toBe(0);
  });

  it('counts our own dike-breaking only once the townsfolk are out', () => {
    for (const folkOut of [false, true]) {
      let state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp');
      if (folkOut) state = { ...state, units: state.units.filter(unit => unit.id !== 'xzmin') };
      const zhangfei = findUnit(state, 'zhangfei');
      place(zhangfei, 1, 1);
      state = waitUnit(state, zhangfei.uid);
      expect(Boolean(state.flags.own_dam), String(folkOut)).toBe(folkOut);
    }
  });

  it('soaks troops in the water down to half, and sweeps townsfolk away', () => {
    let state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp', 'bz_archer');
    lull(state);
    const archer = state.units.find(unit => unit.id === 'bz_archer' && unit.x === 4 && unit.y === 4);
    archer.ai = { ...archer.ai, type: 'guard', leash: 0, radius: 0 };
    const folk = state.units.find(unit => unit.id === 'xzmin' && unit.x === 5 && unit.y === 4);
    place(folk, 6, 4);
    const zhangfei = findUnit(state, 'zhangfei');
    place(zhangfei, 1, 1);
    state = waitUnit(state, zhangfei.uid);
    let next = endPlayerPhase(state);
    // Keep the villager where the water is.
    for (const unit of next.units) if (unit.id === 'xzmin') unit.acted = true;
    next = finishEnemyPhase(next);
    const max = archer.stats.maxHp;
    expect(findUnit(next, archer.uid) || next.units.find(unit => unit.uid === archer.uid)).toMatchObject({ hp: max - Math.round(max * FLOOD.soak) });
    const swept = next.units.find(unit => unit.uid === folk.uid);
    expect(swept.hp).toBe(folk.stats.maxHp - Math.round(folk.stats.maxHp * FLOOD.swept));
    // Never below half for troops.
    const low = next.units.find(unit => unit.uid === archer.uid);
    low.hp = Math.ceil(max * FLOOD.floor) + 1;
    for (const unit of next.units) if (unit.id === 'xzmin') unit.out = true;
    next = nextTurn(next);
    expect(next.units.find(unit => unit.uid === archer.uid).hp).toBe(Math.ceil(max * FLOOD.floor));
  });

  it('keeps Lü Bu’s men off the townsfolk', () => {
    const state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp', 'bz_archer');
    const archer = state.units.find(unit => unit.id === 'bz_archer' && unit.x === 4 && unit.y === 4);
    archer.ai = { type: 'charge' };
    state.units = state.units.filter(unit => unit.side === 'enemy' || unit.id === 'xzmin' || ['liubei', 'hero'].includes(unit.id));
    for (const unit of state.units) if (unit.id === 'liubei' || unit.id === 'hero') place(unit, unit.id === 'liubei' ? 14 : 13, 11);
    state.phase = 'enemy';
    const plan = planTurn(state, archer);
    const target = plan.act?.target && state.units.find(unit => unit.uid === plan.act.target);
    expect(target?.id).not.toBe('xzmin');
  });

  it('lets Hou Cheng go over at once and lead the Red Hare away', () => {
    let state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp', 'houcheng', 'songxian');
    const liubei = findUnit(state, 'liubei'), houcheng = findUnit(state, 'houcheng'), songxian = findUnit(state, 'songxian');
    const lubu = findUnit(state, 'lubu_xp');
    const before = effective(state, lubu).mov;
    expect(willing(state, songxian)).toBe(false);
    place(liubei, 1, 10);
    expect(recruitTargets(state, liubei).map(unit => unit.id)).toEqual(['houcheng']);
    state = recruitUnit(state, liubei.uid, houcheng.uid);
    expect(state.stats.turned).toEqual(['houcheng']);
    expect(state.units.find(unit => unit.uid === houcheng.uid)).toMatchObject({ side: 'player', out: true, safe: true });
    const unhorsed = findUnit(state, 'lubu_xp');
    expect(unhorsed.move).toBe('foot');
    expect(effective(state, unhorsed).mov).toBe(before - UNHORSED);
    expect(willing(state, findUnit(state, 'songxian'))).toBe(true);
    expect(state.outcome).toBeNull();
  });

  it('makes Song Xian and Wei Xu willing once the water stands at level 2', () => {
    const state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp', 'songxian', 'weixu');
    expect(willing(state, findUnit(state, 'weixu'))).toBe(false);
    Object.assign(state.flood, { open: 1, level: 2 });
    expect(willing(state, findUnit(state, 'weixu'))).toBe(true);
    expect(willing(state, findUnit(state, 'lubu_xp'))).toBe(false);
  });

  it('carries Lü Bu over the water on the Red Hare, and robs him of his Peerless there once he is on foot', () => {
    const state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp');
    expect(TERRAIN.flood.cost.hare).toBe(1);
    expect(stepCost(state.map, 0, 0, 'hare')).toBe(TERRAIN.river.cost.hare ?? null);
    const lubu = findUnit(state, 'lubu_xp'), guanyu = findUnit(state, 'guanyu');
    state.map.tiles[5][7] = 'flood';
    place(guanyu, 7, 6);
    expect(stepCost(state.map, 7, 5, 'hare')).toBe(1);
    expect(stepCost(state.map, 7, 5, 'foot')).toBe(2);
    expect(bogged(state, lubu)).toBe(false);
    const mounted = previewAttack(state, guanyu, lubu);
    const onFoot = { ...lubu, move: 'foot', buffs: [{ type: 'unhorsed', turns: 999 }] };
    expect(bogged(state, onFoot)).toBe(true);
    const bogDown = previewAttack(state, guanyu, onFoot);
    expect(bogDown.min).toBeGreaterThanOrEqual(mounted.min * 1.8);
  });

  it('binds Lü Bu below half once Song Xian and Wei Xu have both gone over', () => {
    let state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp', 'songxian', 'weixu');
    Object.assign(state.flood, { open: 1, level: 2 });
    const lubu = findUnit(state, 'lubu_xp');
    lubu.hp = Math.floor(lubu.stats.maxHp * 0.45);
    const liubei = findUnit(state, 'liubei'), hero = findUnit(state, 'hero');
    place(liubei, 1, 5);
    place(hero, 13, 5);
    state = recruitUnit(state, liubei.uid, findUnit(state, 'songxian').uid);
    expect(state.outcome).toBeNull();
    state = recruitUnit(state, hero.uid, findUnit(state, 'weixu').uid);
    expect(state.flags.bound).toBe(true);
    expect(state.outcome).toBe('victory');
    expect(XIAOPEI_FLOOD.flags(state)).toMatchObject({ lubu_bound: true, turned_all: false });
  });

  it('takes Lü Bu alive once he falls below thirty percent', () => {
    let state = only(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp');
    const lubu = findUnit(state, 'lubu_xp'), guanyu = findUnit(state, 'guanyu');
    lubu.hp = Math.ceil(lubu.stats.maxHp * 0.31);
    place(guanyu, 7, 6);
    state = attackUnit(state, guanyu.uid, lubu.uid);
    expect(state.outcome).toBe('victory');
    expect(state.fired).toContain('captured');
  });

  it('rouses everyone within two tiles of the Song of the Wind zither each turn', () => {
    let state = lull(bare(createBattle(XIAOPEI_FLOOD, { seed: 1 }), 'lubu_xp'));
    const hero = findUnit(state, 'hero');
    hero.equip = 'dafengZhu';
    for (const unit of state.units) if (unit.side === 'player') unit.momentum = 0;
    state = nextTurn(state);
    const gain = id => findUnit(state, id).momentum;
    expect(gain('liubei') - gain('guanyu')).toBe(EQUIPS.dafengZhu.rouse);
  });
});
