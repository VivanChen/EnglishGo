export const maxLength = 24;

export function practiceText(value) {
  if (typeof value !== 'string') return '';
  const text = value.trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
  return text.length <= maxLength && /^[a-z .,?!'-]+$/i.test(text) && /[a-z]/i.test(text) ? text : '';
}

export function splitText(text) {
  if (text.length <= 6) return [text];
  const parts = [];
  for (const word of text.split(' ')) {
    // Keep words intact when possible and avoid an isolated last letter.
    if (parts.length && parts.at(-1).length + word.length < 6) {
      parts[parts.length - 1] += ' ' + word;
      continue;
    }
    const count = Math.ceil(word.length / 6);
    for (let i = 0; i < count; i++) {
      parts.push(word.slice(Math.round(word.length * i / count), Math.round(word.length * (i + 1) / count)));
    }
  }
  return parts;
}
