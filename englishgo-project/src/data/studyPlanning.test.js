import { afterEach, describe, expect, it, vi } from 'vitest';
import { archiveStudyDay, dailyProgress, learningStreak, localDay, studyWeek, achievementProgress } from './studyProgress.js';
import { EXAM_PROGRESS_LIMIT, examDaysLeft, examWordStatus, parseExamDraft, pickExamRound, readExamProgress, readExamReview, readExamWorkspace, examSignature, recordExamRating, resolveExamCards, summarizeExamProgress } from './examPlanner.js';
afterEach(() => vi.useRealTimers());
describe('study planning data', () => {
  it('includes live progress today, deduplicates history, and crosses month boundaries', () => {
    const now = new Date(2026, 8, 3, 10), daily = { date: now.toDateString(), done: 4, target: 10 };
    const history = [{ date: '2026-08-31', done: 3 }, { date: '2026-08-31', done: 7 }, { date: '2026-09-03', done: 10 }];
    const week = studyWeek(history, daily, now);
    expect(week).toHaveLength(7); expect(week[0].key).toBe('2026-08-28');
    expect(week.find(day => day.key === '2026-08-31').done).toBe(7);
    expect(week.at(-1).done).toBe(4); expect(week.at(-1).today).toBe(true);
    expect(archiveStudyDay(archiveStudyDay([], daily), daily)).toHaveLength(1);
  });
  it('clamps invalid daily values and requires activity before counting today as a learning day', () => {
    const now = new Date(2026, 8, 3), date = now.toDateString();
    expect(dailyProgress({ done: 100, target: 5 }).percent).toBe(100);
    expect(dailyProgress({ done: -3, target: 0 })).toMatchObject({ done: 0, target: 10 });
    expect(learningStreak(3, { date, done: 0 }, now)).toBe(2);
    expect(learningStreak(3, { date, done: 1 }, now)).toBe(3);
    expect(learningStreak(100, { date: '2026-08-31', done: 10 }, now)).toBe(0);
    expect(localDay('invalid')).toBe('');
  });
  it('keeps collected badges when their current metric drops and ignores unknown badge ids', () => {
    const rows = achievementProgress([{ id: 'days', metric: 'streak', target: 7 }], ['days', 'days', 'unknown'], { streak: 1 });
    expect(rows).toHaveLength(1); expect(rows[0]).toMatchObject({ earned: true, remaining: 6, percent: 14 });
  });
  it('distinguishes duplicate words from the 80-word limit without losing the remaining input', () => {
    const words = Array.from({ length: 85 }, (_, i) => `word${String.fromCharCode(97 + Math.floor(i / 26))}${String.fromCharCode(97 + i % 26)}`);
    const parsed = parseExamDraft(`APPLE apple\n${words.join(', ')} --`);
    expect(parsed.words).toHaveLength(80); expect(parsed.overflow).toBe(6); expect(parsed.ignored).toBe(2); expect(parsed.allWords).toHaveLength(86);
    expect(readExamReview({ signature: examSignature(['apple']), cards: [{ w: 'apple', m: '蘋果' }] }, ['book'])).toBeNull();
  });
  it('prefers cloud entries, retains authored local examples, and does not invent missing content', async () => {
    const result = await resolveExamCards(['apple', 'book', 'unknown'], { lookupCloud: async word => word === 'apple' ? { m: '蘋果（雲端）' } : null,
      lookupLocal: async word => word === 'book' ? { m: '書', ex: 'Read a book.', ez: '讀一本書。' } : word === 'apple' ? { m: '蘋果' } : null });
    expect(result[0].m).toBe('蘋果（雲端）'); expect(result[1].ez).toBe('讀一本書。'); expect(result[2]).toMatchObject({ m: '', ex: '', ez: '', customMissing: true });
  });
  it('keeps an in-round miss shaky and needs two later successes to master a word', () => {
    let progress = recordExamRating(null, 'Apple', 'again', { session: 's1', now: 1 });
    progress = recordExamRating(progress, 'apple', 'good', { session: 's1', now: 2 });
    expect(examWordStatus(progress.apple)).toBe('again');
    progress = recordExamRating(progress, 'apple', 'good', { session: 's2', now: 3 });
    expect(examWordStatus(progress.apple)).toBe('learning');
    progress = recordExamRating(progress, 'apple', 'good', { session: 's3', now: 4 });
    expect(progress.apple).toMatchObject({ n: 4, ok: 2, miss: false }); expect(examWordStatus(progress.apple)).toBe('mastered');
    expect(examWordStatus(recordExamRating(null, 'book', 'easy', { session: 's1' }).book)).toBe('mastered');
    expect(Object.keys(recordExamRating(null, '123', 'good'))).toEqual([]); expect(Object.keys(recordExamRating(null, 'cat', 'maybe'))).toEqual([]);
    expect(examWordStatus(readExamProgress(null).constructor)).toBe('new');
    expect(Object.keys(readExamProgress({ constructor: { n: 1, ok: 9, at: 5 }, 'Bad Word': { n: 1 }, unseen: { n: 0 } }))).toEqual(['constructor']);
    expect(summarizeExamProgress(progress, ['apple', 'dog'])).toMatchObject({ total: 2, mastered: 1, new: 1, practiced: 1 });
  });
  it('drops the oldest words once the progress store is full', () => {
    let progress = null;
    for (let i = 0; i <= EXAM_PROGRESS_LIMIT; i++) progress = recordExamRating(progress, `word${String.fromCharCode(97 + Math.floor(i / 26 / 26) % 26)}${String.fromCharCode(97 + Math.floor(i / 26) % 26)}${String.fromCharCode(97 + i % 26)}`, 'good', { now: i });
    expect(Object.keys(progress)).toHaveLength(EXAM_PROGRESS_LIMIT); expect(progress.wordaaa).toBeUndefined(); expect(progress.wordaab).toBeDefined();
  });
  it('picks shaky words, then new ones, then the least recently practised, so short rounds cover the whole range', () => {
    const cards = ['apple', 'book', 'cat', 'dog', 'egg', 'fish'].map(w => ({ w, m: w }));
    const seeded = [['apple', 'good', 10], ['book', 'again', 11], ['cat', 'easy', 5], ['dog', 'good', 3]].reduce((all, [w, rating, now]) => recordExamRating(all, w, rating, { session: w, now }), null);
    expect(pickExamRound(cards, seeded, 3).map(card => card.w)).toEqual(['book', 'egg', 'fish']);
    expect(pickExamRound(cards, seeded, 5).map(card => card.w)).toEqual(['book', 'egg', 'fish', 'dog', 'apple']);
    let progress = null; const seen = new Set();
    for (let round = 0; round < 3; round++) pickExamRound(cards, progress, 2, list => list.reverse()).forEach(card => { seen.add(card.w); progress = recordExamRating(progress, card.w, 'good', { session: `r${round}`, now: round }); });
    expect(seen.size).toBe(6);
  });
  it('counts down whole local days to a valid exam date and keeps it with saved ranges', () => {
    const now = new Date(2026, 11, 1, 22);
    expect(examDaysLeft('2026-12-04', now)).toBe(3); expect(examDaysLeft('2026-12-01', now)).toBe(0); expect(examDaysLeft('2026-11-30', now)).toBe(-1);
    expect(examDaysLeft('2026-02-30', now)).toBeNull(); expect(examDaysLeft('', now)).toBeNull();
    expect(readExamWorkspace({ examDate: 'soon', lists: [{ id: 'a', name: 'A', text: 'apple', examDate: '2026-12-04' }] })).toMatchObject({ examDate: '', lists: [{ examDate: '2026-12-04' }] });
  });
  it('bounds waiting on unavailable sources and stops progress events after cancellation', async () => {
    vi.useFakeTimers(); const pending = new Promise(() => {}), progress = vi.fn();
    const done = resolveExamCards(['apple'], { lookupCloud: () => pending, lookupLocal: () => pending, onProgress: progress, budget: 50 });
    await vi.advanceTimersByTimeAsync(60); expect((await done)[0].customMissing).toBe(true);
    const controller = new AbortController(); progress.mockClear();
    const cancelled = resolveExamCards(['book', 'apple'], { lookupCloud: () => pending, lookupLocal: () => pending, onProgress: progress, signal: controller.signal });
    controller.abort(); expect(await cancelled).toEqual([]); expect(progress).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
  });
});
