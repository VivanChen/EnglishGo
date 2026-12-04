import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DAXING } from '../data/scenarios.js';
import { createBattle, findUnit } from '../engine/battle.js';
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
