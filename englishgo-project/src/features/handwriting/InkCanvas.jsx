import { useLayoutEffect, useRef } from 'react';

// Dampen very small movements. Larger jumps, the first two samples and
// the final pen position stay exact, so fast turns don't trail the pointer.
function smoothPoint(last, x, y, pressure, scale, smooth) {
  if (!last || !smooth) return { x, y, pressure };
  const pixels = Math.hypot(x - last.x, y - last.y) * scale;
  const amount = Math.min(1, 0.45 + pixels / 9);
  return {
    x: last.x + amount * (x - last.x),
    y: last.y + amount * (y - last.y),
    pressure: last.pressure + (pressure - last.pressure) * 0.45,
  };
}

function drawPoint(ctx, stroke, i) {
  const { points, color, weight } = stroke;
  const p = points[i], previous = points[i - 1], before = points[i - 2];
  const width = weight * p.pressure;
  const mode = stroke.erase ? 'destination-out' : 'source-over';
  if (ctx.globalCompositeOperation !== mode) ctx.globalCompositeOperation = mode;
  ctx.beginPath();
  if (!previous) {
    ctx.fillStyle = color;
    ctx.arc(p.x, p.y, width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Join successive midpoints and extend to the current tip. Do not delay
  // the visible end of a fast stroke by one or more pointer samples.
  if (before) {
    ctx.moveTo((before.x + previous.x) / 2, (before.y + previous.y) / 2);
    ctx.quadraticCurveTo(previous.x, previous.y, (previous.x + p.x) / 2, (previous.y + p.y) / 2);
  } else {
    ctx.moveTo(previous.x, previous.y);
  }
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
}

export function redraw(ctx, ink) {
  ctx.save();
  ctx.resetTransform();
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
  for (const stroke of ink) stroke.points.forEach((_, i) => drawPoint(ctx, stroke, i));
}

export default function InkCanvas({ layout, ink, color, weight, onStroke, onBlocked, label, penOnly, locked, erase = false }) {
  const canvas = useRef(null);
  const active = useRef(null);
  const context = useRef(null);
  const painted = useRef(null);
  const lastPen = useRef(-Infinity);

  useLayoutEffect(() => {
    const { width, height, left, top, scale } = layout;
    const node = canvas.current;
    if (!width || !height) return;
    // Pen-up only hands the live pixels to history. Keep the current frame.
    const last = painted.current;
    painted.current = null;
    if (last && ink.at(-1) === last.stroke && layout === last.layout) return;
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (node.width !== w || node.height !== h) {
      node.width = w;
      node.height = h;
    }
    // The paper and guides sit under this transparent ink layer. Keep it in
    // normal compositing so a low-latency surface cannot obscure the paper.
    const ctx = context.current ??= node.getContext('2d', { alpha: true, desynchronized: false });
    ctx.setTransform(w / width * scale, 0, 0, h / height * scale, w / width * left, h / height * top);
    redraw(ctx, ink);
    if (active.current) {
      active.current.rect = node.getBoundingClientRect();
      active.current.points.forEach((_, i) => drawPoint(ctx, active.current, i));
    }
  }, [layout, ink]);

  function sample(event, final = false) {
    const stroke = active.current;
    const { rect, points, type } = stroke;
    const x = ((event.clientX - rect.left) * layout.width / rect.width - layout.left) / layout.scale;
    const y = ((event.clientY - rect.top) * layout.height / rect.height - layout.top) / layout.scale;
    const last = points.at(-1);
    if (last && last.x === x && last.y === y) return;
    const pressure = type === 'pen' && event.pressure ? 0.5 + event.pressure : last?.pressure || 1;
    points.push(smoothPoint(last, x, y, pressure, layout.scale, !final && points.length > 1));
    drawPoint(context.current, stroke, points.length - 1);
  }

  function start(event) {
    if (!context.current || locked || event.button !== 0) return;
    if (event.pointerType === 'touch') {
      if (active.current || performance.now() - lastPen.current < 450) return;
      if (penOnly) { onBlocked?.(); return; }
    }
    // Let a stylus take over from a resting palm. Ignore further fingers.
    const previous = active.current;
    if (previous && !(previous.type === 'touch' && event.pointerType === 'pen')) return;
    if (previous) {
      if (canvas.current.hasPointerCapture(previous.id)) canvas.current.releasePointerCapture(previous.id);
      redraw(context.current, ink);
    }
    const rect = canvas.current.getBoundingClientRect();
    active.current = { id: event.pointerId, type: event.pointerType, rect, color, weight, erase, points: [], rawTime: -1 };
    canvas.current.setPointerCapture(event.pointerId);
    canvas.current.dataset.writing = 'true';
    sample(event);
  }

  function move(event) {
    const stroke = active.current;
    if (!stroke || event.pointerId !== stroke.id) return;
    // Browsers that send raw samples also include them in pointermove.
    // Consume them once. Other browsers just use coalesced pointermove.
    const raw = event.type === 'pointerrawupdate';
    const batch = event.getCoalescedEvents?.();
    const points = batch?.length ? batch : [event];
    for (const point of points) {
      if (raw || point.timeStamp == null || point.timeStamp > stroke.rawTime) sample(point);
    }
    if (raw) stroke.rawTime = event.timeStamp;
  }

  useLayoutEffect(() => {
    const node = canvas.current;
    node.addEventListener('pointerrawupdate', move, { passive: true });
    node.addEventListener('pointermove', move, { passive: true });
    return () => {
      node.removeEventListener('pointerrawupdate', move);
      node.removeEventListener('pointermove', move);
    };
  }, [layout]);

  function end(event) {
    if (event.pointerId !== active.current?.id) return;
    if (active.current.type === 'pen') lastPen.current = performance.now();
    if (event.type === 'pointerup') sample(event, true);
    const { color, weight, erase, points } = active.current;
    active.current = null;
    delete canvas.current.dataset.writing;
    if (event.type === 'pointercancel') {
      redraw(context.current, ink);
      return;
    }
    const stroke = { color, weight, points, ...(erase && { erase: true }) };
    painted.current = { stroke, layout };
    if (onStroke(stroke) === false) {
      painted.current = null;
      redraw(context.current, ink);
    }
  }

  return <canvas ref={canvas} aria-label={label}
    onPointerDown={start} onPointerUp={end}
    onPointerCancel={end} onLostPointerCapture={end}
    onContextMenu={event => event.preventDefault()} />;
}
