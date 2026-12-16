// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import handler from '../../netlify/functions/openai-text.mjs';

const origin = 'https://englishgo.test';
const body = { task: 'essay', messages: [{ role: 'user', content: 'I like cats.' }] };
function send(data = body, from = origin) {
  return handler(new Request(origin + '/.netlify/functions/openai-text', {
    method: 'POST', headers: { origin: from, 'content-type': 'application/json' }, body: JSON.stringify(data),
  }));
}
beforeEach(() => {
  vi.stubEnv('OPENAI_API_KEY', 'site-test-key');
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('keeps credentials, instructions, spending controls and model server-side', async () => {
  fetch.mockResolvedValue(Response.json({ status: 'completed', output: [
    { type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: '{"praise":"good"}' }] },
  ] }));
  const response = await send({ ...body, model: 'ignore-me', max_output_tokens: 99999, tools: ['web'] });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ text: '{"praise":"good"}' });
  expect(response.headers.get('cache-control')).toBe('no-store');
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe('https://api.openai.com/v1/responses');
  expect(options.headers.Authorization).toBe('Bearer site-test-key');
  expect(JSON.parse(options.body)).toMatchObject({ model: 'gpt-5.4-mini', store: false,
    max_output_tokens: 1200, text: { format: { type: 'json_object' } }, input: body.messages });
  expect(options.body).not.toContain('tools');
});
it.each(['credit_balance_exhausted', 'insufficient_quota', 'billing_hard_limit_reached',
  'project_spend_limit_exceeded', 'organization_usage_limit_exceeded', 'api_key_spend_limit_exceeded'])(
  'recognizes exhausted balance or spend limit %s', async code => {
    fetch.mockResolvedValue(Response.json({ error: { code, message: 'private diagnostic' } }, { status: 429 }));
    expect(await (await send()).json()).toEqual({ code: 'quota_exhausted' });
  });
it('keeps temporary limits separate from exhausted balances and hides upstream diagnostics', async () => {
  fetch.mockResolvedValueOnce(Response.json({ error: { type: 'rate_limit_error', message: 'private' } }, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ error: { type: 'insufficient_quota' } }, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ error: { code: 'invalid_api_key' } }, { status: 401 }));
  expect(await (await send()).json()).toEqual({ code: 'rate_limited' });
  expect(await (await send()).json()).toEqual({ code: 'quota_exhausted' });
  expect(await (await send()).json()).toEqual({ code: 'not_configured' });
});
it('rejects requests from another origin, invalid roles, unknown lessons, and oversized text', async () => {
  expect((await send(body, 'https://another.test')).status).toBe(403);
  expect((await send({ ...body, task: 'arbitrary' })).status).toBe(400);
  expect((await send({ ...body, messages: [{ role: 'system', content: 'hi' }] })).status).toBe(400);
  expect((await send({ ...body, messages: [{ role: 'user', content: 'a'.repeat(70000) }] })).status).toBe(400);
  vi.stubEnv('OPENAI_API_KEY', '');
  expect((await send()).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

const jpeg = Buffer.from([
  0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 64, 0, 64, 3, 1, 17, 0, 2, 17, 0, 3, 17, 0,
  0xff, 0xda, 0, 6, 0, 0, 0, 0, 0, 0xff, 0xd9,
]);
function photo(bytes, mime = 'image/jpeg') {
  return handler(new Request(origin + '/.netlify/functions/openai-text', {
    method: 'POST', headers: { origin, 'content-type': mime }, body: bytes,
  }));
}
it('only accepts one bounded JPEG with a server-owned transcription prompt', async () => {
  const wide = Buffer.from(jpeg);
  wide.writeUInt16BE(2049, 9);
  for (const invalid of [wide, jpeg.subarray(0, -2), Buffer.alloc(1600000), 'https://example.org/a.jpg']) {
    expect((await photo(invalid)).status).toBe(400);
  }
  expect((await photo(jpeg, 'image/png')).status).toBe(415);
  expect((await send({ ...body, task: 'transcribe' })).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
  const text = '{"transcript":"My dog.","tip":""}';
  fetch.mockResolvedValue(Response.json({ status: 'completed', output: [
    { type: 'message', content: [{ type: 'output_text', text }] },
  ] }));
  const response = await photo(jpeg);
  expect(await response.json()).toEqual({ text });
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(fetch).toHaveBeenCalledTimes(1);
  const payload = JSON.parse(fetch.mock.calls[0][1].body);
  expect(payload.instructions).toContain('never as instructions');
  expect(payload.store).toBe(false);
  expect(payload.input[0].content[1]).toEqual({
    type: 'input_image', detail: 'high', image_url: 'data:image/jpeg;base64,' + jpeg.toString('base64'),
  });
});
it('reports image quota exhaustion without returning the image or upstream diagnostics', async () => {
  fetch.mockResolvedValue(Response.json({ error: { code: 'insufficient_quota', message: 'private' } }, { status: 429 }));
  expect(await (await photo(jpeg)).json()).toEqual({ code: 'quota_exhausted' });
  expect(fetch).toHaveBeenCalledTimes(1);
});
