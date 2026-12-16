import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { composeText } from './letters.js';
import { practiceText, splitText } from './practice.js';
import { traceProgress } from './guide.js';
import Handwriting from './Handwriting.jsx';
import InkCanvas from './InkCanvas.jsx';

describe('writing guides', () => {
  it('provides actual pen paths for both cases and styles, joining lowercase runs before dotting', () => {
    for (const letter of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const plain = composeText(letter, false), joined = composeText(letter, true);
      expect(joined.strokes).not.toEqual(plain.strokes);
      for (const model of [plain, joined]) {
        expect(model.width).toBeGreaterThan(0);
        expect(model.strokes.length).toBeGreaterThan(0);
        for (const d of model.strokes) expect(d).toMatch(/^M[-.\d ]+([LCQ][-.\d ]+)+$/);
      }
    }
    expect(composeText('apple', true).strokes).toHaveLength(1);
    expect(composeText('little', true).strokes).toHaveLength(4);
    expect(composeText('apple pie', true).strokes).toHaveLength(3);
    expect(composeText('A', false).strokes).toHaveLength(3);
  });

  it('accepts only drawable text and preserves letters through splitting', () => {
    expect(practiceText('  I’m   Sam! ')).toBe("I'm Sam!");
    for (const value of ['??', '123', '你', '💛', 'a'.repeat(25), null]) expect(practiceText(value)).toBe('');
    for (const text of ['Hello world!', 'extraordinary', 'Take it easy.', 'friend']) {
      const parts = splitText(text);
      expect(parts.join('').replaceAll(' ', '')).toBe(text.replaceAll(' ', ''));
      expect(parts.every(part => part.length <= 6)).toBe(true);
    }
  });

  it('counts interpolated ink but requires the dot, rejects stray lines, and never awards an empty page', () => {
    const line = { points: Array.from({length: 21}, (_, i) => ({ x: 0, y: i * 3 })) };
    const dot = { points: [{x: 0, y: -22}] };
    const guide = [line, dot];
    const stroke = { points: [line.points[0], line.points.at(-1)] };
    expect(traceProgress(guide, [])).toMatchObject({ percent: 0, complete: false });
    expect(traceProgress(guide, [stroke])).toMatchObject({ complete: false, hint: dot.points[0] });
    expect(traceProgress(guide, [stroke, dot])).toMatchObject({ percent: 100, complete: true });
    expect(traceProgress(guide, [stroke, dot, {points: [{x: 90,y: 0},{x: 90,y: 140}]}]))
      .toMatchObject({ outside: true, complete: false });
  });
});

const click = name => fireEvent.click(screen.getByRole('button', { name }));
function start(lv) {
  return render(<Handwriting lv={lv} words={[]} onXp={vi.fn()} onBack={vi.fn()} speak={vi.fn()} stopSpeech={vi.fn()} />);
}

it.each(['elementary', 'junior', 'senior'])('selects a suitable default for %s and allows changes', lv => {
  start(lv);
  expect(screen.getByRole('button', { name: lv === 'elementary' ? '正楷' : '草寫' })).toHaveAttribute('aria-pressed', 'true');
  click('大寫');
  expect(screen.getByLabelText('在四線格練習書寫 A')).toBeInTheDocument();
  click('上一題');
  expect(screen.getByLabelText('在四線格練習書寫 Z')).toBeInTheDocument();
  click('小寫');
  click('下一題');
  expect(screen.getByLabelText('在四線格練習書寫 b')).toBeInTheDocument();
});

it('keeps the pad mounted during fullscreen fallback and keeps coaching for the next word', () => {
  start('elementary');
  const canvas = screen.getByLabelText('在四線格練習書寫 apple');
  click('全螢幕書寫');
  expect(screen.getByRole('button', {name:'退出全螢幕'})).toBeInTheDocument();
  expect(screen.getByLabelText('在四線格練習書寫 apple')).toBe(canvas);
  fireEvent.keyDown(document, {key:'Escape'});
  expect(screen.getByRole('button', {name:'全螢幕書寫'})).toBeInTheDocument();
  click('逐筆跟寫');
  click('防誤觸');
  click('下一題');
  expect(screen.getByRole('button', {name:'逐筆跟寫'})).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', {name:'只用筆'})).toHaveAttribute('aria-pressed', 'true');
  click('逐筆跟寫');
  expect(screen.getByRole('button', {name:'隱藏字帖'})).toBeInTheDocument();
});

it('keeps the board when custom text is invalid and splits long words on request', () => {
  start('junior');
  click('自訂');
  const field = screen.getByLabelText('自訂英文');
  fireEvent.change(field, {target: {value: '123'}});
  click('開始寫');
  expect(screen.getByRole('alert')).toBeInTheDocument();
  fireEvent.change(field, {target: {value: 'Keep going!'}});
  click('開始寫');
  click('分段寫');
  expect(screen.getByLabelText('在四線格練習書寫 Keep')).toBeInTheDocument();
  click('下一段');
  expect(screen.getByLabelText('在四線格練習書寫 going!')).toBeInTheDocument();
  click('完整寫');
  expect(screen.getByLabelText('在四線格練習書寫 Keep going!')).toBeInTheDocument();
});

it('captures coalesced pen points in guide coordinates, ignoring other fingers and duplicate end events', () => {
  const stroke = vi.fn();
  const context = {
    save: vi.fn(), resetTransform: vi.fn(), restore: vi.fn(), clearRect: vi.fn(),
    setTransform: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(),
    moveTo: vi.fn(), quadraticCurveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(),
  };
  const browserCanvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function () {
    context.canvas = this;
    return context;
  });
  try {
    const layout = { left: 100, top: 20, width: 600, height: 300, scale: 2 };
    render(<InkCanvas layout={layout} ink={[]} weight={5} color="blue" onStroke={stroke} label="書寫" />);
    expect(browserCanvas).toHaveBeenCalledWith('2d', { alpha: true, desynchronized: false });
    const node = screen.getByLabelText('書寫');
    node.setPointerCapture = vi.fn();
    node.getBoundingClientRect = () => ({ left: 20, top: 10, width: 600, height: 300 });
    const dispatch = (name, props = {}) => fireEvent(node, Object.assign(new Event(name, { bubbles: true }), {
      pointerId: 1, pointerType: 'pen', button: 0, clientX: 120, clientY: 30, ...props,
    }));
    dispatch('pointerdown');
    dispatch('pointerdown', {pointerId: 2, pointerType: 'touch'});
    dispatch('pointermove', {getCoalescedEvents: () => [
      {clientX: 122, clientY: 32, pressure: 0.3}, {clientX: 126, clientY: 38, pressure: 0.8},
    ]});
    expect(node.setPointerCapture).toHaveBeenCalledExactlyOnceWith(1);
    expect(context.lineTo).toHaveBeenLastCalledWith(3, 4);
    expect(stroke).not.toHaveBeenCalled();
    dispatch('pointerup', {clientX: 130, clientY: 40});
    dispatch('lostpointercapture');
    expect(stroke).toHaveBeenCalledTimes(1);
    const {points} = stroke.mock.calls[0][0];
    expect(points.map(({x,y}) => [x,y])).toEqual([[0,0],[1,1],[3,4],[5,5]]);
    expect(points[1].pressure).toBeLessThan(points[2].pressure);
    dispatch('pointerdown');
    dispatch('pointerrawupdate', {clientX: 140, clientY: 50});
    dispatch('pointermove', {getCoalescedEvents: () => [
      {clientX: 124, clientY: 34, timeStamp: 0}, {clientX: 140, clientY: 50, timeStamp: 0},
    ]});
    dispatch('pointerup', {clientX: 160, clientY: 70});
    expect(stroke.mock.calls[1][0].points.map(({x,y}) => [x,y])).toEqual([[0,0],[10,10],[20,20]]);
    dispatch('pointerdown');
    dispatch('pointercancel');
    expect(stroke).toHaveBeenCalledTimes(2);
    expect(node.dataset.writing).toBeUndefined();
  } finally {
    browserCanvas.mockRestore();
  }
});
