import { getGeminiModels } from './geminiModels.js';
import { assertServiceResponse, serviceFetch, ServiceError } from './serviceErrors.js';

export const QUOTA_EVENT = 'englishgo:openai-quota';
export const aiReady = (provider, apiKey) => provider === 'openai' || Boolean(apiKey?.trim());
export const aiModels = (provider, preferFlash = false) =>
  provider === 'openai' ? ['openai'] : getGeminiModels(preferFlash);

const partsText = entry => (entry?.parts || []).map(part => part.text || '').join('').trim();

// The hosted endpoint receives lesson text or a single JPEG for transcription.
// Google keys go directly to Google, in a header.
export async function requestAi(task, { provider, apiKey, model }, body, { signal, fetchImpl, timeoutMs } = {}) {
  const hosted = provider === 'openai';
  const headers = { 'Content-Type': 'application/json' };
  let url, payload;
  if (hosted) url = '/.netlify/functions/openai-text';
  const upload = hosted && task === 'transcribe';
  if (upload) {
    headers['Content-Type'] = 'image/jpeg';
    payload = body;
  } else if (hosted) {
    const messages = body.contents.map(entry => ({
      role: entry.role === 'model' ? 'assistant' : 'user', content: partsText(entry),
    }));
    const context = partsText(body.systemInstruction);
    const schema = body.generationConfig?.responseSchema;
    messages[0].content = [context, schema && 'JSON schema: ' + JSON.stringify(schema),
      messages[0].content].filter(Boolean).join('\n\n');
    payload = { task, messages };
  } else {
    if (!apiKey?.trim()) throw new ServiceError('auth');
    url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
    headers['x-goog-api-key'] = apiKey.trim();
    payload = body;
  }
  try {
    const response = await serviceFetch(url, {
      method: 'POST', headers, body: upload ? payload : JSON.stringify(payload), signal,
    }, fetchImpl, timeoutMs ?? (hosted ? 30000 : 20000));
    const data = await response.json();
    if (!hosted) {
      assertServiceResponse(response, data);
      return { text: partsText(data?.candidates?.[0]?.content), data };
    }
    if (!response.ok || !data?.text?.trim()) {
      const kind = data?.code === 'quota_exhausted' ? 'quota' :
        data?.code === 'not_configured' ? 'configuration' :
        response.status === 429 ? 'limited' : response.status === 504 ? 'timeout' :
        response.status === 400 ? 'request' : 'unavailable';
      if (kind === 'quota' && !signal?.aborted && typeof window !== 'undefined')
        window.dispatchEvent(new Event(QUOTA_EVENT));
      throw new ServiceError(kind, response.status);
    }
    return { text: data.text.trim() };
  } catch (error) {
    if (hosted && error instanceof ServiceError) {
      error.service = 'OpenAI';
      error.noRetry = true;
    }
    throw error;
  }
}

export function requestLesson(task, options, prompt, generationConfig, requestOptions) {
  return requestAi(task, options, {
    contents: [{ parts: [{ text: prompt }] }], generationConfig,
  }, requestOptions);
}
