import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiModels, aiReady, QUOTA_EVENT, requestLesson } from './aiClient.js';
import { requestTutor } from '../features/tutorService.js';
import { translateStudentText } from '../features/translationService.js';
import { generateStoryPayload } from '../features/storyGeneration.js';
import { serviceErrorMessage } from './serviceErrors.js';

afterEach(() => vi.unstubAllGlobals());

describe('AI routing', () => {
  it('only sends lesson text to the hosted service, even with an old key on the device', async () => {
    const stub = vi.fn().mockResolvedValue(Response.json({ text: 'Good work!' }));
    vi.stubGlobal('fetch', stub);
    const contents = ['Hi', 'Hello', 'Question'].map((text, index) => ({ role: index === 1 ? 'model' : 'user', parts: [{ text }] }));
    expect(aiReady('openai', '')).toBe(true);
    expect(aiModels('openai', true)).toHaveLength(1);
    expect(await requestTutor({ level: { l: '國中', en: 'Junior' }, provider: 'openai', apiKey: 'private-key', contents })).toBe('Good work!');
    const [url, init] = stub.mock.calls[0];
    expect(url).toBe('/.netlify/functions/openai-text');
    expect(JSON.stringify(init)).not.toContain('private-key');
    const { messages, task } = JSON.parse(init.body);
    expect(task).toBe('tutor');
    expect(messages.map(m => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(messages[0].content).toContain('國中');
    expect(messages.at(-1).content).toBe('Question');
  });
  it('retains the student safety checks and translation schema on OpenAI', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ text: JSON.stringify({ sourceLanguage: 'en-US', targetLanguage: 'zh-TW',
      safe: false, reason: 'unsafe', translation: '', explanation: '', keyPhrases: [], pronunciationSegments: [] }) }));
    const result = await translateStudentText({ provider: 'openai', text: 'Good morning.', fetchImpl });
    expect(result.status).toBe('unsafe');
    expect(fetchImpl.mock.calls[0][1].body).toContain('JSON schema');
  });
  it.each([
    [429, 'quota_exhausted', 'quota', 1], [429, 'rate_limited', 'limited', 0],
    [503, 'not_configured', 'configuration', 0], [502, 'unavailable', 'unavailable', 0],
  ])('stops retries and classifies %s %s', async (status, code, kind, count) => {
    const listener = vi.fn();
    window.addEventListener(QUOTA_EVENT, listener);
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ code }, { status }));
    try {
      const error = await generateStoryPayload({ provider: 'openai', prompt: 'Story', pageCount: 1, fetchImpl }).catch(e => e);
      expect(error).toMatchObject({ kind, service: 'OpenAI' });
      expect(serviceErrorMessage(error)).toContain('OpenAI');
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledTimes(count);
    } finally { window.removeEventListener(QUOTA_EVENT, listener); }
  });
  it('keeps personal Google keys out of the URL and never contacts the hosted provider for Gemini', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ error: { code: 429 } }, { status: 429 }));
    await expect(requestLesson('essay', { provider: 'gemini', apiKey: 'my-key', model: 'gemini-3.5-flash-lite' },
      'Test', {}, { fetchImpl })).rejects.toMatchObject({ kind: 'limited' });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toContain('generativelanguage.googleapis.com');
    expect(url + init.body).not.toContain('my-key');
    expect(init.headers['x-goog-api-key']).toBe('my-key');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
