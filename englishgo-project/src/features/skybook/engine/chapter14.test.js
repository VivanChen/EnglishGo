import { describe, expect, it } from 'vitest';
import { GUCHENG, WUGUAN } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { TRAITS } from '../data/classes.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  allyStep, attackUnit, createBattle, duelFor, endPlayerPhase, enemyStep, findUnit, recruitUnit, resolveDuel,
} from './battle.js';
import { BEARER, effective } from './combat.js';
import { stepCost } from './grid.js';
import { autoPlay } from './testBot.js';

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

describe('chapter 14', () => {
  it('runs from the Yellow River ferry through Wolong Mountain to the drums at Gucheng', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:ferry'), ids.indexOf('story:drums') + 1)).toEqual([
      'story:ferry', 'story:wolong', 'briefing:gucheng', 'battle:gucheng', 'story:drums',
    ]);
  });

  it('gives every line of the new scenes and the battle a speaker we can draw', () => {
    const lines = [
      ...['wolong', 'drums'].flatMap(id => STORY[id]),
      ...GUCHENG.events.flatMap(event => event.do.flatMap(step => step.say || [])),
      ...GUCHENG.duels.flatMap(duel => [...duel.intro, ...duel.win, ...duel.lose]),
      ...Object.values(GUCHENG.retreatLines).flat(),
    ];
    for (const line of lines.filter(line => line.who && line.who !== 'hero' && line.who !== 'narrator')) {
      expect(UNITS[line.who] || SPEAKERS[line.who], line.who).toBeTruthy();
    }
  });

  it('only asks the story about flags the battles set', () => {
    const set = new Set([WUGUAN, GUCHENG].flatMap(scenario => Object.keys(scenario.flags(createBattle(scenario, { seed: 1 })))));
    const asked = ['wolong', 'drums'].flatMap(id => STORY[id]).filter(step => step.if).map(step => step.if.replace('!', ''));
    expect(asked).toEqual(expect.arrayContaining(['gucheng_drum', 'gucheng_witness']));
    for (const flag of asked) expect(set.has(flag), flag).toBe(true);
  });

  it('hands over the next of grandfather’s words at the feast', () => {
    expect(STORY.drums.filter(step => step.book).map(step => step.book)).toEqual(['TOGETHER']);
    expect(STORY.wolong.filter(step => step.book).map(step => step.book)).toEqual(['Before the third drum ends.']);
  });

  it('keeps every unit, spawn and marked tile on usable ground', () => {
    for (const difficulty of ['easy', 'hard']) {
      const state = createBattle(GUCHENG, { seed: 1, difficulty });
      for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), unit.id).not.toBeNull();
    }
    const state = createBattle(GUCHENG, { seed: 1 });
    const spawns = GUCHENG.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
    for (const spot of [...spawns, ...GUCHENG.ambush, GUCHENG.treasure]) {
      expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${spot.x},${spot.y}`).not.toBeNull();
    }
    expect(EQUIPS[GUCHENG.treasure.item]).toBeTruthy();
    for (const question of GUCHENG.report.questions) expect(question.options[question.answer]).toBeTruthy();
    for (const row of GUCHENG.map) expect(row).toHaveLength(GUCHENG.map[0].length);
  });

  it('teaches every word of the scout report', () => {
    for (const { en } of GUCHENG.report.lines) {
      for (const word of en.toLowerCase().match(/[a-z]+/g)) expect(GUCHENG.report.glossary[word], word).toBeTruthy();
    }
  });

  it('arms Cai Yang with a prize of his own, and makes Zhou Cang the blade bearer', () => {
    const state = createBattle(GUCHENG, { seed: 1, difficulty: 'hard' });
    expect(findUnit(state, 'caiyang').armor.item).toBe('tigerHelmMail');
    expect(UNITS.zhoucang.trait).toBe('bearer');
    expect(TRAITS.bearer.name).toBe('扛刀');
  });

  describe('Reunion at Gucheng', () => {
    it('shuts Zhang Fei behind the town gate and keeps him still', () => {
      const state = createBattle(GUCHENG, { seed: 1 });
      expect(state.map.tiles[5][11]).toBe('shut');
      const zhangfei = findUnit(state, 'zhangfei');
      expect(zhangfei.ally).toBe(true);
      expect(zhangfei.ai.type).toBe('still');
      const next = nextTurn(state);
      expect(findUnit(next, 'zhangfei')).toMatchObject({ x: 14, y: 5 });
    });

    it('lifts Zhou Cang’s attack and guard only while he stands beside Guan Yu', () => {
      const state = bare(createBattle(GUCHENG, { seed: 1 }));
      const zhoucang = findUnit(state, 'zhoucang'), guanyu = findUnit(state, 'guanyu');
      place(guanyu, 9, 5);
      place(zhoucang, 9, 6);
      const beside = effective(state, zhoucang);
      place(zhoucang, 9, 8);
      const apart = effective(state, zhoucang);
      // Grass and plain both lie flat, so only the bearer's pride differs.
      expect(beside.atk).toBeGreaterThan(apart.atk);
      expect(beside.atk / apart.atk).toBeCloseTo(1 + BEARER, 1);
    });

    it('lets Guan Yu duel Cai Yang, and the third-drum bonus holds only while the drums last', () => {
      let state = bare(createBattle(GUCHENG, { seed: 1 }), 'caiyang');
      const guanyu = findUnit(state, 'guanyu'), caiyang = findUnit(state, 'caiyang');
      place(caiyang, 8, 5);
      expect(duelFor(state, guanyu, caiyang)).toBeTruthy();
      state = resolveDuel(state, guanyu.uid, caiyang.uid, true);
      expect(state.outcome).toBe('victory');
      expect(state.reason).toBe('鼓聲未盡，斬了蔡陽');
      const flags = GUCHENG.flags(state);
      expect(flags.gucheng_drum).toBe(true);
      expect(GUCHENG.bonus.find(bonus => bonus.id === 'duel').check(state)).toBe(true);
      expect(GUCHENG.bonus.find(bonus => bonus.id === 'drum').check({ ...state, turn: 4 })).toBe(false);
    });

    it('opens the town gate once Cai Yang falls', () => {
      let state = bare(createBattle(GUCHENG, { seed: 1 }), 'caiyang');
      const guanyu = findUnit(state, 'guanyu'), caiyang = findUnit(state, 'caiyang');
      place(caiyang, 8, 5);
      caiyang.hp = 1;
      state = attackUnit(state, guanyu.uid, caiyang.uid);
      expect(state.map.tiles[5][11]).toBe('gate');
      expect(state.outcome).toBe('victory');
    });

    it('lets the strategist talk Cai Yang’s standard-bearer into running to Zhang Fei with the truth', () => {
      let state = bare(createBattle(GUCHENG, { seed: 1 }), 'cy_banner');
      const hero = findUnit(state, 'hero'), banner = findUnit(state, 'cy_banner');
      place(banner, hero.x - 1, hero.y);
      expect(GUCHENG.bonus.find(bonus => bonus.id === 'witness').check(state)).toBe(false);
      state = recruitUnit(state, hero.uid, banner.uid);
      expect(findUnit(state, 'cy_banner').out).toBe(true);
      expect(state.stats.turned).toContain('cy_banner');
      expect(state.fired).toContain('witness');
      expect(GUCHENG.flags(state).gucheng_witness).toBe(true);
      expect(GUCHENG.bonus.find(bonus => bonus.id === 'witness').check(state)).toBe(true);
    });

    it('sends Cao Cao’s rearguard round from the west on turn 4', () => {
      let state = bare(createBattle(GUCHENG, { seed: 1, difficulty: 'hard' }), 'caiyang');
      for (let turn = 1; turn < 4; turn += 1) state = nextTurn(state);
      const before = state.units.filter(unit => unit.side === 'enemy').length;
      state = nextTurn(state);
      expect(state.fired).toContain('rearguard');
      expect(state.units.filter(unit => unit.side === 'enemy').length).toBe(before + 3);
    });

    it('is won by the bot on normal', () => {
      const runs = [100, 107, 121].map(seed => autoPlay(GUCHENG, { difficulty: 'normal', seed }));
      expect(runs.some(run => run.outcome === 'victory')).toBe(true);
    }, 30000);
  });
});
