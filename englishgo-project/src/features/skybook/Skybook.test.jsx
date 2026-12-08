import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Skybook, { battleFor } from './Skybook.jsx';
import { GUANGZONG, ZHUO } from './data/scenarios.js';
import { createBattle, findUnit } from './engine/battle.js';

afterEach(() => { cleanup(); localStorage.removeItem('eg_skybook_save'); });

it('sends the full Chinese line to the configured speech provider and replays it without advancing the story', async () => {
  localStorage.setItem('eg_skybook_save', JSON.stringify({ step: 2, settings: { music: false, narration: true, sfx: false } }));
  const speak = vi.fn(), stopSpeech = vi.fn();
  render(<Skybook deps={{ speak, stopSpeech }}/>);
  fireEvent.click(screen.getByRole('button', { name: /繼續征途/ }));
  await waitFor(() => expect(speak).toHaveBeenCalled());
  const [line, lang, rate, options] = speak.mock.calls[0];
  expect(lang).toBe('zh-TW');
  expect(rate).toBe(1);
  expect(options.apiTts).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: '朗讀中文' }));
  expect(speak.mock.lastCall[0]).toBe(line);
  fireEvent.click(screen.getByRole('button', { name: /跳過劇情/ }));
  await waitFor(() => expect(speak.mock.lastCall[0]).toContain('三題全對'));
  expect(stopSpeech).toHaveBeenCalled();
});

it('recalculates legacy suspended stats for both armies and keeps the position and resources', () => {
  const suspended = createBattle(ZHUO, { difficulty: 'hard', seed: 10 });
  const guanyu = findUnit(suspended, 'guanyu');
  const raider = findUnit(suspended, 'leihu');
  const expectedPlayer = guanyu.stats, expectedEnemy = raider.stats;
  guanyu.stats = { ...guanyu.stats, atk: 28, def: 15 };
  raider.stats = { ...raider.stats, atk: 22, def: 16 };
  Object.assign(guanyu, { hp: 9, exp: 73, equip: 'mirror', acted: true, x: 7, y: 6 });
  findUnit(suspended, 'hero').sp = 2;
  const resumed = battleFor({ suspended }, 'zhuo');
  expect(findUnit(resumed, 'guanyu')).toEqual({ ...guanyu, stats: expectedPlayer });
  expect(findUnit(resumed, 'leihu').stats).toEqual(expectedEnemy);
  expect(findUnit(resumed, 'hero').sp).toBe(2);
  expect(battleFor({ suspended: resumed }, 'zhuo')).toEqual(resumed);
  expect(guanyu.stats.atk).toBe(28);
});

it('marks every battle’s treasure on easy, and hands an older save’s guests over to the computer', () => {
  const save = { difficulty: 'easy', roster: {}, items: {}, treasures: [], briefing: {} };
  expect(battleFor(save, 'daxing', { resume: false }).marks.treasure).toBe(true);
  expect(battleFor({ ...save, difficulty: 'normal' }, 'daxing', { resume: false }).marks.treasure).toBeFalsy();
  const suspended = createBattle(GUANGZONG, { seed: 4 });
  for (const unit of suspended.units.filter(other => other.side === 'player')) { delete unit.ally; unit.ai = null; }
  const resumed = battleFor({ suspended }, 'guangzong');
  expect(findUnit(resumed, 'dongzhuo')).toMatchObject({ ally: true, ai: { type: 'charge' } });
  expect(findUnit(resumed, 'liubei').ally).toBeUndefined();
});
