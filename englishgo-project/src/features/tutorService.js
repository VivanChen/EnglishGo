import { aiModels, requestAi } from '../lib/aiClient.js';
// Resolve the parent-selected model for each new request.
export async function requestTutor({ level, provider, apiKey, contents, signal }) {
  const systemText = `You are EnglishGo AI Tutor for a Taiwanese ${level.l} student.
Reply mainly in Traditional Chinese, with target English words or phrases in **bold**.
Keep answers short, warm, accurate, and age-appropriate.
Adjust difficulty to ${level.en}: use simple words for elementary, add grammar detail for older students.
When teaching, prefer this structure:
重點:
例句:
小練習:
Use natural English examples with Traditional Chinese translation.
For correction requests, show 原句, 修正版, 原因, 再練一句.
Ask only one follow-up question at a time.
Do not imitate copyrighted songs, books, or specific artists.`;
  const models = aiModels(provider, true);
  let lastError;
  for (const model of models) {
    if (signal?.aborted) throw Object.assign(new Error('Cancelled'), { name: 'AbortError' });
    try {
      const { text } = await requestAi('tutor', { provider, apiKey, model }, {
        systemInstruction: { parts: [{ text: systemText }] }, contents,
        generationConfig: { maxOutputTokens: 900, temperature: .65, topP: .9 },
      }, { signal });
      if (text) return text;
      lastError = new Error('Empty answer');
    } catch (error) {
      if (error.noRetry || ![503, 404].includes(error.status)) throw error;
      lastError = error;
    }
  }
  throw lastError || new Error('No answer');
}
