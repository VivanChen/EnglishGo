import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Handwriting from './Handwriting.jsx';

// jsdom lacks SVG path metrics. Supply just the two strokes of lowercase i.
// InkCanvas input sampling is exercised separately with real pointer events.
vi.mock('./InkCanvas.jsx', () => ({
  default: ({ onStroke, ink, locked }) => <div>
    <output data-testid="stroke-count">{ink.length}</output>
    <button disabled={locked} onClick={() => onStroke({ points: [{x:1,y:50},{x:1,y:100}] })}>直線</button>
    <button disabled={locked} onClick={() => onStroke({ points: [{x:1,y:100},{x:1,y:50}] })}>反向</button>
    <button disabled={locked} onClick={() => onStroke({ points: [{x:1,y:27}] })}>加點</button>
  </div>,
}));

const lengths = Object.getOwnPropertyDescriptor(SVGElement.prototype, 'getTotalLength');
const points = Object.getOwnPropertyDescriptor(SVGElement.prototype, 'getPointAtLength');

afterEach(() => {
  if (lengths) Object.defineProperty(SVGElement.prototype, 'getTotalLength', lengths);
  else delete SVGElement.prototype.getTotalLength;
  if (points) Object.defineProperty(SVGElement.prototype, 'getPointAtLength', points);
  else delete SVGElement.prototype.getPointAtLength;
  vi.unstubAllGlobals();
});

it('waits for the current stroke, preserves the free board and awards only once across retries', () => {
  SVGElement.prototype.getTotalLength = function () { return this.previousElementSibling ? 1 : 50; };
  SVGElement.prototype.getPointAtLength = function (at) {
    return {x: 1, y: (this.previousElementSibling ? 27 : 50) + at};
  };
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const onXp = vi.fn();
  render(<Handwriting lv="elementary" words={[]} card={{word: 'i', meaning:'小寫字母'}}
    onBack={vi.fn()} onXp={onXp} speak={vi.fn()} stopSpeech={vi.fn()} />);
  const click = name => fireEvent.click(screen.getByRole('button', { name, exact: true }));
  const count = () => screen.getByTestId('stroke-count').textContent;
  click('直線');
  expect(count()).toBe('1');
  click('逐筆跟寫');
  expect(count()).toBe('0');
  click('暫停');
  click('繼續');
  click('反向');
  expect(screen.getByText(/方向反了/)).toBeVisible();
  expect(count()).toBe('0');
  click('重看這筆');
  click('直線');
  expect(screen.getByText('第 2 / 2 筆')).toBeVisible();
  click('直線');
  expect(count()).toBe('1');
  expect(onXp).not.toHaveBeenCalled();
  click('加點');
  expect(screen.getByRole('group', {name:'書寫回饋'})).toHaveTextContent('2 / 2');
  expect(onXp).toHaveBeenCalledWith(10);
  click('復原');
  click('重做');
  click('逐筆跟寫');
  expect(count()).toBe('1');
  click('加點');
  expect(onXp).toHaveBeenCalledTimes(1);
});
