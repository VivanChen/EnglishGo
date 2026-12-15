import { describe, expect, it } from 'vitest';
import { BAIMA, BAIMA_ALARM, YANJIN, YANJIN_BAIT } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  allyStep, attackUnit, createBattle, duelFor, endPlayerPhase, enemyStep, findUnit, moveUnit, waitUnit,
} from './battle.js';
import { MOUNT_MOV, effective } from './combat.js';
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
const walk = (state, id, from, to) => {
  const unit = findUnit(state, id);
  place(unit, ...from);
  return waitUnit(moveUnit(state, unit.uid, ...to), unit.uid);
};
// Yanjin with one looter left, a step from the wagon on the ferry road, and Wen Chou.
const oneLooter = (plundered = 0) => {
  const state = bare(createBattle(YANJIN, { seed: 1 }), 'ys_rider', 'wenchou');
  const rider = state.units.find(unit => unit.tag === 'looter');
  place(rider, 8, 1);
  state.stats.plundered = plundered;
  return { ...state, units: state.units.filter(unit => unit.id !== 'ys_rider' || unit === rider) };
};

describe('chapter 12', () => {
  it('runs from the Three Terms through the White Horse ferry and Yanjin to Liu Bei’s letter', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:terms'), ids.indexOf('story:warbanner') + 1)).toEqual([
      'story:terms', 'story:redhare', 'briefing:baima', 'battle:baima', 'story:whitehorse',
      'briefing:yanjin', 'battle:yanjin', 'story:warbanner',
    ]);
  });

  it('gives every line of the new scenes and battles a speaker we can draw', () => {
    const lines = [
      ...['redhare', 'whitehorse', 'warbanner'].flatMap(id => STORY[id]),
      ...[BAIMA, YANJIN].flatMap(scenario => [
        ...scenario.events.flatMap(event => event.do.flatMap(step => step.say || [])),
        ...scenario.duels.flatMap(duel => [...duel.intro, ...duel.win, ...duel.lose]),
        ...Object.values(scenario.retreatLines).flat(),
      ]),
    ];
    for (const line of lines.filter(line => line.who && line.who !== 'hero')) {
      expect(UNITS[line.who] || SPEAKERS[line.who], line.who).toBeTruthy();
    }
  });

  it('only asks the story about flags the battles set', () => {
    const set = new Set([BAIMA, YANJIN].flatMap(scenario => Object.keys(scenario.flags(createBattle(scenario, { seed: 1 })))));
    const asked = ['whitehorse', 'warbanner'].flatMap(id => STORY[id]).filter(step => step.if).map(step => step.if.replace('!', ''));
    expect(asked.length).toBeGreaterThan(0);
    for (const flag of asked) expect(set.has(flag), flag).toBe(true);
  });

  it('keeps every unit and marked tile of both battles on usable ground', () => {
    for (const scenario of [BAIMA, YANJIN]) {
      for (const difficulty of ['easy', 'hard']) {
        const state = createBattle(scenario, { seed: 1, difficulty });
        for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), `${scenario.id} ${unit.id}`).not.toBeNull();
      }
      const state = createBattle(scenario, { seed: 1 });
      const spawns = scenario.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
      for (const spot of [...spawns, ...(scenario.ambush || []), scenario.treasure]) {
        expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${scenario.id} ${spot.x},${spot.y}`).not.toBeNull();
      }
      expect(EQUIPS[scenario.treasure.item]).toBeTruthy();
      for (const question of scenario.report.questions) expect(question.options[question.answer]).toBeTruthy();
      for (const row of scenario.map) expect(row).toHaveLength(scenario.map[0].length);
    }
  });

  it('puts Guan Yu on the Red Hare: one more step, and floods are no bar', () => {
    const state = createBattle(BAIMA, { seed: 1 });
    const guanyu = findUnit(state, 'guanyu');
    expect(guanyu.mount).toBe('redhare');
    expect(guanyu.move).toBe('hare');
    expect(effective(state, guanyu).mov).toBe(effective(state, { ...guanyu, mount: undefined }).mov + MOUNT_MOV);
    expect(findUnit(state, 'hero').mount).toBeUndefined();
  });

  it('dresses Yan Liang in his lion mail', () => {
    expect(findUnit(createBattle(BAIMA, { seed: 1 }), 'yanliang').armor.item).toBe('shiziMail');
  });

  describe('The White Horse ferry', () => {
    it('leaves Guan Yu alone under the parasol until the alarm, but not the rest of us', () => {
      const state = bare(createBattle(BAIMA, { seed: 1 }), 'yanliang');
      const yanliang = findUnit(state, 'yanliang'), guanyu = findUnit(state, 'guanyu'), hero = findUnit(state, 'hero');
      place(guanyu, 7, 2);
      place(hero, 14, 11);
      expect(planTurn(state, yanliang).act?.target).not.toBe(guanyu.uid);
      place(hero, 6, 1);
      expect(planTurn(state, yanliang).act?.target).toBe(hero.uid);
      expect(duelFor(state, guanyu, yanliang)).toBeTruthy();
    });

    it('raises the alarm the moment Yan Liang is hurt, and the duel is gone', () => {
      let state = bare(createBattle(BAIMA, { seed: 1 }), 'yanliang');
      const yanliang = findUnit(state, 'yanliang'), hero = findUnit(state, 'hero');
      place(hero, 7, 2);
      state = attackUnit(state, hero.uid, yanliang.uid);
      expect(state.flags.alarm).toBe(true);
      expect(findUnit(state, 'yanliang').ai).toMatchObject({ type: 'guard', awake: true, spare: null });
      expect(duelFor(state, findUnit(state, 'guanyu'), findUnit(state, 'yanliang'))).toBeNull();
    });

    it(`sees through Guan Yu on turn ${BAIMA_ALARM} all the same`, () => {
      const state = nextTurn({ ...bare(createBattle(BAIMA, { seed: 1 }), 'yanliang'), turn: BAIMA_ALARM - 1 });
      expect(state.fired).toContain('alarm-time');
      expect(state.flags.alarm).toBe(true);
    });

    it('counts Song Xian and Wei Xu saved only while both are still standing', () => {
      const state = createBattle(BAIMA, { seed: 1 });
      const saved = BAIMA.bonus.find(bonus => bonus.id === 'saved');
      expect(saved.check(state)).toBe(true);
      findUnit(state, 'weixu').out = true;
      expect(saved.check(state)).toBe(false);
    });

    it('wins once Yan Liang falls', () => {
      let state = bare(createBattle(BAIMA, { seed: 1 }), 'yanliang');
      const yanliang = findUnit(state, 'yanliang'), guanyu = findUnit(state, 'guanyu');
      place(guanyu, 7, 2);
      yanliang.hp = 1;
      state = attackUnit(state, guanyu.uid, yanliang.uid);
      expect(state.outcome).toBe('victory');
    });
  });

  describe('The bait at Yanjin', () => {
    it('lets a looter strip a supply wagon down to the road, and the spoils throw him into a panic', () => {
      const state = nextTurn(oneLooter());
      expect(state.map.tiles[2][7]).toBe('road');
      expect(state.stats.plundered).toBe(1);
      const rider = state.units.find(unit => unit.tag === 'looter');
      expect(rider.buffs.find(buff => buff.type === 'panic')).toBeTruthy();
    });

    it(`leaves Wen Chou alone once ${YANJIN_BAIT} wagons are taken, and opens the duel`, () => {
      const before = oneLooter(YANJIN_BAIT - 1);
      expect(duelFor(before, findUnit(before, 'guanyu'), findUnit(before, 'wenchou'))).toBeNull();
      const state = nextTurn(before);
      expect(state.flags.bait).toBe(true);
      expect(findUnit(state, 'wenchou').ai).toMatchObject({ type: 'guard', awake: true });
      expect(duelFor(state, findUnit(state, 'guanyu'), findUnit(state, 'wenchou'))).toBeTruthy();
    });

    it('gives the trick away if we come down the slope too soon, but the looters still loot', () => {
      let state = walk(oneLooter(YANJIN_BAIT - 1), 'hero', [7, 7], [7, 5]);
      expect(state.flags.early).toBe(true);
      expect(findUnit(state, 'wenchou').ai).toMatchObject({ type: 'charge', awake: true });
      expect(state.units.find(unit => unit.tag === 'looter').ai.type).toBe('plunder');
      state = nextTurn(state);
      expect(state.stats.plundered).toBe(YANJIN_BAIT);
      expect(state.flags.bait).toBeFalsy();
      expect(duelFor(state, findUnit(state, 'guanyu'), findUnit(state, 'wenchou'))).toBeNull();
    });

    it('has Wen Chou put an arrow in Zhang Liao’s helmet when he rides close', () => {
      const start = oneLooter();
      const max = findUnit(start, 'zhangliao').stats.maxHp;
      const state = walk(start, 'zhangliao', [5, 4], [5, 3]);
      expect(state.fired).toContain('arrow');
      expect(findUnit(state, 'zhangliao').hp).toBe(max - Math.round(max * 0.3));
    });
  });
});
