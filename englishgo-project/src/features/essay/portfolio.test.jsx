import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import PortfolioDialog from './PortfolioDialog.jsx';
import { lineUrl, makeWork, shareText } from './portfolioShare.js';
import { HEIGHT, WIDTH, portfolioPages } from './portfolioLayout.js';
import { createPortfolio } from './essayPdf.js';

vi.mock('./essayPdf.js', () => ({ createPortfolio: vi.fn() }));

const work = makeWork({ title: 'A day & a night', text: 'I read.\n\nI paint!', words: 4, level: 'junior', topicId: 'custom',
  ideas: ['secret notes'], photo: 'secret photo', review: { praise: 'private review' } }, new Date(2026, 11, 16));
const measure = (value, font, size) => Array.from(value).length * size * 0.55;
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const file = new File(['test'], 'EnglishGo.pdf', { type: 'application/pdf' });
const preview = vi.fn();
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('restricts the export to the current composition and encodes complete mobile LINE messages', () => {
  expect(shareText(work)).toBe('A day & a night\n\nI read.\n\nI paint!');
  expect(work.date).toBe('2026-12-16');
  expect(JSON.stringify(work)).not.toMatch(/secret|private/);
  const device = { userAgent: 'iPhone' };
  const link = new URL(lineUrl(work, device));
  expect(link.origin + link.pathname).toBe('https://line.me/R/share');
  expect(link.searchParams.get('text')).toBe(shareText(work));
  expect(lineUrl(work, { userAgent: 'Windows' })).toBeNull();
  const long = { ...work, text: 'x'.repeat(5000) };
  expect(lineUrl(long, device)).toBeNull();
  expect(shareText(long)).toContain(long.text);
});

it.each(['flight', 'print'])('wraps long titles and unbroken words within A4 margins in %s', style => {
  const title = '暑假最難忘的一件事'.repeat(12);
  const text = 'A short paragraph.\n\n' + 'q'.repeat(4975) + '\nEnd.';
  const pages = portfolioPages({ ...work, title, text, style }, measure);
  expect(pages.length).toBeGreaterThan(1);
  const body = pages.flat().filter(row => row.font === 'body');
  expect(body.map(row => row.value).join('')).toBe(text.replaceAll('\n', ''));
  for (const row of pages.flat().filter(row => row.value)) {
    expect(row.x + row.length).toBeLessThanOrEqual(WIDTH - 51);
    expect(row.baseline).toBeLessThan(HEIGHT - 30);
  }
  expect(pages[0].filter(row => row.font === 'bold').map(row => row.value).join('')).toBe(title);
  expect(pages.at(-1).at(-1).value).toMatch(/0\d\s+\/\s+0\d/);
});

it('keeps a final sentence on the same sheet if slightly tighter spacing is enough', () => {
  const text = Array.from({ length: 21 }, (_, i) => 'Line ' + (i + 1) + '.').join('\n');
  const pages = portfolioPages({ ...work, text, style: 'flight' }, measure);
  expect(pages).toHaveLength(1);
  expect(pages[0].filter(row => row.font === 'body').map(row => row.value).join('\n')).toBe(text);
});

it('waits for a user gesture to share the generated file and handles a cancelled share', async () => {
  const share = vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'));
  vi.stubGlobal('navigator', { ...navigator, share, canShare: vi.fn(() => true) });
  createPortfolio.mockResolvedValue({ file, preview, count: 2 });
  const close = vi.fn();
  render(<PortfolioDialog work={work} onClose={close}/>);
  await screen.findByRole('button', { name: '分享 PDF' });
  expect(share).not.toHaveBeenCalled();
  click('下一頁');
  expect(preview).toHaveBeenLastCalledWith(expect.anything(), 1);
  click('大字閱讀');
  expect(screen.getByRole('article').textContent).toContain(work.text);
  click('回到排版預覽');
  expect(screen.getByText('2 / 2')).toBeVisible();
  click('分享 PDF');
  expect(await screen.findByText('已取消分享。')).toBeVisible();
  expect(share).toHaveBeenCalledWith({ files: [file] });
  click('簡約列印');
  await waitFor(() => expect(createPortfolio).toHaveBeenCalledTimes(2));
  expect(await screen.findByText('1 / 2')).toBeVisible();
  click('回到草稿'); expect(close).toHaveBeenCalledOnce();
});

it('does not allow an older render to replace the current style, and permits copying if PDF creation failed', async () => {
  let finish;
  createPortfolio.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockRejectedValueOnce(new Error('Canvas unavailable'));
  vi.stubGlobal('navigator', { ...navigator, userAgent: 'Windows', clipboard: { writeText: vi.fn().mockRejectedValue(new Error()) } });
  render(<PortfolioDialog work={work} onClose={() => {}}/>);
  await waitFor(() => expect(createPortfolio).toHaveBeenCalledTimes(1));
  click('簡約列印');
  await screen.findByRole('alert');
  await act(async () => finish({ file, preview, count: 2 }));
  expect(screen.getByRole('button', { name: '下載 PDF' })).toBeDisabled();
  click('複製全文給 LINE');
  expect(await screen.findByLabelText('手動複製作品')).toHaveValue(shareText(work));
});
