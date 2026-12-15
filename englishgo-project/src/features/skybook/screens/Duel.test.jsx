import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Duel from './Duel.jsx';
import { DEFAULT_PROFILE } from './common.jsx';

const POOL = [
  { w: 'apple', m: '蘋果' }, { w: 'river', m: '河' }, { w: 'horse', m: '馬' },
  { w: 'sword', m: '劍' }, { w: 'bridge', m: '橋' }, { w: 'arrow', m: '箭' },
];

let hidden = false;
Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });

afterEach(() => { cleanup(); vi.useRealTimers(); hidden = false; });

it('stops the duel clock while the game is out of sight', () => {
  vi.useFakeTimers();
  render(<Duel hero={{ id: 'guanyu', uid: 'a' }} foe={{ id: 'leihu', uid: 'b' }} profile={DEFAULT_PROFILE} pool={POOL}
    holder={{ current: { rng: 7 } }} recent={{ current: [] }} difficulty="normal" onDone={vi.fn()}/>);
  act(() => { vi.advanceTimersByTime(4000); });
  // Away for far longer than the ten seconds a question gets.
  hidden = true;
  act(() => { vi.advanceTimersByTime(60000); });
  hidden = false;
  act(() => { vi.advanceTimersByTime(4000); });
  expect(screen.queryByText('太慢了！')).toBeNull();
  expect(document.querySelectorAll('.sb-duel-fighter.is-hero .is-on')).toHaveLength(3);
  expect(screen.getByText('第 1 合')).toBeTruthy();
  // The six seconds that were left still run out in sight.
  act(() => { vi.advanceTimersByTime(2500); });
  expect(screen.getByText('太慢了！')).toBeTruthy();
});
