import { describe, expect, it } from 'vitest';
import { MOUNTS } from '../data/classes.js';
import { JIANGXIA, TANXI } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  allyStep, attackUnit, canEvacuate, createBattle, duelFor, endPlayerPhase, enemyStep, evacuateUnit, findUnit, moveUnit, waitUnit,
} from './battle.js';
import { MOUNT_MOV, effective } from './combat.js';
import { key, reachable, stepCost } from './grid.js';
import { autoPlay } from './testBot.js';

const finishEnemyPhase = state => {
  let next = state;
  while (next.phase === 'ally' && !next.outcome) next = allyStep(next);
  while (next.phase === 'enemy' && !next.outcome) next = enemyStep(next);
  return next;
};
const nextTurn = state => finishEnemyPhase(endPlayerPhase(state));
const toTurn = (state, turn) => {
  let next = state;
  while (next.turn < turn && !next.outcome) next = nextTurn(next);
  return next;
};
// Our own officers and the enemies named, nobody else.
const bare = (state, ...ids) => ({ ...state, units: state.units.filter(unit => (unit.side === 'player' && !unit.ally) || ids.includes(unit.id)) });
const place = (unit, x, y) => Object.assign(unit, { x, y });
const live = (state, id) => state.units.find(unit => unit.id === id && !unit.out);

describe('chapter 16', () => {
  it('runs from Jingzhou through Jiangxia and the Tan Stream to the Water Mirror', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:jingzhou'), ids.indexOf('story:shuijing') + 1)).toEqual([
      'story:jingzhou', 'story:zhangwu', 'briefing:jiangxia', 'battle:jiangxia', 'story:dilu',
      'briefing:tanxi', 'battle:tanxi', 'story:shuijing',
    ]);
  });

  it('gives every line of the new scenes and both battles a speaker we can draw', () => {
    const lines = [
      ...['zhangwu', 'dilu', 'shuijing'].flatMap(id => STORY[id]),
      ...[JIANGXIA, TANXI].flatMap(scenario => [
        ...scenario.events.flatMap(event => event.do.flatMap(step => step.say || [])),
        ...(scenario.duels || []).flatMap(duel => [...duel.intro, ...duel.win, ...duel.lose]),
        ...Object.values(scenario.retreatLines).flat(),
      ]),
    ];
    for (const line of lines.filter(line => line.who && line.who !== 'hero' && line.who !== 'narrator')) {
      expect(UNITS[line.who] || SPEAKERS[line.who], line.who).toBeTruthy();
    }
  });

  it('only asks the story about flags the battles set', () => {
    const set = new Set([JIANGXIA, TANXI].flatMap(scenario => Object.keys(scenario.flags(createBattle(scenario, { seed: 1 })))));
    const asked = ['dilu', 'shuijing'].flatMap(id => STORY[id]).filter(step => step.if).map(step => step.if.replace('!', ''));
    expect(asked).toEqual(expect.arrayContaining(['jiangxia_duel', 'jiangxia_feide', 'jiangxia_villages', 'tanxi_unhurt']));
    for (const flag of asked) expect(set.has(flag), flag).toBe(true);
  });

  it('leaves PHOENIX with the Water Mirror’s cowherd', () => {
    expect(STORY.shuijing.filter(step => step.book).map(step => step.book)).toEqual(['PHOENIX']);
  });

  it('keeps every unit, spawn, exit and marked tile on usable ground', () => {
    for (const scenario of [JIANGXIA, TANXI]) {
      for (const difficulty of ['easy', 'hard']) {
        const state = createBattle(scenario, { seed: 1, difficulty });
        for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), `${scenario.id} ${unit.id}`).not.toBeNull();
      }
      const state = createBattle(scenario, { seed: 1 });
      const spawns = scenario.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
      for (const spot of [...spawns, ...scenario.ambush, ...(scenario.exits || []), scenario.treasure]) {
        expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${scenario.id} ${spot.x},${spot.y}`).not.toBeNull();
      }
      expect(EQUIPS[scenario.treasure.item]).toBeTruthy();
      for (const question of scenario.report.questions) expect(question.options[question.answer]).toBeTruthy();
      for (const row of scenario.map) expect(row).toHaveLength(scenario.map[0].length);
    }
  });

  it('teaches every word of both scout reports', () => {
    for (const scenario of [JIANGXIA, TANXI]) {
      for (const { en } of scenario.report.lines) {
        for (const word of en.toLowerCase().match(/[a-z']+/g)) {
          const bare = word.replace(/'$/, '');
          expect(scenario.report.glossary[bare] || scenario.report.glossary[bare.replace(/'s$/, '')], `${scenario.id} ${word}`).toBeTruthy();
        }
      }
    }
  });

  it('arms Zhang Wu, Chen Sun and Cai Mao with prizes of their own', () => {
    expect(findUnit(createBattle(JIANGXIA, { seed: 1 }), 'zhangwu').weapon.item).toBe('jiangxiaSpear');
    expect(findUnit(createBattle(JIANGXIA, { seed: 1 }), 'chensun').armor.item).toBe('chuRhinoMail');
    expect(findUnit(createBattle(TANXI, { seed: 1 }), 'caimao').weapon.item).toBe('xiangyangSpear');
  });

  describe('the Dilu', () => {
    it('leaps a river that no other horse or man may cross, two moves a tile', () => {
      const { map } = createBattle(JIANGXIA, { seed: 1 });
      expect(stepCost(map, 7, 5, 'dilu')).toBe(2);
      for (const move of ['foot', 'horse', 'hare']) expect(stepCost(map, 7, 5, move), move).toBeNull();
      expect(stepCost(map, 8, 5, 'dilu')).toBe(stepCost(map, 8, 5, 'horse'));
      expect(MOUNTS.dilu).toMatchObject({ name: '的盧', move: 'dilu' });
    });

    it('carries Zhang Wu straight over the river at Jiangxia', () => {
      const state = createBattle(JIANGXIA, { seed: 1 });
      const zhangwu = findUnit(state, 'zhangwu');
      expect(zhangwu).toMatchObject({ mount: 'dilu', move: 'dilu' });
      const reach = reachable(state, zhangwu, effective(state, zhangwu).mov);
      expect([...reach.keys()].some(spot => Number(spot.split(',')[0]) > 7)).toBe(true);
      // Guan Yu on the Red Hare still has to find the bridge or the ford.
      const guanyu = findUnit(state, 'guanyu');
      expect(guanyu).toMatchObject({ mount: 'redhare', move: 'hare' });
    });
  });

  describe('Rebels at Jiangxia', () => {
    it('sends raiders round the west for our villages on turn 2', () => {
      let state = createBattle(JIANGXIA, { seed: 1 });
      expect(state.units.some(unit => unit.tag === 'raider')).toBe(false);
      state = nextTurn(state);
      const raiders = state.units.filter(unit => unit.tag === 'raider');
      expect(raiders.length).toBeGreaterThanOrEqual(2);
      for (const raider of raiders) expect(raider.ai.type).toBe('plunder');
      expect(JIANGXIA.bonus.find(bonus => bonus.id === 'villages').check(state)).toBe(true);
    });

    it('lets Zhao Yun meet Zhang Wu in single combat, and sends Chen Sun after him once Zhang Wu falls', () => {
      let state = bare(createBattle(JIANGXIA, { seed: 1 }), 'zhangwu', 'chensun');
      const zhaoyun = findUnit(state, 'zhaoyun'), zhangwu = findUnit(state, 'zhangwu');
      expect(duelFor(state, zhaoyun, zhangwu)).toBeTruthy();
      place(findUnit(state, 'guanyu'), 5, 5);
      zhangwu.hp = 1;
      state = attackUnit(state, findUnit(state, 'guanyu').uid, zhangwu.uid);
      expect(live(state, 'zhangwu')).toBeFalsy();
      expect(findUnit(state, 'chensun').ai).toMatchObject({ type: 'charge', prey: 'zhaoyun', awake: true });
      expect(state.outcome).toBeFalsy();
      findUnit(state, 'chensun').hp = 1;
      place(findUnit(state, 'zhangfei'), 2, 3);
      state = attackUnit(state, findUnit(state, 'zhangfei').uid, findUnit(state, 'chensun').uid);
      expect(state.outcome).toBe('victory');
      expect(JIANGXIA.flags(state).jiangxia_feide).toBe(true);
    });

    it('is won by the bot on normal', () => {
      const runs = [100, 107, 121].map(seed => autoPlay(JIANGXIA, { difficulty: 'normal', seed }));
      expect(runs.some(run => run.outcome === 'victory')).toBe(true);
    }, 30000);
  });

  describe('Leap over the Tan Stream', () => {
    it('bars every gate of Xiangyang but the west, then opens north and south after the first turn for the riders', () => {
      let state = createBattle(TANXI, { seed: 1 });
      expect(state.map.tiles[1][12]).toBe('shut');
      expect(state.map.tiles[10][12]).toBe('shut');
      expect(state.map.tiles[5][14]).toBe('shut');
      expect(state.map.tiles[5][9]).toBe('gate');
      state = nextTurn(state);
      expect(state.map.tiles[1][12]).toBe('gate');
      expect(state.map.tiles[10][12]).toBe('gate');
      expect(state.map.tiles[5][14]).toBe('shut');
      expect(state.units.filter(unit => unit.id === 'jz_rider' && !unit.out).length).toBeGreaterThanOrEqual(2);
    });

    it('puts Liu Bei on the Dilu, one more move than on foot', () => {
      const state = createBattle(TANXI, { seed: 1 });
      const liubei = findUnit(state, 'liubei');
      expect(liubei).toMatchObject({ mount: 'dilu', move: 'dilu' });
      const { mov } = effective(state, liubei);
      liubei.mount = null;
      expect(effective(state, liubei).mov).toBe(mov - MOUNT_MOV);
    });

    it('wins when Liu Bei leaps the stream and leaves by its far bank, and only Liu Bei may', () => {
      let state = bare(createBattle(TANXI, { seed: 1 }));
      const liubei = findUnit(state, 'liubei'), zhaoyun = findUnit(state, 'zhaoyun');
      place(zhaoyun, 4, 6);
      expect(reachable(state, zhaoyun, 9).has(key(1, 6))).toBe(false);
      place(liubei, 4, 5);
      state = waitUnit(moveUnit(state, liubei.uid, 1, 5), liubei.uid);
      expect(findUnit(state, 'liubei')).toMatchObject({ x: 1, y: 5 });
      expect(state.fx.some(fx => fx.type === 'say' && fx.lines.some(line => line.text.includes('今日妨吾')))).toBe(true);
      state = nextTurn(state);
      const hero = findUnit(state, 'hero');
      place(hero, 0, 4);
      expect(canEvacuate(state, hero)).toBe(false);
      state = moveUnit(state, liubei.uid, 0, 5);
      expect(canEvacuate(state, findUnit(state, 'liubei'))).toBe(true);
      state = evacuateUnit(state, liubei.uid);
      expect(state.outcome).toBe('victory');
      expect(state.reason).toBe('躍馬過檀溪');
      expect(TANXI.flags(state).tanxi_unhurt).toBe(true);
    });

    it('is won by the bot on normal', () => {
      const runs = [100, 107, 121].map(seed => autoPlay(TANXI, { difficulty: 'normal', seed }));
      expect(runs.some(run => run.outcome === 'victory')).toBe(true);
    }, 30000);
  });
});
