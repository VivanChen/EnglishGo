import { StrictMode, useState } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ExamPlanner from './ExamPlanner.jsx';
import AchievementGarden from './AchievementGarden.jsx';
import ProgressJournal from './ProgressJournal.jsx';
import { recordExamRating } from '../data/examPlanner.js';
const Hdr = ({ t, onBack }) => <header><h1>{t}</h1><button onClick={onBack}>返回</button></header>;
const definitions = [{ id: 'first', name: '第一枚', desc: '完成一輪', metric: 'srsRounds', target: 1, unit: '輪', module: 'srs', group: 'learn', action: '練單字', icon: '🌟' }, { id: 'quiz', name: '答題紀念', desc: '答對題目', metric: 'perfectQuiz', target: 1, unit: '次', module: 'quiz', group: 'learn', action: '去答題', icon: '⭐' }];
const button = name => screen.getByRole('button', { name, exact: true });
const click = name => fireEvent.click(button(name));
const write = (name, value) => fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
const saved = () => JSON.parse(localStorage.getItem('eg_exam_planner_elementary'));
function exam(extra = {}, lv = 'elementary') {
  const deps = { Hdr, c: { cl: '#507364' }, useLS: (key, initial) => useState(initial), terms: [['elementary-1a', '小一上']], counts: [5, 10], defaultTerm: () => 'elementary-1a', generateWords: vi.fn().mockResolvedValue(['book']), lookupMeanings: vi.fn().mockResolvedValue({ unknown: '未知的' }), fetchCloudWord: vi.fn().mockResolvedValue(null), findAnyWord: vi.fn(async (lv, word) => word === 'unknown' ? null : { w: word, m: `字義 ${word}`, ex: 'Authored example.' }), orderCards: cards => [...cards].reverse(), ...extra };
  const props = { lv, onBack: vi.fn(), onStart: vi.fn(), apiKey: 'test', deps };
  return { ...render(<StrictMode><ExamPlanner {...props} /></StrictMode>), props, deps };
}
describe('exam planner', () => {
  it('requires meaning review, excludes unknown words, and starts a short checked selection once', async () => {
    const { props } = exam(); write('這次要練的英文單字', 'apple book cat dog run sun unknown'); click('先確認單字與字義 →');
    await screen.findByText('這次想練哪幾個？'); expect(screen.getByRole('checkbox', { name: /unknown/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /apple/ })); click('開始這輪複習'); click('開始這輪複習');
    expect(props.onStart).toHaveBeenCalledTimes(1); const cards = props.onStart.mock.calls[0][0].cards;
    expect(cards).toHaveLength(5); expect(cards.some(card => ['unknown', 'apple'].includes(card.w))).toBe(false);
  });
  it('lets an adult supply missing meaning and restores reviewed choices after remount', async () => {
    const view = exam(); write('這次要練的英文單字', 'unknown apple'); click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    write('請大人幫忙填寫「unknown」的字義', '未知的'); click('存下 unknown 的字義'); fireEvent.click(screen.getByRole('checkbox', { name: /apple/ }));
    expect(saved().review.cards[0]).toMatchObject({ m: '未知的', ex: '', source: '自填字義' }); view.unmount();
    const next = exam(); click('繼續上次整理 →'); expect(screen.getByRole('checkbox', { name: /unknown/ })).toBeChecked(); expect(screen.getByRole('checkbox', { name: /apple/ })).not.toBeChecked();
    click('開始這輪複習'); expect(next.props.onStart.mock.calls[0][0].cards).toHaveLength(1);
  });
  it('saves named lists, switches drafts, and supports undo after removing a saved list', () => {
    exam(); write('這次要練的英文單字', 'apple book'); write('範圍名稱', '星期五'); click('收藏這份範圍'); click('準備另一份範圍');
    write('這次要練的英文單字', 'dog'); fireEvent.click(screen.getByText('已收藏的範圍 · 1 / 12')); click(/^星期五/);
    expect(screen.getByRole('textbox', { name: '這次要練的英文單字' })).toHaveValue('apple book'); click('移除收藏 星期五'); expect(saved().lists).toHaveLength(0); click('還原'); expect(saved().lists).toHaveLength(1);
    expect(button('更新這份收藏')).toBeVisible(); click('更新這份收藏'); expect(saved().lists).toHaveLength(1);
  });
  it('fills missing meanings with AI and lets the adult correct the result', async () => {
    const { deps } = exam(); write('這次要練的英文單字', 'unknown apple'); click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    click('AI 查詢全部 1 個待確認字義'); await screen.findByText('AI 字義 · 請核對');
    expect(deps.lookupMeanings).toHaveBeenCalledWith(expect.objectContaining({ words: ['unknown'], apiKey: 'test' }));
    expect(saved().review.cards[0]).toMatchObject({ m: '未知的', source: 'AI 字義', customMissing: false });
    expect(screen.getByRole('checkbox', { name: /unknown/ })).toBeChecked();
    const row = screen.getByText('unknown').closest('.exam-review-row'); fireEvent.click(within(row).getByRole('button', { name: '修改字義' }));
    write('請大人幫忙填寫「unknown」的字義', '不認識的'); click('存下 unknown 的字義');
    expect(saved().review.cards[0]).toMatchObject({ m: '不認識的', source: '自填字義' });
  });
  it('ignores a delayed AI meaning after leaving the review', async () => {
    let resolve; exam({ lookupMeanings: vi.fn(() => new Promise(done => { resolve = done; })) });
    write('這次要練的英文單字', 'unknown'); click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    click('AI 查詢 unknown 的字義'); click('1　放入範圍');
    await act(async () => resolve({ unknown: '未知的' }));
    expect(saved().review.cards[0].m).toBe('');
  });
  it('restores the reviewed draft and selections when undoing a fresh range', async () => {
    exam(); write('這次要練的英文單字', 'apple book'); write('範圍名稱', '小考'); click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    fireEvent.click(screen.getByRole('checkbox', { name: /apple/ })); click('收藏這份範圍'); click('準備另一份範圍'); click('還原');
    expect(screen.getByRole('textbox', { name: '範圍名稱' })).toHaveValue('小考'); click('繼續上次整理 →');
    expect(screen.getByRole('checkbox', { name: /apple/ })).not.toBeChecked(); expect(button('更新這份收藏')).toBeVisible();
  });
  it('does not apply AI suggestions until chosen and ignores results after editing the draft', async () => {
    let resolve; const view = exam({ generateWords: vi.fn(() => new Promise(r => { resolve = r; })) });
    write('這次要練的英文單字', 'apple'); fireEvent.click(screen.getByText('還沒有範圍？看看 AI 單字建議')); click('AI 產生單字');
    await act(async () => resolve(['book'])); expect(screen.getByRole('textbox', { name: '這次要練的英文單字' })).toHaveValue('apple'); click('加入目前範圍'); expect(saved().text).toBe('apple\nbook');
    click('AI 產生單字'); write('這次要練的英文單字', 'teacher'); await act(async () => resolve(['late'])); expect(saved().text).toBe('teacher'); expect(screen.queryByRole('button', { name: '用這份建議' })).not.toBeInTheDocument(); view.unmount();
  });
  it('walks short rounds through the whole range and reopens on its progress after a round', async () => {
    const view = exam(); write('這次要練的英文單字', 'apple book cat dog egg fish'); click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    expect(screen.getByText('已練熟 0 / 6 個')).toBeInTheDocument(); expect(screen.getByText('這輪會練 5 個：5 個還沒練過的字。沒選到的字，下一輪會接著練。')).toBeInTheDocument();
    click('開始這輪複習'); const first = view.props.onStart.mock.calls[0][0];
    expect(first).toMatchObject({ origin: 'exam' }); expect(first.cards.map(card => card.w)).toEqual(['fish', 'egg', 'dog', 'cat', 'book']);
    localStorage.setItem('eg_exam_progress_elementary', JSON.stringify(first.cards.reduce((all, card, i) => recordExamRating(all, card.w, card.w === 'dog' ? 'hard' : 'good', { session: 'round-1', now: i }), null)));
    view.unmount();
    const next = exam(); expect(screen.getByText('這次想練哪幾個？')).toBeInTheDocument();
    expect(screen.getByText('這輪會練 5 個：1 個需要再練的字、1 個還沒練過的字、3 個練習中的字。沒選到的字，下一輪會接著練。')).toBeInTheDocument();
    expect(within(screen.getByText('dog').closest('.exam-review-row')).getByText('需要再練')).toBeInTheDocument();
    click('開始這輪複習'); expect(next.props.onStart.mock.calls[0][0].cards.map(card => card.w)).toEqual(['dog', 'apple', 'fish', 'egg', 'cat']);
  });
  it('focuses a round on shaky words and lets the adult clear and restore the range progress', async () => {
    localStorage.setItem('eg_exam_progress_elementary', JSON.stringify(recordExamRating(recordExamRating(null, 'apple', 'again', { session: 's' }), 'book', 'easy', { session: 's' })));
    const { props } = exam(); write('這次要練的英文單字', 'apple book cat'); click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    expect(screen.getByText('已練熟 1 / 3 個')).toBeInTheDocument(); expect(within(screen.getByText('book').closest('.exam-review-row')).getByText('已熟練')).toBeInTheDocument();
    click('清除練習紀錄'); expect(screen.getByText('已練熟 0 / 3 個')).toBeInTheDocument(); expect(screen.queryByRole('button', { name: '只練 1 個需要再練的字' })).not.toBeInTheDocument();
    expect(Object.keys(JSON.parse(localStorage.getItem('eg_exam_progress_elementary')))).toEqual([]);
    click('還原'); expect(screen.getByText('已練熟 1 / 3 個')).toBeInTheDocument();
    click('只練 1 個需要再練的字'); expect(props.onStart.mock.calls[0][0].cards.map(card => card.w)).toEqual(['apple']);
  });
  it('counts down to the exam date and keeps the date with a saved range', async () => {
    const day = new Date(); day.setDate(day.getDate() + 3);
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    exam(); write('這次要練的英文單字', 'apple book'); write('範圍名稱', '月考'); click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    fireEvent.change(screen.getByLabelText('📅 考試日期（可不填）'), { target: { value: iso } });
    expect(screen.getByText('距離考試還有 3 天，還有 2 個字沒練熟，每天練約 1 個就來得及。')).toBeInTheDocument();
    click('收藏這份範圍'); expect(saved().lists[0].examDate).toBe(iso); click('準備另一份範圍'); expect(saved().examDate).toBe('');
    fireEvent.click(screen.getByText('已收藏的範圍 · 1 / 12')); expect(screen.getByText('2 個單字 · 練熟 0 個 · 還有 3 天考試')).toBeInTheDocument();
    click(/^月考/); expect(saved().examDate).toBe(iso);
  });
  it('builds a range from Here We Go units with the textbook meanings, phrases and casing', async () => {
    const { props, deps } = exam(); const picker = await screen.findByRole('group', { name: '第 1 冊單元' }, { timeout: 5000 });
    fireEvent.click(within(picker).getByRole('button', { name: /^Unit 1/ })); fireEvent.click(within(picker).getByRole('button', { name: /^Unit 2/ }));
    expect(screen.getByText('已選 36 / 36 個字')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^jam/, pressed: true })); expect(screen.getByRole('button', { name: /^jam/ })).toHaveAttribute('aria-pressed', 'false');
    click('用這 35 個字當範圍');
    expect(saved()).toMatchObject({ name: '翰林 Here We Go 第 1 冊 · Unit 1、Unit 2', picks: ['hwg:1'], phrases: ['how old'] });
    expect(screen.getByText('35')).toBeInTheDocument(); expect(screen.getByRole('button', { name: '移除 how old' })).toBeInTheDocument(); expect(screen.getByRole('button', { name: '移除 I' })).toBeInTheDocument();
    click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    expect(within(screen.getByText('how old').closest('.exam-review-row')).getByText('幾歲')).toBeInTheDocument();
    expect(within(screen.getByText('I').closest('.exam-review-row')).getByText('我')).toBeInTheDocument();
    expect(deps.fetchCloudWord).not.toHaveBeenCalled(); expect(deps.findAnyWord).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '10 個小練習' })); click('開始這輪複習');
    expect(props.onStart.mock.calls[0][0].cards.every(card => card.img?.startsWith('/images/'))).toBe(true);
  });
  it('builds an animal range from the word pool for an older level and adds to an existing range', async () => {
    const loadPool = vi.fn(async () => [{ w: 'cat', m: '貓咪' }, { w: 'apple', m: '蘋果' }, { w: 'tiger', m: '老虎' }]);
    exam({ loadPool }, 'junior'); write('這次要練的英文單字', 'book');
    expect(screen.queryByRole('group', { name: '範圍來源' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('從課本或主題挑範圍：動物、食物、學校…'));
    fireEvent.click(await screen.findByRole('button', { name: /^🐶 動物\s*2 字$/ }));
    expect(screen.getByRole('button', { name: /^cat/ })).toBeInTheDocument(); click('加入目前範圍');
    expect(screen.getByRole('textbox', { name: '這次要練的英文單字' })).toHaveValue('book\ncat\ntiger');
    click('先確認單字與字義 →'); await screen.findByText('這次想練哪幾個？');
    expect(within(screen.getByText('cat').closest('.exam-review-row')).getByText('貓咪')).toBeInTheDocument();
    expect(within(screen.getByText('book').closest('.exam-review-row')).getByText('字義 book')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('eg_exam_planner_junior'))).toMatchObject({ name: '主題：動物', picks: ['theme:animals'] });
  });
  it('cancels a pending lookup without navigating or losing the input', async () => {
    const view = exam({ fetchCloudWord: () => new Promise(() => {}) }); write('這次要練的英文單字', 'apple'); click('先確認單字與字義 →'); click('停止整理');
    await act(async () => {}); expect(view.props.onStart).not.toHaveBeenCalled(); expect(saved().text).toBe('apple'); expect(button('先確認單字與字義 →')).toBeEnabled();
  });
});
describe('progress journal and badges', () => {
  it('shows live daily history and routes grade-specific review and copy fallback', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    const onOpen = vi.fn(), onQuickStart = vi.fn();
    render(<ProgressJournal lv="elementary" xp={105} streak={1} stats={{ srsRounds: 3 }} daily={{ date: new Date().toDateString(), done: 4, target: 10 }} history={[]} weakWords={[{ w: 'apple', n: 2, level: 'elementary' }, { w: 'station', n: 5, level: 'junior' }]} achUnlocked={['first']} onOpen={onOpen} onQuickStart={onQuickStart} deps={{ Hdr, c: {}, definitions, levelName: '小學', shareLine: vi.fn() }} />);
    expect(screen.getByRole('button', { name: /今天，4 步/ })).toBeInTheDocument(); expect(screen.queryByText('station')).not.toBeInTheDocument(); click('看看複習清單'); expect(onOpen).toHaveBeenCalledWith('weak', 'tools');
    click('開始 5 張單字小任務'); expect(onQuickStart).toHaveBeenCalled(); fireEvent.click(screen.getByText('把進步給家人看看')); click('複製學習紀錄');
    expect(await screen.findByText('目前無法自動複製，可以選取下面的紀錄文字。')).toBeInTheDocument(); expect(screen.getByRole('textbox').value).toContain('今天的小目標：4 / 10 步');
  });
  it('filters badges, preserves earned ones, and persists a chosen display badge', () => {
    const props = { unlocked: ['first', 'quiz'], values: {}, onBack: vi.fn(), onOpen: vi.fn(), onQuickStart: vi.fn(), deps: { Hdr, c: {}, definitions } };
    const view = render(<AchievementGarden {...props} />); click('答題紀念，已收藏'); click('展示這枚徽章'); expect(JSON.parse(localStorage.getItem('eg_featured_badge'))).toBe('quiz'); view.unmount();
    render(<AchievementGarden {...props} />); expect(document.querySelector('.badge-featured')).toHaveTextContent('答題紀念'); click('還在路上 · 0'); expect(screen.getByText('這裡的目標都完成了')).toBeInTheDocument();
  });
});
