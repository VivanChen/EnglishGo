import { afterEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import EssayStudio from './EssayStudio.jsx';
import { ReadAloud } from './EssayListening.jsx';
import { courses, readingParts } from './essay.js';
import { banks, recommendBank } from './topicVocabulary.js';

const button = name => screen.getByRole('button', { name });
const click = name => fireEvent.click(button(name));
const edit = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const editor = () => screen.getByLabelText('英文作文草稿');
function setup() {
  const handle = { cancel: vi.fn(), pause: vi.fn(() => true), resume: vi.fn(() => true) };
  const read = vi.fn((lines, opts) => {
    opts.onSentence(0, lines[0]);
    return handle;
  });
  vi.stubGlobal('fetch', vi.fn());
  const { unmount } = render(<EssayStudio lv="elementary" c={{}} Hdr={() => null} provider="openai" readEssay={read}/>);
  return { read, handle, unmount };
}
afterEach(() => vi.unstubAllGlobals());

it('preserves abbreviations, decimals, newlines, quoted sentences and unfinished text while bounding each utterance', () => {
  expect(readingParts('Dr. Lee ran 1.5 miles. “Really?”\nA second line\nAnd more'))
    .toEqual(['Dr. Lee ran 1.5 miles.', '“Really?”', 'A second line', 'And more']);
  const long = 'Some words to practice '.repeat(124).trim();
  const lines = readingParts(long);
  expect(lines.every(part => part.length > 0 && part.length <= 180)).toBe(true);
  expect(lines.join(' ')).toBe(long);
  expect(readingParts('  ')).toEqual([]);
});

it('only reads on demand, follows progress, pauses, resumes and cancels a stale draft when edited', () => {
  const { read, handle } = setup();
  expect(button('朗讀文章')).toBeDisabled();
  edit('英文作文草稿', 'Hello! I like cats.');
  expect(read).not.toHaveBeenCalled();
  click('朗讀文章');
  const [lines, opts] = read.mock.calls[0];
  expect(lines).toEqual(['Hello!', 'I like cats.']);
  click('暫停朗讀');
  expect(handle.pause).toHaveBeenCalledOnce();
  click('繼續朗讀');
  expect(handle.resume).toHaveBeenCalledOnce();
  act(() => opts.onSentence(1, lines[1]));
  expect(screen.getByText(/朗讀中.*2 \/ 2/)).toBeVisible();
  edit('英文作文草稿', 'A new sentence.');
  expect(handle.cancel).toHaveBeenCalledOnce();
  act(() => opts.onSentence(0, lines[0]));
  expect(button('朗讀文章')).toBeEnabled();
  click('朗讀文章'); click('停止朗讀');
  expect(handle.cancel).toHaveBeenCalledTimes(2);
  expect(fetch).not.toHaveBeenCalled();
});

it('stops on navigation and recovers from browser speech errors', () => {
  const { read, handle } = setup();
  edit('英文作文草稿', 'I am ready.');
  click('朗讀文章');
  act(() => read.mock.calls[0][1].onerror());
  expect(screen.getByRole('alert')).toHaveTextContent('無法朗讀');
  click('朗讀文章');
  expect(screen.queryByText(/無法朗讀/)).toBeNull();
  click('拍照辨識');
  expect(handle.cancel).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});

it('supports previewing a transcript and handles missing device voices', () => {
  render(<ReadAloud text="We can play." label="朗讀辨識文字"/>);
  click('朗讀辨識文字');
  expect(screen.getByRole('alert')).toHaveTextContent('英文語音');
});

it('selects an offline bank for all prompts and recognizes Chinese and English custom titles', () => {
  for (const [level, course] of Object.entries(courses)) {
    for (const { id } of course.topics) {
      expect(banks[recommendBank(level, id, '')].words).toHaveLength(8);
    }
  }
  for (const { words } of Object.values(banks)) {
    expect(new Set(words.map(item => item[0])).size).toBe(8);
    for (const [word, zh, phrase] of words) {
      expect(word).toBeTruthy(); expect(zh).toBeTruthy(); expect(phrase).toBeTruthy();
    }
  }
  expect(recommendBank('junior', 'custom', '我的暑假旅行')).toBe('travel');
  expect(recommendBank('senior', 'custom', 'Smartphones at School')).toBe('phone');
  expect(recommendBank('elementary', 'custom', 'My best friend')).toBe('family');
  expect(recommendBank('junior', 'custom', 'Something different')).toBe('junior');
});

it('separates listening from inserting a word, switches themes and offers a read-only list with photos', () => {
  const { read, handle } = setup();
  click('題目單字');
  expect(screen.getByLabelText('單字主題')).toHaveValue('pet');
  click('聽發音 fluffy');
  expect(read.mock.calls[0][0]).toEqual(['fluffy']);
  expect(editor()).toHaveValue('');
  click('停止發音 fluffy');
  expect(handle.cancel).toHaveBeenCalledOnce();
  click('加入單字 fluffy 毛茸茸的');
  expect(editor()).toHaveValue('fluffy');
  click('復原剛才的插入');
  expect(editor()).toHaveValue('');
  edit('練習題目', 'custom');
  edit('自訂作文題目', 'My favorite sport');
  click('題目單字');
  expect(screen.getByLabelText('單字主題')).toHaveValue('sports');
  edit('單字主題', 'lunch');
  expect(screen.getByText('a bowl of noodles')).toBeVisible();
  edit('自訂作文題目', '我的暑假旅行');
  expect(screen.getByLabelText('單字主題')).toHaveValue('travel');
  edit('單字主題', 'family');
  click('拍照辨識');
  click('題目單字');
  expect(screen.getByLabelText('單字主題')).toHaveValue('family');
  expect(button('聽發音 kind')).toBeVisible();
  expect(screen.queryByRole('button', { name: /加入單字/ })).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
