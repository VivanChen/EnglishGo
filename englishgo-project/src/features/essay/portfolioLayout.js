export const WIDTH = 595.28;
export const HEIGHT = 841.89;
const LEFT = 52;
const COLUMN = WIDTH - LEFT * 2;

function wrap(text, limit, width) {
  const lines = [];
  let line = '';
  for (const token of text.match(/\s+|[^\s]+/gu) || []) {
    if (line && width(line + token) > limit) {
      if (line.trim()) lines.push(line.trimEnd());
      line = '';
    }
    if (!line && !token.trim()) continue;
    if (width(token) <= limit) {
      line += token;
      continue;
    }
    // A custom title or word can be wider than the whole column.
    for (const char of token) {
      if (line && width(line + char) > limit) { lines.push(line); line = ''; }
      line += char;
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

export function portfolioPages(work, width, spacing = 1.65) {
  const { title, text, words, date, level, style } = work;
  const colored = style === 'flight';
  const ink = colored ? '#173e39' : '#212c32';
  const accent = colored ? '#17735e' : '#445464';
  const muted = colored ? '#476b61' : '#586570';
  const bodySize = { elementary: 17.5, junior: 15, senior: 13.5 }[level] || 15;
  const leading = bodySize * spacing;
  const titleWidth = colored ? 336 : COLUMN;
  const titleSize = [30, 27, 24, 21].find(n => width(title, 'bold', n) <= titleWidth) || 21;
  const headings = wrap(title, titleWidth, s => width(s, 'bold', titleSize));
  const end = colored ? 695 : 752;
  const pages = [];
  let page, y;
  function write(value, x, baseline, font, size, color, alignRight = false) {
    const length = width(value, font, size);
    page.push({ value, x: alignRight ? x - length : x, baseline, font, size, color, length });
  }
  function rule(top, color, weight = 0.65) { page.push({ top, color, weight }); }
  function startPage() {
    page = [];
    pages.push(page);
    write('EnglishGo', LEFT, 53, 'brand', 15, ink);
    write('WRITING PORTFOLIO', 150, 52, 'brand', 9, accent);
    let metaY = 98;
    if (pages.length === 1) {
      let baseline = 108;
      for (const line of headings) {
        write(line, LEFT, baseline, 'bold', titleSize, ink);
        baseline += titleSize * 1.18;
      }
      metaY = baseline - titleSize * 1.18 + 29;
    } else {
      write('Continued', LEFT, 96, 'bold', 22, ink);
      metaY = 123;
    }
    write(date, LEFT, metaY, 'sans', 11, muted);
    write(words + (words === 1 ? ' word' : ' words'), LEFT + 106, metaY, 'brand', 11, accent);
    const lineY = Math.max(colored ? 167 : 145, metaY + 22);
    rule(lineY, colored ? '#95bdb0' : '#76838c', 0.9);
    y = lineY + leading + 10;
  }

  startPage();
  const blocks = text.trim().replace(/\r\n?/g, '\n').split(/(\n\s*\n|\n)/);
  for (const block of blocks) {
    if (!block.trim()) {
      if (block.includes('\n\n') || /\n\s+\n/.test(block)) y += leading * 0.48;
      continue;
    }
    const lines = wrap(block.replace(/\t/g, '    '), COLUMN, s => width(s, 'body', bodySize));
    for (let i = 0; i < lines.length; i++) {
      const left = lines.length - i;
      const room = Math.floor((end - y) / leading) + 1;
      // Avoid leaving a paragraph's first or last line alone at a page break.
      if (room < 1 || (i === 0 && room === 1 && left > 1) || (left === 2 && room === 1)) startPage();
      write(lines[i], LEFT, y, 'body', bodySize, ink);
      if (colored && level === 'elementary') rule(y + 7, '#d2e3df', 0.5);
      y += leading;
    }
  }
  // Try a slightly tighter setting once before printing a nearly empty sheet.
  if (spacing === 1.65 && pages.length > 1 && page.filter(row => row.font === 'body').length <= 2) {
    const compact = portfolioPages(work, width, 1.5);
    if (compact.length < pages.length) return compact;
  }
  pages.forEach((p, index) => {
    page = p;
    if (!colored) rule(777, '#99a4ac');
    write('ENGLISHGO    /    MY ESSAY', LEFT, 803, 'brand', 9, ink);
    write(String(index + 1).padStart(2, '0') + '   /   ' + String(pages.length).padStart(2, '0'),
      WIDTH - LEFT, 803, 'brand', 10, ink, true);
  });
  return pages;
}
