import { describe, expect, it, vi } from 'vitest';
import { ANIMAL_WORDS, EXAM_THEMES, KANG_HSUAN_BOOKS, examPresetCards, examThemeCards, examThemePool, hereWeGoUnits, kangHsuanBookWords } from './examCategories.js';
import { examEntry, parseExamDraft, recordExamRating, resolveExamCards, summarizeExamProgress } from './examPlanner.js';

describe('exam category ranges', () => {
  it('keeps known phrases whole and the casing a spelling test needs', () => {
    expect(parseExamDraft('post office\nby bike, Monday\nI\nAPPLE apple\nliving room\nMRT TV', ['post office', 'By Bike']).words)
      .toEqual(['post office', 'by bike', 'Monday', 'I', 'apple', 'living', 'room', 'MRT', 'TV']);
    expect(parseExamDraft('post office').words).toEqual(['post', 'office']);
    const progress = recordExamRating(null, 'Post  Office', 'easy', { session: 's' });
    expect(Object.keys(progress)).toEqual(['post office']); expect(examEntry(progress, 'post office').ok).toBe(2);
    expect(summarizeExamProgress(progress, ['post office', 'Monday'])).toMatchObject({ mastered: 1, new: 1 });
  });
  it('uses a picked source card before asking the cloud', async () => {
    const lookupCloud = vi.fn(async () => ({ m: '雲端字義' }));
    const cards = await resolveExamCards(['cold', 'pen'], { lookupPreset: word => word === 'cold' ? { w: 'cold', m: '感冒', img: '/cold.webp' } : undefined, lookupCloud, lookupLocal: async () => null });
    expect(cards[0]).toMatchObject({ w: 'cold', m: '感冒', img: '/cold.webp' }); expect(cards[1].m).toBe('雲端字義'); expect(lookupCloud).toHaveBeenCalledTimes(1);
  });
  it('groups Here We Go words by unit, with names last and unlisted words kept', () => {
    const units = hereWeGoUnits(1);
    expect(units[0].label).toBe('Starter'); expect(units.at(-1).label).toBe('人名');
    expect(units.find(unit => unit.label === 'Unit 2').cards.map(card => card.w)).toContain('how old');
    expect(units.find(unit => unit.label === 'Unit 1').cards.map(card => card.w)).toContain('I');
    expect(hereWeGoUnits(7).find(unit => unit.label === '本冊其他字詞').cards.map(card => card.w)).toContain('by bike');
  });
  it('separates animals from the rest of nature and draws elementary animals from the textbooks', () => {
    const pool = [{ w: 'cat', m: '貓' }, { w: 'apple', m: '蘋果' }, { w: 'tiger', m: '老虎' }, { w: 'sun', m: '太陽' }, { w: 'Rocky', m: '洛基（人名）' }];
    expect(examThemeCards(pool, 'animals').map(card => card.w)).toEqual(['cat', 'tiger']);
    expect(examThemeCards(pool, 'nature').map(card => card.w)).toEqual(['sun']);
    expect(EXAM_THEMES[0]).toMatchObject({ id: 'animals', label: '動物' });
    const animals = examThemeCards(examThemePool('elementary', pool), 'animals');
    expect(animals.map(card => card.w)).toEqual(expect.arrayContaining(['otter', 'zebra', 'cat']));
    expect(animals.every(card => ANIMAL_WORDS.has(card.w.toLowerCase()) && card.m)).toBe(true);
    expect(examThemeCards(examThemePool('junior', pool), 'animals').map(card => card.w)).toEqual(['cat', 'tiger']);
  });
  it('keeps every textbook entry intact when the picker writes it into the range', () => {
    const ranges = [...[1, 2, 3, 4, 5, 6, 7, 8].map(book => hereWeGoUnits(book).flatMap(unit => unit.cards.map(card => card.w))), ...KANG_HSUAN_BOOKS.map(book => kangHsuanBookWords(book.id))];
    for (const words of ranges) {
      const unique = [...new Map(words.map(word => [word.toLowerCase(), word])).values()];
      const parsed = parseExamDraft(unique.join('\n'), unique.filter(word => word.includes(' ')));
      expect(parsed.allWords).toEqual(unique);
    }
  });
  it('lists 康軒 books and gives picked words that source meaning', async () => {
    expect(KANG_HSUAN_BOOKS.map(book => book.id)).toContain('Wonder World 10');
    expect(kangHsuanBookWords('Wonder World 10')).toContain('South Korea');
    const presets = await examPresetCards(['hwg:6', 'theme:animals', 'kh:6'], { lv: 'elementary', loadPool: async () => [{ w: 'cat', m: '貓咪' }] });
    expect(presets.get('cold').m).toBe('感冒'); expect(presets.get('sore throat').m).toBe('喉嚨痛'); expect(presets.get('cat').m).toBe('貓咪'); expect(presets.get('germany').m).toBe('德國');
    expect((await examPresetCards(['hwg:6'], { lv: 'junior' })).size).toBe(0);
  });
});
