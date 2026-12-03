import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WordClash, { matchConfig } from './WordClash.jsx';
import { INTRO_MS, ROUND_END_MS } from './engine/battle.js';

const words = [
  ['apple', '蘋果'], ['happy', '開心的'], ['school', '學校'], ['water', '水'], ['friend', '朋友'], ['book', '書'],
  ['river', '河流'], ['cloud', '雲'], ['green', '綠色的'], ['often', '常常'], ['never', '從不'], ['always', '總是'],
].map(([w, m]) => ({ w, m, p: 'n.' }));
const meaningOf = word => words.find(item => item.w === word).m;
const META_KEY = 'eg_word_clash_meta';

function setup(settings = {}) {
  localStorage.setItem(META_KEY, JSON.stringify({ settings: { direction: 'en', rounds: 1, time: 45, sfx: false, voice: true, ...settings } }));
  const props = {
    onBack: vi.fn(), onXp: vi.fn(), trackWeak: vi.fn(),
    deps: { V: { elementary: words }, speak: vi.fn(), stopSpeech: vi.fn(), loadExtraWords: vi.fn(async () => ({})), fetchCloudVocab: vi.fn(async () => []) },
  };
  render(<WordClash lv="elementary" {...props}/>);
  return props;
}
// Step the clock in slices so React renders (and runs effects) between ticks,
// the way a browser would.
const advance = ms => { for (let t = 0; t < ms; t += 250) act(() => { vi.advanceTimersByTime(Math.min(250, ms - t)); }); };
const promptOf = panel => panel.querySelector('.wc-prompt strong').textContent;

describe('Word Clash', () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); localStorage.clear(); });

  it('picks fighters against the computer and hits it with a right answer', async () => {
    const props = setup();
    expect(screen.getByRole('heading', { name: '單字對決' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /挑戰電腦/ }));
    const mine = screen.getByRole('radiogroup', { name: '你的角色' });
    expect(within(mine).getAllByRole('radio')).toHaveLength(6);
    expect(within(screen.getByRole('radiogroup', { name: '電腦的角色' })).getAllByRole('radio')).toHaveLength(7);
    fireEvent.click(within(mine).getByRole('radio', { name: /Volt/ }));
    expect(screen.getAllByText(/超充電/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('radio', { name: /Rookie/ }));
    fireEvent.click(screen.getByRole('button', { name: '開戰！' }));

    expect(screen.getByRole('status')).toHaveTextContent('ROUND 1');
    advance(INTRO_MS + 100);
    const panel = screen.getByRole('region', { name: '你的答題區' });
    const word = promptOf(panel);
    fireEvent.click(within(panel).getByRole('button', { name: new RegExp(meaningOf(word)) }));
    // The rival is random, so compare with its own full health.
    const cpuHp = screen.getByRole('meter', { name: '電腦的血量' });
    expect(Number(cpuHp.getAttribute('aria-valuenow'))).toBeLessThan(Number(cpuHp.getAttribute('aria-valuemax')));
    expect(props.deps.speak).toHaveBeenCalledWith(word, 'en-US', 0.9);
    // The computer's own panel can't be tapped.
    expect(within(screen.getByRole('region', { name: '電腦的答題區' })).getAllByRole('button').every(button => button.disabled)).toBe(true);
    expect(JSON.parse(localStorage.getItem(META_KEY)).last).toMatchObject({ p1: 'volt', cpuLevel: 'easy' });
  });

  it('plays two players on one keyboard and pauses with Escape', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /雙人對戰/ }));
    expect(within(screen.getByRole('radiogroup', { name: '玩家二的角色' })).getAllByRole('radio')).toHaveLength(6);
    fireEvent.click(within(screen.getByRole('radiogroup', { name: '玩家二的角色' })).getByRole('radio', { name: /Grove/ }));
    fireEvent.click(screen.getByRole('button', { name: '開戰！' }));
    advance(INTRO_MS + 100);
    const panel = screen.getByRole('region', { name: '玩家二的答題區' });
    const options = within(panel).getAllByRole('button').filter(button => button.classList.contains('wc-option'));
    const index = options.findIndex(button => button.textContent.includes(meaningOf(promptOf(panel))));
    fireEvent.keyDown(window, { key: ['j', 'k', 'l', ';'][index] });
    const p1Hp = screen.getByRole('meter', { name: '玩家一的血量' });
    expect(Number(p1Hp.getAttribute('aria-valuenow'))).toBeLessThan(Number(p1Hp.getAttribute('aria-valuemax')));
    expect(options[index]).toHaveClass('is-right');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: '暫停中' })).toBeInTheDocument();
    const clock = screen.getByRole('timer');
    const before = clock.textContent;
    advance(5000);
    expect(screen.getByRole('timer').textContent).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: '繼續對戰' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the result with the words to review when the clock runs out', () => {
    const props = setup();
    fireEvent.click(screen.getByRole('button', { name: /挑戰電腦/ }));
    fireEvent.click(screen.getByRole('button', { name: '開戰！' }));
    advance(INTRO_MS + 100);
    const panel = screen.getByRole('region', { name: '你的答題區' });
    const missed = promptOf(panel);
    const wrongButton = within(panel).getAllByRole('button').find(button => button.classList.contains('wc-option') && !button.textContent.includes(meaningOf(missed)));
    fireEvent.click(wrongButton);
    expect(screen.getByRole('region', { name: '你的答題區' }).querySelector('.is-right')).toHaveTextContent(meaningOf(missed));
    advance(45000 + ROUND_END_MS + 1000);
    expect(screen.getByRole('heading', { level: 2, name: /你贏了|電腦獲勝|平手/ })).toBeInTheDocument();
    expect(screen.getByText('答錯的單字（點喇叭聽發音）')).toBeInTheDocument();
    expect(props.trackWeak).toHaveBeenCalledWith(missed, 1);
    expect(props.onXp).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem(META_KEY)).matches).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: '再戰一場' }));
    expect(screen.getByRole('status')).toHaveTextContent('ROUND 1');
  });

  it('picks a different random rival for the computer', () => {
    for (let i = 0; i < 20; i++) {
      const config = matchConfig({ mode: '1p', p1: 'blaze', p2: 'random', cpuLevel: 'hard', settings: { rounds: 3, time: 60, direction: 'mix' } });
      expect(config.fighters[0]).toBe('blaze');
      expect(config.fighters[1]).not.toBe('blaze');
      expect(config).toMatchObject({ rounds: 3, roundTime: 60000, cpuLevel: 'hard' });
    }
  });
});
