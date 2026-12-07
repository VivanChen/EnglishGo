import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { STORY } from '../data/story.js';
import { NarrationProvider } from './GameAudio.jsx';
import Story from './Story.jsx';
import { DEFAULT_PROFILE, fill } from './common.jsx';

afterEach(() => { cleanup(); vi.useRealTimers(); });

// The oath scene opens on a backdrop, then three lines.
const lines = STORY.oath.filter(step => step.who).map(step => fill(step.text, DEFAULT_PROFILE));
const shown = () => document.querySelector('.sb-story-box p').textContent;

// A narration stand-in whose voice the test starts and stops.
let voice;
function Narrated({ children }) {
  const [state, setState] = useState({ speaking: false, spoken: 0 });
  voice = setState;
  return <NarrationProvider value={{ narrate: vi.fn(), stop: vi.fn(), autoRead: true, quiet: false, ...state }}>{children}</NarrationProvider>;
}

it('lists what has been said so far and holds the story while the player reads it again', () => {
  render(<NarrationProvider value={{}}><Story id="oath" profile={DEFAULT_PROFILE} onDone={vi.fn()}/></NarrationProvider>);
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
  render(<NarrationProvider value={{}}><Story id="oath" profile={DEFAULT_PROFILE} autoPlay onAutoPlay={vi.fn()} onDone={vi.fn()}/></NarrationProvider>);
  expect(shown()).toContain(lines[0]);
  act(() => { vi.advanceTimersByTime(7000); });
  expect(shown()).toContain(lines[1]);
});

it('waits on auto-play for the narrated line to finish, or moves on if no voice ever starts', () => {
  vi.useFakeTimers();
  render(<Narrated><Story id="oath" profile={DEFAULT_PROFILE} autoRead autoPlay onAutoPlay={vi.fn()} onDone={vi.fn()}/></Narrated>);
  act(() => voice({ speaking: true, spoken: 1 }));
  act(() => { vi.advanceTimersByTime(20000); });
  expect(shown()).toContain(lines[0]);
  act(() => voice({ speaking: false, spoken: 1 }));
  act(() => { vi.advanceTimersByTime(800); });
  expect(shown()).toContain(lines[1]);
  // The voice for this line never starts: give up after a while.
  act(() => { vi.advanceTimersByTime(15000); });
  expect(shown()).toContain(lines[2]);
});
