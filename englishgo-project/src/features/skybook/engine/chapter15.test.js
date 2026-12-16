import { describe, expect, it } from 'vitest';
import { GUCHENG, RANGSHAN, YEZOU } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  allyStep, attackUnit, canEvacuate, createBattle, duelFor, endPlayerPhase, enemyStep, evacuateUnit, findUnit, moveUnit, waitUnit,
} from './battle.js';
import { stepCost } from './grid.js';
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
const walk = (state, id, from, to) => {
  const unit = findUnit(state, id);
  place(unit, ...from);
  return waitUnit(moveUnit(state, unit.uid, ...to), unit.uid);
};
const live = (state, id) => state.units.find(unit => unit.id === id && !unit.out);

describe('chapter 15', () => {
  it('runs from the feast at Gucheng through Rangshan to Jingzhou', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:drums'), ids.indexOf('story:jingzhou') + 1)).toEqual([
      'story:drums', 'story:runan', 'briefing:rangshan', 'battle:rangshan', 'story:trapped',
      'briefing:yezou', 'battle:yezou', 'story:jingzhou',
    ]);
  });

  it('gives every line of the new scenes and both battles a speaker we can draw', () => {
    const lines = [
      ...['runan', 'trapped', 'jingzhou'].flatMap(id => STORY[id]),
      ...[RANGSHAN, YEZOU].flatMap(scenario => [
        ...scenario.events.flatMap(event => event.do.flatMap(step => step.say || [])),
        ...scenario.duels.flatMap(duel => [...duel.intro, ...duel.win, ...duel.lose]),
        ...Object.values(scenario.retreatLines).flat(),
      ]),
    ];
    for (const line of lines.filter(line => line.who && line.who !== 'hero' && line.who !== 'narrator')) {
      expect(UNITS[line.who] || SPEAKERS[line.who], line.who).toBeTruthy();
    }
  });

  it('only asks the story about flags the battles set', () => {
    const set = new Set([GUCHENG, RANGSHAN, YEZOU].flatMap(scenario => Object.keys(scenario.flags(createBattle(scenario, { seed: 1 })))));
    const asked = ['runan', 'trapped', 'jingzhou'].flatMap(id => STORY[id]).filter(step => step.if).map(step => step.if.replace('!', ''));
    expect(asked).toEqual(expect.arrayContaining(['rangshan_duel', 'rangshan_grain', 'rangshan_oath', 'yezou_liupi', 'yezou_duel']));
    for (const flag of asked) expect(set.has(flag), flag).toBe(true);
  });

  it('leaves DRAGON with the ferryman on the Han River', () => {
    expect(STORY.jingzhou.filter(step => step.book).map(step => step.book)).toEqual(['DRAGON']);
  });

  it('keeps every unit, spawn, exit and marked tile on usable ground', () => {
    for (const scenario of [RANGSHAN, YEZOU]) {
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
    for (const scenario of [RANGSHAN, YEZOU]) {
      for (const { en } of scenario.report.lines) {
        for (const word of en.toLowerCase().match(/[a-z]+/g)) expect(scenario.report.glossary[word], `${scenario.id} ${word}`).toBeTruthy();
      }
    }
  });

  it('arms Cao Cao, Zhang He and Gao Lan with prizes of their own', () => {
    let state = toTurn(bare(createBattle(YEZOU, { seed: 1, difficulty: 'hard' }), 'zhanghe'), 2);
    expect(findUnit(state, 'zhanghe').weapon.item).toBe('qiaobianSpear');
    expect(findUnit(state, 'gaolan').weapon.item).toBe('pojingSpear');
    expect(findUnit(createBattle(RANGSHAN, { seed: 1, difficulty: 'hard' }), 'caocao_sk').weapon.item).toBe('yitianSword');
  });

  describe('Battle of Rangshan', () => {
    it('keeps Guan Yu and Zhang Fei hidden in the woods until turn 3, then throws Cao’s lines into confusion', () => {
      let state = createBattle(RANGSHAN, { seed: 1 });
      expect(live(state, 'guanyu')).toBeFalsy();
      expect(live(state, 'zhangfei')).toBeFalsy();
      state = toTurn(state, 3);
      expect(state.fired).toContain('pincer');
      expect(live(state, 'guanyu')).toMatchObject({ x: 14, y: 3, side: 'player' });
      expect(live(state, 'zhangfei')).toMatchObject({ x: 0, y: 3, side: 'player' });
      const soldier = live(state, 'cc_soldier');
      expect(soldier.buffs.map(buff => buff.type)).toContain('shaken');
      expect(live(state, 'xuchu')?.ai).toMatchObject({ type: 'guard', post: { x: 7, y: 2 } });
    });

    it('sends raiders round the west for the grain, and counts a stripped wagon against the bonus', () => {
      let state = toTurn(bare(createBattle(RANGSHAN, { seed: 1 }), 'caocao_sk'), 2);
      const raiders = state.units.filter(unit => unit.tag === 'raider');
      expect(raiders.length).toBe(3);
      expect(raiders.every(unit => unit.ai.type === 'plunder')).toBe(true);
      const grain = RANGSHAN.bonus.find(bonus => bonus.id === 'grain');
      expect(grain.check(state)).toBe(true);
      // Clear our people off the south-west and let the riders reach the wagons.
      for (const unit of state.units.filter(other => other.side === 'player')) if (unit.x < 6) place(unit, unit.x + 6, unit.y);
      state = nextTurn(state);
      expect(state.stats.plundered).toBeGreaterThan(0);
      expect(grain.check(state)).toBe(false);
      expect(RANGSHAN.flags(state).rangshan_grain).toBe(false);
    });

    it('counts the brothers’ support when Liu Bei strikes Cao Cao, and wins when Cao is driven off', () => {
      let state = toTurn(createBattle(RANGSHAN, { seed: 1 }), 3);
      state = bare(state, 'caocao_sk');
      const liubei = findUnit(state, 'liubei'), cao = findUnit(state, 'caocao_sk');
      place(liubei, 7, 1);
      place(findUnit(state, 'guanyu'), 6, 0);
      place(findUnit(state, 'zhangfei'), 8, 0);
      const oath = RANGSHAN.bonus.find(bonus => bonus.id === 'oath');
      expect(oath.check(state)).toBe(false);
      state = attackUnit(state, liubei.uid, cao.uid);
      expect(state.stats.supports).toBeGreaterThan(0);
      expect(oath.check(state)).toBe(true);
      expect(RANGSHAN.flags(state).rangshan_oath).toBe(true);
      findUnit(state, 'caocao_sk').hp = 1;
      state = attackUnit(state, findUnit(state, 'guanyu').uid, findUnit(state, 'caocao_sk').uid);
      expect(state.outcome).toBe('victory');
      expect(state.reason).toBe('擊退曹操');
    });

    it('lets Zhao Yun meet Xu Chu in single combat', () => {
      const state = createBattle(RANGSHAN, { seed: 1 });
      expect(duelFor(state, findUnit(state, 'zhaoyun'), findUnit(state, 'xuchu'))).toBeTruthy();
      expect(findUnit(state, 'xuchu').ai).toMatchObject({ type: 'charge', prey: 'zhaoyun' });
    });

    it('is won by the bot on normal', () => {
      const runs = [100, 107, 121].map(seed => autoPlay(RANGSHAN, { difficulty: 'normal', seed }));
      expect(runs.some(run => run.outcome === 'victory')).toBe(true);
    }, 30000);
  });

  describe('Breaking out of Rangshan', () => {
    it('leaves Liu Pi to hold the rear as an ally sworn to Gao Lan, who rides down on turn 2', () => {
      let state = createBattle(YEZOU, { seed: 1 });
      expect(YEZOU.night).toBe(true);
      expect(findUnit(state, 'liupi')).toMatchObject({ ally: true });
      expect(findUnit(state, 'liupi').ai).toMatchObject({ prey: 'gaolan' });
      expect(live(state, 'gaolan')).toBeFalsy();
      state = toTurn(state, 2);
      expect(state.fired).toContain('gaolan');
      expect(live(state, 'gaolan')).toMatchObject({ side: 'enemy' });
      expect(live(state, 'gaolan').ai).toMatchObject({ type: 'charge', prey: 'liubei' });
      expect(duelFor(state, findUnit(state, 'zhaoyun'), live(state, 'gaolan'))).toBeTruthy();
    });

    it('wakes the men in the western woods only when we walk in', () => {
      const start = bare(createBattle(YEZOU, { seed: 1, difficulty: 'hard' }), 'cc_soldier', 'cc_archer');
      expect(start.units.filter(unit => unit.tag === 'ambusher').every(unit => !unit.ai.awake)).toBe(true);
      const state = walk(start, 'hero', [3, 5], [3, 6]);
      expect(state.fired).toContain('woods');
      const ambushers = state.units.filter(unit => unit.tag === 'ambusher');
      expect(ambushers.length).toBe(3);
      expect(ambushers.every(unit => unit.ai.awake)).toBe(true);
    });

    it('brings the brothers, Guan Ping and Zhou Cang back up the road on turn 5', () => {
      let state = bare(createBattle(YEZOU, { seed: 1 }), 'zhanghe');
      state = toTurn(state, 4);
      expect(live(state, 'guanyu')).toBeFalsy();
      state = toTurn(state, 5);
      expect(state.fired).toContain('brothers');
      for (const id of ['guanyu', 'zhangfei', 'guanping', 'zhoucang']) expect(live(state, id), id).toMatchObject({ side: 'player' });
    });

    it('wins when Liu Bei leaves by the mouth of the valley, and only Liu Bei may', () => {
      let state = bare(createBattle(YEZOU, { seed: 1 }));
      const liubei = findUnit(state, 'liubei'), hero = findUnit(state, 'hero');
      place(hero, 6, 11);
      expect(canEvacuate(state, hero)).toBe(false);
      place(liubei, 7, 11);
      expect(canEvacuate(state, liubei)).toBe(true);
      state = evacuateUnit(state, liubei.uid);
      expect(state.outcome).toBe('victory');
      expect(state.reason).toBe('劉備殺出重圍');
    });

    it('marks Liu Pi saved only while he still stands', () => {
      const state = createBattle(YEZOU, { seed: 1 });
      expect(YEZOU.flags(state).yezou_liupi).toBe(true);
      findUnit(state, 'liupi').out = true;
      expect(YEZOU.flags(state).yezou_liupi).toBe(false);
      expect(YEZOU.bonus.find(bonus => bonus.id === 'liupi').check(state)).toBe(false);
    });

    it('is won by the bot on normal', () => {
      const runs = [100, 107, 121].map(seed => autoPlay(YEZOU, { difficulty: 'normal', seed }));
      expect(runs.some(run => run.outcome === 'victory')).toBe(true);
    }, 30000);
  });
});
