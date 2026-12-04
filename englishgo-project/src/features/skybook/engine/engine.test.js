import { describe, expect, it } from 'vitest';
import { DAXING, ZHUO } from '../data/scenarios.js';
import {
  attackUnit, battleRank, cancelMove, castSpell, createBattle, endPlayerPhase, enemyStep, evacuateUnit,
  findUnit, moveRange, moveUnit, recruitTargets, recruitUnit, registerScenario, resolveDuel, rosterAfter, waitUnit,
} from './battle.js';
import { advantage, baseStats, effective, inRange, previewAttack } from './combat.js';
import { planTurn } from './ai.js';
import { key, parseMap, reachable } from './grid.js';
import { autoPlay } from './testBot.js';

const tiny = (overrides = {}) => ({
  id: 'tiny', map: ['.....', '..f..', '.m...', '.....', 'v....'],
  deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 1, y: 0 }],
  enemies: [{ id: 'yt_soldier', x: 4, y: 4, lv: 1 }],
  win: { rout: true }, lose: ['liubei', 'hero'], events: [], ...overrides,
});

describe('grid', () => {
  it('charges terrain costs and keeps cavalry off mountains', () => {
    const map = parseMap(['.m.', '.f.', '...']);
    const state = { map, units: [] };
    const horse = { uid: 'a', side: 'player', move: 'horse', x: 0, y: 0 };
    const reach = reachable(state, horse, 4);
    expect(reach.has(key(1, 0))).toBe(false);
    expect(reach.get(key(1, 1)).cost).toBe(4); // a plain, then forest costs a horse 3
    const foot = { uid: 'b', side: 'player', move: 'foot', x: 0, y: 0 };
    expect(reachable(state, foot, 3).get(key(1, 0)).cost).toBe(3);
  });

  it('lets units pass friends but not foes', () => {
    registerScenario(tiny({ id: 'pass', map: ['.....'], deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 1, y: 0 }], enemies: [{ id: 'yt_soldier', x: 3, y: 0 }] }));
    const state = createBattle(tiny({ id: 'pass', map: ['.....'], deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 1, y: 0 }], enemies: [{ id: 'yt_soldier', x: 3, y: 0 }] }));
    const reach = moveRange(state, findUnit(state, 'liubei'));
    expect(reach.get(key(1, 0)).blocked).toBe(true);
    expect(reach.has(key(2, 0))).toBe(true);
    expect(reach.has(key(4, 0))).toBe(false);
  });
});

describe('combat', () => {
  it('follows the triangle: horse beats foot, foot beats bow, bow beats horse', () => {
    expect(advantage({ cls: 'cavalry' }, { cls: 'infantry' })).toBe(1.25);
    expect(advantage({ cls: 'infantry' }, { cls: 'cavalry' })).toBe(0.8);
    expect(advantage({ cls: 'archer' }, { cls: 'cavalry' })).toBe(1.25);
    expect(advantage({ cls: 'infantry' }, { cls: 'archer' })).toBe(1.25);
    expect(advantage({ cls: 'sage' }, { cls: 'infantry' })).toBe(1);
  });

  it('grows stats with level', () => {
    const low = baseStats('guanyu', 1), high = baseStats('guanyu', 6);
    expect(high.atk).toBeGreaterThan(low.atk);
    expect(high.maxHp).toBeGreaterThan(low.maxHp);
    expect(baseStats('hero', 1).maxSp).toBe(20);
  });

  it('previews damage, kills and counters', () => {
    const state = createBattle(tiny({ id: 'preview', map: ['...'], deploy: [{ id: 'guanyu', x: 0, y: 0 }, { id: 'hero', x: 2, y: 0 }], enemies: [{ id: 'yt_soldier', x: 1, y: 0, lv: 1 }] }));
    const guanyu = findUnit(state, 'guanyu'), foe = findUnit(state, 'yt_soldier');
    const preview = previewAttack(state, guanyu, foe);
    expect(preview.min).toBeGreaterThan(0);
    expect(preview.max).toBeGreaterThanOrEqual(preview.min);
    expect(preview.adv).toBe(1.25);
  });

  it('gives archers more range on high ground and no adjacent shots', () => {
    const state = createBattle(tiny({ id: 'archer', map: ['h....'], deploy: [{ id: 'militia_archer', x: 0, y: 0 }, { id: 'liubei', x: 0, y: 0 }], enemies: [{ id: 'yt_soldier', x: 4, y: 0 }] }));
    const archer = findUnit(state, 'militia_archer');
    expect(effective(state, archer).range).toEqual([2, 4]);
    expect(inRange(state, archer, { x: 1, y: 0 })).toBe(false);
    expect(inRange(state, archer, { x: 4, y: 0 })).toBe(true);
  });
});

describe('battle', () => {
  it('opens the prologue with lines, a tip and seven player units', () => {
    const state = createBattle(ZHUO, { seed: 7 });
    expect(state.units.filter(unit => unit.side === 'player')).toHaveLength(7);
    expect(state.fx.some(fx => fx.type === 'say')).toBe(true);
    expect(state.fx.some(fx => fx.type === 'tip')).toBe(true);
    expect(state.phase).toBe('player');
  });

  it('moves, cancels and waits without touching the original state', () => {
    const start = createBattle(ZHUO, { seed: 3 });
    const hero = findUnit(start, 'hero');
    const moved = moveUnit(start, hero.uid, 5, 4);
    expect(findUnit(moved, 'hero').y).toBe(4);
    expect(findUnit(start, 'hero').y).toBe(5);
    const back = cancelMove(moved, hero.uid);
    expect(findUnit(back, 'hero').y).toBe(5);
    const waited = waitUnit(moved, hero.uid);
    expect(findUnit(waited, 'hero').acted).toBe(true);
  });

  it('resolves an attack with a counterattack', () => {
    const state = createBattle(tiny({ id: 'fight', map: ['...'], deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 2, y: 0 }], enemies: [{ id: 'yt_brute', x: 1, y: 0, lv: 5 }] }), { seed: 9 });
    const after = attackUnit(state, findUnit(state, 'liubei').uid, findUnit(state, 'yt_brute').uid);
    const hits = after.fx.filter(fx => fx.type === 'hit');
    expect(hits).toHaveLength(2);
    expect(hits[1].counter).toBe(true);
    expect(findUnit(after, 'liubei').hp).toBeLessThan(findUnit(state, 'liubei').hp);
  });

  it('scales spells by how the word went', () => {
    const scenario = tiny({ id: 'spell', map: ['....'], deploy: [{ id: 'hero', x: 0, y: 0 }, { id: 'liubei', x: 0, y: 0 }], enemies: [{ id: 'yt_brute', x: 2, y: 0, lv: 9 }] });
    const state = createBattle(scenario, { seed: 1 });
    const hero = findUnit(state, 'hero'), foe = findUnit(state, 'yt_brute');
    const dealt = power => {
      const after = castSpell(state, hero.uid, 'fire', foe.uid, power, { w: 'fire', ok: power >= 1 });
      return foe.hp - findUnit(after, 'yt_brute').hp;
    };
    expect(dealt(1.4)).toBeGreaterThan(dealt(1));
    expect(dealt(1)).toBeGreaterThan(dealt(0.5));
    const after = castSpell(state, hero.uid, 'fire', foe.uid, 1, { w: 'fire', ok: true });
    expect(findUnit(after, 'hero').sp).toBe(hero.sp - 6);
    expect(after.words[0]).toMatchObject({ w: 'fire', spell: 'fire' });
  });

  it('evacuates villagers from exit tiles', () => {
    let state = createBattle(ZHUO, { seed: 2 });
    const elder = findUnit(state, 'elder');
    state.units.find(unit => unit.uid === elder.uid).x = 10;
    state.units.find(unit => unit.uid === elder.uid).y = 8;
    state = evacuateUnit(state, elder.uid);
    expect(findUnit(state, 'elder').out).toBe(true);
    expect(state.stats.evacuated).toEqual(['elder']);
    expect(state.stats.civiliansDown).toBe(0);
  });

  it('lets Liu Bei talk refugees into surrendering', () => {
    const scenario = tiny({ id: 'mercy', map: ['....'], deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 3, y: 0 }], enemies: [{ id: 'refugee', x: 1, y: 0 }, { id: 'yt_soldier', x: 2, y: 0 }] });
    const state = createBattle(scenario);
    const liubei = findUnit(state, 'liubei');
    expect(recruitTargets(state, liubei).map(unit => unit.id)).toEqual(['refugee']);
    const after = recruitUnit(state, liubei.uid, findUnit(state, 'refugee').uid);
    expect(findUnit(after, 'refugee').surrendered).toBe(true);
    expect(after.stats.recruited).toBe(1);
    expect(after.stats.refugeesDown).toBe(0);
  });

  it('settles a won duel and shakes the enemy', () => {
    const state = createBattle(DAXING, { seed: 4 });
    const zhangfei = findUnit(state, 'zhangfei'), dengmao = findUnit(state, 'dengmao');
    const after = resolveDuel(state, zhangfei.uid, dengmao.uid, true, [{ w: 'brave', ok: true }]);
    expect(findUnit(after, 'dengmao').out).toBe(true);
    expect(after.stats.duelsWon).toBe(1);
    expect(findUnit(after, 'cheng').buffs.some(buff => buff.type === 'shaken')).toBe(true);
    expect(findUnit(after, 'cheng').ai.awake).toBe(true);
    // A duel happens once.
    expect(resolveDuel(after, zhangfei.uid, dengmao.uid, true)).toBe(after);
  });

  it('sends raiders to burn villages', () => {
    const scenario = tiny({ id: 'raid', map: ['......', '.....v'], deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 0, y: 1 }], enemies: [{ id: 'yt_rider', x: 4, y: 0, ai: { type: 'plunder' } }] });
    let state = createBattle(scenario);
    expect(planTurn(state, findUnit(state, 'yt_rider')).act).toEqual({ type: 'plunder' });
    state = endPlayerPhase(state);
    state = enemyStep(state);
    expect(state.map.tiles[1][5]).toBe('ruins');
    expect(state.stats.plundered).toBe(1);
  });

  it('runs a full enemy phase back to the player', () => {
    let state = endPlayerPhase(createBattle(DAXING, { seed: 5 }));
    let guard = 0;
    while (state.phase === 'enemy' && !state.outcome && guard++ < 50) state = enemyStep(state);
    expect(state.outcome).toBe(null);
    expect(state.phase).toBe('player');
    expect(state.turn).toBe(2);
  });

  it('survives a first turn of doing nothing in the prologue', () => {
    let state = endPlayerPhase(createBattle(ZHUO, { seed: 5 }));
    let guard = 0;
    while (state.phase === 'enemy' && !state.outcome && guard++ < 50) state = enemyStep(state);
    expect(state.outcome).toBe(null);
    expect(state.turn).toBe(2);
  });

  it('brings Zou Jing on turn 4 and the west ambush on turn 5', () => {
    const start = createBattle(DAXING, { seed: 6 });
    let state = { ...start, turn: 3, phase: 'enemy', queue: [] };
    state = enemyStep(state);
    expect(state.turn).toBe(4);
    expect(findUnit(state, 'zoujing')?.side).toBe('player');
    expect(state.units.some(unit => unit.tag === 'ambush')).toBe(false);
    state = endPlayerPhase({ ...state, turn: 5 });
    const ambush = state.units.filter(unit => unit.tag === 'ambush');
    expect(ambush.length).toBe(3);
    expect(ambush.every(unit => unit.acted)).toBe(true); // they strike next turn
  });

  it('carries levels and equipment into the next roster', () => {
    const state = createBattle(ZHUO, { seed: 8 });
    const roster = rosterAfter(state, {});
    expect(roster.hero.lv).toBe(1);
    expect(roster.elder).toBeUndefined();
  });
});

// A greedy bot plays both battles. It has no undo, no foresight and walks
// into kill zones, so its win rate is a floor for a real player. These
// floors keep balance changes honest: the tutorial must stay winnable and
// the easy first chapter must stay friendly.
describe('balance', () => {
  const FLOOR = { zhuo: { easy: 5, normal: 4, hard: 0 }, daxing: { easy: 4, normal: 0, hard: 0 } };
  for (const scenario of [ZHUO, DAXING]) {
    for (const difficulty of ['easy', 'normal', 'hard']) {
      it(`${scenario.id} on ${difficulty} ends cleanly`, () => {
        const runs = [100, 107, 114, 121, 128, 135].map(seed => autoPlay(scenario, { difficulty, seed }));
        for (const run of runs) {
          expect(['victory', 'defeat']).toContain(run.outcome);
          expect(run.turn).toBeLessThanOrEqual(scenario.turnLimit + 1);
        }
        expect(runs.filter(run => run.outcome === 'victory').length).toBeGreaterThanOrEqual(FLOOR[scenario.id][difficulty]);
        const won = runs.find(run => run.outcome === 'victory');
        if (won) expect(['S', 'A', 'B', 'C']).toContain(battleRank(won.state));
      });
    }
  }
});
