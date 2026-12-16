import { describe, expect, it } from 'vitest';
import { XIAPI, XUYI, XUYI_SWIFT } from '../data/scenarios.js';
import { EQUIPS } from '../data/spells.js';
import { CAMPAIGN, SEALS, STORY, sealsLitBy } from '../data/story.js';
import { SPEAKERS, UNITS } from '../data/units.js';
import {
  allyStep, attackUnit, castSpell, createBattle, duelFor, endPlayerPhase, enemyStep, findUnit, gateOpen, moveUnit, openWinches,
  resolveDuel, waitUnit,
} from './battle.js';
import { BRACE, DRUNK, effective, previewAttack } from './combat.js';
import { stepCost } from './grid.js';

const finishEnemyPhase = state => {
  let next = state;
  while (next.phase === 'ally' && !next.outcome) next = allyStep(next);
  while (next.phase === 'enemy' && !next.outcome) next = enemyStep(next);
  return next;
};
const nextTurn = state => finishEnemyPhase(endPlayerPhase(state));
// Clears every enemy but those named, so a test sees one rule at work.
const only = (state, ...ids) => ({ ...state, units: state.units.filter(unit => unit.side !== 'enemy' || ids.includes(unit.id)) });
const lull = state => {
  const lubu = findUnit(state, 'lubu_xz');
  lubu.ai = { ...lubu.ai, type: 'hold', radius: 0, wakeTurn: 99 };
  return state;
};

describe('chapter 8', () => {
  it('runs from the first offer of Xuzhou through Xuyi and the night raid to the end of Chapter 8', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:xiaopei'), ids.indexOf('story:dawn') + 1)).toEqual([
      'story:xiaopei', 'story:sanrang', 'briefing:xuyi', 'battle:xuyi', 'story:wine',
      'briefing:xiapi', 'battle:xiapi', 'story:dawn',
    ]);
  });

  it('lights the second seal, Xuzhou Unfallen, at dawn after the night raid', () => {
    expect(SEALS.find(seal => seal.id === 'xuzhou').scene).toBe('dawn');
    expect(sealsLitBy('dawn')).toEqual({ lit: ['people', 'xuzhou'], fresh: ['xuzhou'] });
    expect(STORY.dawn.some(step => step.seals === 'light')).toBe(true);
    expect(STORY.dawn.some(step => step.book === 'NEAR')).toBe(true);
  });

  it('gives every line of the new scenes and battles a speaker we can draw', () => {
    const lines = [
      ...['sanrang', 'wine', 'dawn'].flatMap(id => STORY[id]),
      ...[XUYI, XIAPI].flatMap(scenario => [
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
    for (const scenario of [XUYI, XIAPI]) {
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

  it('arms Ji Ling, Lü Bu and Gao Shun with prizes of their own', () => {
    const xuyi = createBattle(XUYI, { seed: 1 }), xiapi = createBattle(XIAPI, { seed: 1 });
    expect(findUnit(xuyi, 'jiling').weapon.item).toBe('sanjianBlade');
    expect(findUnit(xiapi, 'lubu_xz').armor.item).toBe('baihuaRobe');
    expect(findUnit(xiapi, 'gaoshun').armor.item).toBe('xianzhenMail');
  });
});

describe('the stand at Xuyi', () => {
  it('sets a halberd wall against horsemen, and only against horsemen', () => {
    const state = createBattle({
      id: 't-brace', map: ['.....'],
      deploy: [{ id: 'guanyu', x: 0, y: 0, lv: 22 }, { id: 'liubei', x: 4, y: 0, lv: 22 }, { id: 'hero', x: 3, y: 0, lv: 20 }],
      enemies: [{ id: 'hn_halberd', x: 1, y: 0, lv: 21, ai: { type: 'hold', radius: 0 } }, { id: 'hn_soldier', x: 2, y: 0, lv: 21, ai: { type: 'hold', radius: 0 } }],
    }, { seed: 1 });
    const guanyu = findUnit(state, 'guanyu'), halberd = findUnit(state, 'hn_halberd');
    // The same halberdier without the wall, so the gap is the wall itself (give or take rounding).
    const bare = { ...halberd, trait: null };
    const intoWall = previewAttack(state, guanyu, halberd), intoBare = previewAttack(state, guanyu, bare);
    expect(intoWall.max / intoBare.max).toBeCloseTo(1 - BRACE, 1);
    expect(intoWall.counter.max / intoBare.counter.max).toBeCloseTo(1 + BRACE, 1);
    // Liu Bei on foot: the wall is nothing to him. (Guan Yu stands aside, or he
    // would ride in with a support blow, into the wall.)
    const liubei = findUnit(state, 'liubei');
    const alone = { ...state, units: state.units.filter(unit => unit.id !== 'guanyu') };
    expect(previewAttack(alone, liubei, halberd, { x: 2, y: 0 }).max).toBe(previewAttack(alone, liubei, bare, { x: 2, y: 0 }).max);
  });

  it('lets Guan Yu take on Xun Zheng at once, but Ji Ling only once he is worn down', () => {
    const state = createBattle(XUYI, { seed: 1 });
    const guanyu = findUnit(state, 'guanyu'), xunzheng = findUnit(state, 'xunzheng'), jiling = findUnit(state, 'jiling');
    expect(duelFor(state, guanyu, xunzheng)).toBeTruthy();
    expect(duelFor(state, guanyu, jiling)).toBeNull();
    jiling.hp = Math.floor(jiling.stats.maxHp * 0.55);
    expect(duelFor(state, guanyu, jiling)).toBeTruthy();
  });

  it('sends Ji Ling back over the Huai once he is beaten below a third, and marks a swift win', () => {
    let state = only(createBattle(XUYI, { seed: 2 }), 'jiling');
    const jiling = findUnit(state, 'jiling');
    jiling.hp = Math.ceil(jiling.stats.maxHp * 0.36);
    jiling.x = 7; jiling.y = 7;
    const guanyu = findUnit(state, 'guanyu');
    guanyu.x = 7; guanyu.y = 8;
    state = attackUnit(state, guanyu.uid, jiling.uid);
    expect(state.outcome).toBe('victory');
    expect(state.turn).toBeLessThanOrEqual(XUYI_SWIFT);
    expect(XUYI.flags(state)).toMatchObject({ xuyi_swift: true, jiling_duel: false });
    expect(XUYI.bonus.find(goal => goal.id === 'swift').check(state)).toBe(true);
  });

  it('lets Guan Yu beat Ji Ling in a duel for the win and the flag', () => {
    let state = createBattle(XUYI, { seed: 3 });
    const jiling = findUnit(state, 'jiling'), guanyu = findUnit(state, 'guanyu');
    jiling.hp = Math.floor(jiling.stats.maxHp * 0.5);
    state = resolveDuel(state, guanyu.uid, jiling.uid, true);
    expect(state.outcome).toBe('victory');
    expect(XUYI.flags(state).jiling_duel).toBe(true);
  });

  it('hides Han Xin’s river formation under the old willow', () => {
    let state = only(createBattle(XUYI, { seed: 4 }));
    const hero = findUnit(state, 'hero');
    hero.x = 13; hero.y = 6;
    state = waitUnit(moveUnit(state, hero.uid, 14, 5), hero.uid);
    expect(state.treasure.found).toBe(true);
    expect(state.treasures).toContain('beishui');
  });
});

describe('the night raid on Xuzhou', () => {
  it('starts Zhang Fei drunk: harder hitting, softer and slower until he sobers up', () => {
    const state = createBattle(XIAPI, { seed: 1 });
    const zhangfei = findUnit(state, 'zhangfei');
    expect(zhangfei.buffs).toEqual([{ type: 'drunk', turns: 3 }]);
    const drunk = effective(state, zhangfei), sober = effective(state, { ...zhangfei, buffs: [] });
    expect(drunk.atk).toBeGreaterThan(sober.atk);
    expect(drunk.def).toBeCloseTo(sober.def * (1 - DRUNK.def) / 1, 0);
    expect(drunk.mov).toBe(sober.mov - DRUNK.mov);
  });

  it('sobers Zhang Fei with 回春 and counts it toward the bonus', () => {
    let state = createBattle(XIAPI, { seed: 1 });
    const hero = findUnit(state, 'hero'), zhangfei = findUnit(state, 'zhangfei');
    state = moveUnit(state, hero.uid, 6, 6);
    state = castSpell(state, hero.uid, 'heal', zhangfei.uid, 1);
    expect(findUnit(state, 'zhangfei').buffs.some(buff => buff.type === 'drunk')).toBe(false);
    expect(state.fx.some(fx => fx.type === 'sober')).toBe(true);
    expect(state.flags.sobered).toBe(true);
    expect(XIAPI.bonus.find(goal => goal.id === 'sober').check(state)).toBe(true);
    expect(XIAPI.flags(state).sobered).toBe(true);
  });

  it('bars the north gate from a winch once the gateway is clear, shutting Lü Bu in', () => {
    let state = createBattle(XIAPI, { seed: 1 });
    expect(gateOpen(state)).toBe(true);
    expect(openWinches(state)).toEqual(XIAPI.bar.winches);
    state = only(state, 'lubu_xz', 'gaoshun');
    const lubu = findUnit(state, 'lubu_xz'), gaoshun = findUnit(state, 'gaoshun');
    // Gao Shun stands in the gateway: the gate cannot swing shut on him.
    gaoshun.x = 7; gaoshun.y = 2;
    lubu.x = 3; lubu.y = 6;
    const zhangfei = findUnit(state, 'zhangfei');
    zhangfei.buffs = [];
    let barred = waitUnit(moveUnit(state, zhangfei.uid, 6, 3), zhangfei.uid);
    expect(gateOpen(barred)).toBe(true);
    // With the gateway clear it shuts.
    gaoshun.x = 7; gaoshun.y = 1;
    barred = waitUnit(moveUnit(state, zhangfei.uid, 6, 3), zhangfei.uid);
    expect(barred.map.tiles[2][7]).toBe('shut');
    expect(gateOpen(barred)).toBe(false);
    expect(openWinches(barred)).toEqual([]);
    expect(barred.fx.some(fx => fx.type === 'close')).toBe(true);
    expect(barred.stats.barred).toBe(1);
    expect(barred.flags.trapped_lubu).toBe(true);
    expect(XIAPI.flags(barred)).toMatchObject({ gate_barred: true, trapped_lubu: true });
  });

  it('stops the waves outside once the gate is shut', () => {
    // Zhang Liao rides up on turn 3 either way; the turn-5 wave comes only through an open gate.
    const run = shut => {
      let state = lull(only(createBattle(XIAPI, { seed: 5 }), 'lubu_xz'));
      if (shut) state.map.tiles[2][7] = 'shut';
      while (state.turn < 6 && !state.outcome) state = nextTurn(state);
      expect(findUnit(state, 'zhangliao')).toBeTruthy();
      return state.units.filter(unit => unit.side === 'enemy' && unit.id === 'xianzhen').length;
    };
    expect(run(false)).toBeGreaterThan(0);
    expect(run(true)).toBe(0);
  });

  it('brings Liu Bei and Guan Yu home on turn 6, or turn 4 after a swift win at Xuyi', () => {
    const arrival = campaign => {
      let state = lull(only(createBattle(XIAPI, { seed: 6, campaign }), 'lubu_xz'));
      state.map.tiles[2][7] = 'shut';
      while (!findUnit(state, 'liubei') && state.turn < 8 && !state.outcome) state = nextTurn(state);
      return { turn: state.turn, guanyu: Boolean(findUnit(state, 'guanyu')) };
    };
    expect(arrival({})).toEqual({ turn: 6, guanyu: true });
    expect(arrival({ xuyi_swift: true })).toEqual({ turn: 4, guanyu: true });
  });

  it('keeps Lü Bu in the city until Liu Bei is back, then lets him run', () => {
    let state = only(createBattle(XIAPI, { seed: 7 }), 'lubu_xz');
    const lubu = findUnit(state, 'lubu_xz'), zhangfei = findUnit(state, 'zhangfei');
    lubu.hp = Math.ceil(lubu.stats.maxHp * 0.41);
    lubu.x = 5; lubu.y = 4;
    zhangfei.buffs = [];
    state = attackUnit(state, zhangfei.uid, lubu.uid);
    expect(state.outcome).toBeNull();
    expect(state.fired).toContain('lubu-stubborn');
    // Liu Bei rides in; the next blow sends Lü Bu off.
    state.units.push({ ...findUnit(state, 'jianyong'), uid: 'u-lb', id: 'liubei', x: 9, y: 9 });
    const chendeng = findUnit(state, 'chendeng');
    chendeng.x = 5; chendeng.y = 6;
    state = attackUnit(state, chendeng.uid, findUnit(state, 'lubu_xz').uid);
    expect(state.outcome).toBe('victory');
  });

  it('calls the three heroes against Lü Bu only with Guan Yu and Zhang Fei both beside him', () => {
    const state = only(createBattle(XIAPI, { seed: 8 }), 'lubu_xz');
    state.units.push({ ...findUnit(state, 'jianyong'), uid: 'u-lb', id: 'liubei', x: 7, y: 6 });
    state.units.push({ ...findUnit(state, 'jianyong'), uid: 'u-gy', id: 'guanyu', x: 8, y: 9 });
    const lubu = findUnit(state, 'lubu_xz'), liubei = findUnit(state, 'liubei');
    lubu.x = 7; lubu.y = 5;
    const zhangfei = findUnit(state, 'zhangfei');
    zhangfei.x = 6; zhangfei.y = 5;
    expect(duelFor(state, liubei, lubu)).toBeNull();
    findUnit(state, 'guanyu').x = 8; findUnit(state, 'guanyu').y = 5;
    expect(duelFor(state, liubei, lubu)).toMatchObject({ title: '三英再戰呂布', party: ['guanyu', 'zhangfei'] });
  });

  it('is lost if either of Liu Bei’s wives falls, but not if Zhang Fei does', () => {
    expect(XIAPI.lose).toEqual(expect.arrayContaining(['ganfuren', 'mifuren', 'hero', 'liubei']));
    expect(XIAPI.lose).not.toContain('zhangfei');
  });

  it('wins at dawn if the city still stands', () => {
    let state = lull(only(createBattle(XIAPI, { seed: 9 }), 'lubu_xz'));
    state.map.tiles[2][7] = 'shut';
    while (!state.outcome && state.turn < 12) state = nextTurn(state);
    expect(state.outcome).toBe('victory');
    expect(state.turn).toBe(10);
  });
});
