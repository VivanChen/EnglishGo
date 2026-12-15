import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { STORY } from '../data/story.js';
import Story from './Story.jsx';
import { DEFAULT_PROFILE, fill } from './common.jsx';

afterEach(() => { cleanup(); vi.useRealTimers(); });

// The oath scene opens on a backdrop, then three lines.
const lines = STORY.oath.filter(step => step.who).map(step => fill(step.text, DEFAULT_PROFILE));
const shown = () => document.querySelector('.sb-story-box p').textContent;


it('lists what has been said so far and holds the story while the player reads it again', () => {
  render(<Story id="oath" profile={DEFAULT_PROFILE} onDone={vi.fn()}/>);
  const story = document.querySelector('.sb-story');
  fireEvent.click(story);
  fireEvent.click(story);
  expect(shown()).toContain(lines[2]);
  fireEvent.click(screen.getByRole('button', { name: '回顧' }));
  const log = screen.getByRole('dialog', { name: '劇情回顧' });
  expect(within(log).getAllByRole('listitem').map(item => item.textContent)).toEqual([
    lines[0], expect.stringContaining(lines[1]), expect.stringContaining(lines[2]),
  ]);
  expect(within(log).getByText('劉備')).toBeTruthy();
  fireEvent.click(log);
  expect(screen.queryByRole('dialog', { name: '劇情回顧' })).toBeNull();
  expect(shown()).toContain(lines[2]);
});

it('turns the page by itself after reading time when auto-play is on', () => {
  vi.useFakeTimers();
  render(<Story id="oath" profile={DEFAULT_PROFILE} autoPlay onAutoPlay={vi.fn()} onDone={vi.fn()}/>);
  expect(shown()).toContain(lines[0]);
  act(() => { vi.advanceTimersByTime(7000); });
  expect(shown()).toContain(lines[1]);
});

it('speaks no Chinese and offers no Chinese read-aloud', () => {
  const speak = vi.fn();
  render(<Story id="oath" profile={DEFAULT_PROFILE} speak={speak} onDone={vi.fn()}/>);
  const story = document.querySelector('.sb-story');
  for (let i = 0; i < 4; i += 1) fireEvent.click(story);
  expect(screen.queryByRole('button', { name: '朗讀中文' })).toBeNull();
  expect(speak.mock.calls.every(([text]) => !/[一-鿿]/.test(text))).toBe(true);
});
