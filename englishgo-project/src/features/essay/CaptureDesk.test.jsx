import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import EssayStudio from './EssayStudio.jsx';

// File decoding and drawing are exercised in a browser. Supply the re-encoded
// JPEG here so the tests cover the actual request, review and draft lifecycle.
vi.mock('./pageImage.js', () => ({
  PAPER_HEIGHT: 560,
  preparePhoto: async () => new Blob(['page'], { type: 'image/jpeg' }),
}));

const button = name => screen.getByRole('button', { name });
const click = name => fireEvent.click(button(name));
const draft = () => screen.getByLabelText('英文作文草稿');
const edit = (field, value) => fireEvent.change(field, { target: { value } });
const photo = () => fireEvent.change(screen.getByLabelText('拍攝作文'), {
  target: { files: [new File(['photo'], 'page.jpg', { type: 'image/jpeg' })] },
});
const result = transcript => Response.json({ text: JSON.stringify({ transcript, tip: '試著放大字距。' }) });
const review = () => screen.findByLabelText('辨識文字');
beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn());
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL() { return 'blob:example'; }
    static revokeObjectURL() {}
  });
  render(<EssayStudio lv="elementary" c={{}} provider="openai" Hdr={() => null}/>);
  edit(draft(), 'I have a dog.');
  click('拍照辨識');
  await act(async () => { photo(); });
});
afterEach(() => vi.unstubAllGlobals());

it('checks unclear words before import, keeps the previous version and prevents duplicate imports and submissions', async () => {
  await screen.findByAltText('作文照片預覽');
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockResolvedValueOnce(result('It is [?].'));
  click('辨識這一頁');
  const input = await review();
  expect(input).toHaveValue('It is [?].');
  expect(screen.getByText(/1 處/)).toBeVisible();
  click('放大原稿');
  expect(button('符合寬度')).toHaveAttribute('aria-pressed', 'true');
  edit(input, 'It is cute.');
  click('鍵盤輸入');
  expect(draft()).toHaveValue('I have a dog.');
  click('拍照辨識');
  click('查看辨識結果');
  expect(await review()).toHaveValue('It is cute.');
  click('附加到草稿末尾');
  expect(draft()).toHaveValue('I have a dog.\n\nIt is cute.');
  expect(button('版本 (1)')).toBeVisible();
  click('拍照辨識');
  expect(button('附加到草稿末尾')).toBeDisabled();
  click('移除照片');
  click('確認刪除');
  click('鍵盤輸入');
  expect(draft()).toHaveValue('I have a dog.\n\nIt is cute.');
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('keeps selected pages across modes and requires confirmation before replacing a draft', async () => {
  await screen.findByAltText('作文照片預覽');
  fetch.mockResolvedValueOnce(result('I love dogs.'));
  click('辨識這一頁');
  await review();
  click('＋ 新照片');
  photo();
  await screen.findByAltText('作文照片預覽');
  click('上一頁原稿');
  click('鍵盤輸入');
  click('拍照辨識');
  expect(screen.getByText('第 1 / 2 頁')).toBeVisible();
  click('取代整篇');
  click('取消');
  click('鍵盤輸入');
  expect(draft()).toHaveValue('I have a dog.');
  click('拍照辨識');
  click('取代整篇');
  click('確認取代整篇');
  expect(draft()).toHaveValue('I love dogs.');
  expect(button('版本 (1)')).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('aborts pending photos, ignores stale completions and discards temporary photos when leaving a topic', async () => {
  await screen.findByAltText('作文照片預覽');
  const pending = [];
  fetch.mockImplementation(() => new Promise(done => pending.push(done)));
  click('辨識這一頁');
  click('停止辨識');
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  click('辨識這一頁');
  edit(screen.getByLabelText('練習題目'), 'lunch');
  expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
  edit(draft(), 'I like rice.');
  pending.forEach(done => done(result('Old text.')));
  await waitFor(() => expect(draft()).toHaveValue('I like rice.'));
  edit(screen.getByLabelText('練習題目'), 'pet');
  expect(draft()).toHaveValue('I have a dog.');
  click('拍照辨識');
  expect(screen.queryByAltText('作文照片預覽')).toBeNull();
  expect(screen.queryByLabelText('辨識文字')).toBeNull();
});
