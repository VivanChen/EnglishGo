const EXAM_TERM = /^[a-z][a-z'-]*(?: [a-z][a-z'-]*)*$/;
export const examWordKey = word => String(word || '').trim().toLowerCase().replace(/\s+/g, ' ');
// Keep the casing a spelling test cares about (I, Monday, Japan, MRT, T-shirt), but quiet a shouted APPLE.
function examDisplayWord(token) {
  if (token === token.toLowerCase() || token !== token.toUpperCase() || /^[A-Z]{1,4}$/.test(token.replace(/[^A-Za-z]/g, ''))) return token;
  return token.toLowerCase();
}
// Words split on spaces, commas and new lines. A line or comma item that is a known phrase (one added from a
// textbook or theme, such as "post office") stays whole.
export function parseExamDraft(text, phrases = []) {
  const known = new Set((Array.isArray(phrases) ? phrases : []).map(examWordKey)), seen = new Map();
  let ignored = 0;
  for (const part of String(text || '').split(/[\n\r,，、;；]+/)) {
    const segment = part.trim().replace(/\s+/g, ' ');
    if (!segment) continue;
    const tokens = segment.includes(' ') && known.has(examWordKey(segment)) ? [segment] : segment.split(/[^A-Za-z'-]+/).filter(Boolean);
    for (const token of tokens) {
      const word = examDisplayWord(token.replace(/^[-']+|[-']+$/g, '')), key = examWordKey(word);
      if (!EXAM_TERM.test(key) || seen.has(key)) ignored++;
      else seen.set(key, word);
    }
  }
  const all = [...seen.values()];
  return { words: all.slice(0, 80), allWords: all, ignored, overflow: Math.max(0, all.length - 80) };
}
export const examSignature = words => JSON.stringify(words);
export function readExamReview(raw, words) {
  if (!raw || raw.signature !== examSignature(words) || !Array.isArray(raw.cards) || raw.cards.length !== words.length
    || raw.cards.some((card, i) => card?.w !== words[i] || typeof card.m !== 'string')) return null;
  return { ...raw, excluded: Array.isArray(raw.excluded) ? raw.excluded.filter(w => words.includes(w)) : [] };
}
const readExamDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
const readStrings = (value, limit, length) => Array.isArray(value) ? [...new Set(value.filter(item => typeof item === 'string' && item.trim() && item.length <= length))].slice(0, limit) : [];
// Phrases keep "post office" whole; picks name the textbook or theme the words came from, so their meanings come from that source.
const readSources = raw => ({ phrases: readStrings(raw.phrases, 240, 40).map(examWordKey), picks: readStrings(raw.picks, 24, 60) });
export function readExamWorkspace(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return { text: typeof raw.text === 'string' ? raw.text : '', name: typeof raw.name === 'string' ? raw.name.slice(0, 50) : '', selected: typeof raw.selected === 'string' ? raw.selected : null,
    size: [5, 10, 80].includes(raw.size) ? raw.size : 5, review: raw.review || null, examDate: readExamDate(raw.examDate), ...readSources(raw),
    lists: Array.isArray(raw.lists) ? raw.lists.filter(item => typeof item?.id === 'string' && typeof item.name === 'string' && typeof item.text === 'string').slice(0, 12).map(item => ({ ...item, examDate: readExamDate(item.examDate), ...readSources(item) })) : [] };
}
export const mergeExamSources = (...groups) => [...new Set(groups.flat().filter(Boolean))];

// Whole days from today to the exam (0 = today, negative = already past), or null without a valid date.
export function examDaysLeft(examDate, now = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(examDate || ''));
  if (!match) return null;
  const [year, month, date] = match.slice(1).map(Number), day = new Date(year, month - 1, date);
  if (day.getFullYear() !== year || day.getMonth() !== month - 1 || day.getDate() !== date) return null;
  return Math.round((day - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

// Per-word results from exam rounds, kept per level so progress survives editing, saving or reopening a range.
export const EXAM_PROGRESS_LIMIT = 400;
export const examProgressKey = lv => `eg_exam_progress_${lv}`;
const EXAM_RATINGS = ['again', 'hard', 'good', 'easy'], EXAM_WORD = EXAM_TERM;
export function readExamProgress(raw) {
  const progress = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return progress;
  for (const [word, entry] of Object.entries(raw)) {
    const n = Math.floor(Number(entry?.n) || 0);
    if (!EXAM_WORD.test(word) || n < 1) continue;
    progress[word] = { n, ok: Math.min(3, Math.max(0, Math.floor(Number(entry.ok) || 0))), miss: entry.miss === true,
      sid: typeof entry.sid === 'string' ? entry.sid.slice(0, 80) : '', at: Number.isFinite(entry.at) ? entry.at : 0 };
  }
  return progress;
}
// A miss keeps the word shaky for the rest of that round, even once the learner gets it right later in the same round.
export function recordExamRating(raw, word, rating, { session = '', now = Date.now() } = {}) {
  const progress = readExamProgress(raw), key = examWordKey(word);
  if (!EXAM_WORD.test(key) || !EXAM_RATINGS.includes(rating)) return progress;
  const old = progress[key], sid = String(session || '').slice(0, 80), missed = rating === 'again' || rating === 'hard';
  const stillShaky = !missed && old?.miss && sid && old.sid === sid;
  progress[key] = { n: (old?.n || 0) + 1, ok: missed || stillShaky ? 0 : Math.min(3, (old?.ok || 0) + (rating === 'easy' ? 2 : 1)), miss: missed || !!stillShaky, sid, at: now };
  const words = Object.keys(progress);
  if (words.length > EXAM_PROGRESS_LIMIT) words.sort((a, b) => progress[a].at - progress[b].at).slice(0, words.length - EXAM_PROGRESS_LIMIT).forEach(old => delete progress[old]);
  return progress;
}
export function examWordStatus(entry) {
  if (!entry?.n) return 'new';
  if (entry.miss) return 'again';
  return entry.ok >= 2 ? 'mastered' : 'learning';
}
export function summarizeExamProgress(progress, words) {
  const summary = { total: words.length, new: 0, again: 0, learning: 0, mastered: 0 };
  for (const word of words) summary[examWordStatus(progress?.[examWordKey(word)])]++;
  return { ...summary, practiced: summary.total - summary.new };
}
export const examEntry = (progress, word) => progress?.[examWordKey(word)];
const EXAM_STATUS_ORDER = { again: 0, new: 1, learning: 2, mastered: 3 };
// Shaky words first, then unseen ones, then the least recently practised, so short rounds walk the whole range instead of repeating the same few words.
export function pickExamRound(cards, progress, size, order = list => list) {
  return order([...cards]).map((card, index) => ({ card, index, entry: examEntry(progress, card.w) }))
    .sort((a, b) => EXAM_STATUS_ORDER[examWordStatus(a.entry)] - EXAM_STATUS_ORDER[examWordStatus(b.entry)] || (a.entry?.at || 0) - (b.entry?.at || 0) || a.index - b.index)
    .slice(0, Math.max(0, size)).map(item => item.card);
}
function bounded(promise, timeout, signal) {
  return new Promise(resolve => {
    let ended = false, timer;
    const finish = value => { if (ended) return; ended = true; clearTimeout(timer); signal?.removeEventListener('abort', abort); resolve(value); };
    const abort = () => finish(null);
    if (signal?.aborted) { finish(null); return; }
    signal?.addEventListener('abort', abort, { once: true });
    timer = setTimeout(() => finish(null), Math.max(0, timeout));
    Promise.resolve(promise).then(finish, () => finish(null));
  });
}
// A word picked from a textbook or theme keeps that source's card (its sense, picture and example); others prefer the cloud entry.
export async function resolveExamCards(words, { lookupPreset, lookupCloud, lookupLocal, onProgress, signal, budget = 12000 }) {
  const deadline = Date.now() + budget, cards = Array(words.length); let cursor = 0, done = 0;
  const lookup = async (fn, word) => { try { return await bounded(fn(word), Math.min(4000, Math.max(0, deadline - Date.now())), signal); } catch { return null; } };
  const usable = value => value && typeof value.m === 'string' && value.m.trim() && !value.customMissing;
  const worker = async () => {
    while (cursor < words.length && !signal?.aborted) {
      const index = cursor++, word = words[index];
      let preset = null; try { preset = lookupPreset?.(word) || null; } catch {}
      const [cloud, local] = usable(preset) ? [null, null] : await Promise.all([Date.now() < deadline ? lookup(lookupCloud, word) : null, lookup(lookupLocal, word)]);
      if (signal?.aborted) return;
      const found = usable(preset) ? preset : usable(cloud) ? cloud : usable(local) ? local : null;
      cards[index] = found ? { ...found, w: word } : { w: word, m: '', ph: '', p: '', f: [], c: [], ex: '', ez: '', customMissing: true };
      onProgress?.(++done, words.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, words.length) }, worker));
  return signal?.aborted ? [] : cards;
}
