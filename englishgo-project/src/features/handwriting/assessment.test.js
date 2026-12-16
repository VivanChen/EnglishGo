import { describe, expect, it } from 'vitest';
import { assessStroke, writingReport } from './assessment.js';

function line(x, from, to) {
  const length = Math.abs(to - from);
  return { length, points: Array.from({ length: length + 1 }, (_, n) =>
    ({ x, y: from + (to - from) * n / length })) };
}
const stem = line(10, 50, 150);
const dot = line(10, 20, 21);

describe('stroke coaching', () => {
  it('measures ink by distance, not the number of pointer events', () => {
    expect(assessStroke(stem, {points: [stem.points[0], stem.points.at(-1)]}))
      .toMatchObject({accepted: true, shape: 100, position: 100});
    expect(assessStroke(stem, line(12, 51, 148)).accepted).toBe(true);
  });

  it('scores shape independently from alignment and suggests how to move', () => {
    const result = assessStroke(stem, line(30, 50, 150));
    expect(result.shape).toBe(100);
    expect(result.position).toBeLessThan(60);
    expect(result.tip).toContain('往左');
    expect(result.accepted).toBe(false);
    expect(assessStroke(stem, line(10, 50, 100)).tip).toContain('最下面的藍線');
  });

  it('recognizes backwards pen movement even for a closed loop', () => {
    const loop = {length: 125, points: Array.from({length: 43}, (_, i) => ({
      x: Math.sin(i * Math.PI / 21) * 20, y: Math.cos(i * Math.PI / 21) * 20,
    }))};
    expect(assessStroke(loop, loop).accepted).toBe(true);
    expect(assessStroke(loop, {points: [...loop.points].reverse()}))
      .toMatchObject({reverse: true, accepted: false});
    expect(assessStroke(stem, line(10, 150, 50)).tip).toContain('向下');
  });

  it('accepts a tap as a dot but not as a long stroke', () => {
    const tap = { points: [dot.points[0]] };
    expect(assessStroke(dot, tap).accepted).toBe(true);
    expect(assessStroke(stem, {points: [stem.points[0]]}).accepted).toBe(false);
    expect(assessStroke(dot, stem).accepted).toBe(false);
  });

  it('distinguishes a different order, retracing and pen lifts from a single joined path', () => {
    expect(writingReport([stem, dot], [stem, dot], false))
      .toMatchObject({matched: 2, total: 2, shape: 100, position: 100, advice: ''});
    const reordered = writingReport([stem, dot], [dot, stem], false);
    expect(reordered.advice).toContain('第 2 筆');
    expect(reordered).toMatchObject({matched: 0, position: 100, shape: 100});
    expect(writingReport([stem], [line(10,50,90),line(10,90,150)], true).advice).toContain('連筆');
    expect(assessStroke(stem, {points: [stem.points[0], stem.points.at(-1), stem.points[0], stem.points.at(-1)]}).accepted).toBe(false);
  });
});
