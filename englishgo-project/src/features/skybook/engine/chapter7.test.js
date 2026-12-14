import { describe, expect, it } from 'vitest';
import { BEIHAI, XUZHOU } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, STORY } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  allyStep, attackUnit, createBattle, endPlayerPhase, enemyStep, findUnit, rosterAfter, waitUnit,
} from './battle.js';
import { DEADEYE_REACH, effective, previewAttack } from './combat.js';
import { planAlly } from './ai.js';
import { gearBearers } from './gear.js';
import { treasureBearers } from './treasures.js';
import { stepCost } from './grid.js';

const finishEnemyPhase = state => {
  let next = state;
  while (next.phase === 'ally' && !next.outcome) next = allyStep(next);
  while (next.phase === 'enemy' && !next.outcome) next = enemyStep(next);
  return next;
};

describe('chapter 7', () => {
  it('runs from the farewell at Jie Bridge through Beihai and Xuzhou to the end of Chapter 7', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:farewell'), ids.indexOf('story:xiaopei') + 1)).toEqual([
      'story:farewell', 'story:beihai', 'briefing:beihai', 'battle:beihai', 'story:kongrong',
      'briefing:xuzhou', 'battle:xuzhou', 'story:xiaopei',
    ]);
  });

  it('gives every line of the new scenes and battles a speaker we can draw', () => {
    const lines = [
      ...['beihai', 'kongrong', 'xiaopei'].flatMap(id => STORY[id]),
      ...[BEIHAI, XUZHOU].flatMap(scenario => [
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
    for (const scenario of [BEIHAI, XUZHOU]) {
      const state = createBattle(scenario, { seed: 1 });
      for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), `${scenario.id} ${unit.id}`).not.toBeNull();
      const spawns = scenario.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
      for (const spot of [...spawns, ...(scenario.ambush || []), ...(scenario.exits || []), scenario.treasure]) {
        expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${scenario.id} ${spot.x},${spot.y}`).not.toBeNull();
      }
      expect(EQUIPS[scenario.treasure.item]).toBeTruthy();
      for (const question of scenario.report.questions) expect(question.options[question.answer]).toBeTruthy();
    }
  });

  it('arms Guan Hai and Cao Cao’s officers with prizes of their own', () => {
    const beihai = createBattle(BEIHAI, { seed: 1 }), xuzhou = createBattle(XUZHOU, { seed: 1 });
    expect(findUnit(beihai, 'guanhai_bh').weapon.item).toBe('kaishanBlade');
    expect(findUnit(xuzhou, 'caocao_yz').weapon.item).toBe('qixingBlade');
    expect(findUnit(xuzhou, 'xiahoudun').weapon.item).toBe('pozhenSpear');
    expect(findUnit(xuzhou, 'yujin').armor.item).toBe('heiguangMail');
  });

  it('lets Taishi Ci fight as a guest with his own bow, and leave with it', () => {
    const state = createBattle(BEIHAI, { seed: 3 });
    const taishici = findUnit(state, 'taishici');
    expect(taishici).toMatchObject({ side: 'player', guest: true, trait: 'deadeye' });
    expect(taishici.weapon.item).toBe('donglaiBow');
    expect(rosterAfter(state, {}).taishici).toBeUndefined();
    const step = CAMPAIGN.findIndex(entry => entry.type === 'briefing' && entry.id === 'beihai');
    const save = { step, roster: { guanyu: { lv: 20 }, hero: { lv: 19 } }, armory: {}, treasures: [] };
    expect(treasureBearers(save)).not.toContain('taishici');
    expect(gearBearers(save)).not.toContain('taishici');
  });

  it('lets Taishi Ci shoot a tile further than other horse archers, through any cover', () => {
    const state = createBattle({
      id: 't-deadeye', map: ['.......', '.......', '...f...', '.......', '.......'],
      deploy: [{ id: 'taishici', x: 0, y: 2, lv: 20 }, { id: 'jianyong', x: 0, y: 4, lv: 20 }, { id: 'liubei', x: 6, y: 4, lv: 20 }],
      enemies: [{ id: 'yt_soldier', x: 3, y: 2, lv: 15 }],
      win: { rout: true }, lose: ['liubei'], events: [],
    }, { seed: 1 });
    const taishici = findUnit(state, 'taishici'), jianyong = findUnit(state, 'jianyong');
    expect(effective(state, taishici).range).toEqual([2, 2 + DEADEYE_REACH]);
    expect(effective(state, { ...taishici, trait: null }).range).toEqual([2, 2]);
    // The wood shelters the foe from an ordinary archer, but not from him.
    const inWood = findUnit(state, 'yt_soldier'), inOpen = { ...inWood, y: 3 };
    expect(previewAttack(state, taishici, inWood).max).toBe(previewAttack(state, taishici, inOpen).max);
    expect(previewAttack(state, jianyong, inWood).max).toBeLessThan(previewAttack(state, jianyong, inOpen).max);
  });

  it('keeps Kong Rong in his gateway, never striking first, and loses Beihai if he falls', () => {
    let state = createBattle(BEIHAI, { seed: 2 });
    const kongrong = findUnit(state, 'kongrong');
    expect(kongrong).toMatchObject({ x: 7, y: 2, ally: true });
    expect(findUnit(state, 'guanhai_bh')).toMatchObject({ x: 7, y: 3 });
    expect(planAlly(state, kongrong)).toEqual({ to: null, act: null });
    kongrong.hp = 1;
    state = finishEnemyPhase(endPlayerPhase(state));
    expect(state.outcome).toBe('defeat');
    expect(state.reason).toContain('孔融');
  });

  it('wins Xuzhou by holding out until Cao Cao hears of Yanzhou, or by routing his vanguard', () => {
    let state = createBattle(XUZHOU, { seed: 4 });
    // Nobody left to fight but the vanguard, far up the field.
    for (const unit of state.units.filter(other => other.side === 'enemy' && other.tag !== 'vanguard')) unit.out = true;
    state.turn = 9;
    state = finishEnemyPhase(endPlayerPhase(state));
    expect(state.outcome).toBe('victory');
    expect(state.reason).toBe('曹操退兵');

    let routed = createBattle(XUZHOU, { seed: 4 });
    for (const unit of routed.units.filter(other => other.tag === 'vanguard')) unit.out = true;
    routed = waitUnit(routed, findUnit(routed, 'hero').uid);
    expect(routed.outcome).toBe('victory');
    expect(routed.reason).toBe(XUZHOU.win.text);
  });

  it('ends the battle when Cao Cao himself is driven off', () => {
    let state = createBattle(XUZHOU, { seed: 6 });
    const caocao = findUnit(state, 'caocao_yz'), guanyu = findUnit(state, 'guanyu');
    Object.assign(guanyu, { x: 7, y: 1 });
    for (const id of ['cc_soldier']) for (const unit of state.units.filter(other => other.id === id)) unit.out = true;
    caocao.hp = 1;
    state = attackUnit(state, guanyu.uid, caocao.uid);
    expect(state.outcome).toBe('victory');
    expect(state.reason).toBe('逼退曹操');
    expect(XUZHOU.flags(state).beat_caocao).toBe(true);
  });

  it('sends the villagers of Xuzhou to the city gates by themselves', () => {
    let state = createBattle(XUZHOU, { seed: 1 });
    const villager = state.units.find(unit => unit.id === 'xzmin');
    expect(villager).toMatchObject({ ally: true });
    Object.assign(villager, { x: 3, y: 9 });
    state = endPlayerPhase(state);
    while (state.phase === 'ally' && !state.outcome) state = allyStep(state);
    expect(state.stats.evacuated).toContain('xzmin');
  });
});
