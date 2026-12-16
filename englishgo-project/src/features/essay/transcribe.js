import { aiModels, requestAi } from '../../lib/aiClient.js';
import { TRANSCRIPTION_PROMPT, IMAGE_LIMIT } from './transcriptionPrompt.js';

export function readTranscript(text) {
  const data = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  if (typeof data?.transcript !== 'string' || data.transcript.length > 12000) throw new Error('Invalid transcription');
  const original = data.transcript.replace(/\r\n?/g, '\n').trim();
  if (!/[a-z]/i.test(original)) return null;
  return { original, text: original, tip: typeof data.tip === 'string' ? data.tip.trim().slice(0, 160) : '' };
}

function inlineJpeg(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Invalid image'));
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(blob);
  });
}

export async function transcribe({ image, provider, apiKey, signal, fetchImpl }) {
  if (image?.type !== 'image/jpeg' || !image.size || image.size > IMAGE_LIMIT) throw new Error('Invalid image');
  signal?.throwIfAborted();
  // A student explicitly requested one page. Do not automatically resend a
  // private image to a fallback model after any failure.
  const [model] = aiModels(provider, true);
  const body = provider === 'openai' ? image : {
    contents: [{ parts: [
      { text: TRANSCRIPTION_PROMPT },
      { inlineData: { mimeType: 'image/jpeg', data: await inlineJpeg(image) } },
    ] }],
    generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 3600 },
  };
  signal?.throwIfAborted();
  const { text } = await requestAi('transcribe', { provider, apiKey, model }, body, { signal, fetchImpl, timeoutMs: 30000 });
  return readTranscript(text);
}
