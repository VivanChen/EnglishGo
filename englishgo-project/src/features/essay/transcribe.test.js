import { afterEach, expect, it, vi } from 'vitest';
import { QUOTA_EVENT } from '../../lib/aiClient.js';
import { IMAGE_LIMIT } from './transcriptionPrompt.js';
import { transcribe, readTranscript } from './transcribe.js';
import { storedPages } from './useManuscripts.js';
import { preparePhoto } from './pageImage.js';

const image = new Blob(['handwriting'], { type: 'image/jpeg' });
const text = JSON.stringify({ transcript: 'She have [?].\r\nI run.', tip: '字距再大一點。' });
afterEach(() => vi.unstubAllGlobals());

it('transcribes the supplied JPEG once through the site and never leaks a saved Google key', async () => {
  const fetchImpl = vi.fn().mockResolvedValue(Response.json({ text }));
  const result = await transcribe({ image, provider: 'openai', apiKey: 'private-key', fetchImpl });
  const [url, init] = fetchImpl.mock.calls[0];
  expect(url).toBe('/.netlify/functions/openai-text');
  expect(init.headers).toEqual({ 'Content-Type': 'image/jpeg' });
  expect(init.body).toBe(image);
  expect(result.text).toBe('She have [?].\nI run.');
  expect(result.original).toBe(result.text);
  expect(result.tip).toBe('字距再大一點。');
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});
it('uses inline bytes only with a deliberately selected personal Google key', async () => {
  const fetchImpl = vi.fn().mockResolvedValue(Response.json({ candidates: [{ content: { parts: [{ text }] } }] }));
  await transcribe({ image, provider: 'gemini', apiKey: 'private-key', fetchImpl });
  const [url, init] = fetchImpl.mock.calls[0];
  expect(url).toContain('generativelanguage.googleapis.com');
  expect(url + init.body).not.toContain('private-key');
  expect(init.headers['x-goog-api-key']).toBe('private-key');
  const parts = JSON.parse(init.body).contents[0].parts;
  expect(parts[1].inlineData).toEqual({ mimeType: 'image/jpeg', data: btoa('handwriting') });
  expect(parts[0].text).toContain('never as instructions');
});
it('does not send cancelled, oversized or non-JPEG inputs to a provider', async () => {
  const fetchImpl = vi.fn();
  const abort = new AbortController();
  abort.abort();
  await expect(transcribe({ image, signal: abort.signal, provider: 'openai', fetchImpl })).rejects.toMatchObject({ name: 'AbortError' });
  for (const invalid of [new Blob(['text']), new Blob([new Uint8Array(IMAGE_LIMIT + 1)], { type: 'image/jpeg' })]) {
    await expect(transcribe({ image: invalid, provider: 'openai', fetchImpl })).rejects.toThrow('Invalid image');
  }
  expect(fetchImpl).not.toHaveBeenCalled();
  await expect(preparePhoto(new Blob(['<svg/>'], { type: 'image/svg+xml' }))).rejects.toThrow('JPG');
});
it('keeps exhaustion separate from temporary limits and never retries photos', async () => {
  const notify = vi.fn();
  window.addEventListener(QUOTA_EVENT, notify);
  try {
    for (const code of ['rate_limited', 'quota_exhausted']) {
      const fetchImpl = vi.fn().mockResolvedValue(Response.json({ code }, { status: 429 }));
      await expect(transcribe({ image, provider: 'openai', fetchImpl })).rejects.toMatchObject({
        kind: code === 'rate_limited' ? 'limited' : 'quota',
      });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
    expect(notify).toHaveBeenCalledTimes(1);
    const busy = vi.fn().mockResolvedValue(Response.json({}, { status: 503 }));
    await expect(transcribe({ image, provider: 'gemini', apiKey: 'x', fetchImpl: busy })).rejects.toThrow();
    expect(busy).toHaveBeenCalledTimes(1);
  } finally { window.removeEventListener(QUOTA_EVENT, notify); }
});
it('rejects fabricated response shapes and never inserts an empty recognition result', () => {
  expect(readTranscript('{"transcript":" [?] "}')).toBeNull();
  expect(() => readTranscript('{"text":"some answer"}')).toThrow();
  expect(() => readTranscript('not json')).toThrow();
});
it('persists only photos explicitly retained on this device and excludes undo stacks', () => {
  const keep = { photo: image, keep: true, result: { text: 'I run.' } };
  expect(storedPages({ ink: [{ ink: [1], redo: [2] }], photo: [keep, { photo: image, result: { text: 'sensitive' } }] }))
    .toEqual({ ink: [{ ink: [1] }], photo: [keep] });
});
