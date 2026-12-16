import { IMAGE_LIMIT } from './transcriptionPrompt.js';

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return canvas;
}

async function toJpeg(canvas) {
  for (const quality of [0.93, 0.81, 0.66]) {
    const file = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (file?.type === 'image/jpeg' && file.size && file.size <= IMAGE_LIMIT) return file;
  }
  throw new Error('無法壓縮這一頁，請裁小一點或換一張照片。');
}

// Re-encode the displayed orientation on a new canvas. Only its pixels, never
// the original filename, EXIF or GPS metadata, go to storage or a provider.
export async function preparePhoto(file, { rotate = false, crop } = {}) {
  if (!file || !/^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(file.type)) {
    throw new Error('請選擇 JPG、PNG 或 WebP 照片。');
  }
  if (file.size > 20 * 1024 * 1024) throw new Error('這張照片超過 20 MB，請縮小後再選一次。');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); }
    catch { throw new Error('無法開啟這張照片，請換成 JPG 或 PNG。'); }
    const { naturalWidth: w, naturalHeight: h } = img;
    const { left, top, right, bottom } = crop || { left: 0, top: 0, right: 1, bottom: 1 };
    const width = w * (right - left), height = h * (bottom - top);
    const scale = Math.min(1, 1920 / Math.max(width, height));
    if (Math.min(width, height) * scale < 32) throw new Error('範圍太小，請保留完整的文字。');
    const canvas = surface((rotate ? height : width) * scale, (rotate ? width : height) * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    if (rotate) {
      ctx.translate(canvas.width, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.drawImage(img, left * w, top * h, width, height, 0, 0, width * scale, height * scale);
    return await toJpeg(canvas);
  } finally { URL.revokeObjectURL(url); }
}

export const PAPER_HEIGHT = 560;

// Render the vector strokes at full resolution, independently of the current
// viewport. The four-line guides are deliberately omitted for recognition.
export async function handwritingImage(page, redraw) {
  const canvas = surface(page.width * 2, PAPER_HEIGHT * 2);
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  redraw(ctx, page.ink);
  const thumbnail = surface(240, 140);
  const test = thumbnail.getContext('2d');
  test.drawImage(canvas, 0, 0, 240, 140);
  const data = test.getImageData(0, 0, 240, 140).data;
  if (!data.some((value, index) => index % 4 === 3 && value > 0)) {
    throw new Error('這一頁還沒有筆跡，先試著寫一句英文。');
  }
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, page.width, PAPER_HEIGHT);
  return toJpeg(canvas);
}
