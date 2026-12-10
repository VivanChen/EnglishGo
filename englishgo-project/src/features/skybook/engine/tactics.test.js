import { describe, expect, it } from 'vitest';
import { GRADE_NAMES, MOMENTUM, MOMENTUM_MAX, TACTICS, TACTIC_LEVELS, tacticFor, tacticTitle } from '../data/tactics.js';
import { attackUnit, createBattle, endPlayerPhase, enemyStep, findUnit, tacticReady, tacticTargets, useTactic, waitUnit } from './battle.js';
import { FLANK, FLANK_MAX, LEVEL_EXP, PANIC, addExp, effective, previewAttack } from './combat.js';
import { planTurn } from './ai.js';

// An open field where each test places its own troops.
const field = (id, deploy, enemies) => ({
  id, map: Array.from({ length: 7 }, () => '.......'), deploy, enemies,
  win: { rout: true }, lose: ['liubei'], events: [],
});
const charged = (state, ...ids) => { for (const id of ids) findUnit(state, id).momentum = MOMENTUM_MAX; return state; };
const at = (state, x, y) => state.units.find(unit => !unit.out && unit.x === x && unit.y === y);

describe('momentum', () => {
  it('fills only for officers with a tactic: by striking, being struck and each new turn', () => {
    let state = createBattle(field('t-gauge', [{ id: 'guanyu', x: 3, y: 3 }, { id: 'liubei', x: 0, y: 0 }, { id: 'jianyong', x: 6, y: 6 }],
      [{ id: 'yt_soldier', x: 3, y: 2, lv: 9 }]));
    expect(findUnit(state, 'guanyu').momentum).toBe(MOMENTUM.start);
    expect(findUnit(state, 'jianyong').momentum).toBeUndefined();
    state = attackUnit(state, findUnit(state, 'guanyu').uid, findUnit(state, 'yt_soldier').uid);
    // His blow, then the soldier's counter.
    expect(findUnit(state, 'guanyu').momentum).toBe(MOMENTUM.start + MOMENTUM.strike + MOMENTUM.struck);
    state = endPlayerPhase(state);
    while (state.phase === 'enemy' && !state.outcome) state = enemyStep(state);
    expect(findUnit(state, 'liubei').momentum).toBeGreaterThanOrEqual(MOMENTUM.start + MOMENTUM.turn);
    expect(findUnit(state, 'jianyong').momentum).toBeUndefined();
    expect(findUnit(state, 'guanyu').momentum).toBeGreaterThanOrEqual(MOMENTUM.start + MOMENTUM.strike + MOMENTUM.struck + MOMENTUM.turn);
  });

  it('refuses a tactic until the gauge is full, then empties it', () => {
    const state = createBattle(field('t-ready', [{ id: 'guanyu', x: 3, y: 3 }, { id: 'liubei', x: 0, y: 0 }],
      [{ id: 'yt_soldier', x: 3, y: 2, lv: 9 }, { id: 'yt_soldier', x: 4, y: 3, lv: 9 }]));
    const guanyu = findUnit(state, 'guanyu');
    expect(tacticReady(guanyu)).toBe(false);
    expect(useTactic(state, guanyu.uid)).toBe(state);
    const after = useTactic(charged(state, 'guanyu'), guanyu.uid);
    expect(findUnit(after, 'guanyu')).toMatchObject({ momentum: 0, acted: true });
    expect(after.stats.tactics).toBe(1);
  });
});

describe('tactics', () => {
  it('sweeps every foe beside Guan Yu with no counters, sparing refugees who would surrender', () => {
    const state = charged(createBattle(field('t-sweep', [{ id: 'guanyu', x: 3, y: 3 }, { id: 'liubei', x: 0, y: 0 }], [
      { id: 'yt_soldier', x: 3, y: 2, lv: 9 }, { id: 'yt_soldier', x: 4, y: 3, lv: 9 }, { id: 'yt_archer', x: 2, y: 3, lv: 9 },
      { id: 'refugee', x: 3, y: 4, lv: 2 }, { id: 'yt_soldier', x: 5, y: 5, lv: 9 },
    ])), 'guanyu');
    const guanyu = findUnit(state, 'guanyu');
    expect(tacticTargets(state, guanyu)).toHaveLength(3);
    const after = useTactic(state, guanyu.uid);
    for (const [x, y] of [[3, 2], [4, 3], [2, 3]]) {
      const before = at(state, x, y);
      expect(after.units.find(unit => unit.uid === before.uid).hp).toBeLessThan(before.hp);
    }
    expect(at(after, 3, 4).hp).toBe(at(state, 3, 4).hp);
    expect(at(after, 5, 5).hp).toBe(at(state, 5, 5).hp);
    expect(findUnit(after, 'guanyu').hp).toBe(guanyu.hp);
    expect(after.fx.filter(fx => fx.type === 'hit')).toHaveLength(3);
    expect(after.fx.filter(fx => fx.type === 'hit').every(fx => fx.sweep && !fx.counter)).toBe(true);
  });

  it('makes everyone Zhang Fei roars at panic and come for him alone', () => {
    let state = charged(createBattle(field('t-roar', [{ id: 'zhangfei', x: 4, y: 2 }, { id: 'liubei', x: 3, y: 2 }],
      [{ id: 'yt_soldier', x: 3, y: 1, lv: 3 }, { id: 'yt_rider', x: 6, y: 6, lv: 3 }])), 'zhangfei');
    const soldier = findUnit(state, 'yt_soldier');
    expect(planTurn(structuredClone(state), soldier).act.target).toBe(findUnit(state, 'liubei').uid);
    state = useTactic(state, findUnit(state, 'zhangfei').uid);
    const shaken = findUnit(state, 'yt_soldier');
    expect(shaken.buffs.map(buff => buff.type).sort()).toEqual(['panic', 'taunt']);
    expect(findUnit(state, 'yt_rider').buffs).toEqual([]);
    state = endPlayerPhase(waitUnit(state, findUnit(state, 'liubei').uid));
    expect(planTurn(structuredClone(state), findUnit(state, 'yt_soldier')).act.target).toBe(findUnit(state, 'zhangfei').uid);
  });

  it('lets Liu Bei send a spent ally beside him into action again', () => {
    let state = createBattle(field('t-inspire', [{ id: 'liubei', x: 3, y: 3 }, { id: 'guanyu', x: 3, y: 4 }, { id: 'hero', x: 0, y: 0 }],
      [{ id: 'yt_soldier', x: 6, y: 6, lv: 3 }]));
    const guanyu = findUnit(state, 'guanyu');
    state = charged(waitUnit(state, guanyu.uid), 'liubei');
    expect(tacticTargets(state, findUnit(state, 'liubei')).map(unit => unit.id)).toEqual(['guanyu']);
    // Inspire needs a pick: nobody, or someone out of reach, does nothing.
    expect(useTactic(state, findUnit(state, 'liubei').uid)).toBe(state);
    expect(useTactic(state, findUnit(state, 'liubei').uid, findUnit(state, 'hero').uid)).toBe(state);
    state = useTactic(state, findUnit(state, 'liubei').uid, guanyu.uid);
    expect(findUnit(state, 'guanyu')).toMatchObject({ acted: false, moved: false });
    expect(findUnit(state, 'liubei').acted).toBe(true);
  });

  it('shields the strategist and friends within two tiles until our next turn', () => {
    let state = charged(createBattle(field('t-ward', [{ id: 'hero', x: 3, y: 3 }, { id: 'liubei', x: 3, y: 5 }, { id: 'zhangfei', x: 0, y: 0 }],
      [{ id: 'yt_soldier', x: 4, y: 5, lv: 5 }])), 'hero');
    const soldier = findUnit(state, 'yt_soldier');
    const bare = previewAttack(state, soldier, findUnit(state, 'liubei')).max;
    state = useTactic(state, findUnit(state, 'hero').uid);
    expect(findUnit(state, 'zhangfei').buffs).toEqual([]);
    const shielded = previewAttack(state, soldier, findUnit(state, 'liubei'));
    expect(shielded.shield).toBeCloseTo(0.3);
    expect(shielded.max).toBeLessThanOrEqual(Math.ceil(bare * 0.72));
    state = endPlayerPhase(state);
    while (state.phase === 'enemy' && !state.outcome) state = enemyStep(state);
    expect(findUnit(state, 'liubei').buffs.some(buff => buff.type === 'shield')).toBe(false);
  });
});

describe('flanking', () => {
  it('adds ten percent a blow for each comrade beside the target, up to the cap, and never to counters', () => {
    const base = [{ id: 'zhangfei', x: 3, y: 4 }, { id: 'liubei', x: 0, y: 0 }];
    const lone = createBattle(field('t-flank0', base, [{ id: 'yt_brute', x: 3, y: 3, lv: 8 }]));
    const flanked = createBattle(field('t-flank3', [...base, { id: 'guanyu', x: 2, y: 3 }, { id: 'jianyong', x: 4, y: 3 }, { id: 'hero', x: 3, y: 2 }],
      [{ id: 'yt_brute', x: 3, y: 3, lv: 8 }]));
    const strike = state => previewAttack(state, findUnit(state, 'zhangfei'), findUnit(state, 'yt_brute'));
    expect(strike(lone).flank).toBe(0);
    expect(strike(flanked).flank).toBe(FLANK_MAX);
    expect(strike(flanked).max / strike(lone).max).toBeCloseTo(1 + FLANK * FLANK_MAX, 1);
    // The brute's answer is no harder for the crowd around it.
    expect(strike(flanked).counter.max).toBe(strike(lone).counter.max);
  });
});

describe('tactic grades', () => {
  it('raises every tactic a grade at levels 20, 30 and 40, keeping the earlier grades', () => {
    expect(TACTIC_LEVELS).toEqual([20, 30, 40]);
    for (const tactic of Object.values(TACTICS)) expect(tactic.grades).toHaveLength(TACTIC_LEVELS.length);
    const sweep = lv => tacticFor({ id: 'guanyu', lv });
    expect(sweep(19)).toMatchObject({ grade: 0, radius: 1, power: 1, notes: [] });
    expect(sweep(20)).toMatchObject({ grade: 1, radius: 1, power: 1.2 });
    expect(sweep(30)).toMatchObject({ grade: 2, radius: 2, power: 1.2 });
    expect(sweep(40)).toMatchObject({ grade: 3, radius: 2, power: 1.4 });
    expect(sweep(40).notes).toHaveLength(3);
    expect(tacticTitle(sweep(12))).toBe('青龍偃月斬');
    expect(tacticTitle(sweep(40))).toBe(`青龍偃月斬・${GRADE_NAMES[3]}`);
    expect(tacticFor({ id: 'jianyong', lv: 40 })).toBeNull();
  });

  it('sweeps two tiles out, and harder, once Guan Yu is high enough', () => {
    const make = lv => charged(createBattle(field('t-sweep-grade', [{ id: 'guanyu', x: 3, y: 3, lv }, { id: 'liubei', x: 0, y: 0, lv }], [
      { id: 'yt_soldier', x: 3, y: 2, lv: 9 }, { id: 'yt_soldier', x: 3, y: 5, lv: 9 },
    ])), 'guanyu');
    expect(tacticTargets(make(29), findUnit(make(29), 'guanyu'))).toHaveLength(1);
    const state = make(30);
    expect(tacticTargets(state, findUnit(state, 'guanyu'))).toHaveLength(2);
    expect(useTactic(state, findUnit(state, 'guanyu').uid).fx.find(fx => fx.type === 'tactic').grade).toBe(2);
  });

  it('lets a grown Zhang Fei shield himself and shake foes harder', () => {
    let state = charged(createBattle(field('t-roar-grade', [{ id: 'zhangfei', x: 3, y: 3, lv: 40 }, { id: 'liubei', x: 0, y: 0, lv: 40 }],
      [{ id: 'yt_soldier', x: 3, y: 6, lv: 30 }])), 'zhangfei');
    const calm = effective(state, findUnit(state, 'yt_soldier')).atk;
    state = useTactic(state, findUnit(state, 'zhangfei').uid);
    const foe = findUnit(state, 'yt_soldier');
    expect(foe.buffs.find(buff => buff.type === 'panic').amount).toBe(0.3);
    expect(effective(state, foe).atk).toBeCloseTo(calm * (1 - 0.3), 0);
    expect(0.3).toBeGreaterThan(PANIC);
    expect(findUnit(state, 'zhangfei').buffs).toContainEqual({ type: 'shield', amount: 0.3, turns: 1 });
  });

  it('has a grown Liu Bei heal and rally the ally he inspires, and the grown ward last longer', () => {
    let state = createBattle(field('t-inspire-grade', [{ id: 'liubei', x: 3, y: 3, lv: 40 }, { id: 'guanyu', x: 3, y: 5, lv: 40 }, { id: 'hero', x: 2, y: 3, lv: 40 }],
      [{ id: 'yt_soldier', x: 6, y: 6, lv: 3 }]));
    const guanyu = findUnit(state, 'guanyu');
    guanyu.hp = 10;
    state = charged(waitUnit(state, guanyu.uid), 'liubei', 'hero');
    const inspired = useTactic(state, findUnit(state, 'liubei').uid, guanyu.uid);
    const after = findUnit(inspired, 'guanyu');
    expect(after.acted).toBe(false);
    expect(after.hp).toBe(10 + Math.round(after.stats.maxHp * 0.2));
    expect(after.buffs).toContainEqual({ type: 'rally', amount: 0.2, turns: 1 });
    const warded = useTactic(state, findUnit(state, 'hero').uid);
    expect(findUnit(warded, 'liubei').buffs).toContainEqual({ type: 'shield', amount: 0.4, turns: 2 });
  });

  it('announces a tactic grade with the level-up that brings it', () => {
    const state = createBattle(field('t-grade-up', [{ id: 'guanyu', x: 3, y: 3, lv: 19 }, { id: 'liubei', x: 0, y: 0 }],
      [{ id: 'yt_soldier', x: 3, y: 2, lv: 30 }]));
    const guanyu = findUnit(state, 'guanyu');
    guanyu.exp = LEVEL_EXP - 1;
    const foe = findUnit(state, 'yt_soldier');
    foe.hp = foe.stats.maxHp = 999;
    const after = attackUnit(state, guanyu.uid, foe.uid);
    const up = after.fx.find(fx => fx.type === 'levelup');
    expect(up).toMatchObject({ lv: 20, promotion: '盪寇將軍', tacticName: '青龍偃月斬', tactic: TACTICS.sweep.grades[0].note });
    expect(addExp(findUnit(after, 'guanyu'), LEVEL_EXP).every(next => !next.tactic)).toBe(true);
  });
});
