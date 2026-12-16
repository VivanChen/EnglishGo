import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import EssayStudio from './EssayStudio.jsx';
import { courses, writingStats, parseFeedback } from './essay.js';
import App from '../../App.jsx';

const feedback = { praise: '有寫出寵物的特徵。', next: '牠喜歡玩什麼？', edits: [
  { before: 'It have', after: 'It has', why: '主詞是 it，動詞用 has。' },
] };
const text = 'I want a dog. It have long ears.';
const draft = () => screen.getByLabelText('英文作文草稿');
const change = (element, value) => fireEvent.change(element, { target: { value } });
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const renderLevel = (lv = 'elementary') => render(<EssayStudio lv={lv} c={{}} provider="openai" Hdr={() => null}/>);
afterEach(() => vi.unstubAllGlobals());

it('counts English words and sentences, and only presents edits actually quoted from the original', () => {
  expect(writingStats("I'm a ten-year-old. I like it!", courses.elementary)).toMatchObject({ words: 6, sentences: 2 });
  expect(writingStats('i am happy', courses.elementary).tips).toHaveLength(3);
  expect(parseFeedback(feedback, 'This is another essay.').edits).toEqual([]);
  expect(() => parseFeedback('{"edits":[]}', text)).toThrow();
});
it('saves each topic on this device, restores the last one and does not auto-submit', () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const first = renderLevel();
  click('加入句型 I want a');
  expect(draft()).toHaveValue('I want a ');
  change(draft(), text);
  change(screen.getByLabelText('練習題目'), 'custom');
  expect(draft()).toHaveValue('');
  change(screen.getByLabelText('自訂作文題目'), 'My Day');
  change(draft(), 'I read.');
  first.unmount();
  const other = renderLevel('junior');
  expect(draft()).toHaveValue('');
  expect(screen.getByText(/建議 60–90/)).toBeVisible();
  other.unmount();
  renderLevel();
  expect(screen.getByLabelText('自訂作文題目')).toHaveValue('My Day');
  expect(draft()).toHaveValue('I read.');
  click('清空'); click('取消');
  expect(draft()).toHaveValue('I read.');
  click('清空'); click('確認清空');
  expect(draft()).toHaveValue('');
  change(screen.getByLabelText('練習題目'), 'pet');
  expect(draft()).toHaveValue(text);
  expect(fetchMock).not.toHaveBeenCalled();
});
it('keeps drafts editable, cancels outdated feedback and flags common contact details before sending', async () => {
  let finish;
  const stub = vi.fn(() => new Promise(resolve => { finish = resolve; }));
  vi.stubGlobal('fetch', stub);
  renderLevel('senior');
  change(draft(), 'Write to someone@example.org'); click('請 AI 給建議');
  expect(screen.getByRole('alert')).toHaveTextContent('聯絡資料');
  expect(stub).not.toHaveBeenCalled();
  change(draft(), text); click('請 AI 給建議');
  change(draft(), 'My new draft.');
  expect(stub.mock.calls[0][1].signal.aborted).toBe(true);
  finish(Response.json({ text: JSON.stringify(feedback) }));
  await waitFor(() => expect(screen.getByRole('button', { name: '請 AI 給建議' })).toBeVisible());
  expect(screen.queryByText(feedback.praise)).not.toBeInTheDocument();
  expect(draft()).toHaveValue('My new draft.');
});
it('defaults to hosted AI, switches via the quota dialog without leaving the essay, and never submits twice', async () => {
  window.history.replaceState({}, '', '/?view=essay&lv=elementary');
  localStorage.setItem('eg_gemkey', JSON.stringify('saved-but-not-selected'));
  const requests = [];
  vi.stubGlobal('fetch', vi.fn(async (url, init) => {
    if (String(url).includes('openai-text')) {
      requests.push([url, init]);
      return Response.json({ code: 'quota_exhausted' }, { status: 429 });
    }
    if (String(url).includes('generativelanguage')) {
      requests.push([url, init]);
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(feedback) }] } }] });
    }
    return Response.json([]);
  }));
  render(<App/>);
  change(await screen.findByLabelText('英文作文草稿'), text);
  click('請 AI 給建議');
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('OpenAI 免費額度已用完');
  expect(requests).toHaveLength(1);
  expect(JSON.stringify(requests)).not.toContain('saved-but-not-selected');
  fireEvent.click(within(dialog).getByRole('button', { name: '前往設定' }));
  const key = within(dialog).getByLabelText('Gemini API Key');
  expect(key).toHaveAttribute('type', 'password');
  change(key, 'google-test-key');
  click('儲存並改用 Google Gemini');
  click('返回練習');
  expect(localStorage.getItem('eg_ai_provider')).toBe('gemini');
  expect(draft()).toHaveValue(text);
  expect(requests).toHaveLength(1);
  click('請 AI 給建議');
  expect(await screen.findByText(feedback.praise)).toBeVisible();
  expect(requests[1][1].headers['x-goog-api-key']).toBe('google-test-key');
  expect(draft()).toHaveValue(text);
  change(draft(), text.replace('have', 'has'));
  expect(screen.getByText(/上一稿的建議/)).toBeVisible();
  expect(screen.getByText('對照送出時的原稿')).toBeVisible();
  expect(requests).toHaveLength(2);
});
