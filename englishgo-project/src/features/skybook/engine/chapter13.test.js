import { describe, expect, it } from 'vitest';
import { BAIMA, WUGUAN, YANJIN } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  attackUnit, canEvacuate, createBattle, duelFor, evacuateUnit, findUnit, moveUnit, waitUnit,
} from './battle.js';
import { stepCost } from './grid.js';
import { autoPlay } from './testBot.js';

// Our own officers and the enemies named, nobody else.
const bare = (state, ...ids) => ({ ...state, units: state.units.filter(unit => (unit.side === 'player' && !unit.ally) || ids.includes(unit.id)) });
const place = (unit, x, y) => Object.assign(unit, { x, y });
const walk = (state, id, from, to) => {
  const unit = findUnit(state, id);
  place(unit, ...from);
  return waitUnit(moveUnit(state, unit.uid, ...to), unit.uid);
};
const GATES = [[3, 6], [8, 4], [12, 7]];

describe('chapter 13', () => {
  it('runs from Liu Bei’s letter through the sealed gold and the five passes to the ferry', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:warbanner'), ids.indexOf('story:ferry') + 1)).toEqual([
      'story:warbanner', 'story:sealgold', 'briefing:wuguan', 'battle:wuguan', 'story:ferry',
    ]);
  });

  it('gives every line of the new scenes and the battle a speaker we can draw', () => {
    const lines = [
      ...['sealgold', 'ferry'].flatMap(id => STORY[id]),
      ...WUGUAN.events.flatMap(event => event.do.flatMap(step => step.say || [])),
      ...WUGUAN.duels.flatMap(duel => [...duel.intro, ...duel.win, ...duel.lose]),
      ...Object.values(WUGUAN.retreatLines).flat(),
    ];
    for (const line of lines.filter(line => line.who && line.who !== 'hero')) {
      expect(UNITS[line.who] || SPEAKERS[line.who], line.who).toBeTruthy();
    }
  });

  it('only asks the story about flags the battles set', () => {
    const set = new Set([BAIMA, YANJIN, WUGUAN].flatMap(scenario => Object.keys(scenario.flags(createBattle(scenario, { seed: 1 })))));
    const asked = ['sealgold', 'ferry'].flatMap(id => STORY[id]).filter(step => step.if).map(step => step.if.replace('!', ''));
    expect(asked.length).toBeGreaterThan(0);
    for (const flag of asked) expect(set.has(flag), flag).toBe(true);
  });

  it('keeps every unit, exit and marked tile on usable ground', () => {
    for (const difficulty of ['easy', 'hard']) {
      const state = createBattle(WUGUAN, { seed: 1, difficulty });
      for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), unit.id).not.toBeNull();
    }
    const state = createBattle(WUGUAN, { seed: 1 });
    const spawns = WUGUAN.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
    for (const spot of [...spawns, ...WUGUAN.ambush, ...WUGUAN.exits, WUGUAN.treasure]) {
      expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${spot.x},${spot.y}`).not.toBeNull();
    }
    expect(EQUIPS[WUGUAN.treasure.item]).toBeTruthy();
    for (const question of WUGUAN.report.questions) expect(question.options[question.answer]).toBeTruthy();
    for (const row of WUGUAN.map) expect(row).toHaveLength(WUGUAN.map[0].length);
  });

  it('arms the officers at the passes with prizes of their own', () => {
    const state = createBattle(WUGUAN, { seed: 1, difficulty: 'hard' });
    expect(findUnit(state, 'kongxiu').weapon.item).toBe('donglingSpear');
    expect(findUnit(state, 'hanfu').weapon.item).toBe('luoyangBow');
    expect(findUnit(state, 'mengtan').weapon.item).toBe('twinSabres');
    expect(findUnit(state, 'bianxi').weapon.item).toBe('meteorHammer');
  });

  describe('Five passes', () => {
    it('bars all three gates at the start, and lets Guan Yu duel each officer who holds one', () => {
      const state = createBattle(WUGUAN, { seed: 1 });
      for (const [x, y] of GATES) expect(state.map.tiles[y][x]).toBe('shut');
      const guanyu = findUnit(state, 'guanyu');
      for (const id of ['kongxiu', 'mengtan', 'bianxi']) expect(duelFor(state, guanyu, findUnit(state, id)), id).toBeTruthy();
    });

    it('opens Dongling Pass when Kong Xiu falls, and nothing more', () => {
      let state = bare(createBattle(WUGUAN, { seed: 1 }), 'kongxiu');
      const kongxiu = findUnit(state, 'kongxiu'), guanyu = findUnit(state, 'guanyu');
      place(guanyu, 2, 5);
      kongxiu.hp = 1;
      state = attackUnit(state, guanyu.uid, kongxiu.uid);
      expect(state.map.tiles[6][3]).toBe('gate');
      expect(state.map.tiles[4][8]).toBe('shut');
      expect(state.outcome).toBeFalsy();
    });

    it('has Han Fu loose a cold arrow when Guan Yu rides into Luoyang', () => {
      const start = bare(createBattle(WUGUAN, { seed: 1 }), 'hanfu');
      const max = findUnit(start, 'guanyu').stats.maxHp;
      const state = walk(start, 'guanyu', [4, 7], [5, 7]);
      expect(state.fired).toContain('cold-arrow');
      expect(findUnit(state, 'guanyu').hp).toBe(max - Math.round(max * 0.15));
    });

    it('wakes the swordsmen in the temple when we reach it', () => {
      const start = bare(createBattle(WUGUAN, { seed: 1, difficulty: 'hard' }), 'cc_soldier', 'cc_archer', 'bianxi');
      expect(start.units.filter(unit => unit.tag === 'ambusher').every(unit => !unit.ai.awake)).toBe(true);
      const state = walk(start, 'hero', [9, 5], [9, 6]);
      expect(state.fired).toContain('temple');
      const ambushers = state.units.filter(unit => unit.tag === 'ambusher');
      expect(ambushers.length).toBe(4);
      expect(ambushers.every(unit => unit.ai.awake)).toBe(true);
    });

    it('wins once both ladies are over the river, and counts them unhurt only at full strength', () => {
      let state = bare(createBattle(WUGUAN, { seed: 1 }), 'bianxi');
      const gan = findUnit(state, 'ganfuren'), mi = findUnit(state, 'mifuren');
      place(gan, 14, 6);
      place(mi, 14, 7);
      const unhurt = WUGUAN.bonus.find(bonus => bonus.id === 'unhurt');
      expect(unhurt.check(state)).toBe(true);
      expect(canEvacuate(state, gan)).toBe(true);
      state = evacuateUnit(state, gan.uid);
      expect(state.outcome).toBeFalsy();
      state = evacuateUnit(state, mi.uid);
      expect(state.outcome).toBe('victory');
      expect(state.reason).toBe('二位夫人平安過關');
      findUnit(state, 'mifuren').hp -= 1;
      expect(unhurt.check(state)).toBe(false);
    });

    it('has the bot wait at a barred gate instead of leading the ladies into the guards', () => {
      const { state } = autoPlay(WUGUAN, { difficulty: 'normal', seed: 100 });
      expect(state.outcome).toBe('victory');
      expect(state.stats.evacuated).toEqual(expect.arrayContaining(['ganfuren', 'mifuren']));
    });
  });
});
