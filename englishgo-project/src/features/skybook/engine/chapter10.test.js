import { describe, expect, it } from 'vitest';
import { JIEJI, JIEJI_DASH, ZHUANCHENG } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  allyStep, attackUnit, createBattle, duelFor, endPlayerPhase, enemyStep, findUnit, moveUnit, recruitTargets, recruitUnit, waitUnit,
} from './battle.js';
import { disguised } from './combat.js';
import { planTurn } from './ai.js';
import { stepCost } from './grid.js';

const finishEnemyPhase = state => {
  let next = state;
  while (next.phase === 'ally' && !next.outcome) next = allyStep(next);
  while (next.phase === 'enemy' && !next.outcome) next = enemyStep(next);
  return next;
};
const nextTurn = state => finishEnemyPhase(endPlayerPhase(state));
// Our own officers and the enemies named, nobody else.
const bare = (state, ...ids) => ({ ...state, units: state.units.filter(unit => (unit.side === 'player' && !unit.ally) || ids.includes(unit.id)) });
const place = (unit, x, y) => Object.assign(unit, { x, y });
// Guan Yu walks up to the gate and calls for it to open.
const callAtGate = state => {
  const guanyu = findUnit(state, 'guanyu');
  place(guanyu, 7, 7);
  return waitUnit(moveUnit(state, guanyu.uid, 7, 5), guanyu.uid);
};

describe('chapter 10', () => {
  it('runs from the White Gate Tower through Xu, the plums and the north road to the gate of Xiapi', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:baimen'), ids.indexOf('story:regain') + 1)).toEqual([
      'story:baimen', 'story:xudu', 'story:heroes', 'briefing:jieji', 'battle:jieji', 'story:honey',
      'briefing:zhuancheng', 'battle:zhuancheng', 'story:regain',
    ]);
  });

  it('gives every line of the new scenes and battles a speaker we can draw', () => {
    const lines = [
      ...['xudu', 'heroes', 'honey', 'regain'].flatMap(id => STORY[id]),
      ...[JIEJI, ZHUANCHENG].flatMap(scenario => [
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
    for (const scenario of [JIEJI, ZHUANCHENG]) {
      for (const difficulty of ['easy', 'hard']) {
        const state = createBattle(scenario, { seed: 1, difficulty });
        for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), `${scenario.id} ${unit.id}`).not.toBeNull();
      }
      const state = createBattle(scenario, { seed: 1 });
      const spawns = scenario.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
      for (const spot of [...spawns, ...(scenario.ambush || []), ...(scenario.escape || []), ...(scenario.signals || []), scenario.treasure]) {
        expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${scenario.id} ${spot.x},${spot.y}`).not.toBeNull();
      }
      expect(EQUIPS[scenario.treasure.item]).toBeTruthy();
      for (const question of scenario.report.questions) expect(question.options[question.answer]).toBeTruthy();
      for (const row of scenario.map) expect(row).toHaveLength(scenario.map[0].length);
    }
    // The gate of Xiapi starts barred.
    expect(createBattle(ZHUANCHENG, { seed: 1 }).map.tiles[3][7]).toBe('shut');
  });

  it('arms Yuan Shu and Che Zhou with prizes of their own', () => {
    expect(findUnit(createBattle(JIEJI, { seed: 1 }), 'yuanshu_jj').armor.item).toBe('jinluMail');
    const state = callAtGate(createBattle(ZHUANCHENG, { seed: 1 }));
    expect(findUnit(state, 'chezhou').weapon.item).toBe('changyingSpear');
  });

  describe('Cutting off Yuan Shu', () => {
    it('leaves the starving soldiers too weak to march on anyone, and lets a meal send them home', () => {
      let state = bare(createBattle(JIEJI, { seed: 1 }), 'hn_hungry');
      const hungry = state.units.find(unit => unit.id === 'hn_hungry');
      const liubei = findUnit(state, 'liubei');
      place(liubei, hungry.x, hungry.y - 2);
      state = { ...state, turn: 5 };
      const plan = planTurn(state, hungry);
      expect(plan.act).toBeFalsy();
      expect(plan.to == null || (plan.to.x === hungry.x && plan.to.y === hungry.y)).toBe(true);
      place(liubei, hungry.x, hungry.y - 1);
      expect(recruitTargets(state, liubei).map(unit => unit.uid)).toContain(hungry.uid);
      state = recruitUnit(state, liubei.uid, hungry.uid);
      expect(state.stats.recruited).toBe(1);
      expect(state.fired).toContain('fed');
    });

    it('keeps Yuan Shu in his carriage until Ji Ling falls, then sends him running north', () => {
      let state = bare(createBattle(JIEJI, { seed: 1 }), 'jiling', 'yuanshu_jj');
      expect(findUnit(state, 'yuanshu_jj').ai.type).toBe('hold');
      const jiling = findUnit(state, 'jiling'), guanyu = findUnit(state, 'guanyu');
      place(guanyu, jiling.x, jiling.y - 1);
      jiling.hp = 1;
      state = attackUnit(state, guanyu.uid, jiling.uid);
      expect(findUnit(state, 'jiling').out).toBe(true);
      expect(state.fired).toContain('jiling-down');
      expect(findUnit(state, 'yuanshu_jj').ai).toMatchObject({ type: 'flee', awake: true });
    });

    it(`sends him running anyway on turn ${JIEJI_DASH}`, () => {
      let state = bare(createBattle(JIEJI, { seed: 1 }), 'jiling', 'yuanshu_jj');
      state = nextTurn({ ...state, turn: JIEJI_DASH });
      expect(state.fired).toContain('dash');
      expect(findUnit(state, 'yuanshu_jj').ai.type).toBe('flee');
    });

    it('marks the pass breached when he gets near it, and loses the battle when he gets through', () => {
      let state = bare(createBattle(JIEJI, { seed: 1 }), 'yuanshu_jj');
      for (const unit of state.units.filter(other => other.side === 'player')) place(unit, 14 - unit.x % 3, 11 - unit.y % 2);
      const yuanshu = findUnit(state, 'yuanshu_jj');
      place(yuanshu, 7, 4);
      yuanshu.ai = { ...yuanshu.ai, type: 'flee', awake: true };
      state = nextTurn(state);
      expect(state.flags.pass_breached).toBe(true);
      expect(state.fired).toContain('pass');
      if (!state.outcome) state = nextTurn(state);
      expect(state.outcome).toBe('defeat');
      expect(state.reason).toContain('袁術');
    });

    it('wins once Yuan Shu falls below forty percent', () => {
      let state = bare(createBattle(JIEJI, { seed: 1 }), 'yuanshu_jj');
      const yuanshu = findUnit(state, 'yuanshu_jj'), guanyu = findUnit(state, 'guanyu');
      place(guanyu, yuanshu.x, yuanshu.y - 1);
      yuanshu.hp = Math.round(yuanshu.stats.maxHp * 0.42);
      state = attackUnit(state, guanyu.uid, yuanshu.uid);
      expect(state.outcome).toBe('victory');
      expect(state.reason).toBe('袁術退回淮南');
    });

    it('lets Zhang Fei duel Ji Ling only once Ji Ling is worn down', () => {
      const state = createBattle(JIEJI, { seed: 1 });
      const zhangfei = findUnit(state, 'zhangfei'), jiling = findUnit(state, 'jiling');
      expect(duelFor(state, zhangfei, jiling)).toBeFalsy();
      jiling.hp = Math.round(jiling.stats.maxHp * 0.6);
      expect(duelFor(state, zhangfei, jiling)).toBeTruthy();
    });
  });

  describe('The gate by night', () => {
    it('brings us in under Cao Cao’s banners: no enemy strikes or wakes for us', () => {
      const state = createBattle(ZHUANCHENG, { seed: 1 });
      expect(state.units.filter(unit => unit.side === 'player').every(disguised)).toBe(true);
      const rider = state.units.find(unit => unit.id === 'cc_rider');
      const zhangfei = findUnit(state, 'zhangfei');
      place(zhangfei, rider.x + 1, rider.y);
      expect(planTurn(state, rider).act).toBeFalsy();
      const next = nextTurn(state);
      expect(next.units.filter(unit => unit.side === 'player').every(unit => unit.hp === unit.stats.maxHp)).toBe(true);
    });

    it('opens the gate and draws Che Zhou out when Guan Yu calls at it', () => {
      const state = callAtGate(createBattle(ZHUANCHENG, { seed: 1 }));
      expect(state.fired).toContain('gate-call');
      expect(state.map.tiles[3][7]).toBe('gate');
      expect(findUnit(state, 'chezhou')).toMatchObject({ x: 7, y: 4 });
      expect(state.ruse).toMatchObject({ lured: 1, revealed: null });
    });

    it('throws his men into disarray when we strike first, and bars the gate behind him', () => {
      let state = callAtGate(createBattle(ZHUANCHENG, { seed: 1 }));
      const zhangfei = findUnit(state, 'zhangfei');
      place(zhangfei, 6, 6);
      state = moveUnit(state, zhangfei.uid, 6, 5);
      const guard = state.units.find(unit => unit.tag === 'chezhou_guard');
      state = attackUnit(state, zhangfei.uid, guard.uid);
      expect(state.ruse.revealed).toBe('struck');
      expect(state.flags.surprise).toBe(true);
      expect(state.units.filter(unit => unit.side === 'player').some(disguised)).toBe(false);
      expect(findUnit(state, 'chezhou').buffs.map(buff => buff.type)).toContain('panic');
      expect(findUnit(state, 'chezhou').ai.type).toBe('flee');
      expect(state.map.tiles[3][7]).toBe('shut');
      expect(state.fx.map(fx => fx.type)).toContain('reveal');
    });

    it('sees through us if we wait past the turn after he comes out', () => {
      let state = callAtGate(createBattle(ZHUANCHENG, { seed: 1 }));
      state = nextTurn(state);
      expect(state.ruse.revealed).toBe(null);
      state = endPlayerPhase(state);
      expect(state.ruse.revealed).toBe('seen');
      expect(state.flags.surprise).toBeFalsy();
      expect(state.fired).toContain('seen');
      expect(findUnit(state, 'chezhou').ai.type).toBe('flee');
    });

    it('keeps Che Zhou inside if we strike before anyone calls at the gate, and Chen Deng lets us in', () => {
      let state = createBattle(ZHUANCHENG, { seed: 1 });
      const rider = state.units.find(unit => unit.id === 'cc_rider');
      const zhangfei = findUnit(state, 'zhangfei');
      place(zhangfei, rider.x + 1, rider.y);
      state = attackUnit(state, zhangfei.uid, rider.uid);
      expect(state.ruse.revealed).toBe('struck');
      expect(state.fired).toContain('alarm');
      expect(state.fired).not.toContain('surprise');
      expect(findUnit(state, 'chezhou')).toMatchObject({ x: 7, y: 1 });
      expect(findUnit(state, 'chezhou').ai.type).toBe('guard');
      expect(state.map.tiles[3][7]).toBe('gate');
    });

    it('lets Guan Yu duel Che Zhou only once he is worn down', () => {
      const state = callAtGate(createBattle(ZHUANCHENG, { seed: 1 }));
      const guanyu = findUnit(state, 'guanyu'), chezhou = findUnit(state, 'chezhou');
      expect(duelFor(state, guanyu, chezhou)).toBeFalsy();
      chezhou.hp = Math.round(chezhou.stats.maxHp * 0.5);
      expect(duelFor(state, guanyu, chezhou)).toBeTruthy();
    });
  });
});
