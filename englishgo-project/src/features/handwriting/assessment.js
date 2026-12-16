// Work in four-line units. Each band is 50 units, regardless of screen size.
// Equal distances along the ink make pauses and sampling rate irrelevant.
function resample(points, count) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
  }
  const length = lengths.at(-1);
  if (!length) return { length, samples: Array(count).fill(points[0]) };
  let j = 1;
  const samples = Array.from({ length: count }, (_, i) => {
    const at = i * length / (count - 1);
    while (j < points.length - 1 && lengths[j] < at) j++;
    const t = (at - lengths[j - 1]) / (lengths[j] - lengths[j - 1] || 1);
    const a = points[j - 1], b = points[j];
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  });
  return { length, samples };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pointsOutOf100 = n => Math.max(0, Math.min(100, Math.round(n)));

function direction(first, last) {
  const x = last.x - first.x, y = last.y - first.y;
  if (Math.abs(x) > 3 * Math.abs(y)) return x > 0 ? '向右' : '向左';
  if (Math.abs(y) > 3 * Math.abs(x)) return y > 0 ? '向下' : '向上';
  return `往${x > 0 ? '右' : '左'}${y > 0 ? '下' : '上'}`;
}

// A wider loop early in a cursive word changes the fraction of the stroke
// at which every later letter occurs. Allow a small local shift in arc
// length without letting the match jump to another letter or go backwards.
function alignedError(points, samples, dx, dy, reverse) {
  const reach = Math.min(12, Math.floor(points.length / 24));
  let sum = 0, previous = 0;
  for (let i = 0; i < points.length; i++) {
    let best = Infinity;
    const lower = Math.max(previous, i - reach);
    const upper = Math.min(points.length - 1, i + reach);
    for (let j = lower; j <= upper; j++) {
      const p = samples[reverse ? samples.length - 1 - j : j];
      const error = Math.hypot(p.x - dx - points[i].x, p.y - dy - points[i].y) + Math.abs(i - j) * 0.25;
      if (error < best) { best = error; previous = j; }
    }
    sum += best;
  }
  return sum / points.length;
}

export function assessStroke(target, stroke) {
  const { points, length } = target;
  const first = points[0], last = points.at(-1);
  const { samples, length: traveled } = resample(stroke.points, points.length);
  const start = distance(first, samples[0]), end = distance(last, samples.at(-1));
  const dot = length < 5;
  let forward = 0, backward = 0, dx = 0, dy = 0;
  for (let i = 0; i < points.length; i++) {
    forward += distance(points[i], samples[i]);
    backward += distance(points[i], samples.at(-1 - i));
    dx += samples[i].x - points[i].x;
    dy += samples[i].y - points[i].y;
  }
  dx /= points.length;
  dy /= points.length;
  // Check the interior too. On an O the endpoints alone give no direction.
  const reverse = !dot && backward + 3 * points.length < forward && backward < forward * 0.72;
  const ratio = traveled / Math.max(1, length);
  const shapeError = alignedError(points, samples, dx, dy, reverse);
  const shift = Math.hypot(dx, dy);
  const position = pointsOutOf100(100 - 3 * shift);
  const shape = pointsOutOf100(100 - shapeError * 4 - (dot ? Math.max(0, traveled - 4) : Math.abs(1 - ratio) * 28));
  let tip = '';
  if (dot) {
    if (start > 11 || end > 11 || traveled > 14) tip = '在橘點輕點一下就好。';
  } else if (reverse) {
    tip = `方向反了，從橘點${direction(first, points[Math.min(5, points.length - 1)])}寫。`;
  } else if (shift > 11 && shapeError < 7 && ratio > 0.8 && ratio < 1.25) {
    const move = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '左' : '右') : (dy > 0 ? '上' : '下');
    tip = `整筆往${move}移一點，對齊字帖。`;
  } else if (start > 16) {
    tip = '從橘點開始，順著箭頭寫。';
  } else if (ratio < 0.72 || (end > 16 && ratio < 1)) {
    const goal = last.y >= 145 ? '最下面的藍線' : Math.abs(last.y - 100) < 2 ? '紅色底線' : '虛線的終點';
    tip = `再寫長一點，寫到${goal}。`;
  } else if (ratio > 1.55 || end > 16) {
    tip = '到虛線終點就停筆，再試一次。';
  } else if (shapeError > 11 || shift > 11) {
    tip = '沿著字帖的虛線慢慢寫。';
  } else if (length > 15 && shape < 55) {
    tip = '慢一點，讓線條更貼近字帖。';
  }
  return { shape, position, reverse, tip, accepted: !tip };
}

// In free practice, a different stroke order shouldn't also cost shape
// and placement points. Pair strokes by their endpoints in either direction.
function closestPath(guide, stroke, used) {
  const start = stroke.points[0], end = stroke.points.at(-1);
  let best = Infinity, index = -1;
  for (let i = 0; i < guide.length; i++) {
    if (used.has(i)) continue;
    const { points } = guide[i], a = points[0], b = points.at(-1);
    const error = Math.min(distance(start, a) + distance(end, b), distance(start, b) + distance(end, a));
    if (error < best) { index = i; best = error; }
  }
  return index;
}

export function writingReport(guide, ink, joined) {
  if (!guide.length || !ink.length) return null;
  const count = Math.min(guide.length, ink.length);
  const used = new Set();
  let shape = 0, position = 0, matched = 0, advice = '';
  for (let i = 0; i < count; i++) {
    const index = closestPath(guide, ink[i], used);
    used.add(index);
    const result = assessStroke(guide[index], ink[i]);
    shape += result.shape;
    position += result.position;
    if (index === i && !result.reverse && result.position > 40) matched++;
    if (advice) continue;
    if (index !== i) advice = `第 ${i + 1} 筆先寫成了第 ${index + 1} 筆，試試逐筆跟寫。`;
    else if (result.tip) advice = `第 ${i + 1} 筆${result.tip}`;
  }
  if (ink.length > guide.length) {
    advice = joined ? '試著把連筆的部分一口氣寫完，最後再補點和橫線。' : '多抬了幾次筆，看看示範在哪裡停筆。';
  } else if (ink.length < guide.length && !advice && guide[count].length < 5) {
    advice = '下一筆是小圓點，在橘點輕點一下。';
  }
  return {
    shape: pointsOutOf100(shape / count), position: pointsOutOf100(position / count),
    matched, total: guide.length, advice,
  };
}
