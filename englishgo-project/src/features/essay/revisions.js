export const VERSION_LIMIT = 5;
export const MAX_LENGTH = 5000;

export function keepVersion(versions, text, title, review, now = Date.now()) {
  if (!text.trim()) return versions;
  const other = versions.filter(v => v.text !== text || v.title !== title);
  const previous = versions.find(v => v.text === text && v.title === title);
  const match = review?.source === text && review.title === title ? review : previous?.review;
  const entry = { text, title, at: now };
  if (match) entry.review = { ...match, applied: [] };
  return [entry, ...other].slice(0, VERSION_LIMIT);
}

export function cachedReview(draft, title, provider) {
  return [draft.review, ...draft.versions.map(item => item.review)]
    .find(review => review?.source === draft.text && review.title === title && review.provider === provider);
}

// An AI quote must match the manuscript exactly. Avoid selecting "he" inside "she".
export function findQuotes(source, quote) {
  const hits = [];
  if (!quote) return hits;
  const letter = /[a-z0-9]/i;
  for (let at = source.indexOf(quote); at !== -1; at = source.indexOf(quote, at + 1)) {
    if (letter.test(quote[0]) && letter.test(source[at - 1] || '')) continue;
    if (letter.test(quote.at(-1)) && letter.test(source[at + quote.length] || '')) continue;
    hits.push(at);
  }
  return hits;
}

// Use positions from the submitted text. An edit must never shift a subsequent
// replace onto another occurrence, even when suggestions contain the same words.
export function revisionPlan(review, text, title) {
  const { source, edits } = review;
  const rows = edits.map((edit, index) => {
    const hits = findQuotes(source, edit.before);
    return { ...edit, index, from: hits[0], to: hits[0] + edit.before.length, unique: hits.length === 1 };
  });
  const chosen = rows.filter(row => row.unique && review.applied?.includes(row.index))
    .sort((a, b) => a.from - b.from);
  const overlaps = (row, list) => list.some(other => row.from < other.to && row.to > other.from);
  function render(list) {
    return [...list].sort((a, b) => b.from - a.from).reduce((result, row) =>
      result.slice(0, row.from) + row.after + result.slice(row.to), source);
  }
  const inSync = title === review.title && render(chosen) === text &&
    !chosen.some((row, index) => overlaps(row, chosen.slice(0, index)));
  return rows.map(row => {
    const active = inSync && chosen.includes(row);
    const target = active ? row.after : row.before;
    const locations = findQuotes(text, target);
    const result = { ...row, active, locations, target };
    if (!inSync) return { ...result, hint: '草稿已手動修改，請對照目前的文字。' };
    if (!row.unique) return { ...result, hint: '原句有多處相似文字，請自行選擇要改的位置。' };
    if (!active && overlaps(row, chosen)) return { ...result, hint: '這段已採用另一項建議。' };
    const next = active ? chosen.filter(other => other !== row) : [...chosen, row];
    const revised = render(next);
    if (revised.length > MAX_LENGTH) return { ...result, hint: '改完會超過長度上限，請先精簡內容。' };
    const start = row.from + chosen.filter(other => other.to <= row.from)
      .reduce((delta, other) => delta + other.after.length - other.before.length, 0);
    return {
      ...result, locations: [start], revised, applied: next.map(other => other.index),
    };
  });
}

export function downloadDraft(title, text, filename) {
  const file = new Blob(['\uFEFF', title ? title + '\r\n\r\n' : '', text.replaceAll('\n', '\r\n')], {
    type: 'text/plain;charset=utf-8',
  });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename + '.txt';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
