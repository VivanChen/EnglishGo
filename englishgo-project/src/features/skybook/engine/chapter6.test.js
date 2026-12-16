import { describe, expect, it } from 'vitest';
import { BIND, BIND_SLOW, REVIVE, SPELLS, SPELL_POWER, learnedSpells } from '../data/spells.js';
import { JIEQIAO, PANHE } from '../data/scenarios.js';
import { CAMPAIGN } from '../data/story.js';
import { UNITS } from '../data/units.js';
import {
  allyStep, castSpell, commandable, createBattle, endPlayerPhase, enemyStep, findUnit, rosterAfter, spellTargets, waitUnit,
} from './battle.js';
import { DAUNTLESS, DAUNTLESS_MAX, PAVISE, arrowWard, effective, previewAttack, spellAmount } from './combat.js';
import { enemyMoveRange } from './ai.js';
import { gearBearers } from './gear.js';
import { treasureBearers } from './treasures.js';
import { hardPool, spellingQuestion } from './words.js';
import { manhattan, stepCost } from './grid.js';
import { groupExchanges } from '../screens/exchange.js';

// An open field where each test places its own troops.
const field = (id, deploy, enemies) => ({
  id, map: Array.from({ length: 7 }, () => '.......'), deploy, enemies,
  win: { rout: true }, lose: ['liubei'], events: [],
});
const word = { w: 'thunder', ok: true };
const finishEnemyPhase = state => {
  let next = state;
  while (next.phase === 'ally' && !next.outcome) next = allyStep(next);
  while (next.phase === 'enemy' && !next.outcome) next = enemyStep(next);
  return next;
};

describe('the higher Skybook strategies', () => {
  it('opens Thunder, Bind and Revive at levels 20, 30 and 40, each asking a harder word', () => {
    expect(learnedSpells(19)).toEqual(['fire', 'heal', 'rally']);
    expect(learnedSpells(20)).toContain('thunder');
    expect(learnedSpells(29)).not.toContain('bind');
    expect(learnedSpells(30)).toContain('bind');
    expect(learnedSpells(40)).toEqual(['fire', 'heal', 'rally', 'thunder', 'bind', 'revive']);
    expect(['thunder', 'bind', 'revive'].map(id => SPELLS[id].tier)).toEqual([1, 2, 3]);
  });

  it('strikes with Thunder the foe it aims at and, at six tenths, every foe beside it, but never a friend', () => {
    const state = createBattle(field('t-thunder', [
      { id: 'hero', x: 0, y: 3, lv: 20 }, { id: 'liubei', x: 6, y: 6, lv: 20 }, { id: 'guanyu', x: 2, y: 3, lv: 20 },
    ], [
      { id: 'yt_soldier', x: 3, y: 3, lv: 15 }, { id: 'yt_soldier', x: 4, y: 3, lv: 15 }, { id: 'yt_soldier', x: 3, y: 4, lv: 15 },
      { id: 'yt_soldier', x: 6, y: 0, lv: 15 },
    ]));
    const hero = findUnit(state, 'hero');
    const [aimed, east, south, far] = state.units.filter(unit => unit.side === 'enemy');
    const after = castSpell(state, hero.uid, 'thunder', aimed.uid, SPELL_POWER.normal, word);
    const hits = after.fx.filter(fx => fx.type === 'spell');
    expect(hits.map(fx => fx.target).sort()).toEqual([aimed.uid, east.uid, south.uid].sort());
    const centre = hits.find(fx => !fx.splash);
    for (const splash of hits.filter(fx => fx.splash)) expect(Math.abs(splash.amount - centre.amount * SPELLS.thunder.splash)).toBeLessThanOrEqual(1);
    expect(after.units.find(unit => unit.uid === far.uid).hp).toBe(far.hp);
    expect(findUnit(after, 'guanyu').hp).toBe(findUnit(state, 'guanyu').hp);
    expect(findUnit(after, 'hero').sp).toBe(hero.sp - SPELLS.thunder.cost);
    // The thunderbolt itself carries the chanted word into the battle scene; its splash plays on the map after it.
    expect(centre.word).toBe('thunder');
    expect(hits.filter(fx => fx.splash).every(fx => !fx.word)).toBe(true);
    const scenes = groupExchanges(after.fx);
    const casting = scenes.find(fx => fx.type === 'casting');
    expect(casting).toMatchObject({ uid: hero.uid, target: aimed.uid, spell: 'thunder' });
    expect(casting.beats[0].splashes).toBe(2);
    expect(scenes.filter(fx => fx.type === 'spell' && fx.splash)).toHaveLength(2);
    expect(scenes.indexOf(casting)).toBeLessThan(scenes.findIndex(fx => fx.type === 'spell'));
  });

  it('binds a foe in place through its next phase, two with a spelled word; a missed word or a general only slows', () => {
    const make = () => createBattle(field('t-bind', [{ id: 'hero', x: 0, y: 0, lv: 30 }, { id: 'liubei', x: 0, y: 6, lv: 30 }],
      [{ id: 'yt_soldier', x: 2, y: 1, lv: 15 }, { id: 'leihu', x: 6, y: 0, lv: 15 }]));
    const base = make();
    const hero = findUnit(base, 'hero'), soldier = findUnit(base, 'yt_soldier'), chief = findUnit(base, 'leihu');
    expect(UNITS.leihu.general).toBe(true);
    expect(spellAmount(base, hero, 'bind', soldier, SPELL_POWER.weak)).toEqual(BIND[0]);
    expect(spellAmount(base, hero, 'bind', soldier, SPELL_POWER.full)).toEqual({ hold: 'root', turns: 2 });
    expect(spellAmount(base, hero, 'bind', chief, SPELL_POWER.normal)).toEqual({ hold: 'slow', turns: 1 });

    let state = castSpell(base, hero.uid, 'bind', soldier.uid, SPELL_POWER.normal, word);
    state = endPlayerPhase(state);
    const bound = findUnit(state, 'yt_soldier');
    expect(effective(state, bound).mov).toBe(0);
    expect([...enemyMoveRange(state, bound, true).keys()]).toEqual(['2,1']);
    state = finishEnemyPhase(state);
    expect(findUnit(state, 'yt_soldier')).toMatchObject({ x: 2, y: 1 });
    // It wears off as the foe's next phase begins.
    state = endPlayerPhase(state);
    expect(findUnit(state, 'yt_soldier').buffs.some(buff => buff.type === 'bind')).toBe(false);

    const slowed = endPlayerPhase(castSpell(base, hero.uid, 'bind', soldier.uid, SPELL_POWER.weak, word));
    expect(effective(slowed, findUnit(slowed, 'yt_soldier')).mov).toBe(effective(base, soldier).mov - BIND_SLOW);
    // A spelled word holds it through two of its phases.
    let held = endPlayerPhase(castSpell(base, hero.uid, 'bind', soldier.uid, SPELL_POWER.full, word));
    held = endPlayerPhase(finishEnemyPhase(held));
    expect(effective(held, findUnit(held, 'yt_soldier')).mov).toBe(0);
  });

  it('calls a fallen officer back beside the strategist, once, with the strength the word earned', () => {
    const state = createBattle(field('t-revive', [
      { id: 'hero', x: 3, y: 3, lv: 40 }, { id: 'liubei', x: 0, y: 6, lv: 40 }, { id: 'guanyu', x: 6, y: 0, lv: 40 }, { id: 'han_soldier', x: 6, y: 6, lv: 10 },
    ], [{ id: 'yt_soldier', x: 0, y: 0, lv: 5 }]));
    const hero = findUnit(state, 'hero');
    expect(spellTargets(state, hero, 'revive')).toEqual([]);
    for (const id of ['guanyu', 'han_soldier']) Object.assign(findUnit(state, id), { out: true, hp: 0 });
    // Common troops are not called back.
    expect(spellTargets(state, hero, 'revive').map(unit => unit.id)).toEqual(['guanyu']);
    const guanyu = findUnit(state, 'guanyu');
    const after = castSpell(state, hero.uid, 'revive', guanyu.uid, SPELL_POWER.normal, word);
    const back = findUnit(after, 'guanyu');
    expect(back).toMatchObject({ out: false, acted: true, hp: Math.round(back.stats.maxHp * REVIVE.normal) });
    expect(manhattan(back, findUnit(after, 'hero'))).toBe(1);
    expect(after.fx.find(fx => fx.type === 'spell')).toMatchObject({ spell: 'revive', target: guanyu.uid });
    // Only once a battle.
    Object.assign(findUnit(after, 'guanyu'), { out: true, hp: 0 });
    expect(spellTargets(after, findUnit(after, 'hero'), 'revive')).toEqual([]);
  });

  it('asks the higher strategies the longer words of the learner’s own list', () => {
    const pool = Array.from({ length: 40 }, (_, i) => ({ w: String.fromCharCode(97 + (i % 26)) + 'x'.repeat(2 + (i % 8)), m: `字義${i}` }));
    expect(hardPool(pool, 0)).toHaveLength(40);
    const hard = hardPool(pool, 3);
    expect(hard).toHaveLength(12);
    const rest = pool.filter(item => !hard.includes(item));
    expect(Math.min(...hard.map(item => item.w.length))).toBeGreaterThanOrEqual(Math.max(...rest.map(item => item.w.length)));
    expect(hardPool(pool.slice(0, 10), 2)).toHaveLength(10);
    for (let seed = 1; seed < 30; seed++) {
      const question = spellingQuestion({ rng: seed }, pool, [], 3);
      // The twelve longest: five of ten letters, five of nine, two of eight.
      expect(question.w.length).toBeGreaterThanOrEqual(8);
      expect(question.w.length).toBeLessThanOrEqual(10);
      expect(spellingQuestion({ rng: seed }, pool, []).w.length).toBeLessThanOrEqual(8);
    }
  });
});

describe('chapter 6', () => {
  it('runs from the fall of Luoyang through the Pan River and Jie Bridge to the farewell', () => {
    const ids = CAMPAIGN.map(entry => `${entry.type}:${entry.id}`);
    expect(ids.slice(ids.indexOf('story:luoyang'), ids.indexOf('story:farewell') + 1)).toEqual([
      'story:luoyang', 'story:panhe', 'briefing:panhe', 'battle:panhe', 'story:zilong',
      'briefing:jieqiao', 'battle:jieqiao', 'story:farewell',
    ]);
  });

  it('keeps every unit and marked tile of both battles on usable ground', () => {
    for (const scenario of [PANHE, JIEQIAO]) {
      const state = createBattle(scenario, { seed: 1 });
      for (const unit of state.units) expect(stepCost(state.map, unit.x, unit.y, unit.move), `${scenario.id} ${unit.id}`).not.toBeNull();
      const spawns = scenario.events.flatMap(event => event.do.flatMap(step => step.spawn || []));
      for (const spot of [...spawns, ...(scenario.ambush || []), scenario.treasure, ...(scenario.reserve || [])]) {
        expect(stepCost(state.map, spot.x, spot.y, 'foot'), `${scenario.id} ${spot.x},${spot.y}`).not.toBeNull();
      }
    }
  });

  it('brings Zhao Yun out of the western grass after our first turn, and lets Liu Bei meet him', () => {
    let state = createBattle(PANHE, { seed: 5 });
    expect(findUnit(state, 'zhaoyun')).toBeNull();
    state = endPlayerPhase(state);
    while (state.phase === 'ally' && !state.outcome) state = allyStep(state);
    const zhaoyun = findUnit(state, 'zhaoyun');
    expect(zhaoyun).toMatchObject({ side: 'player', guest: true });
    expect(zhaoyun.weapon.item).toBe('yajiao');
    expect(commandable(zhaoyun)).toBe(true);
    state = finishEnemyPhase(state);
    expect(state.phase).toBe('player');
    const liubei = findUnit(state, 'liubei'), zy = findUnit(state, 'zhaoyun');
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: zy.x + dx, y: zy.y + dy }))
      .find(tile => stepCost(state.map, tile.x, tile.y, 'foot') != null && !state.units.some(unit => !unit.out && unit.x === tile.x && unit.y === tile.y));
    Object.assign(liubei, spot);
    state = waitUnit(state, liubei.uid);
    expect(state.flags.met_zilong).toBe(true);
    expect(state.fx.some(fx => fx.type === 'say')).toBe(true);
  });

  it('lets Zhao Yun take our orders as a guest who keeps his own spear and leaves with what he learned', () => {
    const state = createBattle(JIEQIAO, { seed: 3 });
    const zhaoyun = findUnit(state, 'zhaoyun');
    expect(zhaoyun).toMatchObject({ guest: true });
    expect(zhaoyun.weapon.item).toBe('yajiao');
    expect(rosterAfter(state, {}).zhaoyun).toBeUndefined();
    expect(rosterAfter(state, {}).guanyu).toBeTruthy();
    const step = CAMPAIGN.findIndex(entry => entry.type === 'briefing' && entry.id === 'jieqiao');
    const save = { step, roster: { guanyu: { lv: 19 }, hero: { lv: 18 } }, armory: {}, treasures: [] };
    expect(treasureBearers(save)).not.toContain('zhaoyun');
    expect(gearBearers(save)).not.toContain('zhaoyun');
    expect(gearBearers(save)).toContain('guanyu');
  });

  it('makes Zhao Yun fight harder the more foes close in around him', () => {
    const state = createBattle(field('t-dauntless', [{ id: 'zhaoyun', x: 3, y: 3, lv: 19 }, { id: 'liubei', x: 0, y: 6, lv: 19 }], [
      { id: 'ys_soldier', x: 3, y: 2, lv: 15 }, { id: 'ys_soldier', x: 2, y: 3, lv: 15 }, { id: 'ys_soldier', x: 4, y: 3, lv: 15 }, { id: 'ys_soldier', x: 3, y: 4, lv: 15 },
    ]));
    const zhaoyun = findUnit(state, 'zhaoyun');
    const alone = effective(state, { ...zhaoyun, x: 6, y: 0 });
    const ringed = effective(state, zhaoyun);
    expect(ringed.atk).toBeCloseTo(alone.atk * (1 + DAUNTLESS * DAUNTLESS_MAX), 5);
    expect(ringed.def).toBeCloseTo(alone.def * (1 + DAUNTLESS * DAUNTLESS_MAX), 5);
  });

  it('shields Qu Yi’s vanguard from arrows, lets their crossbows tear into horsemen, and the Great Shield turns bolts', () => {
    const state = createBattle(field('t-pavise', [
      { id: 'jianyong', x: 0, y: 3, lv: 18 }, { id: 'liubei', x: 6, y: 6, lv: 18 }, { id: 'guanyu', x: 3, y: 0, lv: 18 },
    ], [{ id: 'xiandeng', x: 2, y: 3, lv: 16 }]));
    const jianyong = findUnit(state, 'jianyong'), vanguard = findUnit(state, 'xiandeng'), guanyu = findUnit(state, 'guanyu');
    const bare = { ...vanguard, trait: null };
    const shot = previewAttack(state, jianyong, vanguard).max, unshielded = previewAttack(state, jianyong, bare).max;
    expect(Math.abs(shot - unshielded * (1 - PAVISE.arrows))).toBeLessThanOrEqual(1);
    const bolt = previewAttack(state, vanguard, guanyu).max, plain = previewAttack(state, bare, guanyu).max;
    expect(Math.abs(bolt - plain * (1 + PAVISE.horse))).toBeLessThanOrEqual(1);
    expect(arrowWard({ equip: 'greatShield' })).toBe(0.3);
  });
});
