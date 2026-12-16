import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { WIDTH, HEIGHT, portfolioPages } from './portfolioLayout.js';
import { essayPaper } from './essayPaper.js';

const css = {
  body: 'SIZEpx "Times New Roman", serif',
  bold: 'bold SIZEpx "Times New Roman", serif',
  brand: 'bold SIZEpx Arial, sans-serif',
  sans: 'SIZEpx Arial, sans-serif',
};
const cssFont = ({ font, size }) => css[font].replace('SIZE', String(size));
const pdfColor = hex => rgb(...hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255));

async function png(canvas) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Canvas unavailable');
  return blob.arrayBuffer();
}

function paintText(ctx, row, x, y) {
  ctx.save();
  ctx.font = cssFont(row);
  ctx.fillStyle = row.color;
  ctx.translate(x, y);
  const width = ctx.measureText(row.value).width;
  if (width > 0) ctx.scale(row.length / width, 1);
  ctx.fillText(row.value, 0, 0);
  ctx.restore();
}

function renderPreview(canvas, paper, rows) {
  const scale = Math.min(3, canvas.clientWidth * (window.devicePixelRatio || 1) / WIDTH);
  canvas.width = Math.round(WIDTH * scale);
  canvas.height = Math.round(HEIGHT * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(paper, 0, 0, WIDTH, HEIGHT);
  for (const row of rows) {
    if (row.top != null) {
      ctx.fillStyle = row.color;
      ctx.fillRect(52, row.top, WIDTH - 104, row.weight);
    } else paintText(ctx, row, row.x, row.baseline);
  }
}

// PDF standard fonts keep English searchable. For Chinese titles or other
// unsupported glyphs render only the affected line using the device's fonts.
async function drawFallback(doc, page, row) {
  const scale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((row.length + 8) * scale);
  canvas.height = Math.ceil(row.size * 1.85 * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const baseline = row.size * 1.3;
  paintText(ctx, row, 4, baseline);
  const image = await doc.embedPng(await png(canvas));
  page.drawImage(image, {
    x: row.x - 4, y: HEIGHT - row.baseline + baseline - canvas.height / scale,
    width: canvas.width / scale, height: canvas.height / scale,
  });
}

export async function createPortfolio(data, signal) {
  signal.throwIfAborted();
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.setCreator('EnglishGo');
  doc.setTitle(data.title);
  const fonts = {
    body: await doc.embedFont(StandardFonts.TimesRoman),
    bold: await doc.embedFont(StandardFonts.TimesRomanBold),
    sans: await doc.embedFont(StandardFonts.Helvetica),
    brand: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const supported = new Set(fonts.body.getCharacterSet());
  const native = value => Array.from(value).every(c => supported.has(c.codePointAt(0)));
  const measure = document.createElement('canvas').getContext('2d');
  const width = (value, font, size) => {
    if (native(value)) return fonts[font].widthOfTextAtSize(value, size);
    measure.font = cssFont({ font, size });
    return measure.measureText(value).width;
  };
  const pages = portfolioPages(data, width);
  const paper = essayPaper(data.style);
  const background = await doc.embedPng(await png(paper));
  for (const rows of pages) {
    signal.throwIfAborted();
    const page = doc.addPage([WIDTH, HEIGHT]);
    page.drawImage(background, { x: 0, y: 0, width: WIDTH, height: HEIGHT });
    for (const row of rows) {
      if (row.top != null) {
        page.drawRectangle({ x: 52, y: HEIGHT - row.top - row.weight, width: WIDTH - 104,
          height: row.weight, color: pdfColor(row.color) });
      } else if (native(row.value)) {
        page.drawText(row.value, { x: row.x, y: HEIGHT - row.baseline, font: fonts[row.font],
          size: row.size, color: pdfColor(row.color) });
      } else {
        signal.throwIfAborted();
        await drawFallback(doc, page, row);
      }
    }
  }
  signal.throwIfAborted();
  const bytes = await doc.save();
  const file = new File([bytes], data.filename, { type: 'application/pdf' });
  return {
    file, count: pages.length,
    preview: (canvas, index) => renderPreview(canvas, paper, pages[index]),
  };
}
