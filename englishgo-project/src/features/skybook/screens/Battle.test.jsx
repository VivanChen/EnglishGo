import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DAXING, GUANGZONG } from '../data/scenarios.js';
import { attackUnit, createBattle, findUnit, moveRange } from '../engine/battle.js';
import { key } from '../engine/grid.js';
import Battle from './Battle.jsx';
import { groupExchanges } from './exchange.js';
import { defeatTip } from './Result.jsx';
import { DEFAULT_PROFILE } from './common.jsx';

afterEach(cleanup);

function openBattle(change) {
  const state = createBattle(DAXING, { seed: 7 });
  state.fx = [];
  change(state);
  const save = vi.fn();
  render(<Battle initial={state} profile={DEFAULT_PROFILE} settings={{ speed: 3, voice: false }} pool={[]} onSuspend={save}/>);
  return { state, save };
}

const button = name => screen.getByRole('button', { name });

it('keeps the fitted map stable when scrollbars appear and refits when the viewport resizes', () => {
  let resize;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() {}
  });
  try {
    const { state } = openBattle(() => {});
    const view = document.querySelector('.sb-scroller');
    const board = view.querySelector('.sb-board');
    let viewportWidth = state.map.w * 32 + 16;
    let gutter = 0;
    Object.defineProperties(view, {
      offsetWidth: { get: () => viewportWidth },
      offsetHeight: { value: state.map.h * 32 + 16 },
      clientWidth: { get: () => view.offsetWidth - gutter },
      clientHeight: { get: () => view.offsetHeight - gutter },
    });
    act(() => resize());
    expect(board.style.width).toBe(`${state.map.w * 32}px`);
    gutter = 10;
    act(() => resize());
    expect(board.style.width).toBe(`${state.map.w * 32}px`);
    viewportWidth = state.map.w * 28 + 16;
    act(() => resize());
    expect(board.style.width).toBe(`${state.map.w * 28}px`);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('plays the blow and the counter as one battle scene and saves the same damage when the player skips it', async () => {
  const { state, save } = openBattle(state => {
    Object.assign(findUnit(state, 'guanyu'), { x: 8, y: 8 });
    // Sturdy enough to live through a Green Dragon critical and answer it.
    const rider = findUnit(state, 'yt_rider');
    Object.assign(rider, { x: 8, y: 7, hp: 120, stats: { ...rider.stats, maxHp: 120 } });
  });
  const ally = findUnit(state, 'guanyu'), foe = findUnit(state, 'yt_rider');
  const expected = attackUnit(state, ally.uid, foe.uid);
  const [exchange] = groupExchanges(expected.fx).filter(fx => fx.type === 'exchange');
  expect(exchange.beats.map(beat => Boolean(beat.counter))).toEqual([false, true]);
  fireEvent.click(button(/關羽/));
  fireEvent.click(button('原地攻擊'));
  fireEvent.click(button(/選擇目標/));
  fireEvent.click(button(/黃巾騎兵/));
  fireEvent.click(button('攻擊'));
  // The enemy stands on the left, Guan Yu on the right, and he opens with his own art.
  const scene = await screen.findByRole('dialog', { name: '戰鬥演出' });
  const [left, right] = scene.querySelectorAll('.sb-clash-plate');
  expect(left.textContent).toContain('黃巾騎兵');
  expect(right.textContent).toContain('關羽');
  expect((await within(scene).findAllByText('青龍偃月斬', {}, { timeout: 3000 })).length).toBeGreaterThan(0);
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(within(scene).getByRole('button', { name: '略過演出' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  // The counter was part of the same scene: nothing else plays.
  expect(screen.queryByRole('dialog', { name: '戰鬥演出' })).toBeNull();
  expect(save.mock.calls[0][0].units).toEqual(expected.units);
});

it('locks an attack forecast without spending the turn and leaves the archer’s adjacent tiles out of its high-ground range', () => {
  const { save } = openBattle(state => {
    Object.assign(findUnit(state, 'jianyong'), { x: 2, y: 5 });
    Object.assign(findUnit(state, 'yt_soldier'), { x: 6, y: 5 });
  });
  fireEvent.click(button(/簡雍/));
  fireEvent.click(button('原地攻擊'));
  expect(screen.getByText(/從目前位置攻擊/).textContent).toContain('2–4 格');
  const marked = Array.from(document.querySelectorAll('.sb-ov.is-aim'), node =>
    Math.abs(Number(node.style.getPropertyValue('--x')) - 2) + Math.abs(Number(node.style.getPropertyValue('--y')) - 5));
  expect(Math.min(...marked)).toBe(2);
  expect(Math.max(...marked)).toBe(4);
  fireEvent.click(button(/選擇目標/));
  fireEvent.click(button(/黃巾兵/));
  expect(screen.getByRole('region', { name: '攻擊預測' })).toBeTruthy();
  fireEvent.click(button('換目標'));
  fireEvent.click(button('返回'));
  expect(save).not.toHaveBeenCalled();
  expect(button('原地攻擊').getAttribute('aria-pressed')).toBe('true');
});

it('allows spell range inspection at low SP and blocks casting from the post-movement orders', () => {
  const { save } = openBattle(state => { findUnit(state, 'hero').sp = 1; });
  fireEvent.click(button(/沈衡/));
  fireEvent.click(button('回春'));
  expect(button(/天書值不足/).disabled).toBe(true);
  expect(document.querySelector('.sb-ov.is-target.is-ally')).toBeTruthy();
  expect(document.querySelector('.sb-ov.is-target.is-foe')).toBeNull();
  fireEvent.click(button('移動'));
  fireEvent.click(button('原地行動'));
  fireEvent.click(button('天書策略'));
  fireEvent.click(button(/回春/));
  fireEvent.click(button(/沈衡/));
  const forecast = screen.getByRole('region', { name: '策略預測' });
  expect(within(forecast).getByRole('button', { name: '天書值不足' }).disabled).toBe(true);
  expect(forecast.textContent).toContain('天書值 1，需要 5');
  expect(save).not.toHaveBeenCalled();
});

it('folds the orders under the map on an upright phone and opens them without shrinking the map', async () => {
  let resize;
  const realStyle = globalThis.getComputedStyle.bind(globalThis);
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() {}
  });
  // The phone layout sets --sb-dock on the field; jsdom applies no stylesheet.
  vi.stubGlobal('getComputedStyle', (el, ...rest) => {
    const style = realStyle(el, ...rest);
    if (!el.classList?.contains('sb-field')) return style;
    return { getPropertyValue: name => (name === '--sb-dock' ? '1' : style.getPropertyValue(name)) };
  });
  try {
    const { state } = openBattle(() => {});
    const view = document.querySelector('.sb-scroller');
    const board = view.querySelector('.sb-board');
    const body = document.querySelector('.sb-side-body');
    let opened = 0;
    Object.defineProperties(view, {
      offsetWidth: { value: state.map.w * 30 },
      offsetHeight: { get: () => state.map.h * 30 - opened },
    });
    Object.defineProperty(body, 'offsetHeight', { get: () => (body.hidden ? 0 : opened) });
    act(() => resize());
    expect(board.style.width).toBe(`${state.map.w * 30}px`);
    expect(body.hidden).toBe(true);

    fireEvent.click(within(screen.getByRole('group', { name: /我軍部隊/ })).getByRole('button', { name: '關羽' }));
    expect(screen.getByText('點藍格移動・點自己原地行動')).toBeTruthy();
    expect(body.hidden).toBe(true);

    // Tapping his own tile stands him in place, and the orders open by themselves.
    const guanyu = findUnit(state, 'guanyu');
    fireEvent(board, new MouseEvent('pointerup', { bubbles: true, clientX: (guanyu.x + 0.5) * 30, clientY: (guanyu.y + 0.5) * 30 }));
    expect(body.hidden).toBe(false);
    expect(button('待命')).toBeTruthy();
    opened = 200;
    act(() => resize());
    expect(board.style.width).toBe(`${state.map.w * 30}px`);

    fireEvent.click(button(/收合/));
    expect(body.hidden).toBe(true);
    fireEvent.click(button(/指令/));
    expect(body.hidden).toBe(false);

    // Once the order is given, the panel folds back as the player left it.
    fireEvent.click(button('待命'));
    await waitFor(() => expect(body.hidden).toBe(true));
    expect(screen.getByRole('button', { name: '關羽（已行動）' })).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});

const tap = (x, y) => fireEvent(document.querySelector('.sb-board'), new MouseEvent('pointerup', { bubbles: true, clientX: (x + 0.5) * 56, clientY: (y + 0.5) * 56 }));
const spotOf = name => {
  const sprite = document.querySelector(`.sb-unit img[alt="${name}"]`).parentElement;
  return [Number(sprite.style.getPropertyValue('--x')), Number(sprite.style.getPropertyValue('--y'))];
};

it('walks to a foe tapped within reach and opens the forecast, still undoable before the order', async () => {
  const { state, save } = openBattle(state => {
    Object.assign(findUnit(state, 'guanyu'), { x: 8, y: 8 });
    Object.assign(findUnit(state, 'yt_soldier'), { x: 8, y: 5 });
  });
  const foe = findUnit(state, 'yt_soldier');
  fireEvent.click(button(/關羽/));
  tap(foe.x, foe.y);
  const forecast = await screen.findByRole('region', { name: '攻擊預測' });
  expect(forecast.textContent).toContain('黃巾兵');
  const [x, y] = spotOf('關羽');
  expect(Math.abs(x - foe.x) + Math.abs(y - foe.y)).toBe(1);
  expect(save).not.toHaveBeenCalled();
  // Back out all the way: he returns to where he stood.
  fireEvent.click(button('換目標'));
  fireEvent.click(button('返回'));
  fireEvent.click(button('重選位置'));
  expect(spotOf('關羽')).toEqual([8, 8]);
  expect(save).not.toHaveBeenCalled();
});

it('fast-forwards the enemy phase from the end-turn button and hands the turn back', async () => {
  openBattle(() => {});
  fireEvent.click(button('結束回合'));
  fireEvent.click(within(screen.getByText('結束回合？').parentElement).getByRole('button', { name: '結束回合' }));
  const rush = await screen.findByRole('button', { name: /快轉/ });
  expect(rush.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(rush);
  expect(screen.getByRole('button', { name: /快轉中/ }).getAttribute('aria-pressed')).toBe('true');
  // Lines spoken along the way still wait for a tap.
  await waitFor(() => {
    const modal = document.querySelector('.sb-modal');
    if (modal) fireEvent.click(modal);
    expect(screen.getByRole('button', { name: '結束回合' }).disabled).toBe(false);
  }, { timeout: 15000, interval: 50 });
  expect(screen.queryByRole('button', { name: /快轉/ })).toBeNull();
  expect(document.querySelector('.sb-hud-turn').textContent).toContain('第 2');
}, 20000);

it('warns when a unit whose retreat loses the battle stands where foes will strike next turn', () => {
  openBattle(state => {
    Object.assign(findUnit(state, 'liubei'), { x: 8, y: 8 });
    // A wounded rider is awake and will come for him.
    const rider = findUnit(state, 'yt_rider');
    Object.assign(rider, { x: 8, y: 6, hp: rider.hp - 1 });
  });
  fireEvent.click(button(/劉備/));
  fireEvent.click(button('原地行動'));
  const warning = document.querySelector('.sb-danger');
  expect(warning.classList.contains('is-vital')).toBe(true);
  expect(warning.textContent).toContain('劉備撤退就會敗北');
});

it('turns the turn counter red for the last three turns', () => {
  openBattle(state => { state.turn = DAXING.turnLimit - 3; });
  expect(document.querySelector('.sb-hud-turn').classList.contains('is-late')).toBe(false);
  cleanup();
  openBattle(state => { state.turn = DAXING.turnLimit - 2; });
  expect(document.querySelector('.sb-hud-turn').classList.contains('is-late')).toBe(true);
});

it('gives advice that fits how the battle was lost', () => {
  const lost = reason => ({ ...createBattle(DAXING, { seed: 7 }), outcome: 'defeat', reason });
  expect(defeatTip(lost('劉備撤退了'))).toMatch(/^劉備撤退就會敗北/);
  expect(defeatTip(lost('韓忠逃走了'))).toMatch(/^韓忠會朝發光的「退路」逃跑/);
  expect(defeatTip(lost(`超過 ${DAXING.turnLimit} 回合`))).toContain(`只有 ${DAXING.turnLimit} 回合`);
  expect(defeatTip(lost('村子被燒光了'))).toBeTruthy();
});

it('marks allies apart, only describes them when tapped, and gives them a phase of their own', async () => {
  const state = createBattle(GUANGZONG, { seed: 7 });
  state.fx = [];
  render(<Battle initial={state} profile={DEFAULT_PROFILE} settings={{ speed: 3, voice: false }} pool={[]} onSuspend={vi.fn()}/>);
  expect(document.querySelectorAll('.sb-unit.is-ally')).toHaveLength(4);
  expect(screen.getByRole('heading', { name: '友軍' })).toBeTruthy();
  fireEvent.click(button(/董卓/));
  expect(document.querySelector('.sb-card.is-ally')).toBeTruthy();
  expect(screen.getByText(/在「友軍行動」時由電腦指揮/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: '原地行動' })).toBeNull();
  fireEvent.click(button('部隊一覽'));
  fireEvent.click(button('結束回合'));
  fireEvent.click(within(screen.getByText('結束回合？').parentElement).getByRole('button', { name: '結束回合' }));
  expect(await screen.findByText('友軍行動')).toBeTruthy();
  expect(screen.getByRole('button', { name: /快轉/ })).toBeTruthy();
});

it('puts a moved troop back when another one is tapped on the map, keeping the legend strip in place', async () => {
  const { state, save } = openBattle(() => {});
  const zhangfei = findUnit(state, 'zhangfei'), liubei = findUnit(state, 'liubei');
  expect(moveRange(state, zhangfei).has(key(6, 7))).toBe(true);
  // The legend's strip is there before anything is picked, so picking never refits the map.
  expect(document.querySelector('.sb-map-legend.is-hint')).toBeTruthy();
  fireEvent.click(button(/張飛/));
  expect(document.querySelector('.sb-map-legend:not(.is-hint)')).toBeTruthy();
  tap(6, 7);
  await screen.findByRole('button', { name: '重選位置' });
  expect(spotOf('張飛')).toEqual([6, 7]);
  // Second thoughts: Liu Bei first. No backing out through the menus.
  tap(liubei.x, liubei.y);
  expect(spotOf('張飛')).toEqual([zhangfei.x, zhangfei.y]);
  expect(document.querySelector('.sb-card').textContent).toContain('劉備');
  expect(button('原地行動')).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});

it('sends a moved troop to another tile it could have reached, and takes the move back on a tap out of reach', async () => {
  const { state, save } = openBattle(() => {});
  const zhangfei = findUnit(state, 'zhangfei');
  fireEvent.click(button(/張飛/));
  tap(6, 7);
  await screen.findByRole('button', { name: '重選位置' });
  tap(7, 8);
  await waitFor(() => expect(spotOf('張飛')).toEqual([7, 8]));
  expect(await screen.findByRole('button', { name: '重選位置' })).toBeTruthy();
  tap(13, 0);
  expect(spotOf('張飛')).toEqual([zhangfei.x, zhangfei.y]);
  expect(button('原地行動')).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});
