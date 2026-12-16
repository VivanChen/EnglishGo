// All measurements are in letter units (50 per rule), independent of the
// device's pixel ratio. Sample the actual SVG once, outside the drawing loop.
export function measureGuide(paths) {
  let duration = 0;
  const strokes = paths.map(path => {
    const length = path.getTotalLength();
    const steps = Math.ceil(length / 3);
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const { x, y } = path.getPointAtLength(length * i / steps);
      return { x, y };
    });
    const time = Math.max(160, length * 5.5);
    const start = duration;
    duration += time + 230;
    return { points, start, time, length };
  });
  return { strokes, duration };
}

// Bucket guide samples by proximity. A pen segment only needs to check
// neighboring buckets, even for a whole cursive word with many loops.
export function traceProgress(guide, ink) {
  const radius = 10;
  const cells = new Map();
  const hits = new Set();
  let total = 0, traveled = 0, close = 0;
  const cell = n => Math.floor(n / radius);
  for (const { points } of guide) {
    total += points.length;
    for (const point of points) {
      const key = cell(point.x) + ',' + cell(point.y);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(point);
    }
  }
  function visit(x, y, distance) {
    let near = false;
    for (let i = cell(x) - 1; i <= cell(x) + 1; i++) {
      for (let j = cell(y) - 1; j <= cell(y) + 1; j++) {
        const bucket = cells.get(i + ',' + j);
        if (!bucket) continue;
        for (const p of bucket) {
          if ((p.x - x) ** 2 + (p.y - y) ** 2 <= radius ** 2) {
            hits.add(p);
            near = true;
          }
        }
      }
    }
    traveled += distance;
    if (near) close += distance;
  }
  for (const { points } of ink) {
    visit(points[0].x, points[0].y, 1);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.ceil(distance / 4);
      for (let n = 1; n <= steps; n++) {
        visit(a.x + (b.x - a.x) * n / steps, a.y + (b.y - a.y) * n / steps, distance / steps);
      }
    }
  }
  const coverage = total ? hits.size / total : 0;
  const outside = traveled > 12 && close < traveled * 0.6;
  // A long stroke shouldn't compensate for skipping a dot or a crossbar.
  const missing = guide.find(({ points }) =>
    points.filter(p => hits.has(p)).length < points.length * 0.6);
  const complete = coverage >= 0.86 && !missing && !outside;
  const next = missing || guide.find(({ points }) => points.some(p => !hits.has(p)));
  let hint = null;
  if (!complete && next) {
    const i = next.points.findIndex(p => !hits.has(p));
    const { x, y } = next.points[i];
    const ahead = next.points[i + 6];
    hint = { x, y };
    if (ahead && !hits.has(ahead)) {
      hint.angle = Math.atan2(ahead.y - y, ahead.x - x) * 180 / Math.PI;
    }
  }
  return {
    percent: Math.floor(coverage * 100), outside, complete,
    hint,
  };
}
