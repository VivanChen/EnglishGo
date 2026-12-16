import { describe, expect, it } from 'vitest';
import {
  ANXI, BAIMA, BAMEN, BEIHAI, DAXING, GUANGZONG, GUCHENG, HULAO, JIANGXIA, JIEJI, JIEQIAO, LIUDAI, OPENSIDE, PANHE, PENGCHENG, QINGZHOU, QUYANG, RANGSHAN, SISHUI, TANXI, TUSHAN, WANCHENG, WUGUAN, XIAOPEI_FLOOD, XIAPI, XUYI, XUZHOU, YANJIN, YEZOU, YINGCHUAN, YUYANG, ZHUANCHENG, ZHUO,
} from '../data/scenarios.js';
import { MOMENTUM_MAX } from '../data/tactics.js';
import { CAMPAIGN, SEALS, sealsLitAt, sealsLitBy } from '../data/story.js';
import { CLASSES, TERRAIN } from '../data/classes.js';
import { UNITS } from '../data/units.js';
import { PROMOTION_LEVELS, career, heroStageAt, personalAbilities, promotionPath } from '../data/progression.js';
import { weaponsAt, weaponsForBattle } from '../data/weapons.js';
import { GEAR, MAX_GEAR_LEVEL, gearBonus, gearLevelFor, gearNeed } from '../data/gear.js';
import { armoryAfter, canWield, equipGear, gearChoices, idleGear, issuedKit, kitFor, kitOf, smeltExp, smeltGear, smeltTargets, trainGear } from './gear.js';
import { assignTreasure, ownedTreasures } from './treasures.js';
import {
  aiStep, allActed, allyStep, attackUnit, battleRank, canAct, canEvacuate, cancelMove, castSpell, createBattle, drillGains, duelFor, endPlayerPhase, enemyStep, evacuateUnit,
  findUnit, moveRange, moveUnit, recruitTargets, recruitUnit, registerScenario, resolveDuel, rosterAfter, standingAltars, strikeSpot, waitUnit,
} from './battle.js';
import {
  COMMAND, LEVEL_EXP, MAX_LEVEL, PEERLESS, addExp, advantage, baseStats, canCounter, commandedBy, effective, enemyLevel, growthRates, inRange, previewAttack, softening, warded,
} from './combat.js';
import { enemyMoveRange, planAlly, planTurn, threatMap } from './ai.js';
import { key, manhattan, parseMap, reachable, stepCost } from './grid.js';
import { autoPlay } from './testBot.js';
import { fireDanger } from './fire.js';

const tiny = (overrides = {}) => ({
  id: 'tiny', map: ['.....', '..f..', '.m...', '.....', 'v....'],
  deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 1, y: 0 }],
  enemies: [{ id: 'yt_soldier', x: 4, y: 4, lv: 1 }],
  win: { rout: true }, lose: ['liubei', 'hero'], events: [], ...overrides,
});

describe('grid', () => {
  it('shows the current guard post separately from potential threats after the guard wakes, including armed refugees', () => {
    const state = createBattle(tiny({
      map: ['.......'], deploy: [{ id: 'liubei', x: 6, y: 0 }],
      enemies: [{ id: 'refugee', x: 1, y: 0, ai: { type: 'guard', leash: 1, radius: 1 } }],
    }));
    const guard = findUnit(state, 'refugee');
    expect([...enemyMoveRange(state, guard).keys()]).toEqual(['1,0']);
    expect(enemyMoveRange(state, guard, true).has('3,0')).toBe(false);
    expect(threatMap(state).get('3,0')).toBe(1);
    expect(threatMap(state).has('4,0')).toBe(false);
    expect(threatMap(state, 'enemy', { assumeAwake: false }).has('3,0')).toBe(false);
  });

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

  it('gives every unit three ratings and keeps ordinary troops below Guan Yu in attack at equal levels', () => {
    for (const unit of Object.values(UNITS)) {
      for (const key of ['strength', 'leadership', 'intelligence']) {
        const score = unit.abilities[key];
        expect(Number.isInteger(score) && score >= 1 && score <= 100).toBe(true);
      }
    }
    const troops = ['jianyong', 'han_archer', 'han_soldier', 'yt_soldier', 'yt_archer', 'yt_rider', 'yt_brute', 'yt_taoist', 'refugee'];
    for (const id of troops) {
      expect(growthRates(UNITS[id]).atk).toBeLessThan(growthRates(UNITS.guanyu).atk);
      const side = id.startsWith('yt_') || id === 'refugee' ? 'enemy' : 'player';
      for (let lv = 1; lv <= MAX_LEVEL; lv++) {
        expect(baseStats(id, side === 'enemy' ? enemyLevel(lv, 'hard') : lv).atk).toBeLessThan(baseStats('guanyu', lv).atk);
      }
    }
  });

  it('combines abilities with class specialties independently', () => {
    const abilities = { strength: 100, leadership: 80, intelligence: 70 };
    const cavalry = growthRates({ cls: 'cavalry', abilities });
    const infantry = growthRates({ cls: 'infantry', abilities });
    const sage = growthRates({ cls: 'sage', abilities });
    expect(cavalry.atk).toBe(2.4);
    expect(cavalry.atk).toBeGreaterThan(infantry.atk);
    expect(infantry.def).toBeGreaterThan(cavalry.def);
    expect(sage.int).toBeGreaterThan(infantry.int);
    const lowerStrength = growthRates({ cls: 'cavalry', abilities: { ...abilities, strength: 70 } });
    expect(lowerStrength).toEqual({ ...cavalry, atk: 1.8 });
  });

  it('accumulates fractional growth across level-ups and roster carryover', () => {
    const state = createBattle(ZHUO);
    const guanyu = findUnit(state, 'guanyu');
    guanyu.hp -= 7;
    guanyu.equip = 'mirror';
    addExp(guanyu, 5 * LEVEL_EXP + 23);
    expect(guanyu.lv).toBe(10);
    expect(guanyu.stats).toEqual(baseStats('guanyu', 10));
    expect(guanyu.hp).toBe(guanyu.stats.maxHp - 7);
    // The weeks of drilling before Daxing add a level on top of what Zhuo earned.
    const next = createBattle(DAXING, { roster: rosterAfter(state) });
    expect(findUnit(next, 'guanyu')).toMatchObject({ stats: baseStats('guanyu', 11), lv: 11, exp: 23, equip: 'mirror' });
  });

  it('promotes cavalry at both thresholds, grants its bonus once and applies faster growth only going forward', () => {
    const scenario = tiny({ deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 1, y: 0 }, { id: 'zoujing', x: 2, y: 0, lv: 5 }] });
    const zoujing = findUnit(createBattle(scenario), 'zoujing');
    const promotions = addExp(zoujing, 7 * LEVEL_EXP).filter(up => up.promotion);
    expect(promotions.map(up => [up.lv, up.promotion])).toEqual([[6, '重騎兵'], [12, '驍騎兵']]);
    expect(zoujing.stats).toEqual(baseStats('zoujing', 12));
    const [plain, promoted] = [0, 1].map(rank => growthRates(UNITS.zoujing, rank));
    const start = baseStats('zoujing', 1);
    expect(zoujing.stats.atk).toBe(Math.round(start.atk + 5 * plain.atk + 6 * promoted.atk + 3));
    expect(baseStats('zoujing', 6).def).toBe(Math.round(start.def + 5 * plain.def + 2));
    expect(career('cavalry', 5).name).toBe('騎兵');
    expect(career('cavalry', 11).name).toBe('重騎兵');
    expect(career('civilian', MAX_LEVEL).name).toBe('百姓');
  });

  it('takes the sworn brothers down promotion lines of their own with bigger bonuses', () => {
    const guanyu = findUnit(createBattle(ZHUO), 'guanyu');
    const promotions = addExp(guanyu, 7 * LEVEL_EXP).filter(up => up.promotion);
    expect(promotions.map(up => [up.lv, up.promotion])).toEqual([[6, '偃月騎將'], [12, '別部司馬']]);
    expect(guanyu.stats).toEqual(baseStats('guanyu', 12));
    const [plain, promoted] = [0, 1].map(rank => growthRates(UNITS.guanyu, rank));
    const start = baseStats('guanyu', 1);
    expect(guanyu.stats.atk).toBe(Math.round(start.atk + 5 * plain.atk + 6 * promoted.atk + 2 + 3));
    expect(guanyu.stats.def).toBe(Math.round(start.def + 5 * plain.def + 6 * promoted.def + 1 + 2));
    expect(career('cavalry', 11, 0, 'guanyu').name).toBe('偃月騎將');
    expect(career('infantry', 12, 0, 'zhangfei').name).toBe('中郎將');
    expect(career('lord', 6, 0, 'liubei').next).toBe('Lv 12 → 平原相（防禦 +1、策略力 +3）');
    expect(career('infantry', 12, 0, 'han_soldier').name).toBe('近衛步兵');
    expect(career('archer', 12, 0, 'jianyong').name).toBe('縱橫說客');
    // The final titles wait for level 40.
    expect(career('cavalry', 39, 0, 'guanyu')).toEqual({ name: '前將軍', next: 'Lv 40 → 武聖（攻擊 +6、防禦 +3）' });
    expect(career('infantry', MAX_LEVEL, 0, 'zhangfei')).toEqual({ name: '萬人敵', next: '' });
    expect(career('lord', 40, 0, 'liubei').name).toBe('仁德之君');
  });

  it('awards the strategist each story bonus once and uses the awakened stats through later level-ups', () => {
    expect([0, 2, 3, 6, 7, 8].map(heroStageAt)).toEqual([0, 0, 1, 1, 1, 2]);
    expect(personalAbilities(UNITS.hero, 2)).toEqual({ strength: 34, leadership: 68, intelligence: 99 });
    expect(career('sage', 20, 0).name).toBe('行軍參謀');
    expect(career('sage', 1, 2).name).toBe('天命軍師');
    const hero = findUnit(createBattle(DAXING), 'hero');
    expect(hero.heroStage).toBe(1);
    expect(hero.stats.def).toBeGreaterThan(baseStats('hero', hero.lv).def);
    expect(addExp(hero, 5 * LEVEL_EXP).every(up => !up.promotion)).toBe(true);
    expect(hero.stats).toEqual(baseStats('hero', hero.lv, 1));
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
    const state = createBattle(tiny({ id: 'archer', map: ['h....'], deploy: [{ id: 'jianyong', x: 0, y: 0 }, { id: 'liubei', x: 0, y: 0 }], enemies: [{ id: 'yt_soldier', x: 4, y: 0 }] }));
    const archer = findUnit(state, 'jianyong');
    expect(effective(state, archer).range).toEqual([2, 4]);
    expect(inRange(state, archer, { x: 1, y: 0 })).toBe(false);
    expect(inRange(state, archer, { x: 4, y: 0 })).toBe(true);
  });
});

describe('battle', () => {
  it('keeps one holder per treasure, returns replaced equipment and recovers old collections', () => {
    const old = { step: 3, roster: { guanyu: { lv: 5, equip: 'mirror' }, hero: { lv: 2 } } };
    expect(ownedTreasures(old).sort()).toEqual(['marchMap', 'mirror', 'peachKnot']);
    expect(assignTreasure(old, 'notes', 'guanyu')).toBe(old);
    expect(assignTreasure(old, 'mirror', 'leihu')).toBe(old);
    let save = assignTreasure(old, 'marchMap', 'guanyu');
    save = assignTreasure(save, 'marchMap', 'hero');
    expect(save.roster).toEqual({ guanyu: { lv: 5, equip: null }, hero: { lv: 2, equip: 'marchMap' } });
    const unequipped = assignTreasure(save, 'marchMap', '');
    expect(unequipped.roster.hero.equip).toBe(null);
    expect(ownedTreasures(unequipped).sort()).toEqual(ownedTreasures(old).sort());
  });

  it('applies treasure effects to movement, strategy and healing with an adjacent ally', () => {
    const equipped = createBattle(tiny(), { roster: { hero: { equip: 'notes' }, liubei: { equip: 'marchMap' } } });
    const hero = findUnit(equipped, 'hero'), leader = findUnit(equipped, 'liubei');
    expect(effective(equipped, leader).mov).toBe(5);
    expect(effective(equipped, hero).int).toBe(hero.stats.int + 4 + gearBonus(hero.weapon).int);
    leader.equip = 'peachKnot';
    leader.hp -= 12;
    const start = { ...equipped, phase: 'enemy', queue: [] };
    expect(findUnit(enemyStep(start), 'liubei').hp).toBe(leader.hp + 6);
    hero.x = 3;
    expect(findUnit(enemyStep(start), 'liubei').hp).toBe(leader.hp);
  });

  it('equips the discovered mirror while keeping the previous treasure in the collection', () => {
    const start = createBattle(DAXING, { roster: { guanyu: { equip: 'marchMap' } } });
    const guanyu = findUnit(start, 'guanyu');
    Object.assign(guanyu, { x: start.treasure.x, y: start.treasure.y });
    const after = waitUnit(start, guanyu.uid);
    const bearer = findUnit(after, 'guanyu');
    expect(after.treasures).toEqual(['marchMap', 'mirror']);
    expect(bearer.equip).toBe('mirror');
    expect(effective(after, bearer).def).toBe(bearer.stats.def + 4 + gearBonus(bearer.armor).def);
    expect(start.treasures).toEqual(['marchMap']);
  });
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

  it('lets the villagers, as allies, walk out at the exits on their own', () => {
    let state = createBattle(ZHUO, { seed: 2 });
    const elder = findUnit(state, 'elder');
    expect(elder).toMatchObject({ side: 'player', ally: true });
    Object.assign(elder, { x: 10, y: 6 });
    // They take no orders from us.
    expect(canAct(state, elder)).toBe(false);
    expect(evacuateUnit(state, elder.uid)).toBe(state);
    expect(moveUnit(state, elder.uid, 10, 7)).toBe(state);
    state = endPlayerPhase(state);
    expect(state.phase).toBe('ally');
    expect(state.fx).toContainEqual({ type: 'phase', phase: 'ally', turn: 1 });
    while (state.phase === 'ally') state = allyStep(state);
    expect(findUnit(state, 'elder')).toMatchObject({ out: true, safe: true });
    expect(state.stats.evacuated).toEqual(['elder']);
    expect(state.stats.civiliansDown).toBe(0);
    expect(state.phase).toBe('enemy');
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
    while (state.phase !== 'player' && !state.outcome && guard++ < 50) state = aiStep(state);
    expect(state.outcome).toBe(null);
    expect(state.phase).toBe('player');
    expect(state.turn).toBe(2);
  });

  it('survives a first turn of doing nothing in the prologue', () => {
    let state = endPlayerPhase(createBattle(ZHUO, { seed: 5 }));
    let guard = 0;
    while (state.phase !== 'player' && !state.outcome && guard++ < 50) state = aiStep(state);
    expect(state.outcome).toBe(null);
    expect(state.turn).toBe(2);
  });

  it('brings Zou Jing on turn 4 and the west ambush on turn 5', () => {
    const start = createBattle(DAXING, { seed: 6 });
    let state = { ...start, turn: 3, phase: 'enemy', queue: [] };
    state = enemyStep(state);
    expect(state.turn).toBe(4);
    expect(findUnit(state, 'zoujing')).toMatchObject({ side: 'player', ally: true });
    expect(state.units.some(unit => unit.tag === 'ambush')).toBe(false);
    state = endPlayerPhase({ ...state, turn: 5 });
    while (state.phase === 'ally') state = allyStep(state);
    const ambush = state.units.filter(unit => unit.tag === 'ambush');
    expect(ambush.length).toBe(3);
    expect(ambush.every(unit => unit.acted)).toBe(true); // they strike next turn
  });

  it('carries levels and equipment into the next roster', () => {
    const state = createBattle(ZHUO, { seed: 8 });
    const roster = rosterAfter(state, {});
    expect(roster.hero.lv).toBe(3);
    expect(roster.elder).toBeUndefined();
  });

  it('adds the drilling levels on top of what the prologue earned', () => {
    const fresh = createBattle(DAXING);
    expect([findUnit(fresh, 'liubei').lv, findUnit(fresh, 'hero').lv, findUnit(fresh, 'guanyu').lv]).toEqual([5, 4, 6]);
    const roster = { liubei: { lv: 4, exp: 30, equip: null }, hero: { lv: 2, exp: 10, equip: null } };
    const drilled = createBattle(DAXING, { roster });
    expect(findUnit(drilled, 'liubei')).toMatchObject({ lv: 6, exp: 30, stats: baseStats('liubei', 6) });
    expect(findUnit(drilled, 'hero').lv).toBe(3);
    expect(drillGains(DAXING, roster)).toContainEqual({ id: 'liubei', from: 4, to: 6 });
  });

  it('saves the strategist from the first lethal blow, then loses the battle when they fall', () => {
    const scenario = tiny({ id: 'guard', map: ['...'], deploy: [{ id: 'hero', x: 0, y: 0 }, { id: 'liubei', x: 2, y: 0 }], enemies: [{ id: 'yt_brute', x: 1, y: 0, lv: 9, ai: { type: 'charge' } }] });
    let state = createBattle(scenario, { seed: 3 });
    state.units.find(unit => unit.id === 'hero').hp = 5;
    const hero = findUnit(state, 'hero'), brute = findUnit(state, 'yt_brute');
    expect(previewAttack(state, brute, hero)).toMatchObject({ kill: false, guarded: true });
    // The brute's counter would knock the strategist out.
    state = attackUnit(state, hero.uid, brute.uid);
    expect(findUnit(state, 'hero')).toMatchObject({ hp: 1, out: false, guardUsed: true });
    expect(state.fx.map(fx => fx.type)).toContain('guard');
    expect(state.outcome).toBe(null);
    state = endPlayerPhase(state);
    let guard = 0;
    while (state.phase === 'enemy' && !state.outcome && guard++ < 10) state = enemyStep(state);
    expect(state.outcome).toBe('defeat');
    expect(state.reason).toBe('軍師撤退了');
  });

  it('pulls the counter against a refugee, so sparing them stays the player’s choice', () => {
    const scenario = tiny({ id: 'spare', map: ['.....'], deploy: [{ id: 'guanyu', x: 1, y: 0, lv: 12 }, { id: 'liubei', x: 4, y: 0 }, { id: 'hero', x: 3, y: 0 }],
      enemies: [{ id: 'refugee', x: 0, y: 0, ai: { type: 'charge' } }], win: { defeat: 'leihu' } });
    let state = endPlayerPhase(createBattle(scenario, { seed: 2 }));
    const fx = [];
    let guard = 0;
    while (state.phase === 'enemy' && guard++ < 10) { state = enemyStep(state); fx.push(...state.fx); }
    expect(fx.find(item => item.type === 'hit' && item.counter)).toMatchObject({ spared: true });
    expect(findUnit(state, 'refugee')).toMatchObject({ hp: 1, out: false });
    expect(state.stats.refugeesDown).toBe(0);
  });

  it('lets a Taoist cast only while charms last and answer blows with a staff', () => {
    const scenario = tiny({ id: 'charms', map: ['......'], deploy: [{ id: 'zhangfei', x: 2, y: 0, lv: 6 }, { id: 'liubei', x: 5, y: 0 }, { id: 'hero', x: 4, y: 0 }],
      enemies: [{ id: 'yt_taoist', x: 0, y: 0, lv: 4, ai: { type: 'hold', radius: 0 } }], win: { defeat: 'leihu' } });
    const state = createBattle(scenario, { seed: 4 });
    expect(findUnit(createBattle(scenario, { difficulty: 'easy' }), 'yt_taoist').charms).toBe(2);
    const taoist = findUnit(state, 'yt_taoist'), zhangfei = findUnit(state, 'zhangfei');
    expect(taoist).toMatchObject({ charms: 3, maxCharms: 3 });
    expect(effective(state, taoist).range).toEqual([1, 2]);
    const spell = previewAttack(state, taoist, zhangfei);
    const spent = { ...taoist, charms: 0 };
    expect(effective(state, spent).range).toEqual([1, 1]);
    expect(previewAttack(state, spent, zhangfei, { x: 1, y: 0 }).max).toBeLessThan(spell.min / 2);
    // No counter from two tiles away, and only a staff from the next tile.
    expect(canCounter(state, taoist, zhangfei)).toBe(false);
    const close = previewAttack(state, zhangfei, taoist, { x: 1, y: 0 });
    expect(close.counter.max).toBeLessThan(spell.min / 2);
    // Attacking spends a charm.
    let next = endPlayerPhase(state);
    next.units.find(unit => unit.id === 'yt_taoist').ai.awake = true;
    let guard = 0;
    while (next.phase === 'enemy' && guard++ < 10) next = enemyStep(next);
    expect(findUnit(next, 'yt_taoist').charms).toBe(2);
  });

  it('ranks only on named officers who retreat', () => {
    const state = createBattle(ZHUO, { seed: 1 });
    Object.assign(state, { outcome: 'victory', turn: 5, bonus: [{ done: true }, { done: true }, { done: true }] });
    const clean = battleRank(state);
    state.stats.retreated = ['han_archer'];
    expect(battleRank(state)).toBe(clean);
    state.stats.retreated = ['han_archer', 'jianyong'];
    expect(battleRank(state)).not.toBe(clean);
  });

  it('forges the brothers’ weapons in the march scene, before Daxing', () => {
    expect([1, 4, 5].map(step => weaponsAt(step).length)).toEqual([0, 0, 3]);
    // At Zhuo the brothers still carry standard issue.
    const zhuo = createBattle(ZHUO);
    expect(['liubei', 'guanyu', 'zhangfei', 'hero'].map(id => findUnit(zhuo, id).weapon.item)).toEqual(['ironSword', 'longSpear', 'saber', 'featherFan']);
    const daxing = createBattle(DAXING);
    expect(['liubei', 'guanyu', 'zhangfei', 'hero'].map(id => findUnit(daxing, id).weapon.item))
      .toEqual(['twinSwords', 'qinglong', 'serpent', 'featherFan']);
    const guanyu = findUnit(daxing, 'guanyu');
    // Liu Bei stands within two tiles, so his Command adds a tenth.
    expect(commandedBy(daxing, guanyu)?.id).toBe('liubei');
    expect(effective(daxing, guanyu).atk).toBeCloseTo((guanyu.stats.atk + GEAR.qinglong.atk + guanyu.weapon.lv - 1) * (1 + COMMAND), 5);
    expect(previewAttack(daxing, guanyu, findUnit(daxing, 'yt_soldier')).crit).toBeCloseTo(0.2);
    // A forged weapon takes its owner's weapon slot and goes back into the roster with him.
    expect(rosterAfter(daxing).guanyu).toEqual({ lv: guanyu.lv, exp: guanyu.exp, equip: null, weapon: 'qinglong', armor: 'guanyu:armor' });
  });

  it('lets Zhang Fei’s spear strike and answer from two tiles away', () => {
    const scenario = tiny({ id: 'spear', map: ['.....'], deploy: [{ id: 'zhangfei', x: 2, y: 0 }, { id: 'liubei', x: 4, y: 0 }, { id: 'hero', x: 3, y: 0 }],
      enemies: [{ id: 'yt_archer', x: 0, y: 0, ai: { type: 'hold', radius: 0 } }] });
    const bare = createBattle(scenario);
    const armed = createBattle(scenario, { weapons: ['serpent'] });
    const archer = unit => findUnit(unit, 'yt_archer'), zhangfei = unit => findUnit(unit, 'zhangfei');
    expect(effective(armed, zhangfei(armed)).range).toEqual([1, 2]);
    expect(canCounter(bare, zhangfei(bare), archer(bare))).toBe(false);
    expect(canCounter(armed, zhangfei(armed), archer(armed))).toBe(true);
    expect(inRange(armed, zhangfei(armed), archer(armed))).toBe(true);
  });

  it('lets Liu Bei follow up with a half-strength second sword, earning experience once', () => {
    const scenario = tiny({ id: 'swords', map: ['.....'], deploy: [{ id: 'liubei', x: 1, y: 0 }, { id: 'hero', x: 4, y: 0 }],
      enemies: [{ id: 'leihu', x: 2, y: 0, ai: { type: 'hold', radius: 0 } }] });
    const state = createBattle(scenario, { weapons: ['twinSwords'], seed: 9 });
    const liubei = findUnit(state, 'liubei'), leihu = findUnit(state, 'leihu');
    leihu.hp = leihu.stats.maxHp = 400;
    const single = previewAttack(state, { ...liubei, weapon: null }, leihu);
    const double = previewAttack(state, liubei, leihu);
    expect(double.follow).toBe(true);
    expect(double.min).toBeGreaterThan(single.min * 1.4);
    const next = attackUnit(state, liubei.uid, leihu.uid);
    const blows = next.fx.filter(fx => fx.type === 'hit' && fx.uid === liubei.uid);
    expect(blows.map(fx => Boolean(fx.follow))).toEqual([false, true]);
    expect(blows[1].dmg).toBeLessThan(blows[0].dmg);
    expect(next.fx.filter(fx => fx.type === 'exp' && fx.uid === liubei.uid)).toHaveLength(1);
    // The counter still comes, after both blows.
    const counter = next.fx.findIndex(fx => fx.type === 'hit' && fx.counter);
    expect(counter).toBeGreaterThan(next.fx.indexOf(blows[1]));
  });
});

describe('one-tap attack', () => {
  const field = (deploy, foe, map = ['.......', '.......', '.......']) => createBattle(tiny({
    map, deploy, enemies: [{ id: 'yt_soldier', ...foe, lv: 1, ai: { type: 'hold', radius: 0 } }],
  }));

  it('walks into cover beside the foe rather than to the nearest tile', () => {
    const state = field([{ id: 'liubei', x: 1, y: 1 }, { id: 'hero', x: 0, y: 0 }], { x: 3, y: 1 }, ['.......', '.......', '...f...']);
    expect(strikeSpot(state, findUnit(state, 'liubei'), findUnit(state, 'yt_soldier'))).toEqual({ x: 3, y: 2 });
  });

  it('lets cavalry ride far enough to charge', () => {
    const state = field([{ id: 'guanyu', x: 0, y: 1 }, { id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 0, y: 2 }], { x: 3, y: 1 });
    const guanyu = findUnit(state, 'guanyu');
    const spot = strikeSpot(state, guanyu, findUnit(state, 'yt_soldier'));
    expect(Math.abs(spot.x - 3) + Math.abs(spot.y - 1)).toBe(1);
    expect(moveRange(state, guanyu).get(key(spot.x, spot.y)).steps).toBeGreaterThanOrEqual(4);
  });

  it('keeps an archer where it stands when the foe is already in range', () => {
    const state = field([{ id: 'jianyong', x: 0, y: 1 }, { id: 'liubei', x: 6, y: 0 }, { id: 'hero', x: 6, y: 2 }], { x: 2, y: 1 });
    expect(strikeSpot(state, findUnit(state, 'jianyong'), findUnit(state, 'yt_soldier'))).toEqual({ x: 0, y: 1 });
  });

  it('has no spot for a foe out of reach, an ally, or a unit that has already moved', () => {
    let state = field([{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 0, y: 2 }], { x: 6, y: 1 });
    const liubei = findUnit(state, 'liubei');
    expect(strikeSpot(state, liubei, findUnit(state, 'yt_soldier'))).toBeNull();
    expect(strikeSpot(state, liubei, findUnit(state, 'hero'))).toBeNull();
    state = moveUnit(state, liubei.uid, 2, 0);
    expect(strikeSpot(state, findUnit(state, 'liubei'), findUnit(state, 'yt_soldier'))).toBeNull();
  });
});

describe('qingzhou', () => {
  it('plays out the feint: the gong brings the brothers with their saved progress, panics the valley and lets the city sally', () => {
    const roster = { guanyu: { lv: 9, exp: 40, equip: 'mirror' }, zhangfei: { lv: 8, exp: 0, equip: null } };
    let state = createBattle(QINGZHOU, { roster, seed: 3 });
    expect(findUnit(state, 'guanyu')).toBeNull();
    // Reaching the north before the gong opens nothing.
    const archer = findUnit(state, 'jianyong');
    Object.assign(archer, { x: 7, y: 3 });
    state = waitUnit(state, archer.uid);
    expect(state.fired).not.toContain('sally');
    // Two vanguard soldiers have chased Liu Bei into the valley.
    const chasers = state.units.filter(unit => unit.id === 'yt_soldier' && unit.ai.type === 'charge').slice(0, 2);
    Object.assign(chasers[0], { x: 5, y: 7 });
    Object.assign(chasers[1], { x: 8, y: 8 });
    const before = effective(state, chasers[0]);
    Object.assign(findUnit(state, 'liubei'), { x: 6, y: 11 });
    state = waitUnit(state, findUnit(state, 'liubei').uid);
    expect(state.fired).toContain('gong');
    expect(findUnit(state, 'guanyu')).toMatchObject({ side: 'player', lv: 9, exp: 40, equip: 'mirror', weapon: { item: 'qinglong' }, acted: false });
    expect(findUnit(state, 'zhangfei')).toMatchObject({ lv: 8, weapon: { item: 'serpent' } });
    const panicked = state.units.filter(unit => unit.buffs.some(buff => buff.type === 'panic'));
    expect(panicked.map(unit => unit.uid).sort()).toEqual(chasers.map(unit => unit.uid).sort());
    expect(state.stats.lured).toBe(2);
    const after = effective(state, state.units.find(unit => unit.uid === chasers[0].uid));
    expect(after.atk).toBeCloseTo(before.atk * 0.8);
    expect(after.def).toBeCloseTo(before.def * 0.8);
    // Pushing back to the walls brings Gong Jing's garrison out and wakes Guan Hai.
    const hero = findUnit(state, 'hero');
    state = waitUnit(moveUnit(state, hero.uid, 6, 3), hero.uid);
    expect(state.fired).toContain('sally');
    expect(['han_soldier', 'han_rider'].map(id => findUnit(state, id)?.side)).toEqual(['player', 'player']);
    expect(findUnit(state, 'guanhai').ai.awake).toBe(true);
    // The panic wears off once the next player turn is over.
    while (state.turn < 4 && !state.outcome) state = state.phase !== 'player' ? aiStep(state) : endPlayerPhase(state);
    expect(state.units.some(unit => unit.buffs.some(buff => buff.type === 'panic'))).toBe(false);
    expect(state.units.filter(unit => unit.id === 'guanyu')).toHaveLength(1);
  });

  it('sends the brothers in on turn 4 without a panic when the gong never sounds', () => {
    let state = createBattle(QINGZHOU, { seed: 5 });
    state.units = state.units.filter(unit => unit.side === 'player');
    while (state.turn < 4 && !state.outcome) state = state.phase !== 'player' ? aiStep(state) : endPlayerPhase(state);
    expect(state.fired).toContain('gong-late');
    expect(state.fired).not.toContain('gong');
    expect(['guanyu', 'zhangfei'].every(id => findUnit(state, id))).toBe(true);
    expect(state.stats.lured).toBe(0);
    // The gong tile does nothing any more.
    const liubei = findUnit(state, 'liubei');
    Object.assign(liubei, { x: 6, y: 11 });
    state = waitUnit(state, liubei.uid);
    expect(state.fired).not.toContain('gong');
    expect(state.units.filter(unit => unit.id === 'zhangfei')).toHaveLength(1);
  });

  it('follows Daxing with every battle and story in order to the end of Chapter 13', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:aftermath'))).toEqual([
      'story:aftermath', 'story:plea', 'briefing:qingzhou', 'battle:qingzhou', 'story:relief',
      'story:guangzong', 'briefing:yingchuan', 'battle:yingchuan', 'story:afterfire',
      'story:pursuit', 'briefing:guangzong', 'battle:guangzong', 'story:snub',
      'briefing:quyang', 'battle:quyang', 'story:yangcheng',
      'story:wancheng', 'briefing:openside', 'battle:openside', 'story:retaken',
      'briefing:wancheng', 'battle:wancheng', 'story:pacified',
      'story:anxi', 'briefing:anxi', 'battle:anxi', 'story:whip', 'story:youzhou',
      'briefing:yuyang', 'battle:yuyang', 'story:pingyuan',
      'story:coalition', 'briefing:sishui', 'battle:sishui', 'story:warmwine',
      'briefing:hulao', 'battle:hulao', 'story:luoyang',
      'story:panhe', 'briefing:panhe', 'battle:panhe', 'story:zilong',
      'briefing:jieqiao', 'battle:jieqiao', 'story:farewell', 'story:beihai', 'briefing:beihai', 'battle:beihai',
      'story:kongrong', 'briefing:xuzhou', 'battle:xuzhou', 'story:xiaopei',
      'story:sanrang', 'briefing:xuyi', 'battle:xuyi', 'story:wine', 'briefing:xiapi', 'battle:xiapi', 'story:dawn',
      'story:yuanmen', 'briefing:pengcheng', 'battle:pengcheng', 'story:floodplan', 'briefing:xiaopeiflood', 'battle:xiaopeiflood',
      'story:baimen', 'story:xudu', 'story:heroes', 'briefing:jieji', 'battle:jieji', 'story:honey',
      'briefing:zhuancheng', 'battle:zhuancheng', 'story:regain',
      'story:liudai', 'briefing:liudai', 'battle:liudai', 'story:scatter', 'story:lure',
      'briefing:tushan', 'battle:tushan', 'story:terms',
      'story:redhare', 'briefing:baima', 'battle:baima', 'story:whitehorse', 'briefing:yanjin', 'battle:yanjin', 'story:warbanner',
      'story:sealgold', 'briefing:wuguan', 'battle:wuguan', 'story:ferry',
      'story:wolong', 'briefing:gucheng', 'battle:gucheng', 'story:drums',
      'story:runan', 'briefing:rangshan', 'battle:rangshan', 'story:trapped', 'briefing:yezou', 'battle:yezou', 'story:jingzhou',
      'story:zhangwu', 'briefing:jiangxia', 'battle:jiangxia', 'story:dilu', 'briefing:tanxi', 'battle:tanxi', 'story:shuijing',
      'story:danfu', 'briefing:bamen', 'battle:bamen', 'story:jianzhuge', 'end:chapter17',
    ]);
    expect(weaponsForBattle('qingzhou')).toHaveLength(3);
    expect(heroStageAt(ids.indexOf('battle:qingzhou'))).toBe(2);
  });

  it('keeps every scenario’s units and marked tiles valid', () => {
    for (const scenario of [ZHUO, DAXING, QINGZHOU, YINGCHUAN, GUANGZONG, QUYANG, OPENSIDE, WANCHENG, ANXI, YUYANG, SISHUI, HULAO, PANHE, JIEQIAO, BEIHAI, XUZHOU, XUYI, XIAPI, PENGCHENG, XIAOPEI_FLOOD, JIEJI, ZHUANCHENG, LIUDAI, TUSHAN, BAIMA, YANJIN, WUGUAN, GUCHENG, RANGSHAN, YEZOU, JIANGXIA, TANXI, BAMEN]) {
      const map = parseMap(scenario.map);
      const spawns = scenario.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
      for (const entry of [...scenario.deploy, ...scenario.enemies, ...(scenario.reserve || []), ...spawns]) expect(UNITS[entry.id], entry.id).toBeTruthy();
      const marks = [...(scenario.exits || []), ...(scenario.ambush || []), ...(scenario.escape || []), ...(scenario.treasure ? [scenario.treasure] : [])];
      for (const spot of marks) expect(TERRAIN[map.tiles[spot.y][spot.x]].cost.foot, `${scenario.id} ${spot.x},${spot.y}`).not.toBeNull();
      // A signal only needs to be reachable for whoever it waits for (Sun Jian climbs to the gatehouse).
      for (const signal of scenario.signals || []) {
        const move = signal.who ? UNITS[signal.who].move || CLASSES[UNITS[signal.who].cls].move : 'foot';
        expect(stepCost(map, signal.x, signal.y, move), `${scenario.id} signal ${signal.x},${signal.y}`).not.toBeNull();
      }
      for (const question of scenario.report?.questions || []) expect(question.answer).toBeLessThan(question.options.length);
      for (const altar of scenario.sorcery?.altars || []) expect(map.tiles[altar.y][altar.x], `${scenario.id} altar`).toBe('altar');
      for (const id of scenario.escort || []) expect(scenario.deploy.some(entry => entry.id === id), id).toBe(true);
    }
  });
});

describe('chapter 4', () => {
  // The turn-1 player phase is over: run the ally and enemy phases to turn 2.
  const toNextTurn = state => {
    let next = endPlayerPhase(state);
    while (!next.outcome && next.phase !== 'player') next = aiStep(next);
    return next;
  };

  it('sends Zhang Fei into Anxi alone with a full Momentum gauge, and the others on turn 2', () => {
    let state = createBattle(ANXI, { seed: 4 });
    expect(findUnit(state, 'zhangfei').momentum).toBe(MOMENTUM_MAX);
    for (const id of ['liubei', 'hero', 'jianyong', 'guanyu']) expect(findUnit(state, id), id).toBeNull();
    state = toNextTurn(state);
    expect(state.turn).toBe(2);
    for (const id of ['liubei', 'hero', 'jianyong', 'guanyu']) expect(findUnit(state, id), id).toBeTruthy();
    // Guan Yu has ridden round to the road behind the back gate.
    expect(manhattan(findUnit(state, 'guanyu'), { x: 8, y: 1 })).toBeLessThanOrEqual(2);
  });

  it('kicks the Anxi front gate open when one of ours reaches it, and the inspector runs', () => {
    let state = createBattle(ANXI, { seed: 4 });
    const elder = state.units.find(unit => unit.id === 'fulao' && unit.x === 5 && unit.y === 6);
    Object.assign(elder, { x: 5, y: 9 });
    const zhangfei = findUnit(state, 'zhangfei');
    expect(state.map.tiles[5][6]).toBe('shut');
    Object.assign(zhangfei, { x: 5, y: 6 });
    state = waitUnit(state, zhangfei.uid);
    expect(state.fired).toContain('kick');
    expect(state.map.tiles[5][6]).toBe('gate');
    expect(findUnit(state, 'duyou').ai.awake).toBe(true);
    expect(findUnit(state, 'yard').ai.awake).toBe(true);
  });

  it('records who downs a general, and tells the story whether Qiuliju was spared', () => {
    let state = createBattle(YUYANG, { seed: 4 });
    expect(YUYANG.flags(state)).toEqual({ spared_qiuliju: true });
    const guanyu = findUnit(state, 'guanyu');
    Object.assign(findUnit(state, 'qiuliju'), { x: guanyu.x, y: guanyu.y - 1, hp: 1 });
    state = attackUnit(state, guanyu.uid, findUnit(state, 'qiuliju').uid);
    expect(findUnit(state, 'qiuliju').out).toBe(true);
    expect(state.stats.downedBy.qiuliju).toBe('guanyu');
    expect(YUYANG.flags(state)).toEqual({ spared_qiuliju: false });
  });

  it('gives the Wuhuan horse archers a two-tile bow and no reply to a foe beside them', () => {
    expect(CLASSES.horsebow.range).toEqual([2, 2]);
    expect(CLASSES.horsebow.kind).toBe('horse');
    const state = createBattle(YUYANG, { seed: 4 });
    const rider = state.units.find(unit => unit.id === 'wuhuan_rider');
    expect(canCounter(state, rider, { ...findUnit(state, 'zhangfei'), x: rider.x + 1, y: rider.y })).toBe(false);
  });
});

describe('chapter 5', () => {
  // Put a unit on a tile.
  const place = (state, id, x, y) => Object.assign(findUnit(state, id), { x, y });

  it('makes Lü Bu Peerless: alone a blow lands at half, two comrades beside him restore it', () => {
    expect(PEERLESS).toEqual([0.5, 0.75, 1]);
    const state = createBattle(HULAO, { seed: 5 });
    const lubu = place(state, 'lubu', 7, 6);
    const guanyu = place(state, 'guanyu', 7, 7);
    const alone = previewAttack(state, guanyu, lubu);
    place(state, 'zhangfei', 6, 6);
    place(state, 'liubei', 8, 6);
    const ganged = previewAttack(state, guanyu, lubu);
    // Twice the blow with Peerless lifted, and 20% more for the flank.
    expect(ganged.min).toBeGreaterThan(alone.max * 2);
    // Lü Bu's own blows are not halved.
    expect(previewAttack(state, lubu, guanyu).min).toBeGreaterThan(alone.max);
  });

  it('opens the three heroes’ duel only with Guan Yu and Zhang Fei beside Lü Bu', () => {
    const state = createBattle(HULAO, { seed: 5 });
    const lubu = place(state, 'lubu', 7, 6);
    const liubei = place(state, 'liubei', 7, 7);
    expect(duelFor(state, liubei, lubu)).toBeNull();
    place(state, 'guanyu', 6, 6);
    expect(duelFor(state, liubei, lubu)).toBeNull();
    place(state, 'zhangfei', 8, 6);
    expect(duelFor(state, liubei, lubu)).toMatchObject({ title: '三英戰呂布', foeLives: 5, party: ['guanyu', 'zhangfei'] });
    const after = resolveDuel(state, liubei.uid, lubu.uid, true);
    expect(after.outcome).toBe('victory');
    expect(HULAO.flags(after)).toEqual({ trio: true });
  });

  it('sends Lü Bu back into the pass, and wins Hulao, once he is down to half', () => {
    let state = createBattle(HULAO, { seed: 5 });
    const lubu = place(state, 'lubu', 7, 6);
    const guanyu = place(state, 'guanyu', 7, 7);
    lubu.hp = Math.ceil(lubu.stats.maxHp * 0.5) + 1;
    state = attackUnit(state, guanyu.uid, lubu.uid);
    expect(state.fired).toContain('lubu-retreat');
    expect(state.outcome).toBe('victory');
  });

  it('keeps the wine warm only if Guan Yu downs Hua Xiong in time, and brings Sun Jian’s scarf home', () => {
    let state = createBattle(SISHUI, { seed: 5 });
    expect(SISHUI.flags(state)).toEqual({ wine_warm: false, scarf_returned: false });
    const zhangfei = place(state, 'zhangfei', 2, 6);
    state = waitUnit(state, zhangfei.uid);
    expect(state.flags.scarf).toBe(true);
    const guanyu = findUnit(state, 'guanyu');
    Object.assign(findUnit(state, 'huaxiong'), { x: guanyu.x, y: guanyu.y - 1, hp: 1 });
    state = attackUnit(state, guanyu.uid, findUnit(state, 'huaxiong').uid);
    expect(state.stats.downedBy.huaxiong).toBe('guanyu');
    expect(state.outcome).toBe('victory');
    expect(SISHUI.flags(state)).toEqual({ wine_warm: true, scarf_returned: true });
    expect(SISHUI.flags({ ...state, turn: 7 }).wine_warm).toBe(false);
  });
});

describe('yingchuan', () => {
  // A strip of dry grass north of open ground, with the wind already up.
  const field = (extra = {}) => tiny({
    id: 'field', fire: { wind: 'north', burn: 2, damage: 0.2, arrows: true },
    map: ['ggggg', 'ggggg', 'ggggg', '.....', '.....'],
    deploy: [{ id: 'jianyong', x: 2, y: 4, lv: 5 }, { id: 'liubei', x: 0, y: 4 }, { id: 'hero', x: 4, y: 4 }],
    enemies: [{ id: 'yt_soldier', x: 2, y: 2, lv: 3, ai: { type: 'hold', radius: 1 } }, { id: 'yt_soldier', x: 2, y: 0, lv: 3, ai: { type: 'hold', radius: 1 } }],
    events: [{ id: 'wind', when: { start: true }, do: [{ wind: true }] }],
    ...extra,
  });

  it('lights the grass with fire arrows only once the south wind rises', () => {
    let state = createBattle(YINGCHUAN);
    const sentry = state.units.find(unit => unit.id === 'yt_archer' && unit.x === 4 && unit.y === 7);
    const early = attackUnit(state, findUnit(state, 'jianyong').uid, sentry.uid);
    expect(early.map.tiles[7][4]).toBe('grass');
    expect(early.stats.struckEarly).toBe(true);

    // Lu Zhi's crossbowmen hold their fire until the wind rises.
    state = endPlayerPhase(state);
    expect(findUnit(state, 'han_archer')).toMatchObject({ ally: true });
    while (state.phase !== 'player') state = aiStep(state);
    expect(state.map.tiles.flat().filter(tile => tile === 'blaze')).toHaveLength(0);
    expect(state.fire.wind).toBe('north');
    expect(state.fx.some(fx => fx.type === 'wind')).toBe(true);
    const shot = attackUnit(state, findUnit(state, 'jianyong').uid, sentry.uid);
    expect(shot.map.tiles[7][4]).toBe('blaze');
    expect(shot.stats.struckEarly).toBe(false);
    expect(shot.fired).toContain('fire');
    expect(shot.fire.caught).toEqual([sentry.uid]);
    expect(shot.units.find(unit => unit.uid === sentry.uid).buffs).toContainEqual({ type: 'panic', turns: 2 });
  });

  it('spreads two tiles downwind and sideways through grass, scorches whoever stands in it and burns out to ashes', () => {
    let state = createBattle(field());
    const front = state.units.find(unit => unit.side === 'enemy' && unit.y === 2), back = state.units.find(unit => unit.side === 'enemy' && unit.y === 0);
    state = attackUnit(state, findUnit(state, 'jianyong').uid, front.uid);
    expect(state.map.tiles[2][2]).toBe('blaze');
    expect([...fireDanger(state)].sort()).toEqual(['1,2', '2,0', '2,1', '3,2']);

    const hp = state.units.find(unit => unit.uid === front.uid).hp;
    state = endPlayerPhase(state);
    expect(['1,2', '2,0', '2,1', '3,2'].every(spot => state.fire.tiles[spot])).toBe(true);
    expect(state.map.tiles[3][2]).toBe('plain');
    const scorched = state.units.find(unit => unit.uid === front.uid);
    expect(scorched.hp).toBe(hp - Math.round(scorched.stats.maxHp * 0.2));
    expect(scorched.buffs).toContainEqual({ type: 'panic', turns: 1 });
    expect(state.fire.caught.sort()).toEqual([front.uid, back.uid].sort());

    while (state.phase === 'enemy') state = enemyStep(state);
    state = endPlayerPhase(state);
    expect(state.map.tiles[2][2]).toBe('ashes');
    expect(state.fire.tiles['2,2']).toBeUndefined();
  });

  it('never burns our own troops below 1, and the fireproof cloth keeps its bearer unhurt', () => {
    let state = createBattle(field({
      deploy: [
        { id: 'jianyong', x: 2, y: 4, lv: 5 }, { id: 'liubei', x: 1, y: 2 }, { id: 'hero', x: 4, y: 4 },
        { id: 'zhangfei', x: 3, y: 2, equip: 'fireCloth' },
      ],
    }));
    Object.assign(findUnit(state, 'liubei'), { hp: 3 });
    state = attackUnit(state, findUnit(state, 'jianyong').uid, state.units.find(unit => unit.side === 'enemy' && unit.y === 2).uid);
    const cloaked = findUnit(state, 'zhangfei').hp;
    state = endPlayerPhase(state);
    expect(state.map.tiles[2][1]).toBe('blaze');
    expect(findUnit(state, 'liubei')).toMatchObject({ hp: 1, out: false });
    expect(findUnit(state, 'zhangfei').hp).toBe(cloaked);
    expect(state.stats.alliesBurned).toBe(1);
    expect(state.outcome).toBeNull();
  });

  it('brings Cao Cao and his riders on turn 6 as allies who act on their own', () => {
    let state = createBattle(YINGCHUAN);
    for (let turn = 1; turn < 6; turn++) {
      state = endPlayerPhase(state);
      while (state.phase !== 'player' && !state.outcome) state = aiStep(state);
    }
    if (state.outcome) return;
    expect(findUnit(state, 'caocao')).toMatchObject({ side: 'player', ally: true, lv: 11 });
    expect(canAct(state, findUnit(state, 'caocao'))).toBe(false);
    expect(state.units.filter(unit => unit.id === 'han_rider' && unit.ally)).toHaveLength(2);
    expect(findUnit(state, 'zhangliang').ai.awake).toBe(true);
  });
});

describe('chapter 2', () => {
  // Two altars, Zhang Bao out of reach, and our three units in between.
  const altarField = (sorcery = {}) => tiny({
    id: 'altars', map: ['A......', '.......', '......A'],
    sorcery: { altars: [{ x: 0, y: 0 }, { x: 6, y: 2 }], summon: 'paper_soldier', lv: 3, cap: 3, ...sorcery },
    deploy: [{ id: 'liubei', x: 3, y: 2 }, { id: 'hero', x: 4, y: 2 }, { id: 'guanyu', x: 3, y: 1 }],
    enemies: [{ id: 'zhangbao', x: 0, y: 2, ward: true, ai: { type: 'guard', leash: 0, radius: 1 } }],
    win: { defeat: 'zhangbao' },
  });
  const toPlayer = state => { while (state.phase !== 'player' && !state.outcome) state = aiStep(state); return state; };
  const paper = state => state.units.filter(unit => unit.bound != null && !unit.out);
  const place = (state, id, x, y) => { const unit = state.units.find(other => other.id === id); unit.x = x; unit.y = y; return unit; };

  it('lets Dong Zhuo and his riders leave from the camp on their own, and leaving is not a defeat', () => {
    let state = createBattle(GUANGZONG);
    const dong = findUnit(state, 'dongzhuo');
    expect(dong).toMatchObject({ side: 'player', ally: true });
    expect(dong.hp).toBeLessThan(dong.stats.maxHp);
    expect(canEvacuate(state, place(state, 'guanyu', 5, 11))).toBe(false);
    expect(canEvacuate(state, place(state, 'dongzhuo', 6, 11))).toBe(true);
    expect(evacuateUnit(state, dong.uid)).toBe(state);
    place(state, 'dongzhuo', 7, 10);
    state = endPlayerPhase(state);
    while (state.phase === 'ally') state = allyStep(state);
    expect(findUnit(state, 'dongzhuo')).toMatchObject({ out: true, safe: true });
    expect(state.stats.evacuated).toContain('dongzhuo');
    expect(state.fired).toContain('safe');
    expect(state.outcome).toBeFalsy();
  });

  it('sends the hunters after their prey before anyone else', () => {
    const field = prey => createBattle(tiny({
      map: ['.......'], deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'dongzhuo', x: 6, y: 0 }],
      enemies: [{ id: 'yt_rider', x: 3, y: 0, lv: 8, ai: { type: 'charge', prey } }],
    }));
    const hunt = field('dongzhuo');
    expect(planTurn(hunt, findUnit(hunt, 'yt_rider')).act.target).toBe(findUnit(hunt, 'dongzhuo').uid);
    const plain = field(undefined);
    expect(planTurn(plain, findUnit(plain, 'yt_rider')).act.target).toBe(findUnit(plain, 'liubei').uid);
  });

  it('conjures a paper soldier at each standing altar every enemy phase, up to the cap', () => {
    let state = endPlayerPhase(createBattle(altarField()));
    expect(paper(state).map(unit => unit.bound).sort()).toEqual([0, 1]);
    expect(paper(state).every(unit => unit.acted)).toBe(true);
    expect(state.fx.some(fx => fx.type === 'spawn' && fx.conjured)).toBe(true);
    state = endPlayerPhase(toPlayer(state));
    expect(paper(state)).toHaveLength(3);
  });

  it('breaks an altar under whoever ends a move there, turning its paper soldiers back to paper', () => {
    let state = toPlayer(endPlayerPhase(createBattle(altarField())));
    const shielded = previewAttack(state, findUnit(state, 'guanyu'), findUnit(state, 'zhangbao')).max;
    expect(warded(state, findUnit(state, 'zhangbao'))).toBe(true);

    state = waitUnit(state, place(state, 'guanyu', 6, 2).uid);
    expect(state.map.tiles[2][6]).toBe('brokenaltar');
    expect(paper(state).map(unit => unit.bound)).toEqual([0]);
    expect(state.fx.find(fx => fx.type === 'altar')).toMatchObject({ x: 6, y: 2, left: 1 });
    expect(warded(state, findUnit(state, 'zhangbao'))).toBe(true);
    expect(state.stats.altarsDown).toBeNull();

    state = waitUnit(state, place(state, 'hero', 0, 0).uid);
    expect(standingAltars(state)).toHaveLength(0);
    expect(paper(state)).toHaveLength(0);
    expect(state.stats.altarsDown).toBe(state.turn);
    expect(warded(state, findUnit(state, 'zhangbao'))).toBe(false);
    expect(previewAttack(state, findUnit(state, 'guanyu'), findUnit(state, 'zhangbao')).max).toBeGreaterThan(shielded * 2);
  });

  it('gives Lu Zhi’s notes two more strategy points a turn and halves sorcery with the peachwood charm', () => {
    const regen = equip => {
      let state = createBattle(tiny());
      const hero = state.units.find(unit => unit.id === 'hero');
      hero.equip = equip;
      hero.sp = 0;
      state = toPlayer(endPlayerPhase(state));
      return findUnit(state, 'hero').sp;
    };
    expect(regen('luzhiNotes') - regen(null)).toBe(2);

    const state = createBattle(tiny({ enemies: [{ id: 'yt_taoist', x: 2, y: 0, lv: 8 }] }));
    const taoist = findUnit(state, 'yt_taoist');
    const bare = previewAttack(state, taoist, findUnit(state, 'liubei')).max;
    state.units.find(unit => unit.id === 'liubei').equip = 'peachCharm';
    expect(previewAttack(state, taoist, findUnit(state, 'liubei')).max).toBeLessThanOrEqual(Math.ceil(bare * 0.55));
  });
});

describe('chapter 3', () => {
  // A road running east to a gap at the far end; one rebel runs for it.
  const road = (extra = {}) => tiny({
    id: 'road', map: ['............', '............', '............'], escape: [{ x: 11, y: 1 }],
    deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 0, y: 2 }],
    enemies: [{ id: 'yt_soldier', x: 2, y: 1, lv: 5, ai: { type: 'flee' } }],
    win: { defeat: 'yt_soldier' }, ...extra,
  });
  const toPlayer = state => { while (state.phase !== 'player' && !state.outcome) state = aiStep(state); return state; };

  it('sends a fleeing rebel down the road with no heart to fight, and lets it leave at the gap', () => {
    let state = toPlayer(endPlayerPhase(createBattle(road())));
    const runner = findUnit(state, 'yt_soldier');
    expect(runner).toMatchObject({ y: 1, out: false });
    expect(runner.x).toBeGreaterThan(4);
    expect(runner.buffs).toContainEqual({ type: 'panic', turns: 1 });
    for (let turn = 0; turn < 3 && !state.outcome; turn++) state = toPlayer(endPlayerPhase(state));
    expect(findUnit(state, 'yt_soldier')).toMatchObject({ out: true, fled: true });
    expect(state.stats.fled).toEqual(['yt_soldier']);
    expect(state.fx.some(fx => fx.type === 'flee')).toBe(true);
    // Our goal ran away: that is a defeat, not a victory.
    expect(state.outcome).toBe('defeat');
    expect(state.reason).toBe('黃巾兵逃走了');
  });

  it('turns a rebel with every way out closed into a desperate fighter, once', () => {
    let state = createBattle(road({
      map: ['W...........', '............', 'W...........'],
      deploy: [{ id: 'liubei', x: 1, y: 1 }, { id: 'hero', x: 6, y: 2 }, { id: 'guanyu', x: 0, y: 0 }],
      enemies: [{ id: 'yt_soldier', x: 0, y: 1, lv: 5, ai: { type: 'flee' } }],
      events: [{ id: 'cornered', when: { cornered: true }, do: [{ flag: 'cornered' }] }],
    }));
    const bare = previewAttack(state, findUnit(state, 'yt_soldier'), findUnit(state, 'liubei')).max;
    state = toPlayer(endPlayerPhase(state));
    const rebel = findUnit(state, 'yt_soldier');
    expect(rebel.buffs).toContainEqual({ type: 'desperate', turns: 1 });
    expect(rebel.x).toBe(0);
    expect(state.stats.cornered).toBe(1);
    expect(state.fired).toContain('cornered');
    expect(previewAttack(state, rebel, findUnit(state, 'liubei')).max).toBeGreaterThan(bare);
    // Cornered again next turn still counts as one.
    state = toPlayer(endPlayerPhase(state));
    expect(state.stats.cornered).toBe(1);
  });

  it('never has a refugee strike on its way out', () => {
    const state = endPlayerPhase(createBattle(road({
      deploy: [{ id: 'liubei', x: 3, y: 0 }, { id: 'hero', x: 0, y: 2 }],
      enemies: [{ id: 'refugee', x: 2, y: 1, lv: 5, ai: { type: 'flee' } }],
      win: { rout: true },
    })));
    const after = enemyStep(state);
    expect(after.fx.some(fx => fx.type === 'hit')).toBe(false);
    expect(findUnit(after, 'refugee').x).toBeGreaterThan(2);
  });

  it('lets only a climber cross the city wall, and opens a barred gate from the gatehouse', () => {
    let state = createBattle(tiny({
      id: 'walls', map: ['.....', 'WWSWW', '.....'],
      deploy: [{ id: 'liubei', x: 0, y: 2 }, { id: 'hero', x: 4, y: 2 }, { id: 'sunjian', x: 1, y: 2 }],
      enemies: [{ id: 'yt_soldier', x: 2, y: 0, lv: 1, ai: { type: 'hold', radius: 0 } }],
      events: [{ id: 'gate', when: { enter: { rect: [1, 1, 1, 1] } }, do: [{ open: [{ x: 2, y: 1 }] }] }],
    }));
    const sunjian = findUnit(state, 'sunjian');
    expect(sunjian.move).toBe('climb');
    expect(moveRange(state, sunjian).has('1,1')).toBe(true);
    expect(moveRange(state, findUnit(state, 'liubei')).has('0,1')).toBe(false);
    expect(moveRange(state, findUnit(state, 'liubei')).has('2,1')).toBe(false);
    state = moveUnit(state, sunjian.uid, 1, 1);
    state = waitUnit(state, sunjian.uid);
    expect(state.map.tiles[1][2]).toBe('gate');
    expect(state.fx.find(fx => fx.type === 'open')).toEqual({ type: 'open', tiles: [{ x: 2, y: 1 }] });
    state = toPlayer(endPlayerPhase(state));
    expect(moveRange(state, findUnit(state, 'liubei')).has('2,1')).toBe(true);
  });

  it('wins Openside by stopping Han Zhong, and loses it if he slips through the gap', () => {
    let state = createBattle(OPENSIDE);
    expect(state.escape).toHaveLength(3);
    const hanzhong = findUnit(state, 'hanzhong');
    Object.assign(hanzhong, { x: 12, y: 10, ai: { ...hanzhong.ai, awake: true } });
    state.units = state.units.filter(unit => unit.side === 'player' || unit.id === 'hanzhong');
    state = toPlayer(endPlayerPhase(state));
    expect(state.outcome).toBe('defeat');
    expect(state.reason).toBe('韓忠逃走了');
  });

  it('lights the first seal once Wancheng is pacified', () => {
    const at = id => CAMPAIGN.findIndex(entry => entry.type === 'story' && entry.id === id);
    expect(sealsLitAt(at('pacified'))).toEqual([]);
    expect(sealsLitAt(at('pacified') + 1)).toEqual(['people']);
    expect(sealsLitBy('pacified')).toEqual({ lit: ['people'], fresh: ['people'] });
    expect(SEALS.every(seal => !seal.scene || at(seal.scene) >= 0)).toBe(true);
  });
});

// A greedy bot plays both battles. It has no undo, no foresight and walks
// into kill zones, so its win rate is a floor for a real player. These
// floors keep balance changes honest: the tutorial must stay winnable and
// the easy first chapter must stay friendly.
describe('allies and difficulty', () => {
  const settle = state => {
    let guard = 0;
    while (state.phase !== 'player' && !state.outcome && guard++ < 200) state = aiStep(state);
    return state;
  };

  it('gives allies a phase of their own between ours and the enemy’s', () => {
    let state = createBattle(GUANGZONG, { seed: 3 });
    expect(canAct(state, findUnit(state, 'dongzhuo'))).toBe(false);
    // Once our own troops have acted the turn is done: allies wait for their phase.
    for (const unit of state.units.filter(other => other.side === 'player' && !other.ally)) unit.acted = true;
    expect(allActed(state)).toBe(true);
    state = endPlayerPhase(state);
    expect(state.phase).toBe('ally');
    const allies = state.units.filter(unit => unit.ally && !unit.out).map(unit => unit.uid);
    expect([...state.queue].sort()).toEqual([...allies].sort());
    while (state.phase === 'ally') state = allyStep(state);
    expect(state.phase).toBe('enemy');
    expect(state.fx).toContainEqual({ type: 'phase', phase: 'enemy', turn: 1 });
    expect(state.units.filter(unit => allies.includes(unit.uid)).every(unit => unit.acted || unit.out)).toBe(true);
    state = settle(state);
    expect(state.phase).toBe('player');
    expect(state.turn).toBe(2);
  });

  it('skips the ally phase when no ally is on the field', () => {
    expect(endPlayerPhase(createBattle(DAXING, { seed: 3 })).phase).toBe('enemy');
  });

  it('lets an ally strike on its own, for no experience, and carry nothing into the next battle', () => {
    const scenario = tiny({ id: 'ally', deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 1, y: 0 }, { id: 'zoujing', x: 3, y: 4, lv: 5 }],
      allies: { zoujing: {} } });
    let state = createBattle(scenario);
    Object.assign(findUnit(state, 'yt_soldier'), { hp: 1 });
    state = allyStep(endPlayerPhase(state));
    expect(state.fx.some(fx => fx.type === 'hit' && fx.uid === findUnit(state, 'zoujing').uid)).toBe(true);
    expect(findUnit(state, 'yt_soldier').out).toBe(true);
    expect(findUnit(state, 'zoujing').exp).toBe(0);
    expect(state.outcome).toBe('victory');
    expect(rosterAfter(state, {}).zoujing).toBeUndefined();
    expect(rosterAfter(state, {}).liubei).toBeDefined();
  });

  it('keeps a follower beside its leader until the plan’s event fires, then charges', () => {
    const scenario = tiny({
      id: 'follow', map: ['..........'],
      deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 1, y: 0 }, { id: 'zoujing', x: 6, y: 0, lv: 5 }],
      enemies: [{ id: 'yt_soldier', x: 9, y: 0, lv: 1, ai: { type: 'hold', radius: 0 } }],
      allies: { zoujing: { type: 'follow', who: 'liubei', until: ['go'] } },
    });
    let state = allyStep(endPlayerPhase(createBattle(scenario)));
    expect(manhattan(findUnit(state, 'zoujing'), findUnit(state, 'liubei'))).toBeLessThanOrEqual(2);
    state = createBattle(scenario);
    state.fired.push('go');
    state = allyStep(endPlayerPhase(state));
    expect(findUnit(state, 'zoujing').x).toBeGreaterThan(6);
  });

  it('has a hurt ally hang back from a steady line but press the attack once the enemy is in disarray', () => {
    const scenario = tiny({
      id: 'press', map: ['........', '........', '........'],
      deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 0, y: 2 }, { id: 'zoujing', x: 1, y: 1, lv: 5 }],
      enemies: [0, 1, 2].map(y => ({ id: 'yt_soldier', x: 6, y, lv: 8, ai: { type: 'hold', radius: 0 } })),
      allies: { zoujing: {} },
    });
    const plan = panic => {
      const state = endPlayerPhase(createBattle(scenario, { seed: 3 }));
      const zoujing = findUnit(state, 'zoujing');
      zoujing.hp = Math.round(zoujing.stats.maxHp * 0.45);
      if (panic) for (const foe of state.units.filter(unit => unit.side === 'enemy')) foe.buffs.push({ type: 'panic', turns: 2 });
      return planAlly(state, zoujing);
    };
    // Nowhere safe and under half strength: back to our lines.
    expect(plan(false).act).toBeNull();
    expect(plan(false).to.x).toBeLessThan(1);
    // The same line thrown into disarray (the gong's ambush): in he goes.
    expect(plan(true).act).toMatchObject({ type: 'attack' });
  });

  it('has an ally splash an altar it can reach with the blood', () => {
    const scenario = tiny({
      id: 'allyaltar', map: ['A......', '.......', '......A'],
      sorcery: { altars: [{ x: 0, y: 0 }, { x: 6, y: 2 }], summon: 'paper_soldier', lv: 3, cap: 3 },
      deploy: [{ id: 'liubei', x: 6, y: 0 }, { id: 'hero', x: 5, y: 0 }, { id: 'han_rider', x: 3, y: 1, lv: 6 }],
      enemies: [{ id: 'zhangbao', x: 0, y: 2, ward: true, ai: { type: 'guard', leash: 0, radius: 1 } }],
      allies: { han_rider: {} }, win: { defeat: 'zhangbao' },
    });
    const state = allyStep(endPlayerPhase(createBattle(scenario, { seed: 3 })));
    expect(state.fx).toContainEqual(expect.objectContaining({ type: 'altar', uid: findUnit(state, 'han_rider').uid }));
    expect(state.altars.filter(altar => altar.broken)).toHaveLength(1);
  });

  it('stops the ally phase for an ally’s duel and lets the player fight it for them', () => {
    const scenario = tiny({
      id: 'allyduel', map: ['.....'],
      deploy: [{ id: 'liubei', x: 0, y: 0 }, { id: 'hero', x: 1, y: 0 }, { id: 'sunjian', x: 2, y: 0 }],
      enemies: [{ id: 'zhaohong', x: 4, y: 0, ai: { type: 'hold', radius: 0 } }],
      win: { defeat: 'zhaohong' }, allies: { sunjian: {} }, duels: [{ hero: 'sunjian', foe: 'zhaohong' }],
    });
    let state = allyStep(endPlayerPhase(createBattle(scenario)));
    const sunjian = findUnit(state, 'sunjian'), zhaohong = findUnit(state, 'zhaohong');
    expect(state.pendingDuel).toEqual({ hero: sunjian.uid, foe: zhaohong.uid });
    expect(sunjian.x).toBe(3);
    expect(state.fx).toContainEqual({ type: 'challenge', uid: sunjian.uid, target: zhaohong.uid });
    // The phase waits for the duel; nobody else can claim it.
    expect(aiStep(state)).toBe(state);
    expect(resolveDuel(state, findUnit(state, 'liubei').uid, zhaohong.uid, true)).toBe(state);
    state = resolveDuel(state, sunjian.uid, zhaohong.uid, true);
    expect(state.pendingDuel).toBeNull();
    expect(state.stats.duelsWon).toBe(1);
    expect(state.outcome).toBe('victory');
  });

  it('raises or lowers every enemy’s level by difficulty and leaves ours alone', () => {
    const levels = difficulty => {
      const state = createBattle(DAXING, { difficulty, seed: 1 });
      return { cheng: findUnit(state, 'cheng').lv, liubei: findUnit(state, 'liubei').lv };
    };
    const normal = levels('normal');
    expect(levels('easy')).toEqual({ cheng: enemyLevel(normal.cheng, 'easy'), liubei: normal.liubei });
    expect(levels('hard')).toEqual({ cheng: enemyLevel(normal.cheng, 'hard'), liubei: normal.liubei });
    expect(enemyLevel(10, 'easy')).toBe(7);
    expect(enemyLevel(10, 'hard')).toBe(12);
    // Never below level 1, and always at least one level up on hard.
    expect(enemyLevel(1, 'easy')).toBe(1);
    expect(enemyLevel(1, 'hard')).toBe(2);
    expect(enemyLevel(MAX_LEVEL, 'hard')).toBe(MAX_LEVEL);
  });

  it('has rebels strike the foe in front of them on every difficulty instead of singling out Liu Bei', () => {
    const field = (difficulty, prey) => createBattle(tiny({
      id: 'front', map: ['.......', '.......', '.......'],
      deploy: [{ id: 'jianyong', x: 3, y: 1, lv: 3 }, { id: 'liubei', x: 5, y: 1, lv: 3 }, { id: 'hero', x: 6, y: 2 }],
      enemies: [{ id: 'yt_soldier', x: 2, y: 1, lv: 3, ai: { type: 'charge', ...(prey ? { prey } : {}) } }],
    }), { difficulty, seed: 9 });
    for (const difficulty of ['easy', 'normal', 'hard']) {
      const state = field(difficulty);
      expect(planTurn(state, findUnit(state, 'yt_soldier')).act.target).toBe(findUnit(state, 'jianyong').uid);
    }
    // A scenario can still send a unit after him.
    const hunt = field('normal', 'liubei');
    expect(planTurn(hunt, findUnit(hunt, 'yt_soldier')).act.target).toBe(findUnit(hunt, 'liubei').uid);
  });
});

describe('balance', () => {
  // Wins the greedy bot must reach on seeds 100–135. Over 18 seeds (every
  // seventh from 100) it wins Zhuo on easy 17 times, Quyang on normal 13 and
  // Openside on normal 16; each floor sits at or below what these six give.
  const FLOOR = {
    zhuo: { easy: 6, normal: 4, hard: 0 }, daxing: { easy: 5, normal: 2, hard: 0 }, qingzhou: { easy: 4, normal: 2, hard: 0 },
    yingchuan: { easy: 5, normal: 3, hard: 0 }, guangzong: { easy: 5, normal: 4, hard: 0 }, quyang: { easy: 5, normal: 2, hard: 0 },
    openside: { easy: 5, normal: 3, hard: 0 }, wancheng: { easy: 5, normal: 4, hard: 0 },
    // Liu Bei's Command draws the bot's troops in around him, and on hard at
    // Yuyang the Wuhuan horse archers then find him: 3 wins in 24 seeds (8 before).
    anxi: { easy: 4, normal: 2, hard: 0 }, yuyang: { easy: 5, normal: 4, hard: 1 },
    sishui: { easy: 5, normal: 5, hard: 2 }, hulao: { easy: 5, normal: 2, hard: 0 },
    panhe: { easy: 5, normal: 4, hard: 0 }, jieqiao: { easy: 5, normal: 3, hard: 0 },
    beihai: { easy: 5, normal: 4, hard: 0 }, xuzhou: { easy: 5, normal: 2, hard: 0 },
    xuyi: { easy: 5, normal: 2, hard: 0 }, xiapi: { easy: 5, normal: 3, hard: 0 },
    pengcheng: { easy: 5, normal: 3, hard: 0 }, xiaopeiflood: { easy: 5, normal: 3, hard: 0 },
    jieji: { easy: 5, normal: 2, hard: 0 }, zhuancheng: { easy: 5, normal: 4, hard: 0 },
    liudai: { easy: 4, normal: 3, hard: 0 }, tushan: { easy: 5, normal: 5, hard: 2 },
    // The bot charges straight off the slope at Yanjin and gives the bait away;
    // on hard that loses. Played as briefed (wait a turn) it wins 4 in 6.
    baima: { easy: 4, normal: 4, hard: 2 }, yanjin: { easy: 5, normal: 4, hard: 0 }, wuguan: { easy: 5, normal: 5, hard: 0 },
    // Guan Yu rides off alone for Cai Yang's head; a lost duel there can cost him.
    gucheng: { easy: 5, normal: 3, hard: 3 }, rangshan: { easy: 5, normal: 5, hard: 0 }, yezou: { easy: 5, normal: 5, hard: 1 },
    // The bot never breaks the golden lock; it grinds through the ring instead.
    jiangxia: { easy: 5, normal: 5, hard: 4 }, tanxi: { easy: 5, normal: 5, hard: 5 }, bamen: { easy: 5, normal: 5, hard: 3 },
  };
  for (const scenario of [ZHUO, DAXING, QINGZHOU, YINGCHUAN, GUANGZONG, QUYANG, OPENSIDE, WANCHENG, ANXI, YUYANG, SISHUI, HULAO, PANHE, JIEQIAO, BEIHAI, XUZHOU, XUYI, XIAPI, PENGCHENG, XIAOPEI_FLOOD, JIEJI, ZHUANCHENG, LIUDAI, TUSHAN, BAIMA, YANJIN, WUGUAN, GUCHENG, RANGSHAN, YEZOU, JIANGXIA, TANXI, BAMEN]) {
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
      }, 20000); // six whole battles; slower when other test files share the CPU
    }
  }
});

describe('weapons and armour', () => {
  it('arms every fighter by class, rebels a level worse than guests, and leaves villagers bare', () => {
    const state = createBattle(GUANGZONG, { seed: 2 });
    const dongzhuo = findUnit(state, 'dongzhuo'), zhangjiao = findUnit(state, 'zhangjiao');
    expect(dongzhuo.armor.item).toBe('xiliang');
    expect(zhangjiao.weapon).toMatchObject({ item: 'nineStaff' });
    expect(issuedKit('yt_soldier', 9, true).weapon.lv).toBe(issuedKit('yt_soldier', 9).weapon.lv - 1);
    expect(findUnit(createBattle(ZHUO), 'elder').weapon).toBeNull();
    expect(canWield('zhangfei', 'bigSaber')).toBe(true);
    expect(canWield('jianyong', 'bigSaber')).toBe(false);
    expect(canWield('jianyong', 'hornBow')).toBe(true);
    expect(canWield('zhangfei', 'qinglong')).toBe(false);
    expect(canWield('hero', 'nineStaff')).toBe(true);
  });

  it('trains a weapon with each blow and armour with each blow taken', () => {
    const scenario = tiny({ id: 'drill', map: ['.....'], deploy: [{ id: 'zhangfei', x: 1, y: 0 }, { id: 'liubei', x: 4, y: 0 }, { id: 'hero', x: 3, y: 0 }],
      enemies: [{ id: 'yt_soldier', x: 2, y: 0, lv: 1, ai: { type: 'hold', radius: 0 } }] });
    const state = createBattle(scenario, { armory: { 'zhangfei:weapon': { item: 'saber', lv: 1, exp: 7 } }, roster: { zhangfei: { weapon: 'zhangfei:weapon' } } });
    const zhangfei = findUnit(state, 'zhangfei'), foe = findUnit(state, 'yt_soldier');
    foe.hp = foe.stats.maxHp = 500;
    const next = attackUnit(state, zhangfei.uid, foe.uid);
    expect(findUnit(next, 'zhangfei').weapon).toMatchObject({ item: 'saber', lv: 2, exp: 0 });
    expect(next.fx).toContainEqual(expect.objectContaining({ type: 'gearup', slot: 'weapon', item: 'saber', lv: 2 }));
    // The counter trained his armour; the rebel's gear learns nothing.
    expect(findUnit(next, 'zhangfei').armor.exp).toBe(1);
    expect(findUnit(next, 'yt_soldier').armor).toEqual(foe.armor);
    const top = { item: 'saber', lv: MAX_GEAR_LEVEL - 1, exp: gearNeed(MAX_GEAR_LEVEL - 1) - 1 };
    expect(trainGear({ weapon: top }, 'weapon', 5)).toEqual([MAX_GEAR_LEVEL]);
    expect(top).toEqual({ item: 'saber', lv: MAX_GEAR_LEVEL, exp: 0 });
  });

  it('seizes a beaten officer’s prize gear and adds it, with the battle’s gifts, to the armory', () => {
    const state = createBattle(DAXING, { seed: 4 });
    const cheng = findUnit(state, 'cheng'), guanyu = findUnit(state, 'guanyu');
    expect(cheng.armor.item).toBe('ironMail');
    Object.assign(guanyu, { x: cheng.x - 1, y: cheng.y });
    cheng.hp = 1;
    const next = attackUnit(state, guanyu.uid, cheng.uid);
    expect(next.loot).toEqual([{ uid: 'daxing:ironMail', item: 'ironMail', lv: 1, exp: 0 }]);
    expect(next.fx).toContainEqual(expect.objectContaining({ type: 'loot', item: 'ironMail' }));
    const armory = armoryAfter(next, {});
    expect(armory['daxing:ironMail']).toEqual({ item: 'ironMail', lv: 1, exp: 0 });
    expect(armory.qinglong).toMatchObject({ item: 'qinglong' });
    expect(Object.keys(armoryAfter({ ...next, id: 'qingzhou' }, {}))).toContain('qingzhou:hornBow');
  });

  it('hands shared gear between troops of the right kind; standard issue and own weapons stay put', () => {
    const save = {
      step: 5, roster: { zhangfei: { lv: 6 }, jianyong: { lv: 3 }, liubei: { lv: 5 }, guanyu: { lv: 6 } },
      armory: { 'daxing:ironMail': { item: 'ironMail', lv: 2, exp: 3 }, 'zhuo:bigSaber': { item: 'bigSaber', lv: 1, exp: 0 } },
    };
    expect(kitOf(save, 'zhangfei').weapon.item).toBe('serpent');
    expect(gearChoices(save, 'zhangfei', 'weapon').map(gear => gear.item)).toEqual(['saber', 'bigSaber', 'serpent']);
    expect(gearChoices(save, 'liubei', 'weapon').map(gear => gear.item)).toEqual(['ironSword', 'twinSwords']);
    expect(gearChoices(save, 'liubei', 'armor').map(gear => gear.item)).toEqual(['leather', 'ironMail']);
    expect(gearChoices(save, 'jianyong', 'armor').map(gear => gear.item)).toEqual(['clothRobe']);
    const worn = equipGear(save, 'liubei', 'armor', 'daxing:ironMail');
    expect(kitOf(worn, 'liubei').armor).toMatchObject({ item: 'ironMail', lv: 2, exp: 3 });
    // Zhang Fei takes it over: Liu Bei falls back on his own leather, at the level it had.
    const taken = equipGear(worn, 'zhangfei', 'armor', 'daxing:ironMail');
    expect(kitOf(taken, 'zhangfei').armor.item).toBe('ironMail');
    expect(kitOf(taken, 'liubei').armor).toMatchObject({ uid: 'liubei:armor', item: 'leather' });
    expect(equipGear(taken, 'jianyong', 'armor', 'daxing:ironMail')).toBe(taken);
    expect(equipGear(taken, 'liubei', 'weapon', 'serpent')).toBe(taken);
    // In battle he carries what the roster gave him.
    const battle = createBattle(DAXING, { roster: taken.roster, armory: taken.armory });
    expect(findUnit(battle, 'zhangfei').armor).toMatchObject({ uid: 'daxing:ironMail', item: 'ironMail', lv: 2 });
    expect(kitFor('guanyu', { forged: ['qinglong'], lv: 9 }).weapon).toMatchObject({ uid: 'qinglong', lv: 4 });
  });

  it('keeps the brothers’ own weapons above anything the rebels carry', () => {
    for (const [id, own] of [['liubei', 'twinSwords'], ['guanyu', 'qinglong'], ['zhangfei', 'serpent']]) {
      for (const item of Object.keys(GEAR).filter(other => GEAR[other].from && canWield(id, other, 'weapon'))) {
        expect(GEAR[item].atk).toBeLessThanOrEqual(GEAR[own].atk);
      }
    }
    // Every rebel general carries a prize of his own.
    for (const id of Object.keys(UNITS).filter(other => UNITS[other].general)) {
      expect(Object.values(GEAR).some(item => item.from === id)).toBe(true);
    }
  });

  it('melts idle seized gear into gear that can still grow, never a hero’s own or gear in use', () => {
    const save = {
      step: 5, roster: { zhangfei: { lv: 6 }, liubei: { lv: 5, armor: 'daxing:ironMail' }, guanyu: { lv: 6 }, hero: { lv: 5 }, jianyong: { lv: 4 } },
      armory: { 'daxing:ironMail': { item: 'ironMail', lv: 1, exp: 0 }, 'daxing:steelSpear': { item: 'steelSpear', lv: 2, exp: 0 }, 'zhuo:bigSaber': { item: 'bigSaber', lv: 1, exp: 0 } },
    };
    expect(idleGear(save).map(gear => gear.uid).sort()).toEqual(['daxing:steelSpear', 'zhuo:bigSaber']);
    expect(smeltExp({ item: 'steelSpear', lv: 2 })).toBe(18);
    expect(smeltTargets(save, 'daxing:ironMail')).toEqual([]);
    expect(smeltTargets(save, 'serpent')).toEqual([]);
    const before = kitOf(save, 'guanyu').weapon;
    const melted = smeltGear(save, 'daxing:steelSpear', 'guanyu');
    expect(melted.armory['daxing:steelSpear']).toBeUndefined();
    expect(kitOf(melted, 'guanyu').weapon).toMatchObject({ item: 'qinglong', lv: before.lv + 1, exp: 18 - gearNeed(before.lv) });
    expect(smeltGear(melted, 'daxing:steelSpear', 'guanyu')).toBe(melted);
    // Weapons go into weapons only.
    expect(smeltGear(melted, 'zhuo:bigSaber', 'nobody')).toBe(melted);
    expect(smeltTargets(melted, 'zhuo:bigSaber').sort()).toEqual(['guanyu', 'hero', 'jianyong', 'liubei', 'zhangfei']);
  });
});

describe('level 50', () => {
  it('caps levels at 50 and promotes every fighting class five times', () => {
    expect(MAX_LEVEL).toBe(50);
    expect(PROMOTION_LEVELS).toEqual([6, 12, 20, 30, 40]);
    for (const id of ['liubei', 'guanyu', 'zhangfei', 'jianyong', 'han_soldier', 'han_archer', 'yt_rider', 'yt_brute', 'yt_taoist']) {
      expect(promotionPath(UNITS[id].cls, id)).toHaveLength(PROMOTION_LEVELS.length);
    }
    const state = createBattle(ZHUO);
    const guanyu = findUnit(state, 'guanyu');
    const start = guanyu.lv;
    const ups = addExp(guanyu, 60 * LEVEL_EXP);
    expect(guanyu).toMatchObject({ lv: MAX_LEVEL, exp: 0 });
    expect(guanyu.stats).toEqual(baseStats('guanyu', MAX_LEVEL));
    expect(ups.filter(up => up.promotion).map(up => up.lv)).toEqual(PROMOTION_LEVELS.filter(lv => lv > start));
    // The strategist has no promotions, but grows faster from level 20 like everyone else.
    expect(baseStats('hero', 30).int - baseStats('hero', 20).int).toBeGreaterThan(10 * growthRates(UNITS.hero).int);
    expect(addExp(findUnit(state, 'hero'), 30 * LEVEL_EXP).every(up => !up.promotion)).toBe(true);
    expect(addExp(guanyu, LEVEL_EXP)).toEqual([]);
  });

  it('keeps fights about as long at level 40 as at level 15, whoever wins them', () => {
    // How many blows Guan Yu needs on a Xiliang soldier of his level, and the soldier on the strategist.
    const blows = (attacker, defender, lv) => {
      const a = baseStats(attacker, lv), d = baseStats(defender, lv), k = softening(lv, lv);
      return d.maxHp / (a.atk * k / (k + d.def));
    };
    for (const [attacker, defender] of [['guanyu', 'xl_soldier'], ['zhangfei', 'xl_soldier'], ['xl_soldier', 'zhangfei'], ['xl_soldier', 'liubei']]) {
      for (const lv of [20, 30, 40, 50]) expect(Math.abs(blows(attacker, defender, lv) / blows(attacker, defender, 15) - 1)).toBeLessThan(0.05);
    }
    // The strategist, with no promotions, grows a little more fragile: the Skybook's wards and spells cover that.
    expect(blows('xl_soldier', 'hero', 50) / blows('xl_soldier', 'hero', 15)).toBeGreaterThan(0.85);
    // Below level 15 nothing changes, and a gap in levels is not counted twice.
    expect(softening(1, 15)).toBe(softening(15, 15));
    expect(softening(20, 10)).toBe(softening(15, 15));
    expect(softening(30, 30)).toBeGreaterThan(softening(15, 15));
  });

  it('caps how far a difficulty moves enemy levels, so late battles stay fair', () => {
    expect(enemyLevel(10, 'easy')).toBe(7);
    expect(enemyLevel(10, 'hard')).toBe(12);
    expect(enemyLevel(40, 'easy')).toBe(34);
    expect(enemyLevel(40, 'hard')).toBe(45);
    expect(enemyLevel(48, 'hard')).toBe(MAX_LEVEL);
  });

  it('keeps a hero’s own weapon at least as good as the standard issue he would get', () => {
    const save = { step: 44, roster: { liubei: { lv: 40 } }, armory: { twinSwords: { item: 'twinSwords', lv: 5, exp: 12 } } };
    const own = kitOf(save, 'liubei').weapon;
    expect(own).toMatchObject({ uid: 'twinSwords', lv: gearLevelFor(40), exp: 0 });
    const basic = gearChoices(save, 'liubei', 'weapon').find(gear => GEAR[gear.item].basic);
    expect(basic.lv).toBe(own.lv);
    expect(gearBonus(own).atk).toBeGreaterThan(gearBonus(basic).atk);
    // Gear already past that level keeps what it earned.
    expect(kitOf({ ...save, armory: { twinSwords: { item: 'twinSwords', lv: 10, exp: 0 } } }, 'liubei').weapon.lv).toBe(10);
  });

  it('issues better gear to stronger troops up to Lv 10, as before below level 20', () => {
    expect(MAX_GEAR_LEVEL).toBe(10);
    expect([1, 3, 6, 9, 12, 19, 20, 26, 30, 44, 50].map(gearLevelFor)).toEqual([1, 2, 3, 4, 5, 5, 6, 7, 7, 10, 10]);
  });
});
