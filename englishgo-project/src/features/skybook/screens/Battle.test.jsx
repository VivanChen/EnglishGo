import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DAXING } from '../data/scenarios.js';
import { attackUnit, createBattle, findUnit } from '../engine/battle.js';
import Battle from './Battle.jsx';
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

it('plays both sides of an exchange and saves the same damage when the player skips the cut-ins', async () => {
  const { state, save } = openBattle(state => {
    Object.assign(findUnit(state, 'guanyu'), { x: 8, y: 8 });
    // Sturdy enough to live through a Green Dragon critical and answer it.
    const rider = findUnit(state, 'yt_rider');
    Object.assign(rider, { x: 8, y: 7, hp: 120, stats: { ...rider.stats, maxHp: 120 } });
  });
  const ally = findUnit(state, 'guanyu'), foe = findUnit(state, 'yt_rider');
  const expected = attackUnit(state, ally.uid, foe.uid);
  fireEvent.click(button(/關羽/));
  fireEvent.click(button('原地攻擊'));
  fireEvent.click(button(/選擇目標/));
  fireEvent.click(button(/黃巾騎兵/));
  fireEvent.click(button('攻擊'));
  for (const name of ['攻擊特寫', '反擊特寫']) {
    const scene = await screen.findByRole('dialog', { name });
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(within(scene).getByRole('button', { name: '略過特寫' }));
  }
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][0].units).toEqual(expected.units);
});

it('locks an attack forecast without spending the turn and leaves the archer’s adjacent tiles out of its high-ground range', () => {
  const { save } = openBattle(state => {
    Object.assign(findUnit(state, 'militia_archer'), { x: 2, y: 5 });
    Object.assign(findUnit(state, 'yt_soldier'), { x: 6, y: 5 });
  });
  fireEvent.click(button(/鄉勇弓手/));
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
