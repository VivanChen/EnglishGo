import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EssayStudio from './EssayStudio.jsx';
import { courses, writingStats, parseFeedback, loadDraft } from './essay.js';
import { findQuotes, keepVersion, revisionPlan, VERSION_LIMIT, MAX_LENGTH } from './revisions.js';

const text = 'She have two cats. They is happy.';
const title = 'A Small Victory';
const edits = [
  { before: 'She have', after: 'She has', why: '主詞是 She。' },
  { before: 'They is', after: 'They are', why: '主詞是複數。' },
];
const review = { title, source: text, praise: '善用細節。', next: '接著發生什麼事？', edits, provider: 'openai' };
const key = 'eg_essay_junior_challenge';
const renderDesk = () => render(<EssayStudio lv="junior" c={{}} provider="openai" Hdr={() => null}/>);
const editor = () => screen.getByLabelText('英文作文草稿');
const write = value => fireEvent.change(editor(), { target: { value } });
const click = (name, root = screen) => fireEvent.click(root.getByRole('button', { name }));
const cards = () => screen.getAllByRole('article').map(card => within(card));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('safe local revisions', () => {
  it('can locate short quotes without matching parts of other words', () => {
    expect(findQuotes('the she he here', 'he')).toEqual([8]);
    expect(findQuotes('I run. I run.', 'I run')).toEqual([0, 7]);
    expect(parseFeedback({ ...review, edits: [edits[0], edits[0], { ...edits[1], after: 'a'.repeat(201) }] }, text).edits).toEqual([edits[0]]);
  });
  it('uses current offsets, handles edits out of order and never replaces the wrong occurrence', () => {
    const first = revisionPlan(review, text, title);
    const second = revisionPlan({ ...review, applied: [1] }, first[1].revised, title);
    expect(second[0].revised).toBe('She has two cats. They are happy.');
    const both = revisionPlan({ ...review, applied: [0, 1] }, second[0].revised, title);
    expect(both[1].locations[0]).toBe('She has two cats. '.length);
    expect(both[1].revised).toBe('She has two cats. They is happy.');
    expect(revisionPlan(review, text + ' More.', title)[0].revised).toBeUndefined();
    expect(revisionPlan(review, text, 'New topic')[0].revised).toBeUndefined();
    expect(revisionPlan({ ...review, source: text + text }, text + text, title)[0].revised).toBeUndefined();
  });
  it('prevents overlapping changes and oversized edits', () => {
    const overlap = { ...review, applied: [0], edits: [...edits, { before: 'have two', after: 'has two' }] };
    const rows = revisionPlan(overlap, text.replace('have', 'has'), title);
    expect(rows[2].hint).toContain('另一項');
    const full = text.padEnd(MAX_LENGTH, ' ');
    expect(revisionPlan({ ...review, source: full }, full, title)[1].revised).toBeUndefined();
  });
  it('handles decimal points, titles and local writing hints without sending text away', () => {
    const stats = writingStats('Dr. Lin ran 1.5 miles. I ran too!', courses.junior);
    expect(stats.sentences).toBe(2);
    expect(stats.tips).toEqual([]);
    const sample = 'I like like cats.They play。';
    const tips = writingStats(sample, courses.junior).tips;
    expect(tips).toHaveLength(3);
    const repeated = tips.find(t => t.message.includes('相同'));
    expect(sample.slice(repeated.at, repeated.at + repeated.length)).toBe('like');
    expect(repeated.at).toBe(7);
  });
  it('migrates existing essays and bounds distinct versions without losing a draft to invalid feedback', () => {
    localStorage.setItem(key, JSON.stringify({ text: text + ' More.', title: '', review }));
    expect(loadDraft(key).versions[0].text).toBe(text);
    let versions = [];
    for (let i = 0; i < 9; i++) versions = keepVersion(versions, 'Draft ' + i, title);
    expect(versions).toHaveLength(VERSION_LIMIT);
    expect(keepVersion(versions, 'Draft 8', title).filter(v => v.text === 'Draft 8')).toHaveLength(1);
    localStorage.setItem(key, JSON.stringify({ text, review: { ...review, praise: undefined }, versions: [null, 2, {}] }));
    expect(loadDraft(key)).toMatchObject({ text, versions: [] });
  });
});

it('keeps user choices and restores review after reload without spending quota again', async () => {
  const stub = vi.fn(async () => Response.json({ text: JSON.stringify(review) }));
  vi.stubGlobal('fetch', stub);
  const first = renderDesk();
  write(text);
  click('請 AI 給建議');
  await screen.findByText(review.praise);
  click('查看這一稿的回饋');
  expect(stub).toHaveBeenCalledTimes(1);
  click('找原句', cards()[0]);
  expect(editor().value.slice(editor().selectionStart, editor().selectionEnd)).toBe('She have');
  click('採用建議', cards()[0]);
  click('採用建議', cards()[1]);
  expect(editor().value).toBe('She has two cats. They are happy.');
  first.unmount();
  renderDesk();
  click('復原這項修改', cards()[1]);
  expect(editor().value).toBe('She has two cats. They is happy.');
  click('復原這項修改', cards()[0]);
  expect(editor().value).toBe(text);
  write(text + ' I wrote more.');
  expect(screen.queryByRole('button', { name: '採用建議' })).toBeNull();
  click('版本 (1)');
  fireEvent.click(screen.getByText(/有回饋/));
  click('還原這一稿');
  expect(editor().value).toBe(text);
  click('查看這一稿的回饋');
  expect(stub).toHaveBeenCalledTimes(1);
  expect(loadDraft(key).versions[0].text).toBe(text + ' I wrote more.');
});

it('keeps five local versions, selects hints and clears all versions only after confirmation', () => {
  renderDesk();
  write('She have two two cats.');
  click(/有兩個相同/);
  expect(editor().selectionStart).toBe(13);
  click('版本');
  for (let i = 0; i < 6; i++) {
    write('This is draft ' + i + '.');
    click('保留這一稿');
  }
  expect(loadDraft(key).versions).toHaveLength(5);
  click('清空'); click('取消');
  expect(loadDraft(key).versions).toHaveLength(5);
  click('清空'); click('確認清空');
  expect(localStorage.getItem(key)).toBeNull();
  expect(editor().value).toBe('');
});
