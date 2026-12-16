import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import EssayStudio from './EssayStudio.jsx';
import { courses, topicsFor, parseFeedback, loadDraft, IDEA_LIMIT } from './essay.js';

const renderLevel = lv => render(<EssayStudio lv={lv} c={{}} Hdr={() => null} provider="openai"/>);
const field = name => screen.getByLabelText(name);
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const change = (name, value) => fireEvent.change(field(name), { target: { value } });
const response = {
  praise: '你寫出時間了。', next: '你會約在哪裡？', edits: [],
  organization: '邀請之後，補上集合地點。', detail: '用一句問句確認朋友是否方便。',
};
afterEach(() => vi.unstubAllGlobals());

it('offers a distinct, complete outline and narration example for every grade and genre, including free writing', () => {
  const custom = new Set();
  const examples = new Set();
  for (const level of Object.keys(courses)) {
    const topics = topicsFor(level);
    expect(new Set(topics.map(t => t.id)).size).toBe(4);
    custom.add(topics.find(t => t.id === 'custom').structure);
    for (const topic of topics) {
      expect(topic.steps).toHaveLength(3);
      for (const step of topic.steps) {
        for (const key of ['name', 'position', 'question', 'starter', 'check']) expect(step[key]).toBeTruthy();
        expect(step.words).toHaveLength(2);
        for (const [en, zh] of step.words) {
          expect(en).toMatch(/[a-z]/i);
          expect(zh).toMatch(/[一-龥]/);
        }
      }
      expect(topic.structure).toContain(courses[level].min + '–' + courses[level].max);
      expect(topic.example.advice).toBeTruthy();
      expect(topic.example.after).not.toBe(topic.example.before);
      examples.add(topic.example.after);
    }
  }
  expect(custom.size).toBe(3);
  expect(examples.size).toBe(12);
});

it('keeps the same notes when switching modes, separates topics, and clears a notes-only draft', () => {
  vi.stubGlobal('fetch', vi.fn());
  renderLevel('elementary');
  click('記下想法');
  change('畫出模樣的構思筆記', 'white paws');
  click('拍照辨識');
  click(/寫作指南/);
  expect(field('畫出模樣的構思筆記')).toHaveValue('white paws');
  expect(screen.queryByRole('button', { name: /加入句型/ })).toBeNull();
  click('收起指南，回到寫作區');
  expect(screen.getByRole('button', { name: /寫作指南/ })).toHaveAttribute('aria-expanded', 'false');
  click('鍵盤輸入');
  expect(field('英文作文草稿')).toHaveValue('');
  change('練習題目', 'park');
  click('記下想法');
  expect(field('和誰去的構思筆記')).toHaveValue('');
  change('練習題目', 'pet');
  expect(field('畫出模樣的構思筆記')).toHaveValue('white paws');
  click('清空');
  click('確認清空');
  expect(localStorage.getItem('eg_essay_elementary_pet')).toBeNull();
  expect(field('畫出模樣的構思筆記')).toHaveValue('');
  expect(fetch).not.toHaveBeenCalled();
});

it('sends the selected genre but never planning notes, then keeps both types of coaching on reload and restore', async () => {
  const stub = vi.fn(async () => Response.json({ text: JSON.stringify(response) }));
  vi.stubGlobal('fetch', stub);
  const initial = renderLevel('junior');
  change('練習題目', 'invite');
  click('記下想法');
  change('安排活動的構思筆記', 'not-for-provider');
  change('英文作文草稿', 'Can we meet on Saturday?');
  click('請 AI 給建議');
  expect(await screen.findByText(response.organization)).toBeVisible();
  expect(screen.getByText(response.detail)).toBeVisible();
  const request = JSON.parse(stub.mock.calls[0][1].body);
  expect(request.messages[0].content).toContain('國中');
  expect(request.messages[0].content).toContain('邀請信');
  expect(request.messages[0].content).toContain('請對方回覆');
  expect(stub.mock.calls[0][1].body).not.toContain('not-for-provider');
  initial.unmount();
  renderLevel('junior');
  expect(screen.getByText(response.detail)).toBeVisible();
  change('英文作文草稿', 'A second draft.');
  click('版本 (1)');
  fireEvent.click(screen.getByText(/目前這一稿|有回饋/).closest('summary'));
  click('還原這一稿');
  expect(field('安排活動的構思筆記')).toHaveValue('not-for-provider');
  expect(field('英文作文草稿')).toHaveValue('Can we meet on Saturday?');
  expect(screen.getByText(response.organization)).toBeVisible();
  expect(stub).toHaveBeenCalledTimes(1);
});

it('bounds saved notes and accepts a cached review from before the new coaching sections', () => {
  localStorage.setItem('test', JSON.stringify({ ideas: ['x'.repeat(500), 42, null, 'extra'] }));
  expect(loadDraft('test').ideas).toEqual(['x'.repeat(IDEA_LIMIT), '', '']);
  const prior = { praise: '很好', next: '再試試看', edits: [] };
  expect(parseFeedback({ ...prior, detail: [], organization: 12 }, 'I run.')).toEqual(prior);
});

it('keeps the current prompt and note across input modes without changing the manuscript', () => {
  vi.stubGlobal('fetch', vi.fn());
  renderLevel('elementary');
  click('記下想法');
  change('畫出模樣的構思筆記', '灰色的毛');
  click('看提示 2 畫出模樣');
  expect(screen.getByText(/我的想法.*灰色的毛/)).toBeVisible();
  click('拍照辨識');
  expect(screen.getByText('soft fur')).toBeVisible();
  expect(screen.queryByRole('button', { name: /加入詞語/ })).toBeNull();
  click('鍵盤輸入');
  expect(field('英文作文草稿')).toHaveValue('');
  expect(screen.getByRole('button', { name: '看提示 2 畫出模樣' })).toHaveAttribute('aria-expanded', 'true');
  change('練習題目', 'lunch');
  expect(screen.queryByText('soft fur')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

it('inserts at the caret, keeps punctuation attached, and only offers undo for the last unedited insertion', () => {
  renderLevel('elementary');
  click('加入句型 I want a');
  expect(screen.getByRole('button', { name: '看提示 1 介紹寵物' })).toHaveAttribute('aria-expanded', 'true');
  click('加入詞語 rabbit 兔子');
  expect(field('英文作文草稿')).toHaveValue('I want a rabbit');
  change('英文作文草稿', 'I want a.');
  const draft = field('英文作文草稿');
  draft.setSelectionRange(8, 8);
  click('加入詞語 rabbit 兔子');
  expect(draft).toHaveValue('I want a rabbit.');
  click('復原剛才的插入');
  expect(draft).toHaveValue('I want a.');
  draft.setSelectionRange(8, 8);
  click('加入詞語 puppy 小狗');
  change('英文作文草稿', 'I want a little puppy.');
  expect(screen.queryByText('復原剛才的插入')).toBeNull();
  draft.setSelectionRange(12, 12);
  click('加入詞語 rabbit 兔子');
  expect(draft).toHaveValue('I want a little rabbit puppy.');
});

it('keeps self-checks on reload and when editing ideas, resets on revisions and allows jumping to a relevant step', async () => {
  const first = renderLevel('senior');
  change('英文作文草稿', 'I want to limit phone use in class.');
  fireEvent.click(screen.getByText('寫完讀一遍'));
  const [intro, example, closing] = screen.getAllByRole('checkbox');
  fireEvent.click(intro); fireEvent.click(example); fireEvent.click(closing);
  expect(screen.getByText(/三項都檢查過了/)).toBeVisible();
  click('記下想法');
  change('用例子論證的構思筆記', 'classroom');
  first.unmount();
  renderLevel('senior');
  expect(screen.getByText(/已自評 3/)).toBeVisible();
  fireEvent.click(screen.getByText('寫完讀一遍'));
  click('回看提示 用例子論證');
  expect(screen.getByText(/我的想法.*classroom/)).toBeVisible();
  change('英文作文草稿', 'Students can use phones to look up words.');
  expect(screen.getByText('內容自評 0 / 3')).toBeVisible();
  expect(loadDraft('eg_essay_senior_phone').checks).toEqual([]);
  click('清空'); click('確認清空');
  expect(screen.queryByText('寫完讀一遍')).toBeNull();
  expect(screen.queryByText('alerts can disrupt a debate')).toBeNull();
});

it('only restores valid self-check indices for a nonempty draft', () => {
  localStorage.setItem('test', JSON.stringify({ text: 'We tried.', checks: [2, 7, 2, '0', -1, 1] }));
  expect(loadDraft('test').checks).toEqual([1, 2]);
  localStorage.setItem('test', JSON.stringify({ text: '', checks: [1, 2] }));
  expect(loadDraft('test').checks).toEqual([]);
});
