import { describe, expect, it } from 'vitest';
import { CLASSES, TRAITS } from '../data/classes.js';
import { DAXING, JIEJI, JIEQIAO, XUZHOU } from '../data/scenarios.js';
import { UNITS } from '../data/units.js';
import { attackUnit, createBattle, endPlayerPhase, findUnit } from './battle.js';
import { COMMAND, FURY, FURY_MAX, SEAL, SUPPORT, commandedBy, effective, previewAttack, supporters } from './combat.js';

// Places units by id (the first of each id), and clears every other enemy.
const stage = (scenario, spots, keep = []) => {
  const state = createBattle(scenario, { seed: 7 });
  state.fx = [];
  const ids = Object.keys(spots);
  state.units = state.units.filter(unit => unit.side !== 'enemy' || ids.includes(unit.id) || keep.includes(unit.id));
  for (const [id, [x, y]] of Object.entries(spots)) Object.assign(findUnit(state, id), { x, y });
  // Everyone else stands out of the way, far from the lords.
  let spare = 0;
  for (const unit of state.units) {
    if (ids.includes(unit.id) || keep.includes(unit.id)) continue;
    Object.assign(unit, { x: 14 - (spare % 3), y: 11 - Math.floor(spare / 3) });
    spare += 1;
  }
  return state;
};

describe('lords', () => {
  it('every lord commands; Yuan Shao, Cao Cao and Yuan Shu each have a trait of his own', () => {
    expect(CLASSES.lord.trait).toBe('command');
    expect(TRAITS.command.name).toBe('統率');
    expect(UNITS.yuanshao.trait).toBe('pedigree');
    expect(UNITS.caocao_yz.trait).toBe('fury');
    expect(UNITS.yuanshu_jj.trait).toBe('seal');
    expect(UNITS.liubei.bond).toBe('oath');
    for (const key of ['pedigree', 'fury', 'seal', 'oath']) expect(TRAITS[key]?.text).toBeTruthy();
  });

  it('Command: troops within two tiles of their lord hit 10% harder, but not the lord himself', () => {
    const state = stage(DAXING, { liubei: [6, 6], guanyu: [6, 8], zhangfei: [6, 9] });
    const near = findUnit(state, 'guanyu'), far = findUnit(state, 'zhangfei');
    expect(commandedBy(state, near)?.id).toBe('liubei');
    expect(commandedBy(state, far)).toBeNull();
    expect(commandedBy(state, findUnit(state, 'liubei'))).toBeNull();
    const led = effective(state, near).atk;
    near.y = 9; far.y = 8;
    expect(led).toBeCloseTo(effective(state, near).atk * (1 + COMMAND), 5);
  });

  it('Command leads only its own side, and enemy lords lead theirs', () => {
    const state = stage(XUZHOU, { caocao_yz: [7, 0], cc_soldier: [7, 2], liubei: [7, 5], zhangfei: [8, 1] });
    expect(commandedBy(state, findUnit(state, 'cc_soldier'))?.id).toBe('caocao_yz');
    expect(commandedBy(state, findUnit(state, 'zhangfei'))).toBeNull();
  });

  it("Yuan Shao's pedigree carries his Command a tile further", () => {
    const state = stage(JIEQIAO, { yuanshao: [7, 1], ys_soldier: [7, 4] });
    expect(commandedBy(state, findUnit(state, 'ys_soldier'))?.id).toBe('yuanshao');
    findUnit(state, 'ys_soldier').y = 5;
    expect(commandedBy(state, findUnit(state, 'ys_soldier'))).toBeNull();
  });

  it("Cao Cao's ambition grows by 10% with each of his men routed near him, to 30%", () => {
    const state = stage(XUZHOU, { caocao_yz: [7, 0], cc_soldier: [7, 2], zhangfei: [7, 3] });
    const cao = findUnit(state, 'caocao_yz');
    const before = effective(state, cao).atk;
    findUnit(state, 'cc_soldier').hp = 1;
    const next = attackUnit(state, findUnit(state, 'zhangfei').uid, findUnit(state, 'cc_soldier').uid);
    const angry = findUnit(next, 'caocao_yz');
    expect(angry.fury).toBe(1);
    expect(next.fx.some(fx => fx.type === 'fury' && fx.uid === angry.uid && fx.stacks === 1)).toBe(true);
    expect(effective(next, angry).atk).toBeCloseTo(before * (1 + FURY), 5);
    angry.fury = FURY_MAX;
    expect(effective(next, angry).atk).toBeCloseTo(before * (1 + FURY * FURY_MAX), 5);
  });

  it("Cao Cao's men falling far from him leave him cold", () => {
    const state = stage(XUZHOU, { caocao_yz: [7, 0], cc_soldier: [7, 6], zhangfei: [7, 7] });
    findUnit(state, 'cc_soldier').hp = 1;
    const next = attackUnit(state, findUnit(state, 'zhangfei').uid, findUnit(state, 'cc_soldier').uid);
    expect(findUnit(next, 'caocao_yz').fury || 0).toBe(0);
  });

  it("Yuan Shu's seal heals him 10% at the start of the enemy phase", () => {
    const state = stage(JIEJI, { yuanshu_jj: [7, 10], liubei: [7, 2] });
    const shu = findUnit(state, 'yuanshu_jj');
    shu.hp = Math.round(shu.stats.maxHp / 2);
    // No allies, so the enemy phase comes straight after ours.
    state.units = state.units.filter(unit => !unit.ally);
    const next = endPlayerPhase(state);
    expect(next.phase).toBe('enemy');
    const heal = next.fx.find(fx => fx.type === 'heal' && fx.uid === shu.uid);
    expect(heal?.source).toBe('seal');
    expect(heal.amount).toBe(Math.round(shu.stats.maxHp * SEAL));
  });
});

describe('the Peach Garden oath', () => {
  it("Guan Yu and Zhang Fei beside the target join Liu Bei's blow, and the counter still comes", () => {
    const state = stage(DAXING, { dengmao: [6, 7], liubei: [6, 8], guanyu: [5, 7], zhangfei: [7, 7] });
    const liubei = findUnit(state, 'liubei'), foe = findUnit(state, 'dengmao');
    foe.hp = foe.stats.maxHp = 999;
    const preview = previewAttack(state, liubei, foe);
    expect(preview.support.map(help => help.id)).toEqual(['guanyu', 'zhangfei']);
    const next = attackUnit(state, liubei.uid, foe.uid);
    const hits = next.fx.filter(fx => fx.type === 'hit');
    const guanyu = findUnit(next, 'guanyu'), zhangfei = findUnit(next, 'zhangfei');
    expect(hits.filter(fx => fx.support).map(fx => fx.uid)).toEqual([guanyu.uid, zhangfei.uid]);
    expect(hits.at(-1)).toMatchObject({ counter: true, target: liubei.uid });
    // The blows cost the brothers nothing, and earn them only a little.
    expect(guanyu.acted).toBeFalsy();
    expect(zhangfei.acted).toBeFalsy();
    const dealt = hits.filter(fx => !fx.counter).reduce((sum, fx) => sum + fx.dmg, 0);
    expect(dealt).toBe(999 - findUnit(next, 'dengmao').hp);
  });

  it('a support blow is half a blow, and is never countered on its own', () => {
    const state = stage(DAXING, { dengmao: [6, 7], liubei: [6, 8], guanyu: [5, 7] });
    const foe = findUnit(state, 'dengmao');
    foe.hp = foe.stats.maxHp = 999;
    const [help] = previewAttack(state, findUnit(state, 'liubei'), foe).support;
    const own = previewAttack(state, findUnit(state, 'guanyu'), foe);
    expect(help.max).toBeLessThanOrEqual(Math.ceil(own.max * SUPPORT) + 2);
    const next = attackUnit(state, findUnit(state, 'liubei').uid, foe.uid);
    const counters = next.fx.filter(fx => fx.type === 'hit' && fx.counter);
    expect(counters.every(fx => fx.target === findUnit(next, 'liubei').uid)).toBe(true);
  });

  it('only brothers standing next to the target join, and only for Liu Bei', () => {
    const state = stage(DAXING, { dengmao: [6, 7], liubei: [6, 8], guanyu: [4, 7], zhangfei: [7, 7] });
    const foe = findUnit(state, 'dengmao');
    expect(supporters(state, findUnit(state, 'liubei'), foe).map(unit => unit.id)).toEqual(['zhangfei']);
    findUnit(state, 'liubei').x = 5; findUnit(state, 'liubei').y = 7;
    findUnit(state, 'zhangfei').x = 6; findUnit(state, 'zhangfei').y = 8;
    expect(supporters(state, findUnit(state, 'zhangfei'), foe)).toEqual([]);
  });

  it('when a support blow routs the target, no one else strikes and there is no counter', () => {
    const state = stage(DAXING, { dengmao: [6, 7], liubei: [6, 8], guanyu: [5, 7], zhangfei: [7, 7] });
    const foe = findUnit(state, 'dengmao');
    const liubei = findUnit(state, 'liubei');
    // Liu Bei's own blows leave it on its feet, even a critical one; Guan Yu's finishes it.
    const own = previewAttack({ ...state, units: state.units.filter(unit => !['guanyu', 'zhangfei'].includes(unit.id)) }, liubei, foe);
    foe.hp = Math.ceil(own.max * 1.6) + 1;
    findUnit(state, 'guanyu').stats.atk = 999;
    const next = attackUnit(state, liubei.uid, foe.uid);
    const hits = next.fx.filter(fx => fx.type === 'hit');
    expect(next.units.find(unit => unit.uid === foe.uid).out).toBe(true);
    expect(hits.some(fx => fx.counter)).toBe(false);
    expect(hits.at(-1).support).toBe(true);
    expect(hits.filter(fx => fx.support).map(fx => fx.uid)).toEqual([findUnit(next, 'guanyu').uid]);
  });
});
