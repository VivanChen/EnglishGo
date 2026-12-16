import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BACKDROP_IDS, BOUND_LINES, CLASS_ARTS, SIGNATURES, SPELL_ARTS, TACTIC_ARTS, VFX, artOf, backdropOf, isOfficer, lineFor, spellArtOf } from '../data/battleArts.js';
import { SPELLS, SPELL_POWER } from '../data/spells.js';
import { TERRAIN } from '../data/classes.js';
import { TACTICS } from '../data/tactics.js';
import { UNITS } from '../data/units.js';
import { DAXING } from '../data/scenarios.js';
import { createBattle, findUnit } from '../engine/battle.js';
import BattleScene, { CUE_MS, SPELL_HITS, buildTimeline, splitDamage } from './BattleScene.jsx';
import { groupExchanges } from './exchange.js';
import { DEFAULT_PROFILE } from './common.jsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const hit = (uid, target, dmg, more = {}) => ({ type: 'hit', uid, target, dmg, crit: false, counter: false, ...more });

describe('groupExchanges', () => {
  it('folds the blow, the second cut and the counter into one scene and moves the notes after it', () => {
    const list = [
      { type: 'move', uid: 'a' },
      hit('a', 'b', 10),
      { type: 'exp', uid: 'a', amount: 8 },
      hit('a', 'b', 6, { follow: true }),
      { type: 'gearup', uid: 'a' },
      hit('b', 'a', 4, { counter: true }),
      { type: 'exp', uid: 'b', amount: 3 },
      { type: 'retreat', uid: 'b' },
    ];
    const out = groupExchanges(list);
    expect(out.map(fx => fx.type)).toEqual(['move', 'exchange', 'exp', 'gearup', 'exp', 'retreat']);
    expect(out[1]).toMatchObject({ uid: 'a', target: 'b' });
    expect(out[1].beats.map(beat => beat.dmg)).toEqual([10, 6, 4]);
  });

  it('stops at a line of dialogue so the story still plays in order', () => {
    const list = [hit('a', 'b', 10), { type: 'say', who: 'b', text: '……' }, hit('b', 'a', 4, { counter: true })];
    const out = groupExchanges(list);
    expect(out.map(fx => fx.type)).toEqual(['exchange', 'say', 'exchange']);
    expect(out[2].beats).toHaveLength(1);
  });

  it('leaves a sweep on the map and gives a duel blow and a second fight their own scene', () => {
    const list = [
      hit('a', 'b', 5, { sweep: true }), hit('a', 'c', 5, { sweep: true }),
      hit('a', 'b', 30, { duel: true, crit: true }),
      hit('c', 'd', 7), hit('e', 'f', 2, { counter: true }),
    ];
    const out = groupExchanges(list);
    expect(out.map(fx => fx.type)).toEqual(['hit', 'hit', 'exchange', 'exchange', 'exchange']);
    expect(out[2].beats[0].duel).toBe(true);
    expect(out[3].beats).toHaveLength(1);
  });

  it("folds the brothers' support blows into Liu Bei's scene, before the counter", () => {
    const list = [
      hit('lb', 'x', 10), { type: 'exp', uid: 'lb', amount: 8 },
      hit('gy', 'x', 12, { support: true }), { type: 'exp', uid: 'gy', amount: 4 },
      hit('zf', 'x', 9, { support: true }),
      hit('x', 'lb', 4, { counter: true }),
      hit('gy', 'y', 9, { support: true }),
    ];
    const out = groupExchanges(list);
    expect(out.map(fx => fx.type)).toEqual(['exchange', 'exp', 'exp', 'exchange']);
    expect(out[0].beats.map(beat => beat.uid)).toEqual(['lb', 'gy', 'zf', 'x']);
  });
});

const spell = (uid, target, id, more = {}) => ({ type: 'spell', spell: id, uid, target, amount: 12, power: SPELL_POWER.normal, word: 'blaze', meaning: '火焰', ...more });

describe('strategies cast at a foe', () => {
  it('gives a strategy at a foe its own scene, leaving a heal or a rally on the map', () => {
    const list = [
      { type: 'move', uid: 'hero' },
      spell('hero', 'a', 'thunder'),
      { type: 'retreat', uid: 'a' },
      spell('hero', 'b', 'thunder', { splash: true, word: undefined }),
      spell('hero', 'c', 'thunder', { splash: true, word: undefined }),
      { type: 'exp', uid: 'hero', amount: 9 },
    ];
    const out = groupExchanges(list);
    expect(out.map(fx => fx.type)).toEqual(['move', 'casting', 'retreat', 'spell', 'spell', 'exp']);
    expect(out[1]).toMatchObject({ uid: 'hero', target: 'a', spell: 'thunder' });
    expect(out[1].beats).toHaveLength(1);
    expect(out[1].beats[0].splashes).toBe(2);
    for (const id of ['heal', 'rally', 'revive']) {
      expect(groupExchanges([spell('hero', 'liubei', id)]).map(fx => fx.type)).toEqual(['spell']);
    }
  });

  it('has an art, a grand form and lines for every strategy cast at a foe', () => {
    const atFoes = Object.entries(SPELLS).filter(([, def]) => def.target === 'enemy').map(([id]) => id);
    expect(Object.keys(SPELL_ARTS).sort()).toEqual(atFoes.sort());
    for (const id of atFoes) {
      const normal = spellArtOf({ spell: id, power: SPELL_POWER.normal });
      const grand = spellArtOf({ spell: id, power: SPELL_POWER.full });
      const weak = spellArtOf({ spell: id, power: SPELL_POWER.weak });
      expect(normal).toMatchObject({ move: SPELL_ARTS[id].move, grand: false, signature: true, style: 'cast' });
      expect(grand).toMatchObject({ move: SPELL_ARTS[id].grand, grand: true, weight: 'heavy' });
      expect(weak.weak).toBe(true);
      expect(grand.vfx.length).toBeGreaterThan(normal.vfx.length);
      expect(grand.cry.length && normal.cry.length).toBeTruthy();
      expect(SPELL_HITS[id]).toBeTruthy();
    }
    expect(spellArtOf({ spell: 'heal', power: 1 })).toBeNull();
  });

  const state = createBattle(DAXING, { seed: 7 });
  const hero = findUnit(state, 'hero');
  const rider = { ...findUnit(state, 'yt_rider'), hp: 30 };

  it('chants the word, calls the strategy, casts it and lets it land, in that order', () => {
    const steps = buildTimeline({ beats: [spell(hero.uid, rider.uid, 'fire', { amount: 12 })], left: rider, right: hero, cutins: [false] });
    expect(steps.map(step => step.cue)).toEqual(['enter', 'chant', 'call', 'cast', 'strike', 'react', 'back', 'end']);
    const chant = steps.find(step => step.cue === 'chant');
    expect(chant).toMatchObject({ word: 'blaze', meaning: '火焰', grand: false, ms: CUE_MS.chant, from: 'right' });
    expect(chant.art.move).toBe('烈火');
    expect(SPELL_ARTS.fire.cry).toContain(steps.find(step => step.cue === 'call').line);
    const strike = steps.find(step => step.cue === 'strike');
    expect(strike.hits.reduce((sum, part) => sum + part, 0)).toBe(12);
    expect(strike.hits).toHaveLength(SPELL_ARTS.fire.hits);
    expect(strike.hp[rider.uid]).toBe(18);
    // The foe's strength holds until the strategy lands.
    expect(steps.find(step => step.cue === 'cast').hp[rider.uid]).toBe(30);
  });

  it('takes longer over the grand form, and routs the foe it burns out', () => {
    const steps = buildTimeline({ beats: [spell(hero.uid, rider.uid, 'fire', { amount: 40, power: SPELL_POWER.full })], left: rider, right: hero });
    const chant = steps.find(step => step.cue === 'chant');
    expect(chant).toMatchObject({ grand: true, ms: CUE_MS.chantGrand });
    expect(chant.art.move).toBe(SPELL_ARTS.fire.grand);
    expect(SPELL_ARTS.fire.grandCry).toContain(steps.find(step => step.cue === 'call').line);
    expect(steps.map(step => step.cue)).toContain('down');
    expect(steps.find(step => step.cue === 'strike').crit).toBe(true);
  });

  it('binds without a blow: no damage, and a general cries out that he cannot move', () => {
    const chief = findUnit(state, 'chengyuanzhi') || findUnit(state, 'dengmao');
    const steps = buildTimeline({ beats: [spell(hero.uid, chief.uid, 'bind', { amount: { hold: 'root', turns: 1 }, hold: 'root', turns: 1 })], left: chief, right: hero });
    const strike = steps.find(step => step.cue === 'strike');
    expect(strike).toMatchObject({ dmg: 0, hits: [], bound: { hold: 'root', turns: 1 } });
    expect(strike.hp[chief.uid]).toBe(chief.hp);
    const react = steps.find(step => step.cue === 'react');
    expect(BOUND_LINES).toContain(react.line);
    expect(react.speaker).toBe(chief.uid);
  });
});

describe('the timeline', () => {
  const state = createBattle(DAXING, { seed: 7 });
  const guanyu = findUnit(state, 'guanyu');
  const rider = { ...findUnit(state, 'yt_rider'), hp: 30 };

  it('splits a blow into parts that add up to it', () => {
    expect(splitDamage(10, 3)).toEqual([3, 3, 4]);
    expect(splitDamage(2, 3)).toEqual([2]);
    expect(splitDamage(9, 1)).toEqual([9]);
  });

  it('opens with a cut-in, cries the officer’s line and ends on a rout when the blow kills', () => {
    const steps = buildTimeline({ beats: [hit(guanyu.uid, rider.uid, 40)], left: rider, right: guanyu, cutins: [true] });
    expect(steps.map(step => step.cue)).toEqual(['enter', 'cutin', 'call', 'dash', 'strike', 'down', 'back', 'end']);
    const call = steps.find(step => step.cue === 'call');
    expect(SIGNATURES.關羽.cry).toContain(call.line);
    expect(call.speaker).toBe(guanyu.uid);
    expect(steps.find(step => step.cue === 'strike').hp[rider.uid]).toBe(0);
    expect(steps.find(step => step.cue === 'call').hp[rider.uid]).toBe(30);
  });

  it("brings a sworn brother on for his support blow, with his own line, and no cut-in", () => {
    const liubei = findUnit(state, 'liubei'), zhangfei = findUnit(state, 'zhangfei');
    const steps = buildTimeline({
      beats: [hit(liubei.uid, rider.uid, 6), hit(guanyu.uid, rider.uid, 8, { support: true }), hit(zhangfei.uid, rider.uid, 7, { support: true })],
      left: rider, right: liubei, helpers: [guanyu, zhangfei], cutins: [false, false, false],
    });
    expect(steps.filter(step => step.cue === 'cutin')).toHaveLength(0);
    const calls = steps.filter(step => step.cue === 'call');
    expect(calls.map(step => step.actor)).toEqual([liubei.uid, guanyu.uid, zhangfei.uid]);
    expect(calls.slice(1).every(step => step.helper && step.from === 'right')).toBe(true);
    expect(SIGNATURES.關羽.support).toContain(calls[1].line);
    expect(SIGNATURES.張飛.support).toContain(calls[2].line);
    expect(steps.find(step => step.cue === 'strike' && step.beat === 2).hp[rider.uid]).toBe(9);
  });

  it('lets the rank and file fight without a word', () => {
    const steps = buildTimeline({ beats: [hit(rider.uid, guanyu.uid, 5), hit(guanyu.uid, rider.uid, 5, { counter: true })], left: rider, right: guanyu });
    const [first, second] = [0, 1].map(beat => steps.find(step => step.beat === beat && step.cue === 'call'));
    expect(first.line).toBeNull();
    expect(second.speaker).toBe(guanyu.uid);
    expect(steps.filter(step => step.cue === 'react')).toHaveLength(2);
  });
});

describe('the arts', () => {
  const names = new Set(Object.values(UNITS).map(unit => unit.name));

  it('gives every signature a real officer, known effects and lines to say', () => {
    for (const [name, art] of Object.entries(SIGNATURES)) {
      expect(name === 'hero' || names.has(name), name).toBe(true);
      expect(art.vfx.every(kind => VFX.includes(kind)), name).toBe(true);
      expect(['dash', 'charge', 'shoot', 'cast']).toContain(art.style);
      expect(art.move && art.en && art.cry.length && art.crit.length && art.hurt.length, name).toBeTruthy();
    }
    for (const art of Object.values(CLASS_ARTS)) expect(art.vfx.every(kind => VFX.includes(kind))).toBe(true);
    // Every tactic bursts with effects of its own.
    for (const tactic of Object.values(TACTICS)) {
      expect(TACTIC_ARTS[tactic.kind], tactic.kind).toBeTruthy();
      expect(TACTIC_ARTS[tactic.kind].vfx.every(kind => VFX.includes(kind))).toBe(true);
    }
  });

  it('sets famous generals apart from the rank and file', () => {
    const state = createBattle(DAXING, { seed: 7 });
    for (const id of ['liubei', 'guanyu', 'zhangfei', 'hero']) {
      const unit = findUnit(state, id);
      expect(artOf(unit).signature, id).toBe(true);
      expect(isOfficer(unit)).toBe(true);
    }
    const soldier = findUnit(state, 'yt_soldier');
    expect(artOf(soldier)).toMatchObject({ signature: false, move: CLASS_ARTS.foot.move });
    expect(lineFor(soldier, 'cry')).toBeNull();
    expect(artOf(findUnit(state, 'guanyu')).move).not.toBe(artOf(findUnit(state, 'zhangfei')).move);
  });

  it('has a backdrop for every kind of ground', () => {
    for (const terrain of Object.keys(TERRAIN)) expect(BACKDROP_IDS).toContain(backdropOf(terrain));
    expect(backdropOf('forest')).toBe('forest');
    expect(backdropOf('shut')).toBe('castle');
    expect(backdropOf('road')).toBe('plain');
  });
});

describe('the scene', () => {
  it('shows a general’s cut-in, a squad of three for soldiers, and ends by itself', () => {
    vi.useFakeTimers();
    const state = createBattle(DAXING, { seed: 7 });
    const guanyu = findUnit(state, 'guanyu');
    const rider = { ...findUnit(state, 'yt_rider'), hp: 30 };
    const done = vi.fn();
    render(<BattleScene left={rider} right={guanyu} beats={[hit(guanyu.uid, rider.uid, 12)]} cutins={[true]} terrain="forest" profile={DEFAULT_PROFILE} onDone={done}/>);
    const scene = screen.getByRole('dialog', { name: '戰鬥演出' });
    expect(scene.style.getPropertyValue('--bg')).toContain('/battle/forest.webp');
    expect(scene.querySelectorAll('.sb-clash-fighter.side-left .sb-clash-fig')).toHaveLength(3);
    expect(scene.querySelectorAll('.sb-clash-fighter.side-right .sb-clash-fig')).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(450); });
    expect(scene.querySelector('.sb-clash-cutin').textContent).toContain('青龍偃月斬');
    expect(scene.querySelector('.sb-clash-cutin').textContent).toContain('Green Dragon Crescent');
    for (let i = 0; i < 20; i += 1) act(() => { vi.advanceTimersByTime(1000); });
    expect(done).toHaveBeenCalled();
  });

  it("lets Guan Yu ride in for Liu Bei's support blow and wears his plate while he fights", () => {
    vi.useFakeTimers();
    const state = createBattle(DAXING, { seed: 7 });
    const rider = { ...findUnit(state, 'yt_rider'), hp: 30 };
    const liubei = findUnit(state, 'liubei'), guanyu = findUnit(state, 'guanyu');
    render(<BattleScene left={rider} right={liubei} helpers={[guanyu]} beats={[hit(liubei.uid, rider.uid, 5), hit(guanyu.uid, rider.uid, 9, { support: true })]}
      cutins={[false, false]} profile={DEFAULT_PROFILE} onDone={() => {}}/>);
    const scene = screen.getByRole('dialog', { name: '戰鬥演出' });
    const helper = () => scene.querySelector('.sb-clash-fighter.is-helper');
    expect(helper().classList.contains('is-onstage')).toBe(false);
    let seen = false;
    for (let i = 0; i < 60 && !seen; i += 1) {
      act(() => { vi.advanceTimersByTime(100); });
      seen = helper().classList.contains('is-onstage');
    }
    expect(seen).toBe(true);
    expect(scene.querySelector('.sb-clash-fighter.side-right.is-aside')).not.toBeNull();
    expect(scene.querySelector('.sb-clash-hud').textContent).toContain('關羽');
    expect(scene.querySelector('.sb-clash-move small').textContent).toBe('援護攻擊');
  });

  it('opens the Skybook for a strategy, writes the word out and lands the phoenix on a spelled word', () => {
    vi.useFakeTimers();
    const state = createBattle(DAXING, { seed: 7 });
    const hero = findUnit(state, 'hero');
    const rider = { ...findUnit(state, 'yt_rider'), hp: 30 };
    const done = vi.fn();
    render(<BattleScene left={rider} right={hero} beats={[spell(hero.uid, rider.uid, 'fire', { amount: 14, power: SPELL_POWER.full, splashes: 0 })]}
      profile={DEFAULT_PROFILE} onDone={done}/>);
    const scene = screen.getByRole('dialog', { name: '戰鬥演出' });
    act(() => { vi.advanceTimersByTime(450); });
    const chant = scene.querySelector('.sb-chant');
    expect(chant.classList.contains('is-grand')).toBe(true);
    expect([...chant.querySelectorAll('.sb-chant-word span')].map(span => span.textContent).join('')).toBe('blaze');
    expect(chant.querySelector('.sb-chant-word small').textContent).toBe('火焰');
    expect(chant.querySelector('.sb-chant-name').textContent).toContain('完美詠唱');
    expect(chant.querySelector('.sb-chant-name strong').textContent).toBe('火鳳燎原');
    expect(chant.querySelector('.sb-chant-tome').getAttribute('src')).toContain('/vfx/skybook.webp');
    let struck = false;
    for (let i = 0; i < 60 && !struck; i += 1) {
      act(() => { vi.advanceTimersByTime(100); });
      struck = scene.classList.contains('cue-strike');
    }
    expect(struck).toBe(true);
    expect(scene.querySelector('.sb-chant')).toBeNull();
    expect(scene.querySelector('.sb-spell.spell-fire.on-left .sp-phoenix')).not.toBeNull();
    expect(scene.querySelector('.sb-clash-fighter.side-right.is-casting')).not.toBeNull();
    expect(scene.querySelector('.sb-clash-pops.is-spell .total').textContent).toContain('−14');
    for (let i = 0; i < 20; i += 1) act(() => { vi.advanceTimersByTime(1000); });
    expect(done).toHaveBeenCalled();
  });

  it('shows a bound foe in gold with how long it is held, and no damage', () => {
    vi.useFakeTimers();
    const state = createBattle(DAXING, { seed: 7 });
    const hero = findUnit(state, 'hero');
    const rider = { ...findUnit(state, 'yt_rider'), hp: 30 };
    render(<BattleScene left={rider} right={hero} beats={[spell(hero.uid, rider.uid, 'bind', { amount: { hold: 'root', turns: 2 }, hold: 'root', turns: 2 })]}
      profile={DEFAULT_PROFILE} onDone={() => {}}/>);
    const scene = screen.getByRole('dialog', { name: '戰鬥演出' });
    let struck = false;
    for (let i = 0; i < 60 && !struck; i += 1) {
      act(() => { vi.advanceTimersByTime(100); });
      struck = scene.classList.contains('cue-strike');
    }
    expect(scene.querySelector('.sb-clash-fighter.side-left.is-bound')).not.toBeNull();
    expect(scene.querySelector('.sb-spell .sb-clash-stamp.is-bound').textContent).toBe('定身・2 回合');
    expect(scene.querySelector('.sb-clash-pops')).toBeNull();
  });

  it('skips on a tap', () => {
    const state = createBattle(DAXING, { seed: 7 });
    const rider = findUnit(state, 'yt_rider'), liubei = findUnit(state, 'liubei');
    const done = vi.fn();
    render(<BattleScene left={rider} right={liubei} beats={[hit(liubei.uid, rider.uid, 1)]} profile={DEFAULT_PROFILE} onDone={done}/>);
    fireEvent.click(screen.getByRole('dialog', { name: '戰鬥演出' }));
    expect(done).toHaveBeenCalledTimes(1);
  });
});
