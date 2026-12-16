export function makeWork({ title, text, words, level, topicId }, now = new Date()) {
  const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  return {
    title: title.trim() || 'My Writing',
    text: text.trim(), words, level, date,
    filename: 'EnglishGo-' + topicId + '-' + date + '.pdf',
  };
}

export function canSharePdf(file) {
  try {
    return !!file && typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [file] });
  } catch { return false; }
}

export function shareText(work) {
  return work.title + '\n\n' + work.text;
}

export function lineUrl(work, platform = navigator) {
  const mobile = /Android|iPhone|iPad|iPod/i.test(platform.userAgent) ||
    (/Mac/i.test(platform.platform) && platform.maxTouchPoints > 1);
  if (!mobile) return null;
  // Conservative URL budget. Use the clipboard for long drafts instead of
  // truncating them or relying on OS-specific URL limits.
  try {
    const url = 'https://line.me/R/share?text=' + encodeURIComponent(shareText(work));
    return url.length <= 1800 ? url : null;
  } catch { return null; }
}

export function downloadPdf(file) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  try { link.click(); }
  finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
