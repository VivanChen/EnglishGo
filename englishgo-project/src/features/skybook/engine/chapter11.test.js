import { describe, expect, it } from 'vitest';
import { LIUDAI, TUSHAN, TUSHAN_DAWN } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  allyStep, attackUnit, createBattle, duelFor, endPlayerPhase, enemyStep, findUnit, moveUnit, waitUnit,
} from './battle.js';
import { spared } from './combat.js';
import { planTurn, threatMap } from './ai.js';
import { key, stepCost } from './grid.js';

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
// Zhang Fei comes round the west flank to the back of Liu Dai's camp.
const reachTheRear = (state, id = 'zhangfei', x = 3) => {
  const unit = findUnit(state, id);
  place(unit, x, 3);
  return waitUnit(moveUnit(state, unit.uid, x, 1), unit.uid);
};
// The trap round the hill springs at the end of the first turn.
const sprung = () => nextTurn(createBattle(TUSHAN, { seed: 1 }));

describe('chapter 11', () => {
  it('runs from Xuzhou regained through Liu Dai’s camp and the scattering to the hill outside Xiapi', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:regain'), ids.indexOf('story:terms') + 1)).toEqual([
      'story:regain', 'story:liudai', 'briefing:liudai', 'battle:liudai', 'story:scatter', 'story:lure',
      'briefing:tushan', 'battle:tushan', 'story:terms',
    ]);
  });

  it('gives every line of the new scenes and battles a speaker we can draw', () => {
    const lines = [
      ...['liudai', 'scatter', 'lure', 'terms'].flatMap(id => STORY[id]),
      ...[LIUDAI, TUSHAN].flatMap(scenario => [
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
    for (const scenario of [LIUDAI, TUSHAN]) {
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
  });

  it('arms Liu Dai, Xu Huang and Xu Chu with prizes of their own', () => {
    expect(findUnit(createBattle(LIUDAI, { seed: 1 }), 'liudai').weapon.item).toBe('gongshanSword');
    const state = sprung();
    expect(findUnit(state, 'xuhuang').weapon.item).toBe('kaishanAxe');
    expect(findUnit(state, 'xuchu').armor.item).toBe('huweiMail');
  });

  describe("Zhang Fei's trick", () => {
    it('leaves the ambush in the woods asleep while we go round by the flanks', () => {
      const state = createBattle(LIUDAI, { seed: 1 });
      const zhangfei = findUnit(state, 'zhangfei');
      place(zhangfei, 3, 6);
      const ambusher = state.units.find(unit => unit.tag === 'ambusher' && unit.x === 6 && unit.y === 6);
      expect(planTurn(state, ambusher).act).toBeFalsy();
    });

    it('wakes the ambush and spoils the trick if we walk past the woods before the fire', () => {
      let state = createBattle(LIUDAI, { seed: 1 });
      const zhangfei = findUnit(state, 'zhangfei');
      place(zhangfei, 3, 7);
      state = waitUnit(moveUnit(state, zhangfei.uid, 4, 8), zhangfei.uid);
      expect(state.flags.spotted).toBe(true);
      expect(state.units.filter(unit => unit.tag === 'ambusher').every(unit => unit.ai.awake)).toBe(true);
      state = reachTheRear(state, 'jianyong', 11);
      expect(state.fire.lit).toBe(true);
      expect(state.flags.trick).toBeFalsy();
    });

    it('sets the camp alight from behind, throws Liu Dai’s men into disarray and opens the duel', () => {
      let state = createBattle(LIUDAI, { seed: 1 });
      const zhangfei = findUnit(state, 'zhangfei'), liudai = findUnit(state, 'liudai');
      expect(duelFor(state, zhangfei, liudai)).toBeFalsy();
      state = reachTheRear(state);
      expect(state.fired).toEqual(expect.arrayContaining(['rear-first', 'rear-fire', 'blaze']));
      expect(state.flags.trick).toBe(true);
      expect(state.map.tiles[1][5]).toBe('blaze');
      expect(findUnit(state, 'liudai').buffs.map(buff => buff.type)).toContain('panic');
      expect(findUnit(state, 'liudai').ai).toMatchObject({ type: 'guard', awake: true });
      expect(duelFor(state, findUnit(state, 'zhangfei'), findUnit(state, 'liudai'))).toBeTruthy();
    });

    it('never lights a tent one of ours stands in', () => {
      let state = createBattle(LIUDAI, { seed: 1 });
      const zhangfei = findUnit(state, 'zhangfei');
      place(zhangfei, 4, 3);
      state = waitUnit(moveUnit(state, zhangfei.uid, 4, 1), zhangfei.uid);
      expect(state.fire.lit).toBe(true);
      expect(state.map.tiles[1][4]).toBe('camp');
      expect(state.map.tiles[1][5]).toBe('blaze');
    });

    it('lets the north wind carry the fire south into the woods by the road', () => {
      let state = bare(reachTheRear(createBattle(LIUDAI, { seed: 1 })));
      state = nextTurn(nextTurn(state));
      const woods = [[5, 4], [5, 5], [9, 4], [9, 5]].map(([x, y]) => state.map.tiles[y][x]);
      expect(woods.some(tile => tile === 'blaze' || tile === 'ashes')).toBe(true);
    });

    it('wins once Liu Dai is taken', () => {
      let state = bare(createBattle(LIUDAI, { seed: 1 }), 'liudai');
      const liudai = findUnit(state, 'liudai'), zhangfei = findUnit(state, 'zhangfei');
      place(zhangfei, liudai.x, liudai.y - 1);
      liudai.hp = 1;
      state = attackUnit(state, zhangfei.uid, liudai.uid);
      expect(state.outcome).toBe('victory');
      expect(state.reason).toBe('生擒劉岱');
    });
  });

  describe('The earthen hill', () => {
    it('marks Guan Yu as spared, and no enemy will strike him', () => {
      const state = bare(createBattle(TUSHAN, { seed: 1 }), 'cc_rider');
      const guanyu = findUnit(state, 'guanyu'), hero = findUnit(state, 'hero');
      expect(spared(guanyu)).toBe(true);
      expect(spared(hero)).toBe(false);
      const rider = state.units.find(unit => unit.id === 'cc_rider');
      rider.ai = { ...rider.ai, awake: true };
      place(guanyu, rider.x + 1, rider.y);
      place(hero, 14, 0);
      const plan = planTurn(state, rider);
      expect(plan.act?.target).not.toBe(guanyu.uid);
    });

    it('springs the trap after the first turn: Xu Huang and Xu Chu ring the hill and Xiahou Dun rides off', () => {
      const state = sprung();
      expect(state.fired).toContain('trap');
      expect(findUnit(state, 'xuhuang').ai.type).toBe('guard');
      expect(findUnit(state, 'xuchu').ai.type).toBe('guard');
      const xiahoudun = findUnit(state, 'xiahoudun');
      expect(!xiahoudun || xiahoudun.out || xiahoudun.ai.type === 'flee').toBe(true);
    });

    it('keeps the hilltop out of the ring’s reach', () => {
      const state = sprung();
      const ring = { ...state, units: state.units.filter(unit => unit.side === 'player' || unit.ai?.type === 'guard') };
      for (const unit of ring.units.filter(other => other.side === 'enemy')) unit.ai.awake = true;
      expect(threatMap(ring).get(key(7, 5)) || 0).toBe(0);
    });

    it('sends Xu Chu up the hill on turn 5', () => {
      let state = sprung();
      state = nextTurn({ ...state, turn: 4 });
      expect(state.fired).toContain('xuchu-charge');
      expect(findUnit(state, 'xuchu').ai.type).toBe('charge');
    });

    it(`wins at dawn on turn ${TUSHAN_DAWN}`, () => {
      let state = bare(createBattle(TUSHAN, { seed: 1 }));
      state = nextTurn({ ...state, turn: TUSHAN_DAWN - 1 });
      expect(state.outcome).toBe('victory');
      expect(state.reason).toBe('天亮了，張遼上山來了');
    });

    it('lets Guan Yu duel Xiahou Dun from the start, and counts the hill only with both leaders on it', () => {
      const state = createBattle(TUSHAN, { seed: 1 });
      expect(duelFor(state, findUnit(state, 'guanyu'), findUnit(state, 'xiahoudun'))).toBeTruthy();
      const hill = TUSHAN.bonus.find(bonus => bonus.id === 'hill');
      place(findUnit(state, 'guanyu'), 7, 4);
      place(findUnit(state, 'hero'), 7, 5);
      expect(hill.check(state)).toBe(true);
      place(findUnit(state, 'hero'), 11, 5);
      expect(hill.check(state)).toBe(false);
    });
  });
});
