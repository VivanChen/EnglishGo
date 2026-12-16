import { describe, expect, it } from 'vitest';
import { BAMEN } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import { createBattle, findUnit, moveUnit, waitUnit } from './battle.js';
import { INSIGHT, LOCK, effective, locked } from './combat.js';
import { stepCost } from './grid.js';
import { autoPlay } from './testBot.js';

// Our own officers and the enemies named, nobody else.
const bare = (state, ...ids) => ({ ...state, units: state.units.filter(unit => (unit.side === 'player' && !unit.ally) || ids.includes(unit.id)) });
const place = (unit, x, y) => Object.assign(unit, { x, y });
// Steps an officer onto a tile from next door, as a move of his own.
const step = (state, id, from, to) => {
  const unit = findUnit(state, id);
  place(unit, ...from);
  return waitUnit(moveUnit(state, unit.uid, ...to), unit.uid);
};
const fresh = state => ({ ...state, units: state.units.map(unit => ({ ...unit, acted: false, from: null })) });

describe('chapter 17', () => {
  it('runs from Shan Fu’s song at Xinye through the golden lock to the farewell, and ends there', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:shuijing'))).toEqual([
      'story:shuijing', 'story:danfu', 'briefing:bamen', 'battle:bamen', 'story:jianzhuge', 'end:chapter17',
    ]);
  });

  it('gives every line of the new scenes and the battle a speaker we can draw', () => {
    const lines = [
      ...['danfu', 'jianzhuge'].flatMap(id => STORY[id]),
      ...BAMEN.events.flatMap(event => event.do.flatMap(step => step.say || [])),
      ...Object.values(BAMEN.retreatLines).flat(),
    ];
    for (const line of lines.filter(line => line.who && line.who !== 'hero' && line.who !== 'narrator')) {
      expect(UNITS[line.who] || SPEAKERS[line.who], line.who).toBeTruthy();
    }
  });

  it('only asks the story about flags the battle sets', () => {
    const set = new Set(Object.keys(BAMEN.flags(createBattle(BAMEN, { seed: 1 }))));
    const asked = STORY.jianzhuge.filter(step => step.if).map(step => step.if.replace('!', ''));
    expect(asked).toContain('bamen_zilong');
    for (const flag of asked) expect(set.has(flag), flag).toBe(true);
  });

  it('leaves MOTHER on the roadside tree where Xu Shu rode away', () => {
    expect(STORY.jianzhuge.filter(step => step.book).map(step => step.book)).toEqual(['MOTHER']);
  });

  it('keeps every unit, spawn and marked tile on usable ground, and teaches every word of the report', () => {
    for (const difficulty of ['easy', 'hard']) {
      const state = createBattle(BAMEN, { seed: 1, difficulty });
      for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), unit.id).not.toBeNull();
    }
    const state = createBattle(BAMEN, { seed: 1 });
    const spawns = BAMEN.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
    for (const spot of [...spawns, ...BAMEN.ambush, BAMEN.treasure]) expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${spot.x},${spot.y}`).not.toBeNull();
    // The trap gates the report marks are real gates.
    for (const spot of BAMEN.ambush) expect(state.map.tiles[spot.y][spot.x], `${spot.x},${spot.y}`).toBe('gate');
    expect(EQUIPS[BAMEN.treasure.item]).toBeTruthy();
    for (const { en } of BAMEN.report.lines) {
      for (const word of en.toLowerCase().match(/[a-z']+/g)) expect(BAMEN.report.glossary[word], word).toBeTruthy();
    }
  });

  it('arms Cao Ren and Li Dian with prizes of their own, and brings Shan Fu in as an officer of ours', () => {
    const state = createBattle(BAMEN, { seed: 1 });
    expect(findUnit(state, 'caoren').armor.item).toBe('ironWallMail');
    expect(findUnit(state, 'lidian').armor.item).toBe('scholarMail');
    expect(findUnit(state, 'xushu')).toMatchObject({ side: 'player', trait: 'insight' });
    expect(UNITS.xushu.promotions).toHaveLength(5);
  });

  it('lets Shan Fu’s foresight guard him and ours within two tiles', () => {
    const state = bare(createBattle(BAMEN, { seed: 1 }));
    const xushu = findUnit(state, 'xushu'), zhaoyun = findUnit(state, 'zhaoyun');
    place(xushu, 13, 11);
    place(zhaoyun, 13, 9);
    const near = effective(state, zhaoyun).def;
    place(xushu, 0, 0);
    const far = effective(state, zhaoyun).def;
    expect(near).toBeGreaterThan(far);
    expect(near / far).toBeCloseTo((1 + INSIGHT), 1);
  });

  describe('the golden lock', () => {
    it('guards Cao Ren’s men inside the ring, and no one outside it', () => {
      const state = createBattle(BAMEN, { seed: 1 });
      const caoren = findUnit(state, 'caoren'), lidian = findUnit(state, 'lidian');
      expect(locked(state, caoren)).toBe(true);
      expect(locked(state, lidian)).toBe(false);
      const guarded = effective(state, caoren).def;
      state.lock.broken = true;
      expect(effective(state, caoren).def).toBeLessThan(guarded);
      expect(guarded / effective(state, caoren).def).toBeCloseTo(1 + LOCK, 1);
    });

    it('breaks when one officer goes in by the Gate of Life and out by the Gate of View', () => {
      let state = bare(createBattle(BAMEN, { seed: 1 }), 'caoren');
      state = step(state, 'zhaoyun', [11, 8], [10, 8]);
      expect(state.flags.bamen_in_zhaoyun).toBe(true);
      expect(state.lock.broken).toBe(false);
      // Someone else at the Gate of View does not do it.
      state = fresh(step(state, 'zhangfei', [2, 5], [3, 5]));
      expect(state.lock.broken).toBe(false);
      expect(state.flags.bamen_wrong).toBeFalsy();
      place(findUnit(state, 'zhangfei'), 0, 11);
      state = step(state, 'zhaoyun', [4, 5], [3, 5]);
      expect(state.lock.broken).toBe(true);
      expect(state.flags.bamen_broken).toBe(true);
      expect(state.flags.zilong_through).toBe(true);
      expect(findUnit(state, 'caoren').buffs.some(buff => buff.type === 'panic')).toBe(true);
      expect(locked(state, findUnit(state, 'caoren'))).toBe(false);
      expect(BAMEN.bonus.find(bonus => bonus.id === 'clean').check(state)).toBe(true);
    });

    it('springs an ambush at a wrong gate, and counts it against the clean break', () => {
      let state = bare(createBattle(BAMEN, { seed: 1 }), 'caoren');
      const before = state.units.filter(unit => unit.tag === 'trap').length;
      state = step(state, 'guanyu', [12, 5], [11, 5]);
      expect(state.units.filter(unit => unit.tag === 'trap').length).toBe(before + 2);
      expect(state.flags.bamen_wrong).toBe(true);
      // The auspicious gates set no trap.
      state = fresh(step(state, 'zhangfei', [11, 3], [10, 3]));
      expect(state.units.filter(unit => unit.tag === 'trap').length).toBe(before + 2);
    });

    it('is won by the bot on normal', () => {
      const runs = [100, 107, 121].map(seed => autoPlay(BAMEN, { difficulty: 'normal', seed }));
      expect(runs.some(run => run.outcome === 'victory')).toBe(true);
    }, 30000);
  });
});
