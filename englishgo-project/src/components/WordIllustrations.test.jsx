import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import WordIllustrations, { WordIllustrationGallery, primeWordIllustrations, useWordIllustrationState } from './WordIllustrations.jsx';
import { getLocalWordIllustrations, loadWordIllustrationBatch, loadWordIllustrations, normalizeWordIllustrations } from '../data/wordIllustrations.js';
import { renderHook } from '@testing-library/react';

describe('vocabulary illustrations', () => {
  it('plays three cycles after load, restores the poster, and does not autoplay again before refresh', () => {
    vi.useFakeTimers();
    const item = { ...getLocalWordIllustrations('elementary', 'apple')[0], animation_url: '/images/vocabulary/test/three-cycles.gif', animation_duration_ms: 100 };
    let view = render(<WordIllustrationGallery word="apple" items={[item]}/>);
    try {
      act(() => vi.advanceTimersByTime(1000));
      expect(screen.getByRole('img')).toHaveAttribute('data-media-kind', 'animation');
      fireEvent.load(screen.getByRole('img'));
      act(() => vi.advanceTimersByTime(299));
      expect(screen.getByRole('img')).toHaveAttribute('data-media-kind', 'animation');
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByRole('img')).toHaveAttribute('src', item.image_url);
      view.unmount();
      view = render(<WordIllustrationGallery word="apple" items={[item]}/>);
      expect(screen.getByRole('img')).toHaveAttribute('src', item.image_url);
      fireEvent.click(screen.getByRole('button', { name: '播放 apple 動畫' }));
      expect(screen.getByRole('img')).toHaveAttribute('data-media-kind', 'animation');
      expect(screen.getByRole('img').getAttribute('src')).toContain('play=');
      fireEvent.load(screen.getByRole('img'));
      act(() => vi.advanceTimersByTime(300));
      expect(screen.getByRole('img')).toHaveAttribute('src', item.image_url);
    } finally { view.unmount(); vi.useRealTimers(); }
  });
  it('cancels the playback timer when paused or unmounted', () => {
    vi.useFakeTimers();
    const item = { ...getLocalWordIllustrations('elementary', 'apple')[0], animation_url: '/images/vocabulary/test/timer-cleanup.gif', animation_duration_ms: 100 };
    const view = render(<WordIllustrationGallery word="apple" items={[item]}/>);
    try {
      fireEvent.load(screen.getByRole('img'));
      fireEvent.click(screen.getByRole('button', { name: '暫停 apple 動畫' }));
      expect(vi.getTimerCount()).toBe(0);
      fireEvent.click(screen.getByRole('button', { name: '播放 apple 動畫' }));
      fireEvent.load(screen.getByRole('img'));
      view.unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally { view.unmount(); vi.useRealTimers(); }
  });
  it('plays a local animation, pauses to its poster, and falls back if the GIF fails', () => {
    const item = { ...getLocalWordIllustrations('elementary', 'apple')[0], animation_url: '/images/vocabulary/test/apple.gif' };
    render(<WordIllustrationGallery word="apple" items={[item]}/>);
    expect(screen.getByRole('img')).toHaveAttribute('src', item.animation_url);
    fireEvent.click(screen.getByRole('button', { name: '暫停 apple 動畫' }));
    expect(screen.getByRole('img')).toHaveAttribute('src', item.image_url);
    fireEvent.click(screen.getByRole('button', { name: '播放 apple 動畫' }));
    expect(screen.getByRole('img')).toHaveAttribute('src', expect.stringContaining(item.animation_url));
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('img')).toHaveAttribute('src', item.image_url);
    expect(screen.getByRole('status')).toHaveTextContent('目前顯示原圖');
    expect(screen.queryByRole('button', { name: /動畫/ })).not.toBeInTheDocument();
    expect(screen.getByText(item.example)).toBeInTheDocument();
  });
  it('starts with the original image when the device requests reduced motion', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
    try {
      const item = { ...getLocalWordIllustrations('elementary', 'apple')[0], animation_url: '/images/vocabulary/test/apple.gif' };
      render(<WordIllustrationGallery word="apple" items={[item]}/>);
      expect(screen.getByRole('img')).toHaveAttribute('src', item.image_url);
      fireEvent.click(screen.getByRole('button', { name: '播放 apple 動畫' }));
      expect(screen.getByRole('img')).toHaveAttribute('src', expect.stringContaining(item.animation_url));
    } finally { vi.unstubAllGlobals(); }
  });
  it('does not retry a local image path that is absent from the bundled catalog', () => {
    const apple=getLocalWordIllustrations('elementary','apple')[0];
    const [item]=normalizeWordIllustrations([{...apple,local_path:'/images/vocabulary/elementary/missing.webp'}],'elementary','apple');
    expect(item.local_path).toBe('');
  });
  it('returns to the first scene when refreshed cloud results contain fewer pictures', () => {
    const base=getLocalWordIllustrations('elementary','under');
    const items=[...base,{...base[0],id:'third-scene'}];
    const view=render(<WordIllustrationGallery word="under" items={items}/>);
    fireEvent.click(screen.getByRole('button',{name:'下一張插畫'}));
    fireEvent.click(screen.getByRole('button',{name:'下一張插畫'}));
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    view.rerender(<WordIllustrationGallery word="under" items={base}/>);
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'上一張插畫'})).toBeDisabled();
  });
  it('shows the two under situations, readable captions, navigation, and speech', () => {
    const speak = vi.fn();
    render(<WordIllustrations level="elementary" word="under" speak={speak}/>);
    expect(screen.getAllByRole('img')).toHaveLength(2);
    expect(screen.getByText('貓在桌子下面。')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '下一張插畫' }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '下一張插畫' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '朗讀插畫例句：The bag is under the chair.' }));
    expect(speak).toHaveBeenCalledWith('The bag is under the chair.');
  });
  it('retains local pictures on a database outage and ignores a late response for another word', async () => {
    let resolve;
    const fetchIllustrations = vi.fn(() => new Promise(r => { resolve = r; }));
    const view = render(<WordIllustrations level="elementary" word="under" fetchIllustrations={fetchIllustrations}/>);
    await waitFor(() => expect(fetchIllustrations).toHaveBeenCalled());
    view.rerender(<WordIllustrations level="elementary" word="apple" fetchIllustrations={async () => { throw Error('offline'); }}/>);
    resolve(getLocalWordIllustrations('elementary', 'under'));
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(1));
    expect(screen.getByRole('img')).toHaveAttribute('alt', '一顆帶有綠葉的紅蘋果。');
    const client = { from: () => { throw Error('offline'); } };
    expect(await loadWordIllustrations(client, 'elementary', 'apple')).toHaveLength(1);
  });
  it('loads published cloud illustrations for junior cards', async () => {
    const item = {
      id: 'junior-account-01-v1', level: 'junior', word: 'account', sort_order: 1,
      image_url: 'https://example.com/account.webp', local_path: '',
      alt_zh: '國中單字「account」插圖。',
      example: 'I have an account.', example_zh: '我有一個帳戶。',
    };
    const fetchIllustrations = vi.fn().mockResolvedValue([item]);
    render(<WordIllustrations level="junior" word="account" fetchIllustrations={fetchIllustrations}/>);
    await waitFor(() => expect(fetchIllustrations).toHaveBeenCalledWith('junior', 'account'));
    expect(await screen.findByRole('img')).toHaveAttribute('src', item.image_url);
  });
  it('loads published cloud illustrations for senior cards', async () => {
    const item = {
      id: 'senior-account-01-v1', level: 'senior', word: 'account', sort_order: 1,
      image_url: 'https://example.com/account.webp', local_path: '',
      alt_zh: '高中單字「account」插圖。',
      example: 'I have an account.', example_zh: '我有一個帳戶。',
    };
    const fetchIllustrations = vi.fn().mockResolvedValue([item]);
    render(<WordIllustrations level="senior" word="account" fetchIllustrations={fetchIllustrations}/>);
    await waitFor(() => expect(fetchIllustrations).toHaveBeenCalledWith('senior', 'account'));
    expect(await screen.findByRole('img')).toHaveAttribute('src', item.image_url);
  });
  it('falls back from a failed cloud image to the bundled illustration, then to its explanation', async () => {
    const item = { ...getLocalWordIllustrations('elementary', 'apple')[0], image_url: 'https://example.com/apple.webp',local_path:'/images/vocabulary/elementary/bundled-apple.webp' };
    render(<WordIllustrationGallery word="apple" items={[item]}/>);
    expect(screen.getByRole('img')).toHaveAttribute('src', item.image_url);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('img')).toHaveAttribute('src', item.local_path);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('一顆帶有綠葉的紅蘋果。');
  });
  it('shows a prefetched round picture on the first render and reports a running lookup as pending', async () => {
    const cloud = word => ({ id: `elementary-${word}-cloud`, level: 'elementary', word, sort_order: 1, image_url: `https://example.com/${word}.webp`, local_path: '', alt_zh: `${word} 插圖`, example: `I see the ${word}.`, example_zh: `我看到${word}。` });
    let finish;
    const fetchIllustrations = vi.fn(() => new Promise(resolve => { finish = resolve; }));
    fetchIllustrations.batch = vi.fn(async (level, words) => Object.fromEntries(words.map(word => [word, word === 'nothing' ? [] : [cloud(word)]])));
    await primeWordIllustrations('elementary', ['Fruit', 'beach', 'nothing'], fetchIllustrations);
    expect(fetchIllustrations.batch).toHaveBeenCalledWith('elementary', ['fruit', 'beach', 'nothing']);
    const primed = renderHook(() => useWordIllustrationState('elementary', 'fruit', fetchIllustrations));
    expect(primed.result.current).toEqual({ items: [expect.objectContaining({ image_url: 'https://example.com/fruit.webp' })], pending: false });
    expect(renderHook(() => useWordIllustrationState('elementary', 'nothing', fetchIllustrations)).result.current).toEqual({ items: [], pending: false });
    await primeWordIllustrations('elementary', ['fruit'], fetchIllustrations);
    expect(fetchIllustrations.batch).toHaveBeenCalledTimes(1);
    expect(fetchIllustrations).not.toHaveBeenCalled();
    const lookup = renderHook(() => useWordIllustrationState('elementary', 'river', fetchIllustrations));
    expect(lookup.result.current.pending).toBe(true);
    await waitFor(() => expect(fetchIllustrations).toHaveBeenCalledWith('elementary', 'river'));
    await act(async () => finish([cloud('river')]));
    expect(lookup.result.current).toEqual({ items: [expect.objectContaining({ image_url: 'https://example.com/river.webp' })], pending: false });
    const offlineFetch = async () => { throw Error('offline'); };
    const offline = renderHook(() => useWordIllustrationState('elementary', 'apple', offlineFetch));
    await waitFor(() => expect(offline.result.current.pending).toBe(false));
    expect(offline.result.current.items).toEqual(getLocalWordIllustrations('elementary', 'apple'));
  });
  it('looks up a round of cloud pictures in one request and keeps bundled art when the cloud has none', async () => {
    const calls = [];
    const query = { select: () => query, eq: (...args) => { calls.push(['eq', ...args]); return query; }, in: (...args) => { calls.push(['in', ...args]); return query; },
      order: async () => ({ data: [{ id: 'fruit-cloud', level: 'elementary', word: 'fruit', sort_order: 1, image_url: 'https://example.com/fruit.webp', alt_zh: '水果', example: 'Eat more fruit.', example_zh: '多吃水果。' }], error: null }) };
    const rows = await loadWordIllustrationBatch({ from: () => query }, 'elementary', ['Fruit', 'apple', 'fruit']);
    expect(calls).toEqual([['eq', 'level', 'elementary'], ['in', 'word', ['fruit', 'apple']]]);
    expect(rows.fruit[0].image_url).toBe('https://example.com/fruit.webp');
    expect(rows.apple).toEqual(getLocalWordIllustrations('elementary', 'apple'));
    expect(await loadWordIllustrationBatch(null, 'elementary', ['apple'])).toEqual({ apple: getLocalWordIllustrations('elementary', 'apple') });
  });
  it('does not use elementary meanings for junior cards or invent pictures for uncovered words', () => {
    const { container } = render(<WordIllustrations level="junior" word="apple"/>);
    expect(container).toBeEmptyDOMElement();
    expect(getLocalWordIllustrations('elementary', 'unknown')).toEqual([]);
  });
});
